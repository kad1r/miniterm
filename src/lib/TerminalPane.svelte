<script lang="ts">
  import { onMount } from "svelte"
  import { Terminal } from "@xterm/xterm"
  import { FitAddon } from "@xterm/addon-fit"
  import { WebglAddon } from "@xterm/addon-webgl"
  import { SearchAddon, type ISearchOptions } from "@xterm/addon-search"
  import { WebLinksAddon } from "@xterm/addon-web-links"
  import "@xterm/xterm/css/xterm.css"
  import {
    attachSession, detachSession, getBuffer, onFileDrop, openUrl, resizeSession, writeSession,
    type FileDrop,
  } from "../ipc"
  import { clipboardAction } from "../term/clipboard"
  import { win32KeySequence } from "../term/win32"
  import { attachKittyKeyboard } from "../term/kitty"
  import { exitNotice } from "../term/exit"
  import {
    isClosePaneChord, isFocusNextPaneChord, isFocusPrevPaneChord, isMaximizePaneChord,
    isMinimizePaneChord,
  } from "../term/pane"
  import { isAppShortcut, isFindChord } from "../term/shortcuts"
  import { t } from "../i18n/locale.svelte"
  import { dropText, type ShellKind } from "../term/paths"
  import { locale } from "../i18n/locale.svelte"
  import { TERM_FONT, TERM_FONT_SIZE, TERM_THEMES } from "../term/theme"
  import { fontAction, termFontSize } from "../store/font"
  import { fontScale } from "../store/font.svelte"
  import { theme } from "../store/theme.svelte"
  import { transparency } from "../store/transparency.svelte"

  let {
    sessionId, exitCode = undefined, active = true, shell = "posix", onrestart, onsnapshot,
  }: {
    sessionId: number | null
    exitCode?: number | null | undefined
    /** False while the pane's workspace is a hidden layer. The WebGL renderer
     *  is only held while visible: WebView2 keeps ~16 live WebGL contexts, and
     *  one per mounted pane across every open workspace runs past that. */
    active?: boolean
    /** The pane's shell family, so a dropped path is quoted the way that
     *  shell reads it. */
    shell?: ShellKind
    onrestart?: () => void
    /** Plain-text tail of the screen, delivered at most every SNAPSHOT_MS and
     *  only after new output — feeds the agent's shared `<Name>.log`. */
    onsnapshot?: (lines: string[]) => void
  } = $props()

  const SNAPSHOT_MS = 2000
  const SNAPSHOT_LINES = 300
  // Set by every write, cleared by the snapshot: an idle pane costs nothing.
  let dirty = false

  function snapshot() {
    if (!dirty || !term || !onsnapshot) return
    dirty = false
    const buf = term.buffer.active
    const lines: string[] = []
    for (let i = Math.max(0, buf.length - SNAPSHOT_LINES); i < buf.length; i++) {
      lines.push(buf.getLine(i)?.translateToString(true) ?? "")
    }
    onsnapshot(lines)
  }

  let host: HTMLDivElement
  let term: Terminal | null = null
  let fitAddon: FitAddon | null = null
  let attached: number | null = null
  let kitty: ReturnType<typeof attachKittyKeyboard> | null = null
  let search: SearchAddon | null = null

  // Find bar (Ctrl+Shift+F), the Windows Terminal way: Enter / Shift+Enter
  // step through the matches, Esc closes and hands the keyboard back.
  let findOpen = $state(false)
  let findQuery = $state("")
  let findCase = $state(false)
  let findResult = $state<{ index: number; count: number } | null>(null)
  let findInput = $state<HTMLInputElement | null>(null)

  function findOptions(incremental: boolean): ISearchOptions {
    const dark = theme.current === "dark"
    return {
      caseSensitive: findCase,
      incremental,
      decorations: {
        matchBackground: dark ? "#5a4a1a" : "#ffe58a",
        matchOverviewRuler: "#d4a72c",
        activeMatchBackground: dark ? "#b8860b" : "#ffb020",
        activeMatchColorOverviewRuler: "#ff8c00",
      },
    }
  }

  function openFind() {
    // Whatever is selected is most likely what the user wants to find.
    const sel = term?.getSelection()
    if (sel && !sel.includes("\n") && sel.length <= 200) findQuery = sel
    findOpen = true
    queueMicrotask(() => {
      findInput?.focus()
      findInput?.select()
      if (findQuery) runFind("next", true)
    })
  }

  function closeFind() {
    findOpen = false
    findResult = null
    search?.clearDecorations()
    term?.focus()
  }

  function runFind(dir: "next" | "prev", incremental = false) {
    if (!search) return
    if (!findQuery) {
      search.clearDecorations()
      findResult = null
      return
    }
    if (dir === "next") search.findNext(findQuery, findOptions(incremental))
    else search.findPrevious(findQuery, findOptions(false))
  }

  /** Keys typed in the find box belong to it alone — bound natively for the
   *  reason PaneHeader's rename box is: the grid's keydown listener would see
   *  a delegated event first. */
  function findKeys(el: HTMLInputElement) {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === "Escape") {
        e.preventDefault()
        closeFind()
      } else if (e.key === "Enter") {
        e.preventDefault()
        runFind(e.shiftKey ? "prev" : "next")
      } else if (isFindChord(e)) {
        e.preventDefault()
        el.select()
      }
    }
    el.addEventListener("keydown", onKey)
    return { destroy: () => el.removeEventListener("keydown", onKey) }
  }
  let noticeShown = false
  const encoder = new TextEncoder()

  /** Updates the DOM geometry only; never touches the PTY. Safe mid-drag. */
  export function fit() {
    if (!term || !fitAddon || !host?.isConnected || host.clientWidth < 2) return
    fitAddon.fit()
  }

  /** Matches the PTY size to the last fit(). Called once when a drag ends. */
  export function syncSize() {
    if (!term || attached === null) return
    void resizeSession(attached, term.cols, term.rows)
  }

  export function focus() {
    term?.focus()
  }

  /**
   * Drop a file on the terminal and get its quoted path at the cursor, like
   * every native terminal. Tauri delivers the drop to the whole window, so each
   * pane hit-tests the point itself: elementFromPoint skips `visibility:hidden`
   * and `pointer-events:none` nodes, which is what keeps a background workspace
   * layer or an open dialog from swallowing the drop.
   */
  function handleDrop(drop: FileDrop) {
    if (!term || attached === null || exitCode !== undefined) return
    const hit = document.elementFromPoint(drop.x, drop.y)
    if (!hit || !host.contains(hit)) return
    const text = dropText(drop.paths, shell)
    if (!text) return
    term.focus()
    void writeSession(attached, encoder.encode(text))
  }

  onMount(() => {
    term = new Terminal({
      fontFamily: TERM_FONT,
      fontSize: termFontSize(TERM_FONT_SIZE, fontScale.level),
      theme: termTheme(),
      allowTransparency: transparency.translucent,
      cursorBlink: true,
      scrollback: 5000,
      allowProposedApi: true,
    })
    // Returning false makes xterm skip the key entirely — it neither writes it to
    // the shell nor calls preventDefault, so the event stays live for the rest of
    // the app and for the WebView's own handling.
    term.attachCustomKeyEventHandler((e) => {
      if (e.type !== "keydown") return true
      if (isFindChord(e)) {
        e.preventDefault()
        openFind()
        return false
      }
      // Font-size accelerators belong to the window handler in App.svelte, not the
      // shell, where Ctrl+- and Ctrl+0 would arrive as ordinary control input.
      if (fontAction(e) !== null) return false
      // Arranging panes is the grid's business, and the grid listens for the
      // bubbled keydown — returning false leaves the event live all the way up.
      if (isClosePaneChord(e) || isMaximizePaneChord(e) || isMinimizePaneChord(e)) return false
      // Moving focus between panes is the grid's business too.
      if (isFocusNextPaneChord(e) || isFocusPrevPaneChord(e)) return false
      // Window-level shortcuts (new terminal, settings, help…) belong to App.svelte.
      if (isAppShortcut(e)) return false
      const clip = clipboardAction(e, term?.hasSelection() ?? false)
      if (clip !== null) {
        // Match Windows Terminal: a copy consumes the selection, so the next Ctrl+C
        // is an interrupt again. The copy event fires after this handler returns,
        // hence the deferral.
        if (clip === "copy") setTimeout(() => term?.clearSelection(), 0)
        return false
      }
      // An application that turned on the kitty keyboard protocol gets Esc and
      // modified keys as CSI u, which ConPTY passes through untouched. That
      // also covers Ctrl+Enter and friends, so it comes before win32 mode.
      // The keypress/input that would follow is cancelled, or AltGr-like
      // chords would also arrive as text.
      if (!e.isComposing && e.keyCode !== 229 && kitty && exitCode === undefined) {
        const seq = kitty.encode({
          key: e.key, code: e.code, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey,
          altKey: e.altKey, metaKey: e.metaKey, altGraph: e.getModifierState("AltGraph"),
        })
        if (seq !== null) {
          e.preventDefault()
          term?.input(seq, true)
          return false
        }
      }
      // Chords whose modifier a plain VT stream would drop — Ctrl+Enter and
      // friends — go to ConPTY as full key events instead of xterm's encoding.
      const win32 = win32KeySequence(e)
      if (win32 === null) return true
      if (attached !== null && exitCode === undefined) {
        void writeSession(attached, encoder.encode(win32))
      }
      return false
    })
    fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    search = new SearchAddon({ highlightLimit: 1000 })
    term.loadAddon(search)
    search.onDidChangeResults(({ resultIndex, resultCount }) => {
      findResult = { index: resultIndex, count: resultCount }
    })
    // Ctrl+click opens a link, as in Windows Terminal; a plain click stays a
    // click, so selecting text across a URL still works.
    term.loadAddon(
      new WebLinksAddon((event, uri) => {
        if (event.ctrlKey || event.metaKey) void openUrl(uri).catch(() => {})
      }),
    )
    term.open(host)
    fit()
    // Protocol replies are terminal reports, so they take the same onData path
    // as xterm's own (DA, DSR): dropped while no session is attached, which
    // keeps a history replay from answering queries a second time.
    kitty = attachKittyKeyboard(term, (data) => term?.input(data, false))

    term.onData((data) => {
      if (exitCode !== undefined) {
        if (data === "\r" || data === "\n") onrestart?.()
        return
      }
      if (attached !== null) void writeSession(attached, encoder.encode(data))
    })

    const ro = new ResizeObserver(() => fit())
    ro.observe(host)

    term.onWriteParsed(() => (dirty = true))
    const snapTimer = setInterval(snapshot, SNAPSHOT_MS)

    // The listener registration is async, so a pane unmounted before it lands
    // must still be able to cancel it.
    let unlistenDrop: (() => void) | null = null
    let dropCancelled = false
    void onFileDrop(handleDrop)
      .then((un) => (dropCancelled ? un() : (unlistenDrop = un)))
      .catch(() => {})

    return () => {
      dropCancelled = true
      unlistenDrop?.()
      clearInterval(snapTimer)
      ro.disconnect()
      disableWebgl()
      if (attached !== null) void detachSession(attached).catch(() => {})
      kitty?.dispose()
      kitty = null
      term?.dispose()
      term = null
      fitAddon = null
      search = null
      attached = null
    }
  })

  let webgl: WebglAddon | null = null

  function enableWebgl() {
    if (webgl || !term) return
    try {
      const addon = new WebglAddon()
      addon.onContextLoss(() => {
        addon.dispose()
        if (webgl === addon) webgl = null
      })
      term.loadAddon(addon)
      webgl = addon
    } catch {
      // Without WebGL xterm falls back to its DOM renderer; not an error.
    }
  }

  function disableWebgl() {
    webgl?.dispose()
    webgl = null
  }

  // Hold a WebGL context only while the pane is on screen; a hidden layer
  // renders nothing, and the DOM renderer keeps its buffer intact meanwhile.
  $effect(() => {
    const visible = active
    if (!term) return
    if (visible) enableWebgl()
    else disableWebgl()
  })

  // On a sessionId change: detach from the old one, replay the ring buffer, attach the new one.
  $effect(() => {
    const id = sessionId
    if (!term) return
    if (attached !== null && attached !== id) {
      void detachSession(attached).catch(() => {})
      attached = null
    }
    if (id === null || attached === id) return

    let cancelled = false
    void (async () => {
      const history = await getBuffer(id)
      if (cancelled || !term) return
      term.reset()
      // The history replayed below re-runs any push the application made.
      kitty?.state.reset()
      noticeShown = false
      // Fresh decoder per attach to avoid partial multi-byte state from a previous stream.
      const histDecoder = new TextDecoder()
      const streamDecoder = new TextDecoder()
      if (history.length > 0) term.write(histDecoder.decode(history))
      // Re-emit the exit notice after history rehydration so it is not lost on workspace
      // switch. The notice lives only in the client-side xterm buffer (not in the Rust ring
      // buffer), so it must be written again each time the pane is reattached while dead.
      if (exitCode !== undefined) {
        noticeShown = true
        term.write(exitNotice(exitCode ?? null, locale.current))
      }
      await attachSession(id, (bytes) => term?.write(streamDecoder.decode(bytes, { stream: true })))
      if (cancelled) {
        void detachSession(id).catch(() => {})
        return
      }
      attached = id
      fit()
      syncSize()
    })()

    return () => {
      cancelled = true
    }
  })

  // When the font scale changes, font size, cell count and PTY update together.
  // Assigning fontSize forces xterm to redraw with the new cell geometry;
  // fit() fixes the column/row count and syncSize() the shell's own size.
  $effect(() => {
    const size = termFontSize(TERM_FONT_SIZE, fontScale.level)
    if (!term || term.options.fontSize === size) return
    term.options.fontSize = size
    fit()
    syncSize()
  })

  // When the app theme changes, update the xterm palette live. Building a new
  // terminal would drop the scrollback and the attached session; only
  // options.theme is assigned.
  $effect(() => {
    const palette = termTheme()
    if (!term) return
    term.options.theme = palette
  })

  // See-through window: xterm must stop painting its own opaque background.
  // The WebGL renderer builds its glyph atlas for one mode, so it is reloaded
  // when the mode flips (a slider drag within the translucent range does not).
  $effect(() => {
    const translucent = transparency.translucent
    if (!term || term.options.allowTransparency === translucent) return
    term.options.allowTransparency = translucent
    if (webgl) {
      disableWebgl()
      enableWebgl()
    }
  })

  /** The palette for the current theme; with a see-through window its
   *  background is cleared so the pane's CSS tint and the backdrop show. */
  function termTheme() {
    const palette = TERM_THEMES[theme.current]
    return transparency.translucent ? { ...palette, background: "#00000000" } : palette
  }

  // When the process dies, print the notice line once.
  $effect(() => {
    if (exitCode === undefined || noticeShown || !term) return
    noticeShown = true
    // Whatever the dead process asked for no longer applies.
    kitty?.state.reset()
    term.write(exitNotice(exitCode ?? null, locale.current))
  })
</script>

<div class="pane" class:dead={exitCode !== undefined}>
  <div class="host" bind:this={host}></div>
  {#if findOpen}
    <div class="find" role="search">
      <input
        bind:this={findInput}
        bind:value={findQuery}
        use:findKeys
        type="text"
        spellcheck="false"
        placeholder={t("find.placeholder")}
        aria-label={t("find.placeholder")}
        oninput={() => runFind("next", true)}
      />
      <span class="count" aria-live="polite">
        {#if findQuery && findResult}
          {findResult.count === 0
            ? t("find.none")
            : findResult.index < 0
              ? t("find.many", { count: findResult.count })
              : `${findResult.index + 1}/${findResult.count}`}
        {/if}
      </span>
      <button
        type="button"
        class:on={findCase}
        aria-pressed={findCase}
        title={t("find.case")}
        aria-label={t("find.case")}
        onclick={() => {
          findCase = !findCase
          runFind("next", true)
          findInput?.focus()
        }}>Aa</button
      >
      <button type="button" title={t("find.prev")} aria-label={t("find.prev")} onclick={() => runFind("prev")}>
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 7.5l3-3 3 3" /></svg>
      </button>
      <button type="button" title={t("find.next")} aria-label={t("find.next")} onclick={() => runFind("next")}>
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" /></svg>
      </button>
      <button type="button" title={t("find.close")} aria-label={t("find.close")} onclick={closeFind}>
        <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" /></svg>
      </button>
    </div>
  {/if}
</div>

<style>
  .pane {
    position: relative;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    background: var(--surface-pane);
  }
  .pane.dead::after {
    content: "";
    position: absolute;
    inset: 0;
    background: rgb(0 0 0 / 0.18);
    pointer-events: none;
  }
  .find {
    position: absolute;
    top: 6px;
    right: 14px;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 3px 4px 3px 6px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    box-shadow: 0 4px 14px rgb(0 0 0 / 0.25);
  }
  .find input {
    width: 180px;
    padding: 3px 6px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--surface-pane);
    color: var(--text-1);
    font: inherit;
    font-size: calc(12px * var(--font-scale, 1));
    outline: none;
  }
  .find input:focus {
    border-color: var(--accent);
  }
  .find .count {
    min-width: 54px;
    padding: 0 4px;
    color: var(--text-3);
    font-family: var(--font-mono);
    font-size: calc(10.5px * var(--font-scale, 1));
    text-align: center;
    white-space: nowrap;
  }
  .find button {
    display: grid;
    place-items: center;
    min-width: 22px;
    height: 22px;
    padding: 0 3px;
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text-2);
    font: inherit;
    font-size: calc(10.5px * var(--font-scale, 1));
    font-weight: 600;
    cursor: pointer;
  }
  .find button:hover {
    background: color-mix(in srgb, var(--text-1) 10%, transparent);
    color: var(--text-1);
  }
  .find button.on {
    color: var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, transparent);
  }
  .find svg {
    width: 12px;
    height: 12px;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
  }
  .host {
    width: 100%;
    height: 100%;
    padding: 4px 0 0 6px;
  }
</style>
