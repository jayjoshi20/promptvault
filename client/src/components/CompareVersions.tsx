import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Play, Loader2, SplitSquareHorizontal, History, Zap } from 'lucide-react';
import api from '../api/api';

interface PromptVersion {
  id: string;
  version_number: number;
  content: string;
  description: string;
  created_at: string;
  temperature?: number | null;
  max_tokens?: number | null;
  top_p?: number | null;
}

const CompareVersions: React.FC = () => {
  const { projectId, promptId } = useParams<{ projectId: string; promptId: string }>();
  
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [versionA, setVersionA] = useState<PromptVersion | null>(null);
  const [modelA, setModelA] = useState('gemini');
  const [testingA, setTestingA] = useState(false);
  const [outputA, setOutputA] = useState<string | null>(null);
  const [scoreA, setScoreA] = useState<number | null>(null);
  const [metaA, setMetaA] = useState<string | null>(null);

  const [versionB, setVersionB] = useState<PromptVersion | null>(null);
  const [modelB, setModelB] = useState('llama');
  const [testingB, setTestingB] = useState(false);
  const [outputB, setOutputB] = useState<string | null>(null);
  const [scoreB, setScoreB] = useState<number | null>(null);
  const [metaB, setMetaB] = useState<string | null>(null);
  const [rubric, setRubric] = useState('');

  const [inputVariables, setInputVariables] = useState<Record<string, string>>({});
  const [parsedVariables, setParsedVariables] = useState<string[]>([]);

  useEffect(() => {
    fetchVersions();
  }, [promptId]);

  useEffect(() => {
    const contentA = versionA?.content || '';
    const contentB = versionB?.content || '';
    const regex = /\{\{([^}]+)\}\}/g;
    
    const matchesA = Array.from(contentA.matchAll(regex)).map(m => m[1]);
    const matchesB = Array.from(contentB.matchAll(regex)).map(m => m[1]);
    
    const uniqueVars = Array.from(new Set([...matchesA, ...matchesB]));
    setParsedVariables(uniqueVars);
  }, [versionA, versionB]);

  const fetchVersions = async () => {
    try {
      setLoading(true);
      const [res, promptRes] = await Promise.all([
        api.get(`/prompts/${promptId}/versions`),
        api.get(`/prompts/${promptId}`),
      ]);
      setVersions(res.data);
      setRubric(promptRes.data?.evaluation_rubric || '');
      if (res.data.length >= 2) {
        setVersionA(res.data[0]);
        setVersionB(res.data[1]);
      } else if (res.data.length === 1) {
        setVersionA(res.data[0]);
        setVersionB(res.data[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const runTestSide = async (side: 'A' | 'B') => {
    const isA = side === 'A';
    const version = isA ? versionA : versionB;
    const model = isA ? modelA : modelB;
    const setTesting = isA ? setTestingA : setTestingB;
    const setOutput = isA ? setOutputA : setOutputB;
    const setScore = isA ? setScoreA : setScoreB;
    const setMeta = isA ? setMetaA : setMetaB;

    if (!version) return;

    try {
      setTesting(true);
      setOutput(null);
      setScore(null);
      setMeta(null);
      const response = await api.post('/test', {
        promptVersionId: version.id,
        model,
        content: version.content,
        variables: inputVariables,
        evaluation_rubric: rubric,
        temperature: version.temperature,
        max_tokens: version.max_tokens,
        top_p: version.top_p,
      });
      setOutput(response.data.output);
      setScore(response.data.score ?? null);
      setMeta(`${response.data.latency_ms} ms${response.data.rationale ? ` · ${response.data.rationale}` : ''}`);
    } catch (err: any) {
      alert(`Test ${side} failed: ` + (err.response?.data?.error || 'Unknown error'));
    } finally {
      setTesting(false);
    }
  };

  const handleRunBoth = () => {
    runTestSide('A');
    runTestSide('B');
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
      <div className="flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2 text-sm text-text-muted font-medium">
          <Link to={`/projects/${projectId}/prompts/${promptId}`} className="hover:text-text-main transition-colors flex items-center gap-1">
            <ArrowLeft size={16} /> Back to Editor
          </Link>
          <span>/</span>
          <span className="text-text-main flex items-center gap-2"><SplitSquareHorizontal size={16}/> A/B Compare</span>
        </div>

        <button 
          onClick={handleRunBoth}
          disabled={testingA || testingB || !versionA || !versionB}
          className="btn-primary text-xs h-8 px-4"
        >
          {(testingA || testingB) ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
          Run Both tests
        </button>
      </div>

      {parsedVariables.length > 0 && (
         <div className="glass-card p-4 shrink-0">
           <h4 className="text-[10px] font-bold text-text-muted uppercase tracking-widest pl-1 mb-3">Global Variables</h4>
           <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
             {parsedVariables.map(variable => (
               <div key={variable} className="space-y-1">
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
         </div>
      )}

      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 min-h-0">
        {/* SIDE A */}
        <div className="glass-card flex flex-col min-h-0">
          <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
            <div className="flex items-center gap-2">
              <span className="bg-primary/20 text-primary text-[10px] font-bold px-2 py-0.5 rounded border border-primary/30">SIDE A</span>
            </div>
            <div className="flex items-center gap-2">
              <select 
                value={versionA?.id || ''} 
                onChange={(e) => setVersionA(versions.find(v => v.id === e.target.value) || null)}
                className="bg-bg-dark border border-border-glass rounded text-xs py-1 px-2 focus:outline-none"
              >
                {versions.map(v => <option key={v.id} value={v.id}>v{v.version_number}</option>)}
              </select>
              <select 
                value={modelA} 
                onChange={(e) => setModelA(e.target.value)}
                className="bg-bg-dark border border-border-glass rounded text-xs py-1 px-2 focus:outline-none text-blue-400"
              >
                <option value="gemini">Gemini 2.5</option>
                <option value="llama">LLaMA 70B</option>
              </select>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 border-b border-border-glass font-mono text-[11px] text-text-muted/80 whitespace-pre-wrap">
            {versionA?.content || 'Select a version'}
          </div>

          <div className="h-[250px] shrink-0 bg-black/50 p-4 font-mono text-xs overflow-y-auto leading-relaxed relative border-t border-border-glass shadow-[inset_0_4px_20px_rgba(0,0,0,0.5)]">
            <h4 className="text-[10px] font-bold text-text-muted uppercase tracking-widest absolute top-2 left-3 flex items-center gap-1 opacity-50"><Zap size={10}/> Output A {scoreA !== null ? `· ${scoreA}/100` : ''}</h4>
            <div className="mt-4">
              {testingA ? (
                <div className="flex items-center gap-2 text-primary"><Loader2 size={14} className="animate-spin" /></div>
              ) : outputA ? (
                <div>
                  <span className="text-gray-300">{outputA}</span>
                  {metaA && <p className="text-[10px] text-text-muted mt-2">{metaA}</p>}
                </div>
              ) : (
                <span className="text-text-muted/30">Awaiting execution...</span>
              )}
            </div>
          </div>
        </div>

        {/* SIDE B */}
        <div className="glass-card flex flex-col min-h-0">
          <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
            <div className="flex items-center gap-2">
              <span className="bg-secondary/20 text-secondary text-[10px] font-bold px-2 py-0.5 rounded border border-secondary/30">SIDE B</span>
            </div>
            <div className="flex items-center gap-2">
              <select 
                value={versionB?.id || ''} 
                onChange={(e) => setVersionB(versions.find(v => v.id === e.target.value) || null)}
                className="bg-bg-dark border border-border-glass rounded text-xs py-1 px-2 focus:outline-none"
              >
                {versions.map(v => <option key={v.id} value={v.id}>v{v.version_number}</option>)}
              </select>
              <select 
                value={modelB} 
                onChange={(e) => setModelB(e.target.value)}
                className="bg-bg-dark border border-border-glass rounded text-xs py-1 px-2 focus:outline-none text-orange-400"
              >
                <option value="gemini">Gemini 2.5</option>
                <option value="llama">LLaMA 70B</option>
              </select>
            </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 border-b border-border-glass font-mono text-[11px] text-text-muted/80 whitespace-pre-wrap">
            {versionB?.content || 'Select a version'}
          </div>

          <div className="h-[250px] shrink-0 bg-black/50 p-4 font-mono text-xs overflow-y-auto leading-relaxed relative border-t border-border-glass shadow-[inset_0_4px_20px_rgba(0,0,0,0.5)]">
            <h4 className="text-[10px] font-bold text-text-muted uppercase tracking-widest absolute top-2 left-3 flex items-center gap-1 opacity-50"><Zap size={10}/> Output B {scoreB !== null ? `· ${scoreB}/100` : ''}</h4>
            <div className="mt-4">
              {testingB ? (
                <div className="flex items-center gap-2 text-secondary"><Loader2 size={14} className="animate-spin" /></div>
              ) : outputB ? (
                <div>
                  <span className="text-gray-300">{outputB}</span>
                  {metaB && <p className="text-[10px] text-text-muted mt-2">{metaB}</p>}
                </div>
              ) : (
                <span className="text-text-muted/30">Awaiting execution...</span>
              )}
            </div>
          </div>
        </div>

      </div>
    </motion.div>
  );
};

export default CompareVersions;
