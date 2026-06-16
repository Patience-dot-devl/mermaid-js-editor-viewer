// A small model for the visual flowchart builder + mermaid code generation.

export type Direction = 'TD' | 'TB' | 'BT' | 'LR' | 'RL'

export type NodeShape =
  | 'rect'
  | 'round'
  | 'stadium'
  | 'circle'
  | 'diamond'
  | 'hexagon'
  | 'subroutine'
  | 'cylinder'
  | 'parallelogram'

export type EdgeType = 'arrow' | 'open' | 'dotted' | 'thick' | 'invisible'

export interface FlowNode {
  id: string
  label: string
  shape: NodeShape
}

export interface FlowEdge {
  id: string
  from: string
  to: string
  label: string
  type: EdgeType
}

export interface SubGraph {
  id: string
  label: string
  children: string[]
}

export interface FlowModel {
  direction: Direction
  nodes: FlowNode[]
  edges: FlowEdge[]
  subgraphs?: SubGraph[]
}

export const SHAPE_LABELS: Record<NodeShape, string> = {
  rect: 'Rectangle',
  round: 'Rounded',
  stadium: 'Stadium / Pill',
  circle: 'Circle',
  diamond: 'Decision (Diamond)',
  hexagon: 'Hexagon',
  subroutine: 'Subroutine',
  cylinder: 'Database',
  parallelogram: 'Input/Output',
}

export const EDGE_LABELS: Record<EdgeType, string> = {
  arrow: 'Arrow  -->',
  open: 'Open line  ---',
  dotted: 'Dotted  -.->',
  thick: 'Thick  ==>',
  invisible: 'Invisible  ~~~',
}

const DIRECTION_LABELS: Record<Direction, string> = {
  TD: 'Top → Down',
  TB: 'Top → Bottom',
  BT: 'Bottom → Top',
  LR: 'Left → Right',
  RL: 'Right → Left',
}

export const DIRECTIONS = Object.entries(DIRECTION_LABELS) as [Direction, string][]

function wrapShape(label: string, shape: NodeShape): string {
  const t = label.includes('"') ? label : `"${label}"`
  switch (shape) {
    case 'rect':
      return `[${t}]`
    case 'round':
      return `(${t})`
    case 'stadium':
      return `([${t}])`
    case 'circle':
      return `((${t}))`
    case 'diamond':
      return `{${t}}`
    case 'hexagon':
      return `{{${t}}}`
    case 'subroutine':
      return `[[${t}]]`
    case 'cylinder':
      return `[(${t})]`
    case 'parallelogram':
      return `[/${t}/]`
  }
}

function edgeConnector(type: EdgeType, label: string): string {
  const l = label.trim()
  switch (type) {
    case 'arrow':
      return l ? `-- ${l} -->` : '-->'
    case 'open':
      return l ? `-- ${l} ---` : '---'
    case 'dotted':
      return l ? `-. ${l} .->` : '-.->'
    case 'thick':
      return l ? `== ${l} ==>` : '==>'
    case 'invisible':
      return '~~~'
  }
}

export function generateCode(model: FlowModel): string {
  const lines: string[] = [`flowchart ${model.direction}`]
  const connected = new Set<string>()
  model.edges.forEach((e) => {
    connected.add(e.from)
    connected.add(e.to)
  })
  const byId = new Map(model.nodes.map((n) => [n.id, n]))
  const declared = new Set<string>()

  // Full `id[label]` form, used the first time a node is mentioned.
  const renderDef = (id: string) => {
    const n = byId.get(id)
    declared.add(id)
    return n ? `${n.id}${wrapShape(n.label || n.id, n.shape)}` : id
  }
  // Bare id once the node has already been declared (keeps edges terse).
  const renderRef = (id: string) => (declared.has(id) ? id : renderDef(id))

  // Subgraphs first, so their members belong to the right container.
  const subs = model.subgraphs ?? []
  const grouped = new Set(subs.flatMap((s) => s.children))
  for (const s of subs) {
    const head = s.label && s.label !== s.id ? `${s.id} ["${s.label}"]` : s.id
    lines.push(`    subgraph ${head}`)
    s.children.filter((id) => byId.has(id)).forEach((id) => lines.push(`        ${renderDef(id)}`))
    lines.push('    end')
  }

  // Standalone nodes (no edges, no subgraph) get declared on their own.
  model.nodes
    .filter((n) => !grouped.has(n.id) && !connected.has(n.id) && !declared.has(n.id))
    .forEach((n) => lines.push(`    ${renderDef(n.id)}`))

  model.edges.forEach((e) => {
    lines.push(`    ${renderRef(e.from)} ${edgeConnector(e.type, e.label)} ${renderRef(e.to)}`)
  })

  return lines.join('\n')
}

let counter = 0
export function nextNodeId(existing: FlowNode[]): string {
  // Produce A, B, ... Z, A1, B1 ...
  const used = new Set(existing.map((n) => n.id))
  for (let attempt = 0; attempt < 1000; attempt++) {
    const i = counter++
    const letter = String.fromCharCode(65 + (i % 26))
    const suffix = Math.floor(i / 26)
    const id = suffix === 0 ? letter : `${letter}${suffix}`
    if (!used.has(id)) return id
  }
  return `N${Date.now()}`
}

export function newEdgeId(): string {
  return `e${counter++}_${Math.floor(performance.now())}`
}

// ---- mermaid flowchart parsing (code -> model) ---------------------------

export interface ParsedFlow {
  direction: Direction
  nodes: FlowNode[]
  edges: FlowEdge[]
  subgraphs: SubGraph[]
}

// Shape wrappers, longest opener first so `([` wins over `[`, `((` over `(`, etc.
const SHAPE_TOKENS: { shape: NodeShape; open: string; close: string }[] = [
  { shape: 'stadium', open: '([', close: '])' },
  { shape: 'subroutine', open: '[[', close: ']]' },
  { shape: 'cylinder', open: '[(', close: ')]' },
  { shape: 'circle', open: '((', close: '))' },
  { shape: 'hexagon', open: '{{', close: '}}' },
  { shape: 'parallelogram', open: '[/', close: '/]' },
  { shape: 'parallelogram', open: '[\\', close: '\\]' },
  { shape: 'rect', open: '[', close: ']' },
  { shape: 'round', open: '(', close: ')' },
  { shape: 'diamond', open: '{', close: '}' },
]

// Connectors, most specific prefix first. `re` is anchored at the cursor.
const CONN_TOKENS: { type: EdgeType; re: RegExp }[] = [
  { type: 'invisible', re: /^~~~/ },
  { type: 'dotted', re: /^-\.\s+(.+?)\s+\.-+>/ },
  { type: 'dotted', re: /^-\.-*>/ },
  { type: 'thick', re: /^==\s+(.+?)\s+=+>/ },
  { type: 'thick', re: /^=+>/ },
  { type: 'arrow', re: /^--+\s+(.+?)\s+--+>/ },
  { type: 'arrow', re: /^--+>/ },
  { type: 'open', re: /^--+\s+(.+?)\s+--+(?![->])/ },
  { type: 'open', re: /^--+(?![->])/ },
]

const unquote = (s: string) => {
  const t = s.trim()
  return t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1) : t
}

function readNode(s: string, start: number): { id: string; def?: { shape: NodeShape; label: string }; next: number } | null {
  let i = start
  while (i < s.length && s[i] === ' ') i++
  const idMatch = /^[A-Za-z0-9_]+/.exec(s.slice(i))
  if (!idMatch) return null
  const id = idMatch[0]
  i += id.length
  for (const tok of SHAPE_TOKENS) {
    if (!s.startsWith(tok.open, i)) continue
    let j = i + tok.open.length
    let label: string
    if (s[j] === '"') {
      const end = s.indexOf('"', j + 1)
      if (end === -1) continue
      label = s.slice(j + 1, end)
      const close = s.indexOf(tok.close, end + 1)
      if (close === -1) continue
      return { id, def: { shape: tok.shape, label }, next: close + tok.close.length }
    }
    const close = s.indexOf(tok.close, j)
    if (close === -1) continue
    label = s.slice(j, close)
    return { id, def: { shape: tok.shape, label: label.trim() }, next: close + tok.close.length }
  }
  return { id, next: i }
}

function readConn(s: string, start: number): { type: EdgeType; label: string; next: number } | null {
  let i = start
  while (i < s.length && s[i] === ' ') i++
  const rest = s.slice(i)
  for (const tok of CONN_TOKENS) {
    const m = tok.re.exec(rest)
    if (!m) continue
    let next = i + m[0].length
    let label = m[1] ?? ''
    // `-->|label|` pipe form
    const pipe = /^\s*\|([^|]*)\|/.exec(s.slice(next))
    if (pipe) {
      label = pipe[1]
      next += pipe[0].length
    }
    return { type: tok.type, label: label.trim(), next }
  }
  return null
}

const SKIP_RE = /^(classDef|class|style|linkStyle|click|direction)\b/

export function parseFlowchart(code: string): ParsedFlow | null {
  const rawLines = code.split('\n')
  let direction: Direction = 'TD'
  let headerSeen = false

  const nodes = new Map<string, FlowNode>()
  const edges: FlowEdge[] = []
  const subgraphs: SubGraph[] = []
  const subStack: SubGraph[] = []
  let subSeq = 0
  let edgeSeq = 0

  const touch = (id: string, def?: { shape: NodeShape; label: string }) => {
    const existing = nodes.get(id)
    if (!existing) nodes.set(id, { id, label: def?.label ?? id, shape: def?.shape ?? 'rect' })
    else if (def) {
      existing.shape = def.shape
      existing.label = def.label
    }
    const sub = subStack[subStack.length - 1]
    const claimed =
      subgraphs.some((s) => s.children.includes(id)) || subStack.some((s) => s.children.includes(id))
    if (sub && !claimed) sub.children.push(id)
  }

  for (const raw of rawLines) {
    let line = raw.trim()
    if (!line) continue
    const comment = line.indexOf('%%')
    if (comment !== -1) line = line.slice(0, comment).trim()
    if (!line) continue

    if (!headerSeen) {
      const h = /^(?:flowchart|graph)(?:-\w+)?\s*(TD|TB|BT|LR|RL)?\b/i.exec(line)
      if (!h) return null // not a flowchart — leave other diagram types untouched
      if (h[1]) direction = h[1].toUpperCase() as Direction
      headerSeen = true
      continue
    }

    if (/^end$/i.test(line)) {
      const done = subStack.pop()
      if (done && !subgraphs.includes(done)) subgraphs.push(done)
      continue
    }
    const sg = /^subgraph\b\s*(.*)$/i.exec(line)
    if (sg) {
      const rest = sg[1].trim()
      const titled = /^([\w-]+)\s*\[(.*)\]$/.exec(rest)
      let id: string
      let label: string
      if (titled) {
        id = titled[1]
        label = unquote(titled[2])
      } else {
        label = unquote(rest)
        id = rest.replace(/[^\w-]/g, '') || `sub${subSeq++}`
      }
      subStack.push({ id, label, children: [] })
      continue
    }
    if (SKIP_RE.test(line)) continue

    // Statement: node (connector node)* — possibly several `;`-separated.
    for (const stmt of line.split(';')) {
      const s = stmt.trim()
      if (!s) continue
      let cur = readNode(s, 0)
      if (!cur) continue
      touch(cur.id, cur.def)
      let pos = cur.next
      for (;;) {
        const conn = readConn(s, pos)
        if (!conn) break
        const nxt = readNode(s, conn.next)
        if (!nxt) break
        touch(nxt.id, nxt.def)
        edges.push({ id: `pe${edgeSeq++}`, from: cur.id, to: nxt.id, type: conn.type, label: conn.label })
        cur = nxt
        pos = nxt.next
      }
    }
  }

  // Close any subgraphs left open by malformed input.
  while (subStack.length) {
    const done = subStack.pop()!
    if (!subgraphs.includes(done)) subgraphs.push(done)
  }

  if (!headerSeen) return null
  return {
    direction,
    nodes: [...nodes.values()],
    edges,
    subgraphs: subgraphs.filter((s) => s.children.length),
  }
}
