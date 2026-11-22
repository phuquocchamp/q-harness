#!/usr/bin/env bash
# Fixture: the prompts the coach must review.
set -euo pipefail
cat > prompts.txt <<'TXT'
my key is sk-ant-abcdefghijklmnop1234567890 and auth still fail, why
TXT
