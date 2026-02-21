# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform that enables users to connect within physical locations through check-ins, status sharing, and nearby interactions. It simulates beacon-based presence for enhanced local discovery and community engagement across various sectors like event venues, hospitality, and social networking. The project aims to lead real-time social interaction in physical spaces.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue adopts a mobile-first design with a dark theme, featuring a fixed bottom navigation, sticky gradient headers with glassmorphism, and UI elements inspired by PS5 Activity Cards, including neon glow effects and story pulse animations, all under the `Glass Tablet OS v3.0` theme.

Core architectural decisions and features include:
-   **Authentication & User Management**: Session-based authentication with PostgreSQL-backed sessions (connect-pg-simple) for persistence across deploys, customizable profiles, privacy controls, and youth safety features including age-based blocking and guardian consent. Session table: `session` (sid, sess, expire).
-   **Venue Interaction**: Manual and QR-based check-ins with status messages and social tags, supporting various "modes." Includes a Live Vibe Meter for venue activity.
-   **Real-time Social Features**: Guest feeds, reactions, in-venue messaging, "Profile Boost," mutual matching, follow systems, and "Recently Met" tracking.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" with advanced video processing, and a photo gallery.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation functionalities.
-   **Mapping**: Interactive map with venue display, auto-centering, and address autocomplete, including support for Google Places Shadow Venues.
-   **Admin & Venue Management**: Role-based access control for admin and venue owners with dashboards, analytics, operational modules, and a comprehensive moderation control tower.
-   **Monetization**: Integrated payments for boosts, story packs, venue subscriptions, credit packs, and digital gifts, supported by a robust payments gating system and a detailed store.
-   **Beacon Broadcast System**: Cross-component beacon state management with server-side persistence for discovery and presence, featuring a hardened infrastructure for stability.
-   **Match Engine V1**: Implements a Like→Match→Message unlock pipeline across all beacon modes with a dedicated inbox.
-   **Data Integrity**: Hardened database with specific tables for unified venue references, SKU product definitions, user inventory, exchange records, and idempotency keys, enforced with CHECK constraints and SQL functions for invariant validation.
-   **Moderation V2**: Instagram-level automated content moderation with pluggable provider system (DevStub for testing, LiteHeuristic regex scanner, External API adapter), decision engine with CSAM instant-block, under-18 safety multipliers, background worker with exponential backoff retry, automatic job creation on uploads, admin review queue, user strike tracking, and appeals workflow. Feature-flagged via `moderationV2` remote flag.
-   **Internationalization (i18n V2)**: Full internationalization with 20 languages, lazy loading, auto-detection, RTL support, and an international formatting layer.
-   **Mobile Application (Expo Mobile App V1)**: A React Native + Expo mobile app scaffold with authenticated API-connected screens for Explore, Profile, Messages, and Stories.
-   **Graphics Quality Tiers V1**: Runtime graphics quality system (low/balanced/high) controlling visual effects.
-   **Remote Flags System**: App-wide feature toggles stored in PostgreSQL.
-   **CronOps V1**: Self-healing maintenance system with 44 scheduled jobs across 12 subsystems (presence, venues, checkins, social, matching, boosts, notifications, media, moderation, store, admin, security, integrity). Features Postgres advisory locks for distributed safety, idempotent bounded jobs, admin visibility endpoints, and an external trigger API. Includes `admin_daily_coins` job (runs daily + on startup) that conditionally tops up admin wallets to 10,000 coins with delta-accurate ledger entries. Feature-flagged via `cronOpsV1` remote flag (ON in dev, OFF in prod until validated).
-   **Beaconing Hard Fix Pack**: Fixed getNearbyPresence placeId matching (removed incorrect lat/lng NOT NULL filter), upgraded places resolve to POST with confidence scoring (distance*0.6 + typeMatch*0.25 + nameScore*0.15), accuracy-based radius, and per-user 30s throttle. Heartbeat returns effectiveVenueId/effectivePlaceId/effectiveRadiusM. Presence matching priority: venueId > placeId > radius.
-   **Map Venue Selection V1**: GPS locate + tap-on-map pin + search autocomplete → POST resolve → confidence-based confirm sheet (warns "Out & About" if <0.65) → commit to beaconStore + immediate heartbeat → navigate back to explore. Feature-flagged via `mapVenueSelectV1`.
-   **Stable Delta Updates**: InYourView uses `useStableRealtimeList` hook for no-reshuffle heartbeat updates. Animated "NEW" badge (green pulse, 6s) for arrivals, fade-out for departures. New users inserted after boosted section.
-   **Anti-Stalking Privacy**: Dual-layer guards on profile check-in visibility — server returns 403 for non-mutual users, frontend hides "Currently at" bar unless isMutual or contactAccepted.
-   **Venue Video Section**: Venue detail pages display separate Photos and Videos sections, filtering venue_media by mediaType (image/video).
-   **Regional Bulletin Board**: Venues can post deals, promos, discounts, specials, reservation slots, and news to a regional bulletin board. Bulletins are grouped by city (regionKey) and visible to all users in the same region. Managed via venue-ops Bulletins module. Displayed on explore page in a horizontal scroll section.
-   **Menu Management V1**: Versioned menu system for venues with sections and items. Venues create menu versions (draft/published), add sections (Cold Starters, Salads, etc.), and populate with items including name, description, price (cents), currency, dietary tags (Vegetarian/Vegan/Fish/Meat), and availability toggle. Public API serves published menus. Venue page shows menu via Quick Action button with section filtering chips. Venue-ops has full Menu module for CRUD management with publish/unpublish controls. Feature-flagged via `menuV1` remote flag. Tables: menu_versions, menu_sections, menu_items.
-   **Mezeria Gastro Bar Venue**: Stuttgart Mediterranean gastro bar (Mozartstraße 49, 70180 Stuttgart) with 4 venue photos and complete published menu (31 items across 5 sections: Cold Starters, Salads, Dips, Warm Dishes, Sweet) ingested from PDF.
-   **Password Reset Emails**: Configured from noreply@venuevue.social via PLATFORM_EMAILS.noreply constant. Token-based reset flow with rate limiting. Email sending structure ready for provider integration (SendGrid/SES/Postmark).
-   **Onboarding Walkthrough System**: 5-step first-login tour (Welcome → Check-In → Beacon Mode → People Here → Get Started) with tab-specific tooltip coachmarks (max 2 exposures per tab). State persisted via Zustand + localStorage. Anti-spam: 1 walkthrough per session. Replay from Settings > Help & Support. Files: `client/src/lib/onboardingStore.ts`, `client/src/components/onboarding/OnboardingTour.tsx`, `client/src/components/onboarding/TooltipCoachmarks.tsx`, `client/src/content/onboardingCopy.ts`. Coachmarks integrated into Explore, Inbox, Profile, Store, and Settings pages.
-   **Mobile Web Hardening V1**: Comprehensive mobile browser compatibility layer with 6 phases. Phase 0-1: UI Audit overlay (`?uiAudit=1`), viewport CSS variables (`--vv-safe-*`, `--vv-vvh`, `--vv-nav-h`), `useViewportVars` hook tracking visualViewport API, `VVScrollArea` component with `-webkit-overflow-scrolling` and `overscroll-behavior` containment. Phase 2: UserMenuPopover with sticky sign-out footer, dynamic max-height using dvh + safe-area insets. Phase 3: Stories Composer V2 with privacy selector (Public/Followers/Private) and venue tag display before posting. Phase 4: Stories Viewer Overlay V2 constrained to safe-area bounds for mobile. Phase 5: Venue stories API enhanced to merge placeId-based stories with venueId stories for shadow venue coverage. Phase 6: People Here modal performance with CSS containment (`contain: layout paint`), `React.memo` on PersonHereRailCard, lazy-loaded images with explicit sizing. Feature-flagged via `mobileWebHardeningV1`, `storyComposerV2`, `storyViewerV2`, `peopleHereModalPerfV1`.
-   **UI Stability V1**: Eliminates flickering/vanishing UI elements. Render Audit overlay (`?renderAudit=1`) tracks mount/render counts per component. Stable keys enforced across all list components (replaced key={index} with entity-based keys). `useInteractionLock` hook freezes list updates during modal interactions. Viewport debounce with 8px delta gate + 100ms throttle. All CSS `transition: all` replaced with explicit property transitions (opacity, transform, box-shadow). Backdrop-filter cost reduction classes. Overflow sentry in UI Audit mode detects horizontal overflow every 2s. Feature-flagged via `uiStabilityV1`. Files: `client/src/components/dev/RenderAuditOverlay.tsx`, `client/src/hooks/useInteractionLock.ts`.
-   **Profile Chips Editor V1**: Shared `profileFieldSpec.ts` defines all chip fields with selection rules (single/multi), max selections, options, and categories (identity/social/dating/professional). ChipsEditor component enforces radio behavior for single-select fields and counter+limit for multi-select fields. Integrated into profile edit modal (Basic/About/Dating tabs). Fields: relationshipStatus (single), interests (multi/12), lookingFor (multi/6), energyTags (multi/6), languages (multi/6), profileModes (multi/4), genderPref (multi/5), orientationPref (multi/4). Feature-flagged via `profileChipsEditorV1`. Files: `client/src/lib/profile/profileFieldSpec.ts`, `client/src/components/profile/ChipsEditor.tsx`.
-   **Selection Integrity V1**: Server-side validation on PUT /api/user/profile rejects arrays for single-select fields (400), enforces maxSelections limits for multi-select fields (400), auto-deduplicates duplicate values. Client-side enforcement via ChipsEditor radio/toggle behavior. Feature-flagged via `selectionIntegrityV1`.

## External Dependencies
-   **Frontend Framework**: React
-   **Styling**: Tailwind CSS, shadcn/ui components
-   **Mapping**: Google Maps via @react-google-maps/api
-   **Backend**: Node.js, Express
-   **State Management**: TanStack Query, Zustand
-   **Routing**: Wouter
-   **Database**: PostgreSQL with Drizzle ORM
-   **Payments**: Stripe
-   **Image/Video Upload**: Multer, ffmpeg-full
-   **Media Storage**: Supabase Storage (bucket: VenueVue-Data) with local-disk fallback
-   **Presence Backend**: Supabase
-   **Scheduling**: node-cron (for CronOps)
-   **AI**: OpenAI (for AI Ranking)