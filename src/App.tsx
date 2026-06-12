import { useCallback, useEffect, useRef, useState } from 'react'
import Editor from './components/Editor'
import Preview from './components/Preview'
import Builder from './components/Builder'
import { templates } from './lib/templates'
import { copyText, downloadPng, downloadSvg } from './lib/export'

const STORAGE_KEY = 'mermaid-editor:code'
const THEME_KEY = 'mermaid-editor:theme'

const THEMES = ['default', 'dark', 'forest', 'neutral'] as const

type SidePanel = 'templates' | 'builder'

export default function App() {
  const [code, setCode] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY) ?? templates[0].code,
  )
  const [theme, setTheme] = useState<string>(() => localStorage.getItem(THEME_KEY) ?? 'default')
  const [panel, setPanel] = useState<SidePanel>('templates')
  const [toast, setToast] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const handleSvgRef = useCallback((el: SVGSVGElement | null) => {
    svgRef.current = el
  }, [])

  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(STORAGE_KEY, code), 300)
    return () => clearTimeout(t)
  }, [code])

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  const flash = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 1800)
  }

  const onExportSvg = () => {
    if (!svgRef.current) return flash('Nothing to export yet')
    downloadSvg(svgRef.current)
    flash('SVG downloaded')
  }

  const onExportPng = async () => {
    if (!svgRef.current) return flash('Nothing to export yet')
    const bg = theme === 'dark' ? '#1e1e2e' : '#ffffff'
    await downloadPng(svgRef.current, 'diagram.png', 2, bg)
    flash('PNG downloaded')
  }

  const onCopyCode = async () => {
    const ok = await copyText(code)
    flash(ok ? 'Code copied' : 'Copy failed')
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="logo">🧜‍♀️</span>
          <span>Mermaid Visual Editor</span>
        </div>
        <div className="topbar-actions">
          <label className="theme-select">
            Theme
            <select value={theme} onChange={(e) => setTheme(e.target.value)}>
              {THEMES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
          <button onClick={onCopyCode}>Copy code</button>
          <button onClick={onExportSvg}>Export SVG</button>
          <button className="primary" onClick={onExportPng}>Export PNG</button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <div className="sidebar-tabs">
            <button
              className={panel === 'templates' ? 'active' : ''}
              onClick={() => setPanel('templates')}
            >
              Templates
            </button>
            <button
              className={panel === 'builder' ? 'active' : ''}
              onClick={() => setPanel('builder')}
            >
              Builder
            </button>
          </div>
          <div className="sidebar-body">
            {panel === 'templates' ? (
              <div className="template-list">
                {templates.map((t) => (
                  <button key={t.id} className="template-card" onClick={() => setCode(t.code)}>
                    {t.name}
                  </button>
                ))}
              </div>
            ) : (
              <Builder onApply={(c) => { setCode(c); flash('Applied to editor') }} />
            )}
          </div>
        </aside>

        <main className="panes">
          <section className="pane editor-pane">
            <div className="pane-head">Code</div>
            <Editor value={code} onChange={setCode} />
          </section>
          <section className="pane preview-pane">
            <div className="pane-head">Preview</div>
            <Preview code={code} theme={theme} onSvgRef={handleSvgRef} />
          </section>
        </main>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
