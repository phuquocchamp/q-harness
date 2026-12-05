<img src="../../docs/images/icons/q-graph.svg" width="72" alt="" align="right">

# q-graph

**Which agents are running, which one is stuck, and which one is waiting for me?** q-graph draws every agent of the session (subagents, teammates, Workflow runs) as a live tree.

**Version** 0.3.0 · Part of [q-harness](../../README.md) · [Full reference](docs/reference.md) · [Design and roadmap](https://claude.ai/artifact/9r76tdnMNXSqDuBbkEND56)

## What you get

- **`q-graph` button** above the prompt while agents run; press it to open the graph.
- **Needs-you alert**: a toast and a notification when an agent asks a question, waits for plan approval, or fails.
- **Graph pane**: the agent tree with model, time, status and tokens, and what each agent used (tools, skills, MCP servers, rules).
- **Workflow runs**: one card per run and per phase, with progress like `7/8 agents · Verify`.
- **Browser viewer**: an interactive version of the graph. Click any node for its prompt, result, tokens and every tool call. A sidebar lists every session of the last 7 days on this machine.
- **Harness graph**: a Workflow | Harness switch on the canvas shows the project's harness (rules, hooks, skills, agents, MCP servers) by source or by kind, with what this session used in green.

## Commands

| Command | What it does |
|---------|--------------|
| `/q-graph` | Open the graph pane |
| `/q-graph web` | Start the browser viewer and print its link (`web stop` to stop it) |
| `/q-graph status` | One line per agent |
| `/q-graph band on\|off` | Show or hide the button |
| `/q-graph notify on\|off` | Native notifications |

## Install

```text
/plugin install q-graph --marketplace phuquocchamp/q-harness
```

## Good to know

- A running agent shows no tokens until its turn ends.
- The viewer listens on 127.0.0.1 only, with a random token in the link. Session data never leaves your machine; the page loads its libraries from a CDN.
- Where an organization manages Claude Code, the rule rows under each card are missing.
