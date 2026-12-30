import { createClient, SupabaseClient } from '@supabase/supabase-js';

let cachedClient: SupabaseClient | null = null;

/**
 * Server-only Supabase client authenticated via server-to-DB secret header.
 * Never import this file in client components.
 */
export function getDb(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  const apiSecret = process.env.SUPABASE_API_SECRET || '';

  if (!url || !key) {
    throw new Error('Missing SUPABASE_URL or SUPABASE_KEY environment variables');
  }

  cachedClient = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: apiSecret ? { 'x-app-secret': apiSecret } : {},
    },
  });

  return cachedClient;
}
