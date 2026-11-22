#!/usr/bin/env bash
# Claude Code PostToolUse hook (see .claude/settings.json): after Claude writes a SKILL.md,
# an agent file or an eval prompt.md, lint the repo and feed any problem back to Claude.
# Exit 2 shows stderr to Claude; it does not undo the edit.
input=$(cat)
path=$(printf '%s' "$input" | sed -n 's/.*"file_path"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -1)
case "$path" in
  */SKILL.md|*/agents/*.md|*/evals/*/prompt.md) ;;
  *) exit 0 ;;
esac
root=$(git -C "$(dirname "$path")" rev-parse --show-toplevel 2>/dev/null) || exit 0
out=$(cd "$root" && node scripts/lint-skills.mjs 2>&1) || { printf '%s\n' "$out" >&2; exit 2; }
exit 0
