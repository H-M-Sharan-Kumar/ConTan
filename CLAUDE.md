# CLAUDE.md — rules for AI coding assistants

Read `docs/00-prd.md`, `docs/02-database-schema.md` and the relevant `docs/features/*.md` before writing code.

## Project
Campus Pro Hub — BITM achievements mobile app (Android, iPhone, web from one Expo codebase). 6-hour hackathon MVP, team of 3 (Try 3 Cube).

## Stack (do not swap)
- React Native + Expo (latest SDK), TypeScript, Expo Router
- NativeWind for styling
- Supabase: Postgres, Auth (email/password; Microsoft sign-in later), Storage, Realtime, Edge Functions, pg_cron
- OpenRouter (free models) + Tavily — called ONLY from Supabase Edge Functions
- i18next + react-i18next (en, kn, te), choice stored in AsyncStorage
- expo-video, expo-image-picker, expo-document-picker
- Web version deployed to Vercel; Android APK via EAS Build

## Folder structure
```
app/
  _layout.tsx                 root: providers, fonts, i18n, auth gate
  (tabs)/_layout.tsx          bottom tabs: Home, Leaderboard, Feed, Events, Teams
  (tabs)/index.tsx            Home
  (tabs)/leaderboard.tsx
  (tabs)/feed.tsx
  (tabs)/events.tsx
  (tabs)/teams.tsx
  feed/reels.tsx
  alumni.tsx
  profile/[id].tsx  me.tsx  submit.tsx  notifications.tsx
  teams/[id].tsx
  (auth)/login.tsx  signup.tsx  onboarding.tsx
  admin/_layout.tsx  index.tsx  verify.tsx  posts.tsx  events.tsx  students.tsx  admins.tsx
components/                   header, footer, chat-button, podium, cards
lib/supabase.ts               client with AsyncStorage session
lib/scoring.ts                points rules (single source of truth)
lib/i18n.ts
locales/en.json kn.json te.json
supabase/functions/chat/            Record Assistant chatbot
supabase/functions/discover-events/ Event Discovery Agent
supabase/functions/create-admin/    HOD creates admin accounts (service role)
supabase/migrations/  supabase/seed.sql
```

## Rules
1. Only verified achievements (`status = 'verified'`) count anywhere.
2. Schema changes go through ONE owner (Shafi) as migration files.
3. Admin actions are enforced by Row Level Security and checked in Edge Functions. Never trust the app.
4. The app may only contain `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`. All other keys are Supabase secrets.
5. All visible text goes through i18next keys.
6. Scoring logic lives only in `lib/scoring.ts` and the `leaderboard_scores` view.
7. The chatbot is read-only and never invents records.
8. Mobile-first; check every screen on a phone (Expo Go) and on web.
9. Students authenticate only with the college email `<USN>@bitm.edu.in`. USN, branch, join year and graduation year are always derived from it — never typed in.
10. Footer/About on Home and Profile: "Developed by the AI & ML Department (HOD: Dr. B. M. Vidyavathi), BITM · Built by Try 3 Cube: Mohammed Shaheer, Mohammed Shafi P, H M Sharan Kumar".

## Git
- Branches: `frontend`, `backend`, `agents`. Merge to `main` every hour.
- Never commit `.env`.
