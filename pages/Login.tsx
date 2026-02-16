
import React, { useState } from 'react';
import { Lock, User, ArrowRight, LayoutDashboard } from 'lucide-react';
import { authenticateUser, getCompanyProfile } from '../services/erpService';
import { User as UserType } from '../types';

interface LoginProps {
  onLogin: (user: UserType) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const company = getCompanyProfile();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!username || !password) {
      setError('Please enter both username and password');
      return;
    }

    try {
      const user = authenticateUser(username, password);
      if (user) {
        onLogin(user);
      } else {
        setError('Invalid username or password');
      }
    } catch (err: any) {
      setError(err.message || 'Login Failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Background Image with Blur */}
      <div className="absolute inset-0 z-0">
        <img 
          src="./wallpaper.jpg" 
          alt="Professional ERP Dashboard Background" 
          className="w-full h-full object-cover filter blur-[2px] scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-slate-900/90 via-slate-800/80 to-blue-900/40 mix-blend-multiply"></div>
      </div>

      <div className="relative z-10 w-full max-w-md mx-4">
        {/* Main Card */}
        <div className="bg-white/95 backdrop-blur-xl p-8 rounded-2xl shadow-2xl border border-white/20 relative overflow-hidden">
          
          {/* Decorative Top Accent */}
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-blue-600 to-cyan-500"></div>

          <div className="text-center mb-8 pt-2">
            <div className="flex justify-center mb-6">
              {/* Logo Area */}
              <div className="relative group">
                <img 
                  src={company.logoUrl || "/logo.png"} 
                  alt={company.name} 
                  className="h-24 w-auto object-contain mx-auto drop-shadow-md"
                  onError={(e) => {
                    const target = e.currentTarget as any;
                    target.style.display = 'none';
                    if (target.nextElementSibling) {
                      target.nextElementSibling.classList.remove('hidden');
                    }
                  }}
                />
                {/* Fallback if logo.png is missing */}
                <div className="hidden bg-gradient-to-br from-blue-600 to-blue-700 p-4 rounded-2xl shadow-lg shadow-blue-600/30 mx-auto w-16 h-16 flex items-center justify-center">
                  <LayoutDashboard className="w-8 h-8 text-white" />
                </div>
              </div>
            </div>
            <h1 className="text-3xl font-extrabold font-brand text-gray-900 tracking-tight">{company.name}</h1>
            <p className="text-gray-500 mt-2 text-sm font-medium tracking-wide">Enterprise Resource Planning</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">Username</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUsername((e.target as any).value)}
                  className="block w-full pl-10 pr-3 py-3 bg-white border border-gray-200 rounded-lg text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none font-medium"
                  placeholder="Username"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700 uppercase tracking-wider ml-1">Password</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                </div>
                <input
                  type="password"
                  value={password}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword((e.target as any).value)}
                  className="block w-full pl-10 pr-3 py-3 bg-white border border-gray-200 rounded-lg text-gray-900 placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none font-medium"
                  placeholder="Password"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-sm font-semibold rounded-lg text-center animate-pulse flex items-center justify-center">
                <span className="mr-2">⚠️</span> {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full flex items-center justify-center py-3.5 px-4 border border-transparent rounded-lg shadow-lg shadow-blue-600/30 text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all transform hover:scale-[1.02] active:scale-[0.98] mt-2 font-brand"
            >
              Access Dashboard
              <ArrowRight className="ml-2 h-4 w-4" />
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-gray-100 text-center">
             <div className="flex justify-between items-center text-xs text-gray-400 font-medium mb-4">
               <span>v2.0.0 (Hybrid Sync)</span>
               <span>&copy; {company.name}</span>
             </div>
             <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-1">
                DEVELOPED BY PASHA ERP
             </p>
             <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest opacity-60">
                © 2025–2026 PASHA ERP. All rights reserved.
             </p>
             <p className="text-[9px] font-bold text-gray-400 mt-1">
                +92-3119212031
             </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
