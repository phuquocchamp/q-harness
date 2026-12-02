<img src="../../docs/images/icons/q-panel.svg" width="72" alt="" align="right">

# q-panel

**Did that command work, what did Claude change, and on which branch?** q-panel turns Claude's Bash calls and file edits into clear panels you can read at a glance.

**Version** 0.4.0 · Part of [q-harness](../../README.md) · [Full reference](docs/reference.md)

## What you get

- **Bash panel**: command, status, time and the last 4 lines of output. Green done, red failed, yellow running. Click for the full output.
- **Badges**: test counts `[✓ 128 ✗ 2]`, changed lines `[+42 −7]`, commits and PRs.
- **File panel**: each Write or Edit with its first changed lines. Click for the whole diff.
- **Code blocks**: framed, with `copy` and `collapse`. Blocks over 40 lines start collapsed.
- **Where band**: `my-repo ⎇ feature/x (worktree wt-1)` above the prompt, one row per agent at work.

## Commands

| Command | What it does |
|---------|--------------|
| `/q-panel config` | Show the settings |
| `/q-panel config <key> <value>` | `filePanels`, `codeBlocks`, `where`, `unfoldGroups` (on/off), `previewLines`, `codeFoldLines` (numbers) |
| `/q-panel config reset` | Restore the defaults |

## Install

```text
/plugin install q-panel --marketplace phuquocchamp/q-harness
```

Coming from `q-bash`, `q-git` or `q-files`? Uninstall them first, or you get two panels.

## Good to know

- Commands you run yourself with `! <command>` keep Claude Code's plain row; no plugin can frame it.
- Another mod that redraws replies or the row above the prompt conflicts. Turn one off (`codeBlocks off`, `where off`).
