
# 🎶 Mehfil — A Home for Timeless Melodies

**Mehfil** is a public listening room dedicated to the timeless beauty of **Ghazals, Qawwali, and Sufi music**.

Inspired by the warmth of traditional Urdu mehfils, the platform brings an old-world musical experience into a modern digital space.

Visitors can explore and listen to music without creating an account. The platform also features a private admin dashboard where the site owner can manage the music library.

> *Jahaan har dhun ek naya rang laaye...*

---

## ✨ Features

### 🎧 Public Music Experience
- Browse and listen to Ghazals and Qawwali without registration.
- Simple and distraction-free listening experience.
- Organized music collection for easy discovery.
- Audio playback directly from Supabase Storage.
- Responsive interface for desktop and mobile devices.

### 🎼 Music Library Management
- Dedicated `/admin` dashboard for the site owner.
- Secure owner authentication through Supabase Auth.
- Upload new audio tracks.
- Remove existing tracks from the collection.
- Store audio files in Supabase Storage.
- Manage track information through PostgreSQL.

### 🎨 Design Philosophy
- Inspired by traditional Urdu mehfils and vintage musical culture.
- Warm, atmospheric visual identity.
- Minimal interface focused on music and listening.
- Designed to bring nostalgia and simplicity together.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| TanStack Start | Full-stack React framework |
| React | Frontend UI |
| Vite | Development and build tooling |
| Supabase Auth | Admin authentication |
| Supabase PostgreSQL | Music library and application data |
| Supabase Storage | Audio file storage |
| Vercel | Deployment and hosting |

---

## 🏗️ Application Architecture

The application has two primary experiences:

**1. Public Interface**
- Accessible to everyone without authentication.
- Fetches published music metadata from Supabase.
- Streams audio from the public `mehfil-audio` storage bucket.

**2. Admin Interface**
- Accessible through `/admin`.
- Requires an authenticated and authorized owner account.
- Supports audio uploads and removal.
- Uses Supabase security policies to protect administrative operations.

### Application Flow

```text
                  MEHFIL
                     |
          +----------+----------+
          |                     |
      Public Site           Admin Panel
          |                     |
     Browse Music          Owner Login
          |                     |
     Select Track         Verify Admin
          |                     |
     Play Audio           Manage Library
          |                     |
          |              Upload / Remove
          |                     |
          +----------+----------+
                     |
                  SUPABASE
                     |
          +----------+----------+
          |                     |
       PostgreSQL           Storage
      Music Metadata       Audio Files
```

---

## 📁 Project Structure

```text
mehfil/
│
├── public/
│   └── assets/
│
├── src/
│   ├── components/
│   │   ├── player/
│   │   ├── music/
│   │   └── layout/
│   │
│   ├── routes/
│   │   ├── index.tsx
│   │   └── admin/
│   │
│   ├── lib/
│   │   └── supabase.ts
│   │
│   └── styles/
│
├── supabase/
│   └── migrations/
│
├── .env.example
├── package.json
└── README.md
```

*Note: This is a suggested project structure. Actual directories may vary.*

---

## 🚀 Local Development

### 1. Clone the repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd mehfil
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and configure:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Security Note:** Never expose your Supabase service-role key in frontend code or commit real environment files.

### 4. Configure Supabase

1. Create a Supabase project.
2. Apply the SQL migrations from `supabase/migrations/`.
3. Create the owner account through Supabase Auth.
4. Authorize the owner's user ID in `public.site_admins`.
5. Create the public Storage bucket named `mehfil-audio`.
6. Configure the appropriate Storage and database Row Level Security (RLS) policies.

### 5. Start the development server

```bash
npm.cmd run dev
```

Open the local development URL displayed in your terminal.

---

## 🌐 Build & Deployment

### Production build

```bash
npm.cmd run build
```

### Deploy to Vercel

```bash
npx vercel --prod
```

Configure the same public Supabase environment variables in your Vercel project.

### Deployment Checklist

- [ ] Supabase project configured.
- [ ] Database migrations applied.
- [ ] Owner account authorized.
- [ ] Storage bucket created.
- [ ] RLS policies configured and tested.
- [ ] Vercel environment variables configured.
- [ ] Production deployment verified.

---

## 🔐 Security & Access

- Public visitors do not need an account to listen.
- Only authorized administrators can access music management operations.
- Administrative access is controlled through Supabase Auth and `public.site_admins`.
- Database and Storage permissions should be enforced through RLS policies.
- The Supabase service-role key must remain server-side and must never be exposed to the browser.
- Upload only audio that you own or are authorized to host and stream.

---

## 🎼 The Philosophy

Mehfil isn't intended to be just another music streaming website.

It is a small digital space for people who appreciate meaningful lyrics, timeless compositions, soulful voices, and the beauty of Urdu poetry.

A place to pause, listen, and reconnect with music.

**Welcome to Mehfil.**

*Har dhun ka apna rang.*
