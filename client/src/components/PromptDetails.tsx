import React, { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, Variants } from 'framer-motion';
import {
  Play, Save, History, Copy, Check, Loader2,
  Database, Zap, ArrowLeft, CheckCircle2, FlaskConical, Sliders,
  ShieldCheck, RotateCcw, Plus, Trash2
} from 'lucide-react';
import api from '../api/api';
import VersionDiff from './VersionDiff';

interface PromptVersion {
  id: string;
  version_number: number;
  content: string;
  description: string;
  is_active: boolean | number;
  can_rollback?: boolean;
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
  min_score?: number;
  production_model?: string | null;
  required_variables?: string[];
}

interface PromptCase {
  id: string;
  name: string;
  variables: Record<string, string>;
}

interface ReleaseStatus {
  can_promote: boolean;
  blockers: string[];
  case_count: number;
  min_score: number;
  production_version_id: string | null;
  production_model: string | null;
  required_variables: string[];
}

interface SuiteCaseResult {
  case_id: string;
  name: string;
  passed: boolean;
  error: string | null;
  candidate: null | {
    output: string;
    latency_ms: number;
    score: number | null;
    rationale: string | null;
  };
  baseline: null | {
    output: string;
    latency_ms: number;
    score: number | null;
  };
}

const PromptDetails: React.FC = () => {
  const { projectId, promptId } = useParams<{ projectId: string; promptId: string }>();

  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [versions, setVersions] = useState<PromptVersion[]>([]);
  const [activeVersion, setActiveVersion] = useState<PromptVersion | null>(null);
  const [content, setContent] = useState('');
  const [description, setDescription] = useState('');

  const [evaluationRubric, setEvaluationRubric] = useState('');
  const [minScore, setMinScore] = useState(70);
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
  const [evalRationale, setEvalRationale] = useState<string | null>(null);
  const [evalCriteria, setEvalCriteria] = useState<Array<{ name: string; score: number; note: string }>>([]);
  const [testMeta, setTestMeta] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [showDeployModal, setShowDeployModal] = useState(false);
  const [inputVariables, setInputVariables] = useState<Record<string, string>>({});
  const [parsedVariables, setParsedVariables] = useState<string[]>([]);

  const [cases, setCases] = useState<PromptCase[]>([]);
  const [caseName, setCaseName] = useState('');
  const [caseVariables, setCaseVariables] = useState<Record<string, string>>({});
  const [release, setRelease] = useState<ReleaseStatus | null>(null);
  const [suiteModel, setSuiteModel] = useState<'gemini' | 'llama'>('gemini');
  const [runningSuite, setRunningSuite] = useState(false);
  const [suiteSummary, setSuiteSummary] = useState<string | null>(null);
  const [suitePassed, setSuitePassed] = useState<boolean | null>(null);
  const [suiteCases, setSuiteCases] = useState<SuiteCaseResult[]>([]);
  const [promoting, setPromoting] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [calls, setCalls] = useState<any[]>([]);

  const productionVersion = useMemo(
    () => versions.find((version) => !!version.is_active) || null,
    [versions]
  );
  const hasUnsavedChanges = !!activeVersion && (
    content !== activeVersion.content ||
    description !== (activeVersion.description || '') ||
    temperature !== (activeVersion.temperature ?? 0.7) ||
    maxTokens !== (activeVersion.max_tokens ?? 2048) ||
    topP !== (activeVersion.top_p ?? 1.0)
  );

  useEffect(() => {
    if (promptId) fetchData();
  }, [promptId]);

  useEffect(() => {
    const regex = /\{\{([^}]+)\}\}/g;
    const matches = Array.from(content.matchAll(regex)).map((match) => match[1]);
    const uniqueVars = Array.from(new Set(matches));
    setParsedVariables(uniqueVars);
    setInputVariables((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (!uniqueVars.includes(key)) delete next[key];
      });
      return next;
    });
    setCaseVariables((prev) => {
      const next: Record<string, string> = {};
      uniqueVars.forEach((key) => {
        next[key] = prev[key] || '';
      });
      return next;
    });
  }, [content]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [promptRes, versionsRes, casesRes, resultsRes, callsRes] = await Promise.all([
        api.get(`/prompts/${promptId}`),
        api.get(`/prompts/${promptId}/versions`),
        api.get(`/prompts/${promptId}/cases`),
        api.get(`/prompts/${promptId}/results`),
        api.get(`/prompts/${promptId}/calls`),
      ]);

      setPrompt(promptRes.data);
      setEvaluationRubric(promptRes.data?.evaluation_rubric || '');
      setMinScore(promptRes.data?.min_score ?? 70);
      setVersions(versionsRes.data);
      setCases(casesRes.data);
      setResults(resultsRes.data);
      setCalls(callsRes.data);

      const selected = versionsRes.data.find((version: PromptVersion) => version.id === activeVersion?.id)
        || versionsRes.data[0];
      if (selected) {
        setActiveVersion(selected);
        setContent(selected.content);
        setDescription(selected.description || '');
        setTemperature(selected.temperature ?? 0.7);
        setMaxTokens(selected.max_tokens ?? 2048);
        setTopP(selected.top_p ?? 1.0);
        await refreshRelease(selected.id);
        await loadLatestSuite(selected.id);
      } else {
        setActiveVersion(null);
        await refreshRelease(null);
        setSuiteCases([]);
        setSuiteSummary(null);
        setSuitePassed(null);
      }
    } catch (err) {
      console.error('Failed to load prompt details', err);
    } finally {
      setLoading(false);
    }
  };

  const loadLatestSuite = async (versionId: string) => {
    const response = await api.get(`/prompts/${promptId}/suite/latest`, {
      params: { versionId },
    });
    if (!response.data) {
      setSuiteCases([]);
      setSuiteSummary(null);
      setSuitePassed(null);
      return;
    }
    setSuitePassed(!!response.data.passed);
    setSuiteSummary(response.data.summary || null);
    setSuiteCases(response.data.cases || []);
  };

  const refreshRelease = async (versionId: string | null) => {
    const response = await api.get(`/prompts/${promptId}/release`, {
      params: versionId ? { versionId } : {},
    });
    setRelease(response.data);
  };

  const handleSaveVersion = async () => {
    try {
      setSaving(true);
      setActionError(null);
      const response = await api.post(`/prompts/${promptId}/versions`, {
        content,
        description,
        temperature,
        max_tokens: maxTokens,
        top_p: topP,
      });
      const newVersion = response.data;
      setVersions([newVersion, ...versions]);
      setActiveVersion(newVersion);
      setSuiteSummary(null);
      setSuitePassed(null);
      setSuiteCases([]);
      await refreshRelease(newVersion.id);
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to save draft');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRubric = async () => {
    try {
      setSavingRubric(true);
      const response = await api.put(`/prompts/${promptId}`, {
        evaluation_rubric: evaluationRubric,
        min_score: minScore,
      });
      setPrompt(response.data);
      setRubricSaved(true);
      setTimeout(() => setRubricSaved(false), 2000);
      if (activeVersion) await refreshRelease(activeVersion.id);
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to save rubric');
    } finally {
      setSavingRubric(false);
    }
  };

  const handleRunTest = async (model: string) => {
    try {
      setTesting(true);
      setTestOutput(null);
      setEvalScore(null);
      setEvalRationale(null);
      setEvalCriteria([]);
      setTestMeta(null);
      setActionError(null);
      const response = await api.post('/test', {
        promptVersionId: activeVersion?.id,
        model,
        content,
        variables: inputVariables,
        evaluation_rubric: evaluationRubric,
        temperature,
        max_tokens: maxTokens,
        top_p: topP,
      });
      setTestOutput(response.data.output);
      setEvalScore(response.data.score ?? null);
      setEvalRationale(response.data.rationale || null);
      setEvalCriteria(response.data.criteria || []);
      setTestMeta(`${response.data.latency_ms} ms${response.data.tokens_used ? ` · ${response.data.tokens_used} tokens` : ''}`);
      const resultsRes = await api.get(`/prompts/${promptId}/results`);
      setResults(resultsRes.data);
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Test failed');
    } finally {
      setTesting(false);
    }
  };

  const handleAddCase = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      setActionError(null);
      const response = await api.post(`/prompts/${promptId}/cases`, {
        name: caseName,
        variables: caseVariables,
      });
      setCases([...cases, response.data]);
      setCaseName('');
      setCaseVariables((prev) => {
        const cleared: Record<string, string> = {};
        Object.keys(prev).forEach((key) => {
          cleared[key] = '';
        });
        return cleared;
      });
      if (activeVersion) await refreshRelease(activeVersion.id);
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to add case');
    }
  };

  const handleDeleteCase = async (caseId: string) => {
    try {
      await api.delete(`/prompts/${promptId}/cases/${caseId}`);
      setCases(cases.filter((item) => item.id !== caseId));
      if (activeVersion) await refreshRelease(activeVersion.id);
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Failed to delete case');
    }
  };

  const handleRunSuite = async () => {
    if (!activeVersion) return;
    try {
      setRunningSuite(true);
      setActionError(null);
      const response = await api.post(`/prompts/${promptId}/suite`, {
        versionId: activeVersion.id,
        model: suiteModel,
      });
      setSuitePassed(response.data.passed);
      setSuiteSummary(response.data.summary);
      setSuiteCases(response.data.cases || []);
      await refreshRelease(activeVersion.id);
      const resultsRes = await api.get(`/prompts/${promptId}/results`);
      setResults(resultsRes.data);
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Suite run failed');
    } finally {
      setRunningSuite(false);
    }
  };

  const handlePromote = async () => {
    if (!activeVersion) return;
    try {
      setPromoting(true);
      setActionError(null);
      await api.post(`/prompts/${promptId}/versions/${activeVersion.id}/promote`);
      await fetchData();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Promotion blocked');
    } finally {
      setPromoting(false);
    }
  };

  const handleRollback = async (versionId: string) => {
    try {
      setActionError(null);
      await api.post(`/prompts/${promptId}/versions/${versionId}/activate`);
      await fetchData();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Rollback failed');
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, scale: 0.98 },
    show: { opacity: 1, scale: 1, transition: { type: 'tween', duration: 0.2 } },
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

      {actionError && (
        <div className="text-xs text-red-300 border border-red-500/30 bg-red-500/10 rounded px-3 py-2">
          {actionError}
        </div>
      )}

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-0">
        <div className="lg:col-span-3 flex flex-col gap-6 min-h-0">
          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col flex-1 min-h-[300px]">
            <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
              <div className="flex items-center gap-2 text-text-main font-medium text-sm ml-2">
                <Database size={16} className="text-secondary" />
                System Prompt
                {activeVersion && (
                  <span className="text-[10px] font-mono text-text-muted">
                    v{activeVersion.version_number} {activeVersion.is_active ? '· production' : '· draft'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={handleCopy} className="p-1.5 hover:bg-white/10 rounded transition-colors text-text-muted hover:text-text-main" title="Copy to clipboard">
                  {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
                </button>
                <button onClick={handleSaveVersion} disabled={saving || !content.trim() || (!!activeVersion && !hasUnsavedChanges)} className="btn-primary text-xs h-7 px-3">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Save draft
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
                placeholder="Draft note (e.g., 'Tightened refusal rule')"
                className="w-full bg-transparent text-xs focus:outline-none placeholder:text-text-muted/40 font-mono"
              />
            </div>
          </motion.div>

          {productionVersion && (
            <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium">Diff against production v{productionVersion.version_number}</h2>
                <span className="text-[10px] font-mono text-text-muted">
                  {prompt?.production_model ? `Pinned model: ${prompt.production_model}` : 'No model pinned yet'}
                </span>
              </div>
              <VersionDiff previous={productionVersion.content} current={content} />
            </motion.div>
          )}

          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col shrink-0 min-h-[120px]">
            <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
              <div className="flex items-center gap-2 text-text-main font-medium text-sm ml-2">
                <FlaskConical size={16} className="text-purple-400" />
                Auto-Evaluation Rubric
              </div>
              <div className="flex items-center gap-2">
                <label className="text-[10px] font-mono text-text-muted flex items-center gap-2">
                  Min score
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={minScore}
                    onChange={(e) => setMinScore(Number(e.target.value))}
                    className="w-16 bg-bg-dark border border-border-glass rounded py-1 px-2 text-xs"
                  />
                </label>
                <button onClick={handleSaveRubric} disabled={savingRubric} className="btn-secondary text-xs h-7 px-3 border-purple-500/30 text-purple-400 hover:bg-purple-500/10">
                  {savingRubric ? <Loader2 size={14} className="animate-spin" /> : rubricSaved ? <CheckCircle2 size={14} /> : <Save size={14} />}
                  {rubricSaved ? 'Saved' : 'Save Rubric'}
                </button>
              </div>
            </div>
            <textarea
              value={evaluationRubric}
              onChange={(e) => setEvaluationRubric(e.target.value)}
              className="flex-1 bg-transparent p-4 font-sans text-xs leading-relaxed focus:outline-none resize-none text-text-muted hover:text-text-main transition-colors"
              placeholder="e.g., Must be polite, stay under 100 words, and never apologize."
            />
          </motion.div>

          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col shrink-0">
            <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
              <div className="flex items-center gap-2 text-text-main font-medium text-sm ml-2">
                <ShieldCheck size={16} className="text-green-400" />
                Release gate
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={suiteModel}
                  onChange={(e) => setSuiteModel(e.target.value as 'gemini' | 'llama')}
                  className="bg-bg-dark border border-border-glass rounded text-xs py-1 px-2"
                >
                  <option value="gemini">Gemini 2.5</option>
                  <option value="llama">LLaMA 70B</option>
                </select>
                <button onClick={handleRunSuite} disabled={runningSuite || !activeVersion} className="btn-secondary text-xs h-7 px-3">
                  {runningSuite ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                  Run suite
                </button>
                <button
                  onClick={handlePromote}
                  disabled={promoting || !release?.can_promote || !!activeVersion?.is_active || hasUnsavedChanges}
                  className="btn-primary text-xs h-7 px-3"
                >
                  {promoting ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                  Promote
                </button>
              </div>
            </div>

            <div className="p-4 space-y-4">
              <p className="text-xs text-text-muted">
                Saving keeps a draft. Production changes only after this draft passes the golden cases
                {evaluationRubric ? ` at or above ${minScore}` : ''}.
              </p>
              {release && !release.can_promote && (
                <ul className="text-xs text-amber-200 space-y-1">
                  {release.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
                </ul>
              )}
              {hasUnsavedChanges && (
                <p className="text-xs text-amber-200">Save the current edits as a draft before running the suite or promoting.</p>
              )}
              {release?.can_promote && !activeVersion?.is_active && !hasUnsavedChanges && (
                <p className="text-xs text-green-300">This draft passed the suite and can be promoted.</p>
              )}
              {suiteSummary && suitePassed && (
                <p className="text-xs text-green-300">{suiteSummary}</p>
              )}

              <form onSubmit={handleAddCase} className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  value={caseName}
                  onChange={(e) => setCaseName(e.target.value)}
                  placeholder="Case name"
                  className="bg-bg-dark border border-border-glass rounded py-1.5 px-3 text-xs"
                  required
                />
                <button type="submit" className="btn-secondary text-xs h-8 px-3 w-fit">
                  <Plus size={14} /> Add case
                </button>
                {parsedVariables.map((variable) => (
                  <input
                    key={variable}
                    value={caseVariables[variable] || ''}
                    onChange={(e) => setCaseVariables((prev) => ({ ...prev, [variable]: e.target.value }))}
                    placeholder={`{{${variable}}}`}
                    className="bg-bg-dark border border-border-glass rounded py-1.5 px-3 text-xs font-mono"
                  />
                ))}
              </form>

              <div className="space-y-2">
                {cases.length === 0 ? (
                  <p className="text-xs text-text-muted">No golden cases yet.</p>
                ) : cases.map((promptCase) => (
                  <div key={promptCase.id} className="flex items-start justify-between gap-3 border border-border-glass rounded px-3 py-2">
                    <div>
                      <p className="text-xs font-medium">{promptCase.name}</p>
                      <p className="text-[11px] font-mono text-text-muted">
                        {Object.keys(promptCase.variables).length === 0
                          ? 'No variables'
                          : Object.entries(promptCase.variables).map(([key, value]) => `${key}=${value}`).join(' · ')}
                      </p>
                    </div>
                    <button onClick={() => handleDeleteCase(promptCase.id)} className="text-text-muted hover:text-red-400" title="Delete case">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {suiteCases.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="text-text-muted">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Case</th>
                        <th className="py-2 pr-3 font-medium">Candidate</th>
                        <th className="py-2 pr-3 font-medium">Production</th>
                        <th className="py-2 font-medium">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {suiteCases.map((row) => (
                        <tr key={row.case_id} className="border-t border-border-glass align-top">
                          <td className="py-2 pr-3">{row.name}</td>
                          <td className="py-2 pr-3 font-mono">
                            {row.candidate ? `${row.candidate.score ?? '—'} · ${row.candidate.latency_ms} ms` : row.error}
                            {row.candidate?.rationale && <div className="text-text-muted mt-1 font-sans">{row.candidate.rationale}</div>}
                          </td>
                          <td className="py-2 pr-3 font-mono">
                            {row.baseline ? `${row.baseline.score ?? '—'} · ${row.baseline.latency_ms} ms` : '—'}
                          </td>
                          <td className={`py-2 ${row.passed ? 'text-green-300' : 'text-red-300'}`}>{row.passed ? 'Pass' : 'Fail'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>

          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col shrink-0 min-h-[300px]">
            <div className="p-3 border-b border-border-glass flex items-center justify-between bg-white/[0.01]">
              <div className="flex items-center gap-2 text-text-main font-medium text-sm ml-2">
                <Zap size={16} className="text-yellow-400" />
                Playground
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => handleRunTest('gemini')} disabled={testing || !activeVersion} className="btn-secondary text-xs h-7 px-3 hover:text-blue-400 hover:border-blue-400/50">
                  <Play size={14} /> Gemini 2.5
                </button>
                <button onClick={() => handleRunTest('llama')} disabled={testing || !activeVersion} className="btn-secondary text-xs h-7 px-3 hover:text-orange-400 hover:border-orange-400/50">
                  <Play size={14} /> LLaMA 70B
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
                    {parsedVariables.map((variable) => (
                      <input
                        key={variable}
                        type="text"
                        value={inputVariables[variable] || ''}
                        onChange={(e) => setInputVariables((prev) => ({ ...prev, [variable]: e.target.value }))}
                        className="w-full bg-bg-dark border border-border-glass hover:border-border-hover focus:border-primary rounded py-1.5 px-3 text-xs transition-colors font-mono"
                        placeholder={`{{${variable}}}`}
                      />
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
                {testMeta && <p className="text-[10px] font-mono text-text-muted">{testMeta}</p>}
                <div className="flex-1 bg-black/50 rounded border border-border-glass p-3 font-mono text-xs overflow-y-auto">
                  {testing ? (
                    <div className="flex items-center gap-2 text-primary">
                      <Loader2 size={14} className="animate-spin" /> Generating and grading...
                    </div>
                  ) : testOutput ? (
                    <div className="whitespace-pre-wrap leading-relaxed text-gray-300">{testOutput}</div>
                  ) : (
                    <div className="text-text-muted/50">Save a draft, then run a model.</div>
                  )}
                </div>
                {evalRationale && <p className="text-xs text-text-muted">{evalRationale}</p>}
                {evalCriteria.length > 0 && (
                  <ul className="text-[11px] space-y-1">
                    {evalCriteria.map((criterion) => (
                      <li key={criterion.name} className="text-text-muted">
                        <span className="text-text-main">{criterion.name}</span> · {criterion.score} · {criterion.note}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card p-4 space-y-3">
            <h2 className="text-sm font-medium">Recent tests</h2>
            {results.length === 0 ? (
              <p className="text-xs text-text-muted">No test runs yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {results.slice(0, 8).map((result) => (
                  <div key={result.id} className="border border-border-glass rounded px-3 py-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-text-muted">
                      <span>v{result.version_number} · {result.model}{result.side ? ` · ${result.side}` : ''}</span>
                      <span>{result.score ?? '—'} · {result.latency_ms} ms</span>
                    </div>
                    {result.score_rationale && <p className="text-xs text-text-muted mt-1">{result.score_rationale}</p>}
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card p-4 space-y-3">
            <h2 className="text-sm font-medium">Production calls</h2>
            {calls.length === 0 ? (
              <p className="text-xs text-text-muted">No production calls yet.</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {calls.map((call) => (
                  <div key={call.id} className="border border-border-glass rounded px-3 py-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-text-muted">
                      <span>
                        {call.version_number ? `v${call.version_number}` : 'no version'} · {call.model || 'unknown'} · {call.status}
                      </span>
                      <span>{call.latency_ms ? `${call.latency_ms} ms` : ''}</span>
                    </div>
                    <p className="text-xs text-text-muted mt-1 line-clamp-2">{call.error || call.output}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        </div>

        <div className="lg:col-span-1 flex flex-col gap-6 h-full">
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
                <input type="range" min="0" max="1" step="0.1" value={temperature} onChange={(e) => setTemperature(parseFloat(e.target.value))} className="w-full h-1 bg-border-glass rounded-lg appearance-none cursor-pointer accent-primary" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Max Tokens</label>
                  <span className="text-xs font-mono text-primary">{maxTokens}</span>
                </div>
                <input type="range" min="128" max="8192" step="128" value={maxTokens} onChange={(e) => setMaxTokens(parseInt(e.target.value))} className="w-full h-1 bg-border-glass rounded-lg appearance-none cursor-pointer accent-primary" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Top P</label>
                  <span className="text-xs font-mono text-primary">{topP}</span>
                </div>
                <input type="range" min="0" max="1" step="0.05" value={topP} onChange={(e) => setTopP(parseFloat(e.target.value))} className="w-full h-1 bg-border-glass rounded-lg appearance-none cursor-pointer accent-primary" />
              </div>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} initial="hidden" animate="show" className="glass-card flex flex-col flex-1 min-h-[300px]">
            <div className="p-4 border-b border-border-glass flex items-center gap-2 bg-white/[0.01]">
              <History size={16} className="text-secondary" />
              <h2 className="font-semibold text-sm">Drafts</h2>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {versions.map((version) => (
                <div
                  key={version.id}
                  className={`w-full text-left p-3 rounded transition-all flex flex-col gap-1 border ${
                    activeVersion?.id === version.id ? 'bg-white/10 border-white/20' : 'hover:bg-white/5 border-transparent'
                  }`}
                >
                  <button
                    onClick={() => {
                      setActiveVersion(version);
                      setContent(version.content);
                      setDescription(version.description || '');
                      setTemperature(version.temperature ?? 0.7);
                      setMaxTokens(version.max_tokens ?? 2048);
                      setTopP(version.top_p ?? 1.0);
                      setSuiteSummary(null);
                      setSuiteCases([]);
                      refreshRelease(version.id);
                      loadLatestSuite(version.id);
                    }}
                    className="text-left"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs text-text-main">v{version.version_number}</span>
                      <span className="text-[10px] text-text-muted font-mono">{new Date(version.created_at).toLocaleDateString()}</span>
                    </div>
                    <p className="text-[11px] text-text-muted truncate">{version.description || 'Draft'}</p>
                  </button>
                  <div className="flex items-center gap-2 mt-1">
                    {version.is_active ? (
                      <span className="text-[9px] bg-primary/20 text-white border border-primary/30 px-1 py-0.5 rounded font-mono">PRODUCTION</span>
                    ) : version.can_rollback ? (
                      <button onClick={() => handleRollback(version.id)} className="text-[10px] text-text-muted hover:text-text-main flex items-center gap-1">
                        <RotateCcw size={10} /> Roll back
                      </button>
                    ) : (
                      <span className="text-[9px] text-text-muted font-mono">DRAFT</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      </div>

      {showDeployModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass-card max-w-2xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border-glass pb-4">
              <h2 className="text-xl font-bold flex items-center gap-2 text-white">
                <Zap className="text-secondary" /> Deploy Prompt
              </h2>
              <button onClick={() => setShowDeployModal(false)} className="text-text-muted hover:text-white transition-colors">✕</button>
            </div>

            <p className="text-sm text-text-muted leading-relaxed">
              External apps call the production version only. Saving a draft does not change this endpoint.
            </p>

            <div className="text-xs text-text-muted space-y-1">
              <p>Production model: <span className="text-text-main font-mono">{prompt?.production_model || 'not promoted yet'}</span></p>
              <p>Required variables: <span className="text-text-main font-mono">{((prompt?.required_variables && prompt.required_variables.length > 0) ? prompt.required_variables : parsedVariables).join(', ') || 'none'}</span></p>
            </div>

            <div className="space-y-2 pt-2">
              <label className="text-[10px] font-bold text-text-muted uppercase tracking-widest pl-1">cURL Example</label>
              <pre className="bg-black/80 p-4 rounded border border-border-glass text-[11px] font-mono text-primary overflow-x-auto leading-relaxed">
{`curl -X POST http://localhost:5001/api/public/execute/${promptId} \\
  -H "Authorization: Bearer <YOUR_WORKSPACE_KEY>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "variables": {
${parsedVariables.map((variable) => `      "${variable}": "value"`).join(',\n')}
    }
  }'`}
              </pre>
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
