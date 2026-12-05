# Feature 8 — Record Assistant Chatbot
**Owner:** Sharan

## Decisions
- Floating chat button on every page; open to everyone (visitors too).
- Read-only: answers from verified data only — achievements, leaderboards, branch champions, alumni, approved events, open teams.
- Example: "Who is the hackathon champion in CSE?", "Overall champion of AI & ML?", "Top 3 sports seniors".
- Greets politely and shows what it can answer; declines off-topic questions; never invents records.
- Language: replies in the selected UI language by default; if the user writes in Kannada or Telugu, replies in that language. Supported: English, Kannada, Telugu.
- Starter question chips: "Top 3 hackathon seniors", "Sports champions", "Academic toppers", "Upcoming events", "Teams looking for coders".
- History kept only while the page is open.
- Rate limit: about 20 messages per user (or IP) per hour (`chat_usage` table).
- Model: OpenRouter free model (`OPENROUTER_MODEL`), retry with `OPENROUTER_FALLBACK_MODEL` on error or rate limit.

## How it works (`supabase/functions/chat`)
The app calls the function with `supabase.functions.invoke('chat', { body: { messages, language } })`. Keys stay in Supabase secrets.

1. Check rate limit.
2. Server fetches a compact context snapshot (service role, read-only queries): top 10 per pillar per group + overall, all rows of `branch_champions`, recent verified achievements, alumni highlights, approved upcoming events, open teams with skills needed. Optionally, if the question names a student, fetch that student's verified records.
3. Build the prompt: system rules (answer only from DATA, say "I don't have that record" if missing, stay on topic, reply in `<language>`), DATA as JSON, last few messages.
4. Call OpenRouter and return the reply to the chat screen (bottom sheet opened by the floating button).

## Acceptance criteria
- [ ] "Top 3 hackathon seniors" matches the leaderboard exactly.
- [ ] Works in English, Kannada and Telugu.
- [ ] Off-topic question gets a polite refusal.
- [ ] Unknown student returns "no record", not a made-up answer.
- [ ] Fallback model kicks in if the first fails.
