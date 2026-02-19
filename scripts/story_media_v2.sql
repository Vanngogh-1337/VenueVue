-- Story Media V2: Processing states + dimensions
-- Run this in Supabase SQL Editor to add processing pipeline support

ALTER TABLE story_media ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'READY';
ALTER TABLE story_media ADD COLUMN IF NOT EXISTS error_reason TEXT;
ALTER TABLE story_media ADD COLUMN IF NOT EXISTS width INTEGER;
ALTER TABLE story_media ADD COLUMN IF NOT EXISTS height INTEGER;

CREATE INDEX IF NOT EXISTS idx_story_media_status ON story_media(status);

-- Update the active_story_media view to exclude rejected stories
CREATE OR REPLACE VIEW active_story_media AS
SELECT * FROM story_media WHERE expires_at > now() AND status != 'REJECTED';
