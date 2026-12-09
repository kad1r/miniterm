/**
 * The workspace folder's git state for the pane header, parsed from the
 * `# branch.*` lines of `git status --porcelain=v2 --branch` (the Rust side
 * sends those plus a count of changed paths). Pure — safe in vitest.
 */

export interface GitStatusRaw {
  headers: string[]
  changed: number
}

export interface GitInfo {
  /** Branch name, or the short commit when HEAD is detached. */
  branch: string
  detached: boolean
  changed: number
  ahead: number
  behind: number
}

export function parseGit(raw: GitStatusRaw | null): GitInfo | null {
  if (!raw) return null
  let head: string | null = null
  let oid: string | null = null
  let ahead = 0
  let behind = 0
  for (const h of raw.headers) {
    const [key, ...rest] = h.split(" ")
    const value = rest.join(" ")
    if (key === "branch.head") head = value
    else if (key === "branch.oid") oid = value
    else if (key === "branch.ab") {
      const m = /^\+(\d+) -(\d+)$/.exec(value)
      if (m) {
        ahead = Number(m[1])
        behind = Number(m[2])
      }
    }
  }
  if (head === null) return null
  const detached = head === "(detached)"
  const branch = detached
    ? oid && oid !== "(initial)" ? oid.slice(0, 7) : "HEAD"
    : head
  return { branch, detached, changed: raw.changed, ahead, behind }
}
