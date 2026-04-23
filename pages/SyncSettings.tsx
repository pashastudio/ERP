import React, { useState, useEffect, useRef } from 'react';
import { Save, RefreshCw, Server, Shield, Activity, Database, Download, Upload, AlertCircle, ArrowLeft } from 'lucide-react';
import { getSyncConfig, saveSyncConfig, performSync, getSyncStatus } from '../services/syncService';
import { exportDatabase, importDatabase } from '../services/erpService';
import { useNotification } from '../contexts/NotificationContext';

const SyncSettings = () => {
  const [config, setConfig] = useState({
    supabaseUrl: '',
    supabaseAnonKey: '',
    branchId: ''
  });
  const [status, setStatus] = useState(getSyncStatus());
  const [isBackingUp, setIsBackingUp] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showNotification } = useNotification();

  useEffect(() => {
    const saved = getSyncConfig();
    if (saved) setConfig(saved);

    const handleStatus = (e: any) => setStatus(e.detail);
    window.addEventListener('sync-status-changed', handleStatus);
    return () => window.removeEventListener('sync-status-changed', handleStatus);
  }, []);

  const handleSave = () => {
    saveSyncConfig(config);
    showNotification('Cloud settings updated. Reconnecting...', 'SUCCESS');
    setTimeout(() => window.location.reload(), 1000); 
  };

  const handleSyncNow = async () => {
    await performSync();
  };

  const handleExport = async () => {
    setIsBackingUp(true);
    try {
      const data = await exportDatabase();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pasha_erp_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showNotification('Backup file generated and downloaded!', 'SUCCESS');
    } catch (err) {
      showNotification('Backup failed: ' + (err as Error).message, 'ERROR');
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!window.confirm("WARNING: This will delete all current data and replace it with the backup. Continue?")) {
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const content = event.target?.result as string;
        await importDatabase(content);
        showNotification('Data successfully recovered! System reloaded.', 'SUCCESS');
        setTimeout(() => window.location.reload(), 1500);
      } catch (err) {
        showNotification('Recovery failed: ' + (err as Error).message, 'ERROR');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-6xl mx-auto p-2 md:p-8 space-y-6 md:space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-white border border-slate-200 rounded-3xl p-4 md:p-8 no-print gap-6 shadow-premium mb-8">
        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* MOBILE BACK BUTTON */}
          <button 
            onClick={() => (window as any).navigateTo('DASHBOARD')}
            className="md:hidden w-10 h-10 flex items-center justify-center bg-white rounded-xl text-slate-600 shadow-sm active:scale-95 transition-all border border-slate-200"
          >
            <ArrowLeft size={20} strokeWidth={3} />
          </button>

          <div className="flex items-center space-x-5">
            <div className="bg-slate-900 p-2.5 md:p-3.5 rounded-2xl text-[#9146ff] shrink-0 shadow-2xl shadow-slate-900/20">
              <Server size={22} className="md:w-7 md:h-7" strokeWidth={2.5} />
            </div>
            <div>
              <h2 className="text-lg md:text-3xl font-black text-slate-800 tracking-tight leading-none uppercase">Network Integrity</h2>
              <p className="hidden md:block text-[10px] md:text-sm text-slate-400 font-bold uppercase tracking-[0.2em] mt-2 italic">Infrastructure sync & encrypted backups</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Configuration Card */}
        <div className="erp-card rounded-[2rem] p-8 shadow-premium lg:col-span-1 border border-slate-100 flex flex-col">
           <h3 className="font-black text-slate-800 mb-8 flex items-center uppercase tracking-widest text-[10px]">
             <Shield size={18} className="mr-3 text-primary" /> Cloud Engine Setup
           </h3>
           <div className="space-y-6 flex-1">
             <div className="space-y-2">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Supabase Project URL</label>
               <input 
                 type="text" 
                 value={config.supabaseUrl}
                 onChange={e => setConfig({...config, supabaseUrl: e.target.value})}
                 className="erp-input p-3.5 text-sm font-bold shadow-sm"
                 placeholder="https://xyz.supabase.co"
               />
             </div>
             <div className="space-y-2">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Project Anon Key (API Key)</label>
               <input 
                 type="password" 
                 value={config.supabaseAnonKey}
                 onChange={e => setConfig({...config, supabaseAnonKey: e.target.value})}
                 className="erp-input p-3.5 text-sm font-bold shadow-sm"
                 placeholder="your-anon-key-here"
               />
             </div>
             <div className="space-y-2">
               <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Device/Branch Identifier</label>
               <input 
                 type="text" 
                 value={config.branchId}
                 onChange={e => setConfig({...config, branchId: e.target.value})}
                 className="erp-input p-3.5 text-sm font-bold shadow-sm"
                 placeholder="PC-MAIN-01"
               />
             </div>
           </div>
           <button 
             onClick={handleSave}
             className="erp-button erp-button-primary w-full py-4 mt-8 shadow-xl shadow-primary/20 active:scale-95 font-black uppercase text-[10px] tracking-widest h-[55px]"
           >
             <Save size={18} className="mr-2" strokeWidth={3} /> Save & Connect Cloud
           </button>
        </div>

        {/* Local Backup Card */}
        <div className="erp-card rounded-[2rem] p-8 shadow-premium lg:col-span-1 border border-slate-100 flex flex-col">
           <h3 className="font-black text-slate-800 mb-8 flex items-center uppercase tracking-widest text-[10px]">
             <Database size={18} className="mr-3 text-primary" /> Physical Redundancy
           </h3>
           
           <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-4">
              <div className="p-6 bg-slate-50 text-slate-400 rounded-[2rem] shadow-inner mb-2 border border-slate-100">
                <Download size={48} strokeWidth={1.5} />
              </div>
              <div className="space-y-2">
                <h4 className="text-lg font-black text-slate-800 uppercase tracking-tight">Manual Snapshot</h4>
                <p className="text-[11px] text-slate-500 font-extrabold px-4 leading-relaxed">Externalize your database state for emergency recovery.</p>
              </div>

              <div className="w-full space-y-4 pt-4">
                <button 
                  onClick={handleExport}
                  disabled={isBackingUp}
                  className="erp-button erp-button-outline w-full py-4 shadow-md bg-white font-black uppercase text-[10px] tracking-widest h-[55px] border-slate-200"
                >
                  <Download size={18} className="mr-2" strokeWidth={3} /> Generate Backup File
                </button>
                
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImport} 
                  accept=".json" 
                  className="hidden" 
                />
                
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="erp-button bg-slate-50 border-2 border-slate-200 text-slate-600 w-full py-4 shadow-sm hover:bg-slate-100 transition-all font-black uppercase text-[10px] tracking-widest h-[55px]"
                >
                  <Upload size={18} className="mr-2" strokeWidth={3} /> Recover from File
                </button>
              </div>

              <div className="bg-amber-50 p-4 rounded-xl flex items-start text-left gap-3 border border-amber-100 mt-4">
                <AlertCircle size={16} className="text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[9px] font-black text-amber-800 leading-normal uppercase tracking-tighter">Warning: Physical recovery overwrites current domain state. Always verify file hash before loading.</p>
              </div>
           </div>
        </div>

        {/* Cloud Status Card */}
        <div className="erp-card rounded-[2rem] p-8 shadow-premium lg:col-span-1 border border-slate-100 flex flex-col">
           <h3 className="font-black text-slate-800 mb-8 flex items-center uppercase tracking-widest text-[10px]">
             <Activity size={18} className="mr-3 text-primary" /> Active Synchronization
           </h3>
           
           <div className="flex-1 flex flex-col items-center justify-center text-center space-y-8 py-4">
              <div className={`p-8 rounded-[2rem] shadow-xl transition-all duration-700 ${
                status.status === 'SYNCING' ? 'bg-primary/20 text-primary animate-pulse scale-110 shadow-primary/20' :
                status.status === 'ERROR' ? 'bg-rose-100 text-rose-600 shadow-rose-100' :
                status.status === 'OFFLINE' ? 'bg-slate-100 text-slate-400 shadow-slate-100' :
                'bg-emerald-100 text-emerald-600 shadow-emerald-100'
              }`}>
                <RefreshCw size={48} className={`${status.status === 'SYNCING' ? 'animate-spin' : ''}`} strokeWidth={status.status === 'SYNCING' ? 3 : 2} />
              </div>
              
              <div className="space-y-2">
                <h4 className="text-2xl font-black text-slate-800 uppercase tracking-tighter">{status.status}</h4>
                <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest">{status.message || 'Domain Handshake Verified'}</p>
              </div>
              
              <div className="text-[10px] font-black font-mono text-slate-500 bg-slate-50 p-4 rounded-xl border border-slate-100 w-full uppercase tracking-tighter shadow-inner">
                 Last Uplink: {status.lastSyncTime ? new Date(status.lastSyncTime).toLocaleString() : 'PENDING FIRST SYNC'}
              </div>

              <button 
                onClick={handleSyncNow}
                disabled={status.status === 'SYNCING'}
                className="erp-button erp-button-primary w-full py-4 mt-4 shadow-xl shadow-primary/20 active:scale-95 font-black uppercase text-[10px] tracking-widest h-[55px]"
              >
                {status.status === 'SYNCING' ? (
                  <>
                    <RefreshCw size={18} className="mr-2 animate-spin" strokeWidth={3} /> 
                    Synchronizing Packets...
                  </>
                ) : (
                  <>
                    <RefreshCw size={18} className="mr-2" strokeWidth={3} /> 
                    Initiate Handshake Now
                  </>
                )}
              </button>
           </div>
        </div>
      </div>
    </div>
  );
};

export default SyncSettings;
