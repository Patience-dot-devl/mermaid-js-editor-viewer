# Security Policy

## Supported versions

This is an actively developed project. Security fixes are applied to the
latest release on the `main` branch.

## Reporting a vulnerability

Please **do not** open a public issue for security problems.

Instead, use GitHub's private reporting:
[**Report a vulnerability**](https://github.com/Patience-dot-devl/mermaid-js-editor-viewer/security/advisories/new).

Include as much detail as you can:

- a description of the issue and its impact,
- steps to reproduce or a proof of concept,
- affected version, browser, and platform.

You can expect an initial response within a few days. Once the issue is
confirmed and a fix is ready, we'll publish an advisory and credit you unless
you prefer to remain anonymous.

## Scope notes

This app runs entirely client-side in the browser; there is no backend and no
data leaves your machine (diagrams are stored in `localStorage`).

Mermaid rendering uses `securityLevel: 'loose'` so that HTML labels and click
bindings in diagrams work. As a result, **you should only render diagram
source you trust** — pasting untrusted Mermaid code can execute embedded
scripts. This is an intentional trade-off, not a vulnerability in itself.
