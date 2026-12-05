# API contract — Campus Pro Hub backend

The backend is Supabase. Every client (Expo app, web, Postman) talks to the same versioned REST endpoints:

| Surface | Base URL | Used for |
| --- | --- | --- |
| Auth | `{SUPABASE_URL}/auth/v1` | signup, login, session refresh, password reset |
| Data (PostgREST) | `{SUPABASE_URL}/rest/v1` | tables, views, RPC functions (`/rest/v1/rpc/<fn>`) |
| Storage | `{SUPABASE_URL}/storage/v1` | certificates, avatars, feed media |
| Edge Functions | `{SUPABASE_URL}/functions/v1` | `chat`, `discover-events`, `create-admin` |
| Realtime | `wss://…/realtime/v1` | live chat, requests, notifications |

`supabase-js` wraps all of these. The examples below use it, and the raw HTTP form is noted where it helps.

## Headers

| Header | Value | When |
| --- | --- | --- |
| `apikey` | anon key | every request |
| `Authorization` | `Bearer <access_token>` (logged in) or `Bearer <anon key>` (visitor) | every request |
| `Content-Type` | `application/json` | bodies |
| `Prefer` | `return=representation` | when you want the written row back (`.select()` in supabase-js) |

Only the **anon key** goes in the app. Row Level Security decides what each user can read and write.

## Errors

| Source | Shape | Notes |
| --- | --- | --- |
| PostgREST (tables, views, RPC) | `{ code, message, details, hint }` | See the code table below |
| Edge Functions | `{ "error": { "code": "rate_limited", "message": "…" } }` | Status matches: 400, 401, 403, 404, 405, 409, 429, 500, 502, 503 |
| Auth | `{ code, msg }` / `error.message` in supabase-js | e.g. invalid credentials, email not confirmed |

Common PostgREST / database codes:

| HTTP | `code` | Meaning in this app |
| --- | --- | --- |
| 400 | `22023` | Business rule broken (non-college email, invalid USN, team not open, apply-by passed, …). `message` is human readable |
| 400 | `23514` | Check constraint (e.g. `rejection_needs_reason`, `hackathon_fields`, `media_shape`, cgpa out of range) |
| 403 | `42501` | Not allowed: RLS (`new row violates row-level security policy`) or role guard (e.g. "Only admins can change …") |
| 404 | `P0002` | RPC target not found / not yours |
| 409 | `23505` | Duplicate (already liked, already requested, already in a team for this event, USN registered) |
| 401 | `PGRST301` | Expired / invalid JWT: refresh the session |

> A row hidden by RLS does not raise an error: an update/delete simply affects 0 rows. Use `.select()` to check.

## Roles

| Role | How it is identified |
| --- | --- |
| Visitor | no session (anon key) |
| Student | `profiles.role = 'student'`, `is_alumni = false` |
| Alumni | `profiles.role = 'student'`, `is_alumni = true` |
| Admin | `profiles.role = 'admin'` |
| Super Admin (HOD) | `profiles.role = 'super_admin'` |

The client reads its own role from `profiles` after login and uses it only to show or hide screens. The database enforces it again on every write.

---

## 1. Auth & profiles

### Signup preview (before signup)
`POST /rest/v1/rpc/parse_college_email` · public
```json
{ "p_email": "3br25ai134@bitm.edu.in" }
```
200 → `[{ "usn": "3BR25AI134", "branch_code": "AI", "branch_name": "AI & ML", "join_year": 2025, "graduation_year": 2029, "current_year": 2 }]`
400 `22023` → "Only @bitm.edu.in college email addresses are allowed" / "Email prefix X is not a valid USN".

### Signup
```ts
supabase.auth.signUp({ email, password, options: { data: { full_name } } })
```
- The database rejects non-college emails, invalid USNs and duplicate USNs. The client sees `AuthApiError: Database error saving new user`, so call the preview RPC first to show a friendly message.
- A verification email goes to the college inbox. Login fails until the email is confirmed.
- USN, branch, join year and graduation year are filled in automatically. Never send them.

### Login / logout / session
`supabase.auth.signInWithPassword({ email, password })` · `supabase.auth.signOut()` · persist the session with AsyncStorage.
After login: `from('profiles').select('role,is_alumni,profile_complete').eq('id', user.id).single()` → route admins to `/admin`.

### Profiles
| Action | Call | Auth |
| --- | --- | --- |
| Public profile | `from('profiles_view').select('*').eq('id', id).single()` | public |
| Search students | `from('profiles_view').select('id,full_name,usn,branch_code,avatar_url').eq('role','student').ilike('full_name', '%q%')` | public |
| Edit own profile | `from('profiles').update({ full_name, bio, skills, github_url, linkedin_url, avatar_url, current_job, current_company }).eq('id', me)` | self |
| Admin corrections | `update({ branch_code, join_year, graduation_year })` | admin |
| Alumni override | `update({ is_alumni: true/false })` → also sets `alumni_locked = true` | admin |
| Change role | `update({ role })` | super_admin |

`profiles_view` columns: `id, role, full_name, usn, college_email, branch_code, branch_name, join_year, graduation_year, current_year, is_alumni, alumni_locked, avatar_url, bio, skills, github_url, linkedin_url, current_job, current_company, profile_complete, created_at`.

Badges: rows in `branch_champions` where `student_id = id and rank = 1 and group = 'all'` → "<Pillar> Champion — <branch_name>".

### Manage admins (HOD) — Edge Function `create-admin`
`POST /functions/v1/create-admin` · super_admin JWT
```json
{ "email": "prof.x@bitm.edu.in", "full_name": "Prof. X", "password": "TempPass#1" }
```
201 → `{ "id": "uuid", "email": "…", "full_name": "Prof. X", "role": "admin" }`
`DELETE /functions/v1/create-admin` with body `{ "user_id": "uuid" }` → 200 `{ "id": "uuid", "deleted": true }`
Errors: 400 `invalid_email | invalid_name | weak_password | create_failed`, 401 `unauthorized`, 403 `forbidden`, 404 `not_found`, 409 `create_failed` (email exists).
List admins: `from('profiles_view').select('id,full_name,college_email,role').in('role',['admin','super_admin'])`.

---

## 2. Achievements

### Upload certificate
`storage.from('certificates').upload(`${userId}/${uuid}.pdf`, file)`. The path must start with your own user id. PDF/JPEG/PNG/WebP up to 5 MB. Store the returned path in `proof_url`.
Admin preview: `storage.from('certificates').createSignedUrl(path, 600)`.

### Duplicate warning
`rpc('find_duplicate_achievement', { p_event_name, p_event_date })` → `uuid | null`.

### Submit
`from('achievements').insert({...}).select().single()` · current students only

| pillar | required | must be null |
| --- | --- | --- |
| `academic` | `event_name` (e.g. "Semester 5 CGPA"), `event_date`, `cgpa` 0–10, `proof_url` | `level`, `result` |
| `hackathon` | `event_name`, `event_date`, `level`, `result` ∈ first/second/third/participation, `proof_url` | `cgpa` |
| `sports` | `event_name`, `event_date`, `level`, `result` ∈ gold/silver/bronze/participation, `proof_url` | `cgpa` |

Optional: `event_link`. `student_id` = your id. The status is always forced to `pending`, so `points` and `verified_*` sent by a student are ignored.

### My submissions
`from('achievements').select('*').eq('student_id', me).order('created_at', { ascending: false })`

### Edit / resubmit (own, while pending or rejected)
`update({...}).eq('id', id)`. Any edit sets the status back to `pending` and clears the rejection reason.

### Verification queue (admin)
`from('achievements').select('*, student:profiles!student_id(full_name,usn,branch_code)').eq('status','pending').order('created_at')`
- Approve: `update({ status: 'verified' }).eq('id', id)`. The server sets `points`, `verified_by` and `verified_at`, notifies the student and logs the activity.
- Reject: `update({ status: 'rejected', rejection_reason: 'Blurry certificate' })`. A reason is required (400 `23514` otherwise).
- Add a verified record directly: `insert({ student_id, …, status: 'verified' })`.
- "Verified by": `select('*, verifier:profiles!verified_by(full_name)')`.

### Points (server-side, read only)
Hackathon: first 50 · second 30 · third 20 · participation 5. Sports: gold 10 · silver 6 · bronze 4 · participation 1, multiplied by level (college ×1 · state ×2 · national ×3). Academic: the latest verified CGPA. Never compute points in the client.

---

## 3. Leaderboard & Branch Champions (public, read-only views)

### `leaderboard_scores`
Columns: `student_id, full_name, usn, avatar_url, branch_code, group ('junior'|'senior'), academic_cgpa, hackathon_points, sports_points, hackathon_firsts, sports_golds, first_places, latest_achievement_date, overall_score (0–100), academic_rank, hackathon_rank, sports_rank, overall_rank`.
Ranks are per group with the tie-breaks already applied. A rank is `null` when the student has no score in that pillar. Only verified records count, and alumni are excluded.
```ts
from('leaderboard_scores').select('*').eq('group', 'senior').not('hackathon_rank', 'is', null)
  .order('hackathon_rank').limit(50)              // add .eq('branch_code','AI') for the branch filter
```
Podium = the first 3 rows.

### `branch_champions`
Columns: `branch_code, branch_name, pillar ('academic'|'hackathon'|'sports'|'overall'), group ('all'|'junior'|'senior'), rank (1–3), student_id, full_name, avatar_url, score`.
```ts
from('branch_champions').select('*').eq('group', 'all').eq('rank', 1)   // one card per branch
from('branch_champions').select('*').eq('branch_code', 'AI').eq('group', 'all')  // top 3 per pillar
```
A branch, pillar and group with no row means "No champion yet".

---

## 4. Alumni & mentorship

| Action | Call | Auth |
| --- | --- | --- |
| Hall of Fame | `from('alumni_hall_of_fame').select('*').order('batch', { ascending: false })` (filter `batch`, `branch_code`, `pillars.cs.{hackathon}`) | public |
| Request mentorship | `from('mentorship_requests').insert({ student_id: me, alumni_id, message })` | current student |
| My requests | `from('mentorship_requests').select('*, student:profiles!student_id(full_name), alumni:profiles!alumni_id(full_name)')` | parties |
| Accept / decline | `rpc('respond_mentorship', { p_request_id, p_accept })` → the updated request | the alumnus |
| Messages | `from('mentorship_messages').select('*').eq('request_id', id).order('created_at')` / `insert({ request_id, sender_id: me, body })` (accepted only) | parties |

`alumni_hall_of_fame` columns: `id, full_name, avatar_url, branch_code, branch_name, batch, current_job, current_company, linkedin_url, pillars[], top_achievements (json array, max 3)`.

---

## 5. Feed & Reels

| Action | Call | Auth |
| --- | --- | --- |
| Feed | `from('feed_posts').select('*, author:profiles!author_id(full_name), tags:post_tags(student:profiles(id,full_name)), likes:post_likes(count)').order('is_pinned', { ascending: false }).order('created_at', { ascending: false }).range(0, 19)` | public |
| Did I like? | `from('post_likes').select('post_id').eq('user_id', me).in('post_id', ids)` | user |
| Like / unlike | `from('post_likes').insert({ post_id, user_id: me })` / `.delete().match({ post_id, user_id: me })` | user |
| Upload media | `storage.from('feed-media').upload(path, file)` (images ≤ 5 MB, video ≤ 50 MB) | admin |
| Create post | `insert({ body, media: [{ type: 'image', path }] \| [{ type: 'video', path, duration: 42 }], linked_achievement_id, is_pinned })` | admin |
| Tag students | `from('post_tags').insert([{ post_id, student_id }])` → "You were featured! 🎉" | post author / HOD |
| Edit / delete | `update(...)` / `delete()` on `feed_posts` | author admin or HOD |

Media rules (enforced by the database): up to 4 images, or exactly 1 video with `duration` ≤ 60 seconds. Public URL: `storage.from('feed-media').getPublicUrl(path)`.
Reels: the same query, filtered client-side to posts whose media contains a video.

---

## 6. Events & Event Discovery Agent

### `events_feed` view (public sees approved only)
Columns: all `events` columns plus `is_past`, `is_karnataka`, `interested_count`.
```ts
from('events_feed').select('*').eq('status', 'approved').eq('is_past', false)
  .order('is_karnataka', { ascending: false }).order('registration_deadline', { nullsFirst: false })
// Past tab: .eq('is_past', true).order('start_date', { ascending: false })
```
| Action | Call | Auth |
| --- | --- | --- |
| Interested | `from('event_interests').insert({ event_id, user_id: me })` / delete | user |
| Review queue | `from('events').select('*').eq('status','pending_review').order('created_at')` | admin |
| Approve / reject / edit | `from('events').update({ status: 'approved', title, … }).eq('id', id)` | admin |
| Add manually | `from('events').insert({ title, type, mode, url, location, state, start_date, end_date, registration_deadline, description, status: 'approved' })` | admin |

`dedupe_key` is set by the server, so don't send it. Adding a duplicate (same normalised title and start date) → 409 `23505`.

### Scan now — Edge Function `discover-events`
`POST /functions/v1/discover-events` · admin JWT (or `x-cron-secret` from pg_cron) · body `{}`
200 → `{ "found": 9, "inserted": 4, "hackathons": 3, "sports": 1 }`. New events arrive as `pending_review`, and admins get a notification.
Errors: 401/403, 503 `not_configured`, 502 `agent_failed` (search or LLM failure; nothing is written). Allow about 30 s.

---

## 7. Team Builder

| Action | Call | Auth |
| --- | --- | --- |
| Openings | `from('teams').select('*, event:events(title,type), members:team_members(count)').eq('status','open').order('created_at', { ascending: false })` (filters: `event.type`, `skills_needed.cs.{react}`) | public |
| Team page | `from('teams').select('*, event:events(*), members:team_members(user_id,is_owner,profile:profiles(full_name,avatar_url,skills))').eq('id', id).single()` | public |
| My teams | `from('team_members').select('team:teams(*)').eq('user_id', me)` | user |
| Post opening | `insert({ owner_id: me, title, event_id \| custom_event_name, description, skills_needed, max_members (2–20), apply_by })`. The owner becomes a member automatically | current student |
| Request to join | `from('join_requests').insert({ team_id, user_id: me, message })` | current student |
| Withdraw request | `delete().eq('id', id)` (own, pending) | requester |
| Requests panel | `from('join_requests').select('*, user:profiles!user_id(full_name,skills,usn)').eq('team_id', id).eq('status','pending')` (+ the requester's points from `leaderboard_scores`) | owner |
| Accept / reject | `rpc('respond_join_request', { p_request_id, p_accept })` → the updated request | owner |
| Suggested teammates | `rpc('suggest_teammates', { p_team_id, p_limit: 10 })` → `[{ student_id, full_name, avatar_url, branch_code, skills, matching_skills, overall_score }]` | owner |
| Leave / remove | `from('team_members').delete().match({ team_id, user_id })` (self, or the owner removing others; the owner cannot leave) | member / owner |
| Close / edit | `from('teams').update({ status: 'closed' \| title … })` | owner |
| Chat | `from('team_messages').select('*, sender:profiles!sender_id(full_name,avatar_url)').eq('team_id', id).order('created_at')` / `insert({ team_id, sender_id: me, body })` | members |

Server rules: open/full status follows the member count automatically. A student can be in only one non-closed team per event (409 `23505` on create or accept). Requests are blocked on full or closed teams and after `apply_by`. One pending request per user per team.

---

## 8. Record Assistant — Edge Function `chat`
`POST /functions/v1/chat` · public (send the user's JWT if logged in; otherwise the anon key)
```json
{ "messages": [{ "role": "user", "content": "Top 3 hackathon seniors" }], "language": "kn" }
```
200 → `{ "reply": "…", "language": "kn" }` (`language` is the reply language: Kannada or Telugu input wins over the UI choice).
Errors: 400 `invalid_json | invalid_messages`, 429 `rate_limited` (20 per hour per user or IP), 503 `assistant_unavailable`.
Keep history client-side. Send at most the last 12 messages, each ≤ 1000 characters. Mentioning a USN makes the assistant look up that student's verified records.

---

## 9. Notifications & Realtime

| Action | Call |
| --- | --- |
| List | `from('notifications').select('*').order('created_at', { ascending: false }).limit(50)` |
| Unread count | `select('id', { count: 'exact', head: true }).eq('is_read', false)` |
| Mark read | `update({ is_read: true }).eq('id', id)` or `.eq('is_read', false)` for all |

`type` values: `achievement_verified, achievement_rejected, featured, join_request, join_accepted, join_rejected, team_removed, mentorship_request, mentorship_accepted, mentorship_rejected, events_found`. `link` is an app route.

Realtime tables: `notifications`, `team_messages`, `mentorship_messages`, `join_requests`. RLS applies to Realtime too.
```ts
supabase.channel('team-' + id).on('postgres_changes',
  { event: 'INSERT', schema: 'public', table: 'team_messages', filter: `team_id=eq.${id}` }, onMsg).subscribe()
```

---

## 10. Home & admin overview (aggregates)

| Stat | Call |
| --- | --- |
| Verified achievements | `from('achievements').select('id', { count: 'exact', head: true }).eq('status','verified')` |
| Active students | `from('profiles').select('id', { count: 'exact', head: true }).eq('role','student').eq('is_alumni', false)` |
| Alumni | same with `.eq('is_alumni', true)` |
| Open teams | `from('teams').select('id', { count: 'exact', head: true }).eq('status','open')` |
| Upcoming events | `from('events_feed').select('id', { count: 'exact', head: true }).eq('status','approved').eq('is_past', false)` |
| Personal card | own row in `leaderboard_scores` + own pending `achievements` count + pending `join_requests` for teams you own |
| Admin activity | `from('admin_activity').select('*, admin:profiles!admin_id(full_name)').order('created_at', { ascending: false }).limit(30)` (admin) |
