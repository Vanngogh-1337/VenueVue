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
- **Mapping**: An interactive map (Google Maps-based, with fallback for missing API key) displays venues with pins and popup cards, auto-centering on the user's location with geolocation permission handling.
- **Admin & Venue Management**: A robust admin console (v2) provides role-based access control (RBAC) with routes for managing users, venues, content moderation, reports, and system health. Venue owners have a dedicated dashboard with analytics and operational modules (Seating, Reservations, Waitlist, Orders, Requests, Settings) that are capability-gated.
- **Monetization**: Integrated Stripe for payments, supporting boosts, story packs, and venue subscriptions.
- **System Design Choices**: The platform employs server-side pagination, filtering, and sorting for scalable APIs. Input fields have whitespace sanitization. PS5 Activity Cards design system is applied consistently across user profiles and story viewing. CSS design tokens are centralized for consistent styling.

## Recent Changes (Feb 2026)

### Dating Card UI (Tinder-style Swipe Interface)
- **DatingCard Component**: Created `client/src/components/dating-card.tsx` with framer-motion drag-to-swipe animations
  - Full card background with profile photo
  - Glassmorphism overlay with name, age, city, occupation, bio, interests
  - Three action buttons: Pass (❌), Super Like (⭐), Like (❤️)
  - Swipe gestures: left = pass, right = like, up = super like
  - Visual feedback overlays (LIKE/NOPE/SUPER LIKE) during drag
- **MatchModal Component**: Created `client/src/components/match-modal.tsx` with confetti particle animation
  - Shows both users' profile pictures with pulsing heart
  - "It's a Match!" headline with gradient text
  - "Send a Message" and "Keep Swiping" action buttons
- **API Endpoints**: 
  - GET `/api/dating/candidates` - Returns users with datingMode=true, excluding current user and already-interacted users (limit 20)
  - Enhanced POST `/api/dating/like` - Now supports `type: 'like' | 'pass' | 'superlike'` and returns `isMatch: true` with user details when mutual
- **Matches Page**: Updated `client/src/pages/matches.tsx` with tabbed interface
  - "Discover" tab: Card stack with swipe interface
  - "Matches" tab: List of confirmed matches with chat button
- **Storage**: Added `getDatingCandidates()` method to DatabaseStorage for fetching eligible dating candidates
- **Test IDs**: `dating-card`, `dating-pass-btn`, `dating-like-btn`, `dating-superlike-btn`, `match-modal`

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

### Phase 4 - Admin Moderation (Social Media Grade)
- **Media Tables**: Added `userMedia` and `venueMedia` tables with moderationStatus (clean/flagged/removed), soft delete (deletedAt), and createdByRole tracking
- **Admin Audit Log**: Immutable `adminAuditLog` table with actorAdminId, actionType, targetType, targetId, and metadataJson for all admin mutations
- **Admin Users Drawer**: Added Media tab (upload/delete/restore/flag) and Linked Venues tab (shows owned/managed venues)
- **Admin Venues Drawer**: Enhanced Owners & Team tab with owner badge display, Media tab with upload/delete/restore/flag/set-cover
- **Moderation Hub**: New `/admin/moderation` page with unified queue (user_media + venue_media + stories), filter tabs (All/Flagged/Recent/Removed), and action drawer

### Phase 5 - Social + Maps + Discovery
- **Google Maps Integration**: Replaced Leaflet with @react-google-maps/api, shows fallback panel if VITE_GOOGLE_MAPS_API_KEY missing, venue markers with popup cards, address autocomplete search, "Locate Me" button for auto-detecting user location
- **Enhanced Story Viewer**: Hold-to-pause timer, emoji reactions (🔥😍😂😮👏) via `/api/stories/:id/react`, reply/message-request flow
- **Public Profile Route**: `/u/:userId` with follow/message buttons, View Profile buttons across app (stories, venue guests, search results)
- **User Search/Discovery**: New `/search` page with People/Venues/Events tabs, API endpoints for `/api/search/users|venues|events`
- **Follower Approval**: Added `followerApprovalRequired` user setting, pending/approved follow status, Follow Requests in settings
- **Venue Likes**: New `venueLikes` table, heart toggle on venue cards, Liked Venues section on user profile
- **UI Fixes**: Search bar padding fixed (pl-10), trending badges changed to electric cyan (#00FFFF) with pulse animation

### Phase 6 - UI Polish & Design Token Consolidation
- **Unified Design Token System**: Consolidated all CSS variables in `client/src/index.css` with proper :root (light) and .dark (dark) theme structure
- **Token Migration**: Replaced 450+ legacy --vv-* token references across 13 files with unified tokens (--text-1, --text-muted, --border-soft, --surface-1/2/3, --neon-cyan/magenta/purple)
- **Card System**: Verified .ps5-card and .vv-card use unified tokens with proper glassmorphism effects, floating card formula, and neon glow borders
- **Accessibility Improvements**: Added `:focus-visible` states to 19 interactive component classes using consistent `--focus-ring` token pattern
- **Focus-Covered Components**: ps5-card, vv-card, pixel-chip, profile-mode-chip, ps5-btn-outline/primary/secondary/ghost, vv-btn-outline, ps5-chip, ps5-nav-item, ps5-desktop-nav-item, venue-action-bubble, story-tile, venue-card, user-card, card-hover, mode-bubble
- **Home/Explore/Profile pages remain FROZEN**: No layout modifications during polish phase

## Key Test IDs (for E2E Testing)
- **Password Reset**: `forgot-email-input`, `forgot-submit`, `reset-password-input`, `reset-confirm-input`, `reset-submit`
- **Registration**: `register-email-input`, `register-username-input`, `register-password-input`, `register-submit`
- **Venue Team**: `venue-team-tab`, `invite-user-input`, `invite-role-select`, `invite-submit`, `member-row-{id}`
- **Inbox**: `inbox-container`, `inbox-list`, `inbox-thread`, `inbox-convo-row-{id}`, `inbox-send-input`, `inbox-send-button`
- **Stories**: `story-viewer`, `story-progress-bar`, `story-timer`, `story-thumbnail-{id}`, `story-hold-area`, `story-paused-pill`, `story-reaction-emoji-*`, `story-reply-input`, `story-author-name`
- **Events**: `explore-events-section`, `explore-event-card-{id}`
- **Theme**: `theme-toggle`, `theme-root` (on html element)
- **Validator**: `validator-run-all`, `validator-check-{name}`
- **Admin Users Drawer**: `admin-user-media-tab`, `admin-user-venues-tab`, `admin-user-media-tile-{id}`
- **Admin Venues Drawer**: `venue-owner-badge`, `venue-add-member-btn`, `venue-member-row-{id}`, `admin-venue-media-tab`, `admin-venue-media-tile-{id}`
- **Moderation Hub**: `admin-moderation-page`, `moderation-queue-list`, `moderation-row-{id}`, `moderation-drawer`, `moderation-remove-btn`, `moderation-restore-btn`, `moderation-flag-btn`
- **Map**: `map-root`, `map-google-container`, `map-unavailable-panel`, `map-venue-marker-{id}`, `map-venue-card`, `map-geo-permission-banner`, `map-search-input`, `map-locate-btn`
- **Public Profile**: `public-profile-page`, `profile-follow-btn`, `profile-message-btn`, `view-profile-btn-{userId}`
- **Search**: `search-input`, `search-user-row-{id}`, `search-venue-row-{id}`, `search-event-row-{id}`, `explore-search-input`, `explore-search-icon`
- **Follower Approval**: `follower-approval-toggle`, `follow-request-row-{id}`, `follow-request-accept-{id}`, `follow-request-decline-{id}`
- **Profile Metrics**: `profile-metrics-followers`, `profile-metrics-following`, `profile-metrics-venues`, `profile-liked-venues`, `liked-venue-card-{id}`
- **Venue Likes**: `venue-like-btn`, `trending-badge`

## Test Credentials
- Admin: username `timmy`, password `13qeadzc@#WESDXC`

## External Dependencies
- **Frontend Framework**: React
- **Styling**: Tailwind CSS, shadcn/ui components
- **Mapping**: Google Maps via @react-google-maps/api (requires VITE_GOOGLE_MAPS_API_KEY)
- **Backend**: Node.js, Express
- **State Management**: TanStack Query
- **Routing**: Wouter
- **Database**: PostgreSQL with Drizzle ORM
- **Payments**: Stripe (via stripe-replit-sync)
- **Image Upload**: Multer (for story and media uploads)