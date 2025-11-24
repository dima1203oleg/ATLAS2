
import React, { memo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { User, Bot, AlertCircle, RotateCcw, CheckCircle2, PlayCircle, Clock, ShieldAlert } from 'lucide-react';
import { GraphNodeData } from '../types';

const AgentTaskNode = ({ id, data, isConnectable }: { id: string, data: GraphNodeData, isConnectable: boolean }) => {
  
  // Specific color mapping from Spec Section 6.2
  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'PENDING': 
        return { color: '#f1c40f', icon: <Clock size={12} />, bg: '#fffbeb' }; // Yellow
      case 'RUNNING': 
        return { color: '#3498db', icon: <PlayCircle size={12} />, bg: '#eff6ff' }; // Blue
      case 'SUCCESS': 
        return { color: '#2ecc71', icon: <CheckCircle2 size={12} />, bg: '#f0fdf4' }; // Green
      case 'FAILED': 
        return { color: '#e74c3c', icon: <ShieldAlert size={12} />, bg: '#fef2f2' }; // Red
      case 'CORRECTED':
        return { color: '#9b59b6', icon: <CheckCircle2 size={12} />, bg: '#faf5ff' }; // Purple
      default: 
        return { color: '#95a5a6', icon: <Clock size={12} />, bg: '#f3f4f6' }; // Grey
    }
  };

  const config = getStatusConfig(data.status);
  const isUser = data.initiator === 'USER';

  return (
    <div 
      className="rounded-lg transition-all duration-300 overflow-hidden font-sans shadow-lg"
      style={{ 
        border: `2px solid ${config.color}`,
        minWidth: '220px',
        backgroundColor: '#111' // Dark mode base
      }}
    >
      {/* Header */}
      <div 
        className="flex items-center justify-between p-2 border-b"
        style={{ 
            borderColor: `${config.color}40`,
            backgroundColor: `${config.color}20`
        }}
      >
        <div className="flex items-center gap-2">
           <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 ${isUser ? 'bg-white text-black' : 'bg-cyan-900 text-cyan-400'}`}>
              {isUser ? <User size={10} /> : <Bot size={10} />}
              {isUser ? 'USER' : 'ATLAS'}
           </span>
        </div>
        <div className="flex items-center gap-1 text-[10px] font-bold tracking-wider" style={{ color: config.color }}>
          {config.icon}
          {data.status}
        </div>
      </div>

      {/* Body */}
      <div className="p-3 bg-[#0a0a12]">
        <div className="text-sm font-bold text-gray-200 mb-1 font-mono leading-tight">{data.label}</div>
        <p className="text-[10px] text-gray-400 leading-relaxed line-clamp-4">
          {data.description}
        </p>
      </div>

      {/* Action Bar (HITL) - Always visible for intervention */}
      <div className="flex justify-end gap-2 p-2 bg-[#050508] border-t border-gray-800 nodrag">
        <button 
          className="flex items-center gap-1 px-2 py-1 rounded bg-gray-800 hover:bg-purple-900/50 text-gray-400 hover:text-purple-300 transition-colors border border-gray-700 hover:border-purple-500 text-[10px] font-mono cursor-pointer"
          onClick={() => data.onCorrect && data.onCorrect(id)}
          title="Intervene / Correct (Human Supremacy)"
        >
           <AlertCircle size={10} /> CORRECT
        </button>
        <button 
          className="flex items-center gap-1 px-2 py-1 rounded bg-gray-800 hover:bg-blue-900/50 text-gray-400 hover:text-blue-300 transition-colors border border-gray-700 hover:border-blue-500 text-[10px] font-mono cursor-pointer"
          onClick={() => data.onRedo && data.onRedo(id)}
          title="Redo Task"
        >
           <RotateCcw size={10} /> REDO
        </button>
      </div>

      <Handle type="target" position={Position.Top} isConnectable={isConnectable} className="!bg-gray-400 !w-3 !h-1 !rounded-none" />
      <Handle type="source" position={Position.Bottom} isConnectable={isConnectable} className="!bg-gray-400 !w-3 !h-1 !rounded-none" />
    </div>
  );
};

export default memo(AgentTaskNode);
