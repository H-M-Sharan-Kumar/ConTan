-- Campus Pro Hub: core schema (enums, tables, constraints, indexes).
-- Contract: docs/02-database-schema.md

create type public.user_role      as enum ('student','admin','super_admin');
create type public.pillar         as enum ('academic','hackathon','sports');
create type public.event_level    as enum ('college','state','national');
create type public.result_type    as enum ('first','second','third','participation','gold','silver','bronze');
create type public.review_status  as enum ('pending','verified','rejected');
create type public.event_type     as enum ('hackathon','sports');
create type public.event_mode     as enum ('online','offline');
create type public.event_status   as enum ('pending_review','approved','rejected');
create type public.event_source   as enum ('agent','manual');
create type public.team_status    as enum ('open','full','closed');
create type public.request_status as enum ('pending','accepted','rejected');

create table public.app_settings (
  key   text primary key,
  value text not null
);
insert into public.app_settings (key, value) values ('college_email_domain', 'bitm.edu.in');

create table public.branch_codes (
  code       text primary key check (code ~ '^[A-Z]{2}$'),
  name       text not null,
  created_at timestamptz not null default now()
);
insert into public.branch_codes (code, name) values
  ('AI','AI & ML'),
  ('CS','Computer Science & Engineering'),
  ('CD','Data Science'),
  ('EC','Electronics & Communication'),
  ('EE','Electrical & Electronics'),
  ('ME','Mechanical'),
  ('CV','Civil'),
  ('OT','Other');

create table public.profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  role             public.user_role not null default 'student',
  full_name        text not null default '' check (char_length(full_name) <= 120),
  usn              text unique check (usn ~ '^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2}[0-9]{3}$'),
  college_email    text not null unique,
  branch_code      text references public.branch_codes(code) on update cascade,
  join_year        int check (join_year between 2000 and 2100),
  graduation_year  int check (graduation_year between 2000 and 2110),
  is_alumni        boolean not null default false,
  alumni_locked    boolean not null default false,
  avatar_url       text,
  bio              text check (char_length(bio) <= 1000),
  skills           text[] not null default '{}',
  github_url       text,
  linkedin_url     text,
  current_job      text,
  current_company  text,
  profile_complete boolean not null default false,
  created_at       timestamptz not null default now(),
  constraint student_has_usn check (role <> 'student' or usn is not null)
);
create index profiles_branch_idx on public.profiles (branch_code) where role = 'student';
create index profiles_alumni_idx on public.profiles (graduation_year) where is_alumni;
create index profiles_skills_idx on public.profiles using gin (skills);

create table public.achievements (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.profiles(id) on delete cascade,
  pillar           public.pillar not null,
  event_name       text not null check (char_length(event_name) between 1 and 200),
  event_date       date not null,
  level            public.event_level,
  result           public.result_type,
  cgpa             numeric(4,2) check (cgpa between 0 and 10),
  proof_url        text not null check (char_length(proof_url) > 0),
  event_link       text,
  status           public.review_status not null default 'pending',
  rejection_reason text,
  verified_by      uuid references public.profiles(id) on delete set null,
  verified_at      timestamptz,
  points           int,
  created_at       timestamptz not null default now(),
  constraint academic_fields check (
    pillar <> 'academic' or (cgpa is not null and level is null and result is null)),
  constraint hackathon_fields check (
    pillar <> 'hackathon' or (cgpa is null and level is not null
      and result in ('first','second','third','participation'))),
  constraint sports_fields check (
    pillar <> 'sports' or (cgpa is null and level is not null
      and result in ('gold','silver','bronze','participation'))),
  constraint rejection_needs_reason check (
    status <> 'rejected' or coalesce(btrim(rejection_reason), '') <> '')
);
create index achievements_student_idx on public.achievements (student_id, pillar, status);
create index achievements_pending_idx on public.achievements (created_at) where status = 'pending';
create index achievements_dupe_idx on public.achievements (student_id, lower(event_name), event_date);

create table public.feed_posts (
  id                    uuid primary key default gen_random_uuid(),
  author_id             uuid not null references public.profiles(id) on delete cascade,
  body                  text not null default '' check (char_length(body) <= 5000),
  media                 jsonb not null default '[]'::jsonb,
  linked_achievement_id uuid references public.achievements(id) on delete set null,
  is_pinned             boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint media_is_array check (jsonb_typeof(media) = 'array'),
  -- up to 4 images, or exactly 1 video
  constraint media_shape check (
    jsonb_array_length(media) <= 4
    and (not jsonb_path_exists(media, '$[*] ? (@.type == "video")') or jsonb_array_length(media) = 1)
    and not jsonb_path_exists(media, '$[*] ? (!(@.type == "image" || @.type == "video") || !exists(@.path))'))
);
create index feed_posts_order_idx on public.feed_posts (is_pinned desc, created_at desc);

create table public.post_tags (
  post_id    uuid not null references public.feed_posts(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  primary key (post_id, student_id)
);
create index post_tags_student_idx on public.post_tags (student_id);

create table public.post_likes (
  post_id    uuid not null references public.feed_posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_likes_user_idx on public.post_likes (user_id);

create table public.events (
  id                    uuid primary key default gen_random_uuid(),
  title                 text not null check (char_length(title) between 1 and 300),
  type                  public.event_type not null,
  mode                  public.event_mode not null,
  location              text,
  state                 text,
  start_date            date,
  end_date              date,
  registration_deadline date,
  url                   text not null check (url ~* '^https?://'),
  description           text,
  source                public.event_source not null default 'manual',
  status                public.event_status not null default 'pending_review',
  reviewed_by           uuid references public.profiles(id) on delete set null,
  dedupe_key            text not null unique,
  created_at            timestamptz not null default now(),
  constraint dates_ordered check (end_date is null or start_date is null or end_date >= start_date)
);
create index events_public_idx on public.events (status, registration_deadline);

create table public.event_interests (
  event_id   uuid not null references public.events(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index event_interests_user_idx on public.event_interests (user_id);

create table public.teams (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references public.profiles(id) on delete cascade,
  event_id          uuid references public.events(id) on delete set null,
  custom_event_name text,
  title             text not null check (char_length(title) between 1 and 150),
  description       text check (char_length(description) <= 2000),
  skills_needed     text[] not null default '{}',
  max_members       int not null check (max_members between 2 and 20),
  apply_by          date,
  status            public.team_status not null default 'open',
  created_at        timestamptz not null default now(),
  constraint has_event check (event_id is not null or coalesce(btrim(custom_event_name), '') <> '')
);
create index teams_status_idx on public.teams (status, created_at desc);
create index teams_event_idx on public.teams (event_id);
create index teams_owner_idx on public.teams (owner_id);
create index teams_skills_idx on public.teams using gin (skills_needed);

create table public.team_members (
  team_id   uuid not null references public.teams(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  is_owner  boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_members_user_idx on public.team_members (user_id);

create table public.join_requests (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  message    text check (char_length(message) <= 500),
  status     public.request_status not null default 'pending',
  created_at timestamptz not null default now()
);
create unique index join_requests_one_pending on public.join_requests (team_id, user_id) where status = 'pending';
create index join_requests_user_idx on public.join_requests (user_id);

create table public.team_messages (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams(id) on delete cascade,
  sender_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index team_messages_team_idx on public.team_messages (team_id, created_at);

create table public.mentorship_requests (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  alumni_id  uuid not null references public.profiles(id) on delete cascade,
  message    text check (char_length(message) <= 500),
  status     public.request_status not null default 'pending',
  created_at timestamptz not null default now(),
  constraint not_self check (student_id <> alumni_id)
);
create unique index mentorship_one_pending on public.mentorship_requests (student_id, alumni_id) where status = 'pending';
create index mentorship_alumni_idx on public.mentorship_requests (alumni_id);

create table public.mentorship_messages (
  id         uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.mentorship_requests(id) on delete cascade,
  sender_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index mentorship_messages_req_idx on public.mentorship_messages (request_id, created_at);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  type       text not null,
  title      text not null,
  body       text,
  link       text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);

create table public.admin_activity (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid references public.profiles(id) on delete set null,
  action      text not null,
  target_type text not null,
  target_id   uuid,
  created_at  timestamptz not null default now()
);
create index admin_activity_created_idx on public.admin_activity (created_at desc);

create table public.chat_usage (
  key          text primary key,
  window_start timestamptz not null default now(),
  count        int not null default 0
);
