import type { ITerminalAddon, Terminal } from "@xterm/xterm"
import { WebglAddon } from "@xterm/addon-webgl"

/** Quiet time after which a pane nobody is using gives its GPU memory back. */
export const GPU_IDLE_MS = 60_000

type Addon = ITerminalAddon & { onContextLoss(cb: () => void): unknown }

/**
 * Owns a terminal's WebGL renderer and holds it only while it earns its keep:
 * the pane is on screen and had output or the user's attention recently.
 * Otherwise xterm's DOM renderer shows the same buffer, which costs nothing
 * while the text stands still.
 */
export class GpuRenderer {
  private addon: Addon | null = null
  private visible = false
  /** The browser took the context away. Asking again at once could take one
   *  from another pane, so this waits until the pane is next shown. */
  private lost = false
  private lastUsed = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly onUse = () => this.touch()

  constructor(
    private readonly term: Terminal,
    private readonly host: HTMLElement,
    private readonly create: () => Addon = () => new WebglAddon(),
  ) {
    host.addEventListener("focusin", this.onUse)
    host.addEventListener("pointerenter", this.onUse)
    // Capture, so xterm maps the click with the renderer that is staying.
    host.addEventListener("pointerdown", this.onUse, true)
  }

  setVisible(visible: boolean): void {
    if (visible === this.visible) return
    this.visible = visible
    this.lost = false
    if (visible) {
      this.touch()
    } else {
      clearTimeout(this.timer)
      this.timer = undefined
      this.release()
      this.unscale()
    }
  }

  /** Output arrived or the user turned to the pane. Runs on every write, so
   *  it only notes the time; the pending timer works out what is left. */
  touch(): void {
    this.lastUsed = Date.now()
    if (!this.visible) return
    this.enable()
    if (this.addon && this.timer === undefined) this.arm(GPU_IDLE_MS)
  }

  /** Rebuilds the renderer for options it only reads when it starts. */
  reload(): void {
    if (!this.addon) return
    this.release()
    this.enable()
  }

  dispose(): void {
    clearTimeout(this.timer)
    this.release()
    this.host.removeEventListener("focusin", this.onUse)
    this.host.removeEventListener("pointerenter", this.onUse)
    this.host.removeEventListener("pointerdown", this.onUse, true)
  }

  private arm(ms: number) {
    this.timer = setTimeout(() => {
      this.timer = undefined
      if (!this.addon) return
      const left = this.lastUsed + GPU_IDLE_MS - Date.now()
      if (left > 0) this.arm(left)
      else if (this.inUse()) this.arm(GPU_IDLE_MS)
      else this.sleep()
    }, ms)
  }

  private inUse(): boolean {
    return this.host.contains(document.activeElement) || this.host.matches(":hover")
  }

  private enable() {
    if (this.addon || this.lost) return
    this.unscale()
    try {
      const addon = this.create()
      addon.onContextLoss(() => {
        addon.dispose()
        if (this.addon !== addon) return
        this.addon = null
        this.lost = true
      })
      this.term.loadAddon(addon)
      this.addon = addon
    } catch {
      // Without WebGL xterm keeps its DOM renderer; not an error.
      this.lost = true
    }
  }

  private release() {
    if (!this.addon) return
    // The addon only drops its canvas, and the browser keeps the context and
    // its memory until some later garbage collection. Give it up explicitly,
    // after dispose() so the addon does not take it for a lost one.
    const contexts = [...this.host.querySelectorAll("canvas")].map((c) => c.getContext("webgl2"))
    this.addon.dispose()
    this.addon = null
    for (const gl of contexts) gl?.getExtension("WEBGL_lose_context")?.loseContext()
  }

  /** The two renderers round the cell size differently, a few percent of the
   *  width. Stretch the still text to the old size so it does not jump. */
  private sleep() {
    const screen = this.screen()
    const before = screen?.getBoundingClientRect()
    this.release()
    const after = screen?.getBoundingClientRect()
    if (!screen || !before?.width || !after?.width || !before.height || !after.height) return
    screen.style.transformOrigin = "0 0"
    screen.style.transform = `scale(${before.width / after.width}, ${before.height / after.height})`
  }

  private unscale() {
    const screen = this.screen()
    if (screen) screen.style.transform = ""
  }

  private screen(): HTMLElement | null {
    return this.host.querySelector<HTMLElement>(".xterm-screen")
  }
}
