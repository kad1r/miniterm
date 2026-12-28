# Changelog

Every released version of miniterm, newest first.

This file ships inside the app: the **About** tab in Settings shows the entry whose
version matches the running build, so it is also what `gh release create --notes-file`
should be pointed at. Keep the format — `## <version> — <date>`, `### section`,
`- bullet`, plain paragraphs, `**bold**` and `` `code` `` inline. Nothing else is rendered.

## 0.19.1 — 2026-12-28

### Improvements

- **Less graphics memory.** A pane with no output for a minute, that you are not
  using, gives its graphics memory back and takes it again on the next output,
  click or hover. Panes hidden under a maximized one no longer hold any.

### Fixes

- Graphics memory of panes in background workspaces is now released right away.
- A pane resized while it was hidden gets the right number of columns when it
  comes back on screen.

## 0.19.0 — 2026-12-28

### New

- **RAM per pane.** The pane header shows how much memory everything running in
  that pane holds: the shell, Claude, dev servers and whatever they started.
- **miniterm's own share.** The status bar shows what miniterm itself uses without
  the programs in the panes. Task Manager adds them all up under miniterm.

## 0.18.0 — 2026-12-09

### New

- **Search in a terminal.** `Ctrl+Shift+F` opens a search bar in the focused pane,
  with a live match count, match case, and `Enter` / `Shift+Enter` to step through
  the results.
- **Clickable links.** `Ctrl+Click` on an `http(s)` link in terminal output opens
  it in your browser. Other kinds of links and file paths are never opened.
- **Claude conversations survive a restart.** When miniterm opens again, each
  Claude pane starts with `claude --resume` on the conversation it had. Needs the
  agent-status hook; turn it off under Settings → AI tools.
- **Context and cost in the pane header.** A Claude pane shows how full its
  context window is and an estimate of the conversation's cost at API list prices,
  subagents included. On a Pro/Max plan this is not what you pay.
- **Git in the pane header.** The workspace folder's branch, the number of changed
  files and how far it is ahead of or behind its upstream.
- **A chime when an agent needs you.** A short sound plays with the notification
  when an agent waits for you or finishes. Turn it off, or test it, under
  Settings → AI tools.

### Fixes

- **Terminals are see-through too.** With the window opacity below 100%, the text
  area of every terminal stayed solid black. It now lets the backdrop show like
  the rest of the window, and panes get a glass look: lighter hairline borders and
  a see-through header bar.

## 0.17.0 — 2026-12-02

### New

- **See-through window.** Settings → Appearance has a **Window opacity** slider
  (30–100%). Below 100% the desktop shows through the sidebar and the terminals;
  dialogs, menus and inputs stay solid so they remain readable.
- **Background effect.** Choose **Blur** (Acrylic: whatever is behind the window,
  blurred), **Mica** (a soft tint from your wallpaper) or **None** (plain
  see-through). At 100% opacity no effect is applied, so the default look and
  speed are unchanged.
- **A note when Windows blocks it.** Blur and Mica need Windows' **Transparency
  effects** switch. When it is off they would show as flat grey, so miniterm
  turns them off, uses plain see-through instead and tells you where the switch is.

## 0.16.2 — 2026-11-24

### Fixes

- **The update buttons in About look like buttons again.** **Check for updates** and
  **Download & install** rendered as plain grey system buttons; they now carry the
  same orange tint as the sidebar's new-workspace button.

## 0.16.1 — 2026-11-23

### Fixes

- **Text size reads `100%` in English.** Settings → Appearance put the percent sign
  first in every language; it now follows the interface language.
- **The sidebar font preview shows the running version** instead of a fixed `v0.15.0`.

## 0.16.0 — 2026-11-20

### Sidebar font

- **Pick the sidebar's fonts in Settings → Appearance.** One picker sets the text,
  another the monospace figures (version, pomodoro time, counters). Each lists 20
  popular Google Fonts, shown in their own face, with a live preview.
- **All 20 are bundled**, Turkish characters included: nothing is downloaded, and
  only the font you choose is loaded.
- **Or use a font installed on your machine.** System font… suggests the installed
  fonts and also accepts a typed name.
- The sidebar now defaults to **Roboto** with **Roboto Mono**.

## 0.15.0 — 2026-11-20

### Message log

- **Every prompt you typed into Claude Code, in one list.** Open it from the
  speech-bubble button in the sidebar footer. It covers every project and session
  on this machine, older ones included, read from Claude Code's own transcripts.
- **Score, tokens, time and model per prompt.** Each prompt gets the prompt-score
  mod's 0–100 score; click it for the per-dimension breakdown, the input, output,
  cache and subagent tokens, the time to the first reply and to the end of the
  turn, and the models and tool calls the turn used.
- **Search, filter and sort** by text, project, model and session, and sort by
  date, score, tokens or reply time.
- **A Models tab** shows how much each model was used: its share of tokens, the
  prompts it led, main and subagent calls, average score and median reply time.

### Interface

- **The sidebar uses JetBrains Mono.**

## 0.14.0 — 2026-11-19

### Shortcuts

- **Ctrl+1 … Ctrl+9 switch workspaces.** The number is the workspace's position in
  the sidebar, counting those inside folders. It works with focus in a terminal
  too, and while the task board is open it shows that workspace's board.

## 0.13.0 — 2026-11-19

### Task board

- **A kanban board for every workspace.** Open it from the board icon in the title
  bar or by right-clicking a workspace. It starts with To Do, In Progress, Test and
  Done; add your own columns, rename, reorder, recolour or delete them. Deleting a
  column moves its cards to the neighbouring one.
- **Cards with tags and due dates.** Add cards from the bottom of a column, drag
  them between columns, and click one to edit its title, notes, tags and due date.
  A due date turns amber when it is close and red once it has passed.
- Terminals keep running while the board is open and are exactly as you left them
  when you switch back.

### Interface

- **miniterm draws its own title bar.** The stock Windows bar is replaced by a slim
  strip in the sidebar's colour that shows the active workspace's name. Dragging,
  double-click maximise and snapping to screen edges work as before.
- **The new-workspace window fits its contents.** A long directory path used to push
  the right-hand column out of view; columns now shrink, wrap long paths and stack
  when there is no room for both.
- Cancel and Create sit side by side in the new-workspace and layout windows.

## 0.12.2 — 2026-11-06

### Terminal

- **Esc works every time in Claude Code.** miniterm now speaks the kitty keyboard
  protocol, like Windows Terminal 1.25. Programs that ask for it get Esc as an
  unambiguous key instead of a bare escape byte they had to guess at, which is why
  Esc used to be ignored now and then. Shift+Enter, Ctrl+Enter and Ctrl/Alt
  chords are sent the same way. AltGr typing is unaffected.

## 0.12.1 — 2026-10-28

### Interface

- Workspace rows in the sidebar are a little taller, so the list is easier to scan
  and to hit with the mouse.

## 0.12.0 — 2026-10-28

### Agent status

- **See which agent needs you.** Every pane shows whether its agent is working,
  waiting for you or done, with the number of subagents still running. The sidebar
  dot follows the most urgent pane, and a pane that asked something or finished
  while you were elsewhere keeps an amber outline until you click into it.
- **Windows notification and taskbar flash** when an agent in a hidden workspace,
  or while miniterm is in the background, needs you or finishes. Both can be
  switched off under Settings → AI tools.
- Claude Code reports its state through a hook installed from Settings → AI tools.
  miniterm shows exactly what it adds to `~/.claude/settings.json`, keeps your own
  settings and hooks, saves a backup first and writes nothing until you confirm.
  The hook does nothing in Claude sessions started outside miniterm. Other tools get
  an active / idle hint from their output.

## 0.11.2 — 2026-09-30

### Security

- **Dropping a file is safe in every shell.** A dropped path used to be wrapped in
  double quotes, which PowerShell and Git Bash still expand — a file named
  `a $(Start-Process calc).txt` would run that command once you pressed Enter. Paths
  are now quoted the way the pane's own shell reads them: single quotes for
  PowerShell and bash, double quotes only for cmd.
- The updater only ever launches the installer it downloaded itself, and follows
  redirects to GitHub hosts only.

### Faster with many workspaces open

- Terminals in hidden workspaces now release their **WebGL** renderer and take it
  back when you return. With many workspaces open, panes used to run past the
  WebView's limit and silently fall back to a much slower renderer.

### Fixes

- Pressing a pane shortcut such as `Ctrl+Shift+W` while renaming an agent no longer
  closes the pane.
- An agent named "roster" no longer collides with the shared `roster.md` file.

### Under the hood

- Tauri 2.12 and updated Svelte and Vite.

## 0.11.1 — 2026-09-30

### Fixes

- The example path in the new-workspace wizard and in Settings → Directories now
  reads `C:\projects\api` instead of showing every backslash twice.

## 0.11.0 — 2026-09-30

### Named agents that can see each other

Every terminal now has an **agent name**, shown as a chip in its header. Names are
**unique across all workspaces** — Greek gods first (Zeus, Hera, Athena…), then Norse
gods (Odin, Thor, Loki…) — so "Athena" always means exactly one pane. Double-click
the chip to rename it; a name already in use anywhere is refused.

Agents in the same workspace can now **work together**. Each workspace keeps a
shared folder with a `roster.md` (who is here, which tool, whether it is running),
a `<Name>.log` per agent with the recent output of its terminal, refreshed every
few seconds, and an `inbox/<Name>.md` for messages. Ask one agent what another is
doing and it can read that agent's log; ask it to hand something over and it
leaves a note in the other's inbox.

The new **@** button in a pane's header types a one-line introduction into the
agent's prompt — its name, its teammates and where the shared folder is — without
pressing Enter, so you can read it before sending. Every terminal also starts with
`MINITERM_AGENT`, `MINITERM_WORKSPACE` and `MINITERM_AGENTS_DIR` set.

### A pomodoro timer in the sidebar

A new **hourglass** button at the bottom of the sidebar opens a pomodoro timer. Pick
**25 min**, **45 min**, **1 h** or type your own length, then start, pause or reset.
Once it runs, an animated hourglass and a large countdown take over the panel.

While a session is on, a row pinned above the footer shows the time left. Its border
is **drawn in as time passes**, shifting from red through orange and amber toward
green, and closes into a full green outline when the session ends — along with a
short chime and a notification. The timer keeps real time even when the window is
in the background.

### Roomier sidebar

Workspace rows in the sidebar are a little taller, so the list is easier to scan
and to hit.

## 0.10.0 — 2026-09-23

### Stay up to date, from inside the app

miniterm now **checks for updates on its own**. Every time it starts it quietly
asks GitHub whether a newer release exists; if one does, a small **banner** slides
in at the top of the window. Nothing interrupts you — when you are already on the
latest build, or the check cannot reach GitHub, it stays silent.

You can also check on demand from **Settings → About** with the new **Check for
updates** button, which reports the result right there — up to date, a new version,
or an error.

### One click to install

When an update is available, choosing **Download** fetches the new installer with a
live progress readout. Once it is ready miniterm asks to **close and install**; on
your confirmation it launches the installer and exits. The update is never forced
and never runs behind your back — you decide when to download and when to install.

## 0.9.0 — 2026-09-22

### A new look, and a light theme

miniterm has been reskinned end to end. A **light theme** joins the dark one, and
you can switch between them from the toggle at the bottom of the sidebar — the
choice is remembered between runs. Every terminal palette follows the switch
live, without tearing down the running shells.

The typeface is now **Geist** for the interface and **JetBrains Mono** for the
terminals, both bundled with the build so nothing is fetched at runtime.

### Sidebar carries the controls

The sidebar gains a **search box** that filters your workspaces as you type, an
accent **new-workspace** button, and status dots with a live terminal count on
each row. Its footer holds the collapse, theme and settings controls, plus the
running version.

### A tidier window

The old top bar is gone: the theme and settings toggles moved into the sidebar,
so the terminals get the full height of the window. Panes are rounded, the
focused pane is marked with an accent border, and a slim **status bar** along the
bottom shows the shell, the session tally, the font size and the language.

## 0.8.0 — 2026-09-21

### Sidebar reordering works again

Dragging a workspace or folder to reorder it now works. It never fired before:
Tauri's own drag-and-drop handler — the one that lets you drop a file onto a
terminal — sits in front of the WebView on Windows and swallows every native
drag, so the sidebar's HTML5 drag-and-drop never saw one. The reorder is now
built on pointer events, which that handler leaves alone. A short drag still
reads as a plain click, so selecting and expanding rows is unchanged.

### A header on every pane

Each terminal now has a small header bar instead of buttons that floated over
the top-right corner of the text. The **minimize**, **maximize** and **close**
controls live there, so they can no longer land on top of what you are typing.

The header also names the workspace's directory — the folder in bold, with the
full path beside it — so you can tell panes apart at a glance.

### Sidebar polish

Workspace rows are a little taller, and their names sit against the left edge
with a small margin.

## 0.7.0 — 2026-09-17

### Keyboard shortcuts

miniterm now has its own set of shortcuts, and an **F1** panel that lists them.
They all use `Ctrl+Shift` chords or function keys, so the program running inside
a terminal keeps every binding of its own — `Ctrl+C`, `Esc`, the arrows and the
rest still go straight through to the shell.

- **`Ctrl+Shift+N`** opens the new-workspace wizard; **`Ctrl+Shift+T`** adds a
  terminal to the workspace you are in.
- **`Ctrl+Tab`** and **`Ctrl+Shift+Tab`** move the keyboard to the next or
  previous terminal in the grid.
- **`Ctrl+,`** opens or closes settings.
- **`F1`** shows the full list, grouped and with a reminder that everything else
  belongs to the terminal.

The pane chords that already existed — `Ctrl+Shift+W` to close, `Ctrl+Shift+M`
to minimize, `Ctrl+Shift+Z` to maximize — and `F2` to rename are on the panel too.

## 0.6.1 — 2026-09-14

### Security hardening

A round of defence-in-depth after an internal security pass. Nothing here
changes what the app does; it closes doors that were open but unused.

- The window now runs under a **Content-Security-Policy** instead of none, so
  the WebView will only ever load the bundled assets and talk to miniterm's own
  backend — a bundled page cannot reach out to the network.
- **Saved workspaces are validated on write, not just on read.** The same
  depth-and-shape limits that clean a config when it is loaded now also run
  before it is saved, so a malformed tree can never reach disk.
- A terminal's **startup command has embedded line breaks stripped** before it
  is typed in, so it is always the single line you configured.

## 0.6.0 — 2026-09-14

### A different AI tool in every terminal

A workspace used to pick one AI tool for its whole grid. Running Claude in two panes,
Gemini in a third and a plain shell in a fourth meant three separate workspaces pointed
at the same directory.

- The **new workspace** wizard now shows a row per terminal once you ask for more than
  one. Leave them alone and they all follow the workspace tool; change one and only that
  pane changes.
- **Add terminal** offers the same choice for the panes it is about to create. The ones
  already running are shown but locked: a terminal's command is typed into it when it
  starts, so re-pointing it afterwards would change the label without changing what is
  running.
- Deleting a tool in Settings now clears it from individual panes too, not just from the
  workspaces that had it as their default.

Existing workspaces are untouched and keep running exactly one tool, which is still the
default any pane falls back to.

### The SmartScreen warning is documented

Installing miniterm shows `Windows protected your PC` with an unknown publisher. The
README now says what to click and why it happens — the installer is not code-signed,
and a certificate is a recurring cost the project does not carry. Nothing about the
warning changed; it was simply undocumented.

## 0.5.0 — 2026-09-14

### Minimize and maximize a terminal

A pane now carries window-style controls instead of a lone close button.

- **Ctrl+Shift+Z** blows the focused pane up to fill the whole workspace, and the same
  chord puts it back — the way tmux's `prefix z` works.
- **Ctrl+Shift+M** sends the focused pane to a strip below the grid. Click it there to
  bring it home.

Minimizing is not resizing. A fixed grid cannot shrink one cell without deforming its
whole row and column, so the pane leaves the grid rather than shrinking inside it.

A minimized terminal keeps running, scrollback and all, which means it still counts
against the six-terminal limit. **Add terminal** and **Change layout** reserve a place
for it, so it always has somewhere to come back to.

### An About tab in Settings

Settings now tells you which version you are running and what went into it. The version
is read from the installed build itself, and the notes ship inside the app, so they are
right even with no network and even on a build you made yourself.

## 0.4.0 — 2026-09-11

### Change a workspace's grid layout

Right-click a workspace in the sidebar and pick **Change layout**. A 2×2 can become a
1×4 without deleting anything — every shell keeps running, scrollback and all, and the
panes just re-arrange.

- The layout picker is no longer decoration: **Apply** follows whether anything changed
  at all, count or shape.
- A workspace at the six-terminal limit can still be reshaped — 1×6, 2×3, 3×2 and 6×1
  are all on offer.
- **Add terminal** is unchanged; it still opens on one more than today.

## 0.3.0 — 2026-09-11

### Close a terminal

Every pane now has a close button in its corner, and **Ctrl+Shift+W** does the same
thing from the keyboard — the chord Windows Terminal uses.

The grid closes ranks behind the pane that left. The layout keeps the orientation it
had, so a column of three becomes a column of two rather than flipping on its side. The
last terminal has no close button: an empty workspace would have nothing to show, and
removing the workspace is still the sidebar's job.

### Focus comes back where you left it

Each workspace remembers the pane that last held the keyboard and hands it back when you
return to it. Close the focused pane and the caret stays in that cell, which is now the
pane that took its place.

The first terminal is also focused on startup, so there is no longer a click needed
before typing.

### Fixes

- Switching workspaces no longer sprays `[?9001h` into whatever is running in the pane.
  ConPTY's win32-input-mode was being re-sent on every attach; it is now enabled once,
  when the session is created.
- Panes that survive a relayout now resize their shell as well as their own view.
  Previously only the panes whose session changed were told about the new geometry, so
  `clear` and full-screen programs could render at the old grid's size.

## 0.2.0 — 2026-09-11

First tagged build of miniterm — a multi-workspace terminal for running AI CLI sessions
side by side on Windows.

- **Add terminals to an existing workspace.** Right-click a workspace in the sidebar and
  pick **Add terminal** to walk the same layout picker the wizard uses, up to six panes.
- **Ctrl+Enter reaches the shell.** Modified chords are now sent to ConPTY as real key
  events, so PSReadLine inserts a continuation line instead of submitting the command.
- **Upgrades keep your settings.** Installing a newer version no longer offers to delete
  saved workspaces and directory shortcuts; that only happens on a deliberate uninstall.
- **Information toasts dismiss themselves** after three seconds. Errors still wait for you.
- Roomier sidebar rows.
