
import React, { useState, useEffect } from 'react';
import { X, Save, Plus, Trash2, Power, Edit3, AlertCircle, RefreshCw, Check, XCircle } from 'lucide-react';
import { Character, VoiceName } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  characters: Character[];
  onUpdateCharacters: (chars: Character[]) => void;
  onResetDefaults: () => void;
}

const COLORS = [
  { name: 'Cyan', class: 'text-cyan-400', border: 'border-cyan-500', bg: 'from-cyan-900/80 to-cyan-900/20' },
  { name: 'Purple', class: 'text-purple-400', border: 'border-purple-500', bg: 'from-purple-900/80 to-purple-900/20' },
  { name: 'Yellow', class: 'text-yellow-400', border: 'border-yellow-500', bg: 'from-yellow-900/80 to-yellow-900/20' },
  { name: 'Red', class: 'text-red-400', border: 'border-red-500', bg: 'from-red-900/80 to-red-900/20' },
  { name: 'Green', class: 'text-green-400', border: 'border-green-500', bg: 'from-green-900/80 to-green-900/20' },
  { name: 'Blue', class: 'text-blue-400', border: 'border-blue-500', bg: 'from-blue-900/80 to-blue-900/20' },
];

const VOICES = Object.values(VoiceName);

const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, onClose, characters, onUpdateCharacters, onResetDefaults }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Character>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reset confirmation state when switching agents
  useEffect(() => {
    setConfirmDelete(false);
  }, [editingId]);

  if (!isOpen) return null;

  const handleEdit = (char: Character) => {
    setEditingId(char.id);
    setEditForm({ ...char });
    setConfirmDelete(false);
  };

  const handleAddNew = () => {
    const newId = `agent_${Date.now()}`;
    setEditingId(newId);
    setConfirmDelete(false);
    setEditForm({
      id: newId,
      name: 'NEW AGENT',
      role: 'ASSISTANT',
      description: 'New custom agent.',
      color: COLORS[0].class,
      borderColor: COLORS[0].border,
      bgGradient: COLORS[0].bg,
      voice: VoiceName.Puck,
      avatar: 'cpu',
      enabled: true,
      systemInstruction: 'You are a helpful assistant.'
    });
  };

  const handleSave = () => {
    if (!editForm.name || !editForm.id) return;

    const newChar = editForm as Character;
    const existingIndex = characters.findIndex(c => c.id === newChar.id);
    
    let newChars;
    if (existingIndex >= 0) {
      newChars = [...characters];
      newChars[existingIndex] = newChar;
    } else {
      newChars = [...characters, newChar];
    }

    onUpdateCharacters(newChars);
    setEditingId(null);
    setEditForm({});
  };

  const requestDelete = () => {
    if (!editingId) return;

    // Check if agent exists in saved list
    const exists = characters.find(c => c.id === editingId);

    // If it's a new unsaved agent, just reset the form immediately
    if (!exists) {
        console.log("Discarding unsaved agent");
        setEditingId(null);
        setEditForm({});
        return;
    }

    // For existing agents, show confirmation buttons
    setConfirmDelete(true);
  };

  const executeDelete = () => {
    if (!editingId) return;

    console.log("Confirmed - deleting agent:", editingId);
    
    // Actual deletion logic
    const updatedList = characters.filter(c => c.id !== editingId);
    onUpdateCharacters(updatedList);
    
    // Reset states
    setEditingId(null);
    setEditForm({});
    setConfirmDelete(false);
  };

  const toggleEnabled = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newChars = characters.map(c => 
      c.id === id ? { ...c, enabled: !c.enabled } : c
    );
    onUpdateCharacters(newChars);
  };

  const handleColorChange = (idx: number) => {
    const c = COLORS[idx];
    setEditForm(prev => ({
      ...prev,
      color: c.class,
      borderColor: c.border,
      bgGradient: c.bg
    }));
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-cyber-900 border border-cyber-700 w-full max-w-4xl h-[85vh] rounded-xl shadow-2xl flex overflow-hidden">
        
        {/* Sidebar List */}
        <div className="w-1/3 border-r border-cyber-700 flex flex-col bg-cyber-800/50">
          <div className="p-4 border-b border-cyber-700 flex justify-between items-center">
             <h2 className="font-mono font-bold text-gray-200">AGENTS</h2>
             <button 
                type="button" 
                onClick={handleAddNew} 
                className="p-2 bg-cyber-neon text-black rounded hover:bg-white transition-colors"
                title="Add New Agent"
             >
               <Plus className="w-4 h-4" />
             </button>
          </div>
          <div className="overflow-y-auto flex-1 p-2 space-y-2 custom-scrollbar">
            {characters.map(char => (
              <div 
                key={char.id} 
                className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer transition-all ${
                  editingId === char.id 
                    ? 'border-cyber-neon bg-cyber-900' 
                    : 'border-cyber-700 bg-cyber-900/50 hover:border-gray-500'
                }`}
                onClick={() => handleEdit(char)}
              >
                <div className="flex items-center gap-2">
                   <div className={`w-2 h-2 rounded-full ${char.enabled !== false ? 'bg-green-500' : 'bg-red-500'}`}></div>
                   <div>
                     <div className={`font-mono text-xs font-bold ${char.color}`}>{char.name}</div>
                     <div className="text-[10px] text-gray-500">{char.role}</div>
                   </div>
                </div>
                <div className="flex gap-1">
                    <button 
                        type="button"
                        onClick={(e) => toggleEnabled(char.id, e)} 
                        className={`p-1 rounded hover:bg-white/10 ${char.enabled !== false ? 'text-green-400' : 'text-gray-600'}`}
                        title={char.enabled !== false ? "Disable" : "Enable"}
                    >
                        <Power className="w-3 h-3" />
                    </button>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-cyber-700">
             <button 
               type="button" 
               onClick={() => {
                   if(window.confirm("WARNING: This will delete all custom agents and restore the defaults (Atlas, Tanya, Grisha). Are you sure?")) {
                       onResetDefaults();
                   }
               }}
               className="w-full py-2 flex items-center justify-center gap-2 text-xs text-gray-500 hover:text-red-400 transition-colors border border-transparent hover:border-red-900/30 rounded"
             >
                <RefreshCw className="w-3 h-3" /> RESTORE DEFAULTS
             </button>
          </div>
        </div>

        {/* Edit Form */}
        <div className="flex-1 flex flex-col bg-cyber-900 overflow-y-auto custom-scrollbar">
           <div className="p-4 border-b border-cyber-700 flex justify-between items-center bg-cyber-800">
              <h2 className="font-mono text-lg text-cyber-neon">
                {editingId ? (characters.find(c => c.id === editingId) ? 'EDIT PROTOCOL' : 'NEW PROTOCOL') : 'SYSTEM SETTINGS'}
              </h2>
              <button type="button" onClick={onClose} className="text-gray-400 hover:text-white">
                <X className="w-6 h-6" />
              </button>
           </div>

           {editingId ? (
             <div className="p-6 space-y-6">
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-gray-500">DESIGNATION (NAME)</label>
                    <input 
                      className="w-full bg-cyber-800 border border-cyber-600 rounded p-2 text-white font-mono focus:border-cyber-neon outline-none"
                      value={editForm.name || ''}
                      onChange={e => setEditForm({...editForm, name: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-mono text-gray-500">ROLE</label>
                    <input 
                      className="w-full bg-cyber-800 border border-cyber-600 rounded p-2 text-white font-mono focus:border-cyber-neon outline-none"
                      value={editForm.role || ''}
                      onChange={e => setEditForm({...editForm, role: e.target.value})}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-mono text-gray-500">VOICE MODULE</label>
                    <div className="grid grid-cols-3 gap-2">
                      {VOICES.map(v => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setEditForm({...editForm, voice: v})}
                          className={`p-2 rounded border text-xs font-mono ${
                            editForm.voice === v 
                              ? 'border-cyber-neon bg-cyber-neon/20 text-cyber-neon' 
                              : 'border-cyber-700 text-gray-500 hover:border-gray-500'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-mono text-gray-500">VISUAL SIGNATURE (COLOR)</label>
                    <div className="flex gap-2">
                      {COLORS.map((c, idx) => (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => handleColorChange(idx)}
                          className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${c.bg.split(' ')[0].replace('from-', 'bg-').replace('/80','')} ${
                             editForm.color === c.class ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          title={c.name}
                        />
                      ))}
                    </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-mono text-gray-500">SYSTEM INSTRUCTION (PROMPT)</label>
                  <textarea 
                    className="w-full h-48 bg-cyber-800 border border-cyber-600 rounded p-3 text-sm text-gray-300 font-mono focus:border-cyber-neon outline-none resize-none"
                    value={editForm.systemInstruction || ''}
                    onChange={e => setEditForm({...editForm, systemInstruction: e.target.value})}
                    placeholder="Define the agent's personality, knowledge, and behavior here..."
                  />
                </div>

                <div className="pt-4 flex justify-between border-t border-cyber-700 items-center">
                   {confirmDelete ? (
                       <div className="flex gap-2 items-center animate-in fade-in slide-in-from-left-2 duration-200">
                            <span className="text-xs text-red-500 font-bold mr-2">ARE YOU SURE?</span>
                            <button 
                                type="button"
                                onClick={() => setConfirmDelete(false)}
                                className="px-3 py-2 rounded border border-gray-600 text-gray-400 hover:text-white text-xs flex items-center gap-1"
                            >
                                <XCircle className="w-4 h-4" /> CANCEL
                            </button>
                            <button 
                                type="button"
                                onClick={executeDelete}
                                className="px-3 py-2 rounded bg-red-600 text-white font-bold text-xs hover:bg-red-500 shadow-[0_0_15px_rgba(220,38,38,0.5)] flex items-center gap-1"
                            >
                                <Trash2 className="w-4 h-4" /> CONFIRM DELETE
                            </button>
                       </div>
                   ) : (
                       <button 
                         type="button"
                         onClick={requestDelete}
                         className="px-4 py-2 rounded border border-red-500/50 text-red-500 hover:bg-red-900/20 flex items-center gap-2 text-sm transition-all"
                       >
                         <Trash2 className="w-4 h-4" /> DELETE
                       </button>
                   )}
                   
                   {!confirmDelete && (
                       <button 
                         type="button"
                         onClick={handleSave}
                         className="px-6 py-2 rounded bg-cyber-neon text-black font-bold hover:bg-white flex items-center gap-2 transition-all shadow-[0_0_10px_rgba(0,243,255,0.2)] hover:shadow-[0_0_20px_rgba(0,243,255,0.4)]"
                       >
                         <Save className="w-4 h-4" /> SAVE CHANGES
                       </button>
                   )}
                </div>

             </div>
           ) : (
             <div className="flex-1 flex flex-col items-center justify-center text-gray-500 p-8 text-center">
                <Edit3 className="w-16 h-16 mb-4 opacity-20" />
                <p>Select an agent to edit protocol details or create a new unit.</p>
             </div>
           )}
        </div>

      </div>
    </div>
  );
};

export default SettingsModal;
