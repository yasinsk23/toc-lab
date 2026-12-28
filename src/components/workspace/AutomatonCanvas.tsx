import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  MiniMap,
  Handle,
  Position,
  EdgeLabelRenderer,
  getBezierPath,
  getNodesBounds,
  getViewportForBounds,
  useReactFlow,
  type Node,
  type Edge,
  type NodeProps,
  type EdgeProps,
  type Connection,
  type OnSelectionChangeParams,
  type NodeChange,
  type EdgeChange,
} from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import {
  pairKey,
  parsePairKey,
  symbolSet,
} from '../../engine/automata';
import type { Automaton, AutomatonState, AutomatonTransition, MachineType } from '../../types';
import { useAppStore } from '../../store/appStore';
import { useUiStore } from '../../store/uiStore';
import { downloadDataUrl, safeFilename } from '../../utils/browser';
import { cssVar, useTheme } from '../../theme/themes';

type DiagramNodeData = {
  state: AutomatonState;
  active: boolean;
  visited: boolean;
};

type DiagramEdgeData = {
  symbols: string[];
  active: boolean;
  visited: boolean;
  onSelectEdge?: (key: string) => void;
};

export type DiagramNode = Node<DiagramNodeData, 'state'>;
export type DiagramEdge = Edge<DiagramEdgeData, 'transition'>;

function StateNode({ data }: NodeProps<DiagramNode>) {
  const { state, active, visited } = data;
  const cls = ['state-node', state.isInitial ? 'initial' : '', state.isAccepting ? 'accepting' : '', active ? 'active' : '', visited && !active ? 'visited' : ''].filter(Boolean).join(' ');
  return (
    <div className={cls} title={`${state.name}${state.isInitial ? ' · initial' : ''}${state.isAccepting ? ' · accepting' : ''}`}>
      <Handle type="target" position={Position.Left} id="in" />
      <Handle type="source" position={Position.Right} id="out" />
      <span>{state.name}</span>
    </div>
  );
}

function TransitionEdge({ id, source, target, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected }: EdgeProps<DiagramEdge>) {
  const isSelf = source === target;
  const d = data;
  let path = '';
  let labelX = (sourceX + targetX) / 2;
  let labelY = (sourceY + targetY) / 2;
  if (isSelf) {
    path = `M ${sourceX},${sourceY - 4} C ${sourceX + 62},${sourceY - 82} ${sourceX + 62},${sourceY + 78} ${sourceX + 2},${sourceY + 6}`;
    labelX = sourceX + 58;
    labelY = sourceY - 44;
  } else {
    [path, labelX, labelY] = getBezierPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, curvature: 0.28 });
  }
  const active = !!d?.active;
  const visited = !!d?.visited;
  const color = active ? 'var(--text)' : selected ? 'var(--accent)' : visited ? 'var(--accent)' : 'var(--dim)';
  const marker = active ? 'url(#toc-arrow-active)' : selected ? 'url(#toc-arrow-selected)' : visited ? 'url(#toc-arrow-visited)' : 'url(#toc-arrow)';
  const key = pairKey(source, target);
  return (
    <>
      <g className={`react-flow__edge ${selected ? 'selected' : ''}`}>
        <path d={path} fill="none" stroke="transparent" strokeWidth={18} className="react-flow__edge-interaction" />
        <path id={id} d={path} fill="none" stroke={color} strokeWidth={active ? 2.8 : selected ? 2.4 : 1.7} markerEnd={marker} className="edge-path" style={active ? { filter: 'drop-shadow(0 0 5px color-mix(in srgb, var(--accent) 70%, transparent))' } : undefined} />
      </g>
      <EdgeLabelRenderer>
        <div
          className={`edge-label ${active ? 'active' : ''} ${visited && !active ? 'visited' : ''}`}
          style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          onClick={(e) => {
            e.stopPropagation();
            d?.onSelectEdge?.(key);
          }}
        >
          {(d?.symbols ?? []).join(', ')}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { state: StateNode };
const edgeTypes = { transition: TransitionEdge };

export interface AutomatonCanvasProps {
  machine: Automaton;
  machineType: MachineType;
  editable?: boolean;
  projectId?: string;
  activeStateIds?: string[];
  visitedStateIds?: string[];
  activeTransitionIds?: string[];
  visitedTransitionIds?: string[];
  selectedNodeIds?: string[];
  selectedEdgeKeys?: string[];
  fitKey?: string;
  showMiniMap?: boolean;
  exportName?: string;
  onSelectionChange?: (nodeIds: string[], edgeKeys: string[]) => void;
  onDragStart?: () => void;
  onNodesMove?: (updates: { id: string; x: number; y: number }[]) => void;
  onConnectNodes?: (source: string, target: string) => void;
  onAddStateAt?: (x: number, y: number) => void;
  onSelectEdge?: (key: string | null) => void;
  onCanvasError?: (message: string) => void;
}

function AutomatonCanvasInner({
  machine,
  machineType,
  editable = false,
  activeStateIds = [],
  visitedStateIds = [],
  activeTransitionIds = [],
  visitedTransitionIds = [],
  selectedNodeIds = [],
  selectedEdgeKeys = [],
  fitKey = 'machine',
  showMiniMap = true,
  exportName = 'automaton',
  onSelectionChange,
  onDragStart,
  onNodesMove,
  onConnectNodes,
  onAddStateAt,
  onSelectEdge,
  onCanvasError,
}: AutomatonCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  // Literal colours resolved from the active theme, for APIs that cannot parse CSS variables (export, markers, minimap).
  const resolved = useMemo(
    () => ({
      bg: cssVar('--bg', '#11101F'),
      text: cssVar('--text', '#F1F0F7'),
      accent: cssVar('--accent', '#5EEAD4'),
      dim: cssVar('--dim', '#8583A3'),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme.id],
  );
  const flow = useReactFlow();
  const pushToast = useUiStore((s) => s.pushToast);
  const gridSnap = useUiStore((s) => s.settings.gridSnap);
  const onCanvasErrorRef = useRef(onCanvasError);
  onCanvasErrorRef.current = onCanvasError;

  const nodes = useMemo<DiagramNode[]>(
    () =>
      machine.states.map((state) => ({
        id: state.id,
        type: 'state',
        position: { x: state.x, y: state.y },
        data: { state, active: activeStateIds.includes(state.id), visited: visitedStateIds.includes(state.id) },
        selected: selectedNodeIds.includes(state.id),
        draggable: editable,
        connectable: editable,
        selectable: true,
      })),
    [machine.states, activeStateIds, visitedStateIds, selectedNodeIds, editable],
  );

  const edges = useMemo<DiagramEdge[]>(() => {
    const groups = new Map<string, { source: string; target: string; transitions: AutomatonTransition[] }>();
    for (const t of machine.transitions) {
      const key = pairKey(t.source, t.target);
      if (!groups.has(key)) groups.set(key, { source: t.source, target: t.target, transitions: [] });
      groups.get(key)!.transitions.push(t);
    }
    return [...groups.entries()].map(([key, group]) => {
      const active = group.transitions.some((t) => activeTransitionIds.includes(t.id));
      const visited = group.transitions.some((t) => visitedTransitionIds.includes(t.id));
      return {
        id: key,
        type: 'transition' as const,
        source: group.source,
        target: group.target,
        data: {
          symbols: Array.from(new Set(group.transitions.map((t) => t.symbol))).sort((a, b) => (a === 'ε' ? 1 : b === 'ε' ? -1 : a.localeCompare(b))),
          active,
          visited,
          onSelectEdge: editable ? onSelectEdge : undefined,
        },
        selected: selectedEdgeKeys.includes(key),
        selectable: true,
      };
    });
  }, [machine.transitions, activeTransitionIds, visitedTransitionIds, selectedEdgeKeys, editable, onSelectEdge]);

  const fit = useCallback(() => {
    if (machine.states.length === 0) return;
    window.setTimeout(() => {
      flow.fitView({ padding: 0.22, duration: 280, maxZoom: 1.25 });
    }, 50);
  }, [flow, machine.states.length]);

  // Fit when the project or machine structure changes, and register toolbar actions.
  useEffect(() => {
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  useEffect(() => {
    if (!editable) return;
    const exportDiagram = async (format: 'png' | 'svg') => {
      const viewport = wrapperRef.current?.querySelector('.react-flow__viewport') as HTMLElement | null;
      if (!viewport) return;
      const currentNodes = flow.getNodes();
      if (currentNodes.length === 0) {
        onCanvasErrorRef.current?.('Add at least one state before exporting a diagram.');
        return;
      }
      const bounds = getNodesBounds(currentNodes);
      const width = 1400;
      const height = 860;
      const viewportTransform = getViewportForBounds(bounds, width, height, 0.4, 2, 0.16);
      const options = {
        backgroundColor: resolved.bg,
        width,
        height,
        style: {
          width: `${width}px`,
          height: `${height}px`,
          transform: `translate(${viewportTransform.x}px, ${viewportTransform.y}px) scale(${viewportTransform.zoom})`,
        },
        pixelRatio: 1,
      };
      try {
        const dataUrl = format === 'png' ? await toPng(viewport, options) : await toSvg(viewport, options);
        downloadDataUrl(`${safeFilename(exportName)}.${format}`, dataUrl);
        pushToast(`Diagram exported as ${format.toUpperCase()}.`, 'success');
      } catch (error) {
        console.error(error);
        pushToast('The diagram could not be exported. Try again after the canvas settles.', 'error');
      }
    };
    useUiStore.getState().setExportApi({ exportDiagram, fitCanvas: fit });
    return () => useUiStore.getState().setExportApi({});
  }, [editable, exportName, fit, flow, pushToast, resolved]);

  const handleSelection = useCallback(
    (params: OnSelectionChangeParams<DiagramNode, DiagramEdge>) => {
      onSelectionChange?.(params.nodes.map((n) => n.id), params.edges.map((e) => e.id));
    },
    [onSelectionChange],
  );

  // React Flow is used in controlled mode (nodes and edges come from the project).
  // It reports selection through onNodesChange / onEdgesChange; merge those changes
  // here so clicking a node or an edge moves the selection correctly.
  const selectedNodesRef = useRef(selectedNodeIds);
  const selectedEdgesRef = useRef(selectedEdgeKeys);
  useEffect(() => {
    selectedNodesRef.current = selectedNodeIds;
    selectedEdgesRef.current = selectedEdgeKeys;
  }, [selectedNodeIds, selectedEdgeKeys]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<DiagramNode>[]) => {
      const selects = changes.filter((c): c is Extract<NodeChange<DiagramNode>, { type: 'select' }> => c.type === 'select');
      if (selects.length === 0) return;
      const next = new Set(selectedNodesRef.current);
      for (const c of selects) {
        if (c.selected) next.add(c.id);
        else next.delete(c.id);
      }
      selectedNodesRef.current = [...next];
      onSelectionChange?.([...next], selectedEdgesRef.current);
    },
    [onSelectionChange],
  );

  const handleEdgesChange = useCallback(
    (changes: EdgeChange<DiagramEdge>[]) => {
      const selects = changes.filter((c): c is Extract<EdgeChange<DiagramEdge>, { type: 'select' }> => c.type === 'select');
      if (selects.length === 0) return;
      const next = new Set(selectedEdgesRef.current);
      for (const c of selects) {
        if (c.selected) next.add(c.id);
        else next.delete(c.id);
      }
      selectedEdgesRef.current = [...next];
      onSelectionChange?.([...selectedNodesRef.current], [...next]);
    },
    [onSelectionChange],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      onConnectNodes?.(connection.source, connection.target);
    },
    [onConnectNodes],
  );

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      if (!editable) return;
      const kind = event.dataTransfer.getData('application/toclab-node');
      if (kind !== 'state') return;
      event.preventDefault();
      const point = flow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      let x = point.x - 29;
      let y = point.y - 29;
      if (gridSnap) {
        x = Math.round(x / 20) * 20;
        y = Math.round(y / 20) * 20;
      }
      onAddStateAt?.(x, y);
    },
    [editable, flow, gridSnap, onAddStateAt],
  );

  const minimapColor = useCallback((node: Node) => {
    const d = node.data as DiagramNodeData | undefined;
    if (d?.active) return resolved.text;
    if (d?.state.isAccepting) return resolved.accent;
    return resolved.dim;
  }, [resolved]);

  return (
    <div
      ref={wrapperRef}
      className={`canvas-wrap ${editable ? '' : 'readonly'}`}
      onDragOver={(e) => {
        if (editable) e.preventDefault();
      }}
      onDrop={onDrop}
    >
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          {[
            ['toc-arrow', resolved.dim],
            ['toc-arrow-active', resolved.text],
            ['toc-arrow-selected', resolved.accent],
            ['toc-arrow-visited', resolved.accent],
          ].map(([id, color]) => (
            <marker key={id} id={id} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill={color} />
            </marker>
          ))}
        </defs>
      </svg>
      <ReactFlow<DiagramNode, DiagramEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onSelectionChange={handleSelection}
        onNodesChange={handleNodesChange}
        onEdgesChange={handleEdgesChange}
        onNodeDragStart={() => onDragStart?.()}
        onNodeDrag={(_, __, dragged) => onNodesMove?.(dragged.map((n) => ({ id: n.id, x: n.position.x, y: n.position.y })))}
        onConnect={handleConnect}
        onEdgeClick={(_, edge) => onSelectEdge?.(edge.id)}
        fitView={false}
        minZoom={0.2}
        maxZoom={2.4}
        snapToGrid={editable && gridSnap}
        snapGrid={[20, 20]}
        nodesDraggable={editable}
        nodesConnectable={editable}
        elementsSelectable
        panOnDrag
        selectionKeyCode="Shift"
        multiSelectionKeyCode="Shift"
        deleteKeyCode={null}
        zoomOnDoubleClick={false}
        connectionRadius={28}
        connectionLineStyle={{ stroke: 'var(--text)', strokeWidth: 2 }}
        proOptions={{ hideAttribution: true }}
        colorMode={theme.scheme}
        defaultEdgeOptions={{ type: 'transition' }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.25} color="var(--line)" />
        {showMiniMap ? (
          <MiniMap
            pannable
            zoomable
            nodeColor={minimapColor}
            nodeStrokeWidth={2}
            maskColor={`color-mix(in srgb, ${resolved.bg} 68%, transparent)`}
            style={{ background: resolved.bg, width: 150, height: 98, borderRadius: 8 }}
            position="bottom-right"
          />
        ) : null}
      </ReactFlow>
      {machine.states.length === 0 ? (
        <div className="canvas-empty">
          <strong style={{ color: 'var(--dim)', fontSize: 14 }}>Empty canvas</strong>
          <span className="small">Drag a State from the library, or use “Add state”.</span>
        </div>
      ) : null}
      {editable ? (
        <div className="proof-legend" style={{ left: 12, bottom: 12 }}>
          <span><span className="legend-dot" style={{ background: 'var(--dim)' }} />State</span>
          <span><span className="legend-dot" style={{ background: 'var(--accent)' }} />Accepting</span>
          <span><span className="legend-dot" style={{ background: 'var(--text)' }} />Initial</span>
          <span className="hide-sm">Drag from a handle to create a transition</span>
        </div>
      ) : null}
    </div>
  );
}

/** Read-only and editable canvas share one React Flow provider. */
export function AutomatonCanvas(props: AutomatonCanvasProps) {
  return (
    <ReactFlowProvider>
      <AutomatonCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

/** Helper for previews: symbol list of the machine, excluding ε. */
export function machineSymbols(machine: Automaton): string[] {
  return Array.from(new Set([...machine.alphabet, ...symbolSet(machine).filter((s) => s !== 'ε')]));
}

export { parsePairKey };
