# VenueVue — Supabase Setup Guide

**Date:** February 24, 2026  
**Version:** 1.0

## Required: Add place_id Column to presence_sessions

The `presence_sessions` table in Supabase needs a `place_id` column for efficient shadow venue presence matching. Without it, the server falls back to geo-based matching and logs this warning on every startup:

```
[Presence] place_id column not found in presence_sessions, using fallback
```

### Steps

1. Open your Supabase Dashboard → SQL Editor
2. Run the following SQL:

```sql
ALTER TABLE presence_sessions ADD COLUMN IF NOT EXISTS place_id text;
```

3. Restart the VenueVue server
4. Verify the startup warning no longer appears

### What This Enables

- Direct `placeId` matching for shadow venues (Google Places that aren't yet in the VenueVue database)
- Eliminates geo-distance fallback for venue presence
- Improves "People Here" accuracy for shadow venues
