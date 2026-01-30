# VenueVue - Social Presence Platform

## Overview
VenueVue is a social presence and real-time connection platform that enables users to check into venues, share their status, and interact with others at the same physical location. This proof of concept simulates beacon-based presence through manual check-ins with auto-expiry.

## Current Features (MVP)
- **Authentication**: Login/registration with session-based auth (User or Venue accounts)
- **User Registration**: Create personal account with profile customization
- **Venue Registration**: Create venue account with name, description, type, address, interior photo
- **Venue Browsing**: Search and explore venues with filters (type, city, guest count) and trending badges
- **Manual Check-in**: Check into venues with status message and social tags (2-hour auto-expiry)
- **QR Check-in**: Venues have unique QR codes and 6-character codes for quick check-in
- **Guest Feed**: See who's at a venue with real-time user list (respects ghost mode)
- **User Profiles**: Profile picture upload with crop tool, bio, interests, occupation, photo gallery
- **Profile Viewing**: Click any user avatar to see their full profile (respects visibility settings)
- **Reactions**: Wave, Like, or Say Hi to other users at your venue
- **Profile Boost**: Move to the top of the user list for 5 minutes
- **Dating Mode**: Mutual matching system with heart buttons and matches page
- **In-venue Messaging**: Real-time venue chat and DMs with emoji picker, timestamps, unread badges
- **Block/Report**: Block and report users from profiles and chat
- **Events & RSVP**: Venue events with Going/Interested RSVP buttons
- **Reservations**: Book tables/spots at venues with date, time, party size
- **Privacy Controls**: Profile visibility (public/private/hidden), ghost mode, delete account
- **Safety Features**: Community guidelines popup, onboarding walkthrough
- **Admin Tools**: Announcements, user moderation (ban), report queue, venue analytics
- **Leave Venue**: Manual checkout with expiry timer display

## UI Design
- **Dark Mode Default**: Premium dark theme with light mode toggle
- Modern social UX inspired by Instagram/Tinder
- Mobile-first with fixed bottom navigation bar
- Sticky gradient header with glassmorphism effect
- Gradient headers and accent colors (pink/coral for dating, teal for social)
- Smooth animations and transitions
- Venue interior hero images on venue pages
- Avatar bubbles for guest list display

## Tech Stack
- **Frontend**: React, Tailwind CSS, shadcn/ui components
- **Backend**: Node.js, Express
- **State**: TanStack Query for data fetching
- **Routing**: Wouter
- **Database**: In-memory storage (MemStorage)

## Project Structure
```
/client
  /src
    /pages         - Home, Venues, Check-in, Profile, Admin
    /components    - UI components (VenueCard, UserCard, CheckInModal)
    /hooks         - Custom hooks (useAuth)
    /lib           - API functions, query client
/server
  routes.ts        - API endpoints
  storage.ts       - Data storage layer
/shared
  schema.ts        - Data models (Users, Venues, CheckIns, Reactions)
```

## API Routes
- `POST /api/auth/login` - User login
- `POST /api/users` - User registration
- `GET /api/auth/user` - Get current authenticated user
- `GET /api/venues` - List all venues
- `GET /api/venues/:id` - Get venue details
- `GET /api/venue/:id/users` - Get users at a venue
- `POST /api/checkin` - Check into a venue
- `POST /api/boost` - Boost your profile
- `POST /api/checkout` - Check out from venue
- `POST /api/reaction` - Send reaction to another user

## Test Accounts
- Username: `timmy`, Password: `13qeadzc@#WESDXC`
- Username: `jimmy`, Password: `13qeadzc@#WESDXC`

## Running the App
The app runs on port 5000 using the "Start application" workflow which executes `npm run dev`.
