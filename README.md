# Mermaid Visual Editor

A browser-based visual editor and builder for [Mermaid.js](https://mermaid.js.org/) diagrams. Write Mermaid code with a live preview, or build flowcharts visually with no syntax required.

![stack](https://img.shields.io/badge/stack-Vite_+_React_+_TS-7c5cff)

## Features

- **Live editor + preview** — CodeMirror editor on the left, instant Mermaid render on the right with inline error messages.
- **Visual builder** — add nodes (9 shapes) and connections (5 edge styles) through forms; the Mermaid code is generated for you and pushed into the editor.
- **Templates** — ready-made starting points for flowchart, sequence, class, state, ER, Gantt, pie, mindmap, git graph, and user-journey diagrams.
- **Themes** — switch between `default`, `dark`, `forest`, and `neutral`.
- **Pan & zoom** — scroll-to-pan, `Ctrl/⌘ + wheel` to zoom, plus zoom controls and reset.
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
