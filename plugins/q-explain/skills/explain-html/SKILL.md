---
name: explain-html
description: 'Use when the user says "explain in HTML", "make an interactive explainer", "make an interactive page", "build a page that teaches X", "visual explainer", "interactive walkthrough", "giải thích bằng web", or wants something more engaging than text or a static diagram. Explains a topic, codebase, algorithm, or LLM output as a custom interactive web page with step-through controls, sliders, toggles, animations, and live examples. The outcome is a shareable page: an Artifact when the Artifact tool is available, otherwise one self-contained local .html file. Do NOT use for a single static diagram (use q-explain:explain-diagram), for a data dashboard (use dataviz or a Dashboard type if available), for a narrated video (use q-explain:explain-video), or for plain-English rewriting (use q-explain:ste-writing).'
---

# Explain with an interactive HTML page

A one-off, discardable web page that teaches exactly one topic is cheap to build and worth it. Aim for a small explorable, not a slide deck.

## Pick the output

- **The Artifact tool is available**: follow "Artifact path" below.
- **It is not available**: write one self-contained `.html` file. Inline all CSS and JS. Use a pinned CDN script only when it is unavoidable, and tell the user that the page then needs a network connection. Save it in the user's chosen folder or the scratchpad directory, and tell the user the absolute path.

### Artifact path (only when the Artifact tool is available)

1. Call the Artifact tool with `action: "quickstart"` and `intent: "other"`.
2. Follow its result. It loads the page-design rules (`artifact-design`). Do not invent your own page rules.
3. If the page has a diagram, also load `artifact-diagramming` if it is available.
4. If the page has charts, load `dataviz` if it is available.
5. Write the HTML to the scratchpad directory, publish it with the Artifact tool, and give the user the link.

### Local file path (no Artifact tool)

- Set colors as CSS variables and support `prefers-color-scheme: dark`.
- Make it work at phone width (no horizontal scroll) and with the keyboard.
- The file must open from disk with no build step.

## Plan the page (before you write code)

Write a 5-line plan for yourself:
1. **The one question** the page answers.
2. **The "aha"**: the one thing the user must see to understand.
3. **The interaction** that produces the aha. Examples: move a slider and watch the state change; click "Next" to run one step of the algorithm; toggle "with / without cache"; hover a token to see its attention.
4. **Sections**: 3-6, from intuition to detail.
5. **Ground truth**: the files, docs, or sources you read. Read them first. Use real names and real numbers.

## Page patterns that work

- **Stepper**: Prev / Next / Play buttons walk through an algorithm or request flow. Highlight the active part.
- **Explorable parameter**: a slider changes an input; the output (graph, table, diagram) updates live.
- **Side-by-side**: before vs after, naive vs optimized, correct vs buggy.
- **Annotated code**: code on one side, a diagram on the other; click a line to highlight its effect.
- **Quiz checkpoint**: 1-3 short questions at the end, with instant feedback.

## Content rules

- Prose on the page: soft STE (short sentences, active voice, one topic in each paragraph; see `q-explain:ste-writing`).
- Show, then tell: interaction first, text second.
- Every animation must explain something. No decoration-only motion.
- Keep it to one page. It is discardable; it does not need to be a product.

## Done means

- The page answers the one question.
- The interaction works with mouse and keyboard, and at phone width.
- You gave the user the link (or the absolute file path) and a 2-line summary of what to try first.
