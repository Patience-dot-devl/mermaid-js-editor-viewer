# Mermaid Visual Editor

A browser-based visual editor and builder for [Mermaid.js](https://mermaid.js.org/) diagrams. Write Mermaid code with a live preview, or build flowcharts visually with no syntax required.

![stack](https://img.shields.io/badge/stack-Vite_+_React_+_TS-7c5cff)

## Features

- **Live editor + preview** — CodeMirror editor on the left, instant Mermaid render on the right with inline error messages.
- **Visual builder** — add nodes (9 shapes) and connections (5 edge styles) through forms; the Mermaid code is generated for you and pushed into the editor.
- **Templates** — ready-made starting points for flowchart, sequence, class, state, ER, Gantt, pie, mindmap, git graph, and user-journey diagrams.
- **Themes** — switch between `default`, `dark`, `forest`, and `neutral`.
- **Pan & zoom** — scroll-to-pan, `Ctrl/⌘ + wheel` to zoom, plus zoom controls and reset.
- **Fullscreen preview** — expand the diagram to fill the whole window (⛶ button / `Esc` to exit) to inspect large, complex flows.
- **Export** — download as **SVG** or **PNG** (2× scale), or copy the code to the clipboard.
- **Auto-save** — your diagram and theme persist in `localStorage` across reloads.

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
```

### Build for production

```bash
npm run build    # type-checks then bundles to dist/
npm run preview  # serve the production build
```

## Run as a browser extension (no server required)

The app is fully client-side, so the production build doubles as a self-contained
**Manifest V3** browser extension. The `npm run build` output in `dist/` *is* the
unpacked extension — clicking the toolbar icon opens the editor in a full browser
tab (ideal for inspecting large flows). No dev server / localhost needed; it runs
entirely offline.

```bash
npm run build    # produces dist/ (includes manifest.json, background.js, icons/)
```

**Load it in Chrome / Edge / Brave:**

1. Go to `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode** (top-right).
3. Click **Load unpacked** and select the `dist/` folder.
4. Pin the **Mermaid Visual Editor** icon and click it — the editor opens in a full tab.

Re-run `npm run build` after code changes, then hit the **reload** ↻ button on the
extension card to pick them up. Extension wiring lives in `public/manifest.json` and
`public/background.js` (both copied verbatim into `dist/` by Vite).

## How it works

| Area | File |
| --- | --- |
| App shell, toolbar, export, persistence | `src/App.tsx` |
| Code editor (CodeMirror) | `src/components/Editor.tsx` |
| Mermaid render + pan/zoom | `src/components/Preview.tsx` |
| Visual flowchart builder | `src/components/Builder.tsx` |
| Flowchart model → Mermaid codegen | `src/lib/flowchart.ts` |
| Diagram templates | `src/lib/templates.ts` |
| SVG/PNG/clipboard export | `src/lib/export.ts` |

## Notes

- The visual **Builder** targets flowcharts. For other diagram types, use the **Templates** tab as a starting point and edit the code directly — the live preview validates as you type.
- Rendering uses `securityLevel: 'loose'` so HTML labels and click bindings work; serve trusted content only.
