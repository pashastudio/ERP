import React, { useState, useRef, useEffect } from 'react';
import { Save, Upload, Building, Image as ImageIcon, ShieldCheck, RefreshCw, AlertTriangle, ArrowLeft } from 'lucide-react';
import { getCompanyProfile, updateCompanyProfile, getAuditLogs, resetERPData, getSessionUser } from '../services/erpService';
import { CompanyProfile, AuditLogEntry } from '../types';
import { useNotification } from '../contexts/NotificationContext';

interface CompanySettingsProps {
  onUpdate: () => void;
}

const CompanySettings: React.FC<CompanySettingsProps> = ({ onUpdate }) => {
  const [profile, setProfile] = useState<CompanyProfile>(getCompanyProfile());
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'EDITED' | 'DELETED'>('ALL');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showNotification } = useNotification();

  const currentUser = getSessionUser();
  const isAdmin = currentUser?.role === 'ADMIN';

  useEffect(() => {
    setLogs(getAuditLogs());
  }, []);

  const refreshLogs = () => {
    setLogs(getAuditLogs());
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setProfile(prev => ({ ...prev, logoUrl: result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateCompanyProfile(profile);
    showNotification('Company settings updated successfully.', 'SUCCESS');
    onUpdate(); // Trigger parent refresh to update Header logo
  };

  const filteredLogs = logs.filter(log => {
    if (filter === 'ALL') return true;
    if (filter === 'EDITED') return log.action === 'UPDATE' && (log.module === 'SALES' || log.details.toLowerCase().includes('invoice'));
    if (filter === 'DELETED') return log.action === 'DELETE' && (log.module === 'SALES' || log.details.toLowerCase().includes('invoice'));
    return true;
  });

  const displayLogs = filter === 'ALL' ? filteredLogs.slice(0, 50) : filteredLogs;

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between bg-white border border-slate-200 rounded-3xl p-4 md:p-8 no-print gap-6 shadow-premium mb-8">
        <div className="flex items-center space-x-3 md:space-x-5">
          {/* MOBILE BACK BUTTON */}
          <button 
            onClick={() => (window as any).navigateTo('DASHBOARD')}
            className="md:hidden w-10 h-10 flex items-center justify-center bg-white rounded-xl text-slate-600 shadow-sm active:scale-95 transition-all border border-slate-200"
          >
            <ArrowLeft size={20} strokeWidth={3} />
          </button>

          <div className="bg-slate-900 p-2.5 md:p-3.5 rounded-2xl text-[#9146ff] shrink-0 shadow-2xl shadow-slate-900/20">
            <Building size={22} className="md:w-7 md:h-7" strokeWidth={2.5} />
          </div>
          <div>
            <h2 className="text-lg md:text-3xl font-black text-slate-800 tracking-tight leading-none uppercase">Company Profile</h2>
            <p className="hidden md:block text-xs text-slate-400 font-bold uppercase tracking-[0.2em] mt-2 italic">Corporate identity & tax registration Matrix</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 md:p-8">

        {/* Logo Section */}
        <div className="mb-8 flex flex-col items-center sm:flex-row sm:items-start sm:space-x-8">
          <div className="mb-4 sm:mb-0">
            <label className="block text-sm font-bold text-gray-700 mb-2">Company Logo</label>
            <div
              className="w-40 h-40 border-2 border-dashed border-slate-300 rounded-xl flex items-center justify-center bg-slate-50 overflow-hidden relative group cursor-pointer hover:border-[#9146ff] transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              {profile.logoUrl ? (
                <img src={profile.logoUrl} alt="Company Logo" className="w-full h-full object-contain p-2" />
              ) : (
                <ImageIcon className="text-gray-400 w-12 h-12" />
              )}
              <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs font-medium">
                <Upload size={20} className="mb-1" />
                <span>Click to Upload</span>
              </div>
            </div>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept="image/png, image/jpeg"
              onChange={handleImageUpload}
            />
            <p className="text-xs text-gray-400 mt-2 text-center sm:text-left">Recommended: 200x200px PNG</p>
          </div>

          <div className="flex-1 w-full grid grid-cols-1 gap-6">
            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1 tracking-widest">Business Legal Name</label>
              <input
                type="text"
                name="name"
                value={profile.name}
                onChange={handleChange}
                className="erp-input p-3 text-sm font-bold shadow-sm"
                required
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1 tracking-widest">Tax ID / Business Reg</label>
                <input
                  type="text"
                  name="taxId"
                  value={profile.taxId}
                  onChange={handleChange}
                  className="erp-input p-3 text-sm font-bold shadow-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1 tracking-widest">Official Phone Line</label>
                <input
                  type="text"
                  name="phone"
                  value={profile.phone}
                  onChange={handleChange}
                  className="erp-input p-3 text-sm font-bold shadow-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1 tracking-widest">Corporate Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={profile.email}
                  onChange={handleChange}
                  className="erp-input p-3 text-sm font-bold shadow-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-2 ml-1 tracking-widest">Company Domain/Website</label>
                <input
                  type="text"
                  name="website"
                  value={profile.website}
                  onChange={handleChange}
                  className="erp-input p-3 text-sm font-bold shadow-sm"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-slate-100 pt-8 mt-4">
          <label className="block text-[10px] font-black text-slate-500 uppercase mb-3 ml-1 tracking-widest">Primary Business Address (Invoice Header)</label>
          <textarea
            name="address"
            rows={3}
            value={profile.address}
            onChange={handleChange}
            className="erp-input p-4 text-sm font-bold shadow-inner h-auto resize-none"
            placeholder="Enter full legal address..."
          />
        </div>

        <div className="mt-10 flex justify-end no-print">
          <button
            type="submit"
            className="erp-button erp-button-primary w-full md:w-auto px-6 md:px-12 py-3 active:scale-95 shadow-xl shadow-primary/20 h-[50px] md:h-[55px] font-black tracking-widest uppercase text-[10px] md:text-xs flex items-center justify-center shrink-0"
          >
            <Save size={20} className="mr-2" strokeWidth={3} />
            <span className="hidden xs:inline">Synchronize Profile Data</span>
            <span className="xs:hidden">Sync Profile</span>
          </button>
        </div>
      </form>

      {/* Audit Log Section */}
       <div className="erp-card bg-white p-6 md:p-10 mt-10 border-slate-200">
         <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-6">
           <div className="flex items-center space-x-4">
             <div className="bg-emerald-50 p-3 rounded-2xl text-emerald-600 shadow-sm">
               <ShieldCheck size={28} />
             </div>
             <div>
               <h3 className="text-xl font-black text-slate-800 tracking-tight">Security Audit Log</h3>
               <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Immutable transaction & activity records</p>
             </div>
           </div>
 
           <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
             <div className="flex bg-slate-100/80 p-1 rounded-[1.25rem] shadow-inner w-full sm:w-auto shrink-0 border border-slate-200">
               <button
                 onClick={() => setFilter('ALL')}
                 className={`flex-1 sm:flex-none px-4 py-2 text-[9px] md:text-[10px] font-black uppercase tracking-wider rounded-[1rem] transition-all flex items-center justify-center ${filter === 'ALL' ? 'bg-white shadow-md text-slate-900 border border-slate-200' : 'text-slate-400 hover:text-slate-900'}`}
               >
                 All
               </button>
               <button
                 onClick={() => setFilter('EDITED')}
                 className={`flex-1 sm:flex-none px-4 py-2 text-[9px] md:text-[10px] font-black uppercase tracking-wider rounded-[1rem] transition-all flex items-center justify-center ${filter === 'EDITED' ? 'bg-white shadow-md text-slate-900 border border-slate-200' : 'text-slate-400 hover:text-slate-900'}`}
               >
                 <span className="hidden xs:inline">Modifications</span>
                 <span className="xs:hidden">Edited</span>
               </button>
               <button
                 onClick={() => setFilter('DELETED')}
                 className={`flex-1 sm:flex-none px-4 py-2 text-[9px] md:text-[10px] font-black uppercase tracking-wider rounded-[1rem] transition-all flex items-center justify-center ${filter === 'DELETED' ? 'bg-white shadow-md text-red-600 border border-slate-200' : 'text-slate-400 hover:text-slate-900'}`}
               >
                 <span className="hidden xs:inline">Deletions</span>
                 <span className="xs:hidden">Deleted</span>
               </button>
             </div>
             <button onClick={refreshLogs} className="p-3 bg-slate-50 hover:bg-primary/10 hover:text-primary rounded-xl text-slate-400 transition-all shadow-sm active:scale-95" title="Refresh Logs">
               <RefreshCw size={20} />
             </button>
           </div>
         </div>

         <div className="erp-table-wrapper rounded-xl border border-slate-100 shadow-inner max-h-[500px] custom-scrollbar">
           <table className="erp-table">
             <thead>
               <tr>
                 <th>Timestamp</th>
                 <th>System Operator</th>
                 <th>Operational Action</th>
                 <th>Target Module</th>
                 <th>Detailed Changes</th>
               </tr>
             </thead>
             <tbody className="divide-y divide-slate-100">
               {displayLogs.length > 0 ? (
                 displayLogs.map((log) => (
                   <tr key={log.id} className="hover:bg-slate-50 transition-colors group">
                     <td className="text-slate-400 font-mono text-xs whitespace-nowrap">
                       {new Date(log.date).toLocaleString()}
                     </td>
                     <td>
                       <div className="font-extrabold text-slate-700 flex items-center">
                         <div className="w-1.5 h-1.5 rounded-full bg-primary/40 mr-2"></div>
                         {log.username}
                       </div>
                     </td>
                     <td>
                       <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${log.action === 'CREATE' ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' :
                           log.action === 'UPDATE' ? 'bg-primary/10 text-primary border border-primary/20' :
                             log.action === 'DELETE' ? 'bg-rose-50 text-rose-700 border border-rose-100' :
                               'bg-slate-100 text-slate-600 border border-slate-200'
                         }`}>
                         {log.action}
                       </span>
                     </td>
                     <td className="text-[10px] font-black text-slate-400 uppercase tracking-wider">{log.module}</td>
                     <td className="text-slate-800 font-bold max-w-md truncate group-hover:text-clip group-hover:whitespace-normal transition-all" title={log.details}>
                       {log.details}
                     </td>
                   </tr>
                 ))
               ) : (
                 <tr>
                   <td colSpan={5} className="p-12 text-center text-slate-400 font-extrabold uppercase tracking-widest italic bg-slate-50/30">
                     No synchronized logs found.
                   </td>
                 </tr>
               )}
             </tbody>
           </table>
         </div>
        <p className="text-xs text-gray-400 mt-2 text-right">
          {filter === 'ALL' ? 'Showing last 50 activities.' : `Showing ${displayLogs.length} filtered records.`}
        </p>
      </div>

       {/* Danger Zone - ADMIN ONLY */}
       {isAdmin && (
         <div className="bg-rose-50/50 rounded-2xl border-2 border-rose-200 p-6 md:p-10 mt-12 overflow-hidden relative mb-20">
           <div className="absolute top-0 right-0 w-32 h-32 bg-rose-200/50 rounded-full -mr-16 -mt-16 blur-2xl"></div>
           
           <div className="flex items-center space-x-4 mb-8 relative z-10">
             <div className="bg-rose-600 p-3 rounded-2xl text-white shadow-lg shadow-rose-200 animate-pulse">
               <AlertTriangle size={28} strokeWidth={3} />
             </div>
             <div>
               <h3 className="text-xl font-black text-rose-900 tracking-tight">Restricted Operation Zone</h3>
               <p className="text-[10px] font-black text-rose-500 uppercase tracking-[0.2em] mt-1">Irreversible System Commands</p>
             </div>
           </div>
 
           <div className="bg-white/80 backdrop-blur-sm p-6 rounded-2xl border border-rose-200 shadow-sm relative z-10 flex flex-col md:flex-row justify-between items-center gap-6">
             <div className="max-w-md text-center md:text-left">
               <h4 className="font-black text-slate-800 text-lg tracking-tight mb-2 uppercase">Complete System Purge</h4>
               <p className="text-[11px] text-slate-500 font-extrabold leading-relaxed">
                 Wipes all transactional data: Invoices, Inventory, Ledgers, and Partner records. 
                 <span className="text-rose-600 ml-1 block mt-1 uppercase tracking-widest font-black underline underline-offset-4">This action cannot be undone.</span>
               </p>
             </div>
             <button
               onClick={async () => {
                 if (window.confirm("CRITICAL WARNING: Are you sure you want to WIPE ALL DATA? This will delete every transaction, product, and partner record.")) {
                   if (window.confirm("LAST CHANCE: This action is destructive and IRREVERSIBLE. Proceed with 0 data reset?")) {
                     try {
                       await resetERPData();
                       showNotification("System reset successful. All data cleared.", "SUCCESS");
                       setTimeout(() => {
                         window.location.reload();
                       }, 1500);
                     } catch (e: any) {
                       showNotification("Reset failed: " + e.message, "ERROR");
                     }
                   }
                 }
               }}
               className="erp-button bg-rose-600 hover:bg-rose-700 text-white px-10 py-4 h-auto text-[10px] font-black uppercase tracking-[0.1em] shadow-xl shadow-rose-200 active:scale-95 transition-all w-full md:w-auto"
             >
               FACTORY RESET SYSTEM
             </button>
           </div>
         </div>
       )}
    </div>
  );
};

export default CompanySettings;