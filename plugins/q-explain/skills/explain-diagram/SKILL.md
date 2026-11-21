---
name: explain-diagram
description: 'Use when the user says "explain with a diagram", "draw this", "draw a diagram", "visualize how X works", "show me the architecture/flow", "sơ đồ", "diagram this", or when a written answer would need more than about 3 paragraphs to describe structure, sequence, or relationships. Explains a concept, system, codebase, flow, or LLM output as a static diagram instead of prose, and picks a drawing tool that is available (Mermaid always works). Do NOT use for data charts (use dataviz if available), for an interactive page with controls (use q-explain:explain-html), for a narrated video (use q-explain:explain-video), or for plain-English rewriting (use q-explain:ste-writing).'
---

# Explain with a diagram

A diagram is often faster to read than text. Your job: pick the right diagram type, pick a tool that is available, and make the diagram show the real mechanism.

## 1. Pick the diagram type

| The question is about... | Diagram type |
|---|---|
| Parts and how they connect | Box-and-arrow architecture or component diagram |
| Steps over time, who calls whom | Sequence diagram |
| Decisions and branches | Flowchart |
| States and transitions | State diagram |
| Data shapes and relations | ER or class diagram |
| A concept with sub-concepts | Annotated anatomy sheet (like an engineering drawing: labeled panels A, B, C) |
| Before vs after, A vs B | Side-by-side comparison |

For a big topic, use a **multi-panel sheet**: 3-6 small panels, each one answers one sub-question. Label the panels A, B, C so the user can refer to them.

## 2. Pick the tool

Every row except the first two needs something that may not be installed. Check first; fall back to Mermaid when in doubt.

| Where the user will look | Tool | Needs |
|---|---|---|
| Terminal only, quick answer | Mermaid code block, or ASCII art for fewer than 10 boxes | Nothing |
| Diagram file inside a repo's docs | Mermaid in a `.md` file (diffable) | Nothing |
| Browser page, shareable | Load the `artifact-diagramming` skill and draw inline SVG in an Artifact | The Artifact tool and the `artifact-diagramming` skill, if available |
| Browser page, no Artifact tool | One self-contained local `.html` file with inline SVG (or Mermaid from a CDN). Give the user the absolute path | Nothing |
| Editable canvas, export PNG/SVG/.excalidraw | Load the `excalidraw-skill` skill | `excalidraw-skill`, if installed (see below) |

Default: if the Artifact tool is available and the diagram has more than about 8 nodes, use `artifact-diagramming`. Otherwise use Mermaid.

**Excalidraw gate.** Use `excalidraw-skill` only if it is in your skill list. Its CLI runs through `npx` (it can download a package). Ask the user before the first `npx` command. If the user says no, use Mermaid.

## 3. Content rules

- Show the real mechanism. Use real names from the code or the source (function names, services, fields), not "Service A".
- Ground it first. If the diagram is about code, read the code before you draw. Do not draw from memory.
- One idea in each panel. About 12 nodes or fewer in each panel. Split a bigger panel.
- Label every arrow with a verb or the data that moves ("sends JWT", "writes row").
- Annotate: put 1-line callouts next to the difficult parts. Write callouts in soft STE (short, active voice; see `q-explain:ste-writing`).
- Add a legend if color or line style has a meaning.
- Under the diagram, give 5 short bullets or fewer: what to notice.

## 4. Check

- Can the user answer the original question from the diagram alone?
- Does each arrow direction match the real data or control flow?
- In SVG or HTML: can you read it in both light and dark themes?
- If the user wants to click, step, or change values, the diagram is not enough. Offer `q-explain:explain-html`.
