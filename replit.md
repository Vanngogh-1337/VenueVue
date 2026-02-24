# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform designed to enhance local discovery and foster community engagement within physical locations. It enables users to check-in, share statuses, and discover nearby connections. The platform targets event venues, hospitality, and social networking sectors with the goal of leading real-time social interaction in physical spaces and achieving market leadership.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue adopts a mobile-first design based on `Glass Tablet OS v3.0`, incorporating a dark theme, fixed bottom navigation, glassmorphism, PS5 Activity Card-inspired UI, neon glow effects, and story pulse animations.

Core architectural decisions and features include:
-   **Authentication & User Management**: Session-based authentication with customizable profiles, privacy controls, and youth safety features.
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
-   **Graphics Quality Tiers**: Runtime system for controlling visual effects.
-   **Remote Flags System**: App-wide feature toggles stored in PostgreSQL.
-   **CronOps**: Self-healing maintenance system with scheduled jobs for various subsystems.
-   **Presence Management**: Enhanced `getNearbyPresence` with placeId matching and confidence scoring, adaptive heartbeat switching, and `sendBeacon` on page close.
-   **Privacy**: Anti-Stalking Privacy with dual-layer guards on profile check-in visibility and default private accounts.
-   **Messaging**: Conversation-based DM model with request→direct flow, safe reaction enforcement, typing indicators, and read receipt notifications.
-   **Notifications**: Realtime notification router using Supabase Realtime Broadcast and VAPID-based Web Push notifications.
-   **Media Management**: Upload idempotency, status tracking, poster thumbnail generation, and an abstract MediaProvider for storage flexibility.
-   **PWA Hardening**: Web app manifest, iOS safe-area CSS variables, and service worker registration.
-   **Observability**: Request logger middleware with trace_id headers, in-memory log buffer, and admin metrics dashboard.
-   **Venue Actor System**: "Post as Me / Post as Venue" identity switcher for content creation.
-   **Theme Customization**: Premium White+Gold light mode palette with WCAG-compliant contrast.
-   **Username & Email Uniqueness**: Case-insensitive username uniqueness and graceful handling of email uniqueness during signup.
-   **HealthGuard Watchdog**: Independent interval-based compliance monitor for hard metrics and auto-recovery.
-   **Table Assignment System**: Venue-ops feature allowing venues to assign checked-in guests to tables. Orders can be attributed to either a table or a named guest. Schema: `venue_table_assignments` table with check-in tracking. APIs: GET/POST/DELETE table-assignments, GET venue checkins.
-   **Menu Import & Management**: AI-powered menu import from PDF/TXT/CSV files using OpenAI GPT-5. Full CRUD menu item editing with three-dot action menus (edit name, description, price, tags; toggle availability; delete). Import endpoint: POST /api/menu-versions/:id/import with venue access control.
-   **Google Calendar Integration**: Per-user OAuth flow allowing venue owners to connect their own Google Calendar. Monthly calendar grid in Events tab with event dot indicators, date filtering, and recurring event expansion. Events can be synced individually or in bulk to the user's Google Calendar. CSRF-safe state tokens, auto token refresh, venue access control. Note: Google Calendar integration was built outside of Replit integrations using manual OAuth. Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
-   **Follow Bubble Consolidation**: Unified followers/following glass card with sub-tabs replacing separate sections, 12-user preview grid with "See All" overlay. Gated by `followBubbleV1` flag.
-   **Pro Badge Slots ($199 USD)**: Stripe-based professional badge slot purchase (POST /api/pro-badges/slot/purchase-stripe), slot binding with image upload (PATCH /api/pro-badges/slots/:slotId/bind), webhook fulfillment for `pro_badge_slot` category. Schema: `pro_badge_slots` table.
-   **Store SKU Product Map**: Canonical mapping between `store_skus` and `store_products` via `store_sku_product_map` table. Self-heal reconciliation via CronOps.
-   **Gift Transactions Logging**: All gift sends logged to `gift_transactions` table with surface tracking, integrated across MiniProfileModal, chat, and user profile surfaces.
-   **Map List View**: Toggle between map and list view on the map page. List groups venues by city with glass cards. Gated by `mapListViewV1` flag.
-   **Store Self-Heal CronOps**: `store_selfheal` job running every 30 min with pg_advisory_lock. Reconciles SKU orphans, product orphans, unfulfilled purchases, negative inventory, and wallet balance discrepancies.
-   **Gift Notifications & Reward Overlay**: Gift sends create `gift_received` notifications with real-time broadcast. Theatrical full-screen overlay animates on gift receipt (auto-dismiss 4s). Match celebration overlay on mutual like.
-   **Read Receipt Cleanup**: Read receipts tracked in-thread only, no HUD notification spam.
-   **Username Validation Hardening**: Server-side validation with reserved word list (admin, system, etc.), 3-30 chars, no leading/trailing underscores, case-insensitive uniqueness. Applied to check-username, register, and profile update endpoints.
-   **Click Routing Standards**: Avatar clicks navigate to user profile. Follower/following counts clickable, navigate to /following with subtab params.
-   **Global Directory Search**: Following page search queries global /api/search/users and /api/search/venues endpoints with 300ms debounce.
-   **Media Resolver**: `/api/media/resolve` endpoint generates fresh signed URLs for Supabase storage. Story viewer has onError retry logic for expired media. Video poster fallback on all story surfaces.
-   **Media Self-Heal CronOps**: `media_thumbnail_selfheal` (hourly) generates missing video posters. `media_anomaly_logger` (hourly) logs anomaly counts for stories, profiles, and orphaned media.
-   **Notification Settings**: Per-user notification preferences (gifts/matches/follows/messages/system toggles) stored as JSONB in users table. Settings UI at /settings/notifications.
-   **Audit Feature Flags**: `patchCleanHouseV1` and `uiAuditV1` remote flags for gating audit patches.
-   **Function Map**: Comprehensive `docs/qa/function-map.json` catalogs all 20+ modules, 160+ endpoints, test IDs, and 26 business invariants.
-   **Venue Incentive Webhook**: Stripe webhook handler now fulfills `venue_incentive` category with boost/featured venue creation.
-   **Boost Glow Enhancement**: Boosted users have pulsing amber glow ring animation on beacon cards.
-   **Cosmetic Inventory**: `/api/users/:userId/cosmetics` endpoint. Profile page shows cosmetic items with sparkle badge on avatar.
-   **ErrorBoundary**: Reusable component wrapping GiftSendModal, StoryViewerOverlay, MiniProfileModal, and overlay managers.
-   **Rate Limiting**: In-memory rate limiter on login (10/15min), register (5/15min), password reset (3/15min).
-   **Venue Query Optimization**: staleTime=30s on venue queries to prevent excessive refetching.
-   **Infrastructure Security Hardening**: Helmet middleware for HTTP security headers, CORS whitelist configuration, 1MB body size limits, global crash handlers (uncaughtException/unhandledRejection), admin audit logging for all admin actions.
-   **Webhook Idempotency**: `idempotency_keys` table with deduplication on boost, follow, and gift-send endpoints. Stripe webhook handlers check for duplicate event processing.
-   **Gift Transaction Safety**: Gift send operations wrapped in `db.transaction()` with row-level locks to prevent double-spend and ensure atomicity.
-   **CronOps Timeout Enforcement**: All CronOps jobs have 5-minute timeout enforcement to prevent runaway processes.
-   **COPPA Compliance (Server-Side)**: Registration requires date of birth (accepts both `dob` and `dateOfBirth` fields), rejects under-13 with HTTP 403. `checkMinorRestrictions()` enforced on 15+ endpoints covering beacon, dating, messaging, stories, and heartbeat. Curfew enforcement (10PM-6AM) blocks beacon/message/story for minors. Romance gifts blocked if sender OR receiver is minor. New minor accounts default to private profiles. Dating mode excludes ALL minors.
-   **Mobile App Feature Parity**: 16+ screens including InboxScreen, ChatScreen, SettingsScreen, NotificationsScreen, BeaconDiscoveryScreen, StoreScreen, VenueDetailScreen, BadgeCaseScreen, GiftSendModal. Ionicons navigation, minor safety gates (age check, dating block, romance gift block, curfew overlay).
-   **Web Zero-Downtime UX**: SkeletonCard loading states on chat/admin/map pages, ProgressiveImage component with blur-up placeholders, OfflineBanner with TanStack Query auto-retry on reconnect.
-   **E2E Test Fixtures**: `server/seed-e2e.ts` seeds test users (u_admin, u_venueOwner, u_staff, u_userA, u_userB, u_minor16) and shadow venues for automated testing.
-   **Infrastructure Assessment**: Full audit documented in `docs/INFRASTRUCTURE_ASSESSMENT.md` covering 8 critical failure points, 10 security gaps, competitive analysis, and $275-725/mo financial model.
-   **CSRF Protection**: Double-submit cookie pattern with `x-csrf-token` header validation on all state-changing requests. Skips webhooks and Bearer token auth. Frontend apiRequest auto-sends CSRF token.
-   **Password Complexity**: Registration and password reset enforce min 8 chars, uppercase, lowercase, number requirements.
-   **Login Activity Monitoring**: `login_activity` table tracks IP, user-agent, success/failure for every login attempt. GET /api/login-activity endpoint. Database indexes on user_id+login_at.
-   **TOTP Two-Factor Authentication**: Full 2FA with TOTP setup (QR code), verify, disable, status endpoints. Login enforces 2FA when enabled. Backup codes support with consumption. Settings UI in /settings page.
-   **Multi-Resolution Video Transcoding**: `transcodeMultiResolution` pipeline produces 360p/720p/1080p adaptive variants. Wired into story upload pipeline with Supabase storage upload per variant. Graceful fallback to single-resolution on failure.
-   **Spatial Query Optimization**: B-tree indexes on places(lat,lng), login_activity(user_id,login_at), places(place_id) for geo and activity queries.

## White Glove Protocol
Owner-invoked quality assurance process for maintaining state integrity. Invoke by saying: **"Run White Glove"**. Full documentation at `docs/WHITE_GLOVE_PROTOCOL.md`. Verification script at `scripts/white-glove.ts`. Business invariants at `docs/invariants.json`. The protocol runs 6 layers of verification: Invariant Gate, Impact Trace, Server-Side Guards, E2E Regression, Deployment Log Audit, and Desired State Confirmation. It produces a pass/fail scorecard against the 26 business invariants.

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
-   **Push Notifications**: web-push (VAPID)