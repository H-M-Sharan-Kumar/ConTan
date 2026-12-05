# Feature 1 — Login, signup and profiles
**Owner:** Shafi (backend) · Shaheer (screens)

## Decisions
- Roles: Super Admin (HOD), Admin (4–5, created by HOD), Student. Alumni = student with `is_alumni = true`.
- **Students sign up and log in only with their college-issued email**, format `<USN>@bitm.edu.in`, e.g. `3br25ai134@bitm.edu.in` (domain stored in `COLLEGE_EMAIL_DOMAIN`). Personal emails (Gmail, Yahoo, etc.) are rejected.
- The college creates these emails for students (outside this app — not part of this project).
- **USN is taken from the email** (part before `@`, uppercased), so students never type it and it can't mismatch. Must match VTU format `^[1-4][A-Z]{2}\d{2}[A-Z]{2}\d{3}$` and be unique.
- **Auto-filled from the USN:**
  - Joining year: digits 4–5 (`25` → 2025)
  - Branch: letters 6–7 via the `branch_codes` table (`AI` → AI & ML)
  - Current year: computed (academic year starts 1 August)
  - Graduation year: joining year + 4
  - Admins can correct joining year or branch for special cases (lateral entry, year back).
- Signup fields: **college email, full name, password, confirm password**. Photo, bio, skills and links are added later on the profile.
- Real checks via Supabase Auth: hashed passwords, a verification link sent to the college inbox (proves they own it), wrong credentials rejected.
- Session stored with AsyncStorage so users stay logged in.
- Optional if time allows: one-tap **Sign in with Microsoft** (college emails are Outlook accounts) via Supabase Azure OAuth, still restricted to `@bitm.edu.in`. Replaces the earlier Google sign-in idea.
- Admin/HOD accounts use staff emails, are not USN-based, and are created only by the HOD in `admin/admins`. No public admin signup.
- Same Login screen for everyone; admins land on the Admin dashboard.
- Admin actions show who did them ("Verified by Prof. X").

## BITM branches and USN codes
Branch list from BITM's official programs page (bitm.edu.in). Codes marked "confirm" are VTU-style guesses: ask a student from that branch for one real USN and correct the `branch_codes` table (no code change needed).

| Code in USN | Branch | Status |
| --- | --- | --- |
| AI | Artificial Intelligence & Machine Learning (AI & ML) | Confirmed (3BR25AI134) |
| CS | Computer Science & Engineering | Confirm |
| CD | Data Science (CSE – Data Science) | Confirm |
| EC | Electronics & Communication Engineering | Confirm |
| EE | Electrical & Electronics Engineering | Confirm |
| ME | Mechanical Engineering | Confirm |
| CV | Civil Engineering | Confirm |
| (TBD) | B.Tech Artificial Intelligence / CSE – Artificial Intelligence | Add code if these students should use the app |

Unknown code at signup → signup still works, branch shows "Other", and an admin can set the branch.

## Current year rule
`current_year = (this_year − joining_year) + (1 if month ≥ August else 0)`. Example: USN `3BR25AI134` in December 2026 → 2nd year. When it reaches 5, the 1 August cron moves the student to alumni.

## Flows
1. **Student signup:** college email + name + password → app checks domain and USN pattern, shows "USN 3BR25AI134 · AI & ML · 2nd year" for confirmation → Supabase signUp → verification email to college inbox → profile row created → login.
2. **Student login:** college email + password.
3. **HOD creates admin:** name + staff email + temp password → `create-admin` Edge Function (service role, checks caller is super_admin) creates user with `role = 'admin'` → logged in `admin_activity`.

## Profile screen (`profile/[id]`, edit at `me`)
Photo, name, USN, branch, year, short bio, skills, GitHub/LinkedIn links, verified achievements by pillar, points per pillar, badges (e.g. "Hackathon Champion — AI & ML"). Alumni also show current job and company.

## Demo accounts (seed)
Super Admin (HOD), Admin, Junior student, Senior student, Alumni — real accounts with known passwords. Student demo emails use the `<USN>@bitm.edu.in` format.

## Acceptance criteria
- [ ] Gmail or any non-college email is rejected.
- [ ] Email whose prefix is not a valid USN is rejected; duplicate USN rejected.
- [ ] Branch, year and graduation year fill in automatically from the USN.
- [ ] Unverified email or wrong password cannot log in.
- [ ] Login persists after closing and reopening the app.
- [ ] Students cannot open the Admin dashboard; only the HOD sees Manage admins.
- [ ] All five demo accounts work.
