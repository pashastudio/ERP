
import { createClient } from '@supabase/supabase-js';

const defaultUrl = import.meta.env.VITE_SUPABASE_URL || '';
const defaultKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Load from localStorage if available (override env)
const savedConfig = JSON.parse(localStorage.getItem('erp_sync_config') || '{}');
const activeUrl = savedConfig.supabaseUrl || defaultUrl;
const activeKey = savedConfig.supabaseAnonKey || defaultKey;

export let supabase = createClient(
  activeUrl || 'https://placeholder.supabase.co', 
  activeKey || 'placeholder'
);

export const updateSupabaseClient = (url: string, key: string) => {
  supabase = createClient(url, key);
};
