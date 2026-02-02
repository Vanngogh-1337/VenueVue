# VenueVue Stack Audit + Bug Root Cause Analysis

## Date: February 2, 2026

## 1. Stack Identification

### Frontend
- **Framework**: React 18 with TypeScript
- **Router**: wouter (lightweight React router)
- **Styling**: Tailwind CSS + shadcn/ui components
- **State Management**: TanStack Query v5
- **UI Components**: Custom components + shadcn/ui primitives

### Backend
- **Runtime**: Node.js with Express
- **ORM**: Drizzle ORM
- **Database**: PostgreSQL (Neon-backed)
- **Auth**: Express-session with cookie-based sessions
- **Payments**: Stripe integration

### Current Routes
- `/` - Home (login/register)
- `/profile` - User's own profile dashboard
- `/user/:id` - View other user's profile (by numeric ID)
- `/settings` - Account settings page (exists!)
- `/chat/:userId` - Direct messaging
- `/venues` - Venue listing
- `/venue/:id` - Venue detail + check-in
- `/stories` - Browse stories
- `/following` - People following
- `/recently-met` - Recently encountered users
- `/inbox` - Messages + notifications

## 2. Root Cause Analysis

### Issue A: "View Profile" Routing
**Current State**: Routes use `/user/:id` with numeric IDs
**Potential Issues**:
- Some components may link incorrectly or not at all
- user-profile-modal.tsx now has View Profile CTA (fixed in recent commit)
- Need to verify all profile links use consistent routing

**Recommendation**: Keep `/user/:id` pattern but ensure ALL "View Profile" links consistently use it

### Issue B: Messaging Failures
**Current State**: 
- `sendDirectMessage` API exists
- Error handling shows generic "Failed to send message"
- No server-side correlationId for debugging

**Root Causes**:
- Missing detailed error logging on server
- No message reactions per-message (only venue chat has reactions column)

**Recommendation**:
- Add correlationId to API requests
- Add reactions column to direct_messages table

### Issue C: Upload Pipeline
**Current State**:
- `ImageUpload` component exists with `<input type="file" accept="image/*">`
- Supports camera capture on mobile (`capture="environment"`)
- Uses `/api/upload` endpoint

**Verification Needed**:
- Ensure no URL-only input fields exist
- Verify persistence after refresh

### Issue D: Stories Viewer
**Current State**:
- `StoriesCarousel` opens stories in Dialog overlay (correct!)
- Uses `showViewer` state + Dialog component
- NOT opening raw image page

**Status**: ✅ Already implemented correctly

### Issue E: Profile Layout
**Current State**:
- Profile page exists with mode bubbles, stats, gallery
- Uses custom CSS classes (profile-page, profile-header-card, etc.)
- Missing proper data-testid attributes for gates

**Issues**:
- Layout needs PS5 Activity Cards floating design
- Missing some sections (Currently At card, proper separation)
- No data-testid attributes for automated testing

## 3. Schema Status

### Existing Fields (Good)
- Users: username, profilePictureUrl, bio, interests, lookingFor, occupation, city, age
- Extended: profileModes, citiesTraveled, languages, favoriteMusic, dislikes, funFact
- relationshipStatus (just added)
- photoGallery array

### Missing/Needs Addition
- `displayName` field (currently using username)
- `handle` field for canonical /u/:handle routing (optional)
- Follow system table
- Message requests table
- DM reactions

## 4. Files Requiring Changes

### Phase 1 - Routing
- `client/src/App.tsx` - Add /u/:handle route (optional)
- All components with "View Profile" links

### Phase 2 - Profile UI Rebuild
- `client/src/pages/profile.tsx` - Complete redesign with Activity Cards
- `client/src/index.css` - PS5/Pixel OS styling

### Phase 3 - Data Model
- `shared/schema.ts` - Add displayName, follows table
- `server/storage.ts` - New methods

### Phase 4 - Uploads
- `client/src/components/image-upload.tsx` - Verify no URL inputs
- Remove any URL-only upload fields

### Phase 5 - Stories Viewer
- Add data-testid="story-viewer-overlay"
- Implement Peek & Pop preview

### Phase 7 - Messaging
- Add reactions to direct_messages table
- Improve error logging

### Phase 8 - Theme
- Verify site-wide theme toggle works

## 5. Gate Testing Requirements

### G0 - Explore/Home Locked
- Create baseline screenshot/DOM structure
- Verify no changes after profile rebuild

### G1 - Routing Gate
- Test View Profile from: venue bubbles, following list, story author, chat header

### G2 - Upload Gate  
- Verify file input only (no URL)
- Test persistence after refresh

### G3 - Stories Viewer Gate
- Verify overlay opens (not raw image)
- Check for data-testid="story-viewer-overlay"

### G4 - Messaging Gate
- Two accounts exchange messages
- Verify sender names correct
- Test reactions

### G5 - Profile Layout Gate
- Required data-testid attributes:
  - profile-identity-card
  - profile-tonightslook-card
  - profile-about-card
  - profile-modes-card
  - profile-interests-card
  - profile-gallery-card
  - profile-currentlyat-card
- Verify /profile has no "Delete Account"
- Verify /settings has account management
