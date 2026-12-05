# Screens and workflow

Campus Pro Hub is an Expo app: the same screens run on Android, iPhone and the web.

## Shared layout
- **Bottom tab bar (phone and web):** Home · Leaderboard · Feed · Events · Teams.
- **Top header:** logo, language switcher (EN | ಕನ್ನಡ | తెలుగు), notification bell, profile photo or Login. Profile menu holds My profile, Submit achievement, Alumni Hall of Fame, Admin dashboard (admins only), Logout.
- **Chatbot button:** floating, bottom-right above the tabs, on every main screen.
- **Credits:** bottom of Home and in the profile menu's About: "Developed by the AI & ML Department (HOD: Dr. B. M. Vidyavathi), BITM · Built by Try 3 Cube: Mohammed Shaheer, Mohammed Shafi P, H M Sharan Kumar".

## Screen map (Expo Router files)
| Group | File | Screen |
| --- | --- | --- |
| Anyone | `(tabs)/index` | Home |
| Anyone | `(tabs)/leaderboard` | Leaderboard (Academic, Hackathon, Sports, Overall Pro, Branch Champions) |
| Anyone | `(tabs)/feed`, `feed/reels` | Achievement Feed, Reels |
| Anyone | `(tabs)/events` | Live Events (+ Past tab) |
| Anyone | `alumni` | Alumni Hall of Fame |
| Anyone | `profile/[id]` | Public profile |
| Student | `(auth)/login`, `signup`, `onboarding` | Auth (same login for admins) |
| Student | `me` | My profile (edit) |
| Student | `submit` | Submit achievement + my submissions |
| Student | `(tabs)/teams`, `teams/[id]` | Team Builder, team + chat |
| Student | `notifications` | Notifications |
| Admin | `admin/index` | Overview |
| Admin | `admin/verify` | Verification queue |
| Admin | `admin/posts` | Create / manage posts |
| Admin | `admin/events` | Event review + Scan now + add manually |
| Admin | `admin/students` | Students, add records, alumni override |
| HOD | `admin/admins` | Manage admins |

Admins log in on the same Login screen and land on the Admin dashboard. The admin dashboard is usable on phone and is most comfortable on the web version.

## End-to-end flow
1. Student signs up with the college email (`<USN>@bitm.edu.in`) → app reads USN, branch and year → verifies via college inbox → logs in and can see events, hackathons, feed and leaderboards.
2. Student submits an achievement with certificate → **Pending**.
3. Admin approves in Verification queue → student notified → college leaderboard and Branch Champions update.
4. Admin posts the win to the Feed, tags the student → "You were featured" notification.
5. Event agent finds events every 6 h → admin approves → Live Events + Home ticker.
6. Student opens event → Create team → others request → owner accepts → 4/4 → team chat.
7. Anyone asks the chatbot in en/kn/te → answer from verified data (incl. branch champions).
8. 1 August → graduated students move to Alumni Hall of Fame → juniors request mentorship.
