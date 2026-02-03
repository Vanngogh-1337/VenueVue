# VenueVue API Contract Documentation

**Last Updated:** February 03, 2026  
**Version:** 1.0.0

This document provides comprehensive documentation for all API endpoints in the VenueVue platform, organized by functional category.

## Table of Contents

1. [Authentication](#authentication)
2. [Users](#users)
3. [Venues](#venues)
4. [Check-ins & Reactions](#check-ins--reactions)
5. [Venue Operations](#venue-operations)
6. [Stories](#stories)
7. [Messaging](#messaging)
8. [Dating](#dating)
9. [Admin](#admin)
10. [Social Features](#social-features)
11. [Events & RSVPs](#events--rsvps)
12. [Test Helpers](#test-helpers-dev-only)

---

## Authentication

### POST /api/users

Register a new user (standard or venue owner)

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | POST |
| **Content-Type** | application/json |

**Request Body:**

```json
{
  "username": "string (required, unique)",
  "password": "string (required, min 8 chars)",
  "email": "string (required, valid email)",
  "userType": "user | venue (optional, default: 'user')",
  "venueName": "string (required if userType='venue')",
  "venueDescription": "string (required if userType='venue')",
  "venueType": "bar | club | cafe | restaurant | gym | school | gallery",
  "venueAddress": "string (required if userType='venue')",
  "venueCity": "string (required if userType='venue')",
  "venueImageUrl": "string (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `{ success: true, message: "User registered successfully", userId: number, username: string, userType: string }` |
| 400 | `{ success: false, message: string }` |
| 409 | `{ success: false, message: "Username already exists" }` |
| 500 | `{ success: false, message: "Failed to register user" }` |

**Example Response (201):**

```json
{
  "success": true,
  "message": "User registered successfully",
  "userId": 42,
  "username": "john_doe",
  "userType": "user"
}
```

---

### POST /api/auth/login

Authenticate user and create session

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | POST |

**Request Body:**

```json
{
  "username": "string (required)",
  "password": "string (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ ok: true, success: true, userId: number, username: string }` |
| 400 | `{ ok: false, code: "AUTH_MISSING_FIELDS" }` |
| 401 | `{ ok: false, code: "AUTH_INVALID" }` |
| 500 | `{ ok: false, code: "AUTH_GENERIC" }` |

**Example Response (200):**

```json
{
  "ok": true,
  "success": true,
  "userId": 42,
  "username": "john_doe"
}
```

---

### GET /api/auth/logout

Clear session and logout user

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Logged out successfully" }` |
| 500 | `{ success: false, message: "Failed to logout" }` |

---

### GET /api/auth/user

Get currently authenticated user

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, user: User (without password) }` |
| 401 | `{ success: false, message: "Not authenticated" }` |
| 404 | `{ success: false, message: "User not found" }` |
| 500 | `{ success: false, message: "Failed to authenticate" }` |

**Example Response (200):**

```json
{
  "success": true,
  "user": {
    "id": 42,
    "username": "john_doe",
    "email": "john@example.com",
    "displayName": "John Doe",
    "profilePictureUrl": "https://...",
    "bio": "Software engineer",
    "city": "San Francisco",
    "age": 28,
    "datingMode": false,
    "isAdmin": false,
    "role": "user"
  }
}
```

---

### POST /api/auth/request-password-reset

Request password reset token (rate limited to 5 requests per minute per IP)

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | POST |
| **Rate Limit** | 5 requests per minute per IP |

**Request Body:**

```json
{
  "email": "string (required, valid email)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "If an account exists with that email, you will receive reset instructions." }` |
| 400 | `{ success: false, message: "Email is required" }` |
| 429 | `{ success: false, message: "Too many requests. Please try again later." }` |
| 500 | `{ success: false, message: "Failed to process password reset request" }` |

---

### POST /api/auth/reset-password

Reset password using token (rate limited to 5 requests per minute per IP)

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | POST |
| **Rate Limit** | 5 requests per minute per IP |

**Request Body:**

```json
{
  "token": "string (required, from email link)",
  "newPassword": "string (required, min 8 chars)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Password has been reset successfully" }` |
| 400 | `{ success: false, message: "Token and new password are required" \| "Invalid or expired reset token" \| "Reset token has expired" \| "Reset token has already been used" }` |
| 429 | `{ success: false, message: "Too many requests. Please try again later." }` |
| 500 | `{ success: false, message: "Failed to reset password" }` |

---

### DELETE /api/user/account

Delete user account (requires password confirmation)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**Request Body:**

```json
{
  "password": "string (required, user's password)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Account deleted successfully" }` |
| 400 | `{ success: false, message: "Password is required to delete account" }` |
| 401 | `{ success: false, message: "Incorrect password" }` |
| 404 | `{ success: false, message: "User not found" }` |
| 500 | `{ success: false, message: "Failed to delete account" }` |

---

## Users

### GET /api/user/:id

Get user profile by ID

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `id` (number): User ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User (without password, respects privacy settings)` |
| 400 | `{ message: "Invalid user ID" }` |
| 403 | `{ message: "This profile is hidden" \| "This profile is private" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to fetch user" }` |

---

### GET /api/user/current

Get authenticated user's current check-in status

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `CheckIn { id, displayName, status, mode, venueId, createdAt, ... }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Not checked in" }` |
| 500 | `{ message: "Failed to fetch current user" }` |

---

### GET /api/users/:userId/public-profile

Get user's public profile (respects visibility settings)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `userId` (number): User ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ id, username, displayName, profilePictureUrl, bio, interests, occupation, company, city, age, relationshipStatus, lookingFor, followers, following }` |
| 400 | `{ message: "Invalid user ID" }` |
| 403 | `{ message: "This profile is hidden" \| "This profile is private" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to fetch public profile" }` |

---

### PUT /api/user/profile

Update user profile

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PUT |

**Request Body:**

```json
{
  "displayName": "string (optional)",
  "profilePictureUrl": "string (optional)",
  "bio": "string (optional)",
  "interests": ["string"] (optional),
  "lookingFor": ["string"] (optional),
  "occupation": "string (optional)",
  "company": "string (optional)",
  "education": "string (optional)",
  "age": "number (optional)",
  "city": "string (optional)",
  "photoGallery": ["string"] (optional),
  "profileModes": ["string"] (optional),
  "citiesTraveled": ["string"] (optional),
  "languages": ["string"] (optional)",
  "favoriteMusic": "string (optional)",
  "dislikes": "string (optional)",
  "funFact": "string (optional)",
  "relationshipStatus": "string (optional)",
  "followerApprovalRequired": "boolean (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User (updated)` |
| 400 | `{ message: "Invalid profile data", errors: [...] }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to update profile" }` |

---

### POST /api/user/photos

Upload photos to user profile

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |
| **Content-Type** | multipart/form-data |

**Request Parameters:**

- `photos` (file array, max 10): Image files to upload

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, urls: [string] }` |
| 400 | `{ success: false, message: "No files provided" }` |
| 500 | `{ success: false, message: "Failed to upload photos" }` |

---

### GET /api/users/me/media

Get authenticated user's media gallery

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `UserMedia[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch media" }` |

---

### POST /api/users/me/media

Upload media to user gallery

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |
| **Content-Type** | multipart/form-data |

**Request Parameters:**

- `photos` (file array, max 10): Image/video files to upload

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `UserMedia[]` |
| 400 | `{ message: "No files provided" }` |
| 500 | `{ message: "Failed to upload media" }` |

---

### DELETE /api/users/me/media/:mediaId

Delete media from user gallery

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `mediaId` (number): Media ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Media deleted successfully" }` |
| 404 | `{ success: false, message: "Media not found" }` |
| 500 | `{ success: false, message: "Failed to delete media" }` |

---

### PUT /api/user/privacy

Update user privacy settings

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PUT |

**Request Body:**

```json
{
  "profileVisibility": "public | private | hidden (optional)",
  "ghostMode": "boolean (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User (updated)` |
| 400 | `{ message: "Invalid privacy settings" }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to update privacy settings" }` |

---

### GET /api/search/users

Search for users by username or displayName

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Query Parameters:**

- `q` (string): Search query

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User[]` |
| 400 | `{ message: "Search query is required" }` |
| 500 | `{ message: "Failed to search users" }` |

---

## Venues

### GET /api/venues

List all venues with hotness scores

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Venue[] (with hotnessScore, liveCheckIns, trending status, etc.)` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch venues" }` |

**Example Response (200):**

```json
[
  {
    "id": 1,
    "name": "The Urban Lounge",
    "location": "Downtown, 123 Main St",
    "description": "A trendy lounge with live music",
    "imageUrl": "https://...",
    "activeUsers": 15,
    "isTrending": true,
    "venueType": "lounge",
    "city": "New York",
    "hotnessScore": 87.5,
    "liveCheckIns": 15,
    "maybeComing": 8,
    "lastActivityAt": "2026-02-03T10:30:00Z"
  }
]
```

---

### GET /api/venues/:id

Get venue details

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `id` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Venue` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to fetch venue" }` |

---

### POST /api/venues

Create a new venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Request Body:**

```json
{
  "name": "string (required)",
  "location": "string (required)",
  "description": "string (required)",
  "imageUrl": "string (required)",
  "venueType": "string (optional)",
  "city": "string (optional)",
  "latitude": "string (optional)",
  "longitude": "string (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `Venue` |
| 400 | `{ message: "Invalid venue data", errors: [...] }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to create venue" }` |

---

### PUT /api/venues/:id

Update venue details

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PUT |

**URL Parameters:**

- `id` (number): Venue ID

**Request Body:**

```json
{
  "name": "string (optional)",
  "location": "string (optional)",
  "description": "string (optional)",
  "imageUrl": "string (optional)",
  "venueType": "string (optional)",
  "city": "string (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Venue` |
| 400 | `{ message: "Invalid venue data", errors: [...] }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to update venue" }` |

---

### DELETE /api/venues/:id

Delete venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `id` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 204 | (empty response) |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to delete venue" }` |

---

### GET /api/venues/map

Get venues with map coordinates

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ id, name, location, latitude, longitude, activeUsers, isTrending, venueType, city, imageUrl }[]` |
| 500 | `{ message: "Failed to fetch map venues" }` |

---

### GET /api/venue/:id/users

Get users currently checked into venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `id` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `CheckIn[] (with profilePictureUrl, excludes ghost mode users)` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch users at venue" }` |

---

### GET /api/venue/:id/qr

Get or generate QR code for venue check-in

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `id` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ qrCode: string (data URL), checkInCode: string }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to generate QR code" }` |

---

### POST /api/venues/:venueId/like

Like/save a venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Venue liked" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue not found" \| "Already liked" }` |
| 500 | `{ success: false, message: "Failed to like venue" }` |

---

### DELETE /api/venues/:venueId/like

Unlike/remove saved venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `venueId` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Venue unliked" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue not found" \| "Not liked" }` |
| 500 | `{ success: false, message: "Failed to unlike venue" }` |

---

### GET /api/venues/:venueId/like

Check if user has liked venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ liked: boolean }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to check venue like status" }` |

---

### GET /api/users/me/liked-venues

Get user's liked/saved venues

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Venue[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch liked venues" }` |

---

### GET /api/search/venues

Search venues by name, location, or type

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Query Parameters:**

- `q` (string): Search query
- `city` (string, optional): Filter by city
- `type` (string, optional): Filter by venue type

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Venue[]` |
| 400 | `{ message: "Search query is required" }` |
| 500 | `{ message: "Failed to search venues" }` |

---

## Check-ins & Reactions

### POST /api/checkin

Check in to a venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Request Body:**

```json
{
  "venueId": "number (required)",
  "status": "string (optional)",
  "tag": "string (optional)",
  "mode": "party | chill | network | study | explore (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `CheckIn { id, displayName, status, tag, mode, venueId, createdAt, ... }` |
| 400 | `{ message: "Invalid check-in data", errors: [...] }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to check in" }` |

---

### POST /api/checkin/code

Check in using venue check-in code

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Request Body:**

```json
{
  "code": "string (required, uppercase)",
  "status": "string (optional)",
  "tag": "string (optional)",
  "mode": "party | chill | network | study | explore (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `{ checkIn: CheckIn, venue: Venue }` |
| 400 | `{ message: "Check-in code is required" }` |
| 401 | `{ message: "Authentication required" \| "User not found" }` |
| 404 | `{ message: "Invalid check-in code" }` |
| 500 | `{ message: "Failed to check in" }` |

---

### GET /api/user/:id/checkin

Get user's check-in status

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `id` (number): User ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `CheckIn` |
| 400 | `{ message: "Invalid user ID" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not checked in" }` |
| 500 | `{ message: "Failed to fetch user check-in" }` |

---

### POST /api/checkout

Check out from venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Checked out successfully" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Not checked in" }` |
| 500 | `{ message: "Failed to check out" }` |

---

### POST /api/boost

Boost check-in visibility (temporary)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `CheckIn (with boost status)` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Not checked in" }` |
| 500 | `{ message: "Failed to boost check-in" }` |

---

### POST /api/reaction

Create a reaction (wave, like, message intent)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Request Body:**

```json
{
  "toUserId": "number (required, check-in ID)",
  "type": "wave | like | message (required)",
  "venueId": "number (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `Reaction { id, fromUserId, toUserId, type, venueId, createdAt }` |
| 400 | `{ message: "Invalid reaction data" }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to create reaction" }` |

---

## Venue Operations

### GET /api/venues/:venueId/team

List venue team members

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `VenueTeamMember[] { id, userId, role, status, createdAt, ... }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to fetch team members" }` |

---

### POST /api/venues/:venueId/team/invite

Invite user to venue team

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "userId": "number (required)",
  "role": "owner | manager | staff (optional, default: staff)",
  "email": "string (optional, for email invite)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `VenueTeamMember` |
| 400 | `{ message: "Invalid invite data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 409 | `{ message: "User already on team" }` |
| 500 | `{ message: "Failed to invite team member" }` |

---

### PATCH /api/venues/:venueId/team/:memberId

Update venue team member

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PATCH |

**URL Parameters:**

- `venueId` (number): Venue ID
- `memberId` (number): Team member ID

**Request Body:**

```json
{
  "role": "owner | manager | staff (optional)",
  "status": "active | invited | disabled (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `VenueTeamMember` |
| 400 | `{ message: "Invalid update data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Team member not found" }` |
| 500 | `{ message: "Failed to update team member" }` |

---

### DELETE /api/venues/:venueId/team/:memberId

Remove venue team member

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `venueId` (number): Venue ID
- `memberId` (number): Team member ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Team member removed" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Team member not found" }` |
| 500 | `{ message: "Failed to remove team member" }` |

---

### POST /api/venues/:venueId/transfer-ownership

Transfer venue ownership to another user

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "newOwnerId": "number (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Ownership transferred" }` |
| 400 | `{ message: "Invalid owner ID" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Only current owner can transfer" }` |
| 404 | `{ message: "Venue or user not found" }` |
| 500 | `{ message: "Failed to transfer ownership" }` |

---

### GET /api/venues/:venueId/ops/reservations

List venue reservations

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Query Parameters:**

- `status` (string, optional): Filter by status (requested, confirmed, seated, completed, cancelled, no_show)
- `dateFrom` (string, optional): ISO date
- `dateTo` (string, optional): ISO date

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsReservation[] { id, venueId, guestName, partySize, datetimeStart, status, ... }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to fetch reservations" }` |

---

### POST /api/venues/:venueId/ops/reservations

Create reservation

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "guestName": "string (required)",
  "guestUserId": "number (optional)",
  "partySize": "number (required)",
  "datetimeStart": "ISO datetime (required)",
  "datetimeEnd": "ISO datetime (required)",
  "contactPhone": "string (optional)",
  "contactEmail": "string (optional)",
  "notes": "string (optional)",
  "source": "user | staff | admin (optional, default: user)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `OpsReservation` |
| 400 | `{ message: "Invalid reservation data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to create reservation" }` |

---

### GET /api/venues/:venueId/ops/reservations/:id

Get reservation details

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Reservation ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsReservation` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Reservation not found" }` |
| 500 | `{ message: "Failed to fetch reservation" }` |

---

### PATCH /api/venues/:venueId/ops/reservations/:id

Update reservation

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PATCH |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Reservation ID

**Request Body:**

```json
{
  "status": "requested | confirmed | seated | completed | cancelled | no_show (optional)",
  "tableId": "number (optional)",
  "notes": "string (optional)",
  "partySize": "number (optional)",
  "datetimeStart": "ISO datetime (optional)",
  "datetimeEnd": "ISO datetime (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsReservation` |
| 400 | `{ message: "Invalid update data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Reservation not found" }` |
| 500 | `{ message: "Failed to update reservation" }` |

---

### POST /api/venues/:venueId/ops/reservations/:id/checkin

Check in a reservation (seat guest)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Reservation ID

**Request Body:**

```json
{
  "tableId": "number (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsReservation (status: seated)` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Reservation not found" }` |
| 500 | `{ message: "Failed to check in reservation" }` |

---

### POST /api/venues/:venueId/ops/reservations/:id/complete

Mark reservation as completed

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Reservation ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsReservation (status: completed)` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Reservation not found" }` |
| 500 | `{ message: "Failed to complete reservation" }` |

---

### GET /api/venues/:venueId/ops/tables

List venue tables

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsTable[] { id, venueId, tableNumber, capacity, status, positionX, positionY, ... }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to fetch tables" }` |

---

### POST /api/venues/:venueId/ops/tables

Create table

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "tableNumber": "string (required)",
  "capacity": "number (optional, default: 4)",
  "positionX": "number (optional)",
  "positionY": "number (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `OpsTable` |
| 400 | `{ message: "Invalid table data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to create table" }` |

---

### PATCH /api/venues/:venueId/ops/tables/:id

Update table

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PATCH |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Table ID

**Request Body:**

```json
{
  "tableNumber": "string (optional)",
  "capacity": "number (optional)",
  "status": "available | occupied | reserved | cleaning (optional)",
  "positionX": "number (optional)",
  "positionY": "number (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsTable` |
| 400 | `{ message: "Invalid update data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Table not found" }` |
| 500 | `{ message: "Failed to update table" }` |

---

### DELETE /api/venues/:venueId/ops/tables/:id

Delete table

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Table ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Table deleted" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Table not found" }` |
| 500 | `{ message: "Failed to delete table" }` |

---

### POST /api/venues/:venueId/ops/tables/:id/assign

Assign table to reservation

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Table ID

**Request Body:**

```json
{
  "reservationId": "number (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsTable (with reservation assigned)` |
| 400 | `{ message: "Invalid data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Table or reservation not found" }` |
| 500 | `{ message: "Failed to assign table" }` |

---

### GET /api/venues/:venueId/ops/requests

List service requests

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Query Parameters:**

- `status` (string, optional): Filter by status

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsServiceRequest[]` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to fetch service requests" }` |

---

### POST /api/venues/:venueId/ops/requests

Create service request

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "tableId": "number (optional)",
  "requestType": "waiter | water | check | help | other (required)",
  "notes": "string (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `OpsServiceRequest { id, venueId, tableId, requestType, status, notes, createdAt, ... }` |
| 400 | `{ message: "Invalid request data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to create service request" }` |

---

### PATCH /api/venues/:venueId/ops/requests/:id

Update service request status

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PATCH |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Request ID

**Request Body:**

```json
{
  "status": "pending | acknowledged | in_progress | completed | cancelled (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsServiceRequest` |
| 400 | `{ message: "Invalid status" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Service request not found" }` |
| 500 | `{ message: "Failed to update service request" }` |

---

### GET /api/venues/:venueId/ops/orders

List orders

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Query Parameters:**

- `status` (string, optional): Filter by status

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OrderTicket[]` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to fetch orders" }` |

---

### POST /api/venues/:venueId/ops/orders

Create order

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "tableId": "number (optional)",
  "items": [{ "name": "string", "qty": "number", "notes": "string (optional)" }] (required)",
  "notes": "string (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `OrderTicket { id, venueId, tableId, items, status, subtotal, tax, total, ... }` |
| 400 | `{ message: "Invalid order data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to create order" }` |

---

### PATCH /api/venues/:venueId/ops/orders/:id

Update order status

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PATCH |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Order ID

**Request Body:**

```json
{
  "status": "pending | preparing | ready | served | paid | cancelled (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OrderTicket` |
| 400 | `{ message: "Invalid status" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Order not found" }` |
| 500 | `{ message: "Failed to update order" }` |

---

### GET /api/venues/:venueId/ops/events

List venue events for ops

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsVenueEvent[]` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to fetch events" }` |

---

### POST /api/venues/:venueId/ops/events

Create venue event

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "title": "string (required)",
  "description": "string (required)",
  "startTime": "ISO datetime (required)",
  "durationMinutes": "number (optional, default: 120)",
  "recurrenceRule": "string (optional)",
  "coverImageUrl": "string (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `OpsVenueEvent` |
| 400 | `{ message: "Invalid event data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 500 | `{ message: "Failed to create event" }` |

---

### PATCH /api/venues/:venueId/ops/events/:id

Update venue event

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PATCH |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Event ID

**Request Body:**

```json
{
  "title": "string (optional)",
  "description": "string (optional)",
  "startTime": "ISO datetime (optional)",
  "durationMinutes": "number (optional)",
  "recurrenceRule": "string (optional)",
  "coverImageUrl": "string (optional)",
  "isActive": "boolean (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `OpsVenueEvent` |
| 400 | `{ message: "Invalid update data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Event not found" }` |
| 500 | `{ message: "Failed to update event" }` |

---

### POST /api/venues/:venueId/ops/events/:id/cancel

Cancel venue event

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID
- `id` (number): Event ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Event cancelled" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Event not found" }` |
| 500 | `{ message: "Failed to cancel event" }` |

---

### GET /api/venues/:venueId/settings/toggles

Get venue service toggles

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `VenueServiceToggle { venueId, reservationsEnabled, seatingEnabled, orderingEnabled, serviceRequestsEnabled, eventsEnabled, ... }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to fetch toggles" }` |

---

### PATCH /api/venues/:venueId/settings/toggles

Update venue service toggles

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PATCH |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "reservationsEnabled": "boolean (optional)",
  "seatingEnabled": "boolean (optional)",
  "orderingEnabled": "boolean (optional)",
  "serviceRequestsEnabled": "boolean (optional)",
  "eventsEnabled": "boolean (optional)",
  "beaconingInVenueEnabled": "boolean (optional)",
  "modeToggleInVenueEnabled": "boolean (optional)",
  "deliveryEnabled": "boolean (optional)",
  "rideshareIntegrationEnabled": "boolean (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `VenueServiceToggle` |
| 400 | `{ message: "Invalid toggle data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to update toggles" }` |

---

## Stories

### POST /api/stories

Create a story

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |
| **Content-Type** | multipart/form-data |

**Request Parameters:**

- `image` (file, required): Image file
- `caption` (string, optional): Story caption
- `venueId` (number, optional): Venue ID for venue story
- `storyType` (user | venue, optional): Story type

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `Story { id, userId, venueId, imageUrl, caption, storyType, createdAt, expiresAt }` |
| 400 | `{ message: "No image provided" }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to create story" }` |

---

### GET /api/stories

List active stories

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Query Parameters:**

- `venueId` (number, optional): Filter by venue
- `userId` (number, optional): Filter by user

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Story[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch stories" }` |

---

### DELETE /api/stories/:id

Delete a story

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `id` (number): Story ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Story deleted" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Unauthorized" }` |
| 404 | `{ message: "Story not found" }` |
| 500 | `{ message: "Failed to delete story" }` |

---

### POST /api/stories/:storyId/react

React to a story with emoji

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `storyId` (number): Story ID

**Request Body:**

```json
{
  "emoji": "string (required, emoji character)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `{ success: true, message: "Reaction added" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Story not found" }` |
| 500 | `{ message: "Failed to add reaction" }` |

---

### GET /api/stories/:storyId/reactions

Get story reactions

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `storyId` (number): Story ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Record<string, number>` (emoji -> count) |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Story not found" }` |
| 500 | `{ message: "Failed to fetch reactions" }` |

---

### POST /api/stories/:storyId/reply

Reply to a story (creates DM)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `storyId` (number): Story ID

**Request Body:**

```json
{
  "text": "string (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `{ success: true, message: "Reply sent", conversationStarted: boolean }` |
| 400 | `{ message: "Reply text is required" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Story not found" }` |
| 500 | `{ message: "Failed to send reply" }` |

---

## Messaging

### POST /api/dm

Send direct message

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Request Body:**

```json
{
  "toUserId": "number (required)",
  "content": "string (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `DirectMessage { id, fromUserId, toUserId, content, createdAt, read }` |
| 400 | `{ message: "Invalid message data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Cannot message this user" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to send message" }` |

---

### GET /api/dm/:userId

Get direct message conversation

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `userId` (number): Other user ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `DirectMessage[]` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to fetch messages" }` |

---

### GET /api/conversations

Get user's conversations

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ userId: number, lastMessage: DirectMessage, unreadCount: number }[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch conversations" }` |

---

### GET /api/dm/unread-count

Get unread message count

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ count: number }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch unread count" }` |

---

### PUT /api/dm/:userId/read

Mark conversation messages as read

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PUT |

**URL Parameters:**

- `userId` (number): Other user ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Messages marked as read" }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to mark messages as read" }` |

---

### GET /api/message-requests

Get pending message requests

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ request: MessageRequest, user: User }[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch message requests" }` |

---

### PUT /api/message-requests/:id/accept

Accept message request

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PUT |

**URL Parameters:**

- `id` (number): Message request ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Message request accepted" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Message request not found" }` |
| 500 | `{ message: "Failed to accept message request" }` |

---

### PUT /api/message-requests/:id/decline

Decline message request

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PUT |

**URL Parameters:**

- `id` (number): Message request ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Message request declined" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Message request not found" }` |
| 500 | `{ message: "Failed to decline message request" }` |

---

### POST /api/venue/:venueId/messages

Send message in venue chat

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID

**Request Body:**

```json
{
  "content": "string (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `Message { id, venueId, senderId, content, reactions, createdAt }` |
| 400 | `{ message: "Invalid message data" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to send message" }` |

---

### GET /api/venue/:venueId/messages

Get venue chat messages

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Query Parameters:**

- `limit` (number, optional): Message limit

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Message[]` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to fetch messages" }` |

---

### POST /api/venue/:venueId/messages/:messageId/react

Add reaction to venue message

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `venueId` (number): Venue ID
- `messageId` (number): Message ID

**Request Body:**

```json
{
  "emoji": "string (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Message (with updated reactions)` |
| 400 | `{ message: "Invalid reaction data" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue or message not found" }` |
| 500 | `{ message: "Failed to add reaction" }` |

---

## Dating

### POST /api/dating/toggle

Toggle dating mode

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ datingMode: boolean }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to toggle dating mode" }` |

---

### POST /api/dating/like

Like, pass, or superlike a user

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**Request Body:**

```json
{
  "targetUserId": "number (required)",
  "type": "like | pass | superlike (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: boolean, isMatch: boolean, matchedUser?: { id, displayName, profilePictureUrl } }` |
| 400 | `{ message: "Invalid like data" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to process like" }` |

---

### GET /api/dating/matches

Get user's matches

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Match[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch matches" }` |

---

### GET /api/dating/candidates

Get dating candidates

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Query Parameters:**

- `limit` (number, optional): Candidate limit

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User[]` |
| 401 | `{ message: "Authentication required" }` |
| 400 | `{ message: "Dating mode not enabled" }` |
| 500 | `{ message: "Failed to fetch candidates" }` |

---

## Admin

### GET /api/admin/stats

Get system-wide statistics

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ totalUsers, totalVenues, activeCheckIns, totalMatches, storiesCount, ... }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 500 | `{ message: "Failed to fetch stats" }` |

---

### GET /api/admin/users

List all users with admin filters

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | GET |

**Query Parameters:**

- `limit` (number, optional): Result limit
- `offset` (number, optional): Result offset

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User[]` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 500 | `{ message: "Failed to fetch users" }` |

---

### PUT /api/admin/users/:id

Update user (admin)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | PUT |

**URL Parameters:**

- `id` (number): User ID

**Request Body:**

```json
{
  "isAdmin": "boolean (optional)",
  "role": "super_admin | org_admin | moderator | support | user (optional)",
  "displayName": "string (optional)",
  "bio": "string (optional)",
  "datingMode": "boolean (optional)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User` |
| 400 | `{ message: "Invalid user data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to update user" }` |

---

### PUT /api/admin/users/:id/admin

Toggle user admin status

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | PUT |

**URL Parameters:**

- `id` (number): User ID

**Request Body:**

```json
{
  "isAdmin": "boolean (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User (with updated isAdmin)` |
| 400 | `{ message: "Invalid data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to toggle admin status" }` |

---

### GET /api/admin/venues

List all venues (admin)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | GET |

**Query Parameters:**

- `limit` (number, optional): Result limit
- `offset` (number, optional): Result offset

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Venue[]` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 500 | `{ message: "Failed to fetch venues" }` |

---

### GET /api/admin/top-venues

Get top trending venues

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Venue[]` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 500 | `{ message: "Failed to fetch top venues" }` |

---

### GET /api/admin/reports

List user reports

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Report[]` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 500 | `{ message: "Failed to fetch reports" }` |

---

### PUT /api/admin/reports/:id

Update report status

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | PUT |

**URL Parameters:**

- `id` (number): Report ID

**Request Body:**

```json
{
  "status": "pending | reviewed | resolved | dismissed (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Report` |
| 400 | `{ message: "Invalid status" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 404 | `{ message: "Report not found" }` |
| 500 | `{ message: "Failed to update report" }` |

---

### GET /api/admin/moderation/queue

Get moderation queue (flagged content)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ stories, messages, media, userProfiles }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 500 | `{ message: "Failed to fetch moderation queue" }` |

---

### POST /api/admin/moderation/:contentType/:id/action

Take moderation action

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | POST |

**URL Parameters:**

- `contentType` (story | message | media | profile): Content type
- `id` (number): Content ID

**Request Body:**

```json
{
  "action": "delete | flag | warn | suspend (required)",
  "reason": "string (optional)",
  "duration": "number (optional, for suspension)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Action completed" }` |
| 400 | `{ message: "Invalid action" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 404 | `{ message: "Content not found" }` |
| 500 | `{ message: "Failed to take action" }` |

---

### GET /api/admin/messages

List all messages (admin)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | GET |

**Query Parameters:**

- `limit` (number, optional): Result limit

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Message[]` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 500 | `{ message: "Failed to fetch messages" }` |

---

### DELETE /api/admin/messages/:id

Delete message (admin)

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `id` (number): Message ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Message deleted" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 404 | `{ message: "Message not found" }` |
| 500 | `{ message: "Failed to delete message" }` |

---

### POST /api/admin/announcement

Create global announcement

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | POST |

**Request Body:**

```json
{
  "content": "string (required)",
  "venueId": "number (optional, for venue-specific)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `Announcement` |
| 400 | `{ message: "Invalid announcement data" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |
| 500 | `{ message: "Failed to create announcement" }` |

---

### GET /api/announcements/:venueId

Get announcements for venue

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `venueId` (number): Venue ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Announcement[]` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Venue not found" }` |
| 500 | `{ message: "Failed to fetch announcements" }` |

---

## Social Features

### POST /api/user/:id/block

Block a user

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `id` (number): User ID to block

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `{ success: true, message: "User blocked" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" }` |
| 409 | `{ message: "Already blocked" }` |
| 500 | `{ message: "Failed to block user" }` |

---

### DELETE /api/user/:id/block

Unblock a user

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `id` (number): User ID to unblock

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "User unblocked" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" \| "Not blocked" }` |
| 500 | `{ message: "Failed to unblock user" }` |

---

### GET /api/user/blocked

Get list of blocked users

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `BlockedUser[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch blocked users" }` |

---

### POST /api/user/:id/report

Report a user

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `id` (number): User ID to report

**Request Body:**

```json
{
  "reason": "string (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `Report` |
| 400 | `{ message: "Reason is required" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" }` |
| 409 | `{ message: "Already reported" }` |
| 500 | `{ message: "Failed to report user" }` |

---

### GET /api/recently-met

Get recently met users

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ id, userId, metUserId, venueId, createdAt }[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch recently met" }` |

---

### POST /api/follow/:userId

Follow a user

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `userId` (number): User ID to follow

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `{ success: true, message: "Follow request sent", status: "approved | pending" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" }` |
| 409 | `{ message: "Already following" }` |
| 500 | `{ message: "Failed to follow user" }` |

---

### DELETE /api/follow/:userId

Unfollow a user

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | DELETE |

**URL Parameters:**

- `userId` (number): User ID to unfollow

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Unfollowed user" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" \| "Not following" }` |
| 500 | `{ message: "Failed to unfollow user" }` |

---

### GET /api/follow/requests

Get pending follow requests

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ follow: Follow, user: User }[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch follow requests" }` |

---

### PATCH /api/follow/requests/:followId

Approve/decline follow request

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PATCH |

**URL Parameters:**

- `followId` (number): Follow request ID

**Request Body:**

```json
{
  "status": "approved | declined (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Follow request processed" }` |
| 400 | `{ message: "Invalid status" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Follow request not found" }` |
| 500 | `{ message: "Failed to process follow request" }` |

---

### GET /api/follow/counts

Get user's follower/following counts

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ followers: number, following: number }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch follow counts" }` |

---

### GET /api/followers/:userId

Get user's followers

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | GET |

**URL Parameters:**

- `userId` (number): User ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User[]` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to fetch followers" }` |

---

### GET /api/following/:userId

Get users that a user is following

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | GET |

**URL Parameters:**

- `userId` (number): User ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `User[]` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to fetch following" }` |

---

### GET /api/follow/status/:userId

Check follow status with user

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `userId` (number): User ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ following: boolean, followedBy: boolean, status: "approved | pending | none" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "User not found" }` |
| 500 | `{ message: "Failed to check follow status" }` |

---

### GET /api/notifications

Get user notifications

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Notification[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch notifications" }` |

---

### GET /api/notifications/count

Get unread notification count

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ count: number }` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch notification count" }` |

---

### PUT /api/notifications/:id/read

Mark notification as read

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | PUT |

**URL Parameters:**

- `id` (number): Notification ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Notification` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Notification not found" }` |
| 500 | `{ message: "Failed to mark notification as read" }` |

---

## Events & RSVPs

### GET /api/events/:id

Get event details

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `id` (number): Event ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Event` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Event not found" }` |
| 500 | `{ message: "Failed to fetch event" }` |

---

### POST /api/events/:id/rsvp

RSVP to an event

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | POST |

**URL Parameters:**

- `id` (number): Event ID

**Request Body:**

```json
{
  "status": "interested | going | not_going (required)"
}
```

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 201 | `Rsvp` |
| 400 | `{ message: "Invalid RSVP status" }` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Event not found" }` |
| 500 | `{ message: "Failed to create RSVP" }` |

---

### GET /api/events/:id/rsvps

Get RSVPs for event

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**URL Parameters:**

- `id` (number): Event ID

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Rsvp[]` |
| 401 | `{ message: "Authentication required" }` |
| 404 | `{ message: "Event not found" }` |
| 500 | `{ message: "Failed to fetch RSVPs" }` |

---

### GET /api/user/rsvps

Get user's RSVPs

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `Rsvp[]` |
| 401 | `{ message: "Authentication required" }` |
| 500 | `{ message: "Failed to fetch user RSVPs" }` |

---

## Test Helpers (Dev Only)

### GET /test/health

Health check endpoint

| Property | Value |
|----------|-------|
| **Authentication Required** | No |
| **HTTP Method** | GET |
| **Environment** | Development only |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ status: "ok", timestamp: ISO datetime }` |

---

### POST /test/reset-db

Reset database to initial state

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | POST |
| **Environment** | Development only |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Database reset" }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |

---

### POST /test/seed

Seed database with test data

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **Role Required** | Admin |
| **HTTP Method** | POST |
| **Environment** | Development only |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ success: true, message: "Database seeded", data: {...} }` |
| 401 | `{ message: "Authentication required" }` |
| 403 | `{ message: "Admin access required" }` |

---

### GET /test/state

Get current database state

| Property | Value |
|----------|-------|
| **Authentication Required** | Yes |
| **HTTP Method** | GET |
| **Environment** | Development only |

**Response Schemas:**

| Status | Schema |
|--------|--------|
| 200 | `{ users: number, venues: number, checkIns: number, stories: number, ... }` |
| 401 | `{ message: "Authentication required" }` |

---

## Common Response Patterns

### Error Response Format

All errors follow this pattern:

```json
{
  "success": false,
  "message": "Human-readable error message",
  "errors": [
    {
      "field": "fieldName",
      "message": "Field-specific error message"
    }
  ]
}
```

### Pagination (Where Applicable)

```json
{
  "data": [...],
  "pagination": {
    "total": 100,
    "limit": 20,
    "offset": 0,
    "hasMore": true
  }
}
```

### Authentication Headers

- **Session-based:** Use `Cookie` header (automatically handled by browser)
- **Bearer Token:** Use `Authorization: Bearer <token>` header

---

## Rate Limiting

- Password reset endpoints: **5 requests per minute per IP**
- General endpoints: **100 requests per minute per user**
- File uploads: **10 MB max per file, 100 MB max per request**

---

## Status Codes Reference

| Code | Meaning |
|------|---------|
| 200 | OK - Request succeeded |
| 201 | Created - Resource created |
| 204 | No Content - Success with no response body |
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Authentication required |
| 403 | Forbidden - Insufficient permissions |
| 404 | Not Found - Resource doesn't exist |
| 409 | Conflict - Resource already exists |
| 429 | Too Many Requests - Rate limit exceeded |
| 500 | Internal Server Error - Server error |

---

**Version History:**
- v1.0.0 (2026-02-03) - Initial comprehensive API documentation
