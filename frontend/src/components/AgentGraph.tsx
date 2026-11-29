import { Handle, Position, ReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react'
import { Check, Clock, LoaderCircle, TriangleAlert } from 'lucide-react'
import type { NodeStatus, RunProgress } from '../hooks/useRunEvents'
import { cx } from './ui'

const TOPICS = ['Models', 'Dialects', 'Costs', 'Privacy', 'Evaluation']

const LOOK: Record<NodeStatus, { icon: typeof Check; tone: string; border: string; word: string }> = {
  idle: { icon: Clock, tone: 'text-ink-3', border: 'border-line', word: 'waiting' },
  running: { icon: LoaderCircle, tone: 'text-accent', border: 'border-accent ring-1 ring-accent', word: 'working' },
  done: { icon: Check, tone: 'text-supported', border: 'border-line', word: 'done' },
  failed: { icon: TriangleAlert, tone: 'text-unsupported', border: 'border-unsupported', word: 'failed' },
}

type AgentNodeType = Node<{ name: string; detail: string; status: NodeStatus }, 'agent'>

function AgentNode({ data }: NodeProps<AgentNodeType>) {
  const { icon: Icon, tone, border, word } = LOOK[data.status]
  const hidden = '!opacity-0'
  return (
    <div className={cx('w-[148px] rounded-[10px] border bg-surface px-3 py-2', border)}>
      <Handle type="target" position={Position.Top} className={hidden} />
      <p className="flex items-center gap-1.5 whitespace-nowrap font-medium">
        <Icon aria-hidden className={cx('size-4 shrink-0', tone, data.status === 'running' && 'spinning')} />
        {data.name}
      </p>
      <p className="truncate text-xs text-ink-2">{data.detail}</p>
      <p className={cx('text-xs', tone)}>{word}</p>
      <Handle type="source" position={Position.Bottom} className={hidden} />
      {/* Side and lower handles for the Writer, Critic and gap-loop edges. */}
      <Handle type="source" id="out" position={Position.Right} className={hidden} />
      <Handle type="target" id="in" position={Position.Left} className={hidden} />
      <Handle type="target" id="loop" position={Position.Bottom} className={hidden} />
    </div>
  )
}

const nodeTypes = { agent: AgentNode }

export function AgentGraph({ progress }: { progress: RunProgress }) {
  const node = (id: string, name: string, detail: string, status: NodeStatus, x: number, y: number): AgentNodeType => ({
    id,
    type: 'agent',
    position: { x, y },
    initialWidth: 148,
    initialHeight: 72,
    data: { name, detail, status },
  })
  const nodes = [
    node('planner', 'Planner', 'Sub-questions', progress.planner, 320, 0),
    ...TOPICS.map((topic, i) => node(`r${i}`, `Researcher ${i + 1}`, topic, progress.researchers[i], i * 160, 128)),
    node('writer', 'Writer', 'Claims and prose', progress.writer, 230, 256),
    node('critic', 'Critic', `Round ${Math.max(progress.criticRounds, 1)} of 3`, progress.critic, 410, 256),
  ]
  const edge = (source: string, target: string, status: NodeStatus, extra?: Partial<Edge>): Edge => ({
    id: `${source}-${target}`,
    source,
    target,
    type: 'smoothstep',
    animated: status === 'running',
    ...extra,
  })
  const edges = [
    ...TOPICS.map((_, i) => edge('planner', `r${i}`, progress.researchers[i])),
    ...TOPICS.map((_, i) => edge(`r${i}`, 'writer', progress.writer)),
    edge('writer', 'critic', progress.critic, { sourceHandle: 'out', targetHandle: 'in' }),
    // The verification loop: gaps go back from the Critic to a Researcher.
    ...(progress.gapsSent ? [edge('critic', 'r4', progress.researchers[4], { label: 'gaps', animated: true, sourceHandle: 'out', targetHandle: 'loop' })] : []),
  ]

  return (
    <div className="h-[200px] sm:h-[360px]" role="img" aria-label={`Agent graph. ${nodes.map((n) => `${n.data.name}: ${LOOK[n.data.status].word}`).join(', ')}`}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.1 }}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        edgesFocusable={false}
        elementsSelectable={false}
        panOnDrag={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        zoomOnDoubleClick={false}
        preventScrolling={false}
        minZoom={0.3}
      />
    </div>
  )
}
