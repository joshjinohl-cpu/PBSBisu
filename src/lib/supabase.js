import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Log natin para makita sa terminal kung nababasa ba ang URL
if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Supabase credentials missing! Check your .env.local file.");
}

// Keep Supabase Auth/OAuth intact; table requests go through the app's verified JWT gateway.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url);
    if (typeof window !== 'undefined' && url.origin === new URL(supabaseUrl).origin && url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.slice('/rest/v1/'.length);
      const headers = new Headers(init.headers);
      headers.delete('apikey'); headers.delete('authorization');
      const token = window.localStorage.getItem('token');
      if (token) headers.set('Authorization', `Bearer ${token}`);
      return fetch(`/api/data/${table}${url.search}`, { ...init, headers });
    }
    return fetch(input, init);
  } }
});
