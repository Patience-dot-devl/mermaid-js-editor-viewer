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
  addEdge,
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
  type Direction,
  type EdgeType,
  type FlowModel,
  type NodeShape,
} from '../lib/flowchart'

interface CanvasBuilderProps {
  onGenerate: (code: string) => void
}

type ShapeNodeData = { label: string; shape: NodeShape }
type ShapeNode = Node<ShapeNodeData>
type EdgeData = { label: string; type: EdgeType }

const STORAGE_KEY = 'mermaid-editor:canvas'

const PALETTE: NodeShape[] = [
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
function toCode(nodes: ShapeNode[], edges: Edge[], direction: Direction): string {
  const model: FlowModel = {
    direction,
    nodes: nodes.map((n) => ({ id: n.id, label: n.data.label, shape: n.data.shape })),
    edges: edges.map((e) => {
      const d = (e.data ?? {}) as EdgeData
      return { id: e.id, from: e.source, to: e.target, label: d.label ?? '', type: d.type ?? 'arrow' }
    }),
  }
  return generateCode(model)
}

// ---- editable node --------------------------------------------------------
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

const nodeTypes = { shape: ShapeNodeView }

// ---- persisted / default graph -------------------------------------------
function loadGraph(): { direction: Direction; nodes: ShapeNode[]; edges: Edge[] } {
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

function Canvas({ onGenerate }: CanvasBuilderProps) {
  const initial = useMemo(loadGraph, [])
  const [direction, setDirection] = useState<Direction>(initial.direction)
  const [nodes, setNodes, onNodesChange] = useNodesState<ShapeNode>(initial.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(initial.edges)
  const [selNode, setSelNode] = useState<ShapeNode | null>(null)
  const [selEdge, setSelEdge] = useState<Edge | null>(null)
  const { screenToFlowPosition } = useReactFlow()
  const idRef = useRef(0)

  // seed the id counter past anything already on the canvas
  useEffect(() => {
    const max = initial.nodes.reduce((acc, n) => {
      const m = /^n(\d+)$/.exec(n.id)
      return m ? Math.max(acc, Number(m[1])) : acc
    }, -1)
    idRef.current = max + 1
  }, [initial.nodes])

  const nextId = () => `n${idRef.current++}`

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

  const onConnect = useCallback(
    (c: Connection) => setEdges((es) => addEdge({ ...c, ...decorateEdge('arrow', '') }, es)),
    [setEdges],
  )

  const addNode = useCallback(
    (shape: NodeShape, position: { x: number; y: number }) => {
      const id = nextId()
      setNodes((ns) => [
        ...ns,
        { id, type: 'shape', position, data: { label: defaultLabelFor[shape], shape } },
      ])
    },
    [setNodes],
  )

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      const shape = e.dataTransfer.getData('application/xyflow-shape') as NodeShape
      if (!shape) return
      addNode(shape, screenToFlowPosition({ x: e.clientX, y: e.clientY }))
    },
    [addNode, screenToFlowPosition],
  )

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }, [])

  const onSelectionChange = useCallback((p: OnSelectionChangeParams) => {
    setSelNode((p.nodes[0] as ShapeNode) ?? null)
    setSelEdge(p.edges[0] ?? null)
  }, [])

  // ---- inspector mutations ----
  const patchNode = (id: string, patch: Partial<ShapeNodeData>) =>
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)))

  const patchEdge = (id: string, type: EdgeType, label: string) =>
    setEdges((es) => es.map((e) => (e.id === id ? { ...e, ...decorateEdge(type, label) } : e)))

  const deleteSelected = () => {
    if (selNode) {
      setNodes((ns) => ns.filter((n) => n.id !== selNode.id))
      setEdges((es) => es.filter((e) => e.source !== selNode.id && e.target !== selNode.id))
      setSelNode(null)
    }
    if (selEdge) {
      setEdges((es) => es.filter((e) => e.id !== selEdge.id))
      setSelEdge(null)
    }
  }

  const clearAll = () => {
    setNodes([])
    setEdges([])
    setSelNode(null)
    setSelEdge(null)
  }

  const selEdgeData = (selEdge?.data ?? {}) as EdgeData

  return (
    <div className="canvas">
      <div className="canvas-toolbar">
        <div className="palette" title="Drag a shape onto the canvas">
          {PALETTE.map((shape) => (
            <button
              key={shape}
              type="button"
              className="palette-chip"
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/xyflow-shape', shape)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onClick={() => addNode(shape, { x: 120, y: 120 })}
              title={`${SHAPE_LABELS[shape]} — drag to canvas or click to add`}
            >
              <span>{SHAPE_LABELS[shape]}</span>
            </button>
          ))}
        </div>
        <div className="canvas-toolbar-right">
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
          <button className="mini danger" onClick={clearAll} title="Remove everything">
            Clear
          </button>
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
          onSelectionChange={onSelectionChange}
          deleteKeyCode={['Backspace', 'Delete']}
          fitView
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1} />
          <Controls />
          <MiniMap pannable zoomable />
        </ReactFlow>

        {(selNode || selEdge) && (
          <div className="inspector">
            {selNode && (
              <>
                <div className="inspector-title">Block</div>
                <input
                  value={selNode.data.label}
                  placeholder="Label"
                  onChange={(e) => patchNode(selNode.id, { label: e.target.value })}
                />
                <select
                  value={selNode.data.shape}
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
              </>
            )}
            <button className="mini danger" onClick={deleteSelected}>
              Delete
            </button>
          </div>
        )}

        <div className="canvas-hint">
          Drag a shape in · double-click a block to rename · drag between dots to connect
        </div>
      </div>
    </div>
  )
}

export default function CanvasBuilder(props: CanvasBuilderProps) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  )
}
