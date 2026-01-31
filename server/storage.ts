import { 
  venues as venuesTable, type Venue, type InsertVenue,
  checkIns as checkInsTable, type CheckIn, type InsertCheckIn,
  reactions as reactionsTable, type Reaction, type InsertReaction,
  users, type User, type InsertUser, type UpdateUserProfile, type UpdateUserPrivacy,
  matches as matchesTable, type Match, type InsertMatch,
  type Message, type InsertMessage,
  type DirectMessage, type InsertDirectMessage,
  type Announcement, type InsertAnnouncement,
  type Event, type InsertEvent,
  type Reservation, type InsertReservation,
  type Rsvp, type InsertRsvp,
  type BlockedUser, type InsertBlockedUser,
  type Report, type InsertReport,
  type Story, type InsertStory,
  type Notification, type InsertNotification,
  type RecentlyMet, type InsertRecentlyMet
} from "@shared/schema";

// This is a memory storage implementation
export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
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
  
  // Match operations (dating mode)
  createMatch(match: InsertMatch): Promise<Match>;
  getMatch(id: number): Promise<Match | undefined>;
  getMatchesByUser(userId: number): Promise<Match[]>;
  updateMatchStatus(id: number, status: string): Promise<Match | undefined>;
  getMatchByUsers(userId1: number, userId2: number): Promise<Match | undefined>;
  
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
  
  // Privacy operations
  updateUserPrivacy(userId: number, privacy: UpdateUserPrivacy): Promise<User | undefined>;
  
  // Story operations
  createStory(story: InsertStory): Promise<Story>;
  getStoriesByVenue(venueId: number): Promise<Story[]>;
  getStoriesByUser(userId: number): Promise<Story[]>;
  getActiveStories(): Promise<Story[]>;
  deleteStory(id: number): Promise<boolean>;
  
  // Notification operations
  createNotification(notification: InsertNotification): Promise<Notification>;
  getNotifications(userId: number): Promise<Notification[]>;
  markNotificationRead(id: number): Promise<Notification | undefined>;
  getUnreadNotificationCount(userId: number): Promise<number>;
  
  // Recently Met operations
  addRecentlyMet(entry: InsertRecentlyMet): Promise<RecentlyMet>;
  getRecentlyMet(userId: number): Promise<RecentlyMet[]>;
  cleanupExpiredRecentlyMet(): Promise<void>;
  
  // Admin extended operations
  getAllUsers(): Promise<User[]>;
  updateUserById(userId: number, updates: Partial<User>): Promise<User | undefined>;
  getAllReservations(): Promise<Reservation[]>;
  getAllMessages(limit?: number): Promise<Message[]>;
  deleteMessage(id: number): Promise<boolean>;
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
  
  async deleteUser(id: number): Promise<boolean> {
    const user = this.users.get(id);
    if (!user) return false;
    
    this.users.delete(id);
    
    for (const [checkInId, checkIn] of this.checkIns.entries()) {
      if (checkIn.userId === id) {
        this.checkIns.delete(checkInId);
      }
    }
    
    for (const [matchId, match] of this.matches.entries()) {
      if (match.userId1 === id || match.userId2 === id) {
        this.matches.delete(matchId);
      }
    }
    
    for (const [dmId, dm] of this.directMessages.entries()) {
      if (dm.fromUserId === id || dm.toUserId === id) {
        this.directMessages.delete(dmId);
      }
    }
    
    return true;
  }
  
  async createUser(insertUser: InsertUser & { 
    userType?: string;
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
      userType: insertUser.userType || 'user',
      datingMode: false,
      isAdmin: false,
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
  
  // Match methods (dating mode)
  async createMatch(insertMatch: InsertMatch): Promise<Match> {
    const id = this.matchId++;
    const now = new Date();
    
    const match: Match = {
      id,
      userId1: insertMatch.userId1,
      userId2: insertMatch.userId2,
      status: insertMatch.status,
      createdAt: now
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
  
  // Message methods (venue chat)
  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = this.messageId++;
    const now = new Date();
    
    const message: Message = {
      id,
      venueId: insertMessage.venueId,
      senderId: insertMessage.senderId,
      content: insertMessage.content,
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
  
  // Report methods
  async createReport(insertReport: InsertReport): Promise<Report> {
    const id = this.reportId++;
    const now = new Date();
    
    const report: Report = {
      id,
      reporterId: insertReport.reporterId,
      reportedUserId: insertReport.reportedUserId,
      reason: insertReport.reason,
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
      imageUrl: insertStory.imageUrl,
      caption: insertStory.caption || null,
      storyType: insertStory.storyType || 'user',
      createdAt: now,
      expiresAt: insertStory.expiresAt,
    };
    
    this.storiesMap.set(id, story);
    return story;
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
}

export const storage = new MemStorage();
