
import React, { useCallback, useEffect, useState } from 'react';
import { ReactFlow, Background, Controls, applyNodeChanges, applyEdgeChanges, Node, Edge, ConnectionMode, BackgroundVariant, addEdge, OnConnect, OnEdgesChange, OnNodesChange } from '@xyflow/react';
import dagre from 'dagre';
import AgentTaskNode from './TaskNode';
import PhaseGroupNode from './PhaseGroupNode';
import { Task } from '../types';

const nodeTypes = {
  agentTask: AgentTaskNode,
  phaseGroup: PhaseGroupNode
};

interface TaskGraphProps {
  tasks: Task[];
  onCorrect: (taskId: string) => void;
  onRedo: (taskId: string) => void;
  onConnectTask: (source: string, target: string) => void;
  onDeleteEdge: (edgeId: string) => void;
}

const getLayoutedElements = (nodes: Node[], edges: Edge[]) => {
  // Spec 10.3.1: Clustering & Collapsing - Use compound graph
  const dagreGraph = new dagre.graphlib.Graph({ compound: true });
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  dagreGraph.setGraph({ rankdir: 'TB', ranksep: 60, nodesep: 30 });

  nodes.forEach((node) => {
    if (node.type === 'phaseGroup') {
        // We don't set dimensions for groups initially, dagre calculates them based on children
        dagreGraph.setNode(node.id, { label: node.data.label, clusterLabelPos: 'top', style: "fill: transparent" });
    } else {
        dagreGraph.setNode(node.id, { width: 220, height: 100 }); // Task Node Dimensions
        if (node.parentId) {
            dagreGraph.setParent(node.id, node.parentId);
        }
    }
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const layoutedNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    
    // For React Flow, child node positions are relative to parent
    // Dagre gives absolute positions (center of node)
    
    let position = { x: 0, y: 0 };
    let style = node.style;

    if (node.type === 'phaseGroup') {
        // Group position (Top-Left)
        position = {
            x: nodeWithPosition.x - nodeWithPosition.width / 2,
            y: nodeWithPosition.y - nodeWithPosition.height / 2
        };
        // Apply calculated dimensions to group style so it renders correct size
        style = {
            ...style,
            width: nodeWithPosition.width,
            height: nodeWithPosition.height
        };
    } else {
        // Child Node Position
        // If it has a parent, we must calculate relative position
        if (node.parentId) {
            const parentNode = dagreGraph.node(node.parentId);
            
            // Parent Top-Left (Absolute)
            const parentX = parentNode.x - parentNode.width / 2;
            const parentY = parentNode.y - parentNode.height / 2;

            // Child Top-Left (Absolute)
            const childX = nodeWithPosition.x - 110; // width/2
            const childY = nodeWithPosition.y - 50;  // height/2

            // Relative
            position = {
                x: childX - parentX,
                y: childY - parentY
            };
        } else {
            // No parent, absolute position
            position = {
                x: nodeWithPosition.x - 110,
                y: nodeWithPosition.y - 50,
            };
        }
    }

    return {
      ...node,
      position,
      style
    };
  });

  return { nodes: layoutedNodes, edges };
};

export default function TaskGraph({ tasks, onCorrect, onRedo, onConnectTask, onDeleteEdge }: TaskGraphProps) {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [hasLayouted, setHasLayouted] = useState(false);

  useEffect(() => {
    if (tasks.length === 0) return;

    // 1. Identify Phases (Groups)
    const phases = Array.from(new Set(tasks.map(t => t.phase).filter(Boolean))) as string[];
    
    // 2. Create Group Nodes
    const groupNodes: Node[] = phases.map(phaseName => ({
        id: `group-${phaseName.replace(/\s+/g, '-')}`,
        type: 'phaseGroup',
        position: { x: 0, y: 0 }, // Will be set by layout
        data: { label: phaseName },
        style: { zIndex: -1 } // Render behind
    }));

    // 3. Create Task Nodes
    const taskNodes: Node[] = tasks.map(t => ({
      id: t.id,
      type: 'agentTask',
      parentId: t.phase ? `group-${t.phase.replace(/\s+/g, '-')}` : undefined,
      extent: 'parent', // Constrain to group
      position: { x: 0, y: 0 }, // Will be set by layout
      data: { 
        label: t.label,
        description: t.description,
        status: t.status, 
        initiator: t.initiator,
        onCorrect: onCorrect,
        onRedo: onRedo
      }
    }));

    const allNodes = [...groupNodes, ...taskNodes];

    // 4. Create Edges
    const newEdges: Edge[] = [];
    tasks.forEach(t => {
      (t.dependencies || []).forEach(depId => {
        if (tasks.find(pt => pt.id === depId)) {
          newEdges.push({
            id: `e${depId}-${t.id}`,
            source: depId,
            target: t.id,
            type: 'default',
            animated: t.status === 'RUNNING',
            style: { 
                stroke: t.status === 'RUNNING' ? '#00f3ff' : '#555',
                strokeWidth: 2
            },
            deletable: true
          });
        }
      });
    });

    // 5. Run Layout (only initially or if structure changes drastically)
    if (!hasLayouted || nodes.length === 0 || Math.abs(allNodes.length - nodes.length) > 2) {
        const layout = getLayoutedElements(allNodes, newEdges);
        setNodes(layout.nodes);
        setEdges(layout.edges);
        setHasLayouted(true);
    } else {
        // Soft update (preserve positions if possible, update data)
        setNodes(prevNodes => {
             // We map over prevNodes to keep positions if ID matches
             // But we need to incorporate new nodes
             // This is complex with groups. For simplicity in this demo, we re-layout if count changes significantly.
             // If count is stable, we just update data.
             return prevNodes.map(pn => {
                 const updatedTask = tasks.find(t => t.id === pn.id);
                 if (updatedTask) {
                     return { 
                         ...pn, 
                         data: { ...pn.data, status: updatedTask.status, description: updatedTask.description } 
                     };
                 }
                 return pn;
             });
        });
        setEdges(newEdges);
    }

  }, [tasks, onCorrect, onRedo]);

  const onNodesChange: OnNodesChange = useCallback(
    (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
    [],
  );
  
  const onEdgesChange: OnEdgesChange = useCallback(
    (changes) => {
        changes.forEach(change => {
            if (change.type === 'remove') onDeleteEdge(change.id);
        });
        setEdges((eds) => applyEdgeChanges(changes, eds));
    },
    [onDeleteEdge],
  );

  const onConnect: OnConnect = useCallback(
    (params) => {
        if (params.source && params.target) {
            onConnectTask(params.source, params.target);
            setEdges((eds) => addEdge(params, eds));
        }
    },
    [onConnectTask],
  );

  return (
    <div className="w-full h-full bg-[#0a0a10]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        connectionMode={ConnectionMode.Loose}
        fitView
        minZoom={0.5}
        maxZoom={1.5}
        nodesDraggable={true}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#333" />
        <Controls className="!bg-[#111] !border-[#333] !fill-white" />
      </ReactFlow>
    </div>
  );
}
