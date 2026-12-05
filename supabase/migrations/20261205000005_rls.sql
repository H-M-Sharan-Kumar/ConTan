-- Row Level Security for every table. Column-level rules live in the guard triggers.

alter table public.app_settings        enable row level security;
alter table public.branch_codes        enable row level security;
alter table public.profiles            enable row level security;
alter table public.achievements        enable row level security;
alter table public.feed_posts          enable row level security;
alter table public.post_tags           enable row level security;
alter table public.post_likes          enable row level security;
alter table public.events              enable row level security;
alter table public.event_interests     enable row level security;
alter table public.teams               enable row level security;
alter table public.team_members        enable row level security;
alter table public.join_requests       enable row level security;
alter table public.team_messages       enable row level security;
alter table public.mentorship_requests enable row level security;
alter table public.mentorship_messages enable row level security;
alter table public.notifications       enable row level security;
alter table public.admin_activity      enable row level security;
alter table public.chat_usage          enable row level security;  -- no policies: service role only

-- settings / lookup
create policy "settings: public read"        on public.app_settings for select using (true);
create policy "settings: super admin writes" on public.app_settings for all
  using (public.is_super_admin()) with check (public.is_super_admin());
create policy "branches: public read"        on public.branch_codes for select using (true);
create policy "branches: admin writes"       on public.branch_codes for all
  using (public.is_admin()) with check (public.is_admin());

-- profiles (inserted only by the signup trigger)
create policy "profiles: public read"  on public.profiles for select using (true);
create policy "profiles: self or admin update" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- achievements
create policy "achievements: read verified, own, or admin" on public.achievements for select
  using (status = 'verified' or student_id = auth.uid() or public.is_admin());
create policy "achievements: student inserts own / admin adds" on public.achievements for insert to authenticated
  with check ((student_id = auth.uid() and public.is_active_student()) or public.is_admin());
create policy "achievements: student edits own pending/rejected" on public.achievements for update to authenticated
  using (student_id = auth.uid() and status in ('pending','rejected'))
  with check (student_id = auth.uid());
create policy "achievements: admin reviews" on public.achievements for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- feed
create policy "posts: public read"   on public.feed_posts for select using (true);
create policy "posts: admins create" on public.feed_posts for insert to authenticated
  with check (public.is_admin() and author_id = auth.uid());
create policy "posts: author or HOD update" on public.feed_posts for update to authenticated
  using ((author_id = auth.uid() and public.is_admin()) or public.is_super_admin())
  with check ((author_id = auth.uid() and public.is_admin()) or public.is_super_admin());
create policy "posts: author or HOD delete" on public.feed_posts for delete to authenticated
  using ((author_id = auth.uid() and public.is_admin()) or public.is_super_admin());

create policy "tags: public read" on public.post_tags for select using (true);
create policy "tags: post editors manage" on public.post_tags for all to authenticated
  using (exists (select 1 from public.feed_posts p where p.id = post_id
                 and ((p.author_id = auth.uid() and public.is_admin()) or public.is_super_admin())))
  with check (exists (select 1 from public.feed_posts p where p.id = post_id
                 and ((p.author_id = auth.uid() and public.is_admin()) or public.is_super_admin())));

create policy "likes: public read" on public.post_likes for select using (true);
create policy "likes: like as self"   on public.post_likes for insert to authenticated with check (user_id = auth.uid());
create policy "likes: unlike as self" on public.post_likes for delete to authenticated using (user_id = auth.uid());

-- events (agent inserts with the service role, which bypasses RLS)
create policy "events: approved public, all for admins" on public.events for select
  using (status = 'approved' or public.is_admin());
create policy "events: admins manage" on public.events for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "interests: public read" on public.event_interests for select using (true);
create policy "interests: mark as self" on public.event_interests for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from public.events e where e.id = event_id and e.status = 'approved'));
create policy "interests: unmark as self" on public.event_interests for delete to authenticated
  using (user_id = auth.uid());

-- teams
create policy "teams: read non-closed or own" on public.teams for select
  using (status <> 'closed' or public.is_team_member(id));
create policy "teams: students create" on public.teams for insert to authenticated
  with check (owner_id = auth.uid() and public.is_active_student());
create policy "teams: owner updates" on public.teams for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "teams: owner deletes" on public.teams for delete to authenticated
  using (owner_id = auth.uid());

create policy "members: public read" on public.team_members for select using (true);
-- members are added only by triggers/RPC; a member can leave, the owner can remove others
create policy "members: leave or owner removes" on public.team_members for delete to authenticated
  using (not is_owner and (user_id = auth.uid() or public.is_team_owner(team_id)));

create policy "requests: requester or owner reads" on public.join_requests for select to authenticated
  using (user_id = auth.uid() or public.is_team_owner(team_id));
create policy "requests: students request as self" on public.join_requests for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_student());
create policy "requests: withdraw own pending" on public.join_requests for delete to authenticated
  using (user_id = auth.uid() and status = 'pending');

create policy "team chat: members read" on public.team_messages for select to authenticated
  using (public.is_team_member(team_id));
create policy "team chat: members send" on public.team_messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_team_member(team_id));

-- mentorship
create policy "mentorship: parties read" on public.mentorship_requests for select to authenticated
  using (auth.uid() in (student_id, alumni_id));
create policy "mentorship: students request" on public.mentorship_requests for insert to authenticated
  with check (student_id = auth.uid() and public.is_active_student());

create policy "mentor chat: parties read" on public.mentorship_messages for select to authenticated
  using (public.is_mentorship_party(request_id, false));
create policy "mentor chat: parties send when accepted" on public.mentorship_messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_mentorship_party(request_id, true));

-- notifications
create policy "notifications: own read"   on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "notifications: own update" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: own delete" on public.notifications for delete to authenticated using (user_id = auth.uid());

-- admin activity (written by triggers only)
create policy "activity: admins read" on public.admin_activity for select to authenticated using (public.is_admin());
