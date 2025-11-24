
import React, { useState, useEffect } from 'react';
import { X, Terminal, Copy, Check, MousePointerClick, FileCode, Code, Server, Mic } from 'lucide-react';
import { Character } from '../types';

interface ApiConsoleProps {
  isOpen: boolean;
  onClose: () => void;
  characters: Character[];
}

const ApiConsole: React.FC<ApiConsoleProps> = ({ isOpen, onClose, characters }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const activeChars = characters.filter(c => c.enabled !== false);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);

  // Set default selection when opening or when list changes
  useEffect(() => {
    if (isOpen && !selectedAgentId && activeChars.length > 0) {
        setSelectedAgentId(activeChars[0].id);
    }
  }, [isOpen, activeChars, selectedAgentId]);

  const selectedAgent = activeChars.find(c => c.id === selectedAgentId) || activeChars[0];

  if (!isOpen) return null;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const generateFullCode = (agent: Character) => {
    const safeName = agent.name.replace(/[^a-zA-Z0-9]/g, '');
    
    return `/**
 * ATLAS PROTOCOL: SMART VOICE INTERFACE
 * =====================================
 * This script establishes a Voice-to-Voice loop with dynamic agent switching.
 * It listens to your mic, detects if you are addressing a different agent,
 * and routes the request accordingly.
 * 
 * INSTRUCTIONS:
 * 1. Open Console (F12).
 * 2. Paste this code.
 * 3. Run: startVoiceLoop();
 */

let CURRENT_AGENT_ID = "${agent.id}"; 

async function startVoiceLoop() {
  if (!window.AtlasAPI) return console.error("❌ App not running");

  console.log(\`🎙️ VOICE LOOP ACTIVE. Speaking to: \${CURRENT_AGENT_ID}\`);
  console.log("   (Say 'Stop' to end session)");

  try {
    // 1. Listen to Microphone
    const userInput = await window.AtlasAPI.listen();
    
    if (userInput.toLowerCase().includes("стоп")) {
        return console.log("🛑 Session Terminated.");
    }

    // 2. Dynamic Routing (Did user address someone else?)
    const targetId = await window.AtlasAPI.classifyIntent(userInput, CURRENT_AGENT_ID);
    
    if (targetId && targetId !== CURRENT_AGENT_ID) {
        console.log(\`🔀 Switching Agents: \${CURRENT_AGENT_ID} -> \${targetId}\`);
        CURRENT_AGENT_ID = targetId;
    }

    // 3. Send to (potentially new) Agent
    const response = await window.AtlasAPI.chat(CURRENT_AGENT_ID, userInput, true);
    console.log(\`🤖 [\${response.agentId}]: \${response.text}\`);

    // 4. Play Audio
    if (response.audioBuffer) {
        window.AtlasAPI.play(response.audioBuffer);
        
        // Wait for audio to finish (approximate duration) then listen again
        const durationMs = response.audioBuffer.duration * 1000;
        setTimeout(() => startVoiceLoop(), durationMs + 500);
    } else {
        startVoiceLoop(); // No audio, retry immediately
    }

  } catch (e) {
    console.warn("⚠️ Loop paused:", e);
    // Retry after delay
    setTimeout(() => startVoiceLoop(), 2000);
  }
}

// 👉 TO START:
// startVoiceLoop();
`;
  };

  return (
    <div className="fixed inset-0 z-[110] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-[#0a0a12] border border-green-500/50 w-full max-w-6xl h-[90vh] rounded-lg shadow-[0_0_50px_rgba(0,255,0,0.1)] flex flex-col overflow-hidden font-mono">
        
        {/* Header */}
        <div className="p-4 border-b border-green-500/30 flex justify-between items-center bg-black">
          <div className="flex items-center gap-3">
            <Terminal className="w-5 h-5 text-green-500 animate-pulse" />
            <h2 className="text-green-500 font-bold tracking-widest">NEURAL_INTERFACE // API_V1</h2>
          </div>
          <button onClick={onClose} className="text-green-500/50 hover:text-green-400">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col md:flex-row">
          
          {/* Left Panel: Agent Selection */}
          <div className="md:w-1/3 border-b md:border-b-0 md:border-r border-green-500/20 bg-[#050508] p-4 flex flex-col gap-4">
             <div className="p-3 bg-green-900/10 border-l-2 border-green-500 text-green-400 text-xs leading-relaxed">
               <p className="font-bold mb-1">SYSTEM STATUS: ONLINE</p>
               Select an active node to generate integration protocols.
             </div>

             <h3 className="text-white font-bold flex items-center gap-2 text-sm mt-2">
                <span className="text-green-500">{'>'}</span> SELECT_NODE
             </h3>

             <div className="space-y-3 overflow-y-auto pr-2 custom-scrollbar flex-1">
                {activeChars.length === 0 && (
                    <div className="text-gray-500 text-xs text-center py-4">No active agents. Enable them in settings.</div>
                )}
                {activeChars.map(char => {
                   const isSelected = selectedAgent?.id === char.id;
                   return (
                    <div 
                      key={char.id} 
                      onClick={() => setSelectedAgentId(char.id)}
                      className={`p-3 rounded border cursor-pointer transition-all duration-200 group ${
                        isSelected 
                          ? 'border-green-500 bg-green-900/20 shadow-[0_0_15px_rgba(0,255,0,0.1)]' 
                          : 'border-gray-800 bg-[#0f0f1a] hover:border-green-500/50'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                         <span className={`font-bold text-sm ${isSelected ? 'text-white' : char.color}`}>{char.name}</span>
                         {isSelected && <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <code className={`text-[10px] px-1.5 py-0.5 rounded ${isSelected ? 'bg-black text-green-400' : 'bg-black/50 text-gray-500'}`}>
                           {char.id}
                        </code>
                        <span className="text-[10px] text-gray-600 uppercase">{char.role}</span>
                      </div>
                    </div>
                   );
                })}
             </div>
          </div>

          {/* Right Panel: Snippets */}
          <div className="flex-1 bg-[#0a0a12] p-6 text-gray-300 overflow-y-auto custom-scrollbar">
             {selectedAgent ? (
                <div className="space-y-8">
                   <div className="flex items-end justify-between border-b border-gray-800 pb-4">
                      <div>
                        <h3 className={`text-xl font-bold ${selectedAgent.color}`}>{selectedAgent.name} INTEGRATION</h3>
                        <p className="text-xs text-gray-500 mt-1 flex items-center gap-2">
                            <Server className="w-3 h-3" />
                            ID: <span className="text-green-500 font-mono">{selectedAgent.id}</span>
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                         <button
                           onClick={() => handleCopy(generateFullCode(selectedAgent), 'full_code')}
                           className={`flex items-center gap-2 px-4 py-2 border rounded text-xs font-bold transition-all shadow-lg ${
                               copiedId === 'full_code' 
                               ? 'bg-green-500 text-black border-green-500' 
                               : 'bg-green-900/20 text-green-400 border-green-500/50 hover:bg-green-500 hover:text-black'
                           }`}
                         >
                           {copiedId === 'full_code' ? <Check className="w-4 h-4" /> : <Code className="w-4 h-4" />}
                           {copiedId === 'full_code' ? 'COPIED!' : 'COPY SMART VOICE LOOP'}
                         </button>
                      </div>
                   </div>

                   {/* Method 1: Chat */}
                   <div className="space-y-3">
                      <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="px-2 py-0.5 bg-purple-900/30 text-purple-400 border border-purple-500/30 rounded text-xs font-bold font-mono">.chat()</div>
                            <h4 className="text-white font-bold text-sm">Text & Audio Generation</h4>
                          </div>
                      </div>
                      
                      <div className="bg-black p-4 rounded border border-gray-800 relative group shadow-inner">
                        <pre className="text-xs text-gray-300 overflow-x-auto whitespace-pre font-mono leading-relaxed">
{`await window.AtlasAPI.chat('${selectedAgent.id}', 'Hello!', true);`}
                        </pre>
                        <button 
                            onClick={() => handleCopy(`await window.AtlasAPI.chat('${selectedAgent.id}', 'Hello', true);`, 'chat_snip')}
                            className="absolute top-3 right-3 p-1.5 rounded hover:bg-white/10 text-gray-500 hover:text-white transition-colors"
                        >
                            {copiedId === 'chat_snip' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                   </div>

                   {/* Method 2: Listen & Intent */}
                   <div className="space-y-3">
                      <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                             <div className="px-2 py-0.5 bg-red-900/30 text-red-400 border border-red-500/30 rounded text-xs font-bold font-mono">.listen()</div>
                             <h4 className="text-white font-bold text-sm">STT & Intent Routing</h4>
                          </div>
                      </div>
                      
                      <div className="bg-black p-4 rounded border border-gray-800 relative group shadow-inner">
                        <pre className="text-xs text-gray-300 overflow-x-auto whitespace-pre font-mono leading-relaxed">
{`// 1. Get user voice input
const text = await window.AtlasAPI.listen();

// 2. Check if user wants to switch agents
const target = await window.AtlasAPI.classifyIntent(text, '${selectedAgent.id}');

if (target && target !== '${selectedAgent.id}') {
   console.log("Switching to:", target);
}`}
                        </pre>
                        <button 
                            onClick={() => handleCopy(`await window.AtlasAPI.listen()`, 'listen_snip')}
                            className="absolute top-3 right-3 p-1.5 rounded hover:bg-white/10 text-gray-500 hover:text-white transition-colors"
                        >
                            {copiedId === 'listen_snip' ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                   </div>

                   {/* Object Reference */}
                   <div className="space-y-3 pt-4 border-t border-gray-800">
                      <h4 className="text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                        <Code className="w-3 h-3" /> Agent Configuration
                      </h4>
                      <div className="bg-[#0f0f1a] p-3 rounded border border-gray-800 text-[10px] text-gray-400 font-mono relative">
                        <button 
                            onClick={() => handleCopy(JSON.stringify(selectedAgent, null, 2), 'obj_snip')}
                            className="absolute top-2 right-2 p-1.5 rounded hover:bg-white/10 text-gray-500 hover:text-white transition-colors"
                        >
                            {copiedId === 'obj_snip' ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                        </button>
<pre>{JSON.stringify({
  id: selectedAgent.id,
  name: selectedAgent.name,
  role: selectedAgent.role,
  voice: selectedAgent.voice,
}, null, 2)}</pre>
                      </div>
                   </div>

                </div>
             ) : (
                <div className="h-full flex flex-col items-center justify-center text-gray-600 gap-4">
                    <MousePointerClick className="w-12 h-12 opacity-50" />
                    <p>Select an agent to view protocol details.</p>
                </div>
             )}
          </div>

        </div>
        
        {/* Footer */}
        <div className="p-2 border-t border-green-500/20 bg-[#050508] text-[10px] text-center text-gray-600 font-mono">
           SECURE CONNECTION ESTABLISHED // PORT 443 // SESSION_ID: {Date.now().toString(36).toUpperCase()}
        </div>

      </div>
    </div>
  );
};

export default ApiConsole;
