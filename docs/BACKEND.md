# Backend guide — Campus Pro Hub

The backend is **Supabase**, as the docs specify (`CLAUDE.md`: "do not swap"). There is no separate app server. Business rules live in Postgres (constraints, triggers, RPC functions and RLS), so every client gets the same rules and none of them can bypass those rules. The three things that need secret keys run as Edge Functions.

## Architecture

```
client (Expo app / web / Postman)
   │  anon key + user JWT
   ▼
Supabase ── Auth (/auth/v1)            signup, login, email verification
        ├── PostgREST (/rest/v1)       tables, views, RPC  ──► Postgres + RLS + triggers
        ├── Storage (/storage/v1)      certificates (private), avatars, feed-media
        ├── Realtime                   notifications, team/mentor chat, join requests
        ├── Edge Functions (/functions/v1)   chat · discover-events · create-admin
        │      └── service role + secrets ──► OpenRouter, Tavily
        └── pg_cron + pg_net           discover-events every 6 h · alumni rollover 1 Aug
```

## Folder structure

```
supabase/
  config.toml                       local CLI config; per-function verify_jwt
  migrations/                       applied in order — the only way to change the schema
    …01_schema.sql                  enums, tables, PK/FK, checks, indexes, branch seed
    …02_auth_profiles.sql           role helpers, college-email parser, signup trigger, profile column guard, profiles_view, alumni rollover
    …03_achievements_scoring.sql    points function, verify/reject triggers, leaderboard_scores, branch_champions, alumni_hall_of_fame
    …04_social.sql                  feed, events (dedupe, events_feed), teams (RPCs, triggers), mentorship, chat rate limit, realtime
    …05_rls.sql                     RLS policies for every table
    …06_storage.sql                 buckets + storage policies
    …07_cron.sql                    pg_cron jobs (skipped where pg_cron is missing)
  seed.sql                          demo accounts + sample data
  functions/
    _shared/http.ts                 CORS, error contract, request handler wrapper
    _shared/supabase.ts             service client, caller/role checks
    _shared/llm.ts                  OpenRouter call with fallback model
    _shared/events.ts               parse + validate agent output (pure)
    _shared/chat.ts                 chat input validation, language, prompt (pure)
    chat/  discover-events/  create-admin/
tests/
  db.js                             PGlite (in-memory Postgres) + Supabase stand-ins
  db.test.js                        schema, RLS, triggers, RPCs, views, storage policies
  functions.test.js                 Edge Function helpers
docs/API.md                         API contract for the frontend
```

| Concern | Where |
| --- | --- |
| Business logic | SQL triggers and RPCs in migrations 02–04 |
| API routes | PostgREST (auto from schema), RPCs, `supabase/functions/*` |
| Database operations | `supabase/migrations`, `seed.sql` |
| Authentication | Supabase Auth + `handle_new_user` trigger (college email/USN rules) |
| Authorization | `is_admin()` / `is_super_admin()` / `is_active_student()` + RLS (05, 06) + column guards |
| Integrations | Edge Functions (OpenRouter, Tavily), pg_cron/pg_net |
| Config / env | `.env.example`, Supabase secrets, `app_settings` table, Vault (`cron_secret`) |
| Tests | `tests/` |

## Key decisions

- **Scoring lives in SQL only:** `achievement_points()` and the `leaderboard_scores` view. `CLAUDE.md` mentions `lib/scoring.ts`, but a client-side copy would let a modified app set its own points. Points are computed when an admin verifies. The app should display them, not compute them, so `lib/scoring.ts` is not needed.
- **Admin role assignment:** the role comes only from `app_metadata.role`, which only the service role (the `create-admin` function) can set. Public signup always creates a student.
- **Column-level rules:** RLS controls which rows a user can touch, and BEFORE triggers control which columns. Students can't change their role, USN, branch, years or alumni flags. Students can't verify their own records: any student write is forced back to `pending`.
- **Leaderboard and champions are views,** so verification shows up immediately, with no cache to refresh. Ranks are computed in the view, so the app and the chatbot always agree.
- **Overall Pro score:** each pillar is normalised to 0–100 within the group (Juniors or Seniors), then averaged. For the branch-level 'all' group, the same per-group score is reused.
- **One team per event:** this also covers teams for custom (typed-in) event names, compared case-insensitively. Closed teams don't count.
- **Chatbot:** fixed read-only queries using the service role (never SQL written by the LLM). The context includes the top 10 per pillar and group, branch champions, recent achievements, alumni, events and open teams, plus full records for any USN mentioned in the question.
- **Video length:** a video's `media` item must carry `duration` (≤ 60 s), which the client reads from the picker. Storage limits enforce 50 MB. The 5 MB image cap in `feed-media` is client-side (the bucket's limit covers videos).

## Database schema (summary)

Enums: `user_role, pillar, event_level, result_type, review_status, event_type, event_mode, event_status, event_source, team_status, request_status`.

| Table | Key columns / rules |
| --- | --- |
| `profiles` | PK = `auth.users.id`. `usn` unique (VTU pattern), `college_email` unique, FK `branch_code`. Students must have a USN |
| `branch_codes` | AI, CS, CD, EC, EE, ME, CV, OT |
| `achievements` | FK student, FK verifier. Per-pillar field checks. A rejection needs a reason. `points` are set by the server |
| `feed_posts`, `post_tags`, `post_likes` | Media shape and video duration checks. Composite PKs stop double likes and tags |
| `events`, `event_interests` | `dedupe_key` unique (normalised title and start date), set by a trigger |
| `teams`, `team_members`, `join_requests`, `team_messages` | Unique pending request per (team, user). Status follows the member count |
| `mentorship_requests`, `mentorship_messages` | Unique pending request per pair. Messages only once accepted |
| `notifications`, `admin_activity` | Written by triggers and functions only |
| `chat_usage` | Service role only (rate limit) |
| `app_settings` | `college_email_domain`, `discover_events_url` |
| `staff_roles` | email → admin/super_admin allowlist used at signup. Service role / SQL editor only |

Views: `profiles_view`, `leaderboard_scores`, `branch_champions`, `alumni_hall_of_fame`, `events_feed`. All are `security_invoker`, so RLS still applies.
RPCs: `parse_college_email`, `find_duplicate_achievement`, `respond_join_request`, `suggest_teammates`, `respond_mentorship`. Service-only: `chat_rate_limit_hit`, `run_alumni_rollover`.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | app `.env` | the only keys allowed in the app |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | local tooling. Injected automatically into Edge Functions | backend / scripts. The service role key never goes in the app |
| `DATABASE_URL` | local only | `supabase db push` / psql. Not used at runtime |
| `PROJECT_URL` | Auth settings | Site URL for email links |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_FALLBACK_MODEL` | function secrets | chatbot + agent LLM |
| `TAVILY_API_KEY` | function secret | event search |
| `CRON_SECRET` | function secret **and** Vault secret `cron_secret` | authenticates the pg_cron call |
| `COLLEGE_EMAIL_DOMAIN` | informational. The database reads `app_settings.college_email_domain` | change it with an `update app_settings` |

## Live project

| | |
| --- | --- |
| Project | `campus-pro-hub` · ref `ntyeipgsrobttyikbcdu` · ap-south-1 (Mumbai) · free plan |
| URL | `https://ntyeipgsrobttyikbcdu.supabase.co` |
| Anon key | Supabase dashboard → Project Settings → API (also in the local, gitignored `.env`) |

Deployed on 2026-12-05: migrations 01–08, the storage buckets, both cron jobs (`alumni-rollover`, `discover-events`), the Edge Functions `chat`, `discover-events` and `create-admin`, and `app_settings.discover_events_url`.
Smoke-tested live: public reads, the signup preview RPC, Gmail signup rejected, anon writes and internal RPCs blocked, and the function error contract.

**Still to do (needs the owner):**
1. Set the function secrets (the dashboard → Edge Functions → Secrets, or the CLI):
   `npx supabase secrets set --project-ref ntyeipgsrobttyikbcdu OPENROUTER_API_KEY=… OPENROUTER_MODEL=… OPENROUTER_FALLBACK_MODEL=… TAVILY_API_KEY=… CRON_SECRET=…`
   Until these are set, `chat` returns 503 `assistant_unavailable` and `discover-events` returns 503 `not_configured`.
2. Store the same CRON_SECRET for pg_cron (SQL editor): `select vault.create_secret('<CRON_SECRET>', 'cron_secret');`
3. Create the HOD account. This was not seeded, because the seed's shared demo password would be public in this repo.
   Staff emails are not USNs, so first allowlist the email (SQL editor):
   `insert into public.staff_roles (email, role) values ('<hod email, lowercase>', 'super_admin');`
   Then go to Dashboard → Authentication → Users → **Invite user** with that email. The HOD sets their own password from the invite link.
   The HOD then creates admins from the app (`create-admin`). Admins can also be allowlisted the same way, with role `admin`.
4. Optional demo data: run `supabase/seed.sql` in the SQL editor. **Change the demo password in it first**, since the repo is public and the seed includes a super admin.
5. Auth → URL configuration: set the Site URL to the deployed web app (`PROJECT_URL`).

Migration history note: the migrations were applied through the Supabase MCP, so the remote version numbers differ from the file names. Before using `supabase db push` on this project, run `supabase migration repair` (or keep using `apply_migration`).

## Setting up a fresh project

```bash
npx supabase link --project-ref <ref>
npx supabase db push
npx supabase secrets set OPENROUTER_API_KEY=… OPENROUTER_MODEL=… OPENROUTER_FALLBACK_MODEL=… TAVILY_API_KEY=… CRON_SECRET=…
npx supabase functions deploy chat discover-events create-admin
```
Then set `app_settings.discover_events_url` and the Vault `cron_secret`, as above. For local development, `npx supabase start` (needs Docker) runs everything, including the seed.

## Testing

```bash
npm install
npm test                  # DB (PGlite) + function helper tests, offline
npm run check:functions   # Deno type-check of the Edge Functions
```
`tests/db.js` boots an in-memory Postgres with minimal stand-ins for Supabase roles, `auth.users`/`auth.uid()` and `storage`. It applies every migration and the seed, then runs queries as specific users through RLS.

**Verified locally:** all migrations and the seed apply. The tests cover signup and USN rules, profile guards, the submit → verify/reject → leaderboard flow, points, ranks and tie-breaks, branch champions, feed permissions and media rules, event visibility and dedupe, teams (accept, capacity, one team per event, leave/reopen, chat privacy, suggestions), mentorship, alumni rollover, notification/activity/rate-limit privacy and storage policies. The Edge Functions type-check with Deno, and their pure helpers are unit-tested (LLM fallback, event cleaning, chat validation, error contract).

**Waiting on a real project:** the GoTrue email flow, pg_cron/pg_net scheduling, Realtime delivery, real storage size limits, and live OpenRouter/Tavily calls.

## Demo accounts (seed)

Password for all accounts: `CampusPro@2026`. HOD `hod@bitm.edu.in`, Admin `admin@bitm.edu.in`, Junior `3br25ai001@bitm.edu.in`, Senior `3br23ai001@bitm.edu.in`, Alumni `3br21ai001@bitm.edu.in`. The seed also adds 28 sample students (4 per branch), 3 more alumni, about 70 verified achievements, 1 pending submission, 3 feed posts, 4 approved events and 2 open teams.

## Status

| Done | Pending / not in backend scope |
| --- | --- |
| Schema, RLS, storage, cron migrations | Function secrets, HOD account, Vault cron secret (see Live project) |
| Auth rules (college email, USN, roles), admin creation | Sign in with Microsoft (optional in the docs; the trigger already enforces the domain for any provider) |
| Achievements, verification, scoring, leaderboards, champions | Confirming the unconfirmed branch codes (data only: `branch_codes`) |
| Feed, events, teams, mentorship, notifications | Push notifications (out of scope) |
| Chatbot + Event Discovery Agent functions | Translations, UI and `lib/supabase.ts` client setup (frontend) |
