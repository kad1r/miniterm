<script lang="ts">
  import { sessionsFor } from "../store/resume"
  import { untrack } from "svelte"
  import { app, commit, notify } from "../store/app.svelte"
  import { updateWorkspace } from "../store/tree"
  import { activate, sessions } from "../store/sessions.svelte"
  import { addableCounts, defaultLayoutFor, relayout, terminalCount } from "../store/relayout"
  import { MAX_TERMINALS, type GridLayout } from "../store/layout"
  import { normalizeTools, toolsFor } from "../store/panes"
  import type { Workspace } from "../store/types"
  import LayoutPicker from "./LayoutPicker.svelte"
  import PaneToolPicker from "./PaneToolPicker.svelte"
  import { t } from "../i18n/locale.svelte"

  /** `add` opens on one terminal more than today, `layout` opens on today's count
   *  so the picker is a pure reshape. Both modes offer the same controls once
   *  open — the mode only decides where the dialog starts and what it says. */
  let { workspace, mode = "add", onclose }: {
    workspace: Workspace
    mode?: "add" | "layout"
    onclose: () => void
  } = $props()

  const current = $derived(terminalCount(workspace))
  // Minimized terminals are still running, so they hold a place in the budget —
  // otherwise the grid could fill up and leave them nowhere to come back to.
  const parked = $derived(sessions.byWorkspace[workspace.id]?.minimized.length ?? 0)
  const counts = $derived(addableCounts(workspace, parked))
  // A full workspace can still be reshaped (6 terminals is 1×6, 2×3, 3×2 or 6×1),
  // so the limit only closes the door on the mode that wanted to add one.
  const atLimit = $derived(mode === "add" && current + parked >= MAX_TERMINALS)

  // untrack because these two are the user's working copy: once the dialog is up,
  // a change to the workspace must not yank the selection out from under them.
  const initial = untrack(() =>
    mode === "add" ? Math.min(terminalCount(workspace) + 1, MAX_TERMINALS) : terminalCount(workspace),
  )
  let count = $state(initial)
  let layout = $state<GridLayout>(untrack(() => defaultLayoutFor(workspace, initial)))
  let dialogEl = $state<HTMLDialogElement | undefined>(undefined)

  // Only the cells being added are up for grabs. An open terminal already had
  // its command typed into it at spawn time, so re-pointing it here would
  // change the label without changing what is running.
  let picked = $state<(string | null)[]>(untrack(() => toolsFor(workspace)))
  const paneTools = $derived(normalizeTools(picked, count, workspace.aiToolId))
  // New cells start on the workspace default, so anything else in that range is
  // a real edit — enough on its own to enable Apply.
  const toolsChanged = $derived(paneTools.slice(current).some((id) => id !== workspace.aiToolId))

  const title = $derived(
    t(mode === "add" ? "layout.title" : "layout.changeTitle", { name: workspace.name }),
  )

  $effect(() => {
    if (dialogEl) dialogEl.showModal()
  })

  function setCount(n: number) {
    count = n
    layout = defaultLayoutFor(workspace, n)
  }

  const changed = $derived(
    count !== current ||
      layout.rows !== workspace.rows ||
      layout.cols !== workspace.cols ||
      toolsChanged,
  )

  function apply() {
    if (!changed) {
      onclose()
      return
    }
    // Cells cut off by a smaller grid take their conversations with them, so a
    // cell that later reappears at that index starts fresh.
    const paneSessions = sessionsFor(workspace).slice(0, count)
    const patch = { ...relayout(workspace, layout), paneTools, paneSessions }
    commit((c) => ({ ...c, tree: updateWorkspace(c.tree, workspace.id, patch) }))
    app.activeWorkspaceId = workspace.id
    app.view = "workspace"
    // activate() reconciles the grid against the running sessions, but App only
    // calls it when the selected workspace changes — a relayout of the workspace
    // already on screen has to ask for it here.
    void activate(workspace.id)
    notify(
      count > current
        ? t("layout.added", { name: workspace.name, count: count - current })
        : t("layout.changed", { name: workspace.name, rows: layout.rows, cols: layout.cols }),
    )
    onclose()
  }
</script>

<dialog
  bind:this={dialogEl}
  aria-modal="true"
  aria-label={title}
  oncancel={(e) => { e.preventDefault(); onclose() }}
>
  <div class="dialog-inner" role="presentation">
    <header>
      <h2>{title}</h2>
    </header>

    <div class="body">
      {#if atLimit}
        <p class="note">{t("layout.atLimit", { max: MAX_TERMINALS })}</p>
      {:else}
        <LayoutPicker {count} {layout} {counts} oncount={setCount} onlayout={(l) => (layout = l)} />
        {#if count > current}
          <p class="q">{t("panes.title")}</p>
          <PaneToolPicker
            tools={paneTools}
            lockedBefore={current}
            onpick={(i, id) => (picked = paneTools.map((cur, j) => (j === i ? id : cur)))}
          />
        {/if}
        <p class="note">{t(mode === "add" ? "layout.hint" : "layout.changeHint")}</p>
      {/if}
    </div>

    <footer>
      <span class="spacer"></span>
      <button class="ghost" onclick={onclose}>{t("settings.cancel")}</button>
      <button class="primary" disabled={atLimit || !changed} onclick={apply}>
        {t(mode === "add" ? "layout.apply" : "layout.applyLayout")}
      </button>
    </footer>
  </div>
</dialog>

<style>
  dialog {
    padding: 0;
    border: none;
    border-radius: 10px;
    background: transparent;
    width: min(460px, 92vw);
    max-width: 92vw;
  }
  dialog::backdrop {
    background: rgb(0 0 0 / 0.5);
  }
  .dialog-inner {
    display: flex;
    flex-direction: column;
    width: 100%;
    background: var(--bg-raised);
    border: 1px solid var(--border);
    border-radius: 10px;
    overflow: hidden;
  }
  header {
    display: flex;
    align-items: center;
    padding: 14px 18px;
    border-bottom: 1px solid var(--border);
  }
  h2 {
    flex: 1;
    margin: 0;
    font-size: calc(15px * var(--font-scale, 1));
    font-weight: 600;
  }
  .body {
    padding: 16px 18px;
  }
  .q {
    margin: 18px 0 10px;
    font-weight: 600;
    font-size: calc(13px * var(--font-scale, 1));
  }
  .note {
    margin: 16px 0 0;
    color: var(--text-dim);
    font-size: calc(12px * var(--font-scale, 1));
  }
  footer {
    display: flex;
    gap: 8px;
    padding: 12px 18px;
    border-top: 1px solid var(--border);
  }
  .spacer {
    flex: 1;
  }
  .ghost,
  .primary {
    padding: 7px 14px;
    border-radius: 6px;
    font: inherit;
    font-size: calc(13px * var(--font-scale, 1));
    cursor: pointer;
  }
  .ghost {
    border: 1px solid var(--border);
    background: none;
    color: var(--text-dim);
  }
  .primary {
    border: 0;
    background: var(--accent);
    color: #fff;
  }
  .primary:disabled {
    opacity: 0.45;
    cursor: default;
  }
</style>
