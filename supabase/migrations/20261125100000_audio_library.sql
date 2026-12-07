create table public.site_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.site_admins enable row level security;

create policy "Admins can read their own access"
  on public.site_admins
  for select
  to authenticated
  using (user_id = (select auth.uid()));

grant select on public.site_admins to authenticated;

create table public.site_audio_tracks (
  id uuid primary key default gen_random_uuid(),
  collection text not null check (collection in ('ghazals', 'qawwali')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  storage_path text not null unique,
  created_at timestamptz not null default now()
);

create index site_audio_tracks_collection_created_idx
  on public.site_audio_tracks (collection, created_at desc);

alter table public.site_audio_tracks enable row level security;

create policy "Anyone can listen to listed tracks"
  on public.site_audio_tracks
  for select
  to anon, authenticated
  using (true);

create policy "Admins can add tracks"
  on public.site_audio_tracks
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.site_admins
      where user_id = (select auth.uid())
    )
  );

create policy "Admins can remove tracks"
  on public.site_audio_tracks
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.site_admins
      where user_id = (select auth.uid())
    )
  );

grant select on public.site_audio_tracks to anon, authenticated;
grant insert, delete on public.site_audio_tracks to authenticated;

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'mehfil-audio',
  'mehfil-audio',
  true,
  52428800,
  array[
    'audio/mpeg',
    'audio/mp4',
    'audio/aac',
    'audio/ogg',
    'audio/wav',
    'audio/x-wav',
    'audio/flac'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Anyone can listen to Mehfil audio"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'mehfil-audio');

create policy "Admins can upload Mehfil audio"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'mehfil-audio'
    and exists (
      select 1
      from public.site_admins
      where user_id = (select auth.uid())
    )
  );

create policy "Admins can delete Mehfil audio"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'mehfil-audio'
    and exists (
      select 1
      from public.site_admins
      where user_id = (select auth.uid())
    )
  );
