import { getVersion } from "@tauri-apps/api/app";
import { Channel, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { open } from "@tauri-apps/plugin-dialog";
import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import { Effect, UserAttentionType } from "@tauri-apps/api/window";
import type { Config, LoadResult, ShellInfo } from "../store/types";
import type { AgentUpdate } from "../store/agentStatus";
import type { AgentUsage } from "../store/usage";
import type { GitStatusRaw } from "../store/git";
import type { MemoryUsage } from "../store/memory";
import type { Backdrop } from "../store/transparency";
import { closeSequence } from "./close";

export interface UpdateInfo {
  current: string
  latest: string
  isNewer: boolean
  downloadUrl: string
  notes: string
}

export interface Progress {
  downloaded: number
  total: number | null
}

export function checkUpdate(): Promise<UpdateInfo> {
  return invoke<UpdateInfo>("check_update")
}

export function downloadUpdate(url: string): Promise<string> {
  return invoke<string>("download_update", { url })
}

export function installUpdate(path: string): Promise<void> {
  return invoke<void>("install_update", { path })
}

export function onUpdateProgress(cb: (p: Progress) => void): Promise<() => void> {
  return listen<Progress>("update-progress", (e) => cb(e.payload))
}

/** Active channels keyed by session id. One entry per id at most. */
const _channels = new Map<number, Channel<ArrayBuffer | Uint8Array | number[]>>();

export interface SpawnOpts {
  cwd: string;
  program: string;
  args: string[];
  initialCommand: string | null;
  cols: number;
  rows: number;
  /** Extra environment variables as [name, value] pairs. */
  env?: [string, string][];
}

export function loadConfig(): Promise<LoadResult> {
  return invoke<LoadResult>("load_config");
}

export function saveConfig(config: Config): Promise<void> {
  return invoke<void>("save_config", { config });
}

export function detectShells(): Promise<ShellInfo[]> {
  return invoke<ShellInfo[]>("detect_shells");
}

/**
 * The version of the build that is actually running, straight from the bundle's
 * metadata. package.json is not read instead: it is a build input, while the
 * About tab is describing the binary the user installed.
 */
export function appVersion(): Promise<string> {
  return getVersion();
}

export async function pickDirectory(): Promise<string | null> {
  const picked = await open({ directory: true, multiple: false });
  return typeof picked === "string" ? picked : null;
}

export function spawnSession(opts: SpawnOpts): Promise<number> {
  return invoke<number>("spawn_session", { opts });
}

/** The workspace's shared agent folder (roster, logs, inboxes), created on demand. */
export function agentsDir(workspaceId: string): Promise<string> {
  return invoke<string>("agents_dir", { workspaceId });
}

/** `name` is `<stem>.md|.log` or `inbox/<stem>.md`; the backend refuses anything else. */
export function writeAgentFile(workspaceId: string, name: string, content: string): Promise<void> {
  return invoke<void>("write_agent_file", { workspaceId, name, content });
}

export function renameAgentFile(workspaceId: string, from: string, to: string): Promise<void> {
  return invoke<void>("rename_agent_file", { workspaceId, from, to });
}

export function removeAgentFile(workspaceId: string, name: string): Promise<void> {
  return invoke<void>("remove_agent_file", { workspaceId, name });
}

export function removeAgentsDir(workspaceId: string): Promise<void> {
  return invoke<void>("remove_agents_dir", { workspaceId });
}

export function writeSession(id: number, data: Uint8Array): Promise<void> {
  return invoke<void>("write_session", { id, data: Array.from(data) });
}

export function resizeSession(id: number, cols: number, rows: number): Promise<void> {
  return invoke<void>("resize_session", { id, cols, rows });
}

export function killSession(id: number): Promise<void> {
  return invoke<void>("kill_session", { id });
}

/** The channel carries `InvokeResponseBody::Raw`; there is no JSON encoding.
 *
 * Called a second time for the same id, the old channel's onmessage is
 * pointed at a no-op, so the one late message Rust may still send after a
 * detach neither reaches the stale callback nor throws.
 */
export async function attachSession(id: number, onData: (bytes: Uint8Array) => void): Promise<void> {
  // Silence any previously registered channel for this id before replacing it.
  const prev = _channels.get(id);
  if (prev !== undefined) {
    prev.onmessage = () => {};
  }

  const channel = new Channel<ArrayBuffer | Uint8Array | number[]>();
  channel.onmessage = (message) => onData(toBytes(message));
  _channels.set(id, channel);
  await invoke<void>("attach_session", { id, channel });
}

export async function detachSession(id: number): Promise<void> {
  const ch = _channels.get(id);
  if (ch !== undefined) {
    // Silence the channel first so any post-detach message from the Rust sink
    // reaches a no-op and never calls a stale callback.
    ch.onmessage = () => {};
    _channels.delete(id);
  }
  await invoke<void>("detach_session", { id });
}

export async function getBuffer(id: number): Promise<Uint8Array> {
  const buf = await invoke<ArrayBuffer>("get_buffer", { id });
  return new Uint8Array(buf);
}

export function onSessionExit(
  cb: (e: { id: number; code: number | null }) => void,
): Promise<() => void> {
  return listen<{ id: number; code: number | null }>("session-exit", (e) => cb(e.payload));
}

export function onAgentStatus(cb: (u: AgentUpdate) => void): Promise<() => void> {
  return listen<AgentUpdate>("agent-status", (e) => cb(e.payload));
}

/** Token usage of the Claude conversation in a session, as its transcript grows. */
export function onAgentUsage(cb: (u: AgentUsage) => void): Promise<() => void> {
  return listen<AgentUsage>("agent-usage", (e) => cb(e.payload));
}

/** Opens a web link from terminal output in the default browser. */
export function openUrl(url: string): Promise<void> {
  return invoke<void>("open_url", { url });
}

/** `git status` of a folder, or null outside a repository. */
export function gitStatus(path: string): Promise<GitStatusRaw | null> {
  return invoke<GitStatusRaw | null>("git_status", { path });
}

/** RAM per session and for miniterm itself, or null where unsupported. */
export function memoryUsage(): Promise<MemoryUsage | null> {
  return invoke<MemoryUsage | null>("memory_usage");
}

/** Whether Claude Code still has the conversation, so `--resume` can work. */
export function claudeSessionExists(id: string): Promise<boolean> {
  return invoke<boolean>("claude_session_exists", { id });
}

export interface ClaudeHookState {
  installed: boolean;
  path: string;
  /** Exactly what an install adds, shown in the confirm dialog first. */
  command: string;
  events: string[];
}

export function claudeHookState(): Promise<ClaudeHookState> {
  return invoke<ClaudeHookState>("claude_hook_state");
}

export function installClaudeHook(): Promise<void> {
  return invoke<void>("install_claude_hook");
}

export function uninstallClaudeHook(): Promise<void> {
  return invoke<void>("uninstall_claude_hook");
}

export interface WindowChrome {
  /** Selects the caption button glyph set. */
  dark: boolean;
  /** `#rrggbb` each. */
  caption: string;
  text: string;
  border: string;
}

/** Tint the native title bar. Rejects on Windows 10, which cannot recolour it. */
export function setWindowChrome(chrome: WindowChrome): Promise<void> {
  return invoke<void>("set_window_chrome", { ...chrome });
}

/** Native backdrop behind the (transparent) webview. Acrylic blurs whatever is
 *  behind the window; Mica tints with the wallpaper. "none" clears the effect,
 *  leaving the window plainly see-through wherever the page is. */
export function setWindowBackdrop(backdrop: Backdrop): Promise<void> {
  const win = getCurrentWebviewWindow();
  if (backdrop === "none") return win.clearEffects();
  return win.setEffects({ effects: [backdrop === "mica" ? Effect.Mica : Effect.Acrylic] });
}

export function minimizeWindow(): Promise<void> {
  return getCurrentWebviewWindow().minimize();
}

export function toggleMaximizeWindow(): Promise<void> {
  return getCurrentWebviewWindow().toggleMaximize();
}

/** Goes through CloseRequested, so the flush registered by `onCloseRequested` runs. */
export function closeWindow(): Promise<void> {
  return getCurrentWebviewWindow().close();
}

/**
 * Report the maximised state now and whenever it flips.
 *
 * Resize events arrive in a burst while an edge is dragged; one query is kept
 * in flight at a time and a single trailing one catches the final state, so a
 * drag costs a handful of IPC calls instead of one per event.
 */
export async function onMaximizedChange(cb: (maximized: boolean) => void): Promise<() => void> {
  const win = getCurrentWebviewWindow();
  let last: boolean | null = null;
  let busy = false;
  let again = false;
  const query = async () => {
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    try {
      do {
        again = false;
        const now = await win.isMaximized();
        if (now !== last) cb((last = now));
      } while (again);
    } finally {
      busy = false;
    }
  };
  const unlisten = await win.onResized(() => void query());
  void query();
  return unlisten;
}

/** Windows toast. Silently does nothing if notifications are not allowed. */
export async function desktopNotify(title: string, body: string): Promise<void> {
  let granted = await isPermissionGranted();
  if (!granted) granted = (await requestPermission()) === "granted";
  if (granted) sendNotification({ title, body });
}

/** Taskbar button flash until the window gets focus. */
export function flashTaskbar(): Promise<void> {
  return getCurrentWebviewWindow().requestUserAttention(UserAttentionType.Informational);
}

/**
 * Register an async handler that runs before the window closes.
 * Tauri 2's CloseRequested event lets us await async work (e.g. config flush)
 * before the window is actually torn down.
 *
 * `destroy()`, not `close()`: `close()` re-emits CloseRequested, so calling it
 * from the handler that just called `preventDefault()` loops straight back into
 * this listener and the window never goes away.
 */
export async function onCloseRequested(handler: () => Promise<void>): Promise<() => void> {
  const win = getCurrentWebviewWindow();
  const unlisten = await win.onCloseRequested(async (event) => {
    event.preventDefault();
    await closeSequence(handler, () => win.destroy());
  });
  return unlisten;
}

export interface FileDrop {
  paths: string[];
  /** Drop point in CSS pixels, relative to the viewport. */
  x: number;
  y: number;
}

/**
 * Files dropped onto the window.
 *
 * The WebView never sees an HTML5 drop: Tauri intercepts the OS drag so it can
 * report real absolute paths, which a DataTransfer `File` cannot give us. The
 * position Tauri reports is in physical pixels, so it is scaled here into the
 * CSS pixels the DOM hit-tests with.
 */
export async function onFileDrop(cb: (drop: FileDrop) => void): Promise<() => void> {
  return getCurrentWebview().onDragDropEvent((e) => {
    if (e.payload.type !== "drop") return;
    const scale = window.devicePixelRatio || 1;
    cb({
      paths: e.payload.paths,
      x: e.payload.position.x / scale,
      y: e.payload.position.y / scale,
    });
  });
}

function toBytes(value: ArrayBuffer | Uint8Array | number[]): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return Uint8Array.from(value);
}

/** One prompt typed into Claude Code, with what its turn cost. See prompt_log.rs. */
export interface PromptRecord {
  sessionId: string;
  title: string | null;
  cwd: string | null;
  branch: string | null;
  timestamp: string;
  timeMs: number;
  text: string;
  images: number;
  source: string | null;
  model: string | null;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  subagentTokens: number;
  apiCalls: number;
  toolCalls: number;
  firstReplyMs: number | null;
  durationMs: number | null;
  /** Per model, the turn's own calls and its subagents' as separate rows. */
  models: ModelUsage[];
}

export interface ModelUsage {
  model: string;
  subagent: boolean;
  calls: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

/** Every prompt from `~/.claude/projects`, newest first. */
export function promptHistory(): Promise<PromptRecord[]> {
  return invoke<PromptRecord[]>("prompt_history");
}

/** Installed font family names, sorted; empty where they cannot be listed. */
/** Whether Windows' "Transparency effects" setting is on. */
export function systemTransparency(): Promise<boolean> {
  return invoke<boolean>("system_transparency");
}

export function systemFonts(): Promise<string[]> {
  return invoke<string[]>("system_fonts");
}
