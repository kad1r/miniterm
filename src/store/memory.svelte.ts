import { memoryUsage } from "../ipc"
import { toMb } from "./memory"

/** RAM in whole MB: miniterm's own, and each session's process tree. */
export const memory = $state({
  app: null as number | null,
  bySession: {} as Record<number, number>,
})

const POLL_MS = 5000
let inflight = false

export async function refreshMemory(): Promise<void> {
  if (inflight) return
  inflight = true
  try {
    const usage = await memoryUsage()
    memory.app = usage ? toMb(usage.app) : null
    const live = new Set<number>()
    for (const s of usage?.sessions ?? []) {
      live.add(s.id)
      memory.bySession[s.id] = toMb(s.bytes)
    }
    for (const id of Object.keys(memory.bySession).map(Number)) {
      if (!live.has(id)) delete memory.bySession[id]
    }
  } catch {
    // A missed reading is not worth a message; the next poll tries again.
  } finally {
    inflight = false
  }
}

/** Poll while the window is visible. Returns the stop function. */
export function startMemoryPolling(): () => void {
  const tick = () => {
    if (document.visibilityState === "visible") void refreshMemory()
  }
  const timer = setInterval(tick, POLL_MS)
  window.addEventListener("focus", tick)
  tick()
  return () => {
    clearInterval(timer)
    window.removeEventListener("focus", tick)
  }
}
