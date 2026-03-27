import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, LogOut, Plus, Search, User } from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const Navbar: React.FC = () => {
  const { user, logout, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="glass-nav sticky top-0 z-50 px-6 py-4">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <div className="bg-primary p-2 rounded-lg">
            <Box size={24} className="text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight outfit">PromptVault</span>
        </Link>

        {isAuthenticated ? (
          <div className="flex items-center gap-6">
            <div className="relative group">
              <input 
                type="text" 
                placeholder="Search prompts..." 
                className="bg-glass-bg border border-border-glass rounded-full py-2 px-10 focus:outline-none focus:border-primary transition-all w-64 group-hover:w-80"
              />
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
            </div>
            
            <button className="btn-primary">
              <Plus size={18} />
              New Project
            </button>

            <div className="flex items-center gap-3 pl-4 border-l border-border-glass">
              <Link to="/settings" className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white font-bold hover:opacity-80 transition-opacity focus:ring-2 focus:ring-primary focus:outline-none" title="Settings">
                {user?.name?.[0].toUpperCase() || <User size={20} />}
              </Link>
              <button 
                onClick={handleLogout}
                className="p-2 hover:bg-glass-bg rounded-lg transition-colors text-text-muted hover:text-red-400"
                title="Logout"
              >
                <LogOut size={20} />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <Link to="/login" className="px-4 py-2 text-text-muted hover:text-text-main transition-colors">Login</Link>
            <Link to="/register" className="btn-primary">Get Started</Link>
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
