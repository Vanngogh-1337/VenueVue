import { apiRequest } from "./queryClient";
import type { Venue, CheckIn, InsertVenue, InsertCheckIn, InsertReaction } from "@shared/schema";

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
  return res.json() as Promise<CheckIn[]>;
}

export async function checkIn(checkInData: Omit<InsertCheckIn, "sessionId" | "displayName">) {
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
  const res = await apiRequest('POST', '/api/reaction', reaction);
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

export async function getMatches() {
  const res = await fetch('/api/dating/matches', { credentials: 'include' });
  if (!res.ok) throw new Error('Failed to fetch matches');
  return res.json();
}
