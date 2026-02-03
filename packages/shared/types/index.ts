export interface User {
  id: number;
  username: string;
  password: string;
  email: string | null;
  displayName: string | null;
  handle: string | null;
  userType: string | null;
  datingMode: boolean | null;
  isAdmin: boolean | null;
  role: string | null;
  profilePictureUrl: string | null;
  bio: string | null;
  interests: string[] | null;
  lookingFor: string[] | null;
  occupation: string | null;
  company: string | null;
  education: string | null;
  age: number | null;
  city: string | null;
  photoGallery: string[] | null;
  profileModes: string[] | null;
  citiesTraveled: string[] | null;
  languages: string[] | null;
  favoriteMusic: string | null;
  dislikes: string | null;
  funFact: string | null;
  relationshipStatus: string | null;
  profileVisibility: string | null;
  ghostMode: boolean | null;
  followerApprovalRequired: boolean | null;
  venueName: string | null;
  venueDescription: string | null;
  venueType: string | null;
  venueAddress: string | null;
  venueCity: string | null;
  venueImageUrl: string | null;
}

export interface Venue {
  id: number;
  name: string;
  location: string;
  description: string;
  imageUrl: string;
  activeUsers: number | null;
  isTrending: boolean | null;
  venueType: string | null;
  city: string | null;
  qrCode: string | null;
  checkInCode: string | null;
  latitude: string | null;
  longitude: string | null;
  ownerId: number | null;
  reservationsEnabled: boolean | null;
  waitlistEnabled: boolean | null;
  tableSeatingEnabled: boolean | null;
  orderingEnabled: boolean | null;
  serviceRequestsEnabled: boolean | null;
  eventsEnabled: boolean | null;
  customModulesEnabled: boolean | null;
  serviceButtonsConfig: string | null;
}

export interface Story {
  id: number;
  userId: number;
  venueId: number | null;
  imageUrl: string;
  caption: string | null;
  storyType: string;
  createdAt: Date | null;
  expiresAt: Date;
}

export interface Message {
  id: number;
  venueId: number;
  senderId: number;
  content: string;
  reactions: string | null;
  createdAt: Date | null;
}

export interface DirectMessage {
  id: number;
  fromUserId: number;
  toUserId: number;
  content: string;
  reactions: string | null;
  createdAt: Date | null;
  read: boolean | null;
}

export interface FollowRequest {
  id: number;
  followerId: number;
  followingId: number;
  status: string;
  createdAt: Date | null;
}

export interface Match {
  id: number;
  userId1: number;
  userId2: number;
  status: string;
  createdAt: Date | null;
}

export interface Reservation {
  id: number;
  venueId: number;
  userId: number;
  date: Date;
  time: string;
  partySize: number;
  notes: string | null;
  status: string;
  createdAt: Date | null;
}

export interface OpsReservation {
  id: number;
  venueId: number;
  createdByUserId: number | null;
  guestName: string;
  guestUserId: number | null;
  partySize: number;
  datetimeStart: Date;
  datetimeEnd: Date;
  status: string;
  notes: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  source: string;
  tableId: number | null;
  assignedByUserId: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ServiceRequest {
  id: number;
  venueId: number;
  userId: number | null;
  tableId: number | null;
  type: string;
  message: string | null;
  status: string;
  resolvedByUserId: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface OrderTicket {
  id: number;
  venueId: number;
  userId: number | null;
  tableId: number | null;
  items: string;
  status: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface OrderItem {
  name: string;
  qty: number;
  notes?: string;
}

export interface VenueEvent {
  id: number;
  venueId: number;
  title: string;
  description: string;
  startTime: Date;
  durationMinutes: number;
  recurrenceRule: string | null;
  coverImageUrl: string | null;
  isActive: boolean | null;
  createdAt: Date | null;
}

export interface OpsVenueEvent {
  id: number;
  venueId: number;
  title: string;
  description: string;
  startAt: Date;
  endAt: Date;
  recurrenceRule: string | null;
  status: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface CheckIn {
  id: number;
  displayName: string;
  status: string;
  tag: string | null;
  mode: string | null;
  venueId: number;
  boosted: boolean | null;
  boostExpiry: Date | null;
  sessionId: string;
  createdAt: Date | null;
}

export interface Notification {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  payload: string | null;
  read: boolean | null;
  createdAt: Date | null;
}

export interface MessageRequest {
  id: number;
  fromUserId: number;
  toUserId: number;
  status: string;
  createdAt: Date | null;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  timestamp?: string;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasMore: boolean;
  };
  message?: string;
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  timestamp?: string;
}

export type ApiResult<T> = ApiResponse<T> | ErrorResponse;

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

export interface Conversation {
  id: number;
  otherUser: {
    id: number;
    username: string;
    displayName: string | null;
    profilePictureUrl: string | null;
  };
  lastMessage: DirectMessage | null;
  unreadCount: number;
}
