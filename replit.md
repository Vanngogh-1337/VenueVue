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