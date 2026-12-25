# 🛡️ Siva R – Cybersecurity Portfolio

A premium frontend-only cybersecurity portfolio web application with a dark hacker theme, interactive terminal, admin panel, and blog system. Data is powered by **Supabase**.

## 🚀 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React (Vite) + TailwindCSS + Framer Motion |
| Backend | Supabase (PostgreSQL & Auth) |
| Hosting | Vercel |

## 📦 Setup

### Prerequisites
- **Node.js** 18+ installed
- A **Supabase** project

### 1. Clone & Install

```bash
npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env` in the project root and fill in your values. Never commit `.env`.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_GITHUB_USERNAME=your_github_username
```

### 3. Setup Database (Supabase)

1. Go to your Supabase Dashboard -> **SQL Editor**.
2. Copy and run the contents of `supabase.sql` located in the root directory.
3. This creates all tables, access policies, the `uploads` storage bucket and seed data.

Already have a database from an older version? Run `supabase-migration.sql` instead, after putting your admin email in it.

### 4. Admin Auth Setup

1. Go to Supabase -> **Authentication** -> **Users**.
2. Add a new user with your email and a secure password. 
3. Add that user to the `admins` table with the query at the end of `supabase.sql`. (`supabase-migration.sql` does this for you.)
4. Under the sign-up settings in **Authentication**, turn off new user sign-ups.
5. You will use these credentials to log into the Admin Dashboard (`https://admin.sivaramachandran.com`).

### 5. Run Development

```bash
npm run dev
```

Visit **http://localhost:5173**, or **http://admin.localhost:5173** for the admin panel.

## 🌐 Deployment (Vercel)

1. Link your GitHub repository to Vercel.
2. Set the **Framework Preset** to `Vite`.
3. Leave the **Root Directory** as the repository root.
4. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_GITHUB_USERNAME` to the Vercel Environment Variables.
5. Under **Settings → Domains**, add both `www.sivaramachandran.com` and `admin.sivaramachandran.com` to this project. The app shows the admin panel on any hostname that starts with `admin.`.
6. Deploy!

## 📂 Project Structure

```
Siva-portfolio/
├── client/                # React frontend
│   ├── src/
│   │   ├── components/    # Navbar, Footer, Terminal, etc.
│   │   ├── sections/      # Hero, About, Skills, Projects, etc.
│   │   ├── pages/         # Home, BlogPost, Admin
│   │   ├── admin/         # Admin CRUD pages
│   │   └── utils/         # Supabase client, API abstractions
├── api/                   # Vercel functions (Supabase proxy, header analyzer, daily keep-alive)
├── supabase.sql           # Setup script for a new database
├── supabase-migration.sql # Update script for an existing database
├── vercel.json            # Rewrites and security headers
└── README.md
```

## ✨ Features

- 🖥️ **Interactive Terminal** — Simulated CLI with typing animation
- 🎨 **Dark Hacker Theme** — Neon green/blue glassmorphism UI
- 📝 **Blog System** — Markdown support with syntax highlighting
- 🔐 **Admin Panel** — Full CRUD for projects, blogs, skills via Supabase RLS
- 🐙 **GitHub Integration** — Auto-fetch repos directly from the GitHub API
- 📱 **Fully Responsive** — Mobile-first design
- ⚡ **Framer Motion** — Smooth animations everywhere
- 🔍 **SEO Optimized** — Meta tags and semantic HTML
