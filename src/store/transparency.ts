/** Window see-through look: how opaque the app's surfaces are, and which native
 *  backdrop Windows paints behind them. Pure helpers here; the reactive store and
 *  the side effects live in transparency.svelte.ts. */

export type Backdrop = "none" | "acrylic" | "mica"

export const BACKDROPS: readonly Backdrop[] = ["acrylic", "mica", "none"]

export interface Transparency {
  /** Surface opacity in percent. 100 means fully opaque: the feature is off. */
  opacity: number
  backdrop: Backdrop
}

export const MIN_OPACITY = 30
export const MAX_OPACITY = 100

export const DEFAULT_TRANSPARENCY: Transparency = { opacity: MAX_OPACITY, backdrop: "acrylic" }

export function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return MAX_OPACITY
  return Math.min(MAX_OPACITY, Math.max(MIN_OPACITY, Math.round(value)))
}

/** Read the stored preference; anything unreadable falls back to the defaults. */
export function parseTransparency(raw: string | null): Transparency {
  if (!raw) return { ...DEFAULT_TRANSPARENCY }
  try {
    const parsed = JSON.parse(raw) as Partial<Transparency>
    const opacity = typeof parsed.opacity === "number" ? clampOpacity(parsed.opacity) : DEFAULT_TRANSPARENCY.opacity
    const backdrop = BACKDROPS.includes(parsed.backdrop as Backdrop)
      ? (parsed.backdrop as Backdrop)
      : DEFAULT_TRANSPARENCY.backdrop
    return { opacity, backdrop }
  } catch {
    return { ...DEFAULT_TRANSPARENCY }
  }
}

export function isTranslucent(t: Transparency): boolean {
  return t.opacity < MAX_OPACITY
}

/** The native backdrop actually wanted. An opaque window gets none: the effect
 *  would be fully covered and only cost compositor work. With Windows'
 *  "Transparency effects" off, DWM paints Acrylic and Mica as a flat grey fill,
 *  so none is used then too and the desktop still shows through, unblurred. */
export function effectiveBackdrop(t: Transparency, systemEffects = true): Backdrop {
  return isTranslucent(t) && systemEffects ? t.backdrop : "none"
}
