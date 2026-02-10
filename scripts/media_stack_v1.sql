-- Media Stack V1 - Supabase tables for VenueVue media pipeline
-- Run this in Supabase SQL Editor

-- Enable storage extension if not present (usually already enabled)
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS profile_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('image', 'video')),
  storage_provider TEXT NOT NULL DEFAULT 'supabase',
  object_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  poster_object_path TEXT,
  poster_url TEXT,
  duration_s INTEGER,
  width INTEGER,
  height INTEGER,
  bytes INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS story_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('image', 'video')),
  storage_provider TEXT NOT NULL DEFAULT 'supabase',
  object_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  poster_object_path TEXT,
  poster_url TEXT,
  duration_s INTEGER,
  bytes INTEGER,
  caption TEXT,
  venue_tag TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_profile_media_user ON profile_media(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_story_media_user ON story_media(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_story_media_expires ON story_media(expires_at);

-- Active stories view
CREATE OR REPLACE VIEW active_story_media AS
SELECT * FROM story_media WHERE expires_at > now();
