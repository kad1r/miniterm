<div align="center">

<img src="docs/icon.png" alt="miniterm" width="96" />

# miniterm

**A multi-workspace terminal for running several AI CLI sessions side by side.**

Runs Claude Code, Gemini CLI and friends in one window, in a grid layout,
each workspace in its own directory.

Windows · macOS · Linux — Tauri 2 + Svelte 5 + xterm.js

[Türkçe](README.tr.md) · **English**

</div>

![A 2×2 workspace — two Claude Code agents, a Gemini agent and a shell, each pane tagged with its agent name and status (done, working with 2 subagents, waiting for you); the sidebar dots roll the status up per workspace](docs/screenshots/workspace-grid.png)

---

## Why

Running an AI CLI across several repos — or several branches of one repo — means
a pile of hand-opened terminal tabs. Keeping track of which tab sits in which
directory, and which one is still working, is left to you.

miniterm turns that around: you define a **workspace** — a directory, a grid
layout, a tool per terminal — and the app sets the rest up. Switching between workspaces does
not kill processes; they keep running in the background and the output picks up
where it left off when you come back.

## What it does

**Workspaces**
- Tree view on the left; group with folders up to 5 levels deep, move by
  drag and drop
- Each workspace = one directory + a grid of 1–6 terminals (1×2, 2×2, 2×3 …
  layouts)
- **Each terminal picks its own AI tool** — two Claude panes, a Gemini pane and
  a plain shell can share one grid. The workspace tool is the default the rest
  fall back to
- The chosen command is typed into the terminal on start, never passed as an
  argument
- Split lines resize by dragging; the ratio is stored with the workspace
- The sidebar has a **search box** that filters workspaces as you type, an accent
  new-workspace button, and status dots with a live terminal count on each row
- The sidebar collapses; when collapsed, workspaces shrink to an icon rail with
  status dots

**Sessions**
- Processes in hidden workspaces stay alive
- Output is held in a 256 KB ring buffer per session on the Rust side; on return
  the screen is redrawn from that buffer
- When a process dies the pane dims and prints an info line — Enter restarts it
- **Claude conversations carry over a restart:** close miniterm and open it again,
  and each Claude pane starts with `claude --resume` on the conversation it had.
  Needs the agent-status hook; can be turned off under Settings → AI tools
- The dot in the sidebar shows status: running / exited / stopped, and for
  agents also waiting / done-but-unseen / working (see **Agents**)

**Native terminal behaviour**
- `Ctrl+C` copies when there is a selection, otherwise sends SIGINT — copying
  consumes the selection, so the next `Ctrl+C` interrupts again
- `Ctrl+V`, `Ctrl+Shift+V` and `Shift+Insert` paste; the right-click menu works too
- Drop a file or folder and the full path is typed at the cursor, quoted for the
  shell (Windows paths with spaces, UNC paths, POSIX quote escaping)
- `Ctrl` + `+` / `−` / `0` and `Ctrl` + wheel change the font size; only the
  terminal scales, not the window chrome
- `F2` renames the selected workspace
- `Ctrl+1` … `Ctrl+9` switch to the workspace at that position in the sidebar
- `Ctrl+Shift+F` opens a **search bar** in the focused terminal: live match
  count, match case, `Enter` / `Shift+Enter` for next / previous, `Esc` to close
- **Links in terminal output are clickable:** `Ctrl+Click` opens an `http(s)` link
  in the default browser. Other schemes and file paths are never opened

**Agents**
- Every pane gets an **agent name**, shown as a chip in its header and unique
  across all workspaces — Greek gods first (Zeus, Hera, Athena…), then Norse
  (Odin, Thor, Loki…). Double-click the chip to rename
- Each workspace keeps a shared folder: `roster.md` (who is here and how to
  collaborate), a `<Name>.log` with the recent output of each pane, and
  `inbox/<Name>.md` for messages — so one agent can read what another is doing
  and hand work over
- The **@** button in a pane header types a one-line introduction into the
  prompt, without pressing Enter. Every shell starts with `MINITERM_AGENT`,
  `MINITERM_WORKSPACE` and `MINITERM_AGENTS_DIR` set
- **Agent status:** each pane shows whether its agent is *working*, *waiting for
  you* or *done*, with the number of running subagents. The sidebar dot follows
  the most urgent pane — waiting (amber), finished but not seen yet (accent),
  working (green ring) — and the pane that needs you gets an amber outline until
  you click into it. Claude Code reports this through a hook you install from
  Settings → AI tools; miniterm shows what it adds to `~/.claude/settings.json`,
  backs the file up first and writes only after you confirm. Other tools get an
  active / idle hint from their output
- When an agent in a hidden workspace, or while miniterm is in the background,
  needs you or finishes, a **Windows notification** pops up and the taskbar
  button flashes, along with a short **chime** (falling when it waits for you,
  rising when it is done). Each can be turned off under Settings → AI tools
- **Context and cost in the pane header:** a Claude pane shows how full its
  context window is as a small meter, and what the conversation would cost at
  API list prices (subagents included). On a Pro/Max plan that is not what you
  pay; it is a yardstick for how heavy a conversation is
- **Git at a glance:** the pane header shows the workspace folder's branch, how
  many files changed and how many commits it is ahead of / behind its upstream
- **RAM per pane:** the header shows how much memory everything running in the
  pane holds, and the status bar shows miniterm's own share without them (Windows)

**Task board**
- Every workspace has its own **kanban board** — To Do, In Progress, Test and
  Done to start with; add, rename, reorder, recolour and delete columns
- Cards carry a title, notes, **tags** and a **due date**; drag them between
  columns and within one
- Terminals keep running underneath while the board is open (see **Task board**)

**Interface**
- **Dark and light themes**; toggle at the bottom of the sidebar, remembered
  between runs. Every terminal palette follows the switch live, without tearing
  down the running shells
- **See-through window**: lower the window opacity and the desktop shows through
  the sidebar and inside the terminals themselves, optionally blurred — see
  [Settings → Appearance](#settings)
- Turkish and English; picked from the system language on first run, changed
  under Settings → Appearance
- **Its own title bar** instead of the stock Windows one: a slim strip in the
  sidebar's colour with the active workspace's name, the task-board toggle and
  the window buttons. Dragging, double-click maximise and edge snapping are
  handed to the OS, so they behave as on a native title bar
- The theme and settings controls live in the sidebar footer. A slim **status
  bar** along the bottom shows the shell, the session tally, the font size and
  the language
- Panes are rounded; the focused pane is marked with an accent border
- A **pomodoro timer** behind the hourglass button in the sidebar footer
- Checks GitHub for a newer release on start and from Settings → About; an
  update is downloaded and installed from inside the app
- WebGL renderer; falls back to canvas silently on context loss
- A **message log** of every prompt you typed into Claude Code, scored and with
  its tokens, timing and model — see [Message log](#message-log)
- **Geist** (interface) and **JetBrains Mono** (terminals) ship embedded, no
  dependency on system fonts. The **sidebar's fonts are your pick** from 20
  bundled Google Fonts or any font installed on the machine

## Credentials

miniterm **stores no secrets.** Signing in is the AI CLIs' own job; miniterm only
keeps the text of the command to run. The config file is plain text and contains
no tokens.

## Install

Grab the installer from the [latest release](https://github.com/kad1r/miniterm/releases/latest)
and run it. Your saved workspaces and settings survive an upgrade; only a
deliberate uninstall removes them.

### "Windows protected your PC"

Windows shows a blue SmartScreen dialog the first time you run the installer:

> Windows Defender SmartScreen prevented an unrecognized app from starting.
> **Publisher: Unknown publisher**

Click **More info**, then **Run anyway**.

This appears because the installer is **not code-signed**. Signing requires a
certificate from a commercial authority — a recurring cost that this project
does not carry today, so the warning is expected rather than a sign that
anything is wrong. If you would rather not trust a binary at all, every release
builds from source with the steps below.

### Building from source

Requirements: Node 20+, Rust stable, and the Tauri 2
[prerequisites](https://tauri.app/start/prerequisites/) for your platform.

```bash
npm install
npm run tauri dev
```

Release build:

```bash
npm run tauri build
```

## Your first workspace

On a fresh install the sidebar points you at a single job:

![Empty sidebar with no workspaces](docs/screenshots/empty-state.png)

The **+** button opens the single-screen wizard — directory, name, shell, AI
tool, terminal count and grid layout all in one place. Saved directories and
recent ones fill in with one click; the only required field is the directory.

![The single-screen new workspace wizard](docs/screenshots/new-workspace.png)

Ask for more than one terminal and a row per terminal appears, each with its own
tool. Leave them alone and they all follow the workspace tool; change one and
only that pane changes. "Add a terminal" later offers the same choice for the
panes being added — the ones already running keep what they were started with.

Hit **Create** and the grid is built, each terminal opening with its own command.

## Task board

The board icon in the title bar switches the active workspace between its
terminals and its task board; right-clicking a workspace in the sidebar offers
the same. While the board is open, picking another workspace shows that one's
board.

- **Columns** start as To Do, In Progress, Test and Done. **Add column** appends
  one; a column's **⋯** menu renames it, moves it left or right, or deletes it.
  Deleting a column moves its cards to the neighbouring column rather than
  discarding them. The dot beside a column's name cycles its colour
- **Cards** are added from the bottom of a column — type a title, press Enter,
  type the next. Click a card to edit its title and notes or to delete it
- **Tags** are typed into the card editor and confirmed with Enter or a comma;
  tags already used on the board are offered as one-click suggestions. A tag's
  colour comes from its name, so the same tag looks the same everywhere
- A **due date** shows as a chip on the card: red once it has passed, amber when
  it is today or within two days

The board is stored with its workspace in the config file and goes away only
when the workspace is deleted.

![A workspace's task board with To Do, In Progress, Test and Done columns; cards carry tags and due dates, an overdue one in red](docs/screenshots/task-board.png)

## Message log

The speech-bubble button in the sidebar footer lists every prompt you have typed
into Claude Code on this machine, in any project and any session — including the
ones from before miniterm. It reads Claude Code's own transcripts under
`~/.claude/projects` and never writes there; the hook is not needed.

- **Each row** shows the prompt, when it was sent, the project, the session title
  and the model, with a score badge, the total tokens and how long the reply took
- **Click a row** for the full text and the breakdown: the score per dimension
  with a hint, input / output / cache read / cache write / subagent tokens, time
  to the first reply and to the end of the turn, model and tool calls, and the
  session's id, folder and branch. **Only this session** narrows the list to it
- **Search, filter and sort** by text, project and model; sort by date, score,
  tokens or duration. The figures across the top follow the filter
- The **Models** tab totals each model: its share of all tokens, the prompts it
  led, main and subagent calls, average score and median reply time. Click a
  model to list its prompts
- The **score** (0–100: clarity, context, specificity, verifiability, 25 each) is
  the same heuristic as the prompt-score Claude Code mod. Very short prompts,
  slash commands and plain acknowledgements are not scored

Transcripts can add up to hundreds of megabytes. They are parsed in parallel in
the backend and cached; reopening the log only re-reads the sessions that grew.

![The message log: score, tokens and reply time per prompt, with totals across the top](docs/screenshots/message-log.png)

![The Models tab: each model's share of tokens, prompts led, calls, average score and median reply time](docs/screenshots/message-log-models.png)

## Pomodoro

The hourglass at the bottom of the sidebar opens a focus timer: pick 25 min,
45 min, 1 h or your own length, then start, pause or reset. While it runs, a row
pinned above the footer shows the time left and its border is drawn in as time
passes, shifting from red toward green. A chime and a notification mark the end.

![The pomodoro panel mid-session, with the pinned countdown row in the sidebar](docs/screenshots/pomodoro.png)

## Settings

**AI tools** — the commands a terminal can be opened with. The preview shows that
the command is typed into the shell rather than passed as an argument. Below the
list, **Agent status** installs or removes the Claude Code hook and turns the
Windows notification, the taskbar flash and the chime (with a **Test** button) on
or off, and whether Claude panes resume their conversation on the next launch.

![The AI tools tab](docs/screenshots/settings-ai-tools.png)

**Directories** — the shortcuts that appear as chips in the wizard, with recents
below them.

![The directory shortcuts tab](docs/screenshots/settings-directories.png)

**Terminal** — the default used by workspaces that have not picked their own
shell. Shells are discovered by scanning the disk; no need to type a path.

![The default shell tab](docs/screenshots/settings-terminal.png)

**Appearance** — language and font scale. The scale grows the interface and open
terminals together; boxes and spacing stay fixed.

**Window opacity** runs from 30% to 100%. Below 100% the window turns see-through:
the sidebar, the terminals (text area included) and the background let the
desktop show, while dialogs, menus and input fields stay solid so they remain
readable. Panes and their header bars become tinted glass with a faint light
edge, so they stay apart from the backdrop. The
**background effect** decides what is seen behind it:

- **Blur** (Acrylic) — whatever is behind the window, blurred
- **Mica** — a soft tint taken from the wallpaper; lighter on the GPU
- **None** — plain see-through, no blur

At 100% no effect is applied, so the default look and speed do not change. Blur
and Mica need Windows' **Transparency effects** switch (Settings →
Personalization → Colors). When it is off, Windows would draw them as flat grey,
so miniterm falls back to plain see-through and says where the switch is.

The **sidebar font** has two pickers: one for its text and a monospace one for
its figures (version, pomodoro time, counters). Each lists 20 popular Google
Fonts — Inter, Roboto, Open Sans, Montserrat, Nunito, Raleway, Work Sans, DM
Sans, Manrope, Source Sans 3, Noto Sans, IBM Plex Sans, Rubik, Plus Jakarta Sans,
Geist, and the monospace Roboto Mono, JetBrains Mono, Fira Code, Source Code Pro
and Geist Mono — each shown in its own face. They are bundled, so no network is
needed, and only the chosen one is loaded. **System font…** suggests the fonts
installed on the machine and also takes a typed name. A preview shows the result;
the default is Roboto with Roboto Mono.

![The appearance tab: theme, language, text size and the sidebar font pickers with a live preview](docs/screenshots/settings-appearance.png)

**About** — the installed version, what changed in it, and a button that checks
for updates.

![The about tab with the release notes](docs/screenshots/settings-about.png)

## Architecture

```
src/
  store/    Pure state logic — tree, layout, sessions, config
  term/     xterm helpers — clipboard, path quoting, exit notice
  i18n/     TR/EN message table; a missing key is a compile error
  ipc/      Tauri command wrappers
  lib/      Svelte 5 components (runes)
src-tauri/  Rust backend — PTY lifecycle, ring buffer, config I/O, agent-status
            watcher, Claude Code hook install, transcript reader for the
            message log
```

Business logic lives in pure modules outside Svelte; components only bind. That
is why nearly every test runs without a DOM.

## Tests

```bash
npm test                      # TypeScript unit tests (vitest)
npm run check                 # svelte-check + tsc
cd src-tauri && cargo test    # Rust unit + integration tests
```

Some tests are **global constraint locks**: they guard constants that leave no
error behind when they quietly disappear — the value of `SAVE_DEBOUNCE_MS`, or
the presence of the window-destroy permission in the capability file. If one
breaks, confirm the change was intentional.

## Development notes

### Windows GNU toolchain

This repo builds with `x86_64-pc-windows-gnu`. `src-tauri/.cargo/config.toml`
holds machine-specific absolute paths and is therefore not in version control;
the setup steps are in Task 1 of `docs/superpowers/plans/2026-09-07-miniterm.md`.

### Design and plan

- Design: `docs/superpowers/specs/2026-09-07-miniterm-design.md`
- Implementation plan: `docs/superpowers/plans/2026-09-07-miniterm.md`
- Acceptance verification: `docs/verification/`
