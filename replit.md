# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform that enables users to check-in, share statuses, and discover nearby connections within physical locations. It simulates beacon-based presence to enhance local discovery, targeting event venues, hospitality, and social networking sectors. The platform aims to lead real-time social interaction in physical spaces, fostering community engagement and market leadership.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue features a mobile-first design following the `Glass Tablet OS v3.0` theme, including a dark theme, fixed bottom navigation, sticky gradient headers with glassmorphism, PS5 Activity Card-inspired UI elements, neon glow effects, and story pulse animations.

Key architectural decisions and features include:
-   **Authentication & User Management**: Session-based authentication with customizable profiles, privacy controls, and youth safety.
-   **Venue Interaction**: Manual and QR-based check-ins, status messages, social tags, and a Live Vibe Meter.
-   **Real-time Social Features**: Guest feeds, reactions, in-venue messaging, mutual matching, follow systems, and "Recently Met" tracking.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" with advanced video processing and photo galleries.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation capabilities.
-   **Mapping**: Interactive map with venue display, auto-centering, address autocomplete, and Google Places Shadow Venues support.
-   **Admin & Venue Management**: Role-based access control, dashboards, analytics, and moderation tools.
-   **Monetization**: Integrated payments for boosts, story packs, venue subscriptions, and digital gifts.
-   **Beacon Broadcast System**: Cross-component beacon state management with server-side persistence for discovery and presence.
-   **Match Engine V1**: Implements a Like→Match→Message unlock pipeline.
-   **Data Integrity**: Hardened database with unified venue references, SKU product definitions, user inventory, and exchange records.
-   **Moderation V2**: Instagram-level automated content moderation with a pluggable provider system, decision engine, and admin review queue.
-   **Internationalization (i18n V2)**: Full internationalization supporting 20 languages, lazy loading, auto-detection, and RTL support.
-   **Mobile Application (Expo Mobile App V1)**: React Native + Expo scaffold with authenticated API-connected screens.
-   **Graphics Quality Tiers V1**: Runtime system for controlling visual effects.
-   **Remote Flags System**: App-wide feature toggles stored in PostgreSQL.
-   **CronOps V1**: Self-healing maintenance system with scheduled jobs for various subsystems.
-   **Beaconing Enhancements**: Improved `getNearbyPresence` with placeId matching, confidence scoring, and accuracy-based radius.
-   **Map Venue Selection V1**: Streamlined venue selection via GPS, map tap, and search autocomplete.
-   **Stable Delta Updates**: Utilizes `useStableRealtimeList` for no-reshuffle heartbeat updates with visual cues.
-   **Anti-Stalking Privacy**: Dual-layer guards on profile check-in visibility.
-   **Regional Bulletin Board**: Allows venues to post deals and news to a regional, city-grouped bulletin board.
-   **Menu Management V1**: Versioned menu system for venues with sections, items, prices, and dietary tags.
-   **Onboarding Walkthrough System**: Multi-step first-login tour with tooltips and coachmarks.
-   **Mobile Web Hardening V1**: Comprehensive mobile browser compatibility layer with UI audits, viewport management, and performance optimizations.
-   **UI Stability V1**: Eliminates flickering/vanishing UI elements through render audits, stable keys, and interaction locks.
-   **Profile Chips Editor V1**: Shared component for managing profile fields with selection rules and categories.
-   **Selection Integrity V1**: Server-side validation for profile chip selections.
-   **Minor Safety Hardening**: Enhanced safety checks for minors across various features.
-   **Stories V4**: Improvements to story viewer, pre-post audio controls, anti-duplicate posting, and in-viewer gift sending.
-   **Venue Chat Ephemeral V2**: Epoch-based chat reset system with join-based privacy and per-venue settings.
-   **Gifts/Inventory Economy V1**: Idempotent gift send endpoint with inventory tracking and ledger entries.
-   **People Here Quick Actions V1**: Wave/Say Hi buttons with privacy gating and rate-limiting.
-   **Default Private Accounts V1**: New users default to private accounts with a toggle in privacy settings.
-   **QA Hardening Pass V2**: Idempotency on all POST actions using `client_request_id`, profile viewer privacy, and romance gift blocking for minors.
-   **Harmony Broker V1**: Control-plane stabilization layer coordinating presence invariants, discovery engine, and self-healing janitors, including anomaly watchdogs and `vv_events_outbox` audit logs.
-   **Background Presence Survival V1**: Adaptive heartbeat switching (10s foreground to 30s background) and `sendBeacon` on page close.
-   **Presence Health Dashboard**: Admin page for monitoring active beacons, stale sessions, anomaly rates, and Harmony Broker status.
-   **Auto-Recovery Health Check**: Periodic checks for session health and anomalies within Harmony Broker.
-   **Confidence-Weighted Discovery V1**: Scope-based confidence scoring for candidate sorting (venue, place, shadow, geo).
-   **Venue Popularity Patterns V1**: Aggregates check-in data by hour and day-of-week for popularity insights.
-   **Connection Quality Signals V1**: Computes compatibility scores based on shared interests and energy tag overlap.
-   **Places Caching & Search Optimization V1**: In-memory TTL cache for Google Places data with automatic place_id deduplication and throttled fetching.
-   **Messaging V2**: Conversation-based DM model with request→direct flow, safe reaction enforcement (6 emoji set), typing indicators, read receipt notifications, and `/api/conversations/v2` endpoint with kind tracking.
-   **Realtime Notification Router V1**: Supabase Realtime Broadcast for instant notification delivery, server-side `broadcastNotification` helper wired to all `createNotification` calls, with polling fallback.
-   **Web Push V1**: VAPID-based push notifications with service worker (`client/public/sw.js`), `push_subscriptions` table, subscribe/unsubscribe endpoints, and client-side subscription module.
-   **Stories V5**: Upload idempotency via `clientRequestId` dedup, `media_assets` status tracking (uploading→processing→ready→failed), poster thumbnail generation, story delete endpoint.
-   **MediaProvider Abstraction V1**: Migration-ready media storage interface (`server/mediaProvider.ts`) with SupabaseProvider and LocalProvider implementations, runtime provider switching.
-   **Moderation Auto-Flag V1**: Text moderation with prohibited phrases, hate speech patterns, spam detection. Auto-flags stories with score ≥0.85, blocks DMs with score ≥0.95.
-   **PWA Hardening V1**: Web app manifest, iOS safe-area CSS variables, viewport-fit cover, service worker registration, apple-mobile-web-app meta tags.
-   **Observability V1**: Request logger middleware with trace_id headers, in-memory log buffer, admin metrics dashboard (`/admin/observability`) showing requests/hour, error rates, top endpoints, and recent logs.
-   **Feature Flags V2**: 9 new feature flags for all V2 features: messagingV2, realtimeNotificationsV1, webPushV1, storiesV5, mediaTranscodeV1, moderationAutoFlagV1, searchRecosV1, observabilityV1, pwaHardeningV1.
-   **Nav Overflow V1**: Industry-standard bottom nav with 7 primary tabs + "More" glass bottom sheet for role-gated overflow (Venue Ops, Admin). No scrollable nav bar.
-   **Venue Actor V1**: "Post as Me / Post as Venue" identity switcher with ActorContext provider, localStorage persistence, server-side venue_staff verification, and audit trail (posted_by_user_id). Stories support author_type='user'|'venue' with author_venue_id.
-   **Admin Mobile Nav V1**: Mobile-hardened admin layout with safe-area insets, scrollable content containers, and proper viewport constraints.
-   **Venue Ops Mobile V1**: Mobile-hardened venue ops/dashboard pages with scrollable panels, flex-shrink buttons, and responsive padding.
-   **DM Back Nav Fix**: Deterministic return tracking via `?returnTo=` query params on `/chat/:userId` route. Back button returns to origin page (inbox, profile, matches) instead of hardcoded `/matches`.
-   **Matchbox Nav V1**: Matchbox as sub-tab in Inbox (Direct|Requests|Matchbox tabs). URL param `?tab=matchbox` for deep-linking. "More" overflow sheet shortcut when dating mode active.
-   **Notification Route Hints V1**: `route_hint` column on notifications table. Click-to-navigate routing based on notification type (follow→following, DM→inbox, match→matchbox, trophy→achievements, gift→inventory). Server-side route hints on all `createNotification` calls.
-   **Theme Light Gold V1**: Premium White+Gold light mode palette with warm ivory backgrounds (#FFFDF7/#FFF7E8), milk-glass surfaces, gold accent (#D4AF37), semantic CSS tokens for all color roles, and WCAG-compliant contrast. Instant theme switching via ThemeProvider data-theme attribute.
-   **Username Uniqueness V1**: Case-insensitive username uniqueness via `username_norm` column (trim, lowercase, strip @, collapse spaces). Server-side normalization on registration/profile update, `GET /api/auth/username-available` preflight endpoint, 409 conflict responses.
-   **Email Uniqueness UX V1**: Graceful handling of Supabase Auth signup edge cases. When signup returns no session (email confirmation pending or duplicate), shows guidance panel with "Sign In" and "Forgot Password" CTAs instead of broken state.
-   **Feature Flags V3**: 4 new flags: themeLightGoldV1, usernameUniquenessV1, emailUniquenessUXV1, strictEmailPreflightDevOnlyV1 (dev-only, OFF in prod). Server-side `SERVER_FLAGS` object for backend gating.
-   **Beaconing Hardening V1**: Enhanced `diag/nearby` with exclusion reason tracking (14 reason types with counters), self-healing janitor cron jobs (PresenceJanitor every 5min, PassTTLJanitor every 15min, AnomalyWatchdog every 10min).
-   **Mobile Web Hardening V2**: Replaced `100vh` with `100dvh` across CSS, auto-scroll-to-top on route change, verified pop-down scroll overflow and stories safe-area padding.
-   **Privacy Settings V2**: Four privacy columns (accountPrivate, storyPrivacy, checkinVisibility, dmPolicy) with safe defaults, dedicated `/settings/privacy` page with toggle/dropdown controls, server-side enforcement via profile update schema.
-   **Venue Ops Linking V2**: Backfilled `venue_team_members` owner rows for existing venues, venue creation auto-creates owner team member, venue-ops page uses `/api/user/managed-venues` endpoint for resilient venue discovery.
-   **Feature Flags V4**: 4 new flags: beaconingHardeningV1, mobileWebHardeningV2, privacySettingsV2, venueOpsLinkingV2.
-   **CronOps Always-On V2**: CronOps scheduler force-enabled (never flag-gated for critical maintenance). 56 registered jobs across presence, media, stories, notifications, integrity, moderation, economy subsystems. Retry fallback on startup failure. cronOpsV1 flag set to true in seed data.
-   **HealthGuard Watchdog V2**: Independent interval-based compliance monitor (server/healthguard.ts) running every 2 minutes. Monitors 17 hard metrics: stale presence, anomalous rows, expired stories, stuck media, missing venue owners, null username_norm, expired sessions, old notifications, blocked media visible, negative wallets, CronOps scheduler health, users without wallets, empty badge catalog, empty store products, stuck pending purchases, missing remote flags, stale cron jobs. Auto-triggers repair jobs when thresholds violated. Auto-restarts CronOps if scheduler stops. Endpoints: GET/POST `/api/admin/health-compliance`.
-   **Self-Healing Economy Jobs**: wallet_backfill (every 10min, creates wallets for new users), catalog_integrity (every 30min, re-seeds empty catalogs), purchase_reconciliation (every 15min, expires stuck purchases), seed_data_drift_guard (every hour, repairs missing flags/products).
-   **Presence Cache Sync**: `presence_sessions_cache` PG table synced from Supabase every 2 minutes via `presence_cache_sync` cron job. Initial sync on startup. Powers Harmony Broker anomaly detection and admin presence dashboard.
-   **Legacy CronOps Jobs**: data_sync_watchdog (venue team backfill, username_norm, orphan cleanup), media_asset_cleanup (stuck uploads), notification_cleanup (30-day pruning).
-   **Privacy Enforcement Hardening**: accountPrivate enforced in follow flow (requires approval), checkinVisibility enforced on profile views and `/api/user/:id/checkin` endpoint using canSeeCheckin helper.
-   **Feature Flags V2-V4 Seeded**: All 18 V2/V3/V4 feature flags now seeded in remote_flags table for admin dashboard visibility.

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