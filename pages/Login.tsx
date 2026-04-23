import React, { useState } from 'react';
import { Lock, User, ArrowRight, LayoutDashboard, XCircle, Eye, EyeOff } from 'lucide-react';
import { authenticateUser, getCompanyProfile } from '../services/erpService';
import { User as UserType } from '../types';

interface LoginProps {
  onLogin: (user: UserType) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState(''); 
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const company = getCompanyProfile();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    
    // Artificial delay for premium feel and to stabilize state
    await new Promise(r => setTimeout(r, 600));

    try {
      const user = authenticateUser(username, password);
      if (user) {
        onLogin(user);
      } else {
        setError('Invalid credentials provided');
      }
    } catch (err: any) {
      setError(err.message || 'Authentication Failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-slate-900">
       {/* High-Performance ERP Wallpaper Background */}
       <div className="absolute inset-0 z-0 select-none pointer-events-none">
         <img
           src="/ERP_WALLPAPER.jpg"
           alt=""
           className="w-full h-full object-cover object-center opacity-60 scale-105"
           onError={(e) => {
             const target = e.target as HTMLImageElement;
             target.style.display = 'none';
           }}
         />
         <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[4px]"></div>
         <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-900/20 to-slate-900/80"></div>
       </div>

       <div className="relative z-10 w-full max-w-[440px] mx-4 animate-in fade-in zoom-in-95 duration-700">
         <div className="erp-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-3xl p-6 sm:p-10 rounded-[2.5rem] shadow-[0_32px_80px_-12px_rgba(0,0,0,0.5)] border border-white/20 relative overflow-hidden">
            
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary via-indigo-500 to-primary/20"></div>
 
            <div className="mb-10 text-center">
              <div className="inline-flex relative group mb-6">
                <div className="absolute inset-0 bg-primary/20 blur-2xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
                <div className="bg-primary/10 dark:bg-primary/20 p-5 rounded-[2rem] shadow-premium group-hover:scale-105 transition-all duration-500 relative z-10 border-4 border-white/50 dark:border-slate-800/50">
                  <LayoutDashboard className="w-12 h-12 text-primary" strokeWidth={2.5} />
                </div>
                <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-emerald-500 rounded-full border-4 border-white dark:border-slate-900 shadow-lg flex items-center justify-center animate-bounce">
                   <div className="w-2.5 h-2.5 bg-white rounded-full"></div>
                </div>
              </div>
              
              <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-white tracking-tighter uppercase leading-none mb-3">
                {company.name}
              </h1>
              <div className="flex items-center justify-center gap-3">
                <span className="h-[1px] w-8 bg-slate-200 dark:bg-slate-700"></span>
                <p className="text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-[0.3em]">Intelligence System v4</p>
                <span className="h-[1px] w-8 bg-slate-200 dark:bg-slate-700"></span>
              </div>
            </div>
 
            <form onSubmit={handleLogin} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-4">Access Key / User</label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none z-10">
                    <User className="h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors" />
                  </div>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="erp-input !pl-14 h-14 rounded-full text-sm font-bold bg-slate-100/50 dark:bg-slate-800/50 border-transparent focus:bg-white dark:focus:bg-slate-800 transition-all w-full outline-none"
                    placeholder="Super Admin"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 dark:text-slate-400 uppercase tracking-widest ml-4">Secure Phrase / Pass</label>
                <div className="relative group">
                  <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none z-10">
                    <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors" />
                  </div>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="erp-input !pl-14 !pr-14 h-14 rounded-full text-sm font-bold bg-slate-100/50 dark:bg-slate-800/50 border-transparent focus:bg-white dark:focus:bg-slate-800 transition-all w-full outline-none"
                    placeholder="••••••••"
                    required
                  />
                  <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-5 flex items-center text-slate-400 hover:text-primary transition-colors"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>
 
              <div className="flex items-center justify-between px-2">
                <label className="flex items-center group cursor-pointer gap-2">
                  <div className="relative flex items-center">
                    <input type="checkbox" className="peer hidden" name="remember" />
                    <div className="w-5 h-5 border-2 border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 peer-checked:bg-primary peer-checked:border-primary transition-all duration-300 shadow-sm"></div>
                    <svg className="absolute w-3 h-3 text-white left-[4px] top-[4px] opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="4" d="M5 13l4 4L19 7"></path>
                    </svg>
                  </div>
                  <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300 uppercase tracking-widest transition-colors">Keep Session</span>
                </label>
                <button type="button" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline underline-offset-4 decoration-2">Lost Access?</button>
              </div>
 
              {error && (
                <div className="p-4 bg-rose-50 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800/50 text-rose-600 dark:text-rose-400 text-[10px] font-black uppercase tracking-widest rounded-2xl text-center flex items-center justify-center gap-2 animate-shake">
                  <XCircle size={14} className="shrink-0" /> {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className={`erp-button erp-button-primary w-full h-[64px] rounded-full shadow-[0_12px_40px_rgba(145,70,255,0.3)] active:scale-95 text-[11px] font-black tracking-[0.25em] uppercase transition-all duration-300 relative overflow-hidden group ${isLoading ? 'opacity-80 cursor-wait' : ''}`}
              >
                <span className={`relative z-10 flex items-center justify-center gap-3 ${isLoading ? 'opacity-0' : 'opacity-100'} transition-opacity`}>
                 Initialize Session
                 <ArrowRight className="h-4 w-4 shrink-0 group-hover:translate-x-1.5 transition-transform" strokeWidth={3} />
                </span>
                {isLoading && (
                  <div className="absolute inset-0 flex items-center justify-center z-20">
                    <div className="w-6 h-6 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-r from-primary via-indigo-600 to-primary opacity-0 group-hover:opacity-100 transition-opacity"></div>
              </button>
            </form>

            <div className="mt-12 pt-8 border-t border-slate-100 dark:border-slate-800 text-center">
               <div className="flex flex-col gap-2">
                 <p className="text-[10px] font-black text-slate-300 dark:text-slate-600 uppercase tracking-[0.4em]">
                    Engineering by Pasha Studio
                 </p>
                 <p className="text-[9px] font-black text-slate-300 dark:text-slate-700 uppercase tracking-[0.2em] opacity-80">
                    Quantum Encryption Layer Verified
                 </p>
               </div>
               <div className="mt-8 flex justify-center items-center gap-4">
                  <div className="text-[9px] font-black text-slate-400 dark:text-slate-500 border border-slate-100 dark:border-slate-800 px-4 py-2 rounded-full shadow-sm">+92 311 9212031</div>
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700"></div>
                  <div className="text-[9px] font-black text-slate-400 dark:text-slate-500 border border-slate-100 dark:border-slate-800 px-4 py-2 rounded-full shadow-sm">v4.1-PRIME</div>
               </div>
            </div>
         </div>
       </div>
    </div>
  );
};

export default Login;
