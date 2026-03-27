import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, Variants } from 'framer-motion';
import { 
  ChevronLeft, Play, Save, History, Copy, Check, Loader2, 
  Database, Zap, ArrowLeft, CheckCircle2, FlaskConical, Sliders
} from 'lucide-react';
import api from '../api/api';

interface PromptVersion {
  id: string;
  version_number: number;
  content: string;
  description: string;
  is_active: boolean;
  temperature: number | null;
  max_tokens: number | null;
  top_p: number | null;
  created_at: string;
}

interface Prompt {
  id: string;
  name: string;
  project_id: string;
  evaluation_rubric?: string;
}

const PromptDetails: React.FC = () => {
  const { projectId, promptId } = useParams<{ projectId: string; promptId: string }>();
  
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [activeVersion, setActiveVersion] = useState<PromptVersion | null>(null);
  const [content, setContent] = useState('');
  const [description, setDescription] = useState('');
  
  const [evaluationRubric, setEvaluationRubric] = useState('');
  const [savingRubric, setSavingRubric] = useState(false);
  const [rubricSaved, setRubricSaved] = useState(false);
  
  const [temperature, setTemperature] = useState<number>(0.7);
  const [maxTokens, setMaxTokens] = useState<number>(2048);
  const [topP, setTopP] = useState<number>(1.0);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testOutput, setTestOutput] = useState<string | null>(null);
  const [evalScore, setEvalScore] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  
  const [showDeployModal, setShowDeployModal] = useState(false);
  
  const [inputVariables, setInputVariables] = useState<Record<string, string>>({});
  const [parsedVariables, setParsedVariables] = useState<string[]>([]);

  useEffect(() => {
    if (promptId) {
      fetchData();
    }
  }, [promptId]);

  useEffect(() => {
    const regex = /\{\{([^}]+)\}\}/g;
    const matches = Array.from(content.matchAll(regex)).map(m => m[1]);
    const uniqueVars = Array.from(new Set(matches));
    
    setParsedVariables(uniqueVars);
    
    setInputVariables(prev => {
      const newInputs = { ...prev };
      Object.keys(newInputs).forEach(key => {
        if (!uniqueVars.includes(key)) {
          delete newInputs[key];
        }
      });
      return newInputs;
    });
  }, [content]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [promptRes, versionsRes] = await Promise.all([
        api.get(`/projects/${projectId}/prompts`),
        api.get(`/prompts/${promptId}/versions`)
      ]);
      
      const foundPrompt = promptRes.data.find((p: any) => p.id === promptId);
      setPrompt(foundPrompt);
      setEvaluationRubric(foundPrompt?.evaluation_rubric || '');
      
      setVersions(versionsRes.data);
      
      const active = versionsRes.data.find((v: any) => v.is_active) || versionsRes.data[0];
      if (active) {
        setActiveVersion(active);
        setContent(active.content);
        setDescription(active.description || '');
        setTemperature(active.temperature ?? 0.7);
        setMaxTokens(active.max_tokens ?? 2048);
        setTopP(active.top_p ?? 1.0);
      }
    } catch (err: any) {
      console.error('Failed to load prompt details', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveVersion = async () => {
    try {
      setSaving(true);
      const response = await api.post(`/prompts/${promptId}/versions`, {
        content,
        description,
        temperature,
        max_tokens: maxTokens,
        top_p: topP
      });
      const newVersion = response.data;
      setVersions([newVersion, ...versions.map(v => ({ ...v, is_active: false }))]);
      setActiveVersion(newVersion);
    } catch (err: any) {
      alert('Failed to save version');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRubric = async () => {
    try {
      setSavingRubric(true);
      await api.put(`/prompts/${promptId}`, {
        evaluation_rubric: evaluationRubric
      });
      setRubricSaved(true);
      setTimeout(() => setRubricSaved(false), 2000);
    } catch (err: any) {
      alert('Failed to save rubric');
    } finally {
      setSavingRubric(false);
    }
  };

  const handleRunTest = async (model: string) => {
    try {
      setTesting(true);
      setTestOutput(null);
      setEvalScore(null);
      const response = await api.post('/test', {
        promptVersionId: activeVersion?.id,
        model,
        content,
        variables: inputVariables,
        evaluation_rubric: evaluationRubric,
        temperature,
        max_tokens: maxTokens,
        top_p: topP
      });
      setTestOutput(response.data.output);
      if (response.data.score !== undefined) {
        setEvalScore(response.data.score);
      }
    } catch (err: any) {
      alert('Test failed: ' + (err.response?.data?.error || 'Unknown error'));
    } finally {
      setTesting(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.05 } }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, scale: 0.98 },
    show: { opacity: 1, scale: 1, transition: { type: 'tween', duration: 0.2 } }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="animate-spin text-text-muted" size={24} />
      </div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6 h-full flex flex-col">
      <div className="flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-sm text-text-muted font-medium mb-4">
          <Link to={`/projects/${projectId}`} className="hover:text-text-main transition-colors flex items-center gap-1">
            <ArrowLeft size={16} /> Returns to Project
          </Link>
          <span>/</span>
          <span className="text-text-main">{prompt?.name}</span>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setShowDeployModal(true)}
            className="btn-primary text-xs h-8 px-3 bg-secondary/20 border-secondary/30 text-secondary hover:bg-secondary/30"
          >
            Deploy Endpoint
          </button>
          <Link to={`/projects/${projectId}/prompts/${promptId}/compare`} className="btn-secondary text-xs h-8 px-3">
            Compare A/B
          </Link>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-0">
        
        {/* Editor & Test Output */}
        <div className="lg:col-span-3 flex flex-col gap-6 min-h-0">
          
          {/* Main Prompt Editor */}
          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col flex-1 min-h-[300px]">
            <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
              <div className="flex items-center gap-2 text-text-main font-medium text-sm ml-2">
                <Database size={16} className="text-secondary" />
                System Prompt
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleCopy}
                  className="p-1.5 hover:bg-white/10 rounded transition-colors text-text-muted hover:text-text-main"
                  title="Copy to clipboard"
                >
                  {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
                </button>
                <button 
                  onClick={handleSaveVersion}
                  disabled={saving}
                  className="btn-primary text-xs h-7 px-3"
                >
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Share & Save
                </button>
              </div>
            </div>
            
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="flex-1 bg-transparent p-5 font-mono text-sm leading-relaxed focus:outline-none resize-none"
              placeholder="Enter your system prompt here... Use {{variable}} for injections."
            />
            
            <div className="p-3 border-t border-border-glass bg-white/[0.01]">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Commit message (e.g., 'Optimized reasoning loop')"
                className="w-full bg-transparent text-xs focus:outline-none placeholder:text-text-muted/40 font-mono"
              />
            </div>
          </motion.div>

          {/* AI Evaluation Rubric */}
          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col shrink-0 min-h-[120px]">
             <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
              <div className="flex items-center gap-2 text-text-main font-medium text-sm ml-2">
                <FlaskConical size={16} className="text-purple-400" />
                Auto-Evaluation Rubric
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={handleSaveRubric}
                  disabled={savingRubric}
                  className="btn-secondary text-xs h-7 px-3 border-purple-500/30 text-purple-400 hover:bg-purple-500/10"
                >
                  {savingRubric ? <Loader2 size={14} className="animate-spin" /> : rubricSaved ? <CheckCircle2 size={14} /> : <Save size={14} />}
                  {rubricSaved ? 'Saved' : 'Save Rubric'}
                </button>
              </div>
            </div>
            <textarea
              value={evaluationRubric}
              onChange={(e) => setEvaluationRubric(e.target.value)}
              className="flex-1 bg-transparent p-4 font-sans text-xs leading-relaxed focus:outline-none resize-none text-text-muted hover:text-text-main transition-colors"
              placeholder="e.g., 'Must be polite, strictly under 100 words, and never apologize. Give 0 if an apology is present. Return ONLY a single integer 0-100.'"
            />
          </motion.div>

          {/* Playground & Test Output */}
          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col shrink-0 min-h-[300px]">
             <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
              <div className="flex items-center gap-2 text-text-main font-medium text-sm ml-2">
                <Zap size={16} className="text-yellow-400" />
                Playground
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => handleRunTest('gemini')}
                  disabled={testing || !activeVersion}
                  className="btn-secondary text-xs h-7 px-3 hover:text-blue-400 hover:border-blue-400/50"
                >
                  <Play size={14}/> Gemini 2.5
                </button>
                <button 
                  onClick={() => handleRunTest('llama')}
                  disabled={testing || !activeVersion}
                  className="btn-secondary text-xs h-7 px-3 hover:text-orange-400 hover:border-orange-400/50"
                >
                  <Play size={14}/> LLaMA 70B
                </button>
              </div>
            </div>

            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 overflow-auto">
              <div className="flex flex-col gap-3">
                 <h4 className="text-[10px] font-bold text-text-muted uppercase tracking-widest pl-1">Variables</h4>
                 {parsedVariables.length === 0 ? (
                   <div className="text-xs text-text-muted/50 font-mono pl-1 border-l border-border-glass ml-1 py-1">No {'{{variables}}'} detected</div>
                 ) : (
                   <div className="space-y-2">
                     {parsedVariables.map(variable => (
                       <div key={variable}>
                         <input
                           type="text"
                           value={inputVariables[variable] || ''}
                           onChange={(e) => setInputVariables(prev => ({ ...prev, [variable]: e.target.value }))}
                           className="w-full bg-bg-dark border border-border-glass hover:border-border-hover focus:border-primary rounded py-1.5 px-3 text-xs transition-colors font-mono"
                           placeholder={`{{${variable}}}`}
                         />
                       </div>
                     ))}
                   </div>
                 )}
              </div>

              <div className="flex flex-col gap-3 border-l border-border-glass pl-4">
                 <div className="flex items-center justify-between">
                   <h4 className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Output</h4>
                   {evalScore !== null && (
                     <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                       evalScore >= 80 ? 'bg-green-500/20 text-green-400 border-green-500/30' :
                       evalScore >= 50 ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' :
                       'bg-red-500/20 text-red-400 border-red-500/30'
                     }`}>
                       SCORE: {evalScore}/100
                     </span>
                   )}
                 </div>
                 <div className="flex-1 bg-black/50 rounded border border-border-glass p-3 font-mono text-xs overflow-y-auto">
                    {testing ? (
                      <div className="flex items-center gap-2 text-primary">
                        <Loader2 size={14} className="animate-spin" /> Generating & Grading...
                      </div>
                    ) : testOutput ? (
                      <div className="whitespace-pre-wrap leading-relaxed text-gray-300">{testOutput}</div>
                    ) : (
                      <div className="text-text-muted/50">Run a model to stream output.</div>
                    )}
                 </div>
              </div>
            </div>

          </motion.div>

        </div>

        {/* Right Sidebar split into Parameters and History */}
        <div className="lg:col-span-1 flex flex-col gap-6 h-full max-h-[824px]">
          
          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col shrink-0">
            <div className="p-4 border-b border-border-glass flex items-center gap-2 bg-white/[0.01]">
              <Sliders size={16} className="text-secondary" />
              <h2 className="font-semibold text-sm">Parameters</h2>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Temperature</label>
                  <span className="text-xs font-mono text-primary">{temperature}</span>
                </div>
                <input 
                  type="range" min="0" max="1" step="0.1" 
                  value={temperature} 
                  onChange={(e) => setTemperature(parseFloat(e.target.value))} 
                  className="w-full h-1 bg-border-glass rounded-lg appearance-none cursor-pointer accent-primary" 
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Max Tokens</label>
                  <span className="text-xs font-mono text-primary">{maxTokens}</span>
                </div>
                <input 
                  type="range" min="128" max="8192" step="128" 
                  value={maxTokens} 
                  onChange={(e) => setMaxTokens(parseInt(e.target.value))} 
                  className="w-full h-1 bg-border-glass rounded-lg appearance-none cursor-pointer accent-primary" 
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Top P</label>
                  <span className="text-xs font-mono text-primary">{topP}</span>
                </div>
                <input 
                  type="range" min="0" max="1" step="0.05" 
                  value={topP} 
                  onChange={(e) => setTopP(parseFloat(e.target.value))} 
                  className="w-full h-1 bg-border-glass rounded-lg appearance-none cursor-pointer accent-primary" 
                />
              </div>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col flex-1 min-h-[300px]">
            <div className="p-4 border-b border-border-glass flex items-center gap-2 bg-white/[0.01]">
              <History size={16} className="text-secondary" />
              <h2 className="font-semibold text-sm">Commits</h2>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {versions.map((v) => (
                <button
                  key={v.id}
                  onClick={() => {
                    setActiveVersion(v);
                    setContent(v.content);
                    setDescription(v.description || '');
                    setTemperature(v.temperature ?? 0.7);
                    setMaxTokens(v.max_tokens ?? 2048);
                    setTopP(v.top_p ?? 1.0);
                  }}
                  className={`w-full text-left p-3 rounded transition-all flex flex-col gap-1 border ${
                    activeVersion?.id === v.id 
                      ? 'bg-white/10 border-white/20' 
                      : 'hover:bg-white/5 border-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-xs text-text-main">v{v.version_number}</span>
                    <span className="text-[10px] text-text-muted font-mono">{new Date(v.created_at).toLocaleDateString()}</span>
                  </div>
                  <p className="text-[11px] text-text-muted truncate">
                    {v.description || 'Initial commit'}
                  </p>
                  {v.is_active && (
                    <span className="text-[9px] bg-primary/20 text-white border border-primary/30 px-1 py-0.5 rounded self-start mt-1 font-mono">
                      PRODUCTION
                    </span>
                  )}
                </button>
              ))}
            </div>
          </motion.div>

        </div>
      </div>

      {showDeployModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <motion.div 
             initial={{ opacity: 0, scale: 0.95 }}
             animate={{ opacity: 1, scale: 1 }}
             className="glass-card max-w-2xl w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-border-glass pb-4">
              <h2 className="text-xl font-bold flex items-center gap-2 text-white">
                <Zap className="text-secondary" /> Deploy Prompt
              </h2>
              <button onClick={() => setShowDeployModal(false)} className="text-text-muted hover:text-white transition-colors">✕</button>
            </div>
            
            <p className="text-sm text-text-muted leading-relaxed">
              Call this prompt directly from your external applications. It will always use the <strong className="text-white">Active (Production)</strong> version.
            </p>
            
            <div className="space-y-2 pt-2">
              <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest pl-1">cURL Example</label>
              <div className="relative group">
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                   <button 
                     onClick={() => {
                        navigator.clipboard.writeText(`curl -X POST http://localhost:5001/api/public/execute/${promptId} \\\n  -H "Authorization: Bearer <YOUR_WORKSPACE_KEY>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"variables": {}}'`);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 2000);
                     }}
                     className="p-1.5 bg-white/10 rounded hover:bg-white/20 transition-colors"
                   >
                     {copied ? <Check size={14} className="text-green-400" /> : <Copy size={14} className="text-text-muted" />}
                   </button>
                </div>
                <pre className="bg-black/80 p-4 rounded border border-border-glass text-[11px] font-mono text-primary overflow-x-auto leading-relaxed">
{`curl -X POST http://localhost:5001/api/public/execute/${promptId} \\
  -H "Authorization: Bearer <YOUR_WORKSPACE_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "variables": {
${parsedVariables.map(v => `      "${v}": "value"`).join(',\n')}
    }
  }'`}
                </pre>
              </div>
            </div>
            
            <p className="text-[11px] text-text-muted pt-2 border-t border-border-glass mt-4">
              Get your <code>&lt;YOUR_WORKSPACE_KEY&gt;</code> from the <Link to="/settings" className="text-secondary hover:underline">Settings</Link> page.
            </p>

            <div className="pt-2 flex justify-end">
              <button onClick={() => setShowDeployModal(false)} className="btn-secondary text-sm px-6 h-9">Close</button>
            </div>
          </motion.div>
        </div>
      )}

    </motion.div>
  );
};

export default PromptDetails;
