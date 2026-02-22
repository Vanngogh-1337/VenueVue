# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform designed to foster interactions within physical locations. It enables users to check-in, share statuses, and discover nearby connections, simulating beacon-based presence for enhanced local discovery. The platform targets various sectors including event venues, hospitality, and social networking, aiming to lead real-time social interaction in physical spaces with a strong business vision for community engagement and market leadership.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue features a mobile-first design with a dark theme, fixed bottom navigation, sticky gradient headers with glassmorphism, and UI elements inspired by PS5 Activity Cards, including neon glow effects and story pulse animations, all adhering to the `Glass Tablet OS v3.0` theme.

Key architectural decisions and features include:
-   **Authentication & User Management**: Session-based authentication with PostgreSQL, customizable profiles, privacy controls, and youth safety features.
-   **Venue Interaction**: Manual and QR-based check-ins, status messages, social tags, and a Live Vibe Meter.
-   **Real-time Social Features**: Guest feeds, reactions, in-venue messaging, mutual matching, follow systems, and "Recently Met" tracking.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" with advanced video processing and photo galleries.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation capabilities.
-   **Mapping**: Interactive map with venue display, auto-centering, address autocomplete, and Google Places Shadow Venues support.
-   **Admin & Venue Management**: Role-based access control, dashboards, analytics, and moderation tools.
-   **Monetization**: Integrated payments for boosts, story packs, venue subscriptions, and digital gifts, supported by a robust payments gating system.
-   **Beacon Broadcast System**: Cross-component beacon state management with server-side persistence for discovery and presence.
-   **Match Engine V1**: Implements a Like→Match→Message unlock pipeline across all beacon modes.
-   **Data Integrity**: Hardened database with unified venue references, SKU product definitions, user inventory, and exchange records, enforced with constraints and SQL functions.
-   **Moderation V2**: Instagram-level automated content moderation with a pluggable provider system, decision engine, background workers, and an admin review queue.
-   **Internationalization (i18n V2)**: Full internationalization supporting 20 languages, lazy loading, auto-detection, and RTL support.
-   **Mobile Application (Expo Mobile App V1)**: React Native + Expo scaffold with authenticated API-connected screens.
-   **Graphics Quality Tiers V1**: Runtime system for controlling visual effects.
-   **Remote Flags System**: App-wide feature toggles stored in PostgreSQL.
-   **CronOps V1**: Self-healing maintenance system with scheduled jobs for various subsystems, using Postgres advisory locks for distributed safety.
-   **Beaconing Hard Fix Pack**: Enhanced getNearbyPresence with improved placeId matching, confidence scoring, and accuracy-based radius.
-   **Map Venue Selection V1**: Streamlined venue selection flow via GPS, map tap, and search autocomplete.
-   **Stable Delta Updates**: Utilizes `useStableRealtimeList` for no-reshuffle heartbeat updates with visual cues for arrivals and departures.
-   **Anti-Stalking Privacy**: Dual-layer guards on profile check-in visibility.
-   **Regional Bulletin Board**: Allows venues to post deals and news to a regional, city-grouped bulletin board.
-   **Menu Management V1**: Versioned menu system for venues with sections, items, prices, and dietary tags.
-   **Onboarding Walkthrough System**: A multi-step first-login tour with tooltips and coachmarks.
-   **Mobile Web Hardening V1**: Comprehensive mobile browser compatibility layer with UI audits, viewport management, and performance optimizations.
-   **UI Stability V1**: Eliminates flickering/vanishing UI elements through render audits, stable keys, and interaction locks.
-   **Profile Chips Editor V1**: Shared component for managing profile fields with selection rules and categories, integrated into profile editing.
-   **Selection Integrity V1**: Server-side validation for profile chip selections.
-   **Minor Safety Hardening**: Enhanced safety checks for minors across various features, including business mode restrictions and elevated moderation priority for content.
-   **Stories V4**: Improvements to story viewer (full-screen, scroll lock), pre-post audio controls, anti-duplicate posting, and in-viewer gift sending.
-   **Chips V2**: Renders profile chips consistently on both own and public profile pages.
-   **Venue Chat Ephemeral V2**: Epoch-based chat reset system with join-based privacy, per-venue settings (retention hours, reset time, timezone, joiner policy), staff "Clear Chat Now" button, settings panel, and CronOps daily auto-reset scheduler.
-   **Story Viewer Safe-Area Fit V1**: useSafeAreaMetrics hook with ResizeObserver/throttling/hysteresis, footer positioned above bottom nav on mobile, horizontal scroll on reaction row, nav non-interactive while overlay open via vv-modal-open body class.
-   **Gifts/Inventory Economy V1**: Idempotent gift send endpoint with inventory tracking (userInventory upsert + ledger entries), GET /api/inventory endpoint, Gift Tray in story viewer.
-   **People Here Quick Actions V1**: Wave/Say Hi buttons in MiniProfileModal with follow-relationship privacy gating and 60s rate-limiting, feature-flagged for peopleHere/inYourVue contexts.
-   **Default Private Accounts V1**: followerApprovalRequired defaults to true for new users, "Private Account" toggle in privacy settings, feature-flagged.
-   **QA Hardening Pass V2**: Idempotency on all POST actions (follow, wave, boost, story post, gift send) using client_request_id + idempotencyKeys table. Profile viewer privacy mode hiding check-in data for non-permitted contacts. Romance gift blocking for minors. Bulletin Board city fallback chain. Debug toggles (dbAudit).

-   **Shadow POC Accounts**: Pair-specific shadow mirroring system (SHADOW_PAIRS array) with bmorexbetty↔vanngogh, Paris_pete↔Asmaa Vann, shadow_tester (Ava Shadow)↔everyone. All shadows are straight for gender preference testing. Ava Shadow is female/straight/targets men. Additive-only beacon presence verification. Production-enabled with SHADOW_MIRROR_DISABLED env toggle.
-   **Harmony Broker V1**: Control-plane stabilization layer coordinating presence invariants, discovery engine, and self-healing janitors. Includes: PlaceStore→BeaconStore bridge for place_id propagation, deterministic candidate sorting (boosted→distance→recency→userId), anomaly watchdog with `presence_anomalies` table, pass TTL janitor, `vv_events_outbox` audit log, and broker status diagnostics. Feature flags: harmonyBrokerV1, uiAuditV1, presenceDiagV1, discoveryStableMergeV1, datingSemanticsV1, datingPassTTL72hV1, shadowFixtureAccountsV1.
-   **Background Presence Survival V1**: Visibility change handler switches heartbeat from 10s foreground to 30s background interval when app is backgrounded. sendBeacon on page close ensures final position recorded. Module-level state tracking for background/foreground transitions.
-   **Presence Health Dashboard**: Admin page (/admin/presence-health) showing active beacons by mode, stale sessions, anomaly rate, shadow user verification, Harmony Broker subsystem status, and auto-recovery health check results. Auto-refreshes every 30s.
-   **Auto-Recovery Health Check**: Runs every 5 minutes in Harmony Broker. Monitors total active sessions, stale session percentage, null-coordinate anomalies, and shadow user session presence. Warns when stale sessions exceed 50%.
-   **Confidence-Weighted Discovery V1**: Scope-based confidence scoring (venue=1.0, place=0.85, shadow=0.7, geo=0.5-0.8 by distance). Candidates sorted by boosted→confidence→distance→recency.
-   **Venue Popularity Patterns V1**: GET /api/venues/:id/popularity endpoint aggregating check-in data by hour and day-of-week. VenuePopularity component renders bar chart of busy hours, day heatmap, and peak predictions.
-   **Connection Quality Signals V1**: Shared interests and energy tag overlap computed per discovery candidate. compatibilityScore (0-100) based on signal counts.

## Recent Changes
- 2026-02-22: Infallible Success Pack — Background Presence Survival V1 (visibility change handler with 10s→30s adaptive heartbeat, sendBeacon on page close), Presence Health Dashboard (admin page with live system monitor), Auto-Recovery Health Check (5-min periodic checks in Harmony Broker), Confidence-Weighted Discovery V1 (scope-based scoring in nearby candidates), Venue Popularity Patterns V1 (hourly/daily check-in aggregation with bar chart), Connection Quality Signals V1 (shared interests + energy tag overlap per candidate).
- 2026-02-22: Dating Visibility Fix — Heartbeat cycling guard (isHeartbeatRunning), dating radius default 5000m (max), resilient Supabase column selection for missing place_id, admin presence endpoints. Ava Shadow (shadow_tester) updated to female/straight/targets men for gender pref testing. Logic assessment completed vs Waze, Google Maps, Tinder ES, Snap AR.
- 2026-02-22: Harmony Broker V1 — Control-plane stabilization layer: (1) Phase 0: Enhanced uiAudit overlay with Harmony Broker/Nearby section (env, selfFilter, exclusions, heartbeat/nearby stats, broker flags), new feature flags (harmonyBrokerV1, datingSemanticsV1, etc.), (2) Phase 1: PlaceStore→BeaconStore bridge for automatic place_id propagation, check-in/checkout wiring for venueId+placeId, heartbeat recovery fix in initFromUser, (3) Phase 2: Deterministic candidate sorting (boosted→distance→recency→userId), server-side radius clamping verified, (4) Phase 3: server/broker/harmonyBroker.ts coordinating presenceSweeper + anomaly watchdog (BEACON_WITHOUT_MODE, GEO_SCOPE_NO_COORDS) + pass TTL janitor, presence_anomalies + vv_events_outbox tables, broker-status diagnostic endpoint, (5) All acceptance gates passed: bidirectional visibility, self-exclusion, mutual dating compatibility, deterministic sort, broker operational.
- 2026-02-22: Beaconing Alternating/Self-Show Mega Fix — 6-phase fix: (1) Enhanced diagnostics (diag/dump, diag/integrity with anomaly detection), (2) Hardened self-exclusion server+client, (3) Anti-alternating 2-consecutive-miss removal in useStableRealtimeList, (4) Dating gender pref enforcement (server-side filtering, profile enrichment with genderIdentity/genderPref/modeProfilePacks/energyTags), (5) Presence janitor with PG advisory locks + invariant repair, (6) uiAudit fingerprint enhancements. Profile update is PUT /api/user/profile.
- 2026-02-22: Scope Fallback Chain V1 — /api/presence/nearby and diag/nearby always merge geo-based candidates with venue/place scope results, graceful place_id column missing handling, _scope annotation per candidate (venue/place/geo/shadow), primaryScope in response
- 2026-02-22: Beaconing Reinforcement V1 — District radius policy (1200-5000m, default 2500m), diagnostic endpoints (/api/presence/diag/self, /api/presence/diag/nearby), blocked user + minor safety filters on presence nearby, uiAudit overlay beaconing diagnostics (scopeKey, heartbeat info, connection status), checkout resets beaconStore venueId/placeId, TTL raised to 180s, clampVueRadius() canonical helper
- 2026-02-22: Shadow POC Accounts — bmorexbetty (shadows vanngogh), Paris_pete (shadows Asmaa Vann), refactored shadow mirroring to SHADOW_PAIRS array with pair-specific targeting, env toggle SHADOW_MIRROR_DISABLED
- 2026-02-22: QA Hardening Mega Pass — bulletinBoardV1 flag, idempotency hardening (follow/wave/boost), profile viewer privacy mode, romance gift blocking for minors, debug toggle dbAudit, city fallback for bulletin board
- 2026-02-22: Story Viewer Safe-Area Fit V1, Gifts/Inventory Economy V1, People Here Quick Actions V1, Default Private Accounts V1 — all implemented and Playwright tested
- 2026-02-22: Published to production
- 2026-02-22: Self-Exclusion Mega Fix — 5-layer self-exclusion (server final filter, legacy safety net, client presenceToCandidates, presenceQuery queryFn, render safeCandidates). Dating Semantics V1 — schema fields (orientationLabel, datingTargets, datingIncludePreferNot), deriveDatingTargets helper with orientation fallback, bidirectional mutual target matching, age range filtering, datingEnabled check, minor safety, 72-hour pass system (datingPasses table with TTL). QA test harness (/api/qa/set-profile, /api/qa/ensure-shadow-users). Diag/nearby extended with PREF_GENDER_TARGET, PREF_MUTUAL_TARGET, PREF_AGE, PREF_DATING_DISABLED, PASS_TTL exclusion reasons.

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