import { describe, expect, it } from "vitest"
import { contextPercent, costOf, formatTokens, formatUsd, priceOf } from "./usage"

describe("priceOf", () => {
  it("prefers the longest matching prefix", () => {
    expect(priceOf("claude-opus-5-5")?.input).toBe(4)
    expect(priceOf("claude-opus-5")?.input).toBe(5)
    expect(priceOf("claude-sonnet-5-5")?.cacheRead).toBe(0.1)
  })

  it("matches dated ids and ignores case", () => {
    expect(priceOf("claude-haiku-4-5-20251001")?.window).toBe(200_000)
    expect(priceOf("Claude-Opus-5-5")?.output).toBe(20)
  })

  it("knows nothing about other models", () => {
    expect(priceOf("gpt-5")).toBeNull()
    expect(priceOf(null)).toBeNull()
  })
})

describe("costOf", () => {
  it("prices all four token kinds", () => {
    const { usd, partial } = costOf([
      {
        model: "claude-opus-5-5", input: 1_000_000, output: 100_000, cacheRead: 1_000_000,
        cacheWrite: 300_000, cacheWrite1h: 200_000,
      },
    ])
    // 4 + 2 + 0.2 + 0.1M×4×1.25 (0.5) + 0.2M×4×2 (1.6)
    expect(usd).toBeCloseTo(8.3, 5)
    expect(partial).toBe(false)
  })

  it("flags an unknown model as a partial sum instead of guessing", () => {
    const r = costOf([{ model: "mystery-1", input: 10, output: 0, cacheRead: 0, cacheWrite: 0, cacheWrite1h: 0 }])
    expect(r).toEqual({ usd: 0, partial: true })
  })
})

describe("contextPercent", () => {
  it("is the share of the model's window", () => {
    expect(contextPercent(100_000, "claude-haiku-4-5")).toBe(50)
    expect(contextPercent(100_000, "claude-opus-5-5")).toBe(10)
  })

  it("assumes 200K for an unknown model until the count says otherwise", () => {
    expect(contextPercent(50_000, "x")).toBe(25)
    expect(contextPercent(500_000, "x")).toBe(50)
  })

  it("never passes 100 and is 0 before the first reply", () => {
    expect(contextPercent(300_000, "claude-haiku-4-5")).toBe(100)
    expect(contextPercent(0, "claude-opus-5-5")).toBe(0)
  })
})

describe("formatting", () => {
  it("rounds money and tokens for a header", () => {
    expect(formatUsd(0.004)).toBe("<$0.01")
    expect(formatUsd(1.234)).toBe("$1.23")
    expect(formatUsd(123.4)).toBe("$123")
    expect(formatTokens(950)).toBe("950")
    expect(formatTokens(84_400)).toBe("84K")
    expect(formatTokens(1_500_000)).toBe("1.5M")
  })
})
