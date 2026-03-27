import React, { useState, useEffect } from 'react';
import { motion, Variants } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Folder, Plus, Calendar, ArrowRight, Loader2, Download, Activity, Database, Zap } from 'lucide-react';
import api from '../api/api';

interface Project {
  id: string;
  name: string;
  description: string;
  created_at: string;
}

interface AnalyticsData {
  totalProjects: number;
  totalPrompts: number;
  testsRun: number;
  tokensUsed: number;
}

const Dashboard: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchProjects();
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const response = await api.get('/analytics');
      setAnalytics(response.data);
    } catch (err) {
      console.error('Failed to load analytics', err);
    }
  };

  const handleExport = async () => {
    try {
      setDownloading(true);
      const response = await api.get('/export');
      const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `promptvault-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to export data');
    } finally {
      setDownloading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const response = await api.get('/projects');
      setProjects(response.data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;

    try {
      setCreating(true);
      const response = await api.post('/projects', {
        name: newProjectName,
        description: newProjectDesc
      });
      setProjects([response.data, ...projects]);
      setIsModalOpen(false);
      setNewProjectName('');
      setNewProjectDesc('');
      fetchAnalytics();
    } catch (err: any) {
      alert('Failed to create project');
    } finally {
      setCreating(false);
    }
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.05 }
    }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="animate-spin text-text-muted" size={24} />
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-10"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border-glass pb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1 tracking-tight">Overview</h1>
          <p className="text-text-muted text-sm">Your workspace analytics and active projects.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={handleExport} disabled={downloading} className="btn-secondary text-xs px-3 py-1.5 h-8">
            {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            Export Map
          </button>
          <button onClick={() => setIsModalOpen(true)} className="btn-primary text-xs px-4 h-8">
            <Plus size={14} /> New Project
          </button>
        </div>
      </div>

      {analytics && (
        <motion.div 
          variants={containerVariants} initial="hidden" animate="show"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <motion.div variants={itemVariants} className="glass-card p-5 group flex items-center justify-between">
            <div>
              <p className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1">Projects</p>
              <p className="text-3xl font-bold tracking-tight">{analytics.totalProjects}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-500 group-hover:scale-110 transition-transform"><Folder size={18}/></div>
          </motion.div>
          
          <motion.div variants={itemVariants} className="glass-card p-5 group flex items-center justify-between">
            <div>
              <p className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1">Prompts</p>
              <p className="text-3xl font-bold tracking-tight">{analytics.totalPrompts}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-purple-500/10 flex items-center justify-center text-purple-500 group-hover:scale-110 transition-transform"><Database size={18}/></div>
          </motion.div>

          <motion.div variants={itemVariants} className="glass-card p-5 group flex items-center justify-between">
            <div>
              <p className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1">Tests Run</p>
              <p className="text-3xl font-bold tracking-tight">{analytics.testsRun}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center text-green-500 group-hover:scale-110 transition-transform"><Activity size={18}/></div>
          </motion.div>

          <motion.div variants={itemVariants} className="glass-card p-5 group flex items-center justify-between">
            <div>
              <p className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1">Tokens Used</p>
              <p className="text-3xl font-bold tracking-tight">{analytics.tokensUsed.toLocaleString()}</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-orange-500/10 flex items-center justify-center text-orange-500 group-hover:scale-110 transition-transform"><Zap size={18}/></div>
          </motion.div>
        </motion.div>
      )}

      <div>
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Folder size={16} className="text-text-muted" /> Recent Projects
        </h2>
        
        {projects.length === 0 ? (
          <div className="glass-card p-12 text-center flex flex-col items-center gap-3">
            <div className="w-12 h-12 rounded-full border border-border-glass bg-white/5 flex items-center justify-center text-text-muted mb-2">
              <Folder size={20} />
            </div>
            <h3 className="font-semibold text-text-main">No projects found</h3>
            <p className="text-sm text-text-muted max-w-sm mb-2">Create your first project to organize prompts and start testing.</p>
            <button onClick={() => setIsModalOpen(true)} className="btn-primary text-xs"><Plus size={14}/> Create Project</button>
          </div>
        ) : (
          <motion.div 
            variants={containerVariants} initial="hidden" animate="show"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {projects.map((project) => (
              <motion.div key={project.id} variants={itemVariants}>
                <Link to={`/projects/${project.id}`} className="glass-card p-5 flex flex-col h-full group block hover:bg-white/[0.02]">
                  <div className="flex items-start justify-between mb-4">
                    <h3 className="font-semibold text-[15px] group-hover:text-primary transition-colors truncate pr-4">{project.name}</h3>
                    <ArrowRight size={16} className="text-text-muted opacity-0 -translate-x-2 transition-all group-hover:opacity-100 group-hover:translate-x-0 shrink-0" />
                  </div>
                  
                  <p className="text-text-muted text-sm line-clamp-2 mb-6 flex-1">
                    {project.description || 'No description provided.'}
                  </p>

                  <div className="flex items-center gap-2 text-[11px] text-text-muted font-mono bg-white/5 w-fit px-2 py-1 rounded">
                    <Calendar size={12} />
                    {new Date(project.created_at).toLocaleDateString()}
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card w-full max-w-md p-6"
          >
            <h2 className="text-xl font-semibold mb-4">Create New Project</h2>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">Project Name</label>
                <input
                  required autoFocus value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full text-sm py-2 px-3 rounded-md"
                  placeholder="e.g., Support Assistant"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">Description</label>
                <textarea
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  className="w-full text-sm py-2 px-3 rounded-md min-h-[80px]"
                  placeholder="What is this project for?"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="btn-secondary text-sm">Cancel</button>
                <button type="submit" disabled={creating} className="btn-primary text-sm min-w-[100px] justify-center">
                  {creating ? <Loader2 size={16} className="animate-spin" /> : 'Create Project'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </motion.div>
  );
};

export default Dashboard;
