import React, { useState } from 'react';
import { Lock, User, ArrowRight, LayoutDashboard, XCircle } from 'lucide-react';
import { authenticateUser, getCompanyProfile } from '../services/erpService';
import { User as UserType } from '../types';

interface LoginProps {
  onLogin: (user: UserType) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('Super Admin');
  const [password, setPassword] = useState('password'); // Placeholder for developer mode
  const [error, setError] = useState('');

  const company = getCompanyProfile();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    // No password required in dev mode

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
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden py-4">
       {/* ERP Wallpaper Background */}
       <div className="absolute inset-0 z-0">
         <img
           src="/ERP_WALLPAPER.jpg"
           alt="Background"
           className="w-full h-full object-cover object-center"
         />
         {/* Dark overlay for readability */}
         <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-[2px]"></div>
         <div className="absolute inset-0 bg-gradient-to-tr from-primary/20 via-transparent to-indigo-900/30"></div>
       </div>

       <div className="relative z-10 w-full max-w-[360px] sm:max-w-[420px] mx-4">
         {/* Main Card — compact on mobile, premium on desktop */}
         <div className="erp-card bg-white/96 backdrop-blur-3xl p-5 sm:p-7 md:p-10 rounded-2xl sm:rounded-3xl md:rounded-[2.5rem] shadow-[0_24px_60px_-12px_rgba(0,0,0,0.45)] border border-white/60 relative overflow-hidden w-full">
           
           {/* Decorative Top Accent */}
           <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary to-primary/20"></div>
 
           {/* Header — compact row on mobile, centered stack on desktop */}
           <div className="mb-5 md:mb-10 pt-1 md:pt-2">
             <div className="flex items-center gap-3 md:flex-col md:items-center md:gap-0">
               {/* Logo */}
               <div className="relative group shrink-0 md:mb-5">
                 <div className="bg-primary/10 p-3 md:p-6 rounded-xl md:rounded-[2rem] shadow-md md:shadow-premium group-hover:scale-105 transition-all duration-500 ring-2 md:ring-4 ring-white">
                   <LayoutDashboard className="w-7 h-7 md:w-12 md:h-12 text-primary shrink-0" strokeWidth={2.5} />
                 </div>
                 <div className="absolute -bottom-1 -right-1 md:-bottom-2 md:-right-2 w-5 h-5 md:w-8 md:h-8 bg-emerald-500 rounded-full border-2 md:border-4 border-white shadow-lg flex items-center justify-center animate-bounce">
                    <div className="w-1.5 h-1.5 md:w-2.5 md:h-2.5 bg-white rounded-full"></div>
                 </div>
               </div>
               <div className="min-w-0 md:text-center">
                 <h1 className="text-xl md:text-4xl font-black text-slate-900 tracking-tight md:tracking-tighter uppercase leading-none truncate">{company.name}</h1>
                 <p className="text-slate-400 mt-0.5 md:mt-2 text-[9px] md:text-[10px] font-black uppercase tracking-[0.2em] md:tracking-[0.3em]">Intelligence System v4</p>
               </div>
             </div>
           </div>
 
           <form onSubmit={handleLogin} className="space-y-3 md:space-y-5">
             <div className="space-y-1">
               <label className="text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Username</label>
               <div className="relative group flex items-center">
                 <div className="absolute inset-y-0 left-0 pl-3 md:pl-4 flex items-center pointer-events-none z-10">
                   <User className="h-4 w-4 md:h-5 md:w-5 text-slate-400 group-focus-within:text-primary transition-colors shrink-0" />
                 </div>
                 <input
                   type="text"
                   value={username}
                   onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUsername((e.target as any).value)}
                   className="erp-input !pl-9 md:!pl-12 h-10 md:h-14 rounded-xl md:rounded-full text-sm font-bold md:font-black tracking-tight bg-slate-50 border-slate-100 shadow-inner w-full"
                   placeholder="Enter username"
                   required
                 />
               </div>
             </div>

             <div className="space-y-1">
               <label className="text-[9px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Password</label>
               <div className="relative group flex items-center">
                 <div className="absolute inset-y-0 left-0 pl-3 md:pl-4 flex items-center pointer-events-none z-10">
                   <Lock className="h-4 w-4 md:h-5 md:w-5 text-slate-400 group-focus-within:text-primary transition-colors shrink-0" />
                 </div>
                 <input
                   type="password"
                   value={password}
                   onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword((e.target as any).value)}
                   className="erp-input !pl-9 md:!pl-12 h-10 md:h-14 rounded-xl md:rounded-full text-sm font-bold md:font-black tracking-tight bg-slate-50 border-slate-100 shadow-inner w-full"
                   placeholder="Enter password"
                   required
                 />
               </div>
             </div>
 
             <div className="flex items-center justify-between pt-1 px-0.5">
               <label className="flex items-center group cursor-pointer gap-2">
                 <div className="relative flex items-center">
                   <input type="checkbox" className="peer hidden" name="remember" />
                   <div className="w-4 h-4 md:w-5 md:h-5 border-2 border-slate-200 rounded-md bg-white peer-checked:bg-primary peer-checked:border-primary transition-all duration-300"></div>
                   <svg className="absolute w-2.5 h-2.5 md:w-3 md:h-3 text-white left-[3px] top-[3px] opacity-0 peer-checked:opacity-100 transition-opacity pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path>
                   </svg>
                 </div>
                 <span className="text-[9px] md:text-[10px] font-black text-slate-400 group-hover:text-slate-600 uppercase tracking-wider">Remember me</span>
               </label>
               <button type="button" className="text-[9px] md:text-[10px] font-black text-primary uppercase tracking-widest hover:underline underline-offset-4">Reset?</button>
             </div>
 
             {error && (
               <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 text-[9px] md:text-[10px] font-black uppercase tracking-widest rounded-xl text-center flex items-center justify-center gap-2">
                 <XCircle size={13} className="shrink-0" /> {error}
               </div>
             )}

             <button
               type="submit"
               className="erp-button erp-button-primary w-full h-10 md:h-[60px] mt-2 md:mt-4 rounded-xl md:rounded-full shadow-[0_8px_24px_rgba(145,70,255,0.35)] active:scale-95 text-[10px] font-black tracking-[0.15em] md:tracking-[0.2em] uppercase transition-all duration-300 overflow-hidden group"
             >
               <span className="relative z-10 flex items-center justify-center gap-2">
                Sign In
                <ArrowRight className="h-3.5 w-3.5 shrink-0 group-hover:translate-x-1 transition-transform" strokeWidth={3} />
               </span>
               <div className="absolute inset-0 bg-gradient-to-r from-primary to-primary/70 opacity-0 group-hover:opacity-100 transition-opacity"></div>
             </button>
           </form>

           <div className="mt-12 pt-8 border-t border-slate-100 text-center">
              <div className="flex justify-between items-center text-[10px] text-slate-400 font-black uppercase tracking-widest mb-6 px-1">
                <span className="flex items-center"><div className="w-2 h-2 rounded-full bg-primary/40 mr-2"></div> Node: 01-Hybrid</span>
                <span>ID: {company.taxId || '882-X'}</span>
              </div>
              <p className="text-[10px] font-black text-slate-300 uppercase tracking-[0.4em] mb-2">
                 Engineered by Pasha Series 4
              </p>
              <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest opacity-60">
                 System Encryption Layer 2.04 Verified
              </p>
              <div className="mt-6 flex justify-center space-x-6">
                 <div className="text-[9px] font-black text-slate-400 border border-slate-200 px-3 py-1 rounded-lg">TEL: +92 311 9212031</div>
                 <div className="text-[9px] font-black text-slate-400 border border-slate-200 px-3 py-1 rounded-lg">v4.0.1-STABLE</div>
              </div>
           </div>
         </div>
      </div>
    </div>
  );
};

export default Login;
