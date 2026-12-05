# Feature 2 — Achievement submission and verification
**Owner:** Shafi (backend) · Shaheer (UI)

## Decisions
- Certificate upload required (PDF via `expo-document-picker` or photo via camera/gallery with `expo-image-picker`; ≤ 5 MB; private `certificates` bucket); event link optional.
- Academic: student enters CGPA (0–10) and uploads marks card; admin verifies.
- Any admin can verify any submission.
- Rejection needs a reason; student can edit and resubmit (status back to pending).
- Result delivered by in-app notification bell.
- Duplicate warning if same student + same event name + date already exists.
- Admins can add a verified record directly (`/admin/students`).
- Only `verified` records count anywhere.

## Submit form (`/submit`)
| Field | Hackathon | Sports | Academic |
| --- | --- | --- | --- |
| Event / title | ✓ | ✓ | "Semester N CGPA" |
| Date | ✓ | ✓ | ✓ |
| Level (college/state/national) | ✓ | ✓ | – |
| Result | 1st/2nd/3rd/participation | gold/silver/bronze/participation | – |
| CGPA | – | – | ✓ |
| Certificate upload | required | required | marks card required |
| Event link | optional | optional | – |

Below the form: "My submissions" with status chips (Pending / Verified / Rejected + reason + Edit).

## Verification queue (`/admin/verify`)
List of pending submissions, oldest first: student, pillar, event, result, certificate preview (signed URL). Buttons: **Approve** → set verified, `verified_by`, `verified_at`, compute `points`, notify student, log activity. **Reject** → reason required, notify student.

## Points (from `lib/scoring.ts`)
Hackathon: first 50, second 30, third 20, participation 5. Sports: gold 10, silver 6, bronze 4, participation 1 × level (college 1, state 2, national 3). Academic: CGPA used directly.

## Acceptance criteria
- [ ] Submission without a certificate is blocked.
- [ ] New submissions show as Pending and do not affect rankings.
- [ ] Approve updates the leaderboard immediately and notifies the student.
- [ ] Reject requires a reason; student can resubmit.
- [ ] Duplicate warning appears.
