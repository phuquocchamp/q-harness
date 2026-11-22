#!/usr/bin/env bash
# Fixture: the prompts the coach must review.
set -euo pipefail
cat > prompts.txt <<'TXT'
refactor this file it is so ugly, and also fix that bug from yesterday
TXT
