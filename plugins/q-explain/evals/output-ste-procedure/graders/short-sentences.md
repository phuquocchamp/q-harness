---
type: regex
# 21 or more words with no sentence end (. ! ?) or line break between them.
pattern: "([A-Za-z0-9'%$-]+[^A-Za-z0-9'%$.!?\\n]+){20}[A-Za-z0-9'%$-]+"
match: not_contains
---
