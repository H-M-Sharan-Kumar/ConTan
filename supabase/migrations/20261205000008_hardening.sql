-- Security advisor fixes.
-- Trigger functions run without EXECUTE privilege; revoking it removes them from the public RPC surface.
revoke execute on function
  public.achievements_after_write(), public.achievements_before_write(), public.events_before_write(),
  public.feed_posts_after_insert(), public.feed_posts_touch(), public.handle_new_user(),
  public.join_requests_after_insert(), public.join_requests_before_insert(), public.mentorship_after_insert(),
  public.mentorship_before_insert(), public.post_tags_after_insert(), public.profiles_guard(),
  public.team_members_after_delete(), public.teams_after_insert(), public.teams_before_write()
from public, anon, authenticated;

-- pg_net belongs in the extensions schema (its functions live in schema "net" either way).
do $$
begin
  if exists (select 1 from pg_extension e join pg_namespace n on n.oid = e.extnamespace
             where e.extname = 'pg_net' and n.nspname = 'public') then
    drop extension pg_net;
    create extension pg_net schema extensions;
  end if;
end $$;
