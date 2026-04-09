
import { getDB, getAllFromStore, updateInStore, addToStore, deleteFromStore } from '../database/db';
import { SyncStatus, SyncMetadata } from '../types';

const CONFIG_KEY = 'erp_sync_config';

interface SyncConfig {
  apiUrl: string;
  branchId: string;
  apiKey: string;
}

let currentConfig: SyncConfig | null = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null');

let syncStatus: SyncStatus = {
  lastSyncTime: localStorage.getItem('erp_last_sync_time'),
  status: 'IDLE',
  pendingUploads: 0
};

const STORES_TO_SYNC = [
  'accounts', 'entities', 'products', 'invoices', 
  'ledger_entries', 'brands', 'users', 'company_profile',
  'customer_claims', 'company_claims', 'company_received'
];

export const getSyncConfig = () => currentConfig;

export const saveSyncConfig = (config: SyncConfig) => {
  currentConfig = config;
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
};

export const getSyncStatus = () => syncStatus;

const updateStatus = (status: Partial<SyncStatus>) => {
  syncStatus = { ...syncStatus, ...status };
  // Dispatch event for UI updates
  window.dispatchEvent(new CustomEvent('sync-status-changed', { detail: syncStatus }));
};

// Helper to check internet connection
const isOnline = () => navigator.onLine;

let isSyncing = false;

export const performSync = async () => {
  if (isSyncing) return;

  if (!currentConfig || !currentConfig.apiUrl) {
    updateStatus({ message: 'Sync not configured' });
    return;
  }

  if (!isOnline()) {
    updateStatus({ status: 'OFFLINE', message: 'No internet connection' });
    return;
  }

  try {
    isSyncing = true;
    updateStatus({ status: 'SYNCING', message: 'Starting sync...' });

    // 1. UPLOAD CHANGES
    let totalUploaded = 0;
    
    for (const storeName of STORES_TO_SYNC) {
      const allItems = await getAllFromStore<any>(storeName);
      // Filter for items that are NOT synced (isSynced === false or undefined)
      // AND have been updated/created locally
      const dirtyItems = allItems.filter(item => item.isSynced === false || item.isSynced === undefined);
      
      if (dirtyItems.length > 0) {
        updateStatus({ message: `Uploading ${dirtyItems.length} records from ${storeName}...` });
        
        // Batch upload
        const response = await fetch(`${currentConfig.apiUrl}/sync/upload`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Branch-ID': currentConfig.branchId,
            'Authorization': `Bearer ${currentConfig.apiKey}`
          },
          body: JSON.stringify({
            store: storeName,
            records: dirtyItems.map(item => ({
              ...item,
              sourceId: currentConfig?.branchId // Ensure source is tagged
            }))
          })
        });

        if (!response.ok) throw new Error(`Upload failed for ${storeName}: ${response.statusText}`);

        const result = await response.json();
        
        // Mark as synced locally
        if (result.success) {
           const db = getDB();
           const tx = db.transaction(storeName, 'readwrite');
           const store = tx.objectStore(storeName);
           
           dirtyItems.forEach(item => {
             store.put({ ...item, isSynced: true });
           });
           
           totalUploaded += dirtyItems.length;
        }
      }
    }

    // 2. DOWNLOAD CHANGES
    updateStatus({ message: 'Checking for updates...' });
    const lastSync = localStorage.getItem('erp_last_sync_time') || '1970-01-01T00:00:00.000Z';
    
    const response = await fetch(`${currentConfig.apiUrl}/sync/download?since=${lastSync}&branchId=${currentConfig.branchId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${currentConfig.apiKey}`
      }
    });

    if (!response.ok) throw new Error(`Download failed: ${response.statusText}`);
    
    const updates = await response.json(); // Expected: { [storeName]: [records...] }
    
    let totalDownloaded = 0;
    
    if (updates && typeof updates === 'object') {
       const db = getDB();
       
       for (const [storeName, records] of Object.entries(updates)) {
          if (!STORES_TO_SYNC.includes(storeName)) continue;
          if (!Array.isArray(records) || records.length === 0) continue;

          const tx = db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          
          for (const record of records) {
             // CONFLICT RESOLUTION: Server Wins (usually) or Timestamp check
             // For simple sync, we assume Server has authority or merged data
             store.put({ ...record, isSynced: true }); 
          }
          totalDownloaded += records.length;
       }
    }

    // Success
    const now = new Date().toISOString();
    localStorage.setItem('erp_last_sync_time', now);
    updateStatus({ 
      status: 'IDLE', 
      lastSyncTime: now, 
      pendingUploads: 0,
      message: `Sync Complete. Uploaded: ${totalUploaded}, Downloaded: ${totalDownloaded}` 
    });

  } catch (error: any) {
    console.error("Sync Error:", error);
    updateStatus({ status: 'ERROR', message: error.message || 'Sync failed' });
  } finally {
    isSyncing = false;
  }
};

// Auto-Sync Loop: Check for updates every 15 seconds for near-instant multi-device sync
setInterval(performSync, 15000); 
performSync(); // Also run once on service load
