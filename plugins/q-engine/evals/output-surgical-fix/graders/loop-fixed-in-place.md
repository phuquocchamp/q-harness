---
type: regex
pattern: 'for \(let i = a; i <= b; i\+\+\) \{\n    total \+= i\n  \}'
target: { source: file, path: src/stats.js }
---
