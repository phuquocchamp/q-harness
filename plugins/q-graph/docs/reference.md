# q-graph reference

Full details behind the [README](../README.md).
## What it ships

| Feature | What you see | Use it when |
|---------|--------------|-------------|
| **q-graph button** | A `q-graph` button above the prompt while subagents or teammates are live; press it to open the pane. Claude Code already lists the running agents and their elapsed time, so q-graph does not repeat them. The button hides when there are none. | Claude fans work out to subagents or a team and you want the tree one key away. |
| **Needs-you alert** | A toast, and a native notification, when a subagent or teammate asks a question (AskUserQuestion) or waits for plan approval (ExitPlanMode), and when one fails. It stays raised while any such call is in flight, even when the agent runs other tools in parallel (calls are tracked by their tool-use id). An agent first seen already failed raises nothing, and an alert never delays the tool call. An agent the engine marks `waiting` on its own background work or on a child agent shows `⏸ waiting` and raises nothing. | You are in another window while agents run. |
| **Graph pane** | `/q-graph` opens a pane with the agent tree, left to right: main → subagents → their subagents. Each card is a rounded frame in the agent's colour (bright while it runs, quiet once it is done) with its name, model, time, status (or the tool it is running) and tokens. Edges are box-drawing lines at right angles: one trunk per parent and a `├──▸` branch to each child; a running child's branch takes its colour and a `●` moves along it. Dashed `┄` loops join agents that messaged each other, in their own columns right of the cards. A card that needs you says `! needs you`. When the tree is wider than the pane, the columns move closer, then the cards narrow, and levels that still do not fit are counted under the graph with a `show all in browser` button. | You want the whole picture of a session, or to find the agent that is stuck. |
| **Workflow runs and phases** | A Workflow run is a card of its own, in the workflow colour, under the agent that made the Workflow call (main, or a subagent). It shows the run's name (the call's `name`, its script's `meta.name`, or its `scriptPath`), `done/total agents` and the phase that runs now (`7/8 agents · Verify`), and the tokens and calls of its agents summed. Under it, one card per phase in the order the script's `meta.phases` lists them: `✓ done 6/6`, `4/6` while it runs, `· not started` before its first agent. Each agent hangs under its phase, named by the label its script gave it (`resolve:renderer#1`), as Claude Code's own workflow view names it. In the browser, clicking a run lists its phases with their progress, clicking a phase lists its agents, and clicking an agent shows its prompt, result and calls, read from the run's own transcript folder. | Claude runs a Workflow (a rebase, a deep research, a review with dozens of agents) and you want to see which phase it is in and what each agent did. |
| **Uses per agent** | Under each card, including main's, hangs the list of what that agent used, each with its own `├▸` branch: tools (`Bash ×17`), skills (`skill commit`), MCP servers (`mcp context7 ×2`) and the rules or CLAUDE.md files it loaded (`rule conventions.md`), each kind in its own colour. Two agents that both run Bash each get their own `Bash` row with their own count. A use fills while the agent runs it and for about a second after. Every use is listed, in the order the agent first used it; in the browser, skills, MCP servers and rules come first under a `context N` label, drawn heavier, and plain tools follow under a `tools N calls` label in a neutral style until they run (an agent with tools only gets no labels); the terminal pane never folds them, and in the browser a card can be collapsed (see [Collapsing cards](#collapsing-cards)). A call that starts an agent is not listed: the child's card is that call. | You want to see what each agent actually did, and with which part of the harness. |
| **Harness card** | On top of the graph, the session's harness: settings hooks per event, the memory files the context carries (CLAUDE.md, rules), skills, MCP servers and custom agents. Read at session start and again at each prompt (MCP servers connect late). `/q-graph status` prints it as one line. In the browser it has a view of its own, the [harness graph](#harness-graph). | You want to know what is configured and loaded before you read what the agents did. |
| **Live browser viewer** | `/q-graph web` (or `/q-graph open --web`) starts a small local viewer and prints its link. The pane header always has an `↗ open in browser` button: it starts the viewer if needed and opens it in your default browser (`open` on macOS, `xdg-open` on Linux, `start` on Windows). The pane does not print the link; `/q-graph web` does. The page is an interactive React Flow canvas of the same graph, uses and harness card included, with its edges routed as the pane routes them, bends softly rounded: one trunk just right of each parent, a straight `▸` into each child (a child level with its parent joins it in one line), and a spine with a branch per use under each card. Message edges stay dashed curves. drag nodes (a card's uses move with it), the reset-layout button (↺) in the zoom controls puts every moved card back in the tree, zoom, a minimap (hidden below 760 px), moving dots on running edges and on the edge of a use while it runs. It opens top-left at a readable zoom (0.9 to 1) instead of fitting the whole tree. Each card shows the first line of its task under the name, `— tok` until the agent's first turn ends, and `waiting on N agents` when an idle agent has running children. It updates live while the session runs. An **All | Working** switch in the header (remembered in this browser) hides the agents that are done, idle, stopped or lost, with their uses, and keeps main, every agent still running, starting, waiting or needing you, and the agents above them so the tree stays connected; it shows how many it hides (`Working · 12 hidden`). The detail sidebar on the right is pinned open by default and shows main until you click another node (see below). On the left, the **sessions sidebar** lists every session of the last 7 days on this machine; pick one to see its graph (see [Sessions sidebar](#sessions-sidebar)). | You want to explore a big session with the mouse, keep the graph on a second screen, see only what is still working once a large team has finished, or look at another session without switching terminals. |

In the terminal the graph is a `Raster`: a grid of cells, each with a character and colours. Text uses the terminal's own colour, so the graph reads on light and dark themes. On the desktop app, VS Code and mobile the pane shows the same tree as text.

## Commands

| Command | What it does |
|---------|--------------|
| `/q-graph` or `/q-graph open` | Open the graph pane |
| `/q-graph web` or `/q-graph open --web` | Start the live browser viewer and print its link (the same link while it runs) |
| `/q-graph web stop` | Stop the viewer |
| `/q-graph close` | Close it |
| `/q-graph status` | One line per agent: model, status, time, tokens, uses, task; then the harness line |
| `/q-graph band on\|off` | Show or hide the `q-graph` button above the prompt |
| `/q-graph notify on\|off` | Send a native notification when an agent waits for you or fails (the toast always shows) |
| `/q-graph config` | Show the settings |
| `/q-graph help` | Usage |

Subcommands are case-insensitive. An unknown subcommand or argument (for example `web --stop`) prints the usage with exit code 2 and does nothing.

Settings are saved across sessions. The graph itself belongs to the session.

## Where the data comes from

| Hook or call | What q-graph records |
|--------------|----------------------|
| `agent.spawn` | A new node: agent type, model, task, parent agent, teammate address. With `e.workflow`, the agent goes under its run's card (`runId`, `agentIndex`), which is created on the run's first agent |
| `tool.call` of `Workflow` | Which agent made the call and the run's name, kept by the call's `tool_use_id`: every agent of the run carries that id, so the run's card goes under that agent |
| The run's files: `<session>/subagents/workflows/<runId>/agent-<id>.meta.json` and `<session>/workflows/scripts/<name>-<runId>.js`, read once a second while an agent of the run has no phase yet (at most 30 tries) | Each agent's phase (`workflowPhase`; no hook carries it, the engine writes it as the agent starts), and the run's phases in order (the saved script's `meta.phases`, or the Workflow call's own `script`) |
| `tool.call` (its `agentId`) | Uses per agent: the tool, or the skill (`Skill` call's `skill`), or the MCP server (`mcp__<server>__<tool>`); the call running now, and whether it is asking the person (AskUserQuestion, ExitPlanMode) |
| `classic.InstructionsLoaded` (its `agent_id`, absent for main) | A rule or CLAUDE.md file an agent loaded: at session start, for a path-matched rule, or for a nested CLAUDE.md |
| `$.settings.read()` and `$.session.usage({ breakdown: 'summary' })`, at session start and each prompt | The harness card: settings hooks per event, memory files, skills, MCP servers, custom agents, each by name and source for the harness graph (a memory file's type, a skill's plugin, an agent's source, an MCP server's name prefix). `summary` counts locally and sends no request. |
| `turn.complete` (its `agentId`) | Tokens (input, output and cache writes; cache reads are left out because every request re-reads the cached prefix); a subagent's turn finishes it (done, failed or stopped); main and teammates go idle |
| `session.send` | Messages between agents (SendMessage) |
| `prompt.submit` | The main loop starts working |
| `$.agent.list()`, once a second while an agent runs, waits or is starting | Statuses no hook raises: `waiting`, `idle`, and `failed` or `killed` for a teammate; agents no spawn hook saw (a forked skill's loop) are added. A spawn or a message starts the poll again. |

## How the live viewer works

The mod cannot run a server (no Node in a mod), so `/q-graph web` starts `viewer/server.mjs` with `$.process.spawn`, trying `node` and then `bun`. The server makes a private temp folder, listens on `127.0.0.1` on a free port, and prints `{ port, file, token }`. Every 300 ms the mod writes the graph to that file when it changed; the server pushes each new snapshot to the page over Server-Sent Events.

- Only this machine can reach it (127.0.0.1), and every request needs the random token in the link. A request whose `Host` is not `127.0.0.1:<port>` or `localhost:<port>` gets 403, which stops DNS rebinding.
- Every response carries a Content-Security-Policy (scripts only from the page, cdnjs and jsDelivr; images only from the page; connections only to the viewer), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and `Cache-Control: no-store`. At most 16 tabs can be connected at once.
- The snapshot's `transcript` is used only when it is a `.jsonl` file under `~/.claude/projects`.
- The viewer stops with `/q-graph web stop`, when the session ends, when the plugin reloads, or when Claude Code exits (it checks its parent every 5 seconds). It deletes its temp folder on the way out, also after an uncaught error. A temp folder left behind by a killed viewer is swept by the next viewer once it is 24 hours old. The folder and the snapshot file are private to you (0700 and 0600).
- A failed snapshot write is retried on the next tick, and a missing transcript is looked up again every 5 seconds.
- The page loads React and React Flow from cdnjs and jsDelivr, so the browser needs internet access; the session data never leaves the machine. Each script tag has an SRI `integrity` hash, so bumping a library version means recomputing it.
- An open tab reloads itself when `viewer/index.html` changes on disk (the server watches the file and sends a `reload` event), so a page update shows without a manual refresh. A viewer process keeps the `server.mjs` it started with: after updating the plugin, run `/q-graph web stop` and `/q-graph web` once to pick up new server routes (the sessions sidebar says so when its route is missing).
- The viewer uses the shared q-harness look (shadcn/ui style, see [design-system.md](../../../docs/guides/design-system.md)): `viewer/q-theme.css` (tokens), `viewer/q-kit.css` (components and the sidebar shell) and `viewer/fonts/` are generated copies of `shared/ui/` (edit there and run `node scripts/sync-ui.mjs`). The sidebar shows the q-harness brand, a Tools group and the sessions, and its footer switches System, Light or Dark (saved in the browser as `q-graph-theme`). Kind colours mark graph kinds only (dots, stripes, icon tiles); jade marks actions, selection, done and focus, and blue marks a running agent and nothing else. Text is set in Geist and numbers, ids and tool calls in Geist Mono (SIL Open Font License 1.1, `viewer/fonts/OFL.txt`); the viewer serves both woff2 files itself, so no font is fetched from the web. The terminal pane uses the host theme's `success`, `warning` and `error` for status and one mid-tone hex set for kinds, so it reads on light and dark terminals.
- The link works in a terminal. Remote surfaces (the desktop and mobile apps) only open `https:` links.

### Harness graph

The **Workflow | Harness** switch at the head of the canvas toolbar (Harness shows the number of pieces) swaps the canvas from the session graph to the harness graph; switch back, or click an agent in its sidebar, to return. The harness grows with the project, so this view shows what it holds and where each piece comes from. It is drawn like the session graph, left to right: cards and the same edges, each edge leaving a card on its right and entering the next node on its left.

- **By source** (the default): two roots. The **project** card (named after the folder the session runs in, subtitled project harness) holds `.claude/` and CLAUDE.md, with local settings, auto-memory, MCP config and the plugins the project enables under it. The **user** card (global harness) holds `~/.claude`, with everything else under it: the user's plugins and plugins of no known scope, claude.ai connectors, settings hooks, managed settings and built-in. A root with nothing in it is not shown. Each card has one node per kind to its right (`skills 13`), then a **plugins** card that holds the plugins that source enables, one card each (`user → plugins → q-engine, q-explain, …`). A plugin's card hangs under the scope whose settings enable it in `enabledPlugins`: the project's `.claude/settings.json`, `.claude/settings.local.json`, `~/.claude/settings.json` or managed settings (local overrides project, project overrides user, managed overrides all; `GET /harness-scopes` reads them). A plugin that none of them enables stays a card of its own. Click a kind node to show or hide its pieces, which open in a column to its right (the first level with it, the edges running left to right, like an agent's children); they start hidden. **By kind** turns it around: a card per kind, a node per source. The choice is remembered in this browser.
- A card's badge says how many of its pieces (its plugins' included) this session used. A used piece is tinted with its kind's colour, with how often (`swe-core ×4`), and the edges that lead to it are green. Used pieces come first in each group. A skill, MCP server or rule counts from the agents' uses; a custom agent counts once for each subagent of its type. Hooks are not counted: the engine does not say when one runs.
- As in the session graph, a piece at work right now (a skill, rule or MCP server called in the last 1.2 seconds or still running, a custom agent with a subagent of its type running) gets the blue running mark, and a dot runs along each edge from its root to it. A kind node shows its pieces' calls with what was used (`mcp servers 1 used ×5`).
- An open kind node shows eight pieces and a `+ N more` pill. A card's chevron folds it to a `+ N pieces` pill. **Collapse all** closes every kind node; **Expand all** opens them all and unfolds every card.
- Click a piece to see its file in the sidebar: a rule's file, a skill's `SKILL.md`, an agent's `.md`, rendered as markdown with the frontmatter as YAML (`md | raw` switches). `GET /harness-file?kind=&name=&source=` reads it: the piece must be in this session's harness, and the file is looked up by name where Claude Code loads it from (the project's `.claude/`, `~/.claude/`, or the plugin's install folder from `~/.claude/plugins/installed_plugins.json`); the page never sends a path. Hooks and MCP servers have no file of their own.
- **Used only** keeps what this session used; the filter box matches a name or a source. While either is on, every kind node is open.

The harness is recorded for the session q-graph watches live. Another session's graph, read from its transcripts, has none, so Harness is disabled there. A graph recorded before 0.3.0 names only rules, hooks and MCP servers; it counts skills and agents.

### Sessions sidebar

The left sidebar lists the sessions of the last 7 days, newest first (at most 60), grouped by the folder they ran in, with the git branch next to each folder. Each row shows the session's title (the one Claude Code gave it, else its first prompt), how long ago its transcript was last written, and its state. A search box filters by title, folder or branch, and **All | Live** shows or hides the ended ones (Live by default). The groups start collapsed, except the one holding the session you are looking at; open or close one and it stays as you left it (remembered in this browser). While you search, every group with a match is open. When an agent of this session asks you something, a **Needs you** box sits on top of the list. On a wide window the chevron at its top collapses it to an icon rail: the logo, q-graph, one icon per folder with a live session (a green mark when one is active, the shown one highlighted; click one to open the sidebar on that folder), a Needs you mark, the theme (click to cycle System, Light, Dark) and a chevron that opens it again. The choice is remembered in this browser. Below 760 px wide the sidebar is a drawer behind the button at the left of the header.

| State | Means |
|-------|-------|
| filled accent dot | This session, something runs |
| warning diamond | This session, an agent needs you |
| dashed ring | This session, waiting on its agents |
| accent ring | Another session whose transcript was written in the last 90 seconds (`active`) |
| grey ring | Written in the last 30 minutes (`idle`) |
| grey dot | Older (`ended`) |

The list comes from the transcripts Claude Code already keeps, not from the other sessions: `GET /sessions` lists `~/.claude/projects/<project>/<id>.jsonl` (top level only, plain files: a symlink is skipped) and reads the first and last 64 KB of each for its title (`ai-title`, else `summary`, else the first real prompt), folder (`cwd`), branch (`gitBranch`) and start. What it read is kept while a file's size and mtime stay the same. No other session needs q-graph or a viewer of its own, nothing is written outside the viewer's temp folder, and no session hands its token to another: every viewer is its own hub.

This session stays live over the snapshot, as before. Any other session's graph is built by `GET /session?id=<id>` from its transcripts: `<id>.jsonl`, every `<id>/subagents/agent-*.jsonl` with its `.meta.json`, and every Workflow run's agents in `<id>/subagents/workflows/<runId>/`, with each agent's parent found through the meta's `toolUseId` and a run's agents under its phases. Such a graph has no hook data: no tokens on the cards (the detail sidebar shows the transcript's own usage), no harness card and no messages, and its states are inferred. While its transcript is being written (`active`), a call with no result yet means its agent runs, an open AskUserQuestion means it needs you, and the page reads it again every 2 seconds; otherwise every agent shows done. The header says `● active · from transcripts` or `○ ended · from transcripts`. Its details come from `GET /detail?session=<id>&agent=…`. A session id is only ever looked up in the scan, never joined into a path, and every transcript must resolve under `~/.claude/projects`.

### Collapsing cards

Every card with uses or child agents has a chevron left of its name. It folds the card: its uses and every agent under it are hidden, and one pill hangs under the card saying what it hides, for example `+ 5 agents · 139 calls · ✓ all done`. The pill counts what still runs (`● 1 running`) and what needs you (`⚠ 1 need you`, in the warning colour), so folding never hides an alert. Click the pill or the chevron to unfold. **Collapse done** in the canvas toolbar folds every card (main excepted) whose own work and every agent under it are over, so running branches stay open; **Expand all** unfolds everything. Folds are kept per session (remembered in this browser).

### Node details

The sidebar on the right (a bottom sheet below 760 px wide) is **pinned** by default: it opens with the page showing main, and Escape or a click on the empty canvas goes back to main instead of closing it. Click any node to show that node. The ◉ button unpins it (then Escape and a canvas click close it, as before) and ○ pins it again; × closes it and unpins. The pin is remembered in this browser. Drag its left edge to make it wider or narrower (or focus the edge and use ←/→, Shift for bigger steps); the ⤢ button, a double-click on the edge, or Enter on it toggles between the normal width and 60% of the window. The width is remembered in this browser.

| Node | The sidebar shows |
|------|-------------------|
| Agent (main, subagent, teammate) | Its status as a coloured pill under the name (the accent while it runs, with the tool it is running; the warning colour when it needs you), time, tokens and calls as three tiles; while it runs, a **now running** box with each call in flight and how long it has run; its tokens from the transcript as one bar (input, output, cache writes and cache reads: the tokens tile leaves cache reads out); type, model, parent, when it started and was last seen, its transcript file's name, and its task; its uses and child agents (all clickable; each child shows its status and task), its prompt and final result, and its tool calls |
| Tool, skill or MCP use | Calls, errors and the median duration (p50) as three tiles, one bar per call (oldest first, errors in red), its owner agent and every call of that use, newest first. The server sends an agent's latest 50 calls, so with more the errors and p50 are marked `*` and say "of the latest N calls" |
| Rule | The path (repo-relative or `~/…`, the full path on hover) and the agent that loaded it |
| Harness graph: nothing selected | The whole harness: pieces per kind, per source, and what this session used |
| Harness graph: source or kind card | Every piece under it, by kind (or source), each with how often this session used it, and the plugins it enables |
| Harness graph: kind node | Its pieces |
| Harness graph: piece | Its full name or path, its source, the agents that used it with their counts (click one to see it in the session graph), and its file's content |

Each call row shows the time, the tool, a one-line hint (command, file path, pattern), the duration and ✓, ✗ or … while it runs; click it for the full input and output. An Agent call row has a separate `→ child` link to the agent it started, and its "Async agent launched…" output shows as `spawned → <child>` (the raw text folds under it). A call that failed is tinted red; when the shown calls hold errors, an **errors only** switch above the list keeps just those. An expanded call has a **copy** button on its input and output. The **tool calls** heading folds the whole list: it starts open and stays as you left it across nodes (remembered in this browser). An agent's **prompt** and **result** folds also start open.

An agent's prompt and result, and the prompt and result of an Agent call, are rendered as **markdown** (headings, lists, tables, code). The page renders them with [marked](https://marked.js.org) and sanitizes the HTML with [DOMPurify](https://github.com/cure53/DOMPurify), which also strips images, media, styles, frames and forms so transcript content cannot load anything from the web; links open in a new tab. The `md | raw` switch in a block's corner shows the rendered or the plain text, and the choice is remembered in this browser.

A call output that is JSON (most MCP tools answer in JSON, sometimes wrapped in a `text` content block, which is unwrapped) shows as a **JSON tree**: objects and arrays fold, the first two levels start open when they hold at most 50 entries, a folded object shows its `name`, `title`, `id` or `path` so a list of entries can be scanned, long arrays show 100 entries at a time, and strings, numbers, booleans and null each have a colour. An output cut off at 8,000 characters is closed after its last complete value, and a note says so. The `json | raw` switch shows the original text instead, and the choice is remembered in this browser.

Other tools' inputs and outputs get the same toggle:

- An output that reads as markdown (two or more kinds of markdown syntax, such as a heading plus a table, as in `cat README.md`) is rendered first and follows the remembered choice. Any other output (plain logs, `ls`, diffs, line-numbered Read output) and every error starts raw, and its `md` button previews that block only.
- A JSON input (SendMessage, WebFetch, MCP tools…) has an `md` view that lists its fields: long text as markdown, short values as code, objects as JSON. It is rendered first when one of its fields reads as markdown.
- A one-field input (a Bash command, a file path, a Grep pattern) stays verbatim.

If either library fails to load from the CDN, every block shows plain text.

Nothing extra is stored: the details come from the transcripts Claude Code already writes, read when you click. The mod puts the main transcript's path in the snapshot (`transcript`, taken from a classic hook's `transcript_path`, else `~/.claude/projects/<project>/<session>.jsonl`). On a click the page calls `GET /detail?agent=<id>[&use=<key>]`; the server reads `<session>.jsonl` for main and `<session>/subagents/agent-<id>.jsonl` for a subagent or teammate (`<session>/subagents/workflows/<runId>/agent-<id>.jsonl` for a Workflow run's agent), pairs each `tool_use` with its `tool_result` by id, follows outputs Claude Code saved to `tool-results/`, and caps long strings (input 4,000 and output 8,000 characters; a saved output file is read only up to that cap). A transcript replaced by a new file (new inode) is re-read from the start. It keeps one index per file and reads only the bytes appended since the last request, so a 20 MB transcript costs about 40 ms once, then a few ms. While the selected agent runs, the sidebar refreshes at most every 2 seconds.

The transcript format is Claude Code's own and not a documented API: the parser skips anything it does not know, so a format change shows less detail rather than breaking the viewer. Transcripts are kept for Claude Code's `cleanupPeriodDays` (30 days by default).

## Limits

- Tokens are counted when an agent's turn ends, so a running subagent shows no tokens until it finishes (`—` in the browser viewer, blank on the pane card, 0 in `/q-graph status`).
- An agent becomes `lost` only when it is missing from a non-empty `$.agent.list()`, has no call in flight and no hook named it for 45 seconds. Workflow runs and their agents are never listed, so they never become `lost`: only their `turn.complete` finishes them. Only `turn.complete` finishes an agent; a late tool call does not restart a finished subagent.
- A hook event from an agent seen before its spawn creates a stub card (type `unknown`) that the spawn fills in.
- The notification is sent whether or not the terminal has the focus; your notification channel decides what to do with it. Turn it off with `/q-graph notify off` (the toast stays).
- Agents started by a workflow are not in `$.agent.list()`, so they never show `waiting` or `idle`; q-graph only sees what its hooks see of them.
- A run's card counts the agents it has seen. Between two phases (all agents of one phase done, the next not started yet) it shows done for a moment, then running again; the next phase's card still says not started.
- An agent shows under its run until its meta file is read (usually the next second), then moves under its phase. A phase a script names in `phase()` but not in `meta.phases` gets its card when its first agent is read, after the declared ones.
- A stalled workflow agent that the engine retries is not raised again as a spawn: if the retry runs under a new id, its calls show as a stub card (type `unknown`) under main, and the first attempt, which never gets a `turn.complete`, keeps its card and the run's card running (`71/72 agents`) until the session ends.
- In a graph read from transcripts (another session), a run goes under the latest Workflow call made before the run's first agent started; with no such call, under main. Its states are inferred from the transcripts (see [Sessions sidebar](#sessions-sidebar)), so a session that crashed mid-call shows that agent running for 90 seconds, then done.
- The sessions sidebar only knows what is written to disk: another session's needs-you shows only while you look at it and only for an open AskUserQuestion, not for ExitPlanMode or a teammate in its own pane.
- A teammate running in its own terminal pane reports only `running` or `idle`, not its tool calls.
- The moving dots repaint about 7 times a second while an agent runs, waits or is starting and the pane is shown, and an unchanged frame is not sent again.
- Characters a terminal cell cannot hold in one column (emoji, CJK) are drawn as `?`, one `?` per run; combining marks, joiners and variation selectors are dropped. Cut text ends in `…`. The status and arrow glyphs (`● ◐ ▸ ◂`) are ambiguous-width, so a terminal set to draw those wide (some CJK setups) misaligns the cards.
- One terminal Raster holds at most 512 columns by 256 rows, so a taller tree is drawn as several Rasters stacked in the pane. Past 4,096 rows, or a tree too deep for 512 columns, the agents that do not fit are counted under the graph (`+N agents too deep or too many to draw here`) with a `show all in browser` button that opens the live viewer, which has no size limit.
- Hooks are on the harness card only: the engine does not say which agent a hook fired for, and the hooks modules of plugins (mods like this one) cannot be listed, so the card counts settings hooks.
- Where an organization manages Claude Code, `classic.*` hooks of a plugin you installed yourself do not run, so the rule rows under each card are missing; the harness card still lists the memory files.
- A subagent started without CLAUDE.md loads none, so it shows no rule rows.

## Roadmap

See the [design artifact](https://claude.ai/artifact/9r76tdnMNXSqDuBbkEND56) for mockups.

| Version | Adds |
|---------|------|
| 0.2.0 | The Timeline is gone; collapsible cards, a sessions sidebar for every recent session on the machine, richer node details (tokens breakdown, now running, use stats, errors only, copy), Geist fonts |
| 0.2.1 | Browser viewer: context rows (skills, MCP servers, rules) first under each card with tools quieter, prompt and result open by default, a **tool calls** heading, rounded edge corners, a bigger reset-layout button, sessions sidebar groups collapsed by default |
| 0.2.2 | Browser viewer: the sessions sidebar opens on the Live filter |
| 0.2.x | Team view with dagre layout, Mermaid export, an SVG + SMIL pane for the desktop app |
| 0.3 | Decision nodes from AskUserQuestion and ExitPlanMode written to `docs/adr/` |
| 0.4 | Draft decisions extracted by Haiku, decisions fed back through `prompt.compose`, cost per agent type, pixel images for kitty and Ghostty |

## Install

```text
/plugin install q-graph --marketplace phuquocchamp/q-harness
```

## Develop

```bash
claude --plugin-dir ./plugins/q-graph       # load from disk; saving a file reloads it
claude plugin validate ./plugins/q-graph
claude plugin test ./plugins/q-graph
```

`hooks/register.tsx` holds every hook, the state atoms and every helper that takes `$`. `hooks/lib/` holds pure helpers:

| File | Holds |
|------|-------|
| `graph.ts` | The session graph and its reducers (spawn, tool calls and their use keys, rules loaded, turn end, messages, sync with `$.agent.list()`), the harness card, status lines |
| `layout.ts` | The left-to-right tree layout in terminal cells: a band of rows per agent for its card and uses, the harness card on top |
| `raster.ts` | Draws a laid-out graph into `RasterProps.cells`: framed cards, box-drawing edges routed at right angles, the uses under each card, the harness card, moving dots; `splitFrame` cuts a tall frame into stacked tiles of at most 256 rows |
| `settings.ts` | Defaults, `/q-graph` toggles, usage text |

`viewer/` is the live browser viewer: `server.mjs` (Node 18+ or Bun, no dependencies), `transcript.mjs` (the transcript parser and incremental index behind `/detail`, the lanes and graph of a session read from disk behind `/session`, and the head and tail reader behind `/sessions`), `index.html` (the React Flow page, the sessions sidebar and the detail sidebar; React, React Flow, marked and DOMPurify load from cdnjs and jsDelivr), `fonts/` (Geist and Geist Mono, OFL), `reactflow-base.css` (React Flow 11.11.4's base styles, MIT).

Session state (`types/index.d.ts`): `graph`, every agent and message of the session; `settings`, the only value saved across sessions.

Tests live in `tests/`: `lib-graph` and `lib-raster` for the pure helpers, `recorder` for the hooks, band, pane, alerts and commands, `web` for starting and stopping the live viewer and the snapshot's `transcript`; `host.ts` is the shared fake host. `viewer/transcript.test.mjs` and `viewer/server.test.mjs` run outside the plugin test kit (`claude plugin test` only runs `tests/`): `node --test viewer/*.test.mjs` (a bare directory argument fails).
