import { apiRequest } from "./queryClient";
import type { Venue, CheckIn, InsertVenue, InsertCheckIn, InsertReaction, UpdateUserProfile, UpdateUserPrivacy, BlockedUser, Report } from "@shared/schema";

// Extended type for venue users with profile picture and beacon status
export type CheckInWithProfile = CheckIn & { 
  profilePictureUrl: string | null;
  beaconEnabled?: boolean;
  beaconMode?: string | null;
  bio?: string | null;
  interests?: string[];
  lookingFor?: string[];
  photoGallery?: string[];
  city?: string | null;
  age?: number | null;
  occupation?: string | null;
  company?: string | null;
  username?: string;
};

// Venue API
export async function getVenues() {
  const res = await fetch('/api/venues', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch venues');
  return res.json() as Promise<Venue[]>;
}

export async function getVenue(id: number) {
  const res = await fetch(`/api/venues/${id}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch venue');
  return res.json() as Promise<Venue>;
}

export async function createVenue(venue: InsertVenue) {
  const res = await apiRequest('POST', '/api/venues', venue);
  return res.json() as Promise<Venue>;
}

export async function updateVenue(id: number, venue: Partial<InsertVenue>) {
  const res = await apiRequest('PUT', `/api/venues/${id}`, venue);
  return res.json() as Promise<Venue>;
}

export async function deleteVenue(id: number) {
  await apiRequest('DELETE', `/api/venues/${id}`);
  return true;
}

// Check-in API
export async function getVenueUsers(venueId: number) {
  const res = await fetch(`/api/venue/${venueId}/users`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch users at venue');
  return res.json() as Promise<CheckInWithProfile[]>;
}

export async function checkIn(checkInData: Omit<InsertCheckIn, "sessionId" | "displayName"> & { mode?: string }) {
  const res = await apiRequest('POST', '/api/checkin', checkInData);
  return res.json() as Promise<CheckIn>;
}

export async function getCurrentUser() {
  const res = await fetch('/api/user/current', { credentials: 'include' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Failed to fetch current user');
  return res.json() as Promise<CheckIn>;
}

export async function boostProfile() {
  const res = await apiRequest('POST', '/api/boost', {});
  return res.json() as Promise<CheckIn>;
}

export async function checkOut() {
  await apiRequest('POST', '/api/checkout', {});
  return true;
}

// Reaction API
export async function createReaction(reaction: Omit<InsertReaction, "fromUserId">) {
  const res = await fetch('/api/reaction', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(reaction),
    credentials: 'include',
  });
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({ message: 'Failed to send reaction' }));
    throw new Error(data.message || 'Failed to send reaction');
  }
  
  return res.json();
}

// Dating API
export async function toggleDatingMode() {
  const res = await apiRequest('POST', '/api/dating/toggle', {});
  return res.json();
}

export async function likeUser(targetUserId: number) {
  const res = await apiRequest('POST', '/api/dating/like', { targetUserId });
  return res.json();
}

export interface DatingCandidate {
  id: number;
  username: string;
  displayName: string | null;
  profilePictureUrl: string | null;
  bio: string | null;
  city: string | null;
  occupation: string | null;
  interests: string[] | null;
  age: number | null;
  photoGallery: string[] | null;
}

export async function getDatingCandidates(limit: number = 20): Promise<DatingCandidate[]> {
  const res = await fetch(`/api/dating/candidates?limit=${limit}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch dating candidates');
  return res.json();
}

export interface DatingLikeResponse {
  success: boolean;
  isMatch: boolean;
  matchedUser?: {
    id: number;
    displayName: string;
    profilePictureUrl: string | null;
  };
  currentUser?: {
    id: number;
    displayName: string;
    profilePictureUrl: string | null;
  };
}

export async function swipeDating(targetUserId: number, type: 'like' | 'pass' | 'superlike'): Promise<DatingLikeResponse> {
  const res = await apiRequest('POST', '/api/dating/like', { targetUserId, type });
  return res.json();
}

export async function getMatches() {
  const res = await fetch('/api/dating/matches', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch matches');
  return res.json();
}

// Venue Messaging API
export async function sendVenueMessage(venueId: number, content: string) {
  const res = await apiRequest('POST', `/api/venue/${venueId}/messages`, { content });
  return res.json();
}

export async function getVenueMessages(venueId: number) {
  const res = await fetch(`/api/venue/${venueId}/messages`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch venue messages');
  const data = await res.json();
  return data.messages || data;
}

export async function toggleMessageReaction(venueId: number, messageId: number, emoji: string) {
  const res = await apiRequest('POST', `/api/venue/${venueId}/messages/${messageId}/react`, { emoji });
  return res.json();
}

// Direct Messaging API
export async function sendDirectMessage(toUserId: number, content: string) {
  const res = await apiRequest('POST', '/api/dm', { toUserId, content });
  return res.json();
}

export async function getDirectMessages(userId: number) {
  const res = await fetch(`/api/dm/${userId}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch direct messages');
  return res.json();
}

export async function getConversations() {
  const res = await fetch('/api/conversations', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch conversations');
  return res.json();
}

export async function getUnreadMessageCount() {
  const res = await fetch('/api/dm/unread-count', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch unread count');
  return res.json() as Promise<{ count: number }>;
}

export async function markMessagesAsRead(userId: number) {
  const res = await apiRequest('PUT', `/api/dm/${userId}/read`, {});
  return res.json();
}

// Admin API
export async function createAnnouncement(venueId: number | null, content: string) {
  if (venueId) {
    const res = await apiRequest('POST', `/api/venues/${venueId}/announcements`, { content });
    return res.json();
  }
  const res = await apiRequest('POST', '/api/admin/announcement', { venueId, content });
  return res.json();
}

export async function getAnnouncements(venueId: number | string) {
  const res = await fetch(`/api/announcements/${venueId}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch announcements');
  return res.json();
}

export async function getVenueStats(venueId: number) {
  const res = await fetch(`/api/venues/${venueId}/stats`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch venue stats');
  return res.json();
}

export async function banUser(userId: number) {
  const res = await apiRequest('POST', `/api/admin/users/${userId}/ban`, {});
  return res.json();
}

export async function getAllCheckIns() {
  const res = await fetch('/api/admin/checkins', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch check-ins');
  return res.json();
}

export async function getAllUsers() {
  const res = await fetch('/api/admin/users', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

export async function adminUpdateUser(userId: number, updates: { profilePictureUrl?: string; bio?: string }) {
  const res = await apiRequest('PUT', `/api/admin/users/${userId}`, updates);
  return res.json();
}

export async function toggleAdminStatus(userId: number, isAdmin: boolean) {
  const res = await apiRequest('PUT', `/api/admin/users/${userId}/admin`, { isAdmin });
  return res.json();
}

export async function getAllReservations() {
  const res = await fetch('/api/admin/reservations', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch reservations');
  return res.json();
}

export async function updateReservationStatus(reservationId: number, status: 'pending' | 'confirmed' | 'cancelled') {
  const res = await apiRequest('PUT', `/api/admin/reservations/${reservationId}`, { status });
  return res.json();
}

export async function getAllMessages(limit?: number) {
  const url = limit ? `/api/admin/messages?limit=${limit}` : '/api/admin/messages';
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch messages');
  return res.json();
}

export async function deleteMessage(messageId: number) {
  const res = await apiRequest('DELETE', `/api/admin/messages/${messageId}`);
  return res.json();
}

export async function adminDeleteUser(userId: number): Promise<void> {
  const res = await apiRequest('DELETE', `/api/admin/users/${userId}`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || 'Failed to delete user');
  }
}

export async function updateUserProfile(profile: UpdateUserProfile) {
  const res = await apiRequest('PUT', '/api/user/profile', profile);
  return res.json();
}

export async function updateBeaconState(enabled: boolean, mode: 'dating' | 'business' | 'academic' | 'social') {
  const res = await apiRequest('PUT', '/api/user/beacon', { enabled, mode });
  return res.json() as Promise<{ success: boolean; beaconEnabled: boolean; beaconMode: string }>;
}

export async function getUserById(userId: number) {
  const res = await fetch(`/api/user/${userId}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch user');
  return res.json();
}

export interface PublicProfile {
  id: number;
  username: string;
  displayName: string | null;
  profilePictureUrl: string | null;
  bio: string | null;
  interests: string[];
  occupation: string | null;
  company: string | null;
  city: string | null;
  age: number | null;
  relationshipStatus: string | null;
  lookingFor: string[] | null;
  profileModes: string[] | null;
  photoGallery: string[] | null;
  followerCount: number;
  followingCount: number;
  education: string | null;
  languages: string[] | null;
  citiesTraveled: string[] | null;
  favoriteMusic: string | null;
  funFact: string | null;
  dislikes: string | null;
  energyTags: string[] | null;
}

export async function getPublicProfile(userId: number): Promise<PublicProfile> {
  const res = await fetch(`/api/users/${userId}/public-profile`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch public profile');
  return res.json();
}

export async function getUserCheckIn(userId: number) {
  const res = await fetch(`/api/user/${userId}/checkin`, { credentials: 'include' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Failed to fetch user check-in');
  return res.json() as Promise<CheckIn>;
}

// Event API
export async function getVenueEvents(venueId: number) {
  const res = await fetch(`/api/venue/${venueId}/events`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch events');
  return res.json();
}

export async function createVenueEvent(venueId: number, eventData: { title: string; description: string; imageUrl?: string; eventDate: string }) {
  const res = await apiRequest('POST', `/api/venue/${venueId}/events`, eventData);
  return res.json();
}

export async function getEvent(eventId: number) {
  const res = await fetch(`/api/events/${eventId}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch event');
  return res.json();
}

// RSVP API
export async function createRSVP(eventId: number, status: 'going' | 'interested' | 'not_going') {
  const res = await apiRequest('POST', `/api/events/${eventId}/rsvp`, { status });
  return res.json();
}

export async function getEventRSVPs(eventId: number) {
  const res = await fetch(`/api/events/${eventId}/rsvps`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch RSVPs');
  return res.json();
}

export async function getUserRSVPs() {
  const res = await fetch('/api/user/rsvps', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch RSVPs');
  return res.json();
}

// Reservation API
export async function createReservation(venueId: number, reservationData: { date: string; time: string; partySize: number; notes?: string }) {
  const res = await apiRequest('POST', `/api/venue/${venueId}/reservations`, reservationData);
  return res.json();
}

export async function getUserReservations() {
  const res = await fetch('/api/user/reservations', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch reservations');
  return res.json();
}

export async function getVenueReservations(venueId: number) {
  const res = await fetch(`/api/venue/${venueId}/reservations`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch reservations');
  return res.json();
}

// Block API
export async function blockUser(userId: number) {
  const res = await apiRequest('POST', `/api/user/${userId}/block`, {});
  return res.json();
}

export async function unblockUser(userId: number) {
  const res = await apiRequest('DELETE', `/api/user/${userId}/block`);
  return res.json();
}

export async function getBlockedUsers() {
  const res = await fetch('/api/user/blocked', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch blocked users');
  return res.json() as Promise<BlockedUser[]>;
}

// Report API
export async function reportUser(userId: number, reason: string) {
  const res = await apiRequest('POST', `/api/user/${userId}/report`, { reason });
  return res.json();
}

export async function getReports() {
  const res = await fetch('/api/admin/reports', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch reports');
  return res.json() as Promise<Report[]>;
}

export async function updateReportStatus(reportId: number, status: string) {
  const res = await apiRequest('PUT', `/api/admin/reports/${reportId}`, { status });
  return res.json();
}

// Privacy API
export async function updateUserPrivacy(privacy: UpdateUserPrivacy) {
  const res = await apiRequest('PUT', '/api/user/privacy', privacy);
  return res.json();
}

// Account API
export async function deleteAccount(password: string) {
  const res = await apiRequest('DELETE', '/api/user/account', { password });
  return res.json();
}

// QR Code API
export async function getVenueQRCode(venueId: number) {
  const res = await fetch(`/api/venue/${venueId}/qr`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to get QR code');
  return res.json() as Promise<{ qrCode: string; checkInCode: string }>;
}

export async function checkInWithCode(code: string, status?: string, tag?: string, mode?: string) {
  const res = await apiRequest('POST', '/api/checkin/code', { code, status, tag, mode });
  return res.json();
}

// Story API (Tonight's Look)
export async function createStory(imageUrl: string, caption?: string, venueId?: number, mediaType?: string, videoDuration?: number, authorType?: 'user' | 'venue', authorVenueId?: number) {
  const res = await apiRequest('POST', '/api/stories', { imageUrl, caption, venueId, mediaType: mediaType || 'image', videoDuration: videoDuration || null, authorType: authorType || 'user', authorVenueId: authorVenueId || null });
  return res.json();
}

// Managed Venues API
export async function getManagedVenues(): Promise<{ venues: Array<{ id: number; name: string; imageUrl?: string }> }> {
  const res = await fetch('/api/user/managed-venues', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch managed venues');
  return res.json();
}

export async function getStories(params?: { venueId?: number; userId?: number }) {
  const queryParams = new URLSearchParams();
  if (params?.venueId) queryParams.set('venueId', params.venueId.toString());
  if (params?.userId) queryParams.set('userId', params.userId.toString());
  const url = `/api/stories${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch stories');
  return res.json();
}

export async function deleteStory(storyId: number) {
  const res = await apiRequest('DELETE', `/api/stories/${storyId}`);
  return res.json();
}

// Notification API
export async function getNotifications() {
  const res = await fetch('/api/notifications', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch notifications');
  return res.json();
}

export async function getUnreadNotificationCount() {
  const res = await fetch('/api/notifications/count', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch notification count');
  return res.json() as Promise<{ count: number }>;
}

export async function markNotificationRead(notificationId: number) {
  const res = await apiRequest('PUT', `/api/notifications/${notificationId}/read`, {});
  return res.json();
}

export async function markAllNotificationsRead() {
  const res = await apiRequest('PUT', '/api/notifications/mark-all-read', {});
  return res.json() as Promise<{ success: boolean; markedCount: number }>;
}

// Recently Met API
export async function getRecentlyMet() {
  const res = await fetch('/api/recently-met', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch recently met');
  return res.json();
}

// Map API
export async function getMapVenues() {
  const res = await fetch('/api/venues/map', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch map venues');
  return res.json();
}

// Stripe API
export async function getStripePublishableKey() {
  const res = await fetch('/api/stripe/publishable-key', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to get Stripe publishable key');
  return res.json() as Promise<{ publishableKey: string }>;
}

export async function getStripeProducts() {
  const res = await fetch('/api/stripe/products', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch products');
  return res.json();
}

export async function createStripeCheckout(priceId: string, productType: string) {
  const res = await apiRequest('POST', '/api/stripe/checkout', { priceId, productType });
  return res.json() as Promise<{ url: string }>;
}

export async function createStripePortalSession() {
  const res = await apiRequest('POST', '/api/stripe/portal', {});
  return res.json() as Promise<{ url: string }>;
}

// Follow API
export async function followUser(userId: number) {
  const res = await apiRequest('POST', `/api/follow/${userId}`, {});
  return res.json();
}

export async function unfollowUser(userId: number) {
  const res = await apiRequest('DELETE', `/api/follow/${userId}`, {});
  return res.json();
}

export async function getFollowers(userId: number) {
  const res = await fetch(`/api/followers/${userId}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch followers');
  return res.json();
}

export async function getFollowing(userId: number) {
  const res = await fetch(`/api/following/${userId}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch following');
  return res.json();
}

export interface FollowRelationship {
  relationship: 'none' | 'following' | 'requested' | 'incoming_request' | 'blocked';
  followId?: number;
  contactAccepted: boolean;
  isFollowing: boolean;
  isMutual: boolean;
  followerCount: number;
  followingCount: number;
}

export async function getFollowStatus(userId: number): Promise<FollowRelationship> {
  const res = await fetch(`/api/follow/status/${userId}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch follow status');
  return res.json();
}

export async function acceptFollowRequest(followId: number) {
  const res = await apiRequest('PATCH', `/api/follow/requests/${followId}`, { action: 'accept' });
  return res.json();
}

export async function declineFollowRequest(followId: number) {
  const res = await apiRequest('PATCH', `/api/follow/requests/${followId}`, { action: 'decline' });
  return res.json();
}

export async function blockFollowUser(userId: number) {
  const res = await apiRequest('POST', `/api/follow/block/${userId}`, {});
  return res.json();
}

export interface MessageRequestWithUser {
  id: number;
  fromUserId: number;
  toUserId: number;
  status: string;
  createdAt: string;
  fromUsername: string;
  fromProfilePicture: string | null;
}

export interface SentMessageRequest {
  id: number;
  toUserId: number;
  toUsername: string;
  toProfilePicture: string | null;
  status: string;
  createdAt: string;
}

export async function getMessageRequests() {
  const res = await fetch('/api/message-requests', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch message requests');
  return res.json() as Promise<MessageRequestWithUser[]>;
}

export async function getSentMessageRequests() {
  const res = await fetch('/api/message-requests/sent', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch sent message requests');
  return res.json() as Promise<SentMessageRequest[]>;
}

export async function acceptMessageRequest(requestId: number) {
  const res = await apiRequest('PUT', `/api/message-requests/${requestId}/accept`, {});
  return res.json();
}

export async function declineMessageRequest(requestId: number) {
  const res = await apiRequest('PUT', `/api/message-requests/${requestId}/decline`, {});
  return res.json();
}

// Beacon Discovery API
export interface BeaconCandidate {
  id: number;
  username: string;
  displayName: string | null;
  profilePictureUrl: string | null;
  bio: string | null;
  age: number | null;
  city: string | null;
  interests: string[] | null;
  lookingFor: string[] | null;
  occupation: string | null;
  company: string | null;
  education: string | null;
  languages: string[] | null;
  citiesTraveled: string[] | null;
  dislikes: string | null;
  funFact: string | null;
  beaconMode: string | null;
  liked: boolean;
  photoGallery: string[] | null;
  relationshipStatus: string | null;
  favoriteMusic: string | null;
  modeProfilePacks: string | null;
  energyTags: string[] | null;
  aboutShort: string | null;
  latitude: number | null;
  longitude: number | null;
  lastSeenAt: string | null;
  boosted: boolean;
}

export async function getBeaconCandidates(params?: { radius?: number; seed?: number; limit?: number; mode?: string }) {
  const searchParams = new URLSearchParams();
  if (params?.mode) searchParams.set('mode', params.mode);
  if (params?.radius) searchParams.set('radius', String(params.radius));
  if (params?.seed) searchParams.set('seed', String(params.seed));
  if (params?.limit) searchParams.set('limit', String(params.limit));
  
  const url = `/api/beacon/discover${searchParams.toString() ? '?' + searchParams.toString() : ''}`;
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch beacon candidates');
  return res.json() as Promise<{ candidates: BeaconCandidate[]; mode: string; radiusMeters: number }>;
}

export async function sendBeaconLike(toUserId: number, mode: string, action: 'like' | 'pass') {
  const res = await apiRequest('POST', '/api/beacon/like', { toUserId, mode, action });
  return res.json() as Promise<{ success: boolean; action: string; matched: boolean; matchId: number | null }>;
}

export async function getMatchThreads() {
  const res = await fetch('/api/match-threads', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch match threads');
  return res.json() as Promise<{ threads: Array<{
    id: number;
    matchId: number;
    mode: string;
    otherUserId: number;
    otherUsername: string;
    otherProfilePicture: string | null;
    lastMessageAt: string | null;
    createdAt: string;
  }> }>;
}

export async function checkMatchStatus(otherUserId: number) {
  const res = await fetch(`/api/match-check/${otherUserId}`, { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to check match status');
  return res.json() as Promise<{ hasMatch: boolean; modes: Array<{ mode: string; matched: boolean; matchId: number | null }> }>;
}

export async function updateBeaconLocation(latitude: number, longitude: number) {
  const res = await apiRequest('PUT', '/api/beacon/location', { latitude, longitude });
  return res.json() as Promise<{ success: boolean; latitude: string; longitude: string }>;
}

export async function getBeaconMatches() {
  const res = await fetch('/api/beacon/matches', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch beacon matches');
  return res.json() as Promise<{ matches: Array<{
    matchId: number;
    matchedAt: string;
    user: {
      id: number;
      username: string;
      displayName: string | null;
      profilePictureUrl: string | null;
      bio: string | null;
      age: number | null;
      city: string | null;
      beaconEnabled: boolean | null;
    };
  }> }>;
}

// Venue Staff API
export async function kickUserFromVenue(venueId: number, userId: number) {
  const res = await apiRequest('POST', `/api/venue/${venueId}/kick/${userId}`);
  return res.json();
}

export async function getUserVenueRoles(): Promise<{ roles: Array<{ venueId: number; role: string }> }> {
  const res = await fetch('/api/user/venue-roles', { credentials: 'include' });
  if (!res.ok) return { roles: [] };
  return res.json();
}
