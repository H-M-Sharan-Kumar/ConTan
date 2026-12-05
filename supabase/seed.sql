-- Demo data. Every account's password: CampusPro@2026  (demo only — change before any real use)
-- Demo logins:
--   HOD (super admin)  hod@bitm.edu.in
--   Admin              admin@bitm.edu.in
--   Junior student     3br25ai001@bitm.edu.in
--   Senior student     3br23ai001@bitm.edu.in
--   Alumni             3br21ai001@bitm.edu.in

create temporary table seed_users (email text, full_name text, role text);

insert into seed_users values
  ('hod@bitm.edu.in',        'Dr. B. M. Vidyavathi', 'super_admin'),
  ('admin@bitm.edu.in',      'Prof. Demo Admin',     'admin'),
  ('3br25ai001@bitm.edu.in', 'Junior Demo',          'student'),
  ('3br23ai001@bitm.edu.in', 'Senior Demo',          'student'),
  ('3br21ai001@bitm.edu.in', 'Alumni Demo',          'student');

-- 28 sample students: 4 per branch, one per join year (years 1-4 as of the 2026-27 academic year)
insert into seed_users
select lower(format('3BR%s%s%s@bitm.edu.in', y.y, b.code, 100 + (b.i - 1) * 4 + y.i)),
       (array['Aarav','Diya','Kiran','Meera','Rahul','Sneha','Vikram','Ananya','Rohan','Kavya','Arjun','Pooja',
              'Nikhil','Divya','Suresh','Lakshmi','Manoj','Priya','Harsha','Swathi','Varun','Bhavana','Ganesh',
              'Nandini','Prakash','Shruti','Tejas','Keerthi'])[(b.i - 1) * 4 + y.i] || ' ' || b.code,
       'student'
from unnest(array['AI','CS','CD','EC','EE','ME','CV']) with ordinality as b(code, i)
cross join unnest(array['26','25','24','23']) with ordinality as y(y, i);

-- 2 alumni batches (graduated 2024 and 2025)
insert into seed_users values
  ('3br20cs201@bitm.edu.in', 'Sandeep CS (Alumni)', 'student'),
  ('3br20ec202@bitm.edu.in', 'Rekha EC (Alumni)',   'student'),
  ('3br21ai203@bitm.edu.in', 'Imran AI (Alumni)',   'student');

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', md5(email)::uuid, 'authenticated', 'authenticated', email,
       extensions.crypt('CampusPro@2026', extensions.gen_salt('bf')), now(),
       jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'))
         || case when role <> 'student' then jsonb_build_object('role', role) else '{}'::jsonb end,
       jsonb_build_object('full_name', full_name), now(), now(), '', '', '', ''
from seed_users;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select md5(email)::uuid, md5(email)::uuid, md5(email)::uuid::text,
       jsonb_build_object('sub', md5(email)::uuid::text, 'email', email, 'email_verified', true),
       'email', now(), now(), now()
from seed_users;

update public.profiles set skills = case abs(hashtext(id::text)) % 4
    when 0 then array['python','react','ml'] when 1 then array['java','sql','cloud']
    when 2 then array['figma','ui','react'] else array['iot','c','embedded'] end
where role = 'student';

-- act as the admin so verified records carry "verified by" and activity rows
select set_config('request.jwt.claims', json_build_object('sub', md5('admin@bitm.edu.in')::uuid)::text, false);

-- ~40+ verified achievements: everyone gets a CGPA; most get a hackathon or sports result
insert into public.achievements (student_id, pillar, event_name, event_date, cgpa, proof_url, status)
select p.id, 'academic', 'Semester CGPA', date '2026-07-15',
       round((6.5 + (abs(hashtext(p.id::text)) % 340) / 100.0)::numeric, 2),
       'seed/' || p.id || '/marks.pdf', 'verified'
from public.profiles p where p.role = 'student';

insert into public.achievements (student_id, pillar, event_name, event_date, level, result, proof_url, status)
select p.id, 'hackathon', (array['Smart India Hackathon','HackKarnataka','BITM CodeFest'])[1 + n % 3],
       date '2026-03-01' + (n % 200), (array['college','state','national'])[1 + n % 3]::public.event_level,
       (array['first','second','third','participation'])[1 + n % 4]::public.result_type,
       'seed/' || p.id || '/hack.pdf', 'verified'
from (select id, abs(hashtext(id::text || 'h')) as n from public.profiles where role = 'student') p
where p.n % 3 <> 0;

insert into public.achievements (student_id, pillar, event_name, event_date, level, result, proof_url, status)
select p.id, 'sports', (array['VTU Athletics Meet','State Kabaddi Cup','Inter-college Chess'])[1 + n % 3],
       date '2026-01-10' + (n % 250), (array['college','state','national'])[1 + n % 3]::public.event_level,
       (array['gold','silver','bronze','participation'])[1 + n % 4]::public.result_type,
       'seed/' || p.id || '/sport.pdf', 'verified'
from (select id, abs(hashtext(id::text || 's')) as n from public.profiles where role = 'student') p
where p.n % 2 = 0;

-- one pending submission for the verification queue demo
insert into public.achievements (student_id, pillar, event_name, event_date, level, result, proof_url, status)
values (md5('3br25ai001@bitm.edu.in')::uuid, 'hackathon', 'Hack Ballari 2026', date '2026-11-20',
        'state', 'first', md5('3br25ai001@bitm.edu.in')::uuid || '/hack-ballari.pdf', 'pending');

insert into public.feed_posts (author_id, body, media, is_pinned) values
  (md5('hod@bitm.edu.in')::uuid, 'Welcome to Campus Pro Hub — where BITM''s pros rise!', '[]', true),
  (md5('admin@bitm.edu.in')::uuid, 'Congratulations to our Smart India Hackathon winners!', '[]', false),
  (md5('admin@bitm.edu.in')::uuid, 'Great show at the VTU Athletics Meet this year.', '[]', false);

insert into public.post_tags (post_id, student_id)
select (select id from public.feed_posts where body like 'Congratulations%'), md5('3br23ai001@bitm.edu.in')::uuid;

insert into public.events (title, type, mode, location, state, start_date, end_date, registration_deadline,
                           url, description, source, status) values
  ('HackKarnataka 2027', 'hackathon', 'offline', 'Bengaluru', 'Karnataka', date '2027-02-10', date '2027-02-11',
   date '2027-01-31', 'https://example.org/hackkarnataka', 'State-level 24h hackathon.', 'manual', 'approved'),
  ('Smart India Hackathon 2027', 'hackathon', 'online', 'Online', null, date '2027-03-05', date '2027-03-06',
   date '2027-02-15', 'https://example.org/sih', 'National hackathon.', 'manual', 'approved'),
  ('Karnataka Inter-college Kabaddi', 'sports', 'offline', 'Mysuru', 'Karnataka', date '2027-01-20', date '2027-01-22',
   date '2027-01-10', 'https://example.org/kabaddi', 'Inter-college tournament.', 'manual', 'approved'),
  ('National Student Athletics Meet', 'sports', 'offline', 'Pune', 'Maharashtra', date '2027-04-01', date '2027-04-03',
   date '2027-03-01', 'https://example.org/athletics', 'National level meet.', 'manual', 'approved');

-- graduates: mark alumni after their records exist (current students only can hold new records)
update public.profiles set is_alumni = true, current_job = 'Software Engineer', current_company = 'Example Corp'
where usn in ('3BR21AI001','3BR20CS201','3BR20EC202','3BR21AI203');

-- teams are created as students
select set_config('request.jwt.claims', json_build_object('sub', md5('3br23ai001@bitm.edu.in')::uuid)::text, false);
insert into public.teams (owner_id, event_id, title, description, skills_needed, max_members, apply_by)
select md5('3br23ai001@bitm.edu.in')::uuid, id, 'Team Pro Coders', 'Need a frontend dev and an ML person.',
       array['react','ml'], 4, date '2027-01-25'
from public.events where title = 'HackKarnataka 2027';

select set_config('request.jwt.claims', json_build_object('sub', p.id)::text, false)
from public.profiles p where p.usn = '3BR24CS107';
insert into public.teams (owner_id, event_id, title, description, skills_needed, max_members, apply_by)
select auth.uid(), id, 'Kabaddi Squad', 'Looking for raiders.', array['kabaddi'], 7, date '2027-01-08'
from public.events where title = 'Karnataka Inter-college Kabaddi';

select set_config('request.jwt.claims', '', false);
drop table seed_users;
