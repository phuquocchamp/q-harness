import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { slugOf, redact, promptOf, promptsFromJsonl, promptsFromText, extract, addEntry, compare } from "./coach.mjs"

const user = (text, extra = {}) => ({ type: "user", timestamp: "2026-11-22T10:00:00Z", message: { role: "user", content: text }, ...extra })

test("slug matches Claude Code's project folder naming", () => {
  assert.equal(slugOf("/Users/me/Dev/q-harness"), "-Users-me-Dev-q-harness")
  assert.equal(slugOf("/Users/me/.claude/x"), "-Users-me--claude-x")
})

test("only typed prompts count", () => {
  assert.equal(promptOf(user("fix the login")), "fix the login")
  assert.equal(promptOf(user("x", { isMeta: true })), null)
  assert.equal(promptOf(user("<command-name>/clear</command-name>")), null)
  assert.equal(promptOf(user("<task-notification>done</task-notification>")), null)
  assert.equal(promptOf(user("[Request interrupted by user for tool use]")), null)
  assert.equal(promptOf(user([{ type: "tool_result", content: "ok" }])), null)
  assert.equal(promptOf({ type: "assistant", message: { content: "hi" } }), null)
  assert.equal(promptOf(user("This session is being continued from a previous conversation that ran out of context.")), null)
  assert.equal(promptOf(user("summary", { isCompactSummary: true })), null)
})

test("secrets are redacted", () => {
  const t = redact("use sk-ant-abcdefghijklmnop1234 and mail a@b.com, password=hunter2, ghp_abcdefghijklmnop1234")
  assert.doesNotMatch(t, /hunter2|a@b\.com|sk-ant-abcdefghijklmnop1234|ghp_abcdefghijklmnop1234/)
  assert.match(t, /\[REDACTED_KEY\].*\[REDACTED_EMAIL\].*password=\[REDACTED\].*\[REDACTED_TOKEN\]/)
})

test("jsonl parsing skips broken lines and old prompts", () => {
  const jsonl = [JSON.stringify(user("new one")), "{not json", JSON.stringify({ ...user("old one"), timestamp: "2026-01-01T00:00:00Z" })].join("\n")
  assert.deepEqual(promptsFromJsonl(jsonl, { since: "2026-11-01T00:00:00Z" }).map((p) => p.text), ["new one"])
})

test("a prompts file splits on --- or blank lines", () => {
  assert.equal(promptsFromText("a\n---\nb\nstill b\n---\nc").length, 3)
  assert.equal(promptsFromText("a\n\nb").length, 2)
})

test("extract reads only this workspace unless children are asked for, and dedupes", () => {
  const projects = mkdtempSync(join(tmpdir(), "qc-"))
  const write = (dir, lines) => {
    mkdirSync(join(projects, dir), { recursive: true })
    const p = join(projects, dir, "s.jsonl")
    writeFileSync(p, lines.map((l) => JSON.stringify(l)).join("\n"))
    utimesSync(p, new Date("2026-11-22"), new Date("2026-11-22"))
  }
  write("-w-repo", [user("make it fast"), user("make it fast")])
  write("-w-repo-playground", [user("child prompt")])
  write("-w-other", [user("other project")])
  const now = new Date("2026-11-23T00:00:00Z")
  assert.deepEqual(extract({ cwd: "/w/repo", projectsDir: projects, now }).prompts.map((p) => p.text), ["make it fast"])
  assert.equal(extract({ cwd: "/w/repo", projectsDir: projects, now, withChildren: true }).prompts.length, 2)
})

test("progress: unknown classes and empty reviews are refused; rates compare to the previous review", () => {
  assert.throws(() => addEntry(null, { date: "d", prompts: 10, counts: { typo: 1 } }), /unknown class/)
  assert.throws(() => addEntry(null, { date: "d", prompts: 0, counts: {} }), /positive/)
  let s = addEntry(null, { date: "2026-11-15", prompts: 20, counts: { "no-done-check": 10 } })
  s = addEntry(s, { date: "2026-11-22", prompts: 25, counts: { "no-done-check": 5 } })
  const row = compare(s).find((r) => r.class === "no-done-check")
  assert.deepEqual(row, { class: "no-done-check", now: 20, before: 50 })
})
