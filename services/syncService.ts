
import { getDB, getAllFromStore, updateInStore, addToStore } from '../database/db';
import { SyncStatus } from '../types';
import { supabase, updateSupabaseClient } from './supabaseClient';

const CONFIG_KEY = 'erp_sync_config';

interface SyncConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  branchId: string;
}

const defaultUrl = import.meta.env.VITE_SUPABASE_URL || '';
const defaultKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

let currentConfig: SyncConfig = JSON.parse(localStorage.getItem(CONFIG_KEY) || JSON.stringify({
  supabaseUrl: defaultUrl,
  supabaseAnonKey: defaultKey,
  branchId: 'HQ-01'
}));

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
  
  // Update the client with new keys
  updateSupabaseClient(config.supabaseUrl, config.supabaseAnonKey);
  
  // Re-initialize listeners
  setupRealtimeListeners();
};

export const getSyncStatus = () => syncStatus;

const updateStatus = (status: Partial<SyncStatus>) => {
  syncStatus = { ...syncStatus, ...status };
  window.dispatchEvent(new CustomEvent('sync-status-changed', { detail: syncStatus }));
};

const isOnline = () => navigator.onLine;

let isSyncing = false;

// --- REALTIME SUBSCRIPTIONS ---
let channel: any = null;

export const setupRealtimeListeners = () => {
  if (channel) {
    channel.unsubscribe();
  }

  if (!currentConfig.supabaseUrl || !currentConfig.supabaseAnonKey || currentConfig.supabaseAnonKey === 'PLACEHOLDER_ANON_KEY') {
    console.warn("Supabase not fully configured for Realtime.");
    return;
  }

  console.log("🚀 Setting up Realtime Sync Handshake...");

  channel = supabase
    .channel('erp_realtime_changes')
    .on('postgres_changes', { event: '*', schema: 'public' }, async (payload) => {
      console.log('☁️ Cloud Change Detected:', payload);
      await handleCloudUpdate(payload);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        updateStatus({ status: 'IDLE', message: 'Connected to Cloud Realtime' });
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        updateStatus({ status: 'OFFLINE', message: 'Realtime Connection Lost' });
      }
    });
};

const handleCloudUpdate = async (payload: any) => {
  const { table, new: newRecord, old: oldRecord, eventType } = payload;
  if (!STORES_TO_SYNC.includes(table)) return;

  try {
    const dbInstance = getDB();
    if (!dbInstance) return; // DB not ready yet
    
    if (eventType === 'INSERT' || eventType === 'UPDATE') {
      if (newRecord.sourceId === currentConfig.branchId) return;
      await updateInStore(table, { ...newRecord, isSynced: true });
    } 
    else if (eventType === 'DELETE') {
      if (oldRecord && oldRecord.id) {
        const tx = dbInstance.transaction(table, 'readwrite');
        tx.objectStore(table).delete(oldRecord.id);
        await new Promise((resolve) => tx.oncomplete = resolve);
      }
    }

    // Always notify the UI to refresh
    window.dispatchEvent(new CustomEvent('erp-data-updated'));
  } catch (err) {
    console.error("Error handling cloud update:", err);
  }
};

// --- MANUAL SYNC / INITIAL PULL ---
export const performSync = async () => {
  if (isSyncing) return;
  if (!isOnline()) {
    updateStatus({ status: 'OFFLINE', message: 'No internet connection' });
    return;
  }

  // Check if DB is actually ready before proceeding
  try {
    getDB();
  } catch (e) {
    // If DB is not ready, we wait and try again or just return
    // To avoid the console error noise, we just return if we're calling this from module init
    return; 
  }

  try {
    isSyncing = true;
    updateStatus({ status: 'SYNCING', message: 'Synchronizing with Cloud...' });

    let totalUploaded = 0;
    let totalDownloaded = 0;

    // 1. UPLOAD LOCAL CHANGES
    for (const storeName of STORES_TO_SYNC) {
      const allItems = await getAllFromStore<any>(storeName);
      const dirtyItems = allItems.filter(item => item.isSynced === false || item.isSynced === undefined);
      
      if (dirtyItems.length > 0) {
        // Upload in batches of 50
        for (let i = 0; i < dirtyItems.length; i += 50) {
          const batch = dirtyItems.slice(i, i + 50).map(item => ({
            ...item,
            sourceId: currentConfig.branchId,
            isSynced: true,
            updatedAt: new Date().toISOString()
          }));

          const { error } = await supabase.from(storeName).upsert(batch);
          if (error) throw error;

          // Mark as synced locally
          const dbInstance = getDB();
          const tx = dbInstance.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          batch.forEach(item => store.put(item));
          totalUploaded += batch.length;
        }
      }
    }

    // 2. DOWNLOAD CLOUD UPDATES (since last sync)
    const lastSync = localStorage.getItem('erp_last_sync_time') || '1970-01-01T00:00:00.000Z';
    
    for (const storeName of STORES_TO_SYNC) {
      const { data, error } = await supabase
        .from(storeName)
        .select('*')
        .gt('updatedAt', lastSync);

      if (error) throw error;

      if (data && data.length > 0) {
        const dbInstance = getDB();
        const tx = dbInstance.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        
        data.forEach(record => {
          if (record.sourceId !== currentConfig.branchId) {
            store.put({ ...record, isSynced: true });
            totalDownloaded++;
          }
        });
      }
    }

    const now = new Date().toISOString();
    localStorage.setItem('erp_last_sync_time', now);
    updateStatus({ 
      status: 'IDLE', 
      lastSyncTime: now, 
      message: `Sync Ready. ↑${totalUploaded} ↓${totalDownloaded}` 
    });

    if (totalDownloaded > 0) {
      window.dispatchEvent(new CustomEvent('erp-data-updated'));
    }

  } catch (error: any) {
    console.error("Cloud Sync Error:", error);
    updateStatus({ status: 'ERROR', message: error.message || 'Sync failed' });
  } finally {
    isSyncing = false;
  }
};

export const deleteFromCloud = async (table: string, id: string) => {
  if (!isOnline()) return;
  try {
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) console.error(`Error deleting ${id} from ${table} in cloud:`, error);
  } catch (err) {
    console.error("Cloud Delete Failed:", err);
  }
};

// Initialize listeners
setupRealtimeListeners();

// Background Interval
setInterval(performSync, 300000); 

// DO NOT call performSync() immediately here. 
// It will be triggered by erpService once the database is confirmed ready.
