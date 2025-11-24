
import { GoogleGenAI, Modality } from "@google/genai";
import { Task, TaskStatus, Character, VoiceName, Attachment } from '../types';

const apiKey = import.meta.env.VITE_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

// --- RATE LIMITING (Token Bucket Algorithm - Spec 10.2.1) ---
class TokenBucket {
    private tokens: number;
    private maxTokens: number;
    private fillRate: number; // tokens per ms
    private lastRefill: number;

    constructor(maxTokens: number, refillPerSecond: number) {
        this.tokens = maxTokens;
        this.maxTokens = maxTokens;
        this.fillRate = refillPerSecond / 1000;
        this.lastRefill = Date.now();
    }

    async consume(cost: number = 1): Promise<void> {
        this.refill();
        if (this.tokens < cost) {
            const needed = cost - this.tokens;
            const waitTime = needed / this.fillRate;
            console.warn(`[RateLimit] Throttling for ${waitTime.toFixed(0)}ms`);
            await new Promise(r => setTimeout(r, waitTime));
            this.refill();
        }
        this.tokens -= cost;
    }

    private refill() {
        const now = Date.now();
        const elapsed = now - this.lastRefill;
        this.tokens = Math.min(this.maxTokens, this.tokens + elapsed * this.fillRate);
        this.lastRefill = now;
    }
}

// Limit to ~15 RPM for safety on free tier, or burst up to 5
const rateLimiter = new TokenBucket(5, 15/60); 

// --- SECURITY & SANDBOXING (Spec Section 10.4) ---
const RESTRICTED_COMMANDS = ['rm -rf', 'sudo', 'format', 'mkfs', ':(){ :|:& };:', 'dd if=/dev/zero'];

const securityScan = (planOrAction: string): boolean => {
    return RESTRICTED_COMMANDS.some(cmd => planOrAction.includes(cmd));
};

// --- BRIDGE COMMUNICATION ---
const BRIDGE_URL = 'http://localhost:3001';

async function checkBridgeHealth(): Promise<boolean> {
    try {
        const res = await fetch(`${BRIDGE_URL}/health`);
        return res.ok;
    } catch (e) {
        return false;
    }
}

async function callBridgeExec(command: string): Promise<string> {
    try {
        const res = await fetch(`${BRIDGE_URL}/execute`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ command })
        });
        const data = await res.json();
        return data.output || (data.success ? "Success" : "Unknown Error");
    } catch (e) {
        return `Bridge Error: ${e}`;
    }
}

async function callBridgeWrite(filePath: string, content: string): Promise<string> {
    try {
        const res = await fetch(`${BRIDGE_URL}/write`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ filePath, content })
        });
        const data = await res.json();
        return data.success ? `File written: ${filePath}` : `Write Failed: ${data.error}`;
    } catch (e) {
        return `Bridge Write Error: ${e}`;
    }
}


// --- ATLAS: ORCHESTRATOR (HTN Planning) ---

export const generatePlan = async (userGoal: string, attachment?: Attachment): Promise<Task[]> => {
  if (!ai) throw new Error("API Key missing");

  await rateLimiter.consume();

  // Advanced Prompt for Section 10.3.1 (Phased Planning & Clustering)
  const textPart = {
    text: `
    You are ATLAS (v2.0), the Strategic Orchestrator.
    GOAL: "${userGoal}"
    
    Construct a Hierarchical Task Network (HTN).
    
    STRATEGY:
    1. Break the goal into logical PHASES (e.g., "Phase 1: Setup", "Phase 2: Core Logic", "Phase 3: Finalization").
    2. Create a chain of dependencies.
    3. MANDATORY: Assign a "phase" field to every task.
    
    OUTPUT SCHEMA (JSON Array):
    [
        {
          "id": "uuid-v4",
          "phase": "Phase 1: Environment Setup",
          "label": "Install Dependencies",
          "description": "Precise technical instruction for TANYA.",
          "type": "PRIMITIVE", 
          "dependencies": ["parent-id-if-any"]
        }
    ]
    
    Constraints:
    - Maximum 12 nodes.
    - Group related tasks into the same "phase".
    - JSON ONLY. No markdown blocks.
  `};

  const parts: any[] = [textPart];
  
  if (attachment) {
    parts.unshift({
        inlineData: {
            mimeType: attachment.mimeType,
            data: attachment.data
        }
    });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts },
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text || "[]";
    let rawTasks = [];
    try {
        rawTasks = JSON.parse(text);
    } catch(e) {
        console.error("Failed to parse plan JSON", text);
        throw new Error("Invalid Plan Format");
    }

    return rawTasks.map((t: any) => ({
      ...t,
      status: 'PENDING',
      initiator: 'ATLAS',
      logs: [],
      timestamp: Date.now()
    }));

  } catch (e) {
    console.error("Atlas Planning Failed", e);
    return [{
      id: `fallback-${Date.now()}`,
      phase: 'Emergency Recovery',
      label: 'Planning Failure',
      description: 'Atlas failed to decompose the goal. Manual intervention required.',
      status: 'FAILED',
      type: 'PRIMITIVE',
      initiator: 'ATLAS',
      dependencies: [],
      logs: ['[ERROR] Planning heuristic failure.'],
      timestamp: Date.now()
    }];
  }
};

// --- TANYA: EXECUTOR (Tactical with TAP & Security Gates) ---

export const executeTask = async (task: Task, onToken: (token: string) => void): Promise<string> => {
  if (!ai) return "Error: No API Key";

  // 1. Security Sandbox Check (Spec 10.4)
  if (securityScan(task.description)) {
      const warning = `\n[SECURITY GATE] CRITICAL OPERATION DETECTED: "${task.description}"\n[SYSTEM] Execution PAUSED. Waiting for Human Approval (HITL)...`;
      onToken(warning);
      throw new Error("SECURITY_APPROVAL_REQUIRED");
  }

  await rateLimiter.consume();

  // 2. Check Bridge Connectivity
  const bridgeActive = await checkBridgeHealth();
  if (bridgeActive) {
      onToken(`[BRIDGE] Connected to Local Host (MacOS). Executing natively...\n`);
  } else {
      onToken(`[BRIDGE] Connection Failed. Falling back to Browser Simulation.\n`);
  }

  // 3. Prepare Prompt
  const prompt = `
    You are TANYA, the Executor Agent.
    CONTEXT: ${bridgeActive ? "REAL_ENV: You are connected to a MacOS terminal via Bridge." : "SIMULATION: You are in a browser sandbox."}
    TASK: ${task.label}
    INSTRUCTION: "${task.description}"
    
    If REAL_ENV:
    - You must output JSON commands for the bridge.
    - To run shell: {"cmd": "execute", "command": "echo hello"}
    - To write file: {"cmd": "write", "filePath": "test.txt", "content": "hello"}
    - Do NOT output markdown or explanation, JUST the JSON command block.

    If SIMULATION:
    - Simulate the output logs.
    
    Stream your thought process first, then the command.
  `;

  try {
    const result = await ai.models.generateContentStream({
      model: "gemini-2.5-flash",
      contents: prompt,
    });
    
    let fullText = "";
    let commandBlock = "";
    let inCommandBlock = false;

    for await (const chunk of result) {
        const text = chunk.text || "";
        fullText += text;
        onToken(text);

        // Simple parsing logic to find JSON commands in the stream
        if (text.includes('{')) inCommandBlock = true;
        if (inCommandBlock) commandBlock += text;
    }

    // Try to execute command on Bridge if active
    if (bridgeActive && commandBlock.includes('{')) {
        try {
            // Extract JSON from potential noise
            const jsonMatch = fullText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const cmdObj = JSON.parse(jsonMatch[0]);
                onToken(`\n[BRIDGE] >>> Executing Payload: ${cmdObj.cmd}\n`);
                
                let output = "";
                if (cmdObj.cmd === 'execute') {
                    output = await callBridgeExec(cmdObj.command);
                } else if (cmdObj.cmd === 'write') {
                    output = await callBridgeWrite(cmdObj.filePath, cmdObj.content);
                }
                
                onToken(`\n[BRIDGE] <<< Output:\n${output}\n`);
                return fullText + "\n[REAL EXECUTION OUTPUT]: " + output;
            }
        } catch (e) {
            onToken(`\n[BRIDGE ERROR] Failed to parse/exec command: ${e}\n`);
        }
    }
    
    return fullText;

  } catch (e: any) {
    if (e.message === "SECURITY_APPROVAL_REQUIRED") throw e;
    onToken(`\n[SYSTEM ERROR]: ${e}`);
    throw e;
  }
};

// --- ATLAS: CORRECTION (Self-Healing/HITL) ---

export const generateCorrection = async (originalTask: Task, userFeedback: string): Promise<Task> => {
    if (!ai) throw new Error("API Key missing");

    await rateLimiter.consume();

    const prompt = `
      You are ATLAS. A human user has intervened in a task via the "Human Supremacy Rule".
      
      Original Task: "${originalTask.description}"
      User Directive: "${userFeedback}"
      
      Generate a SINGLE new task object that corrects the mistake or implements the user's directive.
      Keep the same PHASE as the original task.
      The output must be a JSON object (Task schema).
    `;

    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
        config: { responseMimeType: "application/json" }
    });

    const newTask = JSON.parse(response.text || "{}");
    return {
        ...newTask,
        id: `correct-${Date.now()}`,
        status: 'PENDING',
        phase: originalTask.phase,
        initiator: 'USER', // Human Supremacy Rule
        type: 'PRIMITIVE',
        dependencies: originalTask.dependencies, 
        timestamp: Date.now(),
        logs: []
    };
};

// --- STT: SPEECH TO TEXT ---

export const transcribeAudio = async (base64Audio: string, mimeType: string = 'audio/webm'): Promise<string> => {
    if (!ai) throw new Error("API Key missing");
    await rateLimiter.consume();
    const prompt = "Transcribe the speech in this audio exactly as it is spoken.";
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: {
                parts: [
                    { inlineData: { mimeType, data: base64Audio } },
                    { text: prompt }
                ]
            }
        });
        return response.text?.trim() || "";
    } catch (e) {
        console.error("STT Failed", e);
        throw new Error("Speech transcription failed");
    }
};

// --- AGENT INTERACTION ---

export const generateAgentResponse = async (agent: Character, message: string): Promise<string> => {
    if (!ai) throw new Error("API Key missing");
    await rateLimiter.consume();
    const prompt = `
      You are ${agent.name} (${agent.role}).
      System Instruction: ${agent.systemInstruction}
      User Message: "${message}"
      Respond naturally as your character.
    `;
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      return response.text || "...";
    } catch (e) {
      console.error("Agent Response Failed", e);
      return "I am currently offline.";
    }
};

// --- AUDIO UTILS & TTS ---

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export const generateCharacterSpeech = async (text: string, voice: string): Promise<AudioBuffer> => {
    if (!ai) throw new Error("API Key missing");
    await rateLimiter.consume();
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: { parts: [{ text }] },
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: voice || 'Puck' },
                    },
                },
            },
        });
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) throw new Error("No audio data returned from Gemini TTS");
        const audioContext = new (window.AudioContext || window.webkitAudioContext)({sampleRate: 24000});
        return await decodeAudioData(decode(base64Audio), audioContext, 24000, 1);
    } catch (e) {
        console.error("TTS Generation Failed", e);
        throw e;
    }
};

export const playAudioBuffer = (buffer: AudioBuffer) => {
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start();
};

export const determineTargetCharacter = async (
    text: string, 
    currentAgentId: string, 
    agents: Character[]
): Promise<string | null> => {
    if (!ai) return currentAgentId;
    await rateLimiter.consume();
    const agentContext = agents.map(a => `${a.name} (ID: ${a.id}): ${a.role}`).join('\n');
    const prompt = `ROUTING TASK\nCurrent Agent: ${currentAgentId}\nUser Message: "${text}"\nAvailable Agents:\n${agentContext}\nReturn Target Agent ID ONLY.`;
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
        });
        const target = response.text?.trim() || currentAgentId;
        return agents.find(a => a.id === target) ? target : currentAgentId;
    } catch (e) {
        return currentAgentId;
    }
};
