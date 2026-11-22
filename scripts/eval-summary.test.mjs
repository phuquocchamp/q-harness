import { test } from "node:test"
import assert from "node:assert/strict"
import { median, verdict, neverFailingGraders, indicatorRates, summarize } from "./eval-summary.mjs"

const run = (score, graders) => ({ score, passed: score === 1, error: null, graders })
const g = (name, passed, scored = true) => ({ name, passed, scored })

test("median handles odd and even counts", () => {
  assert.equal(median([3, 1, 2]), 2)
  assert.equal(median([1, 2, 3, 4]), 2.5)
  assert.equal(median([]), null)
})

test("a gap inside the run-to-run spread is no measurable difference", () => {
  assert.equal(verdict([0.6, 0.8, 1], [0.4, 0.6, 0.8]), "no measurable difference")
})

test("non-overlapping ranges give a direction", () => {
  assert.equal(verdict([0.9, 1, 1], [0.2, 0.4, 0.5]), "better")
  assert.equal(verdict([0.1, 0.2], [0.5, 0.9]), "worse")
})

test("both arms at ceiling is flagged, not reported as a pass", () => {
  assert.equal(verdict([1, 1], [1, 1]), "non-discriminating (both arms at ceiling)")
  assert.equal(verdict([0, 0], [0, 0]), "non-discriminating (both arms at floor)")
})

test("graders that never fail are listed; graders that fail once are not", () => {
  const c = { arms: { with: [run(1, [g("a", true), g("b", true)])], without: [run(0.5, [g("a", true), g("b", false)])] } }
  assert.deepEqual(neverFailingGraders(c), ["a"])
})

test("indicator rates count only unscored graders in the with arm", () => {
  const c = { arms: { with: [run(1, [g("fired", true, false), g("x", true)]), run(1, [g("fired", false, false)])] } }
  assert.deepEqual(indicatorRates(c), { fired: { passed: 1, total: 2 } })
})

test("an empty result fails instead of reporting nothing", () => {
  assert.throws(() => summarize({ cases: [] }), /nothing was evaluated/)
})
