import { describe, expect, it } from "vitest"
import { parseGit } from "./git"

describe("parseGit", () => {
  it("reads branch, upstream distance and the change count", () => {
    expect(
      parseGit({
        headers: ["branch.oid 1234567890abcdef", "branch.head main", "branch.upstream origin/main", "branch.ab +2 -1"],
        changed: 3,
      }),
    ).toEqual({ branch: "main", detached: false, changed: 3, ahead: 2, behind: 1 })
  })

  it("shows the short commit for a detached HEAD", () => {
    const g = parseGit({ headers: ["branch.oid 1234567890abcdef", "branch.head (detached)"], changed: 0 })
    expect(g).toMatchObject({ branch: "1234567", detached: true })
  })

  it("handles a fresh repo with no upstream", () => {
    const g = parseGit({ headers: ["branch.oid (initial)", "branch.head main"], changed: 1 })
    expect(g).toEqual({ branch: "main", detached: false, changed: 1, ahead: 0, behind: 0 })
  })

  it("is null outside a repository", () => {
    expect(parseGit(null)).toBeNull()
    expect(parseGit({ headers: [], changed: 0 })).toBeNull()
  })
})
