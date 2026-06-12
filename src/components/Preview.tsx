import { useCallback, useEffect, useRef, useState } from 'react'
import mermaid from 'mermaid'

interface PreviewProps {
  code: string
  theme: string
  onSvgRef: (svg: SVGSVGElement | null) => void
}

let renderSeq = 0

export default function Preview({ code, theme, onSvgRef }: PreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)

  // Pan / zoom state
  const [scale, setScale] = useState(1)
  const [tx, setTx] = useState(0)
  const [ty, setTy] = useState(0)
  const [fullscreen, setFullscreen] = useState(false)
  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null)

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: theme as never,
      securityLevel: 'loose',
      flowchart: { htmlLabels: true },
    })
  }, [theme])

  useEffect(() => {
    let cancelled = false
    const id = `mmd-${++renderSeq}`
    const trimmed = code.trim()
    if (!trimmed) {
      setError(null)
      if (hostRef.current) hostRef.current.innerHTML = ''
      onSvgRef(null)
      return
    }

    mermaid
      .render(id, trimmed)
      .then(({ svg, bindFunctions }) => {
        if (cancelled || !hostRef.current) return
        hostRef.current.innerHTML = svg
        const svgEl = hostRef.current.querySelector('svg')
        if (svgEl) {
          svgEl.style.maxWidth = '100%'
          svgEl.style.height = 'auto'
          bindFunctions?.(hostRef.current)
          onSvgRef(svgEl as SVGSVGElement)
        }
        setError(null)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
        onSvgRef(null)
      })

    return () => {
      cancelled = true
    }
  }, [code, theme, onSvgRef])

  const onWheel = useCallback((e: React.WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return
    e.preventDefault()
    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1
    setScale((s) => Math.min(8, Math.max(0.1, s * factor)))
  }, [])

  const onMouseDown = (e: React.MouseEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, tx, ty }
  }
  const onMouseMove = (e: React.MouseEvent) => {
    if (!drag.current) return
    setTx(drag.current.tx + (e.clientX - drag.current.x))
    setTy(drag.current.ty + (e.clientY - drag.current.y))
  }
  const endDrag = () => {
    drag.current = null
  }

  const resetView = () => {
    setScale(1)
    setTx(0)
    setTy(0)
  }

  // Exit fullscreen on Escape
  useEffect(() => {
    if (!fullscreen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [fullscreen])

  return (
    <div className={`preview${fullscreen ? ' fullscreen' : ''}`} ref={containerRef}>
      <div className="preview-controls">
        <button onClick={() => setScale((s) => Math.min(8, s * 1.2))} title="Zoom in">＋</button>
        <button onClick={() => setScale((s) => Math.max(0.1, s / 1.2))} title="Zoom out">－</button>
        <button onClick={resetView} title="Reset view">⤢</button>
        <span className="zoom-label">{Math.round(scale * 100)}%</span>
        <button
          onClick={() => setFullscreen((f) => !f)}
          title={fullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}
        >
          {fullscreen ? '🗗' : '⛶'}
        </button>
      </div>
      <div
        className="preview-canvas"
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
      >
        <div
          className="preview-stage"
          style={{ transform: `translate(${tx}px, ${ty}px) scale(${scale})` }}
        >
          <div ref={hostRef} className="mermaid-host" />
        </div>
      </div>
      {error && (
        <div className="preview-error">
          <strong>Diagram error</strong>
          <pre>{error}</pre>
        </div>
      )}
    </div>
  )
}
