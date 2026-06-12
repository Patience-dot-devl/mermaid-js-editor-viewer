// Dependency-free layered ("Sugiyama-lite") auto-layout + alignment helpers
// for the canvas builder. Operates on minimal node/edge shapes so it stays
// decoupled from React Flow's concrete types.

import type { Direction } from './flowchart'

interface LNode {
  id: string
  position: { x: number; y: number }
}
interface LEdge {
  source: string
  target: string
}

const LAYER_GAP = 200 // distance between successive layers (along the flow)
const NODE_GAP = 130 // distance between siblings within a layer (across the flow)

/**
 * Assign positions using longest-path layering. Roots (no incoming edge) sit
 * in layer 0; every other node sits one layer past its deepest predecessor.
 * The flow axis follows `direction`.
 */
export function layoutGraph(
  nodes: LNode[],
  edges: LEdge[],
  direction: Direction,
): Map<string, { x: number; y: number }> {
  const ids = nodes.map((n) => n.id)
  const idSet = new Set(ids)
  const outgoing = new Map<string, string[]>()
  const indeg = new Map<string, number>()
  ids.forEach((id) => {
    outgoing.set(id, [])
    indeg.set(id, 0)
  })
  for (const e of edges) {
    if (!idSet.has(e.source) || !idSet.has(e.target) || e.source === e.target) continue
    outgoing.get(e.source)!.push(e.target)
    indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1)
  }

  // Longest-path layering via Kahn traversal (cycles fall back to layer 0).
  const layer = new Map<string, number>()
  ids.forEach((id) => layer.set(id, 0))
  const queue = ids.filter((id) => (indeg.get(id) ?? 0) === 0)
  const remaining = new Map(indeg)
  let guard = ids.length * ids.length + 1
  while (queue.length && guard-- > 0) {
    const id = queue.shift()!
    const next = (layer.get(id) ?? 0) + 1
    for (const t of outgoing.get(id) ?? []) {
      if (next > (layer.get(t) ?? 0)) layer.set(t, next)
      remaining.set(t, (remaining.get(t) ?? 0) - 1)
      if ((remaining.get(t) ?? 0) <= 0) queue.push(t)
    }
  }

  // Group by layer, preserving input order for stable sibling placement.
  const byLayer = new Map<number, string[]>()
  ids.forEach((id) => {
    const l = layer.get(id) ?? 0
    ;(byLayer.get(l) ?? byLayer.set(l, []).get(l)!).push(id)
  })

  const horizontal = direction === 'LR' || direction === 'RL'
  const reverse = direction === 'BT' || direction === 'RL'
  const maxLayer = Math.max(0, ...byLayer.keys())

  const pos = new Map<string, { x: number; y: number }>()
  for (const [l, members] of byLayer) {
    const along = (reverse ? maxLayer - l : l) * LAYER_GAP
    const span = (members.length - 1) * NODE_GAP
    members.forEach((id, i) => {
      const across = i * NODE_GAP - span / 2
      pos.set(id, horizontal ? { x: along, y: across } : { x: across, y: along })
    })
  }
  return pos
}

export type AlignKind = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom'
export type DistributeKind = 'h' | 'v'

interface SizedNode {
  id: string
  position: { x: number; y: number }
  width?: number | null
  height?: number | null
}

const w = (n: SizedNode) => n.width ?? 150
const h = (n: SizedNode) => n.height ?? 44

/** Compute aligned positions for the given selection. */
export function alignNodes(nodes: SizedNode[], kind: AlignKind): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>()
  if (nodes.length < 2) return out
  const lefts = nodes.map((n) => n.position.x)
  const tops = nodes.map((n) => n.position.y)
  const rights = nodes.map((n) => n.position.x + w(n))
  const bottoms = nodes.map((n) => n.position.y + h(n))
  const minX = Math.min(...lefts)
  const maxX = Math.max(...rights)
  const minY = Math.min(...tops)
  const maxY = Math.max(...bottoms)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2

  for (const n of nodes) {
    const p = { ...n.position }
    switch (kind) {
      case 'left':
        p.x = minX
        break
      case 'right':
        p.x = maxX - w(n)
        break
      case 'hcenter':
        p.x = cx - w(n) / 2
        break
      case 'top':
        p.y = minY
        break
      case 'bottom':
        p.y = maxY - h(n)
        break
      case 'vcenter':
        p.y = cy - h(n) / 2
        break
    }
    out.set(n.id, p)
  }
  return out
}

/** Evenly distribute the selection's centres along one axis. */
export function distributeNodes(
  nodes: SizedNode[],
  kind: DistributeKind,
): Map<string, { x: number; y: number }> {
  const out = new Map<string, { x: number; y: number }>()
  if (nodes.length < 3) return out
  const size = kind === 'h' ? w : h
  const axis = (n: SizedNode) => (kind === 'h' ? n.position.x : n.position.y)
  const sorted = [...nodes].sort((a, b) => axis(a) + size(a) / 2 - (axis(b) + size(b) / 2))
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const start = axis(first) + size(first) / 2
  const end = axis(last) + size(last) / 2
  const step = (end - start) / (sorted.length - 1)

  sorted.forEach((n, i) => {
    if (i === 0 || i === sorted.length - 1) return
    const centre = start + step * i
    const p = { ...n.position }
    if (kind === 'h') p.x = centre - size(n) / 2
    else p.y = centre - size(n) / 2
    out.set(n.id, p)
  })
  return out
}
