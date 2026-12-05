import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, as, uid } from './db.js';

let db, HOD, ADMIN, JUNIOR, SENIOR, ALUMNI;

const signup = (email, name = 'New Student') =>
  db.query(`insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), $1, $2) returning id`,
    [email, { full_name: name }]);

before(async () => {
  db = await createDb();
  HOD = await uid(db, 'hod@bitm.edu.in');
  ADMIN = await uid(db, 'admin@bitm.edu.in');
  JUNIOR = await uid(db, '3br25ai001@bitm.edu.in');
  SENIOR = await uid(db, '3br23ai001@bitm.edu.in');
  ALUMNI = await uid(db, '3br21ai001@bitm.edu.in');
});

test('signup: rejects non-college email, bad USN, duplicate USN', async () => {
  await assert.rejects(signup('someone@gmail.com'), /college email/);
  await assert.rejects(signup('john@bitm.edu.in'), /not a valid USN/);
  await assert.rejects(signup('3BR25AI001@BITM.EDU.IN'), /already registered/);
});

test('signup: derives USN, branch, years; unknown branch -> OT', async () => {
  const { rows: [{ id }] } = await signup('3br24cs777@bitm.edu.in', 'Asha');
  const p = (await db.query('select * from profiles_view where id = $1', [id])).rows[0];
  assert.equal(p.usn, '3BR24CS777');
  assert.equal(p.branch_code, 'CS');
  assert.equal(p.join_year, 2024);
  assert.equal(p.graduation_year, 2028);
  assert.equal(p.role, 'student');
  assert.equal(p.profile_complete, true);
  const { rows: [o] } = await signup('3br24zz778@bitm.edu.in');
  assert.equal((await db.query('select branch_code from profiles where id = $1', [o.id])).rows[0].branch_code, 'OT');
  const prev = (await db.query(`select * from parse_college_email('3br25ai134@bitm.edu.in')`)).rows[0];
  assert.equal(prev.branch_name, 'AI & ML');
});

test('signup: client cannot self-assign admin via user metadata', async () => {
  const { rows: [{ id }] } = await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), '3br25ai555@bitm.edu.in', '{"role":"super_admin"}') returning id`);
  assert.equal((await db.query('select role from profiles where id = $1', [id])).rows[0].role, 'student');
});

test('signup: allowlisted staff email gets its role; table hidden from clients', async () => {
  await assert.rejects(signup('principal@bitm.edu.in'), /not a valid USN/);
  await db.query(`insert into staff_roles (email, role) values ('principal@bitm.edu.in', 'super_admin')`);
  const { rows: [{ id }] } = await signup('Principal@BITM.edu.in', 'Principal');
  assert.equal((await db.query('select role from profiles where id = $1', [id])).rows[0].role, 'super_admin');
  await assert.rejects(as(db, id, 'select * from staff_roles'), /permission denied/);
});

test('profiles: students cannot change role, branch or alumni flags; admins can', async () => {
  await assert.rejects(as(db, JUNIOR, `update profiles set role = 'admin' where id = $1`, [JUNIOR]), /super admin/);
  await assert.rejects(as(db, JUNIOR, `update profiles set branch_code = 'CS' where id = $1`, [JUNIOR]), /Only admins/);
  await assert.rejects(as(db, JUNIOR, `update profiles set usn = '3BR25AI999' where id = $1`, [JUNIOR]), /cannot be changed/);
  await as(db, JUNIOR, `update profiles set bio = 'hi', skills = '{python}' where id = $1`, [JUNIOR]);
  const other = await as(db, JUNIOR, `update profiles set bio = 'x' where id = $1 returning id`, [SENIOR]);
  assert.equal(other.rows.length, 0, 'RLS hides other users rows from update');
  await assert.rejects(as(db, ADMIN, `update profiles set role = 'admin' where id = $1`, [JUNIOR]), /super admin/);
  await as(db, ADMIN, `update profiles set join_year = 2024 where id = $1`, [JUNIOR]);
  await as(db, ADMIN, `update profiles set join_year = 2025 where id = $1`, [JUNIOR]);
});

test('achievements: student submission is pending and does not count', async () => {
  const before = (await db.query('select count(*)::int c from leaderboard_scores where student_id = $1', [JUNIOR])).rows[0].c;
  const { rows: [a] } = await as(db, JUNIOR,
    `insert into achievements (student_id, pillar, event_name, event_date, level, result, proof_url, status, points)
     values ($1, 'hackathon', 'Test Hack', '2026-10-01', 'national', 'first', 'x/y.pdf', 'verified', 999) returning *`, [JUNIOR]);
  assert.equal(a.status, 'pending');
  assert.equal(a.points, null);
  const pts = await db.query('select hackathon_points from leaderboard_scores where student_id = $1', [JUNIOR]);
  assert.equal((await db.query('select count(*)::int c from leaderboard_scores where student_id = $1', [JUNIOR])).rows[0].c, before);
  // anon cannot see pending
  assert.equal((await as(db, null, 'select 1 from achievements where id = $1', [a.id])).rows.length, 0);
  // duplicate warning
  assert.equal((await as(db, JUNIOR, `select find_duplicate_achievement('test hack', '2026-10-01') as d`)).rows[0].d, a.id);

  // admin approves -> points + notification + activity + leaderboard
  const oldPts = pts.rows[0]?.hackathon_points ?? 0;
  const { rows: [v] } = await as(db, ADMIN, `update achievements set status = 'verified' where id = $1 returning *`, [a.id]);
  assert.equal(v.points, 50);
  assert.equal(v.verified_by, ADMIN);
  const lb = (await db.query('select hackathon_points from leaderboard_scores where student_id = $1', [JUNIOR])).rows[0];
  assert.equal(lb.hackathon_points, oldPts + 50);
  const n = await as(db, JUNIOR, `select * from notifications where type = 'achievement_verified'`);
  assert.ok(n.rows.length >= 1);
  assert.ok((await as(db, ADMIN, `select 1 from admin_activity where target_id = $1`, [a.id])).rows.length === 1);
  // student cannot edit a verified record
  assert.equal((await as(db, JUNIOR, `update achievements set cgpa = 1 where id = $1 returning id`, [a.id])).rows.length, 0);
});

test('achievements: reject needs reason; student resubmits to pending; field rules', async () => {
  const { rows: [a] } = await as(db, JUNIOR,
    `insert into achievements (student_id, pillar, event_name, event_date, level, result, proof_url)
     values ($1, 'sports', 'Chess', '2026-09-01', 'state', 'gold', 'x/c.pdf') returning id`, [JUNIOR]);
  await assert.rejects(as(db, ADMIN, `update achievements set status = 'rejected' where id = $1`, [a.id]), /rejection_needs_reason/);
  await as(db, ADMIN, `update achievements set status = 'rejected', rejection_reason = 'blurry' where id = $1`, [a.id]);
  const { rows: [r] } = await as(db, JUNIOR, `update achievements set proof_url = 'x/c2.pdf', status = 'verified' where id = $1 returning *`, [a.id]);
  assert.equal(r.status, 'pending');
  assert.equal(r.rejection_reason, null);
  await assert.rejects(as(db, JUNIOR,
    `insert into achievements (student_id, pillar, event_name, event_date, level, result, proof_url)
     values ($1, 'hackathon', 'X', '2026-09-01', 'state', 'gold', 'p')`, [JUNIOR]), /hackathon_fields/);
  await assert.rejects(as(db, JUNIOR,
    `insert into achievements (student_id, pillar, event_name, event_date, cgpa, proof_url)
     values ($1, 'academic', 'Sem', '2026-09-01', 11, 'p')`, [JUNIOR]), /check/);
  await assert.rejects(as(db, JUNIOR,
    `insert into achievements (student_id, pillar, event_name, event_date, cgpa, proof_url)
     values ($1, 'academic', 'Sem', '2026-09-01', 9, '')`, [JUNIOR]), /check/);
  // submitting for someone else is blocked by RLS
  await assert.rejects(as(db, JUNIOR,
    `insert into achievements (student_id, pillar, event_name, event_date, cgpa, proof_url)
     values ($1, 'academic', 'Sem', '2026-09-01', 9, 'p')`, [SENIOR]), /row-level security/);
});

test('achievements: alumni cannot submit; sports points use level multiplier', async () => {
  await assert.rejects(as(db, ALUMNI,
    `insert into achievements (student_id, pillar, event_name, event_date, cgpa, proof_url)
     values ($1, 'academic', 'Sem', '2026-09-01', 9, 'p')`, [ALUMNI]), /row-level security|current students/);
  const { rows: [{ p }] } = await db.query(`select achievement_points('sports', 'silver', 'national') p`);
  assert.equal(p, 18);
});

test('leaderboard: ranks are contiguous, tie-break ordered, overall within 0-100', async () => {
  const rows = (await db.query(`select * from leaderboard_scores where "group" = 'senior' and hackathon_rank is not null order by hackathon_rank`)).rows;
  rows.forEach((r, i) => assert.equal(Number(r.hackathon_rank), i + 1));
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1], rows[i]];
    assert.ok(a.hackathon_points > b.hackathon_points ||
      (a.hackathon_points === b.hackathon_points && a.hackathon_firsts >= b.hackathon_firsts));
  }
  const bad = await db.query(`select 1 from leaderboard_scores where overall_score < 0 or overall_score > 100`);
  assert.equal(bad.rows.length, 0);
  const alumniOnBoard = await db.query(`select 1 from leaderboard_scores l join profiles p on p.id = l.student_id where p.is_alumni`);
  assert.equal(alumniOnBoard.rows.length, 0);
  const champs = await db.query(`select branch_code, pillar, "group", count(*) from branch_champions where rank = 1 group by 1,2,3 having count(*) > 1`);
  assert.equal(champs.rows.length, 0, 'one champion per branch/pillar/group');
});

test('feed: only admins post; tags notify; likes once per user; HOD can edit others', async () => {
  await assert.rejects(as(db, JUNIOR, `insert into feed_posts (body) values ('hi')`), /row-level security/);
  const { rows: [p] } = await as(db, ADMIN, `insert into feed_posts (body) values ('Winner!') returning *`);
  assert.equal(p.author_id, ADMIN);
  await as(db, ADMIN, `insert into post_tags (post_id, student_id) values ($1, $2)`, [p.id, SENIOR]);
  assert.ok((await as(db, SENIOR, `select 1 from notifications where type = 'featured'`)).rows.length >= 1);
  await as(db, JUNIOR, `insert into post_likes (post_id, user_id) values ($1, $2)`, [p.id, JUNIOR]);
  await assert.rejects(as(db, JUNIOR, `insert into post_likes (post_id, user_id) values ($1, $2)`, [p.id, JUNIOR]), /duplicate/);
  await assert.rejects(as(db, JUNIOR, `insert into post_likes (post_id, user_id) values ($1, $2)`, [p.id, SENIOR]), /row-level security/);
  assert.equal((await as(db, HOD, `update feed_posts set is_pinned = true where id = $1 returning id`, [p.id])).rows.length, 1);
  await assert.rejects(as(db, ADMIN, `insert into feed_posts (body, media) values ('v', '[{"type":"video","path":"a.mp4","duration":75}]')`), /media_video_duration/);
  await assert.rejects(as(db, ADMIN, `insert into feed_posts (body, media) values ('v', '[{"type":"video","path":"a","duration":5},{"type":"image","path":"b"}]')`), /media_shape/);
});

test('events: pending hidden from public; dedupe key blocks duplicates', async () => {
  await db.query(`insert into events (title, type, mode, url, start_date, source) values ('Code Rush 2027!', 'hackathon', 'online', 'https://x.org', '2027-05-01', 'agent')`);
  assert.equal((await as(db, null, `select 1 from events where title like 'Code Rush%'`)).rows.length, 0);
  assert.equal((await as(db, ADMIN, `select 1 from events where title like 'Code Rush%'`)).rows.length, 1);
  await assert.rejects(db.query(`insert into events (title, type, mode, url, start_date) values ('code rush 2027', 'hackathon', 'online', 'https://y.org', '2027-05-01')`), /duplicate/);
  await assert.rejects(as(db, JUNIOR, `insert into events (title, type, mode, url) values ('x', 'sports', 'online', 'https://z')`), /row-level security/);
  const { rows: [e] } = await as(db, ADMIN, `update events set status = 'approved' where title like 'Code Rush%' returning *`);
  assert.equal(e.reviewed_by, ADMIN);
  assert.equal((await as(db, null, `select is_past, is_karnataka from events_feed where id = $1`, [e.id])).rows[0].is_past, false);
});

test('teams: request -> accept fills team; one team per event; leave reopens; chat members only', async () => {
  const s = async (usn) => (await db.query('select id from profiles where usn = $1', [usn])).rows[0].id;
  const [a, b, c] = [await s('3BR26AI101'), await s('3BR25CS106'), await s('3BR24CD111')];
  const ev = (await db.query(`select id from events where title = 'Smart India Hackathon 2027'`)).rows[0].id;
  const { rows: [t] } = await as(db, a,
    `insert into teams (owner_id, event_id, title, skills_needed, max_members) values ($1, $2, 'T1', '{react}', 2) returning *`, [a, ev]);
  const { rows: [r] } = await as(db, b, `insert into join_requests (team_id, user_id, message) values ($1, $2, 'me!') returning *`, [t.id, b]);
  assert.ok((await as(db, a, `select 1 from notifications where type = 'join_request'`)).rows.length >= 1);
  await assert.rejects(as(db, b, `select respond_join_request($1, true)`, [r.id]), /owner/);
  // c owns another team for the same event -> cannot be accepted into T1
  await as(db, c, `insert into teams (owner_id, event_id, title, max_members) values ($1, $2, 'T2', 3)`, [c, ev]);
  const { rows: [rc] } = await as(db, c, `insert into join_requests (team_id, user_id) values ($1, $2) returning *`, [t.id, c]);
  await assert.rejects(as(db, a, `select respond_join_request($1, true)`, [rc.id]), /already in a team/);
  await as(db, a, `select respond_join_request($1, true)`, [r.id]);
  assert.equal((await db.query('select status from teams where id = $1', [t.id])).rows[0].status, 'full');
  await assert.rejects(as(db, c, `insert into join_requests (team_id, user_id) values ($1, $2)`, [t.id, c]), /duplicate|not accepting/);
  await as(db, b, `insert into team_messages (team_id, sender_id, body) values ($1, $2, 'hello')`, [t.id, b]);
  assert.equal((await as(db, c, `select 1 from team_messages where team_id = $1`, [t.id])).rows.length, 0);
  await assert.rejects(as(db, c, `insert into team_messages (team_id, sender_id, body) values ($1, $2, 'x')`, [t.id, c]), /row-level security/);
  const sug = await as(db, a, `select * from suggest_teammates($1)`, [t.id]);
  assert.ok(sug.rows.every((x) => x.student_id !== b && x.student_id !== c));
  await as(db, a, `delete from team_members where team_id = $1 and user_id = $2`, [t.id, b]);
  assert.equal((await db.query('select status from teams where id = $1', [t.id])).rows[0].status, 'open');
  assert.ok((await as(db, b, `select 1 from notifications where type = 'team_removed'`)).rows.length === 1);
  const own = await as(db, a, `delete from team_members where team_id = $1 and user_id = $2 returning 1`, [t.id, a]);
  assert.equal(own.rows.length, 0, 'owner cannot leave own team');
});

test('mentorship: student -> alumni, accept, messages only when accepted', async () => {
  await assert.rejects(as(db, JUNIOR, `insert into mentorship_requests (student_id, alumni_id) values ($1, $2)`, [JUNIOR, SENIOR]), /alumni/);
  const { rows: [m] } = await as(db, JUNIOR, `insert into mentorship_requests (student_id, alumni_id, message) values ($1, $2, 'guide me') returning *`, [JUNIOR, ALUMNI]);
  await assert.rejects(as(db, JUNIOR, `insert into mentorship_messages (request_id, sender_id, body) values ($1, $2, 'hi')`, [m.id, JUNIOR]), /row-level security/);
  await assert.rejects(as(db, JUNIOR, `select respond_mentorship($1, true)`, [m.id]), /No pending/);
  await as(db, ALUMNI, `select respond_mentorship($1, true)`, [m.id]);
  await as(db, JUNIOR, `insert into mentorship_messages (request_id, sender_id, body) values ($1, $2, 'hi')`, [m.id, JUNIOR]);
  assert.equal((await as(db, ALUMNI, `select body from mentorship_messages where request_id = $1`, [m.id])).rows[0].body, 'hi');
  assert.equal((await as(db, SENIOR, `select 1 from mentorship_messages where request_id = $1`, [m.id])).rows.length, 0);
});

test('alumni rollover: moves graduates, skips locked', async () => {
  await db.query(`update profiles set graduation_year = 2020, alumni_locked = true where id = $1`, [SENIOR]);
  const { rows: [{ id: x }] } = await signup('3br19ai900@bitm.edu.in');
  await db.query('select run_alumni_rollover()');
  const q = async (id) => (await db.query('select is_alumni from profiles where id = $1', [id])).rows[0].is_alumni;
  assert.equal(await q(x), true);
  assert.equal(await q(SENIOR), false);
  await db.query(`update profiles set graduation_year = 2027, alumni_locked = false where id = $1`, [SENIOR]);
  await assert.rejects(as(db, JUNIOR, 'select run_alumni_rollover()'), /permission denied/);
});

test('notifications/activity/chat_usage privacy', async () => {
  assert.equal((await as(db, JUNIOR, `select 1 from notifications where user_id <> $1`, [JUNIOR])).rows.length, 0);
  assert.equal((await as(db, JUNIOR, `select 1 from admin_activity`)).rows.length, 0);
  assert.equal((await as(db, null, `select 1 from chat_usage`)).rows.length, 0);
  await assert.rejects(as(db, null, `select chat_rate_limit_hit('k')`), /permission denied/);
  for (let i = 0; i < 20; i++) assert.equal((await db.query(`select chat_rate_limit_hit('ip1') ok`)).rows[0].ok, true);
  assert.equal((await db.query(`select chat_rate_limit_hit('ip1') ok`)).rows[0].ok, false);
});

test('storage: certificates private to owner + admins; feed-media admin-only writes', async () => {
  await db.query(`insert into storage.objects (bucket_id, name) values ('certificates', $1)`, [`${JUNIOR}/c.pdf`]);
  assert.equal((await as(db, JUNIOR, `select 1 from storage.objects where bucket_id = 'certificates'`)).rows.length, 1);
  assert.equal((await as(db, SENIOR, `select 1 from storage.objects where bucket_id = 'certificates'`)).rows.length, 0);
  assert.equal((await as(db, ADMIN, `select 1 from storage.objects where bucket_id = 'certificates'`)).rows.length, 1);
  await assert.rejects(as(db, SENIOR, `insert into storage.objects (bucket_id, name) values ('certificates', $1)`, [`${JUNIOR}/x.pdf`]), /row-level security/);
  await assert.rejects(as(db, JUNIOR, `insert into storage.objects (bucket_id, name) values ('feed-media', 'a.jpg')`), /row-level security/);
  await as(db, ADMIN, `insert into storage.objects (bucket_id, name) values ('feed-media', 'a.jpg')`);
});
