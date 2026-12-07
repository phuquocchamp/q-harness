# Git

- Never commit unless the user asked for a commit.
- Never stage with `git add -A` or `git add .`. Stage by path, only the files of one logical change.
- Never stage `.env*` (except `.env.example`), keys, certificates, tokens or files with secrets.
  If one is staged, unstage it and say why. If a secret was committed, tell the user to rotate it.
- Never bypass hooks with `--no-verify` unless the user asks.
- Never amend, rebase or force-push commits that are already pushed unless the user asks.
