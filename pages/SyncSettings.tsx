
import React, { useState, useEffect } from 'react';
import { Save, RefreshCw, Server, Shield, Activity } from 'lucide-react';
import { getSyncConfig, saveSyncConfig, performSync, getSyncStatus } from '../services/syncService';
import { useNotification } from '../contexts/NotificationContext';

const SyncSettings = () => {
  const [config, setConfig] = useState({
    apiUrl: 'http://localhost:3000/api',
    branchId: '',
    apiKey: ''
  });
  const [status, setStatus] = useState(getSyncStatus());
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
    showNotification('Sync settings saved', 'SUCCESS');
  };

  const handleSyncNow = async () => {
    await performSync();
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8 animate-in fade-in">
      <div className="flex items-center space-x-3 border-b pb-4">
        <div className="p-2 bg-purple-100 rounded-lg text-purple-600">
          <Server size={24} />
        </div>
        <div>
           <h2 className="text-2xl font-bold text-gray-800">Data Synchronization</h2>
           <p className="text-gray-500 text-sm">Configure central server connection for hybrid offline/online mode.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Configuration Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
           <h3 className="font-bold text-gray-800 mb-4 flex items-center">
             <Shield size={18} className="mr-2 text-purple-500" /> Server Configuration
           </h3>
           <div className="space-y-4">
             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Central Server URL</label>
               <input 
                 type="text" 
                 value={config.apiUrl}
                 onChange={e => setConfig({...config, apiUrl: e.target.value})}
                 className="w-full border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-purple-500 border"
                 placeholder="https://api.erp-sync.com"
               />
             </div>
             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">Branch / PC ID</label>
               <input 
                 type="text" 
                 value={config.branchId}
                 onChange={e => setConfig({...config, branchId: e.target.value})}
                 className="w-full border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-purple-500 border"
                 placeholder="BRANCH-001"
               />
               <p className="text-xs text-gray-400 mt-1">Unique identifier for this machine.</p>
             </div>
             <div>
               <label className="block text-sm font-medium text-gray-700 mb-1">API Key / Secret</label>
               <input 
                 type="password" 
                 value={config.apiKey}
                 onChange={e => setConfig({...config, apiKey: e.target.value})}
                 className="w-full border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-purple-500 border"
                 placeholder="****************"
               />
             </div>
             <button 
               onClick={handleSave}
               className="w-full bg-purple-600 text-white font-bold py-2.5 rounded-lg hover:bg-purple-700 transition-colors flex items-center justify-center mt-2"
             >
               <Save size={18} className="mr-2" /> Save Configuration
             </button>
           </div>
        </div>

        {/* Status Card */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 flex flex-col">
           <h3 className="font-bold text-gray-800 mb-4 flex items-center">
             <Activity size={18} className="mr-2 text-emerald-500" /> Sync Status
           </h3>
           
           <div className="flex-1 flex flex-col items-center justify-center text-center space-y-4 py-8">
              <div className={`p-4 rounded-full ${
                status.status === 'SYNCING' ? 'bg-blue-100 text-blue-600 animate-spin' :
                status.status === 'ERROR' ? 'bg-red-100 text-red-600' :
                status.status === 'OFFLINE' ? 'bg-gray-100 text-gray-400' :
                'bg-emerald-100 text-emerald-600'
              }`}>
                <RefreshCw size={32} />
              </div>
              <div>
                <h4 className="text-lg font-bold text-gray-800">{status.status}</h4>
                <p className="text-sm text-gray-500">{status.message || 'Ready to sync'}</p>
              </div>
              <div className="text-xs font-mono bg-gray-50 p-2 rounded border border-gray-200 w-full">
                 Last Sync: {status.lastSyncTime ? new Date(status.lastSyncTime).toLocaleString() : 'Never'}
              </div>
           </div>

           <button 
             onClick={handleSyncNow}
             disabled={status.status === 'SYNCING'}
             className="w-full bg-gray-800 text-white font-bold py-2.5 rounded-lg hover:bg-gray-900 transition-colors flex items-center justify-center disabled:opacity-50"
           >
             <RefreshCw size={18} className={`mr-2 ${status.status === 'SYNCING' ? 'animate-spin' : ''}`} /> 
             {status.status === 'SYNCING' ? 'Syncing...' : 'Sync Now'}
           </button>
        </div>
      </div>
    </div>
  );
};

export default SyncSettings;
