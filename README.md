# Campus Pro Hub

**BITM Campus Innovation & Talent Hub** — a mobile app (Android, iPhone and web) that gives Ballari Institute of Technology & Management (BITM) one verified, ranked home for student achievements in Academics, Hackathons and Sports.

- Domain: Campus Innovation
- Built as a working MVP in a 6-hour hackathon sprint
- Developed by students of the AI & ML Department (HOD: Dr. B. M. Vidyavathi)
- Built by **Try 3 Cube**: Mohammed Shaheer, Mohammed Shafi P, H M Sharan Kumar

## What it does
- Students submit achievements with proof; admins verify them. Only verified records count.
- Students log in only with their college email (`<USN>@bitm.edu.in`); USN, branch and year are read from it.
- Leaderboards rank Juniors (1st–2nd year) and Seniors (3rd–4th year) per pillar, plus an Overall Pro board.
- Branch Champions: each branch's #1 in Academic, Hackathon, Sports and Overall.
- Alumni Hall of Fame with mentorship requests.
- Achievement Feed + Reels (LinkedIn + Instagram style): admins post, students like.
- Team Builder: openings, join requests, accept/reject, team chat.
- Live Events fed by an AI Event Discovery Agent (Tavily + LLM), approved by admins.
- Record Assistant chatbot (OpenRouter free LLM) answers from verified data.
- English, Kannada and Telugu.

## Tech stack
React Native + Expo (Expo Router, NativeWind) · Supabase (Postgres, Auth, Storage, Realtime, Edge Functions, Cron) · OpenRouter · Tavily · i18next · EAS Build (APK) · Vercel (web)

## Docs
| File | What's inside |
| --- | --- |
| `docs/00-prd.md` | Product requirements |
| `docs/01-tech-stack.md` | Stack and why |
| `docs/02-database-schema.md` | Tables, security rules, storage, cron — shared contract |
| `docs/03-team-plan.md` | Who builds what, timeline, Git rules, demo script |
| `docs/04-pages-and-workflow.md` | Every screen, admin dashboard, end-to-end flow |
| `docs/features/01..10-*.md` | One spec per feature |
| `docs/BACKEND.md` | Backend architecture, setup, env vars, testing |
| `docs/API.md` | API contract for frontend integration |
| `CLAUDE.md` | Rules for AI coding assistants |

## Getting started
```bash
git clone <repo-url> && cd campus-pro-hub
cp .env.example .env          # fill EXPO_PUBLIC_* values (ask the team privately)
npm install
npx expo start                # scan the QR with Expo Go; press w for web
```
No account yet? On Login tap **Explore with a demo account**: it uses sample data that stays on the device. Public screens show sample data while the live database is empty.

## Build and share
```bash
npx expo export -p web                          # web build -> deploy dist/ to Vercel
eas build -p android --profile preview          # Android APK (cloud build, 15–30 min)
supabase functions deploy chat discover-events create-admin
```
