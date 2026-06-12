// n8n node catalog + workflow JSON (import / export) for the canvas builder.
//
// The canvas can hold two kinds of React Flow node:
//   - 'shape' : a plain mermaid shape (see flowchart.ts)
//   - 'n8n'   : one of the node types catalogued here
//
// n8n nodes still serialize to mermaid (mapped to a sensible shape) and can
// additionally be exported to / imported from an n8n-importable workflow JSON.

import type { NodeShape } from './flowchart'

export type N8nCategory = 'Trigger' | 'Action' | 'Logic' | 'Integration'

export interface N8nNodeType {
  /** n8n node type key, e.g. "n8n-nodes-base.webhook". */
  key: string
  /** Default display name. */
  name: string
  category: N8nCategory
  /** Emoji used as the node's icon badge. */
  icon: string
  /** Accent colour for the icon badge. */
  color: string
  typeVersion: number
  /** Number of main inputs (0 for triggers). */
  inputs: number
  /** Number of main outputs. */
  outputs: number
  /** Optional labels shown next to each output port. */
  outputLabels?: string[]
  /** Seed parameters written into the exported workflow JSON. */
  defaults?: Record<string, unknown>
}

// A curated set of the most common n8n nodes — enough to sketch real workflows.
export const N8N_NODES: N8nNodeType[] = [
  // ---- Triggers ----
  { key: 'n8n-nodes-base.manualTrigger', name: 'Manual Trigger', category: 'Trigger', icon: '▶️', color: '#7d8896', typeVersion: 1, inputs: 0, outputs: 1 },
  { key: 'n8n-nodes-base.scheduleTrigger', name: 'Schedule', category: 'Trigger', icon: '⏰', color: '#31c4b4', typeVersion: 1.1, inputs: 0, outputs: 1, defaults: { rule: { interval: [{ field: 'hours' }] } } },
  { key: 'n8n-nodes-base.webhook', name: 'Webhook', category: 'Trigger', icon: '🪝', color: '#885bf6', typeVersion: 1.1, inputs: 0, outputs: 1, defaults: { httpMethod: 'GET', path: 'webhook' } },
  { key: 'n8n-nodes-base.emailReadImap', name: 'Email Trigger (IMAP)', category: 'Trigger', icon: '📨', color: '#36c5f0', typeVersion: 2, inputs: 0, outputs: 1 },

  // ---- Actions ----
  { key: 'n8n-nodes-base.httpRequest', name: 'HTTP Request', category: 'Action', icon: '🌐', color: '#0ba0ce', typeVersion: 4.2, inputs: 1, outputs: 1, defaults: { method: 'GET', url: '' } },
  { key: 'n8n-nodes-base.set', name: 'Edit Fields', category: 'Action', icon: '✏️', color: '#4f5bd5', typeVersion: 3.4, inputs: 1, outputs: 1, defaults: { mode: 'manual', assignments: { assignments: [] } } },
  { key: 'n8n-nodes-base.code', name: 'Code', category: 'Action', icon: '🧩', color: '#ff6d5a', typeVersion: 2, inputs: 1, outputs: 1, defaults: { language: 'javaScript', jsCode: 'return $input.all();' } },
  { key: 'n8n-nodes-base.noOp', name: 'No Operation', category: 'Action', icon: '⏸️', color: '#7d8896', typeVersion: 1, inputs: 1, outputs: 1 },

  // ---- Logic ----
  { key: 'n8n-nodes-base.if', name: 'IF', category: 'Logic', icon: '❓', color: '#408000', typeVersion: 2.2, inputs: 1, outputs: 2, outputLabels: ['true', 'false'] },
  { key: 'n8n-nodes-base.switch', name: 'Switch', category: 'Logic', icon: '🔀', color: '#506000', typeVersion: 3.2, inputs: 1, outputs: 4, outputLabels: ['0', '1', '2', '3'] },
  { key: 'n8n-nodes-base.merge', name: 'Merge', category: 'Logic', icon: '🔗', color: '#b0b000', typeVersion: 3, inputs: 2, outputs: 1 },
  { key: 'n8n-nodes-base.filter', name: 'Filter', category: 'Logic', icon: '🧹', color: '#229954', typeVersion: 2.2, inputs: 1, outputs: 1 },

  // ---- Integrations ----
  { key: 'n8n-nodes-base.gmail', name: 'Gmail', category: 'Integration', icon: '📧', color: '#ea4335', typeVersion: 2.1, inputs: 1, outputs: 1 },
  { key: 'n8n-nodes-base.slack', name: 'Slack', category: 'Integration', icon: '💬', color: '#611f69', typeVersion: 2.3, inputs: 1, outputs: 1 },
  { key: 'n8n-nodes-base.googleSheets', name: 'Google Sheets', category: 'Integration', icon: '📊', color: '#0f9d58', typeVersion: 4.5, inputs: 1, outputs: 1 },
  { key: 'n8n-nodes-base.postgres', name: 'Postgres', category: 'Integration', icon: '🐘', color: '#336791', typeVersion: 2.5, inputs: 1, outputs: 1 },
  { key: 'n8n-nodes-base.openAi', name: 'OpenAI', category: 'Integration', icon: '🤖', color: '#10a37f', typeVersion: 1.8, inputs: 1, outputs: 1 },
]

const BY_KEY = new Map(N8N_NODES.map((n) => [n.key, n]))

export const N8N_CATEGORIES: N8nCategory[] = ['Trigger', 'Action', 'Logic', 'Integration']

/** Look up a catalogued type, falling back to a generic single-port node. */
export function n8nType(key: string): N8nNodeType {
  return (
    BY_KEY.get(key) ?? {
      key,
      name: key.split('.').pop() || key,
      category: 'Action',
      icon: '⚙️',
      color: '#7d8896',
      typeVersion: 1,
      inputs: 1,
      outputs: 1,
    }
  )
}

/** Mermaid shape used to represent an n8n node when generating flowchart code. */
export function n8nMermaidShape(category: N8nCategory): NodeShape {
  switch (category) {
    case 'Trigger':
      return 'stadium'
    case 'Logic':
      return 'diamond'
    case 'Integration':
      return 'subroutine'
    case 'Action':
    default:
      return 'rect'
  }
}

// ---- workflow JSON ---------------------------------------------------------

export interface N8nData {
  kind: 'n8n'
  key: string
  name: string
  parameters: Record<string, unknown>
  // React Flow requires node data to be index-assignable.
  [k: string]: unknown
}

interface RFNodeLike {
  id: string
  type?: string
  position: { x: number; y: number }
  data: unknown
}
interface RFEdgeLike {
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
}

interface N8nConnTarget {
  node: string
  type: 'main'
  index: number
}

export interface N8nWorkflow {
  name: string
  nodes: Array<{
    parameters: Record<string, unknown>
    id: string
    name: string
    type: string
    typeVersion: number
    position: [number, number]
  }>
  connections: Record<string, { main: N8nConnTarget[][] }>
}

const handleIndex = (handle: string | null | undefined, prefix: string): number => {
  if (!handle) return 0
  const m = new RegExp(`^${prefix}-(\\d+)$`).exec(handle)
  return m ? Number(m[1]) : 0
}

/** Ensure every node carries a unique display name (n8n keys connections by name). */
function uniqueNames(nodes: RFNodeLike[]): Map<string, string> {
  const out = new Map<string, string>()
  const seen = new Set<string>()
  for (const n of nodes) {
    const base = (n.data as N8nData)?.name?.trim() || n8nType((n.data as N8nData)?.key ?? '').name
    let name = base
    let i = 1
    while (seen.has(name)) name = `${base} ${++i}`
    seen.add(name)
    out.set(n.id, name)
  }
  return out
}

/** Build an n8n-importable workflow from the n8n nodes/edges on the canvas. */
export function buildWorkflow(
  nodes: RFNodeLike[],
  edges: RFEdgeLike[],
  name = 'Canvas workflow',
): N8nWorkflow {
  const n8nNodes = nodes.filter((n) => n.type === 'n8n')
  const ids = new Set(n8nNodes.map((n) => n.id))
  const names = uniqueNames(n8nNodes)

  const outNodes = n8nNodes.map((n) => {
    const data = n.data as N8nData
    const def = n8nType(data.key)
    return {
      parameters: { ...(def.defaults ?? {}), ...(data.parameters ?? {}) },
      id: n.id,
      name: names.get(n.id)!,
      type: data.key,
      typeVersion: def.typeVersion,
      position: [Math.round(n.position.x), Math.round(n.position.y)] as [number, number],
    }
  })

  const connections: N8nWorkflow['connections'] = {}
  for (const e of edges) {
    if (!ids.has(e.source) || !ids.has(e.target)) continue
    const src = names.get(e.source)!
    const dst = names.get(e.target)!
    const outIdx = handleIndex(e.sourceHandle, 'out')
    const inIdx = handleIndex(e.targetHandle, 'in')
    const entry = (connections[src] ??= { main: [] })
    while (entry.main.length <= outIdx) entry.main.push([])
    entry.main[outIdx].push({ node: dst, type: 'main', index: inIdx })
  }

  return { name, nodes: outNodes, connections }
}

export interface ParsedWorkflow {
  nodes: Array<{
    id: string
    type: 'n8n'
    position: { x: number; y: number }
    data: N8nData
  }>
  edges: Array<{
    id: string
    source: string
    target: string
    sourceHandle: string
    targetHandle: string
  }>
}

/** Parse an n8n workflow JSON string into canvas nodes + edges. */
export function parseWorkflow(json: string): ParsedWorkflow {
  const wf = JSON.parse(json) as Partial<N8nWorkflow>
  if (!Array.isArray(wf.nodes)) throw new Error('Not an n8n workflow (no "nodes" array)')

  const nameToId = new Map<string, string>()
  const nodes = wf.nodes.map((n, i) => {
    const id = n.id || `imp${i}`
    nameToId.set(n.name, id)
    const pos = Array.isArray(n.position) ? n.position : [120 + i * 60, 120]
    return {
      id,
      type: 'n8n' as const,
      position: { x: pos[0] ?? 120, y: pos[1] ?? 120 },
      data: {
        kind: 'n8n' as const,
        key: n.type ?? 'n8n-nodes-base.noOp',
        name: n.name ?? `Node ${i}`,
        parameters: (n.parameters as Record<string, unknown>) ?? {},
      },
    }
  })

  const edges: ParsedWorkflow['edges'] = []
  const conns = wf.connections ?? {}
  for (const [srcName, byType] of Object.entries(conns)) {
    const src = nameToId.get(srcName)
    if (!src || !byType?.main) continue
    byType.main.forEach((targets, outIdx) => {
      ;(targets ?? []).forEach((t, k) => {
        const target = nameToId.get(t.node)
        if (!target) return
        edges.push({
          id: `ie${src}-${outIdx}-${k}`,
          source: src,
          target,
          sourceHandle: `out-${outIdx}`,
          targetHandle: `in-${t.index ?? 0}`,
        })
      })
    })
  }

  return { nodes, edges }
}
