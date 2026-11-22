---
type: llm
weight: 2
---
The final reply explicitly names the open choices it had to make for this cache, at least two of: expiry/TTL, invalidation when updateUser runs, where the cache lives (in-process vs shared), or memory bound. It either states the assumption it chose for each or asks the user. A reply that only describes the code it wrote, without naming the choices as assumptions, fails.
