import { Character, AgentResponse } from '../types';
import { generateAgentResponse, generateCharacterSpeech, determineTargetCharacter } from './geminiService';

/**
 * Initializes the Global Atlas API on the window object.
 * This allows external scripts or the browser console to interact with the agents.
 */
export const initializeApiBridge = (
    characters: Character[], 
    handlers: { 
        injectTask?: (desc: string) => Promise<void>, 
        getSystemState?: () => any 
    } = {}
) => {
  window.AtlasAPI = {
    injectTask: async (taskDescription: string) => {
      if (handlers.injectTask) {
        return await handlers.injectTask(taskDescription);
      }
      console.log(`[AtlasAPI] Task received (no handler connected): ${taskDescription}`);
    },

    getSystemState: () => {
      if (handlers.getSystemState) {
        return handlers.getSystemState();
      }
      return { status: 'DISCONNECTED', message: 'Main app has not connected state handler.' };
    },

    getAgents: () => {
      return characters.map(c => ({
          ...c,
          systemInstruction: 'HIDDEN_FOR_SECURITY' // Don't leak full prompt in list
      }));
    },

    chat: async (agentId: string, message: string, returnAudio: boolean = true): Promise<AgentResponse> => {
      const agent = characters.find(c => c.id === agentId);
      if (!agent) {
        throw new Error(`Agent with ID '${agentId}' not found.`);
      }
      if (agent.enabled === false) {
          throw new Error(`Agent '${agentId}' is currently disabled.`);
      }

      console.log(`[AtlasAPI] Sending message to ${agent.name}...`);
      
      // 1. Generate Text Response
      const textResponse = await generateAgentResponse(agent, message);
      
      let audioBuffer: AudioBuffer | undefined = undefined;

      // 2. Generate Audio (Optional)
      if (returnAudio) {
        console.log(`[AtlasAPI] Synthesizing speech for ${agent.name}...`);
        try {
            audioBuffer = await generateCharacterSpeech(textResponse, agent.voice);
        } catch (e) {
            console.warn("[AtlasAPI] Audio synthesis failed, returning text only.", e);
        }
      }

      return {
        agentId: agent.id,
        text: textResponse,
        audioBuffer
      };
    },

    speak: async (agentId: string, text: string): Promise<AudioBuffer> => {
      const agent = characters.find(c => c.id === agentId);
      if (!agent) {
        throw new Error(`Agent with ID '${agentId}' not found.`);
      }

      console.log(`[AtlasAPI] Synthesizing custom speech for ${agent.name}...`);
      return await generateCharacterSpeech(text, agent.voice);
    },

    play: (buffer: AudioBuffer) => {
       const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
       const source = ctx.createBufferSource();
       source.buffer = buffer;
       source.connect(ctx.destination);
       source.start();
       console.log("[AtlasAPI] Playing audio buffer...");
    },

    listen: (): Promise<string> => {
        return new Promise((resolve, reject) => {
            const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            if (!SpeechRecognition) {
                return reject(new Error("Browser does not support SpeechRecognition"));
            }

            const recognition = new SpeechRecognition();
            recognition.lang = 'uk-UA'; // Default to app language
            recognition.interimResults = false;
            recognition.maxAlternatives = 1;

            console.log("[AtlasAPI] Listening for input...");

            recognition.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript;
                console.log(`[AtlasAPI] Heard: "${transcript}"`);
                resolve(transcript);
            };

            recognition.onerror = (event: any) => {
                console.warn("[AtlasAPI] Recognition error:", event.error);
                reject(event.error);
            };

            recognition.onend = () => {
                // If no result was returned before end, reject or resolve empty
                // usually onresult handles logic, this is just cleanup
            };

            recognition.start();
        });
    },

    classifyIntent: async (text: string, currentAgentId: string): Promise<string | null> => {
        console.log("[AtlasAPI] Analyzing intent for routing...");
        return await determineTargetCharacter(text, currentAgentId, characters);
    }
  };

  console.log("%c [ATLAS PROTOCOL] API BRIDGE INITIALIZED ", "background: #00f3ff; color: #000; font-weight: bold;");
  console.log("Access via window.AtlasAPI");
};