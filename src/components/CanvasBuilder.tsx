import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  NodeResizer,
  addEdge,
  reconnectEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Node,
  type Edge,
  type Connection,
  type NodeProps,
  type OnSelectionChangeParams,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  DIRECTIONS,
  EDGE_LABELS,
  SHAPE_LABELS,
  generateCode,
  parseFlowchart,
  type Direction,
  type EdgeType,
  type FlowModel,
  type NodeShape,
} from '../lib/flowchart'
import {
  N8N_CATEGORIES,
  N8N_NODES,
  buildWorkflow,
  n8nMermaidShape,
  n8nType,
  parseWorkflow,
  type N8nData,
} from '../lib/n8n'
import { alignNodes, distributeNodes, layoutGraph, type AlignKind } from '../lib/layout'
import { copyText, downloadText } from '../lib/export'

interface CanvasBuilderProps {
  onGenerate: (code: string) => void
  code: string
}

type ShapeNodeData = { label: string; shape: NodeShape }
type ShapeNode = Node<ShapeNodeData, 'shape'>
type N8nNode = Node<N8nData, 'n8n'>
type GroupData = { label: string }
type GroupNode = Node<GroupData, 'group'>
type EdgeData = { label: string; type: EdgeType }

// padding around grouped members + room for the subgraph label header
const GROUP_PAD = 26
const GROUP_HEADER = 22

const STORAGE_KEY = 'mermaid-editor:canvas'

const SHAPE_PALETTE: NodeShape[] = [
  'rect',
  'round',
  'stadium',
  'diamond',
  'circle',
  'hexagon',
  'cylinder',
  'parallelogram',
  'subroutine',
]

const defaultLabelFor: Record<NodeShape, string> = {
  rect: 'Process',
  round: 'Step',
  stadium: 'Start / End',
  circle: 'Point',
  diamond: 'Decision?',
  hexagon: 'Prepare',
  subroutine: 'Subroutine',
  cylinder: 'Database',
  parallelogram: 'Input / Output',
}

// ---- edge appearance derived from its mermaid type -----------------------
function decorateEdge(type: EdgeType, label: string): Partial<Edge> {
  const data: EdgeData = { type, label }
  const arrow = { markerEnd: { type: MarkerType.ArrowClosed } }
  switch (type) {
    case 'open':
      return { data, label: label || undefined }
    case 'dotted':
      return { data, label: label || undefined, ...arrow, style: { strokeDasharray: '6 4' } }
    case 'thick':
      return { data, label: label || undefined, ...arrow, style: { strokeWidth: 3 } }
    case 'invisible':
      return { data, label: label || undefined, style: { strokeDasharray: '2 6', opacity: 0.4 } }
    case 'arrow':
    default:
      return { data, label: label || undefined, ...arrow }
  }
}

// ---- mermaid code generation from the live graph -------------------------
function toCode(nodes: Node[], edges: Edge[], direction: Direction): string {
  const flowNodes = nodes.filter((n) => n.type !== 'group')
  const groups = nodes.filter((n) => n.type === 'group')
  const model: FlowModel = {
    direction,
    nodes: flowNodes.map((n) => {
      if (n.type === 'n8n') {
        const d = n.data as N8nData
        return { id: n.id, label: d.name, shape: n8nMermaidShape(n8nType(d.key).category) }
      }
      const d = n.data as ShapeNodeData
      return { id: n.id, label: d.label, shape: d.shape }
    }),
    edges: edges.map((e) => {
      const d = (e.data ?? {}) as EdgeData
      return { id: e.id, from: e.source, to: e.target, label: d.label ?? '', type: d.type ?? 'arrow' }
    }),
    subgraphs: groups
      .map((g) => ({
        id: g.id,
        label: (g.data as GroupData).label || g.id,
        children: flowNodes.filter((n) => n.parentId === g.id).map((n) => n.id),
      }))
      .filter((s) => s.children.length),
  }
  return generateCode(model)
}

// ---- editable mermaid shape node -----------------------------------------
function ShapeNodeView({ id, data, selected }: NodeProps<ShapeNode>) {
  const { setNodes } = useReactFlow()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(data.label)

  useEffect(() => setDraft(data.label), [data.label])

  const commit = useCallback(() => {
    setEditing(false)
    setNodes((ns) =>
      ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, label: draft } } : n)),
    )
  }, [draft, id, setNodes])

  return (
    <div className={`cnode cnode-${data.shape}${selected ? ' is-selected' : ''}`}>
      <Handle id="t" type="target" position={Position.Top} className="cnode-handle" />
      <Handle id="l" type="target" position={Position.Left} className="cnode-handle" />
      <div className="cnode-inner">
        {editing ? (
          <input
            className="nodrag cnode-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') {
                setDraft(data.label)
                setEditing(false)
              }
            }}
          />
        ) : (
          <span className="cnode-label" onDoubleClick={() => setEditing(true)}>
            {data.label || '…'}
          </span>
        )}
      </div>
      <Handle id="b" type="source" position={Position.Bottom} className="cnode-handle" />
      <Handle id="r" type="source" position={Position.Right} className="cnode-handle" />
    </div>
  )
}

// ---- n8n node card -------------------------------------------------------
const portTop = (i: number, count: number) => `${((i + 1) / (count + 1)) * 100}%`

function N8nNodeView({ id, data, selected }: NodeProps<N8nNode>) {
  const { setNodes } = useReactFlow()
  const def = n8nType(data.key)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(data.name)

  useEffect(() => setDraft(data.name), [data.name])

  const commit = useCallback(() => {
    setEditing(false)
    setNodes((ns) =>
      ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, name: draft } } : n)),
    )
  }, [draft, id, setNodes])

  return (
    <div className={`n8node${selected ? ' is-selected' : ''}`} style={{ ['--n8' as string]: def.color }}>
      {Array.from({ length: def.inputs }).map((_, i) => (
        <Handle
          key={`in-${i}`}
          id={`in-${i}`}
          type="target"
          position={Position.Left}
          className="n8node-handle"
          style={{ top: portTop(i, def.inputs) }}
        />
      ))}

      <span className="n8node-icon" style={{ background: def.color }} aria-hidden>
        {def.icon}
      </span>
      <div className="n8node-body">
        {editing ? (
          <input
            className="nodrag n8node-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') {
                setDraft(data.name)
                setEditing(false)
              }
            }}
          />
        ) : (
          <span className="n8node-name" onDoubleClick={() => setEditing(true)}>
            {data.name || def.name}
          </span>
        )}
        <span className="n8node-type">{def.name}</span>
      </div>

      {Array.from({ length: def.outputs }).map((_, i) => (
        <Handle
          key={`out-${i}`}
          id={`out-${i}`}
          type="source"
          position={Position.Right}
          className="n8node-handle"
          style={{ top: portTop(i, def.outputs) }}
        />
      ))}
      {def.outputLabels && def.outputs > 1 && (
        <div className="n8node-outlabels">
          {def.outputLabels.slice(0, def.outputs).map((l, i) => (
            <span key={i} style={{ top: portTop(i, def.outputs) }}>
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

// ---- subgraph container ---------------------------------------------------
function GroupNodeView({ id, data, selected }: NodeProps<GroupNode>) {
  const { setNodes } = useReactFlow()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(data.label)

  useEffect(() => setDraft(data.label), [data.label])

  const commit = useCallback(() => {
    setEditing(false)
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, label: draft } } : n)))
  }, [draft, id, setNodes])

  return (
    <div className={`cgroup${selected ? ' is-selected' : ''}`}>
      <NodeResizer minWidth={120} minHeight={80} isVisible={selected} />
      <div className="cgroup-label nodrag">
        {editing ? (
          <input
            className="cnode-input"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') {
                setDraft(data.label)
                setEditing(false)
              }
            }}
          />
        ) : (
          <span onDoubleClick={() => setEditing(true)}>{data.label || 'Subgraph'}</span>
        )}
      </div>
    </div>
  )
}

const nodeTypes = { shape: ShapeNodeView, n8n: N8nNodeView, group: GroupNodeView }

// ---- persisted / default graph -------------------------------------------
function loadGraph(): { direction: Direction; nodes: Node[]; edges: Edge[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed?.nodes && parsed?.edges) return parsed
    }
  } catch {
    /* fall through to default */
  }
  return {
    direction: 'TD',
    nodes: [
      { id: 'n0', type: 'shape', position: { x: 80, y: 40 }, data: { label: 'Start', shape: 'stadium' } },
      { id: 'n1', type: 'shape', position: { x: 80, y: 200 }, data: { label: 'Process', shape: 'rect' } },
    ],
    edges: [{ id: 'e0', source: 'n0', target: 'n1', ...decorateEdge('arrow', '') }],
  }
}

// ---- undo/redo snapshots --------------------------------------------------
interface Snapshot {
  direction: Direction
  nodes: Node[]
  edges: Edge[]
}

function snapshotOf(nodes: Node[], edges: Edge[], direction: Direction): Snapshot {
  return {
    direction,
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.type,
      position: { ...n.position },
      data: n.data,
      parentId: n.parentId,
      extent: n.extent,
      style: n.style ? { ...n.style } : undefined,
    })),
    edges: edges.map((e) => ({ ...e, selected: false })),
  }
}

function signatureOf(nodes: Node[], edges: Edge[], direction: Direction): string {
  return JSON.stringify({
    d: direction,
    n: nodes.map((n) => [n.id, n.type, Math.round(n.position.x), Math.round(n.position.y), n.data, n.parentId]),
    e: edges.map((e) => [e.id, e.source, e.target, e.sourceHandle, e.targetHandle, e.data]),
  })
}

function Canvas({ onGenerate, code }: CanvasBuilderProps) {
  const initial = useMemo(loadGraph, [])
  const [direction, setDirection] = useState<Direction>(initial.direction)
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>(initial.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initial.edges)
  const [selNodes, setSelNodes] = useState<Node[]>([])
  const [selEdge, setSelEdge] = useState<Edge | null>(null)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const { screenToFlowPosition, fitView } = useReactFlow()
  const idRef = useRef(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const selNode = selNodes[0] ?? null

  // latest-state refs so the keyboard handler never goes stale
  const ref = useRef({ nodes, edges, direction, selNodes, selEdge })
  ref.current = { nodes, edges, direction, selNodes, selEdge }

  // history
  const past = useRef<Snapshot[]>([])
  const future = useRef<Snapshot[]>([])
  const committed = useRef<Snapshot | null>(null)
  const committedSig = useRef('')
  const applying = useRef(false)
  const [histVer, setHistVer] = useState(0)
  const clipboard = useRef<{ nodes: Node[]; edges: Edge[] } | null>(null)

  const noticeTimer = useRef<number | undefined>(undefined)
  const flash = useCallback((msg: string) => {
    setNotice(msg)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 1800)
  }, [])

  // seed the id counter past anything already on the canvas
  useEffect(() => {
    const max = initial.nodes.reduce((acc, n) => {
      const m = /^n(\d+)$/.exec(n.id)
      return m ? Math.max(acc, Number(m[1])) : acc
    }, -1)
    idRef.current = max + 1
  }, [initial.nodes])

  const nextId = () => `n${idRef.current++}`
  const nextEdgeId = () => `e${idRef.current++}`

  // live code generation + persistence (debounced)
  useEffect(() => {
    const t = setTimeout(() => {
      onGenerate(toCode(nodes, edges, direction))
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ direction, nodes, edges }))
      } catch {
        /* ignore quota errors */
      }
    }, 200)
    return () => clearTimeout(t)
  }, [nodes, edges, direction, onGenerate])

  // auto-history: record the previous settled state whenever things change
  useEffect(() => {
    const t = setTimeout(() => {
      const sig = signatureOf(nodes, edges, direction)
      if (applying.current) {
        committed.current = snapshotOf(nodes, edges, direction)
        committedSig.current = sig
        applying.current = false
        return
      }
      if (sig === committedSig.current) return
      if (committed.current) {
        past.current.push(committed.current)
        if (past.current.length > 100) past.current.shift()
        future.current = []
        setHistVer((v) => v + 1)
      }
      committed.current = snapshotOf(nodes, edges, direction)
      committedSig.current = sig
    }, 450)
    return () => clearTimeout(t)
  }, [nodes, edges, direction])

  const apply = useCallback(
    (s: Snapshot) => {
      applying.current = true
      setDirection(s.direction)
      setNodes(s.nodes.map((n) => ({ ...n })))
      setEdges(s.edges.map((e) => ({ ...e })))
    },
    [setNodes, setEdges],
  )

  const undo = useCallback(() => {
    if (!past.current.length) return
    const { nodes: n, edges: e, direction: d } = ref.current
    const prev = past.current.pop()!
    future.current.push(snapshotOf(n, e, d))
    apply(prev)
    setHistVer((v) => v + 1)
  }, [apply])

  const redo = useCallback(() => {
    if (!future.current.length) return
    const { nodes: n, edges: e, direction: d } = ref.current
    const next = future.current.pop()!
    past.current.push(snapshotOf(n, e, d))
    apply(next)
    setHistVer((v) => v + 1)
  }, [apply])

  const copy = useCallback(() => {
    const { selNodes: sel, nodes: ns, edges: es } = ref.current
    if (!sel.length) return
    const ids = new Set(sel.map((n) => n.id))
    // groups don't copy; pasted nodes land at the top level (no dangling parent)
    const copyable = ns.filter((n) => ids.has(n.id) && n.type !== 'group')
    clipboard.current = {
      nodes: copyable.map((n) => ({ ...snapshotOf([n], [], 'TD').nodes[0], parentId: undefined, extent: undefined })),
      edges: es.filter((e) => ids.has(e.source) && ids.has(e.target)),
    }
    flash(`Copied ${copyable.length} node${copyable.length > 1 ? 's' : ''}`)
  }, [flash])

  const paste = useCallback(() => {
    const clip = clipboard.current
    if (!clip?.nodes.length) return
    const idMap = new Map<string, string>()
    const newNodes = clip.nodes.map((n) => {
      const id = nextId()
      idMap.set(n.id, id)
      return {
        ...n,
        id,
        position: { x: n.position.x + 40, y: n.position.y + 40 },
        selected: true,
      }
    })
    const newEdges = clip.edges.map((e) => ({
      ...e,
      id: nextEdgeId(),
      source: idMap.get(e.source)!,
      target: idMap.get(e.target)!,
      selected: false,
    }))
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), ...newNodes])
    setEdges((es) => [...es, ...newEdges])
    flash(`Pasted ${newNodes.length} node${newNodes.length > 1 ? 's' : ''}`)
  }, [setNodes, setEdges, flash])

  // keyboard shortcuts (registered once; reads live state via refs)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const tag = el?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      const key = e.key.toLowerCase()
      if (key === 'z') {
        e.preventDefault()
        e.shiftKey ? redo() : undo()
      } else if (key === 'y') {
        e.preventDefault()
        redo()
      } else if (key === 'c') {
        e.preventDefault()
        copy()
      } else if (key === 'v') {
        e.preventDefault()
        paste()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo, copy, paste])

  const onConnect = useCallback(
    (c: Connection) => setEdges((es) => addEdge({ ...c, ...decorateEdge('arrow', '') }, es)),
    [setEdges],
  )

  // drag a link's endpoint onto another node/handle to repoint it (label/type kept)
  const onReconnect = useCallback(
    (oldEdge: Edge, newConn: Connection) =>
      setEdges((es) => reconnectEdge(oldEdge, newConn, es)),
    [setEdges],
  )

  const addShape = useCallback(
    (shape: NodeShape, position: { x: number; y: number }) => {
      setNodes((ns) => [
        ...ns,
        { id: nextId(), type: 'shape', position, data: { label: defaultLabelFor[shape], shape } },
      ])
    },
    [setNodes],
  )

  const addN8n = useCallback(
    (key: string, position: { x: number; y: number }) => {
      const def = n8nType(key)
      setNodes((ns) => [
        ...ns,
        {
          id: nextId(),
          type: 'n8n',
          position,
          data: { kind: 'n8n', key, name: def.name, parameters: {} },
        },
      ])
    },
    [setNodes],
  )

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY })
      const shape = e.dataTransfer.getData('application/xyflow-shape')
      const n8n = e.dataTransfer.getData('application/xyflow-n8n')
      if (n8n) addN8n(n8n, pos)
      else if (shape) addShape(shape as NodeShape, pos)
    },
    [addShape, addN8n, screenToFlowPosition],
  )

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  const onSelectionChange = useCallback((p: OnSelectionChangeParams) => {
    setSelNodes(p.nodes as Node[])
    setSelEdge(p.edges[0] ?? null)
  }, [])

  // ---- mutations ----
  const patchNode = (id: string, patch: Record<string, unknown>) =>
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)))

  const patchEdge = (id: string, type: EdgeType, label: string) =>
    setEdges((es) => es.map((e) => (e.id === id ? { ...e, ...decorateEdge(type, label) } : e)))

  // flip the arrow: swap endpoints and let React Flow re-pick valid handles
  const reverseEdge = (id: string) =>
    setEdges((es) =>
      es.map((e) =>
        e.id === id
          ? { ...e, source: e.target, target: e.source, sourceHandle: null, targetHandle: null }
          : e,
      ),
    )

  // free a deleted group's children: drop the parent link, restore absolute coords
  const freeOrphans = (ns: Node[], removedGroups: Set<string>): Node[] => {
    if (!removedGroups.size) return ns
    const gpos = new Map(ns.filter((n) => removedGroups.has(n.id)).map((n) => [n.id, n.position]))
    return ns.map((n) =>
      n.parentId && removedGroups.has(n.parentId)
        ? {
            ...n,
            parentId: undefined,
            extent: undefined,
            position: {
              x: n.position.x + (gpos.get(n.parentId)?.x ?? 0),
              y: n.position.y + (gpos.get(n.parentId)?.y ?? 0),
            },
          }
        : n,
    )
  }

  const deleteSelected = () => {
    if (selNodes.length) {
      const ids = new Set(selNodes.map((n) => n.id))
      const groupIds = new Set(selNodes.filter((n) => n.type === 'group').map((n) => n.id))
      setNodes((ns) => freeOrphans(ns, groupIds).filter((n) => !ids.has(n.id)))
      setEdges((es) => es.filter((e) => !ids.has(e.source) && !ids.has(e.target)))
      setSelNodes([])
    }
    if (selEdge) {
      setEdges((es) => es.filter((e) => e.id !== selEdge.id))
      setSelEdge(null)
    }
  }

  // Delete-key path: keep a deleted group's children, just un-parent them.
  const onBeforeDelete = useCallback(
    async ({ nodes: del, edges: delE }: { nodes: Node[]; edges: Edge[] }) => {
      const groupIds = new Set(del.filter((n) => n.type === 'group').map((n) => n.id))
      if (!groupIds.size) return { nodes: del, edges: delE }
      setNodes((ns) => freeOrphans(ns, groupIds))
      // don't delete children that were only pulled in because their group went away
      const keep = del.filter((n) => !(n.parentId && groupIds.has(n.parentId)))
      return { nodes: keep, edges: delE }
    },
    [setNodes],
  )

  // ---- subgraph grouping ----
  const groupSelection = () => {
    const sel = selNodes.filter((n) => n.type !== 'group' && !n.parentId)
    if (sel.length < 1) {
      flash('Select ungrouped nodes to group')
      return
    }
    const box = sel.map((n) => ({
      x: n.position.x,
      y: n.position.y,
      w: n.measured?.width ?? (n.width as number) ?? 150,
      h: n.measured?.height ?? (n.height as number) ?? 44,
    }))
    const minX = Math.min(...box.map((b) => b.x))
    const minY = Math.min(...box.map((b) => b.y))
    const maxX = Math.max(...box.map((b) => b.x + b.w))
    const maxY = Math.max(...box.map((b) => b.y + b.h))
    const gx = minX - GROUP_PAD
    const gy = minY - GROUP_PAD - GROUP_HEADER
    const gid = nextId()
    const group: Node = {
      id: gid,
      type: 'group',
      position: { x: gx, y: gy },
      data: { label: 'Subgraph' },
      style: { width: maxX - minX + GROUP_PAD * 2, height: maxY - minY + GROUP_PAD * 2 + GROUP_HEADER },
    }
    const selIds = new Set(sel.map((n) => n.id))
    setNodes((ns) => [
      group,
      ...ns.map((n) =>
        selIds.has(n.id)
          ? {
              ...n,
              parentId: gid,
              extent: 'parent' as const,
              position: { x: n.position.x - gx, y: n.position.y - gy },
              selected: false,
            }
          : n,
      ),
    ])
    flash(`Grouped ${sel.length} node${sel.length > 1 ? 's' : ''}`)
  }

  const ungroup = (groupId: string) => {
    setNodes((ns) => freeOrphans(ns, new Set([groupId])).filter((n) => n.id !== groupId))
    setSelNodes([])
  }

  const clearAll = () => {
    setNodes([])
    setEdges([])
    setSelNodes([])
    setSelEdge(null)
  }

  const autoLayout = useCallback(() => {
    // Only top-level, non-group nodes have absolute coords the layout can place.
    const flat = nodes.filter((n) => n.type !== 'group' && !n.parentId)
    const pos = layoutGraph(flat, edges, direction)
    setNodes((ns) => ns.map((n) => (pos.has(n.id) ? { ...n, position: pos.get(n.id)! } : n)))
    window.setTimeout(() => fitView({ duration: 300, padding: 0.2 }), 60)
  }, [nodes, edges, direction, setNodes, fitView])

  // ---- parse the current mermaid code back into the canvas ----
  const importFromCode = () => {
    const parsed = parseFlowchart(code)
    if (!parsed || !parsed.nodes.length) {
      flash('No flowchart found in the code')
      return
    }
    const pos = layoutGraph(
      parsed.nodes.map((n) => ({ id: n.id, position: { x: 0, y: 0 } })),
      parsed.edges.map((e) => ({ source: e.from, target: e.to })),
      parsed.direction,
    )
    const abs = new Map(parsed.nodes.map((n) => [n.id, pos.get(n.id) ?? { x: 0, y: 0 }]))
    const parentOf = new Map<string, { id: string; gx: number; gy: number }>()
    const groupNodes: Node[] = []

    for (const s of parsed.subgraphs) {
      const members = s.children.filter((id) => abs.has(id))
      if (!members.length) continue
      const minX = Math.min(...members.map((id) => abs.get(id)!.x))
      const minY = Math.min(...members.map((id) => abs.get(id)!.y))
      const maxX = Math.max(...members.map((id) => abs.get(id)!.x + 150))
      const maxY = Math.max(...members.map((id) => abs.get(id)!.y + 44))
      const gx = minX - GROUP_PAD
      const gy = minY - GROUP_PAD - GROUP_HEADER
      groupNodes.push({
        id: s.id,
        type: 'group',
        position: { x: gx, y: gy },
        data: { label: s.label },
        style: { width: maxX - minX + GROUP_PAD * 2, height: maxY - minY + GROUP_PAD * 2 + GROUP_HEADER },
      })
      members.forEach((id) => parentOf.set(id, { id: s.id, gx, gy }))
    }

    const flowNodes: Node[] = parsed.nodes.map((n) => {
      const p = abs.get(n.id)!
      const parent = parentOf.get(n.id)
      return {
        id: n.id,
        type: 'shape',
        position: parent ? { x: p.x - parent.gx, y: p.y - parent.gy } : { ...p },
        data: { label: n.label, shape: n.shape },
        ...(parent ? { parentId: parent.id, extent: 'parent' as const } : {}),
      }
    })

    setNodes([...groupNodes, ...flowNodes])
    setEdges(
      parsed.edges.map((e) => ({
        id: nextEdgeId(),
        source: e.from,
        target: e.to,
        ...decorateEdge(e.type, e.label),
      })),
    )
    setDirection(parsed.direction)
    setSelNodes([])
    setSelEdge(null)
    window.setTimeout(() => fitView({ duration: 300, padding: 0.2 }), 80)
    flash(`Loaded ${parsed.nodes.length} node${parsed.nodes.length > 1 ? 's' : ''} from code`)
  }

  const applyAlign = (kind: AlignKind) => {
    const sized = selNodes.map((n) => ({
      id: n.id,
      position: n.position,
      width: n.measured?.width ?? n.width,
      height: n.measured?.height ?? n.height,
    }))
    const pos = alignNodes(sized, kind)
    setNodes((ns) => ns.map((n) => (pos.has(n.id) ? { ...n, position: pos.get(n.id)! } : n)))
  }

  const applyDistribute = (axis: 'h' | 'v') => {
    const sized = selNodes.map((n) => ({
      id: n.id,
      position: n.position,
      width: n.measured?.width ?? n.width,
      height: n.measured?.height ?? n.height,
    }))
    const pos = distributeNodes(sized, axis)
    setNodes((ns) => ns.map((n) => (pos.has(n.id) ? { ...n, position: pos.get(n.id)! } : n)))
  }

  // ---- n8n workflow import / export ----
  const exportN8n = async () => {
    const hasN8n = nodes.some((n) => n.type === 'n8n')
    if (!hasN8n) return flash('Add some n8n nodes first')
    const wf = buildWorkflow(nodes, edges)
    const json = JSON.stringify(wf, null, 2)
    downloadText(json, 'workflow.json', 'application/json')
    await copyText(json)
    flash('n8n workflow exported (and copied)')
  }

  const onImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const parsed = parseWorkflow(await file.text())
      const idMap = new Map<string, string>()
      const newNodes: Node[] = parsed.nodes.map((n) => {
        const id = nextId()
        idMap.set(n.id, id)
        return { ...n, id, selected: false }
      })
      const newEdges: Edge[] = parsed.edges.map((e2) => ({
        id: nextEdgeId(),
        source: idMap.get(e2.source)!,
        target: idMap.get(e2.target)!,
        sourceHandle: e2.sourceHandle,
        targetHandle: e2.targetHandle,
        ...decorateEdge('arrow', ''),
      }))
      setNodes((ns) => [...ns, ...newNodes])
      setEdges((es) => [...es, ...newEdges])
      flash(`Imported ${newNodes.length} n8n node${newNodes.length > 1 ? 's' : ''}`)
      window.setTimeout(() => fitView({ duration: 300, padding: 0.2 }), 80)
    } catch (err) {
      flash(`Import failed: ${(err as Error).message}`)
    }
  }

  // ---- palette (searchable, grouped) ----
  const q = search.trim().toLowerCase()
  const shapeChips = SHAPE_PALETTE.filter((s) => !q || SHAPE_LABELS[s].toLowerCase().includes(q))
  const n8nByCat = N8N_CATEGORIES.map((cat) => ({
    cat,
    items: N8N_NODES.filter(
      (n) => n.category === cat && (!q || n.name.toLowerCase().includes(q) || n.key.toLowerCase().includes(q)),
    ),
  })).filter((g) => g.items.length)

  const selEdgeData = (selEdge?.data ?? {}) as EdgeData
  const multi = selNodes.length >= 2

  return (
    <div className="canvas">
      <div className="canvas-toolbar">
        <div className="palette-search">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search nodes…"
            aria-label="Search nodes"
          />
        </div>
        <div className="palette">
          {shapeChips.length > 0 && (
            <div className="palette-group">
              <span className="palette-cat">Shapes</span>
              {shapeChips.map((shape) => (
                <button
                  key={shape}
                  type="button"
                  className="palette-chip"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/xyflow-shape', shape)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onClick={() => addShape(shape, { x: 120, y: 120 })}
                  title={`${SHAPE_LABELS[shape]} — drag to canvas or click to add`}
                >
                  {SHAPE_LABELS[shape]}
                </button>
              ))}
            </div>
          )}
          {n8nByCat.map(({ cat, items }) => (
            <div className="palette-group" key={cat}>
              <span className="palette-cat">{cat}</span>
              {items.map((n) => (
                <button
                  key={n.key}
                  type="button"
                  className="palette-chip palette-chip-n8n"
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/xyflow-n8n', n.key)
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  onClick={() => addN8n(n.key, { x: 120, y: 120 })}
                  title={`${n.name} (${n.key}) — drag to canvas or click to add`}
                >
                  <span className="palette-chip-icon" style={{ background: n.color }}>
                    {n.icon}
                  </span>
                  {n.name}
                </button>
              ))}
            </div>
          ))}
        </div>
        <div className="canvas-toolbar-right">
          <div className="btn-group">
            <button className="mini" onClick={undo} disabled={!past.current.length} title="Undo (⌘Z)">
              ↶
            </button>
            <button
              className="mini"
              onClick={redo}
              disabled={!future.current.length}
              title="Redo (⌘⇧Z)"
              data-hist={histVer}
            >
              ↷
            </button>
          </div>
          <button className="mini" onClick={autoLayout} title="Auto-arrange the graph">
            Auto-layout
          </button>
          <label className="canvas-dir">
            Direction
            <select value={direction} onChange={(e) => setDirection(e.target.value as Direction)}>
              {DIRECTIONS.map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            className="mini"
            onClick={importFromCode}
            title="Parse the Mermaid code in the Code tab and rebuild the canvas"
          >
            Code → Canvas
          </button>
          <div className="btn-group">
            <button className="mini" onClick={() => fileRef.current?.click()} title="Import an n8n workflow JSON">
              Import n8n
            </button>
            <button className="mini" onClick={exportN8n} title="Export an importable n8n workflow JSON">
              Export n8n
            </button>
          </div>
          <button className="mini danger" onClick={clearAll} title="Remove everything">
            Clear
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={onImportFile}
          />
        </div>
      </div>

      <div className="canvas-stage" onDrop={onDrop} onDragOver={onDragOver}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onReconnect={onReconnect}
          onBeforeDelete={onBeforeDelete}
          onSelectionChange={onSelectionChange}
          deleteKeyCode={['Backspace', 'Delete']}
          multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1} />
          <Controls />
          <MiniMap pannable zoomable />
        </ReactFlow>

        {multi && (
          <div className="align-bar">
            <button className="mini" onClick={() => applyAlign('left')} title="Align left">
              ⊢
            </button>
            <button className="mini" onClick={() => applyAlign('hcenter')} title="Align centre (x)">
              ⊥
            </button>
            <button className="mini" onClick={() => applyAlign('right')} title="Align right">
              ⊣
            </button>
            <span className="align-sep" />
            <button className="mini" onClick={() => applyAlign('top')} title="Align top">
              ⊤
            </button>
            <button className="mini" onClick={() => applyAlign('vcenter')} title="Align middle (y)">
              ⊕
            </button>
            <button className="mini" onClick={() => applyAlign('bottom')} title="Align bottom">
              ⊥
            </button>
            {selNodes.length >= 3 && (
              <>
                <span className="align-sep" />
                <button className="mini" onClick={() => applyDistribute('h')} title="Distribute horizontally">
                  ⇿
                </button>
                <button className="mini" onClick={() => applyDistribute('v')} title="Distribute vertically">
                  ⇕
                </button>
              </>
            )}
            {selNodes.some((n) => n.type !== 'group' && !n.parentId) && (
              <>
                <span className="align-sep" />
                <button className="mini" onClick={groupSelection} title="Wrap selection in a subgraph">
                  ⊞ Group
                </button>
              </>
            )}
          </div>
        )}

        {(selNode || selEdge) && (
          <div className="inspector">
            {selNode && selNode.type === 'n8n' && (
              <N8nInspector
                node={selNode as N8nNode}
                onName={(name) => patchNode(selNode.id, { name })}
                onParams={(parameters) => patchNode(selNode.id, { parameters })}
              />
            )}
            {selNode && selNode.type === 'group' && (
              <>
                <div className="inspector-title">Subgraph</div>
                <input
                  value={(selNode.data as GroupData).label}
                  placeholder="Subgraph title"
                  onChange={(e) => patchNode(selNode.id, { label: e.target.value })}
                />
                <button className="mini" onClick={() => ungroup(selNode.id)} title="Dissolve the subgraph, keep its nodes">
                  Ungroup
                </button>
              </>
            )}
            {selNode && selNode.type === 'shape' && (
              <>
                <div className="inspector-title">Block</div>
                <input
                  value={(selNode.data as ShapeNodeData).label}
                  placeholder="Label"
                  onChange={(e) => patchNode(selNode.id, { label: e.target.value })}
                />
                <select
                  value={(selNode.data as ShapeNodeData).shape}
                  onChange={(e) => patchNode(selNode.id, { shape: e.target.value as NodeShape })}
                >
                  {Object.entries(SHAPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </>
            )}
            {selEdge && (
              <>
                <div className="inspector-title">Connection</div>
                <input
                  value={selEdgeData.label ?? ''}
                  placeholder="Edge label"
                  onChange={(e) => patchEdge(selEdge.id, selEdgeData.type ?? 'arrow', e.target.value)}
                />
                <select
                  value={selEdgeData.type ?? 'arrow'}
                  onChange={(e) => patchEdge(selEdge.id, e.target.value as EdgeType, selEdgeData.label ?? '')}
                >
                  {Object.entries(EDGE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
                <button className="mini" onClick={() => reverseEdge(selEdge.id)}>
                  ⇄ Reverse direction
                </button>
              </>
            )}
            {selNode?.type !== 'group' && (
              <button className="mini danger" onClick={deleteSelected}>
                {selEdge && !selNodes.length ? 'Remove connection' : 'Delete'}
              </button>
            )}
          </div>
        )}

        {notice && <div className="canvas-notice">{notice}</div>}

        <div className="canvas-hint">
          Drag a node in · double-click to rename · drag between dots to connect · drag a link end to repoint it · select nodes → Group · ⌘Z undo
        </div>
      </div>
    </div>
  )
}

// ---- n8n inspector (own draft state for the parameters editor) -----------
function N8nInspector({
  node,
  onName,
  onParams,
}: {
  node: N8nNode
  onName: (name: string) => void
  onParams: (params: Record<string, unknown>) => void
}) {
  const def = n8nType(node.data.key)
  const [draft, setDraft] = useState('')
  const [err, setErr] = useState(false)

  useEffect(() => {
    setDraft(JSON.stringify(node.data.parameters ?? {}, null, 2))
    setErr(false)
  }, [node.id])

  const commitParams = () => {
    try {
      const parsed = draft.trim() ? JSON.parse(draft) : {}
      setErr(false)
      onParams(parsed)
    } catch {
      setErr(true)
    }
  }

  return (
    <>
      <div className="inspector-title">
        <span className="n8node-icon sm" style={{ background: def.color }}>
          {def.icon}
        </span>
        {def.name}
      </div>
      <input value={node.data.name} placeholder="Node name" onChange={(e) => onName(e.target.value)} />
      <label className="inspector-label">Parameters (JSON)</label>
      <textarea
        className={`inspector-json${err ? ' has-error' : ''}`}
        value={draft}
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commitParams}
      />
      {err && <span className="inspector-error">Invalid JSON — not saved</span>}
    </>
  )
}

export default function CanvasBuilder(props: CanvasBuilderProps) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  )
}
