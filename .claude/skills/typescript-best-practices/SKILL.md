---
name: typescript-best-practices
description: "TypeScript rules for the q-harness mods: discriminated unions, branded types, no as casts, unknown at boundaries, exhaustive switches, real tests. Use when writing or reviewing .ts or .tsx files under plugins/*/hooks, plugins/*/tests or plugins/q-pilot/runner. Do NOT use for JavaScript scripts under scripts/ (plain .mjs)."
---

# TypeScript best practices

Make illegal states unrepresentable, parse data once where it enters, and trust the types inside. In a mod, keep pure logic in `hooks/lib/*.ts` (no `$`) so it can be tested without the host; see `docs/guides/developing-a-mod.md`.

| Rule | Summary |
|------|---------|
| Discriminated unions | Model variants with a `kind` literal discriminant so impossible states can't be represented. No optional-field bags. |
| Branded types | Brand primitives with `& { readonly __brand: "X" }` so they can't be mixed up. Validate once at the boundary. A brand comes from a verifying type guard (`input is AgentId`), never from `as`. |
| Constructive modeling | Build the shape so the illegal value can't be constructed. `[T, ...T[]]` for non-empty, `[T, T][]` for even length, `start` plus `duration` for a range. Not a runtime guard, not a wish for refinement types. |
| Simplest total type | Keep `T[]` while every operation on it stays total. Strengthen to `NonEmpty<T>` only where the loose type forces `!`, a cast, or a "should never happen" throw. |
| `unknown` over `any` | External data is `unknown`. |
| Schemas before guards | If the plugin already depends on a runtime schema library, infer the type from the schema (`z.infer`). The mods have none today: write one verifying guard per boundary type instead, and do not add a dependency for it. |
| No `as` casts | Every `as` is a runtime crash waiting. Cast only after validation. |
| Narrowing hierarchy | Discriminant switch > `in` operator > `typeof`/`instanceof` > user-defined type guard > `as`. |
| Type guards | Must verify the claim. A lying guard is worse than `as` because the bug hides behind a name that says it's safe. Name them `isX` or `hasX`. |
| Exhaustiveness | Inline `const _exhaustive: never = x;` in default arms so the compiler errors when a new variant is added. |
| `satisfies` over `as` | Validates the value without widening literal types. |
| Boundary validation | Parse where data crosses in, into a named domain type. `Record<string, unknown>` (however spelled) stops at that parse. Trust types inside. |
| Schema-derived types | Reach for `Pick`/`Omit`/`Parameters`/`ReturnType`/`Awaited`/`typeof` before declaring a new interface. |
| Object args | Pass objects, not positional, so argument order is self-documenting. Skip on hot paths (per-frame render, tokenizers, parsers). |
| Real tests | Don't mock what you can run. Prefer the framework's real test primitives with leak/disposable checks, and verify UI in a running build. Mock only what you can't run locally. |
| Diagnostics | No `console.log` in shipped mod code; it writes into the user's terminal. Surface problems through the host's UI or a log file, with enough context to debug from an id. |

Examples: `references/patterns.md`.
