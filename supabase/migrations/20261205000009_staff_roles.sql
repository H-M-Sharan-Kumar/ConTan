-- Staff allowlist: lets the HOD (and admins) be created from the dashboard / invite email.
-- Staff emails are not USNs, so without a pre-assigned role the signup trigger would reject them.
-- Service role / SQL editor only (RLS on, no policies).
create table public.staff_roles (
  email      text primary key check (email = lower(email)),
  role       public.user_role not null check (role <> 'student'),
  created_at timestamptz not null default now()
);
alter table public.staff_roles enable row level security;
revoke all on public.staff_roles from anon, authenticated;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_role public.user_role := coalesce(
    new.raw_app_meta_data->>'role',
    (select s.role::text from public.staff_roles s where s.email = lower(new.email)),
    'student')::public.user_role;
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
revoke execute on function public.handle_new_user() from public, anon, authenticated;
