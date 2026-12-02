import { describe, expect, it } from "vitest"
import {
  DEFAULT_TRANSPARENCY, MAX_OPACITY, MIN_OPACITY, clampOpacity, effectiveBackdrop, isTranslucent,
  parseTransparency,
} from "./transparency"

describe("parseTransparency", () => {
  it("falls back to the defaults for missing or broken input", () => {
    expect(parseTransparency(null)).toEqual(DEFAULT_TRANSPARENCY)
    expect(parseTransparency("not json")).toEqual(DEFAULT_TRANSPARENCY)
    expect(parseTransparency("{}")).toEqual(DEFAULT_TRANSPARENCY)
  })

  it("keeps valid values", () => {
    expect(parseTransparency('{"opacity":70,"backdrop":"mica"}')).toEqual({ opacity: 70, backdrop: "mica" })
  })

  it("clamps opacity and rejects an unknown backdrop", () => {
    expect(parseTransparency('{"opacity":5,"backdrop":"glass"}')).toEqual({
      opacity: MIN_OPACITY,
      backdrop: DEFAULT_TRANSPARENCY.backdrop,
    })
    expect(parseTransparency('{"opacity":500}').opacity).toBe(MAX_OPACITY)
  })
})

describe("clampOpacity", () => {
  it("rounds and bounds", () => {
    expect(clampOpacity(64.6)).toBe(65)
    expect(clampOpacity(Number.NaN)).toBe(MAX_OPACITY)
  })
})

describe("effectiveBackdrop", () => {
  it("is none while the window is opaque", () => {
    expect(isTranslucent({ opacity: 100, backdrop: "acrylic" })).toBe(false)
    expect(effectiveBackdrop({ opacity: 100, backdrop: "acrylic" })).toBe("none")
  })

  it("is the chosen backdrop once translucent", () => {
    expect(effectiveBackdrop({ opacity: 80, backdrop: "mica" })).toBe("mica")
    expect(effectiveBackdrop({ opacity: 80, backdrop: "none" })).toBe("none")
  })

  it("is none while Windows' transparency effects are off", () => {
    expect(effectiveBackdrop({ opacity: 80, backdrop: "acrylic" }, false)).toBe("none")
  })
})
