
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Terminal, Send, Activity, Shield, Command, Play, Pause, Save, RotateCcw, AlertTriangle, Network, Paperclip, Mic, X, Volume2, VolumeX, ShieldAlert } from 'lucide-react';
import TaskGraph from './components/TaskGraph';
import { generatePlan, executeTask, generateCorrection, transcribeAudio, generateCharacterSpeech, playAudioBuffer } from './services/geminiService';
import { Task, LogEntry, TaskStatus, Attachment, VoiceName } from './types';
import { CHARACTERS } from './constants';
import AgentNetwork from './components/AgentNetwork';

// Initial System State - A2A Boot Sequence
const INITIAL_LOGS: LogEntry[] = [
  { id: '1', timestamp: new Date().toLocaleTimeString(), agent: 'SYSTEM', content: 'Agent2Agent Protocol v2.0 Initialized', type: 'INFO' },
  { id: '2', timestamp: new Date().toLocaleTimeString(), agent: 'ATLAS', content: 'Orchestrator standing by. A2A Bus ready.', type: 'INFO' },
  { id: '3', timestamp: new Date().toLocaleTimeString(), agent: 'TANYA', content: 'Executor Runtime Environment connected.', type: 'INFO' },
  { id: '4', timestamp: new Date().toLocaleTimeString(), agent: 'GRISHA', content: 'Visualizer (React Flow) connected.', type: 'INFO' }
];

export default function App() {
  const [input, setInput] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>(INITIAL_LOGS);
  
  // System State
  const [isProcessing, setIsProcessing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(false); // TTS Toggle
  const [showNetwork, setShowNetwork] = useState(false); // Network Topology Toggle
  
  // Multimodality & Inputs
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Correction Mode State (HITL)
  const [correctingTaskId, setCorrectingTaskId] = useState<string | null>(null);
  const [correctionInput, setCorrectionInput] = useState('');
  
  // Security Gate State (Spec 10.4)
  const [pendingApprovalTask, setPendingApprovalTask] = useState<Task | null>(null);

  const logsEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll logs (Streaming effect)
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // --- TTS Handling ---
  const speakLog = useCallback(async (agentName: string, text: string) => {
    if (!isVoiceEnabled) return;
    
    // Find voice config for agent
    const agent = CHARACTERS.find(c => c.name === agentName);
    const voice = agent?.voice || VoiceName.Puck;
    
    // Don't speak overly long code blocks, just summaries
    const speakableText = text.length > 200 ? text.substring(0, 200) + "..." : text;

    try {
        const audioBuffer = await generateCharacterSpeech(speakableText, voice);
        playAudioBuffer(audioBuffer);
    } catch (e) {
        console.warn("TTS failed", e);
    }
  }, [isVoiceEnabled]);

  const addLog = useCallback((agent: string, content: string, type: LogEntry['type'] = 'INFO') => {
    setLogs(prev => [...prev, {
      id: Date.now().toString() + Math.random(),
      timestamp: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      agent,
      content,
      type
    }]);

    // Speak important updates
    if (type === 'SUCCESS' || type === 'ERROR' || (type === 'INFO' && agent === 'ATLAS')) {
        speakLog(agent, content);
    }
  }, [speakLog]);

  // Update the LAST log entry (for streaming)
  const streamLogUpdate = useCallback((token: string) => {
    setLogs(prev => {
        const last = prev[prev.length - 1];
        if (last && last.agent === 'TANYA' && last.type === 'INFO') {
            return [
                ...prev.slice(0, -1),
                { ...last, content: last.content + token }
            ];
        } else {
            // Start new log if last wasn't Tanya thinking
            return [...prev, {
                id: Date.now().toString() + Math.random(),
                timestamp: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
                agent: 'TANYA',
                content: token,
                type: 'INFO'
            }];
        }
    });
  }, []);

  // --- Core Loop: Task Processor (Agentic Loop) ---
  useEffect(() => {
    let active = true;

    const processQueue = async () => {
      if (!active || isProcessing || isPaused || pendingApprovalTask) return;

      // Find next PENDING task whose dependencies are SUCCESS
      // Priority 0: Tasks initiated by USER (Human Supremacy)
      // Priority 1: ATLAS tasks
      const pendingTasks = tasks.filter(t => t.status === 'PENDING' || t.status === 'WAITING_APPROVAL');
      
      let nextTask = pendingTasks.find(t => t.initiator === 'USER'); // High Priority
      
      if (!nextTask) {
          // Standard Priority: Check dependencies
          nextTask = pendingTasks.find(t => {
            const deps = t.dependencies || [];
            const parents = tasks.filter(p => deps.includes(p.id));
            return parents.every(p => p.status === 'SUCCESS' || p.status === 'CORRECTED');
          });
      }

      if (nextTask) {
        // If task was marked waiting for approval and it hasn't been approved yet, skip
        if (nextTask.status === 'WAITING_APPROVAL') return;

        setIsProcessing(true);
        
        // 1. Update status to RUNNING (Blue Pulse)
        setTasks(prev => prev.map(t => t.id === nextTask!.id ? { ...t, status: 'RUNNING' } : t));
        
        // Start a fresh log entry for the stream
        const startMsg = `> Initializing Task: ${nextTask.label}...\n`;
        addLog('TANYA', startMsg, 'INFO');
        
        try {
          // 2. Execute via Tanya with Streaming
          const result = await executeTask(nextTask, (token) => {
             if (!active) return;
             streamLogUpdate(token);
          });

          // 3. Complete
          setTasks(prev => prev.map(t => t.id === nextTask!.id ? { ...t, status: 'SUCCESS', output: result } : t));
          addLog('SYSTEM', `Task ${nextTask.id.substring(0,4)} Completed.`, 'SUCCESS');
          
        } catch (e: any) {
          if (e.message === "SECURITY_APPROVAL_REQUIRED") {
              // Handle Security Gate Catch
              setPendingApprovalTask(nextTask);
              setTasks(prev => prev.map(t => t.id === nextTask!.id ? { ...t, status: 'WAITING_APPROVAL' } : t));
              setIsPaused(true); // Halt system
          } else {
              setTasks(prev => prev.map(t => t.id === nextTask!.id ? { ...t, status: 'FAILED' } : t));
              addLog('TANYA', `Execution Failed: ${e}`, 'ERROR');
              addLog('ATLAS', `Triggering Self-Healing protocols...`, 'THOUGHT');
          }
        } finally {
          setIsProcessing(false);
        }
      }
    };

    const interval = setInterval(processQueue, 1000); // Check queue every second
    return () => { active = false; clearInterval(interval); };
  }, [tasks, isProcessing, isPaused, pendingApprovalTask, addLog, streamLogUpdate]);


  // --- Command Handlers ---

  const handleCommand = async () => {
    if (!input.trim() && !attachment) return;
    
    const cmd = input;
    const currentAttachment = attachment;
    
    setInput('');
    setAttachment(null);
    addLog('USER', cmd + (currentAttachment ? ` [Attachment: ${currentAttachment.name}]` : ''), 'USER');

    // Simple routing: if no tasks, assume planning request.
    addLog('ATLAS', 'Decomposing User Goal into HTN Plan...', 'THOUGHT');
    
    try {
      const newPlan = await generatePlan(cmd, currentAttachment || undefined);
      
      if (tasks.length > 0) {
        // Append to existing
        setTasks(prev => [...prev, ...newPlan]);
        addLog('ATLAS', `Appended ${newPlan.length} tasks to graph via A2A.`, 'INFO');
      } else {
        setTasks(newPlan);
        addLog('ATLAS', `HTN Plan generated: ${newPlan.length} nodes.`, 'SUCCESS');
      }

    } catch (e) {
      addLog('SYSTEM', `Planning Error: ${e}`, 'ERROR');
    }
  };

  // --- STT: Recording Logic ---
  const toggleRecording = async () => {
    if (isRecording) {
        // Stop
        mediaRecorderRef.current?.stop();
        setIsRecording(false);
    } else {
        // Start
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            const chunks: BlobPart[] = [];

            mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
            mediaRecorder.onstop = async () => {
                const blob = new Blob(chunks, { type: 'audio/webm' });
                // Convert to Base64
                const reader = new FileReader();
                reader.onloadend = async () => {
                    const base64 = (reader.result as string).split(',')[1];
                    addLog('SYSTEM', 'Transcribing Audio with Gemini 2.5...', 'INFO');
                    try {
                        const text = await transcribeAudio(base64);
                        setInput(prev => prev + " " + text);
                    } catch (e) {
                        addLog('SYSTEM', 'Transcription Failed', 'ERROR');
                    }
                };
                reader.readAsDataURL(blob);
            };

            mediaRecorder.start();
            mediaRecorderRef.current = mediaRecorder;
            setIsRecording(true);
        } catch (e) {
            console.error(e);
            alert("Microphone access denied or error.");
        }
    }
  };

  // --- File Handling ---
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onloadend = () => {
            setAttachment({
                mimeType: file.type,
                data: (reader.result as string).split(',')[1],
                name: file.name
            });
        };
        reader.readAsDataURL(file);
    }
  };

  // --- HITL & Graph Interaction Handlers (Section 10.3.2) ---

  const handleCorrectionRequest = useCallback((taskId: string) => {
    setIsPaused(true); // Stop execution immediately (PAUSE Signal)
    setCorrectingTaskId(taskId);
    setCorrectionInput('');
    addLog('SYSTEM', `PAUSED for Human Intervention on Task ${taskId}`, 'ERROR');
  }, [addLog]);

  const submitCorrection = async () => {
    if (!correctingTaskId || !correctionInput.trim()) return;

    const originalTask = tasks.find(t => t.id === correctingTaskId);
    if (!originalTask) return;

    addLog('USER', `Correction Directive: ${correctionInput}`, 'USER');
    
    try {
        const correctedTask = await generateCorrection(originalTask, correctionInput);
        
        setTasks(prev => {
            // Mark old as CORRECTED (inactive, purple)
            const updated = prev.map(t => {
                if (t.id === correctingTaskId) return { ...t, status: 'CORRECTED' as TaskStatus };
                return t;
            });
            return [...updated, correctedTask];
        });

        addLog('ATLAS', 'Plan patched via User Override (Human Supremacy Rule).', 'SUCCESS');
        setCorrectingTaskId(null);
        setIsPaused(false); // Resume

    } catch (e) {
        addLog('SYSTEM', 'Correction failed.', 'ERROR');
    }
  };

  const handleRedo = useCallback((taskId: string) => {
      addLog('USER', `Requesting REDO for Task ${taskId}`, 'USER');
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: 'PENDING' } : t));
  }, [addLog]);

  // Graph Replanning: User draws a line
  const handleTaskConnect = useCallback((source: string, target: string) => {
    setTasks(prev => prev.map(t => {
        if (t.id === target) {
            const deps = t.dependencies || [];
            if (!deps.includes(source)) {
                return { ...t, dependencies: [...deps, source] };
            }
        }
        return t;
    }));
    addLog('USER', `Manual Dependency Added: ${source.substring(0,4)} -> ${target.substring(0,4)}`, 'USER');
  }, [addLog]);

  // Graph Replanning: User deletes a line
  const handleEdgeDelete = useCallback((edgeId: string) => {
    // Edge ID format "eSOURCE-TARGET"
    const [_, source, target] = edgeId.match(/e(.+)-(.+)/) || [];
    if (source && target) {
        setTasks(prev => prev.map(t => {
            if (t.id === target) {
                return { ...t, dependencies: t.dependencies?.filter(d => d !== source) || [] };
            }
            return t;
        }));
        addLog('USER', `Manual Dependency Removed: ${source.substring(0,4)} -> ${target.substring(0,4)}`, 'USER');
    }
  }, [addLog]);
  
  // Security Approval Handler
  const handleApproveTask = () => {
      if (!pendingApprovalTask) return;
      setTasks(prev => prev.map(t => t.id === pendingApprovalTask.id ? { ...t, status: 'PENDING' } : t)); // Reset to PENDING so loop picks it up
      setPendingApprovalTask(null);
      setIsPaused(false);
      addLog('USER', 'Operation Approved by Human Operator.', 'SUCCESS');
  };

  const handleDenyTask = () => {
      if (!pendingApprovalTask) return;
      setTasks(prev => prev.map(t => t.id === pendingApprovalTask.id ? { ...t, status: 'FAILED' } : t));
      setPendingApprovalTask(null);
      setIsPaused(false);
      addLog('USER', 'Operation Denied. Execution Halted.', 'ERROR');
  };

  return (
    <div className="flex flex-col h-screen bg-[#050508] text-gray-300 font-sans selection:bg-cyan-500/30 overflow-hidden">
      
      <AgentNetwork 
        isOpen={showNetwork} 
        onClose={() => setShowNetwork(false)} 
        characters={CHARACTERS} 
      />

      {/* 1. Top Bar: Silent Intelligence Status */}
      <header className="h-10 border-b border-gray-800 bg-[#0a0a12] flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-3">
           <Shield className="w-4 h-4 text-cyan-500" />
           <h1 className="font-mono font-bold tracking-widest text-xs text-gray-400">
             ATLAS <span className="text-cyan-500">v2.0</span> // SILENT_INTEL
           </h1>
        </div>
        
        <div className="flex items-center gap-6">
            <button 
                onClick={() => setShowNetwork(true)}
                className="flex items-center gap-2 text-[10px] font-mono text-gray-600 hover:text-cyan-400 transition-colors"
                title="View Network Topology"
            >
                <Network size={12} /> TOPOLOGY
            </button>

            <button 
                onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
                className={`flex items-center gap-2 text-[10px] font-mono hover:text-white transition-colors ${isVoiceEnabled ? 'text-green-500' : 'text-gray-600'}`}
                title="Toggle Text-to-Speech Output"
            >
                {isVoiceEnabled ? <Volume2 size={12} /> : <VolumeX size={12} />}
                {isVoiceEnabled ? 'VOICE: ON' : 'VOICE: OFF'}
            </button>

            <div className="flex items-center gap-2 text-[10px] font-mono">
                <Activity size={12} className={isProcessing ? "text-cyan-500 animate-pulse" : "text-gray-600"} />
                {isProcessing ? 'A2A BUS ACTIVE' : 'A2A IDLE'}
            </div>
            
            {isPaused && (
                <div className="flex items-center gap-2 text-[10px] font-mono text-yellow-500 border border-yellow-900 bg-yellow-900/20 px-2 py-0.5 rounded animate-pulse">
                    <AlertTriangle size={12} /> HITL ACTIVE
                </div>
            )}

            <button 
                onClick={() => setIsPaused(!isPaused)}
                className={`p-1 rounded border ${isPaused ? 'border-green-500 text-green-500' : 'border-gray-700 text-gray-400'}`}
                title={isPaused ? "Resume" : "Pause Execution"}
            >
                {isPaused ? <Play size={12} /> : <Pause size={12} />}
            </button>
        </div>
      </header>

      {/* 2. Main Workspace: "Agentic IDE" Layout */}
      <main className="flex-1 flex overflow-hidden">
        
        {/* Left: Log Stream (Thinking Process) */}
        <div className="w-[450px] bg-[#020205] border-r border-gray-800 flex flex-col">
            <div className="p-2 border-b border-gray-800 bg-[#0a0a12] flex justify-between items-center">
                <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-gray-500">
                    <Terminal size={10} /> STREAM_LOGS
                </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs custom-scrollbar">
                {logs.map((log) => (
                    <div key={log.id} className="animate-in fade-in duration-300 flex gap-3 group">
                        <span className="text-[10px] text-gray-700 min-w-[50px] pt-1">{log.timestamp}</span>
                        <div className="flex-1">
                             <div className={`font-bold tracking-wider mb-0.5 text-[10px] ${
                                log.agent === 'ATLAS' ? 'text-cyan-500' :
                                log.agent === 'TANYA' ? 'text-purple-500' :
                                log.agent === 'USER' ? 'text-white' :
                                log.agent === 'GRISHA' ? 'text-yellow-500' : 'text-gray-500'
                            }`}>
                                {log.agent}
                            </div>
                            <div className={`break-words whitespace-pre-wrap leading-relaxed ${
                                 log.type === 'ERROR' ? 'text-red-400' :
                                 log.type === 'SUCCESS' ? 'text-green-400' :
                                 log.type === 'USER' ? 'text-white bg-white/5 p-2 rounded border-l-2 border-white' :
                                 log.type === 'THOUGHT' ? 'text-gray-500 italic' :
                                 'text-gray-300'
                            }`}>
                                {log.content}
                            </div>
                        </div>
                    </div>
                ))}
                <div ref={logsEndRef} />
            </div>
        </div>

        {/* Right: Grisha (Visualizer) - React Flow */}
        <div className="flex-1 flex flex-col relative bg-[#0a0a10]">
             
             {/* Graph Area */}
             <div className="flex-1 relative">
                 <TaskGraph 
                    tasks={tasks}
                    onCorrect={handleCorrectionRequest}
                    onRedo={handleRedo}
                    onConnectTask={handleTaskConnect}
                    onDeleteEdge={handleEdgeDelete}
                 />
                 
                 {/* Empty State / Watermark */}
                 {tasks.length === 0 && (
                     <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
                         <div className="text-center">
                             <Network size={64} className="mx-auto mb-4 text-cyan-500" />
                             <h2 className="font-mono text-xl tracking-widest text-cyan-500">AWAITING DIRECTIVE</h2>
                         </div>
                     </div>
                 )}

                 {/* HITL: Correction Modal */}
                 {correctingTaskId && (
                    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
                        <div className="bg-[#111] border border-purple-500 w-[600px] rounded-lg shadow-[0_0_50px_rgba(168,85,247,0.2)] p-6 animate-in zoom-in-95 duration-200">
                            <div className="flex justify-between items-center mb-4 border-b border-purple-900/50 pb-4">
                                <h3 className="text-purple-400 font-mono font-bold flex items-center gap-2">
                                    <AlertTriangle size={18} /> MANUAL INTERVENTION (HUMAN SUPREMACY)
                                </h3>
                                <button onClick={() => { setCorrectingTaskId(null); setIsPaused(false); }} className="text-gray-500 hover:text-white"><RotateCcw size={16}/></button>
                            </div>
                            
                            <div className="mb-4 p-3 bg-gray-900 rounded border border-gray-800">
                                <span className="text-xs text-gray-500 block mb-1">TARGET TASK</span>
                                <div className="font-mono text-sm text-white">{tasks.find(t => t.id === correctingTaskId)?.description}</div>
                            </div>
                            
                            <label className="text-xs text-gray-500 block mb-2">CORRECTIVE INSTRUCTION</label>
                            <textarea
                                value={correctionInput}
                                onChange={(e) => setCorrectionInput(e.target.value)}
                                className="w-full h-32 bg-black border border-gray-700 rounded p-3 text-sm font-mono text-white focus:border-purple-500 outline-none mb-4 focus:shadow-[0_0_15px_rgba(168,85,247,0.3)] transition-shadow"
                                placeholder="Enter specific instructions to override the agent's logic..."
                                autoFocus
                            />
                            
                            <div className="flex justify-end gap-2">
                                <button 
                                    onClick={() => { setCorrectingTaskId(null); setIsPaused(false); }}
                                    className="px-4 py-2 rounded border border-gray-700 hover:bg-white/5 text-xs font-bold transition-colors"
                                >
                                    CANCEL
                                </button>
                                <button 
                                    onClick={submitCorrection}
                                    className="px-4 py-2 rounded bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg transition-all"
                                >
                                    <Save size={14} /> PATCH PLAN
                                </button>
                            </div>
                        </div>
                    </div>
                 )}

                 {/* HITL: Security Gate Modal (Spec 10.4) */}
                 {pendingApprovalTask && (
                     <div className="absolute inset-0 bg-red-950/80 backdrop-blur-sm flex items-center justify-center z-50">
                        <div className="bg-[#1a0a0a] border border-red-600 w-[500px] rounded-lg shadow-[0_0_50px_rgba(220,38,38,0.4)] p-6 animate-in zoom-in-95 duration-200">
                             <div className="flex justify-between items-center mb-4 border-b border-red-900 pb-4">
                                <h3 className="text-red-500 font-mono font-bold flex items-center gap-2">
                                    <ShieldAlert size={18} /> SECURITY GATE ACTIVATED
                                </h3>
                            </div>
                            
                            <div className="p-4 bg-red-900/20 border border-red-900/50 rounded mb-4">
                                <p className="text-red-200 text-sm font-mono text-center">
                                    CRITICAL OPERATION DETECTED
                                </p>
                            </div>

                            <div className="mb-6">
                                <p className="text-xs text-gray-500 mb-2 font-mono">TASK DESCRIPTION:</p>
                                <div className="p-3 bg-black border border-red-900 rounded font-mono text-sm text-red-100">
                                    {pendingApprovalTask.description}
                                </div>
                            </div>

                            <div className="flex gap-3">
                                <button 
                                    onClick={handleDenyTask}
                                    className="flex-1 py-3 bg-gray-900 hover:bg-gray-800 text-white font-mono text-xs border border-gray-700 rounded transition-colors"
                                >
                                    DENY / HALT
                                </button>
                                <button 
                                    onClick={handleApproveTask}
                                    className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-mono text-xs font-bold rounded shadow-[0_0_15px_rgba(220,38,38,0.4)] transition-colors"
                                >
                                    AUTHORIZE
                                </button>
                            </div>
                        </div>
                     </div>
                 )}
             </div>

             {/* Command Input Area (Bottom) */}
             <div className="h-16 border-t border-gray-800 bg-[#050508] p-3 flex items-center gap-3">
                 
                 {/* Attachments */}
                 <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    onChange={handleFileSelect}
                    accept="image/*,text/*"
                 />
                 <button 
                    onClick={() => fileInputRef.current?.click()}
                    className={`p-2 rounded transition-colors relative ${attachment ? 'bg-cyan-900/30 text-cyan-400' : 'text-gray-500 hover:text-cyan-500 hover:bg-cyan-900/20'}`}
                    title="Upload Context (Image/File)"
                 >
                    <Paperclip size={18} />
                    {attachment && <span className="absolute top-1 right-1 w-2 h-2 bg-cyan-500 rounded-full animate-pulse"></span>}
                 </button>
                 
                 {attachment && (
                    <div className="flex items-center gap-2 bg-gray-900 px-3 py-1 rounded-full border border-gray-700">
                        <span className="text-xs text-cyan-400 truncate max-w-[100px]">{attachment.name}</span>
                        <button onClick={() => setAttachment(null)} className="text-gray-500 hover:text-white"><X size={12}/></button>
                    </div>
                 )}

                 <div className="flex items-center justify-center w-8 text-cyan-500">
                    <Command size={18} />
                 </div>
                 
                 <div className="flex-1 relative h-full flex items-center">
                    <input 
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleCommand()}
                        className="w-full h-full bg-transparent border-none outline-none font-mono text-sm text-white placeholder-gray-700"
                        placeholder={isRecording ? "Listening..." : "Input Directive / Goal (e.g. 'Build a Login Page')..."}
                        disabled={isRecording}
                    />
                 </div>

                 {/* Mic Button (STT) */}
                 <button
                    onClick={toggleRecording}
                    className={`p-2 rounded-full transition-all duration-300 ${
                        isRecording 
                        ? 'bg-red-500/20 text-red-500 animate-pulse border border-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]' 
                        : 'text-gray-500 hover:text-white hover:bg-gray-800'
                    }`}
                    title="Voice Input (Gemini STT)"
                 >
                    <Mic size={18} />
                 </button>

                 <button 
                    onClick={handleCommand}
                    disabled={!input.trim() && !attachment}
                    className="p-2 px-4 bg-cyan-900/20 hover:bg-cyan-900/40 text-cyan-500 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed border border-cyan-900/50"
                 >
                    <Send size={18} />
                 </button>
             </div>

        </div>

      </main>
    </div>
  );
}
