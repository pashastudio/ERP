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
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
       {/* Background Image with Blur */}
       <div className="absolute inset-0 z-0">
         <div className="absolute inset-0 bg-slate-900 active:bg-slate-950 transition-colors duration-1000"></div>
         <div className="absolute inset-0 bg-gradient-to-tr from-primary/30 via-slate-900/90 to-slate-900 mix-blend-multiply transition-all duration-1000 animate-pulse opacity-80"></div>
         {/* Animated background shapes */}
         <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 rounded-full blur-[120px] animate-blob"></div>
         <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary/10 rounded-full blur-[120px] animate-blob animation-delay-2000"></div>
       </div>

       <div className="relative z-10 w-full max-w-md mx-4">
         {/* Main Card */}
         <div className="erp-card bg-white/95 backdrop-blur-3xl p-10 md:p-12 rounded-[2.5rem] shadow-[0_32px_64px_-16px_rgba(0,0,0,0.3)] border-white relative overflow-hidden max-w-[450px] w-full">
           
           {/* Decorative Top Accent */}
           <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary to-primary/20"></div>
 
           <div className="text-center mb-10 pt-2">
             <div className="flex justify-center mb-8">
               {/* Logo Area */}
               <div className="relative group">
                 <div className="bg-primary/10 p-6 rounded-[2rem] shadow-premium group-hover:scale-110 transition-all duration-500 ring-4 ring-white">
                   <LayoutDashboard className="w-12 h-12 text-primary shrink-0" strokeWidth={2.5} />
                 </div>
                 <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-emerald-500 rounded-full border-4 border-white shadow-lg flex items-center justify-center animate-bounce">
                    <div className="w-2.5 h-2.5 bg-white rounded-full"></div>
                 </div>
               </div>
             </div>
             <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase">{company.name}</h1>
             <p className="text-slate-400 mt-2 text-[10px] font-black uppercase tracking-[0.3em] ml-1">Legacy Intelligence System v4</p>
           </div>
 
           <form onSubmit={handleLogin} className="space-y-6">
             <div className="space-y-2">
               <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Operator Profile</label>
               <div className="relative group flex items-center">
                 <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                   <User className="h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors shrink-0" />
                 </div>
                 <input
                   type="text"
                   value={username}
                   onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUsername((e.target as any).value)}
                   className="erp-input !pl-12 h-14 rounded-full text-sm font-black tracking-tight bg-slate-50 border-slate-100 shadow-inner"
                   placeholder="Station ID"
                   required
                 />
               </div>
             </div>
 
             <div className="space-y-2">
               <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Access Credentials</label>
               <div className="relative group flex items-center">
                 <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none z-10">
                   <Lock className="h-5 w-5 text-slate-400 group-focus-within:text-primary transition-colors shrink-0" />
                 </div>
                 <input
                   type="password"
                   value={password}
                   onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword((e.target as any).value)}
                   className="erp-input !pl-12 h-14 rounded-full text-sm font-black tracking-tight bg-slate-50 border-slate-100 shadow-inner"
                   placeholder="Security Key"
                   required
                 />
               </div>
             </div>
 
             <div className="flex items-center justify-between mt-4 px-1">
               <label className="flex items-center group cursor-pointer">
                 <div className="relative flex items-center">
                   <input
                     type="checkbox"
                     className="peer hidden"
                     name="remember"
                   />
                   <div className="w-5 h-5 border-2 border-slate-200 rounded-lg bg-white peer-checked:bg-primary peer-checked:border-primary transition-all duration-300"></div>
                   <svg className="absolute w-3.5 h-3.5 text-white left-[3px] top-[4px] opacity-0 peer-checked:opacity-100 transition-opacity duration-300 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path>
                   </svg>
                 </div>
                 <span className="ml-3 text-[10px] font-black text-slate-400 group-hover:text-slate-600 transition-colors uppercase tracking-widest">Encrypt Identity</span>
               </label>
               <button type="button" className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline decoration-primary/30 underline-offset-4">Reset Code?</button>
             </div>
 
             {error && (
               <div className="p-4 bg-rose-50 border border-rose-100 text-rose-600 text-[10px] font-black uppercase tracking-widest rounded-2xl text-center animate-bounce flex items-center justify-center mt-6">
                 <XCircle className="mr-3" size={16} /> {error}
               </div>
             )}
 
             <button
               type="submit"
               className="erp-button erp-button-primary w-full h-[60px] mt-8 rounded-full shadow-[0_16px_32px_rgba(145, 70, 255, 0.4)] active:scale-95 text-xs font-black tracking-[0.2em] uppercase transition-all duration-500 overflow-hidden group"
             >
               <span className="relative z-10 flex items-center justify-center">
                Initialize System Access
                <ArrowRight className="ml-3 h-4 w-4 shrink-0 group-hover:translate-x-1.5 transition-transform" strokeWidth={3} />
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
