import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Box, LayoutDashboard, Settings, LogOut, Plus, Search } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const Sidebar: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!isAuthenticated) return null;

  return (
    <aside className="w-64 border-r border-border-glass bg-[#050505] h-screen flex flex-col sticky top-0 flex-shrink-0 animate-in slide-in-from-left duration-500 z-50">
      <div className="p-6 border-b border-border-glass/50 flex items-center justify-between">
        <NavLink to="/" className="flex items-center gap-2 group">
          <div className="bg-primary/20 p-1.5 rounded-md border border-primary/30 group-hover:bg-primary transition-colors">
            <Box size={20} className="text-primary group-hover:text-white transition-colors" />
          </div>
          <span className="font-bold tracking-tight outfit">PromptVault</span>
        </NavLink>
      </div>

      <div className="px-4 py-4">
        <div className="relative group mb-6">
          <input 
            type="text" 
            placeholder="Search prompts..." 
            className="w-full bg-white/5 border border-border-glass rounded-lg py-1.5 pr-3 pl-9 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all text-text-main placeholder:text-text-muted/50"
          />
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-text-muted/50 font-mono border border-border-glass px-1 rounded">⌘K</div>
        </div>

        <div className="text-xs font-semibold text-text-muted/50 tracking-wider mb-2 px-2 uppercase">Workspace</div>
        <nav className="space-y-1">
          <NavLink 
            to="/" 
            className={({ isActive }) => `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-primary/10 text-primary' : 'text-text-muted hover:text-text-main hover:bg-white/5'}`}
          >
            <LayoutDashboard size={16} />
            Dashboard
          </NavLink>
          <NavLink 
            to="/settings" 
            className={({ isActive }) => `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-primary/10 text-primary' : 'text-text-muted hover:text-text-main hover:bg-white/5'}`}
          >
            <Settings size={16} />
            API Keys
          </NavLink>
        </nav>
      </div>

      <div className="mt-auto p-4 border-t border-border-glass/50">
        <div className="flex items-center justify-between px-2 py-2">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold text-sm shrink-0">
              {user?.name?.[0].toUpperCase() || 'U'}
            </div>
            <div className="truncate">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-[10px] text-text-muted truncate">{user?.email}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="p-1.5 hover:bg-white/10 rounded-md transition-colors text-text-muted hover:text-red-400 shrink-0"
            title="Logout"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
