// HOD (super_admin) creates or removes admin accounts.
// POST   { email, full_name, password } -> 201 { id, email, full_name, role: 'admin' }
// DELETE { user_id }                    -> 200 { id, deleted: true }
import { handler, HttpError, json, readJson } from '../_shared/http.ts';
import { requireRole, serviceClient } from '../_shared/supabase.ts';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(handler(async (req) => {
  const db = serviceClient();
  const caller = await requireRole(req, db, ['super_admin']);
  const body = await readJson(req);

  if (req.method === 'POST') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const fullName = String(body.full_name ?? '').trim();
    const password = String(body.password ?? '');
    if (!EMAIL.test(email)) throw new HttpError(400, 'invalid_email', 'A valid staff email is required');
    if (!fullName || fullName.length > 120) throw new HttpError(400, 'invalid_name', 'full_name is required');
    if (password.length < 8) throw new HttpError(400, 'weak_password', 'Temporary password needs at least 8 characters');

    const { data, error } = await db.auth.admin.createUser({
      email, password, email_confirm: true,
      app_metadata: { role: 'admin' },     // read by the signup trigger; clients cannot set app_metadata
      user_metadata: { full_name: fullName },
    });
    if (error) throw new HttpError(error.status === 422 ? 409 : 400, 'create_failed', error.message);
    await db.from('admin_activity').insert({
      admin_id: caller.id, action: 'created_admin', target_type: 'profile', target_id: data.user.id,
    });
    return json({ id: data.user.id, email, full_name: fullName, role: 'admin' }, 201);
  }

  if (req.method === 'DELETE') {
    const id = String(body.user_id ?? '');
    if (!UUID.test(id)) throw new HttpError(400, 'invalid_user_id', 'user_id must be a uuid');
    const { data: target } = await db.from('profiles').select('role').eq('id', id).maybeSingle();
    if (target?.role !== 'admin') throw new HttpError(404, 'not_found', 'No admin with that id');
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) throw new HttpError(400, 'delete_failed', error.message);
    await db.from('admin_activity').insert({
      admin_id: caller.id, action: 'removed_admin', target_type: 'profile', target_id: id,
    });
    return json({ id, deleted: true });
  }

  throw new HttpError(405, 'method_not_allowed', 'Use POST or DELETE');
}));
