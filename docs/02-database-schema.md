# Database schema (Supabase Postgres) — shared contract

**Owner: Shafi.** Anyone needing a change asks Shafi; every change is a migration in `supabase/migrations/`.

## Enums
```sql
create type user_role         as enum ('student','admin','super_admin');
create type pillar            as enum ('academic','hackathon','sports');
create type event_level       as enum ('college','state','national');
create type result_type       as enum ('first','second','third','participation','gold','silver','bronze');
create type review_status     as enum ('pending','verified','rejected');
create type event_type        as enum ('hackathon','sports');
create type event_mode        as enum ('online','offline');
create type event_status      as enum ('pending_review','approved','rejected');
create type event_source      as enum ('agent','manual');
create type team_status       as enum ('open','full','closed');
create type request_status    as enum ('pending','accepted','rejected');
```

## Tables

### profiles (1 row per auth user)
| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | = auth.users.id |
| role | user_role | default 'student' |
| full_name | text | |
| usn | text unique | **derived from the college email prefix** (uppercased), e.g. 3BR25AI134; null for admins |
| college_email | text unique | `<usn>@COLLEGE_EMAIL_DOMAIN` for students; staff email for admins |
| branch_code | text → branch_codes | from USN letters 6–7, e.g. AI |
| join_year | int | from USN digits 4–5, e.g. 2025; admin can correct |
| graduation_year | int | join_year + 4; admin can correct |
| is_alumni | bool | default false |
| alumni_locked | bool | default false; true = admin set it manually, cron skips |
| avatar_url, bio | text | |
| skills | text[] | |
| github_url, linkedin_url | text | |
| current_job, current_company | text | alumni only |
| profile_complete | bool | false until name confirmed (one-tap sign-in users) |

`current_year` is not stored: computed as `(year(now) − join_year) + (month(now) ≥ 8 ? 1 : 0)` in the `profiles_view` view.

A trigger on signup parses the email: rejects it unless the domain matches and the prefix matches `^[1-4][A-Za-z]{2}\d{2}[A-Za-z]{2}\d{3}$`, then fills usn, branch_code, join_year, graduation_year.

### branch_codes
code text PK, name text. Seed: AI (AI & ML), CS (Computer Science & Engineering), CD (Data Science), EC (Electronics & Communication), EE (Electrical & Electronics), ME (Mechanical), CV (Civil), plus OT (Other). See Feature 1 for which codes still need confirming. Unknown USN codes map to OT.
| created_at | timestamptz | |

### achievements
| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | |
| student_id | uuid → profiles | |
| pillar | pillar | |
| event_name | text | for academic: e.g. "Semester 5 CGPA" |
| event_date | date | |
| level | event_level | null for academic |
| result | result_type | null for academic |
| cgpa | numeric(4,2) | academic only, 0–10 |
| proof_url | text | storage path in `certificates` (required) |
| event_link | text | optional |
| status | review_status | default 'pending' |
| rejection_reason | text | required when rejected |
| verified_by | uuid → profiles | |
| verified_at | timestamptz | |
| points | int | set on verify via `lib/scoring.ts` rules |
| created_at | timestamptz | |

Duplicate warning: app checks same `student_id` + lower(`event_name`) + `event_date` before insert.

### leaderboard_scores (VIEW, verified only)
student_id, group ('junior' if current_year ≤ 2 else 'senior'), branch_code, academic_cgpa (latest verified), hackathon_points, sports_points, overall_score, first_places (first + gold count), latest_achievement_date. Excludes alumni.

### branch_champions (VIEW)
branch_code, pillar ('academic' | 'hackathon' | 'sports' | 'overall'), group ('all' | 'junior' | 'senior'), student_id, score — the #1 per branch per pillar per group, using the same tie-break as the leaderboard.

### feed_posts / post_tags / post_likes
- feed_posts: id, author_id → profiles, body text, media jsonb (`[{type:'image'|'video', path}]`, ≤4 images or 1 video), linked_achievement_id, is_pinned bool, created_at, updated_at
- post_tags: post_id, student_id (PK both)
- post_likes: post_id, user_id (PK both)

### events / event_interests
- events: id, title, type event_type, mode event_mode, location, state, start_date, end_date, registration_deadline, url, description, source event_source, status event_status, reviewed_by, dedupe_key text unique (normalised title + start_date), created_at
- event_interests: event_id, user_id (PK both)

### teams / team_members / join_requests / team_messages
- teams: id, owner_id, event_id (nullable), custom_event_name, title, description, skills_needed text[], max_members int, apply_by date, status team_status, created_at
- team_members: team_id, user_id, is_owner bool, joined_at (PK team_id+user_id)
- join_requests: id, team_id, user_id, message, status request_status, created_at; unique pending per (team_id, user_id)
- team_messages: id, team_id, sender_id, body, created_at (Realtime enabled)

Rule: a student can be in only one team per event (check on accept).

### mentorship_requests / mentorship_messages
- mentorship_requests: id, student_id, alumni_id, message, status request_status, created_at
- mentorship_messages: id, request_id, sender_id, body, created_at (Realtime enabled)

### notifications
id, user_id, type, title, body, link, is_read bool, created_at (Realtime enabled)

### admin_activity
id, admin_id, action, target_type, target_id, created_at — shown as "Verified by Prof. X" and on the admin overview.

### chat_usage
key text (user id or IP hash), window_start timestamptz, count int — rate limit 20 messages/hour.

### app_settings
key text PK, value text — e.g. `college_email_domain`.

## Row Level Security (summary)
- profiles: anyone reads public fields; user updates own row (not role, not is_alumni); admins update is_alumni/alumni_locked; only super_admin changes role.
- achievements: anyone reads verified; student reads/inserts own; student updates own only when pending/rejected; admins read all and update status.
- feed_posts: anyone reads; admins insert; author or super_admin update/delete.
- post_likes: logged-in users insert/delete own.
- events: anyone reads approved; admins read/update all; service role inserts from agent.
- teams/join_requests/team_members: anyone reads open teams; owner manages own team; members read team_messages; members insert messages.
- notifications: user reads/updates own.

## Storage buckets
| Bucket | Access | Limits |
| --- | --- | --- |
| avatars | public read, owner write | images ≤ 2 MB |
| certificates | private: owner + admins | PDF/image ≤ 5 MB |
| feed-media | public read, admin write | images ≤ 5 MB, video ≤ 50 MB / 60 s |

## Scheduled jobs (pg_cron)
- Every 6 hours: call the `discover-events` Edge Function with `CRON_SECRET` (via pg_net).
- Every 1 August 00:00 IST: `update profiles set is_alumni = true where graduation_year <= extract(year from now()) and alumni_locked = false and role = 'student';`

## Seed data (`supabase/seed.sql`)
- 1 Super Admin (HOD), 1 Admin, 1 Junior, 1 Senior, 1 Alumni demo account with known passwords (student emails in `<USN>@bitm.edu.in` format).
- branch_codes rows.
- ~28 sample students: 4 per branch across all 7 branches and all years (so every branch has champions), ~40 verified achievements, 2 alumni batches, 3 feed posts, 4 approved events, 2 open teams.
