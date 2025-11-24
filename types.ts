
export type TaskStatus = 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'BLOCKED' | 'WAITING_APPROVAL' | 'CORRECTED';

export type AgentRole = 'ORCHESTRATOR' | 'EXECUTOR' | 'INTERFACE' | 'USER' | 'VISUALIZER' | 'ASSISTANT';

export interface AgentCard {
  id: string;
  name: string;
  role: AgentRole;
  capabilities: string[]; // e.g., 'code_execution', 'file_system'
  inputSchema?: any;
}

export interface Task {
  id: string; // UUID
  label: string; // Short title
  phase?: string; // Grouping identifier (e.g., "Phase 1")
  description: string; // Detailed instruction
  status: TaskStatus;
  type: 'COMPOUND' | 'PRIMITIVE';
  initiator: 'ATLAS' | 'USER';
  dependencies: string[]; // IDs of parent tasks
  output?: string;
  logs: string[]; // Stream of "thought"
  timestamp: number;
}

export interface GraphNodeData {
  label: string;
  description: string;
  status: TaskStatus;
  initiator: 'ATLAS' | 'USER';
  onCorrect: (id: string) => void;
  onRedo: (id: string) => void;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  agent: string;
  content: string;
  type: 'INFO' | 'SUCCESS' | 'ERROR' | 'THOUGHT' | 'USER';
}

export enum VoiceName {
  Puck = 'Puck',
  Charon = 'Charon',
  Kore = 'Kore',
  Fenrir = 'Fenrir',
  Aoede = 'Aoede',
  Algieba = 'Algieba',
  Zephyr = 'Zephyr'
}

export interface Character {
  id: string;
  name: string;
  role: string;
  description: string;
  color: string;
  borderColor: string;
  bgGradient: string;
  voice: VoiceName;
  avatar: string;
  enabled: boolean;
  systemInstruction: string;
  capabilities?: string[]; // Added for Agent Discovery Spec 2.2
}

export interface AgentResponse {
  agentId: string;
  text: string;
  audioBuffer?: AudioBuffer;
}

export interface Attachment {
  mimeType: string;
  data: string; // Base64
  name: string;
}

declare global {
  interface Window {
    AtlasAPI: any;
    webkitAudioContext: typeof AudioContext;
  }
}
