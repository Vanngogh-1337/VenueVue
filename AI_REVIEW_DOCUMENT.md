# VenueVue - AI Code Review Document

## Overview
VenueVue is a social presence platform enabling users to check into venues, share 24-hour expiring stories ("Tonight's Look"), interact through reactions and matching, chat in real-time, and manage venues. Built with a modern React + Node.js stack.

---

## Tech Stack
- **Frontend**: React 18, TypeScript, TailwindCSS, shadcn/ui, react-leaflet
- **Backend**: Node.js, Express, TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **State Management**: TanStack Query v5
- **Routing**: Wouter (client), Express (server)
- **Payments**: Stripe integration
- **Maps**: Leaflet with OpenStreetMap

---

## Project Structure
```
/client
  /src
    /pages           # 14 page components
      - home.tsx           # Landing/auth page
      - venues.tsx         # Venue listing with search/filters
      - check-in.tsx       # Venue detail + check-in flow
      - profile.tsx        # User profile with stats
      - user-profile.tsx   # View other user's profile
      - admin.tsx          # Admin dashboard
      - venue-dashboard.tsx # Venue owner analytics
      - inbox.tsx          # Messages + notifications
      - chat.tsx           # DM conversations
      - matches.tsx        # Dating mode matches
      - stories.tsx        # Tonight's Look stories feed
      - recently-met.tsx   # Users met at venues
      - map.tsx            # Interactive venue map
    /components      # Reusable UI components
      - stories-carousel.tsx
      - story-modal.tsx
      - venue-chat.tsx
    /lib             # API functions, utilities
    /hooks           # Custom React hooks

/server
  - index.ts         # Express server entry
  - routes.ts        # API endpoints (~2500 lines)
  - storage.ts       # DatabaseStorage class (Drizzle ORM)
  - utils.ts         # Input sanitization utilities
  - uploads.ts       # File upload handling (20MB limit)
  - stripeService.ts # Stripe operations

/shared
  - schema.ts        # Drizzle ORM models + Zod schemas
```

---

## Database Schema (PostgreSQL + Drizzle ORM)

### Core Tables

```typescript
// Users - supports both regular users and venue accounts
users = {
  id: serial PRIMARY KEY,
  username: text UNIQUE NOT NULL,
  password: text NOT NULL,
  userType: text DEFAULT 'user',     // 'user' | 'venue'
  datingMode: boolean DEFAULT false,
  isAdmin: boolean DEFAULT false,
  // Profile fields
  profilePictureUrl: text,
  bio: text,
  interests: text[],
  lookingFor: text[],
  occupation: text,
  age: integer,
  city: text,
  photoGallery: text[],
  profileModes: text[],              // ['Dating', 'Academic', 'Business', 'Social']
  citiesTraveled: text[],
  languages: text[],
  favoriteMusic: text,
  dislikes: text,
  funFact: text,
  // Privacy
  profileVisibility: text DEFAULT 'public',  // 'public' | 'private' | 'hidden'
  ghostMode: boolean DEFAULT false,
  // Venue-specific (when userType='venue')
  venueName: text,
  venueDescription: text,
  venueType: text,
  venueAddress: text,
  venueCity: text,
  venueImageUrl: text
}

// Venues
venues = {
  id: serial PRIMARY KEY,
  name: text NOT NULL,
  location: text NOT NULL,
  description: text NOT NULL,
  imageUrl: text NOT NULL,
  activeUsers: integer DEFAULT 0,
  isTrending: boolean DEFAULT false,
  venueType: text,                   // 'bar' | 'club' | 'cafe' | 'restaurant' | 'gym' | 'gallery'
  city: text,
  qrCode: text,
  checkInCode: text,                 // 6-char code for quick check-in
  latitude: text,
  longitude: text,
  ownerId: integer                   // FK to users.id
}

// Check-ins (2-hour auto-expiry)
checkIns = {
  id: serial PRIMARY KEY,
  displayName: text NOT NULL,
  status: text NOT NULL,             // User's status message
  tag: text,                         // Social tag (e.g., "Looking to meet people")
  mode: text DEFAULT 'chill',        // 'party' | 'chill' | 'network' | 'study' | 'explore'
  venueId: integer NOT NULL,
  boosted: boolean DEFAULT false,
  boostExpiry: timestamp,
  sessionId: text NOT NULL,          // Format: 'user-{userId}'
  createdAt: timestamp DEFAULT now()
}

// Reactions (waves, likes)
reactions = {
  id: serial PRIMARY KEY,
  fromUserId: text NOT NULL,         // Session ID
  toUserId: integer NOT NULL,        // Check-in ID
  type: text NOT NULL,               // 'wave' | 'like' | 'message'
  venueId: integer NOT NULL,
  createdAt: timestamp DEFAULT now()
}

// Matches (dating mode)
matches = {
  id: serial PRIMARY KEY,
  userId1: integer NOT NULL,
  userId2: integer NOT NULL,
  status: text NOT NULL,             // 'pending' | 'matched' | 'rejected'
  createdAt: timestamp DEFAULT now()
}

// Messages (venue chat)
messages = {
  id: serial PRIMARY KEY,
  venueId: integer NOT NULL,
  senderId: integer NOT NULL,
  content: text NOT NULL,
  reactions: text,                   // JSON: { "❤️": [1, 2], "🔥": [3] }
  createdAt: timestamp DEFAULT now()
}

// Direct Messages
directMessages = {
  id: serial PRIMARY KEY,
  fromUserId: integer NOT NULL,
  toUserId: integer NOT NULL,
  content: text NOT NULL,
  createdAt: timestamp DEFAULT now(),
  read: boolean DEFAULT false
}

// Stories (Tonight's Look - 24h expiry)
stories = {
  id: serial PRIMARY KEY,
  userId: integer NOT NULL,
  venueId: integer,
  imageUrl: text NOT NULL,
  caption: text,
  storyType: text DEFAULT 'user',    // 'user' | 'venue'
  createdAt: timestamp DEFAULT now(),
  expiresAt: timestamp NOT NULL
}

// Notifications
notifications = {
  id: serial PRIMARY KEY,
  userId: integer NOT NULL,
  type: text NOT NULL,               // 'message' | 'rsvp' | 'match' | 'reaction' | 'reservation'
  title: text NOT NULL,
  message: text NOT NULL,
  payload: text,                     // JSON extra data
  read: boolean DEFAULT false,
  createdAt: timestamp DEFAULT now()
}

// Events
events = {
  id: serial PRIMARY KEY,
  venueId: integer NOT NULL,
  title: text NOT NULL,
  description: text NOT NULL,
  imageUrl: text,
  eventDate: timestamp NOT NULL,
  createdAt: timestamp DEFAULT now()
}

// Reservations
reservations = {
  id: serial PRIMARY KEY,
  venueId: integer NOT NULL,
  userId: integer NOT NULL,
  date: timestamp NOT NULL,
  time: text NOT NULL,
  partySize: integer NOT NULL,
  notes: text,
  status: text DEFAULT 'requested',  // 'requested' | 'confirmed' | 'declined'
  createdAt: timestamp DEFAULT now()
}

// RSVPs
rsvps = {
  id: serial PRIMARY KEY,
  eventId: integer NOT NULL,
  userId: integer NOT NULL,
  status: text NOT NULL,             // 'going' | 'interested'
  createdAt: timestamp DEFAULT now()
}

// Recently Met (tracks venue overlaps)
recentlyMet = {
  id: serial PRIMARY KEY,
  userId: integer NOT NULL,
  metUserId: integer NOT NULL,
  venueId: integer NOT NULL,
  createdAt: timestamp DEFAULT now()
}

// Blocked Users
blockedUsers = {
  id: serial PRIMARY KEY,
  blockerId: integer NOT NULL,
  blockedUserId: integer NOT NULL,
  createdAt: timestamp DEFAULT now()
}

// Reports
reports = {
  id: serial PRIMARY KEY,
  reporterId: integer NOT NULL,
  reportedUserId: integer NOT NULL,
  reason: text NOT NULL,
  status: text DEFAULT 'pending',    // 'pending' | 'reviewed' | 'resolved'
  createdAt: timestamp DEFAULT now()
}
```

---

## API Routes Summary

### Authentication
```
POST /api/users              - Register (user or venue account)
POST /api/auth/login         - Login
GET  /api/auth/logout        - Logout
GET  /api/auth/user          - Get current user
DELETE /api/user/account     - Delete account (requires password)
```

### Venues
```
GET    /api/venues           - List all venues (with hotness scores)
GET    /api/venues/map       - Venues with coordinates for map
GET    /api/venues/:id       - Get venue details
POST   /api/venues           - Create venue (authenticated)
PUT    /api/venues/:id       - Update venue
DELETE /api/venues/:id       - Delete venue
GET    /api/venue/:id/users  - Get users at venue
GET    /api/venue/:id/qr     - Get QR code for venue
```

### Check-ins
```
POST   /api/checkin          - Check into venue
POST   /api/checkout         - Check out from venue
GET    /api/checkin/current  - Get current check-in
POST   /api/boost            - Boost profile (5 min)
```

### Interactions
```
POST   /api/reaction         - Send wave/like (24h cooldown)
GET    /api/reaction/can-send - Check if can send reaction
POST   /api/match            - Toggle dating match
GET    /api/matches          - Get user's matches
```

### Messages
```
GET    /api/venue/:id/messages      - Get venue chat messages
POST   /api/venue/:id/messages      - Send venue chat message
POST   /api/venue/:id/messages/:msgId/reactions - Add emoji reaction
GET    /api/messages/:userId        - Get DM conversation
POST   /api/messages/:userId        - Send DM (requires same venue)
GET    /api/can-dm/:userId          - Check if can DM user
```

### Stories
```
GET    /api/stories          - Get stories (with filters)
POST   /api/stories          - Create story (requires check-in)
DELETE /api/stories/:id      - Delete story
```

### Notifications
```
GET    /api/notifications         - Get notifications
GET    /api/notifications/count   - Get unread count
PUT    /api/notifications/:id/read - Mark as read
```

### Social Features
```
GET    /api/recently-met     - Users met at venues (24h)
POST   /api/block/:userId    - Block user
DELETE /api/block/:userId    - Unblock user
POST   /api/report           - Report user
```

### Events & Reservations
```
GET    /api/venue/:id/events      - Get venue events
POST   /api/events                - Create event
POST   /api/events/:id/rsvp       - RSVP to event
GET    /api/venue/:id/reservations - Get reservations
POST   /api/reservations          - Create reservation
PUT    /api/reservations/:id/status - Update status
```

### Admin
```
GET    /api/admin/users      - List all users
PUT    /api/admin/users/:id/ban - Ban user
GET    /api/admin/reports    - Get reports
PUT    /api/admin/reports/:id - Update report
POST   /api/announcements    - Create announcement
```

### Stripe
```
GET    /api/stripe/publishable-key - Get publishable key
GET    /api/stripe/products        - List products
POST   /api/stripe/checkout        - Create checkout session
POST   /api/stripe/portal          - Create customer portal
POST   /api/stripe/webhook         - Webhook endpoint
```

---

## Key Algorithms

### Hotness Score (Venue Ranking)
```typescript
// Components with weights
live = liveCheckIns * 2.2
maybe = interestedRSVPs * 1.2
resv = reservationsLast6h * 1.5
engage = (waves * 0.8) + (reactions * 0.6) + (dmStarts * 0.9) + (stories * 1.1)

// Time decay function
decay(hours) = exp(-hours / 3.0)

// Final score
hotnessScore = (live + maybe + resv + engage) * proximityBoost * decay(hoursSinceActivity)

// Top 3 venues marked as trending
```

### Wave/Reaction Cooldown
- 24-hour cooldown per sender-receiver pair
- Must be checked into same venue
- Creates notification on successful wave

### DM Restrictions
- Free tier: Both users must be at same venue
- Creates notification for recipient

### Recently Met Tracking
- On check-in, creates bidirectional entries for all users at venue
- Entries expire after 24 hours

---

## Design System

### Theme (PS5 × Pixel OS Hybrid)
```css
:root {
  --background: 240 10% 9%;           /* Charcoal */
  --foreground: 0 0% 98%;
  --accent-a: 183 100% 50%;           /* Cyan neon */
  --accent-b: 270 95% 65%;            /* Violet neon */
  --glow-a: 0 0% 100% / 0.08;
  --glow-b: 0 0% 100% / 0.04;
}

/* Dark mode first approach */
/* Glassmorphism cards */
.ps5-card-glass {
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
```

### Mode Colors
- Party 🎉: Pink (#F472B6)
- Chill 😎: Blue (#60A5FA)
- Network 💼: Purple (#A78BFA)
- Study 📚: Green (#34D399)
- Explore 🧭: Orange (#FB923C)

---

## Security Measures

### Input Sanitization
```typescript
// Normalizes whitespace and trims
sanitizeInput(input) → string | undefined
requiredField(input) → boolean

// Applied to all user inputs:
// - Registration (username, password, venue fields)
// - Check-in (displayName, status, tag)
// - Messages (content)
// - Stories (caption)
// - Reservations (notes)
```

### Session-based Auth
- Express-session with MemoryStore
- 24-hour session expiry
- Password stored in plaintext (TODO: hash)

---

## File Upload
- Max size: 20MB
- Stored in `/uploads` directory
- Served via `/uploads/*` static route

---

## Test Accounts
```
Username: timmy, Password: 13qeadzc@#WESDXC (admin)
Username: jimmy, Password: 13qeadzc@#WESDXC (user)
```

---

## Running the App
```bash
npm run dev     # Starts Express + Vite on port 5000
npm run db:push # Push schema changes to database
```

---

## Areas for Review

1. **Security**: Passwords stored in plaintext - needs hashing
2. **Performance**: Hotness score calculation runs on every venue list fetch
3. **Scalability**: Session store is in-memory
4. **Error Handling**: Some error cases may not be properly handled
5. **Type Safety**: Some `as any` casts in storage layer
6. **Testing**: No unit tests, only E2E playwright tests
7. **Code Organization**: routes.ts is ~2500 lines - could be split

---

*Generated for AI review on February 2, 2026*
