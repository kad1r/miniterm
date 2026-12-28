import { describe, expect, it } from "vitest"
import { formatMb, toMb } from "./memory"

describe("memory", () => {
  it("rounds bytes to whole megabytes", () => {
    expect(toMb(0)).toBe(0)
    expect(toMb(350.4 * 1024 * 1024)).toBe(350)
  })

  it("switches to gigabytes before four digits", () => {
    expect(formatMb(80)).toBe("80 MB")
    expect(formatMb(999)).toBe("999 MB")
    expect(formatMb(1000)).toBe("1.0 GB")
    expect(formatMb(2458)).toBe("2.4 GB")
  })
})
