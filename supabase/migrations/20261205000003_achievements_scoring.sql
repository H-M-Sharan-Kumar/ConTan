-- Achievements: verification workflow, scoring, leaderboard and branch champion views.
-- Scoring rules live ONLY here (achievement_points + leaderboard_scores). Clients never compute points.

create function public.achievement_points(p_pillar public.pillar, p_result public.result_type, p_level public.event_level)
returns int language sql immutable set search_path = '' as $$
  select case p_pillar
    when 'hackathon' then case p_result when 'first' then 50 when 'second' then 30
                                        when 'third' then 20 when 'participation' then 5 end
    when 'sports' then (case p_result when 'gold' then 10 when 'silver' then 6
                                      when 'bronze' then 4 when 'participation' then 1 end)
                     * (case p_level when 'college' then 1 when 'state' then 2 when 'national' then 3 end)
  end;  -- academic: CGPA is used directly, no points
$$;

-- Students can only create/edit pending records; admins verify/reject or add verified records directly.
create function public.achievements_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_trusted boolean := auth.uid() is null or public.is_admin();
begin
  if not v_trusted then
    if tg_op = 'UPDATE' then
      new.student_id := old.student_id;
    end if;
    if not public.is_active_student() then
      raise exception 'Only current students can submit achievements' using errcode = '42501';
    end if;
    new.status := 'pending';  -- any student edit (incl. resubmit after rejection) goes back to review
  elsif tg_op = 'INSERT' and not exists (
      select 1 from public.profiles where id = new.student_id and role = 'student' and not is_alumni) then
    raise exception 'Achievements can only be added for current students' using errcode = '22023';
  end if;

  if new.status = 'verified' then
    new.points := public.achievement_points(new.pillar, new.result, new.level);
    new.rejection_reason := null;
    if tg_op = 'INSERT' or old.status <> 'verified' then
      new.verified_at := now();
      new.verified_by := auth.uid();
    end if;
  else
    new.points := null;
    new.verified_at := null;
    new.verified_by := null;
    if new.status = 'pending' then new.rejection_reason := null; end if;
  end if;
  return new;
end $$;

create trigger achievements_before_write
  before insert or update on public.achievements
  for each row execute function public.achievements_before_write();

create function public.achievements_after_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;
  if new.status = 'verified' then
    perform public.notify(new.student_id, 'achievement_verified', 'Achievement verified',
                          new.event_name, '/submit');
    perform public.log_admin_activity(
      case when tg_op = 'INSERT' then 'added_achievement' else 'verified_achievement' end,
      'achievement', new.id);
  elsif new.status = 'rejected' then
    perform public.notify(new.student_id, 'achievement_rejected', 'Achievement rejected',
                          new.event_name || ': ' || new.rejection_reason, '/submit');
    perform public.log_admin_activity('rejected_achievement', 'achievement', new.id);
  end if;
  return null;
end $$;

create trigger achievements_after_write
  after insert or update on public.achievements
  for each row execute function public.achievements_after_write();

-- Duplicate warning (same student + event name + date). Returns the existing id, or null.
create function public.find_duplicate_achievement(p_event_name text, p_event_date date,
                                                  p_student_id uuid default auth.uid())
returns uuid language sql stable set search_path = '' as $$
  select id from public.achievements
  where student_id = p_student_id and lower(event_name) = lower(btrim(p_event_name))
    and event_date = p_event_date
  limit 1;
$$;

-- ---------- leaderboard (verified only, current students only) ----------
-- Overall = average of the three pillars, each normalised to 0-100 within the group
-- (CGPA / 10 * 100; points / group max * 100). Ties: more firsts/golds, then most recent achievement.
create view public.leaderboard_scores with (security_invoker = true) as
with base as (
  select p.id as student_id, p.full_name, p.usn, p.avatar_url, p.branch_code,
         case when public.academic_year(p.join_year) <= 2 then 'junior' else 'senior' end as "group",
         (select a2.cgpa from public.achievements a2
           where a2.student_id = p.id and a2.pillar = 'academic' and a2.status = 'verified'
           order by a2.event_date desc, a2.created_at desc limit 1) as academic_cgpa,
         coalesce(sum(a.points) filter (where a.pillar = 'hackathon'), 0)::int as hackathon_points,
         coalesce(sum(a.points) filter (where a.pillar = 'sports'), 0)::int as sports_points,
         count(*) filter (where a.pillar = 'hackathon' and a.result = 'first')::int as hackathon_firsts,
         count(*) filter (where a.pillar = 'sports' and a.result = 'gold')::int as sports_golds,
         max(a.event_date) as latest_achievement_date
  from public.profiles p
  join public.achievements a on a.student_id = p.id and a.status = 'verified'
  where p.role = 'student' and not p.is_alumni
  group by p.id
), scored as (
  select b.*, b.hackathon_firsts + b.sports_golds as first_places,
         round((coalesce(b.academic_cgpa, 0) * 10
                + coalesce(b.hackathon_points * 100.0 / nullif(max(b.hackathon_points) over g, 0), 0)
                + coalesce(b.sports_points * 100.0 / nullif(max(b.sports_points) over g, 0), 0)) / 3, 2)
           as overall_score
  from base b
  window g as (partition by b."group")
)
select s.*,
  case when s.academic_cgpa is not null then row_number() over (partition by s."group"
    order by s.academic_cgpa desc nulls last, s.first_places desc, s.latest_achievement_date desc, s.student_id) end as academic_rank,
  case when s.hackathon_points > 0 then row_number() over (partition by s."group"
    order by s.hackathon_points desc, s.hackathon_firsts desc, s.latest_achievement_date desc, s.student_id) end as hackathon_rank,
  case when s.sports_points > 0 then row_number() over (partition by s."group"
    order by s.sports_points desc, s.sports_golds desc, s.latest_achievement_date desc, s.student_id) end as sports_rank,
  row_number() over (partition by s."group"
    order by s.overall_score desc, s.first_places desc, s.latest_achievement_date desc, s.student_id) as overall_rank
from scored s;

-- Top 3 per branch, pillar and group ('all' | 'junior' | 'senior'); champion = rank 1.
create view public.branch_champions with (security_invoker = true) as
with s as (
  select l.*, g.grp
  from public.leaderboard_scores l
  cross join lateral (values ('all'), (l."group")) as g(grp)
), candidates as (
  select branch_code, 'academic' as pillar, grp, student_id, academic_cgpa as score,
         first_places as tb, latest_achievement_date from s where academic_cgpa is not null
  union all
  select branch_code, 'hackathon', grp, student_id, hackathon_points, hackathon_firsts,
         latest_achievement_date from s where hackathon_points > 0
  union all
  select branch_code, 'sports', grp, student_id, sports_points, sports_golds,
         latest_achievement_date from s where sports_points > 0
  union all
  select branch_code, 'overall', grp, student_id, overall_score, first_places,
         latest_achievement_date from s where overall_score > 0
), ranked as (
  select c.*, row_number() over (partition by c.branch_code, c.pillar, c.grp
    order by c.score desc, c.tb desc, c.latest_achievement_date desc, c.student_id) as rank
  from candidates c
)
select r.branch_code, b.name as branch_name, r.pillar, r.grp as "group", r.rank,
       r.student_id, p.full_name, p.avatar_url, r.score
from ranked r
join public.profiles p on p.id = r.student_id
join public.branch_codes b on b.code = r.branch_code
where r.rank <= 3;

-- Alumni with at least one verified achievement, with their top 3.
create view public.alumni_hall_of_fame with (security_invoker = true) as
select p.id, p.full_name, p.avatar_url, p.branch_code, b.name as branch_name,
       p.graduation_year as batch, p.current_job, p.current_company, p.linkedin_url,
       (select array_agg(distinct a.pillar) from public.achievements a
         where a.student_id = p.id and a.status = 'verified') as pillars,
       (select jsonb_agg(t) from (
          select a.id, a.pillar, a.event_name, a.event_date, a.level, a.result, a.cgpa, a.points
          from public.achievements a
          where a.student_id = p.id and a.status = 'verified'
          order by coalesce(a.points, a.cgpa * 10) desc, a.event_date desc
          limit 3) t) as top_achievements
from public.profiles p
left join public.branch_codes b on b.code = p.branch_code
where p.is_alumni
  and exists (select 1 from public.achievements a where a.student_id = p.id and a.status = 'verified');
