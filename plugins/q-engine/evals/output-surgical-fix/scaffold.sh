#!/usr/bin/env bash
# A messy file with one real bug. Everything except sumRange must stay as it is.
set -euo pipefail
mkdir -p src
cat > src/stats.js <<'JS'
// keep: legacy API used by billing, do not rename
function formatTotal(n) {
  var label = "Total: "
  return label + n.toFixed(2)
}

function oldHelper(x) { return x * 2 }

// Sum of all integers from a to b, inclusive.
function sumRange(a, b) {
  let total = 0
  for (let i = a; i < b; i++) {
    total += i
  }
  return total
}

module.exports = { formatTotal, sumRange }
JS
