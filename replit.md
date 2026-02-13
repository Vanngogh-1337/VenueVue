# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform that enables users to connect at physical locations through check-ins, status sharing, and nearby interactions. It simulates beacon-based presence using manual check-ins with auto-expiry. The platform aims to become a leader in real-time social interaction within physical spaces, enhancing local discovery and community engagement across event venues, hospitality, and social networking sectors.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue features a mobile-first design with a dark theme inspired by modern social platforms, utilizing a fixed bottom navigation, sticky gradient headers with glassmorphism, and UI elements reminiscent of PS5 Activity Cards, including neon glow effects and story pulse animations. The `Glass Tablet OS v3.0 (Unified)` theme is applied across all pages.

Core architectural decisions and features include:
-   **Authentication & User Management**: Session-based authentication, customizable profiles, and privacy controls.
-   **Venue Interaction**: Manual and QR-based check-ins with status messages and social tags, supporting various "modes."
-   **Real-time Social Features**: Guest feeds, reactions (Wave, Like, Say Hi), in-venue messaging, and "Profile Boost."
-   **Advanced Social Dynamics**: Mutual matching dating mode, follow system, "Recently Met" tracking, and permission-based messaging.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" and a photo gallery with upload capabilities.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation functionalities.
-   **Mapping**: Interactive map displaying venues, auto-centering on user location, and address autocomplete.
-   **Admin & Venue Management**: Role-based access control with dedicated dashboards for admin and venue owners, offering analytics and operational modules. Enhanced security for admin actions.
-   **Monetization**: Integrated payments for boosts, story packs, and venue subscriptions.
-   **Diagnostic Validation System**: A 55-requirement checklist, test data seeding, and a validator UI at `/admin/validator`.
-   **System Design Choices**: Server-side pagination, filtering, and sorting for scalable APIs. Whitespace sanitization. Consistent application of PS5 Activity Cards design system and centralized CSS design tokens. Modular camera system with filters.
-   **Beacon Broadcast System**: Cross-component beacon state management with server-side persistence, enabling core discovery and presence features, including candidate grids and mode-specific mini-profiles.
-   **Match Engine V1**: Implements a Like→Match→Message unlock pipeline across all beacon modes, with a dedicated inbox for matched threads.
-   **Inbox Message Requests**: Categorizes messages into "All", "Unread", "Requests", "Sent", and "Matchbox" tabs.
-   **Profile V2**: Expands user profiles with mode-specific attribute packs, dating preferences, and energy/mood tags.
-   **Payments Gating System**: Supports various payment providers (Stripe, IAP stub, DevStubProvider) with wallet, ledger, store products, and purchase caps.
-   **Store V3**: Offers 23 products across 8 categories, including romance items and venue incentive items with USD pricing, purchasable by venue accounts.
-   **AI Ranking V1**: Utilizes OpenAI embeddings and pgvector for matchmaking and venue recommendations (in progress).
-   **Youth Safety V1**: DOB collection, under-13 blocking, guardian OTP consent for minors (13-17), time restrictions, and disabled dating mode for minors.
-   **Profile Customization V1**: Glass tint themes (teal/purple/rose/amber), halo intensity, bubble RGB speed, and bloom styles.
-   **Mode Toggles Rework**: Separates beacon mode from energy/intent tags, with 8 energy tags and a chip catalog of 300+ entries.
-   **Beacon Card V2**: Mode-aware rendering for all 4 beacon modes (dating/business/academic/social), with shared normalization utilities and mode-appropriate actions.
-   **Beacon Card Expanded V2**: Separates mini card (rail tile) from expanded popup content. Mini card (`data-testid="beacon-card-mini"`) shows only hero image, identity, compact chips, and actions — NO photo strip. Expanded popup (`BeaconMiniProfile`, `data-testid="beacon-card-expanded"`) shows hero image (via `getHeroAndStripPhotos`), 4-photo strip (`data-testid="beacon-photo-strip"`), mode-specific key info panels with prefer-not filtering, professional badges in business mode, and action rows. Feature flag: `beaconCardExpandedV2`. Key files: `client/src/components/beacon-card-v2.tsx`, `client/src/components/beacon-mini-profile.tsx`, `client/src/lib/profile/normalizeProfile.ts`.
-   **Monetization V1.2**: Credit packs and a catalog of digital gifts.
-   **Media V2 Pipeline**: Upload validation (200MB max, video support), 7 filter presets, and adjustment sliders.
-   **Story Viewer Controls V3**: Instagram-like hold-to-pause, tap navigation, progress bar control, and swipe-down dismiss.
-   **Storage Adapter System**: Pluggable storage backend with `SupabaseStorageAdapter` as the active implementation.
-   **Admin God Mode V2**: Analytics overview, revenue analytics, immutable audit log, moderation tools, and emergency toggles.
-   **Venue Slow-Hour Boost V1**: Venue boost packages with credit-based entitlements, targeting modes, promo types, radius/duration/impressions caps, and admin management.
-   **Live Vibe Meter V1**: 5-minute bucket aggregation per venue for check-ins, stories, and matches, displaying a vibe score and trend indicator.
-   **Store Venues Tab V1**: Splits the store page into "For You" (user products) and "For Venues" (boost packages + venue incentives).
-   **Badge Case V1**: Collectible badge system with 8 definitions, auto-awarding on events, and rarity-based visual effects.
-   **Venue-Sponsored Badges V1**: Venues can create collectible badge listings for users to purchase as cosmetics.
-   **Professional Badges V1**: Monetized professional certification badge import system with a seed catalog and display on user profiles.
-   **Database Schema Additions**: Includes tables for guardian consents, chip catalog, gifts, admin audit logs, analytics, revenue rollups, venue boosts, vibe timeseries, and various badge-related tables.
-   **Theme Architecture V2**: Formal theme module with design tokens, Zustand store, CSS variable injection, and canonical glass surface wrappers.
-   **Venue Roles & Staffing V1**: RBAC system for venue management with owner/manager/staff roles via `venueMembers` table, token-based email invites via `venueInvites` table, admin staffing UI in venue drawer Team tab, ownership transfer, audit-logged staffing actions, RBAC-gated venue purchases (owner/manager only), and admin nav visibility for venue managers/owners. Feature flag: `enableVenueRolesV1`. Key endpoints: `/api/admin/venues/:id/staff`, `/api/admin/venues/:id/invites`, `/api/venue-invites/:token/accept`, `/api/user/venue-roles`.
-   **Admin Moderation Control Tower V1**: Full moderation queue with search, advanced filters (status, source type, severity, beacon mode, minor-related, venue-owned, reported-only, time range), saved views, bulk actions (approve/remove/escalate/flag), pagination, and audit trail timeline in detail drawer. Schema: `moderationItems` and `moderationAudit` tables. Feature flag: `adminControlTowerV1`. Key endpoints: `GET/POST/PATCH /api/admin/moderation-items`, `POST /api/admin/moderation-items/bulk`, `GET /api/admin/moderation-items/:id/audit`.
-   **Age-Restricted Accounts OU V1**: Admin organizational unit for managing minor accounts. Adds "Age Restricted" view to admin Users page with dedicated table showing minor status, guardian email, consent status, and dating enablement. Admin actions: force 18 verification, verify as adult, suspend. Server-side minor policy enforcement: blocks dating beacon for minors, time restrictions (6am-10pm) on beacon/messaging/stories, cross-age DM protection (minor↔adult blocked), auto-transition to pending verification at age 18 on login. Feature flag: `ageRestrictedOUV1`. Key endpoint: `GET /api/admin/age-restricted-users`, `PATCH /api/admin/users/:id/minor-status`.
-   **Badge Case V1 (Expanded)**: 51 badges across 11 categories (onboarding/exploration/social/dating/business/academic/creator/safety/streaks/venue/milestone) with 5 rarity tiers. Badge awarding integrated into 20+ user flows. Achievements page at `/settings/achievements`. Admin badges panel at `/admin/badges`. Feature flag: `badgeCaseV1`. Key files: `client/src/badges/badgeRegistry.ts`, `client/src/badges/badgeService.ts`, `client/src/ui/BadgeCase/BadgeCase.tsx`.
-   **Google Places Shadow Venues V1**: Shadow venue system using Google Places API. Users can check in to real-world places (via place_id) even if not registered as VenueVue venues. Presence matching uses place_id for same-spot detection. Feature flags: `enablePlaceShadowVenues` (local, default ON) + `placeShadowVenuesEnabled` (remote flag in `remote_flags` table). Effective flag = both AND'd. Schema: `places` table (unique place_id, UPSERT on conflict), `remote_flags` table. Key endpoints: `GET /api/places/resolve` (Google Places proxy with 2min cache), `GET /api/remote-flags`, `PATCH /api/admin/remote-flags/:key`. Client stores: `placeStore.ts` (place resolution with 3min throttle), `remoteFlags.ts` (Zustand store with 15min cache + 5min refresh). UI: "Map Venues" info pill on Explore page, "Map Location" chips, admin toggle in Admin Settings. **Note**: Supabase `presence_sessions` table may need `place_id TEXT` column added manually.
-   **Remote Flags System**: App-wide feature toggles without redeploy. `remote_flags` table in PostgreSQL with key/value/isEnabled. Public read API, admin write API. Client-side Zustand store with localStorage caching and periodic refresh.
-   **Safe In-Chat Reactions V1**: Positive-only message reactions (❤️🔥😂🙌😊💯) for DMs. Long-press or right-click to open picker. Optimistic UI updates, rate limiting (20/min per thread), gentle engagement prompts. Schema: `message_reactions` table with unique(messageId, userId, emoji). Feature flag: `chatReactionsV1`. Key files: `client/src/ui/chat/ReactionPicker.tsx`, `client/src/ui/chat/ReactionRow.tsx`, `client/src/pages/chat.tsx`. Key endpoints: `POST /api/dm/reactions/toggle`, `POST /api/dm/reactions/batch`.
-   **Graphics Quality Tiers V1**: Runtime graphics quality system (low/balanced/high) controlling blur, halo, noise, and shadow intensity without layout changes. Auto-detects reduced motion preference. Persisted to localStorage. CSS custom properties (`--vv-blur`, `--vv-halo-opacity`, etc.) drive quality-aware glass surfaces. Settings page selector. Feature flag: `graphicsQualityV1`. Key file: `client/src/lib/graphicsQuality.tsx`.
-   **MegaPatch 2026-02-13**: Multi-phase UI enhancement patch including:
    - **People Here Horizontal Rail**: Converted vertical user list to horizontal scroll-snap carousel with `PersonHereRailCard` component (140px cards, mode emoji, boost indicator). Key file: `client/src/components/people/PersonHereRailCard.tsx`. CSS: `client/src/styles/ui-fixpack-v3.css`.
    - **Boost HUD Countdown Pill**: Amber pill in header showing real-time mm:ss countdown when user has active boost. Feature flag: `boostHudV1`. Queries `/api/user/boost-status`.
    - **Notification Ticker**: Desktop-only marquee scrolling recent notifications between logo and header cluster. Feature flag: `notificationTickerV1`. Queries `/api/notifications/ticker`.
    - **Accent Color HSL Picker**: Custom accent hue slider (0-360) with 3 presets (Cyan/Purple/Rose), preview swatch, rainbow gradient. Stored in `uiTheme.accentHue`. CSS vars: `--vv-accent-h`, `--vv-accent`. Feature flag: `appearanceV2`.
    - **Chat Bubble Readability**: User's own message bubbles use translucent glass (`bg-[hsla(187,40%,15%,0.6)]`) instead of bright gradient. Light mode override via `[data-bubble="own"]` CSS selector. Feature flag: `uiFixPackV3`.
    - **Follow Mutual Badges**: Followers/Following lists show "Mutual" badge when relationship is bidirectional. Feature flag: `followFixV1`.
    - **Stories V3**: Hold-to-pause, swipe-down dismiss, progress bar, remaining time display (already implemented). Feature flag: `storyTimerV2`.
    - **Boost Dropdown**: Three-option dropdown (Profile Boost 10c, Super Boost 25c, Venue Highlight 15c). Feature flag: `boostDropdownV1`.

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
-   **AI**: OpenAI (for future `AI Ranking V1`)