# Team plan — Try 3 Cube

| Person | Area | Owns |
| --- | --- | --- |
| Mohammed Shaheer | App screens | Expo Router layout, bottom tabs, Home, Leaderboard, Alumni, Feed/Reels, Events, Team Builder screens, admin dashboard screens |
| Mohammed Shafi P | Supabase / backend | Schema + migrations, RLS, Auth (email first, Microsoft sign-in later), onboarding, storage, verification flow, realtime chat, notifications, seed data, cron, `create-admin` function |
| H M Sharan Kumar | AI + languages + builds | `chat` and `discover-events` Edge Functions, chat button UI, Scan now, i18next files, EAS APK build, web deploy |

Swap names if strengths differ — areas stay the same.

## Timeline (relative to start)
| Time | Work |
| --- | --- |
| 0:00–0:30 | Together: create repo, `npx create-expo-app` with Expo Router + NativeWind, Supabase project, run schema, buckets, `.env`, everyone opens the app in Expo Go, create Expo account for EAS |
| 0:30–2:30 | Shaheer: tabs, Home, Leaderboard, Profile. Shafi: email auth, onboarding, submit + verify flow, seed. Sharan: `chat` function + chat button |
| 2:30–4:00 | Shaheer: Feed/Reels, Events, Teams screens. Shafi: teams, requests, chat, notifications, alumni. Sharan: `discover-events`, admin review, translations |
| 4:00–4:15 | Sharan: start the first **EAS APK build** (it runs in the cloud while you keep working) |
| 4:15–5:15 | Admin dashboard polish, Hall of Fame, mentorship, Microsoft sign-in if time, multilingual pass, web deploy |
| 5:15–6:00 | Merge, final APK build, test demo accounts on real phones, rehearse demo |

## Git rules
- Branches: `frontend`, `backend`, `agents`. Merge to `main` every hour.
- Only Shafi changes the schema.
- Never commit `.env`. Share keys privately.

## Demo script (5 min)
1. Open the installed APK on a phone → Home → Leaderboard (switch to Kannada).
2. Show that a Gmail address is rejected → log in as Junior with the college email → submit a hackathon win with a certificate photo.
3. On a laptop (web version) log in as Admin → verify → post to feed tagging the student.
4. Phone: leaderboard and Branch Champions updated, bell shows "verified" + "featured", Reels tab.
5. Admin → Event review → Scan now → approve an event.
6. Student → event → Create team → second student requests → accept → chat live.
7. Chatbot: "Top 3 hackathon seniors" in Telugu.
