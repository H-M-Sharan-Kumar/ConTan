# Feature 6 — Team Builder and messages
**Owner:** Shafi (backend, realtime) · Shaheer (UI)

## Decisions
- Opening fields: title, event (pick from Live Events or type a name), description, skills needed, team size (max members), apply-by date.
- A student can join any number of teams, but only **one team per event**.
- Join Team Request includes a short message; owner sees requester's profile, skills and verified points.
- Owner accepts or rejects. On accept: member added, count updates (e.g. 3/4); when full, status = full and the opening closes.
- Filters: type (Hackathon / Sports), skill. Owner sees **Suggested teammates**: top-ranked students with matching skills not already in a team for that event.
- One live group chat per team (text only, members only, Supabase Realtime).
- Members can leave; owner can remove a member; count updates and the opening reopens.
- Notifications for: new request, accepted, rejected, removed.

## UI
- `/teams`: openings list + filters + "Post an opening" + "My teams".
- `/teams/[id]`: team details, member avatars (x/y), requests panel (owner), suggested teammates (owner), chat panel (members).

## Acceptance criteria
- [ ] Request → accept updates the count; full team closes.
- [ ] Second team for the same event is blocked on accept.
- [ ] Chat messages appear live for members only.
- [ ] Leave/remove reopens the opening.
