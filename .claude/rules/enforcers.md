# Rules and what enforces them

A rule that nothing checks gets broken again. Each rule below names the check that fails when it is broken. Prose without a check is the last resort.

| Rule | Enforced by | Where it runs |
|------|-------------|---------------|
| One version per plugin: `plugin.json` is the source; root README cell, plugin README `**Version**` and the newest CHANGELOG heading agree | `node scripts/check-versions.mjs` | CI, `.githooks/pre-push` |
| Marketplace entry name and source match the folder; its description equals `plugin.json`; it carries no version | `node scripts/check-versions.mjs` | CI, pre-push |
| A shipped plugin change (not docs, tests or evals) raises the version | `node scripts/check-version-bump.mjs origin/main` | CI on pull requests, pre-push on branches |
| One name everywhere: skill `name` equals its folder, agent `name` equals its file | `node scripts/lint-skills.mjs` | CI, pre-push, PostToolUse hook |
| Frontmatter values with `: ` or ` #` are quoted | `node scripts/lint-skills.mjs` | CI, pre-push, PostToolUse hook |
| Descriptions at most 1024 characters, SKILL.md at most 500 lines | `node scripts/lint-skills.mjs` | CI, pre-push, PostToolUse hook |
| Shared UI tokens, kit, fonts and icons are generated copies | `node scripts/sync-ui.mjs --check` | CI |
| Marketplace and plugin manifests are valid, with no warnings | `claude plugin validate . --strict` | CI |
| A skill's trigger and output quality are measured, not assumed | `claude plugin eval` + `node scripts/eval-summary.mjs` | by hand (costs tokens), or the `evals` workflow on Linux; see docs/guides/evals.md |
| Docs follow code (README, docs/) | the `q-engine:swe-docs` skill with the map in `docs.md` | by hand, before a PR |

Enable the git hook once per clone: `git config core.hooksPath .githooks`.
