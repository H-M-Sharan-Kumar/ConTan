// Service-role client and caller identity. The service role key never leaves the Edge runtime.
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

export function serviceClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new HttpError(500, 'not_configured', 'Supabase is not configured');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Returns the logged-in caller, or null for visitors / anon-key requests.
export async function getCaller(req: Request, db: SupabaseClient): Promise<User | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  return error ? null : data.user;
}

export async function getRole(db: SupabaseClient, userId: string): Promise<string | null> {
  const { data } = await db.from('profiles').select('role').eq('id', userId).maybeSingle();
  return data?.role ?? null;
}

export async function requireRole(req: Request, db: SupabaseClient, roles: string[]): Promise<User> {
  const user = await getCaller(req, db);
  if (!user) throw new HttpError(401, 'unauthorized', 'Login required');
  const role = await getRole(db, user.id);
  if (!role || !roles.includes(role)) throw new HttpError(403, 'forbidden', 'Not allowed for your role');
  return user;
}
