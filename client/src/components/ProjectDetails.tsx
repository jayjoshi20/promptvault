import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, Variants } from 'framer-motion';
import { ArrowLeft, Plus, Loader2, ArrowRight, FileText, Calendar, Trash2 } from 'lucide-react';
import api from '../api/api';

interface Project {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

interface Prompt {
  id: string;
  name: string;
  version_count: number;
  created_at: string;
  updated_at: string;
}

const ProjectDetails: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<Project | null>(null);
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPromptName, setNewPromptName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchProjectAndPrompts();
  }, [projectId]);

  const fetchProjectAndPrompts = async () => {
    try {
      const [projectRes, promptsRes] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get(`/projects/${projectId}/prompts`)
      ]);
      setProject(projectRes.data);
      setPrompts(promptsRes.data);
    } catch (err) {
      console.error('Failed to load project details', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromptName.trim()) return;

    try {
      setCreating(true);
      const response = await api.post(`/projects/${projectId}/prompts`, {
        name: newPromptName
      });
      setPrompts([response.data, ...prompts]);
      setIsModalOpen(false);
      setNewPromptName('');
    } catch (err) {
      alert('Failed to create prompt');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!window.confirm('Are you sure you want to delete this project and all its prompts?')) return;
    try {
      await api.delete(`/projects/${projectId}`);
      window.location.href = '/';
    } catch (err) {
      alert('Failed to delete project');
    }
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.05 } }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="animate-spin text-text-muted" size={24} />
      </div>
    );
  }

  if (!project) {
    return <div className="p-8 text-center text-text-muted">Project not found</div>;
  }

  return (
    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
      <div className="flex items-center gap-2 text-sm text-text-muted font-medium mb-8">
        <Link to="/" className="hover:text-text-main transition-colors flex items-center gap-1">
          <ArrowLeft size={16} /> Workspace
        </Link>
        <span>/</span>
        <span className="text-text-main">{project.name}</span>
      </div>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border-glass pb-8">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold mb-2 tracking-tight">{project.name}</h1>
          <p className="text-text-muted">{project.description || 'No description provided.'}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleDeleteProject} className="btn-secondary danger text-xs h-8 px-3">
            <Trash2 size={14} /> Delete
          </button>
          <button onClick={() => setIsModalOpen(true)} className="btn-primary text-xs h-8 px-4">
            <Plus size={14} /> New Prompt
          </button>
        </div>
      </div>

      {prompts.length === 0 ? (
        <div className="glass-card p-12 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full border border-border-glass bg-white/5 flex items-center justify-center text-text-muted mb-2">
            <FileText size={20} />
          </div>
          <h3 className="font-semibold text-text-main">No prompts yet</h3>
          <p className="text-sm text-text-muted max-w-sm mb-2">Create a new prompt to start tracking versions and testing against LLMs.</p>
          <button onClick={() => setIsModalOpen(true)} className="btn-primary text-xs"><Plus size={14}/> Create Prompt</button>
        </div>
      ) : (
        <motion.div variants={containerVariants} initial="hidden" animate="show" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {prompts.map((prompt) => (
            <motion.div key={prompt.id} variants={itemVariants}>
              <Link 
                to={`/projects/${projectId}/prompts/${prompt.id}`}
                className="glass-card p-5 flex items-center justify-between group block hover:bg-white/[0.02]"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-white/5 p-2.5 rounded-lg border border-border-glass text-text-muted group-hover:text-primary transition-colors">
                    <FileText size={18} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">{prompt.name}</h3>
                    <p className="text-[11px] text-text-muted font-mono mt-1">
                      {prompt.version_count || 0} versions • Updated {new Date(prompt.updated_at || prompt.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <ArrowRight size={16} className="text-text-muted opacity-0 -translate-x-2 transition-all group-hover:opacity-100 group-hover:translate-x-0" />
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card w-full max-w-md p-6"
          >
            <h2 className="text-xl font-semibold mb-4">Create New Prompt</h2>
            <form onSubmit={handleCreatePrompt} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">Prompt Name</label>
                <input
                  required autoFocus value={newPromptName}
                  onChange={(e) => setNewPromptName(e.target.value)}
                  className="w-full text-sm py-2 px-3 rounded-md"
                  placeholder="e.g., Customer Service Intro"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={creating} className="btn-primary text-sm min-w-[100px] justify-center">
                  {creating ? <Loader2 size={16} className="animate-spin" /> : 'Create'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
};

export default ProjectDetails;
