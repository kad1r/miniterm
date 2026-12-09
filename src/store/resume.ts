/**
 * Picking a Claude Code conversation back up when miniterm opens again.
 *
 * The hook events carry Claude's conversation id; it is stored per cell in
 * the workspace (`paneSessions`) and, on the next launch, the pane opens with
 * `claude --resume <id>` instead of a fresh `claude`. Pure — safe in vitest.
 */
import type { Workspace } from "./types"
import { terminalCount } from "./relayout"

export type PaneSessions = (string | null)[]

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isSessionId(s: string | null | undefined): s is string {
  return typeof s === "string" && UUID.test(s)
}

/** One entry per cell; a missing or malformed entry reads as none. */
export function sessionsFor(ws: Workspace): PaneSessions {
  const count = terminalCount(ws)
  const src = ws.paneSessions ?? []
  return Array.from({ length: count }, (_, i) => (isSessionId(src[i]) ? src[i] : null))
}

/** Whether the command starts Claude Code itself (`claude`, `claude.cmd`,
 *  a full path to it), as opposed to some other tool. */
export function isClaudeCommand(command: string | null | undefined): boolean {
  const first = command?.trim().split(/\s+/)[0]?.replace(/^["']|["']$/g, "")
  if (!first) return false
  const base = first.split(/[\\/]/).pop()!.toLowerCase()
  return /^claude(\.(cmd|exe|ps1))?$/.test(base)
}

/** The command a pane opens with when it is to continue `sessionId`, or the
 *  command unchanged when that does not apply. A command that already picks
 *  its own conversation (`--resume`, `--continue`) is left alone. */
export function resumeCommand(command: string | null, sessionId: string | null): string | null {
  if (!command || !isSessionId(sessionId) || !isClaudeCommand(command)) return command
  if (/(^|\s)(--resume|--continue|-r|-c)(\s|=|$)/.test(command)) return command
  return `${command.trim()} --resume ${sessionId}`
}
