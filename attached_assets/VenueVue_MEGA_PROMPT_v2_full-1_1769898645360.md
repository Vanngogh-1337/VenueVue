Below is **MEGA PROMPT v2**. It **keeps all content** from the prior prompt (nothing removed), but upgrades it to be **more technical, more implementation-specific, more AI-to-AI**, adds an **Admin System Control + Reporting Dashboard**, and defines **responsible but effective** schedules for the validation/auto-fix loops.

It also uses **pseudo-code / programming syntax** to eliminate ambiguity without dumping full app code.

---

# VENUEVUE MEGA PROMPT v2 (6+ PAGES) — DO NOT RESTART — TECHNICAL EXECUTION + SYSTEM VALIDATION LOOPS

## PAGE 1/6 — Mission, Non-Negotiables, Roles, Guardrails, Build Contract

### 0) PRIME DIRECTIVE (DO NOT IGNORE)
You are operating as a **full-stack product engineering agent** on an existing project called **VenueVue**.  
**DO NOT restart the app. DO NOT rewrite from scratch.**  
You must **refactor and complete** the existing system toward the target state described below.

Target state: a mobile-first social platform blending:
- **Instagram/TikTok visual browsing**
- **Tinder-style intent signaling**
- **Real-time “in-venue only” interaction**
- **Venue monetization** (menus, reservations, call staff, ordering, analytics)
- **Admin operational tooling** + automated **Service Validator** to prevent regressions

### 1) DEFINITIONS (USE THESE TERMS CONSISTENTLY)
```text
User        := normal person account
Venue       := business account (bar/restaurant/gym/school/etc.)
Admin       := platform operator (Desmond) — must not be restricted from testing features
CheckIn     := presence record in a venue (manual / QR / future beacon)
BeaconMode  := current intent toggle controlling discovery + mini-profile relevance
TonightLook := ephemeral 24-hour user post (auto tags venue if checked in)
```

### 2) CORE RULES (REQUIRED)
1) **Cross-platform**: iOS Safari + Android Chrome + desktop.
2) **Mobile-first UI**: app-like, thumb-friendly.
3) **No URL-only uploads**: enforce local upload from device.
4) **Persistence**: all core objects persist across refresh/logout.
5) **Role separation**: venue accounts ≠ users; admin tools never public.
6) **Input crash protection**: whitespace/empty strings never crash.
7) **Fix-first policy**: fix broken core flows before adding features.

### 3) USER ROLES & PERMISSIONS (MANDATORY)
Use explicit RBAC; deny-by-default.

```pseudo
enum Role { USER, VENUE_OPERATOR, ADMIN }

permissions(Role.USER):
  - browse venues, map, stories
  - check in/out
  - wave / say hi / react
  - DM only users currently checked-in to same venue (unless premium)
  - post stories + TonightLook
  - make reservations, message venue staff (where enabled)

permissions(Role.VENUE_OPERATOR):
  - venue dashboard: reservations calendar, menu, stories, staff contact, order integration settings
  - view live attendance (who’s there)
  - repost TonightLook (if user consent)

permissions(Role.ADMIN):
  - all of the above
  - create/edit venues
  - edit user profiles (help upload photos, correct issues, reset modes)
  - moderate content (stories/messages)
  - system dashboards (logs/health/analytics)
  - override tools: force-check-in-out, replay events, quarantine corrupt objects
```

---

## PAGE 2/6 — Feature Recap + Must-Work List + Explicit Defects to Fix (with contracts)

### A) VENUE REGISTRATION & LISTING (FAIL)
**Observed**: Registering a venue does not add it to venue list/map.

**Required behavior**
```pseudo
onVenueSignup(form):
  assert role == VENUE_OPERATOR
  venueProfile = create Venue { name, category, address, geo, heroMediaId, capacityMax, operatorUserId }
  upsert VenueDirectoryIndex (venueId)
  publish MapMarker (venueId, geo)
  return venueId
```

**Location input requirements**
- GPS auto-fill: `navigator.geolocation.getCurrentPosition`
- Map pin picker: Mapbox/Leaflet (tap→lat/lng)
- Typed autocomplete: Google Places OR OSM Nominatim with debounced queries

```pseudo
AddressAutocomplete(query):
  if len(query) < 3: return []
  return provider.search(query)  // debounced 250-400ms
```

### B) UPLOADS: STORIES + TONIGHTLOOK + GALLERY (FAIL)
**Observed**: Story uploads fail for user & venue. TonightLook fails. Gallery missing. URL upload still present.

**Required**
```pseudo
uploadMedia(file):
  assert file.size <= 20MB
  assert file.type in [jpeg,png,webp,mp4]
  mediaId = Storage.put(file) -> returns stable URL + metadata
  DB.Media.insert({ mediaId, ownerId, ownerRole, createdAt })
  return mediaId
```

**Story**
```pseudo
createStory({ownerType, ownerId, venueId?, type, mediaId, caption?}):
  expiresAt = (type == TONIGHT_LOOK) ? now + 24h : now + 24h (or config)
  DB.Stories.insert({ ... , expiresAt })
```

**Hard rule**: Remove URL upload UI path entirely unless `adminDebug=true`.

### C) PROFILE PAGE WEAK / FLAT (NEEDS SOCIAL REBUILD)
**Observed**: looks like settings page; preselected bubbles above avatar; about fields not in mini-profile.

**Required profile sections**
```text
ProfileHeader: avatar, name, short status, stats row
ModeChips: Dating/Networking/Academic/Party/Chill
TonightLookCard: prominent, 24h, venue tag
GalleryGrid: 3 columns mobile
AboutCards: Personality / Work / Lifestyle (collapsible)
```

Mini-profile relevance contract:
```pseudo
renderMiniProfile(user, activeBeaconMode):
  fields = selectRelevantFields(user.about, activeBeaconMode)
  show: avatar, displayName, 2-3 key tags, 1 short about line, actions (wave, hi, DM if allowed)
```

### D) CHAT + INTERACTIONS BROKEN
**Observed**: waving fails; DM inconsistent (Timmy works, Jimmy fails); venue chat boring; avatars wrong; admin can’t interact.

**Required**
```pseudo
canDM(senderId, receiverId):
  if blockedEitherWay(senderId, receiverId): return false
  return shareSameActiveVenue(senderId, receiverId)  // must be true for free tier

sendWave(senderId, receiverId, venueId):
  assert shareSameActiveVenue(senderId, receiverId)
  assert not inCooldown(senderId, receiverId, 24h)
  DB.Interactions.insert({ type: WAVE, senderId, receiverId, venueId, createdAt })
  Notifications.push(receiverId, { type: WAVE, senderId, venueId })
```

Venue chat reactions:
```pseudo
reactToMessage(messageId, emoji, userId):
  DB.Messages.update(messageId, add userId to reactions[emoji])
```

### E) RESERVATIONS FAIL / NO NOTIFICATIONS / NO CALENDAR
**Required**
```pseudo
createReservation(userId, venueId, datetime, partySize, notes):
  DB.Reservations.insert({ status: REQUESTED, ... })
  Notifications.push(venue.operatorUserId, { type: RESERVATION_REQUEST, reservationId })
  Notifications.push(ADMIN, { type: RESERVATION_REQUEST, reservationId })
```

Venue calendar:
- Calendar view = query reservations by date range
- Auto-updated = real-time listener / polling

### F) RECENTLY MET FAIL
**Required**
```pseudo
shouldAddRecentlyMet(a,b):
  overlap = venueOverlapWithinDays(a,b,7)
  interacted = anyInteraction(a,b,7) // wave/hi/dm/reaction/profileTap
  return overlap && (strictMode ? interacted : true)
```

---

## PAGE 3/6 — UI/UX Target: PS5 × Pixel + Neon Trim + Clear Bubble Trim (anti-flat enforcement)

### 1) THEME TOKENS (REQUIRED)
Implement a single source of truth. Example token contract:

```css
:root {
  --bg-0: #0b0d10;
  --surface-1: rgba(255,255,255,0.04);
  --surface-2: rgba(255,255,255,0.06);
  --surface-3: rgba(255,255,255,0.09);
  --text-0: rgba(255,255,255,0.92);
  --text-1: rgba(255,255,255,0.72);
  --accent-a: #00e5ff; /* cyan */
  --accent-b: #a855f7; /* violet */
  --glow-a: 0 0 16px rgba(0,229,255,0.30);
  --glow-b: 0 0 16px rgba(168,85,247,0.30);
  --radius-lg: 20px;
}
```

Texture overlay contract:
```css
.backgroundTexture {
  background:
    radial-gradient(1200px 800px at 20% 0%, rgba(0,229,255,0.08), transparent 50%),
    radial-gradient(1200px 800px at 80% 20%, rgba(168,85,247,0.06), transparent 55%),
    url(noise.png); /* or css noise */
  opacity: 0.18; /* subtle */
  pointer-events: none;
}
```

### 2) COMPONENT RULES
- Cards = elevated surfaces + gentle blur optional
- Chips = glass pill with neon trim on active
- Active nav icon = glowing pill behind
- Animations: 120–240ms, ease-out; no janky transitions

### 3) REQUIRED SCREEN OUTCOMES
- Keep home quality; do not degrade it.
- Venue page must contain:
  - hero interior image
  - actions: Menu bubble, Call Staff bubble, Order bubble, Reserve bubble
  - “Who’s here” with real avatars
  - story row
- Profile must become media-first (TonightLook + Gallery visible)
- Chat must feel alive (reactions, avatars, timestamps)

### 4) UI CRASH PROTECTION
Global sanitize:
```pseudo
sanitizeInput(s):
  if s == null: return ""
  return s.replace(/\s+/g," ").trim()
```
And validation:
```pseudo
requiredField(s): return sanitizeInput(s).length > 0
```

---

## PAGE 4/6 — Data Model + API Contracts + Consistency Guarantees (no guesswork)

### 1) REQUIRED ENTITIES (PERSISTENT)
(Keep everything from v1, now with strict typing-like clarity)

```pseudo
User {
  id: string
  role: Role = USER
  displayName: string
  username: string
  avatarMediaId?: string
  galleryMediaIds: string[]
  about: {
    personality: { tags: string[], music: string[], travel: string[], languages: string[], funFacts: string[] }
    work: { title?: string, company?: string, industry?: string, skills: string[], links?: { linkedin?: string } }
    lifestyle: { vibeTags: string[], dislikes: string[], citiesVisited: string[] }
  }
  interests: string[]
  hereFor: string[]         // beacon intents
  modes: string[]           // toggles
  location: { city?: string, region?: string, country?: string, geo?: {lat:number,lng:number} }
  blockedUserIds: string[]
  createdAt: timestamp
  updatedAt: timestamp
}

Venue {
  id: string
  name: string
  category: string
  address: { line1, city, region, country, postal }
  geo: { lat:number, lng:number }
  heroMediaId?: string
  galleryMediaIds: string[]
  menu: MenuModel
  capacityMax: number
  operatorUserId: string
  createdAt, updatedAt
}

CheckIn {
  id: string
  venueId: string
  userId: string
  status: "checked_in" | "checked_out" | "maybe_coming"
  beaconMode: string
  timestampIn: timestamp
  timestampOut?: timestamp
}

Story {
  id: string
  ownerType: "user" | "venue"
  ownerId: string
  venueId?: string
  type: "general" | "tonight_look" | "repost"
  mediaId: string
  caption?: string
  createdAt: timestamp
  expiresAt: timestamp
}

Message {
  id: string
  threadId: string
  threadType: "venue_chat" | "dm"
  venueId?: string
  participants?: string[]
  senderId: string
  text: string
  mediaId?: string
  reactions: map<string, string[]> // emoji => userIds
  createdAt: timestamp
}

Reservation {
  id: string
  venueId: string
  userId: string
  datetime: timestamp
  partySize: number
  notes?: string
  status: "requested" | "confirmed" | "canceled"
  createdAt: timestamp
}

Notification {
  id: string
  recipientId: string // userId or adminId
  type: string
  payload: object
  readAt?: timestamp
  createdAt: timestamp
}
```

### 2) API CONTRACTS (MUST EXIST OR BE CREATED)
```pseudo
POST /auth/signup (role=user|venue)
POST /auth/login

POST /media/upload
GET  /media/:id

POST /venues
GET  /venues?near=lat,lng&radius=km
GET  /venues/:id
PATCH/venues/:id

POST /checkins
PATCH/checkins/:id (checkout/maybe)
GET  /venues/:id/attendance

POST /stories
GET  /stories?scope=user|venue&venueId=...&type=...
POST /stories/:id/react
DELETE /stories/:id (admin/owner)

POST /messages/dm
GET  /messages/dm?threadId=...
POST /messages/venue
GET  /messages/venue?venueId=...
POST /messages/:id/react

POST /reservations
GET  /reservations?venueId=...&range=...
PATCH/reservations/:id (confirm/cancel)

GET  /notifications
PATCH/notifications/:id (mark read)

ADMIN:
GET  /admin/users
PATCH/admin/users/:id
GET  /admin/venues
POST /admin/venues
PATCH/admin/venues/:id
GET  /admin/system/health
GET  /admin/system/reports
```

### 3) CONSISTENCY RULES
- displayName must render everywhere (no “user3” fallback)
- avatars must hydrate from `avatarMediaId`
- all list views must query persistent storage, not in-memory arrays

---

## PAGE 5/6 — Algorithms: Hot Venues, Capacity, Mini-Profile Relevance, and Sorting

### 1) HOTNESS SCORE (DETERMINISTIC + DECAY)
Inputs:
- liveCheckIns, maybeComing, recentReservations
- engagement (waves, DMs, reactions, story posts)
- distance

Pseudo:
```pseudo
decay(tHours): return exp(-tHours / 3.0) // fast decay

hotScore(venue, userGeo):
  d = distanceKm(userGeo, venue.geo)
  proximityBoost = clamp(1.8 - (d / 10), 0.4, 1.8)

  live = venue.liveCheckIns * 2.2
  maybe = venue.maybeComing * 1.2
  resv = venue.reservationsLast6h * 1.5
  engage = (venue.wavesLast2h*0.8) + (venue.reactionsLast2h*0.6) + (venue.dmStartsLast2h*0.9) + (venue.storyPostsLast2h*1.1)

  timeFactor = decay(hoursSince(venue.lastActivityAt))
  return (live + maybe + resv + engage) * proximityBoost * timeFactor
```

Home sections:
- “Hot Near You” = sort by hotScore, filter radius 25km
- “Trending Tonight” = ignore distance, boost engagement & live
- “Quiet Gems” = low live but high engagement ratio

### 2) CAPACITY / FULLNESS
```pseudo
expectedArrivals = maybeComing * arrivalConfidence
arrivalConfidence = if userWithin5km then 0.75 else 0.35
effectiveLoad = liveCheckIns + expectedArrivals

if effectiveLoad >= capacityMax:
  venue.status = "near_capacity" or "full"
  disable check-in; enable waitlist/maybe
```

### 3) MINI-PROFILE FIELD SELECTION (BASED ON BEACON)
```pseudo
selectRelevantFields(about, beaconMode):
  switch beaconMode:
    case "networking":
      return { title, company, industry, topSkills[3], languages[2] }
    case "dating":
      return { vibeTags[3], music[2], funFact, languages[2] }
    case "academic":
      return { program, interests[3], languages[2] }
    case "party":
      return { vibeTags[3], hereFor[2], groupStatus }
    default:
      return { vibeTags[2], interests[2], city }
```

---

## PAGE 6/6 — Compatibility, Multi-Round Simulations, Timing, Reporting, Completion Protocol, Service Validator + Admin System Dashboard

### A) RESPONSIBLE BUT EFFECTIVE CHECK/FAIL TIMING (NOT TOO SLOW, NOT TOO AGGRESSIVE)

**Service Validator schedule**
- Smoke checks (light): every **5 minutes**
- Core pipeline checks (uploads/messages/reservations): every **15 minutes**
- Full regression simulation: every **6 hours** OR manual trigger
- Overnight deep audit: once daily

Reasoning: 5–15 min catches regressions quickly without hammering the system.

### B) MULTI-ROUND SIMULATIONS (MANDATORY) + OUTPUT REPORTS EACH ROUND
Run rounds and produce a structured report object after each:

```pseudo
Report {
  round: number
  timestamp: ISO
  pass: boolean
  failures: [{ testId, severity, stepsToRepro, suspectedLayer, logsRef }]
  fixesApplied: [{ fixId, description, filesTouched, status }]
  rerunResult: pass|fail
}
```

**Round 1 — Smoke**
- create admin, 2 users, 1 venue operator
- verify nav, no whitespace crash, basic renders

**Round 2 — Upload Pipeline**
- profile pic upload from device
- gallery upload
- story upload
- TonightLook upload
- refresh; verify persistence

**Round 3 — Venue Presence**
- create venue; ensure it appears in directory + map
- users check in; who’s there shows real avatars

**Round 4 — Interaction**
- wave + notification
- DM both directions (fix Timmy/Jimmy inconsistency)
- venue chat reactions

**Round 5 — Reservations**
- create reservation; notify venue + admin; calendar entry visible

**Round 6 — Recently Met**
- overlap + interaction creates recently met record
- strict/loose modes verified

### C) FIX-ON-FAIL DIRECTIVE (MUST BE APPLIED)
If any test fails:
1) classify: UI vs API vs permissions vs persistence vs storage
2) patch minimal fix (do not refactor unrelated)
3) rerun the failed round

### D) ADMIN SYSTEM CONTROL + REPORTING DASHBOARD (NEW — REQUIRED)
Create an admin-only “System Control Center” with:

**1) System Health Overview**
- Status cards:
  - Upload Service: OK/FAIL (last check time)
  - Story Service: OK/FAIL
  - Chat Service: OK/FAIL
  - Reservations: OK/FAIL
  - Venue Directory Index: OK/FAIL
  - Geo/Map: OK/FAIL
  - Notifications: OK/FAIL
- Each card links to:
  - latest validator logs
  - last 10 failures
  - “run tests now” button

**2) Reports**
- Daily summary report:
  - total signups (user/venue)
  - total check-ins
  - reservations count
  - messages count
  - story posts count
- Error heatmap:
  - by endpoint
  - by UI screen
- Export options: JSON/CSV (admin only)

**3) Controls**
- Manual triggers:
  - Run Smoke Test
  - Run Upload Pipeline Test
  - Run Chat/DM Test
  - Run Reservations Test
  - Run Full Regression
- Tools:
  - Force rebuild venue directory index
  - Re-hydrate displayName cache for chat messages
  - Quarantine corrupt stories/media
  - Reset user mode chips/bubbles
  - Force check-out a stuck check-in

Access control:
```pseudo
if currentUser.role != ADMIN: deny (403)
```

### E) SERVICE VALIDATOR “ADMIN BOT” (AUTO-CHECK + AUTO-CORRECT)
Implement a validator service that:
- executes test plans on schedule
- writes reports to DB (admin view)
- attempts safe auto-remediation

**Auto-remediation rules**
```pseudo
if VenueOperator exists && VenueProfile missing:
  create VenueProfile skeleton and link operatorUserId

if Story exists && mediaId missing or media not found:
  mark story.status="quarantined" and remove from feed

if Message sender displayName missing:
  hydrate from User.displayName and update message cache

if any input string contains only whitespace:
  sanitize on write and on read (double guard)
```

Safety:
- Never delete silently; quarantine and log.

### F) COMPLETION PROTOCOL (“DONE” DEFINITION)
You may only declare completion after:
- venue signup publishes to list + map
- device uploads work (no URL path)
- stories + TonightLook + gallery all persist
- chat works bi-directionally across users
- wave works + notifications
- reservations notify venue + admin + appear in calendar
- recently met works based on overlap+interaction
- mini-profile shows relevant fields per beacon mode
- admin can create/edit venues; edit user/venue profiles; assist with menus/photos
- all 6 rounds pass on Android + iOS

### FINAL OUTPUT REQUIRED
1) Module change summary (Uploads, Chat, Reservations, Venue Index, Profile UI, Admin Dashboard, Validator)
2) Round reports 1–6 (structured)
3) Remaining known issues: exact component/file pointers + next actions

**DO NOT STOP EARLY. DO NOT CLAIM DONE WITHOUT RUNNING ALL ROUNDS.**

---

## UI REFERENCE CONFIRMATION (PS5 × Pixel)
Use the screenshots as inspiration:
- deep rounded cards
- subtle depth and gradient wash
- icon-first navigation
- premium dark with gentle highlights
- not flat; enforce elevation tiers + trims + motion

---

### Extra: Why AI should elaborate these points
Yes—**a good agent will elaborate**, but only if the prompt provides:
- **hard contracts** (data models, endpoints, permissions)
- **simulation rounds** with pass/fail criteria
- **tokenized design system** so UI doesn’t drift
- **service validator** to prevent regressions

This v2 prompt includes those, so the agent has a “railroad track” to follow.

---

If you want, I can also produce a **separate “UI-only Mega Prompt”** that is purely: tokens + components + motion timings + spacing scale + icon set + exact layouts per page (so the design can’t flatten again).
