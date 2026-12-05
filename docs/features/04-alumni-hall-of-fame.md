# Feature 4 — Alumni Hall of Fame
**Owner:** Shaheer (UI) · Shafi (cron, mentorship tables)

## Decisions
- Shows every alumnus with at least one verified achievement.
- Grouped by graduation batch (Batch 2025, 2024 …) with filters: batch, branch, pillar.
- Automatic move every **1 August** for students whose graduation year has passed (pg_cron).
- Admin override in `/admin/students`: mark as alumni or move back; sets `alumni_locked = true` so cron skips them.
- Alumni can still log in: update current job, company, LinkedIn; reply to mentorship. Cannot submit new achievements.
- **Request Mentorship:** student sends a short message → alumnus accepts or declines → if accepted, simple messages between them.

## UI (`/alumni`)
Batch sections of cards: photo, name, branch, batch, current job @ company, top 3 achievements, Request Mentorship button (logged-in students only).

## Acceptance criteria
- [ ] Cron moves the right students; locked ones untouched.
- [ ] Admin override works both ways.
- [ ] Alumni cannot submit achievements.
- [ ] Mentorship request → accept → messages works; decline notifies the student.
