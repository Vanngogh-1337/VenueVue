export const FeatureFlags = {
  enableNewProfileUI: false,
  enableGoogleMaps: false,
  enableStoryReactions: true,
  enableVenueOpsV1: true,
  enableMessageRequests: true,
  enableDatingMode: true,
  enableVenueChat: true,
  enableNotifications: true,
  enableReservations: true,
  enableQRCodeCheckIn: true,
} as const;

export type FeatureFlagKey = keyof typeof FeatureFlags;

export const ReservationStatus = {
  REQUESTED: 'requested',
  CONFIRMED: 'confirmed',
  SEATED: 'seated',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
  WAITLISTED: 'waitlisted',
} as const;

export type ReservationStatusType = typeof ReservationStatus[keyof typeof ReservationStatus];

export const OrderStatus = {
  OPEN: 'open',
  ACCEPTED: 'accepted',
  PREPARING: 'preparing',
  READY: 'ready',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
} as const;

export type OrderStatusType = typeof OrderStatus[keyof typeof OrderStatus];

export const ServiceRequestStatus = {
  OPEN: 'open',
  ACKED: 'acked',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  DISMISSED: 'dismissed',
} as const;

export type ServiceRequestStatusType = typeof ServiceRequestStatus[keyof typeof ServiceRequestStatus];

export const ServiceRequestType = {
  CALL_STAFF: 'call_staff',
  BILL: 'bill',
  WATER: 'water',
  SECURITY: 'security',
  ASSISTANCE: 'assistance',
  CUSTOM: 'custom',
} as const;

export type ServiceRequestTypeValue = typeof ServiceRequestType[keyof typeof ServiceRequestType];

export const TableStatus = {
  AVAILABLE: 'available',
  HELD: 'held',
  SEATED: 'seated',
  DIRTY: 'dirty',
  OUT_OF_SERVICE: 'out_of_service',
} as const;

export type TableStatusType = typeof TableStatus[keyof typeof TableStatus];

export const MatchStatus = {
  PENDING: 'pending',
  MATCHED: 'matched',
  REJECTED: 'rejected',
} as const;

export type MatchStatusType = typeof MatchStatus[keyof typeof MatchStatus];

export const FollowStatus = {
  PENDING: 'pending',
  APPROVED: 'approved',
} as const;

export type FollowStatusType = typeof FollowStatus[keyof typeof FollowStatus];

export const MessageRequestStatus = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
} as const;

export type MessageRequestStatusType = typeof MessageRequestStatus[keyof typeof MessageRequestStatus];

export const ReportStatus = {
  PENDING: 'pending',
  REVIEWED: 'reviewed',
  RESOLVED: 'resolved',
  DISMISSED: 'dismissed',
} as const;

export type ReportStatusType = typeof ReportStatus[keyof typeof ReportStatus];

export const ProfileVisibility = {
  PUBLIC: 'public',
  PRIVATE: 'private',
  HIDDEN: 'hidden',
} as const;

export type ProfileVisibilityType = typeof ProfileVisibility[keyof typeof ProfileVisibility];

export const CheckInMode = {
  PARTY: 'party',
  CHILL: 'chill',
  NETWORK: 'network',
  STUDY: 'study',
  EXPLORE: 'explore',
} as const;

export type CheckInModeType = typeof CheckInMode[keyof typeof CheckInMode];

export const VenueType = {
  BAR: 'bar',
  CLUB: 'club',
  CAFE: 'cafe',
  RESTAURANT: 'restaurant',
  GYM: 'gym',
  SCHOOL: 'school',
  GALLERY: 'gallery',
} as const;

export type VenueTypeValue = typeof VenueType[keyof typeof VenueType];

export const AdminRole = {
  SUPER_ADMIN: 'super_admin',
  ORG_ADMIN: 'org_admin',
  MODERATOR: 'moderator',
  SUPPORT: 'support',
  USER: 'user',
} as const;

export type AdminRoleType = typeof AdminRole[keyof typeof AdminRole];

export const VenueTeamRole = {
  OWNER: 'owner',
  MANAGER: 'manager',
  STAFF: 'staff',
} as const;

export type VenueTeamRoleType = typeof VenueTeamRole[keyof typeof VenueTeamRole];

export const TeamMemberStatus = {
  ACTIVE: 'active',
  INVITED: 'invited',
  DISABLED: 'disabled',
} as const;

export type TeamMemberStatusType = typeof TeamMemberStatus[keyof typeof TeamMemberStatus];

export const NotificationType = {
  MESSAGE: 'message',
  RSVP: 'rsvp',
  PROFILE_VIEW: 'profile_view',
  BOOST_EXPIRY: 'boost_expiry',
  MATCH: 'match',
  REACTION: 'reaction',
  FOLLOW: 'follow',
  FOLLOW_REQUEST: 'follow_request',
} as const;

export type NotificationTypeValue = typeof NotificationType[keyof typeof NotificationType];

export const RelationshipStatus = {
  SINGLE: 'single',
  IN_A_RELATIONSHIP: 'in_a_relationship',
  MARRIED: 'married',
  DIVORCED: 'divorced',
  WIDOWED: 'widowed',
  ITS_COMPLICATED: 'its_complicated',
  PREFER_NOT_TO_SAY: 'prefer_not_to_say',
} as const;

export type RelationshipStatusType = typeof RelationshipStatus[keyof typeof RelationshipStatus];

export const StoryType = {
  USER: 'user',
  VENUE: 'venue',
} as const;

export type StoryTypeValue = typeof StoryType[keyof typeof StoryType];

export const EventStatus = {
  ACTIVE: 'active',
  CANCELLED: 'cancelled',
} as const;

export type EventStatusType = typeof EventStatus[keyof typeof EventStatus];

export const RSVPStatus = {
  GOING: 'going',
  INTERESTED: 'interested',
  NOT_GOING: 'not_going',
} as const;

export type RSVPStatusType = typeof RSVPStatus[keyof typeof RSVPStatus];

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/login',
    REGISTER: '/api/register',
    LOGOUT: '/api/logout',
    FORGOT_PASSWORD: '/api/forgot-password',
    RESET_PASSWORD: '/api/reset-password',
  },
  USER: {
    CURRENT: '/api/user',
    PROFILE: '/api/user/profile',
    PRIVACY: '/api/user/privacy',
    RESERVATIONS: '/api/user/reservations',
    RSVPS: '/api/user/rsvps',
    BLOCKED: '/api/user/blocked',
  },
  VENUES: {
    LIST: '/api/venues',
    DETAIL: (id: number) => `/api/venues/${id}`,
    USERS: (id: number) => `/api/venue/${id}/users`,
    MESSAGES: (id: number) => `/api/venue/${id}/messages`,
    EVENTS: (id: number) => `/api/venue/${id}/events`,
    RESERVATIONS: (id: number) => `/api/venue/${id}/reservations`,
    QR: (id: number) => `/api/venue/${id}/qr`,
  },
  CHECK_IN: {
    CREATE: '/api/checkin',
    CODE: '/api/checkin/code',
    OUT: '/api/checkout',
    BOOST: '/api/boost',
  },
  DATING: {
    TOGGLE: '/api/dating/toggle',
    CANDIDATES: '/api/dating/candidates',
    LIKE: '/api/dating/like',
    MATCHES: '/api/dating/matches',
  },
  MESSAGES: {
    CONVERSATIONS: '/api/conversations',
    DM: (userId: number) => `/api/dm/${userId}`,
    SEND: '/api/dm',
    UNREAD_COUNT: '/api/dm/unread-count',
  },
  STORIES: {
    LIST: '/api/stories',
    CREATE: '/api/stories',
    DELETE: (id: number) => `/api/stories/${id}`,
  },
  NOTIFICATIONS: {
    LIST: '/api/notifications',
    COUNT: '/api/notifications/count',
    MARK_READ: (id: number) => `/api/notifications/${id}`,
    MARK_ALL_READ: '/api/notifications/mark-all-read',
  },
} as const;
