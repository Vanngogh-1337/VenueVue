# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform designed to connect users at physical locations. It allows users to check into venues, share their status, and interact with others nearby. The platform simulates beacon-based presence through manual check-ins with auto-expiry.

The business vision for VenueVue is to become a leading platform for real-time social interaction in physical spaces, enhancing local discovery and community engagement. Its market potential lies in event venues, hospitality, and social networking, providing a unique blend of digital and physical social experiences. The project aims to deliver a robust, scalable, and user-friendly platform that drives real-world connections.

## User Preferences
I prefer iterative development with a focus on delivering core functionalities first, then refining and adding features. I appreciate clear, concise explanations and direct communication. Please ask for clarification if any instructions are unclear. I prioritize clean code and well-structured solutions.

## System Architecture
VenueVue is built with a mobile-first approach, featuring a premium dark theme by default, inspired by Instagram/Tinder for a modern social UX. It utilizes a fixed bottom navigation bar and sticky gradient headers with a glassmorphism effect. Accent colors (pink/coral for dating, teal for social) are used to differentiate modes. Smooth animations and transitions enhance the user experience. The UI incorporates PS5 Activity Cards design language, including neon glow effects and story pulse animations for avatars.

Key features include:
- **Authentication & User Management**: Session-based authentication for user and venue accounts, with comprehensive profile customization (pictures, bios, interests, galleries) and privacy controls (visibility settings, ghost mode).
- **Venue Interaction**: Manual and QR-based check-ins with status messages and social tags. Users can select a "mode" (Party, Chill, Network, Study, Explore) which is visually represented by colored bubble badges. Venues can be browsed, searched, and filtered.
- **Real-time Social Features**: Guest feeds display users at a venue, with options to react (Wave, Like, Say Hi) and engage in in-venue messaging (real-time chat, DMs with emoji support). A "Profile Boost" feature allows users to temporarily gain visibility.
- **Advanced Social Dynamics**: Includes a mutual matching dating mode, a follow system, and "Recently Met" tracking. Messaging supports complex permissions based on matching, venue presence, or mutual follows.
- **Content Sharing**: "Tonight's Look Stories" are 24-hour expiring photo stories with captions, similar to Instagram stories. A photo gallery with upload and camera capture capabilities is also integrated.
- **Events & Reservations**: Venues can host events with RSVP functionality, and users can make table/spot reservations.
- **Mapping**: An interactive map (Leaflet-based) displays venues with pins and pop-ups, auto-centering on the user's location.
- **Admin & Venue Management**: A robust admin console (v2) provides role-based access control (RBAC) with routes for managing users, venues, content moderation, reports, and system health. Venue owners have a dedicated dashboard with analytics and operational modules (Seating, Reservations, Waitlist, Orders, Requests, Settings) that are capability-gated.
- **Monetization**: Integrated Stripe for payments, supporting boosts, story packs, and venue subscriptions.
- **System Design Choices**: The platform employs server-side pagination, filtering, and sorting for scalable APIs. Input fields have whitespace sanitization. PS5 Activity Cards design system is applied consistently across user profiles and story viewing. CSS design tokens are centralized for consistent styling.

## Recent Changes (Feb 2026)

### Phase 1 - Account Lifecycle + Venue Team RBAC
- **Password Reset Flow**: Complete implementation with `passwordResetTokens` table, 30-min expiry, SHA-256 token hashing, rate limiting (5 req/min per IP), and dev mode console logging of reset URLs
- **Venue Team RBAC**: Added `venueMembers` table with role hierarchy (owner > manager > staff), status tracking (active/invited/disabled), and strict permission enforcement
- **Registration Email Required**: Email field is now mandatory for registration with format validation

### Phase 2 - Stories + Social Interactions
- **Stories Identity Fix**: All stories now show `authorDisplayName` (displayName || username) instead of user IDs
- **Timer Countdown Utility**: `formatTimeLeft()` function prevents negative countdown, shows "Xh Ym left" or "Xm left"
- **Activity Card Viewer**: Story viewer redesigned as floating card with progress segments, long-press preview, and quick reactions
- **Premium Inbox UI**: 2-column desktop layout (conversation list + thread panel), mobile stacked navigation, message requests tab with accept/decline/block
- **User Photo Gallery Delete**: Full CRUD with `userMedia` table, ownership verification, and confirmation modal

### Phase 3 - Events + Theme + Validator
- **Explore Events Section**: Added "Events Near Me" horizontal carousel with 5 seeded weekly events (Thursday Jazz Night, Friday Neon Party, etc.)
- **Global Theme System**: ThemeProvider with localStorage persistence (`venuevue-theme`), Tailwind `darkMode: "class"`, CSS variables for light/dark modes
- **Admin Validator**: 8 comprehensive checks (registration email, theme config, events API, media delete, inbox panels, password reset, venue team, stories displayName)

## Key Test IDs (for E2E Testing)
- **Password Reset**: `forgot-email-input`, `forgot-submit`, `reset-password-input`, `reset-confirm-input`, `reset-submit`
- **Registration**: `register-email-input`, `register-username-input`, `register-password-input`, `register-submit`
- **Venue Team**: `venue-team-tab`, `invite-user-input`, `invite-role-select`, `invite-submit`, `member-row-{id}`
- **Inbox**: `inbox-container`, `inbox-list`, `inbox-thread`, `inbox-convo-row-{id}`, `inbox-send-input`, `inbox-send-button`
- **Stories**: `story-viewer`, `story-progress-bar`, `story-timer`, `story-thumbnail-{id}`
- **Events**: `explore-events-section`, `explore-event-card-{id}`
- **Theme**: `theme-toggle`, `theme-root` (on html element)
- **Validator**: `validator-run-all`, `validator-check-{name}`

## Test Credentials
- Admin: username `timmy`, password `13qeadzc@#WESDXC`

## External Dependencies
- **Frontend Framework**: React
- **Styling**: Tailwind CSS, shadcn/ui components
- **Mapping**: Leaflet with OpenStreetMap tiles, react-leaflet
- **Backend**: Node.js, Express
- **State Management**: TanStack Query
- **Routing**: Wouter
- **Database**: PostgreSQL with Drizzle ORM
- **Payments**: Stripe (via stripe-replit-sync)
- **Image Upload**: Multer (for story image uploads)