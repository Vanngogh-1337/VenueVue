# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform aimed at enhancing local discovery and fostering community engagement in physical locations. It allows users to check-in, share statuses, and find nearby connections. The platform seeks to become a leader in real-time social interaction within physical spaces, targeting event venues, hospitality, and social networking sectors.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue employs a mobile-first design leveraging `Glass Tablet OS v3.0`, featuring a dark theme, fixed bottom navigation, glassmorphism, PS5 Activity Card-inspired UI, neon glow effects, and story pulse animations.

Key architectural components and features include:
-   **Authentication & User Management**: Session-based authentication with customizable profiles, privacy controls, and youth safety.
-   **Venue Interaction**: Manual and QR-based check-ins, status messages, social tags, and a Live Vibe Meter.
-   **Real-time Social Features**: Guest feeds, reactions, in-venue messaging, mutual matching, follow systems, and "Recently Met" tracking.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" with video processing and photo galleries.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation capabilities.
-   **Mapping**: Interactive map with venue display, address autocomplete, and Google Places integration.
-   **Admin & Venue Management**: Role-based access control, dashboards, analytics, and moderation tools.
-   **Monetization**: Integrated payments for boosts, story packs, venue subscriptions, and digital gifts.
-   **Beacon Broadcast System**: Cross-component beacon state management for discovery and presence.
-   **Match Engine**: Implements a Like→Match→Message unlock pipeline.
-   **Data Integrity**: Hardened database with unified venue references, SKU product definitions, and user inventory.
-   **Moderation**: Automated content moderation with a pluggable provider system and admin review queue.
-   **Internationalization**: Full support for 20 languages with lazy loading, auto-detection, and RTL support.
-   **Mobile Application**: React Native + Expo scaffold with authenticated API-connected screens.
-   **Graphics Quality Tiers & Remote Flags**: Runtime system for visual effects and app-wide feature toggles stored in PostgreSQL.
-   **CronOps**: Self-healing maintenance system for various subsystems.
-   **Presence Management**: Enhanced `getNearbyPresence` with placeId matching, confidence scoring, adaptive heartbeat, and `sendBeacon` on page close.
-   **Privacy**: Anti-Stalking Privacy with dual-layer guards on profile check-in visibility and default private accounts. COPPA compliance with age verification, minor restrictions, and curfew enforcement.
-   **Messaging**: Conversation-based DM model with request→direct flow, safe reaction enforcement, typing indicators, and read receipt notifications.
-   **Notifications**: Realtime notification router using Supabase Realtime Broadcast and VAPID-based Web Push notifications, supplemented by Firebase Cloud Messaging (FCM).
-   **Media Management**: Upload idempotency, status tracking, poster thumbnail generation, and an abstract MediaProvider. Multi-resolution video transcoding (360p/720p/1080p).
-   **PWA Hardening**: Web app manifest, iOS safe-area CSS variables, and service worker registration.
-   **Observability**: Request logger middleware, in-memory log buffer, and admin metrics dashboard. Sentry integration for error tracking.
-   **Venue Actor System**: "Post as Me / Post as Venue" identity switcher.
-   **Theme Customization**: Premium White+Gold light mode palette.
-   **Username & Email Uniqueness**: Case-insensitive uniqueness with server-side validation and reserved word lists.
-   **HealthGuard Watchdog**: Independent compliance monitor for hard metrics and auto-recovery.
-   **Table Assignment System**: Venue-ops feature for assigning checked-in guests to tables.
-   **Menu Management**: AI-powered menu import from PDF/TXT/CSV files using OpenAI GPT-5, with full CRUD editing.
-   **Google Calendar Integration**: Per-user OAuth flow for venue owners to connect and sync events with their Google Calendar.
-   **Follow Bubble Consolidation**: Unified followers/following glass card with sub-tabs and user preview.
-   **Pro Badge Slots**: Stripe-based professional badge slot purchase and binding.
-   **Store SKU Product Map**: Canonical mapping for store items with self-heal reconciliation.
-   **Gift Transactions Logging**: All gift sends are logged for tracking.
-   **Map List View**: Toggle between map and list view for venues, grouped by city.
-   **Store Self-Heal CronOps**: Regularly reconciles SKU/product orphans, unfulfilled purchases, negative inventory, and wallet discrepancies.
-   **Gift Notifications & Reward Overlay**: Real-time gift received notifications with theatrical full-screen animations.
-   **Click Routing Standards**: Consistent navigation for avatar clicks and follower/following counts.
-   **Global Directory Search**: Debounced search for users and venues across the platform.
-   **Media Resolver**: Endpoint to generate fresh signed URLs for media and provide video poster fallbacks.
-   **Notification Settings**: Per-user preferences stored as JSONB.
-   **Rate Limiting**: In-memory rate limiter with Redis fallback for critical endpoints (login, register, password reset).
-   **Infrastructure Security Hardening**: Helmet middleware, CORS whitelist, body size limits, global crash handlers, admin audit logging. CSRF protection with double-submit cookie pattern. Password complexity enforcement.
-   **Webhook Idempotency**: Deduplication for webhooks and critical transactions (boost, follow, gift-send).
-   **Gift Transaction Safety**: Database transactions with row-level locks for atomicity.
-   **Login Activity Monitoring**: Tracks IP, user-agent, success/failure for login attempts.
-   **TOTP Two-Factor Authentication**: Full 2FA setup, verification, disable, and backup codes.
-   **Spatial Query Optimization**: B-tree indexes for geo and activity queries. Bounding-box pre-filter for beacon discovery reduces full table scans.
-   **Upstash Redis Integration**: Used for durable rate limiting, presence caching (heartbeat write-through), and generic cache operations.
-   **Redis-Backed Presence Cache**: Heartbeat endpoints write-through to Redis with 180s TTL. CronOps sync job populates Redis alongside PG cache. Graceful fallback to PostgreSQL when Redis is unavailable.
-   **Cloudflare-Ready IP Detection**: Middleware to accurately detect user IPs behind Cloudflare. Full CDN setup guide at `docs/CLOUDFLARE_SETUP.md`.
-   **Background Job Queue**: DB-backed async job queue with priority, retry, exponential backoff, and timeout. Stripe webhooks processed via queue instead of blocking main thread.
-   **Database Connection Pooling**: Hardened Neon Pool with explicit max connections, idle timeout, connection health monitoring, and graceful shutdown.
-   **Fuzzy Search (pg_trgm)**: Typo-tolerant search using PostgreSQL trigram indexes on users and venues. Ranked by similarity score.
-   **Video Transcoding Pipeline**: Multi-resolution video variants (360p/720p/1080p) stored as JSONB on stories with frontend quality selector.
-   **2FA Login Flow**: Complete TOTP two-factor authentication with login challenge UI, QR code setup, backup codes, and security settings page.
-   **Recommendation Engine**: Collaborative filtering "People you might like" using shared followers, followings, and venue co-presence. Pre-computed every 4 hours via CronOps.
-   **Multi-Instance Readiness**: Instance ID tagging on all logs/cron runs/job queue, `x-instance-id` response header, `/api/instance` health endpoint, distributed lock safety verified.
-   **Database Read Replica Routing**: `DATABASE_READ_URL` env var support with automatic fallback to primary. High-traffic reads (search, venues, users, notifications) route to replica.
-   **Resumable/Chunked Uploads**: Large media uploads (up to 100MB) can be split into 2MB chunks with resume capability. Init/chunk/complete/status endpoints with DB-backed session tracking and CronOps cleanup for abandoned uploads.
-   **Field-Level Encryption**: AES-256-GCM encryption for sensitive data at rest (DMs, 2FA secrets, OAuth tokens, push notification auth). Uses `ENCRYPTION_KEY` env var with `scrypt` key derivation. Backward compatible with existing plaintext data via prefix-based detection. Graceful passthrough when key not set.
-   **Query Resilience**: React Query defaults: staleTime 30s, retry 1 with delay, refetchOnWindowFocus true, returnNull on 401. QueryCache/MutationCache error logging. Per-query staleTime overrides (auth 60s, store catalog 5min).
-   **Overlay Safety**: Gift/Match celebration overlays have hard dismiss timers (6.5s/7s) and explicit Dismiss buttons. NotificationDropdown auto-closes after 30s.
-   **Top-Level ErrorBoundary**: Wraps MainLayout+Router to prevent white-screen crashes.
-   **Presence Self-Repair**: Heartbeat restart preserves boost_active state. Check-in always clears stale placeId.
-   **Webhook Validation**: Stripe webhook validates JSON shape and evt_ prefix before dedup insert.
-   **Remote Flags Fail-Open**: Critical features (placeShadowVenues, harmonyBroker, datingSemantics, presenceGrouping) default to true in production.
-   **Follow State Consistency**: UserCard follow button shows "Requested" (amber/clock) for pending requests on private accounts.
-   **Venue Chat Glass Bubbles**: Outgoing venue chat messages use translucent glass style matching DM bubbles.
-   **Health Endpoint**: GET `/api/health` returns status, version, uptime, dbConnected, redisConnected for Cloudflare/LB probes.
-   **X-Request-Id Correlation**: Client sends `X-Request-Id` UUID on every API call; server echoes it in response headers and logs for end-to-end tracing.
-   **Silent Catch Elimination**: All server-side `.catch(() => {})` patterns replaced with logged catches including context tags.
-   **Light Mode Contrast**: Hard-coded dark colors replaced with theme tokens (popover, foreground, muted-foreground, border) across TooltipCoachmarks, BadgeCase, HUD, main-layout, user-profile.
-   **GiftSendModal Safety**: Backdrop pointer-events always active when modal is open, eliminating animation race condition.

## External Dependencies
-   **Frontend Framework**: React
-   **Styling**: Tailwind CSS, shadcn/ui
-   **Mapping**: Google Maps (@react-google-maps/api)
-   **Backend**: Node.js, Express
-   **State Management**: TanStack Query, Zustand
-   **Routing**: Wouter
-   **Database**: PostgreSQL with Drizzle ORM
-   **Payments**: Stripe
-   **Image/Video Upload**: Multer, ffmpeg-full
-   **Media Storage**: Supabase Storage
-   **Presence Backend**: Supabase
-   **Scheduling**: node-cron
-   **AI**: OpenAI
-   **Push Notifications**: web-push (VAPID), Firebase Cloud Messaging (FCM)
-   **Error Tracking**: Sentry
-   **Caching/Rate Limiting**: Upstash Redis