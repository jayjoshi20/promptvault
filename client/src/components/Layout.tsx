import React from 'react';
import Sidebar from './Sidebar';
import { useAuthStore } from '../store/authStore';

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuthStore();

  return (
    <div className="min-h-screen bg-bg-dark text-text-main flex font-sans selection:bg-primary/30">
      {isAuthenticated && <Sidebar />}
      <div className="flex flex-col flex-1 min-w-0 h-screen overflow-y-auto">
        {/* Dynamic ambient header background */}
        <div className="absolute top-0 left-0 right-0 h-64 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none z-0 mix-blend-screen" />
        
        <main className="flex-1 w-full max-w-6xl mx-auto px-8 py-10 relative z-10 w-full animate-in fade-in duration-500">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
