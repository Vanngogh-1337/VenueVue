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
-   **Glass UI System v3.0 + NeonEdge**: Premium multi-layer glass surface system with neon accent preservation. Core file: `client/src/styles/glass-v3.css`. Glass classes: `.vv-glass-v3` (core with 22px blur, 140% saturation, specular highlights), `.vv-glass-card` (24px radius), `.vv-glass-nav` (navigation), `.vv-glass-sheet` (modals/sheets 28px radius), `.vv-glass-dropdown` (popover/tooltips), `.vv-glass-input` (neon focus ring). Neon classes: `.vv-neon-edge` (gradient border above glass, z-index: 5), `.vv-neon-glow` (soft glow ring), `.vv-trending-badge` (neon badge), `.vv-neon-active` (active state), `.vv-rgb-rim` (RGB rotating animation). Tokens: `--neon-cyan`, `--neon-magenta`, `--neon-purple`, `--neon-glow-*`. `AppBackground` component provides gradient blooms and noise overlay. Debug modes: `?uiAudit=1`, `?freezeAnimations=1`, `?disableGlassV3=1`. Feature flags: `enableGlassV3` in `client/src/lib/featureFlags.ts`. Validation: `data-glass="true"` attribute, `data-nav-item` for nav items. Accessibility: `prefers-reduced-motion` support, backdrop-filter fallback. Applied across: all navigation, venue cards, profile, stories, messages, venue ops, admin pages (10+ pages, 50+ panels).
-   **Beacon Broadcast System**: Cross-component beacon state management using Zustand with server-side persistence. User schema fields: `beaconEnabled` (boolean), `beaconMode` ('dating'|'business'|'academic'|'social'). API endpoint: PUT /api/user/beacon. State syncs to server on toggle and initializes from user profile via useAuth hook. Controls accessible from UserMenuPopover (Settings) and venue-ops MVU console with two-way sync. Store: `client/src/lib/beaconStore.ts`. Beacon status indicators display on mini profile cards (user-card.tsx) showing mode badge when enabled.
-   **Inbox Message Requests**: Inbox page (/inbox) has four filter tabs: All, Unread, Requests, Sent. The Sent tab shows outgoing message requests with status (Pending, Accepted, Declined). API endpoint: GET /api/message-requests/sent. Storage method: getSentMessageRequests(userId).
-   **UI Contract Validator V4**: Extended validation system at /admin/validator with 4 validation layers. V1: DOM Order Lock, V2: Computed Style Lock, V3: Coverage Check, V4: Glass Tablet OS Phase Checks. V4 validates: Phase A (PS5 header glassification), Phase B (Inbox trim/surface), Phase C (beacon toggles sync), Phase D (Stories rim/categories). Hard validation gates require 100% check pass rate.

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