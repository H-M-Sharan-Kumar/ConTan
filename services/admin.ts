// Admin data layer (docs/API.md §1, §2, §5, §6, §10). RLS and the Edge Functions enforce roles;
// these calls only shape requests. Demo mode works on in-memory sample data.
import { hasSupabase, supabase } from '@/lib/supabase';
import { session, type PickedFile } from './api';
import * as mock from './mock';
import type { Achievement, CampusEvent, Level, Pillar, Post, Profile, Result } from './types';

const live = () => hasSupabase && !session.demo;
const isMock = (id: string) => id.startsWith('m-');
const newId = () => 'm-' + Math.random().toString(36).slice(2, 10);
async function run<T>(q: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

export type PendingAchievement = Achievement & {
  proof_url: string; event_link: string | null; created_at: string;
  student: { full_name: string; usn: string | null; branch_code: string | null };
};
export interface Activity { id: string; admin_name: string; action: string; target_type: string; created_at: string }
export interface AdminUser { id: string; full_name: string; college_email: string; role: 'admin' | 'super_admin' }

// ---------- Overview ----------
export async function getOverview() {
  if (!live()) {
    return {
      pending: mock.pendingAchievements.length, pendingEvents: mock.pendingEvents.length,
      students: mock.students.length, alumni: mock.alumni.length, verified: mock.achievements.filter((a) => a.status === 'verified').length,
      activity: mock.activity as Activity[],
    };
  }
  const count = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
  const [pending, pendingEvents, students, alumni, verified, act] = await Promise.all([
    count(supabase.from('achievements').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
    count(supabase.from('events').select('id', { count: 'exact', head: true }).eq('status', 'pending_review')),
    count(supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student').eq('is_alumni', false)),
    count(supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student').eq('is_alumni', true)),
    count(supabase.from('achievements').select('id', { count: 'exact', head: true }).eq('status', 'verified')),
    run(supabase.from('admin_activity').select('*, admin:profiles!admin_id(full_name)').order('created_at', { ascending: false }).limit(30)),
  ]);
  const activity = (act as any[]).map((a) => ({ ...a, admin_name: a.admin?.full_name ?? 'Admin' }));
  return { pending, pendingEvents, students, alumni, verified, activity };
}

// ---------- Verification ----------
export async function getQueue(): Promise<PendingAchievement[]> {
  if (!live()) return mock.pendingAchievements as PendingAchievement[];
  return run(supabase.from('achievements').select('*, student:profiles!student_id(full_name,usn,branch_code)').eq('status', 'pending').order('created_at')) as Promise<PendingAchievement[]>;
}
export async function certificateUrl(path: string) {
  if (!live() || isMock(path.split('/')[0] ?? '')) return null;
  const { data, error } = await supabase.storage.from('certificates').createSignedUrl(path, 600);
  if (error) throw error;
  return data.signedUrl;
}
export async function review(a: PendingAchievement, verdict: 'verified' | 'rejected', reason?: string) {
  if (!live() || isMock(a.id)) {
    mock.pendingAchievements.splice(mock.pendingAchievements.findIndex((x) => x.id === a.id), 1);
    mock.activity.unshift({ id: newId(), admin_name: 'You', action: `${verdict === 'verified' ? 'verified' : 'rejected'}_achievement`, target_type: 'achievement', created_at: new Date().toISOString() });
    return;
  }
  await run(supabase.from('achievements').update(verdict === 'verified' ? { status: 'verified' } : { status: 'rejected', rejection_reason: reason }).eq('id', a.id));
}

// ---------- Students ----------
export async function searchStudents(q: string): Promise<Profile[]> {
  const needle = q.trim().toLowerCase();
  if (!live()) return mock.students.filter((s) => !needle || [s.full_name, s.usn ?? ''].some((x) => x.toLowerCase().includes(needle)));
  let query = supabase.from('profiles_view').select('*').eq('role', 'student').order('full_name').limit(50);
  if (needle) query = query.or(`full_name.ilike.%${needle.replace(/[%,()]/g, '')}%,usn.ilike.%${needle.replace(/[%,()]/g, '')}%`);
  return run(query) as Promise<Profile[]>;
}
export async function setAlumni(p: Profile, isAlumni: boolean) {
  if (!live() || isMock(p.id)) return void Object.assign(mock.students.find((s) => s.id === p.id) ?? {}, { is_alumni: isAlumni });
  await run(supabase.from('profiles').update({ is_alumni: isAlumni }).eq('id', p.id));
}
export interface NewRecord { pillar: Pillar; event_name: string; event_date: string; level: Level | null; result: Result | null; cgpa: number | null }
export async function addVerifiedRecord(studentId: string, rec: NewRecord, file: PickedFile) {
  if (!live() || isMock(studentId)) {
    mock.achievements.unshift({ ...rec, id: newId(), student_id: studentId, points: null, status: 'verified' });
    return;
  }
  // Admins upload into their own folder (storage policy); admins can read every certificate.
  const me = session.userId!;
  const path = `${me}/${Date.now()}.${file.name.split('.').pop()?.toLowerCase() ?? 'pdf'}`;
  const body = file.file ?? (await (await fetch(file.uri)).arrayBuffer());
  const up = await supabase.storage.from('certificates').upload(path, body, { contentType: file.mimeType ?? undefined });
  if (up.error) throw up.error;
  await run(supabase.from('achievements').insert({ ...rec, student_id: studentId, proof_url: path, status: 'verified' }));
}

// ---------- Posts ----------
export interface NewMedia { uri: string; type: 'image' | 'video'; mimeType?: string | null; duration?: number; file?: Blob; name: string }
export async function createPost(body: string, media: NewMedia[], tagIds: string[], pinned: boolean, authorName: string) {
  if (!live()) {
    mock.posts.unshift({
      id: newId(), author_name: authorName, body, is_pinned: pinned, created_at: new Date().toISOString(), likes: 0, liked: false, comments: [],
      media: media.map((m) => ({ type: m.type, path: m.name, url: m.type === 'video' ? m.uri : undefined, duration: m.duration, caption: m.type === 'image' ? m.name : undefined })),
      tags: mock.students.filter((s) => tagIds.includes(s.id)).map((s) => ({ id: s.id, full_name: s.full_name })),
    });
    return;
  }
  const uploaded = [];
  for (const m of media) {
    const path = `${session.userId}/${Date.now()}-${m.name.replace(/[^\w.-]/g, '_')}`;
    const data = m.file ?? (await (await fetch(m.uri)).arrayBuffer());
    const up = await supabase.storage.from('feed-media').upload(path, data, { contentType: m.mimeType ?? undefined });
    if (up.error) throw up.error;
    uploaded.push(m.type === 'video' ? { type: 'video', path, duration: Math.round(m.duration ?? 0) } : { type: 'image', path });
  }
  const post = await run(supabase.from('feed_posts').insert({ body, media: uploaded, is_pinned: pinned }).select('id').single()) as { id: string };
  const realTags = tagIds.filter((id) => !isMock(id));
  if (realTags.length) await run(supabase.from('post_tags').insert(realTags.map((student_id) => ({ post_id: post.id, student_id }))));
}
export async function setPinned(post: Post, pinned: boolean) {
  if (!live() || isMock(post.id)) return void Object.assign(mock.posts.find((p) => p.id === post.id) ?? {}, { is_pinned: pinned });
  await run(supabase.from('feed_posts').update({ is_pinned: pinned }).eq('id', post.id));
}
export async function deletePost(post: Post) {
  if (!live() || isMock(post.id)) return void mock.posts.splice(mock.posts.findIndex((p) => p.id === post.id), 1);
  await run(supabase.from('feed_posts').delete().eq('id', post.id));
}

// ---------- Events ----------
export async function getEventQueue(): Promise<CampusEvent[]> {
  if (!live()) return mock.pendingEvents;
  return run(supabase.from('events').select('*').eq('status', 'pending_review').order('created_at')) as Promise<CampusEvent[]>;
}
export async function reviewEvent(e: CampusEvent, status: 'approved' | 'rejected') {
  if (!live() || isMock(e.id)) {
    mock.pendingEvents.splice(mock.pendingEvents.findIndex((x) => x.id === e.id), 1);
    if (status === 'approved') mock.events.unshift({ ...e });
    return;
  }
  await run(supabase.from('events').update({ status }).eq('id', e.id));
}
export type NewEvent = Pick<CampusEvent, 'title' | 'type' | 'mode' | 'url' | 'location' | 'state' | 'start_date' | 'end_date' | 'registration_deadline' | 'description'>;
export async function addEvent(e: NewEvent) {
  if (!live()) return void mock.events.unshift({ ...e, id: newId(), is_past: false, interested_count: 0, interested: false });
  await run(supabase.from('events').insert({ ...e, status: 'approved' }));
}
export async function scanNow(): Promise<{ found: number; inserted: number }> {
  if (!live()) throw new Error('Scanning runs on the live backend. Log in with a real admin account to use it.');
  const { data, error } = await supabase.functions.invoke('discover-events', { body: {} });
  if (error) throw new Error(await functionError(error));
  return data;
}

// ---------- Admins (HOD) ----------
export async function getAdmins(): Promise<AdminUser[]> {
  if (!live()) return mock.admins;
  return run(supabase.from('profiles_view').select('id,full_name,college_email,role').in('role', ['admin', 'super_admin']).order('role', { ascending: false })) as Promise<AdminUser[]>;
}
export async function createAdmin(full_name: string, email: string, password: string) {
  if (!live()) return void mock.admins.push({ id: newId(), full_name, college_email: email.toLowerCase(), role: 'admin' });
  const { error } = await supabase.functions.invoke('create-admin', { body: { full_name, email, password } });
  if (error) throw new Error(await functionError(error));
}
export async function removeAdmin(id: string) {
  if (!live() || isMock(id)) return void mock.admins.splice(mock.admins.findIndex((a) => a.id === id), 1);
  const { error } = await supabase.functions.invoke('create-admin', { method: 'DELETE', body: { user_id: id } });
  if (error) throw new Error(await functionError(error));
}

// Edge Functions answer { error: { code, message } }; surface the message.
async function functionError(error: any): Promise<string> {
  try {
    const body = await error.context?.json?.();
    return body?.error?.message ?? error.message;
  } catch {
    return error.message ?? 'Request failed';
  }
}
