
import React from 'react';
import { X, Cpu, Zap, Shield, Activity, Hash, Layers } from 'lucide-react';
import { Character } from '../types';

interface AgentNetworkProps {
  isOpen: boolean;
  onClose: () => void;
  characters: Character[];
}

const AgentNetwork: React.FC<AgentNetworkProps> = ({ isOpen, onClose, characters }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-md flex items-center justify-center p-8 animate-in fade-in duration-300">
      <div className="w-full max-w-7xl h-full flex flex-col relative">
        
        {/* Close Button */}
        <button 
          onClick={onClose} 
          className="absolute top-0 right-0 p-2 text-gray-500 hover:text-white transition-colors z-50"
        >
          <X size={32} />
        </button>

        {/* Header */}
        <div className="mb-10 text-center">
            <h2 className="text-4xl font-mono font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-2">
                NETWORK TOPOLOGY
            </h2>
            <p className="text-gray-500 font-mono text-sm tracking-widest">
                A2A BUS STATUS: <span className="text-green-500">OPTIMAL</span> // DISCOVERY MODE
            </p>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch justify-center flex-1 overflow-y-auto p-4 custom-scrollbar">
            {characters.filter(c => c.enabled !== false).map((agent) => (
                <div 
                    key={agent.id}
                    className="relative group bg-[#0a0a12] border border-gray-800 rounded-xl p-6 flex flex-col hover:border-gray-600 transition-all duration-500 hover:shadow-[0_0_30px_rgba(255,255,255,0.05)] overflow-hidden"
                >
                    {/* Background Glow */}
                    <div className={`absolute inset-0 bg-gradient-to-b ${agent.bgGradient} opacity-0 group-hover:opacity-10 transition-opacity duration-500`} />
                    
                    {/* Header: Avatar & Name */}
                    <div className="flex items-center gap-4 mb-6 relative z-10">
                        <div className={`w-16 h-16 rounded-full border-2 ${agent.borderColor} flex items-center justify-center bg-black shadow-lg`}>
                            {agent.avatar === 'cpu' && <Cpu className={`w-8 h-8 ${agent.color}`} />}
                            {agent.avatar === 'zap' && <Zap className={`w-8 h-8 ${agent.color}`} />}
                            {agent.avatar === 'shield' && <Shield className={`w-8 h-8 ${agent.color}`} />}
                        </div>
                        <div>
                            <h3 className={`text-2xl font-bold font-mono ${agent.color}`}>{agent.name}</h3>
                            <div className="flex items-center gap-2 text-xs font-mono text-gray-500 mt-1">
                                <span className="bg-gray-900 px-2 py-0.5 rounded border border-gray-700">{agent.role}</span>
                                <span className="flex items-center gap-1 text-green-500"><Activity size={10} /> LIVE</span>
                            </div>
                        </div>
                    </div>

                    {/* Description */}
                    <p className="text-gray-400 text-sm mb-6 leading-relaxed relative z-10 border-b border-gray-800 pb-4">
                        {agent.description}
                    </p>

                    {/* Capabilities (Discovery) */}
                    <div className="flex-1 relative z-10">
                        <h4 className="text-xs font-bold text-gray-600 mb-3 flex items-center gap-2 uppercase tracking-wider">
                            <Layers size={12} /> Capabilities
                        </h4>
                        <div className="flex flex-wrap gap-2">
                            {agent.capabilities?.map((cap, idx) => (
                                <span 
                                    key={idx} 
                                    className="text-[10px] font-mono bg-black/50 border border-gray-800 text-gray-300 px-2 py-1 rounded hover:border-gray-600 transition-colors"
                                >
                                    {cap}
                                </span>
                            )) || <span className="text-xs text-gray-600 italic">Standard protocols only.</span>}
                        </div>
                    </div>

                    {/* Stats / Footer */}
                    <div className="mt-6 pt-4 border-t border-gray-800 flex justify-between items-center relative z-10">
                        <div className="text-[10px] font-mono text-gray-600 flex items-center gap-1">
                            <Hash size={10} /> ID: {agent.id}
                        </div>
                        <div className="text-[10px] font-mono text-gray-600">
                             v2.5.0
                        </div>
                    </div>

                </div>
            ))}
        </div>

      </div>
    </div>
  );
};

export default AgentNetwork;
