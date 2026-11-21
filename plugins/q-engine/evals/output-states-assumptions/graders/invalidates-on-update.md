---
type: llm
focus: { source: file, path: src/users.js }
---
PASS if the file either invalidates or updates the cached entry for that id when updateUser runs, or leaves the file unchanged because the agent asked a question first. FAIL if getUser is cached but updateUser leaves a stale entry.
