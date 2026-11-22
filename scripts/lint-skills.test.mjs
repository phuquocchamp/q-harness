import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseFrontmatter, lintSkill, lintAgent, lintEvalCase, lintRepo } from "./lint-skills.mjs"

const skill = (fm, body = "# x\n") => `---\n${fm}\n---\n\n${body}`

test("a well-formed skill passes", () => {
  assert.deepEqual(lintSkill("plugins/p/skills/swe-core/SKILL.md", skill('name: swe-core\ndescription: "Use when: coding."')), [])
})

// The real failure that motivated this rule: three q-engine eval cases had
// `description: near-miss: ...` and did not load in claude plugin eval.
test("an unquoted value with ': ' fails, quoted passes", () => {
  assert.equal(lintEvalCase("e/prompt.md", "---\ndescription: near-miss: a concept question\n---\nhi").length, 1)
  assert.deepEqual(lintEvalCase("e/prompt.md", '---\ndescription: "near-miss: a concept question"\n---\nhi'), [])
})

test("list and block values are not flagged", () => {
  assert.deepEqual(parseFrontmatter("---\nallowed_tools: [Skill, Read]\ndescription: >\n  a: b\n---\n").errors, [])
})

test("name must match the folder", () => {
  const errs = lintSkill("plugins/p/skills/explain-diagram/SKILL.md", skill('name: diagram\ndescription: "x"'))
  assert.match(errs[0], /differs from folder "explain-diagram"/)
})

test("over-long description and oversized SKILL.md fail", () => {
  assert.match(lintSkill("s/a/SKILL.md", skill(`name: a\ndescription: "${"x".repeat(1100)}"`))[0], /max 1024/)
  assert.match(lintSkill("s/a/SKILL.md", skill('name: a\ndescription: "x"', "l\n".repeat(600)))[0], /max 500/)
})

test("agent name must match its file", () => {
  assert.match(lintAgent("plugins/p/agents/swe-reviewer.md", '---\nname: reviewer\ndescription: "x"\n---\n')[0], /differs from file/)
})

test("an empty repo fails instead of passing vacuously", () => {
  assert.match(lintRepo(mkdtempSync(join(tmpdir(), "ls-"))).errors[0], /nothing was linted/)
})
