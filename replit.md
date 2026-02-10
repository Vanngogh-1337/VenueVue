# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform that connects users at physical locations through check-ins, status sharing, and nearby interactions. It simulates beacon-based presence using manual check-ins with auto-expiry. The project aims to be a leading platform for real-time social interaction in physical spaces, enhancing local discovery and community engagement within event venues, hospitality, and social networking sectors.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue adopts a mobile-first design with a premium dark theme inspired by modern social platforms like Instagram and Tinder, featuring a fixed bottom navigation and sticky gradient headers with glassmorphism. UI elements utilize PS5 Activity Cards design language, including neon glow effects and story pulse animations.

Key features and architectural decisions include:
-   **Authentication & User Management**: Session-based authentication, customizable profiles, and privacy controls.
-   **Venue Interaction**: Manual and QR-based check-ins with status messages and social tags, supporting various "modes" (e.g., Party, Chill).
-   **Real-time Social Features**: Guest feeds, reactions (Wave, Like, Say Hi), in-venue messaging, and a "Profile Boost" feature.
-   **Advanced Social Dynamics**: Mutual matching dating mode, follow system, "Recently Met" tracking, and permission-based messaging.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" and a photo gallery with upload capabilities.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation functionalities.
-   **Mapping**: Interactive map displaying venues, auto-centering on user location, and address autocomplete.
-   **Admin & Venue Management**: Role-based access control (RBAC) with dedicated dashboards for admin and venue owners, offering analytics and operational modules.
-   **Monetization**: Integrated payments for boosts, story packs, and venue subscriptions.
-   **Venue Operations Management**: Complete 9-module control center at /venue-ops with RBAC. Includes Overview, Reservations, Seating, Orders, Requests, Events, Team, Settings, and Media modules. 7 database tables with "ops_" prefix for operational data.
-   **Diagnostic Validation System**: 55 requirements checklist, test data seeding, dev-only test helper endpoints, and validator UI with export bundle generator at /admin/validator.
-   **System Design Choices**: Server-side pagination, filtering, and sorting for scalable APIs. Whitespace sanitization for input fields. Consistent application of PS5 Activity Cards design system and centralized CSS design tokens for styling. A modular camera system with filters and adjustments is integrated for story creation. Admin settings are comprehensive, covering notifications, security, data management, and general platform configurations.
-   **Glass Tablet OS v3.0 (Unified)**: Comprehensive glass morphism theme applied across ALL pages. Master flag: `enableGlassTabletV3` in `client/src/lib/featureFlags.ts` (supersedes older flags). Core file: `client/src/styles/glass-v3.css`. GOLDEN reference styling: `background: hsla(225,20%,10%,0.54)`, `backdropFilter: blur(18px) saturate(1.4)`, `border: 1px solid hsla(187,92%,49%,0.15)`. Glass primitives: `.vv-glass-v3` (core), `.vv-glass-card` (cards), `.vv-glass-pill` (search bars/inputs), `.vv-neon-bubble` (buttons/chips), `.vv-trim-frame` (neon border wrapper), `.vv-glass-nav` (navigation), `.vv-glass-sheet` (modals), `.vv-activity-card` (story/feed cards). Global contracts: `.vv-page-root` (page wrapper), `.vv-page-content`, `.vv-sheen-layer`, `.vv-rgb-rotate`, blur-budget-manager. Neon tokens: `--neon-cyan`, `--neon-magenta`, `--neon-purple`. Pages fully themed: auth (home.tsx), inbox, chat, stories, following, map, venues, venue-dashboard, check-in, user-profile, matches, recently-met, search, settings, all 10 admin subpages. Debug modes: `?uiAudit=1`, `?freezeAnimations=1`, `?disableGlassV3=1`. Accessibility: `prefers-reduced-motion` support, backdrop-filter fallback.
-   **Beacon Broadcast System**: Cross-component beacon state management using Zustand with server-side persistence. User schema fields: `beaconEnabled` (boolean), `beaconMode` ('dating'|'business'|'academic'|'social'), `latitude`/`longitude` (varchar), `lastSeenAt` (timestamp). API endpoint: PUT /api/user/beacon. State syncs to server on toggle and initializes from user profile via useAuth hook. Controls accessible from UserMenuPopover (Settings) and venue-ops MVU console with two-way sync. Store: `client/src/lib/beaconStore.ts`. Beacon status indicators display on mini profile cards (user-card.tsx) showing mode badge when enabled.
-   **Beaconing V1 Discovery**: Core discovery + presence feature. Feature flag: `enableBeaconingV1` in featureFlags.ts (default ON in dev). Components: `InYourView` (candidate grid above Trending Now on venues page), `BeaconMiniProfile` (mode-specific overlay with Like/Pass/Wave/Connect actions), `BeaconDebugOverlay` (debug panel via `?uiAudit=1`). DB table: `beacon_likes` (fromUserId, toUserId, mode, action). API endpoints: GET /api/beacon/discover (Haversine distance filtering, staleness TTL 15min, blocked user exclusion, seed-based jitter), POST /api/beacon/like (Zod validated, mutual match detection for dating), PUT /api/beacon/location (Zod validated lat/lng bounds), GET /api/beacon/matches. Storage: `getBeaconCandidates`, `createBeaconLike`, `getBeaconLike`, `getBeaconLikesByUser`, `updateUserLocation`. Constants: MAX_RADIUS_METERS: 2400, DEFAULT_RADIUS_METERS: 1600, STALENESS_TTL_MINUTES: 15, MAX_VIDEO_SECONDS: 60. Presence states: checked_in, out_and_about, off_grid. Dating mode requires checked_in or out_and_about presence; mutual like creates match enabling messaging (server-side gated via isDatingMatch). Mode-specific mini-profile content: Dating (interests/travel/Like/Pass), Business (role/skills/Connect/Message), Social (vibes/languages/Wave/SayHi/AddFriend), Academic (field/languages/Connect/Message).
-   **Match Engine V1**: Feature flag: `enableMatchEngineV1` in featureFlags.ts (default ON in dev). Like→Match→Message unlock pipeline for all beacon modes. DB tables: `matches` (with mode column: dating|business|social|academic), `match_threads` (matchId, userA, userB, mode, lastMessageAt). API: POST /api/beacon/like (all-mode mutual matching + thread creation + notifications), GET /api/match-threads (enriched thread list), GET /api/match-check/:userId (cross-mode match check), PUT /api/notifications/mark-all-read. DatingIn settings: user fields `datingAgeMin`, `datingAgeMax`, `datingDistanceStrict` applied in discovery filtering. BeaconMiniProfile gating: Dating=Like/Pass, non-dating=Connect/Pass; Message button only after mutual match. Inbox Matchbox tab: filter type "matchbox" showing matched threads with mode badges (dating=pink, business=blue, social=green, academic=purple). Debug overlay shows match/thread counts via ?uiAudit=1.
-   **Inbox Message Requests**: Inbox page (/inbox) has five filter tabs: All, Unread, Requests, Sent, Matchbox. The Sent tab shows outgoing message requests with status (Pending, Accepted, Declined). The Matchbox tab shows match-linked threads with mode badges. API endpoint: GET /api/message-requests/sent. Storage method: getSentMessageRequests(userId).
-   **UI Contract Validator V5**: Extended validation system at /admin/validator with 5 validation layers. V1: DOM Order Lock, V2: Computed Style Lock, V3: Coverage Check, V4: Glass Tablet OS Phase Checks, V5: Theme Validator. V5 checks: CHK-TENT-01 (gray tent detector - scans fixed/absolute elements for opaque overlays), CHK-TENT-02 (surface parity - compares glass surfaces to golden reference), CHK-TENT-03 (trim presence - ensures vv-trim-frame exists), CHK-INPUT-01 (input glass - validates search bars use glass pill styling), CHK-CLIP-01 (clipping check - detects overflow:hidden clipping trim glow). Theme Debug Panel shows active feature flags, theme token snapshots, and run-all-checks button.
-   **Media Stack V1**: Feature flag: `enableMediaStackV1` in featureFlags.ts (default ON in dev). Storage abstraction: `MediaStorageProvider` interface with `SupabaseStorageProvider` (active) and `GCSStorageProvider` (stub). Key files: `server/mediaStorage.ts` (provider factory + SQL migration), `server/uploads.ts` (mediaUpload for video+image, 60MB max). Supabase tables: `profile_media`, `story_media` (with 24h expiry), `active_story_media` view. SQL migration: `scripts/media_stack_v1.sql` (must be run in Supabase SQL Editor). API endpoints: POST /api/media/upload/story (60s video limit), POST /api/media/upload/profile (120s video limit), GET /api/media/stories, GET /api/media/profile/:userId, DELETE /api/media/:type/:id, GET /api/media/status. Client modules: `client/src/lib/mediaUtils.ts` (validation, poster gen, compression), `client/src/lib/mediaService.ts` (upload service). Components: `story-player.tsx` (IG-style viewer: hold-to-pause, segmented progress, tap nav, buffering detection, video timer, freezeAnimations support), `photo-editor.tsx` (crop, rotate, brightness/contrast/saturation, 8 filter presets). Story modal supports video uploads + photo editor when flag ON. Env vars: MEDIA_STORAGE_PROVIDER (default 'supabase'), MEDIA_BUCKET (default 'venuevue-media'). Debug: Media Stack V1 section in beacon debug overlay showing provider/availability/tables status.
-   **AI Ranking V1** (in progress): Feature flag: `enableAIRankingV1` in featureFlags.ts (default ON in dev). Requires OPENAI_API_KEY for embedding generation. Server-side ranking endpoints planned for matchmaking and venue recommendations using pgvector in Supabase.

## Project Structure
-   `/packages/shared` - Shared TypeScript types, Zod schemas, API client, and constants for cross-platform code reuse
-   `/apps/mobile` - React Native/Expo mobile app scaffold with matching design tokens
-   `/docs/api-contract.md` - Comprehensive API documentation covering 100+ endpoints
-   `/docs/vision-requirements.json` - 55 requirements for diagnostic validation
-   `/scripts/seed-test-data.ts` - Test data seeding script

## Test Credentials
-   Admin: timmy / 13qeadzc@#WESDXC
-   Demo users: demo_user, demo_owner, demo_staff, demo_admin (password: "password")

## External Dependencies
-   **Frontend Framework**: React
-   **Styling**: Tailwind CSS, shadcn/ui components
-   **Mapping**: Google Maps via @react-google-maps/api
-   **Backend**: Node.js, Express
-   **State Management**: TanStack Query
-   **Routing**: Wouter
-   **Database**: PostgreSQL with Drizzle ORM
-   **Payments**: Stripe
-   **Image Upload**: Multer
-   **Presence Backend**: Supabase (@supabase/supabase-js) for real-time presence_sessions table

## Presence Backend V1 (Supabase-Backed)
Feature flag: `enablePresenceBackendV1` in featureFlags.ts (default ON in dev). When ON, uses Supabase `presence_sessions` table for real-time beaconing instead of the legacy PG-only discovery.

Key files:
- `server/supabasePresence.ts` - Server-side Supabase client with upsert, nearby query, Haversine distance, table check
- `shared/presenceNormalize.ts` - Shared normalization: `normalizeBeaconMode()`, `normalizePresenceState()` (fixes cohort mismatch: 'Dating' → 'dating')
- `client/src/lib/presenceService.ts` - Client-side heartbeat manager (20s interval), geolocation capture, debug state tracking
- `client/src/components/presence-debug-overlay.tsx` - Debug overlay panel (visible with `?uiAudit=1`)

API endpoints (server/routes.ts):
- GET /api/presence/status - Check Supabase connection + table existence
- PUT /api/presence/heartbeat - Upsert presence row (called every 20s by client)
- DELETE /api/presence/heartbeat - Clear presence (on beacon OFF)
- GET /api/presence/nearby?mode=&lat=&lng=&radius= - Query nearby users (same-mode, TTL 5min, Haversine filter)
- GET /api/presence/own - Get own presence row

Supabase table: `presence_sessions` (user_id TEXT PK, beacon_on, mode, presence, venue_id, lat, lng, accuracy_m, boost_active, updated_at)

Constants: VUE_RADIUS_METERS: 60000 (60km), TTL: 30s, heartbeat: 5s, discovery poll: 5s.

beaconStore integration: `initFromUser()` accepts userId, starts heartbeat + location watch when beacon enabled. `toggleBeacon()`, `setMode()`, `setPresence()`, `setVenueId()` all update heartbeat params. InYourView switches data source based on flag.