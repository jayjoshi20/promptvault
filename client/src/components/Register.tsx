import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { UserPlus, Mail, Lock, User, Loader2, AlertCircle } from 'lucide-react';
import api from '../api/api';
import { useAuthStore } from '../store/authStore';

const Register: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await api.post('/auth/register', { name, email, password });
      login(response.data);
      navigate('/');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-8 glass-card animate-in slide-in-from-bottom-4 duration-500">
      <div className="text-center mb-10">
        <h1 className="text-3xl outfit font-bold mb-2">Create Account</h1>
        <p className="text-text-muted">Join PromptVault to start managing your prompts.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-lg flex items-start gap-3 animate-in fade-in zoom-in-95">
            <AlertCircle size={20} className="shrink-0 mt-0.5" />
            <p className="text-sm">{error}</p>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium text-text-muted">Full Name</label>
          <div className="relative">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-glass-bg border border-border-glass rounded-lg py-3 px-11 focus:outline-none focus:border-primary transition-all"
              placeholder="John Doe"
            />
            <User size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-text-muted">Email Address</label>
          <div className="relative">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-glass-bg border border-border-glass rounded-lg py-3 px-11 focus:outline-none focus:border-primary transition-all"
              placeholder="you@example.com"
            />
            <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-text-muted">Password</label>
          <div className="relative">
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-glass-bg border border-border-glass rounded-lg py-3 px-11 focus:outline-none focus:border-primary transition-all"
              placeholder="••••••••"
            />
            <Lock size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
          </div>
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="w-full btn-primary py-3 justify-center text-lg mt-4"
        >
          {loading ? <Loader2 className="animate-spin" size={20} /> : <UserPlus size={20} />}
          {loading ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <p className="text-center mt-8 text-text-muted">
        Already have an account?{' '}
        <Link to="/login" className="text-primary hover:underline">Sign in</Link>
      </p>
    </div>
  );
};

export default Register;
