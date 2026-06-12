# Mermaid Visual Editor

A browser-based visual editor and builder for [Mermaid.js](https://mermaid.js.org/) diagrams. Write Mermaid code with a live preview, or build flowcharts visually with no syntax required.

![stack](https://img.shields.io/badge/stack-Vite_+_React_+_TS-7c5cff)
[![license: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen)](CONTRIBUTING.md)

## Features

- **Live editor + preview** — CodeMirror editor on the left, instant Mermaid render on the right with inline error messages.
- **Visual builder** — a drag-and-drop canvas (powered by React Flow) where you drop nodes (9 shapes), wire up connections (5 edge styles) by dragging between handles, and rename them inline; the Mermaid code is generated for you and pushed into the editor. Includes a minimap and the canvas layout is saved to `localStorage`.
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

## Install as a PWA (offline app, any browser)

The build is also a **Progressive Web App**: it ships a web manifest and a service
worker (via [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app/)) that precaches
every asset, so once installed it launches in its own window and runs fully offline.

1. Serve the build over `http://localhost` or any HTTPS host:
   ```bash
   npm run build && npm run preview
   ```
2. Open it in Chrome / Edge and click the **Install** icon in the address bar
   (or *menu → Install Mermaid Visual Editor*).
3. It opens in a standalone window and works offline; updates are applied
   automatically on the next launch (`registerType: 'autoUpdate'`).

PWA config lives in `vite.config.ts` (`VitePWA({ ... })`); install icons are in
`public/icons/pwa-*.png`.

## How it works

| Area | File |
| --- | --- |
| App shell, toolbar, export, persistence | `src/App.tsx` |
| Code editor (CodeMirror) | `src/components/Editor.tsx` |
| Mermaid render + pan/zoom | `src/components/Preview.tsx` |
| Drag-and-drop visual builder (React Flow) | `src/components/CanvasBuilder.tsx` |
| Flowchart model → Mermaid codegen | `src/lib/flowchart.ts` |
| Diagram templates | `src/lib/templates.ts` |
| SVG/PNG/clipboard export | `src/lib/export.ts` |

## Notes

- The visual **Builder** targets flowcharts. For other diagram types, use the **Templates** tab as a starting point and edit the code directly — the live preview validates as you type.
- Rendering uses `securityLevel: 'loose'` so HTML labels and click bindings work; serve trusted content only. See [SECURITY.md](SECURITY.md).

## Contributing

Contributions are welcome! Bug reports, feature ideas, docs, and code all help.
See [CONTRIBUTING.md](CONTRIBUTING.md) for how to set up the project and open a
pull request. To report a security issue, follow [SECURITY.md](SECURITY.md).

## License

Released under the [MIT License](LICENSE). Mermaid.js and the other
dependencies are the property of their respective authors and carry their own
licenses — all of them permissive (MIT / ISC / BSD / Apache-2.0). The bundled
production dependencies and their full license texts are listed in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md), which you can regenerate with:

```bash
npm run licenses
```
