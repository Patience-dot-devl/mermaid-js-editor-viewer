import { useMemo, useState } from 'react'
import {
  DIRECTIONS,
  EDGE_LABELS,
  SHAPE_LABELS,
  generateCode,
  nextNodeId,
  newEdgeId,
  type Direction,
  type EdgeType,
  type FlowEdge,
  type FlowModel,
  type FlowNode,
  type NodeShape,
} from '../lib/flowchart'

interface BuilderProps {
  onApply: (code: string) => void
}

const initialModel: FlowModel = {
  direction: 'TD',
  nodes: [
    { id: 'A', label: 'Start', shape: 'stadium' },
    { id: 'B', label: 'Process', shape: 'rect' },
  ],
  edges: [{ id: 'e1', from: 'A', to: 'B', label: '', type: 'arrow' }],
}

export default function Builder({ onApply }: BuilderProps) {
  const [model, setModel] = useState<FlowModel>(initialModel)

  const code = useMemo(() => generateCode(model), [model])

  const addNode = () => {
    const id = nextNodeId(model.nodes)
    setModel((m) => ({
      ...m,
      nodes: [...m.nodes, { id, label: `Node ${id}`, shape: 'rect' }],
    }))
  }

  const updateNode = (id: string, patch: Partial<FlowNode>) => {
    setModel((m) => ({
      ...m,
      nodes: m.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }))
  }

  const removeNode = (id: string) => {
    setModel((m) => ({
      ...m,
      nodes: m.nodes.filter((n) => n.id !== id),
      edges: m.edges.filter((e) => e.from !== id && e.to !== id),
    }))
  }

  const addEdge = () => {
    if (model.nodes.length < 1) return
    const from = model.nodes[0].id
    const to = model.nodes[model.nodes.length - 1].id
    setModel((m) => ({
      ...m,
      edges: [...m.edges, { id: newEdgeId(), from, to, label: '', type: 'arrow' }],
    }))
  }

  const updateEdge = (id: string, patch: Partial<FlowEdge>) => {
    setModel((m) => ({
      ...m,
      edges: m.edges.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }))
  }

  const removeEdge = (id: string) => {
    setModel((m) => ({ ...m, edges: m.edges.filter((e) => e.id !== id) }))
  }

  return (
    <div className="builder">
      <div className="builder-row">
        <label>Direction</label>
        <select
          value={model.direction}
          onChange={(e) => setModel((m) => ({ ...m, direction: e.target.value as Direction }))}
        >
          {DIRECTIONS.map(([val, label]) => (
            <option key={val} value={val}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="builder-section">
        <div className="builder-section-head">
          <h4>Nodes</h4>
          <button className="mini" onClick={addNode}>+ Node</button>
        </div>
        {model.nodes.map((n) => (
          <div key={n.id} className="builder-item">
            <span className="node-id">{n.id}</span>
            <input
              value={n.label}
              placeholder="Label"
              onChange={(e) => updateNode(n.id, { label: e.target.value })}
            />
            <select
              value={n.shape}
              onChange={(e) => updateNode(n.id, { shape: e.target.value as NodeShape })}
            >
              {Object.entries(SHAPE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
            <button className="mini danger" onClick={() => removeNode(n.id)} title="Delete">✕</button>
          </div>
        ))}
      </div>

      <div className="builder-section">
        <div className="builder-section-head">
          <h4>Connections</h4>
          <button className="mini" onClick={addEdge} disabled={model.nodes.length < 1}>
            + Connection
          </button>
        </div>
        {model.edges.map((e) => (
          <div key={e.id} className="builder-item">
            <select value={e.from} onChange={(ev) => updateEdge(e.id, { from: ev.target.value })}>
              {model.nodes.map((n) => (
                <option key={n.id} value={n.id}>{n.id}</option>
              ))}
            </select>
            <select
              value={e.type}
              onChange={(ev) => updateEdge(e.id, { type: ev.target.value as EdgeType })}
            >
              {Object.entries(EDGE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
            <select value={e.to} onChange={(ev) => updateEdge(e.id, { to: ev.target.value })}>
              {model.nodes.map((n) => (
                <option key={n.id} value={n.id}>{n.id}</option>
              ))}
            </select>
            <input
              value={e.label}
              placeholder="label"
              onChange={(ev) => updateEdge(e.id, { label: ev.target.value })}
            />
            <button className="mini danger" onClick={() => removeEdge(e.id)} title="Delete">✕</button>
          </div>
        ))}
      </div>

      <div className="builder-actions">
        <button className="primary" onClick={() => onApply(code)}>
          Apply to editor →
        </button>
      </div>

      <details className="builder-preview-code">
        <summary>Generated code</summary>
        <pre>{code}</pre>
      </details>
    </div>
  )
}
