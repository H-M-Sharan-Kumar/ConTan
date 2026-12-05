# Feature 3 — Leaderboard and Branch Champions
**Owner:** Shaheer (screens) · Shafi (`leaderboard_scores` and `branch_champions` views)

## Decisions
- Counts every verified achievement since joining BITM (no yearly reset).
- Groups: Juniors (years 1–2), Seniors (years 3–4). Alumni excluded.
- Tabs: Academic · Hackathon · Sports · Overall Pro · **Branch Champions**.
- College-wide boards include all branches, with a branch filter.
- Podium for top 3 (gold/silver/bronze with photos), full ranked list below.
- Ties: more first places / golds wins, then most recent achievement.
- Overall Pro: average of the three pillar scores, each normalised to 0–100 within the group (score ÷ group max × 100; CGPA ÷ 10 × 100).
- Clicking a student opens their profile.
- Updates as soon as an admin verifies.

## Branch Champions
Every branch has its own champions:

| Branch | Academic | Hackathon | Sports | Overall |
| --- | --- | --- | --- | --- |
| AI & ML | #1 student | #1 student | #1 student | #1 student |
| CSE | … | … | … | … |
| Data Science | … | … | … | … |
| ECE | … | … | … | … |
| EEE | … | … | … | … |
| Mechanical | … | … | … | … |
| Civil | … | … | … | … |

- Champion = #1 in that pillar among current students of that branch (all years). A Junior/Senior toggle shows the champion within each group too.
- One student can be champion in several pillars.
- Champions get a badge on their profile ("Hackathon Champion — AI & ML").
- A branch with no verified records in a pillar shows "No champion yet".
- Screen: one card per branch with four champion slots (photo, name, score); tap a card to see that branch's full top 3 per pillar.

## Acceptance criteria
- [ ] Only verified records counted.
- [ ] Junior and Senior boards differ correctly by year.
- [ ] Tie-break order works.
- [ ] Branch filter and all five tabs work.
- [ ] Each branch shows the correct champion per pillar and overall.
