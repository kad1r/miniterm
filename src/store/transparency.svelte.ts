import { setWindowBackdrop, systemTransparency } from "../ipc"
import {
  DEFAULT_TRANSPARENCY, clampOpacity, effectiveBackdrop, isTranslucent, parseTransparency,
  type Backdrop, type Transparency,
} from "./transparency"

/** A per-machine look preference, so localStorage like the theme and fonts
 *  rather than config.json. Published as the `translucent` class and the
 *  `--window-opacity` variable on <html> (styles.css does the rest), plus the
 *  native backdrop on the window. Reactive so the terminals can switch their
 *  xterm background with no remount. */
const KEY = "miniterm.transparency"

export const transparency = $state<Transparency & { translucent: boolean; systemEffects: boolean }>({
  ...DEFAULT_TRANSPARENCY,
  translucent: false,
  // Assumed on until the first read says otherwise, so no warning flashes.
  systemEffects: true,
})

/** Last backdrop handed to the window, so dragging the slider does not call
 *  into DWM on every step — only when the effective effect actually changes. */
let applied: Backdrop | null = null

function publish() {
  transparency.translucent = isTranslucent(transparency)
  if (typeof document !== "undefined") {
    const root = document.documentElement
    root.classList.toggle("translucent", transparency.translucent)
    root.style.setProperty("--window-opacity", String(transparency.opacity / 100))
  }
  const want = effectiveBackdrop(transparency, transparency.systemEffects)
  if (want === applied) return
  applied = want
  // Not supported (Windows 10 without the effect, or outside Tauri): the window
  // stays plainly see-through, which is still what the slider promises.
  setWindowBackdrop(want).catch(() => {})
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ opacity: transparency.opacity, backdrop: transparency.backdrop }))
  } catch {
    // Not persisted; still applied for this run.
  }
}

export function initTransparency() {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    // Storage unavailable: the defaults stand.
  }
  Object.assign(transparency, parseTransparency(raw))
  publish()
  void refreshSystemEffects()
  // The user may flip the Windows switch while the app is open; re-read it
  // whenever the window comes back to the front. A registry read, so cheap.
  if (typeof window !== "undefined") window.addEventListener("focus", () => void refreshSystemEffects())
}

export async function refreshSystemEffects() {
  let on = true
  try {
    on = await systemTransparency()
  } catch {
    // Outside Tauri, or the read failed: assume the Windows default (on).
  }
  if (on === transparency.systemEffects) return
  transparency.systemEffects = on
  publish()
}

export function setOpacity(percent: number) {
  transparency.opacity = clampOpacity(percent)
  publish()
  save()
}

export function setBackdrop(backdrop: Backdrop) {
  transparency.backdrop = backdrop
  publish()
  save()
}
