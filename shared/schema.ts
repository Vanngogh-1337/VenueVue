import { pgTable, text, serial, integer, boolean, timestamp, jsonb, doublePrecision, uniqueIndex, varchar, json, index } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// =====================================================================
// DATABASE NAMING CONVENTION GUIDE
// =====================================================================
// Canonical naming rules for all tables in VenueVue:
//
// 1. TABLE NAMES: snake_case, plural nouns (e.g., users, venues, stories)
// 2. COLUMN NAMES: snake_case (e.g., user_id, created_at, beacon_mode)
// 3. DOMAIN PREFIXES: Group related tables by domain prefix:
//    - user_*        : User-owned data (user_media, user_badges, user_badge_case)
//    - venue_*       : Venue-owned data (venue_events, venue_media, venue_members)
//    - venue_ops_*   : Venue operations V1 (venue_ops_configs, venue_ops_reservations)
//    - ops_*         : Venue operations V2 (ops_reservations, ops_tables, ops_service_requests)
//    - store_*       : Storefront/commerce (store_products)
//    - wallet_*      : Wallet/payments (wallets, wallet_ledger)
//    - admin_*       : Admin/moderation (admin_audit_log, admin_settings)
//    - moderation_*  : Content moderation (moderation_items, moderation_audit)
//    - badge_*       : Badge system catalogs (badge_catalog)
//    - rollup_*      : Analytics rollups (rollup_daily_revenue, rollup_daily_usage)
//    - message_*     : Messaging (messages, message_requests, message_reactions)
//    - story_*       : Story content (stories, story_reactions, story_replies)
//    - gifts_*       : Gift system (gifts_catalog, gifts_transactions)
//    - analytics_*   : Raw analytics (analytics_events)
//    - remote_*      : Feature flags (remote_flags)
//    - guardian_*    : Youth safety (guardian_consents)
//    - chip_*        : Profile chips (chip_catalog)
//    - purchase_*    : Entitlement caps (purchase_caps)
//    - vibe_*        : Venue vibes (vibe_timeseries)
//
// 4. FOREIGN KEYS: Reference parent table with _id suffix (user_id, venue_id)
// 5. TIMESTAMPS: Use created_at, updated_at (defaultNow). Use specific names
//    for domain timestamps (earned_at, responded_at, started_at).
// 6. STATUS COLUMNS: Use text type with documented enum values in comments.
// 7. JSON COLUMNS: Use text type with "JSON" noted in comment, or jsonb for
//    structured queryable data.
// 8. VERSIONED TABLES: Append _v2 suffix when replacing a table (admin_audit_log_v2).
//    Keep V1 tables until migration is complete.
//
// LEGACY NOTES (do not rename — would require data migration):
// - venue_ops_* (V1) and ops_* (V2) coexist; V2 is canonical for new features
// - wallet_ledger is singular (canonical going forward: plural nouns)
// - events table is generic; venue_events and ops_venue_events are domain-specific
// =====================================================================

// =====================================================================
// ADMIN RBAC SYSTEM
// =====================================================================
// Role hierarchy: SUPER_ADMIN > ORG_ADMIN > MODERATOR > SUPPORT > USER
export const AdminRole = {
  SUPER_ADMIN: 'super_admin',    // Full system access
  ORG_ADMIN: 'org_admin',        // Manages venues they own
  MODERATOR: 'moderator',        // Reports/content enforcement
  SUPPORT: 'support',            // Profile repairs, read-only metrics
  USER: 'user',                  // Regular user (no admin access)
} as const;

export type AdminRoleType = typeof AdminRole[keyof typeof AdminRole];

// Permission actions
export const AdminAction = {
  // System
  VIEW_ADMIN_DASHBOARD: 'view_admin_dashboard',
  VIEW_SYSTEM_HEALTH: 'view_system_health',
  MANAGE_FEATURE_FLAGS: 'manage_feature_flags',
  VIEW_AUDIT_LOGS: 'view_audit_logs',
  
  // Users
  VIEW_USERS: 'view_users',
  EDIT_USER_PROFILE: 'edit_user_profile',
  EDIT_USER_MEDIA: 'edit_user_media',
  BAN_USER: 'ban_user',
  WARN_USER: 'warn_user',
  TOGGLE_ADMIN: 'toggle_admin',
  
  // Venues
  VIEW_VENUES: 'view_venues',
  EDIT_VENUE: 'edit_venue',
  CREATE_VENUE: 'create_venue',
  DELETE_VENUE: 'delete_venue',
  MANAGE_VENUE_STAFF: 'manage_venue_staff',
  
  // Content
  VIEW_CONTENT: 'view_content',
  DELETE_CONTENT: 'delete_content',
  MODERATE_STORIES: 'moderate_stories',
  
  // Reports
  VIEW_REPORTS: 'view_reports',
  RESOLVE_REPORTS: 'resolve_reports',
  ASSIGN_REPORTS: 'assign_reports',
  
  // Messaging
  VIEW_MESSAGES: 'view_messages',
  DELETE_MESSAGES: 'delete_messages',
  SEND_SYSTEM_MESSAGE: 'send_system_message',
} as const;

export type AdminActionType = typeof AdminAction[keyof typeof AdminAction];

// RBAC Matrix: Role -> Actions allowed
export const RBAC_MATRIX: Record<AdminRoleType, AdminActionType[]> = {
  [AdminRole.SUPER_ADMIN]: Object.values(AdminAction), // All permissions
  
  [AdminRole.ORG_ADMIN]: [
    AdminAction.VIEW_ADMIN_DASHBOARD,
    AdminAction.VIEW_USERS,
    AdminAction.VIEW_VENUES,
    AdminAction.EDIT_VENUE,
    AdminAction.MANAGE_VENUE_STAFF,
    AdminAction.VIEW_CONTENT,
    AdminAction.MODERATE_STORIES,
    AdminAction.VIEW_REPORTS,
    AdminAction.RESOLVE_REPORTS,
    AdminAction.VIEW_AUDIT_LOGS,
  ],
  
  [AdminRole.MODERATOR]: [
    AdminAction.VIEW_ADMIN_DASHBOARD,
    AdminAction.VIEW_USERS,
    AdminAction.VIEW_VENUES,
    AdminAction.VIEW_CONTENT,
    AdminAction.DELETE_CONTENT,
    AdminAction.MODERATE_STORIES,
    AdminAction.VIEW_REPORTS,
    AdminAction.RESOLVE_REPORTS,
    AdminAction.ASSIGN_REPORTS,
    AdminAction.WARN_USER,
    AdminAction.BAN_USER,
    AdminAction.VIEW_MESSAGES,
    AdminAction.DELETE_MESSAGES,
  ],
  
  [AdminRole.SUPPORT]: [
    AdminAction.VIEW_ADMIN_DASHBOARD,
    AdminAction.VIEW_SYSTEM_HEALTH,
    AdminAction.VIEW_USERS,
    AdminAction.EDIT_USER_PROFILE,
    AdminAction.EDIT_USER_MEDIA,
    AdminAction.VIEW_VENUES,
    AdminAction.VIEW_CONTENT,
    AdminAction.VIEW_REPORTS,
    AdminAction.VIEW_MESSAGES,
    AdminAction.SEND_SYSTEM_MESSAGE,
    AdminAction.VIEW_AUDIT_LOGS,
  ],
  
  [AdminRole.USER]: [], // No admin permissions
};

// Helper to check if role has permission
export function hasPermission(role: AdminRoleType | null | undefined, action: AdminActionType): boolean {
  if (!role) return false;
  return RBAC_MATRIX[role]?.includes(action) ?? false;
}

// Helper to check if role is any admin role
export function isAdminRole(role: AdminRoleType | null | undefined): boolean {
  if (!role) return false;
  return role !== AdminRole.USER;
}

// Session Table (connect-pg-simple) — managed by express-session, declared here so Drizzle doesn't drop it
export const session = pgTable("session", {
  sid: varchar("sid").primaryKey(),
  sess: json("sess").notNull(),
  expire: timestamp("expire", { precision: 6, withTimezone: false }).notNull(),
}, (table) => [
  index("IDX_session_expire").on(table.expire),
]);

// Users Table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  usernameNorm: text("username_norm"),
  password: text("password").notNull(),
  email: text("email"), // User's email address (required for registration)
  displayName: text("display_name"), // User's display name (can differ from username)
  handle: text("handle"), // Handle for /u/:handle routing (optional)
  userType: text("user_type").default("user"), // 'user' or 'venue'
  datingMode: boolean("dating_mode").default(false),
  isAdmin: boolean("is_admin").default(false),
  role: text("role").default("user"), // Admin role: 'super_admin', 'org_admin', 'moderator', 'support', 'user'
  // Profile fields
  profilePictureUrl: text("profile_picture_url"),
  bio: text("bio"),
  interests: text("interests").array(),
  lookingFor: text("looking_for").array(),
  occupation: text("occupation"),
  company: text("company"),
  education: text("education"),
  age: integer("age"),
  city: text("city"),
  photoGallery: text("photo_gallery").array(),
  // Extended profile fields
  profileModes: text("profile_modes").array(), // Dating, Academic, Business, Social
  citiesTraveled: text("cities_traveled").array(),
  languages: text("languages").array(),
  favoriteMusic: text("favorite_music"),
  dislikes: text("dislikes"),
  funFact: text("fun_fact"),
  relationshipStatus: text("relationship_status"), // 'single', 'in_a_relationship', 'married', 'divorced', 'widowed', 'its_complicated', 'prefer_not_to_say'
  genderIdentity: text("gender_identity"), // 'male', 'female', 'non_binary', 'trans_male', 'trans_female', 'genderqueer', 'genderfluid', 'agender', 'two_spirit', 'prefer_not_to_say'
  // Privacy settings
  profileVisibility: text("profile_visibility").default("public"), // 'public', 'private', 'hidden'
  ghostMode: boolean("ghost_mode").default(false),
  followerApprovalRequired: boolean("follower_approval_required").default(true),
  // Beacon state (for showing beaconing status to other users)
  beaconEnabled: boolean("beacon_enabled").default(false),
  beaconMode: text("beacon_mode").default("social"), // 'dating', 'business', 'academic', 'social'
  latitude: text("latitude"),
  longitude: text("longitude"),
  lastSeenAt: timestamp("last_seen_at"),
  // DatingIn settings (Match Engine V1)
  datingAgeMin: integer("dating_age_min"),
  datingAgeMax: integer("dating_age_max"),
  datingDistanceStrict: boolean("dating_distance_strict").default(false),
  // Profile V2 fields
  energyTags: text("energy_tags").array(), // mood/energy chips: chill, hype, curious, etc.
  genderPref: text("gender_pref").array(), // dating preference: inclusive gender options
  orientationPref: text("orientation_pref").array(), // dating preference: inclusive orientation options
  orientationLabel: text("orientation_label"), // 'straight', 'gay', 'lesbian', 'bisexual', 'pansexual', 'asexual', 'queer', 'questioning', 'prefer_not'
  datingTargets: text("dating_targets").array(), // who you want to see: ['female','male','nonbinary','other']
  datingIncludePreferNot: boolean("dating_include_prefer_not").default(false), // include 'prefer_not' gender in dating
  modeProfilePacks: text("mode_profile_packs"), // JSONB string: { dating: {...}, business: {...}, academic: {...}, social: {...} }
  isBanned: boolean("is_banned").default(false), // Admin hardening: ban status
  banReason: text("ban_reason"), // Admin hardening: reason for ban
  bannedAt: timestamp("banned_at"), // Admin hardening: when banned
  dob: timestamp("dob"),
  isMinor: boolean("is_minor").default(false),
  minorStatus: text("minor_status").default("adult"), // 'adult' | 'minor_pending' | 'minor_approved' | 'minor_denied'
  guardianEmail: text("guardian_email"),
  guardianVerifiedAt: timestamp("guardian_verified_at"),
  datingEnabled: boolean("dating_enabled").default(true),
  minorOuStatus: text("minor_ou_status").default("none"),
  adultAgeVerificationStatus: text("adult_age_verification_status").default("not_required"),
  adultAgeVerifiedAt: timestamp("adult_age_verified_at"),
  uiTheme: text("ui_theme"), // JSON string for customization tokens
  accountPrivate: boolean("account_private").default(true),
  storyPrivacy: text("story_privacy").default("followers"),
  checkinVisibility: text("checkin_visibility").default("mutuals"),
  dmPolicy: text("dm_policy").default("requests"),
  notificationPrefs: jsonb("notification_prefs").default('{}'),
  // Venue-specific fields (only used when userType is 'venue')
  venueName: text("venue_name"),
  venueDescription: text("venue_description"),
  venueType: text("venue_type"), // 'bar', 'club', 'cafe', 'restaurant', 'gym', 'school', 'gallery'
  venueAddress: text("venue_address"),
  venueCity: text("venue_city"),
  venueImageUrl: text("venue_image_url"),
  isActive: boolean("is_active").default(true),
  twoFactorSecret: text("two_factor_secret"),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  twoFactorBackupCodes: text("two_factor_backup_codes"),
}, (table) => [
  index("idx_users_latitude").on(table.latitude),
  index("idx_users_longitude").on(table.longitude),
  index("idx_users_lat_lng").on(table.latitude, table.longitude),
]);

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  email: true,
}).extend({
  email: z.string().email("Invalid email format"),
});

export const insertVenueUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  email: true,
  userType: true,
  venueName: true,
  venueDescription: true,
  venueType: true,
  venueAddress: true,
  venueCity: true,
  venueImageUrl: true,
}).extend({
  email: z.string().email("Invalid email format"),
});

export const updateUserProfileSchema = createInsertSchema(users).pick({
  displayName: true,
  profilePictureUrl: true,
  bio: true,
  interests: true,
  lookingFor: true,
  occupation: true,
  company: true,
  education: true,
  age: true,
  city: true,
  photoGallery: true,
  profileModes: true,
  citiesTraveled: true,
  languages: true,
  favoriteMusic: true,
  dislikes: true,
  funFact: true,
  relationshipStatus: true,
  genderIdentity: true,
  followerApprovalRequired: true,
  email: true,
  profileVisibility: true,
  ghostMode: true,
  username: true,
  beaconEnabled: true,
  beaconMode: true,
  latitude: true,
  longitude: true,
  lastSeenAt: true,
  datingAgeMin: true,
  datingAgeMax: true,
  datingDistanceStrict: true,
  energyTags: true,
  genderPref: true,
  orientationPref: true,
  orientationLabel: true,
  datingTargets: true,
  datingIncludePreferNot: true,
  modeProfilePacks: true,
  dob: true,
  isMinor: true,
  minorStatus: true,
  guardianEmail: true,
  datingEnabled: true,
  uiTheme: true,
  accountPrivate: true,
  storyPrivacy: true,
  checkinVisibility: true,
  dmPolicy: true,
}).partial();

export const updateBeaconStateSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(['dating', 'business', 'academic', 'social']),
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertVenueUser = z.infer<typeof insertVenueUserSchema>;
export type UpdateUserProfile = z.infer<typeof updateUserProfileSchema>;
export type User = typeof users.$inferSelect;

// Venues Table
export const venues = pgTable("venues", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url").notNull(),
  activeUsers: integer("active_users").default(0),
  isTrending: boolean("is_trending").default(false),
  venueType: text("venue_type"), // 'bar', 'club', 'cafe', 'restaurant', 'gym', 'school', 'gallery'
  city: text("city"),
  qrCode: text("qr_code"),
  checkInCode: text("check_in_code"),
  latitude: text("latitude"),
  longitude: text("longitude"),
  ownerId: integer("owner_id"),
  isActive: boolean("is_active").default(true),
  isVerified: boolean("is_verified").default(false),
  // Venue capability flags (for Venue Ops modules)
  reservationsEnabled: boolean("reservations_enabled").default(false),
  waitlistEnabled: boolean("waitlist_enabled").default(false),
  tableSeatingEnabled: boolean("table_seating_enabled").default(false),
  orderingEnabled: boolean("ordering_enabled").default(false),
  serviceRequestsEnabled: boolean("service_requests_enabled").default(false),
  eventsEnabled: boolean("events_enabled").default(true),
  customModulesEnabled: boolean("custom_modules_enabled").default(false),
  // Service buttons config (JSON string)
  serviceButtonsConfig: text("service_buttons_config"),
  chatEpochStart: timestamp("chat_epoch_start").defaultNow(),
  chatRetentionHours: integer("chat_retention_hours").default(24),
  chatResetLocalTime: text("chat_reset_local_time").default('04:00'),
  chatTimezone: text("chat_timezone").default('UTC'),
  chatNewJoinPolicy: text("chat_new_join_policy").default('sinceJoinOnly'),
});

// Feature Flags Table (global system settings)
export const featureFlags = pgTable("feature_flags", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  enabled: boolean("enabled").notNull().default(true),
  description: text("description"),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: integer("updated_by"),
});

export const insertFeatureFlagSchema = createInsertSchema(featureFlags).omit({
  id: true,
  updatedAt: true,
});

export type InsertFeatureFlag = z.infer<typeof insertFeatureFlagSchema>;
export type FeatureFlag = typeof featureFlags.$inferSelect;

export const insertVenueSchema = createInsertSchema(venues).omit({
  id: true,
  activeUsers: true,
  isTrending: true,
  qrCode: true,
  checkInCode: true,
});

export type InsertVenue = z.infer<typeof insertVenueSchema>;
export type Venue = typeof venues.$inferSelect;

// Check-ins Table
export const checkIns = pgTable("check_ins", {
  id: serial("id").primaryKey(),
  displayName: text("display_name").notNull(),
  status: text("status").notNull(),
  tag: text("tag"),
  mode: text("mode").default("chill"), // 'party', 'chill', 'network', 'study', 'explore'
  venueId: integer("venue_id").notNull(),
  boosted: boolean("boosted").default(false),
  boostExpiry: timestamp("boost_expiry"),
  sessionId: text("session_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCheckInSchema = createInsertSchema(checkIns).omit({
  id: true,
  boosted: true,
  boostExpiry: true,
  createdAt: true,
  sessionId: true,
});

export type InsertCheckIn = z.infer<typeof insertCheckInSchema> & { sessionId: string };
export type CheckIn = typeof checkIns.$inferSelect;

// Reactions Table (for tracking interactions)
export const reactions = pgTable("reactions", {
  id: serial("id").primaryKey(),
  fromUserId: text("from_user_id").notNull(), // Using session ID
  toUserId: integer("to_user_id").notNull(), // Using check-in ID
  type: text("type").notNull(), // 'wave', 'like', 'message'
  venueId: integer("venue_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReactionSchema = createInsertSchema(reactions).omit({
  id: true,
  createdAt: true,
});

export type InsertReaction = z.infer<typeof insertReactionSchema>;
export type Reaction = typeof reactions.$inferSelect;

// Matches Table (for dating mode + all beacon modes)
export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  userId1: integer("user_id_1").notNull(),
  userId2: integer("user_id_2").notNull(),
  mode: text("mode").default("dating"),
  status: text("status").notNull(), // 'pending', 'matched', 'rejected', 'active', 'blocked', 'archived'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMatchSchema = createInsertSchema(matches).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertMatch = z.infer<typeof insertMatchSchema>;
export type Match = typeof matches.$inferSelect;

// Match Threads Table (for Matchbox inbox — links matches to messaging threads)
export const matchThreads = pgTable("match_threads", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id").notNull(),
  userA: integer("user_a").notNull(),
  userB: integer("user_b").notNull(),
  mode: text("mode").notNull(),
  lastMessageAt: timestamp("last_message_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMatchThreadSchema = createInsertSchema(matchThreads).omit({
  id: true,
  lastMessageAt: true,
  createdAt: true,
});

export type InsertMatchThread = z.infer<typeof insertMatchThreadSchema>;
export type MatchThread = typeof matchThreads.$inferSelect;

// Beacon Likes Table (for beaconing V1)
export const beaconLikes = pgTable("beacon_likes", {
  id: serial("id").primaryKey(),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  mode: text("mode").notNull(),
  action: text("action").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBeaconLikeSchema = createInsertSchema(beaconLikes).omit({
  id: true,
  createdAt: true,
});

export type InsertBeaconLike = z.infer<typeof insertBeaconLikeSchema>;
export type BeaconLike = typeof beaconLikes.$inferSelect;

// Messages Table (for venue chat)
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  senderId: integer("sender_id").notNull(),
  content: text("content").notNull(),
  reactions: text("reactions"), // JSON string: { "❤️": [userId1, userId2], "🔥": [userId3] }
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
  reactions: true,
});

export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;
export type MessageReactions = Record<string, number[]>;

// Direct Messages Table (for DMs between users)
export const directMessages = pgTable("direct_messages", {
  id: serial("id").primaryKey(),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  content: text("content").notNull(),
  reactions: text("reactions"), // JSON string: { "❤️": [userId1, userId2], "🔥": [userId3] }
  createdAt: timestamp("created_at").defaultNow(),
  read: boolean("read").default(false),
});

export const insertDirectMessageSchema = createInsertSchema(directMessages).omit({
  id: true,
  createdAt: true,
  read: true,
});

export type InsertDirectMessage = z.infer<typeof insertDirectMessageSchema>;
export type DirectMessage = typeof directMessages.$inferSelect;

// Announcements Table
export const announcements = pgTable("announcements", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id"), // null means global announcement
  userId: integer("user_id").notNull(), // creator
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAnnouncementSchema = createInsertSchema(announcements).omit({
  id: true,
  createdAt: true,
});

export type InsertAnnouncement = z.infer<typeof insertAnnouncementSchema>;
export type Announcement = typeof announcements.$inferSelect;

// Events Table
export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url"),
  eventDate: timestamp("event_date").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertEventSchema = createInsertSchema(events).omit({
  id: true,
  createdAt: true,
});

export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Event = typeof events.$inferSelect;

// Venue Events Table (recurring weekly events for Explore section)
export const venueEvents = pgTable("venue_events", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  startTime: timestamp("start_time").notNull(),
  durationMinutes: integer("duration_minutes").notNull().default(120),
  recurrenceRule: text("recurrence_rule"),
  coverImageUrl: text("cover_image_url"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertVenueEventSchema = createInsertSchema(venueEvents).omit({
  id: true,
  createdAt: true,
});

export type InsertVenueEvent = z.infer<typeof insertVenueEventSchema>;
export type VenueEvent = typeof venueEvents.$inferSelect;

// Reservations Table
export const reservations = pgTable("reservations", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  userId: integer("user_id").notNull(),
  date: timestamp("date").notNull(),
  time: text("time").notNull(),
  partySize: integer("party_size").notNull(),
  notes: text("notes"),
  status: text("status").notNull().default("requested"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReservationSchema = createInsertSchema(reservations).omit({
  id: true,
  createdAt: true,
  status: true,
});

export type InsertReservation = z.infer<typeof insertReservationSchema>;
export type Reservation = typeof reservations.$inferSelect;

// RSVPs Table
export const rsvps = pgTable("rsvps", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").notNull(),
  userId: integer("user_id").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertRsvpSchema = createInsertSchema(rsvps).omit({
  id: true,
  createdAt: true,
});

export type InsertRsvp = z.infer<typeof insertRsvpSchema>;
export type Rsvp = typeof rsvps.$inferSelect;

// Blocked Users Table
export const blockedUsers = pgTable("blocked_users", {
  id: serial("id").primaryKey(),
  blockerId: integer("blocker_id").notNull(),
  blockedUserId: integer("blocked_user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBlockedUserSchema = createInsertSchema(blockedUsers).omit({
  id: true,
  createdAt: true,
});

export type InsertBlockedUser = z.infer<typeof insertBlockedUserSchema>;
export type BlockedUser = typeof blockedUsers.$inferSelect;

// Reports Table
export const reports = pgTable("reports", {
  id: serial("id").primaryKey(),
  reporterId: integer("reporter_id").notNull(),
  reportedUserId: integer("reported_user_id").notNull(),
  reason: text("reason").notNull(),
  contextType: text("context_type").notNull().default("profile"),
  contextRef: text("context_ref"),
  details: text("details"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertReportSchema = createInsertSchema(reports).omit({
  id: true,
  createdAt: true,
  status: true,
});

export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reports.$inferSelect;

// Privacy settings update schema
export const updateUserPrivacySchema = z.object({
  profileVisibility: z.enum(['public', 'private', 'hidden']).optional(),
  ghostMode: z.boolean().optional(),
});

export type UpdateUserPrivacy = z.infer<typeof updateUserPrivacySchema>;

// Stories Table (Tonight's Look + Venue Stories)
export const stories = pgTable("stories", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  venueId: integer("venue_id"),
  placeId: text("place_id"),
  imageUrl: text("image_url").notNull(),
  caption: text("caption"),
  storyType: text("story_type").notNull().default("user"),
  mediaType: text("media_type").notNull().default("image"),
  videoDuration: integer("video_duration"),
  privacy: text("privacy").notNull().default("public"),
  audioMode: text("audio_mode").notNull().default("original"),
  audioVolume: integer("audio_volume").notNull().default(100),
  songId: text("song_id"),
  songStartSec: integer("song_start_sec").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
  moderationState: text("moderation_state").notNull().default("pending"),
  moderationProvider: text("moderation_provider"),
  moderationScores: jsonb("moderation_scores").default({}),
  moderationLabels: text("moderation_labels").array().default([]),
  moderationReasons: text("moderation_reasons").array().default([]),
  moderationConfidence: doublePrecision("moderation_confidence").default(0),
  moderationUpdatedAt: timestamp("moderation_updated_at"),
  flaggedCount: integer("flagged_count").notNull().default(0),
  moderationStatus: text("moderation_status").notNull().default("clean"),
  posterUrl: text("poster_url"),
  videoVariants: jsonb("video_variants"),
  clientRequestId: text("client_request_id"),
  authorType: text("author_type").notNull().default("user"), // 'user' or 'venue'
  authorVenueId: integer("author_venue_id"), // set when author_type='venue'
  postedByUserId: integer("posted_by_user_id"), // the real authenticated user (audit trail)
});

export const insertStorySchema = createInsertSchema(stories).omit({
  id: true,
  createdAt: true,
});

export type InsertStory = z.infer<typeof insertStorySchema>;
export type Story = typeof stories.$inferSelect;

// Notifications Table
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(), // 'message', 'rsvp', 'profile_view', 'boost_expiry', 'match', 'reaction'
  title: text("title").notNull(),
  message: text("message").notNull(),
  payload: text("payload"), // JSON string for extra data
  routeHint: text("route_hint"),
  read: boolean("read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
  read: true,
}).extend({
  routeHint: z.string().optional(),
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// Recently Met Table (tracks users seen at same venue within 24h)
export const recentlyMet = pgTable("recently_met", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  metUserId: integer("met_user_id").notNull(),
  venueId: integer("venue_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertRecentlyMetSchema = createInsertSchema(recentlyMet).omit({
  id: true,
  createdAt: true,
});

export type InsertRecentlyMet = z.infer<typeof insertRecentlyMetSchema>;
export type RecentlyMet = typeof recentlyMet.$inferSelect;

// Mode types for check-in intent
export const checkInModes = ['party', 'chill', 'network', 'study', 'explore'] as const;
export type CheckInMode = typeof checkInModes[number];

// Follows Table (for social graph)
export const follows = pgTable("follows", {
  id: serial("id").primaryKey(),
  followerId: integer("follower_id").notNull(),
  followingId: integer("following_id").notNull(),
  status: text("status").notNull().default("approved"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("follows_unique_pair").on(table.followerId, table.followingId),
]);

export const insertFollowSchema = createInsertSchema(follows).omit({
  id: true,
  createdAt: true,
});

export type InsertFollow = z.infer<typeof insertFollowSchema>;
export type Follow = typeof follows.$inferSelect;

// Message Requests Table (for non-mutual DMs)
export const messageRequests = pgTable("message_requests", {
  id: serial("id").primaryKey(),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  status: text("status").notNull().default("pending"), // 'pending', 'accepted', 'declined'
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMessageRequestSchema = createInsertSchema(messageRequests).omit({
  id: true,
  createdAt: true,
});

export type InsertMessageRequest = z.infer<typeof insertMessageRequestSchema>;
export type MessageRequest = typeof messageRequests.$inferSelect;

// =====================================================================
// VENUE OPS MODULE - Operational console for venue staff/owners
// =====================================================================

// Venue Ops Configs Table - Settings per venue
export const venueOpsConfigs = pgTable("venue_ops_configs", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull().unique(),
  tableMapConfig: text("table_map_config"), // JSON string for table layout
  reservationRules: text("reservation_rules"), // JSON string for reservation rules
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueOpsConfigSchema = createInsertSchema(venueOpsConfigs).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVenueOpsConfig = z.infer<typeof insertVenueOpsConfigSchema>;
export type VenueOpsConfig = typeof venueOpsConfigs.$inferSelect;

// Venue Tables Table - Table entities for seating
export const venueTables = pgTable("venue_tables", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  tableNumber: text("table_number").notNull(),
  capacity: integer("capacity").notNull().default(4),
  status: text("status").notNull().default("available"), // 'available', 'occupied', 'reserved', 'cleaning'
  positionX: integer("position_x").default(0),
  positionY: integer("position_y").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertVenueTableSchema = createInsertSchema(venueTables).omit({
  id: true,
  createdAt: true,
});

export type InsertVenueTable = z.infer<typeof insertVenueTableSchema>;
export type VenueTable = typeof venueTables.$inferSelect;

// Venue Ops Reservations Table - With proper status tracking
export const venueOpsReservations = pgTable("venue_ops_reservations", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  tableId: integer("table_id"), // Optional - can be assigned later
  userId: integer("user_id"), // Optional - for guest reservations
  guestName: text("guest_name").notNull(),
  guestPhone: text("guest_phone"),
  guestEmail: text("guest_email"),
  partySize: integer("party_size").notNull(),
  reservationDate: timestamp("reservation_date").notNull(),
  reservationTime: text("reservation_time").notNull(),
  status: text("status").notNull().default("pending"), // 'pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show'
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueOpsReservationSchema = createInsertSchema(venueOpsReservations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  status: true,
});

export type InsertVenueOpsReservation = z.infer<typeof insertVenueOpsReservationSchema>;
export type VenueOpsReservation = typeof venueOpsReservations.$inferSelect;

// Waitlist Entries Table - Queue management
export const waitlistEntries = pgTable("waitlist_entries", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  guestName: text("guest_name").notNull(),
  guestPhone: text("guest_phone"),
  partySize: integer("party_size").notNull(),
  estimatedWait: integer("estimated_wait"), // Minutes
  status: text("status").notNull().default("waiting"), // 'waiting', 'notified', 'seated', 'cancelled', 'no_show'
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  notifiedAt: timestamp("notified_at"),
  seatedAt: timestamp("seated_at"),
});

export const insertWaitlistEntrySchema = createInsertSchema(waitlistEntries).omit({
  id: true,
  createdAt: true,
  notifiedAt: true,
  seatedAt: true,
  status: true,
});

export type InsertWaitlistEntry = z.infer<typeof insertWaitlistEntrySchema>;
export type WaitlistEntry = typeof waitlistEntries.$inferSelect;

// Table Assignments - Track which checked-in users are assigned to tables (venue-side only)
export const venueTableAssignments = pgTable("venue_table_assignments", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  tableId: integer("table_id").notNull(),
  checkInId: integer("check_in_id").notNull(),
  guestName: text("guest_name").notNull(),
  status: text("status").notNull().default("active"), // 'active', 'released'
  assignedAt: timestamp("assigned_at").defaultNow(),
  releasedAt: timestamp("released_at"),
});

export const insertVenueTableAssignmentSchema = createInsertSchema(venueTableAssignments).omit({
  id: true,
  assignedAt: true,
  releasedAt: true,
  status: true,
});

export type InsertVenueTableAssignment = z.infer<typeof insertVenueTableAssignmentSchema>;
export type VenueTableAssignment = typeof venueTableAssignments.$inferSelect;

// Venue Orders Table - Simple POS
export const venueOrders = pgTable("venue_orders", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  tableId: integer("table_id"),
  guestName: text("guest_name"),
  items: text("items").notNull(), // JSON string: [{ name, quantity, price, notes }]
  status: text("status").notNull().default("pending"), // 'pending', 'preparing', 'ready', 'served', 'paid', 'cancelled'
  subtotal: integer("subtotal").notNull().default(0), // In cents
  tax: integer("tax").notNull().default(0), // In cents
  total: integer("total").notNull().default(0), // In cents
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueOrderSchema = createInsertSchema(venueOrders).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVenueOrder = z.infer<typeof insertVenueOrderSchema>;
export type VenueOrder = typeof venueOrders.$inferSelect;

// Service Requests Table - Staff call system
export const serviceRequests = pgTable("service_requests", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  tableId: integer("table_id"),
  requestType: text("request_type").notNull(), // 'waiter', 'water', 'check', 'help', 'other'
  status: text("status").notNull().default("pending"), // 'pending', 'acknowledged', 'in_progress', 'completed', 'cancelled'
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  acknowledgedAt: timestamp("acknowledged_at"),
  completedAt: timestamp("completed_at"),
});

export const insertServiceRequestSchema = createInsertSchema(serviceRequests).omit({
  id: true,
  createdAt: true,
  acknowledgedAt: true,
  completedAt: true,
  status: true,
});

export type InsertServiceRequest = z.infer<typeof insertServiceRequestSchema>;
export type ServiceRequest = typeof serviceRequests.$inferSelect;

// =====================================================================
// VENUE TEAM RBAC SYSTEM
// =====================================================================
// Role hierarchy: owner > manager > staff
export const VenueMemberRole = {
  OWNER: 'owner',
  MANAGER: 'manager',
  STAFF: 'staff',
} as const;

export type VenueMemberRoleType = typeof VenueMemberRole[keyof typeof VenueMemberRole];

export const VenueMemberStatus = {
  ACTIVE: 'active',
  INVITED: 'invited',
  DISABLED: 'disabled',
} as const;

export type VenueMemberStatusType = typeof VenueMemberStatus[keyof typeof VenueMemberStatus];

// Role hierarchy for permission checks
const VENUE_ROLE_HIERARCHY: Record<VenueMemberRoleType, number> = {
  [VenueMemberRole.OWNER]: 3,
  [VenueMemberRole.MANAGER]: 2,
  [VenueMemberRole.STAFF]: 1,
};

export function hasVenueRole(userRole: VenueMemberRoleType | null | undefined, minRole: VenueMemberRoleType): boolean {
  if (!userRole) return false;
  return VENUE_ROLE_HIERARCHY[userRole] >= VENUE_ROLE_HIERARCHY[minRole];
}

// Venue Members Table
export const venueMembers = pgTable("venue_members", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  userId: integer("user_id").notNull(),
  role: text("role").notNull().default("staff"), // 'owner', 'manager', 'staff'
  status: text("status").notNull().default("active"), // 'active', 'invited', 'disabled'
  createdAt: timestamp("created_at").defaultNow(),
  invitedByUserId: integer("invited_by_user_id"),
});

export const insertVenueMemberSchema = createInsertSchema(venueMembers).omit({
  id: true,
  createdAt: true,
});

export const updateVenueMemberSchema = createInsertSchema(venueMembers).pick({
  role: true,
  status: true,
}).partial();

export type InsertVenueMember = z.infer<typeof insertVenueMemberSchema>;
export type UpdateVenueMember = z.infer<typeof updateVenueMemberSchema>;
export type VenueMember = typeof venueMembers.$inferSelect;

// Venue Invites Table
export const venueInvites = pgTable("venue_invites", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  email: text("email").notNull(),
  role: text("role").notNull().default("staff"),
  token: text("token").notNull(),
  status: text("status").notNull().default("pending"),
  expiresAt: timestamp("expires_at").notNull(),
  invitedByUserId: integer("invited_by_user_id"),
  acceptedByUserId: integer("accepted_by_user_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertVenueInviteSchema = createInsertSchema(venueInvites).omit({
  id: true,
  createdAt: true,
});

export type InsertVenueInvite = z.infer<typeof insertVenueInviteSchema>;
export type VenueInvite = typeof venueInvites.$inferSelect;

// Password Reset Tokens Table
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertPasswordResetTokenSchema = createInsertSchema(passwordResetTokens).omit({
  id: true,
  createdAt: true,
  usedAt: true,
});

export type InsertPasswordResetToken = z.infer<typeof insertPasswordResetTokenSchema>;
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

// =====================================================================
// USER MEDIA TABLE - For user photo gallery management
// =====================================================================
export const userMedia = pgTable("user_media", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  storageKey: text("storage_key"), // for server-stored files
  url: text("url").notNull(),
  type: text("type").notNull().default("image"), // 'image' | 'video'
  isProfilePhoto: boolean("is_profile_photo").default(false),
  isFeatured: boolean("is_featured").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  deletedAt: timestamp("deleted_at"), // for soft delete
  createdByRole: text("created_by_role").notNull().default("user"), // 'user' | 'admin' | 'support'
  moderationState: text("moderation_state").notNull().default("pending"),
  moderationProvider: text("moderation_provider"),
  moderationScores: jsonb("moderation_scores").default({}),
  moderationLabels: text("moderation_labels").array().default([]),
  moderationReasons: text("moderation_reasons").array().default([]),
  moderationConfidence: doublePrecision("moderation_confidence").default(0),
  moderationUpdatedAt: timestamp("moderation_updated_at"),
  flaggedCount: integer("flagged_count").notNull().default(0),
  moderationStatus: text("moderation_status").notNull().default("clean"), // 'clean' | 'flagged' | 'removed'
});

export const insertUserMediaSchema = createInsertSchema(userMedia).omit({
  id: true,
  createdAt: true,
  deletedAt: true,
});

export type InsertUserMedia = z.infer<typeof insertUserMediaSchema>;
export type UserMedia = typeof userMedia.$inferSelect;

// =====================================================================
// VENUE MEDIA TABLE - For venue photo/video management
// =====================================================================
export const venueMedia = pgTable("venue_media", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  storageKey: text("storage_key"), // for server-stored files
  url: text("url").notNull(),
  type: text("type").notNull().default("gallery"), // 'cover' | 'interior' | 'gallery' | 'menu'
  createdAt: timestamp("created_at").defaultNow(),
  deletedAt: timestamp("deleted_at"), // for soft delete
  createdByUserId: integer("created_by_user_id"),
  createdByRole: text("created_by_role").notNull().default("venue_owner"), // 'venue_owner' | 'admin' | 'support'
  moderationState: text("moderation_state").notNull().default("pending"),
  moderationProvider: text("moderation_provider"),
  moderationScores: jsonb("moderation_scores").default({}),
  moderationLabels: text("moderation_labels").array().default([]),
  moderationReasons: text("moderation_reasons").array().default([]),
  moderationConfidence: doublePrecision("moderation_confidence").default(0),
  moderationUpdatedAt: timestamp("moderation_updated_at"),
  flaggedCount: integer("flagged_count").notNull().default(0),
  moderationStatus: text("moderation_status").notNull().default("clean"), // 'clean' | 'flagged' | 'removed'
});

export const insertVenueMediaSchema = createInsertSchema(venueMedia).omit({
  id: true,
  createdAt: true,
  deletedAt: true,
});

export type InsertVenueMedia = z.infer<typeof insertVenueMediaSchema>;
export type VenueMedia = typeof venueMedia.$inferSelect;

// =====================================================================
// MEDIA TAGS (storage-safe photo tagging join table)
// =====================================================================
export const mediaTags = pgTable("media_tags", {
  id: serial("id").primaryKey(),
  mediaId: integer("media_id").notNull(),
  taggedUserId: integer("tagged_user_id").notNull(),
  taggedByUserId: integer("tagged_by_user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("media_tags_media_user_idx").on(table.mediaId, table.taggedUserId),
]);

export const insertMediaTagSchema = createInsertSchema(mediaTags).omit({
  id: true,
  createdAt: true,
});
export type InsertMediaTag = z.infer<typeof insertMediaTagSchema>;
export type MediaTag = typeof mediaTags.$inferSelect;

// =====================================================================
// ADMIN AUDIT LOG TABLE - Immutable log for admin actions
// =====================================================================
export const adminAuditLog = pgTable("admin_audit_log", {
  id: serial("id").primaryKey(),
  actorAdminId: integer("actor_admin_id").notNull(),
  actorRole: text("actor_role").notNull(),
  actionType: text("action_type").notNull(), // 'USER_MEDIA_DELETE', 'VENUE_MEDIA_DELETE', 'USER_BAN', etc.
  targetType: text("target_type").notNull(), // 'user' | 'venue' | 'story' | 'message' | 'media'
  targetId: text("target_id").notNull(),
  metadataJson: text("metadata_json"), // JSON string for before/after, reason
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAdminAuditLogSchema = createInsertSchema(adminAuditLog).omit({
  id: true,
  createdAt: true,
});

export type InsertAdminAuditLog = z.infer<typeof insertAdminAuditLogSchema>;
export type AdminAuditLog = typeof adminAuditLog.$inferSelect;

// =====================================================================
// STORY REACTIONS TABLE - For emoji reactions on stories
// =====================================================================
export const storyReactions = pgTable("story_reactions", {
  id: serial("id").primaryKey(),
  storyId: integer("story_id").notNull(),
  userId: integer("user_id").notNull(),
  emoji: text("emoji").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStoryReactionSchema = createInsertSchema(storyReactions).omit({
  id: true,
  createdAt: true,
});

export type InsertStoryReaction = z.infer<typeof insertStoryReactionSchema>;
export type StoryReaction = typeof storyReactions.$inferSelect;

// =====================================================================
// STORY REPLIES TABLE - For text replies on stories
// =====================================================================
export const storyReplies = pgTable("story_replies", {
  id: serial("id").primaryKey(),
  storyId: integer("story_id").notNull(),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  text: text("text").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStoryReplySchema = createInsertSchema(storyReplies).omit({
  id: true,
  createdAt: true,
});

export type InsertStoryReply = z.infer<typeof insertStoryReplySchema>;
export type StoryReply = typeof storyReplies.$inferSelect;

// =====================================================================
// VENUE LIKES TABLE - For saving/liking venues
// =====================================================================
export const venueLikes = pgTable("venue_likes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  venueId: integer("venue_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertVenueLikeSchema = createInsertSchema(venueLikes).omit({
  id: true,
  createdAt: true,
});

export type InsertVenueLike = z.infer<typeof insertVenueLikeSchema>;
export type VenueLike = typeof venueLikes.$inferSelect;

// =====================================================================
// ADMIN SETTINGS TABLE - Platform-wide configuration
// =====================================================================
export const adminSettings = pgTable("admin_settings", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: integer("updated_by"),
});

export const insertAdminSettingSchema = createInsertSchema(adminSettings).omit({
  id: true,
  updatedAt: true,
});

export type InsertAdminSetting = z.infer<typeof insertAdminSettingSchema>;
export type AdminSetting = typeof adminSettings.$inferSelect;

// Admin settings keys and defaults
export const AdminSettingsDefaults = {
  platformName: 'VenueVue',
  defaultTheme: 'system',
  registrationEnabled: 'true',
  maintenanceMode: 'false',
  emailNotifications: 'true',
  pushNotifications: 'true',
  notificationFrequency: 'immediate',
  twoFactorEnabled: 'false',
} as const;

export type AdminSettingsKey = keyof typeof AdminSettingsDefaults;

// Admin settings update schema for API
export const updateAdminSettingsSchema = z.object({
  platformName: z.string().optional(),
  defaultTheme: z.enum(['dark', 'light', 'system']).optional(),
  registrationEnabled: z.boolean().optional(),
  maintenanceMode: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  pushNotifications: z.boolean().optional(),
  notificationFrequency: z.enum(['immediate', 'hourly', 'daily']).optional(),
  twoFactorEnabled: z.boolean().optional(),
});

export type UpdateAdminSettings = z.infer<typeof updateAdminSettingsSchema>;

// =====================================================================
// VENUE OPS V2 DATA MODEL - Complete Venue Operations System
// =====================================================================

// VenueTeamMember Table - Team members with permissions for venue operations
export const venueTeamMembers = pgTable("venue_team_members", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  userId: integer("user_id").notNull(),
  role: text("role").notNull().default("staff"), // 'owner' | 'manager' | 'staff'
  status: text("status").notNull().default("active"), // 'active' | 'invited' | 'disabled'
  permissions: text("permissions"), // JSON string, nullable
  invitedByUserId: integer("invited_by_user_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueTeamMemberSchema = createInsertSchema(venueTeamMembers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVenueTeamMember = z.infer<typeof insertVenueTeamMemberSchema>;
export type VenueTeamMember = typeof venueTeamMembers.$inferSelect;

// VenueServiceToggle Table - Feature toggles per venue
export const venueServiceToggles = pgTable("venue_service_toggles", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull().unique(),
  reservationsEnabled: boolean("reservations_enabled").default(true),
  seatingEnabled: boolean("seating_enabled").default(true),
  orderingEnabled: boolean("ordering_enabled").default(true),
  serviceRequestsEnabled: boolean("service_requests_enabled").default(true),
  eventsEnabled: boolean("events_enabled").default(true),
  beaconingInVenueEnabled: boolean("beaconing_in_venue_enabled").default(true),
  modeToggleInVenueEnabled: boolean("mode_toggle_in_venue_enabled").default(true),
  deliveryEnabled: boolean("delivery_enabled").default(false),
  rideshareIntegrationEnabled: boolean("rideshare_integration_enabled").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueServiceToggleSchema = createInsertSchema(venueServiceToggles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVenueServiceToggle = z.infer<typeof insertVenueServiceToggleSchema>;
export type VenueServiceToggle = typeof venueServiceToggles.$inferSelect;

// OpsReservation Table - Full reservation management for Venue Ops
export const opsReservations = pgTable("ops_reservations", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  createdByUserId: integer("created_by_user_id"), // nullable - for staff-created
  guestName: text("guest_name").notNull(),
  guestUserId: integer("guest_user_id"), // nullable
  partySize: integer("party_size").notNull(),
  datetimeStart: timestamp("datetime_start").notNull(),
  datetimeEnd: timestamp("datetime_end").notNull(),
  status: text("status").notNull().default("requested"), // 'requested' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show' | 'waitlisted'
  notes: text("notes"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  source: text("source").notNull().default("user"), // 'user' | 'staff' | 'admin'
  tableId: integer("table_id"),
  assignedByUserId: integer("assigned_by_user_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOpsReservationSchema = createInsertSchema(opsReservations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertOpsReservation = z.infer<typeof insertOpsReservationSchema>;
export type OpsReservation = typeof opsReservations.$inferSelect;

// OpsTable Table - Floor plan tables with positioning
export const opsTables = pgTable("ops_tables", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  label: text("label").notNull(), // e.g., "T1"
  capacity: integer("capacity").notNull(),
  area: text("area"), // nullable
  xCoord: integer("x_coord"), // nullable for floor plan
  yCoord: integer("y_coord"), // nullable for floor plan
  status: text("status").notNull().default("available"), // 'available' | 'held' | 'seated' | 'dirty' | 'out_of_service'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOpsTableSchema = createInsertSchema(opsTables).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertOpsTable = z.infer<typeof insertOpsTableSchema>;
export type OpsTable = typeof opsTables.$inferSelect;

// OpsServiceRequest Table - Service request with full status tracking
export const opsServiceRequests = pgTable("ops_service_requests", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  userId: integer("user_id"), // nullable
  tableId: integer("table_id"), // nullable
  type: text("type").notNull(), // 'call_staff' | 'bill' | 'water' | 'security' | 'assistance' | 'custom'
  message: text("message"), // nullable
  status: text("status").notNull().default("open"), // 'open' | 'acked' | 'in_progress' | 'resolved' | 'dismissed'
  resolvedByUserId: integer("resolved_by_user_id"), // nullable
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOpsServiceRequestSchema = createInsertSchema(opsServiceRequests).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertOpsServiceRequest = z.infer<typeof insertOpsServiceRequestSchema>;
export type OpsServiceRequest = typeof opsServiceRequests.$inferSelect;

// OrderTicket Table - Order management
export const orderTickets = pgTable("order_tickets", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  userId: integer("user_id"), // nullable
  tableId: integer("table_id"), // nullable
  items: text("items").notNull(), // JSON string [{name, qty, notes}]
  status: text("status").notNull().default("open"), // 'open' | 'accepted' | 'preparing' | 'ready' | 'delivered' | 'cancelled'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOrderTicketSchema = createInsertSchema(orderTickets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertOrderTicket = z.infer<typeof insertOrderTicketSchema>;
export type OrderTicket = typeof orderTickets.$inferSelect;

// OpsVenueEvent Table - Events with recurrence support
export const opsVenueEvents = pgTable("ops_venue_events", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  startAt: timestamp("start_at").notNull(),
  endAt: timestamp("end_at").notNull(),
  recurrenceRule: text("recurrence_rule"), // nullable - for weekly
  status: text("status").notNull().default("active"), // 'active' | 'cancelled'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertOpsVenueEventSchema = createInsertSchema(opsVenueEvents).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertOpsVenueEvent = z.infer<typeof insertOpsVenueEventSchema>;
export type OpsVenueEvent = typeof opsVenueEvents.$inferSelect;

// =====================================================================
// WALLET & PAYMENTS SYSTEM
// =====================================================================

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().unique(),
  balance: integer("balance").notNull().default(0),
  lifetimeEarned: integer("lifetime_earned").notNull().default(0),
  lifetimeSpent: integer("lifetime_spent").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertWalletSchema = createInsertSchema(wallets).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertWallet = z.infer<typeof insertWalletSchema>;
export type Wallet = typeof wallets.$inferSelect;

export const walletLedger = pgTable("wallet_ledger", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(), // 'credit' | 'debit'
  amount: integer("amount").notNull(),
  reason: text("reason").notNull(), // 'purchase', 'boost', 'story_pack', 'signup_bonus', 'daily_reward', 'refund', 'admin_grant'
  itemType: text("item_type"), // 'boost', 'story_pack', 'venue_sub', null for credits
  referenceId: text("reference_id"), // stripe session id, product id, etc.
  balanceAfter: integer("balance_after").notNull(),
  provider: text("provider").notNull().default('dev_stub'), // 'dev_stub', 'stripe', 'iap'
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWalletLedgerSchema = createInsertSchema(walletLedger).omit({
  id: true,
  createdAt: true,
});

export type InsertWalletLedger = z.infer<typeof insertWalletLedgerSchema>;
export type WalletLedgerEntry = typeof walletLedger.$inferSelect;

export const storeProducts = pgTable("store_products", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(), // 'boost', 'story_pack', 'venue_sub', 'coin_pack', 'romance', 'gift', 'cosmetic', 'venue_incentive'
  purchaser: text("purchaser").notNull().default("both"), // 'user' | 'venue' | 'both'
  coinPrice: integer("coin_price"), // price in coins (null = real-money only)
  usdPrice: integer("usd_price_cents"), // price in USD cents (null = coins-only)
  stripePriceId: text("stripe_price_id"),
  metadata: text("metadata"), // JSON for extra config
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStoreProductSchema = createInsertSchema(storeProducts).omit({
  id: true,
  createdAt: true,
});

export type InsertStoreProduct = z.infer<typeof insertStoreProductSchema>;
export type StoreProduct = typeof storeProducts.$inferSelect;

export const purchaseCaps = pgTable("purchase_caps", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  action: text("action").notNull(), // 'boost', 'story_post', etc.
  count: integer("count").notNull().default(0),
  periodStart: timestamp("period_start").notNull(),
  periodEnd: timestamp("period_end").notNull(),
});

export const insertPurchaseCapSchema = createInsertSchema(purchaseCaps).omit({
  id: true,
});

export type InsertPurchaseCap = z.infer<typeof insertPurchaseCapSchema>;
export type PurchaseCap = typeof purchaseCaps.$inferSelect;

// Guardian Consents Table (Youth Safety)
export const guardianConsents = pgTable("guardian_consents", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  guardianEmail: text("guardian_email").notNull(),
  status: text("status").notNull().default("pending"), // pending/approved/denied/expired
  tokenHash: text("token_hash").notNull(),
  otpHash: text("otp_hash").notNull(),
  requestedAt: timestamp("requested_at").defaultNow(),
  respondedAt: timestamp("responded_at"),
  riskLevel: text("risk_level").notNull().default("low"),
});

export const insertGuardianConsentSchema = createInsertSchema(guardianConsents).omit({
  id: true,
  requestedAt: true,
});

export type InsertGuardianConsent = z.infer<typeof insertGuardianConsentSchema>;
export type GuardianConsent = typeof guardianConsents.$inferSelect;

// Chip Catalog Table (Profile Customization)
export const chipCatalog = pgTable("chip_catalog", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(), // interests/skills/certs/music/etc
  value: text("value").notNull(),
  locale: text("locale").default("en"),
  isDefault: boolean("is_default").default(true),
});

export const insertChipCatalogSchema = createInsertSchema(chipCatalog).omit({
  id: true,
});

export type InsertChipCatalog = z.infer<typeof insertChipCatalogSchema>;
export type ChipCatalog = typeof chipCatalog.$inferSelect;

// Gifts Catalog Table
export const giftsCatalog = pgTable("gifts_catalog", {
  id: serial("id").primaryKey(),
  giftId: text("gift_id").notNull().unique(), // rose, drink, coffee, sticker, golden_rose
  label: text("label").notNull(),
  costCredits: integer("cost_credits").notNull(),
  modeAllowlist: text("mode_allowlist").array(), // ['dating','social','business']
  isEnabled: boolean("is_enabled").default(true),
  emoji: text("emoji"),
  isRomance: boolean("is_romance").default(false),
});

export const insertGiftsCatalogSchema = createInsertSchema(giftsCatalog).omit({
  id: true,
});

export type InsertGiftsCatalog = z.infer<typeof insertGiftsCatalogSchema>;
export type GiftsCatalog = typeof giftsCatalog.$inferSelect;

// Gifts Transactions Table
export const giftsTransactions = pgTable("gifts_transactions", {
  id: serial("id").primaryKey(),
  senderId: integer("sender_id").notNull(),
  receiverId: integer("receiver_id").notNull(),
  conversationId: text("conversation_id"),
  giftId: text("gift_id").notNull(),
  costCredits: integer("cost_credits").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertGiftsTransactionSchema = createInsertSchema(giftsTransactions).omit({
  id: true,
  createdAt: true,
});

export type InsertGiftsTransaction = z.infer<typeof insertGiftsTransactionSchema>;
export type GiftsTransaction = typeof giftsTransactions.$inferSelect;

// Admin Audit Log V2 Table
export const adminAuditLogV2 = pgTable("admin_audit_log_v2", {
  id: serial("id").primaryKey(),
  actorUserId: integer("actor_user_id").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(), // user/venue/media/message/payment/system
  targetId: text("target_id").notNull(),
  reason: text("reason").notNull(),
  metadata: text("metadata"), // JSON
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAdminAuditLogV2Schema = createInsertSchema(adminAuditLogV2).omit({
  id: true,
  createdAt: true,
});

export type InsertAdminAuditLogV2 = z.infer<typeof insertAdminAuditLogV2Schema>;
export type AdminAuditLogV2 = typeof adminAuditLogV2.$inferSelect;

// Analytics Events Table
export const analyticsEvents = pgTable("analytics_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  sessionId: text("session_id"),
  eventName: text("event_name").notNull(),
  properties: text("properties"), // JSON
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAnalyticsEventSchema = createInsertSchema(analyticsEvents).omit({
  id: true,
  createdAt: true,
});

export type InsertAnalyticsEvent = z.infer<typeof insertAnalyticsEventSchema>;
export type AnalyticsEvent = typeof analyticsEvents.$inferSelect;

// Rollup Daily Revenue Table
export const rollupDailyRevenue = pgTable("rollup_daily_revenue", {
  id: serial("id").primaryKey(),
  day: timestamp("day").notNull(),
  grossSalesCents: integer("gross_sales_cents").default(0),
  netSalesCents: integer("net_sales_cents").default(0),
  creditsSold: integer("credits_sold").default(0),
  boostsSoldCount: integer("boosts_sold_count").default(0),
  giftsSoldCount: integer("gifts_sold_count").default(0),
  subsActiveCount: integer("subs_active_count").default(0),
  refundsCents: integer("refunds_cents").default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRollupDailyRevenueSchema = createInsertSchema(rollupDailyRevenue).omit({
  id: true,
  updatedAt: true,
});

export type InsertRollupDailyRevenue = z.infer<typeof insertRollupDailyRevenueSchema>;
export type RollupDailyRevenue = typeof rollupDailyRevenue.$inferSelect;

// Rollup Daily Usage Table
export const rollupDailyUsage = pgTable("rollup_daily_usage", {
  id: serial("id").primaryKey(),
  day: timestamp("day").notNull(),
  dau: integer("dau").default(0),
  newUsers: integer("new_users").default(0),
  checkins: integer("checkins").default(0),
  storiesPosted: integer("stories_posted").default(0),
  messagesSent: integer("messages_sent").default(0),
  matchesCreated: integer("matches_created").default(0),
  boostsActivated: integer("boosts_activated").default(0),
  giftsCount: integer("gifts_count").default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRollupDailyUsageSchema = createInsertSchema(rollupDailyUsage).omit({
  id: true,
  updatedAt: true,
});

export type InsertRollupDailyUsage = z.infer<typeof insertRollupDailyUsageSchema>;
export type RollupDailyUsage = typeof rollupDailyUsage.$inferSelect;

// Venue Boost Packages Table
export const venueBoostPackages = pgTable("venue_boost_packages", {
  id: serial("id").primaryKey(),
  sku: text("sku").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  boostCredits: integer("boost_credits").notNull().default(1),
  maxDurationMinutes: integer("max_duration_minutes").notNull().default(180),
  maxRadiusKm: integer("max_radius_km").notNull().default(5),
  maxImpressions: integer("max_impressions").notNull().default(5000),
  targetingModes: text("targeting_modes"), // JSON array string
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull().default("USD"),
  market: text("market").notNull().default("GLOBAL"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueBoostPackageSchema = createInsertSchema(venueBoostPackages).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVenueBoostPackage = z.infer<typeof insertVenueBoostPackageSchema>;
export type VenueBoostPackage = typeof venueBoostPackages.$inferSelect;

// Venue Entitlements Table
export const venueEntitlements = pgTable("venue_entitlements", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  boostCreditsBalance: integer("boost_credits_balance").notNull().default(0),
  boostCreditsLifetime: integer("boost_credits_lifetime").notNull().default(0),
  lastPurchaseAt: timestamp("last_purchase_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueEntitlementSchema = createInsertSchema(venueEntitlements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVenueEntitlement = z.infer<typeof insertVenueEntitlementSchema>;
export type VenueEntitlement = typeof venueEntitlements.$inferSelect;

// Venue Boosts Table
export const venueBoosts = pgTable("venue_boosts", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  createdByUserId: integer("created_by_user_id").notNull(),
  status: text("status").notNull().default("DRAFT"), // DRAFT, SCHEDULED, ACTIVE, PAUSED, ENDED, CANCELED
  startAt: timestamp("start_at"),
  endAt: timestamp("end_at"),
  durationMinutes: integer("duration_minutes").notNull().default(60),
  radiusKm: integer("radius_km").notNull().default(2),
  mode: text("mode").notNull().default("SOCIAL"), // SOCIAL, DATING, NETWORKING
  promoType: text("promo_type").notNull().default("CUSTOM"), // EARLY_ENTRY, 2FOR1, FREE_SOFT_DRINK, VIP_WRISTBAND, FEATURED_TONIGHTS_LOOK, CUSTOM
  promoTitle: text("promo_title").notNull(),
  promoDetails: text("promo_details"),
  impressionsCap: integer("impressions_cap").notNull().default(1500),
  approvalsRequired: boolean("approvals_required").default(true),
  approvedByUserId: integer("approved_by_user_id"),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueBoostSchema = createInsertSchema(venueBoosts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertVenueBoost = z.infer<typeof insertVenueBoostSchema>;
export type VenueBoost = typeof venueBoosts.$inferSelect;

// Venue Boost Events Table
export const venueBoostEvents = pgTable("venue_boost_events", {
  id: serial("id").primaryKey(),
  boostId: integer("boost_id").notNull(),
  eventType: text("event_type").notNull(), // IMPRESSION, CLICK, VENUE_PAGE_VIEW, CHECKIN, STORY_POST
  userId: integer("user_id"),
  occurredAt: timestamp("occurred_at").defaultNow(),
  metadata: text("metadata"), // JSON string
});

export const insertVenueBoostEventSchema = createInsertSchema(venueBoostEvents).omit({
  id: true,
});

export type InsertVenueBoostEvent = z.infer<typeof insertVenueBoostEventSchema>;
export type VenueBoostEvent = typeof venueBoostEvents.$inferSelect;

// Vibe Timeseries Table
export const vibeTimeseries = pgTable("vibe_timeseries", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  bucketStartAt: timestamp("bucket_start_at").notNull(),
  checkinsCount: integer("checkins_count").notNull().default(0),
  storiesCount: integer("stories_count").notNull().default(0),
  matchesCount: integer("matches_count").notNull().default(0),
  computedVibeScore: integer("computed_vibe_score").notNull().default(0), // store as 0-100 integer
  computedVibeLabel: text("computed_vibe_label").notNull().default("QUIET"), // QUIET, WARM, LIVE, PEAK
  trend: text("trend").notNull().default("STEADY"), // RISING, STEADY, FALLING
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertVibeTimeseriesSchema = createInsertSchema(vibeTimeseries).omit({
  id: true,
  createdAt: true,
});

export type InsertVibeTimeseries = z.infer<typeof insertVibeTimeseriesSchema>;
export type VibeTimeseries = typeof vibeTimeseries.$inferSelect;

// Monetization Config - Credit Packs SKU pricing
export const CREDIT_PACKS = [
  { id: 'pack_120', credits: 120, priceEur: 1.99, label: '120 Credits' },
  { id: 'pack_350', credits: 350, priceEur: 4.99, label: '350 Credits' },
  { id: 'pack_800', credits: 800, priceEur: 9.99, label: '800 Credits' },
  { id: 'pack_1700', credits: 1700, priceEur: 19.99, label: '1700 Credits' },
  { id: 'pack_4500', credits: 4500, priceEur: 49.99, label: '4500 Credits', bestValue: true },
] as const;

export const SPEND_COSTS = {
  boost_30m: 120,
  boost_2h: 400,
  smart_boost: 180,
  second_chance: 25,
  rose: 25,
  drink: 35,
  coffee: 20,
  sticker: 15,
} as const;

export const ENTITLEMENT_TIERS = {
  free: { likes: 20, matches: 5, boosts: 0, connectRequests: 10 },
  plus: { likes: 100, matches: 25, boosts: 3, connectRequests: 50 },
  pro: { likes: 999, matches: 999, boosts: 10, connectRequests: 999 },
} as const;

// UI Customization Constants
export const UI_THEMES = {
  teal: { primary: '#14b8a6', glow: 'rgba(20,184,166,0.3)' },
  purple: { primary: '#a855f7', glow: 'rgba(168,85,247,0.3)' },
  rose: { primary: '#f43f5e', glow: 'rgba(244,63,94,0.3)' },
  amber: { primary: '#f59e0b', glow: 'rgba(245,158,11,0.3)' },
} as const;

export const HALO_INTENSITIES = ['low', 'med', 'high'] as const;
export const BUBBLE_SPEEDS = ['slow', 'standard'] as const;
export const BLOOM_STYLES = ['none', 'subtle', 'glow', 'aurora'] as const;

export const CAP_LIMITS = {
  boost: { daily: 5 },
  story_post: { daily: 10 },
} as const;

export const SIGNUP_BONUS_COINS = 100;
export const DAILY_REWARD_COINS = 10;

// =====================================================================
// BADGE CASE V1
// =====================================================================
export const userBadges = pgTable("user_badges", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  badgeKey: text("badge_key").notNull(),
  earnedAt: timestamp("earned_at").defaultNow().notNull(),
  metadata: jsonb("metadata"),
  venueBadgeId: integer("venue_badge_id"),
  source: text("source").default("earned"),
}, (table) => [
  uniqueIndex("user_badges_user_badge_idx").on(table.userId, table.badgeKey),
]);

export const insertUserBadgeSchema = createInsertSchema(userBadges).omit({ id: true, earnedAt: true });
export type InsertUserBadge = z.infer<typeof insertUserBadgeSchema>;
export type UserBadge = typeof userBadges.$inferSelect;

export const userBadgeCase = pgTable("user_badge_case", {
  userId: integer("user_id").primaryKey(),
  displayedBadges: text("displayed_badges").array().notNull().default([]),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type UserBadgeCase = typeof userBadgeCase.$inferSelect;

// =====================================================================
// VENUE-SPONSORED BADGES V1
// =====================================================================
export const venueBadgeListings = pgTable("venue_badge_listings", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  venueName: text("venue_name").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url").notNull(),
  imagePath: text("image_path"),
  priceCents: integer("price_cents").notNull().default(999),
  currency: text("currency").notNull().default("USD"),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertVenueBadgeListingSchema = createInsertSchema(venueBadgeListings).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertVenueBadgeListing = z.infer<typeof insertVenueBadgeListingSchema>;
export type VenueBadgeListing = typeof venueBadgeListings.$inferSelect;

// =====================================================================
// PROFESSIONAL BADGE CATALOG V1
// =====================================================================
export const badgeCatalog = pgTable("badge_catalog", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  displayName: text("display_name").notNull(),
  shortName: text("short_name").notNull(),
  vendor: text("vendor"),
  category: text("category").notNull().default("professional"),
  iconKey: text("icon_key").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertBadgeCatalogSchema = createInsertSchema(badgeCatalog).omit({
  id: true,
  createdAt: true,
});
export type InsertBadgeCatalog = z.infer<typeof insertBadgeCatalogSchema>;
export type BadgeCatalogEntry = typeof badgeCatalog.$inferSelect;

// =====================================================================
// USER PROFESSIONAL BADGES V1
// =====================================================================
export const userProfessionalBadges = pgTable("user_professional_badges", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  badgeId: integer("badge_id").notNull(),
  status: text("status").notNull().default("imported"),
  evidenceUrl: text("evidence_url"),
  credentialId: text("credential_id"),
  note: text("note"),
  importedAt: timestamp("imported_at").defaultNow(),
  verifiedAt: timestamp("verified_at"),
  verifiedBy: integer("verified_by"),
});

export const insertUserProfessionalBadgeSchema = createInsertSchema(userProfessionalBadges).omit({
  id: true,
  importedAt: true,
  verifiedAt: true,
  verifiedBy: true,
});
export type InsertUserProfessionalBadge = z.infer<typeof insertUserProfessionalBadgeSchema>;
export type UserProfessionalBadge = typeof userProfessionalBadges.$inferSelect;

// Moderation Items Table (Admin Control Tower V1)
export const moderationItems = pgTable("moderation_items", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at"),
  sourceType: text("source_type").notNull(),
  sourceId: text("source_id"),
  uploaderUserId: integer("uploader_user_id"),
  venueId: integer("venue_id"),
  checkinId: integer("checkin_id"),
  beaconMode: text("beacon_mode"),
  geoLat: doublePrecision("geo_lat"),
  geoLng: doublePrecision("geo_lng"),
  city: text("city"),
  country: text("country"),
  status: text("status").notNull().default("queued"),
  severity: integer("severity").default(0),
  reasonTags: text("reason_tags").array().default([]),
  reportCount: integer("report_count").default(0),
  isVenueOwned: boolean("is_venue_owned").default(false),
  isMinorRelated: boolean("is_minor_related").default(false),
  lastReviewedBy: integer("last_reviewed_by"),
  lastReviewedAt: timestamp("last_reviewed_at"),
  decisionNote: text("decision_note"),
});

export const insertModerationItemSchema = createInsertSchema(moderationItems).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertModerationItem = z.infer<typeof insertModerationItemSchema>;
export type ModerationItem = typeof moderationItems.$inferSelect;

// Moderation Audit Table
export const moderationAudit = pgTable("moderation_audit", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").defaultNow(),
  adminUserId: integer("admin_user_id").notNull(),
  moderationItemId: integer("moderation_item_id").notNull(),
  action: text("action").notNull(),
  before: jsonb("before"),
  after: jsonb("after"),
  note: text("note"),
});

export const insertModerationAuditSchema = createInsertSchema(moderationAudit).omit({
  id: true,
  createdAt: true,
});
export type InsertModerationAudit = z.infer<typeof insertModerationAuditSchema>;
export type ModerationAudit = typeof moderationAudit.$inferSelect;

// =====================================================================
// PLACES (Shadow Venues from Google Places)
// =====================================================================
export const places = pgTable("places", {
  id: serial("id").primaryKey(),
  placeId: text("place_id").notNull().unique(),
  name: text("name").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  address: text("address"),
  city: text("city"),
  country: text("country"),
  types: text("types").array(),
  googleMapsUrl: text("google_maps_url"),
  phone: text("phone"),
  website: text("website"),
  priceLevel: integer("price_level"),
  rating: doublePrecision("rating"),
  userRatingsTotal: integer("user_ratings_total"),
  photoReference: text("photo_reference"),
  businessStatus: text("business_status"),
  source: text("source").notNull().default("google_places"),
  isClaimed: boolean("is_claimed").notNull().default(false),
  claimedVenueId: integer("claimed_venue_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  lastSeenAt: timestamp("last_seen_at").defaultNow(),
});

export const insertPlaceSchema = createInsertSchema(places).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastSeenAt: true,
});
export type InsertPlace = z.infer<typeof insertPlaceSchema>;
export type Place = typeof places.$inferSelect;

// =====================================================================
// REMOTE FLAGS (App-wide feature toggles without redeploy)
// =====================================================================
export const remoteFlags = pgTable("remote_flags", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  value: jsonb("value").notNull().default({}),
  isEnabled: boolean("is_enabled").notNull().default(true),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: integer("updated_by"),
});

export const insertRemoteFlagSchema = createInsertSchema(remoteFlags).omit({
  id: true,
  updatedAt: true,
});
export type InsertRemoteFlag = z.infer<typeof insertRemoteFlagSchema>;
export type RemoteFlag = typeof remoteFlags.$inferSelect;

// Message Reactions Table (for DM reactions - safe positive-only)
export const SAFE_REACTION_EMOJIS = ['❤️', '🔥', '😂', '🙌', '😊', '💯'] as const;
export type SafeReactionEmoji = typeof SAFE_REACTION_EMOJIS[number];

export const messageReactions = pgTable("message_reactions", {
  id: serial("id").primaryKey(),
  messageId: integer("message_id").notNull(),
  userId: integer("user_id").notNull(),
  emoji: text("emoji").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => []);

export const insertMessageReactionSchema = createInsertSchema(messageReactions).omit({
  id: true,
  createdAt: true,
});
export type InsertMessageReaction = z.infer<typeof insertMessageReactionSchema>;
export type MessageReaction = typeof messageReactions.$inferSelect;

// Conversations Table (Messaging V2)
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull().default("request"), // 'request' | 'direct'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertConversationSchema = createInsertSchema(conversations).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Conversation = typeof conversations.$inferSelect;

// Conversation Participants Table (Messaging V2)
export const conversationParticipants = pgTable("conversation_participants", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull(),
  userId: integer("user_id").notNull(),
  role: text("role").notNull().default("member"), // 'member' | 'owner'
  lastReadAt: timestamp("last_read_at"),
  joinedAt: timestamp("joined_at").defaultNow(),
});

export const insertConversationParticipantSchema = createInsertSchema(conversationParticipants).omit({ id: true, joinedAt: true });
export type InsertConversationParticipant = z.infer<typeof insertConversationParticipantSchema>;
export type ConversationParticipant = typeof conversationParticipants.$inferSelect;

// Push Subscriptions Table (Push Notifications V1)
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  endpoint: text("endpoint").notNull(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  lastUsedAt: timestamp("last_used_at"),
});

export const insertPushSubscriptionSchema = createInsertSchema(pushSubscriptions).omit({ id: true, createdAt: true, lastUsedAt: true });
export type InsertPushSubscription = z.infer<typeof insertPushSubscriptionSchema>;
export type PushSubscription = typeof pushSubscriptions.$inferSelect;

// FCM Tokens Table (Firebase Cloud Messaging)
export const fcmTokens = pgTable("fcm_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  token: text("token").notNull().unique(),
  platform: text("platform").notNull().default("web"),
  deviceId: text("device_id"),
  createdAt: timestamp("created_at").defaultNow(),
  lastUsedAt: timestamp("last_used_at"),
});

export const insertFcmTokenSchema = createInsertSchema(fcmTokens).omit({ id: true, createdAt: true, lastUsedAt: true });
export type InsertFcmToken = z.infer<typeof insertFcmTokenSchema>;
export type FcmToken = typeof fcmTokens.$inferSelect;

// Media Assets Table (Media Transcode V1)
export const mediaAssets = pgTable("media_assets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  type: text("type").notNull(), // 'image' | 'video'
  status: text("status").notNull().default("uploading"), // 'uploading' | 'processing' | 'ready' | 'failed'
  originalUrl: text("original_url"),
  processedUrl: text("processed_url"),
  thumbnailUrl: text("thumbnail_url"),
  metadata: text("metadata"), // JSON string
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMediaAssetSchema = createInsertSchema(mediaAssets).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMediaAsset = z.infer<typeof insertMediaAssetSchema>;
export type MediaAsset = typeof mediaAssets.$inferSelect;

// Safe Reactions constant
export const SAFE_REACTIONS = ['❤️', '🔥', '😂', '🙌', '😊', '💯'] as const;
export type SafeReaction = typeof SAFE_REACTIONS[number];

export const BEACON_CONSTANTS = {
  MAX_RADIUS_METERS: 5000,
  DEFAULT_RADIUS_METERS: 2500,
  VUE_RADIUS_MIN_METERS: 1200,
  VUE_RADIUS_DEFAULT_METERS: 2500,
  VUE_RADIUS_MAX_METERS: 5000,
  VUE_RADIUS_METERS: 2500,
  STALENESS_TTL_MINUTES: 15,
  MAX_VIDEO_SECONDS: 60,
  MAX_VIDEO_BYTES: 100 * 1024 * 1024,
} as const;

export function clampVueRadius(meters: number): number {
  return Math.max(BEACON_CONSTANTS.VUE_RADIUS_MIN_METERS, Math.min(meters, BEACON_CONSTANTS.VUE_RADIUS_MAX_METERS));
}

export const venueEntities = pgTable("venue_entities", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  venueId: integer("venue_id"),
  placeId: text("place_id"),
  displayName: text("display_name").notNull(),
  city: text("city"),
  country: text("country"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("venue_entities_place_id_idx").on(table.placeId),
  uniqueIndex("venue_entities_venue_id_idx").on(table.venueId),
]);

export const insertVenueEntitySchema = createInsertSchema(venueEntities).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertVenueEntity = z.infer<typeof insertVenueEntitySchema>;
export type VenueEntity = typeof venueEntities.$inferSelect;

export const storeSkus = pgTable("store_skus", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  code: text("code").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").default("USD"),
  iconUrl: text("icon_url"),
  isActive: boolean("is_active").default(true),
  isTransferable: boolean("is_transferable").default(false),
  transferRules: text("transfer_rules"),
  metadata: text("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertStoreSkuSchema = createInsertSchema(storeSkus).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertStoreSku = z.infer<typeof insertStoreSkuSchema>;
export type StoreSku = typeof storeSkus.$inferSelect;

export const userInventory = pgTable("user_inventory", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  skuId: integer("sku_id").notNull(),
  qty: integer("qty").notNull().default(0),
  lockedQty: integer("locked_qty").notNull().default(0),
  acquiredVia: text("acquired_via"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("user_inventory_user_sku_idx").on(table.userId, table.skuId),
]);

export const insertUserInventorySchema = createInsertSchema(userInventory).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUserInventory = z.infer<typeof insertUserInventorySchema>;
export type UserInventory = typeof userInventory.$inferSelect;

export const userInventoryLedger = pgTable("user_inventory_ledger", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  skuId: integer("sku_id").notNull(),
  deltaQty: integer("delta_qty").notNull(),
  reason: text("reason").notNull(),
  refType: text("ref_type").notNull(),
  refId: text("ref_id").notNull(),
  meta: text("meta"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserInventoryLedgerSchema = createInsertSchema(userInventoryLedger).omit({
  id: true,
  createdAt: true,
});
export type InsertUserInventoryLedger = z.infer<typeof insertUserInventoryLedgerSchema>;
export type UserInventoryLedger = typeof userInventoryLedger.$inferSelect;

export const exchanges = pgTable("exchanges", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  senderId: integer("sender_id").notNull(),
  recipientId: integer("recipient_id").notNull(),
  status: text("status").notNull(),
  message: text("message"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertExchangeSchema = createInsertSchema(exchanges).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertExchange = z.infer<typeof insertExchangeSchema>;
export type Exchange = typeof exchanges.$inferSelect;

export const exchangeLines = pgTable("exchange_lines", {
  id: serial("id").primaryKey(),
  exchangeId: integer("exchange_id").notNull(),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  skuId: integer("sku_id").notNull(),
  qty: integer("qty").notNull(),
  unitType: text("unit_type").default("qty"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertExchangeLineSchema = createInsertSchema(exchangeLines).omit({
  id: true,
  createdAt: true,
});
export type InsertExchangeLine = z.infer<typeof insertExchangeLineSchema>;
export type ExchangeLine = typeof exchangeLines.$inferSelect;

export const idempotencyKeys = pgTable("idempotency_keys", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  userId: integer("user_id").notNull(),
  route: text("route").notNull(),
  requestHash: text("request_hash"),
  responseJson: jsonb("response_json"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertIdempotencyKeySchema = createInsertSchema(idempotencyKeys).omit({
  id: true,
  createdAt: true,
});
export type InsertIdempotencyKey = z.infer<typeof insertIdempotencyKeySchema>;
export type IdempotencyKey = typeof idempotencyKeys.$inferSelect;

export const purchases = pgTable("purchases", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  productSlug: text("product_slug").notNull(),
  productName: text("product_name").notNull(),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull().default("USD"),
  provider: text("provider").notNull(), // 'stripe', 'coins', 'dev_stub'
  stripeSessionId: text("stripe_session_id"),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  clientRequestId: text("client_request_id"),
  status: text("status").notNull().default("completed"), // 'pending', 'completed', 'refunded', 'failed'
  coinAmount: integer("coin_amount"), // coins debited if coin purchase
  fulfilledAt: timestamp("fulfilled_at"),
  metadata: text("metadata"), // JSON for extra data
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("purchases_user_client_req_idx").on(table.userId, table.clientRequestId),
]);

export const insertPurchaseSchema = createInsertSchema(purchases).omit({
  id: true,
  createdAt: true,
});
export type InsertPurchase = z.infer<typeof insertPurchaseSchema>;
export type Purchase = typeof purchases.$inferSelect;

export const venueFollows = pgTable("venue_follows", {
  id: serial("id").primaryKey(),
  followerType: text("follower_type").notNull(),
  followerId: integer("follower_id").notNull(),
  followeeType: text("followee_type").notNull(),
  followeeId: integer("followee_id").notNull(),
  status: text("status").notNull().default("following"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("venue_follows_unique_idx").on(table.followerType, table.followerId, table.followeeType, table.followeeId),
]);

export const insertVenueFollowSchema = createInsertSchema(venueFollows).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertVenueFollow = z.infer<typeof insertVenueFollowSchema>;
export type VenueFollow = typeof venueFollows.$inferSelect;

// =====================================================================
// MODERATION V2 — Jobs, Actions, Strikes, Text Records, Appeals
// =====================================================================

export const moderationJobs = pgTable("moderation_jobs", {
  id: serial("id").primaryKey(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  status: text("status").notNull().default("queued"),
  priority: integer("priority").notNull().default(50),
  attempts: integer("attempts").notNull().default(0),
  provider: text("provider"),
  createdAt: timestamp("created_at").defaultNow(),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  nextRunAt: timestamp("next_run_at").defaultNow(),
  error: text("error"),
});

export const insertModerationJobSchema = createInsertSchema(moderationJobs).omit({
  id: true,
  createdAt: true,
});
export type InsertModerationJob = z.infer<typeof insertModerationJobSchema>;
export type ModerationJob = typeof moderationJobs.$inferSelect;

export const moderationActionsV2 = pgTable("moderation_actions_v2", {
  id: serial("id").primaryKey(),
  actorType: text("actor_type").notNull(),
  actorId: integer("actor_id"),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  before: jsonb("before"),
  after: jsonb("after"),
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertModerationActionV2Schema = createInsertSchema(moderationActionsV2).omit({
  id: true,
  createdAt: true,
});
export type InsertModerationActionV2 = z.infer<typeof insertModerationActionV2Schema>;
export type ModerationActionV2 = typeof moderationActionsV2.$inferSelect;

export const userStrikes = pgTable("user_strikes", {
  userId: integer("user_id").primaryKey(),
  strikePoints: integer("strike_points").notNull().default(0),
  lastStrikeAt: timestamp("last_strike_at"),
  lastStrikeReason: text("last_strike_reason"),
  accountState: text("account_state").notNull().default("ok"),
});

export const insertUserStrikeSchema = createInsertSchema(userStrikes);
export type InsertUserStrike = z.infer<typeof insertUserStrikeSchema>;
export type UserStrike = typeof userStrikes.$inferSelect;

export const textRecords = pgTable("text_records", {
  id: serial("id").primaryKey(),
  ownerUserId: integer("owner_user_id").notNull(),
  context: text("context").notNull(),
  content: text("content").notNull(),
  moderationState: text("moderation_state").notNull().default("pending"),
  moderationScores: jsonb("moderation_scores").default({}),
  moderationLabels: text("moderation_labels").array().default([]),
  moderationReasons: text("moderation_reasons").array().default([]),
  moderationConfidence: doublePrecision("moderation_confidence").default(0),
  moderationProvider: text("moderation_provider"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertTextRecordSchema = createInsertSchema(textRecords).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertTextRecord = z.infer<typeof insertTextRecordSchema>;
export type TextRecord = typeof textRecords.$inferSelect;

export const appeals = pgTable("appeals", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  targetType: text("target_type").notNull(),
  targetId: text("target_id").notNull(),
  message: text("message"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
  reviewedBy: integer("reviewed_by"),
  reviewedAt: timestamp("reviewed_at"),
});

export const insertAppealSchema = createInsertSchema(appeals).omit({
  id: true,
  createdAt: true,
});
export type InsertAppeal = z.infer<typeof insertAppealSchema>;
export type Appeal = typeof appeals.$inferSelect;

// =====================================================================
// CRONOPS — Self-Healing Maintenance System
// =====================================================================

export const cronRuns = pgTable("cron_runs", {
  id: serial("id").primaryKey(),
  jobKey: text("job_key").notNull(),
  runSource: text("run_source").notNull(), // 'scheduler' | 'manual' | 'internal_trigger'
  status: text("status").notNull(), // 'running' | 'success' | 'warning' | 'failed' | 'skipped'
  startedAt: timestamp("started_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
  durationMs: integer("duration_ms"),
  locked: boolean("locked").default(false),
  batchCount: integer("batch_count").default(0),
  rowsAffected: integer("rows_affected").default(0),
  meta: jsonb("meta").default({}),
  error: text("error"),
});

export const insertCronRunSchema = createInsertSchema(cronRuns).omit({
  id: true,
  startedAt: true,
});
export type InsertCronRun = z.infer<typeof insertCronRunSchema>;
export type CronRun = typeof cronRuns.$inferSelect;

export const cronJobState = pgTable("cron_job_state", {
  jobKey: text("job_key").primaryKey(),
  isPaused: boolean("is_paused").default(false),
  lastSuccessAt: timestamp("last_success_at"),
  lastFailureAt: timestamp("last_failure_at"),
  failureCount: integer("failure_count").default(0),
  lastCursor: jsonb("last_cursor").default({}),
  lastMeta: jsonb("last_meta").default({}),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertCronJobStateSchema = createInsertSchema(cronJobState).omit({
  updatedAt: true,
});
export type InsertCronJobState = z.infer<typeof insertCronJobStateSchema>;
export type CronJobState = typeof cronJobState.$inferSelect;

export const systemHealthSnapshots = pgTable("system_health_snapshots", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").defaultNow(),
  severity: text("severity").notNull(), // 'ok' | 'warn' | 'degraded' | 'critical'
  subsystem: text("subsystem").notNull(), // 'presence' | 'media' | 'store' | 'admin' | 'db' | 'cronops', etc.
  summary: text("summary").notNull(),
  metrics: jsonb("metrics").default({}),
});

export const insertSystemHealthSnapshotSchema = createInsertSchema(systemHealthSnapshots).omit({
  id: true,
  createdAt: true,
});
export type InsertSystemHealthSnapshot = z.infer<typeof insertSystemHealthSnapshotSchema>;
export type SystemHealthSnapshot = typeof systemHealthSnapshots.$inferSelect;

export const dataAnomalies = pgTable("data_anomalies", {
  id: serial("id").primaryKey(),
  createdAt: timestamp("created_at").defaultNow(),
  severity: text("severity").notNull(), // 'warn' | 'critical'
  type: text("type").notNull(), // 'duplicate_place_id', 'orphan_media', 'bad_follow_state', etc.
  entityType: text("entity_type").notNull(),
  entityId: integer("entity_id"),
  details: jsonb("details").default({}),
  resolvedAt: timestamp("resolved_at"),
});

export const insertDataAnomalySchema = createInsertSchema(dataAnomalies).omit({
  id: true,
  createdAt: true,
});
export type InsertDataAnomaly = z.infer<typeof insertDataAnomalySchema>;
export type DataAnomaly = typeof dataAnomalies.$inferSelect;

export const regionalBulletins = pgTable("regional_bulletins", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  regionKey: text("region_key").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  type: text("type").notNull(), // 'deal' | 'promo' | 'discount' | 'special' | 'reservation' | 'news'
  mediaUrl: text("media_url"),
  startsAt: timestamp("starts_at"),
  endsAt: timestamp("ends_at"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertRegionalBulletinSchema = createInsertSchema(regionalBulletins).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertRegionalBulletin = z.infer<typeof insertRegionalBulletinSchema>;
export type RegionalBulletin = typeof regionalBulletins.$inferSelect;

export const menuVersions = pgTable("menu_versions", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  name: text("name").notNull().default("Main Menu"),
  status: text("status").notNull().default("draft"),
  isPublished: boolean("is_published").default(false),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertMenuVersionSchema = createInsertSchema(menuVersions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertMenuVersion = z.infer<typeof insertMenuVersionSchema>;
export type MenuVersion = typeof menuVersions.$inferSelect;

export const menuSections = pgTable("menu_sections", {
  id: serial("id").primaryKey(),
  menuVersionId: integer("menu_version_id").notNull(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").default(0),
});

export const insertMenuSectionSchema = createInsertSchema(menuSections).omit({
  id: true,
});
export type InsertMenuSection = z.infer<typeof insertMenuSectionSchema>;
export type MenuSection = typeof menuSections.$inferSelect;

export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  menuSectionId: integer("menu_section_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").default("EUR"),
  tags: jsonb("tags"),
  imageUrl: text("image_url"),
  isAvailable: boolean("is_available").default(true),
  sortOrder: integer("sort_order").default(0),
});

export const insertMenuItemSchema = createInsertSchema(menuItems).omit({
  id: true,
});
export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;
export type MenuItem = typeof menuItems.$inferSelect;

// ── Platform Contact Configuration ──────────────────────────────────
export const PLATFORM_EMAILS = {
  support: 'support@venuevue.social',
  operations: 'operations@venuevue.social',
  noreply: 'noreply@venuevue.social',
} as const;

// ── Support Mailbox ─────────────────────────────────────────────────
export const supportTickets = pgTable("support_tickets", {
  id: serial("id").primaryKey(),
  userId: integer("user_id"),
  name: text("name").notNull(),
  email: text("email").notNull(),
  category: text("category").notNull(), // 'report' | 'complaint' | 'inquiry' | 'feedback' | 'bug' | 'feature_request' | 'account' | 'billing' | 'other'
  subject: text("subject").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("open"), // 'open' | 'in_progress' | 'resolved' | 'closed'
  priority: text("priority").notNull().default("normal"), // 'low' | 'normal' | 'high' | 'urgent'
  assignedTo: integer("assigned_to"),
  adminNotes: text("admin_notes"),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertSupportTicketSchema = createInsertSchema(supportTickets).omit({
  id: true,
  status: true,
  priority: true,
  assignedTo: true,
  adminNotes: true,
  resolvedAt: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;
export type SupportTicket = typeof supportTickets.$inferSelect;

export const supportTicketReplies = pgTable("support_ticket_replies", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull(),
  userId: integer("user_id"),
  isStaff: boolean("is_staff").default(false),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSupportTicketReplySchema = createInsertSchema(supportTicketReplies).omit({
  id: true,
  createdAt: true,
});

export const datingPasses = pgTable("dating_passes", {
  id: serial("id").primaryKey(),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
});

export const insertDatingPassSchema = createInsertSchema(datingPasses).omit({
  id: true,
  createdAt: true,
});

export type InsertDatingPass = z.infer<typeof insertDatingPassSchema>;
export type DatingPass = typeof datingPasses.$inferSelect;
export type InsertSupportTicketReply = z.infer<typeof insertSupportTicketReplySchema>;
export type SupportTicketReply = typeof supportTicketReplies.$inferSelect;

export const presenceSessionsCache = pgTable("presence_sessions_cache", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(),
  beaconOn: boolean("beacon_on").default(false),
  mode: text("mode"),
  presence: text("presence"),
  venueId: text("venue_id"),
  placeId: text("place_id"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  accuracyM: doublePrecision("accuracy_m"),
  boostActive: boolean("boost_active").default(false),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  syncedAt: timestamp("synced_at").defaultNow().notNull(),
});

export const presenceAnomalies = pgTable("presence_anomalies", {
  id: serial("id").primaryKey(),
  anomalyType: text("anomaly_type").notNull(),
  userId: text("user_id"),
  details: jsonb("details"),
  detectedAt: timestamp("detected_at").defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at"),
});

export const citiesIndex = pgTable("cities_index", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  asciiName: text("ascii_name").notNull(),
  countryCode: text("country_code").notNull(),
  admin1: text("admin1"),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  population: integer("population").default(0),
  timezone: text("timezone"),
});

export type CityIndex = typeof citiesIndex.$inferSelect;

export const vvEventsOutbox = pgTable("vv_events_outbox", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(),
  payload: jsonb("payload"),
  dedupeKey: text("dedupe_key").unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
});

// User Google Calendar OAuth Tokens
export const userGoogleCalendarTokens = pgTable("user_google_calendar_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  accessToken: text("access_token").notNull(),
  refreshToken: text("refresh_token"),
  tokenExpiry: timestamp("token_expiry"),
  calendarId: text("calendar_id").default("primary"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const insertUserGoogleCalendarTokenSchema = createInsertSchema(userGoogleCalendarTokens).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertUserGoogleCalendarToken = z.infer<typeof insertUserGoogleCalendarTokenSchema>;
export type UserGoogleCalendarToken = typeof userGoogleCalendarTokens.$inferSelect;

// =====================================================================
// GIFT TRANSACTIONS V1
// =====================================================================
export const giftTransactions = pgTable("gift_transactions", {
  id: serial("id").primaryKey(),
  senderId: integer("sender_id").notNull(),
  receiverId: integer("receiver_id").notNull(),
  giftCatalogId: integer("gift_catalog_id").notNull(),
  giftId: text("gift_id").notNull(),
  costCredits: integer("cost_credits").notNull().default(0),
  surface: text("surface").notNull(),
  conversationId: text("conversation_id"),
  status: text("status").notNull().default("delivered"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertGiftTransactionSchema = createInsertSchema(giftTransactions).omit({
  id: true,
  createdAt: true,
});
export type InsertGiftTransaction = z.infer<typeof insertGiftTransactionSchema>;
export type GiftTransaction = typeof giftTransactions.$inferSelect;

// =====================================================================
// PRO BADGE SLOTS V1
// =====================================================================
export const proBadgeSlots = pgTable("pro_badge_slots", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  slotIndex: integer("slot_index").notNull().default(0),
  purchaseId: integer("purchase_id"),
  badgeImageUrl: text("badge_image_url"),
  badgeLabel: text("badge_label"),
  attestation: text("attestation"),
  status: text("status").notNull().default("empty"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("pro_badge_slots_user_slot_idx").on(table.userId, table.slotIndex),
]);

export const insertProBadgeSlotSchema = createInsertSchema(proBadgeSlots).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertProBadgeSlot = z.infer<typeof insertProBadgeSlotSchema>;
export type ProBadgeSlot = typeof proBadgeSlots.$inferSelect;

// =====================================================================
// STORE SKU ↔ PRODUCT MAP V1
// =====================================================================
export const storeSkuProductMap = pgTable("store_sku_product_map", {
  id: serial("id").primaryKey(),
  skuId: integer("sku_id").notNull(),
  productId: integer("product_id").notNull(),
  stripePriceId: text("stripe_price_id"),
  isCanonical: boolean("is_canonical").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  uniqueIndex("sku_product_map_sku_product_idx").on(table.skuId, table.productId),
]);

export const insertStoreSkuProductMapSchema = createInsertSchema(storeSkuProductMap).omit({
  id: true,
  createdAt: true,
});
export type InsertStoreSkuProductMap = z.infer<typeof insertStoreSkuProductMapSchema>;
export type StoreSkuProductMap = typeof storeSkuProductMap.$inferSelect;

export const processedWebhookEvents = pgTable("processed_webhook_events", {
  id: serial("id").primaryKey(),
  eventId: varchar("event_id", { length: 255 }).notNull().unique(),
  eventType: varchar("event_type", { length: 255 }),
  processedAt: timestamp("processed_at").defaultNow(),
  result: text("result"),
});

// =====================================================================
// LOGIN ACTIVITY TABLE (Infrastructure Hardening)
// =====================================================================
export const loginActivity = pgTable("login_activity", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  loginAt: timestamp("login_at").defaultNow(),
  success: boolean("success").default(true),
  failureReason: text("failure_reason"),
});

export const insertLoginActivitySchema = createInsertSchema(loginActivity).omit({ id: true, loginAt: true });
export type InsertLoginActivity = z.infer<typeof insertLoginActivitySchema>;
export type LoginActivity = typeof loginActivity.$inferSelect;

// =====================================================================
// USER RECOMMENDATIONS TABLE (Collaborative Filtering)
// =====================================================================
export const userRecommendations = pgTable("user_recommendations", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  recommendedUserId: integer("recommended_user_id").notNull(),
  score: doublePrecision("score").notNull().default(0),
  reason: text("reason"),
  computedAt: timestamp("computed_at").defaultNow(),
}, (table) => [
  index("idx_user_recs_user_id").on(table.userId),
  index("idx_user_recs_score").on(table.userId, table.score),
  uniqueIndex("idx_user_recs_unique_pair").on(table.userId, table.recommendedUserId),
]);

export const insertUserRecommendationSchema = createInsertSchema(userRecommendations).omit({
  id: true,
  computedAt: true,
});
export type InsertUserRecommendation = z.infer<typeof insertUserRecommendationSchema>;
export type UserRecommendation = typeof userRecommendations.$inferSelect;

export const backgroundJobs = pgTable("background_jobs", {
  id: serial("id").primaryKey(),
  queue: text("queue").notNull(),
  payload: jsonb("payload").notNull(),
  status: text("status").notNull().default("queued"),
  priority: integer("priority").notNull().default(50),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  error: text("error"),
  result: jsonb("result"),
  createdAt: timestamp("created_at").defaultNow(),
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  nextRunAt: timestamp("next_run_at").defaultNow(),
}, (table) => [
  index("bg_jobs_queue_status_idx").on(table.queue, table.status),
  index("bg_jobs_next_run_idx").on(table.nextRunAt),
]);

export const insertBackgroundJobSchema = createInsertSchema(backgroundJobs).omit({
  id: true,
  createdAt: true,
  startedAt: true,
  finishedAt: true,
});
export type InsertBackgroundJob = z.infer<typeof insertBackgroundJobSchema>;
export type BackgroundJob = typeof backgroundJobs.$inferSelect;

// =====================================================================
// UPLOAD SESSIONS TABLE (Resumable/Chunked Media Uploads)
// =====================================================================
export const uploadSessions = pgTable("upload_sessions", {
  id: serial("id").primaryKey(),
  uploadId: text("upload_id").notNull().unique(),
  userId: integer("user_id").notNull(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  totalSize: integer("total_size").notNull(),
  chunkSize: integer("chunk_size").notNull(),
  totalChunks: integer("total_chunks").notNull(),
  receivedChunks: integer("received_chunks").notNull().default(0),
  context: text("context").notNull().default("profile"),
  status: text("status").notNull().default("pending"),
  chunksDir: text("chunks_dir").notNull(),
  finalPath: text("final_path"),
  finalUrl: text("final_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  index("idx_upload_sessions_upload_id").on(table.uploadId),
  index("idx_upload_sessions_user_id").on(table.userId),
  index("idx_upload_sessions_status").on(table.status),
]);

export const insertUploadSessionSchema = createInsertSchema(uploadSessions).omit({
  id: true,
  receivedChunks: true,
  finalPath: true,
  finalUrl: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUploadSession = z.infer<typeof insertUploadSessionSchema>;
export type UploadSession = typeof uploadSessions.$inferSelect;
