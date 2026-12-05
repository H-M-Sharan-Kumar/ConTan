# Tech stack — what we use and why

Campus Pro Hub is a **mobile app** built with Expo. The same code also runs as a **website**, so judges can use it on a phone or a laptop.

| Piece | What it is | Why we use it |
| --- | --- | --- |
| React Native + Expo (TypeScript) | Build real phone apps with JavaScript/React | One codebase → Android app, iPhone app and website |
| Expo Router | File-based screens and tabs | Each file in `app/` becomes a screen; bottom tabs built in |
| NativeWind | Tailwind CSS for React Native | Fast styling with short class names, same on phone and web |
| Expo Go | Phone app for testing | Scan a QR code and see changes live on your phone |
| EAS Build | Expo's cloud builder | Makes the Android **APK** file to install directly (no Play Store) |
| expo-image-picker, expo-document-picker | Pick photos, videos, PDFs | Certificate uploads and admin feed posts |
| expo-video | Video player | Feed videos and the swipeable Reels screen |
| Supabase Postgres | SQL database | Stores everything; great at sorting and ranking |
| Supabase Auth | Login service | Real email/password checks, email verification, Sign in with Microsoft later |
| Supabase Storage | File storage | Certificates, avatars, feed photos and videos |
| Supabase Realtime | Live updates | Team chat, requests and notifications appear instantly |
| Row Level Security | Database rules | Students change only their own data; only admins verify or post |
| Supabase Edge Functions | Small server functions | Run the chatbot and Event agent with secret API keys (an app cannot hide keys) |
| pg_cron | Database timer | Event agent every 6 h; alumni move every 1 August |
| OpenRouter | Gateway to many AI models, incl. free ones | Free; switch to a fallback model if one is busy |
| Tavily | Search engine built for AI agents | Real, current hackathons and sports events |
| i18next + react-i18next | Translation library | en / kn / te files, instant switching |
| Noto Sans fonts (+ Kannada, Telugu) | Font family | Every script looks clean |
| Vercel | Hosting | Hosts the web version of the app |
| GitHub | Code sharing | 3 people work together safely |

**In one line:** Expo builds the app (phone + web), Supabase stores data and handles login, files and server functions, OpenRouter + Tavily power the AI agents.

## Key decisions
- Delivery: Expo Go QR during development; Android APK via EAS Build at the end; web version on Vercel.
- Login: email/password first (fully working); Sign in with Microsoft (college Outlook accounts) added if time allows.
- AI keys live only in Supabase Edge Function secrets, never in the app.
- Chatbot reads data our function fetches (not LLM-written SQL).
- Out of scope: Play Store / App Store publishing, phone push notifications, offline mode.
