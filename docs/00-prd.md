# Campus Pro Hub — Product Requirements Document

## Overview
Campus Pro Hub is a LinkedIn-style mobile app (Android, iPhone and web from one Expo codebase) for Ballari Institute of Technology & Management (BITM) that brings verified student achievements in Academics, Hackathons and Sports into one ranked place. Built by students of the AI & ML Department (HOD: Dr. B. M. Vidyavathi) as a working MVP in a 6-hour hackathon by team **Try 3 Cube** (Mohammed Shaheer, Mohammed Shafi P, H M Sharan Kumar). Domain: Campus Innovation.

**Problem.** Achievements are scattered across certificates, notice boards and WhatsApp groups. Faculty cannot quickly find top performers, and students cannot easily find teammates for inter-state and national competitions.

**Vision.** One trusted hub where every achievement is verified, top performers are ranked and celebrated, alumni stay connected, and strong teams form in minutes.

## Goals
- Only admin-verified achievements appear on leaderboards and profiles.
- Rank top 3 Juniors (1st–2nd year) and Seniors (3rd–4th year) per pillar, plus an Overall Pro board.
- Show Branch Champions: each branch's #1 in Academic, Hackathon, Sports and Overall.
- Only college-issued emails can sign up or log in.
- Students post team openings and fill them through join requests.
- Two live AI agents: Record Assistant chatbot and Event Discovery Agent.
- English, Kannada and Telugu across UI and chatbot.

## Roles
| Role | Who | Can do |
| --- | --- | --- |
| Super Admin | HOD (one account, pre-created) | Everything an admin can, plus create/remove admin accounts |
| Admin | Vice HOD / faculty coordinators (4–5), accounts created by HOD | Verify submissions, add records, post to feed, review events, manage alumni |
| Student | BITM student logging in with the college-issued email (`<USN>@bitm.edu.in`); USN, branch and year read from it | Submit achievements, like posts, teams, messages, chatbot |
| Alumni | Student marked graduated | Profile in Hall of Fame, update job info, reply to mentorship |
| Visitor | Not logged in | View public pages, use chatbot |

## Modules
1. Login, signup and profiles — `features/01-auth-profiles.md`
2. Achievement submission and verification — `features/02-achievements-verification.md`
3. Leaderboard and Branch Champions — `features/03-leaderboard.md`
4. Alumni Hall of Fame — `features/04-alumni-hall-of-fame.md`
5. Achievement Feed and Reels — `features/05-achievement-feed.md`
6. Team Builder and messages — `features/06-team-builder.md`
7. Live Events + Event Discovery Agent — `features/07-events-agent.md`
8. Record Assistant Chatbot — `features/08-record-chatbot.md`
9. Home page — `features/09-home-page.md`
10. Multilingual — `features/10-multilingual.md`

## Scoring
| Pillar | Rule |
| --- | --- |
| Academic | Ranked by latest verified CGPA |
| Hackathon | 1st = 50, 2nd = 30, 3rd = 20, participation = 5 |
| Sports | Gold 10, silver 6, bronze 4, participation 1, multiplied by level: college ×1, state ×2, national ×3 |
| Overall Pro | Average of the three pillar scores, each normalised to 0–100 within the group |

Ties: more 1st places / gold medals wins, then most recent achievement.

Branch Champions: #1 per branch in each pillar and Overall, using the same rules.

## Non-functional requirements
- Security: hashed passwords (Supabase Auth), email verification, role checks + Row Level Security on every admin action.
- Reliability: chatbot falls back to a second free model; agent failures never break the site.
- Performance: pages load under 3 s; videos ≤ 60 s and ≤ 50 MB; certificates ≤ 5 MB.
- Mobile app: bottom tab bar; delivered as an Android APK, via Expo Go, and as a web version.

## Out of scope (MVP)
Comments on feed posts, student-created posts, file sharing in chat, Hindi, integration with official university systems, Play Store / App Store publishing, phone push notifications, offline mode.

## Success criteria (demo)
- Judge logs in, submits an achievement, admin verifies it, it appears on the leaderboard.
- Chatbot answers "top 3 hackathon winners" in English, Kannada and Telugu.
- Admin clicks Scan now, approves a real event, it appears in Live Events.
- A team opening fills through an accepted join request.
