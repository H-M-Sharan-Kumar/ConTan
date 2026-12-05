# Feature 5 — Achievement Feed and Reels (LinkedIn + Instagram style)
**Owner:** Shaheer (UI) · Shafi (storage, tables)

## Decisions
- Only admins post. Students and visitors view; logged-in users like (tap again to unlike). No comments.
- Post = text + up to 4 photos **or** 1 video/reel (≤ 60 s, ≤ 50 MB), stored in `feed-media`.
- Videos autoplay muted in the feed (`expo-video`, play only the visible one); separate **Reels** screen (`feed/reels`) with full-screen vertical swipe (FlatList with paging).
- Admins pick media with `expo-image-picker`.
- Admin can tag students and link a verified achievement; tagged students get "You were featured! 🎉".
- Like count visible to everyone.
- Edit/delete: the posting admin or the HOD.
- Order: newest first; admins can pin a post to the top.
- Each post shows "Posted by <admin name>".

## UI
- `/feed`: post cards (author, time, text, media grid/video, tagged students as chips, like button + count).
- `/feed/reels`: one video per screen, swipe/scroll snap, like button, caption overlay.
- `/admin/posts`: composer (text, upload, tag students search, link achievement, pin toggle) + list with edit/delete.

## Acceptance criteria
- [ ] Students cannot create posts (UI hidden and RLS blocks).
- [ ] Video over 60 s or 50 MB is rejected.
- [ ] Like once per user; count updates.
- [ ] Tag sends notification; pinned post stays on top.
