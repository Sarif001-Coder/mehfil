# Mehfil

Mehfil is a public listening room for Ghazals and Qawwali. Visitors can browse
and play tracks without an account. The site owner signs in to `/admin` to
upload or remove audio.

## Stack

- TanStack Start, React, and Vite
- Supabase Auth, Postgres, and Storage
- Vercel deployment

## Local development

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` to the Supabase project URL and public anon key.
   Never use a service-role key in the browser or commit real environment
   files.

3. Apply the SQL migrations in `supabase/migrations/` to the Supabase project.
   Create the owner account in Supabase Auth and authorize its user ID in
   `public.site_admins`.

4. Start the development server:

   ```powershell
   npm.cmd run dev
   ```

## Build and deploy

```powershell
npm.cmd run build
npx vercel --prod
```

Configure the same two public Supabase environment variables in the Vercel
project. Audio uploads are stored in the public `mehfil-audio` bucket; upload
only audio you are authorized to host and stream.
