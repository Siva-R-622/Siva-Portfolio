-- Run this in the Supabase SQL Editor to set up a NEW database.
-- For a database that already has these tables, run supabase-migration.sql instead.

-- Create Projects Table
CREATE TABLE projects (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  tech_stack TEXT[] DEFAULT '{}',
  github_link TEXT,
  live_link TEXT,
  image TEXT,
  featured BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Create Blogs Table
CREATE TABLE blogs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  content TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  excerpt TEXT,
  cover_image TEXT,
  published BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Create Skills Table
CREATE TABLE skills (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL, -- e.g., 'Programming', 'OS', 'Tools', 'Security'
  icon TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Create Contact Messages Table
CREATE TABLE contact_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Create Certifications Table
CREATE TABLE certifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  issuer TEXT NOT NULL,
  color TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Create Settings Table (for global toggles)
CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

-- Tables (created only if missing)
CREATE TABLE IF NOT EXISTS public.events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  date TIMESTAMP WITH TIME ZONE NOT NULL,
  description TEXT NOT NULL,
  location TEXT,
  link TEXT,
  images TEXT[] DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.analytics_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Users allowed to manage the site. Being logged in is not enough.
CREATE TABLE IF NOT EXISTS public.admins (
  user_id UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS published BOOLEAN DEFAULT true;
ALTER TABLE public.certifications ADD COLUMN IF NOT EXISTS file_url TEXT;
ALTER TABLE public.certifications ADD COLUMN IF NOT EXISTS order_index INTEGER DEFAULT 0;

-- True only for a listed admin. If that admin has 2FA set up, the session must
-- also have completed 2FA (aal2), so a password alone is not enough.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = auth.uid())
    AND (
      COALESCE(auth.jwt() ->> 'aal', '') = 'aal2'
      OR NOT EXISTS (
        SELECT 1 FROM auth.mfa_factors f
        WHERE f.user_id = auth.uid() AND f.status = 'verified'
      )
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Remove every existing policy on these tables. Policies add up, so one leftover
-- loose policy would defeat the rules below.
DO $$
DECLARE p RECORD;
BEGIN
  FOR p IN
    SELECT tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN (
      'projects', 'blogs', 'skills', 'contact_messages', 'certifications',
      'settings', 'events', 'analytics_logs', 'admins')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

-- No policies on "admins": it can only be changed from the Supabase dashboard.
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admins FROM anon, authenticated;

-- Admin can manage everything
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'projects', 'blogs', 'skills', 'contact_messages', 'certifications',
    'settings', 'events', 'analytics_logs']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format(
      'CREATE POLICY "Admin can manage %s" ON public.%I FOR ALL TO authenticated
       USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()))', t, t);
  END LOOP;
END $$;

-- Visitors can read public content
GRANT SELECT ON public.projects, public.blogs, public.skills, public.certifications,
  public.events, public.settings TO anon;
CREATE POLICY "Public can view published projects" ON public.projects FOR SELECT USING (published = true);
CREATE POLICY "Public can view published blogs" ON public.blogs FOR SELECT USING (published = true);
CREATE POLICY "Public can view skills" ON public.skills FOR SELECT USING (true);
CREATE POLICY "Public can view certifications" ON public.certifications FOR SELECT USING (true);
CREATE POLICY "Public can view events" ON public.events FOR SELECT USING (true);
CREATE POLICY "Public can view settings" ON public.settings FOR SELECT USING (true);

-- Visitors can send messages and log resume downloads, but not read them
GRANT INSERT ON public.contact_messages, public.analytics_logs TO anon;
CREATE POLICY "Public can insert contact messages" ON public.contact_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "Public can log resume downloads" ON public.analytics_logs
  FOR INSERT WITH CHECK (event_type = 'resume_download');

-- --------------------------------------------------------
-- STORAGE (required for uploads)
-- --------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('uploads', 'uploads', true)
ON CONFLICT (id) DO NOTHING;

-- Replace every policy that mentions the uploads bucket
DO $$
DECLARE p RECORD;
BEGIN
  FOR p IN
    SELECT policyname, COALESCE(qual, '') || COALESCE(with_check, '') AS rule
    FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
  LOOP
    IF p.rule LIKE '%uploads%' THEN
      EXECUTE format('DROP POLICY %I ON storage.objects', p.policyname);
    ELSE
      RAISE NOTICE 'Storage policy "%" was left in place. Check that it does not allow uploads.', p.policyname;
    END IF;
  END LOOP;
END $$;

CREATE POLICY "Public can view uploads" ON storage.objects
  FOR SELECT USING (bucket_id = 'uploads');
CREATE POLICY "Admin can manage uploads" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'uploads' AND (SELECT public.is_admin()))
  WITH CHECK (bucket_id = 'uploads' AND (SELECT public.is_admin()));

-- Insert Initial Seed Data
INSERT INTO skills (name, category, icon) VALUES
('Python', 'Programming', 'SiPython'),
('Bash', 'Programming', 'SiGnubash'),
('JavaScript', 'Programming', 'SiJavascript'),
('C++', 'Programming', 'SiCplusplus'),
('Linux (Kali/Parrot)', 'OS', 'SiKali'),
('Windows Server', 'OS', 'SiWindows'),
('Burp Suite', 'Tools', 'SiKalilinux'),
('Nmap', 'Tools', 'SiKalilinux'),
('Wireshark', 'Tools', 'SiWireshark'),
('Metasploit', 'Tools', 'SiKalilinux'),
('Vulnerability Assessment', 'Security', 'SiShield'),
('Network Security', 'Security', 'SiSecurity');

INSERT INTO projects (title, description, tech_stack, github_link, featured) VALUES
('Signature Verification using Siamese Networks', 'A deep learning project implementing a Siamese Neural Network to verify the authenticity of signatures. Built to prevent forgery in financial and legal documents.', ARRAY['Python', 'TensorFlow', 'Keras', 'OpenCV', 'Jupyter'], 'https://github.com/Siva-R-622/Offline-Signature-Verification', true);

INSERT INTO blogs (title, slug, content, tags, excerpt) VALUES
('Getting Started with TryHackMe', 'getting-started-thm', 'TryHackMe is a great platform for beginners. In this post, I will walk you through setting up your VPN connection and solving your first room...', ARRAY['CTF', 'Writeup'], 'A quick guide to starting your cybersecurity journey with TryHackMe.');

-- --------------------------------------------------------
-- ADMIN USER
-- --------------------------------------------------------
-- Never put a password in this file.
-- 1. Create your user in Supabase: Authentication -> Users -> Add user.
-- 2. Run this on its own, with your email:
--
-- INSERT INTO public.admins (user_id)
-- SELECT id FROM auth.users WHERE email = 'YOUR_ADMIN_EMAIL';
