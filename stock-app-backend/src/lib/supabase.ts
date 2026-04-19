import { createClient } from '@supabase/supabase-js';

/*
 * This module exports a Supabase client.  The anonymous key is sufficient for
 * client‑side operations such as sign in and sign up.  For server‑side
 * operations (e.g. inserting into tables protected by row level security), a
 * separate service key should be loaded from the environment and used via
 * server functions in the services layer.
 */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;


if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Supabase environment variables are not set');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceRoleKey
);