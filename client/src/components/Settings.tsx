import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Key, Save, Loader2, Link as LinkIcon, Eye, EyeOff, Zap, Copy, Check } from 'lucide-react';
import api from '../api/api';

const Settings: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [geminiKey, setGeminiKey] = useState('');
  const [groqKey, setGroqKey] = useState('');
  
  const [geminiPreview, setGeminiPreview] = useState<string | null>(null);
  const [groqPreview, setGroqPreview] = useState<string | null>(null);
  
  const [showGemini, setShowGemini] = useState(false);
  const [showGroq, setShowGroq] = useState(false);
  
  const [workspaceKey, setWorkspaceKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [rotating, setRotating] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await api.get('/settings');
      setGeminiPreview(response.data.gemini_preview);
      setGroqPreview(response.data.groq_preview);
      setWorkspaceKey(response.data.workspace_api_key);
    } catch (error) {
      console.error('Failed to load settings', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/settings', {
        gemini_api_key: geminiKey || undefined,
        groq_api_key: groqKey || undefined
      });
      setGeminiKey('');
      setGroqKey('');
      fetchSettings();
    } catch (error) {
      alert('Failed to save API keys.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="animate-spin text-text-muted" size={24} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="max-w-3xl space-y-8 pb-12">
      <div>
        <h1 className="text-3xl font-bold mb-2 tracking-tight">API Providers</h1>
        <p className="text-text-muted text-sm">Connect your workspace to foundation models securely.</p>
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}
        className="glass-card overflow-hidden"
      >
        <form onSubmit={handleSave} className="p-6 md:p-8 space-y-8">
          <div className="flex items-center gap-3 pb-6 border-b border-border-glass">
            <div className="bg-primary/10 p-2.5 rounded-lg text-primary border border-primary/20">
              <Key size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Integrations</h2>
              <p className="text-xs text-text-muted mt-0.5">Provider keys are encrypted at rest before they are stored.</p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center justify-between">
                <span>Google Gemini</span>
                {geminiPreview && (
                  <span className="text-[10px] text-green-400 font-mono tracking-normal bg-green-400/10 px-1.5 py-0.5 rounded border border-green-400/20">
                    Linked: {geminiPreview}
                  </span>
                )}
              </label>
              <div className="relative">
                <input
                  type={showGemini ? "text" : "password"}
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  className="w-full bg-bg-dark border border-border-glass hover:border-border-hover focus:outline-none focus:border-primary transition-all rounded py-2 px-3 text-sm font-mono placeholder:font-sans"
                  placeholder={geminiPreview ? "Enter new key to update connection..." : "AIzaSy..."}
                />
                <button
                  type="button"
                  onClick={() => setShowGemini(!showGemini)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main transition-colors p-1"
                >
                  {showGemini ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center justify-between">
                <span>Groq (LLaMA)</span>
                {groqPreview && (
                  <span className="text-[10px] text-green-400 font-mono tracking-normal bg-green-400/10 px-1.5 py-0.5 rounded border border-green-400/20">
                    Linked: {groqPreview}
                  </span>
                )}
              </label>
              <div className="relative">
                <input
                  type={showGroq ? "text" : "password"}
                  value={groqKey}
                  onChange={(e) => setGroqKey(e.target.value)}
                  className="w-full bg-bg-dark border border-border-glass hover:border-border-hover focus:outline-none focus:border-secondary transition-all rounded py-2 px-3 text-sm font-mono placeholder:font-sans"
                  placeholder={groqPreview ? "Enter new key to update connection..." : "gsk_..."}
                />
                <button
                  type="button"
                  onClick={() => setShowGroq(!showGroq)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main transition-colors p-1"
                >
                  {showGroq ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-border-glass flex justify-end">
            <button 
              type="submit"
              disabled={saving || (!geminiKey && !groqKey)}
              className="btn-primary text-sm min-w-[120px] justify-center h-9 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <LinkIcon size={16} />}
              {saving ? 'Syncing...' : 'Save Keys'}
            </button>
          </div>
        </form>
        
        {/* API Deployment Section */}
        <div className="p-6 md:p-8 bg-black/40 border-t border-border-glass">
          <div className="flex items-center gap-3 pb-6 border-b border-border-glass">
            <div className="bg-secondary/10 p-2.5 rounded-lg text-secondary border border-secondary/20">
              <Zap size={20} />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Deployment API</h2>
              <p className="text-xs text-text-muted mt-0.5">Use your Workspace API Key to execute prompts securely from external applications.</p>
            </div>
          </div>

          <div className="pt-6 space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-text-muted uppercase tracking-wider flex items-center justify-between">
                <span>Workspace Secret Key</span>
                {workspaceKey && (
                  <button 
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(workspaceKey);
                      setCopiedKey(true);
                      setTimeout(() => setCopiedKey(false), 2000);
                    }}
                    className="flex items-center gap-1 text-[10px] text-primary hover:text-primary/80 transition-colors"
                  >
                    {copiedKey ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
                    {copiedKey ? 'COPIED' : 'COPY KEY'}
                  </button>
                )}
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly
                  value={workspaceKey || 'Generating...'}
                  className="w-full bg-black/80 border border-primary/30 text-primary transition-all rounded py-2.5 px-3 text-sm font-mono focus:outline-none"
                />
              </div>
              <p className="text-[11px] text-text-muted mt-2">
                Include this key in the Authorization header as a Bearer token: <code className="bg-white/5 px-1 rounded text-red-300">Authorization: Bearer pv_...</code>
              </p>
              <button
                type="button"
                disabled={rotating}
                onClick={async () => {
                  try {
                    setRotating(true);
                    const response = await api.post('/settings/rotate-workspace-key');
                    setWorkspaceKey(response.data.workspace_api_key);
                  } catch (error) {
                    alert('Failed to rotate workspace key.');
                  } finally {
                    setRotating(false);
                  }
                }}
                className="btn-secondary text-xs h-8 px-3"
              >
                {rotating ? 'Rotating...' : 'Rotate workspace key'}
              </button>
            </div>
          </div>
        </div>

      </motion.div>
    </motion.div>
  );
};

export default Settings;
