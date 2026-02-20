# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform designed to connect users within physical locations through check-ins, status sharing, and nearby interactions. It simulates beacon-based presence using manual check-ins with auto-expiry. The platform's vision is to become a leader in real-time social interaction in physical spaces, enhancing local discovery and community engagement across various sectors like event venues, hospitality, and social networking.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue features a mobile-first design with a dark theme, utilizing a fixed bottom navigation, sticky gradient headers with glassmorphism, and UI elements inspired by PS5 Activity Cards, including neon glow effects and story pulse animations, all unified under the `Glass Tablet OS v3.0` theme.

Core architectural decisions and features include:
-   **Authentication & User Management**: Session-based authentication, customizable profiles, and privacy controls.
-   **Venue Interaction**: Manual and QR-based check-ins with status messages and social tags, supporting various "modes."
-   **Real-time Social Features**: Guest feeds, reactions (Wave, Like, Say Hi), in-venue messaging, and "Profile Boost."
-   **Advanced Social Dynamics**: Mutual matching dating mode, follow system, "Recently Met" tracking, and permission-based messaging.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" and a photo gallery.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation functionalities.
-   **Mapping**: Interactive map with venue display, auto-centering, and address autocomplete.
-   **Admin & Venue Management**: Role-based access control for admin and venue owners with dedicated dashboards, analytics, and operational modules. Includes a comprehensive moderation control tower.
-   **Monetization**: Integrated payments for boosts, story packs, venue subscriptions, credit packs, and digital gifts.
-   **Diagnostic Validation System**: A 55-requirement checklist and validator UI at `/admin/validator`.
-   **System Design Choices**: Server-side pagination, filtering, and sorting for scalable APIs. Consistent application of PS5 Activity Cards design system and centralized CSS design tokens.
-   **Beacon Broadcast System**: Cross-component beacon state management with server-side persistence for discovery and presence, including candidate grids and mode-specific mini-profiles, with a self-repair diagnostic system.
-   **Beacon Stability V2**: Hardened presence infrastructure with 90s TTL, 10s heartbeat, 12s discovery polling, `keepPreviousData`, location fallback, stable list ordering, and client-side self-repair loops.
-   **Match Engine V1**: Implements a Like→Match→Message unlock pipeline across all beacon modes with a dedicated inbox.
-   **Inbox Message Requests**: Categorizes messages into "All", "Unread", "Requests", "Sent", and "Matchbox" tabs.
-   **Profile V2**: Expanded user profiles with mode-specific attribute packs, dating preferences, and energy/mood tags.
-   **Payments Gating System**: Supports multiple payment providers (Stripe, IAP stub) with wallet, ledger, store products, and purchase caps.
-   **Store V3**: Offers 23 products across 8 categories, including romance and venue incentive items.
-   **AI Ranking V1**: Utilizes OpenAI embeddings and pgvector for matchmaking and venue recommendations (in progress).
-   **Youth Safety V1**: DOB collection, age-based blocking, guardian OTP consent, time restrictions, and disabled dating for minors, managed via an "Age-Restricted Accounts OU V1" admin unit.
-   **Profile Customization V1**: Glass tint themes, halo intensity, bubble RGB speed, and bloom styles.
-   **Mode Toggles Rework**: Separates beacon mode from 8 energy tags and a chip catalog of 300+ entries.
-   **Beacon Card V2 & Expanded V2**: Mode-aware rendering for all 4 beacon modes, separating mini card (rail tile) from expanded popup content with specific display rules.
-   **Media V2 Pipeline**: Upload validation (200MB max, video support), 7 filter presets, and adjustment sliders.
-   **Story Viewer Controls V3**: Instagram-like hold-to-pause, tap navigation, progress bar control, and swipe-down dismiss.
-   **Storage Adapter System**: Pluggable storage backend with `SupabaseStorageAdapter`.
-   **Admin God Mode V2**: Analytics overview, revenue analytics, immutable audit log, moderation tools, and emergency toggles.
-   **Venue Slow-Hour Boost V1**: Venue boost packages with credit-based entitlements, targeting modes, promo types, radius/duration/impressions caps, and admin management.
-   **Live Vibe Meter V1**: 5-minute bucket aggregation per venue for check-ins, stories, and matches, displaying a vibe score and trend indicator.
-   **Store Venues Tab V1**: Splits the store page into "For You" (user products) and "For Venues" (boost packages + venue incentives).
-   **Badge Case V1 (Expanded)**: Collectible badge system with 51 badges across 11 categories and 5 rarity tiers, awarded through 20+ user flows.
-   **Venue-Sponsored Badges V1**: Venues can create collectible badge listings for users.
-   **Professional Badges V1**: Monetized professional certification badge import system.
-   **Database Schema Additions**: Includes tables for guardian consents, chip catalog, gifts, admin audit logs, analytics, revenue rollups, venue boosts, vibe timeseries, and various badge-related tables.
-   **Theme Architecture V2**: Formal theme module with design tokens, Zustand store, CSS variable injection, and canonical glass surface wrappers.
-   **Venue Roles & Staffing V1**: RBAC system for venue management (owner/manager/staff) with token-based email invites, ownership transfer, and audit-logged actions.
-   **Google Places Shadow Venues V1**: Allows check-ins to real-world places via Google Places API place_id, enabling presence matching for unregistered venues.
-   **Remote Flags System**: App-wide feature toggles stored in a PostgreSQL table, with public read API and client-side caching.
-   **Safe In-Chat Reactions V1**: Positive-only message reactions (❤️🔥😂🙌😊💯) for DMs with optimistic UI, rate limiting, and engagement prompts.
-   **Graphics Quality Tiers V1**: Runtime graphics quality system (low/balanced/high) controlling blur, halo, noise, and shadow intensity, persisted to localStorage.
-   **UI Enhancement Patch (2026-02-13)**: Includes a horizontal "People Here" rail, Boost HUD countdown pill, desktop notification ticker, accent color HSL picker, chat bubble readability improvements, mutual follower badges, and an updated boost dropdown.
-   **i18n V2 (2026-02-19)**: Full internationalization with 20 languages: English, German, Spanish, French, Arabic, Italian, Portuguese, Dutch, Swedish, Norwegian, Danish, Finnish, Polish, Czech, Turkish, Greek, Hebrew, Hindi, Japanese, Korean. Uses i18next + react-i18next with lazy loading (only English bundled, others loaded on-demand via dynamic imports). System language auto-detection via `navigator.languages` with manual/auto mode tracking in localStorage. RTL support for Arabic and Hebrew via CSS logical properties and `vv-rtl` class. Brand terms (VenueVue, VUE, Boost, Badge Case, DevCoins) remain untranslated via `.brand-ltr` class. Clean dropdown language selector in Settings/Appearance. All UserMenuPopover and main-layout strings translated. `changeLanguage()` export ensures locale is loaded before switching. Intl formatting layer (`client/src/i18n/intl.ts`) for numbers, currency, dates. Relative time formatters (`client/src/i18n/relativeTime.ts`). Translation files at `client/src/i18n/locales/{lang}.json`. Debug overlay at `?uiAudit`. TextClamp utility component.
-   **Expo Mobile App V1 (2026-02-19)**: React Native + Expo mobile app scaffold at `apps/mobile/`. Auth flow (Login/Register) with JWT Bearer token auth. Real API-connected screens: Explore (venues), Profile (user data), Messages (conversations), Stories (media). Backend JWT middleware at `server/mobileAuth.ts`. EAS build config at `apps/mobile/eas.json`. Mobile API client with SecureStore token persistence at `apps/mobile/src/api/index.ts`.
-   **Stories Quality V2 (2026-02-19)**: IG-level video story processing pipeline. Server-side ffprobe duration validation (rejects >60s), ffmpeg transcoding to H.264/AAC with faststart and 9:16 letterboxing, poster thumbnail extraction. Client Infinity duration bug fixed via seek trick fallback. Processing states (PROCESSING/READY/REJECTED) with UI overlays. Next-story preloading via `<link rel="preload">`. Video processing module at `server/videoProcessing.ts`. Supabase `story_media` schema extended with `status`, `error_reason`, `width`, `height` columns (migration: `scripts/story_media_v2.sql`). ffmpeg-full installed as Nix system dependency.
-   **Story Safety & Shadow Venue Stories (2026-02-19)**: Stories table extended with `place_id` column for shadow venue tagging. Stories can reference `venue_id` (registered venues) and/or `place_id` (Google Places shadow venues). GET `/api/stories?placeId=` queries supported. Story enrichment includes place data for shadow venues. Real-time check-in endpoint (`/api/user/:id/checkin`) protected with mutual-follow requirement — strangers cannot see real-time location; only confirmed contacts (mutual follows) and the user themselves can access it. Story venue tags remain public (explicit consent at post time).
-   **Stripe Checkout Return Pages (2026-02-19)**: `/checkout/success` and `/checkout/cancel` pages handle Stripe redirect after payment. Public routes (no auth required). Success page shows session ID from URL params.
-   **Error Handling Improvements (2026-02-19)**: `throwIfResNotOk` in queryClient.ts now parses JSON error responses to extract user-friendly `message` field instead of showing raw status codes and JSON. All story mutation operations have proper `onError` handlers with toast notifications.
-   **Data Integrity Phase 1 (2026-02-20)**: DB hardening with 8 new tables: `venue_entities` (unified registered+shadow venue reference with unique place_id/venue_id), `store_skus` (SKU product definitions for exchange system), `user_inventory` (per-user inventory with unique user+sku), `user_inventory_ledger` (immutable append-only ledger), `exchanges` (gift/trade records), `exchange_lines` (individual exchange items), `idempotency_keys` (API mutation deduplication), `venue_follows` (generic venue↔user follow relationships). CHECK constraints enforced: qty>=0, locked_qty>=0, locked_qty<=qty on inventory; qty>0 on exchange lines; valid status/kind enums on exchanges; valid type on store_skus; price>=0. `vv_invariant_check()` SQL function validates 10 data integrity invariants (inventory bounds, duplicate detection, wallet health, follow uniqueness). Feature flags `storeExchangesV1` and `venueFollowingV1` seeded (disabled). Existing `follows` table preserved for user-to-user follows.
-   **Stories V2 Mega-Prompt (2026-02-20)**: Multi-phase story system upgrade. Phase 0+1: Server-side Supabase uploads now use `SUPABASE_SERVICE_ROLE_KEY` (falls back to anon key) via `getSupabaseServiceClient()` in `server/mediaStorage.ts`, fixing video upload auth errors. Added `getSignedUrl()` and `deleteFiles()` methods. New `GET /api/media/signed?path=` endpoint for temporary media URLs. Feature flags: `storiesV2`, `mapVenueSelectV1`, `presenceGroupingV2`. Phase 2: Stories schema extended with `privacy` (public/followers/private), `audioMode` (original/muted/song), `audioVolume` (0-100), `songId`, `songStartSec` columns. New routes: `PATCH /api/stories/:id/privacy`, `PATCH /api/stories/:id/audio`. `GET /api/stories` now filters by privacy (private=owner only, followers=owner+followers). `updateStory()` added to IStorage. Phase 3: StoryPlayer wrapped in React portal (`createPortal` to `document.body`) with z-index 9999 and body scroll lock. Volume slider in player header controls. Song stub picker (8 tracks) with Music icon. Story composer modal includes Original/Muted audio toggle + volume slider; FormData sends privacy/audioMode/audioVolume/songId fields. Phase 4: Map autocomplete `onPlaceChanged` now wires to `beaconStore.setPlaceId()` with shadow venue resolution via `/api/places/resolve`. Selected place chip UI with dismiss button. Nearby presence list stabilized with `boost_active` mapping and deterministic pre-sort (boosted first, then by ID).

## External Dependencies
-   **Frontend Framework**: React
-   **Styling**: Tailwind CSS, shadcn/ui components
-   **Mapping**: Google Maps via @react-google-maps/api
-   **Backend**: Node.js, Express
-   **State Management**: TanStack Query, Zustand
-   **Routing**: Wouter
-   **Database**: PostgreSQL with Drizzle ORM
-   **Payments**: Stripe
-   **Image Upload**: Multer
-   **Presence Backend**: Supabase
-   **AI**: OpenAI (for AI Ranking)