/**
 * Context fill and an API-price estimate for the Claude conversation in a
 * pane, from the token counts the Rust side tails out of its transcript
 * (`agent-usage` event, see src-tauri/src/usage.rs). Pure — safe in vitest.
 *
 * The prices are Anthropic's first-party API list prices per million tokens.
 * On a Pro/Max subscription nobody pays these; the figure is a yardstick for
 * how heavy a conversation is, and the UI says it is an estimate.
 */

export interface ModelTokens {
  model: string
  input: number
  output: number
  cacheRead: number
  /** All cache writes, 1-hour ones included. */
  cacheWrite: number
  /** The 1-hour part of `cacheWrite`; Claude Code writes there. */
  cacheWrite1h: number
}

export interface AgentUsage {
  id: number
  model: string | null
  contextTokens: number
  models: ModelTokens[]
}

interface Price {
  input: number
  output: number
  cacheRead: number
  /** Context window in tokens. */
  window: number
}

const M = 1_000_000

/** Longest prefix wins, so "claude-opus-5-5" never falls into "claude-opus-5". */
const PRICES: [string, Price][] = [
  ["claude-fable-5-2", { input: 8, output: 40, cacheRead: 0.2, window: M }],
  ["claude-mythos-5-2", { input: 8, output: 40, cacheRead: 0.2, window: M }],
  ["claude-fable-5-1", { input: 10, output: 50, cacheRead: 1, window: M }],
  ["claude-mythos-5-1", { input: 10, output: 50, cacheRead: 1, window: M }],
  ["claude-fable-5", { input: 10, output: 50, cacheRead: 1, window: M }],
  ["claude-mythos-5", { input: 10, output: 50, cacheRead: 1, window: M }],
  ["claude-opus-5-5", { input: 4, output: 20, cacheRead: 0.2, window: M }],
  ["claude-opus-5", { input: 5, output: 25, cacheRead: 0.5, window: M }],
  ["claude-opus-4-8", { input: 5, output: 25, cacheRead: 0.5, window: M }],
  ["claude-opus-4-7", { input: 5, output: 25, cacheRead: 0.5, window: M }],
  ["claude-opus-4-6", { input: 5, output: 25, cacheRead: 0.5, window: M }],
  ["claude-sonnet-5-5", { input: 2, output: 10, cacheRead: 0.1, window: M }],
  ["claude-sonnet-5", { input: 2, output: 10, cacheRead: 0.2, window: M }],
  ["claude-sonnet-4-6", { input: 3, output: 15, cacheRead: 0.3, window: M }],
  ["claude-haiku-5-5", { input: 0.1, output: 0.5, cacheRead: 0.01, window: M }],
  ["claude-haiku-4-5", { input: 1, output: 5, cacheRead: 0.1, window: 200_000 }],
].sort((a, b) => (b[0] as string).length - (a[0] as string).length) as [string, Price][]

/** Writing to the prompt cache: 1.25× the input price for the 5-minute
 *  cache, 2× for the 1-hour one. */
const CACHE_WRITE_5M = 1.25
const CACHE_WRITE_1H = 2

/** Window assumed for a model the table does not know. */
export const DEFAULT_WINDOW = 200_000

export function priceOf(model: string | null | undefined): Price | null {
  if (!model) return null
  const m = model.toLowerCase()
  return PRICES.find(([prefix]) => m.startsWith(prefix))?.[1] ?? null
}

/** Estimated USD for everything the conversation used. `partial` when some
 *  model has no known price and was left out. */
export function costOf(models: ModelTokens[]): { usd: number; partial: boolean } {
  let usd = 0
  let partial = false
  for (const t of models) {
    const p = priceOf(t.model)
    if (!p) {
      if (t.input + t.output + t.cacheRead + t.cacheWrite > 0) partial = true
      continue
    }
    usd +=
      (t.input * p.input +
        t.output * p.output +
        t.cacheRead * p.cacheRead +
        (t.cacheWrite - t.cacheWrite1h) * p.input * CACHE_WRITE_5M +
        t.cacheWrite1h * p.input * CACHE_WRITE_1H) /
      M
  }
  return { usd, partial }
}

/** How full the context window is, 0–100. A count past the table's window
 *  means the model runs with a larger one than assumed; never above 100. */
export function contextPercent(tokens: number, model: string | null | undefined): number {
  if (tokens <= 0) return 0
  const window = priceOf(model)?.window ?? (tokens > DEFAULT_WINDOW ? M : DEFAULT_WINDOW)
  return Math.min(100, Math.round((tokens / window) * 100))
}

export function contextWindow(tokens: number, model: string | null | undefined): number {
  return priceOf(model)?.window ?? (tokens > DEFAULT_WINDOW ? M : DEFAULT_WINDOW)
}

export function formatUsd(usd: number): string {
  if (usd < 0.01) return "<$0.01"
  if (usd < 100) return `$${usd.toFixed(2)}`
  return `$${Math.round(usd)}`
}

export function formatTokens(n: number): string {
  if (n >= M) return `${(n / M).toFixed(n >= 10 * M ? 0 : 1)}M`
  if (n >= 1000) return `${Math.round(n / 1000)}K`
  return String(n)
}
