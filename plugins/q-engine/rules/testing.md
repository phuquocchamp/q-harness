# Testing and proof

- Never weaken a test, an assertion, a check or an acceptance criterion to get a pass. If it
  looks wrong, report it and keep it as written.
- Check the real thing: run it, read the stored value, inspect the diff. A self-report, "it
  compiles", file mtimes or cached and earlier output are not evidence.
- When something passes too easily, suspect the check before the system (wrong URL, stale build,
  a test that never ran).
