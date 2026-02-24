import { 
  venues, type Venue, type InsertVenue,
  checkIns, type CheckIn, type InsertCheckIn,
  reactions, type Reaction, type InsertReaction,
  users, type User, type InsertUser, type UpdateUserProfile, type UpdateUserPrivacy,
  matches, type Match, type InsertMatch,
  messages, type Message, type InsertMessage,
  directMessages, type DirectMessage, type InsertDirectMessage,
  announcements, type Announcement, type InsertAnnouncement,
  events, type Event, type InsertEvent,
  venueEvents, type VenueEvent, type InsertVenueEvent,
  reservations, type Reservation, type InsertReservation,
  rsvps, type Rsvp, type InsertRsvp,
  blockedUsers, type BlockedUser, type InsertBlockedUser,
  reports, type Report, type InsertReport,
  stories, type Story, type InsertStory,
  notifications, type Notification, type InsertNotification,
  recentlyMet, type RecentlyMet, type InsertRecentlyMet,
  follows, type Follow, type InsertFollow,
  featureFlags, type FeatureFlag, type InsertFeatureFlag,
  venueOpsConfigs, type VenueOpsConfig, type InsertVenueOpsConfig,
  venueTables, type VenueTable, type InsertVenueTable,
  venueOpsReservations, type VenueOpsReservation, type InsertVenueOpsReservation,
  waitlistEntries, type WaitlistEntry, type InsertWaitlistEntry,
  venueOrders, type VenueOrder, type InsertVenueOrder,
  serviceRequests, type ServiceRequest, type InsertServiceRequest,
  messageRequests, type MessageRequest, type InsertMessageRequest,
  passwordResetTokens, type PasswordResetToken, type InsertPasswordResetToken,
  venueMembers, type VenueMember, type InsertVenueMember, type UpdateVenueMember,
  type VenueMemberRoleType, hasVenueRole,
  venueInvites, type VenueInvite, type InsertVenueInvite,
  userMedia, type UserMedia, type InsertUserMedia,
  venueMedia, type VenueMedia, type InsertVenueMedia,
  adminAuditLog, type AdminAuditLog, type InsertAdminAuditLog,
  storyReactions, type StoryReaction, type InsertStoryReaction,
  storyReplies, type StoryReply, type InsertStoryReply,
  venueLikes, type VenueLike, type InsertVenueLike,
  adminSettings, type AdminSetting, AdminSettingsDefaults,
  venueTeamMembers, type VenueTeamMember, type InsertVenueTeamMember,
  venueServiceToggles, type VenueServiceToggle, type InsertVenueServiceToggle,
  opsReservations, type OpsReservation, type InsertOpsReservation,
  opsTables, type OpsTable, type InsertOpsTable,
  opsServiceRequests, type OpsServiceRequest, type InsertOpsServiceRequest,
  orderTickets, type OrderTicket, type InsertOrderTicket,
  opsVenueEvents, type OpsVenueEvent, type InsertOpsVenueEvent,
  beaconLikes, type BeaconLike, type InsertBeaconLike,
  matchThreads, type MatchThread, type InsertMatchThread,
  venueBoostPackages, type VenueBoostPackage, type InsertVenueBoostPackage,
  venueEntitlements, type VenueEntitlement, type InsertVenueEntitlement,
  venueBoosts, type VenueBoost, type InsertVenueBoost,
  venueBoostEvents, type VenueBoostEvent, type InsertVenueBoostEvent,
  vibeTimeseries, type VibeTimeseries, type InsertVibeTimeseries,
  userBadges, type UserBadge, type InsertUserBadge,
  badgeCatalog, type BadgeCatalogEntry, type InsertBadgeCatalog,
  userProfessionalBadges, type UserProfessionalBadge, type InsertUserProfessionalBadge,
  moderationItems, type ModerationItem, type InsertModerationItem,
  moderationAudit, type ModerationAudit, type InsertModerationAudit,
  messageReactions, type MessageReaction, type InsertMessageReaction, SAFE_REACTION_EMOJIS,
  regionalBulletins, type RegionalBulletin, type InsertRegionalBulletin,
  menuVersions, type MenuVersion, type InsertMenuVersion,
  menuSections, type MenuSection, type InsertMenuSection,
  menuItems, type MenuItem, type InsertMenuItem,
  supportTickets, type SupportTicket, type InsertSupportTicket,
  supportTicketReplies, type SupportTicketReply, type InsertSupportTicketReply,
  datingPasses,
  userGoogleCalendarTokens, type UserGoogleCalendarToken, type InsertUserGoogleCalendarToken,
} from "@shared/schema";
import { db, dbRead } from "./db";
import { eq, and, or, desc, asc, sql, gt, lt, ne, isNull, ilike, gte, like, inArray, count } from "drizzle-orm";
import { encrypt, decrypt, encryptIfEnabled, decryptIfNeeded } from "./encryption";

// This is a memory storage implementation
export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  deleteUser(id: number): Promise<boolean>;
  updateUserDatingMode(userId: number, datingMode: boolean): Promise<User | undefined>;
  updateUserProfile(userId: number, profile: UpdateUserProfile): Promise<User | undefined>;
  
  // Venue operations
  getVenues(): Promise<Venue[]>;
  getVenue(id: number): Promise<Venue | undefined>;
  getVenueByCheckInCode(code: string): Promise<Venue | undefined>;
  createVenue(venue: InsertVenue): Promise<Venue>;
  updateVenue(id: number, venue: Partial<InsertVenue>): Promise<Venue | undefined>;
  updateVenueQRCode(id: number, qrCode: string): Promise<Venue | undefined>;
  deleteVenue(id: number): Promise<boolean>;
  updateVenueActiveUsers(id: number, delta: number): Promise<Venue | undefined>;
  getVenueActiveUserCount(id: number): Promise<number>;
  updateVenueTrendingStatus(id: number): Promise<Venue | undefined>;
  
  // Check-in operations
  getCheckIns(venueId?: number): Promise<CheckIn[]>;
  getCheckInBySessionId(sessionId: string): Promise<CheckIn | undefined>;
  createCheckIn(checkIn: InsertCheckIn): Promise<CheckIn>;
  updateCheckIn(id: number, checkIn: Partial<CheckIn>): Promise<CheckIn | undefined>;
  deleteCheckIn(id: number): Promise<boolean>;
  boostCheckIn(id: number): Promise<CheckIn | undefined>;
  
  // Reaction operations
  createReaction(reaction: InsertReaction): Promise<Reaction>;
  getReactions(userId: number): Promise<Reaction[]>;
  getRecentWave(fromUserId: number, toUserId: number, hoursAgo: number): Promise<Reaction | undefined>;
  getRecentReactionByType(fromUserId: number, toUserId: number, type: string, hoursAgo: number): Promise<Reaction | undefined>;
  getReactionsByVenueAndType(venueId: number, type: string, hoursAgo: number): Promise<Reaction[]>;
  
  // Match operations (dating mode)
  createMatch(match: InsertMatch): Promise<Match>;
  getMatch(id: number): Promise<Match | undefined>;
  getMatchesByUser(userId: number): Promise<Match[]>;
  updateMatchStatus(id: number, status: string): Promise<Match | undefined>;
  getMatchByUsers(userId1: number, userId2: number): Promise<Match | undefined>;
  getDatingCandidates(userId: number, limit?: number): Promise<User[]>;
  
  // Match operations extended (Match Engine V1)
  getMatchByUsersAndMode(userId1: number, userId2: number, mode: string): Promise<Match | undefined>;
  getMatchesByUserAndMode(userId: number, mode: string): Promise<Match[]>;

  // Match Thread operations (Match Engine V1)
  createMatchThread(thread: InsertMatchThread): Promise<MatchThread>;
  getMatchThreadsByUser(userId: number): Promise<MatchThread[]>;
  getMatchThread(matchId: number): Promise<MatchThread | undefined>;
  updateMatchThreadLastMessage(matchId: number): Promise<MatchThread | undefined>;

  // Beacon discovery operations
  getBeaconCandidates(userId: number, mode: string, radiusMeters: number, staleMinutes: number): Promise<User[]>;
  createBeaconLike(like: InsertBeaconLike): Promise<BeaconLike>;
  getBeaconLike(fromUserId: number, toUserId: number, mode: string): Promise<BeaconLike | undefined>;
  getBeaconLikesByUser(userId: number, mode: string): Promise<BeaconLike[]>;
  updateUserLocation(userId: number, latitude: string, longitude: string): Promise<User | undefined>;
  
  // Message operations (venue chat)
  createMessage(message: InsertMessage): Promise<Message>;
  getMessagesByVenue(venueId: number, limit?: number): Promise<Message[]>;
  getMessage(id: number): Promise<Message | undefined>;
  toggleMessageReaction(messageId: number, userId: number, emoji: string): Promise<Message>;
  
  // Direct message operations
  createDirectMessage(dm: InsertDirectMessage): Promise<DirectMessage>;
  getDirectMessages(userId1: number, userId2: number): Promise<DirectMessage[]>;
  getConversations(userId: number): Promise<{ userId: number; lastMessage: DirectMessage; unreadCount: number }[]>;
  markMessagesAsRead(fromUserId: number, toUserId: number): Promise<void>;
  getUnreadMessageCount(userId: number): Promise<number>;
  getDirectMessagesInTimeWindow(hoursAgo: number): Promise<DirectMessage[]>;
  getDirectMessageById(id: number): Promise<DirectMessage | undefined>;
  
  // Message reaction operations (DM reactions)
  toggleDMReaction(messageId: number, userId: number, emoji: string): Promise<{ added: boolean; reaction?: MessageReaction }>;
  getDMReactionsForMessages(messageIds: number[]): Promise<{ messageId: number; emoji: string; count: number; userIds: number[] }[]>;
  
  // Admin operations
  updateUserAdmin(userId: number, isAdmin: boolean): Promise<User | undefined>;
  createAnnouncement(announcement: InsertAnnouncement): Promise<Announcement>;
  getAnnouncementsByVenue(venueId: number): Promise<Announcement[]>;
  getGlobalAnnouncements(): Promise<Announcement[]>;
  getVenueStats(venueId: number): Promise<{ totalCheckIns: number; currentUsers: number; totalReactions: number }>;
  
  // Event operations
  createEvent(event: InsertEvent): Promise<Event>;
  getEventsByVenue(venueId: number): Promise<Event[]>;
  getEvent(id: number): Promise<Event | undefined>;
  
  // Reservation operations
  createReservation(reservation: InsertReservation): Promise<Reservation>;
  getUserReservations(userId: number): Promise<Reservation[]>;
  getVenueReservations(venueId: number): Promise<Reservation[]>;
  updateReservationStatus(id: number, status: string): Promise<Reservation | undefined>;
  
  // RSVP operations
  createRSVP(rsvp: InsertRsvp): Promise<Rsvp>;
  updateRSVP(id: number, status: string): Promise<Rsvp | undefined>;
  getEventRSVPs(eventId: number): Promise<Rsvp[]>;
  getUserRSVPs(userId: number): Promise<Rsvp[]>;
  getRSVPByUserAndEvent(userId: number, eventId: number): Promise<Rsvp | undefined>;
  
  // Block operations
  blockUser(blockerId: number, blockedUserId: number): Promise<BlockedUser>;
  unblockUser(blockerId: number, blockedUserId: number): Promise<boolean>;
  getBlockedUsers(userId: number): Promise<BlockedUser[]>;
  isBlocked(blockerId: number, blockedUserId: number): Promise<boolean>;
  
  // Report operations
  createReport(report: InsertReport): Promise<Report>;
  getReports(): Promise<Report[]>;
  updateReportStatus(id: number, status: string): Promise<Report | undefined>;
  isBlockedEither(userA: number, userB: number): Promise<boolean>;
  getRecentReportCount(reporterId: number, hoursBack?: number): Promise<number>;
  
  // Privacy operations
  updateUserPrivacy(userId: number, privacy: UpdateUserPrivacy): Promise<User | undefined>;
  
  // Story operations
  createStory(story: InsertStory): Promise<Story>;
  updateStory(id: number, updates: Partial<Story>): Promise<Story | undefined>;
  getStoriesByVenue(venueId: number): Promise<Story[]>;
  getStoriesByPlaceId(placeId: string): Promise<Story[]>;
  getStoriesByUser(userId: number): Promise<Story[]>;
  getActiveStories(): Promise<Story[]>;
  deleteStory(id: number): Promise<boolean>;
  getStory(id: number): Promise<Story | undefined>;
  
  // Story reaction operations
  createStoryReaction(reaction: InsertStoryReaction): Promise<StoryReaction>;
  getStoryReactionCounts(storyId: number): Promise<Record<string, number>>;
  
  // Story reply operations
  createStoryReply(reply: InsertStoryReply): Promise<StoryReply>;
  getStoryReplies(storyId: number): Promise<StoryReply[]>;
  
  // Notification operations
  createNotification(notification: InsertNotification): Promise<Notification>;
  getNotifications(userId: number): Promise<Notification[]>;
  markNotificationRead(id: number): Promise<Notification | undefined>;
  getUnreadNotificationCount(userId: number): Promise<number>;
  
  // Recently Met operations
  addRecentlyMet(entry: InsertRecentlyMet): Promise<RecentlyMet>;
  getRecentlyMet(userId: number): Promise<RecentlyMet[]>;
  haveRecentlyMet(userId1: number, userId2: number): Promise<boolean>;
  cleanupExpiredRecentlyMet(): Promise<void>;
  
  // Follow operations
  followUser(followerId: number, followingId: number, status?: 'pending' | 'approved' | 'blocked'): Promise<Follow>;
  unfollowUser(followerId: number, followingId: number): Promise<void>;
  getFollowers(userId: number): Promise<User[]>;
  getFollowing(userId: number): Promise<User[]>;
  isFollowing(followerId: number, followingId: number): Promise<boolean>;
  getFollowCounts(userId: number): Promise<{followers: number, following: number}>;
  getPendingFollowRequests(userId: number): Promise<{follow: Follow; user: User}[]>;
  getOutgoingFollowRequests(userId: number): Promise<{follow: Follow; user: User}[]>;
  getFollowById(id: number): Promise<Follow | undefined>;
  updateFollowStatus(id: number, status: 'pending' | 'approved' | 'blocked'): Promise<Follow | undefined>;
  deleteFollow(id: number): Promise<boolean>;
  getFollowStatus(followerId: number, followingId: number): Promise<Follow | undefined>;
  getFullFollowRelationship(currentUserId: number, targetUserId: number): Promise<{
    relationship: 'none' | 'following' | 'requested' | 'incoming_request' | 'blocked';
    followId?: number;
    contactAccepted: boolean;
    isMutual: boolean;
  }>;
  
  // Admin extended operations
  getAllUsers(): Promise<User[]>;
  updateUserById(userId: number, updates: Partial<User>): Promise<User | undefined>;
  getAllReservations(): Promise<Reservation[]>;
  getAllMessages(limit?: number): Promise<Message[]>;
  deleteMessage(id: number): Promise<boolean>;
  
  // Feature flags operations
  getFeatureFlags(): Promise<FeatureFlag[]>;
  getFeatureFlag(key: string): Promise<FeatureFlag | undefined>;
  setFeatureFlag(key: string, enabled: boolean, updatedBy: number): Promise<FeatureFlag | undefined>;
  createFeatureFlag(data: InsertFeatureFlag): Promise<FeatureFlag>;
  seedDefaultFeatureFlags(): Promise<void>;
  
  // Venue capabilities operations
  updateVenueCapabilities(venueId: number, capabilities: Partial<{
    reservationsEnabled: boolean;
    waitlistEnabled: boolean;
    tableSeatingEnabled: boolean;
    orderingEnabled: boolean;
    serviceRequestsEnabled: boolean;
    eventsEnabled: boolean;
    customModulesEnabled: boolean;
  }>): Promise<Venue | undefined>;
  
  // Venue Ops - Config operations
  getVenueOpsConfig(venueId: number): Promise<VenueOpsConfig | undefined>;
  createVenueOpsConfig(config: InsertVenueOpsConfig): Promise<VenueOpsConfig>;
  updateVenueOpsConfig(venueId: number, config: Partial<InsertVenueOpsConfig>): Promise<VenueOpsConfig | undefined>;
  
  // Venue Ops - Table operations
  getVenueTables(venueId: number): Promise<VenueTable[]>;
  getVenueTable(id: number): Promise<VenueTable | undefined>;
  createVenueTable(table: InsertVenueTable): Promise<VenueTable>;
  updateVenueTable(id: number, table: Partial<InsertVenueTable>): Promise<VenueTable | undefined>;
  deleteVenueTable(id: number): Promise<boolean>;
  
  // Venue Ops - Reservation operations
  getVenueOpsReservations(venueId: number): Promise<VenueOpsReservation[]>;
  getVenueOpsReservation(id: number): Promise<VenueOpsReservation | undefined>;
  createVenueOpsReservation(reservation: InsertVenueOpsReservation): Promise<VenueOpsReservation>;
  updateVenueOpsReservation(id: number, reservation: Partial<VenueOpsReservation>): Promise<VenueOpsReservation | undefined>;
  
  // Venue Ops - Waitlist operations
  getWaitlistEntries(venueId: number): Promise<WaitlistEntry[]>;
  getWaitlistEntry(id: number): Promise<WaitlistEntry | undefined>;
  createWaitlistEntry(entry: InsertWaitlistEntry): Promise<WaitlistEntry>;
  updateWaitlistEntry(id: number, entry: Partial<WaitlistEntry>): Promise<WaitlistEntry | undefined>;
  deleteWaitlistEntry(id: number): Promise<boolean>;
  
  // Venue Ops - Order operations
  getVenueOrders(venueId: number): Promise<VenueOrder[]>;
  getVenueOrder(id: number): Promise<VenueOrder | undefined>;
  createVenueOrder(order: InsertVenueOrder): Promise<VenueOrder>;
  updateVenueOrder(id: number, order: Partial<VenueOrder>): Promise<VenueOrder | undefined>;
  
  // Venue Ops - Service Request operations
  getServiceRequests(venueId: number): Promise<ServiceRequest[]>;
  getServiceRequest(id: number): Promise<ServiceRequest | undefined>;
  createServiceRequest(request: InsertServiceRequest): Promise<ServiceRequest>;
  updateServiceRequest(id: number, request: Partial<ServiceRequest>): Promise<ServiceRequest | undefined>;
  
  // Message Request operations
  createMessageRequest(request: InsertMessageRequest): Promise<MessageRequest>;
  getMessageRequest(id: number): Promise<MessageRequest | undefined>;
  getMessageRequestsByUser(userId: number): Promise<MessageRequest[]>;
  getSentMessageRequests(userId: number): Promise<MessageRequest[]>;
  getMessageRequestBetweenUsers(fromUserId: number, toUserId: number): Promise<MessageRequest | undefined>;
  updateMessageRequestStatus(id: number, status: 'pending' | 'accepted' | 'declined'): Promise<MessageRequest | undefined>;
  hasAcceptedMessageRequest(userId1: number, userId2: number): Promise<boolean>;
  
  // Password Reset Token operations
  createPasswordResetToken(userId: number, tokenHash: string, expiresAt: Date): Promise<PasswordResetToken>;
  getPasswordResetTokenByHash(tokenHash: string): Promise<PasswordResetToken | undefined>;
  markPasswordResetTokenUsed(id: number): Promise<PasswordResetToken | undefined>;
  cleanupExpiredTokens(): Promise<void>;
  updateUserPassword(userId: number, newPassword: string): Promise<User | undefined>;
  
  // Venue Member operations
  getVenueMembers(venueId: number): Promise<VenueMember[]>;
  getVenueMember(venueId: number, userId: number): Promise<VenueMember | undefined>;
  getVenueMemberById(id: number): Promise<VenueMember | undefined>;
  createVenueMember(data: InsertVenueMember): Promise<VenueMember>;
  updateVenueMember(id: number, data: UpdateVenueMember): Promise<VenueMember | undefined>;
  deleteVenueMember(id: number): Promise<boolean>;
  canManageVenue(userId: number, venueId: number, minRole: VenueMemberRoleType): Promise<boolean>;
  getVenueMembersByUserId(userId: number): Promise<VenueMember[]>;
  
  // Venue Invite operations
  getVenueInvites(venueId: number): Promise<VenueInvite[]>;
  getVenueInviteByToken(token: string): Promise<VenueInvite | undefined>;
  createVenueInvite(data: InsertVenueInvite): Promise<VenueInvite>;
  updateVenueInviteStatus(id: number, status: string, acceptedByUserId?: number): Promise<VenueInvite | undefined>;
  deleteVenueInvite(id: number): Promise<boolean>;
  
  // User Media operations
  getUserMedia(userId: number): Promise<UserMedia[]>;
  getUserMediaWithModeration(userId: number): Promise<UserMedia[]>;
  createUserMedia(data: InsertUserMedia): Promise<UserMedia>;
  deleteUserMedia(id: number, userId: number): Promise<boolean>;
  softDeleteUserMedia(id: number, adminId: number): Promise<UserMedia | undefined>;
  restoreUserMedia(id: number, adminId: number): Promise<UserMedia | undefined>;
  flagUserMedia(id: number, adminId: number): Promise<UserMedia | undefined>;
  
  // Venue Media operations
  getVenueMedia(venueId: number): Promise<VenueMedia[]>;
  getVenueMediaWithModeration(venueId: number): Promise<VenueMedia[]>;
  createVenueMedia(data: InsertVenueMedia): Promise<VenueMedia>;
  softDeleteVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined>;
  restoreVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined>;
  flagVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined>;
  
  // Admin Audit Log operations
  createAuditLog(data: InsertAdminAuditLog): Promise<AdminAuditLog>;
  getAuditLogs(filters?: { actorAdminId?: number; actionType?: string; targetType?: string; limit?: number; offset?: number }): Promise<AdminAuditLog[]>;
  
  // Venue Events operations
  getVenueEvents(filters?: { city?: string; venueId?: number }): Promise<VenueEvent[]>;
  getVenueEventsByVenueId(venueId: number): Promise<VenueEvent[]>;
  getVenueEvent(id: number): Promise<VenueEvent | undefined>;
  createVenueEvent(event: InsertVenueEvent): Promise<VenueEvent>;
  updateVenueEvent(id: number, event: Partial<InsertVenueEvent>): Promise<VenueEvent | undefined>;
  deleteVenueEvent(id: number): Promise<boolean>;
  
  // Venue Likes operations
  likeVenue(userId: number, venueId: number): Promise<VenueLike>;
  unlikeVenue(userId: number, venueId: number): Promise<boolean>;
  getVenueLikes(userId: number): Promise<Venue[]>;
  isVenueLiked(userId: number, venueId: number): Promise<boolean>;
  getVenueLikeCount(venueId: number): Promise<number>;
  
  // Admin Settings operations
  getAdminSettings(): Promise<Record<string, string>>;
  setAdminSetting(key: string, value: string, updatedBy?: number): Promise<void>;
  clearExpiredStories(): Promise<number>;
  clearOldNotifications(daysOld: number): Promise<number>;
  clearAllPasswordResetTokens(): Promise<number>;
  getStoriesCount(): Promise<number>;
  getMatchesCount(): Promise<number>;
  
  // Venue Ops V2 - Team Members operations
  getVenueTeamMembers(venueId: number): Promise<VenueTeamMember[]>;
  getVenueTeamMember(venueId: number, userId: number): Promise<VenueTeamMember | undefined>;
  getVenueTeamMemberById(id: number): Promise<VenueTeamMember | undefined>;
  createVenueTeamMember(data: InsertVenueTeamMember): Promise<VenueTeamMember>;
  updateVenueTeamMember(id: number, data: Partial<InsertVenueTeamMember>): Promise<VenueTeamMember | undefined>;
  deleteVenueTeamMember(id: number): Promise<boolean>;
  
  // Venue Ops V2 - Service Toggles operations
  getVenueServiceToggles(venueId: number): Promise<VenueServiceToggle | undefined>;
  createVenueServiceToggles(data: InsertVenueServiceToggle): Promise<VenueServiceToggle>;
  updateVenueServiceToggles(venueId: number, data: Partial<InsertVenueServiceToggle>): Promise<VenueServiceToggle | undefined>;
  
  // Venue Ops V2 - Ops Reservations operations
  getOpsReservations(venueId: number, filters?: { status?: string; dateFrom?: Date; dateTo?: Date }): Promise<OpsReservation[]>;
  getOpsReservation(id: number): Promise<OpsReservation | undefined>;
  createOpsReservation(data: InsertOpsReservation): Promise<OpsReservation>;
  updateOpsReservation(id: number, data: Partial<OpsReservation>): Promise<OpsReservation | undefined>;
  
  // Venue Ops V2 - Ops Tables operations
  getOpsTables(venueId: number): Promise<OpsTable[]>;
  getOpsTable(id: number): Promise<OpsTable | undefined>;
  createOpsTable(data: InsertOpsTable): Promise<OpsTable>;
  updateOpsTable(id: number, data: Partial<InsertOpsTable>): Promise<OpsTable | undefined>;
  deleteOpsTable(id: number): Promise<boolean>;
  
  // Venue Ops V2 - Ops Service Requests operations
  getOpsServiceRequests(venueId: number, filters?: { status?: string }): Promise<OpsServiceRequest[]>;
  getOpsServiceRequest(id: number): Promise<OpsServiceRequest | undefined>;
  createOpsServiceRequest(data: InsertOpsServiceRequest): Promise<OpsServiceRequest>;
  updateOpsServiceRequest(id: number, data: Partial<OpsServiceRequest>): Promise<OpsServiceRequest | undefined>;
  
  // Venue Ops V2 - Order Tickets operations
  getOrderTickets(venueId: number, filters?: { status?: string }): Promise<OrderTicket[]>;
  getOrderTicket(id: number): Promise<OrderTicket | undefined>;
  createOrderTicket(data: InsertOrderTicket): Promise<OrderTicket>;
  updateOrderTicket(id: number, data: Partial<OrderTicket>): Promise<OrderTicket | undefined>;
  
  // Venue Ops V2 - Ops Venue Events operations
  getOpsVenueEvents(venueId: number): Promise<OpsVenueEvent[]>;
  getOpsVenueEvent(id: number): Promise<OpsVenueEvent | undefined>;
  createOpsVenueEvent(data: InsertOpsVenueEvent): Promise<OpsVenueEvent>;
  updateOpsVenueEvent(id: number, data: Partial<OpsVenueEvent>): Promise<OpsVenueEvent | undefined>;

  // Venue Boost operations
  getVenueBoostPackages(): Promise<VenueBoostPackage[]>;
  getVenueBoostPackage(id: number): Promise<VenueBoostPackage | undefined>;
  getVenueBoostPackageBySku(sku: string): Promise<VenueBoostPackage | undefined>;
  getVenueEntitlement(venueId: number): Promise<VenueEntitlement | undefined>;
  createVenueEntitlement(data: InsertVenueEntitlement): Promise<VenueEntitlement>;
  updateVenueEntitlementBalance(venueId: number, delta: number): Promise<VenueEntitlement | undefined>;
  getVenueBoosts(venueId: number): Promise<VenueBoost[]>;
  getVenueBoost(id: number): Promise<VenueBoost | undefined>;
  getActiveVenueBoosts(): Promise<VenueBoost[]>;
  createVenueBoost(data: InsertVenueBoost): Promise<VenueBoost>;
  updateVenueBoost(id: number, data: Partial<VenueBoost>): Promise<VenueBoost | undefined>;
  createVenueBoostEvent(data: InsertVenueBoostEvent): Promise<VenueBoostEvent>;
  getVenueBoostEvents(boostId: number): Promise<VenueBoostEvent[]>;
  getVenueBoostEventCount(boostId: number, eventType: string): Promise<number>;

  // Vibe Meter operations
  getVibeTimeseries(venueId: number, limit?: number): Promise<VibeTimeseries[]>;
  getLatestVibeBucket(venueId: number): Promise<VibeTimeseries | undefined>;
  upsertVibeBucket(data: InsertVibeTimeseries): Promise<VibeTimeseries>;

  // Badge operations
  getUserBadges(userId: number): Promise<UserBadge[]>;
  awardBadge(data: InsertUserBadge): Promise<UserBadge | null>;
  getUserBadge(userId: number, badgeKey: string): Promise<UserBadge | undefined>;
  getUserCheckInCount(userId: number): Promise<number>;
  getUserVenueCheckInCount(userId: number, venueId: number): Promise<number>;

  // Professional Badge operations
  getBadgeCatalog(): Promise<BadgeCatalogEntry[]>;
  getBadgeCatalogBySlug(slug: string): Promise<BadgeCatalogEntry | undefined>;
  getUserProfessionalBadges(userId: number): Promise<UserProfessionalBadge[]>;
  getUserProfessionalBadge(userId: number, badgeId: number): Promise<UserProfessionalBadge | undefined>;
  createUserProfessionalBadge(data: InsertUserProfessionalBadge): Promise<UserProfessionalBadge>;
  deleteUserProfessionalBadge(id: number, userId: number): Promise<boolean>;
  updateProfessionalBadgeStatus(id: number, status: string, verifiedBy?: number): Promise<UserProfessionalBadge | undefined>;
  updateProfessionalBadgeEvidence(id: number, userId: number, evidenceUrl: string, credentialId?: string | null): Promise<UserProfessionalBadge | undefined>;

  // Moderation operations (Admin Control Tower V1)
  getModerationItems(filters: {
    status?: string;
    sourceType?: string;
    severity?: number;
    venueId?: number;
    uploaderUserId?: number;
    beaconMode?: string;
    isMinorRelated?: boolean;
    isVenueOwned?: boolean;
    reportedOnly?: boolean;
    search?: string;
    createdAfter?: Date;
    sortBy?: string;
    sortDir?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: ModerationItem[]; total: number }>;
  getModerationItem(id: number): Promise<ModerationItem | undefined>;
  createModerationItem(data: InsertModerationItem): Promise<ModerationItem>;
  updateModerationItem(id: number, data: Partial<ModerationItem>): Promise<ModerationItem | undefined>;
  bulkUpdateModerationItems(ids: number[], data: Partial<ModerationItem>): Promise<number>;
  createModerationAudit(data: InsertModerationAudit): Promise<ModerationAudit>;
  getModerationAuditByItem(itemId: number): Promise<ModerationAudit[]>;

  // Age-restricted user queries
  getAgeRestrictedUsers(filters?: { status?: string; limit?: number; offset?: number }): Promise<{ users: User[]; total: number }>;
  updateMinorOuStatus(userId: number, status: string): Promise<User | undefined>;

  // Regional Bulletin operations
  getRegionalBulletins(regionKey: string): Promise<RegionalBulletin[]>;
  getVenueBulletins(venueId: number): Promise<RegionalBulletin[]>;
  getBulletin(id: number): Promise<RegionalBulletin | undefined>;
  createBulletin(data: InsertRegionalBulletin): Promise<RegionalBulletin>;
  updateBulletin(id: number, data: Partial<RegionalBulletin>): Promise<RegionalBulletin | undefined>;
  deleteBulletin(id: number): Promise<boolean>;

  // Menu operations
  getMenuVersionsByVenue(venueId: number): Promise<MenuVersion[]>;
  getPublishedMenuByVenue(venueId: number): Promise<MenuVersion | undefined>;
  getMenuVersion(id: number): Promise<MenuVersion | undefined>;
  createMenuVersion(data: InsertMenuVersion): Promise<MenuVersion>;
  updateMenuVersion(id: number, data: Partial<MenuVersion>): Promise<MenuVersion | undefined>;
  deleteMenuVersion(id: number): Promise<boolean>;
  publishMenuVersion(id: number): Promise<MenuVersion | undefined>;
  unpublishMenuVersion(id: number): Promise<MenuVersion | undefined>;
  getMenuSections(menuVersionId: number): Promise<MenuSection[]>;
  createMenuSection(data: InsertMenuSection): Promise<MenuSection>;
  updateMenuSection(id: number, data: Partial<MenuSection>): Promise<MenuSection | undefined>;
  deleteMenuSection(id: number): Promise<boolean>;
  getMenuItems(menuSectionId: number): Promise<MenuItem[]>;
  getMenuItemsByVersion(menuVersionId: number): Promise<MenuItem[]>;
  createMenuItem(data: InsertMenuItem): Promise<MenuItem>;
  updateMenuItem(id: number, data: Partial<MenuItem>): Promise<MenuItem | undefined>;
  deleteMenuItem(id: number): Promise<boolean>;

  // Support Mailbox
  createSupportTicket(data: InsertSupportTicket): Promise<SupportTicket>;
  getSupportTickets(filters?: { status?: string; category?: string; userId?: number }): Promise<SupportTicket[]>;
  getSupportTicketById(id: number): Promise<SupportTicket | undefined>;
  updateSupportTicket(id: number, data: Partial<SupportTicket>): Promise<SupportTicket | undefined>;
  createSupportTicketReply(data: InsertSupportTicketReply): Promise<SupportTicketReply>;
  getSupportTicketReplies(ticketId: number): Promise<SupportTicketReply[]>;

  createDatingPass(fromUserId: number, toUserId: number): Promise<any>;
  getDatingPassesForUser(userId: number): Promise<any[]>;
  deleteDatingPass(fromUserId: number, toUserId: number): Promise<boolean>;
  cleanExpiredDatingPasses(): Promise<number>;

  // Places operations
  getPlaceByPlaceId(placeId: string): Promise<any | undefined>;
  getPlaces(): Promise<any[]>;
  createPlace(place: any): Promise<any>;
  updatePlace(id: number, place: Partial<any>): Promise<any | undefined>;

  // Google Calendar token operations
  getGoogleCalendarToken(userId: number): Promise<UserGoogleCalendarToken | undefined>;
  upsertGoogleCalendarToken(data: InsertUserGoogleCalendarToken): Promise<UserGoogleCalendarToken>;
  deleteGoogleCalendarToken(userId: number): Promise<boolean>;

  // Fuzzy search operations (pg_trgm)
  searchUsersFuzzy(query: string, limit?: number): Promise<{ id: number; username: string; displayName: string | null; profilePictureUrl: string | null; city: string | null; bio: string | null; similarity: number }[]>;
  searchVenuesFuzzy(query: string, limit?: number): Promise<{ id: number; name: string; imageUrl: string; venueType: string | null; city: string | null; location: string; activeUsers: number | null; similarity: number }[]>;

  // Recommendation operations
  getRecommendationsForUser(userId: number, limit?: number): Promise<{ recommendedUserId: number; score: number; reason: string | null }[]>;
  clearRecommendationsForUser(userId: number): Promise<void>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private venues: Map<number, Venue>;
  private checkIns: Map<number, CheckIn>;
  private reactions: Map<number, Reaction>;
  private matches: Map<number, Match>;
  private messages: Map<number, Message>;
  private directMessages: Map<number, DirectMessage>;
  private announcements: Map<number, Announcement>;
  private events: Map<number, Event>;
  private reservations: Map<number, Reservation>;
  private rsvps: Map<number, Rsvp>;
  private blockedUsers: Map<number, BlockedUser>;
  private reports: Map<number, Report>;
  private storiesMap: Map<number, Story>;
  private notificationsMap: Map<number, Notification>;
  private recentlyMetMap: Map<number, RecentlyMet>;
  private followsMap: Map<number, Follow>;
  private messageRequestsMap: Map<number, MessageRequest>;
  private messageReactionsMap: Map<number, MessageReaction>;
  
  private userId: number;
  private venueId: number;
  private checkInId: number;
  private reactionId: number;
  private matchId: number;
  private messageId: number;
  private directMessageId: number;
  private announcementId: number;
  private eventId: number;
  private reservationId: number;
  private rsvpId: number;
  private blockedUserId: number;
  private reportId: number;
  private storyId: number;
  private notificationId: number;
  private recentlyMetId: number;
  private followId: number;
  private messageRequestId: number;
  private messageReactionId: number;
  
  constructor() {
    this.users = new Map();
    this.venues = new Map();
    this.checkIns = new Map();
    this.reactions = new Map();
    this.matches = new Map();
    this.messages = new Map();
    this.directMessages = new Map();
    this.announcements = new Map();
    this.events = new Map();
    this.reservations = new Map();
    this.rsvps = new Map();
    this.blockedUsers = new Map();
    this.reports = new Map();
    this.storiesMap = new Map();
    this.notificationsMap = new Map();
    this.recentlyMetMap = new Map();
    this.followsMap = new Map();
    this.messageRequestsMap = new Map();
    this.messageReactionsMap = new Map();
    
    this.userId = 1;
    this.venueId = 1;
    this.checkInId = 1;
    this.reactionId = 1;
    this.matchId = 1;
    this.messageId = 1;
    this.directMessageId = 1;
    this.announcementId = 1;
    this.eventId = 1;
    this.reservationId = 1;
    this.rsvpId = 1;
    this.blockedUserId = 1;
    this.reportId = 1;
    this.storyId = 1;
    this.notificationId = 1;
    this.recentlyMetId = 1;
    this.followId = 1;
    this.messageRequestId = 1;
    this.messageReactionId = 1;
    
    // Add sample venues
    this.initSampleVenues();
    
    // Add test user accounts - timmy is admin
    this.createUser({
      username: "timmy",
      password: "13qeadzc@#WESDXC"
    }).then(user => {
      this.updateUserAdmin(user.id, true);
    });
    
    this.createUser({
      username: "jimmy",
      password: "13qeadzc@#WESDXC"
    });
  }
  
  private initSampleVenues() {
    const sampleVenues: InsertVenue[] = [
      {
        name: "The Urban Lounge",
        location: "Downtown, 123 Main St",
        description: "A trendy lounge with live music and craft cocktails.",
        imageUrl: "https://images.unsplash.com/photo-1566417713940-fe7c737a9ef2?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
        venueType: "lounge",
        city: "New York",
      },
      {
        name: "Bytes Cafe",
        location: "Tech District, 45 Innovation Ave",
        description: "Coffee shop with high-speed Wi-Fi and plenty of outlets for the digital nomad.",
        imageUrl: "https://images.unsplash.com/photo-1521017432531-fbd92d768814?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
        venueType: "cafe",
        city: "San Francisco",
      },
      {
        name: "Skyline Rooftop Bar",
        location: "Midtown, 78 Tower View",
        description: "Rooftop bar with panoramic city views and signature cocktails.",
        imageUrl: "https://images.unsplash.com/photo-1537047902294-62a40c20a6ae?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
        venueType: "bar",
        city: "New York",
      },
      {
        name: "The Social Club",
        location: "Arts District, 92 Creative Blvd",
        description: "Networking hotspot with weekly events and mixers.",
        imageUrl: "https://images.unsplash.com/photo-1543007630-9710e4a00a20?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
        venueType: "club",
        city: "Los Angeles",
      }
    ];
    
    sampleVenues.forEach(venue => this.createVenue(venue));
  }
  
  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }
  
  async getUserByUsername(username: string): Promise<User | undefined> {
    console.log('Looking for username:', username);
    console.log('All users:', Array.from(this.users.entries()));
    
    const foundUser = Array.from(this.users.values()).find(
      (user) => user.username.toLowerCase() === username.toLowerCase(),
    );
    
    console.log('Found user:', foundUser);
    return foundUser;
  }
  
  async getUserByEmail(email: string): Promise<User | undefined> {
    console.log('Looking for email:', email);
    
    const foundUser = Array.from(this.users.values()).find(
      (user) => user.email && user.email.toLowerCase() === email.toLowerCase(),
    );
    
    console.log('Found user by email:', foundUser);
    return foundUser;
  }
  
  async deleteUser(id: number): Promise<boolean> {
    const user = this.users.get(id);
    if (!user) return false;
    
    this.users.delete(id);
    
    for (const [checkInId, checkIn] of Array.from(this.checkIns.entries())) {
      if (checkIn.sessionId === `user-${id}`) {
        this.checkIns.delete(checkInId);
      }
    }
    
    for (const [matchId, match] of Array.from(this.matches.entries())) {
      if (match.userId1 === id || match.userId2 === id) {
        this.matches.delete(matchId);
      }
    }
    
    for (const [dmId, dm] of Array.from(this.directMessages.entries())) {
      if (dm.fromUserId === id || dm.toUserId === id) {
        this.directMessages.delete(dmId);
      }
    }
    
    return true;
  }
  
  async createUser(insertUser: InsertUser & { 
    userType?: string;
    email?: string;
    venueName?: string;
    venueDescription?: string;
    venueType?: string;
    venueAddress?: string;
    venueCity?: string;
    venueImageUrl?: string;
  }): Promise<User> {
    const id = this.userId++;
    
    // Create the user with proper typing
    const user: User = { 
      id,
      username: insertUser.username,
      password: insertUser.password,
      email: insertUser.email || null,
      displayName: null,
      handle: null,
      userType: insertUser.userType || 'user',
      datingMode: false,
      isAdmin: false,
      role: 'user',
      profilePictureUrl: null,
      bio: null,
      interests: null,
      lookingFor: null,
      occupation: null,
      company: null,
      education: null,
      age: null,
      city: null,
      photoGallery: null,
      profileModes: null,
      citiesTraveled: null,
      languages: null,
      favoriteMusic: null,
      dislikes: null,
      funFact: null,
      relationshipStatus: null,
      profileVisibility: 'public',
      ghostMode: false,
      venueName: insertUser.venueName || null,
      venueDescription: insertUser.venueDescription || null,
      venueType: insertUser.venueType || null,
      venueAddress: insertUser.venueAddress || null,
      venueCity: insertUser.venueCity || null,
      venueImageUrl: insertUser.venueImageUrl || null,
    };
    
    console.log('Creating new user:', { id, username: user.username, userType: user.userType });
    this.users.set(id, user);
    return user;
  }
  
  async updateUserDatingMode(userId: number, datingMode: boolean): Promise<User | undefined> {
    const user = this.users.get(userId);
    
    if (!user) {
      return undefined;
    }
    
    const updatedUser: User = {
      ...user,
      datingMode
    };
    
    this.users.set(userId, updatedUser);
    return updatedUser;
  }
  
  async updateUserProfile(userId: number, profile: UpdateUserProfile): Promise<User | undefined> {
    const user = this.users.get(userId);
    
    if (!user) {
      return undefined;
    }
    
    const updatedUser: User = {
      ...user,
      profilePictureUrl: profile.profilePictureUrl ?? user.profilePictureUrl,
      bio: profile.bio ?? user.bio,
      interests: profile.interests ?? user.interests,
      lookingFor: profile.lookingFor ?? user.lookingFor,
      occupation: profile.occupation ?? user.occupation,
      company: profile.company ?? user.company,
      age: profile.age ?? user.age,
      city: profile.city ?? user.city,
      photoGallery: profile.photoGallery ?? user.photoGallery,
    };
    
    this.users.set(userId, updatedUser);
    return updatedUser;
  }
  
  // Venue methods
  async getVenues(): Promise<Venue[]> {
    return Array.from(this.venues.values());
  }
  
  async getVenue(id: number): Promise<Venue | undefined> {
    return this.venues.get(id);
  }
  
  async getVenueByCheckInCode(code: string): Promise<Venue | undefined> {
    return Array.from(this.venues.values()).find(
      (venue) => venue.checkInCode === code
    );
  }
  
  private generateCheckInCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }
  
  private async generateUniqueCheckInCode(): Promise<string> {
    let code = this.generateCheckInCode();
    let attempts = 0;
    while (await this.getVenueByCheckInCode(code) && attempts < 10) {
      code = this.generateCheckInCode();
      attempts++;
    }
    return code;
  }
  
  async createVenue(insertVenue: InsertVenue): Promise<Venue> {
    const id = this.venueId++;
    const checkInCode = await this.generateUniqueCheckInCode();
    const venue: Venue = { 
      ...insertVenue, 
      id, 
      activeUsers: 0,
      isTrending: false,
      venueType: insertVenue.venueType || null,
      city: insertVenue.city || null,
      qrCode: null,
      checkInCode,
      latitude: (insertVenue as any).latitude || null,
      longitude: (insertVenue as any).longitude || null,
      ownerId: (insertVenue as any).ownerId || null,
      reservationsEnabled: false,
      waitlistEnabled: false,
      tableSeatingEnabled: false,
      orderingEnabled: false,
      serviceRequestsEnabled: false,
      eventsEnabled: true,
      customModulesEnabled: false,
      serviceButtonsConfig: null,
    };
    
    this.venues.set(id, venue);
    return venue;
  }
  
  async updateVenueQRCode(id: number, qrCode: string): Promise<Venue | undefined> {
    const venue = this.venues.get(id);
    if (!venue) return undefined;
    
    const updatedVenue: Venue = { ...venue, qrCode };
    this.venues.set(id, updatedVenue);
    return updatedVenue;
  }
  
  async updateVenue(id: number, venueUpdate: Partial<InsertVenue>): Promise<Venue | undefined> {
    const venue = this.venues.get(id);
    
    if (!venue) {
      return undefined;
    }
    
    const updatedVenue: Venue = {
      ...venue,
      ...venueUpdate
    };
    
    this.venues.set(id, updatedVenue);
    return updatedVenue;
  }
  
  async deleteVenue(id: number): Promise<boolean> {
    return this.venues.delete(id);
  }
  
  async updateVenueActiveUsers(id: number, delta: number): Promise<Venue | undefined> {
    const venue = this.venues.get(id);
    
    if (!venue) {
      return undefined;
    }
    
    const currentActiveUsers = venue.activeUsers || 0;
    
    const updatedVenue: Venue = {
      ...venue,
      activeUsers: Math.max(0, currentActiveUsers + delta)
    };
    
    this.venues.set(id, updatedVenue);
    
    // Update trending status when active users change
    await this.updateVenueTrendingStatus(id);
    
    return updatedVenue;
  }
  
  async getVenueActiveUserCount(id: number): Promise<number> {
    const checkIns = Array.from(this.checkIns.values()).filter(
      (checkIn) => checkIn.venueId === id && !this.isCheckInExpired(checkIn)
    );
    return checkIns.length;
  }
  
  async updateVenueTrendingStatus(id: number): Promise<Venue | undefined> {
    const venue = this.venues.get(id);
    
    if (!venue) {
      return undefined;
    }
    
    const activeCount = await this.getVenueActiveUserCount(id);
    const isTrending = activeCount >= 10;
    
    const updatedVenue: Venue = {
      ...venue,
      isTrending
    };
    
    this.venues.set(id, updatedVenue);
    return updatedVenue;
  }
  
  // Helper to check if a check-in is expired (older than 2 hours)
  private isCheckInExpired(checkIn: CheckIn): boolean {
    if (!checkIn.createdAt) return false;
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    return checkIn.createdAt < twoHoursAgo;
  }

  // Clean up expired check-ins and update venue counts
  private async cleanupExpiredCheckIns(): Promise<void> {
    const expiredCheckIns = Array.from(this.checkIns.values()).filter(
      checkIn => this.isCheckInExpired(checkIn)
    );
    
    for (const checkIn of expiredCheckIns) {
      await this.deleteCheckIn(checkIn.id);
    }
  }

  // Check-in methods
  async getCheckIns(venueId?: number): Promise<CheckIn[]> {
    // Clean up expired check-ins first
    await this.cleanupExpiredCheckIns();
    
    const checkIns = Array.from(this.checkIns.values());
    
    // Filter out any expired check-ins (extra safety)
    const activeCheckIns = checkIns.filter(checkIn => !this.isCheckInExpired(checkIn));
    
    if (venueId) {
      return activeCheckIns.filter(checkIn => checkIn.venueId === venueId);
    }
    
    return activeCheckIns;
  }
  
  async getCheckInBySessionId(sessionId: string): Promise<CheckIn | undefined> {
    const checkIn = Array.from(this.checkIns.values()).find(
      (checkIn) => checkIn.sessionId === sessionId,
    );
    
    // Return undefined if check-in is expired
    if (checkIn && this.isCheckInExpired(checkIn)) {
      // Clean up the expired check-in
      await this.deleteCheckIn(checkIn.id);
      return undefined;
    }
    
    return checkIn;
  }
  
  async createCheckIn(insertCheckIn: InsertCheckIn): Promise<CheckIn> {
    const id = this.checkInId++;
    const now = new Date();
    
    // Ensure tag is either a string or null, not undefined
    const checkIn: CheckIn = {
      id,
      displayName: insertCheckIn.displayName,
      status: insertCheckIn.status,
      venueId: insertCheckIn.venueId,
      tag: insertCheckIn.tag || null,
      mode: (insertCheckIn as any).mode || 'chill',
      sessionId: insertCheckIn.sessionId,
      boosted: false,
      boostExpiry: null,
      createdAt: now
    };
    
    this.checkIns.set(id, checkIn);
    
    // Update venue active users count
    await this.updateVenueActiveUsers(checkIn.venueId, 1);
    
    return checkIn;
  }
  
  async updateCheckIn(id: number, checkInUpdate: Partial<CheckIn>): Promise<CheckIn | undefined> {
    const checkIn = this.checkIns.get(id);
    
    if (!checkIn) {
      return undefined;
    }
    
    const updatedCheckIn: CheckIn = {
      ...checkIn,
      ...checkInUpdate
    };
    
    this.checkIns.set(id, updatedCheckIn);
    return updatedCheckIn;
  }
  
  async deleteCheckIn(id: number): Promise<boolean> {
    const checkIn = this.checkIns.get(id);
    
    if (checkIn) {
      // Update venue active users count
      await this.updateVenueActiveUsers(checkIn.venueId, -1);
      return this.checkIns.delete(id);
    }
    
    return false;
  }
  
  async boostCheckIn(id: number): Promise<CheckIn | undefined> {
    const checkIn = this.checkIns.get(id);
    
    if (!checkIn) {
      return undefined;
    }
    
    // Set boost expiry to 5 minutes from now
    const now = new Date();
    const boostExpiry = new Date(now.getTime() + 5 * 60 * 1000);
    
    const updatedCheckIn: CheckIn = {
      ...checkIn,
      boosted: true,
      boostExpiry: boostExpiry
    };
    
    this.checkIns.set(id, updatedCheckIn);
    return updatedCheckIn;
  }
  
  // Reaction methods
  async createReaction(insertReaction: InsertReaction): Promise<Reaction> {
    const id = this.reactionId++;
    const now = new Date();
    
    const reaction: Reaction = {
      ...insertReaction,
      id,
      createdAt: now
    };
    
    this.reactions.set(id, reaction);
    return reaction;
  }
  
  async getReactions(userId: number): Promise<Reaction[]> {
    return Array.from(this.reactions.values()).filter(
      (reaction) => reaction.toUserId === userId
    );
  }
  
  async getRecentWave(fromUserId: number, toUserId: number, hoursAgo: number): Promise<Reaction | undefined> {
    return this.getRecentReactionByType(fromUserId, toUserId, 'wave', hoursAgo);
  }
  
  async getRecentReactionByType(fromUserId: number, toUserId: number, type: string, hoursAgo: number): Promise<Reaction | undefined> {
    const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
    
    return Array.from(this.reactions.values()).find(
      (reaction) =>
        reaction.fromUserId === fromUserId.toString() &&
        reaction.toUserId === toUserId &&
        reaction.type === type &&
        reaction.createdAt &&
        reaction.createdAt > cutoffTime
    );
  }
  
  async getReactionsByVenueAndType(venueId: number, type: string, hoursAgo: number): Promise<Reaction[]> {
    const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
    
    return Array.from(this.reactions.values()).filter(
      (reaction) =>
        reaction.venueId === venueId &&
        reaction.type === type &&
        reaction.createdAt &&
        reaction.createdAt > cutoffTime
    );
  }
  
  // Match methods (dating mode)
  async createMatch(insertMatch: InsertMatch): Promise<Match> {
    const id = this.matchId++;
    const now = new Date();
    
    const match: Match = {
      id,
      userId1: insertMatch.userId1,
      userId2: insertMatch.userId2,
      mode: insertMatch.mode ?? 'dating',
      status: insertMatch.status,
      createdAt: now,
      updatedAt: now
    };
    
    this.matches.set(id, match);
    return match;
  }
  
  async getMatch(id: number): Promise<Match | undefined> {
    return this.matches.get(id);
  }
  
  async getMatchesByUser(userId: number): Promise<Match[]> {
    return Array.from(this.matches.values()).filter(
      (match) => match.userId1 === userId || match.userId2 === userId
    );
  }
  
  async updateMatchStatus(id: number, status: string): Promise<Match | undefined> {
    const match = this.matches.get(id);
    
    if (!match) {
      return undefined;
    }
    
    const updatedMatch: Match = {
      ...match,
      status
    };
    
    this.matches.set(id, updatedMatch);
    return updatedMatch;
  }
  
  async getMatchByUsers(userId1: number, userId2: number): Promise<Match | undefined> {
    return Array.from(this.matches.values()).find(
      (match) => 
        (match.userId1 === userId1 && match.userId2 === userId2) ||
        (match.userId1 === userId2 && match.userId2 === userId1)
    );
  }
  
  async getDatingCandidates(userId: number, limit: number = 20): Promise<User[]> {
    const userMatches = await this.getMatchesByUser(userId);
    const interactedUserIds = new Set<number>();
    
    for (const match of userMatches) {
      if (match.userId1 === userId) {
        interactedUserIds.add(match.userId2);
      } else {
        interactedUserIds.add(match.userId1);
      }
    }
    
    const candidates = Array.from(this.users.values())
      .filter(user => 
        user.id !== userId &&
        user.datingMode === true &&
        user.userType !== 'venue' &&
        !interactedUserIds.has(user.id)
      )
      .slice(0, limit);
    
    return candidates;
  }

  async getMatchByUsersAndMode(userId1: number, userId2: number, mode: string): Promise<Match | undefined> {
    return Array.from(this.matches.values()).find(
      (match) =>
        match.mode === mode &&
        ((match.userId1 === userId1 && match.userId2 === userId2) ||
         (match.userId1 === userId2 && match.userId2 === userId1))
    );
  }

  async getMatchesByUserAndMode(userId: number, mode: string): Promise<Match[]> {
    return Array.from(this.matches.values()).filter(
      (match) =>
        match.mode === mode &&
        (match.userId1 === userId || match.userId2 === userId)
    );
  }

  async createMatchThread(thread: InsertMatchThread): Promise<MatchThread> {
    const id = this.matchId++;
    const mt: MatchThread = { id, ...thread, lastMessageAt: null, createdAt: new Date() };
    return mt;
  }

  async getMatchThreadsByUser(userId: number): Promise<MatchThread[]> {
    return [];
  }

  async getMatchThread(matchId: number): Promise<MatchThread | undefined> {
    return undefined;
  }

  async updateMatchThreadLastMessage(matchId: number): Promise<MatchThread | undefined> {
    return undefined;
  }
  
  // Message methods (venue chat)
  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = this.messageId++;
    const now = new Date();
    
    const message: Message = {
      id,
      venueId: insertMessage.venueId,
      senderId: insertMessage.senderId,
      content: insertMessage.content,
      reactions: null,
      createdAt: now
    };
    
    this.messages.set(id, message);
    return message;
  }
  
  async getMessagesByVenue(venueId: number, limit: number = 50): Promise<Message[]> {
    const venueMessages = Array.from(this.messages.values())
      .filter(msg => msg.venueId === venueId)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      })
      .slice(0, limit);
    
    return venueMessages;
  }
  
  async getMessage(id: number): Promise<Message | undefined> {
    return this.messages.get(id);
  }
  
  async toggleMessageReaction(messageId: number, userId: number, emoji: string): Promise<Message> {
    const message = this.messages.get(messageId);
    if (!message) {
      throw new Error('Message not found');
    }
    
    // Parse existing reactions or initialize empty object
    let reactions: Record<string, number[]> = {};
    if (message.reactions) {
      try {
        reactions = JSON.parse(message.reactions);
      } catch {
        reactions = {};
      }
    }
    
    // Initialize emoji array if it doesn't exist
    if (!reactions[emoji]) {
      reactions[emoji] = [];
    }
    
    // Toggle user's reaction
    const userIndex = reactions[emoji].indexOf(userId);
    if (userIndex > -1) {
      // Remove reaction
      reactions[emoji].splice(userIndex, 1);
      // Remove empty arrays
      if (reactions[emoji].length === 0) {
        delete reactions[emoji];
      }
    } else {
      // Add reaction
      reactions[emoji].push(userId);
    }
    
    // Update message with new reactions
    const updatedMessage: Message = {
      ...message,
      reactions: Object.keys(reactions).length > 0 ? JSON.stringify(reactions) : null
    };
    
    this.messages.set(messageId, updatedMessage);
    return updatedMessage;
  }
  
  // Direct message methods
  async createDirectMessage(insertDM: InsertDirectMessage): Promise<DirectMessage> {
    const id = this.directMessageId++;
    const now = new Date();
    
    const dm: DirectMessage = {
      id,
      fromUserId: insertDM.fromUserId,
      toUserId: insertDM.toUserId,
      content: insertDM.content,
      reactions: null,
      createdAt: now,
      read: false
    };
    
    this.directMessages.set(id, dm);
    return dm;
  }
  
  async getDirectMessages(userId1: number, userId2: number): Promise<DirectMessage[]> {
    return Array.from(this.directMessages.values())
      .filter(dm => 
        (dm.fromUserId === userId1 && dm.toUserId === userId2) ||
        (dm.fromUserId === userId2 && dm.toUserId === userId1)
      )
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return aTime - bTime;
      });
  }
  
  async getConversations(userId: number): Promise<{ userId: number; lastMessage: DirectMessage; unreadCount: number }[]> {
    const allDMs = Array.from(this.directMessages.values());
    const userDMs = allDMs.filter(dm => dm.fromUserId === userId || dm.toUserId === userId);
    
    const conversationMap = new Map<number, { lastMessage: DirectMessage; unreadCount: number }>();
    
    for (const dm of userDMs) {
      const otherUserId = dm.fromUserId === userId ? dm.toUserId : dm.fromUserId;
      
      const existing = conversationMap.get(otherUserId);
      const dmTime = dm.createdAt?.getTime() ?? 0;
      const existingTime = existing?.lastMessage.createdAt?.getTime() ?? 0;
      
      if (!existing || dmTime > existingTime) {
        const unreadCount = allDMs.filter(
          m => m.fromUserId === otherUserId && m.toUserId === userId && !m.read
        ).length;
        
        conversationMap.set(otherUserId, {
          lastMessage: dm,
          unreadCount
        });
      }
    }
    
    return Array.from(conversationMap.entries())
      .map(([otherUserId, data]) => ({
        userId: otherUserId,
        lastMessage: data.lastMessage,
        unreadCount: data.unreadCount
      }))
      .sort((a, b) => {
        const aTime = a.lastMessage.createdAt?.getTime() ?? 0;
        const bTime = b.lastMessage.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async markMessagesAsRead(fromUserId: number, toUserId: number): Promise<void> {
    Array.from(this.directMessages.entries()).forEach(([id, dm]) => {
      if (dm.fromUserId === fromUserId && dm.toUserId === toUserId && !dm.read) {
        this.directMessages.set(id, { ...dm, read: true });
      }
    });
  }
  
  async getUnreadMessageCount(userId: number): Promise<number> {
    return Array.from(this.directMessages.values())
      .filter(dm => dm.toUserId === userId && !dm.read)
      .length;
  }
  
  async getDirectMessagesInTimeWindow(hoursAgo: number): Promise<DirectMessage[]> {
    const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
    
    return Array.from(this.directMessages.values()).filter(
      (dm) => dm.createdAt && dm.createdAt > cutoffTime
    );
  }
  
  async getDirectMessageById(id: number): Promise<DirectMessage | undefined> {
    return this.directMessages.get(id);
  }

  async toggleDMReaction(messageId: number, userId: number, emoji: string): Promise<{ added: boolean; reaction?: MessageReaction }> {
    const existing = Array.from(this.messageReactionsMap?.values() || []).find(
      r => r.messageId === messageId && r.userId === userId && r.emoji === emoji
    );
    if (existing) {
      this.messageReactionsMap?.delete(existing.id);
      return { added: false };
    }
    const id = (this.messageReactionId || 0) + 1;
    this.messageReactionId = id;
    const reaction: MessageReaction = { id, messageId, userId, emoji, createdAt: new Date() };
    if (!this.messageReactionsMap) this.messageReactionsMap = new Map();
    this.messageReactionsMap.set(id, reaction);
    return { added: true, reaction };
  }

  async getDMReactionsForMessages(messageIds: number[]): Promise<{ messageId: number; emoji: string; count: number; userIds: number[] }[]> {
    const results: { messageId: number; emoji: string; count: number; userIds: number[] }[] = [];
    const all = Array.from(this.messageReactionsMap?.values() || []);
    const grouped = new Map<string, { messageId: number; emoji: string; userIds: number[] }>();
    for (const r of all) {
      if (!messageIds.includes(r.messageId)) continue;
      const key = `${r.messageId}-${r.emoji}`;
      if (!grouped.has(key)) grouped.set(key, { messageId: r.messageId, emoji: r.emoji, userIds: [] });
      grouped.get(key)!.userIds.push(r.userId);
    }
    Array.from(grouped.values()).forEach(v => {
      results.push({ ...v, count: v.userIds.length });
    });
    return results;
  }

  // Admin methods
  async updateUserAdmin(userId: number, isAdmin: boolean): Promise<User | undefined> {
    const user = this.users.get(userId);
    
    if (!user) {
      return undefined;
    }
    
    const updatedUser: User = {
      ...user,
      isAdmin
    };
    
    this.users.set(userId, updatedUser);
    return updatedUser;
  }
  
  async createAnnouncement(insertAnnouncement: InsertAnnouncement): Promise<Announcement> {
    const id = this.announcementId++;
    const now = new Date();
    
    const announcement: Announcement = {
      id,
      venueId: insertAnnouncement.venueId ?? null,
      userId: insertAnnouncement.userId,
      content: insertAnnouncement.content,
      createdAt: now
    };
    
    this.announcements.set(id, announcement);
    return announcement;
  }
  
  async getAnnouncementsByVenue(venueId: number): Promise<Announcement[]> {
    return Array.from(this.announcements.values())
      .filter(a => a.venueId === venueId)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async getGlobalAnnouncements(): Promise<Announcement[]> {
    return Array.from(this.announcements.values())
      .filter(a => a.venueId === null)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async getVenueStats(venueId: number): Promise<{ totalCheckIns: number; currentUsers: number; totalReactions: number }> {
    const venue = this.venues.get(venueId);
    const venueCheckIns = Array.from(this.checkIns.values()).filter(c => c.venueId === venueId);
    const venueReactions = Array.from(this.reactions.values()).filter(r => r.venueId === venueId);
    
    return {
      totalCheckIns: venueCheckIns.length,
      currentUsers: venue?.activeUsers ?? 0,
      totalReactions: venueReactions.length
    };
  }
  
  // Event methods
  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    const id = this.eventId++;
    const now = new Date();
    
    const event: Event = {
      id,
      venueId: insertEvent.venueId,
      title: insertEvent.title,
      description: insertEvent.description,
      imageUrl: insertEvent.imageUrl ?? null,
      eventDate: insertEvent.eventDate,
      createdAt: now
    };
    
    this.events.set(id, event);
    return event;
  }
  
  async getEventsByVenue(venueId: number): Promise<Event[]> {
    return Array.from(this.events.values())
      .filter(e => e.venueId === venueId)
      .sort((a, b) => {
        const aTime = a.eventDate?.getTime() ?? 0;
        const bTime = b.eventDate?.getTime() ?? 0;
        return aTime - bTime;
      });
  }
  
  async getEvent(id: number): Promise<Event | undefined> {
    return this.events.get(id);
  }
  
  // Reservation methods
  async createReservation(insertReservation: InsertReservation): Promise<Reservation> {
    const id = this.reservationId++;
    const now = new Date();
    
    const reservation: Reservation = {
      id,
      venueId: insertReservation.venueId,
      userId: insertReservation.userId,
      date: insertReservation.date,
      time: insertReservation.time,
      partySize: insertReservation.partySize,
      notes: insertReservation.notes ?? null,
      status: 'pending',
      createdAt: now
    };
    
    this.reservations.set(id, reservation);
    return reservation;
  }
  
  async getUserReservations(userId: number): Promise<Reservation[]> {
    return Array.from(this.reservations.values())
      .filter(r => r.userId === userId)
      .sort((a, b) => {
        const aTime = a.date?.getTime() ?? 0;
        const bTime = b.date?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async getVenueReservations(venueId: number): Promise<Reservation[]> {
    return Array.from(this.reservations.values())
      .filter(r => r.venueId === venueId)
      .sort((a, b) => {
        const aTime = a.date?.getTime() ?? 0;
        const bTime = b.date?.getTime() ?? 0;
        return aTime - bTime;
      });
  }
  
  async updateReservationStatus(id: number, status: string): Promise<Reservation | undefined> {
    const reservation = this.reservations.get(id);
    
    if (!reservation) {
      return undefined;
    }
    
    const updatedReservation: Reservation = {
      ...reservation,
      status
    };
    
    this.reservations.set(id, updatedReservation);
    return updatedReservation;
  }
  
  // RSVP methods
  async createRSVP(insertRsvp: InsertRsvp): Promise<Rsvp> {
    const id = this.rsvpId++;
    const now = new Date();
    
    const rsvp: Rsvp = {
      id,
      eventId: insertRsvp.eventId,
      userId: insertRsvp.userId,
      status: insertRsvp.status,
      createdAt: now
    };
    
    this.rsvps.set(id, rsvp);
    return rsvp;
  }
  
  async updateRSVP(id: number, status: string): Promise<Rsvp | undefined> {
    const rsvp = this.rsvps.get(id);
    
    if (!rsvp) {
      return undefined;
    }
    
    const updatedRsvp: Rsvp = {
      ...rsvp,
      status
    };
    
    this.rsvps.set(id, updatedRsvp);
    return updatedRsvp;
  }
  
  async getEventRSVPs(eventId: number): Promise<Rsvp[]> {
    return Array.from(this.rsvps.values())
      .filter(r => r.eventId === eventId);
  }
  
  async getUserRSVPs(userId: number): Promise<Rsvp[]> {
    return Array.from(this.rsvps.values())
      .filter(r => r.userId === userId);
  }
  
  async getRSVPByUserAndEvent(userId: number, eventId: number): Promise<Rsvp | undefined> {
    return Array.from(this.rsvps.values())
      .find(r => r.userId === userId && r.eventId === eventId);
  }
  
  // Block methods
  async blockUser(blockerId: number, blockedUserId: number): Promise<BlockedUser> {
    const id = this.blockedUserId++;
    const now = new Date();
    
    const blockedUser: BlockedUser = {
      id,
      blockerId,
      blockedUserId,
      createdAt: now
    };
    
    this.blockedUsers.set(id, blockedUser);
    return blockedUser;
  }
  
  async unblockUser(blockerId: number, blockedUserId: number): Promise<boolean> {
    const entry = Array.from(this.blockedUsers.values()).find(
      b => b.blockerId === blockerId && b.blockedUserId === blockedUserId
    );
    
    if (entry) {
      return this.blockedUsers.delete(entry.id);
    }
    return false;
  }
  
  async getBlockedUsers(userId: number): Promise<BlockedUser[]> {
    return Array.from(this.blockedUsers.values())
      .filter(b => b.blockerId === userId)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async isBlocked(blockerId: number, blockedUserId: number): Promise<boolean> {
    return Array.from(this.blockedUsers.values()).some(
      b => b.blockerId === blockerId && b.blockedUserId === blockedUserId
    );
  }

  async isBlockedEither(userA: number, userB: number): Promise<boolean> {
    return Array.from(this.blockedUsers.values()).some(
      b => (b.blockerId === userA && b.blockedUserId === userB) ||
           (b.blockerId === userB && b.blockedUserId === userA)
    );
  }

  async getRecentReportCount(reporterId: number, hoursBack: number = 24): Promise<number> {
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000);
    return Array.from(this.reports.values()).filter(
      r => r.reporterId === reporterId && r.createdAt && r.createdAt > cutoff
    ).length;
  }

  // Follow methods
  async followUser(followerId: number, followingId: number, status: 'pending' | 'approved' | 'blocked' = 'approved'): Promise<Follow> {
    const id = this.followId++;
    const now = new Date();

    const follow: Follow = {
      id,
      followerId,
      followingId,
      status,
      createdAt: now
    };

    this.followsMap.set(id, follow);
    return follow;
  }

  async unfollowUser(followerId: number, followingId: number): Promise<void> {
    const entry = Array.from(this.followsMap.values()).find(
      f => f.followerId === followerId && f.followingId === followingId
    );

    if (entry) {
      this.followsMap.delete(entry.id);
    }
  }

  async getFollowers(userId: number): Promise<User[]> {
    const followerIds = Array.from(this.followsMap.values())
      .filter(f => f.followingId === userId && f.status === 'approved')
      .map(f => f.followerId);

    return followerIds
      .map(id => this.users.get(id))
      .filter((user): user is User => user !== undefined);
  }

  async getFollowing(userId: number): Promise<User[]> {
    const followingIds = Array.from(this.followsMap.values())
      .filter(f => f.followerId === userId && f.status === 'approved')
      .map(f => f.followingId);

    return followingIds
      .map(id => this.users.get(id))
      .filter((user): user is User => user !== undefined);
  }

  async isFollowing(followerId: number, followingId: number): Promise<boolean> {
    return Array.from(this.followsMap.values()).some(
      f => f.followerId === followerId && f.followingId === followingId && f.status === 'approved'
    );
  }

  async getFollowCounts(userId: number): Promise<{followers: number, following: number}> {
    const followers = Array.from(this.followsMap.values()).filter(
      f => f.followingId === userId && f.status === 'approved'
    ).length;

    const following = Array.from(this.followsMap.values()).filter(
      f => f.followerId === userId && f.status === 'approved'
    ).length;

    return { followers, following };
  }

  async getPendingFollowRequests(userId: number): Promise<{follow: Follow; user: User}[]> {
    const pendingFollows = Array.from(this.followsMap.values())
      .filter(f => f.followingId === userId && f.status === 'pending');
    
    return pendingFollows
      .map(follow => {
        const user = this.users.get(follow.followerId);
        return user ? { follow, user } : null;
      })
      .filter((item): item is {follow: Follow; user: User} => item !== null);
  }

  async getOutgoingFollowRequests(userId: number): Promise<{follow: Follow; user: User}[]> {
    const pendingFollows = Array.from(this.followsMap.values())
      .filter(f => f.followerId === userId && f.status === 'pending');
    
    return pendingFollows
      .map(follow => {
        const user = this.users.get(follow.followingId);
        return user ? { follow, user } : null;
      })
      .filter((item): item is {follow: Follow; user: User} => item !== null);
  }

  async getFollowById(id: number): Promise<Follow | undefined> {
    return this.followsMap.get(id);
  }

  async updateFollowStatus(id: number, status: 'pending' | 'approved' | 'blocked'): Promise<Follow | undefined> {
    const follow = this.followsMap.get(id);
    if (!follow) return undefined;
    
    const updatedFollow = { ...follow, status };
    this.followsMap.set(id, updatedFollow);
    return updatedFollow;
  }

  async deleteFollow(id: number): Promise<boolean> {
    return this.followsMap.delete(id);
  }

  async getFollowStatus(followerId: number, followingId: number): Promise<Follow | undefined> {
    return Array.from(this.followsMap.values()).find(
      f => f.followerId === followerId && f.followingId === followingId
    );
  }

  async getFullFollowRelationship(currentUserId: number, targetUserId: number): Promise<{
    relationship: 'none' | 'following' | 'requested' | 'incoming_request' | 'blocked';
    followId?: number;
    contactAccepted: boolean;
    isMutual: boolean;
  }> {
    const allFollows = Array.from(this.followsMap.values());
    const outgoing = allFollows.find(f => f.followerId === currentUserId && f.followingId === targetUserId);
    const incoming = allFollows.find(f => f.followerId === targetUserId && f.followingId === currentUserId);
    
    let relationship: 'none' | 'following' | 'requested' | 'incoming_request' | 'blocked' = 'none';
    let followId: number | undefined;
    
    if (outgoing?.status === 'blocked' || incoming?.status === 'blocked') {
      relationship = 'blocked';
      followId = outgoing?.id || incoming?.id;
    } else if (outgoing?.status === 'approved') {
      relationship = 'following';
      followId = outgoing.id;
    } else if (outgoing?.status === 'pending') {
      relationship = 'requested';
      followId = outgoing.id;
    } else if (incoming?.status === 'pending') {
      relationship = 'incoming_request';
      followId = incoming.id;
    }
    
    const contactAccepted = (outgoing?.status === 'approved') || (incoming?.status === 'approved');
    const isMutual = outgoing?.status === 'approved' && incoming?.status === 'approved';
    return { relationship, followId, contactAccepted, isMutual };
  }
  
  // Report methods
  async createReport(insertReport: InsertReport): Promise<Report> {
    const id = this.reportId++;
    const now = new Date();
    
    const report: Report = {
      id,
      reporterId: insertReport.reporterId,
      reportedUserId: insertReport.reportedUserId,
      reason: insertReport.reason,
      contextType: insertReport.contextType || 'profile',
      contextRef: insertReport.contextRef || null,
      details: insertReport.details || null,
      status: 'pending',
      createdAt: now
    };
    
    this.reports.set(id, report);
    return report;
  }
  
  async getReports(): Promise<Report[]> {
    return Array.from(this.reports.values())
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async updateReportStatus(id: number, status: string): Promise<Report | undefined> {
    const report = this.reports.get(id);
    
    if (!report) {
      return undefined;
    }
    
    const updatedReport: Report = {
      ...report,
      status
    };
    
    this.reports.set(id, updatedReport);
    return updatedReport;
  }
  
  // Privacy methods
  async updateUserPrivacy(userId: number, privacy: UpdateUserPrivacy): Promise<User | undefined> {
    const user = this.users.get(userId);
    
    if (!user) {
      return undefined;
    }
    
    const updatedUser: User = {
      ...user,
      profileVisibility: privacy.profileVisibility ?? user.profileVisibility,
      ghostMode: privacy.ghostMode ?? user.ghostMode,
    };
    
    this.users.set(userId, updatedUser);
    return updatedUser;
  }
  
  // Story methods
  async createStory(insertStory: InsertStory): Promise<Story> {
    const id = this.storyId++;
    const now = new Date();
    
    const story: Story = {
      id,
      userId: insertStory.userId,
      venueId: insertStory.venueId || null,
      placeId: insertStory.placeId || null,
      imageUrl: insertStory.imageUrl,
      caption: insertStory.caption || null,
      storyType: insertStory.storyType || 'user',
      mediaType: insertStory.mediaType || 'image',
      videoDuration: insertStory.videoDuration || null,
      privacy: insertStory.privacy || 'public',
      audioMode: insertStory.audioMode || 'original',
      audioVolume: insertStory.audioVolume ?? 100,
      songId: insertStory.songId || null,
      songStartSec: insertStory.songStartSec ?? 0,
      createdAt: now,
      expiresAt: insertStory.expiresAt,
      posterUrl: insertStory.posterUrl || null,
    };
    
    this.storiesMap.set(id, story);
    return story;
  }

  async updateStory(id: number, updates: Partial<Story>): Promise<Story | undefined> {
    const story = this.storiesMap.get(id);
    if (!story) return undefined;
    const updated = { ...story, ...updates };
    this.storiesMap.set(id, updated);
    return updated;
  }
  
  async getStoriesByVenue(venueId: number): Promise<Story[]> {
    const now = new Date();
    return Array.from(this.storiesMap.values())
      .filter(story => story.venueId === venueId && story.expiresAt > now)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }

  async getStoriesByPlaceId(placeId: string): Promise<Story[]> {
    const now = new Date();
    return Array.from(this.storiesMap.values())
      .filter(story => story.placeId === placeId && story.expiresAt > now)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async getStoriesByUser(userId: number): Promise<Story[]> {
    const now = new Date();
    return Array.from(this.storiesMap.values())
      .filter(story => story.userId === userId && story.expiresAt > now)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async getActiveStories(): Promise<Story[]> {
    const now = new Date();
    return Array.from(this.storiesMap.values())
      .filter(story => story.expiresAt > now)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async deleteStory(id: number): Promise<boolean> {
    return this.storiesMap.delete(id);
  }
  
  async getStory(id: number): Promise<Story | undefined> {
    return this.storiesMap.get(id);
  }
  
  // Story reaction methods (MemStorage - simplified)
  private storyReactionsMap: Map<number, StoryReaction> = new Map();
  private storyReactionId: number = 1;
  
  async createStoryReaction(insertReaction: InsertStoryReaction): Promise<StoryReaction> {
    const id = this.storyReactionId++;
    const reaction: StoryReaction = {
      id,
      storyId: insertReaction.storyId,
      userId: insertReaction.userId,
      emoji: insertReaction.emoji,
      createdAt: new Date(),
    };
    this.storyReactionsMap.set(id, reaction);
    return reaction;
  }
  
  async getStoryReactionCounts(storyId: number): Promise<Record<string, number>> {
    const reactions = Array.from(this.storyReactionsMap.values()).filter(r => r.storyId === storyId);
    const counts: Record<string, number> = {};
    reactions.forEach(r => {
      counts[r.emoji] = (counts[r.emoji] || 0) + 1;
    });
    return counts;
  }
  
  // Story reply methods (MemStorage - simplified)
  private storyRepliesMap: Map<number, StoryReply> = new Map();
  private storyReplyId: number = 1;
  
  async createStoryReply(insertReply: InsertStoryReply): Promise<StoryReply> {
    const id = this.storyReplyId++;
    const reply: StoryReply = {
      id,
      storyId: insertReply.storyId,
      fromUserId: insertReply.fromUserId,
      toUserId: insertReply.toUserId,
      text: insertReply.text,
      createdAt: new Date(),
    };
    this.storyRepliesMap.set(id, reply);
    return reply;
  }
  
  async getStoryReplies(storyId: number): Promise<StoryReply[]> {
    return Array.from(this.storyRepliesMap.values())
      .filter(r => r.storyId === storyId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }
  
  // Notification methods
  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const id = this.notificationId++;
    const now = new Date();
    
    const notification: Notification = {
      id,
      userId: insertNotification.userId,
      type: insertNotification.type,
      title: insertNotification.title,
      message: insertNotification.message,
      payload: insertNotification.payload || null,
      read: false,
      createdAt: now,
    };
    
    this.notificationsMap.set(id, notification);
    return notification;
  }
  
  async getNotifications(userId: number): Promise<Notification[]> {
    return Array.from(this.notificationsMap.values())
      .filter(n => n.userId === userId)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async markNotificationRead(id: number): Promise<Notification | undefined> {
    const notification = this.notificationsMap.get(id);
    if (!notification) return undefined;
    
    const updated: Notification = { ...notification, read: true };
    this.notificationsMap.set(id, updated);
    return updated;
  }
  
  async getUnreadNotificationCount(userId: number): Promise<number> {
    return Array.from(this.notificationsMap.values())
      .filter(n => n.userId === userId && !n.read)
      .length;
  }
  
  // Recently Met methods
  async addRecentlyMet(entry: InsertRecentlyMet): Promise<RecentlyMet> {
    // Check if already exists
    const existing = Array.from(this.recentlyMetMap.values()).find(
      r => r.userId === entry.userId && r.metUserId === entry.metUserId
    );
    
    if (existing) {
      // Update timestamp
      const updated: RecentlyMet = { ...existing, createdAt: new Date() };
      this.recentlyMetMap.set(existing.id, updated);
      return updated;
    }
    
    const id = this.recentlyMetId++;
    const now = new Date();
    
    const recentlyMet: RecentlyMet = {
      id,
      userId: entry.userId,
      metUserId: entry.metUserId,
      venueId: entry.venueId,
      createdAt: now,
    };
    
    this.recentlyMetMap.set(id, recentlyMet);
    return recentlyMet;
  }
  
  async getRecentlyMet(userId: number): Promise<RecentlyMet[]> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    return Array.from(this.recentlyMetMap.values())
      .filter(r => r.userId === userId && r.createdAt && r.createdAt > twentyFourHoursAgo)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async haveRecentlyMet(userId1: number, userId2: number): Promise<boolean> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    // Check if either user has met the other in the past 24 hours
    const found = Array.from(this.recentlyMetMap.values()).find(r => 
      ((r.userId === userId1 && r.metUserId === userId2) ||
       (r.userId === userId2 && r.metUserId === userId1)) &&
      r.createdAt && r.createdAt > twentyFourHoursAgo
    );
    
    return !!found;
  }
  
  async cleanupExpiredRecentlyMet(): Promise<void> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    for (const [id, entry] of Array.from(this.recentlyMetMap.entries())) {
      if (entry.createdAt && entry.createdAt < twentyFourHoursAgo) {
        this.recentlyMetMap.delete(id);
      }
    }
  }
  
  // Admin extended methods
  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values()).sort((a, b) => a.id - b.id);
  }
  
  async updateUserById(userId: number, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(userId);
    
    if (!user) {
      return undefined;
    }
    
    const updatedUser: User = {
      ...user,
      ...updates,
      id: user.id,
      username: user.username,
      password: user.password,
    };
    
    this.users.set(userId, updatedUser);
    return updatedUser;
  }
  
  async getAllReservations(): Promise<Reservation[]> {
    return Array.from(this.reservations.values())
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }
  
  async getAllMessages(limit: number = 100): Promise<Message[]> {
    return Array.from(this.messages.values())
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      })
      .slice(0, limit);
  }
  
  async deleteMessage(id: number): Promise<boolean> {
    return this.messages.delete(id);
  }

  async getFeatureFlags(): Promise<FeatureFlag[]> {
    return [];
  }

  async getFeatureFlag(key: string): Promise<FeatureFlag | undefined> {
    return undefined;
  }

  async setFeatureFlag(key: string, enabled: boolean, updatedBy: number): Promise<FeatureFlag | undefined> {
    return undefined;
  }

  async createFeatureFlag(data: InsertFeatureFlag): Promise<FeatureFlag> {
    throw new Error('Feature flags not supported in MemStorage');
  }

  async seedDefaultFeatureFlags(): Promise<void> {
  }

  async updateVenueCapabilities(venueId: number, capabilities: Partial<{
    reservationsEnabled: boolean;
    waitlistEnabled: boolean;
    tableSeatingEnabled: boolean;
    orderingEnabled: boolean;
    serviceRequestsEnabled: boolean;
    eventsEnabled: boolean;
    customModulesEnabled: boolean;
  }>): Promise<Venue | undefined> {
    const venue = this.venues.get(venueId);
    if (!venue) return undefined;
    const updatedVenue = { ...venue, ...capabilities };
    this.venues.set(venueId, updatedVenue);
    return updatedVenue;
  }

  // Venue Ops stub implementations for MemStorage
  async getVenueOpsConfig(venueId: number): Promise<VenueOpsConfig | undefined> { return undefined; }
  async createVenueOpsConfig(config: InsertVenueOpsConfig): Promise<VenueOpsConfig> { throw new Error('Not implemented in MemStorage'); }
  async updateVenueOpsConfig(venueId: number, config: Partial<InsertVenueOpsConfig>): Promise<VenueOpsConfig | undefined> { return undefined; }
  async getVenueTables(venueId: number): Promise<VenueTable[]> { return []; }
  async getVenueTable(id: number): Promise<VenueTable | undefined> { return undefined; }
  async createVenueTable(table: InsertVenueTable): Promise<VenueTable> { throw new Error('Not implemented in MemStorage'); }
  async updateVenueTable(id: number, table: Partial<InsertVenueTable>): Promise<VenueTable | undefined> { return undefined; }
  async deleteVenueTable(id: number): Promise<boolean> { return false; }
  async getVenueOpsReservations(venueId: number): Promise<VenueOpsReservation[]> { return []; }
  async getVenueOpsReservation(id: number): Promise<VenueOpsReservation | undefined> { return undefined; }
  async createVenueOpsReservation(reservation: InsertVenueOpsReservation): Promise<VenueOpsReservation> { throw new Error('Not implemented in MemStorage'); }
  async updateVenueOpsReservation(id: number, reservation: Partial<VenueOpsReservation>): Promise<VenueOpsReservation | undefined> { return undefined; }
  async getWaitlistEntries(venueId: number): Promise<WaitlistEntry[]> { return []; }
  async getWaitlistEntry(id: number): Promise<WaitlistEntry | undefined> { return undefined; }
  async createWaitlistEntry(entry: InsertWaitlistEntry): Promise<WaitlistEntry> { throw new Error('Not implemented in MemStorage'); }
  async updateWaitlistEntry(id: number, entry: Partial<WaitlistEntry>): Promise<WaitlistEntry | undefined> { return undefined; }
  async deleteWaitlistEntry(id: number): Promise<boolean> { return false; }
  async getVenueOrders(venueId: number): Promise<VenueOrder[]> { return []; }
  async getVenueOrder(id: number): Promise<VenueOrder | undefined> { return undefined; }
  async createVenueOrder(order: InsertVenueOrder): Promise<VenueOrder> { throw new Error('Not implemented in MemStorage'); }
  async updateVenueOrder(id: number, order: Partial<VenueOrder>): Promise<VenueOrder | undefined> { return undefined; }
  async getServiceRequests(venueId: number): Promise<ServiceRequest[]> { return []; }
  async getServiceRequest(id: number): Promise<ServiceRequest | undefined> { return undefined; }
  async createServiceRequest(request: InsertServiceRequest): Promise<ServiceRequest> { throw new Error('Not implemented in MemStorage'); }
  async updateServiceRequest(id: number, request: Partial<ServiceRequest>): Promise<ServiceRequest | undefined> { return undefined; }

  async createMessageRequest(request: InsertMessageRequest): Promise<MessageRequest> {
    const id = this.messageRequestId++;
    const now = new Date();
    const messageRequest: MessageRequest = {
      id,
      fromUserId: request.fromUserId,
      toUserId: request.toUserId,
      status: request.status || 'pending',
      createdAt: now,
    };
    this.messageRequestsMap.set(id, messageRequest);
    return messageRequest;
  }

  async getMessageRequest(id: number): Promise<MessageRequest | undefined> {
    return this.messageRequestsMap.get(id);
  }

  async getMessageRequestsByUser(userId: number): Promise<MessageRequest[]> {
    return Array.from(this.messageRequestsMap.values())
      .filter(req => req.toUserId === userId && req.status === 'pending')
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }

  async getSentMessageRequests(userId: number): Promise<MessageRequest[]> {
    return Array.from(this.messageRequestsMap.values())
      .filter(req => req.fromUserId === userId)
      .sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? 0;
        const bTime = b.createdAt?.getTime() ?? 0;
        return bTime - aTime;
      });
  }

  async getMessageRequestBetweenUsers(fromUserId: number, toUserId: number): Promise<MessageRequest | undefined> {
    return Array.from(this.messageRequestsMap.values()).find(
      req => req.fromUserId === fromUserId && req.toUserId === toUserId
    );
  }

  async updateMessageRequestStatus(id: number, status: 'pending' | 'accepted' | 'declined'): Promise<MessageRequest | undefined> {
    const request = this.messageRequestsMap.get(id);
    if (!request) return undefined;
    const updated = { ...request, status };
    this.messageRequestsMap.set(id, updated);
    return updated;
  }

  async hasAcceptedMessageRequest(userId1: number, userId2: number): Promise<boolean> {
    return Array.from(this.messageRequestsMap.values()).some(
      req => ((req.fromUserId === userId1 && req.toUserId === userId2) || 
              (req.fromUserId === userId2 && req.toUserId === userId1)) && 
             req.status === 'accepted'
    );
  }

  // User Media operations (stubs - use DatabaseStorage in production)
  async getUserMedia(userId: number): Promise<UserMedia[]> {
    return [];
  }

  async getUserMediaWithModeration(userId: number): Promise<UserMedia[]> {
    return [];
  }

  async createUserMedia(data: InsertUserMedia): Promise<UserMedia> {
    return { id: 1, userId: data.userId, url: data.url, type: data.type || 'image', storageKey: null, isProfilePhoto: false, isFeatured: false, createdAt: new Date(), deletedAt: null, createdByRole: 'user', moderationStatus: 'clean' };
  }

  async deleteUserMedia(id: number, userId: number): Promise<boolean> {
    return true;
  }

  async softDeleteUserMedia(id: number, adminId: number): Promise<UserMedia | undefined> {
    return undefined;
  }

  async restoreUserMedia(id: number, adminId: number): Promise<UserMedia | undefined> {
    return undefined;
  }

  async flagUserMedia(id: number, adminId: number): Promise<UserMedia | undefined> {
    return undefined;
  }

  // Venue Media operations (stubs - use DatabaseStorage in production)
  async getVenueMedia(venueId: number): Promise<VenueMedia[]> {
    return [];
  }

  async getVenueMediaWithModeration(venueId: number): Promise<VenueMedia[]> {
    return [];
  }

  async createVenueMedia(data: InsertVenueMedia): Promise<VenueMedia> {
    return { id: 1, venueId: data.venueId, url: data.url, type: data.type || 'gallery', storageKey: null, createdAt: new Date(), deletedAt: null, createdByUserId: null, createdByRole: 'venue_owner', moderationStatus: 'clean' };
  }

  async softDeleteVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined> {
    return undefined;
  }

  async restoreVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined> {
    return undefined;
  }

  async flagVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined> {
    return undefined;
  }

  // Admin Audit Log operations (stubs - use DatabaseStorage in production)
  async createAuditLog(data: InsertAdminAuditLog): Promise<AdminAuditLog> {
    return { id: 1, ...data, createdAt: new Date() };
  }

  async getAuditLogs(filters?: { actorAdminId?: number; actionType?: string; targetType?: string; limit?: number; offset?: number }): Promise<AdminAuditLog[]> {
    return [];
  }

  async getBeaconCandidates(): Promise<User[]> { return []; }
  async createBeaconLike(like: InsertBeaconLike): Promise<BeaconLike> { return { ...like, id: 0, createdAt: new Date() } as BeaconLike; }
  async getBeaconLike(): Promise<BeaconLike | undefined> { return undefined; }
  async getBeaconLikesByUser(): Promise<BeaconLike[]> { return []; }
  async updateUserLocation(): Promise<User | undefined> { return undefined; }

  // Badge operations (stubs)
  async getUserBadges(): Promise<UserBadge[]> { return []; }
  async awardBadge(): Promise<UserBadge | null> { return null; }
  async getUserBadge(): Promise<UserBadge | undefined> { return undefined; }
  async getUserCheckInCount(): Promise<number> { return 0; }
  async getUserVenueCheckInCount(): Promise<number> { return 0; }
  async getBadgeCatalog(): Promise<BadgeCatalogEntry[]> { return []; }
  async getBadgeCatalogBySlug(slug: string): Promise<BadgeCatalogEntry | undefined> { return undefined; }
  async getUserProfessionalBadges(userId: number): Promise<UserProfessionalBadge[]> { return []; }
  async getUserProfessionalBadge(userId: number, badgeId: number): Promise<UserProfessionalBadge | undefined> { return undefined; }
  async createUserProfessionalBadge(data: InsertUserProfessionalBadge): Promise<UserProfessionalBadge> { throw new Error('Not implemented'); }
  async deleteUserProfessionalBadge(id: number, userId: number): Promise<boolean> { return false; }
  async updateProfessionalBadgeStatus(id: number, status: string, verifiedBy?: number): Promise<UserProfessionalBadge | undefined> { return undefined; }
  async updateProfessionalBadgeEvidence(id: number, userId: number, evidenceUrl: string, credentialId?: string | null): Promise<UserProfessionalBadge | undefined> { return undefined; }

  // Moderation stubs
  async getModerationItems(): Promise<{ items: ModerationItem[]; total: number }> { return { items: [], total: 0 }; }
  async getModerationItem(): Promise<ModerationItem | undefined> { return undefined; }
  async createModerationItem(data: InsertModerationItem): Promise<ModerationItem> { throw new Error('Not implemented'); }
  async updateModerationItem(): Promise<ModerationItem | undefined> { return undefined; }
  async bulkUpdateModerationItems(): Promise<number> { return 0; }
  async createModerationAudit(data: InsertModerationAudit): Promise<ModerationAudit> { throw new Error('Not implemented'); }
  async getModerationAuditByItem(): Promise<ModerationAudit[]> { return []; }
  async getAgeRestrictedUsers(): Promise<{ users: User[]; total: number }> { return { users: [], total: 0 }; }
  async updateMinorOuStatus(): Promise<User | undefined> { return undefined; }
  async getRegionalBulletins(): Promise<RegionalBulletin[]> { return []; }
  async getVenueBulletins(): Promise<RegionalBulletin[]> { return []; }
  async getBulletin(): Promise<RegionalBulletin | undefined> { return undefined; }
  async createBulletin(data: InsertRegionalBulletin): Promise<RegionalBulletin> { throw new Error('Not implemented'); }
  async updateBulletin(): Promise<RegionalBulletin | undefined> { return undefined; }
  async deleteBulletin(): Promise<boolean> { return false; }
  async getMenuVersionsByVenue(): Promise<MenuVersion[]> { return []; }
  async getPublishedMenuByVenue(): Promise<MenuVersion | undefined> { return undefined; }
  async getMenuVersion(): Promise<MenuVersion | undefined> { return undefined; }
  async createMenuVersion(data: InsertMenuVersion): Promise<MenuVersion> { throw new Error('Not implemented'); }
  async updateMenuVersion(): Promise<MenuVersion | undefined> { return undefined; }
  async deleteMenuVersion(): Promise<boolean> { return false; }
  async publishMenuVersion(): Promise<MenuVersion | undefined> { return undefined; }
  async unpublishMenuVersion(): Promise<MenuVersion | undefined> { return undefined; }
  async getMenuSections(): Promise<MenuSection[]> { return []; }
  async createMenuSection(data: InsertMenuSection): Promise<MenuSection> { throw new Error('Not implemented'); }
  async updateMenuSection(): Promise<MenuSection | undefined> { return undefined; }
  async deleteMenuSection(): Promise<boolean> { return false; }
  async getMenuItems(): Promise<MenuItem[]> { return []; }
  async getMenuItemsByVersion(): Promise<MenuItem[]> { return []; }
  async createMenuItem(data: InsertMenuItem): Promise<MenuItem> { throw new Error('Not implemented'); }
  async updateMenuItem(): Promise<MenuItem | undefined> { return undefined; }
  async deleteMenuItem(): Promise<boolean> { return false; }
  async createSupportTicket(data: InsertSupportTicket): Promise<SupportTicket> { throw new Error('Not implemented'); }
  async getSupportTickets(): Promise<SupportTicket[]> { return []; }
  async getSupportTicketById(): Promise<SupportTicket | undefined> { return undefined; }
  async updateSupportTicket(): Promise<SupportTicket | undefined> { return undefined; }
  async createSupportTicketReply(data: InsertSupportTicketReply): Promise<SupportTicketReply> { throw new Error('Not implemented'); }
  async getSupportTicketReplies(): Promise<SupportTicketReply[]> { return []; }
  async createDatingPass(): Promise<any> { return {}; }
  async getDatingPassesForUser(): Promise<any[]> { return []; }
  async deleteDatingPass(): Promise<boolean> { return true; }
  async cleanExpiredDatingPasses(): Promise<number> { return 0; }

  async getPlaceByPlaceId(placeId: string): Promise<any | undefined> {
    throw new Error('Not implemented in MemStorage');
  }

  async getPlaces(): Promise<any[]> {
    throw new Error('Not implemented in MemStorage');
  }

  async createPlace(place: any): Promise<any> {
    throw new Error('Not implemented in MemStorage');
  }

  async updatePlace(id: number, place: Partial<any>): Promise<any | undefined> {
    throw new Error('Not implemented in MemStorage');
  }

  async getGoogleCalendarToken(): Promise<UserGoogleCalendarToken | undefined> { return undefined; }
  async upsertGoogleCalendarToken(data: InsertUserGoogleCalendarToken): Promise<UserGoogleCalendarToken> { return { id: 0, ...data, createdAt: new Date(), updatedAt: new Date() } as UserGoogleCalendarToken; }
  async deleteGoogleCalendarToken(): Promise<boolean> { return true; }

  async searchUsersFuzzy(query: string, limit = 20): Promise<{ id: number; username: string; displayName: string | null; profilePictureUrl: string | null; city: string | null; bio: string | null; similarity: number }[]> {
    const searchLower = query.toLowerCase();
    return Array.from(this.users.values())
      .filter(u => u.username.toLowerCase().includes(searchLower) || (u.displayName?.toLowerCase() || '').includes(searchLower))
      .slice(0, limit)
      .map(u => ({ id: u.id, username: u.username, displayName: u.displayName, profilePictureUrl: u.profilePictureUrl, city: u.city, bio: u.bio, similarity: 1 }));
  }

  async searchVenuesFuzzy(query: string, limit = 20): Promise<{ id: number; name: string; imageUrl: string; venueType: string | null; city: string | null; location: string; activeUsers: number | null; similarity: number }[]> {
    const searchLower = query.toLowerCase();
    return Array.from(this.venues.values())
      .filter(v => v.name.toLowerCase().includes(searchLower) || (v.city?.toLowerCase() || '').includes(searchLower))
      .slice(0, limit)
      .map(v => ({ id: v.id, name: v.name, imageUrl: v.imageUrl, venueType: v.venueType, city: v.city, location: v.location, activeUsers: v.activeUsers, similarity: 1 }));
  }

  async getRecommendationsForUser(_userId: number, _limit = 20): Promise<{ recommendedUserId: number; score: number; reason: string | null }[]> {
    return [];
  }
  async clearRecommendationsForUser(_userId: number): Promise<void> {}
}

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export class DatabaseStorage implements IStorage {
  private generateCheckInCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  private async generateUniqueCheckInCode(): Promise<string> {
    let code = this.generateCheckInCode();
    let attempts = 0;
    while (await this.getVenueByCheckInCode(code) && attempts < 10) {
      code = this.generateCheckInCode();
      attempts++;
    }
    return code;
  }

  private isCheckInExpired(checkIn: CheckIn): boolean {
    if (!checkIn.createdAt) return false;
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    return checkIn.createdAt < twoHoursAgo;
  }

  async getUser(id: number): Promise<User | undefined> {
    const result = await dbRead.query.users.findFirst({
      where: eq(users.id, id)
    });
    return result;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await dbRead.query.users.findFirst({
      where: ilike(users.username, username)
    });
    return result;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const result = await dbRead.query.users.findFirst({
      where: ilike(users.email, email)
    });
    return result;
  }

  async createUser(insertUser: InsertUser & {
    userType?: string;
    email?: string;
    usernameNorm?: string;
    venueName?: string;
    venueDescription?: string;
    venueType?: string;
    venueAddress?: string;
    venueCity?: string;
    venueImageUrl?: string;
  }): Promise<User> {
    const [user] = await db.insert(users).values({
      username: insertUser.username,
      usernameNorm: insertUser.usernameNorm || null,
      password: insertUser.password,
      email: insertUser.email || null,
      userType: insertUser.userType || 'user',
      venueName: insertUser.venueName || null,
      venueDescription: insertUser.venueDescription || null,
      venueType: insertUser.venueType || null,
      venueAddress: insertUser.venueAddress || null,
      venueCity: insertUser.venueCity || null,
      venueImageUrl: insertUser.venueImageUrl || null,
    }).returning();
    return user;
  }

  async deleteUser(id: number): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async updateUserDatingMode(userId: number, datingMode: boolean): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set({ datingMode })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async updateUserProfile(userId: number, profile: UpdateUserProfile): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set(profile)
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async getVenues(): Promise<Venue[]> {
    return dbRead.query.venues.findMany();
  }

  async getVenue(id: number): Promise<Venue | undefined> {
    return dbRead.query.venues.findFirst({
      where: eq(venues.id, id)
    });
  }

  async getVenueByCheckInCode(code: string): Promise<Venue | undefined> {
    return dbRead.query.venues.findFirst({
      where: ilike(venues.checkInCode, code)
    });
  }

  async createVenue(insertVenue: InsertVenue): Promise<Venue> {
    const checkInCode = await this.generateUniqueCheckInCode();
    const [venue] = await db.insert(venues).values({
      ...insertVenue,
      activeUsers: 0,
      isTrending: false,
      checkInCode,
    }).returning();
    return venue;
  }

  async updateVenue(id: number, venueUpdate: Partial<InsertVenue>): Promise<Venue | undefined> {
    const [venue] = await db.update(venues)
      .set(venueUpdate)
      .where(eq(venues.id, id))
      .returning();
    return venue;
  }

  async updateVenueQRCode(id: number, qrCode: string): Promise<Venue | undefined> {
    const [venue] = await db.update(venues)
      .set({ qrCode })
      .where(eq(venues.id, id))
      .returning();
    return venue;
  }

  async deleteVenue(id: number): Promise<boolean> {
    const result = await db.delete(venues).where(eq(venues.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async updateVenueActiveUsers(id: number, delta: number): Promise<Venue | undefined> {
    const venue = await this.getVenue(id);
    if (!venue) return undefined;
    
    const newCount = Math.max(0, (venue.activeUsers || 0) + delta);
    const [updated] = await db.update(venues)
      .set({ activeUsers: newCount })
      .where(eq(venues.id, id))
      .returning();
    
    await this.updateVenueTrendingStatus(id);
    return updated;
  }

  async getVenueActiveUserCount(id: number): Promise<number> {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(checkIns)
      .where(and(
        eq(checkIns.venueId, id),
        gt(checkIns.createdAt, twoHoursAgo)
      ));
    return Number(result[0]?.count || 0);
  }

  async updateVenueTrendingStatus(id: number): Promise<Venue | undefined> {
    const activeCount = await this.getVenueActiveUserCount(id);
    const isTrending = activeCount >= 10;
    const [venue] = await db.update(venues)
      .set({ isTrending })
      .where(eq(venues.id, id))
      .returning();
    return venue;
  }

  async getCheckIns(venueId?: number): Promise<CheckIn[]> {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    
    if (venueId) {
      return dbRead.query.checkIns.findMany({
        where: and(
          eq(checkIns.venueId, venueId),
          gt(checkIns.createdAt, twoHoursAgo)
        )
      });
    }
    
    return dbRead.query.checkIns.findMany({
      where: gt(checkIns.createdAt, twoHoursAgo)
    });
  }

  async getCheckInBySessionId(sessionId: string): Promise<CheckIn | undefined> {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    return dbRead.query.checkIns.findFirst({
      where: and(
        eq(checkIns.sessionId, sessionId),
        gt(checkIns.createdAt, twoHoursAgo)
      )
    });
  }

  async createCheckIn(insertCheckIn: InsertCheckIn): Promise<CheckIn> {
    const [checkIn] = await db.insert(checkIns).values({
      displayName: insertCheckIn.displayName,
      status: insertCheckIn.status,
      venueId: insertCheckIn.venueId,
      tag: insertCheckIn.tag || null,
      mode: (insertCheckIn as any).mode || 'chill',
      sessionId: insertCheckIn.sessionId,
      boosted: false,
      boostExpiry: null,
    }).returning();
    
    await this.updateVenueActiveUsers(checkIn.venueId, 1);
    return checkIn;
  }

  async updateCheckIn(id: number, checkInUpdate: Partial<CheckIn>): Promise<CheckIn | undefined> {
    const [checkIn] = await db.update(checkIns)
      .set(checkInUpdate)
      .where(eq(checkIns.id, id))
      .returning();
    return checkIn;
  }

  async deleteCheckIn(id: number): Promise<boolean> {
    const checkIn = await db.query.checkIns.findFirst({
      where: eq(checkIns.id, id)
    });
    
    if (checkIn) {
      await this.updateVenueActiveUsers(checkIn.venueId, -1);
      const result = await db.delete(checkIns).where(eq(checkIns.id, id));
      return (result.rowCount ?? 0) > 0;
    }
    return false;
  }

  async boostCheckIn(id: number): Promise<CheckIn | undefined> {
    const boostExpiry = new Date(Date.now() + 5 * 60 * 1000);
    const [checkIn] = await db.update(checkIns)
      .set({ boosted: true, boostExpiry })
      .where(eq(checkIns.id, id))
      .returning();
    return checkIn;
  }

  async createReaction(insertReaction: InsertReaction): Promise<Reaction> {
    const [reaction] = await db.insert(reactions).values(insertReaction).returning();
    return reaction;
  }

  async getReactions(userId: number): Promise<Reaction[]> {
    return db.query.reactions.findMany({
      where: eq(reactions.toUserId, userId)
    });
  }

  async getRecentWave(fromUserId: number, toUserId: number, hoursAgo: number): Promise<Reaction | undefined> {
    return this.getRecentReactionByType(fromUserId, toUserId, 'wave', hoursAgo);
  }
  
  async getRecentReactionByType(fromUserId: number, toUserId: number, type: string, hoursAgo: number): Promise<Reaction | undefined> {
    const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
    
    return db.query.reactions.findFirst({
      where: and(
        eq(reactions.fromUserId, fromUserId.toString()),
        eq(reactions.toUserId, toUserId),
        eq(reactions.type, type),
        gt(reactions.createdAt, cutoffTime)
      )
    });
  }

  async getReactionsByVenueAndType(venueId: number, type: string, hoursAgo: number): Promise<Reaction[]> {
    const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
    
    return db.query.reactions.findMany({
      where: and(
        eq(reactions.venueId, venueId),
        eq(reactions.type, type),
        gt(reactions.createdAt, cutoffTime)
      )
    });
  }

  async createMatch(insertMatch: InsertMatch): Promise<Match> {
    const [match] = await db.insert(matches).values(insertMatch).returning();
    return match;
  }

  async getMatch(id: number): Promise<Match | undefined> {
    return db.query.matches.findFirst({
      where: eq(matches.id, id)
    });
  }

  async getMatchesByUser(userId: number): Promise<Match[]> {
    return db.query.matches.findMany({
      where: or(
        eq(matches.userId1, userId),
        eq(matches.userId2, userId)
      )
    });
  }

  async updateMatchStatus(id: number, status: string): Promise<Match | undefined> {
    const [match] = await db.update(matches)
      .set({ status, updatedAt: new Date() })
      .where(eq(matches.id, id))
      .returning();
    return match;
  }

  async getMatchByUsers(userId1: number, userId2: number): Promise<Match | undefined> {
    return db.query.matches.findFirst({
      where: or(
        and(eq(matches.userId1, userId1), eq(matches.userId2, userId2)),
        and(eq(matches.userId1, userId2), eq(matches.userId2, userId1))
      )
    });
  }

  async getDatingCandidates(userId: number, limit: number = 20): Promise<User[]> {
    const userMatches = await this.getMatchesByUser(userId);
    const permanentExcludes = new Set<number>();
    const temporaryExcludes = new Set<number>();
    const seventyTwoHoursAgo = new Date(Date.now() - 72 * 60 * 60 * 1000);
    
    for (const match of userMatches) {
      const otherUserId = match.userId1 === userId ? match.userId2 : match.userId1;
      
      if (match.status === 'rejected') {
        // Only exclude if rejected within last 72 hours
        const matchDate = match.updatedAt || match.createdAt;
        if (matchDate && new Date(matchDate) > seventyTwoHoursAgo) {
          temporaryExcludes.add(otherUserId);
        }
        // If older than 72h, don't exclude (user can see them again)
      } else {
        // matched, pending, superliked - permanent exclude
        permanentExcludes.add(otherUserId);
      }
    }
    
    const allExcludes = new Set<number>();
    permanentExcludes.forEach(id => allExcludes.add(id));
    temporaryExcludes.forEach(id => allExcludes.add(id));
    
    const allUsers = await db.query.users.findMany({
      where: and(
        eq(users.datingMode, true),
        sql`${users.id} != ${userId}`,
        sql`${users.userType} != 'venue'`
      ),
      limit: limit * 2 // fetch more to account for filtered ones
    });
    
    return allUsers.filter(user => !allExcludes.has(user.id)).slice(0, limit);
  }

  async getMatchByUsersAndMode(userId1: number, userId2: number, mode: string): Promise<Match | undefined> {
    return db.query.matches.findFirst({
      where: and(
        eq(matches.mode, mode),
        or(
          and(eq(matches.userId1, userId1), eq(matches.userId2, userId2)),
          and(eq(matches.userId1, userId2), eq(matches.userId2, userId1))
        )
      )
    });
  }

  async getMatchesByUserAndMode(userId: number, mode: string): Promise<Match[]> {
    return db.query.matches.findMany({
      where: and(
        eq(matches.mode, mode),
        or(eq(matches.userId1, userId), eq(matches.userId2, userId))
      )
    });
  }

  async createMatchThread(thread: InsertMatchThread): Promise<MatchThread> {
    const [mt] = await db.insert(matchThreads).values(thread).returning();
    return mt;
  }

  async getMatchThreadsByUser(userId: number): Promise<MatchThread[]> {
    return db.query.matchThreads.findMany({
      where: or(eq(matchThreads.userA, userId), eq(matchThreads.userB, userId)),
      orderBy: desc(matchThreads.createdAt)
    });
  }

  async getMatchThread(matchId: number): Promise<MatchThread | undefined> {
    return db.query.matchThreads.findFirst({
      where: eq(matchThreads.matchId, matchId)
    });
  }

  async updateMatchThreadLastMessage(matchId: number): Promise<MatchThread | undefined> {
    const [mt] = await db.update(matchThreads)
      .set({ lastMessageAt: new Date() })
      .where(eq(matchThreads.matchId, matchId))
      .returning();
    return mt;
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const [message] = await db.insert(messages).values(insertMessage).returning();
    return message;
  }

  async getMessagesByVenue(venueId: number, limit: number = 50): Promise<Message[]> {
    return db.query.messages.findMany({
      where: eq(messages.venueId, venueId),
      orderBy: desc(messages.createdAt),
      limit
    });
  }

  async getMessage(id: number): Promise<Message | undefined> {
    return db.query.messages.findFirst({
      where: eq(messages.id, id)
    });
  }

  async toggleMessageReaction(messageId: number, userId: number, emoji: string): Promise<Message> {
    const message = await this.getMessage(messageId);
    if (!message) {
      throw new Error('Message not found');
    }
    
    let reactionData: Record<string, number[]> = {};
    if (message.reactions) {
      try {
        reactionData = JSON.parse(message.reactions);
      } catch {
        reactionData = {};
      }
    }
    
    if (!reactionData[emoji]) {
      reactionData[emoji] = [];
    }
    
    const userIndex = reactionData[emoji].indexOf(userId);
    if (userIndex > -1) {
      reactionData[emoji].splice(userIndex, 1);
      if (reactionData[emoji].length === 0) {
        delete reactionData[emoji];
      }
    } else {
      reactionData[emoji].push(userId);
    }
    
    const reactionsStr = Object.keys(reactionData).length > 0 ? JSON.stringify(reactionData) : null;
    const [updated] = await db.update(messages)
      .set({ reactions: reactionsStr })
      .where(eq(messages.id, messageId))
      .returning();
    
    return updated;
  }

  async createDirectMessage(insertDM: InsertDirectMessage): Promise<DirectMessage> {
    const encryptedDM = { ...insertDM, content: encrypt(insertDM.content) };
    const [dm] = await db.insert(directMessages).values(encryptedDM).returning();
    dm.content = decrypt(dm.content);
    return dm;
  }

  private decryptDM(dm: DirectMessage): DirectMessage {
    return { ...dm, content: decrypt(dm.content) };
  }

  async getDirectMessages(userId1: number, userId2: number): Promise<DirectMessage[]> {
    const results = await db.query.directMessages.findMany({
      where: or(
        and(eq(directMessages.fromUserId, userId1), eq(directMessages.toUserId, userId2)),
        and(eq(directMessages.fromUserId, userId2), eq(directMessages.toUserId, userId1))
      ),
      orderBy: asc(directMessages.createdAt)
    });
    return results.map(dm => this.decryptDM(dm));
  }

  async getConversations(userId: number): Promise<{ userId: number; lastMessage: DirectMessage; unreadCount: number }[]> {
    const allDMs = await db.query.directMessages.findMany({
      where: or(
        eq(directMessages.fromUserId, userId),
        eq(directMessages.toUserId, userId)
      ),
      orderBy: desc(directMessages.createdAt)
    });
    
    const conversationMap = new Map<number, { lastMessage: DirectMessage; unreadCount: number }>();
    
    for (const dm of allDMs) {
      const otherUserId = dm.fromUserId === userId ? dm.toUserId : dm.fromUserId;
      
      if (!conversationMap.has(otherUserId)) {
        const unreadCount = allDMs.filter(
          m => m.fromUserId === otherUserId && m.toUserId === userId && !m.read
        ).length;
        
        conversationMap.set(otherUserId, {
          lastMessage: this.decryptDM(dm),
          unreadCount
        });
      }
    }
    
    return Array.from(conversationMap.entries())
      .map(([otherUserId, data]) => ({
        userId: otherUserId,
        lastMessage: data.lastMessage,
        unreadCount: data.unreadCount
      }));
  }

  async markMessagesAsRead(fromUserId: number, toUserId: number): Promise<void> {
    await db.update(directMessages)
      .set({ read: true })
      .where(and(
        eq(directMessages.fromUserId, fromUserId),
        eq(directMessages.toUserId, toUserId),
        eq(directMessages.read, false)
      ));
  }

  async getUnreadMessageCount(userId: number): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(directMessages)
      .where(and(
        eq(directMessages.toUserId, userId),
        eq(directMessages.read, false)
      ));
    return Number(result[0]?.count || 0);
  }

  async getDirectMessagesInTimeWindow(hoursAgo: number): Promise<DirectMessage[]> {
    const cutoffTime = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
    
    const results = await db.query.directMessages.findMany({
      where: gt(directMessages.createdAt, cutoffTime)
    });
    return results.map(dm => this.decryptDM(dm));
  }

  async updateUserAdmin(userId: number, isAdmin: boolean): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set({ isAdmin })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async createAnnouncement(insertAnnouncement: InsertAnnouncement): Promise<Announcement> {
    const [announcement] = await db.insert(announcements).values(insertAnnouncement).returning();
    return announcement;
  }

  async getAnnouncementsByVenue(venueId: number): Promise<Announcement[]> {
    return db.query.announcements.findMany({
      where: eq(announcements.venueId, venueId),
      orderBy: desc(announcements.createdAt)
    });
  }

  async getGlobalAnnouncements(): Promise<Announcement[]> {
    return db.query.announcements.findMany({
      where: isNull(announcements.venueId),
      orderBy: desc(announcements.createdAt)
    });
  }

  async getVenueStats(venueId: number): Promise<{ totalCheckIns: number; currentUsers: number; totalReactions: number }> {
    const venue = await this.getVenue(venueId);
    
    const checkInsResult = await db.select({ count: sql<number>`count(*)` })
      .from(checkIns)
      .where(eq(checkIns.venueId, venueId));
    
    const reactionsResult = await db.select({ count: sql<number>`count(*)` })
      .from(reactions)
      .where(eq(reactions.venueId, venueId));
    
    return {
      totalCheckIns: Number(checkInsResult[0]?.count || 0),
      currentUsers: venue?.activeUsers ?? 0,
      totalReactions: Number(reactionsResult[0]?.count || 0)
    };
  }

  async createEvent(insertEvent: InsertEvent): Promise<Event> {
    const [event] = await db.insert(events).values(insertEvent).returning();
    return event;
  }

  async getEventsByVenue(venueId: number): Promise<Event[]> {
    return db.query.events.findMany({
      where: eq(events.venueId, venueId),
      orderBy: asc(events.eventDate)
    });
  }

  async getEvent(id: number): Promise<Event | undefined> {
    return db.query.events.findFirst({
      where: eq(events.id, id)
    });
  }

  async createReservation(insertReservation: InsertReservation): Promise<Reservation> {
    const [reservation] = await db.insert(reservations).values({
      ...insertReservation,
      status: 'pending'
    }).returning();
    return reservation;
  }

  async getUserReservations(userId: number): Promise<Reservation[]> {
    return db.query.reservations.findMany({
      where: eq(reservations.userId, userId),
      orderBy: desc(reservations.date)
    });
  }

  async getVenueReservations(venueId: number): Promise<Reservation[]> {
    return db.query.reservations.findMany({
      where: eq(reservations.venueId, venueId),
      orderBy: asc(reservations.date)
    });
  }

  async updateReservationStatus(id: number, status: string): Promise<Reservation | undefined> {
    const [reservation] = await db.update(reservations)
      .set({ status })
      .where(eq(reservations.id, id))
      .returning();
    return reservation;
  }

  async createRSVP(insertRsvp: InsertRsvp): Promise<Rsvp> {
    const [rsvp] = await db.insert(rsvps).values(insertRsvp).returning();
    return rsvp;
  }

  async updateRSVP(id: number, status: string): Promise<Rsvp | undefined> {
    const [rsvp] = await db.update(rsvps)
      .set({ status })
      .where(eq(rsvps.id, id))
      .returning();
    return rsvp;
  }

  async getEventRSVPs(eventId: number): Promise<Rsvp[]> {
    return db.query.rsvps.findMany({
      where: eq(rsvps.eventId, eventId)
    });
  }

  async getUserRSVPs(userId: number): Promise<Rsvp[]> {
    return db.query.rsvps.findMany({
      where: eq(rsvps.userId, userId)
    });
  }

  async getRSVPByUserAndEvent(userId: number, eventId: number): Promise<Rsvp | undefined> {
    return db.query.rsvps.findFirst({
      where: and(
        eq(rsvps.userId, userId),
        eq(rsvps.eventId, eventId)
      )
    });
  }

  async blockUser(blockerId: number, blockedUserId: number): Promise<BlockedUser> {
    const [blocked] = await db.insert(blockedUsers).values({
      blockerId,
      blockedUserId
    }).returning();
    return blocked;
  }

  async unblockUser(blockerId: number, blockedUserId: number): Promise<boolean> {
    const result = await db.delete(blockedUsers).where(and(
      eq(blockedUsers.blockerId, blockerId),
      eq(blockedUsers.blockedUserId, blockedUserId)
    ));
    return (result.rowCount ?? 0) > 0;
  }

  async getBlockedUsers(userId: number): Promise<BlockedUser[]> {
    return db.query.blockedUsers.findMany({
      where: eq(blockedUsers.blockerId, userId),
      orderBy: desc(blockedUsers.createdAt)
    });
  }

  async isBlocked(blockerId: number, blockedUserId: number): Promise<boolean> {
    const result = await db.query.blockedUsers.findFirst({
      where: and(
        eq(blockedUsers.blockerId, blockerId),
        eq(blockedUsers.blockedUserId, blockedUserId)
      )
    });
    return !!result;
  }

  async isBlockedEither(userA: number, userB: number): Promise<boolean> {
    const result = await db.query.blockedUsers.findFirst({
      where: or(
        and(
          eq(blockedUsers.blockerId, userA),
          eq(blockedUsers.blockedUserId, userB)
        ),
        and(
          eq(blockedUsers.blockerId, userB),
          eq(blockedUsers.blockedUserId, userA)
        )
      )
    });
    return !!result;
  }

  async getRecentReportCount(reporterId: number, hoursBack: number = 24): Promise<number> {
    const cutoff = new Date(Date.now() - hoursBack * 60 * 60 * 1000);
    const results = await db.query.reports.findMany({
      where: and(
        eq(reports.reporterId, reporterId),
        gt(reports.createdAt, cutoff)
      )
    });
    return results.length;
  }

  async followUser(followerId: number, followingId: number, status: 'pending' | 'approved' | 'blocked' = 'approved'): Promise<Follow> {
    const [follow] = await db.insert(follows).values({
      followerId,
      followingId,
      status
    }).onConflictDoUpdate({
      target: [follows.followerId, follows.followingId],
      set: { status }
    }).returning();
    return follow;
  }

  async unfollowUser(followerId: number, followingId: number): Promise<void> {
    await db.delete(follows).where(and(
      eq(follows.followerId, followerId),
      eq(follows.followingId, followingId)
    ));
  }

  async getFollowers(userId: number): Promise<User[]> {
    const followersList = await dbRead.query.follows.findMany({
      where: and(
        eq(follows.followingId, userId),
        eq(follows.status, 'approved')
      )
    });

    const followerIds = followersList.map(f => f.followerId);
    
    if (followerIds.length === 0) {
      return [];
    }

    const conditions = followerIds.map(id => eq(users.id, id));
    return dbRead.query.users.findMany({
      where: conditions.length === 1 ? conditions[0] : or(...conditions)
    });
  }

  async getFollowing(userId: number): Promise<User[]> {
    const followingList = await dbRead.query.follows.findMany({
      where: and(
        eq(follows.followerId, userId),
        eq(follows.status, 'approved')
      )
    });

    const followingIds = followingList.map(f => f.followingId);
    
    if (followingIds.length === 0) {
      return [];
    }

    const conditions = followingIds.map(id => eq(users.id, id));
    return dbRead.query.users.findMany({
      where: conditions.length === 1 ? conditions[0] : or(...conditions)
    });
  }

  async isFollowing(followerId: number, followingId: number): Promise<boolean> {
    const result = await db.query.follows.findFirst({
      where: and(
        eq(follows.followerId, followerId),
        eq(follows.followingId, followingId),
        eq(follows.status, 'approved')
      )
    });
    return !!result;
  }

  async getFollowCounts(userId: number): Promise<{followers: number, following: number}> {
    const followersList = await db.query.follows.findMany({
      where: and(
        eq(follows.followingId, userId),
        eq(follows.status, 'approved')
      )
    });

    const followingList = await db.query.follows.findMany({
      where: and(
        eq(follows.followerId, userId),
        eq(follows.status, 'approved')
      )
    });

    return {
      followers: followersList.length,
      following: followingList.length
    };
  }

  async getPendingFollowRequests(userId: number): Promise<{follow: Follow; user: User}[]> {
    const pendingFollows = await db.query.follows.findMany({
      where: and(
        eq(follows.followingId, userId),
        eq(follows.status, 'pending')
      )
    });
    
    const results: {follow: Follow; user: User}[] = [];
    for (const follow of pendingFollows) {
      const user = await db.query.users.findFirst({
        where: eq(users.id, follow.followerId)
      });
      if (user) {
        results.push({ follow, user });
      }
    }
    return results;
  }

  async getOutgoingFollowRequests(userId: number): Promise<{follow: Follow; user: User}[]> {
    const pendingFollows = await db.query.follows.findMany({
      where: and(
        eq(follows.followerId, userId),
        eq(follows.status, 'pending')
      )
    });
    
    const results: {follow: Follow; user: User}[] = [];
    for (const follow of pendingFollows) {
      const user = await db.query.users.findFirst({
        where: eq(users.id, follow.followingId)
      });
      if (user) {
        results.push({ follow, user });
      }
    }
    return results;
  }

  async getFollowById(id: number): Promise<Follow | undefined> {
    return db.query.follows.findFirst({
      where: eq(follows.id, id)
    });
  }

  async updateFollowStatus(id: number, status: 'pending' | 'approved' | 'blocked'): Promise<Follow | undefined> {
    const [updated] = await db.update(follows)
      .set({ status })
      .where(eq(follows.id, id))
      .returning();
    return updated;
  }

  async deleteFollow(id: number): Promise<boolean> {
    const result = await db.delete(follows).where(eq(follows.id, id));
    return true;
  }

  async getFollowStatus(followerId: number, followingId: number): Promise<Follow | undefined> {
    return db.query.follows.findFirst({
      where: and(
        eq(follows.followerId, followerId),
        eq(follows.followingId, followingId)
      )
    });
  }

  async getFullFollowRelationship(currentUserId: number, targetUserId: number): Promise<{
    relationship: 'none' | 'following' | 'requested' | 'incoming_request' | 'blocked';
    followId?: number;
    contactAccepted: boolean;
    isMutual: boolean;
  }> {
    const outgoing = await db.query.follows.findFirst({
      where: and(
        eq(follows.followerId, currentUserId),
        eq(follows.followingId, targetUserId)
      )
    });
    
    const incoming = await db.query.follows.findFirst({
      where: and(
        eq(follows.followerId, targetUserId),
        eq(follows.followingId, currentUserId)
      )
    });
    
    let relationship: 'none' | 'following' | 'requested' | 'incoming_request' | 'blocked' = 'none';
    let followId: number | undefined;
    
    if (outgoing?.status === 'blocked' || incoming?.status === 'blocked') {
      relationship = 'blocked';
      followId = outgoing?.id || incoming?.id;
    } else if (outgoing?.status === 'approved') {
      relationship = 'following';
      followId = outgoing.id;
    } else if (outgoing?.status === 'pending') {
      relationship = 'requested';
      followId = outgoing.id;
    } else if (incoming?.status === 'pending') {
      relationship = 'incoming_request';
      followId = incoming.id;
    }
    
    const contactAccepted = (outgoing?.status === 'approved') || (incoming?.status === 'approved');
    const isMutual = outgoing?.status === 'approved' && incoming?.status === 'approved';
    
    return { relationship, followId, contactAccepted, isMutual };
  }

  async createReport(insertReport: InsertReport): Promise<Report> {
    const [report] = await db.insert(reports).values({
      ...insertReport,
      status: 'pending'
    }).returning();
    return report;
  }

  async getReports(): Promise<Report[]> {
    return db.query.reports.findMany({
      orderBy: desc(reports.createdAt)
    });
  }

  async updateReportStatus(id: number, status: string): Promise<Report | undefined> {
    const [report] = await db.update(reports)
      .set({ status })
      .where(eq(reports.id, id))
      .returning();
    return report;
  }

  async updateUserPrivacy(userId: number, privacy: UpdateUserPrivacy): Promise<User | undefined> {
    const [user] = await db.update(users)
      .set(privacy)
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async createStory(insertStory: InsertStory): Promise<Story> {
    const [story] = await db.insert(stories).values(insertStory).returning();
    return story;
  }

  async updateStory(id: number, updates: Partial<Story>): Promise<Story | undefined> {
    const [updated] = await db.update(stories).set(updates).where(eq(stories.id, id)).returning();
    return updated;
  }

  async getStoriesByVenue(venueId: number): Promise<Story[]> {
    const now = new Date();
    return db.query.stories.findMany({
      where: and(
        eq(stories.venueId, venueId),
        gt(stories.expiresAt, now),
        ne(stories.moderationStatus, 'removed'),
        ne(stories.moderationStatus, 'flagged')
      ),
      orderBy: desc(stories.createdAt)
    });
  }

  async getStoriesByPlaceId(placeId: string): Promise<Story[]> {
    const now = new Date();
    return db.query.stories.findMany({
      where: and(
        eq(stories.placeId, placeId),
        gt(stories.expiresAt, now),
        ne(stories.moderationStatus, 'removed'),
        ne(stories.moderationStatus, 'flagged')
      ),
      orderBy: desc(stories.createdAt)
    });
  }

  async getStoriesByUser(userId: number): Promise<Story[]> {
    const now = new Date();
    return db.query.stories.findMany({
      where: and(
        eq(stories.userId, userId),
        gt(stories.expiresAt, now)
      ),
      orderBy: desc(stories.createdAt)
    });
  }

  async getActiveStories(): Promise<Story[]> {
    const now = new Date();
    return db.query.stories.findMany({
      where: and(
        gt(stories.expiresAt, now),
        ne(stories.moderationStatus, 'removed'),
        ne(stories.moderationStatus, 'flagged')
      ),
      orderBy: desc(stories.createdAt)
    });
  }

  async deleteStory(id: number): Promise<boolean> {
    const result = await db.delete(stories).where(eq(stories.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async getStory(id: number): Promise<Story | undefined> {
    return db.query.stories.findFirst({
      where: eq(stories.id, id)
    });
  }

  async createStoryReaction(insertReaction: InsertStoryReaction): Promise<StoryReaction> {
    const [reaction] = await db.insert(storyReactions).values(insertReaction).returning();
    return reaction;
  }

  async getStoryReactionCounts(storyId: number): Promise<Record<string, number>> {
    const reactions = await db.query.storyReactions.findMany({
      where: eq(storyReactions.storyId, storyId)
    });
    const counts: Record<string, number> = {};
    reactions.forEach(r => {
      counts[r.emoji] = (counts[r.emoji] || 0) + 1;
    });
    return counts;
  }

  async createStoryReply(insertReply: InsertStoryReply): Promise<StoryReply> {
    const [reply] = await db.insert(storyReplies).values(insertReply).returning();
    return reply;
  }

  async getStoryReplies(storyId: number): Promise<StoryReply[]> {
    return db.query.storyReplies.findMany({
      where: eq(storyReplies.storyId, storyId),
      orderBy: desc(storyReplies.createdAt)
    });
  }

  async createNotification(insertNotification: InsertNotification): Promise<Notification> {
    const [notification] = await db.insert(notifications).values(insertNotification).returning();
    return notification;
  }

  async getNotifications(userId: number): Promise<Notification[]> {
    return dbRead.query.notifications.findMany({
      where: eq(notifications.userId, userId),
      orderBy: desc(notifications.createdAt)
    });
  }

  async markNotificationRead(id: number): Promise<Notification | undefined> {
    const [notification] = await db.update(notifications)
      .set({ read: true })
      .where(eq(notifications.id, id))
      .returning();
    return notification;
  }

  async getUnreadNotificationCount(userId: number): Promise<number> {
    const result = await dbRead.select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(
        eq(notifications.userId, userId),
        eq(notifications.read, false)
      ));
    return Number(result[0]?.count || 0);
  }

  async addRecentlyMet(entry: InsertRecentlyMet): Promise<RecentlyMet> {
    const existing = await db.query.recentlyMet.findFirst({
      where: and(
        eq(recentlyMet.userId, entry.userId),
        eq(recentlyMet.metUserId, entry.metUserId)
      )
    });
    
    if (existing) {
      const [updated] = await db.update(recentlyMet)
        .set({ createdAt: new Date() })
        .where(eq(recentlyMet.id, existing.id))
        .returning();
      return updated;
    }
    
    const [created] = await db.insert(recentlyMet).values(entry).returning();
    return created;
  }

  async getRecentlyMet(userId: number): Promise<RecentlyMet[]> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    return db.query.recentlyMet.findMany({
      where: and(
        eq(recentlyMet.userId, userId),
        gt(recentlyMet.createdAt, twentyFourHoursAgo)
      ),
      orderBy: desc(recentlyMet.createdAt)
    });
  }

  async haveRecentlyMet(userId1: number, userId2: number): Promise<boolean> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const found = await db.query.recentlyMet.findFirst({
      where: and(
        or(
          and(eq(recentlyMet.userId, userId1), eq(recentlyMet.metUserId, userId2)),
          and(eq(recentlyMet.userId, userId2), eq(recentlyMet.metUserId, userId1))
        ),
        gt(recentlyMet.createdAt, twentyFourHoursAgo)
      )
    });
    
    return !!found;
  }
  
  async cleanupExpiredRecentlyMet(): Promise<void> {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await db.delete(recentlyMet).where(lt(recentlyMet.createdAt, twentyFourHoursAgo));
  }

  async getAllUsers(): Promise<User[]> {
    return dbRead.query.users.findMany({
      orderBy: asc(users.id)
    });
  }

  async updateUserById(userId: number, updates: Partial<User>): Promise<User | undefined> {
    const { id, username, password, ...safeUpdates } = updates as any;
    const [user] = await db.update(users)
      .set(safeUpdates)
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async getAllReservations(): Promise<Reservation[]> {
    return db.query.reservations.findMany({
      orderBy: desc(reservations.createdAt)
    });
  }

  async getAllMessages(limit: number = 100): Promise<Message[]> {
    return db.query.messages.findMany({
      orderBy: desc(messages.createdAt),
      limit
    });
  }

  async deleteMessage(id: number): Promise<boolean> {
    const result = await db.delete(messages).where(eq(messages.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async getFeatureFlags(): Promise<FeatureFlag[]> {
    return db.query.featureFlags.findMany({
      orderBy: asc(featureFlags.key)
    });
  }

  async getFeatureFlag(key: string): Promise<FeatureFlag | undefined> {
    return db.query.featureFlags.findFirst({
      where: eq(featureFlags.key, key)
    });
  }

  async setFeatureFlag(key: string, enabled: boolean, updatedBy: number): Promise<FeatureFlag | undefined> {
    const [updated] = await db.update(featureFlags)
      .set({ 
        enabled, 
        updatedBy,
        updatedAt: new Date()
      })
      .where(eq(featureFlags.key, key))
      .returning();
    return updated;
  }

  async createFeatureFlag(data: InsertFeatureFlag): Promise<FeatureFlag> {
    const [created] = await db.insert(featureFlags).values(data).returning();
    return created;
  }

  async seedDefaultFeatureFlags(): Promise<void> {
    const existing = await this.getFeatureFlags();
    if (existing.length > 0) return;

    const defaultFlags: InsertFeatureFlag[] = [
      { key: 'enableStories', enabled: true, description: 'Enable stories feature' },
      { key: 'enableMessaging', enabled: true, description: 'Enable direct messaging' },
      { key: 'enableReservations', enabled: true, description: 'Enable venue reservations' },
      { key: 'enableOrdering', enabled: false, description: 'Enable in-venue ordering' },
      { key: 'enableNewProfileUI', enabled: false, description: 'Enable new profile UI design' },
    ];

    for (const flag of defaultFlags) {
      await db.insert(featureFlags).values(flag).onConflictDoNothing();
    }
  }

  async updateVenueCapabilities(venueId: number, capabilities: Partial<{
    reservationsEnabled: boolean;
    waitlistEnabled: boolean;
    tableSeatingEnabled: boolean;
    orderingEnabled: boolean;
    serviceRequestsEnabled: boolean;
    eventsEnabled: boolean;
    customModulesEnabled: boolean;
  }>): Promise<Venue | undefined> {
    const [updated] = await db.update(venues)
      .set(capabilities)
      .where(eq(venues.id, venueId))
      .returning();
    return updated;
  }

  // =====================================================================
  // VENUE OPS MODULE IMPLEMENTATIONS
  // =====================================================================

  // Venue Ops Config operations
  async getVenueOpsConfig(venueId: number): Promise<VenueOpsConfig | undefined> {
    return db.query.venueOpsConfigs.findFirst({
      where: eq(venueOpsConfigs.venueId, venueId)
    });
  }

  async createVenueOpsConfig(config: InsertVenueOpsConfig): Promise<VenueOpsConfig> {
    const [created] = await db.insert(venueOpsConfigs).values(config).returning();
    return created;
  }

  async updateVenueOpsConfig(venueId: number, config: Partial<InsertVenueOpsConfig>): Promise<VenueOpsConfig | undefined> {
    const [updated] = await db.update(venueOpsConfigs)
      .set({ ...config, updatedAt: new Date() })
      .where(eq(venueOpsConfigs.venueId, venueId))
      .returning();
    return updated;
  }

  // Venue Tables operations
  async getVenueTables(venueId: number): Promise<VenueTable[]> {
    return db.query.venueTables.findMany({
      where: eq(venueTables.venueId, venueId),
      orderBy: asc(venueTables.tableNumber)
    });
  }

  async getVenueTable(id: number): Promise<VenueTable | undefined> {
    return db.query.venueTables.findFirst({
      where: eq(venueTables.id, id)
    });
  }

  async createVenueTable(table: InsertVenueTable): Promise<VenueTable> {
    const [created] = await db.insert(venueTables).values(table).returning();
    return created;
  }

  async updateVenueTable(id: number, table: Partial<InsertVenueTable>): Promise<VenueTable | undefined> {
    const [updated] = await db.update(venueTables)
      .set(table)
      .where(eq(venueTables.id, id))
      .returning();
    return updated;
  }

  async deleteVenueTable(id: number): Promise<boolean> {
    const result = await db.delete(venueTables).where(eq(venueTables.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Venue Ops Reservations operations
  async getVenueOpsReservations(venueId: number): Promise<VenueOpsReservation[]> {
    return db.query.venueOpsReservations.findMany({
      where: eq(venueOpsReservations.venueId, venueId),
      orderBy: desc(venueOpsReservations.reservationDate)
    });
  }

  async getVenueOpsReservation(id: number): Promise<VenueOpsReservation | undefined> {
    return db.query.venueOpsReservations.findFirst({
      where: eq(venueOpsReservations.id, id)
    });
  }

  async createVenueOpsReservation(reservation: InsertVenueOpsReservation): Promise<VenueOpsReservation> {
    const [created] = await db.insert(venueOpsReservations).values(reservation).returning();
    return created;
  }

  async updateVenueOpsReservation(id: number, reservation: Partial<VenueOpsReservation>): Promise<VenueOpsReservation | undefined> {
    const [updated] = await db.update(venueOpsReservations)
      .set({ ...reservation, updatedAt: new Date() })
      .where(eq(venueOpsReservations.id, id))
      .returning();
    return updated;
  }

  // Waitlist operations
  async getWaitlistEntries(venueId: number): Promise<WaitlistEntry[]> {
    return db.query.waitlistEntries.findMany({
      where: and(
        eq(waitlistEntries.venueId, venueId),
        eq(waitlistEntries.status, 'waiting')
      ),
      orderBy: asc(waitlistEntries.createdAt)
    });
  }

  async getWaitlistEntry(id: number): Promise<WaitlistEntry | undefined> {
    return db.query.waitlistEntries.findFirst({
      where: eq(waitlistEntries.id, id)
    });
  }

  async createWaitlistEntry(entry: InsertWaitlistEntry): Promise<WaitlistEntry> {
    const [created] = await db.insert(waitlistEntries).values(entry).returning();
    return created;
  }

  async updateWaitlistEntry(id: number, entry: Partial<WaitlistEntry>): Promise<WaitlistEntry | undefined> {
    const [updated] = await db.update(waitlistEntries)
      .set(entry)
      .where(eq(waitlistEntries.id, id))
      .returning();
    return updated;
  }

  async deleteWaitlistEntry(id: number): Promise<boolean> {
    const result = await db.delete(waitlistEntries).where(eq(waitlistEntries.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Venue Orders operations
  async getVenueOrders(venueId: number): Promise<VenueOrder[]> {
    return db.query.venueOrders.findMany({
      where: eq(venueOrders.venueId, venueId),
      orderBy: desc(venueOrders.createdAt)
    });
  }

  async getVenueOrder(id: number): Promise<VenueOrder | undefined> {
    return db.query.venueOrders.findFirst({
      where: eq(venueOrders.id, id)
    });
  }

  async createVenueOrder(order: InsertVenueOrder): Promise<VenueOrder> {
    const [created] = await db.insert(venueOrders).values(order).returning();
    return created;
  }

  async updateVenueOrder(id: number, order: Partial<VenueOrder>): Promise<VenueOrder | undefined> {
    const [updated] = await db.update(venueOrders)
      .set({ ...order, updatedAt: new Date() })
      .where(eq(venueOrders.id, id))
      .returning();
    return updated;
  }

  // Service Requests operations
  async getServiceRequests(venueId: number): Promise<ServiceRequest[]> {
    return db.query.serviceRequests.findMany({
      where: eq(serviceRequests.venueId, venueId),
      orderBy: desc(serviceRequests.createdAt)
    });
  }

  async getServiceRequest(id: number): Promise<ServiceRequest | undefined> {
    return db.query.serviceRequests.findFirst({
      where: eq(serviceRequests.id, id)
    });
  }

  async createServiceRequest(request: InsertServiceRequest): Promise<ServiceRequest> {
    const [created] = await db.insert(serviceRequests).values(request).returning();
    return created;
  }

  async updateServiceRequest(id: number, request: Partial<ServiceRequest>): Promise<ServiceRequest | undefined> {
    const [updated] = await db.update(serviceRequests)
      .set(request)
      .where(eq(serviceRequests.id, id))
      .returning();
    return updated;
  }

  async createMessageRequest(request: InsertMessageRequest): Promise<MessageRequest> {
    const [created] = await db.insert(messageRequests).values(request).returning();
    return created;
  }

  async getMessageRequest(id: number): Promise<MessageRequest | undefined> {
    return db.query.messageRequests.findFirst({
      where: eq(messageRequests.id, id)
    });
  }

  async getMessageRequestsByUser(userId: number): Promise<MessageRequest[]> {
    return db.query.messageRequests.findMany({
      where: and(
        eq(messageRequests.toUserId, userId),
        eq(messageRequests.status, 'pending')
      ),
      orderBy: desc(messageRequests.createdAt)
    });
  }

  async getSentMessageRequests(userId: number): Promise<MessageRequest[]> {
    return db.query.messageRequests.findMany({
      where: eq(messageRequests.fromUserId, userId),
      orderBy: desc(messageRequests.createdAt)
    });
  }

  async getMessageRequestBetweenUsers(fromUserId: number, toUserId: number): Promise<MessageRequest | undefined> {
    return db.query.messageRequests.findFirst({
      where: and(
        eq(messageRequests.fromUserId, fromUserId),
        eq(messageRequests.toUserId, toUserId)
      )
    });
  }

  async updateMessageRequestStatus(id: number, status: 'pending' | 'accepted' | 'declined'): Promise<MessageRequest | undefined> {
    const [updated] = await db.update(messageRequests)
      .set({ status })
      .where(eq(messageRequests.id, id))
      .returning();
    return updated;
  }

  async hasAcceptedMessageRequest(userId1: number, userId2: number): Promise<boolean> {
    const request = await db.query.messageRequests.findFirst({
      where: and(
        or(
          and(eq(messageRequests.fromUserId, userId1), eq(messageRequests.toUserId, userId2)),
          and(eq(messageRequests.fromUserId, userId2), eq(messageRequests.toUserId, userId1))
        ),
        eq(messageRequests.status, 'accepted')
      )
    });
    return !!request;
  }

  // Password Reset Token operations
  async createPasswordResetToken(userId: number, tokenHash: string, expiresAt: Date): Promise<PasswordResetToken> {
    const [created] = await db.insert(passwordResetTokens).values({
      userId,
      tokenHash,
      expiresAt
    }).returning();
    return created;
  }

  async getPasswordResetTokenByHash(tokenHash: string): Promise<PasswordResetToken | undefined> {
    return db.query.passwordResetTokens.findFirst({
      where: eq(passwordResetTokens.tokenHash, tokenHash)
    });
  }

  async markPasswordResetTokenUsed(id: number): Promise<PasswordResetToken | undefined> {
    const [updated] = await db.update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, id))
      .returning();
    return updated;
  }

  async cleanupExpiredTokens(): Promise<void> {
    await db.delete(passwordResetTokens)
      .where(lt(passwordResetTokens.expiresAt, new Date()));
  }

  async updateUserPassword(userId: number, newPassword: string): Promise<User | undefined> {
    const [updated] = await db.update(users)
      .set({ password: newPassword })
      .where(eq(users.id, userId))
      .returning();
    return updated;
  }

  // Venue Member operations
  async getVenueMembers(venueId: number): Promise<VenueMember[]> {
    return db.query.venueMembers.findMany({
      where: eq(venueMembers.venueId, venueId),
      orderBy: [desc(venueMembers.createdAt)]
    });
  }

  async getVenueMember(venueId: number, userId: number): Promise<VenueMember | undefined> {
    return db.query.venueMembers.findFirst({
      where: and(
        eq(venueMembers.venueId, venueId),
        eq(venueMembers.userId, userId)
      )
    });
  }

  async getVenueMemberById(id: number): Promise<VenueMember | undefined> {
    return db.query.venueMembers.findFirst({
      where: eq(venueMembers.id, id)
    });
  }

  async createVenueMember(data: InsertVenueMember): Promise<VenueMember> {
    const [created] = await db.insert(venueMembers).values(data).returning();
    return created;
  }

  async updateVenueMember(id: number, data: UpdateVenueMember): Promise<VenueMember | undefined> {
    const [updated] = await db.update(venueMembers)
      .set(data)
      .where(eq(venueMembers.id, id))
      .returning();
    return updated;
  }

  async deleteVenueMember(id: number): Promise<boolean> {
    const result = await db.delete(venueMembers)
      .where(eq(venueMembers.id, id))
      .returning();
    return result.length > 0;
  }

  async canManageVenue(userId: number, venueId: number, minRole: VenueMemberRoleType): Promise<boolean> {
    const member = await this.getVenueMember(venueId, userId);
    if (!member || member.status !== 'active') return false;
    return hasVenueRole(member.role as VenueMemberRoleType, minRole);
  }

  async getVenueMembersByUserId(userId: number): Promise<VenueMember[]> {
    return db.query.venueMembers.findMany({
      where: eq(venueMembers.userId, userId),
      orderBy: [desc(venueMembers.createdAt)]
    });
  }

  // Venue Invite operations
  async getVenueInvites(venueId: number): Promise<VenueInvite[]> {
    return db.query.venueInvites.findMany({
      where: eq(venueInvites.venueId, venueId),
      orderBy: [desc(venueInvites.createdAt)]
    });
  }

  async getVenueInviteByToken(token: string): Promise<VenueInvite | undefined> {
    return db.query.venueInvites.findFirst({
      where: eq(venueInvites.token, token)
    });
  }

  async createVenueInvite(data: InsertVenueInvite): Promise<VenueInvite> {
    const [created] = await db.insert(venueInvites).values(data).returning();
    return created;
  }

  async updateVenueInviteStatus(id: number, status: string, acceptedByUserId?: number): Promise<VenueInvite | undefined> {
    const updateData: any = { status };
    if (acceptedByUserId !== undefined) {
      updateData.acceptedByUserId = acceptedByUserId;
    }
    const [updated] = await db.update(venueInvites)
      .set(updateData)
      .where(eq(venueInvites.id, id))
      .returning();
    return updated;
  }

  async deleteVenueInvite(id: number): Promise<boolean> {
    const result = await db.delete(venueInvites)
      .where(eq(venueInvites.id, id))
      .returning();
    return result.length > 0;
  }

  // User Media operations
  async getUserMedia(userId: number): Promise<UserMedia[]> {
    return db.query.userMedia.findMany({
      where: and(
        eq(userMedia.userId, userId),
        isNull(userMedia.deletedAt),
        ne(userMedia.moderationStatus, 'removed'),
        ne(userMedia.moderationStatus, 'flagged')
      ),
      orderBy: [desc(userMedia.createdAt)]
    });
  }

  async getUserMediaWithModeration(userId: number): Promise<UserMedia[]> {
    return db.query.userMedia.findMany({
      where: eq(userMedia.userId, userId),
      orderBy: [desc(userMedia.createdAt)]
    });
  }

  async createUserMedia(data: InsertUserMedia): Promise<UserMedia> {
    const [created] = await db.insert(userMedia).values(data).returning();
    return created;
  }

  async deleteUserMedia(id: number, userId: number): Promise<boolean> {
    const result = await db.delete(userMedia)
      .where(and(eq(userMedia.id, id), eq(userMedia.userId, userId)))
      .returning();
    return result.length > 0;
  }

  async softDeleteUserMedia(id: number, adminId: number): Promise<UserMedia | undefined> {
    const [updated] = await db.update(userMedia)
      .set({ deletedAt: new Date(), moderationStatus: 'removed' })
      .where(eq(userMedia.id, id))
      .returning();
    return updated;
  }

  async restoreUserMedia(id: number, adminId: number): Promise<UserMedia | undefined> {
    const [updated] = await db.update(userMedia)
      .set({ deletedAt: null, moderationStatus: 'clean' })
      .where(eq(userMedia.id, id))
      .returning();
    return updated;
  }

  async flagUserMedia(id: number, adminId: number): Promise<UserMedia | undefined> {
    const [updated] = await db.update(userMedia)
      .set({ moderationStatus: 'flagged' })
      .where(eq(userMedia.id, id))
      .returning();
    return updated;
  }

  // Venue Media operations
  async getVenueMedia(venueId: number): Promise<VenueMedia[]> {
    return db.query.venueMedia.findMany({
      where: and(
        eq(venueMedia.venueId, venueId),
        isNull(venueMedia.deletedAt),
        ne(venueMedia.moderationStatus, 'removed'),
        ne(venueMedia.moderationStatus, 'flagged')
      ),
      orderBy: [desc(venueMedia.createdAt)]
    });
  }

  async getVenueMediaWithModeration(venueId: number): Promise<VenueMedia[]> {
    return db.query.venueMedia.findMany({
      where: eq(venueMedia.venueId, venueId),
      orderBy: [desc(venueMedia.createdAt)]
    });
  }

  async createVenueMedia(data: InsertVenueMedia): Promise<VenueMedia> {
    const [created] = await db.insert(venueMedia).values(data).returning();
    return created;
  }

  async softDeleteVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined> {
    const [updated] = await db.update(venueMedia)
      .set({ deletedAt: new Date(), moderationStatus: 'removed' })
      .where(eq(venueMedia.id, id))
      .returning();
    return updated;
  }

  async restoreVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined> {
    const [updated] = await db.update(venueMedia)
      .set({ deletedAt: null, moderationStatus: 'clean' })
      .where(eq(venueMedia.id, id))
      .returning();
    return updated;
  }

  async flagVenueMedia(id: number, adminId: number): Promise<VenueMedia | undefined> {
    const [updated] = await db.update(venueMedia)
      .set({ moderationStatus: 'flagged' })
      .where(eq(venueMedia.id, id))
      .returning();
    return updated;
  }

  // Admin Audit Log operations
  async createAuditLog(data: InsertAdminAuditLog): Promise<AdminAuditLog> {
    const [created] = await db.insert(adminAuditLog).values(data).returning();
    return created;
  }

  async getAuditLogs(filters?: { actorAdminId?: number; actionType?: string; targetType?: string; limit?: number; offset?: number }): Promise<AdminAuditLog[]> {
    const limit = filters?.limit || 50;
    const offset = filters?.offset || 0;
    
    let query = db.select().from(adminAuditLog);
    
    const conditions: any[] = [];
    if (filters?.actorAdminId) {
      conditions.push(eq(adminAuditLog.actorAdminId, filters.actorAdminId));
    }
    if (filters?.actionType) {
      conditions.push(eq(adminAuditLog.actionType, filters.actionType));
    }
    if (filters?.targetType) {
      conditions.push(eq(adminAuditLog.targetType, filters.targetType));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as typeof query;
    }
    
    return query.orderBy(desc(adminAuditLog.createdAt)).limit(limit).offset(offset);
  }

  // Venue Events operations
  async getVenueEvents(filters?: { city?: string; venueId?: number }): Promise<VenueEvent[]> {
    const allEvents = await db.query.venueEvents.findMany({
      where: eq(venueEvents.isActive, true),
      orderBy: [asc(venueEvents.startTime)]
    });
    
    if (!filters) return allEvents;
    
    if (filters.venueId) {
      return allEvents.filter(e => e.venueId === filters.venueId);
    }
    
    if (filters.city) {
      const venuesList = await db.query.venues.findMany({
        where: ilike(venues.city, `%${filters.city}%`)
      });
      const venueIds = new Set(venuesList.map(v => v.id));
      return allEvents.filter(e => venueIds.has(e.venueId));
    }
    
    return allEvents;
  }

  async getVenueEventsByVenueId(venueId: number): Promise<VenueEvent[]> {
    return db.query.venueEvents.findMany({
      where: and(eq(venueEvents.venueId, venueId), eq(venueEvents.isActive, true)),
      orderBy: [asc(venueEvents.startTime)]
    });
  }

  async getVenueEvent(id: number): Promise<VenueEvent | undefined> {
    return db.query.venueEvents.findFirst({
      where: eq(venueEvents.id, id)
    });
  }

  async createVenueEvent(event: InsertVenueEvent): Promise<VenueEvent> {
    const [created] = await db.insert(venueEvents).values(event).returning();
    return created;
  }

  async updateVenueEvent(id: number, event: Partial<InsertVenueEvent>): Promise<VenueEvent | undefined> {
    const [updated] = await db.update(venueEvents)
      .set(event)
      .where(eq(venueEvents.id, id))
      .returning();
    return updated;
  }

  async deleteVenueEvent(id: number): Promise<boolean> {
    const result = await db.delete(venueEvents)
      .where(eq(venueEvents.id, id))
      .returning();
    return result.length > 0;
  }

  async seedDefaultVenueEvents(): Promise<void> {
    const existingEvents = await this.getVenueEvents();
    if (existingEvents.length > 0) {
      console.log('Venue events already exist, skipping seed');
      return;
    }

    const allVenues = await this.getVenues();
    if (allVenues.length === 0) {
      console.log('No venues found, skipping venue events seed');
      return;
    }

    const getNextWeekday = (dayOfWeek: number, hour: number, minute: number = 0): Date => {
      const now = new Date();
      const result = new Date(now);
      result.setHours(hour, minute, 0, 0);
      
      const currentDay = now.getDay();
      let daysUntil = dayOfWeek - currentDay;
      if (daysUntil <= 0) daysUntil += 7;
      
      result.setDate(result.getDate() + daysUntil);
      return result;
    };

    const sampleEvents = [
      {
        title: "Thursday Jazz Night",
        description: "Live jazz performances every Thursday evening. Enjoy smooth tunes with craft cocktails.",
        startTime: getNextWeekday(4, 19),
        durationMinutes: 180,
        recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=TH",
        coverImageUrl: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        isActive: true
      },
      {
        title: "Friday Neon Party",
        description: "Weekend kicks off with neon lights, DJ sets, and premium drinks. Dress code: Glow!",
        startTime: getNextWeekday(5, 22),
        durationMinutes: 240,
        recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=FR",
        coverImageUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        isActive: true
      },
      {
        title: "Sunday Brunch & Beats",
        description: "Chill brunch vibes with live DJ spinning house and lounge music. Bottomless mimosas!",
        startTime: getNextWeekday(0, 11),
        durationMinutes: 240,
        recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=SU",
        coverImageUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        isActive: true
      },
      {
        title: "Weekly Open Mic",
        description: "Share your talent! Open mic night for musicians, poets, and comedians. Sign up at 6:30PM.",
        startTime: getNextWeekday(3, 19),
        durationMinutes: 180,
        recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=WE",
        coverImageUrl: "https://images.unsplash.com/photo-1460723237483-7a6dc9d0b212?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        isActive: true
      },
      {
        title: "Saturday Dance Night",
        description: "Hot dance rhythms and party vibes! DJ starts at 9PM. Best night out in town!",
        startTime: getNextWeekday(6, 21),
        durationMinutes: 240,
        recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=SA",
        coverImageUrl: "https://images.unsplash.com/photo-1545128485-c400e7702796?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        isActive: true
      }
    ];

    for (let i = 0; i < sampleEvents.length; i++) {
      const venueIndex = i % allVenues.length;
      await this.createVenueEvent({
        ...sampleEvents[i],
        venueId: allVenues[venueIndex].id
      });
    }
    
    console.log('Successfully seeded default venue events');
  }
  
  // Venue Likes operations
  async likeVenue(userId: number, venueId: number): Promise<VenueLike> {
    const existing = await db.select().from(venueLikes)
      .where(and(eq(venueLikes.userId, userId), eq(venueLikes.venueId, venueId)))
      .limit(1);
    
    if (existing.length > 0) {
      return existing[0];
    }
    
    const [newLike] = await db.insert(venueLikes).values({ userId, venueId }).returning();
    return newLike;
  }
  
  async unlikeVenue(userId: number, venueId: number): Promise<boolean> {
    const result = await db.delete(venueLikes)
      .where(and(eq(venueLikes.userId, userId), eq(venueLikes.venueId, venueId)))
      .returning();
    return result.length > 0;
  }
  
  async getVenueLikes(userId: number): Promise<Venue[]> {
    const likes = await db.select().from(venueLikes)
      .where(eq(venueLikes.userId, userId))
      .orderBy(desc(venueLikes.createdAt));
    
    const likedVenues: Venue[] = [];
    for (const like of likes) {
      const venue = await this.getVenue(like.venueId);
      if (venue) {
        likedVenues.push(venue);
      }
    }
    return likedVenues;
  }
  
  async isVenueLiked(userId: number, venueId: number): Promise<boolean> {
    const result = await db.select().from(venueLikes)
      .where(and(eq(venueLikes.userId, userId), eq(venueLikes.venueId, venueId)))
      .limit(1);
    return result.length > 0;
  }
  
  async getVenueLikeCount(venueId: number): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` }).from(venueLikes)
      .where(eq(venueLikes.venueId, venueId));
    return Number(result[0]?.count || 0);
  }
  
  // Admin Settings methods
  async getAdminSettings(): Promise<Record<string, string>> {
    const settings = await db.select().from(adminSettings);
    const result: Record<string, string> = { ...AdminSettingsDefaults };
    
    for (const setting of settings) {
      result[setting.key] = setting.value;
    }
    
    return result;
  }
  
  async setAdminSetting(key: string, value: string, updatedBy?: number): Promise<void> {
    const existing = await db.select().from(adminSettings).where(eq(adminSettings.key, key)).limit(1);
    
    if (existing.length > 0) {
      await db.update(adminSettings)
        .set({ value, updatedAt: new Date(), updatedBy })
        .where(eq(adminSettings.key, key));
    } else {
      await db.insert(adminSettings).values({ key, value, updatedBy });
    }
  }
  
  async clearExpiredStories(): Promise<number> {
    const now = new Date();
    const expiredStories = await db.select().from(stories)
      .where(lt(stories.expiresAt, now));
    
    if (expiredStories.length === 0) return 0;
    
    await db.delete(stories).where(lt(stories.expiresAt, now));
    return expiredStories.length;
  }
  
  async clearOldNotifications(daysOld: number): Promise<number> {
    const cutoffDate = new Date(Date.now() - daysOld * 24 * 60 * 60 * 1000);
    const oldNotifications = await db.select().from(notifications)
      .where(lt(notifications.createdAt, cutoffDate));
    
    if (oldNotifications.length === 0) return 0;
    
    await db.delete(notifications).where(lt(notifications.createdAt, cutoffDate));
    return oldNotifications.length;
  }
  
  async clearAllPasswordResetTokens(): Promise<number> {
    const allTokens = await db.select().from(passwordResetTokens);
    if (allTokens.length === 0) return 0;
    
    await db.delete(passwordResetTokens);
    return allTokens.length;
  }
  
  async getStoriesCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` }).from(stories);
    return Number(result[0]?.count || 0);
  }
  
  async getMatchesCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` }).from(matches);
    return Number(result[0]?.count || 0);
  }
  
  // Venue Ops V2 - Team Members operations
  async getVenueTeamMembers(venueId: number): Promise<VenueTeamMember[]> {
    return db.select().from(venueTeamMembers)
      .where(eq(venueTeamMembers.venueId, venueId))
      .orderBy(asc(venueTeamMembers.createdAt));
  }
  
  async getVenueTeamMember(venueId: number, userId: number): Promise<VenueTeamMember | undefined> {
    const [member] = await db.select().from(venueTeamMembers)
      .where(and(eq(venueTeamMembers.venueId, venueId), eq(venueTeamMembers.userId, userId)))
      .limit(1);
    return member;
  }
  
  async getVenueTeamMemberById(id: number): Promise<VenueTeamMember | undefined> {
    const [member] = await db.select().from(venueTeamMembers)
      .where(eq(venueTeamMembers.id, id))
      .limit(1);
    return member;
  }
  
  async createVenueTeamMember(data: InsertVenueTeamMember): Promise<VenueTeamMember> {
    const [created] = await db.insert(venueTeamMembers).values(data).returning();
    return created;
  }
  
  async updateVenueTeamMember(id: number, data: Partial<InsertVenueTeamMember>): Promise<VenueTeamMember | undefined> {
    const [updated] = await db.update(venueTeamMembers)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(venueTeamMembers.id, id))
      .returning();
    return updated;
  }
  
  async deleteVenueTeamMember(id: number): Promise<boolean> {
    const result = await db.delete(venueTeamMembers)
      .where(eq(venueTeamMembers.id, id))
      .returning();
    return result.length > 0;
  }
  
  // Venue Ops V2 - Service Toggles operations
  async getVenueServiceToggles(venueId: number): Promise<VenueServiceToggle | undefined> {
    const [toggles] = await db.select().from(venueServiceToggles)
      .where(eq(venueServiceToggles.venueId, venueId))
      .limit(1);
    return toggles;
  }
  
  async createVenueServiceToggles(data: InsertVenueServiceToggle): Promise<VenueServiceToggle> {
    const [created] = await db.insert(venueServiceToggles).values(data).returning();
    return created;
  }
  
  async updateVenueServiceToggles(venueId: number, data: Partial<InsertVenueServiceToggle>): Promise<VenueServiceToggle | undefined> {
    const [updated] = await db.update(venueServiceToggles)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(venueServiceToggles.venueId, venueId))
      .returning();
    return updated;
  }
  
  // Venue Ops V2 - Ops Reservations operations
  async getOpsReservations(venueId: number, filters?: { status?: string; dateFrom?: Date; dateTo?: Date }): Promise<OpsReservation[]> {
    let conditions = [eq(opsReservations.venueId, venueId)];
    
    if (filters?.status) {
      conditions.push(eq(opsReservations.status, filters.status));
    }
    if (filters?.dateFrom) {
      conditions.push(gt(opsReservations.datetimeStart, filters.dateFrom));
    }
    if (filters?.dateTo) {
      conditions.push(lt(opsReservations.datetimeStart, filters.dateTo));
    }
    
    return db.select().from(opsReservations)
      .where(and(...conditions))
      .orderBy(asc(opsReservations.datetimeStart));
  }
  
  async getOpsReservation(id: number): Promise<OpsReservation | undefined> {
    const [reservation] = await db.select().from(opsReservations)
      .where(eq(opsReservations.id, id))
      .limit(1);
    return reservation;
  }
  
  async createOpsReservation(data: InsertOpsReservation): Promise<OpsReservation> {
    const [created] = await db.insert(opsReservations).values(data).returning();
    return created;
  }
  
  async updateOpsReservation(id: number, data: Partial<OpsReservation>): Promise<OpsReservation | undefined> {
    const [updated] = await db.update(opsReservations)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(opsReservations.id, id))
      .returning();
    return updated;
  }
  
  // Venue Ops V2 - Ops Tables operations
  async getOpsTables(venueId: number): Promise<OpsTable[]> {
    return db.select().from(opsTables)
      .where(eq(opsTables.venueId, venueId))
      .orderBy(asc(opsTables.label));
  }
  
  async getOpsTable(id: number): Promise<OpsTable | undefined> {
    const [table] = await db.select().from(opsTables)
      .where(eq(opsTables.id, id))
      .limit(1);
    return table;
  }
  
  async createOpsTable(data: InsertOpsTable): Promise<OpsTable> {
    const [created] = await db.insert(opsTables).values(data).returning();
    return created;
  }
  
  async updateOpsTable(id: number, data: Partial<InsertOpsTable>): Promise<OpsTable | undefined> {
    const [updated] = await db.update(opsTables)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(opsTables.id, id))
      .returning();
    return updated;
  }
  
  async deleteOpsTable(id: number): Promise<boolean> {
    const result = await db.delete(opsTables)
      .where(eq(opsTables.id, id))
      .returning();
    return result.length > 0;
  }
  
  // Venue Ops V2 - Ops Service Requests operations
  async getOpsServiceRequests(venueId: number, filters?: { status?: string }): Promise<OpsServiceRequest[]> {
    let conditions = [eq(opsServiceRequests.venueId, venueId)];
    
    if (filters?.status) {
      conditions.push(eq(opsServiceRequests.status, filters.status));
    }
    
    return db.select().from(opsServiceRequests)
      .where(and(...conditions))
      .orderBy(desc(opsServiceRequests.createdAt));
  }
  
  async getOpsServiceRequest(id: number): Promise<OpsServiceRequest | undefined> {
    const [request] = await db.select().from(opsServiceRequests)
      .where(eq(opsServiceRequests.id, id))
      .limit(1);
    return request;
  }
  
  async createOpsServiceRequest(data: InsertOpsServiceRequest): Promise<OpsServiceRequest> {
    const [created] = await db.insert(opsServiceRequests).values(data).returning();
    return created;
  }
  
  async updateOpsServiceRequest(id: number, data: Partial<OpsServiceRequest>): Promise<OpsServiceRequest | undefined> {
    const [updated] = await db.update(opsServiceRequests)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(opsServiceRequests.id, id))
      .returning();
    return updated;
  }
  
  // Venue Ops V2 - Order Tickets operations
  async getOrderTickets(venueId: number, filters?: { status?: string }): Promise<OrderTicket[]> {
    let conditions = [eq(orderTickets.venueId, venueId)];
    
    if (filters?.status) {
      conditions.push(eq(orderTickets.status, filters.status));
    }
    
    return db.select().from(orderTickets)
      .where(and(...conditions))
      .orderBy(desc(orderTickets.createdAt));
  }
  
  async getOrderTicket(id: number): Promise<OrderTicket | undefined> {
    const [ticket] = await db.select().from(orderTickets)
      .where(eq(orderTickets.id, id))
      .limit(1);
    return ticket;
  }
  
  async createOrderTicket(data: InsertOrderTicket): Promise<OrderTicket> {
    const [created] = await db.insert(orderTickets).values(data).returning();
    return created;
  }
  
  async updateOrderTicket(id: number, data: Partial<OrderTicket>): Promise<OrderTicket | undefined> {
    const [updated] = await db.update(orderTickets)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(orderTickets.id, id))
      .returning();
    return updated;
  }
  
  // Venue Ops V2 - Ops Venue Events operations
  async getOpsVenueEvents(venueId: number): Promise<OpsVenueEvent[]> {
    return db.select().from(opsVenueEvents)
      .where(eq(opsVenueEvents.venueId, venueId))
      .orderBy(asc(opsVenueEvents.startAt));
  }
  
  async getOpsVenueEvent(id: number): Promise<OpsVenueEvent | undefined> {
    const [event] = await db.select().from(opsVenueEvents)
      .where(eq(opsVenueEvents.id, id))
      .limit(1);
    return event;
  }
  
  async createOpsVenueEvent(data: InsertOpsVenueEvent): Promise<OpsVenueEvent> {
    const [created] = await db.insert(opsVenueEvents).values(data).returning();
    return created;
  }
  
  async updateOpsVenueEvent(id: number, data: Partial<OpsVenueEvent>): Promise<OpsVenueEvent | undefined> {
    const [updated] = await db.update(opsVenueEvents)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(opsVenueEvents.id, id))
      .returning();
    return updated;
  }

  async getBeaconCandidates(userId: number, mode: string, radiusMeters: number, staleMinutes: number): Promise<User[]> {
    const currentUser = await this.getUser(userId);
    if (!currentUser?.latitude || !currentUser?.longitude) return [];
    
    const staleCutoff = new Date(Date.now() - staleMinutes * 60 * 1000);
    
    const candidates = await db.select().from(users)
      .where(
        and(
          ne(users.id, userId),
          eq(users.beaconEnabled, true),
          eq(users.beaconMode, mode),
          sql`${users.latitude} IS NOT NULL`,
          sql`${users.longitude} IS NOT NULL`,
          sql`${users.lastSeenAt} IS NULL OR ${users.lastSeenAt} > ${staleCutoff}`
        )
      );
    
    const userLat = parseFloat(currentUser.latitude);
    const userLng = parseFloat(currentUser.longitude);
    
    return candidates.filter(c => {
      if (!c.latitude || !c.longitude) return false;
      const lat = parseFloat(c.latitude);
      const lng = parseFloat(c.longitude);
      const distance = haversineDistance(userLat, userLng, lat, lng);
      return distance <= radiusMeters;
    });
  }

  async createBeaconLike(like: InsertBeaconLike): Promise<BeaconLike> {
    const [created] = await db.insert(beaconLikes).values(like).returning();
    return created;
  }

  async getBeaconLike(fromUserId: number, toUserId: number, mode: string): Promise<BeaconLike | undefined> {
    const [result] = await db.select().from(beaconLikes).where(
      and(
        eq(beaconLikes.fromUserId, fromUserId),
        eq(beaconLikes.toUserId, toUserId),
        eq(beaconLikes.mode, mode)
      )
    );
    return result;
  }

  async getBeaconLikesByUser(userId: number, mode: string): Promise<BeaconLike[]> {
    return db.select().from(beaconLikes).where(
      and(
        eq(beaconLikes.fromUserId, userId),
        eq(beaconLikes.mode, mode)
      )
    );
  }

  async updateUserLocation(userId: number, latitude: string, longitude: string): Promise<User | undefined> {
    const [updated] = await db.update(users).set({ 
      latitude, 
      longitude, 
      lastSeenAt: new Date() 
    }).where(eq(users.id, userId)).returning();
    return updated;
  }

  // Venue Boost operations
  async getVenueBoostPackages(): Promise<VenueBoostPackage[]> {
    return db.select().from(venueBoostPackages).where(eq(venueBoostPackages.isActive, true));
  }

  async getVenueBoostPackage(id: number): Promise<VenueBoostPackage | undefined> {
    const [result] = await db.select().from(venueBoostPackages).where(eq(venueBoostPackages.id, id));
    return result;
  }

  async getVenueBoostPackageBySku(sku: string): Promise<VenueBoostPackage | undefined> {
    const [result] = await db.select().from(venueBoostPackages).where(eq(venueBoostPackages.sku, sku));
    return result;
  }

  async getVenueEntitlement(venueId: number): Promise<VenueEntitlement | undefined> {
    const [result] = await db.select().from(venueEntitlements).where(eq(venueEntitlements.venueId, venueId));
    return result;
  }

  async createVenueEntitlement(data: InsertVenueEntitlement): Promise<VenueEntitlement> {
    const [result] = await db.insert(venueEntitlements).values(data).returning();
    return result;
  }

  async updateVenueEntitlementBalance(venueId: number, delta: number): Promise<VenueEntitlement | undefined> {
    const [result] = await db.update(venueEntitlements)
      .set({ 
        boostCreditsBalance: sql`${venueEntitlements.boostCreditsBalance} + ${delta}`,
        boostCreditsLifetime: delta > 0 ? sql`${venueEntitlements.boostCreditsLifetime} + ${delta}` : undefined,
        lastPurchaseAt: delta > 0 ? new Date() : undefined,
        updatedAt: new Date()
      })
      .where(eq(venueEntitlements.venueId, venueId))
      .returning();
    return result;
  }

  async getVenueBoosts(venueId: number): Promise<VenueBoost[]> {
    return db.select().from(venueBoosts).where(eq(venueBoosts.venueId, venueId)).orderBy(desc(venueBoosts.createdAt));
  }

  async getVenueBoost(id: number): Promise<VenueBoost | undefined> {
    const [result] = await db.select().from(venueBoosts).where(eq(venueBoosts.id, id));
    return result;
  }

  async getActiveVenueBoosts(): Promise<VenueBoost[]> {
    return db.select().from(venueBoosts).where(eq(venueBoosts.status, 'ACTIVE'));
  }

  async createVenueBoost(data: InsertVenueBoost): Promise<VenueBoost> {
    const [result] = await db.insert(venueBoosts).values(data).returning();
    return result;
  }

  async updateVenueBoost(id: number, data: Partial<VenueBoost>): Promise<VenueBoost | undefined> {
    const [result] = await db.update(venueBoosts).set({ ...data, updatedAt: new Date() }).where(eq(venueBoosts.id, id)).returning();
    return result;
  }

  async createVenueBoostEvent(data: InsertVenueBoostEvent): Promise<VenueBoostEvent> {
    const [result] = await db.insert(venueBoostEvents).values(data).returning();
    return result;
  }

  async getVenueBoostEvents(boostId: number): Promise<VenueBoostEvent[]> {
    return db.select().from(venueBoostEvents).where(eq(venueBoostEvents.boostId, boostId));
  }

  async getVenueBoostEventCount(boostId: number, eventType: string): Promise<number> {
    const [result] = await db.select({ count: sql<number>`count(*)` }).from(venueBoostEvents)
      .where(and(eq(venueBoostEvents.boostId, boostId), eq(venueBoostEvents.eventType, eventType)));
    return Number(result?.count || 0);
  }

  // Vibe Meter operations
  async getVibeTimeseries(venueId: number, limit?: number): Promise<VibeTimeseries[]> {
    const q = db.select().from(vibeTimeseries)
      .where(eq(vibeTimeseries.venueId, venueId))
      .orderBy(desc(vibeTimeseries.bucketStartAt));
    if (limit) return q.limit(limit);
    return q;
  }

  async getLatestVibeBucket(venueId: number): Promise<VibeTimeseries | undefined> {
    const [result] = await db.select().from(vibeTimeseries)
      .where(eq(vibeTimeseries.venueId, venueId))
      .orderBy(desc(vibeTimeseries.bucketStartAt))
      .limit(1);
    return result;
  }

  async upsertVibeBucket(data: InsertVibeTimeseries): Promise<VibeTimeseries> {
    const [result] = await db.insert(vibeTimeseries).values(data).returning();
    return result;
  }

  // Badge operations
  async getUserBadges(userId: number): Promise<UserBadge[]> {
    return db.select().from(userBadges)
      .where(eq(userBadges.userId, userId))
      .orderBy(desc(userBadges.earnedAt));
  }

  async awardBadge(data: InsertUserBadge): Promise<UserBadge | null> {
    const existing = await this.getUserBadge(data.userId, data.badgeKey);
    if (existing) return null;
    const [result] = await db.insert(userBadges).values(data).returning();
    return result;
  }

  async getUserBadge(userId: number, badgeKey: string): Promise<UserBadge | undefined> {
    const [result] = await db.select().from(userBadges)
      .where(and(eq(userBadges.userId, userId), eq(userBadges.badgeKey, badgeKey)))
      .limit(1);
    return result;
  }

  async getUserCheckInCount(userId: number): Promise<number> {
    const [result] = await db.select({ count: sql<number>`count(*)::int` })
      .from(checkIns)
      .where(eq(checkIns.sessionId, String(userId)));
    return result?.count ?? 0;
  }

  async getUserVenueCheckInCount(userId: number, venueId: number): Promise<number> {
    const [result] = await db.select({ count: sql<number>`count(*)::int` })
      .from(checkIns)
      .where(and(eq(checkIns.sessionId, String(userId)), eq(checkIns.venueId, venueId)));
    return result?.count ?? 0;
  }

  async getBadgeCatalog(): Promise<BadgeCatalogEntry[]> {
    return db.select().from(badgeCatalog).where(eq(badgeCatalog.isActive, true));
  }

  async getBadgeCatalogBySlug(slug: string): Promise<BadgeCatalogEntry | undefined> {
    const [result] = await db.select().from(badgeCatalog).where(eq(badgeCatalog.slug, slug)).limit(1);
    return result;
  }

  async getUserProfessionalBadges(userId: number): Promise<UserProfessionalBadge[]> {
    return db.select().from(userProfessionalBadges).where(eq(userProfessionalBadges.userId, userId));
  }

  async getUserProfessionalBadge(userId: number, badgeId: number): Promise<UserProfessionalBadge | undefined> {
    const [result] = await db.select().from(userProfessionalBadges)
      .where(and(eq(userProfessionalBadges.userId, userId), eq(userProfessionalBadges.badgeId, badgeId)))
      .limit(1);
    return result;
  }

  async createUserProfessionalBadge(data: InsertUserProfessionalBadge): Promise<UserProfessionalBadge> {
    const [result] = await db.insert(userProfessionalBadges).values(data).returning();
    return result;
  }

  async deleteUserProfessionalBadge(id: number, userId: number): Promise<boolean> {
    const result = await db.delete(userProfessionalBadges)
      .where(and(eq(userProfessionalBadges.id, id), eq(userProfessionalBadges.userId, userId)));
    return (result.rowCount ?? 0) > 0;
  }

  async updateProfessionalBadgeStatus(id: number, status: string, verifiedBy?: number): Promise<UserProfessionalBadge | undefined> {
    const updates: any = { status };
    if (status === 'verified' && verifiedBy) {
      updates.verifiedAt = new Date();
      updates.verifiedBy = verifiedBy;
    }
    const [result] = await db.update(userProfessionalBadges).set(updates)
      .where(eq(userProfessionalBadges.id, id)).returning();
    return result;
  }

  async updateProfessionalBadgeEvidence(id: number, userId: number, evidenceUrl: string, credentialId?: string | null): Promise<UserProfessionalBadge | undefined> {
    const updates: any = { evidenceUrl, status: 'submitted' };
    if (credentialId !== undefined) updates.credentialId = credentialId;
    const [result] = await db.update(userProfessionalBadges).set(updates)
      .where(and(eq(userProfessionalBadges.id, id), eq(userProfessionalBadges.userId, userId))).returning();
    return result;
  }

  async getModerationItems(filters: {
    status?: string;
    sourceType?: string;
    severity?: number;
    venueId?: number;
    uploaderUserId?: number;
    beaconMode?: string;
    isMinorRelated?: boolean;
    isVenueOwned?: boolean;
    reportedOnly?: boolean;
    search?: string;
    createdAfter?: Date;
    sortBy?: string;
    sortDir?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: ModerationItem[]; total: number }> {
    const conditions: any[] = [];
    if (filters.status) conditions.push(eq(moderationItems.status, filters.status));
    if (filters.sourceType) conditions.push(eq(moderationItems.sourceType, filters.sourceType));
    if (filters.severity !== undefined) conditions.push(gte(moderationItems.severity, filters.severity));
    if (filters.venueId) conditions.push(eq(moderationItems.venueId, filters.venueId));
    if (filters.uploaderUserId) conditions.push(eq(moderationItems.uploaderUserId, filters.uploaderUserId));
    if (filters.beaconMode) conditions.push(eq(moderationItems.beaconMode, filters.beaconMode));
    if (filters.isMinorRelated !== undefined) conditions.push(eq(moderationItems.isMinorRelated, filters.isMinorRelated));
    if (filters.isVenueOwned !== undefined) conditions.push(eq(moderationItems.isVenueOwned, filters.isVenueOwned));
    if (filters.reportedOnly) conditions.push(gt(moderationItems.reportCount, 0));
    if (filters.createdAfter) conditions.push(gt(moderationItems.createdAt, filters.createdAfter));
    if (filters.search) conditions.push(or(ilike(moderationItems.sourceType, `%${filters.search}%`), ilike(moderationItems.city, `%${filters.search}%`), ilike(moderationItems.decisionNote, `%${filters.search}%`)));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const limit = filters.limit || 50;
    const offset = filters.offset || 0;

    const sortCol = filters.sortBy === 'severity' ? moderationItems.severity
      : filters.sortBy === 'reportCount' ? moderationItems.reportCount
      : filters.sortBy === 'updatedAt' ? moderationItems.updatedAt
      : moderationItems.createdAt;
    const sortOrder = filters.sortDir === 'asc' ? asc(sortCol) : desc(sortCol);

    const items = await db.select().from(moderationItems).where(whereClause).orderBy(sortOrder).limit(limit).offset(offset);
    const [countResult] = await db.select({ value: count() }).from(moderationItems).where(whereClause);
    return { items, total: countResult?.value ?? 0 };
  }

  async getModerationItem(id: number): Promise<ModerationItem | undefined> {
    const [item] = await db.select().from(moderationItems).where(eq(moderationItems.id, id));
    return item;
  }

  async createModerationItem(data: InsertModerationItem): Promise<ModerationItem> {
    const [item] = await db.insert(moderationItems).values(data).returning();
    return item;
  }

  async updateModerationItem(id: number, data: Partial<ModerationItem>): Promise<ModerationItem | undefined> {
    const [item] = await db.update(moderationItems).set({ ...data, updatedAt: new Date() }).where(eq(moderationItems.id, id)).returning();
    return item;
  }

  async bulkUpdateModerationItems(ids: number[], data: Partial<ModerationItem>): Promise<number> {
    const result = await db.update(moderationItems).set({ ...data, updatedAt: new Date() }).where(inArray(moderationItems.id, ids));
    return result.rowCount ?? 0;
  }

  async createModerationAudit(data: InsertModerationAudit): Promise<ModerationAudit> {
    const [audit] = await db.insert(moderationAudit).values(data).returning();
    return audit;
  }

  async getModerationAuditByItem(itemId: number): Promise<ModerationAudit[]> {
    return db.select().from(moderationAudit).where(eq(moderationAudit.moderationItemId, itemId)).orderBy(desc(moderationAudit.createdAt));
  }

  async getAgeRestrictedUsers(filters?: { status?: string; limit?: number; offset?: number }): Promise<{ users: User[]; total: number }> {
    const baseCondition = or(eq(users.isMinor, true), inArray(users.minorOuStatus, ['age_restricted', 'pending_18_verification']));
    const conditions: any[] = [baseCondition];
    if (filters?.status) conditions.push(eq(users.minorOuStatus, filters.status));
    const whereClause = and(...conditions);
    const limit = filters?.limit || 50;
    const offset = filters?.offset || 0;

    const result = await db.select().from(users).where(whereClause).limit(limit).offset(offset);
    const [countResult] = await db.select({ value: count() }).from(users).where(whereClause);
    return { users: result, total: countResult?.value ?? 0 };
  }

  async updateMinorOuStatus(userId: number, status: string): Promise<User | undefined> {
    const [user] = await db.update(users).set({ minorOuStatus: status }).where(eq(users.id, userId)).returning();
    return user;
  }

  async getDirectMessageById(id: number): Promise<DirectMessage | undefined> {
    const dm = await db.query.directMessages.findFirst({
      where: eq(directMessages.id, id)
    });
    return dm ? this.decryptDM(dm) : undefined;
  }

  async toggleDMReaction(messageId: number, userId: number, emoji: string): Promise<{ added: boolean; reaction?: MessageReaction }> {
    const existing = await db.query.messageReactions.findFirst({
      where: and(
        eq(messageReactions.messageId, messageId),
        eq(messageReactions.userId, userId),
        eq(messageReactions.emoji, emoji)
      )
    });
    if (existing) {
      await db.delete(messageReactions).where(eq(messageReactions.id, existing.id));
      return { added: false };
    }
    const [reaction] = await db.insert(messageReactions).values({ messageId, userId, emoji }).returning();
    return { added: true, reaction };
  }

  async getDMReactionsForMessages(messageIds: number[]): Promise<{ messageId: number; emoji: string; count: number; userIds: number[] }[]> {
    if (messageIds.length === 0) return [];
    const rows = await db.select().from(messageReactions).where(
      inArray(messageReactions.messageId, messageIds)
    );
    const grouped = new Map<string, { messageId: number; emoji: string; userIds: number[] }>();
    for (const r of rows) {
      const key = `${r.messageId}-${r.emoji}`;
      if (!grouped.has(key)) grouped.set(key, { messageId: r.messageId, emoji: r.emoji, userIds: [] });
      grouped.get(key)!.userIds.push(r.userId);
    }
    return Array.from(grouped.values()).map(v => ({ ...v, count: v.userIds.length }));
  }

  async getRegionalBulletins(regionKey: string): Promise<RegionalBulletin[]> {
    return await db.select().from(regionalBulletins)
      .where(and(eq(regionalBulletins.regionKey, regionKey), eq(regionalBulletins.isActive, true)))
      .orderBy(desc(regionalBulletins.createdAt));
  }

  async getVenueBulletins(venueId: number): Promise<RegionalBulletin[]> {
    return await db.select().from(regionalBulletins)
      .where(eq(regionalBulletins.venueId, venueId))
      .orderBy(desc(regionalBulletins.createdAt));
  }

  async getBulletin(id: number): Promise<RegionalBulletin | undefined> {
    const [bulletin] = await db.select().from(regionalBulletins).where(eq(regionalBulletins.id, id));
    return bulletin;
  }

  async createBulletin(data: InsertRegionalBulletin): Promise<RegionalBulletin> {
    const [bulletin] = await db.insert(regionalBulletins).values(data).returning();
    return bulletin;
  }

  async updateBulletin(id: number, data: Partial<RegionalBulletin>): Promise<RegionalBulletin | undefined> {
    const [bulletin] = await db.update(regionalBulletins).set(data).where(eq(regionalBulletins.id, id)).returning();
    return bulletin;
  }

  async deleteBulletin(id: number): Promise<boolean> {
    const result = await db.delete(regionalBulletins).where(eq(regionalBulletins.id, id));
    return true;
  }

  async getMenuVersionsByVenue(venueId: number): Promise<MenuVersion[]> {
    return await db.select().from(menuVersions)
      .where(eq(menuVersions.venueId, venueId))
      .orderBy(desc(menuVersions.createdAt));
  }

  async getPublishedMenuByVenue(venueId: number): Promise<MenuVersion | undefined> {
    const [menu] = await db.select().from(menuVersions)
      .where(and(eq(menuVersions.venueId, venueId), eq(menuVersions.isPublished, true)))
      .orderBy(desc(menuVersions.publishedAt))
      .limit(1);
    return menu;
  }

  async getMenuVersion(id: number): Promise<MenuVersion | undefined> {
    const [menu] = await db.select().from(menuVersions).where(eq(menuVersions.id, id));
    return menu;
  }

  async createMenuVersion(data: InsertMenuVersion): Promise<MenuVersion> {
    const [menu] = await db.insert(menuVersions).values(data).returning();
    return menu;
  }

  async updateMenuVersion(id: number, data: Partial<MenuVersion>): Promise<MenuVersion | undefined> {
    const [menu] = await db.update(menuVersions).set({...data, updatedAt: new Date()}).where(eq(menuVersions.id, id)).returning();
    return menu;
  }

  async deleteMenuVersion(id: number): Promise<boolean> {
    const sections = await db.select().from(menuSections).where(eq(menuSections.menuVersionId, id));
    for (const section of sections) {
      await db.delete(menuItems).where(eq(menuItems.menuSectionId, section.id));
    }
    await db.delete(menuSections).where(eq(menuSections.menuVersionId, id));
    await db.delete(menuVersions).where(eq(menuVersions.id, id));
    return true;
  }

  async publishMenuVersion(id: number): Promise<MenuVersion | undefined> {
    const [version] = await db.select().from(menuVersions).where(eq(menuVersions.id, id));
    if (!version) return undefined;
    await db.update(menuVersions)
      .set({ isPublished: false, status: 'draft' })
      .where(and(eq(menuVersions.venueId, version.venueId), eq(menuVersions.isPublished, true)));
    const [published] = await db.update(menuVersions)
      .set({ isPublished: true, status: 'published', publishedAt: new Date(), updatedAt: new Date() })
      .where(eq(menuVersions.id, id))
      .returning();
    return published;
  }

  async unpublishMenuVersion(id: number): Promise<MenuVersion | undefined> {
    const [menu] = await db.update(menuVersions)
      .set({ isPublished: false, status: 'draft', updatedAt: new Date() })
      .where(eq(menuVersions.id, id))
      .returning();
    return menu;
  }

  async getMenuSections(menuVersionId: number): Promise<MenuSection[]> {
    return await db.select().from(menuSections)
      .where(eq(menuSections.menuVersionId, menuVersionId))
      .orderBy(asc(menuSections.sortOrder));
  }

  async createMenuSection(data: InsertMenuSection): Promise<MenuSection> {
    const [section] = await db.insert(menuSections).values(data).returning();
    return section;
  }

  async updateMenuSection(id: number, data: Partial<MenuSection>): Promise<MenuSection | undefined> {
    const [section] = await db.update(menuSections).set(data).where(eq(menuSections.id, id)).returning();
    return section;
  }

  async deleteMenuSection(id: number): Promise<boolean> {
    await db.delete(menuItems).where(eq(menuItems.menuSectionId, id));
    await db.delete(menuSections).where(eq(menuSections.id, id));
    return true;
  }

  async getMenuItems(menuSectionId: number): Promise<MenuItem[]> {
    return await db.select().from(menuItems)
      .where(eq(menuItems.menuSectionId, menuSectionId))
      .orderBy(asc(menuItems.sortOrder));
  }

  async getMenuItemsByVersion(menuVersionId: number): Promise<MenuItem[]> {
    const sections = await db.select().from(menuSections)
      .where(eq(menuSections.menuVersionId, menuVersionId));
    if (sections.length === 0) return [];
    const sectionIds = sections.map(s => s.id);
    return await db.select().from(menuItems)
      .where(inArray(menuItems.menuSectionId, sectionIds))
      .orderBy(asc(menuItems.sortOrder));
  }

  async createMenuItem(data: InsertMenuItem): Promise<MenuItem> {
    const [item] = await db.insert(menuItems).values(data).returning();
    return item;
  }

  async updateMenuItem(id: number, data: Partial<MenuItem>): Promise<MenuItem | undefined> {
    const [item] = await db.update(menuItems).set(data).where(eq(menuItems.id, id)).returning();
    return item;
  }

  async deleteMenuItem(id: number): Promise<boolean> {
    await db.delete(menuItems).where(eq(menuItems.id, id));
    return true;
  }

  async createSupportTicket(data: InsertSupportTicket): Promise<SupportTicket> {
    const [ticket] = await db.insert(supportTickets).values(data).returning();
    return ticket;
  }

  async getSupportTickets(filters?: { status?: string; category?: string; userId?: number }): Promise<SupportTicket[]> {
    const conditions = [];
    if (filters?.status) conditions.push(eq(supportTickets.status, filters.status));
    if (filters?.category) conditions.push(eq(supportTickets.category, filters.category));
    if (filters?.userId) conditions.push(eq(supportTickets.userId, filters.userId));
    if (conditions.length > 0) {
      return await db.select().from(supportTickets).where(and(...conditions)).orderBy(desc(supportTickets.createdAt));
    }
    return await db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt));
  }

  async getSupportTicketById(id: number): Promise<SupportTicket | undefined> {
    const [ticket] = await db.select().from(supportTickets).where(eq(supportTickets.id, id));
    return ticket;
  }

  async updateSupportTicket(id: number, data: Partial<SupportTicket>): Promise<SupportTicket | undefined> {
    const [ticket] = await db.update(supportTickets).set(data).where(eq(supportTickets.id, id)).returning();
    return ticket;
  }

  async createSupportTicketReply(data: InsertSupportTicketReply): Promise<SupportTicketReply> {
    const [reply] = await db.insert(supportTicketReplies).values(data).returning();
    return reply;
  }

  async getSupportTicketReplies(ticketId: number): Promise<SupportTicketReply[]> {
    return await db.select().from(supportTicketReplies).where(eq(supportTicketReplies.ticketId, ticketId)).orderBy(asc(supportTicketReplies.createdAt));
  }

  async createDatingPass(fromUserId: number, toUserId: number): Promise<any> {
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
    const [pass] = await db.insert(datingPasses).values({
      fromUserId,
      toUserId,
      expiresAt,
    }).returning();
    return pass;
  }

  async getDatingPassesForUser(userId: number): Promise<any[]> {
    return db.select().from(datingPasses)
      .where(and(
        eq(datingPasses.fromUserId, userId),
        sql`${datingPasses.expiresAt} > NOW()`
      ));
  }

  async deleteDatingPass(fromUserId: number, toUserId: number): Promise<boolean> {
    await db.delete(datingPasses)
      .where(and(
        eq(datingPasses.fromUserId, fromUserId),
        eq(datingPasses.toUserId, toUserId)
      ));
    return true;
  }

  async cleanExpiredDatingPasses(): Promise<number> {
    await db.delete(datingPasses)
      .where(sql`${datingPasses.expiresAt} <= NOW()`);
    return 0;
  }

  async getPlaceByPlaceId(placeId: string): Promise<any | undefined> {
    return db.query.places.findFirst({
      where: eq(places.placeId, placeId)
    });
  }

  async getPlaces(): Promise<any[]> {
    return db.query.places.findMany();
  }

  async createPlace(place: any): Promise<any> {
    // Check for existing place_id to prevent duplicates
    if (place.placeId) {
      const existing = await this.getPlaceByPlaceId(place.placeId);
      if (existing) {
        // Update lastSeenAt timestamp for existing place
        const [updated] = await db.update(places)
          .set({ lastSeenAt: new Date() })
          .where(eq(places.placeId, place.placeId))
          .returning();
        return updated;
      }
    }
    
    const [newPlace] = await db.insert(places).values(place).returning();
    return newPlace;
  }

  async updatePlace(id: number, place: Partial<any>): Promise<any | undefined> {
    const [updated] = await db.update(places)
      .set(place)
      .where(eq(places.id, id))
      .returning();
    return updated;
  }

  private decryptGCalToken(token: UserGoogleCalendarToken): UserGoogleCalendarToken {
    return {
      ...token,
      accessToken: decrypt(token.accessToken),
      refreshToken: token.refreshToken ? decrypt(token.refreshToken) : token.refreshToken,
    };
  }

  async getGoogleCalendarToken(userId: number): Promise<UserGoogleCalendarToken | undefined> {
    const [token] = await db.select().from(userGoogleCalendarTokens).where(eq(userGoogleCalendarTokens.userId, userId));
    return token ? this.decryptGCalToken(token) : undefined;
  }

  async upsertGoogleCalendarToken(data: InsertUserGoogleCalendarToken): Promise<UserGoogleCalendarToken> {
    const encData = {
      ...data,
      accessToken: encrypt(data.accessToken),
      refreshToken: data.refreshToken ? encrypt(data.refreshToken) : data.refreshToken,
    };
    const existing = await db.select().from(userGoogleCalendarTokens).where(eq(userGoogleCalendarTokens.userId, data.userId));
    if (existing.length > 0) {
      const [updated] = await db.update(userGoogleCalendarTokens)
        .set({ ...encData, updatedAt: new Date() })
        .where(eq(userGoogleCalendarTokens.userId, data.userId))
        .returning();
      return this.decryptGCalToken(updated);
    }
    const [created] = await db.insert(userGoogleCalendarTokens).values(encData).returning();
    return this.decryptGCalToken(created);
  }

  async deleteGoogleCalendarToken(userId: number): Promise<boolean> {
    const result = await db.delete(userGoogleCalendarTokens).where(eq(userGoogleCalendarTokens.userId, userId));
    return (result.rowCount ?? 0) > 0;
  }

  async searchUsersFuzzy(query: string, limit = 20): Promise<{ id: number; username: string; displayName: string | null; profilePictureUrl: string | null; city: string | null; bio: string | null; similarity: number }[]> {
    const results = await dbRead.execute(sql`
      SELECT id, username, display_name, profile_picture_url, city, bio,
        GREATEST(
          similarity(username, ${query}),
          similarity(COALESCE(display_name, ''), ${query})
        ) AS sim
      FROM users
      WHERE
        username % ${query}
        OR display_name % ${query}
        OR username ILIKE ${'%' + query + '%'}
        OR display_name ILIKE ${'%' + query + '%'}
      ORDER BY sim DESC, username ASC
      LIMIT ${limit}
    `);
    return (results.rows as any[]).map(r => ({
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      profilePictureUrl: r.profile_picture_url,
      city: r.city,
      bio: r.bio,
      similarity: parseFloat(r.sim) || 0,
    }));
  }

  async searchVenuesFuzzy(query: string, limit = 20): Promise<{ id: number; name: string; imageUrl: string; venueType: string | null; city: string | null; location: string; activeUsers: number | null; similarity: number }[]> {
    const results = await dbRead.execute(sql`
      SELECT id, name, image_url, venue_type, city, location, active_users,
        GREATEST(
          similarity(name, ${query}),
          similarity(COALESCE(city, ''), ${query}),
          similarity(COALESCE(location, ''), ${query})
        ) AS sim
      FROM venues
      WHERE
        name % ${query}
        OR city % ${query}
        OR name ILIKE ${'%' + query + '%'}
        OR city ILIKE ${'%' + query + '%'}
        OR location ILIKE ${'%' + query + '%'}
      ORDER BY sim DESC, name ASC
      LIMIT ${limit}
    `);
    return (results.rows as any[]).map(r => ({
      id: r.id,
      name: r.name,
      imageUrl: r.image_url,
      venueType: r.venue_type,
      city: r.city,
      location: r.location,
      activeUsers: r.active_users,
      similarity: parseFloat(r.sim) || 0,
    }));
  }

  async getRecommendationsForUser(userId: number, limit = 20): Promise<{ recommendedUserId: number; score: number; reason: string | null }[]> {
    const { userRecommendations } = await import("@shared/schema");
    const results = await db.select({
      recommendedUserId: userRecommendations.recommendedUserId,
      score: userRecommendations.score,
      reason: userRecommendations.reason,
    })
    .from(userRecommendations)
    .where(eq(userRecommendations.userId, userId))
    .orderBy(desc(userRecommendations.score))
    .limit(limit);
    return results;
  }

  async clearRecommendationsForUser(userId: number): Promise<void> {
    const { userRecommendations } = await import("@shared/schema");
    await db.delete(userRecommendations).where(eq(userRecommendations.userId, userId));
  }
}

export const storage = new DatabaseStorage();

import("./seedEssentialData").then(m => m.seedEssentialData()).then(() => {
  storage.seedDefaultFeatureFlags().catch(err => {
    console.error('Failed to seed default feature flags:', err);
  });

  storage.seedDefaultVenueEvents().catch(err => {
    console.error('Failed to seed default venue events:', err);
  });

  import("./seedBoostPackages").then(m => m.seedBoostPackages()).catch(err => {
    console.error('Failed to seed boost packages:', err);
  });

  import("./seedStoreProducts").then(m => m.seedDefaultProducts()).then(() => {
    return import("./createStripeProducts").then(m => m.createStripeProducts());
  }).then(result => {
    if (result) {
      console.log(`[StripeProducts] Startup sync complete: created=${result.created.length}, updated=${result.updated.length}, skipped=${result.skipped.length}, errors=${result.errors.length}`);
    }
  }).catch(err => {
    console.error('Failed to seed store products or sync Stripe:', err);
  });

  import("./seedBadgeCatalog").then(m => m.seedBadgeCatalog()).catch(err => {
    console.error('Failed to seed badge catalog:', err);
  });

  import("./seedChipCatalog").then(m => m.seedChipCatalog()).catch(err => {
    console.error('Failed to seed chip catalog:', err);
  });

  import("./seedGiftsCatalog").then(m => m.seedGiftsCatalog()).catch(err => {
    console.error('Failed to seed gifts catalog:', err);
  });
}).catch(err => {
  console.error('Failed to seed essential data:', err);
});
