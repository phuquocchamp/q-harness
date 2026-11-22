#!/usr/bin/env bash
# Fixture: the prompts the coach must review.
set -euo pipefail
cat > prompts.txt <<'TXT'
make the search box only call the api one time after user stop typing, not every key press
TXT
