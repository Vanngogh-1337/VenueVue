# VenueVue - Social Presence Platform

## Version
**admin-console-v2**
- Snapshot Date: February 2, 2026
- Previous: perfect-profile-1
- Status: Admin Console v2 with production-grade RBAC, scale-ready APIs, PS5 Activity Cards design

## Overview
VenueVue is a social presence and real-time connection platform that enables users to check into venues, share their status, and interact with others at the same physical location. This proof of concept simulates beacon-based presence through manual check-ins with auto-expiry.

## Current Features (MVP)
- **Authentication**: Login/registration with session-based auth (User or Venue accounts)
- **User Registration**: Create personal account with profile customization
- **Venue Registration**: Create venue account with name, description, type, address, interior photo
- **Venue Browsing**: Search and explore venues with filters (type, city, guest count) and trending badges
- **Manual Check-in**: Check into venues with status message, social tags, and mode selection (2-hour auto-expiry)
- **Mode Selection**: Choose your vibe at check-in (Party 🎉, Chill 😎, Network 💼, Study 📚, Explore 🧭) with colored bubble badges
- **QR Check-in**: Venues have unique QR codes and 6-character codes for quick check-in
- **Guest Feed**: See who's at a venue with real-time user list (respects ghost mode)
- **User Profiles**: Profile picture upload with crop tool, bio, interests, occupation, photo gallery
- **Profile Viewing**: Click any user avatar to see their full profile (respects visibility settings)
- **Reactions**: Wave, Like, or Say Hi to other users at your venue
- **Profile Boost**: Move to the top of the user list for 5 minutes (Stripe purchase available)
- **Dating Mode**: Mutual matching system with heart buttons and matches page
- **In-venue Messaging**: Real-time venue chat and DMs with emoji picker, timestamps, unread badges
- **Block/Report**: Block and report users from profiles and chat
- **Events & RSVP**: Venue events with Going/Interested RSVP buttons
- **Reservations**: Book tables/spots at venues with date, time, party size
- **Privacy Controls**: Profile visibility (public/private/hidden), ghost mode, delete account
- **Safety Features**: Community guidelines popup, onboarding walkthrough
- **Admin Tools**: Announcements, user moderation (ban), report queue, venue analytics
- **Leave Venue**: Manual checkout with expiry timer display

## New Features (Latest Update)
- **Tonight's Look Stories**: 24-hour expiring photo stories with image upload, captions, and Instagram-style story carousel
- **Story Camera Support**: Separate "Take Photo" and "Choose Photo" buttons with mobile camera capture
- **Interactive Map**: Leaflet-based venue map with pins, popups, and auto-centering on user location
- **Inbox**: Unified messages and notifications with unread badges and tabbed interface
- **Recently Met**: Track users you've encountered at venues in the past 24 hours
- **Stories Browse**: Dedicated page to browse all active stories with venue/user filters
- **Venue Dashboard**: Role-based analytics dashboard for venue owners (Bar, Restaurant, Cafe, Gym, Gallery types)
- **Stripe Integration**: Payment processing for boosts, story packs, and venue subscriptions
- **Instagram-style Profile**: Redesigned profile with photo grid, stats row, and lightbox gallery
- **Profile Mode Bubbles**: Toggle Dating 💕, Academic 📚, Business 💼, Social 🎉 modes on your profile
- **Extended About Me**: Cities traveled, languages spoken, favorite music, dislikes, and fun fact sections
- **Venue Quick Actions**: Call Staff and Order-in-App buttons on venue pages for guest convenience
- **Geolocation for Venue Registration**: Detect Location button auto-fills city and address using GPS
- **Expanded Admin Tools**: View/edit all user profiles, manage reservations, moderate venue chat messages
- **Whitespace Sanitization**: Input fields are sanitized to prevent whitespace-only entries
- **Relationship Status**: Users can set and display relationship status on their profile
- **Message CTA**: Quick message buttons on mini-profile modals and full profile views
- **PS5/Pixel Design System**: Mode bubbles with neon glow effects, profile avatar rings with story pulse animation

## Recent Changes (February 2, 2026)
- **Admin Console v2**:
  - Production-grade admin console with 9 admin routes
  - Scale-ready APIs with server-side pagination, filtering, sorting (max 50 items/page)
  - User Profile Service Center with full drawer (Overview, Profile, Content, Moderation tabs)
  - Venue Control Center with full drawer (Overview, Profile, Media, Controls tabs)
  - Moderation Queue + Reports page with status management
  - Content moderation with story management and deletion
  - System/Ops dashboard with health status and feature flags
  - Validator with real API checks and PASS/FAIL proof
  - All admin endpoints protected with requireAuth + requireAdmin middleware
  - Admin routes: /admin, /admin/users, /admin/venues, /admin/content, /admin/reports, /admin/audit, /admin/system, /admin/validator, /admin/settings
  - Key testids: admin-shell, admin-nav, admin-kpi-row, admin-users-table, admin-venues-table, admin-user-drawer, admin-venue-drawer, admin-reports-page, admin-validator-page

- **Profile Page PS5 Activity Cards Redesign**:
  - Complete profile rewrite with exact 6-card structure per spec
  - data-testid attributes: profile-currently-at, profile-identity, profile-mode-toggle, profile-tonights-look, profile-photo-gallery, profile-about-me
  - VenueVue design tokens centralized in index.css (--vv-bg, --vv-card, --vv-neon-*, etc.)
  - vv-card and vv-btn-outline CSS classes with neon gradient borders and glass blur
  - 2-column desktop layout (lg:grid-cols-2), 1-column mobile
  - Cards float with margins (never edge-to-edge)
  - Story upload API now accepts file uploads via multer (POST /api/stories with image field)
  - Photo Gallery has Camera tile (capture=environment) and Upload tile
  - Mode Toggle card with 4 bubbles (Dating, Business, Academic, Social) using aria-pressed
  - Stats row integrated into Identity Card (Check-ins, Matches, Reactions)
- **Profile Rebuild (9-Phase Project)**:
  - Profile page with PS5 Activity Cards layout (identity, tonight's look, about, modes, interests, gallery, currently at)
  - Added data-testid attributes for gate testing
  - New social graph: follows and message_requests database tables
  - Follow system APIs: POST/DELETE /api/follow/:userId, GET /api/followers, /following, /follow/status
  - Added displayName and handle fields to users schema
  - DM reactions column for message reactions
  - Story viewer overlay with data-testid for testing
- Redesigned Profile page with 2-column desktop layout (identity card + content)
- Added CSS scoping for Home/Explore pages to prevent style regressions
- Enhanced mode bubble chips with PS5/Pixel style neon glow effects
- Improved Tonight's Look module with PS5 Activity Card styling
- Added relationshipStatus field to users schema
- Fixed blockedUsers array check error in user-profile.tsx
- Added Message and View Profile CTAs to user-profile-modal
- **DM Permission Expansion**: Messaging now allowed if ANY condition met (dating match OR same venue OR mutual follow OR recently met within 24 hours OR existing conversation)
- Fixed /api/conversations endpoint to return properly formatted data for inbox display
- **Following Page Connected**: Followers and following lists now display real data with unfollow functionality
- **Inbox Profile Pictures Fixed**: Conversation list shows correct profile pictures and OTHER user's name
- **Admin Controls Verified**: All admin tabs (Venues, Users, Check-ins, Reservations, Messages) working correctly
- **Whitespace Sanitization**: Global input validation to prevent whitespace-only entries
- **Story Viewer Overlay**: PS5 Activity Card style story viewer with progress bars, blur background, and reaction buttons
- **Peek & Pop Preview**: Long-press (350ms) on story tiles triggers floating preview overlay
- **Tonight's Look Strip**: Horizontal scrollable story strip with multiple stories and upload tile
- **Photo Gallery Upload**: Grid-based gallery with file picker upload (no URL input), camera capture on mobile
- **Profile Redesign**: Restructured layout to match design reference with:
  - Currently At Banner (pink/coral pill at top)
  - Identity Card (avatar + username + relationship status + location + action buttons)
  - Mode Chips Row (Dating, Business, Academic, Social as horizontal pills)
  - Tonight's Look Card (story strip + "Long-press for preview" hint)
  - Photo Gallery Card with tabs (Photos, Tagged, Favorites)
  - About Me Card with structured key-value fields
  - Stats Mini Card (CHECK-INS, MATCHES, REACTIONS)

## UI Design
- **Dark Mode Default**: Premium dark theme with light mode toggle
- Modern social UX inspired by Instagram/Tinder
- Mobile-first with fixed bottom navigation bar
- Sticky gradient header with glassmorphism effect
- Gradient headers and accent colors (pink/coral for dating, teal for social)
- Smooth animations and transitions
- Venue interior hero images on venue pages
- Avatar bubbles for guest list display
- Mode bubbles with colored badges (pink/party, blue/chill, purple/network, green/study, orange/explore)

## Tech Stack
- **Frontend**: React, Tailwind CSS, shadcn/ui components, react-leaflet
- **Backend**: Node.js, Express
- **State**: TanStack Query for data fetching
- **Routing**: Wouter
- **Database**: PostgreSQL with Drizzle ORM
- **Payments**: Stripe integration via stripe-replit-sync
- **Maps**: Leaflet with OpenStreetMap tiles

## Project Structure
```
/client
  /src
    /pages         - Home, Venues, Check-in, Profile, Admin, Map, Stories, Inbox, RecentlyMet, VenueDashboard
    /components    - UI components (VenueCard, UserCard, CheckInModal, StoriesCarousel, StoryModal)
    /hooks         - Custom hooks (useAuth)
    /lib           - API functions, query client
/server
  index.ts         - Express server setup with Stripe initialization
  routes.ts        - API endpoints
  storage.ts       - Data storage layer
  stripeClient.ts  - Stripe credential fetching
  stripeService.ts - Stripe operations
  stripeStorage.ts - Stripe data queries
  webhookHandlers.ts - Stripe webhook processing
/shared
  schema.ts        - Data models (Users, Venues, CheckIns, Stories, Notifications, etc.)
/scripts
  seed-stripe-products.ts - Seed Stripe with products
```

## API Routes
### Auth & Users
- `POST /api/auth/login` - User login
- `POST /api/users` - User registration
- `GET /api/auth/user` - Get current authenticated user

### Venues
- `GET /api/venues` - List all venues
- `GET /api/venues/map` - Get venues with coordinates for map
- `GET /api/venues/:id` - Get venue details
- `GET /api/venue/:id/users` - Get users at a venue

### Check-ins
- `POST /api/checkin` - Check into a venue (with mode: party/chill/network/study/explore)
- `POST /api/boost` - Boost your profile
- `POST /api/checkout` - Check out from venue

### Stories
- `GET /api/stories` - Get stories (with optional venueId/userId filters)
- `POST /api/stories` - Create a new story
- `DELETE /api/stories/:id` - Delete a story

### Notifications
- `GET /api/notifications` - Get notifications
- `GET /api/notifications/count` - Get unread notification count
- `PUT /api/notifications/:id/read` - Mark notification as read

### Social
- `POST /api/reaction` - Send reaction to another user
- `GET /api/recently-met` - Get users recently met at venues

### Stripe
- `GET /api/stripe/publishable-key` - Get Stripe publishable key
- `GET /api/stripe/products` - List Stripe products
- `POST /api/stripe/checkout` - Create checkout session
- `POST /api/stripe/portal` - Create customer portal session
- `POST /api/stripe/webhook` - Stripe webhook endpoint

## Stripe Products
- **Profile Boost (5 minutes)** - $0.99 one-time
- **Story Slot Pack (5 stories)** - $2.99 one-time
- **Venue Basic Subscription** - $29/month
- **Venue Pro Subscription** - $99/month

Run `npx tsx scripts/seed-stripe-products.ts` to create products in Stripe.

## Test Accounts
- Username: `timmy`, Password: `13qeadzc@#WESDXC`
- Username: `jimmy`, Password: `13qeadzc@#WESDXC`

## Running the App
The app runs on port 5000 using the "Start application" workflow which executes `npm run dev`.
