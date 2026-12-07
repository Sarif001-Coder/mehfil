# Audio library setup

The listening page streams audio from a public Supabase Storage bucket, so visitors do not need an account. Anyone with a file URL can access an uploaded track; only the Supabase admin account authorized below can upload or remove tracks.

1. In the Supabase Dashboard, open **SQL Editor** and run `migrations/20261125100000_audio_library.sql` once.
2. In **Authentication → Users**, create the owner's email/password account. Do not add a public sign-up form to the website; the upload page only supports sign-in.
3. Copy that account's user ID from the Users page. In SQL Editor, authorize it:

   ```sql
   insert into public.site_admins (user_id)
   values ('<OWNER_AUTH_USER_ID>')
   on conflict (user_id) do nothing;
   ```

4. In Supabase Auth settings, keep email/password sign-in enabled and disable public sign-ups if they are not needed for other project features.
5. Deploy the site with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` configured in Vercel. Then sign in at `/admin` to upload or remove tracks.

MP3 is recommended for broad browser compatibility. The bucket accepts MP3, M4A, AAC, OGG, WAV, and FLAC files up to 50 MB each. If the bucket was set up before the M4A compatibility update, run `migrations/20261125121000_allow_m4a_mime.sql` once in Supabase SQL Editor. Uploading through `/admin` updates the listening page immediately and does not require another deployment.
