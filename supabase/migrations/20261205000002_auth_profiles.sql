-- Auth, roles and profiles: signup parsing, role helpers, column guards, profile view.

-- ---------- role helpers (security definer: used inside RLS without recursion) ----------
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role in ('admin','super_admin'));
$$;

create function public.is_super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'super_admin');
$$;

-- current (non-alumni) student: may submit achievements, build teams, request mentorship
create function public.is_active_student() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'student' and not is_alumni);
$$;

-- Academic year starts 1 August (IST). 3BR25AI134 in Dec 2026 -> 2.
create function public.academic_year(p_join_year int) returns int
language sql stable set search_path = '' as $$
  select (extract(year from now() at time zone 'Asia/Kolkata')::int - p_join_year)
       + case when extract(month from now() at time zone 'Asia/Kolkata') >= 8 then 1 else 0 end;
$$;

-- ---------- internal helpers (not callable by clients) ----------
create function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, body, link)
  values (p_user, p_type, p_title, p_body, p_link);
$$;

create function public.log_admin_activity(p_action text, p_target_type text, p_target_id uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.admin_activity (admin_id, action, target_type, target_id)
  select auth.uid(), p_action, p_target_type, p_target_id where auth.uid() is not null;
$$;

revoke execute on function public.notify(uuid,text,text,text,text) from public, anon, authenticated;
revoke execute on function public.log_admin_activity(text,text,uuid) from public, anon, authenticated;

-- ---------- college email parsing (single source of truth; app calls it for the signup preview) ----------
create function public.parse_college_email(p_email text)
returns table (usn text, branch_code text, branch_name text, join_year int,
               graduation_year int, current_year int)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_domain text;
  v_usn    text := upper(split_part(btrim(p_email), '@', 1));
  v_branch text;
  v_join   int;
begin
  select value into v_domain from public.app_settings where key = 'college_email_domain';
  if lower(split_part(btrim(p_email), '@', 2)) is distinct from lower(v_domain) then
    raise exception 'Only @% college email addresses are allowed', v_domain using errcode = '22023';
  end if;
  if v_usn !~ '^[1-4][A-Z]{2}[0-9]{2}[A-Z]{2}[0-9]{3}$' then
    raise exception 'Email prefix % is not a valid USN', v_usn using errcode = '22023';
  end if;
  v_join := 2000 + substr(v_usn, 4, 2)::int;
  v_branch := substr(v_usn, 6, 2);
  if not exists (select 1 from public.branch_codes b where b.code = v_branch) then
    v_branch := 'OT';
  end if;
  return query
    select v_usn, v_branch, b.name, v_join, v_join + 4, public.academic_year(v_join)
    from public.branch_codes b where b.code = v_branch;
end $$;

-- ---------- signup trigger on auth.users ----------
-- Admin roles come only from app_metadata, which only the service role can set (create-admin function).
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_role public.user_role := coalesce(new.raw_app_meta_data->>'role', 'student')::public.user_role;
  v_name text := coalesce(btrim(new.raw_user_meta_data->>'full_name'), '');
  p record;
begin
  if v_role <> 'student' then
    insert into public.profiles (id, role, full_name, college_email)
    values (new.id, v_role, v_name, lower(new.email));
    return new;
  end if;

  select * into p from public.parse_college_email(new.email);
  if exists (select 1 from public.profiles where usn = p.usn) then
    raise exception 'USN % is already registered', p.usn using errcode = '23505';
  end if;
  insert into public.profiles (id, role, full_name, usn, college_email, branch_code, join_year, graduation_year)
  values (new.id, 'student', v_name, p.usn, lower(new.email), p.branch_code, p.join_year, p.graduation_year);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- column guard on profiles ----------
-- RLS decides WHO may update a row; this decides WHICH columns. auth.uid() is null for service role / cron.
create function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.profile_complete := btrim(new.full_name) <> '';
  if tg_op = 'INSERT' or auth.uid() is null then
    return new;
  end if;

  if new.id is distinct from old.id or new.usn is distinct from old.usn
     or new.college_email is distinct from old.college_email or new.created_at is distinct from old.created_at then
    raise exception 'id, usn, college_email and created_at cannot be changed' using errcode = '42501';
  end if;
  if new.role is distinct from old.role and not public.is_super_admin() then
    raise exception 'Only the super admin can change roles' using errcode = '42501';
  end if;

  if public.is_admin() then
    if new.is_alumni is distinct from old.is_alumni then
      new.alumni_locked := true;  -- manual override: yearly cron skips this student
      perform public.log_admin_activity(
        case when new.is_alumni then 'marked_alumni' else 'unmarked_alumni' end, 'profile', new.id);
    end if;
  elsif new.branch_code is distinct from old.branch_code or new.join_year is distinct from old.join_year
     or new.graduation_year is distinct from old.graduation_year or new.is_alumni is distinct from old.is_alumni
     or new.alumni_locked is distinct from old.alumni_locked then
    raise exception 'Only admins can change branch, years or alumni status' using errcode = '42501';
  end if;
  return new;
end $$;

create trigger profiles_guard
  before insert or update on public.profiles
  for each row execute function public.profiles_guard();

-- ---------- public profile view ----------
create view public.profiles_view with (security_invoker = true) as
select p.id, p.role, p.full_name, p.usn, p.college_email, p.branch_code, b.name as branch_name,
       p.join_year, p.graduation_year,
       case when p.role = 'student' then public.academic_year(p.join_year) end as current_year,
       p.is_alumni, p.alumni_locked, p.avatar_url, p.bio, p.skills, p.github_url, p.linkedin_url,
       p.current_job, p.current_company, p.profile_complete, p.created_at
from public.profiles p
left join public.branch_codes b on b.code = p.branch_code;

-- ---------- yearly alumni rollover (called by pg_cron on 1 August IST) ----------
create function public.run_alumni_rollover() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  update public.profiles set is_alumni = true
  where role = 'student' and not is_alumni and not alumni_locked
    and graduation_year <= extract(year from now() at time zone 'Asia/Kolkata');
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.run_alumni_rollover() from public, anon, authenticated;
