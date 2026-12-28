/** RAM figures for the pane headers and the status bar. Pure — safe in vitest. */

export interface MemoryUsage {
  /** Bytes held by miniterm and its WebView, without the panes' processes. */
  app: number
  sessions: { id: number; bytes: number }[]
}

const MB = 1024 * 1024

/** Whole megabytes: finer steps would re-render the headers on every poll. */
export function toMb(bytes: number): number {
  return Math.round(bytes / MB)
}

export function formatMb(mb: number): string {
  return mb < 1000 ? `${mb} MB` : `${(mb / 1024).toFixed(1)} GB`
}
