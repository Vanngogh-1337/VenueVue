import { 
  venues as venuesTable, type Venue, type InsertVenue,
  checkIns as checkInsTable, type CheckIn, type InsertCheckIn,
  reactions as reactionsTable, type Reaction, type InsertReaction,
  users, type User, type InsertUser,
  matches as matchesTable, type Match, type InsertMatch
} from "@shared/schema";

// This is a memory storage implementation
export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUserDatingMode(userId: number, datingMode: boolean): Promise<User | undefined>;
  
  // Venue operations
  getVenues(): Promise<Venue[]>;
  getVenue(id: number): Promise<Venue | undefined>;
  createVenue(venue: InsertVenue): Promise<Venue>;
  updateVenue(id: number, venue: Partial<InsertVenue>): Promise<Venue | undefined>;
  deleteVenue(id: number): Promise<boolean>;
  updateVenueActiveUsers(id: number, delta: number): Promise<Venue | undefined>;
  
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
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private venues: Map<number, Venue>;
  private checkIns: Map<number, CheckIn>;
  private reactions: Map<number, Reaction>;
  private matches: Map<number, Match>;
  
  private userId: number;
  private venueId: number;
  private checkInId: number;
  private reactionId: number;
  private matchId: number;
  
  constructor() {
    this.users = new Map();
    this.venues = new Map();
    this.checkIns = new Map();
    this.reactions = new Map();
    this.matches = new Map();
    
    this.userId = 1;
    this.venueId = 1;
    this.checkInId = 1;
    this.reactionId = 1;
    this.matchId = 1;
    
    // Add sample venues
    this.initSampleVenues();
    
    // Add test user accounts
    this.createUser({
      username: "timmy",
      password: "13qeadzc@#WESDXC"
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
      },
      {
        name: "Bytes Cafe",
        location: "Tech District, 45 Innovation Ave",
        description: "Coffee shop with high-speed Wi-Fi and plenty of outlets for the digital nomad.",
        imageUrl: "https://images.unsplash.com/photo-1521017432531-fbd92d768814?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
      },
      {
        name: "Skyline Rooftop Bar",
        location: "Midtown, 78 Tower View",
        description: "Rooftop bar with panoramic city views and signature cocktails.",
        imageUrl: "https://images.unsplash.com/photo-1537047902294-62a40c20a6ae?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
      },
      {
        name: "The Social Club",
        location: "Arts District, 92 Creative Blvd",
        description: "Networking hotspot with weekly events and mixers.",
        imageUrl: "https://images.unsplash.com/photo-1543007630-9710e4a00a20?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80",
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
  
  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userId++;
    
    // Create the user with proper typing
    const user: User = { 
      id,
      username: insertUser.username,
      password: insertUser.password,
      datingMode: false
    };
    
    console.log('Creating new user:', { id, username: user.username });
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
  
  // Venue methods
  async getVenues(): Promise<Venue[]> {
    return Array.from(this.venues.values());
  }
  
  async getVenue(id: number): Promise<Venue | undefined> {
    return this.venues.get(id);
  }
  
  async createVenue(insertVenue: InsertVenue): Promise<Venue> {
    const id = this.venueId++;
    const venue: Venue = { 
      ...insertVenue, 
      id, 
      activeUsers: 0 
    };
    
    this.venues.set(id, venue);
    return venue;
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
    return updatedVenue;
  }
  
  // Check-in methods
  async getCheckIns(venueId?: number): Promise<CheckIn[]> {
    const checkIns = Array.from(this.checkIns.values());
    
    if (venueId) {
      return checkIns.filter(checkIn => checkIn.venueId === venueId);
    }
    
    return checkIns;
  }
  
  async getCheckInBySessionId(sessionId: string): Promise<CheckIn | undefined> {
    return Array.from(this.checkIns.values()).find(
      (checkIn) => checkIn.sessionId === sessionId,
    );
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
}

export const storage = new MemStorage();
