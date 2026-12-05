import { createClient } from '@supabase/supabase-js';

// Default Supabase Cloud configuration for Photobo Studio
const DEFAULT_SUPABASE_URL = 'https://ldniyherlubimlpaceet.supabase.co';
const DEFAULT_SUPABASE_KEY = 'sb_publishable_q06uo-z7ITVIisM6eWVMwA_XDowA5xK';

// Get keys from environment or localStorage for in-app configuration
export const getSupabaseConfig = () => {
  const savedUrl = typeof window !== 'undefined' ? localStorage.getItem('photobo_supabase_url') : '';
  const savedKey = typeof window !== 'undefined' ? localStorage.getItem('photobo_supabase_key') : '';
  const envUrl = import.meta.env.VITE_SUPABASE_URL;
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  return {
    url: savedUrl || envUrl || DEFAULT_SUPABASE_URL,
    key: savedKey || envKey || DEFAULT_SUPABASE_KEY,
  };
};

let supabaseInstance = null;

export const getSupabase = () => {
  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;
  if (!supabaseInstance) {
    try {
      supabaseInstance = createClient(url, key);
    } catch (err) {
      console.error('Supabase init error:', err);
      return null;
    }
  }
  return supabaseInstance;
};

export const resetSupabaseClient = () => {
  supabaseInstance = null;
};
