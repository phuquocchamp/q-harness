#!/usr/bin/env bash
# Fixture: the prompts the coach must review.
set -euo pipefail
cat > prompts.txt <<'TXT'
Add unit test for parseDate that check 2024-02-29 return valid date and 2023-02-29 return error, then run the test.
TXT
