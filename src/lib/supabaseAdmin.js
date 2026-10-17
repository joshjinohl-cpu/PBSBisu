import "server-only";
import { createClient } from "@supabase/supabase-js";

let adminClient;

/**
 * Creates a privileged Supabase client for server routes only.
 * The secret key bypasses RLS, so each route using this client must
 * authenticate and authorize its request before accessing private data.
 */
export function getSupabaseAdmin() {
  if (adminClient) return adminClient;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !secretKey) {
    throw new Error(
      "Server Supabase credentials are missing. Configure SUPABASE_SECRET_KEY."
    );
  }

  adminClient = createClient(supabaseUrl, secretKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });

  return adminClient;
}
