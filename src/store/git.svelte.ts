import { gitStatus } from "../ipc"
import { parseGit, type GitInfo } from "./git"

/**
 * Git state per workspace folder, for the pane headers. Keyed by path: every
 * pane of a workspace shares its folder, and two workspaces on one folder
 * share one answer.
 *
 * Only the folder on screen is polled, and only while the window is visible —
 * a `git status` every few seconds for every open workspace would cost more
 * than the header is worth.
 */
export const git = $state({ byPath: {} as Record<string, GitInfo | null> })

const POLL_MS = 5000
const inflight = new Set<string>()

function same(a: GitInfo | null | undefined, b: GitInfo | null): boolean {
  if (!a || !b) return a === b
  return (
    a.branch === b.branch && a.detached === b.detached && a.changed === b.changed &&
    a.ahead === b.ahead && a.behind === b.behind
  )
}

export async function refreshGit(path: string | null | undefined): Promise<void> {
  if (!path || inflight.has(path)) return
  inflight.add(path)
  try {
    const next = parseGit(await gitStatus(path))
    // Assigning an equal value would still re-render every header.
    if (!(path in git.byPath) || !same(git.byPath[path], next)) git.byPath[path] = next
  } catch {
    git.byPath[path] = null
  } finally {
    inflight.delete(path)
  }
}

/** Poll the folder `currentPath()` names. Returns the stop function. */
export function startGitPolling(currentPath: () => string | null): () => void {
  const tick = () => {
    if (typeof document !== "undefined" && document.visibilityState !== "visible") return
    void refreshGit(currentPath())
  }
  const timer = setInterval(tick, POLL_MS)
  // Coming back to the window after committing elsewhere shows it at once.
  window.addEventListener("focus", tick)
  tick()
  return () => {
    clearInterval(timer)
    window.removeEventListener("focus", tick)
  }
}
