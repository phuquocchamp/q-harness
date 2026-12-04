When i update code let consider to update the markdown files for me too (@README.md, @docs/)

## Docs map

When code in the left column changes, check the docs in the right column. The `q-engine:swe-docs` skill reads this map.

| Code that changed | Docs to check |
|---|---|
| `plugins/<p>/.claude-plugin/plugin.json` version | root `README.md` plugin table, `plugins/<p>/README.md` `**Version**`, `plugins/<p>/CHANGELOG.md` (`node scripts/check-versions.mjs` checks all three) |
| `plugins/<p>/.claude-plugin/plugin.json` description | `.claude-plugin/marketplace.json` entry (must be equal), root `README.md` table row (may say more) |
| A skill, agent, command or hook added, removed or renamed | `plugins/<p>/README.md` tables, root `README.md` row, `plugins/<p>/CHANGELOG.md`, `docs/guides/commands.md` for slash commands |
| Third-party material adapted or updated | `plugins/<p>/NOTICE`, the plugin README Credits section |
| A new plugin | `.claude-plugin/marketplace.json`, root `README.md` table, `docs/guides/contributing.md` project structure, `docs/images/icons/<p>.svg`, `docs/guides/adding-a-plugin.md` if something new was learned |
| `scripts/*.mjs`, `.github/workflows/*`, `.githooks/*` | `docs/guides/contributing.md` (project structure, release), `docs/guides/commands.md`, `docs/guides/marketplace.md`, `.claude/rules/enforcers.md` |
| `plugins/*/evals/**`, `scripts/eval-summary.mjs` | `docs/guides/evals.md`, the plugin README Evals section |
| `shared/ui/*` (tokens, kit, fonts), icons | `docs/guides/design-system.md` |
| Mod hooks (`hooks/register.tsx`, `hooks/lib/*`) | `docs/guides/developing-a-mod.md`, the plugin README |
| A TODO shipped or changed scope | `plugins/<p>/TODOS.md`, root `TODOS.md` |
