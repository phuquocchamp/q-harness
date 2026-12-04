# Design system

Plugins with a web UI (the q-graph viewer and the q-pilot Dashboard) share one look so q-harness reads as one product. The direction is [shadcn/ui](https://ui.shadcn.com/) (new-york style, neutral base) with one jade accent, the Geist type family and the shadcn "sidebar inset" app shell.

The shared files live in [`shared/ui/`](../../shared/ui/):

| File | What it holds |
|------|---------------|
| [`q-theme.css`](../../shared/ui/q-theme.css) | Design tokens (`--q-*`): colours for light and dark, type, radii, shadows |
| [`q-kit.css`](../../shared/ui/q-kit.css) | Components and the app shell, every class prefixed `q-`; it also declares the Geist `@font-face` rules |
| `fonts/` | Geist and Geist Mono variable woff2 files and their licence (SIL OFL 1.1, `OFL.txt`) |

## Sharing the files

A plugin installs on its own, so it cannot import from the repo root. `scripts/sync-ui.mjs` copies the shared files into each plugin's UI folder. CSS and SVG copies get a `GENERATED ... do not edit` header; fonts and `OFL.txt` are copied byte for byte.

```bash
node scripts/sync-ui.mjs           # write the copies
node scripts/sync-ui.mjs --check   # exit 1 and list copies that drifted (CI runs this)
node --test scripts/*.test.mjs     # tests for the script
```

Each UI folder gets `q-theme.css`, `q-kit.css`, `fonts/` and its plugin's icon as `icon.svg`. Today the folders are `plugins/q-graph/viewer/` and `plugins/q-pilot/runner/inspector/` (the `ui(...)` entries in `COPIES`). A plugin's server must serve these files without a token, like its other static assets, and its page links `q-theme.css`, then `q-kit.css`, then its own styles. No web fonts are fetched: both apps work offline.

## The app shell

Every q web UI uses the same frame, so a person who knows one knows them all:

```
┌ .q-shell ─────────────────────────────────────────────────────────────────┐
│ .q-sb (256px)          │ .q-inset (rounded, raised)                       │
│  .q-brand  q-harness   │  .q-topbar  [≡] │ project › session    status … │
│  Tools                 ├───────────────────────────────────────────────────┤
│   ▸ q-graph            │                                                   │
│  <the app's own nav>   │  the app's content                                │
│  …                     │                                                   │
│  [System|Light|Dark]   │                                                   │
└────────────────────────┴───────────────────────────────────────────────────┘
```

- **Sidebar** (`.q-sb`): the `.q-brand` block (the plugin icon in `.q-logo`, "q-harness", the tool name), a **Tools** group (`.q-sb-group`, `.q-sb-label`, `.q-sb-item`) that marks the current tool with `aria-current="page"`, then the app's own navigation, then a theme switch in the footer.
- **Inset** (`.q-inset`): a `.q-topbar` with the sidebar trigger, a `.q-sep-v`, a breadcrumb (`.q-crumb`, current page in `.q-cur`), then status and actions on the right.
- **Theme switch**: System / Light / Dark as `.q-tabs.q-tabs-sm.q-tabs-full`. It sets `data-theme` on `<html>` and saves the choice in `localStorage` (`q-graph-theme`, `q-pilot-theme`), applied by a small script in `<head>` so the page does not flash.
- **Collapse and narrow screens**: `.q-collapsed` on `.q-shell` hides the sidebar on desktop. At 760px and below the sidebar is a drawer: `.q-open` shows it over a `.q-scrim`.
- The Tools group lists only the current tool. Linking to a sibling tool's running server would hand one server's access token to another page, so it is not done yet.

## Components

| Component | Classes | Notes |
|-----------|---------|-------|
| Button | `.q-btn` + `-default` (or `-primary`), `-outline`, `-secondary`, `-ghost`, `-destructive`, `-link`; sizes `-sm`, `-xs`, `-icon` | Height 36 (32 sm, 24 xs), radius 8. Primary is jade. A pressed toggle uses `aria-pressed="true"` |
| Badge | `.q-badge` + `-default`, `-secondary`, `-outline`, `-run`, `-ok`, `-warn`, `-bad`, `-held`, `-live`, `-kind` | A kind badge sets `--kf` and `--k`; `.q-dot` is the 6px kind dot |
| State mark | `.q-mark` + `-run`, `-idle`, `-wait`, `-needs`, `-held`, `-ok`, `-bad`, `-end` | Shape and colour together (see below) |
| Card | `.q-card`, `-head`, `-title`, `-desc`, `-action`, `-body`, `-foot`; `.q-card-sm` | Radius 14, `--q-shadow-sm` |
| Input | `.q-input` (on an `<input>`, or a wrapper with an icon), `.q-label` | Focus ring is 3px jade at 50% |
| Tabs | `.q-tabs` (+ `-sm`, `-full`) with `aria-selected`, `aria-pressed` or `aria-current` children | Also the segmented control |
| Toggle group | `.q-toggles` with `aria-pressed` buttons | |
| Switch | `.q-switch` (`role="switch"` with `aria-checked`, or an `<input type="checkbox">`) | |
| Alert | `.q-alert` + `-warn`, `-held`, `-bad`, `-info`; `-title`, `-desc`, `-action` | |
| Table | `.q-table` | Row hover, `aria-selected` row |
| Others | `.q-kbd`, `.q-sep` (`-v`, `-h`), `.q-progress`, `.q-skel`, `.q-pop`, `.q-pop-item`, `.q-empty`, `.q-cap`, `.q-muted`, `.q-mono` | |

## Theme

Light is on `:root`. Dark applies under `@media (prefers-color-scheme: dark)` unless `<html data-theme="light">`, and always under `<html data-theme="dark">`. Both blocks set `color-scheme`. All tokens start with `--q-`; there is no alias layer. Colours are hex or rgba, never oklch, so canvas code can read them with `getComputedStyle`.

## Tokens

| Group | Tokens | shadcn name | Use |
|-------|--------|-------------|-----|
| Surfaces | `--q-bg`, `--q-surface`, `--q-raised`, `--q-sunken`, `--q-hover`, `--q-sidebar`, `--q-canvas` | background, card, popover, muted, accent, sidebar | Page, cards, popovers, wells and tab tracks, hover, sidebar, the graph canvas (a shade below the sidebar so cards stand out) |
| Text | `--q-fg`, `--q-fg-2`, `--q-muted`, `--q-faint` | foreground, muted-foreground | Primary, secondary, labels and meta, placeholder or disabled. `--q-muted` is `#6b6b6b` in light (shadcn's `#737373` fails 4.5:1 on muted) |
| Lines | `--q-line`, `--q-line-2`, `--q-grid` | border, input | Borders, input and strong borders, canvas grid |
| Accent | `--q-accent`, `--q-accent-hover`, `--q-accent-fg`, `--q-accent-soft`, `--q-accent-line`, `--q-ring` | primary, ring | Primary buttons, selection, done, focus |
| States | `--q-run`, `--q-ok`, `--q-warn`, `--q-bad`, `--q-held`, `--q-live`, `--q-interactive`, each with `-soft` (fill) and `-line` (border) | | Running, done, needs you, failed, held for review, recording, a person in control |
| Kinds | `--q-k-*` ink and `--q-kf-*` fill for `main`, `sub`, `team`, `run`, `tool`, `skill`, `mcp`, `rule`; `--q-kf-tint`, `--q-on-kf` | | Graph kinds only |
| Type | `--q-sans` (Geist), `--q-mono` (Geist Mono); `--q-fs-2xs` 11, `-xs` 12, `-sm` 13, `-md` 14, `-lg` 16, `-xl` 18, `-2xl` 20 px; `--q-fs-ui` 14, `--q-fs-cap` 12; `--q-lh-*`; `--q-fw-normal` 400, `-medium` 500, `-strong` 600 | text-sm, text-xs | The theme also sets tabular digits on `body` |
| Shape | `--q-r-xs` 4, `-sm` 6, `-md` 8, `-lg` 10, `-xl` 14, `-pill`; `--q-shadow-xs`, `-sm`, `-lg` (`-1` and `-2` are aliases); `--q-focus`; `--q-scrim` | radius 0.625rem scale | Radii, elevation, focus ring (a `box-shadow` value), dialog backdrop |
| Layout | `--q-header-h` 48, `--q-sidebar-w` 256 | | The shell |

## Colour rules

- Jade (`--q-accent`) means act, selected or done, and it is the focus ring.
- Blue (`--q-run`) means running and nothing else. A running node, row or chip gets a `--q-run` border and the pulsing `.q-mark-run` (or a spinner in a `.q-badge-run`), never a blue fill: the MCP kind is pastel blue, and a blue fill would look like an MCP use. Blue never marks a link or a button.
- Done is `--q-ok`, needs you `--q-warn`, failed `--q-bad`, held `--q-held`. Every state text passes 4.5:1 on its `-soft` fill in both themes.
- Kind inks (`--q-k-*`) go on dots, stripes, bars, icon tiles and the minimap, never on text, buttons, links or focus. Text stays `--q-fg`, `--q-fg-2` or `--q-muted`. A kind fill (`--q-kf-*`) tints icon tiles and context chips at `--q-kf-tint`, with `--q-on-kf` text.
- Canvas code that cannot use `var()` (a minimap, a chart, a favicon badge) reads the computed token and re-reads it when the theme changes.
- Do not restyle a third-party stylesheet in place; override it from the page's own style with `--q-*` values.

## State marks

| State | Mark | Colour |
|-------|------|--------|
| Running | filled dot with a pulsing ring | `--q-run` |
| Idle (open, waiting for input) | hollow ring | `--q-run` |
| Waiting on another agent | dashed ring | `--q-run` |
| Needs you | diamond | `--q-warn` |
| Held for review | diamond | `--q-held` |
| Done | filled dot | `--q-ok` |
| Failed | filled square | `--q-bad` |
| Ended | filled dot | `--q-faint` |

## Type rules

- Geist for prose, labels and headlines; Geist Mono only for data: ids, selectors, actions, tool names, URLs and numbers in tables. A headline is sans even when its text is an action.
- Weights 400, 500 and 600 only. UI text is 14px, meta 12px. Section labels are sentence case in `.q-sb-label` or `.q-cap` style (12px, 500, muted), as in shadcn.
- Live values must not move the layout: digits are tabular (from the theme), a changing number gets a `min-width` in `ch`, changing text is clamped to a fixed number of lines (`line-clamp`, full text in `title`), a list that fills in has a fixed height, and a scrolling column uses `scrollbar-gutter: stable`. A placeholder takes the same box as the content that replaces it.
- Never use the middle dot (`·`) as a separator in UI text.

## Icons

Every plugin has an icon in [`docs/images/icons/`](../images/icons/) (the source of truth), with PNG exports at 1024, 512, 256 and 32 px in `png/`:

| | | | | | |
|:-:|:-:|:-:|:-:|:-:|:-:|
| <img src="../images/icons/q-harness.svg" width="64" alt=""> | <img src="../images/icons/q-pilot.svg" width="64" alt=""> | <img src="../images/icons/q-panel.svg" width="64" alt=""> | <img src="../images/icons/q-graph.svg" width="64" alt=""> | <img src="../images/icons/q-advisor.svg" width="64" alt=""> | <img src="../images/icons/q-engine.svg" width="64" alt=""> |
| `q-harness` `q_` | `q-pilot` pointer | `q-panel` panel | `q-graph` agent tree | `q-advisor` speech bubble | `q-engine` gear |

`q-pilot-window.svg` is an alternate q-pilot icon (a browser window), not used.

Rules:

- One family: a dark dotted tile (`#0E0F12`, dots and border `#2A2D35`), the amber q from the banner (`#F5A623`), and one off-white (`#ECEAE4`) glyph per plugin. Keep the q amber; change only the glyph. The amber stays in the icons and never becomes a UI colour.
- Drawn on the macOS app-icon grid: a 412 px tile, corner radius 92, inside a 512 px box. The sync copies crop the viewBox to the tile (`50 50 412 412`) so a favicon or brand mark fills its box.
- A web UI uses its copy as the favicon and as the `.q-logo` in the sidebar brand. The q-pilot Dashboard draws the run's tone as a badge on the icon's top-right corner (`renderTab` in `inspector/app.js`), and the app window shows that favicon. Chrome's `--app` window takes its title-bar and taskbar icon from the favicon. On macOS the Dock still shows the browser's own icon.
- To add or change an icon, edit the SVG under `docs/images/icons/`, add a `ui(...)` entry for a plugin that serves it, and run `node scripts/sync-ui.mjs`. Re-export the PNGs when the SVG changes.

## Terminal UI

A mod's Ink output follows the host's theme, not these tokens. Use a `ThemeKey` for meaning: `'success'`, `'warning'`, `'error'` (`Color` is `ThemeKey | string`). A kind colour has no theme key, so use a mid-luminance hex that reads on light and dark terminals: main `#3969de`, subagent `#1f966f`, teammate `#a72f83`, workflow run `#d2562a`; the q-graph raster also uses tool `#8b5628`, skill `#9a55d1`, MCP `#1080a6`, rule `#3ea313`. Leave body text in the terminal's own colour.
