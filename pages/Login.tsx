import React, { useState, useEffect } from "react";
import { Lock, User, ArrowRight, XCircle, Eye, EyeOff, Zap } from "lucide-react";
import { authenticateUser, getCompanyProfile } from "../services/erpService";
import { User as UserType } from "../types";

interface LoginProps {
  onLogin: (user: UserType) => void;
}

const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [time, setTime] = useState(new Date());

  const company = getCompanyProfile();

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    await new Promise((r) => setTimeout(r, 600));
    try {
      const user = authenticateUser(username, password);
      if (user) {
        onLogin(user);
      } else {
        setError("Invalid credentials provided");
      }
    } catch (err: any) {
      setError(err.message || "Authentication Failed");
    } finally {
      setIsLoading(false);
    }
  };

  const timeStr = time.toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
  const dateStr = time.toLocaleDateString("en-PK", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const features = [
    { label: "Weight Tracking", desc: "Real-time KG-based invoice system", color: "#9146ff", icon: "⚖️" },
    { label: "Scrap Analytics", desc: "Daily sale & purchase scrap reports", color: "#4ade80", icon: "📊" },
    { label: "Partner Ledgers", desc: "Buyer & supplier balance tracking", color: "#38bdf8", icon: "📒" },
    { label: "Profit & Loss", desc: "Instant financial health insights", color: "#fb923c", icon: "💹" },
  ];

  return (
    <div className="min-h-screen flex relative overflow-hidden" style={{ background: "linear-gradient(135deg, #0a0a0f 0%, #0f0d1a 40%, #120a1f 100%)" }}>

      {/* — Background glows & grid — */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full opacity-20" style={{ background: "radial-gradient(circle, #9146ff 0%, transparent 70%)" }} />
        <div className="absolute bottom-[-15%] right-[-5%] w-[500px] h-[500px] rounded-full opacity-15" style={{ background: "radial-gradient(circle, #4ade80 0%, transparent 70%)" }} />
        <div className="absolute top-[40%] right-[25%] w-[300px] h-[300px] rounded-full opacity-10" style={{ background: "radial-gradient(circle, #38bdf8 0%, transparent 70%)" }} />
        <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: "linear-gradient(rgba(145,70,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(145,70,255,0.5) 1px, transparent 1px)", backgroundSize: "60px 60px" }} />
      </div>

      {/* — LEFT panel — */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 p-16 relative z-10">
        <div>
          {/* Logo row */}
          <div className="flex items-center gap-3 mb-16">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #9146ff, #6d28d9)" }}>
              <Zap size={20} className="text-white" />
            </div>
            <span className="text-white font-black text-lg tracking-tight">{company.name}</span>
          </div>

          {/* Feature cards */}
          <div>
            <p className="text-white/40 text-[10px] font-black uppercase tracking-[0.3em] mb-6">Battery Scrap Management Platform</p>
            <div className="space-y-3">
              {features.map((f, i) => (
                <div key={i} className="flex items-center gap-4 p-4 rounded-2xl border cursor-default transition-all duration-300 hover:scale-[1.02] hover:brightness-110"
                  style={{ background: `${f.color}10`, borderColor: `${f.color}20` }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl shrink-0" style={{ background: `${f.color}18` }}>{f.icon}</div>
                  <div>
                    <div className="text-white font-black text-[13px]">{f.label}</div>
                    <div className="text-white/40 text-[11px] mt-0.5">{f.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Live clock */}
        <div className="border-t border-white/10 pt-8">
          <div className="text-white/25 text-[9px] font-black uppercase tracking-[0.3em] mb-2">System Time</div>
          <div className="text-white font-black text-4xl font-mono tracking-tight tabular-nums">{timeStr}</div>
          <div className="text-white/40 text-xs font-bold mt-1">{dateStr}</div>
          <div className="mt-4 text-white/20 text-[9px] font-black uppercase tracking-widest">Developed by Awais Pasha · v4.1 PRIME</div>
        </div>
      </div>

      {/* — RIGHT panel (login form) — */}
      <div className="flex-1 flex items-center justify-center p-6 relative z-10">
        <div className="w-full max-w-[420px] animate-in fade-in zoom-in-95 duration-700">

          {/* Card */}
          <div className="relative rounded-[2.5rem] overflow-hidden border border-white/10"
            style={{ background: "rgba(255,255,255,0.04)", backdropFilter: "blur(40px) saturate(150%)", boxShadow: "0 32px 80px -12px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.08)" }}>

            {/* Rainbow top bar */}
            <div className="h-[3px] w-full" style={{ background: "linear-gradient(90deg, #9146ff 0%, #4ade80 33%, #38bdf8 66%, #9146ff 100%)" }} />

            <div className="p-8 sm:p-10">

              {/* Icon + Title */}
              <div className="text-center mb-8">
                <div className="inline-flex items-center justify-center mb-5 relative">
                  <div className="absolute inset-0 rounded-full blur-2xl opacity-50" style={{ background: "#9146ff" }} />
                  <div className="relative w-20 h-20 rounded-[2rem] border border-white/15 flex items-center justify-center text-4xl"
                    style={{ background: "linear-gradient(135deg, rgba(145,70,255,0.3), rgba(109,40,217,0.15))" }}>🔋</div>
                  <div className="absolute -bottom-2 -right-2 w-6 h-6 rounded-full border-2 flex items-center justify-center" style={{ background: "#4ade80", borderColor: "#0a0a0f" }}>
                    <div className="w-2 h-2 bg-white rounded-full" />
                  </div>
                </div>
                <h1 className="text-white font-black text-2xl tracking-tight uppercase">{company.name}</h1>
                <p className="text-white/30 text-[10px] font-black uppercase tracking-[0.25em] mt-2">Battery Scrap ERP · Secure Portal</p>
              </div>

              {/* Mobile clock */}
              <div className="lg:hidden text-center mb-6">
                <div className="text-white/40 font-mono text-sm font-bold tabular-nums">{timeStr}</div>
                <div className="text-white/20 text-[10px] font-bold mt-0.5">{dateStr}</div>
              </div>

              {/* Form */}
              <form onSubmit={handleLogin} className="space-y-4">
                {/* Username */}
                <div className="space-y-1.5">
                  <label className="text-white/40 text-[10px] font-black uppercase tracking-[0.2em] pl-1">Username</label>
                  <div className="relative group">
                    <User size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-[#9146ff] transition-colors pointer-events-none z-10" />
                    <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus
                      placeholder="Enter username"
                      className="w-full outline-none font-bold transition-all"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)", height: "52px", fontSize: "16px", borderRadius: "14px", paddingLeft: "42px", paddingRight: "16px", color: "white" }}
                      onFocus={(e) => { e.currentTarget.style.borderColor = "#9146ff"; e.currentTarget.style.background = "rgba(145,70,255,0.1)"; e.currentTarget.style.boxShadow = "0 0 0 3px rgba(145,70,255,0.18)"; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.10)"; e.currentTarget.style.background = "rgba(255,255,255,0.06)"; e.currentTarget.style.boxShadow = "none"; }}
                    />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label className="text-white/40 text-[10px] font-black uppercase tracking-[0.2em] pl-1">Password</label>
                  <div className="relative group">
                    <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 group-focus-within:text-[#9146ff] transition-colors pointer-events-none z-10" />
                    <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required
                      placeholder="••••••••"
                      className="w-full outline-none font-bold transition-all"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.10)", height: "52px", fontSize: "16px", borderRadius: "14px", paddingLeft: "42px", paddingRight: "48px", color: "white" }}
                      onFocus={(e) => { e.currentTarget.style.borderColor = "#9146ff"; e.currentTarget.style.background = "rgba(145,70,255,0.1)"; e.currentTarget.style.boxShadow = "0 0 0 3px rgba(145,70,255,0.18)"; }}
                      onBlur={(e) => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.10)"; e.currentTarget.style.background = "rgba(255,255,255,0.06)"; e.currentTarget.style.boxShadow = "none"; }}
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70 transition-colors z-10">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Error */}
                {error && (
                  <div className="flex items-center gap-2 px-4 py-3 rounded-2xl text-rose-300 text-[11px] font-black uppercase tracking-widest animate-shake"
                    style={{ background: "rgba(244,63,94,0.10)", border: "1px solid rgba(244,63,94,0.25)" }}>
                    <XCircle size={14} className="shrink-0" /> {error}
                  </div>
                )}

                {/* Submit */}
                <button type="submit" disabled={isLoading}
                  className="relative w-full rounded-2xl font-black text-white text-[11px] uppercase tracking-[0.2em] overflow-hidden transition-all duration-300 active:scale-95 group"
                  style={{ height: "56px", marginTop: "8px", background: isLoading ? "rgba(145,70,255,0.5)" : "linear-gradient(135deg, #9146ff 0%, #7c3ae2 100%)", boxShadow: isLoading ? "none" : "0 14px 40px -8px rgba(145,70,255,0.65)" }}>
                  <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    style={{ background: "linear-gradient(135deg, #a855f7 0%, #9146ff 100%)" }} />
                  <span className={`relative z-10 flex items-center justify-center gap-2 transition-opacity ${isLoading ? "opacity-0" : "opacity-100"}`}>
                    Access System <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" strokeWidth={3} />
                  </span>
                  {isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center z-20">
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    </div>
                  )}
                </button>
              </form>

              {/* Footer */}
              <div className="mt-8 pt-6 text-center" style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                <p className="text-white/20 text-[9px] font-black uppercase tracking-[0.35em]">Developed by Awais Pasha</p>
                <div className="flex justify-center gap-3 mt-3">
                  <span className="text-white/20 text-[9px] font-bold px-3 py-1 rounded-full" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>+92 311 9212031</span>
                  <span className="text-white/20 text-[9px] font-bold px-3 py-1 rounded-full" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>v4.1-PRIME</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
