import { describe, expect, it } from "vitest"
import { isClaudeCommand, resumeCommand, sessionsFor } from "./resume"
import type { Workspace } from "./types"

const ID = "0b9e8c1a-3f2d-4c5b-9a8e-7d6c5b4a3f2e"

describe("isClaudeCommand", () => {
  it("recognises claude however it is spelled", () => {
    expect(isClaudeCommand("claude")).toBe(true)
    expect(isClaudeCommand("claude --model opus")).toBe(true)
    expect(isClaudeCommand("C:\\Users\\me\\AppData\\Roaming\\npm\\claude.cmd")).toBe(true)
    expect(isClaudeCommand('"C:/tools/claude.exe" --verbose')).toBe(true)
  })

  it("does not take other tools for it", () => {
    expect(isClaudeCommand("gemini")).toBe(false)
    expect(isClaudeCommand("claude-squad")).toBe(false)
    expect(isClaudeCommand(null)).toBe(false)
  })
})

describe("resumeCommand", () => {
  it("adds --resume with the stored conversation", () => {
    expect(resumeCommand("claude", ID)).toBe(`claude --resume ${ID}`)
    expect(resumeCommand("claude --model opus ", ID)).toBe(`claude --model opus --resume ${ID}`)
  })

  it("leaves everything else alone", () => {
    expect(resumeCommand("claude", null)).toBe("claude")
    expect(resumeCommand("claude", "not-a-uuid; rm -rf /")).toBe("claude")
    expect(resumeCommand("gemini", ID)).toBe("gemini")
    expect(resumeCommand("claude --continue", ID)).toBe("claude --continue")
    expect(resumeCommand(null, ID)).toBeNull()
  })
})

describe("sessionsFor", () => {
  const ws = (paneSessions?: (string | null)[]) =>
    ({ rows: 1, cols: 2, paneSessions }) as unknown as Workspace

  it("is one entry per cell, padded and trimmed", () => {
    expect(sessionsFor(ws())).toEqual([null, null])
    expect(sessionsFor(ws([ID, null, ID]))).toEqual([ID, null])
  })

  it("drops anything that is not a conversation id", () => {
    expect(sessionsFor(ws(["junk", ID]))).toEqual([null, ID])
  })
})
