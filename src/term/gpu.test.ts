// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Terminal } from "@xterm/xterm"
import { GPU_IDLE_MS, GpuRenderer } from "./gpu"

const loseContext = vi.fn()
let live = 0
let created = 0
let loseIt: () => void = () => {}
let host: HTMLDivElement
let gpu: GpuRenderer

/** Stands in for WebglAddon: one canvas in the host while it is loaded. */
function fakeAddon() {
  const canvas = document.createElement("canvas")
  canvas.getContext = (() => ({ getExtension: () => ({ loseContext }) })) as never
  return {
    activate() {
      created++
      live++
      host.append(canvas)
    },
    dispose() {
      if (canvas.isConnected) live--
      canvas.remove()
    },
    onContextLoss(cb: () => void) {
      loseIt = cb
    },
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  loseContext.mockClear()
  live = created = 0
  host = document.createElement("div")
  host.innerHTML = '<div class="xterm-screen"><textarea></textarea></div>'
  document.body.append(host)
  const term = { loadAddon: (a: { activate(): void }) => a.activate() } as unknown as Terminal
  gpu = new GpuRenderer(term, host, fakeAddon as never)
})

afterEach(() => {
  gpu.dispose()
  host.remove()
  vi.useRealTimers()
})

describe("GpuRenderer", () => {
  it("holds a context only while visible and frees it for real", () => {
    gpu.touch()
    expect(live).toBe(0)
    gpu.setVisible(true)
    expect(live).toBe(1)
    gpu.setVisible(false)
    expect(live).toBe(0)
    expect(loseContext).toHaveBeenCalledTimes(1)
  })

  it("lets go after the idle time and comes back on output", () => {
    gpu.setVisible(true)
    vi.advanceTimersByTime(GPU_IDLE_MS - 1)
    expect(live).toBe(1)
    vi.advanceTimersByTime(1)
    expect(live).toBe(0)
    gpu.touch()
    expect(live).toBe(1)
    vi.advanceTimersByTime(GPU_IDLE_MS)
    expect(live).toBe(0)
  })

  it("counts the idle time from the last output", () => {
    gpu.setVisible(true)
    vi.advanceTimersByTime(GPU_IDLE_MS / 2)
    gpu.touch()
    vi.advanceTimersByTime(GPU_IDLE_MS - 1)
    expect(live).toBe(1)
    vi.advanceTimersByTime(1)
    expect(live).toBe(0)
    expect(created).toBe(1)
  })

  it("keeps the focused pane on the GPU", () => {
    gpu.setVisible(true)
    host.querySelector("textarea")!.focus()
    vi.advanceTimersByTime(GPU_IDLE_MS * 3)
    expect(live).toBe(1)
    ;(document.activeElement as HTMLElement).blur()
    vi.advanceTimersByTime(GPU_IDLE_MS)
    expect(live).toBe(0)
  })

  it("wakes when the pane is focused or the pointer arrives", () => {
    for (const type of ["focusin", "pointerenter", "pointerdown"]) {
      gpu.setVisible(false)
      gpu.setVisible(true)
      vi.advanceTimersByTime(GPU_IDLE_MS)
      expect(live).toBe(0)
      host.dispatchEvent(new Event(type))
      expect(live).toBe(1)
    }
  })

  it("does not fight for a context the browser took", () => {
    gpu.setVisible(true)
    loseIt()
    gpu.touch()
    expect(live).toBe(0)
    gpu.setVisible(false)
    gpu.setVisible(true)
    expect(live).toBe(1)
  })
})
