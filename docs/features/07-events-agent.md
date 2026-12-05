# Feature 7 — Live Events Feed + Event Discovery Agent
**Owner:** Sharan (agent) · Shaheer (UI) · Shafi (cron)

## Decisions
- Runs every 6 hours (pg_cron → `discover-events` Edge Function with `CRON_SECRET`) plus a **Scan now** button in `admin/events`.
- Searches all of India, Karnataka shown first; online and offline.
- Event types: hackathons and sports tournaments only.
- Results go to an admin review queue (`status = pending_review`) and admins get a notification. Nothing is public without approval.
- Admin can approve, edit before publishing, or reject. Admins can also add events manually.
- Expired events (deadline passed) move to a **Past events** tab automatically (query filter).

## Agent pipeline (`supabase/functions/discover-events`)
1. Auth: valid `CRON_SECRET` or logged-in admin.
2. Tavily search, several queries, e.g. "upcoming hackathon India registration open", "hackathon Karnataka", "inter college sports tournament Karnataka", "national level student sports tournament India".
3. Send results to the LLM (OpenRouter, fallback model on error) asking for strict JSON: `[{title, type, mode, location, state, start_date, end_date, registration_deadline, url, description}]`. Drop items with past dates or missing URL.
4. Dedupe by `dedupe_key` (normalised title + start_date); insert new ones as `pending_review`, `source = agent`.
5. Notify admins: "Found N new events (x hackathons, y sports)".
6. Any failure is logged and returns gracefully; the site never breaks.

## Event card (`/events`)
Name, type, Online/Offline tag, date, location, deadline countdown, **Register** (external link), **Find / Create team** (opens Team Builder filtered to this event), **Interested** button + count. Karnataka events sorted first, then by deadline.

## Acceptance criteria
- [ ] Scan now returns real events within ~30 s.
- [ ] No event is public before approval; edits are saved.
- [ ] Duplicates are not inserted twice.
- [ ] Past events move to the Past tab.
