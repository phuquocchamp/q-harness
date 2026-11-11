# q-graph

When claude code spawn multiple subagent, agent team i want to visualize it or if it it can i want to have an workflow digram which containt subagent, skills, rule, used ....

- [x] 0.1: roster band, needs-you alert, `/q-graph` pane with the agent tree (Raster, box-drawing edges, moving dots)
- [ ] 0.2.x: team view (dagre), Mermaid export, HTML snapshot with React Flow, SVG + SMIL pane for desktop
- [x] Live browser viewer: `/q-graph web` (snapshot file → viewer process → SSE → React Flow)
- [ ] 0.3: decision (ADR) nodes
- [ ] 0.4: ADR drafts by Haiku, ADRs through `prompt.compose`, cost per agent type, pixel images (kitty, Ghostty)
- [x] Uses per agent: tools, skills (`Skill` calls), MCP servers and rules (`classic.InstructionsLoaded`) under each agent's own card, in the pane and the viewer
- [x] Harness card: settings hooks, memory files, skills, MCP servers, custom agents (`$.settings.read`, `$.session.usage` breakdown)
- [ ] Hooks per agent: no event says which agent a hook fired for, and plugin hooks modules cannot be listed
- [x] Review fixes (0.1.x): viewer start race, `lost` agents, in-flight calls per agent, stub nodes, NaN tokens, snapshot retry; viewer Host check, CSP and security headers, SRI, size-bounded slim timeline index, temp-folder sweep; pane width fitting, message-arc columns, faster frames; readable first view, task subtitles, mobile sheet
- [x] Workflow runs (0.1.3): a run card under the agent that made the Workflow call, its agents under it; run agents never `lost`; the viewer reads `subagents/workflows/<runId>/` for details and the Timeline
- [x] Workflow phases (0.1.3): run → phase → agent cards and lanes, phases from the saved script's `meta.phases`, each agent's from its meta file; agents named by their script label
- [ ] Close a run from its task notification (a retried agent's first attempt keeps the run running)
- [ ] Stuck heuristic: a tool running far past its median, no event for minutes, or the same call repeated
- [ ] Live tokens and cost per agent in the viewer, from transcript usage (cache reads included)
- [ ] Format canary: count unknown transcript records and unmatched lanes, show a "format drift?" badge
- [x] Redesign (0.2.0): the Timeline removed; collapsible cards with a summary pill (running and needs-you counts kept); sessions sidebar from `~/.claude/projects` (`/sessions`, `/session`, `/detail?session=`); node details with tokens breakdown, now running, use stats, errors only and copy; Geist fonts served by the viewer
- [ ] Needs-you for other sessions without opening them (ExitPlanMode, teammates in their own pane)
- [ ] Static export of a session's graph; files changed per agent
