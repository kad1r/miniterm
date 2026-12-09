/**
 * A short two-note chime when an agent needs you (falling) or finishes
 * (rising). Synthesised with Web Audio, so no sound file ships with the app
 * and nothing is decoded until the first chime.
 */
let ctx: AudioContext | null = null

export type Chime = "waiting" | "done"

export function playChime(kind: Chime): void {
  try {
    ctx ??= new AudioContext()
    // A context made before any user gesture starts suspended; by the time an
    // agent reports, the user has typed into the app, so this succeeds.
    if (ctx.state === "suspended") void ctx.resume()
    const notes = kind === "waiting" ? [880, 660] : [660, 990]
    notes.forEach((freq, i) => {
      const osc = ctx!.createOscillator()
      const gain = ctx!.createGain()
      const t0 = ctx!.currentTime + i * 0.13
      osc.type = "sine"
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0, t0)
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24)
      osc.connect(gain).connect(ctx!.destination)
      osc.start(t0)
      osc.stop(t0 + 0.26)
    })
  } catch {
    // No audio device or no Web Audio: the toast and the flash still work.
  }
}
