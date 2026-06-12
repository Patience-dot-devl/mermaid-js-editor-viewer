#!/usr/bin/env node
// Generates THIRD-PARTY-NOTICES.md from the installed production dependencies.
// Run with: npm run licenses
//
// Requires dependencies to be installed (`npm ci`). Uses license-checker-rseidelsohn
// via npx to collect each package's license + license file, then embeds the texts.

import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const work = mkdtempSync(join(tmpdir(), 'notices-'))
const jsonOut = join(work, 'licenses.json')
const filesDir = join(work, 'files')

console.log('Collecting production dependency licenses…')
execFileSync(
  'npx',
  [
    '--yes',
    'license-checker-rseidelsohn@latest',
    '--production',
    '--files', filesDir,
    '--json',
    '--out', jsonOut,
  ],
  { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] },
)

const data = JSON.parse(readFileSync(jsonOut, 'utf8'))
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const selfPrefix = `${pkg.name}@`

const entries = Object.entries(data)
  .filter(([k]) => !k.startsWith(selfPrefix))
  .sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()))

const summary = {}
for (const [, v] of entries) {
  const l = Array.isArray(v.licenses) ? v.licenses.join('/') : v.licenses || 'UNKNOWN'
  summary[l] = (summary[l] || 0) + 1
}

let out = '# Third-Party Notices\n\n'
out += 'This project bundles the open-source packages listed below into its production build. '
out += 'Each is distributed under its own license; the full license texts follow.\n\n'
out += 'This file is generated — run `npm run licenses` to regenerate it after changing dependencies.\n\n'
out += `**${entries.length} production dependencies.** License distribution:\n\n`
for (const [k, v] of Object.entries(summary).sort((a, b) => b[1] - a[1])) out += `- ${k}: ${v}\n`
out += '\n---\n\n'

for (const [name, v] of entries) {
  const lic = Array.isArray(v.licenses) ? v.licenses.join(' / ') : v.licenses || 'UNKNOWN'
  out += `## ${name}\n\n- License: ${lic}\n`
  if (v.repository) out += `- Repository: ${v.repository}\n`
  if (v.publisher) out += `- Publisher: ${v.publisher}\n`
  let text = ''
  if (v.licenseFile && existsSync(v.licenseFile)) {
    try {
      text = readFileSync(v.licenseFile, 'utf8').trim()
    } catch {
      /* ignore unreadable license file */
    }
  }
  if (text) {
    const fence = text.includes('```') ? '~~~' : '```'
    out += `\n<details><summary>License text</summary>\n\n${fence}\n${text}\n${fence}\n\n</details>\n\n`
  } else {
    out += '\n_(License text not available in package; see the repository.)_\n\n'
  }
  out += '---\n\n'
}

writeFileSync(join(root, 'THIRD-PARTY-NOTICES.md'), out)
rmSync(work, { recursive: true, force: true })
console.log(`Wrote THIRD-PARTY-NOTICES.md (${entries.length} packages).`)
