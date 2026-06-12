# Contributing to Mermaid Visual Editor

Thanks for taking the time to contribute! 🎉 This project is free and open
source software, and contributions of all kinds are welcome — bug reports,
feature ideas, documentation fixes, and code.

By participating, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

## Ways to contribute

- **Report a bug** — open a [bug report](https://github.com/Patience-dot-devl/mermaid-js-editor-viewer/issues/new?template=bug_report.md).
- **Request a feature** — open a [feature request](https://github.com/Patience-dot-devl/mermaid-js-editor-viewer/issues/new?template=feature_request.md).
- **Improve the docs** — even fixing a typo helps.
- **Submit code** — see the workflow below.

## Development setup

You'll need [Node.js](https://nodejs.org/) 18 or newer (which includes `npm`).

```bash
git clone https://github.com/Patience-dot-devl/mermaid-js-editor-viewer.git
cd mermaid-js-editor-viewer
npm install
npm run dev      # http://localhost:5173
```

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload. |
| `npm run build` | Type-check (`tsc -b`) then bundle to `dist/`. |
| `npm run preview` | Serve the production build locally. |

Before opening a pull request, make sure the project builds cleanly:

```bash
npm run build
```

This runs the TypeScript compiler in addition to bundling, so type errors will
surface here.

## Project layout

| Area | File |
| --- | --- |
| App shell, toolbar, export, persistence | `src/App.tsx` |
| Code editor (CodeMirror) | `src/components/Editor.tsx` |
| Mermaid render + pan/zoom | `src/components/Preview.tsx` |
| Drag-and-drop visual builder (React Flow) | `src/components/CanvasBuilder.tsx` |
| Flowchart model → Mermaid codegen | `src/lib/flowchart.ts` |
| Diagram templates | `src/lib/templates.ts` |
| SVG/PNG/clipboard export | `src/lib/export.ts` |
| Browser-extension + PWA wiring | `public/manifest.json`, `public/background.js`, `vite.config.ts` |

See the [README](README.md#how-it-works) for more detail on how the pieces fit
together.

## Pull request workflow

1. **Fork** the repository and create a branch from `main`:
   ```bash
   git checkout -b my-feature
   ```
2. Make your change. Keep it focused — one logical change per PR is easier to
   review.
3. Match the existing code style (TypeScript, functional React components,
   2-space indentation). There is no separate linter step; please keep
   formatting consistent with the surrounding code.
4. Run `npm run build` to confirm there are no type or build errors.
5. If your change is user-facing, update the [README](README.md) so the docs
   stay accurate.
6. Commit with a clear message, push to your fork, and open a pull request
   against `main`. Fill in the PR template and link any related issue.

A maintainer will review your PR as soon as they can. Thanks again!

## License

By contributing, you agree that your contributions will be licensed under the
[MIT License](LICENSE) that covers the project.
