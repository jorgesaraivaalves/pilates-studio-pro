import { createClient } from '@supabase/supabase-js';

const supabaseUrl: unknown = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey: unknown = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (typeof supabaseUrl !== 'string' || !supabaseUrl) {
  throw new Error('Missing environment variable: VITE_SUPABASE_URL');
}

if (typeof supabaseAnonKey !== 'string' || !supabaseAnonKey) {
  throw new Error('Missing environment variable: VITE_SUPABASE_ANON_KEY');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
