-- Feed, events, teams, mentorship: triggers and RPCs that hold the business rules.

-- ===================== feed =====================
alter table public.feed_posts alter column author_id set default auth.uid();

-- videos must declare duration (seconds) <= 60; size limits are enforced by the storage bucket
alter table public.feed_posts add constraint media_video_duration check (
  not jsonb_path_exists(media, '$[*] ? (@.type == "video" && (!exists(@.duration) || @.duration > 60))'));

create function public.feed_posts_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger feed_posts_touch before update on public.feed_posts
  for each row execute function public.feed_posts_touch();

create function public.feed_posts_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.log_admin_activity('created_post', 'feed_post', new.id);
  return null;
end $$;
create trigger feed_posts_after_insert after insert on public.feed_posts
  for each row execute function public.feed_posts_after_insert();

create function public.post_tags_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify(new.student_id, 'featured', 'You were featured! 🎉', null, '/feed');
  return null;
end $$;
create trigger post_tags_after_insert after insert on public.post_tags
  for each row execute function public.post_tags_after_insert();

-- ===================== events =====================
create function public.event_dedupe_key(p_title text, p_start date) returns text
language sql immutable set search_path = '' as $$
  select lower(regexp_replace(p_title, '[^[:alnum:]]+', '', 'g')) || '|' || coalesce(to_char(p_start, 'YYYY-MM-DD'), '');
$$;

create function public.events_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.dedupe_key := public.event_dedupe_key(new.title, new.start_date);
  if auth.uid() is not null and (tg_op = 'INSERT' or new.status is distinct from old.status) then
    new.reviewed_by := auth.uid();
    perform public.log_admin_activity(
      case when tg_op = 'INSERT' then 'added_event' else 'event_' || new.status::text end, 'event', new.id);
  end if;
  return new;
end $$;
create trigger events_before_write before insert or update on public.events
  for each row execute function public.events_before_write();

-- Public listing helper: past/upcoming split and Karnataka-first sorting are columns so any client can filter/order.
create view public.events_feed with (security_invoker = true) as
select e.*,
       coalesce(e.registration_deadline, e.end_date, e.start_date) < (now() at time zone 'Asia/Kolkata')::date as is_past,
       coalesce(e.state ilike '%karnataka%' or e.location ilike '%karnataka%', false) as is_karnataka,
       (select count(*) from public.event_interests i where i.event_id = e.id)::int as interested_count
from public.events e;

-- ===================== teams =====================
create function public.is_team_member(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members where team_id = p_team and user_id = auth.uid());
$$;

create function public.is_team_owner(p_team uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.teams where id = p_team and owner_id = auth.uid());
$$;

-- true if the user already belongs to a team for the same event (event id, or same custom event name)
create function public.in_team_for_event(p_user uuid, p_event uuid, p_custom text, p_except_team uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.team_members m join public.teams t on t.id = m.team_id
    where m.user_id = p_user and t.id is distinct from p_except_team and t.status <> 'closed'
      and ((p_event is not null and t.event_id = p_event)
        or (p_event is null and t.event_id is null and lower(btrim(t.custom_event_name)) = lower(btrim(p_custom)))));
$$;
revoke execute on function public.in_team_for_event(uuid,uuid,text,uuid) from public, anon, authenticated;

create function public.teams_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  if tg_op = 'INSERT' then
    new.owner_id := coalesce(auth.uid(), new.owner_id);
    new.status := 'open';
    if public.in_team_for_event(new.owner_id, new.event_id, new.custom_event_name, null) then
      raise exception 'You are already in a team for this event' using errcode = '23505';
    end if;
    return new;
  end if;
  new.owner_id := old.owner_id;
  if new.status <> 'closed' then  -- keep open/full in step with the member count
    select count(*) into v_count from public.team_members where team_id = new.id;
    new.status := case when v_count >= new.max_members then 'full' else 'open' end;
  end if;
  return new;
end $$;
create trigger teams_before_write before insert or update on public.teams
  for each row execute function public.teams_before_write();

create function public.teams_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.team_members (team_id, user_id, is_owner) values (new.id, new.owner_id, true);
  return null;
end $$;
create trigger teams_after_insert after insert on public.teams
  for each row execute function public.teams_after_insert();

create function public.join_requests_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare t public.teams;
begin
  select * into t from public.teams where id = new.team_id;
  new.status := 'pending';
  if t.status <> 'open' then
    raise exception 'This team is not accepting requests' using errcode = '22023';
  end if;
  if t.apply_by is not null and t.apply_by < (now() at time zone 'Asia/Kolkata')::date then
    raise exception 'The apply-by date has passed' using errcode = '22023';
  end if;
  if exists (select 1 from public.team_members where team_id = new.team_id and user_id = new.user_id) then
    raise exception 'You are already in this team' using errcode = '23505';
  end if;
  return new;
end $$;
create trigger join_requests_before_insert before insert on public.join_requests
  for each row execute function public.join_requests_before_insert();

create function public.join_requests_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify(t.owner_id, 'join_request', 'New join request', t.title, '/teams/' || t.id)
  from public.teams t where t.id = new.team_id;
  return null;
end $$;
create trigger join_requests_after_insert after insert on public.join_requests
  for each row execute function public.join_requests_after_insert();

-- Owner accepts/rejects a request. Locks the team row so concurrent accepts cannot overfill it.
create function public.respond_join_request(p_request_id uuid, p_accept boolean)
returns public.join_requests
language plpgsql security definer set search_path = '' as $$
declare
  r public.join_requests;
  t public.teams;
  v_count int;
begin
  select * into r from public.join_requests where id = p_request_id;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;
  select * into t from public.teams where id = r.team_id for update;
  if t.owner_id is distinct from auth.uid() then
    raise exception 'Only the team owner can respond' using errcode = '42501';
  end if;
  if r.status <> 'pending' then raise exception 'Request already answered' using errcode = '22023'; end if;

  if p_accept then
    select count(*) into v_count from public.team_members where team_id = t.id;
    if t.status <> 'open' or v_count >= t.max_members then
      raise exception 'Team is full or closed' using errcode = '22023';
    end if;
    if public.in_team_for_event(r.user_id, t.event_id, t.custom_event_name, t.id) then
      raise exception 'This student is already in a team for this event' using errcode = '23505';
    end if;
    insert into public.team_members (team_id, user_id) values (t.id, r.user_id);
    update public.teams set status = status where id = t.id;  -- re-evaluates open/full
  end if;

  update public.join_requests set status = case when p_accept then 'accepted' else 'rejected' end::public.request_status
  where id = r.id returning * into r;
  perform public.notify(r.user_id, 'join_' || r.status::text,
                        case when p_accept then 'Join request accepted' else 'Join request rejected' end,
                        t.title, '/teams/' || t.id);
  return r;
end $$;
revoke execute on function public.respond_join_request(uuid, boolean) from public, anon;
grant execute on function public.respond_join_request(uuid, boolean) to authenticated;

create function public.team_members_after_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.teams set status = status where id = old.team_id and status <> 'closed';
  if auth.uid() is distinct from old.user_id then
    perform public.notify(old.user_id, 'team_removed', 'Removed from team', t.title, '/teams/' || t.id)
    from public.teams t where t.id = old.team_id;
  end if;
  return null;
end $$;
create trigger team_members_after_delete after delete on public.team_members
  for each row execute function public.team_members_after_delete();

-- Suggested teammates: top-ranked current students with matching skills, not already in a team for this event.
create function public.suggest_teammates(p_team_id uuid, p_limit int default 10)
returns table (student_id uuid, full_name text, avatar_url text, branch_code text,
               skills text[], matching_skills int, overall_score numeric)
language plpgsql stable security definer set search_path = '' as $$
declare t public.teams;
begin
  select * into t from public.teams where id = p_team_id;
  if t.owner_id is distinct from auth.uid() then
    raise exception 'Only the team owner can see suggestions' using errcode = '42501';
  end if;
  return query
    select p.id, p.full_name, p.avatar_url, p.branch_code, p.skills,
           (select count(*) from unnest(p.skills) s
             where lower(s) in (select lower(x) from unnest(t.skills_needed) x))::int as m,
           l.overall_score
    from public.profiles p
    left join public.leaderboard_scores l on l.student_id = p.id
    where p.role = 'student' and not p.is_alumni and p.id <> t.owner_id
      and not exists (select 1 from public.team_members tm where tm.team_id = t.id and tm.user_id = p.id)
      and not public.in_team_for_event(p.id, t.event_id, t.custom_event_name, t.id)
      and (cardinality(t.skills_needed) = 0 or exists (
        select 1 from unnest(p.skills) s where lower(s) in (select lower(x) from unnest(t.skills_needed) x)))
    order by m desc, l.overall_score desc nulls last
    limit least(greatest(p_limit, 1), 50);
end $$;
revoke execute on function public.suggest_teammates(uuid, int) from public, anon;
grant execute on function public.suggest_teammates(uuid, int) to authenticated;

-- ===================== mentorship =====================
create function public.mentorship_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.status := 'pending';
  if not exists (select 1 from public.profiles where id = new.alumni_id and is_alumni) then
    raise exception 'Mentorship can only be requested from alumni' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger mentorship_before_insert before insert on public.mentorship_requests
  for each row execute function public.mentorship_before_insert();

create function public.mentorship_after_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.notify(new.alumni_id, 'mentorship_request', 'New mentorship request', new.message, '/alumni');
  return null;
end $$;
create trigger mentorship_after_insert after insert on public.mentorship_requests
  for each row execute function public.mentorship_after_insert();

create function public.respond_mentorship(p_request_id uuid, p_accept boolean)
returns public.mentorship_requests
language plpgsql security definer set search_path = '' as $$
declare r public.mentorship_requests;
begin
  update public.mentorship_requests
     set status = case when p_accept then 'accepted' else 'rejected' end::public.request_status
   where id = p_request_id and alumni_id = auth.uid() and status = 'pending'
  returning * into r;
  if not found then
    raise exception 'No pending request for you with that id' using errcode = 'P0002';
  end if;
  perform public.notify(r.student_id, 'mentorship_' || r.status::text,
                        case when p_accept then 'Mentorship accepted' else 'Mentorship declined' end,
                        null, '/alumni');
  return r;
end $$;
revoke execute on function public.respond_mentorship(uuid, boolean) from public, anon;
grant execute on function public.respond_mentorship(uuid, boolean) to authenticated;

create function public.is_mentorship_party(p_request uuid, p_accepted_only boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.mentorship_requests
                 where id = p_request and auth.uid() in (student_id, alumni_id)
                   and (not p_accepted_only or status = 'accepted'));
$$;

-- ===================== chatbot rate limit (service role only) =====================
-- Returns true if the call is allowed; counts it. Fixed 1-hour window per key.
create function public.chat_rate_limit_hit(p_key text, p_limit int default 20) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  insert into public.chat_usage as u (key, window_start, count) values (p_key, now(), 1)
  on conflict (key) do update set
    count = case when u.window_start < now() - interval '1 hour' then 1 else u.count + 1 end,
    window_start = case when u.window_start < now() - interval '1 hour' then now() else u.window_start end
  returning count into v_count;
  return v_count <= p_limit;
end $$;
revoke execute on function public.chat_rate_limit_hit(text, int) from public, anon, authenticated;

-- ===================== realtime =====================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.notifications, public.team_messages, public.mentorship_messages, public.join_requests;
  end if;
end $$;
