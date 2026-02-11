# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform designed to connect users at physical locations through check-ins, status sharing, and nearby interactions. It simulates beacon-based presence using manual check-ins with auto-expiry. The project aims to become a leading platform for real-time social interaction in physical spaces, enhancing local discovery and community engagement within event venues, hospitality, and social networking sectors.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue adopts a mobile-first design with a premium dark theme inspired by modern social platforms like Instagram and Tinder. It features a fixed bottom navigation, sticky gradient headers with glassmorphism, and UI elements utilizing PS5 Activity Cards design language, including neon glow effects and story pulse animations. The `Glass Tablet OS v3.0 (Unified)` theme is applied across all pages, controlled by the `enableGlassTabletV3` feature flag.

Core architectural decisions and features include:
-   **Authentication & User Management**: Session-based authentication, customizable profiles, and privacy controls.
-   **Venue Interaction**: Manual and QR-based check-ins with status messages and social tags, supporting various "modes" (e.g., Party, Chill).
-   **Real-time Social Features**: Guest feeds, reactions (Wave, Like, Say Hi), in-venue messaging, and a "Profile Boost" feature.
-   **Advanced Social Dynamics**: Mutual matching dating mode, follow system, "Recently Met" tracking, and permission-based messaging.
-   **Content Sharing**: 24-hour expiring "Tonight's Look Stories" and a photo gallery with upload capabilities, supported by `Media Stack V1` with Supabase storage.
-   **Events & Reservations**: Venue-hosted events with RSVP and reservation functionalities.
-   **Mapping**: Interactive map displaying venues, auto-centering on user location, and address autocomplete.
-   **Admin & Venue Management**: Role-based access control (RBAC) with dedicated dashboards for admin and venue owners, offering analytics and operational modules (`Venue Operations Management`). `Admin Hardening V1` enhances security for admin actions.
-   **Monetization**: Integrated payments for boosts, story packs, and venue subscriptions.
-   **Diagnostic Validation System**: A comprehensive 55-requirement checklist, test data seeding, and a validator UI at `/admin/validator` (`UI Contract Validator V5`).
-   **System Design Choices**: Server-side pagination, filtering, and sorting for scalable APIs. Whitespace sanitization for input fields. Consistent application of PS5 Activity Cards design system and centralized CSS design tokens for styling. A modular camera system with filters and adjustments is integrated for story creation.
-   **Beacon Broadcast System**: Cross-component beacon state management using Zustand with server-side persistence. `Beaconing V1 Discovery` provides core discovery and presence features, including candidate grids and mode-specific mini-profiles.
-   **Match Engine V1**: Implements a Like→Match→Message unlock pipeline across all beacon modes, with a dedicated inbox tab for matched threads.
-   **Inbox Message Requests**: The inbox page categorizes messages into "All", "Unread", "Requests", "Sent", and "Matchbox" tabs.
-   **Profile V2**: Expands user profiles with mode-specific attribute packs, dating preferences, and energy/mood tags.
-   **Payments Gating System**: Feature flags: `enablePaymentsWeb` (OFF), `enablePaymentsMobile` (OFF). PaymentProvider interface: DevStubProvider (always ON), StripeProvider (only with keys), IAPProvider (stub). DB: wallets, wallet_ledger, store_products, purchase_caps. Store page at /store. Boost costs 10 coins. Signup bonus: 100 coins. Caps: boost 5/day, story_post 10/day. Key files: `server/paymentProvider.ts`, `server/seedStoreProducts.ts`, `client/src/pages/store.tsx`.
-   **Store V3**: 23 products across 8 categories (boost, story_pack, coin_pack, romance, gift, cosmetic, venue_incentive). Romance category with 5 digital gifts (Rose, Bouquet, Love Letter, Chocolate, Champagne). Venue incentive items (Happy Hour Blast, Featured Spot, Event Boost, Welcome Drink Voucher) with USD pricing, purchasable only by venue accounts (403 enforced server-side via `userType` check). Schema: `purchaser` field ('user'|'venue'|'both') and `usdPrice` (cents) on store_products. Feature flags: `storeV3`, `storeVenueIncentivesV1`.
-   **AI Ranking V1**: (In progress) Utilizes OpenAI embeddings and pgvector for matchmaking and venue recommendations.
-   **Youth Safety V1**: DOB collection at registration, under-13 blocking, guardian email OTP consent flow for minors (13-17), time restrictions (6AM-10PM), dating mode disabled for minors. Key routes: `/api/guardian/request`, `/api/guardian/verify`, `/api/guardian/status`. Feature flag: `enableYouthSafetyV1`.
-   **Profile Customization V1**: Glass tint themes (teal/purple/rose/amber), halo intensity (low/med/high), bubble RGB speed, bloom styles (none/subtle/glow/aurora). Stored in `uiTheme` JSON field. Applied via CSS custom properties on `<html>` element. Feature flag: `enableProfileCustomizationV1`.
-   **Mode Toggles Rework**: Beacon mode separated from energy/intent tags. 8 energy tags (Chill, Hype, Curious, Focused, Friendly, Adventurous, Networking, Creative). Chip catalog with 300+ entries across 12 categories. API: `GET /api/chips`. Seed: `server/seedChipCatalog.ts`.
-   **Beacon Card V2**: Mode-specific rendering with relationship status badges (dating), energy tags display, enhanced snippets from modeProfilePacks. Feature flag: `enableBeaconCardV2`.
-   **Monetization V1.2**: Credit packs (€1.99-€49.99 for 120-4500 credits). Digital gifts catalog (Rose 25cr, Drink 35cr, Coffee 20cr, Sticker 15cr, Golden Rose 100cr). Routes: `/api/gifts/catalog`, `/api/gifts/send`, `/api/gifts/received`, `/api/gifts/sent`. Boost CTA on explore page. Feature flags: `enableGiftsV1`, `enableBoostCTA`, `enablePricingSkusV1`.
-   **Media V2 Pipeline**: Upload validation (200MB max, 60s stories/120s profile video). 7 filter presets (Neon Glass, Midnight, Warm Film, Clean, Vivid, Mono, Soft Glow). Video support in story uploads. Routes: `/api/media/upload`, `/api/media/config`. Feature flags: `enableMediaV2`, `enableFiltersV2`.
-   **Filters V2**: 7 named presets + adjustment sliders (brightness, contrast, saturation, temperature, vignette, grain). `FilterAdjustments` interface with `buildFilterString` and `serializeFilterMeta` functions. Vignette applied via radial-gradient overlay, grain via SVG noise pattern. Key file: `client/src/features/camera/utils/filters.ts`.
-   **Story Viewer Controls V3**: IG-like hold-to-pause with PAUSED indicator, tap left/right navigation, progress bar freeze/resume on hold, swipe-down dismiss with visual feedback (translateY + opacity), filter CSS persistence via `filterCss` prop on StoryItem. Feature flag: `storiesV3`. Key file: `client/src/components/story-player.tsx`.
-   **Storage Adapter System**: Pluggable storage backend at `server/storage/`. `StorageAdapter` interface with `upload()` and `delete()` methods. `SupabaseStorageAdapter` (active) and `GCSStorageAdapter` (stub). Factory at `server/storage/index.ts` with `getStorageAdapter()` and `isStorageAvailable()`.
-   **Admin God Mode V2**: Analytics overview (users, check-ins, matches, credit flow). Revenue analytics (30-day trends, top categories). Immutable audit log v2. Moderation tools (ban/unban with 7 reason types). Emergency toggles. Routes: `/api/admin/analytics/overview`, `/api/admin/analytics/revenue`, `/api/admin/audit-log`. Feature flags: `enableAdminGodModeV2`, `enableAdminAnalyticsV1`, `enableAdminFinanceV1`.
-   **Venue Slow-Hour Boost V1**: Venue boost packages (Starter/Growth/Pro/Enterprise) with credit-based entitlements. Boosts have DRAFT/SCHEDULED/ACTIVE/PAUSED/ENDED/CANCELED lifecycle. Targeting modes (SOCIAL/DATING/NETWORKING), promo types (EARLY_ENTRY/2FOR1/FREE_SOFT_DRINK/VIP_WRISTBAND/CUSTOM), radius/duration/impressions caps. Admin management at `/admin/venue-boosts`. Promoted cards injected into explore feed. Feature flag: `enableVenueBoostV1`. Key files: `server/seedBoostPackages.ts`, `client/src/pages/admin/venue-boosts.tsx`, `client/src/components/promoted-venue-card.tsx`.
-   **Live Vibe Meter V1**: 5-minute bucket aggregation per venue tracking check-ins, stories, and matches. Vibe score (0-100) mapped to labels: QUIET (<25), WARM (25-49), LIVE (50-74), PEAK (75+). Trend indicator (RISING/STEADY/FALLING) based on score delta. Compact badges on venue cards with 30s auto-refresh. Routes: `GET /api/venues/:id/vibe`, `GET /api/venues/:id/vibe/timeseries`, `POST /api/venues/:id/vibe`. Feature flag: `enableVibeMeterV1`. Key files: `server/vibeCompute.ts`, `client/src/components/vibe-meter.tsx`.
-   **Store Venues Tab V1**: Store page split into "For You" (user products) and "For Venues" (boost packages + venue incentives) tabs. Venue tab shows boost package pricing with credit amounts, duration limits, and radius caps. Feature flag: `enableStoreVenuesTabV1`.
-   **Schema additions**: `guardian_consents`, `chip_catalog`, `gifts_catalog`, `gifts_transactions`, `admin_audit_log_v2`, `analytics_events`, `rollup_daily_revenue`, `rollup_daily_usage`, `venue_boost_packages`, `venue_entitlements`, `venue_boosts`, `venue_boost_events`, `vibe_timeseries` tables.
-   **Theme Architecture V2**: Formal theme module at `client/src/theme/` with single source of truth design tokens (`tokens.ts`, `themes.ts`), Zustand store (`themeStore.ts`), `VVThemeProvider` (coexists with legacy ThemeProvider), `applyCssVarsWeb` for CSS variable injection, and `UIAuditOverlay` (activated via `?uiAudit=1` URL param). Canonical glass surface wrappers at `client/src/ui/surfaces/GlassSurface.tsx` (GlassSurface, GlassSheet, GlassNav, GlassCard). Admin layout uses `vv-app-bg` + `vv-noise` background layers for consistent dark gradient bloom. Smooth 220ms CSS transitions for theme mode/tint switching with `prefers-reduced-motion` support. Tint-aware Tailwind overrides remap cyan/teal utilities to `var(--neon-cyan)`. Key CSS file: `client/src/styles/glass-v3.css`.

## External Dependencies
-   **Frontend Framework**: React
-   **Styling**: Tailwind CSS, shadcn/ui components
-   **Mapping**: Google Maps via @react-google-maps/api
-   **Backend**: Node.js, Express
-   **State Management**: TanStack Query, Zustand (for beacon state)
-   **Routing**: Wouter
-   **Database**: PostgreSQL with Drizzle ORM
-   **Payments**: Stripe
-   **Image Upload**: Multer
-   **Presence Backend**: Supabase (@supabase/supabase-js) for real-time `presence_sessions` table (`Presence Backend V1`).
-   **AI (planned)**: OpenAI (for `AI Ranking V1`)