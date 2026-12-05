// Data layer. Live Supabase first (queries from docs/API.md); sample data in demo mode,
// when Supabase isn't configured, or when public lists come back empty.
import { hasSupabase, supabase } from '@/lib/supabase';
import * as mock from './mock';
import type { Achievement, Alumnus, AppNotification, Board, CampusEvent, Group, LeaderRow, Level, Pillar, Post, Profile, Result, Stats, Team, TeamMessage } from './types';

export const session = { demo: true, userId: null as string | null };
const isMock = (id: string) => id.startsWith('m-');
const live = () => hasSupabase && !session.demo;
const uid = () => session.userId ?? 'm-me';
const id = () => 'm-' + Math.random().toString(36).slice(2, 10);

async function read<T>(query: () => PromiseLike<{ data: unknown; error: unknown }>, map: (d: any) => T, fallback: () => T, emptyOk = false): Promise<T> {
  if (!live()) return fallback();
  try {
    const { data, error } = await query();
    if (error) throw error;
    const out = map(data);
    return !emptyOk && (out == null || (Array.isArray(out) && out.length === 0)) ? fallback() : out;
  } catch (e) {
    console.warn('[api] live read failed, using sample data', e);
    return fallback();
  }
}
async function write(query: () => PromiseLike<{ error: unknown }>) {
  const { error } = await query();
  if (error) throw error;
}

const mediaUrl = (path: string) => supabase.storage.from('feed-media').getPublicUrl(path).data.publicUrl;

// ---------- Auth helpers ----------
export async function parseCollegeEmail(email: string) {
  const fallback = () => {
    const m = /^([1-4][a-z]{2}(\d{2})([a-z]{2})\d{3})@bitm\.edu\.in$/i.exec(email.trim());
    if (!m) return null;
    const join = 2000 + Number(m[2]);
    return { usn: m[1].toUpperCase(), branch_code: m[3].toUpperCase(), branch_name: m[3].toUpperCase(), join_year: join, graduation_year: join + 4, current_year: Math.min(4, Math.max(1, 2026 - join + 1)) };
  };
  if (!hasSupabase) return fallback();
  const { data, error } = await supabase.rpc('parse_college_email', { p_email: email.trim() });
  if (error) return null;
  return (Array.isArray(data) ? data[0] : data) ?? null;
}

// ---------- Home ----------
export async function getStats(): Promise<Stats> {
  const fallback = () => ({ verified: mock.achievements.filter((a) => a.status === 'verified').length, students: mock.students.length, openTeams: mock.teams.filter((t) => t.status === 'open').length, upcoming: mock.events.filter((e) => !e.is_past).length });
  if (!live()) return fallback();
  try {
    const c = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
    const [verified, students, openTeams, upcoming] = await Promise.all([
      c(supabase.from('achievements').select('id', { count: 'exact', head: true }).eq('status', 'verified')),
      c(supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student').eq('is_alumni', false)),
      c(supabase.from('teams').select('id', { count: 'exact', head: true }).eq('status', 'open')),
      c(supabase.from('events_feed').select('id', { count: 'exact', head: true }).eq('status', 'approved').eq('is_past', false)),
    ]);
    return verified + students + openTeams + upcoming === 0 ? fallback() : { verified, students, openTeams, upcoming };
  } catch {
    return fallback();
  }
}

// ---------- Leaderboard ----------
const rankKey = (b: Board) => `${b}_rank` as const;
export function getLeaderboard(board: Board, group: Group, branch?: string): Promise<LeaderRow[]> {
  const key = rankKey(board);
  return read(
    () => {
      let q = supabase.from('leaderboard_scores').select('*').eq('group', group).not(key, 'is', null).order(key).limit(50);
      if (branch) q = q.eq('branch_code', branch);
      return q;
    },
    (d) => d as LeaderRow[],
    () => mock.leaderboard.filter((r) => r.group === group && r[key] != null && (!branch || r.branch_code === branch)).sort((a, b) => a[key]! - b[key]!),
  );
}

// ---------- Profiles & achievements ----------
export function getProfile(pid: string): Promise<Profile | null> {
  if (isMock(pid)) return Promise.resolve(mock.students.find((s) => s.id === pid) ?? null);
  return read(() => supabase.from('profiles_view').select('*').eq('id', pid).single(), (d) => d as Profile, () => null, true);
}
export function getAchievements(studentId: string, onlyVerified = false): Promise<Achievement[]> {
  const fallback = () => mock.achievements.filter((a) => a.student_id === studentId && (!onlyVerified || a.status === 'verified'));
  if (isMock(studentId)) return Promise.resolve(fallback());
  return read(() => {
    let q = supabase.from('achievements').select('*').eq('student_id', studentId).order('event_date', { ascending: false });
    if (onlyVerified) q = q.eq('status', 'verified');
    return q;
  }, (d) => d as Achievement[], () => [], true);
}
export function getRank(studentId: string): Promise<LeaderRow | null> {
  const fallback = () => mock.leaderboard.find((r) => r.student_id === studentId) ?? null;
  if (isMock(studentId)) return Promise.resolve(fallback());
  return read(() => supabase.from('leaderboard_scores').select('*').eq('student_id', studentId).maybeSingle(), (d) => d as LeaderRow | null, () => null, true);
}
export async function updateMyProfile(patch: Pick<Profile, 'full_name' | 'bio' | 'skills' | 'github_url' | 'linkedin_url'>) {
  if (!live() || isMock(uid())) return void Object.assign(mock.students.find((s) => s.id === uid()) ?? {}, patch);
  await write(() => supabase.from('profiles').update(patch).eq('id', uid()));
}

export interface NewAchievement { pillar: Pillar; event_name: string; event_date: string; level: Level | null; result: Result | null; cgpa: number | null; event_link: string | null }
export interface PickedFile { uri: string; name: string; mimeType?: string | null; file?: Blob }
export async function submitAchievement(input: NewAchievement, file: PickedFile) {
  if (!live()) {
    mock.achievements.unshift({ ...input, id: id(), student_id: uid(), points: null, status: 'pending' });
    return;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'pdf';
  const path = `${uid()}/${Date.now()}.${ext}`;
  const body = file.file ?? (await (await fetch(file.uri)).arrayBuffer());
  const up = await supabase.storage.from('certificates').upload(path, body, { contentType: file.mimeType ?? undefined });
  if (up.error) throw up.error;
  await write(() => supabase.from('achievements').insert({ ...input, student_id: uid(), proof_url: path }));
}

// ---------- Feed ----------
const comments = new Map<string, Post['comments']>(); // shortcut: comments are in-memory only, backend has no comments table yet
export function getPosts(): Promise<Post[]> {
  return read(
    () => supabase.from('feed_posts')
      .select('*, author:profiles!author_id(full_name), tags:post_tags(student:profiles(id,full_name)), likes:post_likes(count)')
      .order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).range(0, 19),
    (d: any[]) => d.map((r) => ({
      id: r.id, author_name: r.author?.full_name ?? 'BITM', body: r.body, is_pinned: r.is_pinned, created_at: r.created_at,
      media: (r.media ?? []).map((m: any) => ({ ...m, url: mediaUrl(m.path) })),
      tags: (r.tags ?? []).map((t: any) => t.student).filter(Boolean), likes: r.likes?.[0]?.count ?? 0, liked: false,
      comments: comments.get(r.id) ?? [],
    })),
    () => mock.posts,
  ).then(async (list) => {
    if (!live() || !session.userId || isMock(list[0]?.id ?? 'm-')) return list;
    const { data } = await supabase.from('post_likes').select('post_id').eq('user_id', session.userId).in('post_id', list.map((x) => x.id));
    const liked = new Set((data ?? []).map((x) => x.post_id));
    return list.map((x) => ({ ...x, liked: liked.has(x.id) }));
  });
}
export async function getPost(pid: string) {
  return (await getPosts()).find((x) => x.id === pid) ?? null;
}
export async function setLike(post: Post, like: boolean) {
  if (!live() || isMock(post.id)) {
    const m = mock.posts.find((x) => x.id === post.id);
    if (m) Object.assign(m, { liked: like, likes: m.likes + (like ? 1 : -1) });
    return;
  }
  await write(() => like
    ? supabase.from('post_likes').insert({ post_id: post.id, user_id: uid() })
    : supabase.from('post_likes').delete().match({ post_id: post.id, user_id: uid() }));
}
export async function addComment(postId: string, author: string, body: string) {
  const c = { id: id(), author, body, created_at: new Date().toISOString() };
  const m = mock.posts.find((x) => x.id === postId);
  if (m) m.comments.push(c);
  else comments.set(postId, [...(comments.get(postId) ?? []), c]);
  return c;
}

// ---------- Events ----------
export function getEvents(past: boolean): Promise<CampusEvent[]> {
  return read(
    () => {
      const q = supabase.from('events_feed').select('*').eq('status', 'approved').eq('is_past', past);
      return past ? q.order('start_date', { ascending: false }) : q.order('is_karnataka', { ascending: false }).order('registration_deadline', { nullsFirst: false });
    },
    (d: any[]) => d.map((e) => ({ ...e, interested: false })),
    () => mock.events.filter((e) => e.is_past === past),
  );
}
export async function setInterest(ev: CampusEvent, on: boolean) {
  if (!live() || isMock(ev.id)) {
    const m = mock.events.find((x) => x.id === ev.id);
    if (m) Object.assign(m, { interested: on, interested_count: m.interested_count + (on ? 1 : -1) });
    return;
  }
  await write(() => on
    ? supabase.from('event_interests').insert({ event_id: ev.id, user_id: uid() })
    : supabase.from('event_interests').delete().match({ event_id: ev.id, user_id: uid() }));
}

// ---------- Teams ----------
const mapTeam = (t: any): Team => ({
  id: t.id, owner_id: t.owner_id, title: t.title, description: t.description, skills_needed: t.skills_needed, max_members: t.max_members,
  apply_by: t.apply_by, status: t.status, event_title: t.event?.title ?? t.custom_event_name ?? '', event_type: t.event?.type ?? null,
  members: (t.members ?? []).map((m: any) => ({ user_id: m.user_id, is_owner: m.is_owner, full_name: m.profile?.full_name ?? '', avatar_url: m.profile?.avatar_url ?? null, skills: m.profile?.skills ?? [] })),
  requested: false,
});
const TEAM_SELECT = '*, event:events(title,type), members:team_members(user_id,is_owner,profile:profiles(full_name,avatar_url,skills))';
export function getTeams(): Promise<Team[]> {
  return read(() => supabase.from('teams').select(TEAM_SELECT).neq('status', 'closed').order('created_at', { ascending: false }),
    (d: any[]) => d.map(mapTeam), () => mock.teams);
}
export function getTeam(tid: string): Promise<Team | null> {
  if (isMock(tid)) return Promise.resolve(mock.teams.find((t) => t.id === tid) ?? null);
  return read(() => supabase.from('teams').select(TEAM_SELECT).eq('id', tid).single(), mapTeam, () => null, true);
}
export async function requestJoin(team: Team, message: string) {
  if (!live() || isMock(team.id)) return void Object.assign(mock.teams.find((t) => t.id === team.id) ?? {}, { requested: true });
  await write(() => supabase.from('join_requests').insert({ team_id: team.id, user_id: uid(), message }));
}
export function getMessages(tid: string): Promise<TeamMessage[]> {
  if (isMock(tid)) return Promise.resolve(mock.messages.filter((m) => m.team_id === tid));
  return read(() => supabase.from('team_messages').select('*, sender:profiles!sender_id(full_name)').eq('team_id', tid).order('created_at'),
    (d: any[]) => d.map((m) => ({ ...m, sender_name: m.sender?.full_name ?? '' })), () => [], true);
}
export async function sendMessage(tid: string, body: string, senderName: string): Promise<TeamMessage> {
  const msg = { id: id(), team_id: tid, sender_id: uid(), sender_name: senderName, body, created_at: new Date().toISOString() };
  if (!live() || isMock(tid)) {
    mock.messages.push(msg);
    return msg;
  }
  await write(() => supabase.from('team_messages').insert({ team_id: tid, sender_id: uid(), body }));
  return msg;
}
export function onTeamMessage(tid: string, cb: (m: TeamMessage) => void) {
  if (!live() || isMock(tid)) return () => {};
  const ch = supabase.channel('team-' + tid)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'team_messages', filter: `team_id=eq.${tid}` },
      (p) => p.new.sender_id !== uid() && cb({ ...(p.new as TeamMessage), sender_name: '' }))
    .subscribe();
  return () => void supabase.removeChannel(ch);
}

// ---------- Notifications ----------
export function getNotifications(): Promise<AppNotification[]> {
  return read(() => supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50),
    (d) => d as AppNotification[], () => mock.notifications, true);
}
export async function markRead(nid?: string) {
  if (!live() || (nid && isMock(nid))) {
    mock.notifications.forEach((n) => (!nid || n.id === nid) && (n.is_read = true));
    return;
  }
  await write(() => nid
    ? supabase.from('notifications').update({ is_read: true }).eq('id', nid)
    : supabase.from('notifications').update({ is_read: true }).eq('is_read', false));
}

// ---------- Alumni ----------
export function getAlumni(): Promise<Alumnus[]> {
  return read(() => supabase.from('alumni_hall_of_fame').select('*').order('batch', { ascending: false }),
    (d: any[]) => d.map((a) => ({ ...a, pillars: a.pillars ?? [], top_achievements: a.top_achievements ?? [] })), () => mock.alumni);
}
export async function getAlumnus(aid: string) {
  return (await getAlumni()).find((a) => a.id === aid) ?? null;
}
const mentorshipSent = new Set<string>();
export const hasRequestedMentorship = (aid: string) => mentorshipSent.has(aid);
export async function requestMentorship(aid: string, message: string) {
  if (live() && !isMock(aid)) await write(() => supabase.from('mentorship_requests').insert({ student_id: uid(), alumni_id: aid, message }));
  mentorshipSent.add(aid);
}
