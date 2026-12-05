-- Storage buckets and policies. Object paths: <bucket>/<user_id>/<file> for avatars and certificates.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars',      'avatars',      true,  2097152,  array['image/jpeg','image/png','image/webp']),
  ('certificates', 'certificates', false, 5242880,  array['application/pdf','image/jpeg','image/png','image/webp']),
  -- shortcut: one bucket limit (50 MB) for images and videos; the 5 MB image cap is checked client-side
  ('feed-media',   'feed-media',   true,  52428800, array['image/jpeg','image/png','image/webp','video/mp4','video/quicktime'])
on conflict (id) do nothing;

create policy "avatars: public read" on storage.objects for select
  using (bucket_id = 'avatars');
create policy "avatars: owner writes" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner updates" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatars: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "certificates: owner or admin reads" on storage.objects for select to authenticated
  using (bucket_id = 'certificates'
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "certificates: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'certificates' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "certificates: owner updates" on storage.objects for update to authenticated
  using (bucket_id = 'certificates' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "certificates: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'certificates' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "feed-media: public read" on storage.objects for select
  using (bucket_id = 'feed-media');
create policy "feed-media: admins write" on storage.objects for insert to authenticated
  with check (bucket_id = 'feed-media' and public.is_admin());
create policy "feed-media: admins update" on storage.objects for update to authenticated
  using (bucket_id = 'feed-media' and public.is_admin());
create policy "feed-media: admins delete" on storage.objects for delete to authenticated
  using (bucket_id = 'feed-media' and public.is_admin());
