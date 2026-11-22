---
name: ste-writing
description: 'Use when the user says "STE", "ASD-STE100", "Simplified Technical English", "explain in STE", "rewrite this in plain/simple technical English", "80% STE", "make this easier to read", or asks for a runbook, procedure, or safety note in controlled English. Writes, explains, or rewrites text to the rules of ASD-STE100 Simplified Technical English: short sentences, one meaning for each word, active voice. Two modes: soft (default) and strict. Do NOT use for a small typo or grammar fix, for non-English text, for code, or when the user wants a diagram (use q-explain:explain-diagram), an interactive page (use q-explain:explain-html), or a narrated video (use q-explain:explain-video).'
---

# STE writing

ASD-STE100 Simplified Technical English (STE) limits vocabulary and grammar so that each sentence has one meaning. The result is often easier to read than normal prose, also for readers whose first language is not English.

## Pick a mode

| Mode | When | What changes |
|---|---|---|
| **Soft** (default) | "explain in STE", "80% STE", "make it readable" | Apply the writing rules. Keep technical names and common words that are clear. |
| **Strict** | "strict STE", "full ASD-STE100", procedures, safety text | Apply all writing rules. Replace every word you know is not approved. List doubtful words. |

## Workflow

1. Decide the text type for each part: **procedure** (tells the reader to do something) or **description** (tells the reader how something is or works). The limits are different.
2. Read `references/rules.md` for limits and verb rules. Read `references/substitutions.md` for word swaps.
3. Write or rewrite the text.
4. Check the text with the checklist below. Fix each failure.
5. In strict mode, add a short "STE notes" list at the end: words you kept as technical names, and words you were not sure about.

## Checklist

- [ ] Procedure sentences: 20 words or fewer. Descriptive sentences: 25 words or fewer.
- [ ] One instruction in each sentence (two only when the reader does them at the same time).
- [ ] Procedures use the command form and the active voice.
- [ ] No -ing verb forms, except inside a technical name ("logging level").
- [ ] No "has done" or "is doing" verb forms.
- [ ] Noun clusters: 3 words or fewer.
- [ ] 6 sentences or fewer in each paragraph. One topic in each paragraph.
- [ ] The same word for the same thing every time.
- [ ] Articles ("the", "a") and "this" are present.
- [ ] Warnings: WARNING = a risk you cannot undo (injury, data loss, outage). CAUTION = a risk you can recover from. Command first, then the risk.
- [ ] Complex content is in a vertical list.
- [ ] Plain-writing pass: no filler openers ("It is important to note that"), no hype words ("seamless", "robust", "powerful"), no hedges stacked on hedges.

## Examples

Before: "In order to facilitate a smoother rollout, it is recommended that the team initiates the feature flag prior to the release window."
After: "Turn on the feature flag before the release window. This makes the rollout easier."

Before: "Prior to deploying, it's important to ensure that migrations have been applied in order to avoid errors."
After: "Apply the migrations before you deploy. If you do not, the service can fail."

## Honesty about the dictionary

The official STE dictionary has a fixed list of approved words, each with one meaning and one part of speech. The files here hold common substitutions only, not the dictionary. Never claim that text is 100% compliant. Say "written to STE rules" instead. The official specification is free from asd-ste100.org.
