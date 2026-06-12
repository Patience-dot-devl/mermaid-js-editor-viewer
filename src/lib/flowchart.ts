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

export interface FlowModel {
  direction: Direction
  nodes: FlowNode[]
  edges: FlowEdge[]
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

  const renderNode = (id: string) => {
    const n = byId.get(id)
    if (!n) return id
    return `${n.id}${wrapShape(n.label || n.id, n.shape)}`
  }

  // Standalone nodes (no edges) get declared on their own.
  model.nodes
    .filter((n) => !connected.has(n.id))
    .forEach((n) => lines.push(`    ${renderNode(n.id)}`))

  model.edges.forEach((e) => {
    lines.push(`    ${renderNode(e.from)} ${edgeConnector(e.type, e.label)} ${renderNode(e.to)}`)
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
