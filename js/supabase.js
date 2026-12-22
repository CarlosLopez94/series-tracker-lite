import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// Retrieve credentials from localStorage or fallback to empty strings
let supabaseUrl = localStorage.getItem('supabase_url') || '';
let supabaseAnonKey = localStorage.getItem('supabase_anon_key') || '';

let supabaseClient = null;

export function getSupabaseClient() {
    if (!supabaseClient && supabaseUrl && supabaseAnonKey) {
        supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
    }
    return supabaseClient;
}

export function saveSupabaseConfig(url, key) {
    localStorage.setItem('supabase_url', url.trim());
    localStorage.setItem('supabase_anon_key', key.trim());
    supabaseUrl = url.trim();
    supabaseAnonKey = key.trim();
    supabaseClient = createClient(supabaseUrl, supabaseAnonKey);
}

export function hasSupabaseConfig() {
    return Boolean(localStorage.getItem('supabase_url') && localStorage.getItem('supabase_anon_key'));
}
