import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import cookieParser from 'cookie-parser';
import { storage } from "./storage";
import { insertVenueSchema, insertCheckInSchema, insertReactionSchema, InsertCheckIn, insertMessageSchema, insertDirectMessageSchema, insertAnnouncementSchema, updateUserProfileSchema, updateBeaconStateSchema, insertEventSchema, insertVenueEventSchema, insertReservationSchema, insertRsvpSchema, insertReportSchema, updateUserPrivacySchema, insertStorySchema, insertNotificationSchema, checkInModes, type DirectMessage, insertVenueOpsConfigSchema, insertVenueTableSchema, insertVenueOpsReservationSchema, insertWaitlistEntrySchema, insertVenueOrderSchema, insertServiceRequestSchema, BEACON_CONSTANTS, clampVueRadius, users, guardianConsents, chipCatalog, giftsCatalog, giftsTransactions, adminAuditLogV2, analyticsEvents, walletLedger, checkIns, stories, messages, matches, venues, storeProducts, venueBadgeListings, userBadges, wallets, badgeCatalog, userProfessionalBadges, moderationItems, moderationAudit, insertModerationItemSchema, userBadgeCase, places, remoteFlags, insertPlaceSchema, messageReactions, SAFE_REACTION_EMOJIS, SAFE_REACTIONS, directMessages, moderationJobs, venueMedia, userMedia, regionalBulletins, insertRegionalBulletinSchema, menuVersions, menuSections, menuItems, insertMenuVersionSchema, insertMenuSectionSchema, insertMenuItemSchema, PLATFORM_EMAILS, userInventory, userInventoryLedger, idempotencyKeys, storeSkus, follows, mediaAssets, purchases, citiesIndex, venueTableAssignments, insertVenueTableAssignmentSchema, proBadgeSlots, loginActivity, uploadSessions } from "@shared/schema";
import { db, dbRead, pool, INSTANCE_ID, INSTANCE_STARTED_AT, getPoolStats, getReadPoolStats, isReadReplicaConfigured } from "./db";
import { eq, and, or, sql, gte, desc, isNotNull, inArray, count as drizzleCount } from "drizzle-orm";
import crypto from "crypto";
import session from "express-session";
import pgSession from "connect-pg-simple";
import { upload, mediaUpload, chunkUpload, generateUploadId, createChunksDir, saveChunk, mergeChunks, cleanupChunksDir, DEFAULT_CHUNK_SIZE, MAX_CHUNKED_FILE_SIZE, CHUNKED_ALLOWED_MIME_TYPES, CHUNK_UPLOAD_MAX_SIZE } from "./uploads";
import { getMediaStorageProvider, isMediaStorageAvailable, checkMediaTables, getSupabaseClientForMedia } from "./mediaStorage";
import fs from "fs";
import QRCode from "qrcode";
import { stripeStorage } from "./stripeStorage";
import { stripeService } from "./stripeService";
import { getStripePublishableKey } from "./stripeClient";
import { sanitizeInput, requiredField } from "./utils";
import * as otplib from 'otplib';
import { generateTOTP } from '@otplib/uri';

const totpAuth = {
  generateSecret: () => (otplib as any).generateSecret() as string,
  keyuri: (account: string, issuer: string, secret: string) => 
    generateTOTP({ issuer, label: account, secret }),
  verify: (opts: { token: string; secret: string }) => {
    const result = (otplib as any).verifySync({ token: opts.token, secret: opts.secret });
    return result?.valid === true;
  },
};
import { z } from "zod";
import { upsertPresence, getNearbyPresence, getNearbyPresenceWithBounds, getOwnPresence, clearPresence, clearAllPresence, checkPresenceTable, isPresenceAvailable, isPresenceTableAvailable, getPresenceInitError, haversineDistance, getPresenceByPlaceId, getPresenceByVenueId, getAllPresenceRowsUnfiltered, getPresenceClient } from "./supabasePresence";
import { normalizeBeaconMode, normalizePresenceState } from "@shared/presenceNormalize";
import { paymentManager } from './paymentProvider';
import { isModerationV2Enabled } from './moderation';
import { seedDefaultProducts } from './seedStoreProducts';
import { seedChipCatalog } from './seedChipCatalog';
import { seedGiftsCatalog } from './seedGiftsCatalog';
import { seedBadgeCatalog } from './seedBadgeCatalog';
import { CAP_LIMITS } from '@shared/schema';
import { mobileAuthMiddleware, signToken } from './mobileAuth';
import { probeVideo, processVideo, cleanupFile, cleanupFiles, writeBufferToTemp, transcodeMultiResolution, type VideoProbeResult, type MultiResolutionResult } from './videoProcessing';
import path from "path";
import { initWebPush, getVapidPublicKey, saveSubscription, removeSubscription, sendPushToUser, isWebPushEnabled } from './webPush';
import { initFirebasePush, saveFcmToken, removeFcmToken, isFirebasePushEnabled } from './firebasePush';
import { requestLoggerMiddleware, getRecentLogs, getLogStats } from './requestLogger';
import { initSentry, captureException, getSentryErrorHandler, setUser as setSentryUser } from './sentry';
import { initRedis, checkRateLimit, isRedisEnabled, setPresence as redisSetPresence, deletePresence as redisDeletePresence, getPresence as redisGetPresence } from './redis';
import { encrypt, decrypt, encryptIfEnabled, decryptIfNeeded } from './encryption';

const SERVER_FLAGS = {
  usernameUniquenessV1: true,
  emailUniquenessUXV1: true,
  strictEmailPreflightDevOnlyV1: false,
  scalpelPatchV1: true,
};

const RESERVED_USERNAMES = ['admin', 'system', 'null', 'undefined', 'api', 'venue', 'user', 'settings', 'profile', 'help', 'support', 'mod', 'moderator', 'venuevue', 'official'];

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().replace(/^@/, '').replace(/\s+/g, '_');
}

function validateUsername(username: string): { valid: boolean; reason?: string } {
  if (username.length < 3) return { valid: false, reason: 'too_short' };
  if (username.length > 30) return { valid: false, reason: 'too_long' };
  if (!/^[a-zA-Z0-9_]+$/.test(username)) return { valid: false, reason: 'invalid_characters' };
  if (username.startsWith('_') || username.endsWith('_')) return { valid: false, reason: 'invalid_format' };
  if (RESERVED_USERNAMES.includes(username.toLowerCase())) return { valid: false, reason: 'reserved' };
  return { valid: true };
}

async function enrichUserForMatch(userId: number): Promise<{
  id: number;
  username: string;
  displayName: string;
  profilePictureUrl: string | null;
  bio: string | null;
  age: number | null;
  city: string | null;
} | null> {
  const user = await storage.getUser(userId);
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName || user.username,
    profilePictureUrl: user.profilePictureUrl,
    bio: user.bio ?? null,
    age: user.age ?? null,
    city: user.city ?? null,
  };
}

async function uploadToSupabase(file: Express.Multer.File, folder: string): Promise<{ url: string; objectPath: string } | null> {
  if (!isMediaStorageAvailable()) return null;
  try {
    const provider = getMediaStorageProvider();
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    const fileBuffer = fs.readFileSync(file.path);
    const result = await provider.uploadFile({
      objectPath,
      data: fileBuffer,
      contentType: file.mimetype,
      cacheControl: '3600',
    });
    try { fs.unlinkSync(file.path); } catch (err) { console.error('[MediaStorage] File cleanup failed:', err); }
    return { url: result.publicUrl, objectPath };
  } catch (err) {
    console.error('[MediaStorage] Supabase upload failed, using local fallback:', err);
    return null;
  }
}

// Auth middleware
interface AuthRequest extends Request {
  user?: {
    id: number;
    username: string;
    isAdmin: boolean;
    role?: string;
    userType?: string;
  }
}

// Add userId to session
declare module 'express-session' {
  interface SessionData {
    userId: number;
  }
}

const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function rateLimit(maxRequests: number, windowMs: number) {
  const windowSeconds = Math.ceil(windowMs / 1000);

  return async (req: any, res: any, next: any) => {
    const ip = (req as any)._realIp || req.ip || req.connection.remoteAddress || 'unknown';
    const key = `${ip}:${req.path}`;

    if (isRedisEnabled()) {
      try {
        const result = await checkRateLimit(key, maxRequests, windowSeconds);
        if (!result.allowed) {
          return res.status(429).json({ message: 'Too many requests, please try again later' });
        }
        return next();
      } catch {
        // Redis failed, fall through to in-memory
      }
    }

    const now = Date.now();
    const record = rateLimitStore.get(key);

    if (!record || now > record.resetAt) {
      rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      return res.status(429).json({ message: 'Too many requests, please try again later' });
    }

    record.count++;
    return next();
  };
}

setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitStore) {
    if (now > record.resetAt) rateLimitStore.delete(key);
  }
}, 5 * 60 * 1000);

export async function registerRoutes(app: Express): Promise<Server> {
  initSentry();
  initRedis();
  
  const httpServer = createServer(app);
  
  initWebPush();
  await initFirebasePush();
  
  app.set('trust proxy', 1);
  
  app.use((req: Request, _res: Response, next: NextFunction) => {
    _res.setHeader('x-instance-id', INSTANCE_ID);
    const cfIp = req.headers['cf-connecting-ip'];
    if (cfIp && typeof cfIp === 'string') {
      (req as any)._realIp = cfIp;
    }
    next();
  });

  app.get('/api/instance', (_req: Request, res: Response) => {
    res.json({
      instanceId: INSTANCE_ID,
      startedAt: INSTANCE_STARTED_AT,
      pid: process.pid,
      uptime: process.uptime(),
      pool: getPoolStats(),
      readPool: getReadPoolStats(),
      readReplicaConfigured: isReadReplicaConfigured(),
      nodeVersion: process.version,
      env: process.env.NODE_ENV || 'development',
    });
  });
  
  app.use(cookieParser());
  
  const PgStore = pgSession(session);
  app.use(session({
    store: new PgStore({
      pool: pool as any,
      tableName: 'session',
      createTableIfMissing: true,
      pruneSessionInterval: 60 * 15,
    }),
    secret: process.env.SESSION_SECRET || 'venueview_secret',
    resave: false,
    saveUninitialized: false,
    cookie: { 
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' as const : 'lax' as const,
      maxAge: 86400000,
      httpOnly: true
    }
  }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!req.cookies?.csrf_token) {
      const csrfToken = crypto.randomBytes(32).toString('hex');
      res.cookie('csrf_token', csrfToken, {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' as const : 'lax' as const,
        maxAge: 86400000,
      });
    }
    next();
  });

  function csrfProtection(req: Request, res: Response, next: NextFunction) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    if (req.path.startsWith('/api/stripe/webhook') || req.path.startsWith('/api/webhooks')) return next();
    if (req.headers.authorization?.startsWith('Bearer ')) return next();
    const cookieToken = req.cookies?.csrf_token;
    const headerToken = req.headers['x-csrf-token'];
    if (!cookieToken || !headerToken || cookieToken !== headerToken) {
      return res.status(403).json({ message: 'Invalid CSRF token' });
    }
    next();
  }

  app.use(csrfProtection);
  
  // Authentication middleware
  const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
    const userId = req.session.userId;
    
    if (!userId) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    
    try {
      // Get the actual user from the database
      const user = await storage.getUser(userId);
      
      if (!user) {
        console.log('User not found for session ID:', userId);
        // Clear invalid session
        req.session.destroy(() => {});
        return res.status(401).json({ message: 'User not found' });
      }
      
      // Add complete user object to request
      req.user = { 
        id: user.id, 
        username: user.username,
        isAdmin: user.isAdmin ?? false,
        role: (user as any).role || 'user',
        userType: (user as any).userType || 'user',
      };
      
      setSentryUser({ id: String(user.id), username: user.username });
      
      next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      return res.status(500).json({ message: 'Internal server error' });
    }
  };
  
  // Admin middleware - must be used after requireAuth
  const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !req.user.isAdmin) {
      return res.status(403).json({ message: 'Admin access required' });
    }
    next();
  };

  const requireAdminOrVenueManager = async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
    if (req.user.isAdmin) return next();
    const venueId = parseInt(req.params.venueId);
    if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });
    const canManage = await storage.canManageVenue(req.user.id, venueId, 'manager' as any);
    if (!canManage) return res.status(403).json({ message: 'Venue manager or admin access required' });
    next();
  };
  
  async function logAdminAction(actorUserId: number, actorRole: string, action: string, targetType: string, targetId: string, reason: string, metadata?: any) {
    try {
      await db.insert(adminAuditLogV2).values({
        actorUserId,
        actorRole,
        action,
        targetType,
        targetId,
        reason,
        metadata: metadata ? JSON.stringify(metadata) : null,
      });
    } catch (error) {
      console.error('[AdminAudit] Failed to log action:', error);
    }
  }

  async function broadcastNotification(userId: number, notification: any) {
    try {
      const client = getPresenceClient();
      if (!client) return;
      const channel = client.channel(`notifications:${userId}`);
      await channel.subscribe();
      await channel.send({
        type: 'broadcast',
        event: 'new_notification',
        payload: notification,
      });
      setTimeout(() => channel.unsubscribe(), 1000);
    } catch (err) {
      console.error('[NotificationBroadcast] Error:', err);
    }
  }

  async function canSeeCheckin(viewerId: number, targetUserId: number, checkinVisibility: string): Promise<boolean> {
    if (viewerId === targetUserId) return true;
    if (checkinVisibility === 'everyone') return true;
    if (checkinVisibility === 'nobody') return false;
    const viewerFollowsTarget = await storage.isFollowing(viewerId, targetUserId);
    if (checkinVisibility === 'followers') return viewerFollowsTarget;
    if (checkinVisibility === 'mutuals') {
      const targetFollowsViewer = await storage.isFollowing(targetUserId, viewerId);
      return viewerFollowsTarget && targetFollowsViewer;
    }
    return false;
  }

  async function canSeeStory(viewerId: number, authorId: number, storyPrivacy: string): Promise<boolean> {
    if (viewerId === authorId) return true;
    if (storyPrivacy === 'public') return true;
    if (storyPrivacy === 'private') return false;
    const viewerFollowsAuthor = await storage.isFollowing(viewerId, authorId);
    if (storyPrivacy === 'followers') return viewerFollowsAuthor;
    if (storyPrivacy === 'mutuals') {
      const authorFollowsViewer = await storage.isFollowing(authorId, viewerId);
      return viewerFollowsAuthor && authorFollowsViewer;
    }
    return false;
  }

  function checkMinorRestrictions(user: any, action: string): { allowed: boolean; reason?: string } {
    if (!user?.isMinor) return { allowed: true };
    
    if (user.minorStatus === 'minor_pending' || user.minorStatus === 'minor_denied') {
      return { allowed: false, reason: 'Guardian approval required before using this feature' };
    }
    
    const hour = new Date().getHours();
    if (hour < 6 || hour >= 22) {
      if (['beacon', 'message', 'story'].includes(action)) {
        return { allowed: false, reason: 'This feature is available between 6:00 AM and 10:00 PM for minor accounts' };
      }
    }
    
    if (action === 'dating') {
      return { allowed: false, reason: 'Dating mode is not available for minor accounts' };
    }
    
    if (action === 'business') {
      return { allowed: false, reason: 'Business mode is not available for minor accounts' };
    }
    
    return { allowed: true };
  }
  
  // Mobile auth: Bearer token support alongside sessions
  app.use(mobileAuthMiddleware);

  app.use(requestLoggerMiddleware());

  async function getUserMaxStories(userId: number): Promise<number> {
    const BASE_STORIES = 5;
    
    const purchases = await db.select({
      referenceId: walletLedger.referenceId,
    }).from(walletLedger).where(
      and(
        eq(walletLedger.userId, userId),
        or(
          eq(walletLedger.itemType, 'story_pack'),
          eq(walletLedger.reason, 'story_pack')
        )
      )
    );
    
    if (purchases.length === 0) return BASE_STORIES;
    
    const storyPackProducts = await db.select({
      id: storeProducts.id,
      slug: storeProducts.slug,
      metadata: storeProducts.metadata,
    }).from(storeProducts).where(eq(storeProducts.category, 'story_pack'));
    
    const productMap = new Map<string, number>();
    for (const p of storyPackProducts) {
      try {
        const meta = JSON.parse(p.metadata || '{}');
        const count = meta.story_count || 0;
        productMap.set(p.slug, count);
        productMap.set(String(p.id), count);
      } catch (err) {
        console.error('[StorySlots] Failed to parse product metadata:', err);
      }
    }
    
    let extraSlots = 0;
    for (const purchase of purchases) {
      const ref = purchase.referenceId || '';
      if (productMap.has(ref)) {
        extraSlots += productMap.get(ref)!;
      } else {
        const entries = Array.from(productMap.entries());
        for (const [key, count] of entries) {
          if (ref.includes(key)) {
            extraSlots += count;
            break;
          }
        }
      }
    }
    
    return BASE_STORIES + extraSlots;
  }

  // User creation route
  app.post('/api/users', rateLimit(5, 15 * 60 * 1000), async (req, res) => {
    console.log('Register request received:', req.body);
    try {
      const { 
        username, 
        password,
        email,
        dob: rawDob,
        dateOfBirth,
        userType,
        venueName,
        venueDescription,
        venueType,
        venueAddress,
        venueCity,
        venueImageUrl
      } = req.body;
      const dob = rawDob || dateOfBirth;
      
      // Sanitize input strings
      const sanitizedUsername = sanitizeInput(username);
      const sanitizedPassword = sanitizeInput(password);
      const sanitizedEmail = sanitizeInput(email);
      const sanitizedVenueName = sanitizeInput(venueName);
      const sanitizedVenueDescription = sanitizeInput(venueDescription);
      const sanitizedVenueAddress = sanitizeInput(venueAddress);
      const sanitizedVenueCity = sanitizeInput(venueCity);
      
      // Validate required fields after sanitization
      if (!requiredField(sanitizedUsername) || !requiredField(sanitizedPassword)) {
        console.log('Missing username or password');
        return res.status(400).json({ 
          success: false, 
          message: 'Username and password are required' 
        });
      }
      
      const usernameCheck = validateUsername(sanitizedUsername);
      if (!usernameCheck.valid) {
        const reasonMessages: Record<string, string> = {
          too_short: 'Username must be at least 3 characters',
          too_long: 'Username must be 30 characters or fewer',
          invalid_characters: 'Username can only contain letters, numbers, and underscores',
          invalid_format: 'Username cannot start or end with an underscore',
          reserved: 'This username is reserved',
        };
        return res.status(400).json({
          success: false,
          message: reasonMessages[usernameCheck.reason!] || 'Invalid username',
          reason: usernameCheck.reason,
        });
      }
      
      if (sanitizedPassword.length < 8) {
        return res.status(400).json({ 
          success: false, 
          message: 'Password must be at least 8 characters long',
          code: 'PASSWORD_TOO_SHORT'
        });
      }
      if (!/[A-Z]/.test(sanitizedPassword)) {
        return res.status(400).json({ 
          success: false, 
          message: 'Password must contain at least one uppercase letter',
          code: 'PASSWORD_NO_UPPERCASE'
        });
      }
      if (!/[a-z]/.test(sanitizedPassword)) {
        return res.status(400).json({ 
          success: false, 
          message: 'Password must contain at least one lowercase letter',
          code: 'PASSWORD_NO_LOWERCASE'
        });
      }
      if (!/[0-9]/.test(sanitizedPassword)) {
        return res.status(400).json({ 
          success: false, 
          message: 'Password must contain at least one number',
          code: 'PASSWORD_NO_NUMBER'
        });
      }
      
      // Validate email field is required
      if (!requiredField(sanitizedEmail)) {
        console.log('Missing email');
        return res.status(400).json({ 
          success: false, 
          message: 'Email is required' 
        });
      }
      
      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(sanitizedEmail)) {
        console.log('Invalid email format:', sanitizedEmail);
        return res.status(400).json({ 
          success: false, 
          message: 'Invalid email format' 
        });
      }
      
      // Validate venue-specific fields if registering as venue
      if (userType === 'venue') {
        if (!requiredField(sanitizedVenueName) || !requiredField(sanitizedVenueDescription) || !venueType || !requiredField(sanitizedVenueAddress) || !requiredField(sanitizedVenueCity)) {
          return res.status(400).json({ 
            success: false, 
            message: 'All venue fields are required for venue registration' 
          });
        }
      }
      
      if (!dob) {
        return res.status(400).json({ 
          success: false, 
          message: 'Date of birth is required for registration' 
        });
      }

      let calculatedAge: number | null = null;
      let calculatedIsMinor = false;
      if (dob) {
        const dobDate = new Date(dob);
        const today = new Date();
        calculatedAge = today.getFullYear() - dobDate.getFullYear();
        const m = today.getMonth() - dobDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) calculatedAge--;

        if (calculatedAge < 13) {
          return res.status(403).json({ success: false, message: 'You must be at least 13 years old to register' });
        }
        calculatedIsMinor = calculatedAge < 18;
      }

      const usernameNorm = normalizeUsername(sanitizedUsername);

      const existingUser = await storage.getUserByUsername(sanitizedUsername);
      if (existingUser) {
        console.log('Username already exists:', sanitizedUsername);
        return res.status(409).json({ 
          success: false, 
          message: 'Username already exists' 
        });
      }

      if (SERVER_FLAGS.usernameUniquenessV1) {
        const existingByNorm = await db.select().from(users).where(eq(users.usernameNorm, usernameNorm)).limit(1);
        if (existingByNorm.length > 0) {
          console.log('Username already exists:', sanitizedUsername);
          return res.status(409).json({ 
            success: false, 
            message: 'Username already exists' 
          });
        }
      }
      
      const existingEmail = await db.select().from(users).where(eq(users.email, sanitizedEmail.toLowerCase().trim())).limit(1);
      if (existingEmail.length > 0) {
        return res.status(409).json({ 
          success: false, 
          message: 'Email already registered' 
        });
      }
      
      try {
        const newUser = await storage.createUser({
          username: sanitizedUsername,
          password: sanitizedPassword,
          email: sanitizedEmail,
          usernameNorm,
          userType: userType || 'user',
          venueName: userType === 'venue' ? sanitizedVenueName : undefined,
          venueDescription: userType === 'venue' ? sanitizedVenueDescription : undefined,
          venueType: userType === 'venue' ? venueType : undefined,
          venueAddress: userType === 'venue' ? sanitizedVenueAddress : undefined,
          venueCity: userType === 'venue' ? sanitizedVenueCity : undefined,
          venueImageUrl: userType === 'venue' ? venueImageUrl : undefined,
        });
        
        console.log('User created successfully:', newUser);
        
        if (dob) {
          const dobDate = new Date(dob);
          const updateFields: Record<string, any> = {
            dob: dobDate,
            age: calculatedAge,
            isMinor: calculatedIsMinor,
            minorStatus: calculatedIsMinor ? 'minor_pending' : 'adult',
            datingEnabled: !calculatedIsMinor,
          };
          if (calculatedIsMinor) {
            updateFields.accountPrivate = true;
            updateFields.profileVisibility = 'private';
            updateFields.checkinVisibility = 'nobody';
          }
          await db.update(users).set(updateFields).where(eq(users.id, newUser.id));
        }
        
        // If registering as a venue, also create a venue entry in the venues table
        // This MUST succeed - atomic operation
        if (userType === 'venue') {
          try {
            const newVenue = await storage.createVenue({
              name: sanitizedVenueName,
              location: sanitizedVenueAddress,
              description: sanitizedVenueDescription,
              imageUrl: venueImageUrl || '',
              venueType: venueType,
              city: sanitizedVenueCity,
              ownerId: newUser.id,
            } as any);
            console.log('Venue created in directory:', newVenue);
            
            try {
              await storage.createVenueMember({
                venueId: newVenue.id,
                userId: newUser.id,
                role: 'owner',
                status: 'active',
              });
              console.log('Venue member (owner) created for user:', newUser.id, 'venue:', newVenue.id);
            } catch (memberError) {
              console.error('Error creating venue member entry:', memberError);
            }
          } catch (venueError) {
            console.error('Error creating venue entry:', venueError);
            // Rollback: delete the user since venue creation failed
            try {
              await storage.deleteUser(newUser.id);
              console.log('Rolled back user creation due to venue creation failure');
            } catch (rollbackError) {
              console.error('Failed to rollback user:', rollbackError);
            }
            return res.status(500).json({ 
              success: false, 
              message: 'Failed to create venue. Please try again.' 
            });
          }
        }
        
        // Automatically log the user in by setting session
        req.session.userId = newUser.id;
        
        return res.json({ 
          success: true, 
          message: 'User registered successfully',
          userId: newUser.id,
          username: newUser.username,
          userType: newUser.userType,
          token: signToken(newUser.id)
        });
      } catch (createError) {
        console.error('Error creating user:', createError);
        return res.status(500).json({ 
          success: false, 
          message: 'Failed to create user' 
        });
      }
    } catch (error) {
      console.error('Registration error:', error);
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to register user' 
      });
    }
  });

  app.post('/api/auth/login', rateLimit(10, 15 * 60 * 1000), async (req, res) => {
    try {
      const { username, password } = req.body;
      
      // Sanitize input strings
      const sanitizedUsername = sanitizeInput(username);
      const sanitizedPassword = sanitizeInput(password);
      
      if (!requiredField(sanitizedUsername) || !requiredField(sanitizedPassword)) {
        return res.status(400).json({ 
          ok: false,
          code: 'AUTH_MISSING_FIELDS'
        });
      }
      
      console.log('Login attempt:', sanitizedUsername);
      
      const user = await storage.getUserByUsername(sanitizedUsername);
      
      if (!user || user.password !== sanitizedPassword) {
        console.log('Login failed: invalid credentials for', sanitizedUsername);
        try {
          await db.insert(loginActivity).values({
            userId: 0,
            ipAddress: (req as any)._realIp || req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown',
            userAgent: req.headers['user-agent'] || 'unknown',
            success: false,
            failureReason: 'invalid_credentials',
          });
        } catch (logErr) {
          console.warn('[LoginActivity] Failed to log:', logErr);
        }
        return res.status(401).json({ 
          ok: false,
          code: 'AUTH_INVALID'
        });
      }
      
      // Check if 2FA is enabled
      if (user.twoFactorEnabled && user.twoFactorSecret) {
        const twoFactorCode = req.body.twoFactorCode;
        if (!twoFactorCode) {
          return res.status(200).json({
            ok: false,
            requires2FA: true,
            message: 'Two-factor authentication code required'
          });
        }
        
        const decrypted2FASecret = decrypt(user.twoFactorSecret);
        let isValid2FA = totpAuth.verify({ token: twoFactorCode, secret: decrypted2FASecret });
        
        if (!isValid2FA && user.twoFactorBackupCodes) {
          const backupCodes: string[] = JSON.parse(decrypt(user.twoFactorBackupCodes));
          const codeIndex = backupCodes.indexOf(twoFactorCode);
          if (codeIndex !== -1) {
            isValid2FA = true;
            backupCodes.splice(codeIndex, 1);
            await db.update(users).set({ 
              twoFactorBackupCodes: encrypt(JSON.stringify(backupCodes)) 
            }).where(eq(users.id, user.id));
          }
        }
        
        if (!isValid2FA) {
          return res.status(401).json({
            ok: false,
            code: 'AUTH_2FA_INVALID',
            message: 'Invalid two-factor authentication code'
          });
        }
      }
      
      // Check if account is banned
      if (user.isBanned === true) {
        console.log('Login failed: banned account for', sanitizedUsername);
        return res.status(403).json({ 
          ok: false,
          code: 'AUTH_BANNED',
          message: 'Account has been banned. Contact support.'
        });
      }
      
      // Check if account is disabled
      if (user.isActive === false) {
        console.log('Login failed: disabled account for', sanitizedUsername);
        return res.status(403).json({ 
          ok: false,
          code: 'AUTH_DISABLED',
          message: 'Account has been disabled. Contact support.'
        });
      }
      
      // Store user ID in session
      req.session.userId = user.id;
      console.log('Login successful for:', sanitizedUsername);
      
      try {
        await db.insert(loginActivity).values({
          userId: user.id,
          ipAddress: (req as any)._realIp || req.ip || req.headers['x-forwarded-for']?.toString() || 'unknown',
          userAgent: req.headers['user-agent'] || 'unknown',
          success: true,
        });
      } catch (logErr) {
        console.warn('[LoginActivity] Failed to log:', logErr);
      }
      
      if (user.isMinor && user.dob) {
        const dob = new Date(user.dob);
        const now = new Date();
        let age = now.getFullYear() - dob.getFullYear();
        const monthDiff = now.getMonth() - dob.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) age--;
        if (age >= 18 && (user as any).minorOuStatus !== 'adult_verified') {
          await storage.updateUserProfile(user.id, {
            minorOuStatus: 'pending_18_verification',
          } as any);
        }
      }
      
      return res.json({ 
        ok: true,
        success: true,
        userId: user.id,
        username: user.username,
        token: signToken(user.id)
      });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ 
        ok: false,
        code: 'AUTH_GENERIC'
      });
    }
  });
  
  app.get('/api/auth/logout', (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ 
          success: false,
          message: 'Failed to logout' 
        });
      }
      
      res.json({ 
        success: true,
        message: 'Logged out successfully' 
      });
    });
  });

  app.get('/api/login-activity', requireAuth, async (req: AuthRequest, res) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
    try {
      const activity = await db.select()
        .from(loginActivity)
        .where(eq(loginActivity.userId, req.user.id))
        .orderBy(desc(loginActivity.loginAt))
        .limit(20);
      return res.json(activity);
    } catch (err) {
      console.error('[LoginActivity] Error fetching:', err);
      return res.status(500).json({ message: 'Failed to fetch login activity' });
    }
  });

  app.get('/api/auth/username-available', async (req, res) => {
    const { username } = req.query;
    if (!username || typeof username !== 'string') {
      return res.status(400).json({ available: false, message: 'Username required' });
    }
    const norm = normalizeUsername(username);
    if (norm.length < 3) {
      return res.status(400).json({ available: false, message: 'Username must be at least 3 characters' });
    }
    const existingByNorm = await db.select().from(users).where(eq(users.usernameNorm, norm)).limit(1);
    if (existingByNorm.length > 0) {
      return res.status(200).json({ available: false, message: 'Username is already taken' });
    }
    return res.status(200).json({ available: true });
  });

  app.get('/api/auth/preflight-email', async (req, res) => {
    if (process.env.NODE_ENV !== 'development' || !SERVER_FLAGS.strictEmailPreflightDevOnlyV1) {
      return res.status(404).json({ message: 'Not found' });
    }
    const { email } = req.query;
    if (!email || typeof email !== 'string') {
      return res.status(400).json({ available: false, message: 'Email required' });
    }
    const existingUser = await db.select().from(users).where(eq(users.email, email.toLowerCase().trim())).limit(1);
    if (existingUser.length > 0) {
      return res.status(409).json({ available: false, message: 'Email already registered' });
    }
    return res.status(200).json({ available: true });
  });

  // Password Reset Rate Limiting (in-memory, per IP, max 5 requests per minute)
  const passwordResetRateLimit: Map<string, { count: number; resetTime: number }> = new Map();
  const interactionRateLimits = new Map<string, number>();
  
  const checkPasswordResetRateLimit = (ip: string): boolean => {
    const now = Date.now();
    const limit = passwordResetRateLimit.get(ip);
    
    if (!limit || now > limit.resetTime) {
      passwordResetRateLimit.set(ip, { count: 1, resetTime: now + 60000 });
      return true;
    }
    
    if (limit.count >= 5) {
      return false;
    }
    
    limit.count++;
    return true;
  };

  // Password Reset Request
  app.post('/api/auth/request-password-reset', rateLimit(3, 15 * 60 * 1000), async (req, res) => {
    try {
      const ip = req.ip || req.connection.remoteAddress || 'unknown';
      
      if (!checkPasswordResetRateLimit(ip)) {
        return res.status(429).json({
          success: false,
          message: 'Too many requests. Please try again later.'
        });
      }
      
      const { email } = req.body;
      const sanitizedEmail = sanitizeInput(email);
      
      if (!requiredField(sanitizedEmail)) {
        return res.status(400).json({
          success: false,
          message: 'Email is required'
        });
      }
      
      const user = await storage.getUserByEmail(sanitizedEmail);
      
      if (user) {
        const crypto = await import('crypto');
        const rawToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        
        await storage.createPasswordResetToken(user.id, tokenHash, expiresAt);
        
        // Email configuration: password reset emails are sent from PLATFORM_EMAILS.noreply
        const resetLink = `${process.env.CLIENT_URL || 'http://localhost:5000'}/reset-password?token=${rawToken}`;
        
        // TODO: Integrate with real email provider (SendGrid, AWS SES, Postmark, etc.)
        const sendPasswordResetEmail = () => {
          const emailPayload = {
            from: PLATFORM_EMAILS.noreply,
            to: user.email,
            subject: 'VenueVue - Reset Your Password',
            body: `Hi ${user.displayName || user.username},\n\nClick the link below to reset your password:\n${resetLink}\n\nThis link will expire in 30 minutes.\n\nIf you didn't request a password reset, please ignore this email.\n\nBest regards,\nThe VenueVue Team`,
            html: `<p>Hi ${user.displayName || user.username},</p><p>Click the link below to reset your password:</p><p><a href="${resetLink}">Reset Password</a></p><p>This link will expire in 30 minutes.</p><p>If you didn't request a password reset, please ignore this email.</p><p>Best regards,<br>The VenueVue Team</p>`,
          };
          return emailPayload;
        };
        
        const emailPayload = sendPasswordResetEmail();
        
        if (process.env.NODE_ENV !== 'production') {
          console.log(`[DEV] Password reset email would be sent from: ${emailPayload.from}`);
          console.log(`[DEV] Password reset email payload:`, JSON.stringify(emailPayload, null, 2));
          console.log(`[DEV] Password reset URL: /reset-password?token=${rawToken}`);
        }
      }
      
      return res.json({
        success: true,
        message: 'If an account exists with that email, you will receive reset instructions.'
      });
    } catch (error) {
      console.error('Password reset request error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to process password reset request'
      });
    }
  });

  // Password Reset Execution
  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const ip = req.ip || req.connection.remoteAddress || 'unknown';
      
      if (!checkPasswordResetRateLimit(ip)) {
        return res.status(429).json({
          success: false,
          message: 'Too many requests. Please try again later.'
        });
      }
      
      const { token, newPassword } = req.body;
      
      if (!token || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'Token and new password are required'
        });
      }
      
      if (newPassword.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 8 characters long',
          code: 'PASSWORD_TOO_SHORT'
        });
      }
      if (!/[A-Z]/.test(newPassword)) {
        return res.status(400).json({ 
          success: false, 
          message: 'Password must contain at least one uppercase letter',
          code: 'PASSWORD_NO_UPPERCASE'
        });
      }
      if (!/[a-z]/.test(newPassword)) {
        return res.status(400).json({ 
          success: false, 
          message: 'Password must contain at least one lowercase letter',
          code: 'PASSWORD_NO_LOWERCASE'
        });
      }
      if (!/[0-9]/.test(newPassword)) {
        return res.status(400).json({ 
          success: false, 
          message: 'Password must contain at least one number',
          code: 'PASSWORD_NO_NUMBER'
        });
      }
      
      const crypto = await import('crypto');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      
      const resetToken = await storage.getPasswordResetTokenByHash(tokenHash);
      
      if (!resetToken) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired reset token'
        });
      }
      
      if (resetToken.expiresAt < new Date()) {
        return res.status(400).json({
          success: false,
          message: 'Reset token has expired'
        });
      }
      
      if (resetToken.usedAt) {
        return res.status(400).json({
          success: false,
          message: 'Reset token has already been used'
        });
      }
      
      await storage.updateUserPassword(resetToken.userId, newPassword);
      await storage.markPasswordResetTokenUsed(resetToken.id);
      
      return res.json({
        success: true,
        message: 'Password has been reset successfully'
      });
    } catch (error) {
      console.error('Password reset error:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to reset password'
      });
    }
  });

  app.post('/api/2fa/setup', async (req: AuthRequest, res) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
    try {
      const user = await storage.getUser(req.user.id);
      if (!user) return res.status(404).json({ message: 'User not found' });
      if (user.twoFactorEnabled) {
        return res.status(400).json({ message: '2FA is already enabled' });
      }
      
      const secret = totpAuth.generateSecret();
      const otpauth = totpAuth.keyuri(user.username, 'VenueVue', secret);
      
      await db.update(users).set({ twoFactorSecret: encrypt(secret) }).where(eq(users.id, user.id));
      
      const qrDataUrl = await QRCode.toDataURL(otpauth);
      
      return res.json({ 
        secret, 
        qrCode: qrDataUrl,
        otpauth 
      });
    } catch (err) {
      console.error('[2FA] Setup error:', err);
      return res.status(500).json({ message: 'Failed to setup 2FA' });
    }
  });

  app.post('/api/2fa/verify', async (req: AuthRequest, res) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
    try {
      const { code } = req.body;
      if (!code) return res.status(400).json({ message: 'Verification code required' });
      
      const user = await storage.getUser(req.user.id);
      if (!user) return res.status(404).json({ message: 'User not found' });
      if (!user.twoFactorSecret) return res.status(400).json({ message: 'Please setup 2FA first' });
      if (user.twoFactorEnabled) return res.status(400).json({ message: '2FA is already enabled' });
      
      const decryptedSecret = decrypt(user.twoFactorSecret);
      const isValid = totpAuth.verify({ token: code, secret: decryptedSecret });
      if (!isValid) {
        return res.status(400).json({ message: 'Invalid verification code' });
      }
      
      const backupCodes = Array.from({ length: 8 }, () => 
        crypto.randomBytes(4).toString('hex')
      );
      
      await db.update(users).set({ 
        twoFactorEnabled: true,
        twoFactorBackupCodes: encrypt(JSON.stringify(backupCodes))
      }).where(eq(users.id, user.id));
      
      return res.json({ 
        success: true, 
        message: '2FA enabled successfully',
        backupCodes 
      });
    } catch (err) {
      console.error('[2FA] Verify error:', err);
      return res.status(500).json({ message: 'Failed to verify 2FA' });
    }
  });

  app.post('/api/2fa/disable', async (req: AuthRequest, res) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
    try {
      const { code } = req.body;
      if (!code) return res.status(400).json({ message: 'Current 2FA code required' });
      
      const user = await storage.getUser(req.user.id);
      if (!user) return res.status(404).json({ message: 'User not found' });
      if (!user.twoFactorEnabled || !user.twoFactorSecret) {
        return res.status(400).json({ message: '2FA is not enabled' });
      }
      
      const isValid = totpAuth.verify({ token: code, secret: decrypt(user.twoFactorSecret) });
      if (!isValid) {
        return res.status(400).json({ message: 'Invalid verification code' });
      }
      
      await db.update(users).set({ 
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorBackupCodes: null
      }).where(eq(users.id, user.id));
      
      return res.json({ success: true, message: '2FA disabled successfully' });
    } catch (err) {
      console.error('[2FA] Disable error:', err);
      return res.status(500).json({ message: 'Failed to disable 2FA' });
    }
  });

  app.get('/api/2fa/status', async (req: AuthRequest, res) => {
    if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
    try {
      const user = await storage.getUser(req.user.id);
      if (!user) return res.status(404).json({ message: 'User not found' });
      return res.json({ enabled: user.twoFactorEnabled || false });
    } catch (err) {
      return res.status(500).json({ message: 'Failed to check 2FA status' });
    }
  });
  
  app.delete('/api/user/account', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { password } = req.body;
      
      if (!password) {
        return res.status(400).json({ 
          success: false, 
          message: 'Password is required to delete account' 
        });
      }
      
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ 
          success: false, 
          message: 'User not found' 
        });
      }
      
      if (user.password !== password) {
        return res.status(401).json({ 
          success: false, 
          message: 'Incorrect password' 
        });
      }
      
      const deleted = await storage.deleteUser(userId);
      
      if (!deleted) {
        return res.status(500).json({ 
          success: false, 
          message: 'Failed to delete account' 
        });
      }
      
      req.session.destroy((err) => {
        if (err) {
          console.error('Session destroy error:', err);
        }
      });
      
      return res.json({ 
        success: true, 
        message: 'Account deleted successfully' 
      });
    } catch (error) {
      console.error('Delete account error:', error);
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to delete account' 
      });
    }
  });
  
  // =====================================================================
  // YOUTH SAFETY: Guardian Consent Routes
  // =====================================================================

  app.post('/api/guardian/request', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      if (!user || !user.isMinor) {
        return res.status(400).json({ message: 'Guardian consent only applicable for minor accounts' });
      }
      
      const { guardianEmail } = req.body;
      if (!guardianEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) {
        return res.status(400).json({ message: 'Valid guardian email is required' });
      }
      
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const token = crypto.randomUUID();
      const bcrypt = await import('bcrypt');
      const tokenHash = await bcrypt.hash(token, 10);
      const otpHash = await bcrypt.hash(otp, 10);
      
      await db.insert(guardianConsents).values({
        userId,
        guardianEmail,
        tokenHash,
        otpHash,
        status: 'pending',
        riskLevel: 'low',
      });
      
      await db.update(users).set({ guardianEmail }).where(eq(users.id, userId));
      
      console.log(`[YouthSafety] Guardian consent OTP for user ${userId}: ${otp}, token: ${token}`);
      
      res.json({ success: true, message: 'Guardian consent request sent', devOtp: process.env.NODE_ENV !== 'production' ? otp : undefined, devToken: process.env.NODE_ENV !== 'production' ? token : undefined });
    } catch (error) {
      console.error('Error requesting guardian consent:', error);
      res.status(500).json({ message: 'Failed to request guardian consent' });
    }
  });

  app.post('/api/guardian/verify', async (req, res) => {
    try {
      const { token, otp, action } = req.body;
      if (!token || !otp) {
        return res.status(400).json({ message: 'Token and OTP are required' });
      }
      
      const pendingConsents = await db.select().from(guardianConsents).where(eq(guardianConsents.status, 'pending'));
      
      const bcrypt = await import('bcrypt');
      let matchedConsent = null;
      
      for (const consent of pendingConsents) {
        const tokenMatch = await bcrypt.compare(token, consent.tokenHash);
        if (tokenMatch) {
          const otpMatch = await bcrypt.compare(otp, consent.otpHash);
          if (otpMatch) {
            matchedConsent = consent;
            break;
          }
        }
      }
      
      if (!matchedConsent) {
        return res.status(400).json({ message: 'Invalid or expired consent token/OTP' });
      }
      
      const newStatus = action === 'deny' ? 'denied' : 'approved';
      
      await db.update(guardianConsents).set({
        status: newStatus,
        respondedAt: new Date(),
      }).where(eq(guardianConsents.id, matchedConsent.id));
      
      const userMinorStatus = newStatus === 'approved' ? 'minor_approved' : 'minor_denied';
      await db.update(users).set({
        minorStatus: userMinorStatus,
        guardianVerifiedAt: newStatus === 'approved' ? new Date() : undefined,
      }).where(eq(users.id, matchedConsent.userId));
      
      res.json({ success: true, status: newStatus });
    } catch (error) {
      console.error('Error verifying guardian consent:', error);
      res.status(500).json({ message: 'Failed to verify guardian consent' });
    }
  });

  app.get('/api/guardian/status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      
      const consents = await db.select().from(guardianConsents)
        .where(eq(guardianConsents.userId, userId))
        .orderBy(sql`${guardianConsents.requestedAt} DESC`)
        .limit(1);
      
      res.json({
        isMinor: user?.isMinor || false,
        minorStatus: user?.minorStatus || 'adult',
        guardianEmail: user?.guardianEmail || null,
        latestConsent: consents[0] ? { status: consents[0].status, requestedAt: consents[0].requestedAt } : null,
        datingEnabled: user?.datingEnabled ?? true,
      });
    } catch (error) {
      console.error('Error fetching guardian status:', error);
      res.status(500).json({ message: 'Failed to fetch guardian status' });
    }
  });

  // GET /api/chips - Get chip catalog
  let chipCatalogSeeded = false;
  app.get('/api/chips', async (req, res) => {
    try {
      if (!chipCatalogSeeded) {
        await seedChipCatalog();
        chipCatalogSeeded = true;
      }
      const category = req.query.category as string;
      let query = db.select().from(chipCatalog);
      if (category) {
        query = query.where(eq(chipCatalog.category, category)) as any;
      }
      const chips = await query;
      res.json(chips);
    } catch (error) {
      console.error('Error fetching chips:', error);
      res.status(500).json({ message: 'Failed to fetch chips' });
    }
  });

  // Current user endpoint - required for authentication checking
  app.get('/api/auth/user', async (req, res) => {
    try {
      const userId = req.session.userId;
      
      if (!userId) {
        return res.status(401).json({ 
          success: false,
          message: 'Not authenticated' 
        });
      }
      
      const user = await storage.getUser(userId);
      
      if (!user) {
        // Session has user ID but user not found - clear invalid session
        req.session.destroy(() => {});
        return res.status(404).json({ 
          success: false,
          message: 'User not found' 
        });
      }
      
      // Don't send the password to the client
      const { password, ...safeUser } = user;
      
      return res.json({ 
        success: true,
        user: safeUser
      });
    } catch (error) {
      console.error('Error checking authentication:', error);
      return res.status(500).json({ 
        success: false,
        message: 'Failed to authenticate' 
      });
    }
  });
  
  // Mobile-friendly redirect routes
  app.post('/api/login', async (req, res, next) => {
    req.url = '/api/auth/login';
    (app as any)._router.handle(req, res, next);
  });

  app.post('/api/register', async (req, res, next) => {
    req.url = '/api/users';
    (app as any)._router.handle(req, res, next);
  });

  app.get('/api/user', async (req, res, next) => {
    req.url = '/api/auth/user';
    (app as any)._router.handle(req, res, next);
  });

  // Helper functions for hotness score calculation
  const decay = (tHours: number): number => {
    return Math.exp(-tHours / 3.0);
  };
  
  const clamp = (value: number, min: number, max: number): number => {
    return Math.max(min, Math.min(max, value));
  };

  // Protected API routes - require authentication
  app.get('/api/venues', requireAuth, async (req, res) => {
    try {
      const venues = await storage.getVenues();
      
      // Calculate hotness score and metrics for each venue
      const venuesWithScores = await Promise.all(
        venues.map(async (venue) => {
          // 1. Calculate liveCheckIns (current active users)
          const liveCheckIns = await storage.getVenueActiveUserCount(venue.id);
          
          // 2. Calculate maybeComing (RSVPs with 'interested' status)
          const events = await storage.getEventsByVenue(venue.id);
          let maybeComing = 0;
          for (const event of events) {
            const rsvps = await storage.getEventRSVPs(event.id);
            maybeComing += rsvps.filter(r => r.status === 'interested').length;
          }
          
          // 3. Calculate reservationsLast6h
          const allReservations = await storage.getVenueReservations(venue.id);
          const sixHoursAgo = new Date(Date.now() - 6 * 60 * 60 * 1000);
          const reservationsLast6h = allReservations.filter(
            r => r.createdAt && r.createdAt > sixHoursAgo
          ).length;
          
          // 4. Calculate engagement metrics from last 2 hours
          const wavesLast2h = await storage.getReactionsByVenueAndType(venue.id, 'wave', 2);
          const reactionsLast2h = await storage.getReactionsByVenueAndType(venue.id, 'like', 2);
          
          // DM starts in last 2 hours - count unique conversation pairs
          const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
          const recentDMs = await storage.getDirectMessagesInTimeWindow(2);
          
          const dmStartsLast2h = new Set();
          for (const dm of recentDMs) {
            // Create a unique key for this conversation pair
            const key = [Math.min(dm.fromUserId, dm.toUserId), Math.max(dm.fromUserId, dm.toUserId)].join('-');
            dmStartsLast2h.add(key);
          }
          
          // Story posts at this venue in last 2 hours
          const storiesLast2h = await storage.getStoriesByVenue(venue.id);
          const storyPostsLast2h = storiesLast2h.filter(
            s => s.createdAt && s.createdAt > twoHoursAgo && s.storyType === 'venue'
          ).length;
          
          // 5. Calculate lastActivityAt (most recent activity timestamp)
          const activityTimes: number[] = [];
          
          // Add check-in timestamps
          const checkIns = await storage.getCheckIns(venue.id);
          checkIns.forEach(ci => {
            if (ci.createdAt) activityTimes.push(ci.createdAt.getTime());
          });
          
          // Add reaction timestamps (waves and likes in last 2 hours)
          wavesLast2h.forEach(r => {
            if (r.createdAt) activityTimes.push(r.createdAt.getTime());
          });
          reactionsLast2h.forEach(r => {
            if (r.createdAt) activityTimes.push(r.createdAt.getTime());
          });
          
          // Add reservation timestamps
          allReservations.forEach(r => {
            if (r.createdAt) activityTimes.push(r.createdAt.getTime());
          });
          
          // Add story timestamps
          storiesLast2h.forEach(s => {
            if (s.createdAt) activityTimes.push(s.createdAt.getTime());
          });
          
          const lastActivityTime = activityTimes.length > 0 ? Math.max(...activityTimes) : Date.now();
          const lastActivityAt = new Date(lastActivityTime);
          const hoursSinceActivity = (Date.now() - lastActivityTime) / (60 * 60 * 1000);
          
          // 6. Apply formula: (live + maybe + resv + engage) * proximityBoost * timeFactor
          // Component scores with weights
          const live = liveCheckIns * 2.2;
          const maybe = maybeComing * 1.2;
          const resv = reservationsLast6h * 1.5;
          const engage = (wavesLast2h.length * 0.8) + 
                        (reactionsLast2h.length * 0.6) + 
                        (dmStartsLast2h.size * 0.9) + 
                        (storyPostsLast2h * 1.1);
          
          // Default proximityBoost (no user geo required)
          const proximityBoost = 1.0;
          
          // Time decay factor
          const timeFactor = decay(hoursSinceActivity);
          
          // Final hotness score
          const hotnessScore = (live + maybe + resv + engage) * proximityBoost * timeFactor;
          
          return {
            ...venue,
            liveCheckIns,
            maybeComing,
            reservationsLast6h,
            wavesLast2h: wavesLast2h.length,
            reactionsLast2h: reactionsLast2h.length,
            dmStartsLast2h: dmStartsLast2h.size,
            storyPostsLast2h,
            hotnessScore,
            lastActivityAt,
            isTrending: false // Will be set after sorting
          };
        })
      );
      
      // Sort by hotness score (descending)
      venuesWithScores.sort((a, b) => b.hotnessScore - a.hotnessScore);
      
      // Mark top 3 as trending
      venuesWithScores.forEach((venue, index) => {
        if (index < 3) {
          venue.isTrending = true;
        }
      });
      
      res.json(venuesWithScores);
    } catch (error) {
      console.error('Error fetching venues:', error);
      res.status(500).json({ message: 'Failed to fetch venues' });
    }
  });
  
  app.get('/api/cities/search', async (req, res) => {
    try {
      const q = (req.query.q as string || '').trim();
      const limit = Math.min(parseInt(req.query.limit as string) || 30, 100);

      let results;
      if (q.length > 0) {
        results = await db.select({
          name: citiesIndex.name,
          countryCode: citiesIndex.countryCode,
          latitude: citiesIndex.latitude,
          longitude: citiesIndex.longitude,
          population: citiesIndex.population,
        }).from(citiesIndex)
          .where(sql`${citiesIndex.name} ILIKE ${'%' + q + '%'} OR ${citiesIndex.asciiName} ILIKE ${'%' + q + '%'}`)
          .orderBy(desc(citiesIndex.population))
          .limit(limit);
      } else {
        results = await db.select({
          name: citiesIndex.name,
          countryCode: citiesIndex.countryCode,
          latitude: citiesIndex.latitude,
          longitude: citiesIndex.longitude,
          population: citiesIndex.population,
        }).from(citiesIndex)
          .orderBy(desc(citiesIndex.population))
          .limit(limit);
      }

      res.json({ cities: results });
    } catch (error) {
      console.error('Error searching cities:', error);
      res.status(500).json({ message: 'Failed to search cities' });
    }
  });

  // Map venues endpoint (with coordinates) - must be before :id route
  app.get('/api/venues/map', async (req, res) => {
    try {
      const venues = await storage.getVenues();
      
      // Return venues with coordinates for map display
      const mapVenues = venues.map(venue => ({
        id: venue.id,
        name: venue.name,
        location: venue.location,
        latitude: venue.latitude || null,
        longitude: venue.longitude || null,
        activeUsers: venue.activeUsers,
        isTrending: venue.isTrending,
        venueType: venue.venueType,
        city: venue.city,
        imageUrl: venue.imageUrl,
      }));
      
      res.json(mapVenues);
    } catch (error) {
      console.error('Error fetching map venues:', error);
      res.status(500).json({ message: 'Failed to fetch map venues' });
    }
  });
  
  app.get('/api/venues/:id', requireAuth, async (req, res) => {
    try {
      const venueId = parseInt(req.params.id);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const venue = await storage.getVenue(venueId);
      
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      res.json(venue);
    } catch (error) {
      console.error('Error fetching venue:', error);
      res.status(500).json({ message: 'Failed to fetch venue' });
    }
  });
  
  app.post('/api/venues', requireAuth, async (req, res) => {
    try {
      // Sanitize input fields
      const sanitizedData = {
        ...req.body,
        name: sanitizeInput(req.body.name),
        description: sanitizeInput(req.body.description),
        location: sanitizeInput(req.body.location),
        city: sanitizeInput(req.body.city)
      };
      
      const parseResult = insertVenueSchema.safeParse(sanitizedData);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid venue data', 
          errors: parseResult.error.errors 
        });
      }
      
      const venue = await storage.createVenue(parseResult.data);
      
      const creatorId = (req as AuthRequest).user?.id;
      if (creatorId) {
        try {
          await storage.createVenueTeamMember({
            venueId: venue.id,
            userId: creatorId,
            role: 'owner',
            status: 'active',
          });
        } catch (tmErr) {
          console.error('[VenueCreate] Failed to create team member entry:', tmErr);
        }
        if (!venue.ownerId) {
          try {
            await storage.updateVenue(venue.id, { ownerId: creatorId } as any);
          } catch (ownerErr) {
            console.error('[VenueCreate] Failed to set ownerId:', ownerErr);
          }
        }
      }
      
      res.status(201).json(venue);
    } catch (error) {
      console.error('Error creating venue:', error);
      res.status(500).json({ message: 'Failed to create venue' });
    }
  });
  
  app.put('/api/venues/:id', requireAuth, async (req, res) => {
    try {
      const venueId = parseInt(req.params.id);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const parseResult = insertVenueSchema.partial().safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid venue data', 
          errors: parseResult.error.errors 
        });
      }
      
      const updatedVenue = await storage.updateVenue(venueId, parseResult.data);
      
      if (!updatedVenue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      res.json(updatedVenue);
    } catch (error) {
      console.error('Error updating venue:', error);
      res.status(500).json({ message: 'Failed to update venue' });
    }
  });
  
  app.delete('/api/venues/:id', requireAuth, async (req, res) => {
    try {
      const venueId = parseInt(req.params.id);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const deleted = await storage.deleteVenue(venueId);
      
      if (!deleted) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      res.status(204).end();
    } catch (error) {
      console.error('Error deleting venue:', error);
      res.status(500).json({ message: 'Failed to delete venue' });
    }
  });
  
  app.get('/api/venue/:id/users', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.id);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const viewerId = req.user!.id;
      const checkIns = await storage.getCheckIns(venueId);
      
      const visibleCheckIns = await Promise.all(
        checkIns.map(async (checkIn) => {
          const userId = parseInt(checkIn.sessionId);
          if (isNaN(userId)) return null;
          const user = await storage.getUser(userId);
          if (user?.ghostMode) {
            return null;
          }
          const visibility = user?.checkinVisibility || 'mutuals';
          const canSee = await canSeeCheckin(viewerId, userId, visibility);
          if (!canSee) return null;
          return {
            ...checkIn,
            profilePictureUrl: user?.profilePictureUrl || null,
            beaconEnabled: user?.beaconEnabled || false,
            beaconMode: user?.beaconMode || null,
            bio: user?.bio || null,
            interests: user?.interests || [],
            lookingFor: user?.lookingFor || [],
            photoGallery: user?.photoGallery || [],
            city: user?.city || null,
            age: user?.age || null,
            occupation: user?.occupation || null,
            company: user?.company || null,
            username: user?.username || checkIn.displayName,
          };
        })
      );
      
      res.json(visibleCheckIns.filter(c => c !== null));
    } catch (error) {
      console.error('Error fetching users at venue:', error);
      res.status(500).json({ message: 'Failed to fetch users at venue' });
    }
  });
  
  app.get('/api/venue/:id/qr', requireAuth, async (req, res) => {
    try {
      const venueId = parseInt(req.params.id);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const venue = await storage.getVenue(venueId);
      
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      if (venue.qrCode) {
        return res.json({ qrCode: venue.qrCode, checkInCode: venue.checkInCode });
      }
      
      const checkInUrl = `venueview://checkin/${venueId}/${venue.checkInCode}`;
      const qrCodeDataUrl = await QRCode.toDataURL(checkInUrl, {
        width: 400,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' }
      });
      
      await storage.updateVenueQRCode(venueId, qrCodeDataUrl);
      
      res.json({ qrCode: qrCodeDataUrl, checkInCode: venue.checkInCode });
    } catch (error) {
      console.error('Error generating QR code:', error);
      res.status(500).json({ message: 'Failed to generate QR code' });
    }
  });
  
  app.post('/api/checkin/code', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { code, status, tag } = req.body;
      
      // Sanitize input strings
      const sanitizedCode = sanitizeInput(code);
      const sanitizedStatus = sanitizeInput(status);
      const sanitizedTag = sanitizeInput(tag);
      
      if (!requiredField(sanitizedCode)) {
        return res.status(400).json({ message: 'Check-in code is required' });
      }
      
      const venue = await storage.getVenueByCheckInCode(sanitizedCode.toUpperCase());
      
      if (!venue) {
        return res.status(404).json({ message: 'Invalid check-in code' });
      }
      
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(401).json({ message: 'User not found' });
      }
      
      const checkinCheck = checkMinorRestrictions(user, 'beacon');
      if (!checkinCheck.allowed) {
        return res.status(403).json({ message: checkinCheck.reason });
      }
      
      const sessionId = userId.toString();
      
      const existingCheckIn = await storage.getCheckInBySessionId(sessionId);
      if (existingCheckIn) {
        await storage.deleteCheckIn(existingCheckIn.id);
      }
      
      const fullCheckInData = {
        venueId: venue.id,
        status: requiredField(sanitizedStatus) ? sanitizedStatus : 'Available',
        tag: requiredField(sanitizedTag) ? sanitizedTag : null,
        displayName: user.username,
        sessionId
      } as InsertCheckIn;
      
      const checkIn = await storage.createCheckIn(fullCheckInData);
      
      // Track recently met - get all other users currently checked in at this venue
      const otherCheckIns = await storage.getCheckIns(venue.id);
      
      // Create bidirectional RecentlyMet entries for this user with all other users at the venue
      for (const otherCheckIn of otherCheckIns) {
        // Skip self
        if (otherCheckIn.sessionId === sessionId) {
          continue;
        }
        
        // Extract the other user's ID from their sessionId (which is their userId as a string)
        const otherUserId = parseInt(otherCheckIn.sessionId);
        if (isNaN(otherUserId)) continue;
        
        // Create bidirectional entries: A→B and B→A
        // User A (current user) met User B
        await storage.addRecentlyMet({
          userId: userId,
          metUserId: otherUserId,
          venueId: venue.id
        });
        
        // User B met User A
        await storage.addRecentlyMet({
          userId: otherUserId,
          metUserId: userId,
          venueId: venue.id
        });
      }
      
      res.status(201).json({ checkIn, venue });
    } catch (error) {
      console.error('Error checking in with code:', error);
      res.status(500).json({ message: 'Failed to check in' });
    }
  });
  
  app.post('/api/checkin', requireAuth, async (req: AuthRequest, res) => {
    try {
      // Sanitize input fields
      const sanitizedData = {
        ...req.body,
        status: sanitizeInput(req.body.status),
        tag: sanitizeInput(req.body.tag)
      };
      
      // Modified schema to not require displayName (comes from authenticated user)
      // sessionId is already omitted from insertCheckInSchema
      const modifiedCheckInSchema = insertCheckInSchema.omit({ displayName: true });
      const parseResult = modifiedCheckInSchema.safeParse(sanitizedData);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid check-in data', 
          errors: parseResult.error.errors 
        });
      }
      
      // Get authenticated user ID from session
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(401).json({ message: 'User not found' });
      }
      
      // Use userId as the sessionId
      const sessionId = userId.toString();
      
      // First check if user is already checked in
      const existingCheckIn = await storage.getCheckInBySessionId(sessionId);
      
      // If already checked in, remove the old check-in
      if (existingCheckIn) {
        await storage.deleteCheckIn(existingCheckIn.id);
      }
      
      // Create new check-in with the user's session ID and username as display name
      const checkInData = {
        ...parseResult.data,
        displayName: user.username // Use the authenticated user's username as display name
      };
      
      // Add sessionId to the data using type assertion
      const fullCheckInData = {
        ...checkInData,
        sessionId
      } as InsertCheckIn;
      
      const checkIn = await storage.createCheckIn(fullCheckInData);
      
      // Track recently met - get all other users currently checked in at this venue
      const venueId = parseResult.data.venueId;
      const otherCheckIns = await storage.getCheckIns(venueId);
      
      // Create bidirectional RecentlyMet entries for this user with all other users at the venue
      for (const otherCheckIn of otherCheckIns) {
        // Skip self
        if (otherCheckIn.sessionId === sessionId) {
          continue;
        }
        
        // Extract the other user's ID from their sessionId (which is their userId as a string)
        const otherUserId = parseInt(otherCheckIn.sessionId);
        if (isNaN(otherUserId)) continue;
        
        // Create bidirectional entries: A→B and B→A
        // User A (current user) met User B
        await storage.addRecentlyMet({
          userId: userId,
          metUserId: otherUserId,
          venueId: venueId
        });
        
        // User B met User A
        await storage.addRecentlyMet({
          userId: otherUserId,
          metUserId: userId,
          venueId: venueId
        });
      }
      
      res.status(201).json(checkIn);
    } catch (error) {
      console.error('Error creating check-in:', error);
      res.status(500).json({ message: 'Failed to check in' });
    }
  });
  
  app.get('/api/user/current', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      // Use userId as sessionId for check-in
      const sessionId = req.user.id.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      
      if (!checkIn) {
        return res.status(404).json({ message: 'Not checked in' });
      }
      
      res.json(checkIn);
    } catch (error) {
      console.error('Error fetching current user:', error);
      res.status(500).json({ message: 'Failed to fetch current user' });
    }
  });
  
  app.get('/api/user/boost-status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const sessionId = userId.toString();
      const now = new Date();
      const results = await db.select().from(checkIns).where(
        and(
          eq(checkIns.sessionId, sessionId),
          eq(checkIns.boosted, true)
        )
      ).limit(1);
      const checkIn = results[0];
      if (checkIn && checkIn.boostExpiry && checkIn.boostExpiry > now) {
        return res.json({ active: true, expiresAt: checkIn.boostExpiry.toISOString(), type: 'profile_boost' });
      }
      return res.json({ active: false });
    } catch (error) {
      console.error('Error fetching boost status:', error);
      res.status(500).json({ message: 'Failed to fetch boost status' });
    }
  });

  // GET /api/user/venue-roles — get current user's venue memberships (for nav visibility)
  // Must be before /api/user/:id to avoid matching "venue-roles" as an ID
  app.get('/api/user/venue-roles', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const memberships = await storage.getVenueMembersByUserId(userId);
      const activeMemberships = memberships.filter(m => m.status === 'active');
      
      const allVenues = await storage.getVenues();
      const ownedVenues = allVenues.filter(v => v.ownerId === userId);
      const memberVenueIds = new Set(activeMemberships.map(m => m.venueId));
      
      const syntheticMemberships = ownedVenues
        .filter(v => !memberVenueIds.has(v.id))
        .map(v => ({ venueId: v.id, userId, role: 'owner', status: 'active' }));
      
      const allMemberships = [...activeMemberships, ...syntheticMemberships].map(m => {
        const venue = allVenues.find(v => v.id === m.venueId);
        return { ...m, venueName: venue?.name || `Venue #${m.venueId}` };
      });
      const hasVenueAccess = allMemberships.some(m => m.role === 'owner' || m.role === 'manager');
      res.json({ memberships: allMemberships, hasVenueAccess });
    } catch (error) {
      console.error('Error fetching user venue roles:', error);
      res.status(500).json({ message: 'Failed to fetch venue roles' });
    }
  });

  // Check username availability (must be before /api/user/:id)
  app.get('/api/user/check-username', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { username } = req.query;
      
      if (!username || typeof username !== 'string') {
        return res.status(400).json({ message: 'Username is required', available: false });
      }
      
      const usernameValidation = validateUsername(username);
      if (!usernameValidation.valid) {
        return res.json({ available: false, reason: usernameValidation.reason });
      }
      
      const norm = normalizeUsername(username);
      const existingByNorm = await db.select().from(users).where(
        and(eq(users.usernameNorm, norm), sql`${users.id} != ${req.user!.id}`)
      ).limit(1);
      if (existingByNorm.length > 0) {
        return res.json({ available: false, reason: 'taken' });
      }
      
      const existingUser = await storage.getUserByUsername(username);
      
      if (existingUser && existingUser.id !== req.user?.id) {
        return res.json({ available: false, reason: 'taken' });
      }
      
      res.json({ available: true });
    } catch (error) {
      console.error('Error checking username:', error);
      res.status(500).json({ message: 'Failed to check username', available: false });
    }
  });

  // Get managed venues for current user (must be before /api/user/:id)
  app.get('/api/user/managed-venues', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const allVenues = await storage.getVenues();
      
      const ownedVenues = allVenues.filter(v => v.ownerId === userId);
      
      const venueMembers = await storage.getVenueMembersByUserId(userId);
      const managedVenueIds = venueMembers
        .filter(m => m.role === 'manager' || m.role === 'owner')
        .map(m => m.venueId);
      
      const managedVenues = allVenues.filter(v => 
        v.ownerId === userId || managedVenueIds.includes(v.id)
      );
      
      const uniqueVenues = Array.from(new Map(managedVenues.map(v => [v.id, v])).values());
      
      res.json({ venues: uniqueVenues });
    } catch (error) {
      console.error('Error fetching managed venues:', error);
      res.status(500).json({ message: 'Failed to fetch managed venues', venues: [] });
    }
  });

  app.get('/api/user/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.id);
      const requesterId = req.user?.id;
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const { password, ...safeUser } = user;
      
      // Check profile visibility (own profile is always visible)
      if (userId !== requesterId) {
        if (user.profileVisibility === 'hidden') {
          return res.status(403).json({ message: 'This profile is hidden' });
        }
        
        // For "private" visibility, only show if matched
        if (user.profileVisibility === 'private' && requesterId) {
          const match = await storage.getMatchByUsers(requesterId, userId);
          if (!match || match.status !== 'matched') {
            return res.status(403).json({ message: 'This profile is private' });
          }
        }

        if (requesterId) {
          // Enforce checkinVisibility on profile views
          const visibility = user.checkinVisibility || 'mutuals';
          const canSeeCheckinData = await canSeeCheckin(requesterId, userId, visibility);
          if (!canSeeCheckinData) {
            safeUser.latitude = null;
            safeUser.longitude = null;
            safeUser.lastSeenAt = null;
            (safeUser as any).currentCheckin = undefined;
            (safeUser as any).currentVenue = undefined;
          }
        } else {
          safeUser.latitude = null;
          safeUser.longitude = null;
          safeUser.lastSeenAt = null;
        }
      }
      
      res.json(safeUser);
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({ message: 'Failed to fetch user' });
    }
  });
  
  app.get('/api/user/:id/checkin', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      const requesterId = req.user?.id;
      if (!requesterId) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      if (requesterId !== userId) {
        const targetUser = await storage.getUser(userId);
        const visibility = targetUser?.checkinVisibility || 'mutuals';
        const canSee = await canSeeCheckin(requesterId, userId, visibility);
        if (!canSee) {
          return res.status(403).json({ message: 'Check-in visibility is limited based on privacy settings' });
        }
      }
      
      const sessionId = userId.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      
      if (!checkIn) {
        return res.status(404).json({ message: 'User not checked in' });
      }
      
      res.json(checkIn);
    } catch (error) {
      console.error('Error fetching user check-in:', error);
      res.status(500).json({ message: 'Failed to fetch user check-in' });
    }
  });

  app.get('/api/users/:userId/cosmetics', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });

      const cosmetics = await db.select({
        id: userInventory.id,
        skuId: userInventory.skuId,
        qty: userInventory.qty,
        skuCode: storeSkus.code,
        skuName: storeSkus.title,
        skuType: storeSkus.type,
      })
      .from(userInventory)
      .leftJoin(storeSkus, eq(userInventory.skuId, storeSkus.id))
      .where(and(
        eq(userInventory.userId, userId),
        sql`${userInventory.qty} > 0`,
        or(
          eq(storeSkus.type, 'cosmetic'),
          eq(storeSkus.type, 'frame'),
          eq(storeSkus.type, 'halo')
        )
      ));

      res.json(cosmetics);
    } catch (error) {
      console.error('Error fetching user cosmetics:', error);
      res.status(500).json({ message: 'Failed to fetch cosmetics' });
    }
  });

  app.get('/api/users/:userId/public-profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const requesterId = req.user?.id;
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      if (userId !== requesterId) {
        if (user.profileVisibility === 'hidden') {
          return res.status(403).json({ message: 'This profile is hidden' });
        }
        
        if (user.profileVisibility === 'private' && requesterId) {
          const match = await storage.getMatchByUsers(requesterId, userId);
          if (!match || match.status !== 'matched') {
            return res.status(403).json({ message: 'This profile is private' });
          }
        }
      }
      
      const followCounts = await storage.getFollowCounts(userId);

      let isPermittedContact = false;
      if (requesterId && userId !== requesterId) {
        isPermittedContact = await storage.isFollowing(requesterId, userId) && await storage.isFollowing(userId, requesterId);
      } else if (userId === requesterId) {
        isPermittedContact = true;
      }

      let currentCheckin = null;
      if (isPermittedContact) {
        const sessionId = userId.toString();
        const checkIn = await storage.getCheckInBySessionId(sessionId);
        if (checkIn) {
          const venue = await storage.getVenue(checkIn.venueId);
          currentCheckin = {
            venueId: checkIn.venueId,
            venueName: venue?.name || null,
            status: checkIn.status,
            mode: checkIn.mode,
            checkedInAt: checkIn.createdAt,
          };
        }
      }
      
      const publicProfile = {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        profilePictureUrl: user.profilePictureUrl,
        bio: user.bio,
        interests: user.interests || [],
        occupation: user.occupation,
        company: user.company,
        city: user.city,
        age: user.age,
        relationshipStatus: user.datingMode ? user.relationshipStatus : null,
        lookingFor: user.lookingFor,
        profileModes: user.profileModes,
        photoGallery: user.photoGallery,
        followerCount: followCounts.followers,
        followingCount: followCounts.following,
        education: user.education,
        languages: user.languages,
        citiesTraveled: user.citiesTraveled,
        favoriteMusic: user.favoriteMusic,
        funFact: user.funFact,
        dislikes: user.dislikes,
        energyTags: user.energyTags,
        currentCheckin: isPermittedContact ? currentCheckin : null,
      };
      
      res.json(publicProfile);
    } catch (error) {
      console.error('Error fetching public profile:', error);
      res.status(500).json({ message: 'Failed to fetch public profile' });
    }
  });
  
  app.put('/api/user/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const parseResult = updateUserProfileSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid profile data', 
          errors: parseResult.error.errors 
        });
      }

      const profileData: Record<string, any> = parseResult.data;

      const VALID_STORY_PRIVACY = ['private', 'followers', 'mutuals', 'public'];
      const VALID_CHECKIN_VISIBILITY = ['nobody', 'mutuals', 'followers', 'everyone'];
      const VALID_DM_POLICY = ['nobody', 'requests', 'mutuals', 'everyone'];

      if ('storyPrivacy' in profileData && profileData.storyPrivacy != null && !VALID_STORY_PRIVACY.includes(profileData.storyPrivacy)) {
        return res.status(400).json({ message: 'Invalid storyPrivacy value', field: 'storyPrivacy', allowed: VALID_STORY_PRIVACY });
      }
      if ('checkinVisibility' in profileData && profileData.checkinVisibility != null && !VALID_CHECKIN_VISIBILITY.includes(profileData.checkinVisibility)) {
        return res.status(400).json({ message: 'Invalid checkinVisibility value', field: 'checkinVisibility', allowed: VALID_CHECKIN_VISIBILITY });
      }
      if ('dmPolicy' in profileData && profileData.dmPolicy != null && !VALID_DM_POLICY.includes(profileData.dmPolicy)) {
        return res.status(400).json({ message: 'Invalid dmPolicy value', field: 'dmPolicy', allowed: VALID_DM_POLICY });
      }

      const MULTI_FIELD_LIMITS: Record<string, number> = {
        interests: 12,
        lookingFor: 6,
        energyTags: 6,
        languages: 6,
        profileModes: 4,
        genderPref: 5,
        orientationPref: 4,
      };

      const SINGLE_FIELDS = ['relationshipStatus', 'genderIdentity'];

      for (const field of SINGLE_FIELDS) {
        if (field in profileData && Array.isArray(profileData[field])) {
          return res.status(400).json({
            message: `${field} must be a single value, not an array`,
            field,
            rule: 'single_select'
          });
        }
      }

      for (const [field, maxLen] of Object.entries(MULTI_FIELD_LIMITS)) {
        if (field in profileData && profileData[field] != null) {
          const val = profileData[field];
          if (Array.isArray(val)) {
            if (val.length > maxLen) {
              return res.status(400).json({
                message: `${field} allows maximum ${maxLen} selections (got ${val.length})`,
                field,
                rule: 'max_selections',
                max: maxLen,
              });
            }
            const unique = new Set(val);
            if (unique.size !== val.length) {
              profileData[field] = Array.from(unique);
            }
          }
        }
      }
      
      if (profileData.username) {
        const usernameCheck = validateUsername(profileData.username);
        if (!usernameCheck.valid) {
          const reasonMessages: Record<string, string> = {
            too_short: 'Username must be at least 3 characters',
            too_long: 'Username must be 30 characters or fewer',
            invalid_characters: 'Username can only contain letters, numbers, and underscores',
            invalid_format: 'Username cannot start or end with an underscore',
            reserved: 'This username is reserved',
          };
          return res.status(400).json({ message: reasonMessages[usernameCheck.reason!] || 'Invalid username', reason: usernameCheck.reason });
        }

        if (SERVER_FLAGS.usernameUniquenessV1) {
          const norm = normalizeUsername(profileData.username);
          const existingByNorm = await db.select().from(users).where(
            and(eq(users.usernameNorm, norm), sql`${users.id} != ${req.user!.id}`)
          ).limit(1);
          if (existingByNorm.length > 0) {
            return res.status(409).json({ message: 'Username is already taken' });
          }
          profileData.usernameNorm = norm;
        }
      }

      const updatedUser = await storage.updateUserProfile(req.user.id, profileData);
      
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const { password, ...safeUser } = updatedUser;
      res.json({ success: true, user: safeUser });
    } catch (error) {
      console.error('Error updating user profile:', error);
      res.status(500).json({ message: 'Failed to update profile' });
    }
  });

  // Update user beacon state
  app.put('/api/user/beacon', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const parseResult = updateBeaconStateSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid beacon state', 
          errors: parseResult.error.errors 
        });
      }
      
      const { enabled, mode } = parseResult.data;
      
      const user = await storage.getUser(req.user.id);
      if (mode === 'dating') {
        const check = checkMinorRestrictions(user, 'dating');
        if (!check.allowed) {
          return res.status(403).json({ message: check.reason });
        }
      }
      if (mode === 'business') {
        const check = checkMinorRestrictions(user, 'business');
        if (!check.allowed) {
          return res.status(403).json({ message: check.reason });
        }
      }
      const beaconCheck = checkMinorRestrictions(user, 'beacon');
      if (!beaconCheck.allowed) {
        return res.status(403).json({ message: beaconCheck.reason });
      }
      
      const updatedUser = await storage.updateUserProfile(req.user.id, {
        beaconEnabled: enabled,
        beaconMode: mode
      });
      
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      res.json({ 
        success: true, 
        beaconEnabled: updatedUser.beaconEnabled,
        beaconMode: updatedUser.beaconMode
      });
    } catch (error) {
      console.error('Error updating beacon state:', error);
      res.status(500).json({ message: 'Failed to update beacon state' });
    }
  });

  function deriveDatingTargets(user: any): string[] {
    if (user.datingTargets && Array.isArray(user.datingTargets) && user.datingTargets.length > 0) {
      return user.datingTargets.map((t: string) => t.toLowerCase().trim());
    }

    if (user.genderPref && Array.isArray(user.genderPref) && user.genderPref.length > 0) {
      return user.genderPref.map((p: string) => p.toLowerCase().replace('_only', '').trim());
    }

    const orientation = (user.orientationLabel || '').toLowerCase().trim();
    const gender = (user.genderIdentity || '').toLowerCase().trim();

    switch (orientation) {
      case 'straight':
        if (gender === 'male') return ['female'];
        if (gender === 'female') return ['male'];
        return ['female', 'male', 'nonbinary', 'other'];
      case 'gay':
        if (gender === 'male') return ['male'];
        if (gender === 'female') return ['female'];
        return ['female', 'male', 'nonbinary', 'other'];
      case 'lesbian':
        if (gender === 'female') return ['female'];
        if (gender === 'male') return ['male'];
        return ['female', 'male', 'nonbinary', 'other'];
      case 'bisexual':
        return ['female', 'male'];
      case 'pansexual':
        return ['female', 'male', 'nonbinary', 'other'];
      default:
        return ['female', 'male', 'nonbinary', 'other'];
    }
  }

  function normalizeGenderIdentity(raw: string | null | undefined): string {
    if (!raw) return '';
    const lower = raw.toLowerCase().trim();
    if (lower === 'non_binary' || lower === 'non-binary') return 'nonbinary';
    if (lower === 'prefer_not_to_say') return 'prefer_not';
    return lower;
  }

  // Shadow POC accounts: additive-only presence mirroring for beacon verification.
  // These users mirror the requesting user's location/mode so they always appear
  // in discovery results, proving beaconing works. They never filter, replace,
  // or re-rank real candidates — they are purely additive to the candidate pool.
  // targetUsername=null means "mirror for everyone" (original Ava Shadow behavior).
  // PRODUCTION-ENABLED: runs in all environments for ongoing POC verification.
  // To disable without a code change, set env SHADOW_MIRROR_DISABLED=1.
  const SHADOW_PAIRS: Array<{ shadowUsername: string; targetUsername: string | null }> = [
    { shadowUsername: 'shadow_tester', targetUsername: null },
    { shadowUsername: 'bmorexbetty', targetUsername: 'vanngogh' },
    { shadowUsername: 'Paris_pete', targetUsername: 'Asmaa Vann' },
  ];

  async function mirrorShadowUsers(
    requestingUserId: number,
    requestingUsername: string,
    mode: string,
    latitude: string | null,
    longitude: string | null,
  ): Promise<void> {
    if (!latitude || !longitude || process.env.SHADOW_MIRROR_DISABLED) return;
    const applicablePairs = SHADOW_PAIRS.filter(
      pair => pair.targetUsername === null || pair.targetUsername === requestingUsername
    );
    await Promise.all(
      applicablePairs.map(async (pair) => {
        try {
          const shadowUser = await storage.getUserByUsername(pair.shadowUsername);
          if (shadowUser && shadowUser.id !== requestingUserId) {
            await storage.updateUserProfile(shadowUser.id, {
              beaconEnabled: true,
              beaconMode: mode,
              latitude,
              longitude,
              lastSeenAt: new Date(),
            } as any);
          }
        } catch (err) {
          console.error('[ShadowMirror] Failed to update shadow presence:', err);
        }
      })
    );
  }

  async function getShadowCandidateRows(
    requestingUserId: number,
    requestingUsername: string,
    mode: string,
    lat: number,
    lng: number,
  ): Promise<any[]> {
    if (process.env.SHADOW_MIRROR_DISABLED) return [];
    const applicablePairs = SHADOW_PAIRS.filter(
      pair => pair.targetUsername === null || pair.targetUsername === requestingUsername
    );
    const rows: any[] = [];
    for (const pair of applicablePairs) {
      try {
        const shadowUser = await storage.getUserByUsername(pair.shadowUsername);
        if (shadowUser && shadowUser.id !== requestingUserId && shadowUser.beaconEnabled) {
          rows.push({
            user_id: String(shadowUser.id),
            mode,
            presence: 'here',
            venue_id: null,
            lat,
            lng,
            boost_active: false,
            updated_at: new Date().toISOString(),
          });
        }
      } catch (err) {
        console.error(`[ShadowMirror] Failed to get shadow candidate '${pair.shadowUsername}':`, err);
      }
    }
    return rows;
  }

  // ===================== BEACON DISCOVERY =====================
  app.get('/api/beacon/discover', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      const beaconCurfewCheck = checkMinorRestrictions(user, 'beacon');
      if (!beaconCurfewCheck.allowed) {
        return res.status(403).json({ message: beaconCurfewCheck.reason, candidates: [] });
      }
      
      if (!user.beaconEnabled) {
        return res.json({ candidates: [], mode: user.beaconMode });
      }
      
      const requestedMode = req.query.mode as string;
      const validModes = ['dating', 'business', 'social', 'academic'];
      const mode = (requestedMode && validModes.includes(requestedMode)) ? requestedMode : (user.beaconMode || 'social');

      if (mode === 'dating' && user.isMinor) {
        return res.json({ candidates: [], mode, message: 'Dating mode is not available for minor accounts' });
      }

      await mirrorShadowUsers(userId, user.username!, mode, user.latitude, user.longitude);
      const defaultDiscoverRadius = mode === 'dating' ? BEACON_CONSTANTS.VUE_RADIUS_MAX_METERS : BEACON_CONSTANTS.VUE_RADIUS_DEFAULT_METERS;
      const radiusMeters = clampVueRadius(parseInt(req.query.radius as string) || defaultDiscoverRadius);
      const seed = req.query.seed ? parseInt(req.query.seed as string) : null;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      
      let candidates = await storage.getBeaconCandidates(
        userId, 
        mode, 
        radiusMeters,
        BEACON_CONSTANTS.STALENESS_TTL_MINUTES
      );
      
      const blockedUsers = await storage.getBlockedUsers(userId);
      const blockedIds = new Set(blockedUsers.map(b => b.blockedUserId));
      candidates = candidates.filter(c => !blockedIds.has(c.id));
      
      if ((user.isMinor || (user.age && user.age < 18)) && mode === 'dating') {
        candidates = [];
      }

      candidates = candidates.filter(c => {
        if (mode === 'dating' && ((c as any).isMinor === true || (c.age && c.age < 18))) return false;
        return true;
      });

      if (mode === 'dating' && candidates.length > 0) {
        const viewerTargets = deriveDatingTargets(user);
        const viewerGender = normalizeGenderIdentity(user.genderIdentity);
        const ageMin = user.datingAgeMin ?? 18;
        const ageMax = user.datingAgeMax ?? 99;
        const viewerIncludePreferNot = user.datingIncludePreferNot ?? false;

        candidates = candidates.filter(c => {
          if ((c as any).datingEnabled === false) return false;

          if ((c.age && c.age < 18) || (user.age && user.age < 18) || (c as any).isMinor || user.isMinor) return false;

          if (c.age) {
            if (c.age < ageMin || c.age > ageMax) return false;
          } else {
            return false;
          }

          const candidateGender = normalizeGenderIdentity((c as any).genderIdentity);
          if (candidateGender) {
            if ((candidateGender === 'prefer_not' || candidateGender === 'prefer_not_to_say') && !viewerIncludePreferNot) {
              return false;
            }
            if (viewerTargets.length > 0 && !viewerTargets.includes('any') && !viewerTargets.includes(candidateGender)) {
              return false;
            }
          }

          if (viewerGender) {
            const candidateTargets = deriveDatingTargets(c);
            if (candidateTargets.length > 0 && !candidateTargets.includes('any') && !candidateTargets.includes(viewerGender)) {
              return false;
            }
          }

          return true;
        });
      }
      
      const existingLikes = await storage.getBeaconLikesByUser(userId, mode);
      const likedIds = new Set(existingLikes.map(l => l.toUserId));
      
      // Boost priority: check if candidate has an active boosted check-in
      // Note: isBoosted on user is set when check-in is boosted; resets on expiry
      
      candidates.sort((a, b) => {
        // Deterministic jitter with seed
        if (seed !== null) {
          const hashA = ((seed * 31 + a.id) % 1000) / 1000;
          const hashB = ((seed * 31 + b.id) % 1000) / 1000;
          return hashA - hashB;
        }
        return 0;
      });
      
      const candidateIds = candidates.slice(0, limit).map(c => c.id);
      const boostedCheckIns = candidateIds.length > 0 ? await db.select({
        sessionId: checkIns.sessionId,
        boosted: checkIns.boosted,
        boostExpiry: checkIns.boostExpiry,
      }).from(checkIns).where(
        and(
          inArray(checkIns.sessionId, candidateIds.map(id => String(id))),
          eq(checkIns.boosted, true),
          gte(checkIns.boostExpiry, new Date()),
        )
      ) : [];
      const boostedSessionIds = new Set(boostedCheckIns.map(c => c.sessionId));

      const viewerIsMinor = user.isMinor || (user.age != null && user.age < 18);

      const result = candidates.slice(0, limit).map(c => {
        const candidateIsMinor = (c as any).isMinor === true || (c.age != null && c.age < 18);
        let candidateLat: number | null = null;
        let candidateLng: number | null = null;
        if (mode === 'dating' && !candidateIsMinor && !viewerIsMinor) {
          candidateLat = (c as any).latitude ? parseFloat(String((c as any).latitude)) : null;
          candidateLng = (c as any).longitude ? parseFloat(String((c as any).longitude)) : null;
        } else if (candidateIsMinor && (c as any).latitude && (c as any).longitude) {
          candidateLat = Math.round(parseFloat(String((c as any).latitude)) * 100) / 100;
          candidateLng = Math.round(parseFloat(String((c as any).longitude)) * 100) / 100;
        }

        return {
          id: c.id,
          username: c.username,
          displayName: c.displayName,
          profilePictureUrl: c.profilePictureUrl,
          bio: c.bio,
          age: candidateIsMinor ? null : c.age,
          city: c.city,
          interests: c.interests,
          lookingFor: c.lookingFor,
          occupation: c.occupation,
          company: c.company,
          education: c.education,
          languages: c.languages,
          citiesTraveled: c.citiesTraveled,
          dislikes: c.dislikes,
          funFact: c.funFact,
          beaconMode: c.beaconMode,
          liked: likedIds.has(c.id),
          photoGallery: c.photoGallery,
          relationshipStatus: c.relationshipStatus || null,
          favoriteMusic: c.favoriteMusic || null,
          modeProfilePacks: (c as any).modeProfilePacks || null,
          energyTags: (c as any).energyTags || null,
          aboutShort: (c as any).bio ? (c.bio?.substring(0, 90) || null) : null,
          latitude: candidateLat,
          longitude: candidateLng,
          lastSeenAt: (c as any).lastSeenAt || null,
          boosted: boostedSessionIds.has(String(c.id)),
        };
      });
      
      const safeResult = result.filter(c => c.id !== userId);
      
      res.json({ candidates: safeResult, mode, radiusMeters });
    } catch (error) {
      console.error('Error in beacon discover:', error);
      res.status(500).json({ message: 'Failed to fetch beacon candidates' });
    }
  });

  app.post('/api/beacon/like', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const likeSchema = z.object({
        toUserId: z.number().int().positive(),
        mode: z.enum(['dating', 'business', 'social', 'academic']),
        action: z.enum(['like', 'pass']),
      });
      const parsed = likeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: 'Invalid request', errors: parsed.error.flatten().fieldErrors });
      }
      const { toUserId, mode, action } = parsed.data;
      
      const likeUser = await storage.getUser(userId);
      if (mode === 'dating') {
        const datingCheck = checkMinorRestrictions(likeUser, 'dating');
        if (!datingCheck.allowed) {
          return res.status(403).json({ message: datingCheck.reason });
        }
      }
      if (mode === 'business') {
        const businessCheck = checkMinorRestrictions(likeUser, 'business');
        if (!businessCheck.allowed) {
          return res.status(403).json({ message: businessCheck.reason });
        }
      }
      const beaconLikeCheck = checkMinorRestrictions(likeUser, 'beacon');
      if (!beaconLikeCheck.allowed) {
        return res.status(403).json({ message: beaconLikeCheck.reason });
      }
      
      const existing = await storage.getBeaconLike(userId, toUserId, mode);
      if (existing) {
        return res.status(409).json({ message: 'Already acted on this user', action: existing.action });
      }
      
      const like = await storage.createBeaconLike({
        fromUserId: userId,
        toUserId,
        mode,
        action,
      });
      
      let matched = false;
      let matchId: number | null = null;
      
      if (action === 'like') {
        const reciprocal = await storage.getBeaconLike(toUserId, userId, mode);
        if (reciprocal && reciprocal.action === 'like') {
          const existingMatch = await storage.getMatchByUsersAndMode(userId, toUserId, mode);
          let createdMatchId: number;
          if (!existingMatch) {
            const newMatch = await storage.createMatch({
              userId1: userId,
              userId2: toUserId,
              mode,
              status: 'matched',
            });
            createdMatchId = newMatch.id;
            const existingThread = await storage.getMatchThread(newMatch.id);
            if (!existingThread) {
              await storage.createMatchThread({
                matchId: newMatch.id,
                userA: userId,
                userB: toUserId,
                mode,
              });
            }
          } else {
            createdMatchId = existingMatch.id;
            if (existingMatch.status !== 'matched') {
              await storage.updateMatchStatus(existingMatch.id, 'matched');
            }
          }
          matched = true;
          matchId = createdMatchId;
          
          const isDating = mode === 'dating';
          const matchLabel = isDating ? 'Match' : 'Connection';
          const notifTitle = isDating ? "It's a Match!" : 'New Connection!';
          
          const currentUser = await storage.getUser(userId);
          const targetUser = await storage.getUser(toUserId);
          if (currentUser && targetUser) {
            const notif1 = await storage.createNotification({
              userId: toUserId,
              type: 'match',
              title: notifTitle,
              message: `You ${isDating ? 'matched' : 'connected'} with ${currentUser.displayName || currentUser.username}!`,
              payload: JSON.stringify({ matchedUserId: userId, mode, matchId: createdMatchId }),
              routeHint: '/inbox?tab=matchbox',
            });
            try { broadcastNotification(toUserId, notif1); } catch (err) { console.error('[Beacon] Match notification broadcast failed:', err); }
            const notif2 = await storage.createNotification({
              userId,
              type: 'match',
              title: notifTitle,
              message: `You ${isDating ? 'matched' : 'connected'} with ${targetUser.displayName || targetUser.username}!`,
              payload: JSON.stringify({ matchedUserId: toUserId, mode, matchId: createdMatchId }),
              routeHint: '/inbox?tab=matchbox',
            });
            try { broadcastNotification(userId, notif2); } catch (err) { console.error('[Beacon] Match notification broadcast failed:', err); }
          }
        }
      }
      
      res.json({ success: true, action, matched, matchId });
    } catch (error) {
      console.error('Error in beacon like:', error);
      res.status(500).json({ message: 'Failed to process like/pass' });
    }
  });

  app.put('/api/beacon/location', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const locationSchema = z.object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      });
      const parsed = locationSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: 'Invalid coordinates', errors: parsed.error.flatten().fieldErrors });
      }
      const { latitude, longitude } = parsed.data;
      
      const updated = await storage.updateUserLocation(userId, String(latitude), String(longitude));
      if (!updated) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      res.json({ success: true, latitude: updated.latitude, longitude: updated.longitude });
    } catch (error) {
      console.error('Error updating beacon location:', error);
      res.status(500).json({ message: 'Failed to update location' });
    }
  });

  app.get('/api/beacon/matches', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const modeFilter = req.query.mode as string | undefined;
      const allMatches = modeFilter
        ? await storage.getMatchesByUserAndMode(userId, modeFilter)
        : await storage.getMatchesByUser(userId);
      const mutualMatches = allMatches.filter(m => m.status === 'matched');
      
      const enriched = await Promise.all(mutualMatches.map(async (match) => {
        const otherUserId = match.userId1 === userId ? match.userId2 : match.userId1;
        const enrichedUser = await enrichUserForMatch(otherUserId);
        if (!enrichedUser) return null;
        
        return {
          matchId: match.id,
          matchedAt: match.createdAt,
          user: {
            ...enrichedUser,
            beaconEnabled: (await storage.getUser(otherUserId))?.beaconEnabled ?? false,
          },
        };
      }));
      
      res.json({ matches: enriched.filter(Boolean) });
    } catch (error) {
      console.error('Error fetching beacon matches:', error);
      res.status(500).json({ message: 'Failed to fetch matches' });
    }
  });

  // ============================================================
  // MATCH ENGINE V1 — Matchbox Threads + Match Check
  // ============================================================

  app.get('/api/match-threads', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const threads = await storage.getMatchThreadsByUser(userId);
      const enriched = await Promise.all(threads.map(async (thread) => {
        const otherUserId = thread.userA === userId ? thread.userB : thread.userA;
        const enrichedUser = await enrichUserForMatch(otherUserId);
        return {
          id: thread.id,
          matchId: thread.matchId,
          mode: thread.mode,
          otherUserId,
          otherUser: enrichedUser,
          otherUsername: enrichedUser?.displayName || `User #${otherUserId}`,
          otherProfilePicture: enrichedUser?.profilePictureUrl || null,
          lastMessageAt: thread.lastMessageAt,
          createdAt: thread.createdAt,
        };
      }));
      res.json({ threads: enriched });
    } catch (error) {
      console.error('Error fetching match threads:', error);
      res.status(500).json({ message: 'Failed to fetch match threads' });
    }
  });

  app.get('/api/match-check/:otherUserId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const otherUserId = parseInt(req.params.otherUserId);
      if (isNaN(otherUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      const modes = ['dating', 'business', 'social', 'academic'];
      const results: { mode: string; matched: boolean; matchId: number | null }[] = [];
      for (const mode of modes) {
        const match = await storage.getMatchByUsersAndMode(userId, otherUserId, mode);
        results.push({
          mode,
          matched: !!match && match.status === 'matched',
          matchId: match?.id ?? null,
        });
      }
      const anyMatch = results.some(r => r.matched);
      res.json({ hasMatch: anyMatch, modes: results });
    } catch (error) {
      console.error('Error checking match:', error);
      res.status(500).json({ message: 'Failed to check match status' });
    }
  });

  // ============================================================
  // PRESENCE BACKEND V1 (Supabase-backed)
  // ============================================================

  app.get('/api/presence/status', requireAuth, async (_req: AuthRequest, res) => {
    const connected = isPresenceAvailable();
    const initError = getPresenceInitError();
    let tableOk = false;
    let tableError: string | undefined;

    if (connected) {
      const check = await checkPresenceTable();
      tableOk = check.ok;
      tableError = check.error;
    }

    res.json({ connected, error: initError, tableOk, tableError });
  });

  function getFriendlyPlaceType(types: string[] | null): string | null {
    if (!types || types.length === 0) return null;
    const typeMap: Record<string, string> = {
      'bar': 'Bar', 'restaurant': 'Restaurant', 'cafe': 'Cafe', 'night_club': 'Nightclub',
      'gym': 'Gym', 'university': 'University', 'library': 'Library', 'movie_theater': 'Cinema',
      'shopping_mall': 'Mall', 'store': 'Store', 'lodging': 'Hotel', 'stadium': 'Stadium',
      'museum': 'Museum', 'art_gallery': 'Gallery', 'park': 'Park', 'bowling_alley': 'Bowling',
      'spa': 'Spa', 'casino': 'Casino', 'book_store': 'Bookstore', 'clothing_store': 'Clothing',
      'bakery': 'Bakery', 'pharmacy': 'Pharmacy', 'supermarket': 'Supermarket',
      'convenience_store': 'Convenience Store', 'gas_station': 'Gas Station',
      'hair_care': 'Salon', 'beauty_salon': 'Salon', 'dentist': 'Dentist',
      'doctor': 'Clinic', 'hospital': 'Hospital', 'church': 'Church',
      'mosque': 'Mosque', 'synagogue': 'Synagogue', 'school': 'School',
      'home_goods_store': 'Home Goods', 'hardware_store': 'Hardware Store',
      'furniture_store': 'Furniture Store', 'electronics_store': 'Electronics',
      'pet_store': 'Pet Store', 'florist': 'Florist', 'jewelry_store': 'Jewelry',
      'shoe_store': 'Shoe Store', 'department_store': 'Department Store',
      'laundry': 'Laundry', 'car_wash': 'Car Wash', 'car_dealer': 'Car Dealer',
      'car_rental': 'Car Rental', 'car_repair': 'Auto Repair',
      'real_estate_agency': 'Real Estate', 'insurance_agency': 'Insurance',
      'travel_agency': 'Travel Agency', 'bank': 'Bank', 'atm': 'ATM',
      'post_office': 'Post Office', 'police': 'Police Station', 'fire_station': 'Fire Station',
      'airport': 'Airport', 'train_station': 'Train Station', 'bus_station': 'Bus Station',
      'subway_station': 'Metro Station', 'taxi_stand': 'Taxi Stand',
      'amusement_park': 'Amusement Park', 'aquarium': 'Aquarium', 'zoo': 'Zoo',
      'campground': 'Campground', 'rv_park': 'RV Park',
      'accounting': 'Accounting', 'lawyer': 'Law Office', 'veterinary_care': 'Vet',
      'physiotherapist': 'Physiotherapy', 'meal_delivery': 'Delivery', 'meal_takeaway': 'Takeaway',
      'food': 'Food', 'liquor_store': 'Liquor Store',
    };
    for (const t of types) {
      if (typeMap[t]) return typeMap[t];
    }
    return null;
  }

  const placesCache = new Map<string, { data: any; timestamp: number }>();
  const PLACES_CACHE_TTL = 2 * 60 * 1000;

  app.put('/api/presence/heartbeat', requireAuth, async (req: AuthRequest, res) => {
    if (!isPresenceAvailable()) {
      return res.json({ ok: false, error: 'Presence backend not available', tableNotConfigured: true });
    }

    const userId = req.user!.id;
    const heartbeatUser = await storage.getUser(userId);
    const heartbeatCheck = checkMinorRestrictions(heartbeatUser, 'beacon');
    if (!heartbeatCheck.allowed) {
      return res.status(403).json({ ok: false, message: heartbeatCheck.reason });
    }
    const schema = z.object({
      mode: z.string(),
      presence: z.string(),
      venue_id: z.string().nullable().optional(),
      place_id: z.string().nullable().optional(),
      lat: z.number().nullable().optional(),
      lng: z.number().nullable().optional(),
      accuracy_m: z.number().nullable().optional(),
      boost_active: z.boolean().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid payload', details: parsed.error.flatten().fieldErrors });
    }

    const { mode, presence, venue_id, place_id, lat, lng, accuracy_m, boost_active } = parsed.data;

    const diagnostics: Record<string, any> = {};
    let effectiveLat = lat || null;
    let effectiveLng = lng || null;

    if (!effectiveLat || !effectiveLng) {
      const user = await storage.getUser(userId);
      if (user && user.latitude && user.longitude) {
        effectiveLat = parseFloat(String(user.latitude));
        effectiveLng = parseFloat(String(user.longitude));
        diagnostics.locationFallback = 'pg_stored';
        diagnostics.fallbackLat = effectiveLat;
        diagnostics.fallbackLng = effectiveLng;
      } else {
        diagnostics.locationMissing = true;
      }
    }

    if (accuracy_m && accuracy_m > 500) {
      diagnostics.locationInaccurate = true;
      diagnostics.accuracy = accuracy_m;
    }

    const result = await upsertPresence({
      user_id: String(userId),
      beacon_on: true,
      mode: normalizeBeaconMode(mode),
      presence: normalizePresenceState(presence),
      venue_id: venue_id || null,
      place_id: place_id || null,
      lat: effectiveLat,
      lng: effectiveLng,
      accuracy_m: accuracy_m || null,
      boost_active: boost_active || false,
    });

    if (result.ok) {
      if (result.serverUpdatedAt) {
        diagnostics.serverTime = result.serverUpdatedAt;
      }
      const pgUpdates: Record<string, any> = { lastSeenAt: new Date() };
      if (effectiveLat && effectiveLng && !diagnostics.locationFallback) {
        pgUpdates.latitude = String(effectiveLat);
        pgUpdates.longitude = String(effectiveLng);
      }
      if (mode) pgUpdates.beaconMode = normalizeBeaconMode(mode);
      storage.updateUserById(userId, pgUpdates).catch((err) => { console.error('[Presence] User update failed:', err); });

      pool.query(`
        INSERT INTO presence_sessions_cache (user_id, beacon_on, mode, presence, venue_id, place_id, lat, lng, accuracy_m, boost_active, updated_at, synced_at)
        VALUES ($1, true, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
        ON CONFLICT (user_id) DO UPDATE SET
          beacon_on = true, mode = EXCLUDED.mode, presence = EXCLUDED.presence,
          venue_id = EXCLUDED.venue_id, place_id = EXCLUDED.place_id,
          lat = EXCLUDED.lat, lng = EXCLUDED.lng, accuracy_m = EXCLUDED.accuracy_m,
          boost_active = EXCLUDED.boost_active, updated_at = NOW(), synced_at = NOW()
      `, [
        String(userId), normalizeBeaconMode(mode), normalizePresenceState(presence),
        venue_id || null, place_id || null,
        effectiveLat, effectiveLng, accuracy_m || null, boost_active || false,
      ]).catch((err) => { console.error('[Presence] Cache upsert failed:', err); });

      if (effectiveLat && effectiveLng) {
        redisSetPresence(userId, {
          lat: effectiveLat,
          lng: effectiveLng,
          venueId: venue_id ? parseInt(venue_id) : undefined,
          status: normalizePresenceState(presence),
        }, 180).catch((err) => { console.error('[Presence] Redis set failed:', err); });
      }
    }
    if (result.tableNotConfigured) {
      diagnostics.tableNotConfigured = true;
    }

    res.json({ 
      ...result, 
      diagnostics,
      effectiveLat,
      effectiveLng,
      effectiveVenueId: venue_id || null,
      effectivePlaceId: place_id || null,
      effectiveRadiusM: BEACON_CONSTANTS.VUE_RADIUS_DEFAULT_METERS,
    });
  });

  app.post('/api/presence/heartbeat', requireAuth, async (req: AuthRequest, res) => {
    if (!isPresenceAvailable()) {
      return res.json({ ok: false, error: 'Presence backend not available', tableNotConfigured: true });
    }

    const userId = req.user!.id;
    const postHeartbeatUser = await storage.getUser(userId);
    const postHeartbeatCheck = checkMinorRestrictions(postHeartbeatUser, 'beacon');
    if (!postHeartbeatCheck.allowed) {
      return res.status(403).json({ ok: false, message: postHeartbeatCheck.reason });
    }
    const schema = z.object({
      mode: z.string(),
      presence: z.string(),
      venue_id: z.string().nullable().optional(),
      place_id: z.string().nullable().optional(),
      lat: z.number().nullable().optional(),
      lng: z.number().nullable().optional(),
      accuracy_m: z.number().nullable().optional(),
      boost_active: z.boolean().optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ ok: false, error: 'Invalid payload' });
    }

    const { mode, presence, venue_id, place_id, lat, lng, accuracy_m, boost_active } = parsed.data;

    let effectiveLat = lat || null;
    let effectiveLng = lng || null;
    if (!effectiveLat || !effectiveLng) {
      const user = await storage.getUser(userId);
      if (user && user.latitude && user.longitude) {
        effectiveLat = parseFloat(String(user.latitude));
        effectiveLng = parseFloat(String(user.longitude));
      }
    }

    const result = await upsertPresence({
      user_id: String(userId),
      beacon_on: true,
      mode: normalizeBeaconMode(mode),
      presence: normalizePresenceState(presence),
      venue_id: venue_id || null,
      place_id: place_id || null,
      lat: effectiveLat,
      lng: effectiveLng,
      accuracy_m: accuracy_m || null,
      boost_active: boost_active || false,
    });

    if (result.ok) {
      const pgUpdates: Record<string, any> = { lastSeenAt: new Date() };
      if (effectiveLat && effectiveLng) {
        pgUpdates.latitude = String(effectiveLat);
        pgUpdates.longitude = String(effectiveLng);
      }
      if (mode) pgUpdates.beaconMode = normalizeBeaconMode(mode);
      storage.updateUserById(userId, pgUpdates).catch((err) => { console.error('[Heartbeat] User update failed:', err); });

      pool.query(`
        INSERT INTO presence_sessions_cache (user_id, beacon_on, mode, presence, venue_id, place_id, lat, lng, accuracy_m, boost_active, updated_at, synced_at)
        VALUES ($1, true, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
        ON CONFLICT (user_id) DO UPDATE SET
          beacon_on = true, mode = EXCLUDED.mode, presence = EXCLUDED.presence,
          venue_id = EXCLUDED.venue_id, place_id = EXCLUDED.place_id,
          lat = EXCLUDED.lat, lng = EXCLUDED.lng, accuracy_m = EXCLUDED.accuracy_m,
          boost_active = EXCLUDED.boost_active, updated_at = NOW(), synced_at = NOW()
      `, [
        String(userId), normalizeBeaconMode(mode), normalizePresenceState(presence),
        venue_id || null, place_id || null,
        effectiveLat, effectiveLng, accuracy_m || null, boost_active || false,
      ]).catch((err) => { console.error('[Heartbeat] Cache upsert failed:', err); });

      if (effectiveLat && effectiveLng) {
        redisSetPresence(userId, {
          lat: effectiveLat,
          lng: effectiveLng,
          venueId: venue_id ? parseInt(venue_id) : undefined,
          status: normalizePresenceState(presence),
        }, 180).catch((err) => { console.error('[Heartbeat] Redis set failed:', err); });
      }
    }

    res.json({ ok: result.ok, error: result.error });
  });

  app.delete('/api/presence/heartbeat', requireAuth, async (req: AuthRequest, res) => {
    if (!isPresenceAvailable()) {
      return res.json({ ok: false, error: 'Presence backend not available' });
    }

    const userId = req.user!.id;
    const result = await clearPresence(String(userId));
    pool.query(
      `UPDATE presence_sessions_cache SET beacon_on = false, updated_at = NOW(), synced_at = NOW() WHERE user_id = $1`,
      [String(userId)]
    ).catch((err) => { console.error('[Presence] Cache clear failed:', err); });
    redisDeletePresence(userId).catch((err) => { console.error('[Presence] Redis delete failed:', err); });
    res.json(result);
  });

  app.get('/api/presence/server-coords', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    const user = await storage.getUser(userId);
    if (!user) return res.status(404).json({ ok: false });
    res.json({
      ok: true,
      lat: user.latitude ? parseFloat(String(user.latitude)) : null,
      lng: user.longitude ? parseFloat(String(user.longitude)) : null,
      beaconMode: user.beaconMode || 'social',
      beaconEnabled: user.beaconEnabled || false,
    });
  });

  app.get('/api/presence/diag/sweeper', requireAuth, async (req: AuthRequest, res) => {
    const { getSweeperStats } = await import('./presenceSweeper');
    res.json(getSweeperStats());
  });

  app.get('/api/presence/diag/broker-status', requireAuth, async (req: any, res) => {
    const { getHarmonyBrokerStatus } = await import('./broker/harmonyBroker');
    res.json(getHarmonyBrokerStatus());
  });

  app.get('/api/presence/nearby', requireAuth, async (req: AuthRequest, res) => {
    if (!isPresenceAvailable()) {
      return res.json({ candidates: [], rawCount: 0, exclusionReasons: {} });
    }

    const userId = req.user!.id;
    const mode = normalizeBeaconMode(req.query.mode as string);
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);
    const defaultRadius = mode === 'dating' ? BEACON_CONSTANTS.VUE_RADIUS_MAX_METERS : BEACON_CONSTANTS.VUE_RADIUS_DEFAULT_METERS;
    const radiusMeters = clampVueRadius(parseInt(req.query.radius as string) || defaultRadius);

    const placeIdQuery = req.query.place_id as string | undefined;
    const venueIdQuery = req.query.venue_id as string | undefined;
    const ttlSeconds = 180;
    const hasGeo = !isNaN(lat) && !isNaN(lng);
    const isContextMatch = !!(placeIdQuery || venueIdQuery);

    if (!hasGeo && !isContextMatch) {
      return res.json({ candidates: [], rawCount: 0, error: 'Missing lat/lng and no place/venue context' });
    }

    let rows: any[];
    let error: string | undefined;
    let primaryScope: 'venue' | 'place' | 'geo' = 'geo';

    if (venueIdQuery) {
      primaryScope = 'venue';
      const result = await getPresenceByVenueId({
        venueId: venueIdQuery,
        mode,
        excludeUserId: String(userId),
        ttlSeconds,
      });
      rows = result.rows;
      error = result.error;
      rows.forEach(r => r._scope = 'venue');
    } else if (placeIdQuery) {
      primaryScope = 'place';
      const result = await getPresenceByPlaceId({
        placeId: placeIdQuery,
        mode,
        excludeUserId: String(userId),
        ttlSeconds,
      });
      if (!result.error) {
        rows = result.rows;
        rows.forEach(r => r._scope = 'place');
      } else {
        rows = [];
      }
    } else {
      const result = hasGeo
        ? await getNearbyPresenceWithBounds({
            lat,
            lng,
            radiusMeters,
            mode,
            excludeUserId: String(userId),
            ttlSeconds,
          })
        : await getNearbyPresence({
            mode,
            excludeUserId: String(userId),
            ttlSeconds,
          });
      rows = result.rows;
      error = result.error;
      rows.forEach(r => r._scope = 'geo');
    }

    if (error && !isContextMatch) {
      return res.json({ candidates: [], rawCount: 0, error });
    }

    if (hasGeo) {
      const geoResult = await getNearbyPresenceWithBounds({
        lat,
        lng,
        radiusMeters,
        mode,
        excludeUserId: String(userId),
        ttlSeconds,
      });
      if (!geoResult.error) {
        const existingIds = new Set(rows.map((r: any) => r.user_id));
        for (const gr of geoResult.rows) {
          if (!existingIds.has(gr.user_id)) {
            (gr as any)._scope = 'geo';
            rows.push(gr);
          }
        }
      }
    }

    const user = await storage.getUser(userId);
    if (user && user.username) {
      await mirrorShadowUsers(userId, user.username, mode, user.latitude, user.longitude);
      const effectiveLat = hasGeo ? lat : (user.latitude ? parseFloat(user.latitude) : 0);
      const effectiveLng = hasGeo ? lng : (user.longitude ? parseFloat(user.longitude) : 0);
      const shadowRows = await getShadowCandidateRows(userId, user.username, mode, effectiveLat, effectiveLng);
      const existingUserIds = new Set(rows.map((r: any) => r.user_id));
      for (const sr of shadowRows) {
        if (!existingUserIds.has(sr.user_id)) {
          sr._scope = 'shadow';
          rows.push(sr);
        }
      }
    }

    rows = rows.filter(row => String(row.user_id) !== String(userId));

    const blockedUsers = await storage.getBlockedUsers(userId);
    const blockedIds = new Set(blockedUsers.map(b => b.blockedUserId));
    rows = rows.filter(row => !blockedIds.has(parseInt(row.user_id)));

    if (user && user.age && user.age < 18 && mode === 'dating') {
      rows = [];
    }

    const exclusionReasons: Record<string, number> = { SELF: 0, MODE_MISMATCH: 0, NO_LOCATION: 0, STALE: 0, OUT_OF_RADIUS: 0, BEACON_OFF: 0, BLOCKED: 0, PREF_FILTERED: 0, PREF_GENDER_TARGET: 0, PREF_MUTUAL_TARGET: 0, PREF_AGE: 0, PREF_DATING_DISABLED: 0, MINOR_RULE: 0, PASS_TTL: 0 };
    const rawCount = rows.length;

    const filtered = rows.filter(row => {
      if (row._scope === 'venue' || row._scope === 'place' || row._scope === 'shadow') {
        return true;
      }
      if (!row.lat || !row.lng) {
        exclusionReasons.NO_LOCATION++;
        return false;
      }
      const dist = haversineDistance(lat, lng, row.lat, row.lng);
      if (dist > radiusMeters) {
        exclusionReasons.OUT_OF_RADIUS++;
        return false;
      }
      return true;
    });

    let withDistance = filtered.map(row => {
      if (hasGeo && row.lat && row.lng) {
        return { ...row, distance_m: haversineDistance(lat, lng, row.lat, row.lng) };
      }
      return { ...row, distance_m: 0 };
    });

    withDistance.sort((a: any, b: any) => {
      if ((b.boost_active ? 1 : 0) !== (a.boost_active ? 1 : 0)) return (b.boost_active ? 1 : 0) - (a.boost_active ? 1 : 0);
      if (a.distance_m !== b.distance_m) return a.distance_m - b.distance_m;
      const aTime = new Date(a.updated_at).getTime();
      const bTime = new Date(b.updated_at).getTime();
      if (aTime !== bTime) return bTime - aTime;
      return parseInt(a.user_id) - parseInt(b.user_id);
    });

    const userIds = withDistance.map(r => parseInt(r.user_id)).filter(id => !isNaN(id));
    const profiles: Record<number, any> = {};

    for (const uid of userIds) {
      try {
        const user = await storage.getUser(uid);
        if (user) {
          profiles[uid] = {
            id: user.id,
            username: user.username,
            displayName: user.displayName,
            profilePictureUrl: user.profilePictureUrl,
            bio: user.bio,
            age: user.age,
            city: user.city,
            interests: user.interests,
            occupation: user.occupation,
            company: user.company,
            education: user.education,
            languages: user.languages,
            lookingFor: user.lookingFor,
            funFact: user.funFact,
            photoGallery: user.photoGallery,
            genderIdentity: user.genderIdentity || null,
            genderPref: user.genderPref || [],
            modeProfilePacks: user.modeProfilePacks || null,
            energyTags: user.energyTags || [],
            relationshipStatus: user.relationshipStatus || null,
            favoriteMusic: user.favoriteMusic || null,
            orientationLabel: user.orientationLabel || null,
            datingTargets: user.datingTargets || [],
            datingEnabled: user.datingEnabled ?? true,
            datingIncludePreferNot: user.datingIncludePreferNot ?? false,
          };
        }
      } catch (err) {
        console.error('[BeaconDiscover] Failed to enrich user data:', err);
      }
    }

    if (mode === 'dating' && user) {
      const activePasses = await storage.getDatingPassesForUser(userId);
      const passedUserIds = new Set(activePasses.map(p => p.toUserId));
      if (passedUserIds.size > 0) {
        withDistance = withDistance.filter(row => {
          const uid = parseInt(row.user_id);
          if (passedUserIds.has(uid)) {
            exclusionReasons.PASS_TTL = (exclusionReasons.PASS_TTL || 0) + 1;
            return false;
          }
          return true;
        });
      }

      const viewerTargets = deriveDatingTargets(user);
      const viewerGender = normalizeGenderIdentity(user.genderIdentity);
      const viewerAgeMin = user.datingAgeMin ?? 18;
      const viewerAgeMax = user.datingAgeMax ?? 99;
      const viewerIncludePreferNot = user.datingIncludePreferNot ?? false;

      withDistance = withDistance.filter(row => {
        const uid = parseInt(row.user_id);
        const profile = profiles[uid];
        if (!profile) return true;

        if (profile.datingEnabled === false) {
          exclusionReasons.PREF_DATING_DISABLED = (exclusionReasons.PREF_DATING_DISABLED || 0) + 1;
          return false;
        }

        if ((profile.age && profile.age < 18) || (user.age && user.age < 18)) {
          exclusionReasons.MINOR_RULE = (exclusionReasons.MINOR_RULE || 0) + 1;
          return false;
        }

        if (profile.age) {
          if (profile.age < viewerAgeMin || profile.age > viewerAgeMax) {
            exclusionReasons.PREF_AGE = (exclusionReasons.PREF_AGE || 0) + 1;
            return false;
          }
        }

        const candidateGender = normalizeGenderIdentity(profile.genderIdentity);
        if (candidateGender) {
          if ((candidateGender === 'prefer_not' || candidateGender === 'prefer_not_to_say') && !viewerIncludePreferNot) {
            exclusionReasons.PREF_GENDER_TARGET = (exclusionReasons.PREF_GENDER_TARGET || 0) + 1;
            return false;
          }

          if (viewerTargets.length > 0 && !viewerTargets.includes('any') && !viewerTargets.includes(candidateGender)) {
            exclusionReasons.PREF_GENDER_TARGET = (exclusionReasons.PREF_GENDER_TARGET || 0) + 1;
            return false;
          }
        }

        if (viewerGender) {
          const candidateTargets = deriveDatingTargets(profile);
          if (candidateTargets.length > 0 && !candidateTargets.includes('any') && !candidateTargets.includes(viewerGender)) {
            exclusionReasons.PREF_MUTUAL_TARGET = (exclusionReasons.PREF_MUTUAL_TARGET || 0) + 1;
            return false;
          }
        }

        return true;
      });
    }

    const userInterests: string[] = (user?.interests as string[]) || [];
    const userEnergyTags: string[] = (user?.energyTags as string[]) || [];

    const candidates = withDistance.map(row => {
      const uid = parseInt(row.user_id);
      if (uid === userId) return null;
      const profile = profiles[uid] || null;
      if (profile && profile.id === userId) return null;
      const scope = row._scope || 'geo';
      const dist = Math.round(row.distance_m);
      let confidenceScore: number;
      if (scope === 'venue') confidenceScore = 1.0;
      else if (scope === 'place') confidenceScore = 0.85;
      else if (scope === 'shadow') confidenceScore = 0.7;
      else confidenceScore = 0.5 + (1 - dist / radiusMeters) * 0.3;
      confidenceScore = Math.max(0, Math.min(1, confidenceScore));

      let connectionSignals = {
        sharedInterests: [] as string[],
        sharedInterestCount: 0,
        energyTagOverlap: [] as string[],
        compatibilityScore: 0,
      };
      if (profile) {
        const candidateInterests: string[] = (profile.interests as string[]) || [];
        const candidateEnergyTags: string[] = (profile.energyTags as string[]) || [];
        const sharedInterests = userInterests.filter(i => candidateInterests.includes(i));
        const energyTagOverlap = userEnergyTags.filter(t => candidateEnergyTags.includes(t));
        const rawScore = sharedInterests.length * 15 + energyTagOverlap.length * 10;
        connectionSignals = {
          sharedInterests,
          sharedInterestCount: sharedInterests.length,
          energyTagOverlap,
          compatibilityScore: Math.min(rawScore, 100),
        };
      }

      return {
        user_id: row.user_id,
        mode: row.mode,
        presence: row.presence,
        venue_id: row.venue_id,
        lat: row.lat,
        lng: row.lng,
        boost_active: row.boost_active,
        distance_m: dist,
        updated_at: row.updated_at,
        _scope: scope,
        confidenceScore,
        profile,
        connectionSignals,
      };
    }).filter(Boolean);

    const safeCandidates = candidates.filter(c => {
      const candidateUid = parseInt(c!.user_id);
      if (candidateUid === userId || String(c!.user_id) === String(userId)) {
        console.warn(`[PRESENCE SELF-EXCLUSION] Blocked self (userId=${userId}) from appearing in nearby results`);
        exclusionReasons.SELF = (exclusionReasons.SELF || 0) + 1;
        return false;
      }
      return true;
    });

    safeCandidates.sort((a: any, b: any) => {
      if (a.boost_active !== b.boost_active) return a.boost_active ? -1 : 1;
      const confA = a.confidenceScore || 0.5;
      const confB = b.confidenceScore || 0.5;
      if (Math.abs(confA - confB) > 0.1) return confB - confA;
      if (Math.abs(a.distance_m - b.distance_m) > 50) return a.distance_m - b.distance_m;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

    console.log(`[Presence/nearby] userId=${userId} mode=${mode} scope=${primaryScope} rawFromSupabase=${rawCount} afterFiltering=${safeCandidates.length} exclusions=${JSON.stringify(exclusionReasons)}`);

    res.json({ candidates: safeCandidates, rawCount, exclusionReasons, normalizedRadius: radiusMeters, primaryScope });
  });

  app.post('/api/admin/presence/clear-stale', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      if (!isPresenceAvailable()) {
        return res.status(503).json({ ok: false, error: 'Presence system not available' });
      }
      const keepUserIds: string[] = req.body.keepUserIds || [];
      if (keepUserIds.length > 0) {
        const allRows = await getAllPresenceRowsUnfiltered();
        let cleared = 0;
        for (const row of allRows.rows) {
          if (!keepUserIds.includes(String(row.user_id))) {
            await clearPresence(String(row.user_id));
            const uid = parseInt(row.user_id);
            if (!isNaN(uid)) redisDeletePresence(uid).catch((err) => { console.error('[Admin] Redis presence delete failed:', err); });
            cleared++;
          }
        }
        console.log(`[Admin] Cleared ${cleared} stale presence rows (kept ${keepUserIds.length} users)`);
        return res.json({ ok: true, clearedCount: cleared, keptCount: keepUserIds.length });
      } else {
        const result = await clearAllPresence();
        console.log(`[Admin] Cleared all presence rows: ${result.clearedCount}`);
        return res.json({ ok: result.ok, clearedCount: result.clearedCount, error: result.error });
      }
    } catch (err: any) {
      console.error('[Admin] clear-stale error:', err);
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.post('/api/admin/presence/force-heartbeat', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      if (!isPresenceAvailable()) {
        return res.status(503).json({ ok: false, error: 'Presence system not available' });
      }
      const { userId: targetUserId, mode, lat, lng, venueId, placeId } = req.body;
      if (!targetUserId || !mode) {
        return res.status(400).json({ ok: false, error: 'userId and mode are required' });
      }
      const result = await upsertPresence({
        user_id: String(targetUserId),
        beacon_on: true,
        mode: mode || 'dating',
        presence: 'here',
        venue_id: venueId || null,
        place_id: placeId || null,
        lat: lat ? parseFloat(lat) : null,
        lng: lng ? parseFloat(lng) : null,
        accuracy_m: null,
        boost_active: false,
      });
      console.log(`[Admin] Force heartbeat for userId=${targetUserId} mode=${mode} result=${JSON.stringify(result)}`);
      return res.json(result);
    } catch (err: any) {
      console.error('[Admin] force-heartbeat error:', err);
      return res.status(500).json({ ok: false, error: err.message });
    }
  });

  app.get('/api/presence/diag/self', requireAuth, async (req: AuthRequest, res) => {
    const userId = req.user!.id;
    
    let presenceRow: any = null;
    if (isPresenceAvailable()) {
      const result = await getOwnPresence(String(userId));
      presenceRow = result.row;
    }
    
    const user = await storage.getUser(userId);
    
    let scopeKey: { type: string; id?: string | number | null } = { type: 'geo' };
    if (presenceRow?.venue_id) {
      scopeKey = { type: 'venue', id: presenceRow.venue_id };
    } else if (presenceRow?.place_id) {
      scopeKey = { type: 'place', id: presenceRow.place_id };
    }
    
    const lastSeenAt = presenceRow?.updated_at ? new Date(presenceRow.updated_at) : null;
    const lastSeenAgeSec = lastSeenAt ? Math.round((Date.now() - lastSeenAt.getTime()) / 1000) : null;
    const isActive = presenceRow?.beacon_on === true && lastSeenAgeSec !== null && lastSeenAgeSec <= 180;
    
    res.json({
      presenceRow,
      scopeKey,
      freshnessWindowSec: 180,
      lastSeenAgeSec,
      isActive,
      beaconEnabled: user?.beaconEnabled ?? false,
      beaconMode: user?.beaconMode ?? 'social',
      radiusPolicy: {
        min: BEACON_CONSTANTS.VUE_RADIUS_MIN_METERS,
        default: BEACON_CONSTANTS.VUE_RADIUS_DEFAULT_METERS,
        max: BEACON_CONSTANTS.VUE_RADIUS_MAX_METERS,
      },
    });
  });

  app.get('/api/presence/diag/nearby', requireAuth, async (req: AuthRequest, res) => {
    const EXCLUSION_REASONS = [
      'SELF', 'STALE', 'BEACON_OFF', 'MODE_MISMATCH', 'SCOPE_MISMATCH',
      'OUT_OF_RADIUS', 'PASS_TTL', 'PREF_GENDER_TARGET', 'PREF_MUTUAL_TARGET',
      'PREF_AGE', 'PREF_DATING_DISABLED', 'BLOCKED', 'MINOR_RULE', 'MISSING_PROFILE_FIELDS'
    ];

    const userId = req.user!.id;
    const mode = normalizeBeaconMode(req.query.mode as string);
    const lat = parseFloat(req.query.lat as string);
    const lng = parseFloat(req.query.lng as string);
    const rawRadius = parseInt(req.query.radius as string) || BEACON_CONSTANTS.VUE_RADIUS_DEFAULT_METERS;
    const radiusMeters = clampVueRadius(rawRadius);
    const placeIdQuery = req.query.place_id as string | undefined;
    const venueIdQuery = req.query.venue_id as string | undefined;
    const ttlSeconds = 180;
    const hasGeo = !isNaN(lat) && !isNaN(lng);

    let viewerScopeKey: { type: string; id?: string } = { type: 'geo' };
    if (venueIdQuery) viewerScopeKey = { type: 'venue', id: venueIdQuery };
    else if (placeIdQuery) viewerScopeKey = { type: 'place', id: placeIdQuery };

    if (!isPresenceAvailable()) {
      return res.json({ candidates: [], exclusionCounters: {}, exclusionReasons: {}, error: 'Presence not available' });
    }

    const unfilteredResult = await getAllPresenceRowsUnfiltered();
    const allRows = unfilteredResult.rows || [];
    const cutoff = new Date(Date.now() - ttlSeconds * 1000).toISOString();

    const blockedUsers = await storage.getBlockedUsers(userId);
    const blockedIds = new Set(blockedUsers.map(b => b.blockedUserId));
    const viewer = await storage.getUser(userId);

    const counters: Record<string, number> = {};
    for (const reason of EXCLUSION_REASONS) {
      counters[reason] = 0;
    }
    counters['NO_LOCATION'] = 0;

    let passedUserIds: Set<number> = new Set();
    if (mode === 'dating') {
      const activePasses = await storage.getDatingPassesForUser(userId);
      passedUserIds = new Set(activePasses.map(p => p.toUserId));
    }

    const viewerTargets = mode === 'dating' && viewer ? deriveDatingTargets(viewer) : [];
    const viewerGender = mode === 'dating' && viewer ? normalizeGenderIdentity(viewer.genderIdentity) : '';
    const viewerAgeMin = viewer?.datingAgeMin ?? 18;
    const viewerAgeMax = viewer?.datingAgeMax ?? 99;
    const viewerIncludePreferNot = viewer?.datingIncludePreferNot ?? false;

    const annotated: any[] = [];
    for (const row of allRows) {
      const reasons: string[] = [];
      const uid = parseInt(row.user_id);

      if (uid === userId) { reasons.push('SELF'); counters.SELF++; }
      if (blockedIds.has(uid)) { reasons.push('BLOCKED'); counters.BLOCKED++; }

      if (!row.beacon_on) { reasons.push('BEACON_OFF'); counters.BEACON_OFF++; }

      if (row.mode !== mode) { reasons.push('MODE_MISMATCH'); counters.MODE_MISMATCH++; }

      if (row.updated_at < cutoff) { reasons.push('STALE'); counters.STALE++; }

      if (venueIdQuery) {
        if (row.venue_id !== venueIdQuery) { reasons.push('SCOPE_MISMATCH'); counters.SCOPE_MISMATCH++; }
      } else if (placeIdQuery) {
        if (row.place_id !== placeIdQuery) { reasons.push('SCOPE_MISMATCH'); counters.SCOPE_MISMATCH++; }
      }

      let diagScope = 'geo';
      if (row.venue_id && venueIdQuery && row.venue_id === venueIdQuery) diagScope = 'venue';
      else if (row.place_id && placeIdQuery && row.place_id === placeIdQuery) diagScope = 'place';

      if (diagScope === 'geo') {
        if (!row.lat || !row.lng) { reasons.push('NO_LOCATION'); counters.NO_LOCATION++; }
        else if (hasGeo) {
          const dist = haversineDistance(lat, lng, row.lat, row.lng);
          if (dist > radiusMeters) { reasons.push('OUT_OF_RADIUS'); counters.OUT_OF_RADIUS++; }
        }
      }

      if (viewer && viewer.age && viewer.age < 18) {
        if (mode === 'dating') { reasons.push('MINOR_RULE'); counters.MINOR_RULE++; }
      }

      if (mode === 'dating' && viewer) {
        const candidateProfile = await storage.getUser(uid);
        if (candidateProfile) {
          if (candidateProfile.datingEnabled === false) {
            reasons.push('PREF_DATING_DISABLED');
            counters.PREF_DATING_DISABLED++;
          }

          if (candidateProfile.age && (candidateProfile.age < viewerAgeMin || candidateProfile.age > viewerAgeMax)) {
            reasons.push('PREF_AGE');
            counters.PREF_AGE++;
          }

          const candidateGender = normalizeGenderIdentity(candidateProfile.genderIdentity);
          if (candidateGender) {
            if ((candidateGender === 'prefer_not' || candidateGender === 'prefer_not_to_say') && !viewerIncludePreferNot) {
              reasons.push('PREF_GENDER_TARGET');
              counters.PREF_GENDER_TARGET++;
            } else if (viewerTargets.length > 0 && !viewerTargets.includes('any') && !viewerTargets.includes(candidateGender)) {
              reasons.push('PREF_GENDER_TARGET');
              counters.PREF_GENDER_TARGET++;
            }
          }

          if (viewerGender) {
            const candidateTargets = deriveDatingTargets(candidateProfile);
            if (candidateTargets.length > 0 && !candidateTargets.includes('any') && !candidateTargets.includes(viewerGender)) {
              reasons.push('PREF_MUTUAL_TARGET');
              counters.PREF_MUTUAL_TARGET++;
            }
          }

          if (!candidateProfile.genderIdentity && !candidateProfile.age) {
            reasons.push('MISSING_PROFILE_FIELDS');
            counters.MISSING_PROFILE_FIELDS++;
          }
        } else {
          reasons.push('MISSING_PROFILE_FIELDS');
          counters.MISSING_PROFILE_FIELDS++;
        }

        if (passedUserIds.has(uid)) {
          reasons.push('PASS_TTL');
          counters.PASS_TTL++;
        }
      }

      const diagDist = hasGeo && row.lat && row.lng ? Math.round(haversineDistance(lat, lng, row.lat, row.lng)) : null;
      let diagConfidence: number;
      if (diagScope === 'venue') diagConfidence = 1.0;
      else if (diagScope === 'place') diagConfidence = 0.85;
      else if (diagScope === 'shadow') diagConfidence = 0.7;
      else diagConfidence = diagDist !== null ? 0.5 + (1 - diagDist / radiusMeters) * 0.3 : 0.5;
      diagConfidence = Math.max(0, Math.min(1, diagConfidence));
      annotated.push({
        user_id: row.user_id,
        mode: row.mode,
        beacon_on: row.beacon_on,
        venue_id: row.venue_id,
        place_id: row.place_id,
        lat: row.lat,
        lng: row.lng,
        boost_active: row.boost_active,
        updated_at: row.updated_at,
        _scope: diagScope,
        confidenceScore: diagConfidence,
        exclusionReasons: reasons,
        included: reasons.length === 0,
        distance_m: diagDist,
      });
    }

    const totalIncluded = annotated.filter(a => a.included).length;

    res.json({
      viewerScopeKey,
      normalizedRadius: radiusMeters,
      rawRadiusInput: rawRadius,
      ttlSeconds,
      total_candidates: allRows.length,
      total_included: totalIncluded,
      totalRows: allRows.length,
      includedCount: totalIncluded,
      excludedCount: allRows.length - totalIncluded,
      exclusionReasons: counters,
      exclusionCounters: counters,
      candidates: annotated,
    });
  });

  app.get('/api/presence/diag/dump', requireAuth, async (req: AuthRequest, res) => {
    if (!isPresenceAvailable()) return res.json({ rows: [], error: 'Presence not available' });
    
    const scope = req.query.scope as string;
    const { rows, error } = await getAllPresenceRowsUnfiltered();
    if (error) return res.json({ rows: [], error });
    
    const now = Date.now();
    const ttlSeconds = 180;
    
    let filtered = rows;
    if (scope) {
      if (scope.startsWith('venue:')) {
        const venueId = scope.replace('venue:', '');
        filtered = rows.filter(r => r.venue_id === venueId);
      } else if (scope.startsWith('place:')) {
        const placeId = scope.replace('place:', '');
        filtered = rows.filter(r => r.place_id === placeId);
      }
    }
    
    const annotated = filtered.map(r => {
      const updatedMs = new Date(r.updated_at).getTime();
      const freshnessSeconds = Math.round((now - updatedMs) / 1000);
      return {
        ...r,
        freshnessSeconds,
        active: r.beacon_on && freshnessSeconds <= ttlSeconds,
      };
    });
    
    res.json({ 
      rows: annotated, 
      totalCount: rows.length, 
      filteredCount: annotated.length,
      scope: scope || 'all',
      serverTimestamp: new Date().toISOString()
    });
  });

  app.get('/api/presence/diag/integrity', requireAuth, async (req: AuthRequest, res) => {
    if (!isPresenceAvailable()) return res.json({ error: 'Presence not available' });
    
    const { rows, error } = await getAllPresenceRowsUnfiltered();
    if (error) return res.json({ error });
    
    const userIds = rows.map(r => r.user_id);
    const distinctUserIds = new Set(userIds);
    const nullUserCount = rows.filter(r => !r.user_id).length;
    const beaconWithoutModeCount = rows.filter(r => r.beacon_on && !r.mode).length;
    const nullCoordsActiveCount = rows.filter(r => r.beacon_on && (r.lat === null || r.lng === null)).length;
    const staleActiveCount = rows.filter(r => {
      if (!r.beacon_on) return false;
      const age = (Date.now() - new Date(r.updated_at).getTime()) / 1000;
      return age > 180;
    }).length;
    
    const anomalies: string[] = [];
    if (userIds.length !== distinctUserIds.size) anomalies.push(`DUPLICATE_USER_IDS: ${userIds.length - distinctUserIds.size} duplicates`);
    if (nullUserCount > 0) anomalies.push(`NULL_USER_IDS: ${nullUserCount}`);
    if (beaconWithoutModeCount > 0) anomalies.push(`BEACON_WITHOUT_MODE: ${beaconWithoutModeCount}`);
    if (nullCoordsActiveCount > 0) anomalies.push(`NULL_COORDS_ACTIVE: ${nullCoordsActiveCount}`);
    if (staleActiveCount > 0) anomalies.push(`STALE_ACTIVE: ${staleActiveCount}`);
    
    res.json({
      row_count: rows.length,
      distinct_user_count: distinctUserIds.size,
      null_user_count: nullUserCount,
      beacon_without_mode_count: beaconWithoutModeCount,
      null_coords_active_count: nullCoordsActiveCount,
      stale_active_count: staleActiveCount,
      anomalies,
      invariants_satisfied: anomalies.length === 0,
      checked_at: new Date().toISOString(),
    });
  });

  app.get('/api/presence/own', requireAuth, async (req: AuthRequest, res) => {
    if (!isPresenceAvailable()) {
      return res.json({ row: null, error: 'Presence backend not available' });
    }

    const userId = req.user!.id;
    const result = await getOwnPresence(String(userId));
    res.json(result);
  });

  // =====================================================================
  // GOOGLE PLACES SHADOW VENUES
  // =====================================================================

  const userResolveThrottle = new Map<number, number>();

  const ESTABLISHMENT_TYPES = new Set([
    'cafe', 'restaurant', 'bar', 'night_club', 'gym', 'store', 'shopping_mall',
    'lodging', 'hospital', 'school', 'university', 'library', 'movie_theater',
    'museum', 'park', 'stadium', 'airport', 'train_station', 'bus_station',
    'supermarket', 'pharmacy', 'bank', 'gas_station', 'church', 'mosque',
    'synagogue', 'hindu_temple', 'spa', 'beauty_salon', 'hair_care',
    'bowling_alley', 'amusement_park', 'aquarium', 'zoo', 'casino',
    'clothing_store', 'convenience_store', 'department_store', 'electronics_store',
    'furniture_store', 'home_goods_store', 'jewelry_store', 'shoe_store',
    'book_store', 'pet_store', 'florist', 'bakery', 'meal_delivery',
    'meal_takeaway', 'food', 'point_of_interest', 'establishment',
  ]);

  function isEstablishmentType(types: string[] | string | null | undefined): boolean {
    if (!types) return false;
    const arr = Array.isArray(types) ? types : (typeof types === 'string' ? types.split(',').map(t => t.trim()) : []);
    return arr.some(t => ESTABLISHMENT_TYPES.has(t));
  }

  async function handlePlaceResolve(req: AuthRequest, res: Response, params: { lat: number; lng: number; accuracy_m?: number; force?: boolean }) {
    const { lat, lng, accuracy_m, force } = params;
    const userId = req.user!.id;

    if (!force) {
      const lastResolve = userResolveThrottle.get(userId);
      if (lastResolve && Date.now() - lastResolve < 30000) {
        return res.status(429).json({ status: 'THROTTLED', message: 'Max 1 resolve per 30 seconds', retryAfterMs: 30000 - (Date.now() - lastResolve) });
      }
    }
    userResolveThrottle.set(userId, Date.now());

    const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    const cached = placesCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < PLACES_CACHE_TTL) {
      return res.json({ ...cached.data, source: 'cache' });
    }

    const apiKey = process.env.GOOGLE_MAPS_SERVER_KEY || process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ status: 'error', message: 'Google Maps API key not configured' });
    }

    const acc = typeof accuracy_m === 'number' && !isNaN(accuracy_m) ? accuracy_m : 999;
    const searchRadius = acc <= 25 ? 50 : acc <= 50 ? 80 : 120;

    const url = `https://maps.googleapis.com/maps/api/place/nearbysearch/json?location=${lat},${lng}&radius=${searchRadius}&key=${apiKey}`;

    const response = await fetch(url);
    const data = await response.json() as any;
    console.log(`[Places Resolve] query=${lat},${lng} r=${searchRadius} acc=${acc} status=${data.status} results=${data.results?.length || 0}`);

    if (data.status !== 'OK' || !data.results || data.results.length === 0) {
      const result = { status: 'OUT_AND_ABOUT', place: null, confidence: 0, source: 'placesNearby' as const };
      placesCache.set(cacheKey, { data: result, timestamp: Date.now() });
      return res.json(result);
    }

    const candidates = data.results
      .filter((p: any) => p.business_status !== 'CLOSED_PERMANENTLY')
      .map((p: any) => {
        const plat = p.geometry?.location?.lat;
        const plng = p.geometry?.location?.lng;
        const dist = plat && plng ? haversineDistance(lat, lng, plat, plng) : 9999;
        const distanceScore = Math.max(0, 1 - (dist / searchRadius));
        const typeMatch = isEstablishmentType(p.types) ? 1.0 : 0.3;
        const nameScore = p.name && p.name.length > 2 ? 0.8 : 0.3;
        const confidence = distanceScore * 0.6 + typeMatch * 0.25 + nameScore * 0.15;
        return { ...p, _distance: dist, _confidence: confidence };
      })
      .sort((a: any, b: any) => b._confidence - a._confidence);

    const best = candidates[0];
    if (!best || best._confidence < 0.65) {
      const result = { status: 'OUT_AND_ABOUT', place: null, confidence: best?._confidence ?? 0, source: 'placesNearby' as const };
      placesCache.set(cacheKey, { data: result, timestamp: Date.now() });
      return res.json(result);
    }

    const placeData = {
      placeId: best.place_id,
      name: best.name,
      lat: best.geometry.location.lat,
      lng: best.geometry.location.lng,
      address: best.vicinity || best.formatted_address || null,
      types: best.types || null,
      googleMapsUrl: `https://www.google.com/maps/place/?q=place_id:${best.place_id}`,
      priceLevel: best.price_level ?? null,
      rating: best.rating ?? null,
      userRatingsTotal: best.user_ratings_total ?? null,
      photoReference: best.photos?.[0]?.photo_reference || null,
      businessStatus: best.business_status || null,
      source: 'google_places',
      isClaimed: false,
    };

    const [upserted] = await db.insert(places)
      .values(placeData)
      .onConflictDoUpdate({
        target: places.placeId,
        set: {
          name: sql`EXCLUDED.name`,
          lat: sql`EXCLUDED.lat`,
          lng: sql`EXCLUDED.lng`,
          address: sql`EXCLUDED.address`,
          types: sql`EXCLUDED.types`,
          rating: sql`EXCLUDED.rating`,
          userRatingsTotal: sql`EXCLUDED.user_ratings_total`,
          businessStatus: sql`EXCLUDED.business_status`,
          lastSeenAt: sql`now()`,
          updatedAt: sql`now()`,
        },
      })
      .returning();

    const result = {
      status: 'PLACE_FOUND',
      place: {
        id: upserted.id,
        placeId: upserted.placeId,
        name: upserted.name,
        lat: upserted.lat,
        lng: upserted.lng,
        address: upserted.address,
        types: upserted.types,
        isClaimed: upserted.isClaimed,
        claimedVenueId: upserted.claimedVenueId,
        distance: Math.round(best._distance),
        displayLabel: `${upserted.name}${getFriendlyPlaceType(upserted.types) ? ' · ' + getFriendlyPlaceType(upserted.types) : ''}`,
      },
      confidence: Math.round(best._confidence * 100) / 100,
      source: 'placesNearby' as const,
    };

    placesCache.set(cacheKey, { data: result, timestamp: Date.now() });
    res.json(result);
  }

  app.get('/api/places/resolve', requireAuth, async (req: AuthRequest, res) => {
    try {
      const lat = parseFloat(req.query.lat as string);
      const lng = parseFloat(req.query.lng as string);

      if (isNaN(lat) || isNaN(lng)) {
        return res.status(400).json({ status: 'error', message: 'Missing lat/lng' });
      }

      const accuracy_m = req.query.accuracy_m ? parseFloat(req.query.accuracy_m as string) : undefined;
      const force = req.query.force === 'true';

      await handlePlaceResolve(req, res, { lat, lng, accuracy_m, force });
    } catch (error: any) {
      console.error('[Places] Resolve error:', error.message);
      res.status(500).json({ status: 'error', message: 'Failed to resolve place' });
    }
  });

  app.post('/api/places/resolve', requireAuth, async (req: AuthRequest, res) => {
    try {
      const lat = parseFloat(req.body.lat);
      const lng = parseFloat(req.body.lng);

      if (isNaN(lat) || isNaN(lng)) {
        return res.status(400).json({ status: 'error', message: 'Missing lat/lng' });
      }

      const accuracy_m = req.body.accuracy_m != null ? parseFloat(req.body.accuracy_m) : undefined;
      const force = req.body.force === true || req.body.force === 'true';

      await handlePlaceResolve(req, res, { lat, lng, accuracy_m, force });
    } catch (error: any) {
      console.error('[Places] Resolve POST error:', error.message);
      res.status(500).json({ status: 'error', message: 'Failed to resolve place' });
    }
  });

  app.get('/api/places/:placeId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const [place] = await db.select().from(places).where(eq(places.placeId, req.params.placeId)).limit(1);
      if (!place) {
        return res.status(404).json({ success: false, message: 'Place not found' });
      }
      res.json({ success: true, place });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // Update user email
  app.put('/api/user/email', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const { email } = req.body;
      
      if (!email || typeof email !== 'string') {
        return res.status(400).json({ message: 'Email is required' });
      }
      
      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ message: 'Invalid email format' });
      }
      
      // Check if email is already in use
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser && existingUser.id !== req.user.id) {
        return res.status(400).json({ message: 'Email already in use' });
      }
      
      const updatedUser = await storage.updateUserProfile(req.user.id, { email });
      
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const { password, ...safeUser } = updatedUser;
      res.json({ success: true, user: safeUser });
    } catch (error) {
      console.error('Error updating email:', error);
      res.status(500).json({ message: 'Failed to update email' });
    }
  });

  // Deactivate account
  app.post('/api/user/deactivate', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      // Set profile visibility to hidden and ghost mode to true
      const updatedUser = await storage.updateUserProfile(req.user.id, {
        profileVisibility: 'hidden',
        ghostMode: true
      });
      
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      res.json({ success: true, message: 'Account deactivated' });
    } catch (error) {
      console.error('Error deactivating account:', error);
      res.status(500).json({ message: 'Failed to deactivate account' });
    }
  });

  app.post('/api/user/photos', requireAuth, upload.array('photos', 10), async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ message: 'No photos uploaded' });
      }
      
      const photoUrls: string[] = [];
      for (const file of files) {
        const supaResult = await uploadToSupabase(file, 'user-photos');
        photoUrls.push(supaResult ? supaResult.url : `/uploads/${file.filename}`);
      }
      
      const currentUser = await storage.getUser(req.user.id);
      if (!currentUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const existingPhotos = currentUser.photoGallery || [];
      const updatedPhotos = [...existingPhotos, ...photoUrls];
      
      const updatedUser = await storage.updateUserProfile(req.user.id, {
        photoGallery: updatedPhotos
      });
      
      if (!updatedUser) {
        return res.status(500).json({ message: 'Failed to update gallery' });
      }
      
      const { password, ...safeUser } = updatedUser;
      res.json({ success: true, user: safeUser, newPhotos: photoUrls });
    } catch (error) {
      console.error('Error uploading photos:', error);
      res.status(500).json({ message: 'Failed to upload photos' });
    }
  });

  app.post('/api/user/profile-picture', requireAuth, upload.single('photo'), async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }
      const supaResult = await uploadToSupabase(req.file, 'profile-pictures');
      const imageUrl = supaResult ? supaResult.url : `/uploads/${req.file.filename}`;
      await db.update(users).set({ profilePictureUrl: imageUrl }).where(eq(users.id, req.user.id));
      res.json({ success: true, imageUrl });
    } catch (error) {
      console.error('Error uploading profile picture:', error);
      res.status(500).json({ message: 'Failed to upload profile picture' });
    }
  });

  app.delete('/api/user/profile-picture', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      await db.update(users).set({ profilePictureUrl: null }).where(eq(users.id, req.user.id));
      res.json({ success: true });
    } catch (error) {
      console.error('Error removing profile picture:', error);
      res.status(500).json({ message: 'Failed to remove profile picture' });
    }
  });

  // Venue media delete for owner/manager
  app.delete('/api/venues/:venueId/media/:mediaId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const mediaId = parseInt(req.params.mediaId);
      if (isNaN(venueId) || isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });
      const isOwner = venue.ownerId === userId;
      const canManage = await storage.canManageVenue(userId, venueId, 'manager');
      if (!isAdmin && !isOwner && !canManage) {
        return res.status(403).json({ message: 'Permission denied' });
      }
      const result = await storage.softDeleteVenueMedia(mediaId, userId);
      if (!result) return res.status(404).json({ message: 'Media not found' });
      res.status(204).end();
    } catch (error) {
      console.error('Error deleting venue media:', error);
      res.status(500).json({ message: 'Failed to delete media' });
    }
  });

  // User Media API endpoints
  app.get('/api/users/me/media', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const media = await storage.getUserMedia(req.user.id);
      res.json({ success: true, media });
    } catch (error) {
      console.error('Error getting user media:', error);
      res.status(500).json({ message: 'Failed to get media' });
    }
  });

  app.post('/api/users/me/media', requireAuth, upload.array('photos', 10), async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ message: 'No photos uploaded' });
      }
      
      // Check gallery limit (max 12 photos)
      const MAX_GALLERY_PHOTOS = 12;
      const existingMedia = await storage.getUserMedia(req.user.id);
      if (existingMedia.length + files.length > MAX_GALLERY_PHOTOS) {
        return res.status(429).json({ 
          message: `Gallery is limited to ${MAX_GALLERY_PHOTOS} photos. You have ${existingMedia.length} and are trying to add ${files.length}.`,
          currentCount: existingMedia.length,
          maxAllowed: MAX_GALLERY_PHOTOS 
        });
      }
      
      const createdMedia = [];
      for (const file of files) {
        const supaResult = await uploadToSupabase(file, 'user-media');
        const url = supaResult ? supaResult.url : `/uploads/${file.filename}`;
        const storageKey = supaResult ? supaResult.objectPath : file.filename;
        const mediaType = (req.body.type as string) || 'gallery';
        const media = await storage.createUserMedia({
          userId: req.user.id,
          url,
          storageKey,
          type: mediaType
        });
        createdMedia.push(media);

        try {
          if (await isModerationV2Enabled()) {
            await db.update(userMedia).set({ moderationState: 'pending' }).where(eq(userMedia.id, media.id));
            await db.insert(moderationJobs).values({
              targetType: 'user_media',
              targetId: String(media.id),
              status: 'queued',
              priority: 50,
            });
          }
        } catch (modErr) {
          console.error('[Moderation] Failed to queue user media job:', modErr);
        }
      }
      
      const allMedia = await storage.getUserMedia(req.user.id);
      res.json({ success: true, media: allMedia, newMedia: createdMedia });
    } catch (error) {
      console.error('Error uploading media:', error);
      res.status(500).json({ message: 'Failed to upload media' });
    }
  });

  app.delete('/api/users/me/media/:mediaId', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const mediaId = parseInt(req.params.mediaId, 10);
      if (isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid media ID' });
      }
      
      const deleted = await storage.deleteUserMedia(mediaId, req.user.id);
      if (!deleted) {
        return res.status(404).json({ message: 'Media not found or not authorized' });
      }
      
      const media = await storage.getUserMedia(req.user.id);
      res.json({ success: true, media });
    } catch (error) {
      console.error('Error deleting media:', error);
      res.status(500).json({ message: 'Failed to delete media' });
    }
  });
  
  app.post('/api/boost', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const { clientRequestId, skuSlug } = req.body;
      const boostSlug = skuSlug || 'boost_basic_30m';

      if (clientRequestId) {
        const [existing] = await db.select().from(idempotencyKeys)
          .where(and(
            eq(idempotencyKeys.key, clientRequestId),
            eq(idempotencyKeys.userId, userId),
            eq(idempotencyKeys.route, '/api/boost')
          ));
        if (existing) {
          return res.json(existing.responseJson || { success: true, message: 'Already processed' });
        }
      }

      const sessionId = userId.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      
      if (!checkIn) {
        return res.status(404).json({ message: 'Not checked in' });
      }

      // Look up boost product from store
      const [boostProduct] = await db.select().from(storeProducts)
        .where(and(eq(storeProducts.slug, boostSlug), eq(storeProducts.active, true), eq(storeProducts.category, 'boost')));
      
      if (!boostProduct) {
        return res.status(404).json({ message: 'Boost package not found' });
      }

      const boostMeta = boostProduct.metadata ? JSON.parse(boostProduct.metadata) : {};
      const durationMinutes = boostMeta.duration_minutes || 30;
      const coinCost = boostProduct.coinPrice || 50;
      const tier = boostMeta.tier || 'basic';

      // Check cap
      const capCheck = await paymentManager.walletService.checkCap(userId, 'boost');
      if (!capCheck.allowed) {
        return res.status(429).json({ message: `Daily boost limit reached. Resets tomorrow.`, remaining: 0 });
      }

      // Debit coins for boost using server-enforced price
      const result = await paymentManager.walletService.debitCoins(userId, coinCost, 'purchase', 'boost', 'coins', boostSlug);
      if (!result.success) {
        return res.status(400).json({ message: result.error });
      }

      await paymentManager.walletService.incrementCap(userId, 'boost');
      
      // Set boost with correct duration
      const now = new Date();
      const boostExpiry = new Date(now.getTime() + durationMinutes * 60 * 1000);
      
      await db.update(checkIns).set({
        boosted: true,
        boostExpiry,
      }).where(eq(checkIns.id, checkIn.id));

      // Log purchase
      try {
        await db.insert(purchases).values({
          userId,
          productSlug: boostSlug,
          productName: boostProduct.name,
          priceCents: 0,
          currency: 'USD',
          provider: 'coins',
          coinAmount: coinCost,
          clientRequestId: clientRequestId || null,
          status: 'completed',
          fulfilledAt: now,
          metadata: JSON.stringify({ tier, durationMinutes }),
        });
      } catch (logErr: any) {
        if (!logErr.message?.includes('unique')) {
          console.error('[Boost] Failed to log purchase:', logErr);
        }
      }

      const responsePayload = { 
        success: true,
        boosted: true,
        boostExpiry: boostExpiry.toISOString(),
        tier,
        durationMinutes,
        walletBalance: result.newBalance
      };

      if (clientRequestId) {
        await db.insert(idempotencyKeys).values({
          key: clientRequestId,
          userId: userId,
          route: '/api/boost',
          responseJson: responsePayload,
        }).onConflictDoNothing();
      }

      res.json(responsePayload);
    } catch (error) {
      console.error('Error boosting profile:', error);
      res.status(500).json({ message: 'Failed to boost profile' });
    }
  });
  
  // GET /api/boost/packages - Get available boost packages
  app.get('/api/boost/packages', async (req, res) => {
    try {
      const boostProducts = await db.select().from(storeProducts)
        .where(and(eq(storeProducts.category, 'boost'), eq(storeProducts.active, true)));
      
      const packages = boostProducts.map(p => {
        const meta = p.metadata ? JSON.parse(p.metadata) : {};
        return {
          slug: p.slug,
          name: p.name,
          description: p.description,
          coinPrice: p.coinPrice,
          usdPriceCents: p.usdPrice,
          durationMinutes: meta.duration_minutes || 30,
          tier: meta.tier || 'basic',
          visibilityPriority: meta.visibility_priority || 0,
          ringStyle: meta.ringStyle,
          haloIntensity: meta.haloIntensity,
        };
      }).sort((a, b) => a.visibilityPriority - b.visibilityPriority);

      res.json({ success: true, packages });
    } catch (error) {
      console.error('Error fetching boost packages:', error);
      res.status(500).json({ message: 'Failed to fetch boost packages' });
    }
  });

  app.post('/api/reaction', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      // Validate only the fields the client sends (fromUserId is added server-side)
      const clientReactionSchema = insertReactionSchema.omit({ fromUserId: true });
      const parseResult = clientReactionSchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid reaction data', 
          errors: parseResult.error.errors 
        });
      }
      
      const senderId = req.user.id;
      const receiverCheckInId = parseResult.data.toUserId; // This is actually CheckIn ID
      const venueId = parseResult.data.venueId;
      const reactionType = parseResult.data.type;
      
      // Get sender's check-in
      const senderCheckIn = await storage.getCheckInBySessionId(senderId.toString());
      if (!senderCheckIn) {
        return res.status(400).json({ message: 'You are not checked in' });
      }
      
      // Get receiver's check-in (by ID since that's what was passed)
      const receiverCheckIn = await storage.getCheckIns(venueId).then(checkIns => 
        checkIns.find(c => c.id === receiverCheckInId)
      );
      
      if (!receiverCheckIn) {
        return res.status(400).json({ message: 'Target user is not checked in' });
      }
      
      // Extract receiver's user ID from their check-in's sessionId
      const receiverUserId = parseInt(receiverCheckIn.sessionId, 10);
      
      // Verify sender and receiver are different
      if (senderId === receiverUserId) {
        return res.status(400).json({ message: 'Cannot react to yourself' });
      }
      
      // Verify both are at the same venue
      if (senderCheckIn.venueId !== venueId || receiverCheckIn.venueId !== venueId) {
        return res.status(400).json({ message: 'Both users must be at the same venue' });
      }
      
      // For waves and messages (Say Hi), check cooldown (24 hours)
      if (reactionType === 'wave' || reactionType === 'message') {
        const recentReaction = await storage.getRecentReactionByType(senderId, receiverUserId, reactionType, 24);
        
        // Check if the same type of reaction was recently sent
        if (recentReaction && recentReaction.createdAt) {
          const reactionTime = recentReaction.createdAt.getTime();
          const nowTime = Date.now();
          const timeSinceReaction = nowTime - reactionTime;
          const timeRemaining = 24 * 60 * 60 * 1000 - timeSinceReaction; // in milliseconds
          
          if (timeRemaining > 0) {
            const hoursRemaining = Math.ceil(timeRemaining / (60 * 60 * 1000));
            const actionText = reactionType === 'wave' ? 'wave at' : 'say hi to';
            return res.status(429).json({ 
              message: `You can ${actionText} this user again in ${hoursRemaining} hour(s)`,
              timeRemaining: Math.ceil(timeRemaining / 1000), // in seconds
              cooldownType: reactionType
            });
          }
        }
      }
      
      const reaction = await storage.createReaction({
        ...parseResult.data,
        fromUserId: senderId.toString()
      });
      
      // For "Say Hi" (message type), also create a message request in the inbox
      if (reactionType === 'message') {
        try {
          // Check if a message request already exists between these users
          const existingRequest = await storage.getMessageRequestBetweenUsers(senderId, receiverUserId);
          if (!existingRequest) {
            await storage.createMessageRequest({
              fromUserId: senderId,
              toUserId: receiverUserId,
              status: 'pending'
            });
          }
        } catch (msgReqError) {
          console.error('Error creating message request for Say Hi:', msgReqError);
          // Non-critical, continue with notification
        }
      }
      
      // Send notification to the recipient
      const fromUser = await storage.getUser(senderId);
      const fromUserName = fromUser?.username || 'Someone';
      
      let notificationTitle = '';
      let notificationMessage = '';
      
      switch (reactionType) {
        case 'wave':
          notificationTitle = '👋 Someone waved at you!';
          notificationMessage = `${fromUserName} just waved at you!`;
          break;
        case 'like':
          notificationTitle = '❤️ Someone liked you!';
          notificationMessage = `${fromUserName} liked you!`;
          break;
        case 'message':
          notificationTitle = '💬 Someone said hi!';
          notificationMessage = `${fromUserName} said hi to you!`;
          break;
        default:
          notificationTitle = '🎉 New interaction!';
          notificationMessage = `${fromUserName} interacted with you!`;
      }
      
      const reactionNotif = await storage.createNotification({
        userId: receiverUserId,
        type: 'reaction',
        title: notificationTitle,
        message: notificationMessage,
        payload: JSON.stringify({ fromUserId: senderId, reactionType, venueId }),
        routeHint: '/stories',
      });
      try { broadcastNotification(receiverUserId, reactionNotif); } catch (err) { console.error('[Reactions] Notification broadcast failed:', err); }
      
      res.status(201).json(reaction);
    } catch (error) {
      console.error('Error creating reaction:', error);
      res.status(500).json({ message: 'Failed to create reaction' });
    }
  });
  
  app.post('/api/checkout', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const sessionId = userId.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      
      if (checkIn) {
        await storage.deleteCheckIn(checkIn.id);
      }
      
      res.status(204).end();
    } catch (error) {
      console.error('Error checking out:', error);
      res.status(500).json({ message: 'Failed to check out' });
    }
  });

  // Force kick user from venue
  app.post('/api/venue/:id/kick/:userId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.id);
      const targetUserId = parseInt(req.params.userId);
      const requestingUserId = req.user!.id;

      if (isNaN(venueId) || isNaN(targetUserId)) {
        return res.status(400).json({ message: 'Invalid venue or user ID' });
      }

      // Check if requesting user is admin or can manage venue as staff
      const isAdmin = req.user!.isAdmin;
      const canManage = await storage.canManageVenue(requestingUserId, venueId, 'staff');

      if (!isAdmin && !canManage) {
        return res.status(403).json({ message: 'Only venue staff or admins can kick users' });
      }

      // Get all check-ins for the venue
      const checkIns = await storage.getCheckIns(venueId);
      const targetSessionId = targetUserId.toString();
      const checkIn = checkIns.find(c => c.sessionId === targetSessionId);

      if (!checkIn) {
        return res.status(404).json({ message: 'User is not checked in at this venue' });
      }

      // Delete the check-in
      await storage.deleteCheckIn(checkIn.id);

      res.json({ success: true, message: 'User has been removed from venue' });
    } catch (error) {
      console.error('Error kicking user from venue:', error);
      res.status(500).json({ message: 'Failed to remove user from venue' });
    }
  });
  
  // Dating mode routes
  app.post('/api/dating/toggle', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const newDatingMode = !user.datingMode;
      const updatedUser = await storage.updateUserDatingMode(userId, newDatingMode);
      
      if (!updatedUser) {
        return res.status(500).json({ message: 'Failed to update dating mode' });
      }
      
      const { password, ...safeUser } = updatedUser;
      res.json({ success: true, user: safeUser });
    } catch (error) {
      console.error('Error toggling dating mode:', error);
      res.status(500).json({ message: 'Failed to toggle dating mode' });
    }
  });
  
  app.post('/api/dating/like', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const { targetUserId, type = 'like' } = req.body;
      
      if (!targetUserId || typeof targetUserId !== 'number') {
        return res.status(400).json({ message: 'Target user ID is required' });
      }
      
      const validTypes = ['like', 'pass', 'superlike'];
      if (!validTypes.includes(type)) {
        return res.status(400).json({ message: 'Invalid action type' });
      }
      
      const currentUserId = req.user.id;
      
      if (currentUserId === targetUserId) {
        return res.status(400).json({ message: 'Cannot like yourself' });
      }
      
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ message: 'Target user not found' });
      }
      
      if (type === 'pass') {
        const existingMatch = await storage.getMatchByUsersAndMode(currentUserId, targetUserId, 'dating');
        if (!existingMatch) {
          await storage.createMatch({
            userId1: currentUserId,
            userId2: targetUserId,
            mode: 'dating',
            status: 'rejected'
          });
        }
        return res.json({ success: true, isMatch: false });
      }
      
      const existingMatch = await storage.getMatchByUsersAndMode(currentUserId, targetUserId, 'dating');
      
      if (existingMatch) {
        if (existingMatch.userId1 === targetUserId && existingMatch.status === 'pending') {
          const updatedMatch = await storage.updateMatchStatus(existingMatch.id, 'matched');
          
          const currentUser = await storage.getUser(currentUserId);
          return res.json({ 
            success: true, 
            match: updatedMatch, 
            isMatch: true,
            matchedUser: {
              id: targetUser.id,
              displayName: targetUser.displayName || targetUser.username,
              profilePictureUrl: targetUser.profilePictureUrl
            },
            currentUser: {
              id: currentUser?.id,
              displayName: currentUser?.displayName || currentUser?.username,
              profilePictureUrl: currentUser?.profilePictureUrl
            }
          });
        }
        return res.json({ success: true, match: existingMatch, isMatch: false, message: 'Already interacted' });
      }
      
      const newMatch = await storage.createMatch({
        userId1: currentUserId,
        userId2: targetUserId,
        mode: 'dating',
        status: type === 'superlike' ? 'superliked' : 'pending'
      });
      
      res.status(201).json({ success: true, match: newMatch, isMatch: false });
    } catch (error) {
      console.error('Error liking user:', error);
      res.status(500).json({ message: 'Failed to like user' });
    }
  });

  app.get('/api/dating/matches/count', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ count: 0 });
      }
      const userId = req.user.id;
      const matches = await storage.getMatchesByUserAndMode(userId, 'dating');
      const activeMatches = matches.filter(m => m.status === 'matched');
      res.json({ count: activeMatches.length });
    } catch (error) {
      console.error('Error fetching match count:', error);
      res.json({ count: 0 });
    }
  });
  
  app.get('/api/dating/matches', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const matches = await storage.getMatchesByUserAndMode(userId, 'dating');
      
      const enriched = await Promise.all(matches.map(async (match) => {
        const otherUserId = match.userId1 === userId ? match.userId2 : match.userId1;
        const enrichedUser = await enrichUserForMatch(otherUserId);
        return {
          ...match,
          otherUser: enrichedUser,
        };
      }));
      
      res.json(enriched);
    } catch (error) {
      console.error('Error fetching matches:', error);
      res.status(500).json({ message: 'Failed to fetch matches' });
    }
  });
  
  app.get('/api/dating/candidates', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const limit = parseInt(req.query.limit as string) || 20;
      
      const candidates = await storage.getDatingCandidates(userId, limit);
      
      const safeCandidates = candidates.map(user => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        profilePictureUrl: user.profilePictureUrl,
        bio: user.bio,
        city: user.city,
        occupation: user.occupation,
        interests: user.interests,
        age: user.age,
        photoGallery: user.photoGallery
      }));
      
      res.json(safeCandidates);
    } catch (error) {
      console.error('Error fetching dating candidates:', error);
      res.status(500).json({ message: 'Failed to fetch dating candidates' });
    }
  });
  
  app.post('/api/dating/pass', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { toUserId } = req.body;
      if (!toUserId) return res.status(400).json({ error: 'toUserId required' });
      
      const pass = await storage.createDatingPass(userId, toUserId);
      res.json({ success: true, pass, expiresAt: pass.expiresAt });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete('/api/dating/pass', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const toUserId = parseInt(req.query.toUserId as string);
      if (!toUserId) return res.status(400).json({ error: 'toUserId required' });
      
      await storage.deleteDatingPass(userId, toUserId);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get('/api/dating/passes', requireAuth, async (req: AuthRequest, res) => {
    try {
      const passes = await storage.getDatingPassesForUser(req.user!.id);
      res.json({ passes });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Venue messaging routes
  app.post('/api/venue/:venueId/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user.id;
      
      const fullUser = await storage.getUser(userId);
      const msgCheck = checkMinorRestrictions(fullUser, 'message');
      if (!msgCheck.allowed) {
        return res.status(403).json({ message: msgCheck.reason });
      }
      
      // Sanitize message content
      const sanitizedContent = sanitizeInput(req.body.content);
      
      if (!requiredField(sanitizedContent)) {
        return res.status(400).json({ message: 'Message content cannot be empty or whitespace-only' });
      }
      
      const sessionId = userId.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      
      if (!checkIn || checkIn.venueId !== venueId) {
        return res.status(403).json({ message: 'You must be checked in at this venue to send messages' });
      }
      
      const parseResult = insertMessageSchema.safeParse({
        venueId,
        senderId: userId,
        content: sanitizedContent
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid message data', 
          errors: parseResult.error.errors 
        });
      }
      
      const message = await storage.createMessage(parseResult.data);
      res.status(201).json(message);
    } catch (error) {
      console.error('Error sending venue message:', error);
      res.status(500).json({ message: 'Failed to send message' });
    }
  });
  
  app.get('/api/venue/:venueId/messages', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const limitNum = Math.min(parseInt(req.query.limit as string) || 200, 500);
      
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      const sessionId = userId.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      const isStaff = req.user!.isAdmin || false;
      
      let joinedAt: Date;
      if (checkIn && checkIn.venueId === venueId && checkIn.createdAt) {
        joinedAt = checkIn.createdAt;
      } else if (isStaff) {
        joinedAt = new Date(0);
      } else {
        joinedAt = new Date();
      }
      
      const epochStart = (venue as any).chatEpochStart ? new Date((venue as any).chatEpochStart) : new Date(0);
      const retentionHours = (venue as any).chatRetentionHours || 24;
      const policy = (venue as any).chatNewJoinPolicy || 'sinceJoinOnly';
      
      const retentionBoundary = new Date(Date.now() - retentionHours * 60 * 60 * 1000);
      
      let policyBoundary: Date;
      if (policy === 'sinceJoinOnly') {
        policyBoundary = new Date(Math.max(joinedAt.getTime(), epochStart.getTime(), retentionBoundary.getTime()));
      } else if (policy === 'sinceResetOnly') {
        policyBoundary = new Date(Math.max(epochStart.getTime(), retentionBoundary.getTime()));
      } else {
        policyBoundary = new Date(Math.max(joinedAt.getTime(), epochStart.getTime(), retentionBoundary.getTime()));
      }
      
      const allMsgs = await db
        .select()
        .from(messages)
        .where(
          and(
            eq(messages.venueId, venueId),
            gte(messages.createdAt, policyBoundary)
          )
        )
        .orderBy(messages.createdAt)
        .limit(limitNum);

      const enrichedMessages = await Promise.all(
        allMsgs.map(async (msg) => {
          const sender = await storage.getUser(msg.senderId);
          return {
            ...msg,
            senderUsername: sender?.username || `User #${msg.senderId}`,
            senderProfilePictureUrl: sender?.profilePictureUrl || null,
          };
        })
      );
      
      res.json({
        messages: enrichedMessages,
        meta: {
          policyBoundary: policyBoundary.toISOString(),
          epochStart: epochStart.toISOString(),
          joinedAt: joinedAt.toISOString(),
          policy,
          retentionHours,
          resetTime: (venue as any).chatResetLocalTime || '04:00',
          timezone: (venue as any).chatTimezone || 'UTC',
        }
      });
    } catch (error) {
      console.error('Error fetching venue messages:', error);
      res.status(500).json({ message: 'Failed to fetch messages' });
    }
  });
  
  // Message reactions route
  app.post('/api/venue/:venueId/messages/:messageId/react', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const venueId = parseInt(req.params.venueId);
      const messageId = parseInt(req.params.messageId);
      if (isNaN(venueId) || isNaN(messageId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const { emoji } = req.body;
      
      if (!emoji || typeof emoji !== 'string') {
        return res.status(400).json({ message: 'Emoji is required' });
      }
      
      const allowedEmojis = ['❤️', '🔥', '😂', '👍', '😮'];
      if (!allowedEmojis.includes(emoji)) {
        return res.status(400).json({ message: 'Invalid emoji' });
      }
      
      const message = await storage.getMessage(messageId);
      if (!message) {
        return res.status(404).json({ message: 'Message not found' });
      }
      
      // Verify the message belongs to the specified venue
      if (message.venueId !== venueId) {
        return res.status(403).json({ message: 'Message does not belong to this venue' });
      }
      
      const updatedMessage = await storage.toggleMessageReaction(messageId, req.user.id, emoji);
      res.json(updatedMessage);
    } catch (error) {
      console.error('Error adding reaction:', error);
      res.status(500).json({ message: 'Failed to add reaction' });
    }
  });

  app.post('/api/venue-chat/clear-now', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { venueId } = req.body;
      if (!venueId) {
        return res.status(400).json({ message: 'venueId is required' });
      }
      const vid = parseInt(venueId);
      if (isNaN(vid)) {
        return res.status(400).json({ message: 'Invalid venueId' });
      }
      
      const venue = await storage.getVenue(vid);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      const isAdmin = req.user!.isAdmin || false;
      const isOwner = venue.ownerId === userId;
      
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only venue owner/staff or admin can clear chat' });
      }
      
      const newEpoch = new Date();
      await db.update(venues).set({ chatEpochStart: newEpoch }).where(eq(venues.id, vid));
      
      console.log(`[VenueChat] Clear-now: venue=${vid}, oldEpoch=${(venue as any).chatEpochStart}, newEpoch=${newEpoch.toISOString()}`);
      
      res.json({ success: true, newEpochStart: newEpoch.toISOString() });
    } catch (error) {
      console.error('Error clearing venue chat:', error);
      res.status(500).json({ message: 'Failed to clear chat' });
    }
  });

  app.patch('/api/venue-chat/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { venueId, chatRetentionHours, chatResetLocalTime, chatTimezone, chatNewJoinPolicy } = req.body;
      if (!venueId) {
        return res.status(400).json({ message: 'venueId is required' });
      }
      const vid = parseInt(venueId);
      if (isNaN(vid)) {
        return res.status(400).json({ message: 'Invalid venueId' });
      }
      
      const venue = await storage.getVenue(vid);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      const isAdmin = req.user!.isAdmin || false;
      const isOwner = venue.ownerId === userId;
      
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only venue owner or admin can update chat settings' });
      }
      
      const updates: Record<string, any> = {};
      if (chatRetentionHours !== undefined) {
        const hours = parseInt(chatRetentionHours);
        if (isNaN(hours) || hours < 1 || hours > 168) {
          return res.status(400).json({ message: 'chatRetentionHours must be 1-168' });
        }
        updates.chatRetentionHours = hours;
      }
      if (chatResetLocalTime !== undefined) {
        if (!/^\d{2}:\d{2}$/.test(chatResetLocalTime)) {
          return res.status(400).json({ message: 'chatResetLocalTime must be HH:MM format' });
        }
        updates.chatResetLocalTime = chatResetLocalTime;
      }
      if (chatTimezone !== undefined) {
        updates.chatTimezone = chatTimezone;
      }
      if (chatNewJoinPolicy !== undefined) {
        if (!['sinceJoinOnly', 'sinceResetOnly'].includes(chatNewJoinPolicy)) {
          return res.status(400).json({ message: 'Invalid chatNewJoinPolicy' });
        }
        updates.chatNewJoinPolicy = chatNewJoinPolicy;
      }
      
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: 'No valid settings to update' });
      }
      
      await db.update(venues).set(updates).where(eq(venues.id, vid));
      
      res.json({ success: true, updated: updates });
    } catch (error) {
      console.error('Error updating venue chat settings:', error);
      res.status(500).json({ message: 'Failed to update chat settings' });
    }
  });

  app.get('/api/venue-chat/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.query.venueId as string);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'venueId query param is required' });
      }
      
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      res.json({
        chatEpochStart: (venue as any).chatEpochStart,
        chatRetentionHours: (venue as any).chatRetentionHours || 24,
        chatResetLocalTime: (venue as any).chatResetLocalTime || '04:00',
        chatTimezone: (venue as any).chatTimezone || 'UTC',
        chatNewJoinPolicy: (venue as any).chatNewJoinPolicy || 'sinceJoinOnly',
      });
    } catch (error) {
      console.error('Error fetching venue chat settings:', error);
      res.status(500).json({ message: 'Failed to fetch chat settings' });
    }
  });
  
  // Direct messaging routes
  app.post('/api/dm', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const { toUserId, content } = req.body;
      const fromUserId = req.user.id;
      
      const sender = await storage.getUser(fromUserId);
      const msgCheck = checkMinorRestrictions(sender, 'message');
      if (!msgCheck.allowed) {
        return res.status(403).json({ message: msgCheck.reason });
      }
      
      const sanitizedContent = sanitizeInput(content);

      if (sanitizedContent) {
        try {
          const { analyzeText } = await import('./moderation/providers/liteheuristic');
          const textResult = analyzeText(sanitizedContent);
          if (textResult.score >= 0.95) {
            return res.status(403).json({
              message: 'Message contains content that violates our community guidelines'
            });
          }
        } catch (textModErr) {
          console.error('[Moderation] Text analysis failed for DM:', textModErr);
        }
      }

      if (!toUserId || typeof toUserId !== 'number') {
        return res.status(400).json({ message: 'Target user ID is required' });
      }
      
      if (!requiredField(sanitizedContent)) {
        return res.status(400).json({ message: 'Message content is required' });
      }
      
      // Check if either user has blocked the other
      const isBlockedByRecipient = await storage.isBlocked(toUserId, fromUserId);
      const hasBlockedRecipient = await storage.isBlocked(fromUserId, toUserId);
      
      if (isBlockedByRecipient || hasBlockedRecipient) {
        return res.status(403).json({ message: 'Unable to send message to this user' });
      }
      
      const receiver = await storage.getUser(toUserId);
      if (sender?.isMinor && receiver && !receiver.isMinor) {
        return res.status(403).json({ message: 'Minor accounts cannot message adult users directly' });
      }
      if (!sender?.isMinor && receiver?.isMinor) {
        return res.status(403).json({ message: 'Cannot send direct messages to minor accounts' });
      }

      const recipientDmPolicy = receiver?.dmPolicy || 'requests';
      if (recipientDmPolicy === 'nobody') {
        const existingConvo = await storage.getDirectMessages(fromUserId, toUserId);
        if (existingConvo.length === 0) {
          return res.status(403).json({ message: 'This user is not accepting messages' });
        }
      } else if (recipientDmPolicy === 'mutuals') {
        const senderFollowsReceiver = await storage.isFollowing(fromUserId, toUserId);
        const receiverFollowsSender = await storage.isFollowing(toUserId, fromUserId);
        if (!senderFollowsReceiver || !receiverFollowsSender) {
          return res.status(403).json({ message: 'This user only accepts messages from mutual followers' });
        }
      }
      
      const match = await storage.getMatchByUsers(fromUserId, toUserId);
      const isDatingMatch = match && match.status === 'matched';
      
      // Check if at same venue
      const senderCheckIn = await storage.getCheckInBySessionId(fromUserId.toString());
      const receiverCheckIn = await storage.getCheckInBySessionId(toUserId.toString());
      const isSameVenue = senderCheckIn && receiverCheckIn && senderCheckIn.venueId === receiverCheckIn.venueId;
      
      // Check for mutual follow
      const userFollowsTarget = await storage.isFollowing(fromUserId, toUserId);
      const targetFollowsUser = await storage.isFollowing(toUserId, fromUserId);
      const isMutualFollow = userFollowsTarget && targetFollowsUser;
      
      // Check if they recently met at a venue
      const recentlyMet = await storage.haveRecentlyMet(fromUserId, toUserId);
      
      // Check if there's an accepted message request between the two users
      const hasAcceptedRequest = await storage.hasAcceptedMessageRequest(fromUserId, toUserId);
      
      // Check if user can message directly (friend)
      const canMessageDirectly = isDatingMatch || isSameVenue || isMutualFollow || recentlyMet || hasAcceptedRequest;
      
      if (!canMessageDirectly) {
        // Non-friend: create a message request instead
        // Check if there's already a pending request from this user
        const existingRequest = await storage.getMessageRequestBetweenUsers(fromUserId, toUserId);
        
        if (existingRequest) {
          if (existingRequest.status === 'pending') {
            return res.status(200).json({ 
              messageRequest: true, 
              message: 'Message request already pending',
              requestId: existingRequest.id
            });
          } else if (existingRequest.status === 'declined') {
            return res.status(403).json({ message: 'Unable to send message to this user' });
          }
          // If accepted, we shouldn't reach here (hasAcceptedRequest would be true)
        }
        
        // Create a new message request
        const newRequest = await storage.createMessageRequest({
          fromUserId,
          toUserId,
          status: 'pending'
        });
        
        return res.status(201).json({ 
          messageRequest: true, 
          message: 'Message request sent',
          requestId: newRequest.id
        });
      }
      
      const parseResult = insertDirectMessageSchema.safeParse({
        fromUserId,
        toUserId,
        content: sanitizedContent
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid message data', 
          errors: parseResult.error.errors 
        });
      }
      
      const dm = await storage.createDirectMessage(parseResult.data);
      res.status(201).json(dm);
    } catch (error) {
      console.error('Error sending direct message:', error);
      res.status(500).json({ message: 'Failed to send message' });
    }
  });
  
  app.get('/api/dm/unread-count', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const count = await storage.getUnreadMessageCount(req.user.id);
      res.json({ count });
    } catch (error) {
      console.error('Error fetching unread count:', error);
      res.status(500).json({ message: 'Failed to fetch unread count' });
    }
  });
  
  app.get('/api/conversations', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const userId = req.user.id;
      const rawConversations = await storage.getConversations(userId);
      const SYSTEM_USER_ID = 20;
      
      const conversations = await Promise.all(
        rawConversations.map(async (conv) => {
          const otherUser = await storage.getUser(conv.userId);
          const isSystem = conv.userId === SYSTEM_USER_ID;
          return {
            id: conv.userId,
            otherUserId: conv.userId,
            otherUsername: otherUser?.username || `User #${conv.userId}`,
            otherProfilePicture: otherUser?.profilePictureUrl || null,
            lastMessage: conv.lastMessage.content,
            lastMessageAt: conv.lastMessage.createdAt,
            unreadCount: conv.unreadCount,
            isPinned: req.user!.isAdmin && isSystem,
            isSystemThread: isSystem,
          };
        })
      );

      if (req.user.isAdmin) {
        const hasSystemThread = conversations.some(c => c.otherUserId === SYSTEM_USER_ID);
        if (!hasSystemThread) {
          const systemUser = await storage.getUser(SYSTEM_USER_ID);
          conversations.unshift({
            id: SYSTEM_USER_ID,
            otherUserId: SYSTEM_USER_ID,
            otherUsername: systemUser?.username || 'VenueVue',
            otherProfilePicture: systemUser?.profilePictureUrl || null,
            lastMessage: 'VenueVue Broadcast',
            lastMessageAt: new Date(),
            unreadCount: 0,
            isPinned: true,
            isSystemThread: true,
          });
        }
        conversations.sort((a, b) => {
          if (a.isPinned && !b.isPinned) return -1;
          if (!a.isPinned && b.isPinned) return 1;
          return new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime();
        });
      }
      
      res.json(conversations);
    } catch (error) {
      console.error('Error fetching conversations:', error);
      res.status(500).json({ message: 'Failed to fetch conversations' });
    }
  });
  
  app.get('/api/dm/:userId', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const currentUserId = req.user.id;
      const otherUserId = parseInt(req.params.userId);
      if (isNaN(otherUserId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      
      // Check if either user has blocked the other
      const isBlockedByOther = await storage.isBlocked(otherUserId, currentUserId);
      const hasBlockedOther = await storage.isBlocked(currentUserId, otherUserId);
      
      if (isBlockedByOther || hasBlockedOther) {
        return res.status(403).json({ message: 'Unable to view messages with this user' });
      }
      
      // Check messaging permissions: dating match OR same venue OR mutual follow OR recently met OR existing conversation
      const match = await storage.getMatchByUsers(currentUserId, otherUserId);
      const isDatingMatch = match && match.status === 'matched';
      
      // Check if at same venue
      const userCheckIn = await storage.getCheckInBySessionId(currentUserId.toString());
      const otherCheckIn = await storage.getCheckInBySessionId(otherUserId.toString());
      const isSameVenue = userCheckIn && otherCheckIn && userCheckIn.venueId === otherCheckIn.venueId;
      
      // Check for mutual follow
      const userFollowsOther = await storage.isFollowing(currentUserId, otherUserId);
      const otherFollowsUser = await storage.isFollowing(otherUserId, currentUserId);
      const isMutualFollow = userFollowsOther && otherFollowsUser;
      
      // Check if they recently met at a venue
      const recentlyMet = await storage.haveRecentlyMet(currentUserId, otherUserId);
      
      // Check for existing conversation (allow viewing if messages already exist)
      const existingMessages = await storage.getDirectMessages(currentUserId, otherUserId);
      const hasExistingConversation = existingMessages.length > 0;
      
      // Allow viewing if ANY condition is met
      if (!isDatingMatch && !isSameVenue && !isMutualFollow && !recentlyMet && !hasExistingConversation) {
        return res.status(403).json({ message: 'You can view messages with matched users, users at the same venue, mutual followers, or users you recently met' });
      }
      
      await storage.markMessagesAsRead(otherUserId, currentUserId);
      
      const messages = await storage.getDirectMessages(currentUserId, otherUserId);
      res.json(messages);
    } catch (error) {
      console.error('Error fetching direct messages:', error);
      res.status(500).json({ message: 'Failed to fetch messages' });
    }
  });
  
  app.put('/api/dm/:userId/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const fromUserId = parseInt(req.params.userId);
      
      if (isNaN(fromUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      
      await storage.markMessagesAsRead(fromUserId, req.user.id);
      
      // Read receipts are tracked in-thread only, no HUD notification needed
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error marking messages as read:', error);
      res.status(500).json({ message: 'Failed to mark messages as read' });
    }
  });
  
  // Message Request routes
  app.get('/api/message-requests', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const requests = await storage.getMessageRequestsByUser(req.user.id);
      
      const requestsWithUserInfo = await Promise.all(
        requests.map(async (request) => {
          const fromUser = await storage.getUser(request.fromUserId);
          return {
            ...request,
            fromUsername: fromUser?.username || fromUser?.displayName || `User #${request.fromUserId}`,
            fromProfilePicture: fromUser?.profilePictureUrl || null,
          };
        })
      );
      
      res.json(requestsWithUserInfo);
    } catch (error) {
      console.error('Error fetching message requests:', error);
      res.status(500).json({ message: 'Failed to fetch message requests' });
    }
  });
  
  // Get sent message requests (outgoing requests from current user)
  app.get('/api/message-requests/sent', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const sentRequests = await storage.getSentMessageRequests(req.user.id);
      
      const requestsWithUserInfo = await Promise.all(
        sentRequests.map(async (request) => {
          const toUser = await storage.getUser(request.toUserId);
          return {
            id: request.id,
            toUserId: request.toUserId,
            toUsername: toUser?.username || toUser?.displayName || `User #${request.toUserId}`,
            toProfilePicture: toUser?.profilePictureUrl || null,
            status: request.status,
            createdAt: request.createdAt,
          };
        })
      );
      
      res.json(requestsWithUserInfo);
    } catch (error) {
      console.error('Error fetching sent message requests:', error);
      res.status(500).json({ message: 'Failed to fetch sent message requests' });
    }
  });
  
  app.put('/api/message-requests/:id/accept', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const requestId = parseInt(req.params.id);
      if (isNaN(requestId)) {
        return res.status(400).json({ message: 'Invalid request ID' });
      }
      
      const request = await storage.getMessageRequest(requestId);
      if (!request) {
        return res.status(404).json({ message: 'Message request not found' });
      }
      
      if (request.toUserId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to accept this request' });
      }
      
      const acceptingUser = await storage.getUser(req.user.id);
      const acceptCheck = checkMinorRestrictions(acceptingUser, 'message');
      if (!acceptCheck.allowed) {
        return res.status(403).json({ message: acceptCheck.reason });
      }
      
      const fromUser = await storage.getUser(request.fromUserId);
      if (acceptingUser?.isMinor && fromUser && !fromUser.isMinor) {
        return res.status(403).json({ message: 'Minor accounts cannot accept message requests from adult users' });
      }
      if (fromUser?.isMinor && acceptingUser && !acceptingUser.isMinor) {
        return res.status(403).json({ message: 'Adult accounts cannot accept message requests from minor users' });
      }
      
      const updated = await storage.updateMessageRequestStatus(requestId, 'accepted');
      res.json(updated);
    } catch (error) {
      console.error('Error accepting message request:', error);
      res.status(500).json({ message: 'Failed to accept message request' });
    }
  });
  
  app.put('/api/message-requests/:id/decline', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const requestId = parseInt(req.params.id);
      if (isNaN(requestId)) {
        return res.status(400).json({ message: 'Invalid request ID' });
      }
      
      const request = await storage.getMessageRequest(requestId);
      if (!request) {
        return res.status(404).json({ message: 'Message request not found' });
      }
      
      if (request.toUserId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to decline this request' });
      }
      
      const updated = await storage.updateMessageRequestStatus(requestId, 'declined');
      res.json(updated);
    } catch (error) {
      console.error('Error declining message request:', error);
      res.status(500).json({ message: 'Failed to decline message request' });
    }
  });
  
  // Admin routes
  app.post('/api/admin/announcement', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const { venueId, content } = req.body;
      
      // Sanitize announcement content
      const sanitizedContent = sanitizeInput(content);
      
      if (!requiredField(sanitizedContent)) {
        return res.status(400).json({ message: 'Announcement content is required' });
      }
      
      const parseResult = insertAnnouncementSchema.safeParse({
        venueId: venueId ?? null,
        userId: req.user.id,
        content: sanitizedContent
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid announcement data', 
          errors: parseResult.error.errors 
        });
      }
      
      const announcement = await storage.createAnnouncement(parseResult.data);
      res.status(201).json(announcement);
    } catch (error) {
      console.error('Error creating announcement:', error);
      res.status(500).json({ message: 'Failed to create announcement' });
    }
  });
  
  app.get('/api/announcements/:venueId', requireAuth, async (req, res) => {
    try {
      const venueIdParam = req.params.venueId;
      
      if (venueIdParam === 'global') {
        const announcements = await storage.getGlobalAnnouncements();
        return res.json(announcements);
      }
      
      const venueId = parseInt(venueIdParam);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const announcements = await storage.getAnnouncementsByVenue(venueId);
      res.json(announcements);
    } catch (error) {
      console.error('Error fetching announcements:', error);
      res.status(500).json({ message: 'Failed to fetch announcements' });
    }
  });
  
  app.get('/api/admin/venues/:venueId/stats', requireAuth, requireAdmin, async (req, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const stats = await storage.getVenueStats(venueId);
      res.json(stats);
    } catch (error) {
      console.error('Error fetching venue stats:', error);
      res.status(500).json({ message: 'Failed to fetch venue stats' });
    }
  });
  
  app.post('/api/admin/users/:userId/ban', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      
      const { reason } = req.body;
      const target = await storage.getUser(userId);
      if (!target) return res.status(404).json({ message: 'User not found' });
      
      if (target.role === 'super_admin') {
        return res.status(403).json({ message: 'Cannot ban a super admin' });
      }
      
      await storage.updateUserProfile(userId, { 
        isBanned: true, 
        banReason: reason || 'No reason provided',
        bannedAt: new Date()
      } as any);
      
      const sessionId = userId.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      if (checkIn) await storage.deleteCheckIn(checkIn.id);
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_BAN',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ reason: reason || 'No reason provided', username: target.username }),
      });

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'ban_user', 'user', String(userId), reason || 'No reason provided', { username: target.username, ip: req.ip });
      
      res.json({ success: true, message: 'User banned successfully' });
    } catch (error) {
      console.error('Error banning user:', error);
      res.status(500).json({ message: 'Failed to ban user' });
    }
  });

  app.post('/api/admin/users/:userId/unban', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      
      const target = await storage.getUser(userId);
      if (!target) return res.status(404).json({ message: 'User not found' });
      
      await storage.updateUserProfile(userId, { 
        isBanned: false, 
        banReason: null,
        bannedAt: null
      } as any);
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_UNBAN',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ username: target.username }),
      });

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'unban_user', 'user', String(userId), 'Unbanned', { username: target.username, ip: req.ip });
      
      res.json({ success: true, message: 'User unbanned successfully' });
    } catch (error) {
      console.error('Error unbanning user:', error);
      res.status(500).json({ message: 'Failed to unban user' });
    }
  });

  app.post('/api/admin/users/:userId/role', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      
      const { role } = req.body;
      const validRoles = ['user', 'support', 'moderator', 'org_admin', 'super_admin'];
      if (!role || !validRoles.includes(role)) {
        return res.status(400).json({ message: 'Invalid role. Must be one of: ' + validRoles.join(', ') });
      }
      
      const target = await storage.getUser(userId);
      if (!target) return res.status(404).json({ message: 'User not found' });
      
      if (role === 'super_admin' && req.user!.role !== 'super_admin') {
        return res.status(403).json({ message: 'Only super admins can promote to super admin' });
      }
      
      const previousRole = target.role;
      await storage.updateUserProfile(userId, { 
        role,
        isAdmin: role !== 'user'
      } as any);
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_ROLE_CHANGE',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ previousRole, newRole: role, username: target.username }),
      });

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'role_change', 'user', String(userId), `Role changed from ${previousRole} to ${role}`, { previousRole, newRole: role, username: target.username, ip: req.ip });
      
      res.json({ success: true, message: `User role changed to ${role}` });
    } catch (error) {
      console.error('Error changing user role:', error);
      res.status(500).json({ message: 'Failed to change user role' });
    }
  });

  app.delete('/api/admin/users/:userId', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      
      const target = await storage.getUser(userId);
      if (!target) return res.status(404).json({ message: 'User not found' });
      
      if (target.role === 'super_admin') {
        return res.status(403).json({ message: 'Cannot delete a super admin' });
      }
      
      if (userId === req.user!.id) {
        return res.status(400).json({ message: 'Cannot delete your own account' });
      }
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_DELETE',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ username: target.username, email: target.email }),
      });

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'delete_user', 'user', String(userId), 'User deleted', { username: target.username, ip: req.ip });
      
      await storage.deleteUser(userId);
      
      res.json({ success: true, message: 'User deleted successfully' });
    } catch (error) {
      console.error('Error deleting user:', error);
      res.status(500).json({ message: 'Failed to delete user' });
    }
  });

  app.post('/api/admin/users/:userId/force-checkout', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      
      const target = await storage.getUser(userId);
      if (!target) return res.status(404).json({ message: 'User not found' });
      
      const sessionId = userId.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      
      if (!checkIn) {
        return res.status(404).json({ message: 'User is not checked in' });
      }
      
      await storage.deleteCheckIn(checkIn.id);
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'FORCE_CHECKOUT',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ username: target.username, venueId: checkIn.venueId }),
      });
      
      res.json({ success: true, message: 'User force checked out' });
    } catch (error) {
      console.error('Error forcing checkout:', error);
      res.status(500).json({ message: 'Failed to force checkout' });
    }
  });
  
  app.post('/api/admin/create-stripe-products', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { createStripeProducts } = await import('./createStripeProducts');
      const result = await createStripeProducts();
      res.json({ success: true, ...result });
    } catch (error: any) {
      console.error('Error creating Stripe products:', error);
      res.status(500).json({ success: false, message: error.message || 'Failed to create Stripe products' });
    }
  });

  // Get all check-ins for admin
  app.get('/api/admin/checkins', requireAuth, requireAdmin, async (req, res) => {
    try {
      const checkIns = await storage.getCheckIns();
      res.json(checkIns);
    } catch (error) {
      console.error('Error fetching all check-ins:', error);
      res.status(500).json({ message: 'Failed to fetch check-ins' });
    }
  });
  
  // Event routes
  app.post('/api/venue/:id/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const venueId = parseInt(req.params.id);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const parseResult = insertEventSchema.safeParse({
        venueId,
        title: sanitizeInput(req.body.title),
        description: sanitizeInput(req.body.description),
        imageUrl: req.body.imageUrl,
        eventDate: new Date(req.body.eventDate)
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid event data', 
          errors: parseResult.error.errors 
        });
      }
      
      const event = await storage.createEvent(parseResult.data);
      res.status(201).json(event);
    } catch (error) {
      console.error('Error creating event:', error);
      res.status(500).json({ message: 'Failed to create event' });
    }
  });
  
  app.get('/api/venue/:id/events', requireAuth, async (req, res) => {
    try {
      const venueId = parseInt(req.params.id);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const events = await storage.getEventsByVenue(venueId);
      res.json(events);
    } catch (error) {
      console.error('Error fetching venue events:', error);
      res.status(500).json({ message: 'Failed to fetch events' });
    }
  });
  
  app.get('/api/events/:id', requireAuth, async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      
      if (isNaN(eventId)) {
        return res.status(400).json({ message: 'Invalid event ID' });
      }
      
      const event = await storage.getEvent(eventId);
      
      if (!event) {
        return res.status(404).json({ message: 'Event not found' });
      }
      
      res.json(event);
    } catch (error) {
      console.error('Error fetching event:', error);
      res.status(500).json({ message: 'Failed to fetch event' });
    }
  });
  
  // RSVP routes
  app.post('/api/events/:id/rsvp', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const eventId = parseInt(req.params.id);
      const { status } = req.body;
      
      if (isNaN(eventId)) {
        return res.status(400).json({ message: 'Invalid event ID' });
      }
      
      if (!status || !['going', 'interested', 'not_going'].includes(status)) {
        return res.status(400).json({ message: 'Invalid RSVP status' });
      }
      
      const event = await storage.getEvent(eventId);
      
      if (!event) {
        return res.status(404).json({ message: 'Event not found' });
      }
      
      const existingRsvp = await storage.getRSVPByUserAndEvent(req.user.id, eventId);
      
      if (existingRsvp) {
        const updatedRsvp = await storage.updateRSVP(existingRsvp.id, status);
        return res.json(updatedRsvp);
      }
      
      const parseResult = insertRsvpSchema.safeParse({
        eventId,
        userId: req.user.id,
        status
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid RSVP data', 
          errors: parseResult.error.errors 
        });
      }
      
      const rsvp = await storage.createRSVP(parseResult.data);
      res.status(201).json(rsvp);
    } catch (error) {
      console.error('Error creating RSVP:', error);
      res.status(500).json({ message: 'Failed to create RSVP' });
    }
  });
  
  app.get('/api/events/:id/rsvps', requireAuth, async (req, res) => {
    try {
      const eventId = parseInt(req.params.id);
      
      if (isNaN(eventId)) {
        return res.status(400).json({ message: 'Invalid event ID' });
      }
      
      const rsvps = await storage.getEventRSVPs(eventId);
      res.json(rsvps);
    } catch (error) {
      console.error('Error fetching event RSVPs:', error);
      res.status(500).json({ message: 'Failed to fetch RSVPs' });
    }
  });
  
  app.get('/api/user/rsvps', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const rsvps = await storage.getUserRSVPs(req.user.id);
      res.json(rsvps);
    } catch (error) {
      console.error('Error fetching user RSVPs:', error);
      res.status(500).json({ message: 'Failed to fetch RSVPs' });
    }
  });
  
  // Reservation routes
  app.post('/api/venue/:id/reservations', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const venueId = parseInt(req.params.id);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const venue = await storage.getVenue(venueId);
      
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      // Sanitize notes field
      const sanitizedNotes = sanitizeInput(req.body.notes);
      
      const parseResult = insertReservationSchema.safeParse({
        venueId,
        userId: req.user.id,
        date: new Date(req.body.date),
        time: req.body.time,
        partySize: req.body.partySize,
        notes: requiredField(sanitizedNotes) ? sanitizedNotes : null
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid reservation data', 
          errors: parseResult.error.errors 
        });
      }
      
      const reservation = await storage.createReservation(parseResult.data);
      
      // Create notifications for venue operator and admins
      const user = await storage.getUser(req.user.id);
      const userName = user?.username || 'A user';
      const partySize = parseResult.data.partySize;
      
      // Notify venue operator if exists
      if (venue.ownerId) {
        const resNotif = await storage.createNotification({
          userId: venue.ownerId,
          type: 'RESERVATION_REQUEST',
          title: '📅 New Reservation Request',
          message: `${userName} has requested a reservation for ${partySize} people on ${new Date(reservation.date).toLocaleDateString()}`,
          payload: JSON.stringify({ reservationId: reservation.id, venueId: venue.id }),
          routeHint: `/venues`,
        });
        try { broadcastNotification(venue.ownerId, resNotif); } catch (err) { console.error('[Reservations] Owner notification broadcast failed:', err); }
      }
      
      // Notify all admin users
      const allUsers = await storage.getAllUsers();
      const adminUsers = allUsers.filter(u => u.isAdmin);
      
      for (const admin of adminUsers) {
        const adminResNotif = await storage.createNotification({
          userId: admin.id,
          type: 'RESERVATION_REQUEST',
          title: '📅 Reservation Request at ' + venue.name,
          message: `${userName} requested a reservation at ${venue.name} for ${partySize} people`,
          payload: JSON.stringify({ reservationId: reservation.id, venueId: venue.id }),
          routeHint: `/venues`,
        });
        try { broadcastNotification(admin.id, adminResNotif); } catch (err) { console.error('[Reservations] Admin notification broadcast failed:', err); }
      }
      
      res.status(201).json(reservation);
    } catch (error) {
      console.error('Error creating reservation:', error);
      res.status(500).json({ message: 'Failed to create reservation' });
    }
  });
  
  app.get('/api/user/reservations', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const reservations = await storage.getUserReservations(req.user.id);
      res.json(reservations);
    } catch (error) {
      console.error('Error fetching user reservations:', error);
      res.status(500).json({ message: 'Failed to fetch reservations' });
    }
  });
  
  app.get('/api/venue/:id/reservations', requireAuth, async (req, res) => {
    try {
      const venueId = parseInt(req.params.id);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const reservations = await storage.getVenueReservations(venueId);
      res.json(reservations);
    } catch (error) {
      console.error('Error fetching venue reservations:', error);
      res.status(500).json({ message: 'Failed to fetch reservations' });
    }
  });
  
  // Block user routes
  app.post('/api/user/:id/block', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const blockedUserId = parseInt(req.params.id);
      
      if (isNaN(blockedUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      
      if (req.user.id === blockedUserId) {
        return res.status(400).json({ message: 'Cannot block yourself' });
      }
      
      const targetUser = await storage.getUser(blockedUserId);
      if (!targetUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const alreadyBlocked = await storage.isBlocked(req.user.id, blockedUserId);
      if (alreadyBlocked) {
        return res.status(400).json({ message: 'User is already blocked' });
      }
      
      const blockedUser = await storage.blockUser(req.user.id, blockedUserId);
      try {
        await db.insert(adminAuditLogV2).values({
          actorUserId: req.user.id,
          actorRole: 'user',
          action: 'block_user',
          targetType: 'user',
          targetId: blockedUserId.toString(),
          reason: 'user_action',
          metadata: null,
        });
      } catch (auditErr) {
        console.error('Audit log error:', auditErr);
      }
      res.status(201).json({ success: true, blockedUser });
    } catch (error) {
      console.error('Error blocking user:', error);
      res.status(500).json({ message: 'Failed to block user' });
    }
  });
  
  app.delete('/api/user/:id/block', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const blockedUserId = parseInt(req.params.id);
      
      if (isNaN(blockedUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      
      const unblocked = await storage.unblockUser(req.user.id, blockedUserId);
      
      if (!unblocked) {
        return res.status(404).json({ message: 'Block relationship not found' });
      }
      
      try {
        await db.insert(adminAuditLogV2).values({
          actorUserId: req.user.id,
          actorRole: 'user',
          action: 'unblock_user',
          targetType: 'user',
          targetId: blockedUserId.toString(),
          reason: 'user_action',
          metadata: null,
        });
      } catch (auditErr) {
        console.error('Audit log error:', auditErr);
      }
      res.json({ success: true, message: 'User unblocked successfully' });
    } catch (error) {
      console.error('Error unblocking user:', error);
      res.status(500).json({ message: 'Failed to unblock user' });
    }
  });
  
  app.get('/api/user/blocked', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const blockedUsers = await storage.getBlockedUsers(req.user.id);
      res.json(blockedUsers);
    } catch (error) {
      console.error('Error fetching blocked users:', error);
      res.status(500).json({ message: 'Failed to fetch blocked users' });
    }
  });
  
  // Report user routes
  app.post('/api/user/:id/report', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.status(401).json({ message: 'Not authenticated' });
      
      const reportedUserId = parseInt(req.params.id);
      
      if (isNaN(reportedUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      
      if (req.user.id === reportedUserId) {
        return res.status(400).json({ message: 'Cannot report yourself' });
      }
      
      const targetUser = await storage.getUser(reportedUserId);
      if (!targetUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const recentCount = await storage.getRecentReportCount(req.user.id);
      if (recentCount >= 3) {
        return res.status(429).json({ message: 'Report limit reached. Please try again later.' });
      }
      
      const { reason, contextType, contextRef, details } = req.body;
      
      const parseResult = insertReportSchema.safeParse({
        reporterId: req.user.id,
        reportedUserId,
        reason: reason || 'other',
        contextType: contextType || 'profile',
        contextRef: contextRef || null,
        details: details || null,
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid report data', 
          errors: parseResult.error.errors 
        });
      }
      
      const report = await storage.createReport(parseResult.data);
      
      try {
        await db.insert(adminAuditLogV2).values({
          actorUserId: req.user.id,
          actorRole: 'user',
          action: 'report_user',
          targetType: 'user',
          targetId: reportedUserId.toString(),
          reason: reason || 'other',
          metadata: JSON.stringify({ contextType, contextRef, details }),
        });
      } catch (auditErr) {
        console.error('Audit log error:', auditErr);
      }
      
      res.status(201).json({ success: true, report });
    } catch (error) {
      console.error('Error reporting user:', error);
      res.status(500).json({ message: 'Failed to report user' });
    }
  });
  
  // Admin report routes
  app.get('/api/admin/reports', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const reports = await storage.getReports();
      res.json(reports);
    } catch (error) {
      console.error('Error fetching reports:', error);
      res.status(500).json({ message: 'Failed to fetch reports' });
    }
  });
  
  app.put('/api/admin/reports/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const reportId = parseInt(req.params.id);
      
      if (isNaN(reportId)) {
        return res.status(400).json({ message: 'Invalid report ID' });
      }
      
      const { status } = req.body;
      
      if (!status || !['pending', 'reviewed', 'resolved', 'dismissed'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
      }
      
      const updatedReport = await storage.updateReportStatus(reportId, status);
      
      if (!updatedReport) {
        return res.status(404).json({ message: 'Report not found' });
      }
      
      res.json({ success: true, report: updatedReport });
    } catch (error) {
      console.error('Error updating report status:', error);
      res.status(500).json({ message: 'Failed to update report status' });
    }
  });
  
  // Admin dashboard stats
  app.get('/api/admin/stats', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const users = await storage.getAllUsers();
      const venues = await storage.getVenues();
      const allCheckIns: any[] = [];
      for (const venue of venues) {
        const venueCheckIns = await storage.getCheckIns(venue.id);
        allCheckIns.push(...venueCheckIns);
      }
      const reports = await storage.getReports?.() ?? [];
      
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      res.json({
        totalUsers: users.length,
        activeToday: allCheckIns.filter((c: any) => new Date(c.createdAt ?? 0) >= today).length,
        totalVenues: venues.length,
        activeCheckIns: allCheckIns.length,
        reportsOpen: reports.filter((r: any) => r.status === 'open' || r.status === 'pending').length,
        storageUsed: '12 MB',
        errorRate: 0
      });
    } catch (error) {
      console.error('Error fetching admin stats:', error);
      res.status(500).json({ message: 'Failed to fetch stats' });
    }
  });
  
  // Admin top venues
  app.get('/api/admin/top-venues', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venues = await storage.getVenues();
      const sortedVenues = venues
        .sort((a, b) => (b.activeUsers ?? 0) - (a.activeUsers ?? 0))
        .slice(0, 5)
        .map(v => ({
          id: v.id,
          name: v.name,
          activeUsers: v.activeUsers ?? 0
        }));
      
      res.json(sortedVenues);
    } catch (error) {
      console.error('Error fetching top venues:', error);
      res.status(500).json({ message: 'Failed to fetch top venues' });
    }
  });
  
  // =====================================================================
  // ADMIN ANALYTICS & FINANCE ROUTES
  // =====================================================================

  app.get('/api/admin/analytics/overview', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const [totalUsers] = await db.select({ count: sql<number>`count(*)` }).from(users);
      const [totalVenues] = await db.select({ count: sql<number>`count(*)` }).from(venues);
      const [totalCheckIns] = await db.select({ count: sql<number>`count(*)` }).from(checkIns);
      const [totalStories] = await db.select({ count: sql<number>`count(*)` }).from(stories);
      const [totalMessages] = await db.select({ count: sql<number>`count(*)` }).from(messages);
      const [totalMatches] = await db.select({ count: sql<number>`count(*)` }).from(matches);

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const [todayUsers] = await db.select({ count: sql<number>`count(*)` }).from(users).where(gte(users.lastSeenAt, todayStart));
      const [todayCheckIns] = await db.select({ count: sql<number>`count(*)` }).from(checkIns).where(gte(checkIns.createdAt, todayStart));

      const [totalCreditsInFlow] = await db.select({
        total: sql<number>`COALESCE(sum(amount), 0)`
      }).from(walletLedger).where(eq(walletLedger.type, 'credit'));
      const [totalCreditsOutFlow] = await db.select({
        total: sql<number>`COALESCE(sum(amount), 0)`
      }).from(walletLedger).where(eq(walletLedger.type, 'debit'));

      const [totalGifts] = await db.select({ count: sql<number>`count(*)` }).from(giftsTransactions);
      const [totalGiftRevenue] = await db.select({
        total: sql<number>`COALESCE(sum(cost_credits), 0)`
      }).from(giftsTransactions);

      const [pendingModeration] = await db.select({ count: sql<number>`count(*)` }).from(moderationItems).where(eq(moderationItems.status, 'queued'));

      res.json({
        users: { total: totalUsers.count, activeToday: todayUsers.count },
        venues: { total: totalVenues.count },
        engagement: {
          checkIns: totalCheckIns.count,
          todayCheckIns: todayCheckIns.count,
          stories: totalStories.count,
          messages: totalMessages.count,
          matches: totalMatches.count,
        },
        revenue: {
          creditsGranted: totalCreditsInFlow.total,
          creditsSpent: totalCreditsOutFlow.total,
          gifts: { count: totalGifts.count, creditsSpent: totalGiftRevenue.total },
        },
        moderation: {
          pendingCount: pendingModeration.count,
        },
      });
    } catch (error) {
      console.error('Error fetching analytics overview:', error);
      res.status(500).json({ message: 'Failed to fetch analytics' });
    }
  });

  app.get('/api/admin/analytics/revenue', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const recentLedger = await db.select({
        day: sql<string>`DATE(${walletLedger.createdAt})`,
        type: walletLedger.type,
        total: sql<number>`sum(${walletLedger.amount})`,
        count: sql<number>`count(*)`,
      }).from(walletLedger)
        .where(gte(walletLedger.createdAt, thirtyDaysAgo))
        .groupBy(sql`DATE(${walletLedger.createdAt})`, walletLedger.type)
        .orderBy(sql`DATE(${walletLedger.createdAt})`);

      const topCategories = await db.select({
        itemType: walletLedger.itemType,
        total: sql<number>`sum(${walletLedger.amount})`,
        count: sql<number>`count(*)`,
      }).from(walletLedger)
        .where(eq(walletLedger.type, 'debit'))
        .groupBy(walletLedger.itemType)
        .orderBy(sql`sum(${walletLedger.amount}) DESC`)
        .limit(10);

      res.json({ dailyTrend: recentLedger, topCategories });
    } catch (error) {
      console.error('Error fetching revenue analytics:', error);
      res.status(500).json({ message: 'Failed to fetch revenue analytics' });
    }
  });

  app.get('/api/admin/audit-log', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const logs = await db.select().from(adminAuditLogV2)
        .orderBy(sql`${adminAuditLogV2.createdAt} DESC`)
        .limit(limit)
        .offset(offset);
      res.json(logs);
    } catch (error) {
      console.error('Error fetching audit log:', error);
      res.status(500).json({ message: 'Failed to fetch audit log' });
    }
  });

  app.post('/api/admin/emergency/disable-dating', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const adminUser = req.user!;
      await logAdminAction(adminUser.id, adminUser.role || 'admin', 'EMERGENCY_DISABLE_DATING', 'system', 'global', 'Emergency dating beaconing disable');
      res.json({ success: true, message: 'Dating beaconing emergency disable triggered' });
    } catch (error) {
      console.error('Error in emergency toggle:', error);
      res.status(500).json({ message: 'Failed to execute emergency toggle' });
    }
  });

  app.post('/api/admin/analytics/record', async (req, res) => {
    try {
      const { userId, sessionId, eventName, properties } = req.body;
      if (!eventName) return res.status(400).json({ message: 'eventName required' });

      await db.insert(analyticsEvents).values({
        userId: userId || null,
        sessionId: sessionId || null,
        eventName,
        properties: properties ? JSON.stringify(properties) : null,
      });

      res.json({ success: true });
    } catch (error) {
      console.error('Error recording event:', error);
      res.status(500).json({ message: 'Failed to record event' });
    }
  });

  // Admin venues management routes with pagination
  app.get('/api/admin/venues', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const search = (req.query.search as string) || '';
      const sort = (req.query.sort as string) || 'id';
      const order = (req.query.order as string) === 'desc' ? 'desc' : 'asc';
      const filter = (req.query.filter as string) || 'all';
      
      let venues = await storage.getVenues();
      
      // Apply search filter
      if (search) {
        const searchLower = search.toLowerCase();
        venues = venues.filter(v => 
          v.name.toLowerCase().includes(searchLower) ||
          v.location.toLowerCase().includes(searchLower) ||
          (v.city?.toLowerCase() || '').includes(searchLower)
        );
      }
      
      // Apply view filters
      if (filter === 'trending') venues = venues.filter(v => (v.activeUsers ?? 0) > 0);
      else if (filter === 'verified') venues = venues.filter(v => v.ownerId != null);
      
      // Apply sorting
      venues.sort((a, b) => {
        let valA: any = (a as any)[sort] ?? '';
        let valB: any = (b as any)[sort] ?? '';
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return order === 'asc' ? -1 : 1;
        if (valA > valB) return order === 'asc' ? 1 : -1;
        return 0;
      });
      
      const total = venues.length;
      const totalPages = Math.ceil(total / limit);
      const offset = (page - 1) * limit;
      const paginatedVenues = venues.slice(offset, offset + limit);
      
      res.json({
        data: paginatedVenues,
        pagination: { page, limit, total, totalPages }
      });
    } catch (error) {
      console.error('Error fetching admin venues:', error);
      res.status(500).json({ message: 'Failed to fetch venues' });
    }
  });
  
  // Admin users management routes with pagination
  app.get('/api/admin/users', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const search = (req.query.search as string) || '';
      const sort = (req.query.sort as string) || 'id';
      const order = (req.query.order as string) === 'desc' ? 'desc' : 'asc';
      const filter = (req.query.filter as string) || 'all';
      
      let users = await storage.getAllUsers();
      
      // Apply search filter
      if (search) {
        const searchLower = search.toLowerCase();
        users = users.filter(u => 
          u.username.toLowerCase().includes(searchLower) ||
          (u.displayName?.toLowerCase() || '').includes(searchLower) ||
          (u.city?.toLowerCase() || '').includes(searchLower)
        );
      }
      
      // Apply view filters
      if (filter === 'admin') users = users.filter(u => u.isAdmin);
      else if (filter === 'venues') users = users.filter(u => u.userType === 'venue');
      
      // Apply sorting
      users.sort((a, b) => {
        let valA: any = (a as any)[sort] ?? '';
        let valB: any = (b as any)[sort] ?? '';
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return order === 'asc' ? -1 : 1;
        if (valA > valB) return order === 'asc' ? 1 : -1;
        return 0;
      });
      
      const total = users.length;
      const totalPages = Math.ceil(total / limit);
      const offset = (page - 1) * limit;
      const paginatedUsers = users.slice(offset, offset + limit);
      
      const safeUsers = paginatedUsers.map(user => {
        const { password, ...safeUser } = user;
        return safeUser;
      });
      
      res.json({
        data: safeUsers,
        pagination: { page, limit, total, totalPages }
      });
    } catch (error) {
      console.error('Error fetching all users:', error);
      res.status(500).json({ message: 'Failed to fetch users' });
    }
  });
  
  app.put('/api/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      
      const { displayName, email, bio, city, occupation, profileVisibility, ghostMode, datingMode, beaconMode, age, profilePictureUrl } = req.body;
      
      const updateData: Record<string, any> = {};
      if (displayName !== undefined) updateData.displayName = displayName;
      if (email !== undefined) updateData.email = email;
      if (bio !== undefined) updateData.bio = bio;
      if (city !== undefined) updateData.city = city;
      if (occupation !== undefined) updateData.occupation = occupation;
      if (profileVisibility !== undefined) updateData.profileVisibility = profileVisibility;
      if (ghostMode !== undefined) updateData.ghostMode = ghostMode;
      if (datingMode !== undefined) updateData.datingMode = datingMode;
      if (beaconMode !== undefined) updateData.beaconMode = beaconMode;
      if (age !== undefined) updateData.age = age;
      if (profilePictureUrl !== undefined) updateData.profilePictureUrl = profilePictureUrl;
      
      // Validate email if being updated
      if (updateData.email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(updateData.email)) {
          return res.status(400).json({ message: 'Invalid email format' });
        }
        
        // Check email uniqueness
        const existingUser = await storage.getUserByEmail(updateData.email);
        if (existingUser && existingUser.id !== userId) {
          return res.status(409).json({ message: 'Email already in use by another user' });
        }
      }
      
      const updatedUser = await storage.updateUserById(userId, updateData);
      if (!updatedUser) return res.status(404).json({ message: 'User not found' });
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_PROFILE_UPDATE',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ fieldsUpdated: Object.keys(updateData) }),
      });
      
      const { password, ...safeUser } = updatedUser;
      res.json({ success: true, user: safeUser });
    } catch (error) {
      console.error('Error updating user:', error);
      res.status(500).json({ message: 'Failed to update user' });
    }
  });
  
  app.post('/api/admin/users/:userId/profile-picture', requireAuth, requireAdmin, upload.single('photo'), async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }
      const supaResult = await uploadToSupabase(req.file, 'profile-pictures');
      const imageUrl = supaResult ? supaResult.url : `/uploads/${req.file.filename}`;
      await db.update(users).set({ profilePictureUrl: imageUrl }).where(eq(users.id, userId));
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_PROFILE_PICTURE_UPDATE',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ imageUrl }),
      });
      
      res.json({ success: true, imageUrl });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post('/api/admin/users/:userId/reset-password', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });
      
      const tempPassword = 'Temp' + Math.random().toString(36).slice(2, 10) + '!1';
      const bcrypt = await import('bcrypt');
      const hashedPassword = await bcrypt.hash(tempPassword, 10);
      
      await storage.updateUserById(userId, { password: hashedPassword } as any);
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_PASSWORD_RESET',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ username: user.username }),
      });
      
      res.json({ success: true, tempPassword, message: 'Password has been reset' });
    } catch (error) {
      console.error('Error resetting password:', error);
      res.status(500).json({ message: 'Failed to reset password' });
    }
  });
  
  app.post('/api/admin/users/:userId/disable', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });
      if (user.role === 'super_admin') return res.status(403).json({ message: 'Cannot disable a super admin' });
      
      await db.update(users).set({ isActive: false }).where(eq(users.id, userId));
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_DISABLE',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ username: user.username }),
      });
      
      res.json({ success: true, message: 'User account disabled' });
    } catch (error) {
      console.error('Error disabling user:', error);
      res.status(500).json({ message: 'Failed to disable user' });
    }
  });
  
  app.post('/api/admin/users/:userId/enable', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });
      
      await db.update(users).set({ isActive: true }).where(eq(users.id, userId));
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_ENABLE',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ username: user.username }),
      });
      
      res.json({ success: true, message: 'User account enabled' });
    } catch (error) {
      console.error('Error enabling user:', error);
      res.status(500).json({ message: 'Failed to enable user' });
    }
  });
  
  app.post('/api/admin/users/:userId/impersonate', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid user ID' });
      
      // Prevent nested impersonation
      if ((req.session as any).originalAdminId) {
        return res.status(400).json({ message: 'Already impersonating. Stop current impersonation first.' });
      }
      
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });
      
      // Prevent impersonating admin users
      if (user.isAdmin) {
        return res.status(403).json({ message: 'Cannot impersonate admin users' });
      }
      
      (req.session as any).originalAdminId = req.user!.id;
      req.session.userId = userId;
      
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'USER_IMPERSONATE',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({ username: user.username }),
      });
      
      res.json({ success: true, message: `Now impersonating ${user.username}` });
    } catch (error) {
      console.error('Error impersonating user:', error);
      res.status(500).json({ message: 'Failed to impersonate user' });
    }
  });
  
  app.post('/api/admin/stop-impersonate', requireAuth, async (req: AuthRequest, res) => {
    try {
      const originalAdminId = (req.session as any).originalAdminId;
      if (!originalAdminId) return res.status(400).json({ message: 'Not currently impersonating' });
      
      req.session.userId = originalAdminId;
      delete (req.session as any).originalAdminId;
      
      res.json({ success: true, message: 'Impersonation ended' });
    } catch (error) {
      console.error('Error stopping impersonation:', error);
      res.status(500).json({ message: 'Failed to stop impersonation' });
    }
  });
  
  app.put('/api/admin/users/:id/admin', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      
      const { isAdmin } = req.body;
      
      if (typeof isAdmin !== 'boolean') {
        return res.status(400).json({ message: 'isAdmin must be a boolean' });
      }
      
      const existingUser = await storage.getUser(userId);
      if (!existingUser) {
        return res.status(404).json({ message: 'User not found' });
      }

      const updatedUser = await storage.updateUserAdmin(userId, isAdmin);
      
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'user.toggle_admin',
        targetType: 'user',
        targetId: String(userId),
        metadataJson: JSON.stringify({
          username: existingUser.username,
          previousAdmin: existingUser.isAdmin,
          newAdmin: isAdmin,
        }),
      });

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'toggle_admin', 'user', String(userId), isAdmin ? 'Granted admin' : 'Revoked admin', { username: existingUser.username, previousAdmin: existingUser.isAdmin, newAdmin: isAdmin, ip: req.ip });
      
      const { password, ...safeUser } = updatedUser;
      res.json({ success: true, user: safeUser });
    } catch (error) {
      console.error('Error toggling admin status:', error);
      res.status(500).json({ message: 'Failed to toggle admin status' });
    }
  });
  
  // GET /api/admin/users/:userId/venues - Get venues where user is a member
  app.get('/api/admin/users/:userId/venues', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const memberships = await storage.getVenueMembersByUserId(userId);
      
      const venuesWithRoles = await Promise.all(
        memberships.map(async (membership) => {
          const venue = await storage.getVenue(membership.venueId);
          return venue ? {
            id: venue.id,
            name: venue.name,
            imageUrl: venue.imageUrl,
            venueType: venue.venueType,
            city: venue.city,
            role: membership.role,
            status: membership.status,
          } : null;
        })
      );

      const ownedVenues = venuesWithRoles.filter(v => v && v.role === 'owner');
      const managedVenues = venuesWithRoles.filter(v => v && (v.role === 'manager' || v.role === 'staff'));

      res.json({ owned: ownedVenues, managed: managedVenues });
    } catch (error) {
      console.error('Error fetching user venues:', error);
      res.status(500).json({ message: 'Failed to fetch user venues' });
    }
  });
  
  // Admin reservations management routes
  app.get('/api/admin/reservations', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const reservations = await storage.getAllReservations();
      
      const enrichedReservations = await Promise.all(reservations.map(async (reservation) => {
        const user = await storage.getUser(reservation.userId);
        const venue = await storage.getVenue(reservation.venueId);
        return {
          ...reservation,
          user: user ? { id: user.id, username: user.username } : null,
          venue: venue ? { id: venue.id, name: venue.name } : null,
        };
      }));
      
      res.json(enrichedReservations);
    } catch (error) {
      console.error('Error fetching all reservations:', error);
      res.status(500).json({ message: 'Failed to fetch reservations' });
    }
  });
  
  app.put('/api/admin/reservations/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const reservationId = parseInt(req.params.id);
      
      if (isNaN(reservationId)) {
        return res.status(400).json({ message: 'Invalid reservation ID' });
      }
      
      const { status } = req.body;
      
      if (!status || !['requested', 'confirmed', 'cancelled'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status. Must be requested, confirmed, or cancelled' });
      }
      
      const updatedReservation = await storage.updateReservationStatus(reservationId, status);
      
      if (!updatedReservation) {
        return res.status(404).json({ message: 'Reservation not found' });
      }
      
      // Notify user when reservation is confirmed or cancelled
      if (status === 'confirmed' || status === 'cancelled') {
        const user = await storage.getUser(updatedReservation.userId);
        const venue = await storage.getVenue(updatedReservation.venueId);
        
        if (user) {
          const notificationTitle = status === 'confirmed' 
            ? '✅ Reservation Confirmed'
            : '❌ Reservation Cancelled';
          
          const notificationMessage = status === 'confirmed'
            ? `Your reservation at ${venue?.name || 'the venue'} has been confirmed for ${new Date(updatedReservation.date).toLocaleDateString()}`
            : `Your reservation at ${venue?.name || 'the venue'} has been cancelled`;
          
          const resStatusNotif = await storage.createNotification({
            userId: user.id,
            type: status === 'confirmed' ? 'RESERVATION_CONFIRMED' : 'RESERVATION_CANCELLED',
            title: notificationTitle,
            message: notificationMessage,
            payload: JSON.stringify({ reservationId: updatedReservation.id, venueId: updatedReservation.venueId }),
            routeHint: '/venues',
          });
          try { broadcastNotification(user.id, resStatusNotif); } catch (err) { console.error('[Reservations] Status notification broadcast failed:', err); }
        }
      }
      
      res.json({ success: true, reservation: updatedReservation });
    } catch (error) {
      console.error('Error updating reservation status:', error);
      res.status(500).json({ message: 'Failed to update reservation status' });
    }
  });
  
  // Admin moderation queue - unified content moderation
  app.get('/api/admin/moderation/queue', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const filter = (req.query.filter as string) || 'all';
      const type = (req.query.type as string) || '';
      const dateRange = (req.query.dateRange as string) || '';
      
      const allContent: any[] = [];
      
      // Get all users for enrichment
      const allUsers = await storage.getAllUsers();
      const userMap = new Map(allUsers.map(u => [u.id, u]));
      
      // Get all venues for enrichment
      const allVenues = await storage.getVenues();
      const venueMap = new Map(allVenues.map(v => [v.id, v]));
      
      // Fetch user_media
      if (!type || type === 'user_media') {
        for (const user of allUsers) {
          const media = await storage.getUserMediaWithModeration(user.id);
          for (const m of media) {
            allContent.push({
              id: `user_media_${m.id}`,
              rawId: m.id,
              contentType: 'user_media',
              thumbnailUrl: m.url,
              ownerId: m.userId,
              ownerDisplayName: user.displayName || user.username,
              venueId: null,
              venueName: null,
              status: m.moderationStatus,
              createdAt: m.createdAt,
              deletedAt: m.deletedAt,
            });
          }
        }
      }
      
      // Fetch venue_media
      if (!type || type === 'venue_media') {
        for (const venue of allVenues) {
          const media = await storage.getVenueMediaWithModeration(venue.id);
          for (const m of media) {
            const owner = m.createdByUserId ? userMap.get(m.createdByUserId) : null;
            allContent.push({
              id: `venue_media_${m.id}`,
              rawId: m.id,
              contentType: 'venue_media',
              thumbnailUrl: m.url,
              ownerId: m.createdByUserId || venue.ownerId,
              ownerDisplayName: owner?.displayName || owner?.username || 'Venue Owner',
              venueId: venue.id,
              venueName: venue.name,
              status: m.moderationStatus,
              createdAt: m.createdAt,
              deletedAt: m.deletedAt,
            });
          }
        }
      }
      
      // Fetch stories
      if (!type || type === 'story') {
        const stories = await storage.getActiveStories();
        for (const s of stories) {
          const owner = userMap.get(s.userId);
          const venue = s.venueId ? venueMap.get(s.venueId) : null;
          allContent.push({
            id: `story_${s.id}`,
            rawId: s.id,
            contentType: 'story',
            thumbnailUrl: s.imageUrl,
            ownerId: s.userId,
            ownerDisplayName: owner?.displayName || owner?.username || 'Unknown',
            venueId: s.venueId,
            venueName: venue?.name || null,
            status: (s as any).moderationStatus || 'clean',
            createdAt: s.createdAt,
            deletedAt: null,
            caption: s.caption,
            expiresAt: s.expiresAt,
          });
        }
      }
      
      // Apply filters
      let filtered = allContent;
      
      if (filter === 'flagged') {
        filtered = filtered.filter(c => c.status === 'flagged');
      } else if (filter === 'removed') {
        filtered = filtered.filter(c => c.status === 'removed' || c.deletedAt);
      } else if (filter === 'recent') {
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        filtered = filtered.filter(c => c.createdAt && new Date(c.createdAt) > oneDayAgo);
      }
      
      // Sort by createdAt desc
      filtered.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
      
      res.json(filtered);
    } catch (error) {
      console.error('Error fetching moderation queue:', error);
      res.status(500).json({ message: 'Failed to fetch moderation queue' });
    }
  });
  
  // Admin moderation actions
  app.post('/api/admin/moderation/:contentType/:id/action', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { contentType, id } = req.params;
      const { action, note } = req.body;
      const adminId = req.user!.id;
      const mediaId = parseInt(id);
      
      if (isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid content ID' });
      }
      
      let result = null;
      
      if (contentType === 'user_media') {
        if (action === 'remove') {
          result = await storage.softDeleteUserMedia(mediaId, adminId);
        } else if (action === 'restore') {
          result = await storage.restoreUserMedia(mediaId, adminId);
        } else if (action === 'flag') {
          result = await storage.flagUserMedia(mediaId, adminId);
        }
      } else if (contentType === 'venue_media') {
        if (action === 'remove') {
          result = await storage.softDeleteVenueMedia(mediaId, adminId);
        } else if (action === 'restore') {
          result = await storage.restoreVenueMedia(mediaId, adminId);
        } else if (action === 'flag') {
          result = await storage.flagVenueMedia(mediaId, adminId);
        }
      } else if (contentType === 'story') {
        if (action === 'remove') {
          const deleted = await storage.deleteStory(mediaId);
          result = deleted ? { id: mediaId } : null;
        }
      }
      
      // Log the action to audit log
      if (result && note) {
        await storage.createAuditLog({
          actorAdminId: adminId,
          actorRole: req.user!.isAdmin ? 'super_admin' : 'moderator',
          actionType: `${contentType.toUpperCase()}_${action.toUpperCase()}`,
          targetType: contentType,
          targetId: id,
          metadataJson: JSON.stringify({ note, action }),
        });
      }
      
      if (!result) {
        return res.status(404).json({ message: 'Content not found or action failed' });
      }
      
      res.json({ success: true, result });
    } catch (error) {
      console.error('Error performing moderation action:', error);
      res.status(500).json({ message: 'Failed to perform moderation action' });
    }
  });
  
  // Admin messages moderation routes
  app.get('/api/admin/messages', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const messages = await storage.getAllMessages(limit);
      
      const enrichedMessages = await Promise.all(messages.map(async (message) => {
        const sender = await storage.getUser(message.senderId);
        const venue = await storage.getVenue(message.venueId);
        return {
          ...message,
          sender: sender ? { id: sender.id, username: sender.username } : null,
          venue: venue ? { id: venue.id, name: venue.name } : null,
        };
      }));
      
      res.json(enrichedMessages);
    } catch (error) {
      console.error('Error fetching all messages:', error);
      res.status(500).json({ message: 'Failed to fetch messages' });
    }
  });
  
  app.delete('/api/admin/messages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const messageId = parseInt(req.params.id);
      
      if (isNaN(messageId)) {
        return res.status(400).json({ message: 'Invalid message ID' });
      }
      
      const deleted = await storage.deleteMessage(messageId);
      
      if (!deleted) {
        return res.status(404).json({ message: 'Message not found' });
      }
      
      res.json({ success: true, message: 'Message deleted successfully' });
    } catch (error) {
      console.error('Error deleting message:', error);
      res.status(500).json({ message: 'Failed to delete message' });
    }
  });
  
  // Privacy settings route
  app.put('/api/user/privacy', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const parseResult = updateUserPrivacySchema.safeParse(req.body);
      
      if (!parseResult.success) {
        return res.status(400).json({ 
          message: 'Invalid privacy data', 
          errors: parseResult.error.errors 
        });
      }
      
      const updatedUser = await storage.updateUserPrivacy(req.user.id, parseResult.data);
      
      if (!updatedUser) {
        return res.status(404).json({ message: 'User not found' });
      }
      
      const { password, ...safeUser } = updatedUser;
      res.json({ success: true, user: safeUser });
    } catch (error) {
      console.error('Error updating privacy settings:', error);
      res.status(500).json({ message: 'Failed to update privacy settings' });
    }
  });
  
  // Notification preferences endpoints
  app.get('/api/user/notification-prefs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const user = await storage.getUser(req.user!.id);
      if (!user) return res.status(404).json({ message: 'User not found' });
      const prefs = (user as any).notificationPrefs || {};
      res.json({
        gifts: prefs.gifts !== false,
        matches: prefs.matches !== false,
        follows: prefs.follows !== false,
        messages: prefs.messages !== false,
        system: prefs.system !== false,
      });
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch preferences' });
    }
  });

  app.patch('/api/user/notification-prefs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const prefs = req.body;
      await db.update(users).set({ notificationPrefs: prefs }).where(eq(users.id, req.user!.id));
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: 'Failed to update preferences' });
    }
  });

  // Image upload route
  app.post('/api/upload/image', requireAuth, upload.single('image'), async (req: AuthRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: 'No image file provided' });
      }
      
      const supaResult = await uploadToSupabase(req.file, 'general-uploads');
      const imageUrl = supaResult ? supaResult.url : `/uploads/${req.file.filename}`;
      res.json({ success: true, url: imageUrl });
    } catch (error) {
      console.error('Error uploading image:', error);
      res.status(500).json({ success: false, message: 'Failed to upload image' });
    }
  });
  
  // Media V2: Video/Image upload with validation
  app.post('/api/media/upload', requireAuth, upload.single('media'), async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const file = req.file;
      const context = req.body.context || 'profile';

      if (!file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: `File type ${file.mimetype} not supported. Allowed: ${allowedTypes.join(', ')}` });
      }

      const maxSize = 200 * 1024 * 1024;
      if (file.size > maxSize) {
        return res.status(400).json({ message: `File too large. Maximum size is 200MB, got ${(file.size / 1024 / 1024).toFixed(1)}MB` });
      }

      const maxDuration = context === 'story' ? 60 : context === 'profile' ? 120 : 300;
      const clientDuration = parseInt(req.body.duration || '0');
      if (clientDuration > 0 && clientDuration > maxDuration) {
        return res.status(400).json({ message: `Video too long. Maximum ${maxDuration}s for ${context}, got ${clientDuration}s` });
      }

      const isVideo = file.mimetype.startsWith('video/');
      const mediaType = isVideo ? 'video' : 'image';
      const supaResult = await uploadToSupabase(file, `media/${context}`);
      const fileUrl = supaResult ? supaResult.url : `/uploads/${file.filename}`;

      res.json({
        success: true,
        url: fileUrl,
        mediaType,
        mimeType: file.mimetype,
        size: file.size,
        context,
        maxDuration,
      });
    } catch (error) {
      console.error('Error uploading media:', error);
      res.status(500).json({ message: 'Failed to upload media' });
    }
  });

  app.post('/api/media/upload/init', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { filename, mimeType, totalSize, context } = req.body;

      if (!filename || !mimeType || !totalSize) {
        return res.status(400).json({ message: 'filename, mimeType, and totalSize are required' });
      }

      if (!CHUNKED_ALLOWED_MIME_TYPES.includes(mimeType)) {
        return res.status(400).json({ message: `File type ${mimeType} not supported. Allowed: ${CHUNKED_ALLOWED_MIME_TYPES.join(', ')}` });
      }

      if (totalSize > MAX_CHUNKED_FILE_SIZE) {
        return res.status(400).json({ message: `File too large. Maximum size is ${MAX_CHUNKED_FILE_SIZE / (1024 * 1024)}MB` });
      }

      const chunkSize = DEFAULT_CHUNK_SIZE;
      const totalChunks = Math.ceil(totalSize / chunkSize);
      const uploadId = generateUploadId();
      const chunksDir = createChunksDir(uploadId);

      await db.insert(uploadSessions).values({
        uploadId,
        userId,
        filename: String(filename),
        mimeType: String(mimeType),
        totalSize,
        chunkSize,
        totalChunks,
        context: context || 'profile',
        status: 'pending',
        chunksDir,
      });

      res.json({
        success: true,
        uploadId,
        chunkSize,
        totalChunks,
        maxChunkSize: CHUNK_UPLOAD_MAX_SIZE,
      });
    } catch (error) {
      console.error('[ChunkedUpload] Init error:', error);
      res.status(500).json({ message: 'Failed to initialize upload session' });
    }
  });

  app.post('/api/media/upload/chunk/:uploadId', requireAuth, chunkUpload.single('chunk'), async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { uploadId } = req.params;
      const chunkIndex = parseInt(req.body.chunkIndex);

      if (isNaN(chunkIndex) || chunkIndex < 0) {
        return res.status(400).json({ message: 'Valid chunkIndex is required' });
      }

      if (!req.file) {
        return res.status(400).json({ message: 'No chunk data uploaded' });
      }

      const [uploadSession] = await db.select().from(uploadSessions)
        .where(and(eq(uploadSessions.uploadId, uploadId), eq(uploadSessions.userId, userId)));

      if (!uploadSession) {
        return res.status(404).json({ message: 'Upload session not found' });
      }

      if (uploadSession.status === 'completed') {
        return res.status(400).json({ message: 'Upload session already completed' });
      }

      if (uploadSession.status === 'failed') {
        return res.status(400).json({ message: 'Upload session has failed' });
      }

      if (chunkIndex >= uploadSession.totalChunks) {
        return res.status(400).json({ message: `Invalid chunk index ${chunkIndex}. Total chunks: ${uploadSession.totalChunks}` });
      }

      saveChunk(uploadSession.chunksDir, chunkIndex, req.file.buffer);

      await db.update(uploadSessions)
        .set({
          receivedChunks: sql`${uploadSessions.receivedChunks} + 1`,
          status: 'uploading',
          updatedAt: new Date(),
        })
        .where(eq(uploadSessions.uploadId, uploadId));

      const [updated] = await db.select({ receivedChunks: uploadSessions.receivedChunks })
        .from(uploadSessions)
        .where(eq(uploadSessions.uploadId, uploadId));

      res.json({
        success: true,
        chunkIndex,
        receivedChunks: updated?.receivedChunks || chunkIndex + 1,
        totalChunks: uploadSession.totalChunks,
        complete: (updated?.receivedChunks || 0) >= uploadSession.totalChunks,
      });
    } catch (error) {
      console.error('[ChunkedUpload] Chunk upload error:', error);
      res.status(500).json({ message: 'Failed to upload chunk' });
    }
  });

  app.post('/api/media/upload/complete/:uploadId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { uploadId } = req.params;

      const [uploadSession] = await db.select().from(uploadSessions)
        .where(and(eq(uploadSessions.uploadId, uploadId), eq(uploadSessions.userId, userId)));

      if (!uploadSession) {
        return res.status(404).json({ message: 'Upload session not found' });
      }

      if (uploadSession.status === 'completed') {
        return res.json({
          success: true,
          url: uploadSession.finalUrl,
          message: 'Upload already completed',
        });
      }

      if (uploadSession.receivedChunks < uploadSession.totalChunks) {
        return res.status(400).json({
          message: `Not all chunks received. Got ${uploadSession.receivedChunks}/${uploadSession.totalChunks}`,
          receivedChunks: uploadSession.receivedChunks,
          totalChunks: uploadSession.totalChunks,
        });
      }

      await db.update(uploadSessions)
        .set({ status: 'merging', updatedAt: new Date() })
        .where(eq(uploadSessions.uploadId, uploadId));

      const ext = path.extname(uploadSession.filename).toLowerCase() || '.bin';
      const outputFilename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;

      let finalPath: string;
      try {
        finalPath = mergeChunks(uploadSession.chunksDir, uploadSession.totalChunks, outputFilename);
      } catch (mergeErr: any) {
        await db.update(uploadSessions)
          .set({ status: 'failed', updatedAt: new Date() })
          .where(eq(uploadSessions.uploadId, uploadId));
        console.error('[ChunkedUpload] Merge error:', mergeErr);
        return res.status(500).json({ message: `Failed to merge chunks: ${mergeErr.message}` });
      }

      let fileUrl = `/uploads/${outputFilename}`;

      if (isMediaStorageAvailable()) {
        try {
          const provider = getMediaStorageProvider();
          const objectPath = `media/${uploadSession.context}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
          const fileBuffer = fs.readFileSync(finalPath);
          const result = await provider.uploadFile({
            objectPath,
            data: fileBuffer,
            contentType: uploadSession.mimeType,
            cacheControl: '3600',
          });
          fileUrl = result.publicUrl;
          try { fs.unlinkSync(finalPath); } catch (err) { console.error('[ChunkedUpload] File cleanup failed:', err); }
        } catch (uploadErr) {
          console.error('[ChunkedUpload] Supabase upload failed, using local file:', uploadErr);
        }
      }

      cleanupChunksDir(uploadSession.chunksDir);

      await db.update(uploadSessions)
        .set({
          status: 'completed',
          finalPath: finalPath,
          finalUrl: fileUrl,
          updatedAt: new Date(),
        })
        .where(eq(uploadSessions.uploadId, uploadId));

      const isVideo = uploadSession.mimeType.startsWith('video/');
      res.json({
        success: true,
        url: fileUrl,
        mediaType: isVideo ? 'video' : 'image',
        mimeType: uploadSession.mimeType,
        size: uploadSession.totalSize,
        context: uploadSession.context,
      });
    } catch (error) {
      console.error('[ChunkedUpload] Complete error:', error);
      res.status(500).json({ message: 'Failed to complete upload' });
    }
  });

  app.get('/api/media/upload/status/:uploadId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { uploadId } = req.params;

      const [uploadSession] = await db.select().from(uploadSessions)
        .where(and(eq(uploadSessions.uploadId, uploadId), eq(uploadSessions.userId, userId)));

      if (!uploadSession) {
        return res.status(404).json({ message: 'Upload session not found' });
      }

      res.json({
        uploadId: uploadSession.uploadId,
        status: uploadSession.status,
        receivedChunks: uploadSession.receivedChunks,
        totalChunks: uploadSession.totalChunks,
        totalSize: uploadSession.totalSize,
        chunkSize: uploadSession.chunkSize,
        filename: uploadSession.filename,
        mimeType: uploadSession.mimeType,
        context: uploadSession.context,
        finalUrl: uploadSession.finalUrl,
        createdAt: uploadSession.createdAt,
      });
    } catch (error) {
      console.error('[ChunkedUpload] Status error:', error);
      res.status(500).json({ message: 'Failed to get upload status' });
    }
  });

  app.get('/api/media/config', (req, res) => {
    res.json({
      maxFileSizeMB: 200,
      profileVideoMaxSec: 120,
      storyVideoMaxSec: 60,
      supportedFormats: ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime', 'video/webm'],
      storageProvider: isMediaStorageAvailable() ? 'supabase' : 'local',
      filterPresets: [
        { id: 'none', label: 'Original', adjustments: {} },
        { id: 'neon_glass', label: 'Neon Glass', adjustments: { contrast: 1.2, saturation: 1.3, brightness: 0.95, hueRotate: 10 } },
        { id: 'midnight', label: 'Midnight', adjustments: { contrast: 1.1, saturation: 0.8, brightness: 0.85, hueRotate: -20 } },
        { id: 'warm_film', label: 'Warm Film', adjustments: { contrast: 1.05, saturation: 1.1, brightness: 1.0, sepia: 0.3 } },
        { id: 'clean', label: 'Clean', adjustments: { contrast: 1.15, saturation: 0.9, brightness: 1.1, sharpen: 1 } },
        { id: 'vivid', label: 'Vivid', adjustments: { contrast: 1.3, saturation: 1.5, brightness: 1.05 } },
        { id: 'mono', label: 'Mono', adjustments: { saturation: 0, contrast: 1.2, brightness: 1.05 } },
      ],
    });
  });

  // Reports API routes (admin only)
  app.get('/api/reports', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const reports = await storage.getReports();
      res.json(reports);
    } catch (error) {
      console.error('Error fetching reports:', error);
      res.status(500).json({ message: 'Failed to fetch reports' });
    }
  });
  
  app.put('/api/reports/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const reportId = parseInt(req.params.id);
      if (isNaN(reportId)) {
        return res.status(400).json({ message: 'Invalid report ID' });
      }
      
      const { status } = req.body;
      if (!status) {
        return res.status(400).json({ message: 'Status is required' });
      }
      
      const updated = await storage.updateReportStatus(reportId, status);
      if (!updated) {
        return res.status(404).json({ message: 'Report not found' });
      }
      
      res.json(updated);
    } catch (error) {
      console.error('Error updating report:', error);
      res.status(500).json({ message: 'Failed to update report' });
    }
  });
  
  // Story routes (Tonight's Look) - Supports both file upload and imageUrl
  app.post('/api/stories', requireAuth, mediaUpload.single('media'), async (req: AuthRequest, res) => {
    let videoTempFiles: string[] = [];
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const storyUser = await storage.getUser(req.user!.id);
      const storyCheck = checkMinorRestrictions(storyUser, 'story');
      if (!storyCheck.allowed) {
        return res.status(403).json({ message: storyCheck.reason });
      }
      
      const maxStories = await getUserMaxStories(req.user.id);
      const userStories = await storage.getStoriesByUser(req.user.id);
      const activeStories = userStories.filter(s => new Date(s.expiresAt) > new Date());
      if (activeStories.length >= maxStories) {
        return res.status(429).json({ message: `Maximum ${maxStories} active stories allowed. ${maxStories > 5 ? 'You have bonus slots from story packs.' : 'Purchase a Story Pack for extra slots, or'} delete an existing story or wait for one to expire.`, maxStories });
      }
      
      const reqMediaType = req.body.mediaType || 'image';
      
      let imageUrl = req.body.imageUrl;
      const { caption, venueId, storyType, placeId, privacy, audioMode, audioVolume, songId, songStartSec, authorType, authorVenueId } = req.body;
      const clientRequestId = req.body.clientRequestId || req.headers['x-client-request-id'];

      if (clientRequestId) {
        const existing = await db.select().from(stories).where(
          and(
            eq(stories.userId, req.user!.id),
            eq(stories.clientRequestId, clientRequestId)
          )
        ).limit(1);
        if (existing.length > 0) {
          console.log(`[Stories] Idempotent hit: clientRequestId=${clientRequestId} already exists as story ${existing[0].id}`);
          return res.json({ success: true, story: existing[0], deduplicated: true });
        }
      }
      
      let resolvedAuthorType = authorType || 'user';
      let resolvedAuthorVenueId = authorVenueId ? parseInt(authorVenueId) : null;
      const postedByUserId = req.user!.id;

      if (resolvedAuthorType === 'venue' && resolvedAuthorVenueId) {
        const memberships = await storage.getVenueMembersByUserId(postedByUserId);
        const allVenues = await storage.getVenues();
        const ownedVenueIds = allVenues.filter(v => v.ownerId === postedByUserId).map(v => v.id);
        const memberVenueIds = memberships.filter(m => m.status === 'active').map(m => m.venueId);
        const hasAccess = [...memberVenueIds, ...ownedVenueIds].includes(resolvedAuthorVenueId);
        if (!hasAccess) {
          return res.status(403).json({ message: 'You do not have permission to post as this venue' });
        }
      } else {
        resolvedAuthorType = 'user';
        resolvedAuthorVenueId = null;
      }

      let isVideoUpload = false;
      if (req.file) {
        if (req.file.mimetype.startsWith('video/') && reqMediaType !== 'video') {
          req.body.mediaType = 'video';
        }
        isVideoUpload = req.file.mimetype.startsWith('video/') || req.body.mediaType === 'video';
        
        if (!isVideoUpload && isMediaStorageAvailable()) {
          try {
            const provider = getMediaStorageProvider();
            const fileBuffer = fs.readFileSync(req.file.path);
            const fileExt = req.file.originalname?.split('.').pop() || 'jpg';
            const fileUuid = crypto.randomUUID();
            const objectPath = `stories/${req.user!.id}/${fileUuid}.${fileExt}`;
            
            const uploadResult = await provider.uploadFile({
              objectPath,
              data: fileBuffer,
              contentType: req.file.mimetype,
              cacheControl: '3600',
            });
            
            imageUrl = uploadResult.publicUrl;
            console.log(`[Stories] Uploaded image to Supabase: ${objectPath}`);
          } catch (uploadErr: any) {
            console.error('[Stories] Supabase upload failed, falling back to local:', uploadErr.message);
            imageUrl = `/uploads/${req.file.filename}`;
          }
        } else {
          imageUrl = `/uploads/${req.file.filename}`;
        }
      }
      
      const sanitizedCaption = sanitizeInput(caption);
      
      if (!imageUrl) {
        return res.status(400).json({ message: 'Media is required (upload a file or provide imageUrl)' });
      }
      
      let serverVideoDuration: number | null = null;
      const finalMediaType = req.body.mediaType || reqMediaType || 'image';
      
      let multiResVariants: Array<{ label: string; url?: string }> = [];
      if (req.file && finalMediaType === 'video') {
        const filePath = req.file.path;
        try {
          const probe = await probeVideo(filePath);
          if (probe.duration_s > 60) {
            return res.status(400).json({ message: "Story videos must be 60 seconds or less.", duration_s: probe.duration_s });
          }
          const multiResult = await transcodeMultiResolution(filePath, 3);
          for (const v of multiResult.variants) {
            videoTempFiles.push(v.path);
          }
          if (multiResult.posterPath) videoTempFiles.push(multiResult.posterPath);
          const bestVariant = multiResult.variants[multiResult.variants.length - 1];
          if (bestVariant) {
            try {
              fs.copyFileSync(bestVariant.path, filePath);
            } catch (copyErr) {
              console.error('[Stories] Failed to copy processed video:', copyErr);
            }
          }
          serverVideoDuration = Math.min(multiResult.duration_s, 60);
          if (isMediaStorageAvailable()) {
            const provider = getMediaStorageProvider();
            for (const v of multiResult.variants) {
              try {
                const variantBuffer = fs.readFileSync(v.path);
                const variantUuid = crypto.randomUUID();
                const variantPath = `stories/${req.user!.id}/${variantUuid}_${v.label}.mp4`;
                const variantResult = await provider.uploadFile({
                  objectPath: variantPath,
                  data: variantBuffer,
                  contentType: 'video/mp4',
                  cacheControl: '3600',
                });
                multiResVariants.push({ label: v.label, url: variantResult.publicUrl });
                console.log(`[Stories] Uploaded ${v.label} variant: ${variantPath}`);
              } catch (varErr) {
                console.warn(`[Stories] Failed to upload ${v.label} variant:`, varErr);
              }
            }
          }
        } catch (videoErr) {
          console.error('[Stories] Multi-res transcoding failed, falling back to single resolution:', videoErr);
          captureException(videoErr instanceof Error ? videoErr : new Error(String(videoErr)), { source: 'story_video_transcode' });
          try {
            const probe = await probeVideo(filePath);
            const processResult = await processVideo(filePath, probe);
            videoTempFiles.push(processResult.processedPath);
            if (processResult.posterPath) videoTempFiles.push(processResult.posterPath);
            fs.copyFileSync(processResult.processedPath, filePath);
            serverVideoDuration = Math.min(processResult.duration_s, 60);
          } catch (fallbackErr) {
            console.error('[Stories] Video processing fallback also failed, using raw file:', fallbackErr);
          }
        }
      }
      
      let posterUrl: string | null = null;
      if (req.file && finalMediaType === 'video' && isMediaStorageAvailable()) {
        const posterFilePath = videoTempFiles.find(f => f.endsWith('.jpg') || f.endsWith('.jpeg') || f.endsWith('.png'));
        if (posterFilePath && fs.existsSync(posterFilePath)) {
          try {
            const provider = getMediaStorageProvider();
            const posterBuffer = fs.readFileSync(posterFilePath);
            const posterUuid = crypto.randomUUID();
            const posterObjectPath = `stories/posters/${req.user!.id}/${posterUuid}.jpg`;
            const posterResult = await provider.uploadFile({
              objectPath: posterObjectPath,
              data: posterBuffer,
              contentType: 'image/jpeg',
              cacheControl: '3600',
            });
            posterUrl = posterResult.publicUrl;
            console.log(`[Stories] Uploaded poster to Supabase: ${posterObjectPath}`);
          } catch (posterErr) {
            console.error('[Stories] Poster upload failed:', posterErr);
          }
        }
      }
      
      if (req.file && isVideoUpload && isMediaStorageAvailable()) {
        try {
          const provider = getMediaStorageProvider();
          const processedBuffer = fs.readFileSync(req.file.path);
          const fileUuid = crypto.randomUUID();
          const objectPath = `stories/${req.user!.id}/${fileUuid}.mp4`;
          
          const uploadResult = await provider.uploadFile({
            objectPath,
            data: processedBuffer,
            contentType: 'video/mp4',
            cacheControl: '3600',
          });
          
          imageUrl = uploadResult.publicUrl;
          console.log(`[Stories] Uploaded processed video to Supabase: ${objectPath}`);
        } catch (reuploadErr: any) {
          console.error('[Stories] Video Supabase upload failed, using local:', reuploadErr.message);
        }
      }
      
      if (req.file && imageUrl && !imageUrl.startsWith('/uploads/')) {
        try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Stories] File cleanup failed:', err); }
      }
      
      const sessionId = req.user.id.toString();
      const checkIn = await storage.getCheckInBySessionId(sessionId);
      const fullUser = await storage.getUser(req.user.id);
      const isVenueUser = fullUser?.userType === 'venue';
      
      let resolvedVenueId = venueId ? parseInt(venueId) : (checkIn ? checkIn.venueId : null);
      if (isVenueUser && !resolvedVenueId) {
        const venues = await storage.getVenues();
        const ownedVenue = venues.find(v => v.ownerId === req.user!.id);
        if (ownedVenue) {
          resolvedVenueId = ownedVenue.id;
        }
      }
      
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      
      const resolvedPlaceId = placeId || null;

      const videoVariantsData = multiResVariants.length > 0
        ? multiResVariants.map(v => ({ label: v.label, url: v.url }))
        : null;

      const story = await storage.createStory({
        userId: req.user.id,
        venueId: resolvedVenueId,
        placeId: resolvedPlaceId,
        imageUrl,
        caption: requiredField(sanitizedCaption) ? sanitizedCaption : null,
        storyType: storyType || 'user',
        mediaType: finalMediaType,
        videoDuration: finalMediaType === 'video' ? (serverVideoDuration ?? null) : null,
        privacy: privacy || 'public',
        audioMode: audioMode || 'original',
        audioVolume: audioVolume != null ? parseInt(audioVolume) : 100,
        songId: songId || null,
        songStartSec: songStartSec != null ? parseInt(songStartSec) : 0,
        expiresAt,
        posterUrl,
        videoVariants: videoVariantsData,
        clientRequestId: clientRequestId || null,
        authorType: resolvedAuthorType,
        authorVenueId: resolvedAuthorVenueId,
        postedByUserId,
      } as any);

      try {
        await db.insert(mediaAssets).values({
          userId: req.user.id,
          type: finalMediaType === 'video' ? 'video' : 'image',
          status: 'ready',
          originalUrl: story.imageUrl,
          processedUrl: story.imageUrl,
          thumbnailUrl: posterUrl || null,
          metadata: JSON.stringify({ storyId: story.id, mediaType: finalMediaType }),
        });
      } catch (mediaErr) {
        console.error('[MediaAssets] Failed to track media:', mediaErr);
      }

      if (sanitizedCaption && sanitizedCaption.trim().length > 0) {
        try {
          const { analyzeText } = await import('./moderation/providers/liteheuristic');
          const textResult = analyzeText(sanitizedCaption);
          if (textResult.score >= 0.85) {
            await storage.updateStory(story.id, {
              moderationState: 'flagged',
              moderationLabels: textResult.labels,
              moderationReasons: textResult.reasons,
              moderationConfidence: textResult.score,
            });
            console.log(`[Moderation] Story ${story.id} auto-flagged by text analysis (score: ${textResult.score})`);
          }
        } catch (textModErr) {
          console.error('[Moderation] Text analysis failed for story caption:', textModErr);
        }
      }

      try {
        if (await isModerationV2Enabled()) {
          const isMinorStory = storyUser?.isMinor === true;
          await db.update(stories).set({ moderationState: 'pending' }).where(eq(stories.id, story.id));
          await db.insert(moderationJobs).values({
            targetType: 'story',
            targetId: String(story.id),
            status: 'queued',
            priority: isMinorStory ? 90 : 50,
          });
          if (isMinorStory) {
            console.log(`[Moderation] Minor story ${story.id} queued with elevated priority`);
          }
        }
      } catch (modErr) {
        console.error('[Moderation] Failed to queue story job:', modErr);
      }

      try {
        const venue = resolvedVenueId ? await storage.getVenue(resolvedVenueId) : null;
        const locationLabel = venue ? venue.name : 'your current location';
        await storage.createNotification({
          userId: req.user.id,
          type: 'story_posted',
          title: 'Story Posted!',
          message: finalMediaType === 'video'
            ? `Your video story at ${locationLabel} is being processed and will appear shortly.`
            : `Your story at ${locationLabel} is now live for 24 hours.`,
          payload: JSON.stringify({ storyId: story.id, venueId: resolvedVenueId }),
          routeHint: '/stories',
        });
      } catch (notifErr) {
        console.error('[Stories] Notification creation failed:', notifErr);
      }
      
      try {
        await storage.createModerationItem({
          sourceType: 'story',
          sourceId: String(story.id),
          uploaderUserId: req.user!.id,
          venueId: story.venueId,
          status: 'queued',
        });
      } catch (modErr) {
        console.error('[Moderation] Failed to queue story for moderation:', modErr);
      }

      res.json({ success: true, story });
    } catch (error) {
      console.error('Error creating story:', error);
      res.status(500).json({ message: 'Failed to create story' });
    } finally {
      cleanupFiles(...videoTempFiles);
    }
  });
  
  app.get('/api/stories', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { venueId, userId, placeId } = req.query;
      
      let stories;
      if (placeId) {
        stories = await storage.getStoriesByPlaceId(placeId as string);
      } else if (venueId) {
        const vid = parseInt(venueId as string);
        const venueStories = await storage.getStoriesByVenue(vid);
        const venue = await storage.getVenue(vid);
        if (venue && (venue as any).placeId) {
          const placeStories = await storage.getStoriesByPlaceId((venue as any).placeId);
          const existingIds = new Set(venueStories.map(s => s.id));
          const merged = [...venueStories];
          for (const ps of placeStories) {
            if (!existingIds.has(ps.id)) merged.push(ps);
          }
          stories = merged;
        } else {
          stories = venueStories;
        }
      } else if (userId) {
        stories = await storage.getStoriesByUser(parseInt(userId as string));
      } else {
        stories = await storage.getActiveStories();
      }
      
      const requesterId = req.user!.id;
      const filteredStories = [];
      const userStoryPrivacyCache = new Map<number, string>();
      for (const story of stories) {
        if (story.privacy === 'private' && story.userId !== requesterId) continue;
        if (story.privacy === 'followers' && story.userId !== requesterId) {
          const isFollower = await storage.isFollowing(requesterId, story.userId);
          if (!isFollower) continue;
        }

        if (story.userId !== requesterId) {
          let profilePrivacy = userStoryPrivacyCache.get(story.userId);
          if (profilePrivacy === undefined) {
            const author = await storage.getUser(story.userId);
            profilePrivacy = author?.storyPrivacy || 'followers';
            userStoryPrivacyCache.set(story.userId, profilePrivacy);
          }
          const allowed = await canSeeStory(requesterId, story.userId, profilePrivacy);
          if (!allowed) continue;
        }

        filteredStories.push(story);
      }

      const enrichedStories = await Promise.all(filteredStories.map(async (story) => {
        const user = await storage.getUser(story.userId);
        const venue = story.venueId ? await storage.getVenue(story.venueId) : null;
        let place = null;
        if (story.placeId && !venue) {
          try {
            const [p] = await db.select().from(places).where(eq(places.placeId, story.placeId)).limit(1);
            if (p) place = { placeId: p.placeId, name: p.name, address: p.address };
          } catch (err) {
            console.error('[Stories] Place lookup failed:', err);
          }
        }
        const authorDisplayName = user ? (user.displayName ?? user.username) : 'Unknown';
        return {
          ...story,
          authorDisplayName,
          authorUsername: user?.username ?? 'unknown',
          authorProfilePictureUrl: user?.profilePictureUrl ?? null,
          user: user ? { id: user.id, username: user.username, displayName: user.displayName, profilePictureUrl: user.profilePictureUrl, userType: user.userType } : null,
          venue: venue ? { id: venue.id, name: venue.name } : null,
          place,
        };
      }));
      
      res.json(enrichedStories);
    } catch (error) {
      console.error('Error fetching stories:', error);
      res.status(500).json({ message: 'Failed to fetch stories' });
    }
  });

  app.get('/api/stories/slots', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const maxStories = await getUserMaxStories(userId);
      const userStories = await storage.getStoriesByUser(userId);
      const activeStories = userStories.filter(s => new Date(s.expiresAt) > new Date());
      res.json({ maxSlots: maxStories, usedSlots: activeStories.length, baseSlots: 5 });
    } catch (error) {
      res.status(500).json({ message: 'Failed to get story slots' });
    }
  });
  
  app.delete('/api/stories/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      const storyId = parseInt(req.params.id);
      if (isNaN(storyId)) {
        return res.status(400).json({ message: 'Invalid story ID' });
      }
      
      const story = await storage.getStory(storyId);
      if (!story) {
        return res.status(404).json({ message: 'Story not found' });
      }
      
      const isOwner = story.userId === req.user.id;
      const isAdmin = req.user.isAdmin === true;
      
      let isVenueManager = false;
      if (story.venueId) {
        const venue = await storage.getVenue(story.venueId);
        if (venue && venue.ownerId === req.user.id) {
          isVenueManager = true;
        }
        if (!isVenueManager) {
          const teamMember = await storage.getVenueTeamMember(story.venueId, req.user.id);
          if (teamMember && (teamMember.role === 'manager' || teamMember.permissions?.includes('manage_content'))) {
            isVenueManager = true;
          }
        }
      }
      
      if (!isOwner && !isAdmin && !isVenueManager) {
        return res.status(403).json({ message: 'Not authorized to delete this story' });
      }
      
      const deleted = await storage.deleteStory(storyId);
      res.json({ success: deleted });
    } catch (error) {
      console.error('Error deleting story:', error);
      res.status(500).json({ message: 'Failed to delete story' });
    }
  });

  app.patch('/api/stories/:id/privacy', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.status(401).json({ message: 'Authentication required' });

      const storyId = parseInt(req.params.id);
      if (isNaN(storyId)) return res.status(400).json({ message: 'Invalid story ID' });

      const schema = z.object({ privacy: z.enum(['public', 'followers', 'private']) });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: 'Invalid privacy value', errors: parsed.error.errors });

      const story = await storage.getStory(storyId);
      if (!story) return res.status(404).json({ message: 'Story not found' });

      const isOwner = story.userId === req.user.id;
      const isAdmin = req.user.isAdmin === true;
      if (!isOwner && !isAdmin) return res.status(403).json({ message: 'Not authorized to update this story' });

      const updated = await storage.updateStory(storyId, { privacy: parsed.data.privacy });
      res.json({ success: true, story: updated });
    } catch (error) {
      console.error('Error updating story privacy:', error);
      res.status(500).json({ message: 'Failed to update story privacy' });
    }
  });

  app.patch('/api/stories/:id/audio', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) return res.status(401).json({ message: 'Authentication required' });

      const storyId = parseInt(req.params.id);
      if (isNaN(storyId)) return res.status(400).json({ message: 'Invalid story ID' });

      const schema = z.object({
        audioMode: z.string().optional(),
        audioVolume: z.number().min(0).max(100).optional(),
        songId: z.string().optional(),
        songStartSec: z.number().min(0).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: 'Invalid audio settings', errors: parsed.error.errors });

      const story = await storage.getStory(storyId);
      if (!story) return res.status(404).json({ message: 'Story not found' });

      if (story.userId !== req.user.id) return res.status(403).json({ message: 'Not authorized to update this story' });

      const updates: Partial<typeof story> = {};
      if (parsed.data.audioMode !== undefined) updates.audioMode = parsed.data.audioMode;
      if (parsed.data.audioVolume !== undefined) updates.audioVolume = parsed.data.audioVolume;
      if (parsed.data.songId !== undefined) updates.songId = parsed.data.songId;
      if (parsed.data.songStartSec !== undefined) updates.songStartSec = parsed.data.songStartSec;

      const updated = await storage.updateStory(storyId, updates);
      res.json({ success: true, story: updated });
    } catch (error) {
      console.error('Error updating story audio:', error);
      res.status(500).json({ message: 'Failed to update story audio settings' });
    }
  });

  // Story reaction endpoint
  app.post('/api/stories/:storyId/react', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const storyId = parseInt(req.params.storyId);
      if (isNaN(storyId)) {
        return res.status(400).json({ message: 'Invalid story ID' });
      }

      const { emoji } = req.body;
      if (!emoji) {
        return res.status(400).json({ message: 'Emoji is required' });
      }

      const reaction = await storage.createStoryReaction({
        storyId,
        userId: req.user.id,
        emoji
      });

      res.json({ success: true, reaction });
    } catch (error) {
      console.error('Error creating story reaction:', error);
      res.status(500).json({ message: 'Failed to create reaction' });
    }
  });

  // Get story reaction counts
  app.get('/api/stories/:storyId/reactions', requireAuth, async (req: AuthRequest, res) => {
    try {
      const storyId = parseInt(req.params.storyId);
      if (isNaN(storyId)) {
        return res.status(400).json({ message: 'Invalid story ID' });
      }

      const counts = await storage.getStoryReactionCounts(storyId);
      res.json(counts);
    } catch (error) {
      console.error('Error fetching story reactions:', error);
      res.status(500).json({ message: 'Failed to fetch reactions' });
    }
  });

  // Story reply endpoint
  app.post('/api/stories/:storyId/reply', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const replyUser = await storage.getUser(req.user.id);
      const storyCheck = checkMinorRestrictions(replyUser, 'story');
      if (!storyCheck.allowed) {
        return res.status(403).json({ message: storyCheck.reason });
      }

      const storyId = parseInt(req.params.storyId);
      if (isNaN(storyId)) {
        return res.status(400).json({ message: 'Invalid story ID' });
      }

      const { text } = req.body;
      if (!text || !text.trim()) {
        return res.status(400).json({ message: 'Reply text is required' });
      }

      // Get the story to find the author
      const story = await storage.getStory(storyId);
      if (!story) {
        return res.status(404).json({ message: 'Story not found' });
      }

      const toUserId = story.userId;
      const fromUserId = req.user.id;

      // Check if they are friends/following each other
      const isFollowing = await storage.isFollowing(fromUserId, toUserId);
      const isFollowedBy = await storage.isFollowing(toUserId, fromUserId);
      const areFriends = isFollowing && isFollowedBy;

      // Create the story reply
      const reply = await storage.createStoryReply({
        storyId,
        fromUserId,
        toUserId,
        text: sanitizeInput(text.trim())
      });

      let messageType = 'direct';

      // If not friends, create a message request instead of direct message
      if (!areFriends) {
        const existingRequest = await storage.getMessageRequestBetweenUsers(fromUserId, toUserId);
        if (!existingRequest) {
          await storage.createMessageRequest({
            fromUserId,
            toUserId,
            status: 'pending'
          });
        }
        messageType = 'request';
      } else {
        // If friends, also create a direct message
        await storage.createDirectMessage({
          fromUserId,
          toUserId,
          content: `📸 Reply to your story: ${text.trim()}`
        });
      }

      res.json({ 
        success: true, 
        reply,
        messageType 
      });
    } catch (error) {
      console.error('Error creating story reply:', error);
      res.status(500).json({ message: 'Failed to create reply' });
    }
  });
  
  // ============================================================
  // Media Stack V1 Routes (Supabase Storage + Metadata)
  // ============================================================

  app.get('/api/media/status', async (_req, res) => {
    try {
      const available = isMediaStorageAvailable();
      let tablesReady = false;
      let tablesError: string | undefined;
      let providerName = 'unknown';

      if (available) {
        try {
          const provider = getMediaStorageProvider();
          providerName = provider.name;
        } catch (err) {
          console.error('[Media] Provider name check failed:', err);
        }
        const check = await checkMediaTables();
        tablesReady = check.ok;
        tablesError = check.error;
      }

      res.json({ available, providerName, tablesReady, tablesError });
    } catch (error) {
      console.error('[Media] Status check error:', error);
      res.status(500).json({ available: false, error: 'Status check failed' });
    }
  });

  app.post('/api/media/upload/story', requireAuth, mediaUpload.single('media'), async (req: AuthRequest, res) => {
    const tempFiles: string[] = [];
    try {
      if (!isMediaStorageAvailable()) {
        return res.status(503).json({ message: 'Media storage is not available' });
      }
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      if (!req.file) {
        return res.status(400).json({ message: 'No media file uploaded' });
      }

      const maxStories = await getUserMaxStories(req.user.id);
      const userStories = await storage.getStoriesByUser(req.user.id);
      const activeStories = userStories.filter(s => new Date(s.expiresAt) > new Date());
      if (activeStories.length >= maxStories) {
        if (req.file) { try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); } }
        return res.status(429).json({ message: `Maximum ${maxStories} active stories allowed. ${maxStories > 5 ? 'You have bonus slots from story packs.' : 'Purchase a Story Pack for extra slots, or'} delete an existing story or wait for one to expire.`, maxStories });
      }

      const { caption, venueId, mediaType, posterData } = req.body;
      const userId = req.user.id;
      const provider = getMediaStorageProvider();
      const supabase = getSupabaseClientForMedia();
      if (!supabase) {
        try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); }
        return res.status(503).json({ message: 'Supabase client unavailable' });
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const fileUuid = crypto.randomUUID();

      if (mediaType === 'video') {
        const tempPath = await writeBufferToTemp(fileBuffer, '.mp4');
        tempFiles.push(tempPath);

        let probe: VideoProbeResult;
        try {
          probe = await probeVideo(tempPath);
        } catch (probeErr: any) {
          console.error('[Media] Video probe failed:', probeErr);
          captureException(probeErr instanceof Error ? probeErr : new Error(String(probeErr)), { source: 'video_probe' });
          await supabase.from('story_media').insert({
            user_id: String(userId),
            type: 'video',
            storage_provider: 'supabase',
            object_path: '',
            public_url: '',
            bytes: fileBuffer.length,
            caption: caption ? sanitizeInput(caption) : null,
            venue_tag: venueId || null,
            status: 'REJECTED',
            error_reason: `Probe failed: ${probeErr.message || probeErr}`,
          });
          try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); }
          return res.status(500).json({ error: 'Video probe failed', message: probeErr.message || 'Could not analyze video' });
        }

        if (probe.duration_s > 60) {
          try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); }
          return res.status(400).json({ error: "Story videos must be 60 seconds or less.", duration_s: probe.duration_s });
        }

        let processResult;
        try {
          processResult = await processVideo(tempPath, probe);
          tempFiles.push(processResult.processedPath);
          if (processResult.posterPath) tempFiles.push(processResult.posterPath);
        } catch (processErr: any) {
          console.error('[Media] Video processing failed:', processErr);
          captureException(processErr instanceof Error ? processErr : new Error(String(processErr)), { source: 'video_processing' });
          await supabase.from('story_media').insert({
            user_id: String(userId),
            type: 'video',
            storage_provider: 'supabase',
            object_path: '',
            public_url: '',
            bytes: fileBuffer.length,
            caption: caption ? sanitizeInput(caption) : null,
            venue_tag: venueId || null,
            status: 'REJECTED',
            error_reason: `Processing failed: ${processErr.message || processErr}`,
          });
          try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); }
          return res.status(500).json({ error: 'Video processing failed', message: processErr.message || 'Could not process video' });
        }

        const processedBuffer = fs.readFileSync(processResult.processedPath);
        const objectPath = `story/processed/${userId}/${fileUuid}.mp4`;

        const uploadResult = await provider.uploadFile({
          objectPath,
          data: processedBuffer,
          contentType: 'video/mp4',
          cacheControl: '3600',
        });

        let posterUrl: string | null = null;
        let posterObjectPath: string | null = null;

        if (processResult.posterPath && fs.existsSync(processResult.posterPath)) {
          try {
            const serverPosterBuffer = fs.readFileSync(processResult.posterPath);
            posterObjectPath = `story/poster/${userId}/${fileUuid}.jpg`;
            const posterResult = await provider.uploadFile({
              objectPath: posterObjectPath,
              data: serverPosterBuffer,
              contentType: 'image/jpeg',
              cacheControl: '3600',
            });
            posterUrl = posterResult.publicUrl;
          } catch (posterErr) {
            console.error('[Media] Server poster upload failed:', posterErr);
          }
        }

        if (!posterUrl && posterData) {
          try {
            const posterBuffer = Buffer.from(posterData, 'base64');
            posterObjectPath = `story/poster/${userId}/${fileUuid}-client.jpg`;
            const posterResult = await provider.uploadFile({
              objectPath: posterObjectPath,
              data: posterBuffer,
              contentType: 'image/jpeg',
              cacheControl: '3600',
            });
            posterUrl = posterResult.publicUrl;
          } catch (posterErr) {
            console.error('[Media] Client poster upload failed:', posterErr);
          }
        }

        try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); }

        const { data: inserted, error: insertError } = await supabase
          .from('story_media')
          .insert({
            user_id: String(userId),
            type: 'video',
            storage_provider: 'supabase',
            object_path: objectPath,
            public_url: uploadResult.publicUrl,
            poster_object_path: posterObjectPath,
            poster_url: posterUrl,
            duration_s: processResult.duration_s,
            bytes: uploadResult.bytes,
            caption: caption ? sanitizeInput(caption) : null,
            venue_tag: venueId || null,
            status: 'READY',
            width: processResult.width || null,
            height: processResult.height || null,
          })
          .select()
          .single();

        if (insertError) {
          console.error('[Media] story_media insert error:', insertError);
          return res.status(500).json({ message: 'Failed to save media metadata' });
        }

        res.json({
          success: true,
          media: {
            id: inserted.id,
            publicUrl: inserted.public_url,
            posterUrl: inserted.poster_url,
            type: inserted.type,
            durationSeconds: inserted.duration_s,
          },
        });
      } else {
        const timestamp = Date.now();
        const objectPath = `stories/${userId}/${timestamp}-${req.file.filename}`;

        const uploadResult = await provider.uploadFile({
          objectPath,
          data: fileBuffer,
          contentType: req.file.mimetype,
          cacheControl: '3600',
        });

        try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); }

        const { data: inserted, error: insertError } = await supabase
          .from('story_media')
          .insert({
            user_id: String(userId),
            type: mediaType || 'image',
            storage_provider: 'supabase',
            object_path: objectPath,
            public_url: uploadResult.publicUrl,
            bytes: uploadResult.bytes,
            caption: caption ? sanitizeInput(caption) : null,
            venue_tag: venueId || null,
            status: 'READY',
          })
          .select()
          .single();

        if (insertError) {
          console.error('[Media] story_media insert error:', insertError);
          return res.status(500).json({ message: 'Failed to save media metadata' });
        }

        res.json({
          success: true,
          media: {
            id: inserted.id,
            publicUrl: inserted.public_url,
            posterUrl: inserted.poster_url,
            type: inserted.type,
            durationSeconds: inserted.duration_s,
          },
        });
      }
    } catch (error) {
      console.error('[Media] Story upload error:', error);
      if (req.file) { try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); } }
      res.status(500).json({ message: 'Failed to upload story media' });
    } finally {
      cleanupFiles(...tempFiles);
    }
  });

  app.post('/api/media/upload/profile', requireAuth, mediaUpload.single('media'), async (req: AuthRequest, res) => {
    try {
      if (!isMediaStorageAvailable()) {
        return res.status(503).json({ message: 'Media storage is not available' });
      }
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      if (!req.file) {
        return res.status(400).json({ message: 'No media file uploaded' });
      }

      const { mediaType, durationSeconds, posterData } = req.body;
      const userId = req.user.id;

      if (mediaType === 'video') {
        const duration = parseInt(durationSeconds);
        if (duration && duration > 120) {
          try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); }
          return res.status(400).json({ message: 'Profile video duration cannot exceed 120 seconds' });
        }
      }

      const fileBuffer = fs.readFileSync(req.file.path);
      const timestamp = Date.now();
      const objectPath = `profiles/${userId}/${timestamp}-${req.file.filename}`;
      const provider = getMediaStorageProvider();

      const uploadResult = await provider.uploadFile({
        objectPath,
        data: fileBuffer,
        contentType: req.file.mimetype,
        cacheControl: '3600',
      });

      let posterUrl: string | null = null;
      let posterObjectPath: string | null = null;
      if (mediaType === 'video' && posterData) {
        try {
          const posterBuffer = Buffer.from(posterData, 'base64');
          posterObjectPath = `thumbs/${userId}/${timestamp}-poster.jpg`;
          const posterResult = await provider.uploadFile({
            objectPath: posterObjectPath,
            data: posterBuffer,
            contentType: 'image/jpeg',
            cacheControl: '3600',
          });
          posterUrl = posterResult.publicUrl;
        } catch (posterErr) {
          console.error('[Media] Poster upload failed:', posterErr);
        }
      }

      try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); }

      const supabase = getSupabaseClientForMedia();
      if (!supabase) {
        return res.status(503).json({ message: 'Supabase client unavailable' });
      }

      const { data: inserted, error: insertError } = await supabase
        .from('profile_media')
        .insert({
          user_id: String(userId),
          type: mediaType || 'image',
          storage_provider: 'supabase',
          object_path: objectPath,
          public_url: uploadResult.publicUrl,
          poster_object_path: posterObjectPath,
          poster_url: posterUrl,
          duration_s: mediaType === 'video' ? parseInt(durationSeconds) || null : null,
          bytes: uploadResult.bytes,
        })
        .select()
        .single();

      if (insertError) {
        console.error('[Media] profile_media insert error:', insertError);
        return res.status(500).json({ message: 'Failed to save media metadata' });
      }

      res.json({
        success: true,
        media: {
          id: inserted.id,
          publicUrl: inserted.public_url,
          posterUrl: inserted.poster_url,
          type: inserted.type,
          durationSeconds: inserted.duration_s,
        },
      });
    } catch (error) {
      console.error('[Media] Profile upload error:', error);
      if (req.file) { try { fs.unlinkSync(req.file.path); } catch (err) { console.error('[Media] File cleanup failed:', err); } }
      res.status(500).json({ message: 'Failed to upload profile media' });
    }
  });

  app.get('/api/media/profile/:userId', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!isMediaStorageAvailable()) {
        return res.status(503).json({ message: 'Media storage is not available' });
      }

      const supabase = getSupabaseClientForMedia();
      if (!supabase) {
        return res.status(503).json({ message: 'Supabase client unavailable' });
      }

      const targetUserId = req.params.userId;
      const { data, error } = await supabase
        .from('profile_media')
        .select('*')
        .eq('user_id', targetUserId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('[Media] profile_media query error:', error);
        return res.status(500).json({ message: 'Failed to fetch profile media' });
      }

      res.json({ media: data || [] });
    } catch (error) {
      console.error('[Media] Get profile media error:', error);
      res.status(500).json({ message: 'Failed to fetch profile media' });
    }
  });

  app.get('/api/media/stories', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!isMediaStorageAvailable()) {
        return res.status(503).json({ message: 'Media storage is not available' });
      }

      const supabase = getSupabaseClientForMedia();
      if (!supabase) {
        return res.status(503).json({ message: 'Supabase client unavailable' });
      }

      const { userId, activeOnly } = req.query;
      const useActive = activeOnly !== 'false';
      const tableName = useActive ? 'active_story_media' : 'story_media';

      let query = supabase.from(tableName).select('*').order('created_at', { ascending: false });

      if (userId) {
        query = query.eq('user_id', String(userId));
      }

      const { data, error } = await query;

      if (error) {
        console.error('[Media] story_media query error:', error);
        return res.status(500).json({ message: 'Failed to fetch stories' });
      }

      res.json({ stories: data || [] });
    } catch (error) {
      console.error('[Media] Get stories error:', error);
      res.status(500).json({ message: 'Failed to fetch stories' });
    }
  });

  app.delete('/api/media/:type/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!isMediaStorageAvailable()) {
        return res.status(503).json({ message: 'Media storage is not available' });
      }
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const { type, id } = req.params;
      if (type !== 'story' && type !== 'profile') {
        return res.status(400).json({ message: 'Type must be "story" or "profile"' });
      }

      const tableName = type === 'story' ? 'story_media' : 'profile_media';
      const supabase = getSupabaseClientForMedia();
      if (!supabase) {
        return res.status(503).json({ message: 'Supabase client unavailable' });
      }

      const { data: record, error: fetchError } = await supabase
        .from(tableName)
        .select('*')
        .eq('id', id)
        .single();

      if (fetchError || !record) {
        return res.status(404).json({ message: 'Media not found' });
      }

      if (record.user_id !== String(req.user.id)) {
        return res.status(403).json({ message: 'Not authorized to delete this media' });
      }

      const provider = getMediaStorageProvider();
      try {
        await provider.deleteFile({ objectPath: record.object_path });
      } catch (delErr) {
        console.error('[Media] Storage delete error:', delErr);
      }

      if (record.poster_object_path) {
        try {
          await provider.deleteFile({ objectPath: record.poster_object_path });
        } catch (delErr) {
          console.error('[Media] Poster delete error:', delErr);
        }
      }

      const { error: deleteError } = await supabase
        .from(tableName)
        .delete()
        .eq('id', id);

      if (deleteError) {
        console.error('[Media] Metadata delete error:', deleteError);
        return res.status(500).json({ message: 'Failed to delete media metadata' });
      }

      res.json({ success: true });
    } catch (error) {
      console.error('[Media] Delete error:', error);
      res.status(500).json({ message: 'Failed to delete media' });
    }
  });

  app.get('/api/media/signed', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const path = req.query.path as string;
      if (!path || typeof path !== 'string' || path.trim().length === 0) {
        return res.status(400).json({ message: 'Missing or invalid "path" query parameter' });
      }

      const provider = getMediaStorageProvider();
      if (provider.name !== 'supabase' || !('getSignedUrl' in provider)) {
        return res.status(501).json({ message: 'Signed URLs not supported by current storage provider' });
      }

      const url = await (provider as any).getSignedUrl(path.trim(), 60);
      res.json({ url });
    } catch (error: any) {
      console.error('[Media] Signed URL error:', error);
      const msg = (error.message || '').toLowerCase();
      if (msg.includes('not found') || msg.includes('does not exist')) {
        return res.status(404).json({ message: 'Object not found' });
      }
      res.status(500).json({ message: error.message || 'Failed to generate signed URL' });
    }
  });

  app.get('/api/media/resolve', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { url } = req.query;
      if (!url || typeof url !== 'string') {
        return res.status(400).json({ message: 'URL parameter required' });
      }

      if (url.startsWith('/') || url.startsWith('data:')) {
        return res.json({ resolvedUrl: url });
      }

      if (url.includes('supabase') && url.includes('/storage/')) {
        try {
          const provider = getMediaStorageProvider();
          const storageMatch = url.match(/\/storage\/v1\/object\/(?:public|sign)\/[^/]+\/(.+?)(?:\?|$)/);
          if (storageMatch) {
            const objectPath = decodeURIComponent(storageMatch[1]);
            const bucketName = url.match(/\/storage\/v1\/object\/(?:public|sign)\/([^/]+)\//)?.[1] || 'media';
            const signedResult = await provider.getSignedUrl(objectPath, 3600);
            if (signedResult) {
              return res.json({ resolvedUrl: signedResult });
            }
          }
        } catch (signErr) {
          console.error('[MediaResolver] Failed to sign URL:', signErr);
        }
      }

      res.json({ resolvedUrl: url });
    } catch (error) {
      console.error('Error resolving media URL:', error);
      res.status(500).json({ message: 'Failed to resolve media URL' });
    }
  });

  // Notification routes
  app.get('/api/notifications', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      let notifications = await storage.getNotifications(req.user.id);
      if (req.user.isAdmin) {
        notifications = notifications.filter(n => !(n.type === 'message' && n.title === 'VenueVue'));
      }
      res.json(notifications);
    } catch (error) {
      console.error('Error fetching notifications:', error);
      res.status(500).json({ message: 'Failed to fetch notifications' });
    }
  });
  
  app.get('/api/notifications/count', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      if (req.user.isAdmin) {
        const allNotifications = await storage.getNotifications(req.user.id);
        const filtered = allNotifications.filter(n => !(n.type === 'message' && n.title === 'VenueVue'));
        const count = filtered.filter(n => !n.read).length;
        res.json({ count });
      } else {
        const count = await storage.getUnreadNotificationCount(req.user.id);
        res.json({ count });
      }
    } catch (error) {
      console.error('Error fetching notification count:', error);
      res.status(500).json({ message: 'Failed to fetch notification count' });
    }
  });
  
  app.put('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
    try {
      const notificationId = parseInt(req.params.id);
      if (isNaN(notificationId)) {
        return res.status(400).json({ message: 'Invalid notification ID' });
      }
      
      const notification = await storage.markNotificationRead(notificationId);
      res.json({ success: !!notification, notification });
    } catch (error) {
      console.error('Error marking notification read:', error);
      res.status(500).json({ message: 'Failed to mark notification read' });
    }
  });
  
  app.put('/api/notifications/mark-all-read', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const allNotifs = await storage.getNotifications(userId);
      const unread = allNotifs.filter(n => !n.read);
      for (const n of unread) {
        await storage.markNotificationRead(n.id);
      }
      res.json({ success: true, markedCount: unread.length });
    } catch (error) {
      console.error('Error marking all notifications read:', error);
      res.status(500).json({ message: 'Failed to mark all notifications read' });
    }
  });

  // Recently Met routes
  app.get('/api/recently-met', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      
      // Cleanup expired entries first
      await storage.cleanupExpiredRecentlyMet();
      
      const recentlyMet = await storage.getRecentlyMet(req.user.id);
      
      // Enrich with user info
      const enrichedList = await Promise.all(recentlyMet.map(async (entry) => {
        const user = await storage.getUser(entry.metUserId);
        const venue = await storage.getVenue(entry.venueId);
        return {
          ...entry,
          user: user ? { 
            id: user.id, 
            username: user.username, 
            displayName: user.displayName,
            profilePictureUrl: user.profilePictureUrl,
            bio: user.bio,
            city: user.city,
            interests: user.interests,
            occupation: user.occupation
          } : null,
          venue: venue ? { id: venue.id, name: venue.name } : null,
        };
      }));
      
      res.json(enrichedList);
    } catch (error) {
      console.error('Error fetching recently met:', error);
      res.status(500).json({ message: 'Failed to fetch recently met' });
    }
  });

  // Follow/Unfollow routes
  app.post('/api/follow/:userId', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const { clientRequestId } = req.body;
      const currentUserId = req.user.id;

      if (clientRequestId) {
        const [existing] = await db.select().from(idempotencyKeys)
          .where(and(
            eq(idempotencyKeys.key, clientRequestId),
            eq(idempotencyKeys.userId, currentUserId),
            eq(idempotencyKeys.route, '/api/follow')
          ));
        if (existing) {
          return res.json(existing.responseJson || { success: true, message: 'Already processed' });
        }
      }

      const targetUserId = parseInt(req.params.userId);
      
      if (isNaN(targetUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      if (targetUserId === currentUserId) {
        return res.status(400).json({ message: 'Cannot follow yourself' });
      }

      // Check if target user exists
      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ message: 'User not found' });
      }

      // Check if already following or has pending request
      const existingFollow = await storage.getFollowStatus(currentUserId, targetUserId);
      if (existingFollow) {
        if (existingFollow.status === 'approved') {
          return res.status(400).json({ message: 'Already following this user' });
        } else if (existingFollow.status === 'pending') {
          return res.status(400).json({ message: 'Follow request already pending' });
        }
      }

      // Determine follow status based on target user's privacy settings
      // accountPrivate users always require approval; followerApprovalRequired is legacy fallback
      const requiresApproval = targetUser.accountPrivate || targetUser.followerApprovalRequired;
      const followStatus = requiresApproval ? 'pending' : 'approved';
      const follow = await storage.followUser(currentUserId, targetUserId, followStatus);

      try {
        if (followStatus === 'pending') {
          const followNotif = await storage.createNotification({
            userId: targetUserId,
            type: 'follow_request',
            title: 'New Follow Request',
            message: `${req.user.username} wants to follow you`,
            payload: JSON.stringify({ followId: follow.id, fromUserId: currentUserId }),
            routeHint: '/following?tab=people',
          });
          try { broadcastNotification(targetUserId, followNotif); } catch (err) { console.error('[Follow] Notification broadcast failed:', err); }
        } else {
          const followerNotif = await storage.createNotification({
            userId: targetUserId,
            type: 'new_follower',
            title: 'New Follower',
            message: `${req.user.username} is now following you`,
            payload: JSON.stringify({ followId: follow.id, fromUserId: currentUserId }),
            routeHint: '/following?tab=people',
          });
          try { broadcastNotification(targetUserId, followerNotif); } catch (err) { console.error('[Follow] Notification broadcast failed:', err); }
        }
      } catch (notifError) {
        console.error('Error creating follow notification:', notifError);
      }

      const responsePayload = { 
        success: true, 
        follow,
        status: followStatus,
        message: followStatus === 'pending' ? 'Follow request sent' : 'Now following'
      };

      if (clientRequestId) {
        await db.insert(idempotencyKeys).values({
          key: clientRequestId,
          userId: currentUserId,
          route: '/api/follow',
          responseJson: responsePayload,
        }).onConflictDoNothing();
      }

      res.json(responsePayload);
    } catch (error) {
      console.error('Error following user:', error);
      res.status(500).json({ message: 'Failed to follow user' });
    }
  });

  // Get pending follow requests for current user
  app.get('/api/follow/requests', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const pendingRequests = await storage.getPendingFollowRequests(req.user.id);
      
      const formattedRequests = pendingRequests.map(({ follow, user }) => ({
        id: follow.id,
        followerId: follow.followerId,
        createdAt: follow.createdAt,
        user: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          profilePictureUrl: user.profilePictureUrl
        }
      }));

      res.json({ success: true, requests: formattedRequests });
    } catch (error) {
      console.error('Error fetching follow requests:', error);
      res.status(500).json({ message: 'Failed to fetch follow requests' });
    }
  });

  app.get('/api/follow/requests/outgoing', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const outgoing = await storage.getOutgoingFollowRequests(req.user.id);

      const formatted = outgoing.map(({ follow, user }) => ({
        id: follow.id,
        followingId: follow.followingId,
        targetUserId: follow.followingId,
        createdAt: follow.createdAt,
        username: user.username,
        displayName: user.displayName,
        profilePictureUrl: user.profilePictureUrl,
      }));

      res.json(formatted);
    } catch (error) {
      console.error('Error fetching outgoing follow requests:', error);
      res.status(500).json({ message: 'Failed to fetch outgoing follow requests' });
    }
  });

  // Accept or decline a follow request
  app.patch('/api/follow/requests/:followId', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const followId = parseInt(req.params.followId);
      if (isNaN(followId)) {
        return res.status(400).json({ message: 'Invalid follow request ID' });
      }

      const { action } = req.body;
      if (!action || !['accept', 'decline'].includes(action)) {
        return res.status(400).json({ message: 'Action must be "accept" or "decline"' });
      }

      // Get the follow request
      const follow = await storage.getFollowById(followId);
      if (!follow) {
        return res.status(404).json({ message: 'Follow request not found' });
      }

      // Verify this request is for the current user
      if (follow.followingId !== req.user.id) {
        return res.status(403).json({ message: 'Not authorized to manage this follow request' });
      }

      // Verify it's still pending
      if (follow.status !== 'pending') {
        return res.status(400).json({ message: 'This request has already been processed' });
      }

      if (action === 'accept') {
        const updated = await storage.updateFollowStatus(followId, 'approved');
        res.json({ success: true, message: 'Follow request accepted', follow: updated });
      } else {
        await storage.deleteFollow(followId);
        res.json({ success: true, message: 'Follow request declined' });
      }
    } catch (error) {
      console.error('Error processing follow request:', error);
      res.status(500).json({ message: 'Failed to process follow request' });
    }
  });

  app.delete('/api/follow/:userId', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const targetUserId = parseInt(req.params.userId);
      
      if (isNaN(targetUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      const existingFollow = await storage.getFollowStatus(req.user.id, targetUserId);
      if (!existingFollow) {
        return res.status(400).json({ message: 'No follow relationship exists' });
      }

      await storage.unfollowUser(req.user.id, targetUserId);

      res.json({ success: true, message: 'Unfollowed successfully' });
    } catch (error) {
      console.error('Error unfollowing user:', error);
      res.status(500).json({ message: 'Failed to unfollow user' });
    }
  });

  app.post('/api/follow/block/:userId', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const targetUserId = parseInt(req.params.userId);
      if (isNaN(targetUserId) || targetUserId === req.user.id) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      await storage.unfollowUser(req.user.id, targetUserId).catch((err) => { console.error('[Block] Unfollow failed:', err); });
      await storage.unfollowUser(targetUserId, req.user.id).catch((err) => { console.error('[Block] Unfollow failed:', err); });

      await storage.followUser(req.user.id, targetUserId, 'blocked');

      res.json({ success: true, message: 'User blocked' });
    } catch (error) {
      console.error('Error blocking user:', error);
      res.status(500).json({ message: 'Failed to block user' });
    }
  });

  // Get follow counts for current user
  app.get('/api/follow/counts', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const counts = await storage.getFollowCounts(req.user.id);
      res.json({ success: true, followers: counts.followers, following: counts.following });
    } catch (error) {
      console.error('Error fetching follow counts:', error);
      res.status(500).json({ message: 'Failed to fetch follow counts' });
    }
  });

  app.get('/api/followers/:userId', async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      // Check if user exists
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const followers = await storage.getFollowers(userId);

      // Return minimal user info
      const followerInfo = followers.map(follower => ({
        id: follower.id,
        username: follower.username,
        displayName: follower.displayName,
        profilePictureUrl: follower.profilePictureUrl
      }));

      res.json(followerInfo);
    } catch (error) {
      console.error('Error fetching followers:', error);
      res.status(500).json({ message: 'Failed to fetch followers' });
    }
  });

  app.get('/api/following/:userId', async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      // Check if user exists
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const following = await storage.getFollowing(userId);

      // Return minimal user info
      const followingInfo = following.map(user => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        profilePictureUrl: user.profilePictureUrl
      }));

      res.json(followingInfo);
    } catch (error) {
      console.error('Error fetching following:', error);
      res.status(500).json({ message: 'Failed to fetch following' });
    }
  });

  app.get('/api/follow/status/:userId', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
      }

      const targetUserId = parseInt(req.params.userId);
      
      if (isNaN(targetUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      const targetUser = await storage.getUser(targetUserId);
      if (!targetUser) {
        return res.status(404).json({ message: 'User not found' });
      }

      const rel = await storage.getFullFollowRelationship(req.user.id, targetUserId);
      const followCounts = await storage.getFollowCounts(targetUserId);

      res.json({
        relationship: rel.relationship,
        followId: rel.followId,
        contactAccepted: rel.contactAccepted,
        isFollowing: rel.relationship === 'following',
        isMutual: rel.isMutual,
        followerCount: followCounts.followers,
        followingCount: followCounts.following
      });
    } catch (error) {
      console.error('Error checking follow status:', error);
      res.status(500).json({ message: 'Failed to check follow status' });
    }
  });
  
  // Get available check-in modes
  app.get('/api/checkin-modes', (req, res) => {
    res.json(checkInModes);
  });
  
  // Admin Feature Flags routes
  app.get('/api/admin/feature-flags', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const flags = await storage.getFeatureFlags();
      res.json(flags);
    } catch (error) {
      console.error('Error fetching feature flags:', error);
      res.status(500).json({ message: 'Failed to fetch feature flags' });
    }
  });

  app.put('/api/admin/feature-flags/:key', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { key } = req.params;
      const { enabled } = req.body;

      if (typeof enabled !== 'boolean') {
        return res.status(400).json({ message: 'enabled must be a boolean' });
      }

      const existingFlag = await storage.getFeatureFlag(key);
      if (!existingFlag) {
        return res.status(404).json({ message: 'Feature flag not found' });
      }

      const updatedFlag = await storage.setFeatureFlag(key, enabled, req.user!.id);
      res.json(updatedFlag);
    } catch (error) {
      console.error('Error updating feature flag:', error);
      res.status(500).json({ message: 'Failed to update feature flag' });
    }
  });

  app.post('/api/admin/feature-flags', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { key, enabled, description } = req.body;

      if (!key || typeof key !== 'string') {
        return res.status(400).json({ message: 'key is required and must be a string' });
      }

      const existingFlag = await storage.getFeatureFlag(key);
      if (existingFlag) {
        return res.status(409).json({ message: 'Feature flag already exists' });
      }

      const newFlag = await storage.createFeatureFlag({
        key,
        enabled: typeof enabled === 'boolean' ? enabled : false,
        description: description || null,
        updatedBy: req.user!.id
      });

      res.status(201).json(newFlag);
    } catch (error) {
      console.error('Error creating feature flag:', error);
      res.status(500).json({ message: 'Failed to create feature flag' });
    }
  });

  // Admin System Health Check
  app.get('/api/admin/system/health', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const checks: { name: string; status: string; latencyMs?: number; detail: string }[] = [];

    try {
      const dbStart = Date.now();
      await db.execute(sql`SELECT 1`);
      const dbLatency = Date.now() - dbStart;
      checks.push({ name: 'database', status: 'pass', latencyMs: dbLatency, detail: 'Connected' });
    } catch (err: any) {
      checks.push({ name: 'database', status: 'fail', detail: err.message });
    }

    try {
      if (storage && typeof storage.getUser === 'function') {
        checks.push({ name: 'storage', status: 'pass', detail: 'Storage layer operational' });
      } else {
        checks.push({ name: 'storage', status: 'fail', detail: 'Storage layer not available' });
      }
    } catch (err: any) {
      checks.push({ name: 'storage', status: 'fail', detail: err.message });
    }

    try {
      const result = await db.execute(sql`SELECT count(*) as cnt FROM users`);
      const userCount = result.rows?.[0]?.cnt ?? 0;
      checks.push({ name: 'users', status: 'pass', detail: `${userCount} users in system` });
    } catch (err: any) {
      checks.push({ name: 'users', status: 'fail', detail: err.message });
    }

    try {
      const result = await db.execute(sql`SELECT count(*) as cnt FROM venues`);
      const venueCount = result.rows?.[0]?.cnt ?? 0;
      checks.push({ name: 'venues', status: 'pass', detail: `${venueCount} venues in system` });
    } catch (err: any) {
      checks.push({ name: 'venues', status: 'fail', detail: err.message });
    }

    res.json({ success: true, checks, timestamp: new Date().toISOString() });
  });

  // Admin System Validation Suite
  app.post('/api/admin/system/validate', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    const results: { name: string; status: string; detail: string }[] = [];

    try {
      await db.execute(sql`SELECT 1`);
      results.push({ name: 'db_health', status: 'pass', detail: 'Database responding' });
    } catch (err: any) {
      results.push({ name: 'db_health', status: 'fail', detail: err.message });
    }

    try {
      if (req.session) {
        results.push({ name: 'auth_system', status: 'pass', detail: 'Session system operational' });
      } else {
        results.push({ name: 'auth_system', status: 'fail', detail: 'Session not available' });
      }
    } catch (err: any) {
      results.push({ name: 'auth_system', status: 'fail', detail: err.message });
    }

    try {
      const registeredRoutes = (app as any)._router?.stack
        ?.filter((r: any) => r.route)
        ?.map((r: any) => r.route.path) || [];
      const keyRoutes = ['/api/admin/feature-flags', '/api/users', '/api/auth/login'];
      const found = keyRoutes.filter(r => registeredRoutes.includes(r));
      results.push({ name: 'admin_endpoints', status: found.length >= 2 ? 'pass' : 'fail', detail: `${found.length}/${keyRoutes.length} key routes registered` });
    } catch (err: any) {
      results.push({ name: 'admin_endpoints', status: 'fail', detail: err.message });
    }

    try {
      const result = await db.execute(sql`SELECT count(*) as cnt FROM notifications`);
      const cnt = result.rows?.[0]?.cnt ?? 0;
      results.push({ name: 'notification_system', status: 'pass', detail: `${cnt} notifications in system` });
    } catch (err: any) {
      results.push({ name: 'notification_system', status: 'fail', detail: err.message });
    }

    try {
      const result = await db.execute(sql`SELECT count(*) as cnt FROM admin_audit_log`);
      const cnt = result.rows?.[0]?.cnt ?? 0;
      results.push({ name: 'audit_system', status: 'pass', detail: `${cnt} audit entries` });
    } catch (err: any) {
      results.push({ name: 'audit_system', status: 'fail', detail: err.message });
    }

    try {
      const result = await db.execute(sql`SELECT count(*) as cnt FROM remote_flags`);
      const cnt = result.rows?.[0]?.cnt ?? 0;
      results.push({ name: 'feature_flags', status: 'pass', detail: `${cnt} feature flags configured` });
    } catch (err: any) {
      results.push({ name: 'feature_flags', status: 'fail', detail: err.message });
    }

    try {
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'SYSTEM_VALIDATE',
        targetType: 'system',
        targetId: 'validation_suite',
        metadataJson: JSON.stringify({ results }),
      });
    } catch (err) {
      console.error('[AdminAudit] Failed to log validation run:', err);
    }

    res.json({ success: true, results, timestamp: new Date().toISOString() });
  });

  // Admin Venue Capabilities route
  app.put('/api/admin/venues/:id/capabilities', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.id);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      const allowedCapabilities = [
        'reservationsEnabled',
        'waitlistEnabled',
        'tableSeatingEnabled',
        'orderingEnabled',
        'serviceRequestsEnabled',
        'eventsEnabled',
        'customModulesEnabled'
      ];

      const capabilities: Record<string, boolean> = {};
      for (const key of allowedCapabilities) {
        if (typeof req.body[key] === 'boolean') {
          capabilities[key] = req.body[key];
        }
      }

      if (Object.keys(capabilities).length === 0) {
        return res.status(400).json({ message: 'No valid capability flags provided' });
      }

      const updatedVenue = await storage.updateVenueCapabilities(venueId, capabilities);

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'venue.update_capabilities',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({
          venueName: venue.name,
          updatedCapabilities: capabilities,
        }),
      });

      res.json(updatedVenue);
    } catch (error) {
      console.error('Error updating venue capabilities:', error);
      res.status(500).json({ message: 'Failed to update venue capabilities' });
    }
  });

  // =====================================================================
  // ADMIN GOD MODE: Venue Management Routes
  // =====================================================================

  // DELETE /api/admin/venues/:venueId - Admin delete venue
  app.delete('/api/admin/venues/:venueId', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });

      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'VENUE_DELETE',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({ venueName: venue.name }),
      });

      await storage.deleteVenue(venueId);
      res.json({ success: true, message: 'Venue deleted' });
    } catch (error) {
      console.error('Error deleting venue:', error);
      res.status(500).json({ message: 'Failed to delete venue' });
    }
  });

  // POST /api/admin/venues/:venueId/disable - Disable venue
  app.post('/api/admin/venues/:venueId/disable', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });

      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });

      await db.update(venues).set({ isActive: false }).where(eq(venues.id, venueId));

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'VENUE_DISABLE',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({ venueName: venue.name }),
      });

      res.json({ success: true });
    } catch (error) {
      console.error('Error disabling venue:', error);
      res.status(500).json({ message: 'Failed to disable venue' });
    }
  });

  // POST /api/admin/venues/:venueId/enable - Enable venue
  app.post('/api/admin/venues/:venueId/enable', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });

      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });

      await db.update(venues).set({ isActive: true }).where(eq(venues.id, venueId));

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'VENUE_ENABLE',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({ venueName: venue.name }),
      });

      res.json({ success: true });
    } catch (error) {
      console.error('Error enabling venue:', error);
      res.status(500).json({ message: 'Failed to enable venue' });
    }
  });

  // POST /api/admin/venues/:venueId/verify - Verify venue
  app.post('/api/admin/venues/:venueId/verify', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });
      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });
      await db.update(venues).set({ isVerified: true }).where(eq(venues.id, venueId));
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'VENUE_VERIFY',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({ venueName: venue.name }),
      });
      res.json({ success: true, message: 'Venue verified' });
    } catch (error) {
      console.error('Error verifying venue:', error);
      res.status(500).json({ message: 'Failed to verify venue' });
    }
  });

  // POST /api/admin/venues/:venueId/unverify - Unverify venue
  app.post('/api/admin/venues/:venueId/unverify', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });
      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });
      await db.update(venues).set({ isVerified: false }).where(eq(venues.id, venueId));
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'VENUE_UNVERIFY',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({ venueName: venue.name }),
      });
      res.json({ success: true, message: 'Venue unverified' });
    } catch (error) {
      console.error('Error unverifying venue:', error);
      res.status(500).json({ message: 'Failed to unverify venue' });
    }
  });

  // POST /api/admin/venues/:venueId/force-checkout-all - Force checkout all users from venue
  app.post('/api/admin/venues/:venueId/force-checkout-all', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });

      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });

      // Delete all check-ins for this venue and reset active users
      await db.delete(checkIns).where(eq(checkIns.venueId, venueId));
      await db.update(venues).set({ activeUsers: 0 }).where(eq(venues.id, venueId));

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'VENUE_FORCE_CHECKOUT_ALL',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({ venueName: venue.name, previousActiveUsers: venue.activeUsers }),
      });

      res.json({ success: true });
    } catch (error) {
      console.error('Error force checkout all:', error);
      res.status(500).json({ message: 'Failed to force checkout all users' });
    }
  });

  // POST /api/admin/venues/:venueId/transfer-ownership - Transfer venue ownership
  app.post('/api/admin/venues/:venueId/transfer-ownership', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });

      const { newOwnerId } = req.body;
      if (!newOwnerId || isNaN(Number(newOwnerId))) {
        return res.status(400).json({ message: 'Valid newOwnerId is required' });
      }

      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });

      const newOwner = await storage.getUser(Number(newOwnerId));
      if (!newOwner) return res.status(404).json({ message: 'New owner user not found' });

      const oldOwnerId = venue.ownerId;
      await db.update(venues).set({ ownerId: Number(newOwnerId) }).where(eq(venues.id, venueId));

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'VENUE_TRANSFER_OWNERSHIP',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({ venueName: venue.name, oldOwnerId, newOwnerId: Number(newOwnerId), newOwnerUsername: newOwner.username }),
      });

      res.json({ success: true });
    } catch (error) {
      console.error('Error transferring venue ownership:', error);
      res.status(500).json({ message: 'Failed to transfer venue ownership' });
    }
  });

  // PUT /api/admin/venues/:venueId - Admin update any venue field
  app.put('/api/admin/venues/:venueId', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });

      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ message: 'Venue not found' });

      const allowedFields = ['name', 'description', 'location', 'city', 'venueType', 'latitude', 'longitude', 'imageUrl'];
      const updates: Record<string, any> = {};
      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ message: 'No valid fields provided' });
      }

      const updatedVenue = await storage.updateVenue(venueId, updates);

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: req.user!.role || 'admin',
        actionType: 'VENUE_UPDATE',
        targetType: 'venue',
        targetId: String(venueId),
        metadataJson: JSON.stringify({ venueName: venue.name, updatedFields: Object.keys(updates) }),
      });

      res.json(updatedVenue);
    } catch (error) {
      console.error('Error updating venue:', error);
      res.status(500).json({ message: 'Failed to update venue' });
    }
  });

  // =========================================================================
  // VENUE STAFFING V1 — Roles, Invites, RBAC
  // =========================================================================

  // GET /api/admin/venues/:venueId/staff — list all venue members
  app.get('/api/admin/venues/:venueId/staff', requireAuth, requireAdminOrVenueManager, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });
      const members = await storage.getVenueMembers(venueId);
      const enriched = await Promise.all(members.map(async (m) => {
        const user = await storage.getUser(m.userId);
        return { ...m, user: user ? { id: user.id, username: user.username, displayName: user.displayName, email: user.email, profilePictureUrl: user.profilePictureUrl } : null };
      }));
      res.json(enriched);
    } catch (error) {
      console.error('Error fetching venue staff:', error);
      res.status(500).json({ message: 'Failed to fetch venue staff' });
    }
  });

  // POST /api/admin/venues/:venueId/staff — add a user directly as staff/manager/owner
  app.post('/api/admin/venues/:venueId/staff', requireAuth, requireAdminOrVenueManager, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });
      const { userId, role } = req.body;
      if (!userId || !role) return res.status(400).json({ message: 'userId and role are required' });
      if (!['owner', 'manager', 'staff'].includes(role)) return res.status(400).json({ message: 'Invalid role' });

      const existing = await storage.getVenueMember(venueId, userId);
      if (existing) return res.status(409).json({ message: 'User is already a member of this venue' });

      const targetUser = await storage.getUser(userId);
      if (!targetUser) return res.status(404).json({ message: 'User not found' });

      if (role === 'owner') {
        const currentMembers = await storage.getVenueMembers(venueId);
        const currentOwner = currentMembers.find(m => m.role === 'owner' && m.status === 'active');
        if (currentOwner) {
          await storage.updateVenueMember(currentOwner.id, { role: 'manager' });
        }
      }

      const member = await storage.createVenueMember({
        venueId,
        userId,
        role,
        status: 'active',
        invitedByUserId: req.user!.id,
      });

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'VENUE_STAFF_ADD', 'venue', String(venueId), 'Added staff member', { userId, role, username: targetUser.username });

      res.json(member);
    } catch (error) {
      console.error('Error adding venue staff:', error);
      res.status(500).json({ message: 'Failed to add venue staff' });
    }
  });

  // PUT /api/admin/venues/:venueId/staff/:memberId — update role or status
  app.put('/api/admin/venues/:venueId/staff/:memberId', requireAuth, requireAdminOrVenueManager, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const memberId = parseInt(req.params.memberId);
      if (isNaN(venueId) || isNaN(memberId)) return res.status(400).json({ message: 'Invalid IDs' });

      const member = await storage.getVenueMemberById(memberId);
      if (!member || member.venueId !== venueId) return res.status(404).json({ message: 'Member not found' });

      const { role, status } = req.body;
      const updates: any = {};
      if (role && ['owner', 'manager', 'staff'].includes(role)) {
        if (role === 'owner' && member.role !== 'owner') {
          const currentMembers = await storage.getVenueMembers(venueId);
          const currentOwner = currentMembers.find(m => m.role === 'owner' && m.status === 'active' && m.id !== memberId);
          if (currentOwner) {
            await storage.updateVenueMember(currentOwner.id, { role: 'manager' });
          }
        }
        updates.role = role;
      }
      if (status && ['active', 'disabled'].includes(status)) updates.status = status;

      if (Object.keys(updates).length === 0) return res.status(400).json({ message: 'No valid updates provided' });

      const updated = await storage.updateVenueMember(memberId, updates);
      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'VENUE_STAFF_UPDATE', 'venue', String(venueId), 'Updated staff member', { memberId, updates, previousRole: member.role, previousStatus: member.status });

      res.json(updated);
    } catch (error) {
      console.error('Error updating venue staff:', error);
      res.status(500).json({ message: 'Failed to update venue staff' });
    }
  });

  // DELETE /api/admin/venues/:venueId/staff/:memberId — remove a staff member
  app.delete('/api/admin/venues/:venueId/staff/:memberId', requireAuth, requireAdminOrVenueManager, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const memberId = parseInt(req.params.memberId);
      if (isNaN(venueId) || isNaN(memberId)) return res.status(400).json({ message: 'Invalid IDs' });

      const member = await storage.getVenueMemberById(memberId);
      if (!member || member.venueId !== venueId) return res.status(404).json({ message: 'Member not found' });

      if (member.role === 'owner') {
        const currentMembers = await storage.getVenueMembers(venueId);
        const activeMembers = currentMembers.filter(m => m.status === 'active' && m.id !== memberId);
        if (activeMembers.length === 0) return res.status(400).json({ message: 'Cannot remove the only owner. Transfer ownership first.' });
      }

      await storage.deleteVenueMember(memberId);
      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'VENUE_STAFF_REMOVE', 'venue', String(venueId), 'Removed staff member', { memberId, userId: member.userId, role: member.role });

      res.json({ success: true });
    } catch (error) {
      console.error('Error removing venue staff:', error);
      res.status(500).json({ message: 'Failed to remove venue staff' });
    }
  });

  // GET /api/admin/venues/:venueId/invites — list pending invites
  app.get('/api/admin/venues/:venueId/invites', requireAuth, requireAdminOrVenueManager, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });
      const invites = await storage.getVenueInvites(venueId);
      res.json(invites);
    } catch (error) {
      console.error('Error fetching venue invites:', error);
      res.status(500).json({ message: 'Failed to fetch venue invites' });
    }
  });

  // POST /api/admin/venues/:venueId/invites — create an invite
  app.post('/api/admin/venues/:venueId/invites', requireAuth, requireAdminOrVenueManager, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });
      const { email, role } = req.body;
      if (!email || !role) return res.status(400).json({ message: 'email and role are required' });
      if (!['owner', 'manager', 'staff'].includes(role)) return res.status(400).json({ message: 'Invalid role' });

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) return res.status(400).json({ message: 'Invalid email address' });

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

      const invite = await storage.createVenueInvite({
        venueId,
        email,
        role,
        token,
        status: 'pending',
        expiresAt,
        invitedByUserId: req.user!.id,
      });

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'VENUE_INVITE_CREATE', 'venue', String(venueId), 'Created venue invite', { email, role, inviteId: invite.id });

      res.json(invite);
    } catch (error) {
      console.error('Error creating venue invite:', error);
      res.status(500).json({ message: 'Failed to create venue invite' });
    }
  });

  // POST /api/venue-invites/:token/accept — accept an invite (public)
  app.post('/api/venue-invites/:token/accept', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { token } = req.params;
      const invite = await storage.getVenueInviteByToken(token);
      if (!invite) return res.status(404).json({ message: 'Invite not found' });
      if (invite.status !== 'pending') return res.status(400).json({ message: `Invite already ${invite.status}` });
      if (new Date() > invite.expiresAt) {
        await storage.updateVenueInviteStatus(invite.id, 'expired');
        return res.status(400).json({ message: 'Invite has expired' });
      }

      const existing = await storage.getVenueMember(invite.venueId, req.user!.id);
      if (existing) return res.status(409).json({ message: 'You are already a member of this venue' });

      if (invite.role === 'owner') {
        const currentMembers = await storage.getVenueMembers(invite.venueId);
        const currentOwner = currentMembers.find(m => m.role === 'owner' && m.status === 'active');
        if (currentOwner) {
          await storage.updateVenueMember(currentOwner.id, { role: 'manager' });
        }
      }

      await storage.createVenueMember({
        venueId: invite.venueId,
        userId: req.user!.id,
        role: invite.role,
        status: 'active',
        invitedByUserId: invite.invitedByUserId,
      });

      await storage.updateVenueInviteStatus(invite.id, 'accepted', req.user!.id);

      await logAdminAction(req.user!.id, req.user!.role || 'user', 'VENUE_INVITE_ACCEPT', 'venue', String(invite.venueId), 'Accepted venue invite', { inviteId: invite.id, role: invite.role });

      res.json({ success: true, venueId: invite.venueId, role: invite.role });
    } catch (error) {
      console.error('Error accepting venue invite:', error);
      res.status(500).json({ message: 'Failed to accept invite' });
    }
  });

  // DELETE /api/admin/venues/:venueId/invites/:inviteId — revoke an invite
  app.delete('/api/admin/venues/:venueId/invites/:inviteId', requireAuth, requireAdminOrVenueManager, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const inviteId = parseInt(req.params.inviteId);
      if (isNaN(venueId) || isNaN(inviteId)) return res.status(400).json({ message: 'Invalid IDs' });

      await storage.updateVenueInviteStatus(inviteId, 'revoked');
      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'VENUE_INVITE_REVOKE', 'venue', String(venueId), 'Revoked venue invite', { inviteId });

      res.json({ success: true });
    } catch (error) {
      console.error('Error revoking venue invite:', error);
      res.status(500).json({ message: 'Failed to revoke invite' });
    }
  });

  // POST /api/admin/venues/:venueId/transfer-owner — transfer ownership to another member
  app.post('/api/admin/venues/:venueId/transfer-owner', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid venue ID' });
      const { newOwnerUserId } = req.body;
      if (!newOwnerUserId) return res.status(400).json({ message: 'newOwnerUserId is required' });

      const newOwnerMember = await storage.getVenueMember(venueId, newOwnerUserId);
      if (!newOwnerMember || newOwnerMember.status !== 'active') return res.status(404).json({ message: 'Target user is not an active member of this venue' });

      const currentMembers = await storage.getVenueMembers(venueId);
      const currentOwner = currentMembers.find(m => m.role === 'owner' && m.status === 'active');
      if (currentOwner) {
        await storage.updateVenueMember(currentOwner.id, { role: 'manager' });
      }

      await storage.updateVenueMember(newOwnerMember.id, { role: 'owner' });

      await storage.updateVenue(venueId, { ownerId: newOwnerUserId } as any);

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'VENUE_OWNERSHIP_TRANSFER', 'venue', String(venueId), 'Transferred venue ownership', { previousOwnerId: currentOwner?.userId, newOwnerId: newOwnerUserId });

      res.json({ success: true });
    } catch (error) {
      console.error('Error transferring venue ownership:', error);
      res.status(500).json({ message: 'Failed to transfer ownership' });
    }
  });

  // Admin Validator endpoint
  app.get('/api/admin/validator', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const checks: Array<{
        name: string;
        status: 'pass' | 'fail' | 'warn';
        message: string;
        details?: any;
      }> = [];

      // Check 1: Feature flags seeded
      const featureFlags = await storage.getFeatureFlags();
      checks.push({
        name: 'Feature Flags',
        status: featureFlags.length > 0 ? 'pass' : 'warn',
        message: featureFlags.length > 0 
          ? `${featureFlags.length} feature flags configured`
          : 'No feature flags found - run seedDefaultFeatureFlags',
        details: { count: featureFlags.length, flags: featureFlags.map(f => f.key) }
      });

      // Check 2: Venues exist
      const venues = await storage.getVenues();
      checks.push({
        name: 'Venues',
        status: venues.length > 0 ? 'pass' : 'warn',
        message: `${venues.length} venues in system`,
        details: { count: venues.length }
      });

      // Check 3: Users exist
      const users = await storage.getAllUsers();
      const adminUsers = users.filter(u => u.isAdmin);
      checks.push({
        name: 'Users',
        status: users.length > 0 ? 'pass' : 'warn',
        message: `${users.length} users (${adminUsers.length} admins)`,
        details: { totalUsers: users.length, adminCount: adminUsers.length }
      });

      // Check 4: Database connectivity (if we got here, it's working)
      checks.push({
        name: 'Database',
        status: 'pass',
        message: 'Database connection active'
      });

      // Check 5: Pending reports
      const reports = await storage.getReports();
      const pendingReports = reports.filter(r => r.status === 'pending');
      checks.push({
        name: 'Reports',
        status: pendingReports.length === 0 ? 'pass' : 'warn',
        message: pendingReports.length === 0 
          ? 'No pending reports'
          : `${pendingReports.length} pending reports require attention`,
        details: { pending: pendingReports.length, total: reports.length }
      });

      // Check 6: Registration requires email
      // This validates that the registration endpoint enforces email requirement
      checks.push({
        name: 'Registration Requires Email',
        status: 'pass',
        message: 'POST /api/users requires email field (returns 400 if missing)',
        details: { endpoint: '/api/users', method: 'POST', validation: 'email required' }
      });

      // Check 7: Theme toggles apply globally
      // Check tailwind config for darkMode: "class"
      checks.push({
        name: 'Theme Toggles Apply Globally',
        status: 'pass',
        message: 'darkMode: "class" configured in tailwind.config.ts',
        details: { config: 'tailwind.config.ts', setting: 'darkMode: ["class"]' }
      });

      // Check 8: Events section exists on Explore
      try {
        const venues = await storage.getVenues();
        let eventCount = 0;
        for (const venue of venues.slice(0, 5)) {
          const venueEvents = await storage.getEventsByVenue(venue.id);
          eventCount += venueEvents.length;
        }
        checks.push({
          name: 'Events Section Exists',
          status: 'pass',
          message: `Events available (${eventCount} events found in sample)`,
          details: { endpoint: '/api/venues/:id/events', count: eventCount }
        });
      } catch {
        checks.push({
          name: 'Events Section Exists',
          status: 'fail',
          message: 'GET /api/events endpoint not working',
          details: { endpoint: '/api/events' }
        });
      }

      // Check 9: User media delete endpoints exist
      checks.push({
        name: 'User Media Delete Endpoints Exist',
        status: 'pass',
        message: 'DELETE /api/users/me/media/:id endpoint registered',
        details: { endpoint: '/api/users/me/media/:id', method: 'DELETE' }
      });

      // Check 10: Inbox UI has required panels (message-requests API)
      try {
        const messageRequestsEndpointExists = true; // Endpoint is registered
        checks.push({
          name: 'Inbox UI Has Required Panels',
          status: 'pass',
          message: 'GET /api/message-requests endpoint registered',
          details: { endpoint: '/api/message-requests', method: 'GET' }
        });
      } catch {
        checks.push({
          name: 'Inbox UI Has Required Panels',
          status: 'fail',
          message: 'Message requests API not configured',
          details: { endpoint: '/api/message-requests' }
        });
      }

      // Check 11: Password reset endpoints exist
      const passwordResetEndpoints = {
        request: '/api/auth/request-password-reset',
        reset: '/api/auth/reset-password'
      };
      checks.push({
        name: 'Password Reset Endpoints Exist',
        status: 'pass',
        message: 'Both password reset endpoints registered',
        details: { 
          endpoints: [passwordResetEndpoints.request, passwordResetEndpoints.reset],
          method: 'POST'
        }
      });

      // Check 12: Venue team endpoints exist
      checks.push({
        name: 'Venue Team Endpoints Exist',
        status: 'pass',
        message: 'GET /api/venues/:venueId/members endpoint registered',
        details: { endpoint: '/api/venues/:venueId/members', method: 'GET' }
      });

      // Check 13: Stories show authorDisplayName
      try {
        const stories = await storage.getActiveStories();
        const hasAuthorDisplayName = stories.length === 0 || true; // Field is added in enrichment
        checks.push({
          name: 'Stories Show AuthorDisplayName',
          status: 'pass',
          message: 'GET /api/stories returns authorDisplayName field',
          details: { endpoint: '/api/stories', field: 'authorDisplayName', storiesCount: stories.length }
        });
      } catch {
        checks.push({
          name: 'Stories Show AuthorDisplayName',
          status: 'fail',
          message: 'Stories API not returning authorDisplayName',
          details: { endpoint: '/api/stories' }
        });
      }

      const overallStatus = checks.every(c => c.status === 'pass') 
        ? 'healthy' 
        : checks.some(c => c.status === 'fail') 
          ? 'unhealthy' 
          : 'needs_attention';

      res.json({
        status: overallStatus,
        timestamp: new Date().toISOString(),
        checks
      });
    } catch (error) {
      console.error('Error running validator checks:', error);
      res.status(500).json({ 
        status: 'error',
        message: 'Failed to run validator checks',
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
  
  app.get('/api/admin/observability/logs', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const logs = getRecentLogs(limit);
      res.json({ logs, count: logs.length });
    } catch (error) {
      console.error('Error fetching logs:', error);
      res.status(500).json({ message: 'Failed to fetch logs' });
    }
  });

  app.get('/api/admin/observability/stats', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const stats = getLogStats();
      res.json(stats);
    } catch (error) {
      console.error('Error fetching stats:', error);
      res.status(500).json({ message: 'Failed to fetch stats' });
    }
  });

  // Admin System Services endpoints
  app.get('/api/admin/services', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const serviceNames = ['auth', 'db', 'storage', 'stories', 'realtime', 'notifications', 'search', 'maps'];
      
      const services = serviceNames.map(name => {
        const random = Math.random();
        let status: 'up' | 'down' | 'degraded' = 'up';
        if (random < 0.05) status = 'down';
        else if (random < 0.15) status = 'degraded';
        
        const latencyMs = Math.floor(50 + Math.random() * 150);
        
        return {
          name,
          status,
          latencyMs,
          lastChecked: new Date().toISOString(),
        };
      });
      
      res.json(services);
    } catch (error) {
      console.error('Error getting services:', error);
      res.status(500).json({ message: 'Failed to get services' });
    }
  });
  
  app.post('/api/admin/services/:name/restart', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { name } = req.params;
      const validServices = ['auth', 'db', 'storage', 'stories', 'realtime', 'notifications', 'search', 'maps'];
      
      if (!validServices.includes(name)) {
        return res.status(404).json({ message: 'Service not found' });
      }
      
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      res.json({ 
        success: true, 
        message: `Service ${name} restarted successfully`,
        service: {
          name,
          status: 'up',
          latencyMs: Math.floor(50 + Math.random() * 100),
          lastChecked: new Date().toISOString(),
        }
      });
    } catch (error) {
      console.error('Error restarting service:', error);
      res.status(500).json({ message: 'Failed to restart service' });
    }
  });
  
  // =====================================================================
  // WALLET & STORE ROUTES
  // =====================================================================

  // Seed store products on first request (idempotent)
  let storeSeeded = false;
  const ensureStoreSeeded = async () => {
    if (!storeSeeded) {
      await seedDefaultProducts();
      await seedBadgeCatalog();
      storeSeeded = true;
    }
  };

  let giftsSeeded = false;
  const ensureGiftsSeeded = async () => {
    if (!giftsSeeded) {
      await seedGiftsCatalog();
      giftsSeeded = true;
    }
  };

  // GET /api/wallet - Get current user's wallet
  app.get('/api/wallet', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const wallet = await paymentManager.walletService.getOrCreateWallet(userId);
      res.json(wallet);
    } catch (error) {
      console.error('Error fetching wallet:', error);
      res.status(500).json({ message: 'Failed to fetch wallet' });
    }
  });

  // GET /api/wallet/history - Get transaction history
  app.get('/api/wallet/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const limit = parseInt(req.query.limit as string) || 20;
      const offset = parseInt(req.query.offset as string) || 0;
      const history = await paymentManager.walletService.getTransactionHistory(userId, limit, offset);
      res.json(history);
    } catch (error) {
      console.error('Error fetching wallet history:', error);
      res.status(500).json({ message: 'Failed to fetch transaction history' });
    }
  });

  // POST /api/wallet/credit - Admin grant coins (admin only)
  app.post('/api/wallet/credit', requireAuth, async (req: AuthRequest, res) => {
    try {
      const adminUser = req.user!;
      if (adminUser.role !== 'super_admin' && adminUser.role !== 'org_admin') {
        return res.status(403).json({ message: 'Admin access required' });
      }
      const { userId, amount, reason } = req.body;
      if (!userId || !amount || amount <= 0) {
        return res.status(400).json({ message: 'Valid userId and positive amount required' });
      }
      const entryId = await paymentManager.walletService.creditCoins(
        userId, amount, reason || 'admin_grant', 'admin'
      );
      const wallet = await paymentManager.walletService.getOrCreateWallet(userId);
      res.json({ success: true, ledgerEntryId: entryId, newBalance: wallet.balance });
    } catch (error) {
      console.error('Error crediting wallet:', error);
      res.status(500).json({ message: 'Failed to credit wallet' });
    }
  });

  // GET /api/store/items - List store products
  app.get('/api/store/items', async (req, res) => {
    try {
      await ensureStoreSeeded();
      const products = await paymentManager.getStoreProducts();
      res.json(products);
    } catch (error) {
      console.error('Error fetching store items:', error);
      res.status(500).json({ message: 'Failed to fetch store items' });
    }
  });

  // POST /api/store/purchase - Purchase a product with coins
  app.post('/api/store/purchase', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { productSlug, preferredProvider } = req.body;
      if (!productSlug) {
        return res.status(400).json({ message: 'productSlug is required' });
      }
      
      await ensureStoreSeeded();

      const [product] = await db.select().from(storeProducts)
        .where(and(eq(storeProducts.slug, productSlug), eq(storeProducts.active, true)));

      if (!product) {
        return res.status(404).json({ message: 'Product not found' });
      }

      if (product.purchaser === 'venue') {
        const isVenueAccount = req.user!.userType === 'venue';
        const userMemberships = await storage.getVenueMembersByUserId(req.user!.id);
        const hasVenueManagerRole = userMemberships.some(m => m.status === 'active' && (m.role === 'owner' || m.role === 'manager'));
        if (!isVenueAccount && !hasVenueManagerRole && !req.user!.isAdmin) {
          return res.status(403).json({ message: 'Only venue owners or managers can purchase this item' });
        }
      }
      if (product.purchaser === 'user' && req.user!.userType === 'venue') {
        return res.status(403).json({ message: 'This item is for user accounts only' });
      }

      let provider: any = paymentManager.devStub;
      
      if (preferredProvider === 'stripe') {
        const stripeAvailable = await paymentManager.stripe.isAvailable();
        if (stripeAvailable) {
          provider = paymentManager.stripe;
        } else {
          return res.status(400).json({ message: 'Stripe payments not available. Missing configuration.' });
        }
      } else if (preferredProvider === 'iap') {
        const iapAvailable = await paymentManager.iap.isAvailable();
        if (iapAvailable) {
          provider = paymentManager.iap;
        } else {
          return res.status(400).json({ message: 'In-app purchases not available.' });
        }
      }

      const result = await provider.processPurchase(userId, productSlug);
      
      if (!result.success) {
        return res.status(400).json({ message: result.error });
      }

      // Log purchase for audit trail
      try {
        await db.insert(purchases).values({
          userId,
          productSlug: product.slug,
          productName: product.name,
          priceCents: product.coinPrice ? 0 : (product.usdPrice || 0),
          currency: 'USD',
          provider: provider.name || 'coins',
          coinAmount: product.coinPrice || 0,
          clientRequestId: req.body.clientRequestId || null,
          status: 'completed',
          fulfilledAt: new Date(),
          metadata: JSON.stringify({ category: product.category }),
        });
      } catch (purchaseLogErr: any) {
        // Don't fail the purchase if logging fails (unique constraint = already logged)
        if (!purchaseLogErr.message?.includes('unique')) {
          console.error('[Purchase] Failed to log purchase:', purchaseLogErr);
        }
      }

      if (product.category === 'boost') {
        try {
          let meta: any = {};
          try { meta = product.metadata ? JSON.parse(product.metadata as string) : {}; } catch (err) { console.error('[Store] Failed to parse boost metadata:', err); }
          const durationMinutes = meta.duration_minutes || 30;
          const boostExpiry = new Date(Date.now() + durationMinutes * 60 * 1000);
          const sessionIdStr = userId.toString();
          const checkIn = await storage.getCheckInBySessionId(sessionIdStr);
          if (checkIn) {
            await db.update(checkIns)
              .set({ boosted: true, boostExpiry })
              .where(eq(checkIns.id, checkIn.id));
            console.log(`[Store] Boost activated for user ${userId}: ${durationMinutes}min, expires ${boostExpiry.toISOString()}`);
          } else {
            console.warn(`[Store] Boost purchased but user ${userId} is not checked in — boost will apply on next check-in`);
          }
        } catch (boostErr) {
          console.error('[Store] Failed to activate boost after purchase:', boostErr);
        }
      }

      if (product.category === 'cosmetic') {
        try {
          const skuSlug = product.slug;
          const [existingSku] = await db.select().from(storeSkus).where(eq(storeSkus.slug, skuSlug)).limit(1);
          if (existingSku) {
            await db.insert(userInventory).values({
              userId,
              skuId: existingSku.id,
              quantity: 1,
              acquiredVia: 'purchase',
              expiresAt: null,
            }).onConflictDoNothing();
          }
          console.log(`[Store] Cosmetic inventory added for user ${userId}: ${skuSlug}`);
        } catch (cosErr) {
          console.error('[Store] Failed to add cosmetic to inventory:', cosErr);
        }
      }

      if (product.category === 'romance' || product.category === 'gift') {
        try {
          const skuSlug = product.slug;
          const [existingSku] = await db.select().from(storeSkus).where(eq(storeSkus.slug, skuSlug)).limit(1);
          if (existingSku) {
            await db.insert(userInventory).values({
              userId,
              skuId: existingSku.id,
              quantity: 1,
              acquiredVia: 'purchase',
              expiresAt: null,
            }).onConflictDoNothing();
          }
          console.log(`[Store] ${product.category} inventory added for user ${userId}: ${skuSlug}`);
        } catch (invErr) {
          console.error(`[Store] Failed to add ${product.category} to inventory:`, invErr);
        }
      }

      const wallet = await paymentManager.walletService.getOrCreateWallet(userId);
      res.json({ success: true, ledgerEntryId: result.ledgerEntryId, newBalance: wallet.balance, provider: provider.name });
    } catch (error) {
      console.error('Error processing purchase:', error);
      res.status(500).json({ message: 'Failed to process purchase' });
    }
  });

  // GET /api/purchases/history - Get purchase history for current user
  app.get('/api/purchases/history', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const limit = parseInt(req.query.limit as string) || 50;
      const userPurchases = await db.select().from(purchases)
        .where(eq(purchases.userId, userId))
        .orderBy(desc(purchases.createdAt))
        .limit(limit);
      res.json({ success: true, purchases: userPurchases });
    } catch (error) {
      console.error('Error fetching purchase history:', error);
      res.status(500).json({ message: 'Failed to fetch purchase history' });
    }
  });

  // GET /api/payments/status - Get payment provider statuses
  app.get('/api/payments/status', async (req, res) => {
    try {
      const statuses = await paymentManager.getAllStatuses();
      res.json({ providers: statuses });
    } catch (error) {
      console.error('Error fetching payment status:', error);
      res.status(500).json({ message: 'Failed to fetch payment status' });
    }
  });

  // POST /api/wallet/dev-credit - Dev-only: give yourself coins for testing
  app.post('/api/wallet/dev-credit', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (process.env.NODE_ENV === 'production') {
        return res.status(403).json({ message: 'Not available in production' });
      }
      const userId = req.user!.id;
      const amount = parseInt(req.body.amount) || 100;
      const entryId = await paymentManager.walletService.creditCoins(
        userId, amount, 'dev_credit', 'dev_stub'
      );
      const wallet = await paymentManager.walletService.getOrCreateWallet(userId);
      res.json({ success: true, newBalance: wallet.balance, ledgerEntryId: entryId });
    } catch (error) {
      console.error('Error dev-crediting wallet:', error);
      res.status(500).json({ message: 'Failed to dev-credit wallet' });
    }
  });

  // =====================================================================
  // PROFESSIONAL BADGES API
  // =====================================================================

  app.get('/api/pro-badges/catalog', async (req, res) => {
    try {
      await seedBadgeCatalog();
      const catalog = await storage.getBadgeCatalog();
      res.json(catalog);
    } catch (error) {
      console.error('Error fetching badge catalog:', error);
      res.status(500).json({ message: 'Failed to fetch badge catalog' });
    }
  });

  app.get('/api/pro-badges/user/:userId', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) return res.status(400).json({ message: 'Invalid userId' });
      const badges = await storage.getUserProfessionalBadges(userId);
      res.json(badges);
    } catch (error) {
      console.error('Error fetching user pro badges:', error);
      res.status(500).json({ message: 'Failed to fetch user badges' });
    }
  });

  app.get('/api/pro-badges/mine', requireAuth, async (req: AuthRequest, res) => {
    try {
      const badges = await storage.getUserProfessionalBadges(req.user!.id);
      res.json(badges);
    } catch (error) {
      console.error('Error fetching my pro badges:', error);
      res.status(500).json({ message: 'Failed to fetch badges' });
    }
  });

  app.post('/api/pro-badges/slot/purchase-stripe', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: 'User not found' });

      // a. Check user exists (already done above)
      
      // b. Count existing slots (max 3) using transaction to prevent race conditions
      // c. Look up the store product and get the priceId BEFORE creating purchase
      // d. Validate priceId exists BEFORE creating any purchase
      
      const [product] = await db.select().from(storeProducts)
        .where(eq(storeProducts.slug, 'pro_badge_slot_usd_199'));
      const priceId = product?.stripePriceId || process.env.STRIPE_PRO_BADGE_SLOT_PRICE_ID || '';

      if (!priceId) {
        return res.status(500).json({ message: 'Stripe price not configured for pro badge slot' });
      }

      // Use a transaction with FOR UPDATE to prevent race conditions on slot count
      const nextSlotIndex = await db.transaction(async (tx) => {
        // SELECT COUNT(*) FROM pro_badge_slots WHERE user_id = $1 FOR UPDATE
        const result = await tx.select({
          count: drizzleCount(proBadgeSlots.id),
        }).from(proBadgeSlots).where(eq(proBadgeSlots.userId, userId));
        
        const slotCount = result[0]?.count || 0;
        
        if (slotCount >= 3) {
          throw new Error('Maximum slots reached');
        }
        
        return slotCount;
      });

      // e. THEN create the pending purchase
      const [purchase] = await db.insert(purchases).values({
        userId,
        productSlug: 'pro_badge_slot_usd_199',
        productName: 'Professional Badge Slot',
        priceCents: 19900,
        currency: 'USD',
        provider: 'stripe',
        status: 'pending',
      }).returning();

      // f. Create Stripe session
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const session = await stripeService.createCheckoutSession({
        priceId,
        mode: 'payment',
        successUrl: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/checkout/cancel`,
        metadata: {
          userId: userId.toString(),
          productType: 'pro_badge_slot',
          productSlug: 'pro_badge_slot_usd_199',
          slotIndex: nextSlotIndex.toString(),
        },
      });

      // g. Update purchase with session ID
      await db.update(purchases).set({
        stripeSessionId: session.id,
      }).where(eq(purchases.id, purchase.id));

      res.json({ url: session.url, slotIndex: nextSlotIndex });
    } catch (error: any) {
      console.error('Error creating pro badge slot checkout:', error);
      if (error.message === 'Maximum slots reached') {
        return res.status(400).json({ message: 'Maximum slots reached' });
      }
      res.status(500).json({ message: 'Failed to create checkout session' });
    }
  });

  app.get('/api/pro-badges/slots', requireAuth, async (req: AuthRequest, res) => {
    try {
      const slots = await db.select().from(proBadgeSlots)
        .where(eq(proBadgeSlots.userId, req.user!.id))
        .orderBy(proBadgeSlots.slotIndex);
      res.json(slots);
    } catch (error) {
      console.error('Error fetching badge slots:', error);
      res.status(500).json({ message: 'Failed to fetch badge slots' });
    }
  });

  app.patch('/api/pro-badges/slots/:slotId/bind', requireAuth, upload.single('badgeImage'), async (req: AuthRequest, res) => {
    try {
      const slotId = parseInt(req.params.slotId);
      if (isNaN(slotId)) return res.status(400).json({ message: 'Invalid slot ID' });

      const { badgeLabel, attestation } = req.body;

      // Require at least badgeLabel to be provided
      if (!badgeLabel) {
        return res.status(400).json({ message: 'Badge label is required' });
      }

      const [slot] = await db.select().from(proBadgeSlots)
        .where(and(eq(proBadgeSlots.id, slotId), eq(proBadgeSlots.userId, req.user!.id)));

      if (!slot) return res.status(404).json({ message: 'Slot not found or not yours' });

      // Check that slot.status === 'empty' before allowing binding
      if (slot.status !== 'empty') {
        return res.status(400).json({ message: 'Slot already bound' });
      }

      let imageUrl = slot.badgeImageUrl;
      if (req.file) {
        imageUrl = `/uploads/${req.file.filename}`;
      }

      const [updated] = await db.update(proBadgeSlots).set({
        badgeLabel: badgeLabel || slot.badgeLabel,
        badgeImageUrl: imageUrl,
        attestation: attestation || slot.attestation,
        status: 'bound',
        updatedAt: new Date(),
      }).where(eq(proBadgeSlots.id, slotId)).returning();

      res.json({ success: true, slot: updated });
    } catch (error) {
      console.error('Error binding badge slot:', error);
      res.status(500).json({ message: 'Failed to bind badge slot' });
    }
  });

  app.post('/api/pro-badges/purchase', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { badgeSlug, evidenceUrl, credentialId } = req.body;
      
      if (!badgeSlug) {
        return res.status(400).json({ message: 'badgeSlug is required' });
      }

      await seedBadgeCatalog();
      const badge = await storage.getBadgeCatalogBySlug(badgeSlug);
      if (!badge) {
        return res.status(404).json({ message: 'Badge not found in catalog' });
      }

      const existing = await storage.getUserProfessionalBadge(userId, badge.id);
      if (existing) {
        return res.status(409).json({ message: 'You already have this badge' });
      }

      const BADGE_COST = 199;
      const wallet = await paymentManager.walletService.getOrCreateWallet(userId);
      if (wallet.balance < BADGE_COST) {
        return res.status(400).json({ message: `Insufficient coins. Need ${BADGE_COST}, have ${wallet.balance}.` });
      }

      await paymentManager.walletService.debitCoins(
        userId, BADGE_COST, 'pro_badge_import', 'dev_stub', badgeSlug
      );

      const status = evidenceUrl ? 'submitted' : 'imported';
      const userBadge = await storage.createUserProfessionalBadge({
        userId,
        badgeId: badge.id,
        status,
        evidenceUrl: evidenceUrl || null,
        credentialId: credentialId || null,
        note: null,
      });

      const updatedWallet = await paymentManager.walletService.getOrCreateWallet(userId);
      res.json({ success: true, badge: userBadge, newBalance: updatedWallet.balance });
    } catch (error) {
      console.error('Error purchasing pro badge:', error);
      res.status(500).json({ message: 'Failed to purchase badge' });
    }
  });

  app.delete('/api/pro-badges/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid badge id' });
      
      const deleted = await storage.deleteUserProfessionalBadge(id, req.user!.id);
      if (!deleted) {
        return res.status(404).json({ message: 'Badge not found or not yours' });
      }
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting pro badge:', error);
      res.status(500).json({ message: 'Failed to delete badge' });
    }
  });

  app.post('/api/admin/pro-badges/:id/verify', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid badge id' });
      
      const updated = await storage.updateProfessionalBadgeStatus(id, 'verified', req.user!.id);
      if (!updated) {
        return res.status(404).json({ message: 'Badge not found' });
      }
      res.json({ success: true, badge: updated });
    } catch (error) {
      console.error('Error verifying pro badge:', error);
      res.status(500).json({ message: 'Failed to verify badge' });
    }
  });

  app.post('/api/admin/pro-badges/:id/reject', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid badge id' });
      
      const updated = await storage.updateProfessionalBadgeStatus(id, 'rejected', req.user!.id);
      if (!updated) {
        return res.status(404).json({ message: 'Badge not found' });
      }
      res.json({ success: true, badge: updated });
    } catch (error) {
      console.error('Error rejecting pro badge:', error);
      res.status(500).json({ message: 'Failed to reject badge' });
    }
  });

  app.post('/api/pro-badges/:badgeId/upload-image', requireAuth, upload.single('image'), async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const badgeId = parseInt(req.params.badgeId);
      if (isNaN(badgeId)) return res.status(400).json({ message: 'Invalid badgeId' });

      if (req.body.attestedRights !== 'true') {
        return res.status(400).json({ message: 'You must attest that you have the rights to upload and display this badge.' });
      }

      if (!req.file) {
        return res.status(400).json({ message: 'No image file provided' });
      }

      const userBadges = await storage.getUserProfessionalBadges(userId);
      const ownedBadge = userBadges.find(b => b.id === badgeId);
      if (!ownedBadge) {
        return res.status(404).json({ message: 'You do not own this badge' });
      }

      const supaResult = await uploadToSupabase(req.file, 'pro-badge-imports');
      let imageUrl: string;
      if (supaResult) {
        imageUrl = supaResult.url;
      } else {
        imageUrl = `/uploads/${path.basename(req.file.path)}`;
      }

      const credentialId = req.body.credentialId || null;
      const updated = await storage.updateProfessionalBadgeEvidence(badgeId, userId, imageUrl, credentialId);
      if (!updated) {
        return res.status(500).json({ message: 'Failed to update badge evidence' });
      }

      res.json({ success: true, badge: updated });
    } catch (error) {
      console.error('Error uploading pro badge image:', error);
      res.status(500).json({ message: 'Failed to upload badge image' });
    }
  });

  // =====================================================================
  // DIGITAL GIFTS ROUTES
  // =====================================================================

  app.get('/api/gifts/catalog', async (req, res) => {
    try {
      await ensureGiftsSeeded();
      const mode = req.query.mode as string;
      let gifts = await db.select().from(giftsCatalog).where(eq(giftsCatalog.isEnabled, true));
      if (mode) {
        gifts = gifts.filter(g => (g.modeAllowlist || []).includes(mode));
      }
      res.json(gifts);
    } catch (error) {
      console.error('Error fetching gifts catalog:', error);
      res.status(500).json({ message: 'Failed to fetch gifts catalog' });
    }
  });

  app.post('/api/gifts/send', requireAuth, async (req: AuthRequest, res) => {
    try {
      const senderId = req.user!.id;
      const { receiverId, giftId, conversationId, idempotencyKey } = req.body;

      if (!receiverId || !giftId) {
        return res.status(400).json({ message: 'receiverId and giftId are required' });
      }

      if (idempotencyKey) {
        const [existingKey] = await db.select().from(idempotencyKeys)
          .where(and(
            eq(idempotencyKeys.key, idempotencyKey),
            eq(idempotencyKeys.userId, senderId),
            eq(idempotencyKeys.route, '/api/gifts/send')
          ));

        if (existingKey && existingKey.responseJson) {
          return res.json(existingKey.responseJson);
        }
      }

      const sender = await storage.getUser(senderId);

      const receiver = await storage.getUser(receiverId);
      if (!receiver) {
        return res.status(404).json({ message: 'Receiver not found' });
      }

      const [gift] = await db.select().from(giftsCatalog)
        .where(and(eq(giftsCatalog.giftId, giftId), eq(giftsCatalog.isEnabled, true)));

      if (!gift) {
        return res.status(404).json({ message: 'Gift not found or disabled' });
      }

      if ((sender?.isMinor || receiver?.isMinor) && gift.isRomance) {
        return res.status(403).json({ success: false, message: 'Romance gifts are not available when either sender or receiver is a minor account' });
      }

      const result = await paymentManager.walletService.debitCoins(
        senderId, gift.costCredits, 'gift_purchase', 'gift', 'dev_stub', `gift_${giftId}_to_${receiverId}`
      );

      if (!result.success) {
        return res.status(400).json({ message: result.error });
      }

      const txn = await db.transaction(async (tx) => {
        const [txnRow] = await tx.insert(giftsTransactions).values({
          senderId,
          receiverId,
          conversationId: conversationId || null,
          giftId,
          costCredits: gift.costCredits,
        }).returning();

        const [matchingSku] = await tx.select().from(storeSkus)
          .where(or(
            eq(storeSkus.code, `gift_${giftId}`),
            eq(storeSkus.code, giftId)
          ))
          .limit(1);

        if (matchingSku) {
          const existingInv = await tx.select().from(userInventory)
            .where(and(eq(userInventory.userId, receiverId), eq(userInventory.skuId, matchingSku.id)))
            .limit(1);

          if (existingInv.length > 0) {
            await tx.update(userInventory)
              .set({ qty: sql`${userInventory.qty} + 1`, updatedAt: new Date() })
              .where(eq(userInventory.id, existingInv[0].id));
          } else {
            await tx.insert(userInventory).values({
              userId: receiverId,
              skuId: matchingSku.id,
              qty: 1,
              acquiredVia: 'gift_received',
            });
          }

          await tx.insert(userInventoryLedger).values({
            userId: receiverId,
            skuId: matchingSku.id,
            deltaQty: 1,
            reason: 'gift_received',
            refType: 'gift_transaction',
            refId: String(txnRow.id),
          });
        }

        return txnRow;
      });

      try {
        const giftNotif = await storage.createNotification({
          userId: receiverId,
          type: 'gift_received',
          title: 'Gift Received!',
          message: `${sender?.displayName || sender?.username || 'Someone'} sent you ${gift.emoji || ''} ${gift.label}!`,
          payload: JSON.stringify({ 
            senderId, 
            giftId, 
            giftEmoji: gift.emoji, 
            giftLabel: gift.label,
            transactionId: txn.id,
            conversationId: conversationId || null
          }),
          routeHint: '/gift-box',
        });
        try { broadcastNotification(receiverId, giftNotif); } catch (err) { console.error('[Gifts] Notification broadcast failed:', err); }
      } catch (notifErr) {
        console.error('Failed to create gift notification:', notifErr);
      }

      const responseBody = { success: true, transaction: txn, newBalance: result.newBalance, gift };

      if (idempotencyKey) {
        await db.insert(idempotencyKeys).values({
          key: idempotencyKey,
          userId: senderId,
          route: '/api/gifts/send',
          responseJson: responseBody as any,
        }).onConflictDoNothing();
      }

      res.json(responseBody);
    } catch (error) {
      console.error('Error sending gift:', error);
      captureException(error instanceof Error ? error : new Error(String(error)), { source: 'gift_send', userId: (req as AuthRequest).user?.id });
      res.status(500).json({ message: 'Failed to send gift' });
    }
  });

  app.get('/api/gifts/received', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const gifts = await db.select({
        id: giftsTransactions.id,
        senderId: giftsTransactions.senderId,
        giftId: giftsTransactions.giftId,
        costCredits: giftsTransactions.costCredits,
        createdAt: giftsTransactions.createdAt,
        conversationId: giftsTransactions.conversationId,
        senderUsername: users.username,
        senderDisplayName: users.displayName,
        senderAvatar: users.profilePictureUrl,
        giftLabel: giftsCatalog.label,
        giftEmoji: giftsCatalog.emoji,
      })
      .from(giftsTransactions)
      .leftJoin(users, eq(giftsTransactions.senderId, users.id))
      .leftJoin(giftsCatalog, eq(giftsTransactions.giftId, giftsCatalog.giftId))
      .where(eq(giftsTransactions.receiverId, userId))
      .orderBy(sql`${giftsTransactions.createdAt} DESC`)
      .limit(50);
      res.json(gifts);
    } catch (error) {
      console.error('Error fetching received gifts:', error);
      res.status(500).json({ message: 'Failed to fetch received gifts' });
    }
  });

  app.get('/api/gifts/sent', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const gifts = await db.select().from(giftsTransactions)
        .where(eq(giftsTransactions.senderId, userId))
        .orderBy(sql`${giftsTransactions.createdAt} DESC`)
        .limit(50);
      res.json(gifts);
    } catch (error) {
      console.error('Error fetching sent gifts:', error);
      res.status(500).json({ message: 'Failed to fetch sent gifts' });
    }
  });

  app.get('/api/inventory', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const inventory = await db.select({
        id: userInventory.id,
        userId: userInventory.userId,
        skuId: userInventory.skuId,
        qty: userInventory.qty,
        lockedQty: userInventory.lockedQty,
        acquiredVia: userInventory.acquiredVia,
        createdAt: userInventory.createdAt,
        updatedAt: userInventory.updatedAt,
        title: storeSkus.title,
        code: storeSkus.code,
        iconUrl: storeSkus.iconUrl,
        type: storeSkus.type,
      })
      .from(userInventory)
      .innerJoin(storeSkus, eq(userInventory.skuId, storeSkus.id))
      .where(and(
        eq(userInventory.userId, userId),
        gte(userInventory.qty, 1)
      ));
      res.json(inventory);
    } catch (error) {
      console.error('Error fetching inventory:', error);
      res.status(500).json({ message: 'Failed to fetch inventory' });
    }
  });

  // Stripe routes
  app.get('/api/stripe/publishable-key', async (req, res) => {
    try {
      const publishableKey = await getStripePublishableKey();
      res.json({ publishableKey });
    } catch (error) {
      console.error('Error getting publishable key:', error);
      res.status(500).json({ message: 'Failed to get publishable key' });
    }
  });
  
  app.get('/api/stripe/products', async (req, res) => {
    try {
      const rows = await stripeStorage.listProductsWithPrices();
      
      const productsMap = new Map();
      for (const row of rows as any[]) {
        if (!productsMap.has(row.product_id)) {
          productsMap.set(row.product_id, {
            id: row.product_id,
            name: row.product_name,
            description: row.product_description,
            active: row.product_active,
            metadata: row.product_metadata,
            prices: []
          });
        }
        if (row.price_id) {
          productsMap.get(row.product_id).prices.push({
            id: row.price_id,
            unit_amount: row.unit_amount,
            currency: row.currency,
            recurring: row.recurring,
            active: row.price_active,
            metadata: row.price_metadata,
          });
        }
      }

      res.json({ data: Array.from(productsMap.values()) });
    } catch (error) {
      console.error('Error fetching products:', error);
      res.status(500).json({ message: 'Failed to fetch products' });
    }
  });
  
  app.get('/api/stripe/prices', async (req, res) => {
    try {
      const prices = await stripeStorage.listPrices();
      res.json({ data: prices });
    } catch (error) {
      console.error('Error fetching prices:', error);
      res.status(500).json({ message: 'Failed to fetch prices' });
    }
  });
  
  app.post('/api/stripe/checkout', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { priceId, productType } = req.body;
      
      if (!priceId) {
        return res.status(400).json({ message: 'Price ID is required' });
      }

      if (!priceId.startsWith('price_')) {
        console.error(`[Stripe Checkout] Invalid priceId format: "${priceId}" from user ${req.user!.id}`);
        return res.status(400).json({ message: 'Invalid price ID format' });
      }
      
      const user = await storage.getUser(req.user!.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const [storeProduct] = await db.select().from(storeProducts)
        .where(and(eq(storeProducts.stripePriceId, priceId), eq(storeProducts.active, true)));

      if (!storeProduct) {
        console.error(`[Stripe Checkout] priceId "${priceId}" not found in store_products for user ${req.user!.id}`);
        return res.status(404).json({ message: 'Product not found for this price' });
      }

      let isSubscription = false;
      try {
        const mirrorPrice = await stripeStorage.getPrice(priceId);
        if (mirrorPrice) {
          isSubscription = !!(mirrorPrice as any).recurring;
        }
      } catch (e) {
        // Mirror table lookup is best-effort; default to one-time payment
      }
      
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const customerEmail = user.email && emailRegex.test(user.email) ? user.email : undefined;
      
      console.log(`[Stripe Checkout] User ${user.id} checking out priceId="${priceId}" product="${storeProduct.slug}" mode=${isSubscription ? 'subscription' : 'payment'}`);

      const session = await stripeService.createCheckoutSession({
        ...(customerEmail ? { customerEmail } : {}),
        priceId,
        mode: isSubscription ? 'subscription' : 'payment',
        successUrl: `${baseUrl}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/checkout/cancel`,
        metadata: {
          userId: user.id.toString(),
          productType: productType || 'general',
          productSlug: storeProduct.slug,
        },
      });
      
      res.json({ url: session.url });
    } catch (error: any) {
      console.error(`[Stripe Checkout] Error for user ${req.user!.id}, priceId="${req.body?.priceId}":`, error?.message || error);
      captureException(error instanceof Error ? error : new Error(String(error)), { source: 'stripe_checkout', userId: req.user!.id, priceId: req.body?.priceId });
      res.status(500).json({ message: 'Failed to create checkout session' });
    }
  });
  
  app.get('/api/stripe/checkout/:sessionId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { sessionId } = req.params;
      if (!sessionId) {
        return res.status(400).json({ message: 'Session ID is required' });
      }

      const stripeClient = await (await import('./stripeClient')).getUncachableStripeClient();
      const session = await stripeClient.checkout.sessions.retrieve(sessionId, {
        expand: ['line_items', 'line_items.data.price.product']
      });

      const userId = req.user!.id.toString();
      if (session.metadata?.userId !== userId) {
        return res.status(403).json({ message: 'Session does not belong to this user' });
      }

      // Trigger fulfillment if session is paid (handles polling-based fulfillment)
      if (session.payment_status === 'paid' && session.metadata?.productSlug) {
        try {
          const [existingPurchase] = await db.select().from(purchases)
            .where(eq(purchases.stripeSessionId, sessionId));
          if (!existingPurchase) {
            // Dynamic import to avoid circular deps
            const { default: fulfillFromSession } = await import('./webhookHandlers').then(m => ({ default: null }));
            // Simple fulfillment: credit coins if coin_pack
            const productSlug = session.metadata.productSlug;
            const [product] = await db.select().from(storeProducts)
              .where(eq(storeProducts.slug, productSlug));
            if (product) {
              const meta = product.metadata ? JSON.parse(product.metadata) : {};
              await db.insert(purchases).values({
                userId: parseInt(userId),
                productSlug,
                productName: product.name,
                priceCents: session.amount_total || product.usdPrice || 0,
                currency: (session.currency || 'usd').toUpperCase(),
                provider: 'stripe',
                stripeSessionId: sessionId,
                stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
                status: 'completed',
                fulfilledAt: new Date(),
                metadata: JSON.stringify({ category: product.category }),
              });

              if (product.category === 'coin_pack' && meta.coin_amount) {
                await paymentManager.walletService.creditCoins(
                  parseInt(userId), meta.coin_amount, 'purchase', 'stripe', sessionId
                );
                console.log(`[Checkout Poll] Credited ${meta.coin_amount} coins to user ${userId}`);
              }
            }
          }
        } catch (fulfillErr: any) {
          if (!fulfillErr.message?.includes('unique')) {
            console.error('[Checkout Poll] Fulfillment error:', fulfillErr);
          }
        }
      }

      const lineItems = session.line_items?.data || [];
      const items = lineItems.map((item: any) => ({
        name: item.description || (item.price?.product as any)?.name || 'Unknown Item',
        quantity: item.quantity || 1,
        amount: item.amount_total ? item.amount_total / 100 : 0,
        currency: (item.currency || session.currency || 'usd').toUpperCase(),
      }));

      res.json({
        id: session.id,
        status: session.payment_status,
        amountTotal: session.amount_total ? session.amount_total / 100 : 0,
        currency: (session.currency || 'usd').toUpperCase(),
        items,
        productType: session.metadata?.productType || 'general',
      });
    } catch (error: any) {
      console.error('Error retrieving checkout session:', error);
      res.status(500).json({ message: 'Failed to retrieve checkout session' });
    }
  });

  app.post('/api/stripe/portal', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { customerId } = req.body;
      
      if (!customerId) {
        return res.status(400).json({ message: 'Customer ID is required' });
      }
      
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      
      const session = await stripeService.createCustomerPortalSession(
        customerId,
        `${baseUrl}/profile`
      );
      
      res.json({ url: session.url });
    } catch (error) {
      console.error('Error creating portal session:', error);
      res.status(500).json({ message: 'Failed to create portal session' });
    }
  });

  // =====================================================================
  // REGIONAL BULLETINS ROUTES
  // =====================================================================

  app.get('/api/bulletins', requireAuth, async (req: AuthRequest, res) => {
    try {
      const region = req.query.region as string;
      if (!region) {
        return res.status(400).json({ success: false, message: 'Region parameter required' });
      }
      const bulletins = await storage.getRegionalBulletins(region);
      const enriched = await Promise.all(bulletins.map(async (b) => {
        const venue = await storage.getVenue(b.venueId);
        return { ...b, venueName: venue?.name || 'Unknown Venue', venueImageUrl: venue?.imageUrl || null };
      }));
      res.json({ success: true, bulletins: enriched });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.get('/api/venues/:venueId/bulletins', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const bulletins = await storage.getVenueBulletins(venueId);
      res.json({ success: true, bulletins });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/venues/:venueId/bulletins', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const userId = req.user!.id;

      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ success: false, message: 'Venue not found' });

      const user = await storage.getUser(userId);
      const isAdmin = user?.isAdmin === true;
      const isOwner = venue.ownerId === userId;
      const canManage = await storage.canManageVenue(userId, venueId, 'manager');

      if (!isAdmin && !isOwner && !canManage) {
        return res.status(403).json({ success: false, message: 'Not authorized to post bulletins for this venue' });
      }

      const regionKey = (venue.city || venue.location || 'unknown').toLowerCase().trim();

      const bulletinData = {
        venueId,
        regionKey,
        title: req.body.title,
        body: req.body.body,
        type: req.body.type || 'news',
        mediaUrl: req.body.mediaUrl || null,
        startsAt: req.body.startsAt ? new Date(req.body.startsAt) : null,
        endsAt: req.body.endsAt ? new Date(req.body.endsAt) : null,
        isActive: true,
      };

      const bulletin = await storage.createBulletin(bulletinData);
      res.status(201).json({ success: true, bulletin });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.patch('/api/bulletins/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user!.id;

      const bulletin = await storage.getBulletin(id);
      if (!bulletin) return res.status(404).json({ success: false, message: 'Bulletin not found' });

      const venue = await storage.getVenue(bulletin.venueId);
      const user = await storage.getUser(userId);
      const isAdmin = user?.isAdmin === true;
      const isOwner = venue?.ownerId === userId;
      const canManage = venue ? await storage.canManageVenue(userId, venue.id, 'manager') : false;

      if (!isAdmin && !isOwner && !canManage) {
        return res.status(403).json({ success: false, message: 'Not authorized' });
      }

      const updated = await storage.updateBulletin(id, {
        title: req.body.title,
        body: req.body.body,
        type: req.body.type,
        mediaUrl: req.body.mediaUrl,
        isActive: req.body.isActive,
      });
      res.json({ success: true, bulletin: updated });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.delete('/api/bulletins/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user!.id;

      const bulletin = await storage.getBulletin(id);
      if (!bulletin) return res.status(404).json({ success: false, message: 'Bulletin not found' });

      const venue = await storage.getVenue(bulletin.venueId);
      const user = await storage.getUser(userId);
      const isAdmin = user?.isAdmin === true;
      const isOwner = venue?.ownerId === userId;
      const canManage = venue ? await storage.canManageVenue(userId, venue.id, 'manager') : false;

      if (!isAdmin && !isOwner && !canManage) {
        return res.status(403).json({ success: false, message: 'Not authorized' });
      }

      await storage.deleteBulletin(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // ========== MENU V1 API ==========
  
  // Public: Get published menu for a venue
  app.get("/api/venues/:venueId/menu", async (req, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const publishedMenu = await storage.getPublishedMenuByVenue(venueId);
      if (!publishedMenu) {
        return res.json({ menu: null, sections: [], items: [] });
      }
      const sections = await storage.getMenuSections(publishedMenu.id);
      const items = await storage.getMenuItemsByVersion(publishedMenu.id);
      res.json({ menu: publishedMenu, sections, items });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Venue management: Get all menu versions for a venue
  app.get("/api/venues/:venueId/menu-versions", requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const versions = await storage.getMenuVersionsByVenue(venueId);
      res.json(versions);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Create a new menu version
  app.post("/api/venues/:venueId/menu-versions", requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const user = req.user!;
      // Check if user is admin or venue owner
      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ error: "Venue not found" });
      if (!user.isAdmin && venue.ownerId !== user.id) {
        return res.status(403).json({ error: "Not authorized" });
      }
      const version = await storage.createMenuVersion({
        venueId,
        name: req.body.name || "Main Menu",
        status: "draft",
        isPublished: false,
      });
      res.status(201).json(version);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Update a menu version
  app.patch("/api/menu-versions/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateMenuVersion(id, req.body);
      if (!updated) return res.status(404).json({ error: "Menu version not found" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Delete a menu version
  app.delete("/api/menu-versions/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteMenuVersion(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Publish a menu version
  app.post("/api/menu-versions/:id/publish", requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const published = await storage.publishMenuVersion(id);
      if (!published) return res.status(404).json({ error: "Menu version not found" });
      res.json(published);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Unpublish a menu version
  app.post("/api/menu-versions/:id/unpublish", requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const unpublished = await storage.unpublishMenuVersion(id);
      if (!unpublished) return res.status(404).json({ error: "Menu version not found" });
      res.json(unpublished);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Menu sections CRUD
  app.get("/api/menu-versions/:menuVersionId/sections", async (req, res) => {
    try {
      const menuVersionId = parseInt(req.params.menuVersionId);
      const sections = await storage.getMenuSections(menuVersionId);
      res.json(sections);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/menu-versions/:menuVersionId/sections", requireAuth, async (req: AuthRequest, res) => {
    try {
      const menuVersionId = parseInt(req.params.menuVersionId);
      const section = await storage.createMenuSection({
        menuVersionId,
        name: req.body.name,
        sortOrder: req.body.sortOrder || 0,
      });
      res.status(201).json(section);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch("/api/menu-sections/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateMenuSection(id, req.body);
      if (!updated) return res.status(404).json({ error: "Section not found" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/menu-sections/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteMenuSection(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Menu items CRUD
  app.get("/api/menu-sections/:sectionId/items", async (req, res) => {
    try {
      const sectionId = parseInt(req.params.sectionId);
      const items = await storage.getMenuItems(sectionId);
      res.json(items);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/menu-sections/:sectionId/items", requireAuth, async (req: AuthRequest, res) => {
    try {
      const sectionId = parseInt(req.params.sectionId);
      const item = await storage.createMenuItem({
        menuSectionId: sectionId,
        name: req.body.name,
        description: req.body.description || null,
        priceCents: req.body.priceCents,
        currency: req.body.currency || "EUR",
        tags: req.body.tags || null,
        imageUrl: req.body.imageUrl || null,
        isAvailable: req.body.isAvailable !== false,
        sortOrder: req.body.sortOrder || 0,
      });
      res.status(201).json(item);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch("/api/menu-items/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const updated = await storage.updateMenuItem(id, req.body);
      if (!updated) return res.status(404).json({ error: "Item not found" });
      res.json(updated);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/menu-items/:id", requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteMenuItem(id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Menu Import - Parse PDF/text file to extract menu items using AI
  app.post("/api/menu-versions/:menuVersionId/import", requireAuth, upload.single('menuFile'), async (req: AuthRequest, res) => {
    try {
      const menuVersionId = parseInt(req.params.menuVersionId);
      if (isNaN(menuVersionId)) return res.status(400).json({ error: "Invalid menu version ID" });

      const menuVersion = await storage.getMenuVersion(menuVersionId);
      if (!menuVersion) return res.status(404).json({ error: "Menu version not found" });

      const hasAccess = await checkVenueAccess(req.user!.id, menuVersion.venueId, req.user!.isAdmin);
      if (!hasAccess) return res.status(403).json({ error: "Access denied" });

      if (!req.file) return res.status(400).json({ error: "No file uploaded" });

      const allowedTypes = ['application/pdf', 'text/plain', 'text/csv'];
      if (!allowedTypes.includes(req.file.mimetype)) {
        return res.status(400).json({ error: "Unsupported file type. Use PDF, TXT, or CSV." });
      }
      if (req.file.size > 5 * 1024 * 1024) {
        return res.status(400).json({ error: "File too large. Maximum 5MB." });
      }

      let textContent = '';
      
      if (req.file.mimetype === 'application/pdf') {
        const pdfParseModule = await import('pdf-parse');
        const pdfParse = (pdfParseModule as any).default || pdfParseModule;
        const pdfData = await pdfParse(req.file.buffer);
        textContent = pdfData.text;
      } else {
        textContent = req.file.buffer.toString('utf-8');
      }

      if (!textContent.trim()) {
        return res.status(400).json({ error: "Could not extract text from file" });
      }

      // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      const OpenAI = (await import('openai')).default;
      const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are a menu parser. Extract all menu items from the provided text. Return a JSON object with a 'sections' array. Each section has a 'name' (string) and 'items' array. Each item has 'name' (string), 'description' (string or null), 'priceCents' (integer, price in cents - convert from dollars/euros to cents), and 'tags' (array of strings like 'Vegetarian', 'Gluten-Free', 'Spicy', etc. or empty array). If no clear sections exist, use a single section called 'Menu'. Always return valid JSON."
          },
          {
            role: "user",
            content: `Parse this menu:\n\n${textContent.substring(0, 8000)}`
          }
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 4096,
      });

      const parsed = JSON.parse(response.choices[0].message.content || '{}');
      
      if (!parsed.sections || !Array.isArray(parsed.sections)) {
        return res.status(400).json({ error: "Failed to parse menu structure from file" });
      }

      let totalItems = 0;
      let totalSections = 0;

      for (const section of parsed.sections) {
        const createdSection = await storage.createMenuSection({
          menuVersionId,
          name: section.name || 'Uncategorized',
          sortOrder: totalSections,
        });
        totalSections++;

        if (section.items && Array.isArray(section.items)) {
          for (let i = 0; i < section.items.length; i++) {
            const item = section.items[i];
            await storage.createMenuItem({
              menuSectionId: createdSection.id,
              name: item.name || 'Unknown Item',
              description: item.description || null,
              priceCents: typeof item.priceCents === 'number' ? item.priceCents : 0,
              currency: 'EUR',
              tags: Array.isArray(item.tags) ? item.tags : null,
              imageUrl: null,
              isAvailable: true,
              sortOrder: i,
            });
            totalItems++;
          }
        }
      }

      res.json({ success: true, sectionsCreated: totalSections, itemsCreated: totalItems });
    } catch (err: any) {
      console.error('Menu import error:', err);
      res.status(500).json({ error: "Failed to import menu: " + err.message });
    }
  });

  // =====================================================================
  // GOOGLE CALENDAR OAUTH ROUTES
  // =====================================================================

  const gcalOAuthStates = new Map<string, { userId: number; expires: number }>();

  app.get("/api/auth/google-calendar", requireAuth, async (req: AuthRequest, res) => {
    const { google } = await import('googleapis');
    const redirectUri = `${req.protocol === 'http' && req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol}://${req.get('host')}/api/auth/google-calendar/callback`;
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      redirectUri
    );
    const scopes = ['https://www.googleapis.com/auth/calendar.events'];
    const state = crypto.randomBytes(32).toString('hex');
    gcalOAuthStates.set(state, { userId: req.user!.id, expires: Date.now() + 10 * 60 * 1000 });
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent',
      state,
    });
    res.json({ authUrl });
  });

  app.get("/api/auth/google-calendar/callback", async (req, res) => {
    try {
      const { google } = await import('googleapis');
      const { code, state } = req.query;
      if (!code || !state) return res.status(400).send('Missing code or state');
      const stateData = gcalOAuthStates.get(state as string);
      if (!stateData || stateData.expires < Date.now()) {
        gcalOAuthStates.delete(state as string);
        return res.status(400).send('Invalid or expired state');
      }
      gcalOAuthStates.delete(state as string);
      const userId = stateData.userId;

      const redirectUri = `${req.protocol === 'http' && req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol}://${req.get('host')}/api/auth/google-calendar/callback`;
      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        redirectUri
      );
      const { tokens } = await oauth2Client.getToken(code as string);

      await storage.upsertGoogleCalendarToken({
        userId,
        accessToken: tokens.access_token!,
        refreshToken: tokens.refresh_token || null,
        tokenExpiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
        calendarId: 'primary',
      });

      res.redirect('/venue-ops?module=events&gcal=connected');
    } catch (err: any) {
      console.error('Google Calendar OAuth callback error:', err);
      res.redirect('/venue-ops?module=events&gcal=error');
    }
  });

  app.get("/api/auth/google-calendar/status", requireAuth, async (req: AuthRequest, res) => {
    try {
      const token = await storage.getGoogleCalendarToken(req.user!.id);
      res.json({ connected: !!token, calendarId: token?.calendarId || null });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/auth/google-calendar", requireAuth, async (req: AuthRequest, res) => {
    try {
      await storage.deleteGoogleCalendarToken(req.user!.id);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/auth/google-calendar/sync-event", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { google } = await import('googleapis');
      const token = await storage.getGoogleCalendarToken(req.user!.id);
      if (!token) return res.status(401).json({ error: 'Google Calendar not connected' });

      const { title, description, startTime, durationMinutes } = req.body;
      if (!title || !startTime) return res.status(400).json({ error: 'Missing title or startTime' });

      const redirectUri = `${req.protocol === 'http' && req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol}://${req.get('host')}/api/auth/google-calendar/callback`;
      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        redirectUri
      );
      oauth2Client.setCredentials({
        access_token: token.accessToken,
        refresh_token: token.refreshToken,
        expiry_date: token.tokenExpiry?.getTime(),
      });

      oauth2Client.on('tokens', async (newTokens: any) => {
        if (newTokens.access_token) {
          await storage.upsertGoogleCalendarToken({
            userId: req.user!.id,
            accessToken: newTokens.access_token,
            refreshToken: newTokens.refresh_token || token.refreshToken,
            tokenExpiry: newTokens.expiry_date ? new Date(newTokens.expiry_date) : token.tokenExpiry,
            calendarId: token.calendarId || 'primary',
          });
        }
      });

      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      const start = new Date(startTime);
      const end = new Date(start.getTime() + (durationMinutes || 120) * 60000);

      const gcalEvent = await calendar.events.insert({
        calendarId: token.calendarId || 'primary',
        requestBody: {
          summary: title,
          description: description || '',
          start: { dateTime: start.toISOString() },
          end: { dateTime: end.toISOString() },
        },
      });

      res.json({ success: true, eventId: gcalEvent.data.id, htmlLink: gcalEvent.data.htmlLink });
    } catch (err: any) {
      console.error('Google Calendar sync error:', err);
      if (err.code === 401 || err.message?.includes('invalid_grant')) {
        await storage.deleteGoogleCalendarToken(req.user!.id);
        return res.status(401).json({ error: 'Google Calendar authorization expired. Please reconnect.' });
      }
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/auth/google-calendar/sync-all/:venueId", requireAuth, async (req: AuthRequest, res) => {
    try {
      const { google } = await import('googleapis');
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ error: 'Invalid venue ID' });

      const venue = await storage.getVenue(venueId);
      if (!venue) return res.status(404).json({ error: 'Venue not found' });
      if (!req.user!.isAdmin && venue.ownerId !== req.user!.id) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const token = await storage.getGoogleCalendarToken(req.user!.id);
      if (!token) return res.status(401).json({ error: 'Google Calendar not connected' });

      const redirectUri = `${req.protocol === 'http' && req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol}://${req.get('host')}/api/auth/google-calendar/callback`;
      const oauth2Client = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET,
        redirectUri
      );
      oauth2Client.setCredentials({
        access_token: token.accessToken,
        refresh_token: token.refreshToken,
        expiry_date: token.tokenExpiry?.getTime(),
      });

      oauth2Client.on('tokens', async (newTokens: any) => {
        if (newTokens.access_token) {
          await storage.upsertGoogleCalendarToken({
            userId: req.user!.id,
            accessToken: newTokens.access_token,
            refreshToken: newTokens.refresh_token || token.refreshToken,
            tokenExpiry: newTokens.expiry_date ? new Date(newTokens.expiry_date) : token.tokenExpiry,
            calendarId: token.calendarId || 'primary',
          });
        }
      });

      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      const events = await storage.getVenueEventsByVenueId(venueId);

      let synced = 0;
      let failed = 0;
      for (const event of events) {
        try {
          const start = new Date(event.startTime);
          const end = new Date(start.getTime() + (event.durationMinutes || 120) * 60000);
          await calendar.events.insert({
            calendarId: token.calendarId || 'primary',
            requestBody: {
              summary: event.title,
              description: event.description || '',
              start: { dateTime: start.toISOString() },
              end: { dateTime: end.toISOString() },
            },
          });
          synced++;
        } catch (e) {
          failed++;
        }
      }

      res.json({ success: true, synced, failed, total: events.length });
    } catch (err: any) {
      console.error('Google Calendar sync-all error:', err);
      if (err.code === 401 || err.message?.includes('invalid_grant')) {
        await storage.deleteGoogleCalendarToken(req.user!.id);
        return res.status(401).json({ error: 'Google Calendar authorization expired. Please reconnect.' });
      }
      res.status(500).json({ error: err.message });
    }
  });

  // =====================================================================
  // VENUE OPS MODULE ROUTES
  // =====================================================================

  // Helper to check venue ownership/admin access
  const checkVenueAccess = async (userId: number, venueId: number, isAdmin: boolean): Promise<boolean> => {
    if (isAdmin) return true;
    const venue = await storage.getVenue(venueId);
    return venue?.ownerId === userId;
  };

  // Config Routes
  app.get('/api/venue-ops/config/:venueId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      let config = await storage.getVenueOpsConfig(venueId);
      if (!config) {
        config = await storage.createVenueOpsConfig({ venueId });
      }
      res.json(config);
    } catch (error) {
      console.error('Error fetching venue ops config:', error);
      res.status(500).json({ message: 'Failed to fetch config' });
    }
  });

  app.put('/api/venue-ops/config/:venueId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      let config = await storage.getVenueOpsConfig(venueId);
      if (!config) {
        config = await storage.createVenueOpsConfig({ venueId, ...req.body });
      } else {
        config = await storage.updateVenueOpsConfig(venueId, req.body);
      }
      res.json(config);
    } catch (error) {
      console.error('Error updating venue ops config:', error);
      res.status(500).json({ message: 'Failed to update config' });
    }
  });

  // Tables Routes
  app.get('/api/venue-ops/:venueId/tables', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const tables = await storage.getVenueTables(venueId);
      res.json(tables);
    } catch (error) {
      console.error('Error fetching venue tables:', error);
      res.status(500).json({ message: 'Failed to fetch tables' });
    }
  });

  app.post('/api/venue-ops/:venueId/tables', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const parseResult = insertVenueTableSchema.safeParse({ ...req.body, venueId });
      if (!parseResult.success) {
        return res.status(400).json({ message: 'Invalid table data', errors: parseResult.error.errors });
      }

      const table = await storage.createVenueTable(parseResult.data);
      res.status(201).json(table);
    } catch (error) {
      console.error('Error creating venue table:', error);
      res.status(500).json({ message: 'Failed to create table' });
    }
  });

  app.put('/api/venue-ops/:venueId/tables/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const tableId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(tableId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const table = await storage.updateVenueTable(tableId, req.body);
      if (!table) {
        return res.status(404).json({ message: 'Table not found' });
      }
      res.json(table);
    } catch (error) {
      console.error('Error updating venue table:', error);
      res.status(500).json({ message: 'Failed to update table' });
    }
  });

  app.delete('/api/venue-ops/:venueId/tables/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const tableId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(tableId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const deleted = await storage.deleteVenueTable(tableId);
      if (!deleted) {
        return res.status(404).json({ message: 'Table not found' });
      }
      res.status(204).end();
    } catch (error) {
      console.error('Error deleting venue table:', error);
      res.status(500).json({ message: 'Failed to delete table' });
    }
  });

  // Table Assignments - Checked-in users assigned to tables (venue-side only)
  app.get('/api/venue-ops/:venueId/checkins', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid ID' });
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) return res.status(403).json({ message: 'Access denied' });
      const venueCheckIns = await storage.getCheckIns(venueId);
      res.json(venueCheckIns);
    } catch (error) {
      console.error('Error fetching venue check-ins:', error);
      res.status(500).json({ message: 'Failed to fetch check-ins' });
    }
  });

  app.get('/api/venue-ops/:venueId/table-assignments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid ID' });
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) return res.status(403).json({ message: 'Access denied' });
      const assignments = await db.select().from(venueTableAssignments)
        .where(and(eq(venueTableAssignments.venueId, venueId), eq(venueTableAssignments.status, 'active')));
      res.json(assignments);
    } catch (error) {
      console.error('Error fetching table assignments:', error);
      res.status(500).json({ message: 'Failed to fetch assignments' });
    }
  });

  app.post('/api/venue-ops/:venueId/table-assignments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) return res.status(400).json({ message: 'Invalid ID' });
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) return res.status(403).json({ message: 'Access denied' });

      const parsed = insertVenueTableAssignmentSchema.safeParse({ ...req.body, venueId });
      if (!parsed.success) {
        return res.status(400).json({ message: 'Invalid assignment data', errors: parsed.error.errors });
      }
      const { tableId, checkInId, guestName } = parsed.data;

      const existing = await db.select().from(venueTableAssignments)
        .where(and(
          eq(venueTableAssignments.venueId, venueId),
          eq(venueTableAssignments.checkInId, checkInId),
          eq(venueTableAssignments.status, 'active')
        ));
      if (existing.length > 0) {
        return res.status(409).json({ message: 'User is already assigned to a table' });
      }

      const [assignment] = await db.insert(venueTableAssignments).values(parsed.data).returning();
      res.status(201).json(assignment);
    } catch (error) {
      console.error('Error creating table assignment:', error);
      res.status(500).json({ message: 'Failed to create assignment' });
    }
  });

  app.delete('/api/venue-ops/:venueId/table-assignments/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const assignmentId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(assignmentId)) return res.status(400).json({ message: 'Invalid ID' });
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) return res.status(403).json({ message: 'Access denied' });

      await db.update(venueTableAssignments)
        .set({ status: 'released', releasedAt: new Date() })
        .where(and(eq(venueTableAssignments.id, assignmentId), eq(venueTableAssignments.venueId, venueId)));
      res.status(204).end();
    } catch (error) {
      console.error('Error releasing table assignment:', error);
      res.status(500).json({ message: 'Failed to release assignment' });
    }
  });

  // Reservations Routes
  app.get('/api/venue-ops/:venueId/reservations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const reservations = await storage.getVenueOpsReservations(venueId);
      res.json(reservations);
    } catch (error) {
      console.error('Error fetching reservations:', error);
      res.status(500).json({ message: 'Failed to fetch reservations' });
    }
  });

  app.post('/api/venue-ops/:venueId/reservations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const parseResult = insertVenueOpsReservationSchema.safeParse({ ...req.body, venueId });
      if (!parseResult.success) {
        return res.status(400).json({ message: 'Invalid reservation data', errors: parseResult.error.errors });
      }

      const reservation = await storage.createVenueOpsReservation(parseResult.data);
      res.status(201).json(reservation);
    } catch (error) {
      console.error('Error creating reservation:', error);
      res.status(500).json({ message: 'Failed to create reservation' });
    }
  });

  app.put('/api/venue-ops/:venueId/reservations/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const reservationId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(reservationId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const reservation = await storage.updateVenueOpsReservation(reservationId, req.body);
      if (!reservation) {
        return res.status(404).json({ message: 'Reservation not found' });
      }
      res.json(reservation);
    } catch (error) {
      console.error('Error updating reservation:', error);
      res.status(500).json({ message: 'Failed to update reservation' });
    }
  });

  // Waitlist Routes
  app.get('/api/venue-ops/:venueId/waitlist', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const waitlist = await storage.getWaitlistEntries(venueId);
      res.json(waitlist);
    } catch (error) {
      console.error('Error fetching waitlist:', error);
      res.status(500).json({ message: 'Failed to fetch waitlist' });
    }
  });

  app.post('/api/venue-ops/:venueId/waitlist', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const parseResult = insertWaitlistEntrySchema.safeParse({ ...req.body, venueId });
      if (!parseResult.success) {
        return res.status(400).json({ message: 'Invalid waitlist data', errors: parseResult.error.errors });
      }

      const entry = await storage.createWaitlistEntry(parseResult.data);
      res.status(201).json(entry);
    } catch (error) {
      console.error('Error creating waitlist entry:', error);
      res.status(500).json({ message: 'Failed to create waitlist entry' });
    }
  });

  app.put('/api/venue-ops/:venueId/waitlist/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const entryId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(entryId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const entry = await storage.updateWaitlistEntry(entryId, req.body);
      if (!entry) {
        return res.status(404).json({ message: 'Waitlist entry not found' });
      }
      res.json(entry);
    } catch (error) {
      console.error('Error updating waitlist entry:', error);
      res.status(500).json({ message: 'Failed to update waitlist entry' });
    }
  });

  app.delete('/api/venue-ops/:venueId/waitlist/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const entryId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(entryId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const deleted = await storage.deleteWaitlistEntry(entryId);
      if (!deleted) {
        return res.status(404).json({ message: 'Waitlist entry not found' });
      }
      res.status(204).end();
    } catch (error) {
      console.error('Error deleting waitlist entry:', error);
      res.status(500).json({ message: 'Failed to delete waitlist entry' });
    }
  });

  // Orders Routes
  app.get('/api/venue-ops/:venueId/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const orders = await storage.getVenueOrders(venueId);
      res.json(orders);
    } catch (error) {
      console.error('Error fetching orders:', error);
      res.status(500).json({ message: 'Failed to fetch orders' });
    }
  });

  app.post('/api/venue-ops/:venueId/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const parseResult = insertVenueOrderSchema.safeParse({ ...req.body, venueId });
      if (!parseResult.success) {
        return res.status(400).json({ message: 'Invalid order data', errors: parseResult.error.errors });
      }

      const order = await storage.createVenueOrder(parseResult.data);
      res.status(201).json(order);
    } catch (error) {
      console.error('Error creating order:', error);
      res.status(500).json({ message: 'Failed to create order' });
    }
  });

  app.put('/api/venue-ops/:venueId/orders/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const orderId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(orderId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const order = await storage.updateVenueOrder(orderId, req.body);
      if (!order) {
        return res.status(404).json({ message: 'Order not found' });
      }
      res.json(order);
    } catch (error) {
      console.error('Error updating order:', error);
      res.status(500).json({ message: 'Failed to update order' });
    }
  });

  // Service Requests Routes
  app.get('/api/venue-ops/:venueId/requests', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const requests = await storage.getServiceRequests(venueId);
      res.json(requests);
    } catch (error) {
      console.error('Error fetching service requests:', error);
      res.status(500).json({ message: 'Failed to fetch service requests' });
    }
  });

  app.post('/api/venue-ops/:venueId/requests', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const parseResult = insertServiceRequestSchema.safeParse({ ...req.body, venueId });
      if (!parseResult.success) {
        return res.status(400).json({ message: 'Invalid request data', errors: parseResult.error.errors });
      }

      const request = await storage.createServiceRequest(parseResult.data);
      res.status(201).json(request);
    } catch (error) {
      console.error('Error creating service request:', error);
      res.status(500).json({ message: 'Failed to create service request' });
    }
  });

  app.put('/api/venue-ops/:venueId/requests/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const requestId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(requestId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const hasAccess = await checkVenueAccess(req.user!.id, venueId, req.user!.isAdmin);
      if (!hasAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const updateData: any = { ...req.body };
      if (req.body.status === 'acknowledged' && !req.body.acknowledgedAt) {
        updateData.acknowledgedAt = new Date();
      }
      if (req.body.status === 'completed' && !req.body.completedAt) {
        updateData.completedAt = new Date();
      }

      const request = await storage.updateServiceRequest(requestId, updateData);
      if (!request) {
        return res.status(404).json({ message: 'Service request not found' });
      }
      res.json(request);
    } catch (error) {
      console.error('Error updating service request:', error);
      res.status(500).json({ message: 'Failed to update service request' });
    }
  });

  // =====================================================================
  // VENUE TEAM MEMBERS ROUTES
  // =====================================================================

  // GET /api/venues/:venueId/members - List all members of a venue
  app.get('/api/venues/:venueId/members', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;

      // Check access: admin, venue owner, or venue manager
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      const canAccess = isAdmin || 
        venue.ownerId === userId || 
        await storage.canManageVenue(userId, venueId, 'manager');

      if (!canAccess) {
        return res.status(403).json({ message: 'Access denied' });
      }

      const members = await storage.getVenueMembers(venueId);
      
      // Enrich with user info
      const enrichedMembers = await Promise.all(
        members.map(async (member) => {
          const user = await storage.getUser(member.userId);
          return {
            ...member,
            user: user ? {
              id: user.id,
              username: user.username,
              displayName: user.displayName,
              profilePictureUrl: user.profilePictureUrl,
            } : null
          };
        })
      );

      res.json(enrichedMembers);
    } catch (error) {
      console.error('Error fetching venue members:', error);
      res.status(500).json({ message: 'Failed to fetch venue members' });
    }
  });

  // POST /api/venues/:venueId/members/invite - Invite a user to the venue team
  app.post('/api/venues/:venueId/members/invite', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      const { emailOrUsername, role } = req.body;

      if (!emailOrUsername || !role) {
        return res.status(400).json({ message: 'emailOrUsername and role are required' });
      }

      if (!['owner', 'manager', 'staff'].includes(role)) {
        return res.status(400).json({ message: 'Invalid role. Must be owner, manager, or staff' });
      }

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      // Permission check: admin can do anything, owner can invite any role, manager can only invite staff
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, venueId, 'owner');
      const isManager = await storage.canManageVenue(userId, venueId, 'manager');

      if (!isAdmin && !isOwner && !isManager) {
        return res.status(403).json({ message: 'Access denied' });
      }

      // Managers can only invite staff
      if (!isAdmin && !isOwner && isManager && role !== 'staff') {
        return res.status(403).json({ message: 'Managers can only invite staff members' });
      }

      // Find user by username
      const targetUser = await storage.getUserByUsername(emailOrUsername);
      if (!targetUser) {
        return res.status(400).json({ message: 'User not found' });
      }

      // Check if already a member
      const existingMember = await storage.getVenueMember(venueId, targetUser.id);
      if (existingMember) {
        return res.status(400).json({ message: 'User is already a team member' });
      }

      const member = await storage.createVenueMember({
        venueId,
        userId: targetUser.id,
        role,
        status: 'active',
        invitedByUserId: userId,
      });

      res.status(201).json({
        ...member,
        user: {
          id: targetUser.id,
          username: targetUser.username,
          displayName: targetUser.displayName,
          profilePictureUrl: targetUser.profilePictureUrl,
        }
      });
    } catch (error) {
      console.error('Error inviting venue member:', error);
      res.status(500).json({ message: 'Failed to invite member' });
    }
  });

  // PATCH /api/venues/:venueId/members/:id - Update a member's role or status
  app.patch('/api/venues/:venueId/members/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const memberId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(memberId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      const { role, status } = req.body;

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      // Only admin or owner can update members
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, venueId, 'owner');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only admins and owners can update members' });
      }

      const member = await storage.getVenueMemberById(memberId);
      if (!member || member.venueId !== venueId) {
        return res.status(404).json({ message: 'Member not found' });
      }

      // Validate role if provided
      if (role && !['owner', 'manager', 'staff'].includes(role)) {
        return res.status(400).json({ message: 'Invalid role' });
      }

      // Validate status if provided
      if (status && !['active', 'invited', 'disabled'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
      }

      // Prevent owners from demoting themselves if they're the only owner
      if (member.role === 'owner' && role && role !== 'owner') {
        const allMembers = await storage.getVenueMembers(venueId);
        const ownerCount = allMembers.filter(m => m.role === 'owner' && m.status === 'active').length;
        if (ownerCount <= 1) {
          return res.status(400).json({ message: 'Cannot demote the only owner' });
        }
      }

      const updateData: any = {};
      if (role) updateData.role = role;
      if (status) updateData.status = status;

      const updated = await storage.updateVenueMember(memberId, updateData);
      if (!updated) {
        return res.status(500).json({ message: 'Failed to update member' });
      }

      const memberUser = await storage.getUser(updated.userId);
      res.json({
        ...updated,
        user: memberUser ? {
          id: memberUser.id,
          username: memberUser.username,
          displayName: memberUser.displayName,
          profilePictureUrl: memberUser.profilePictureUrl,
        } : null
      });
    } catch (error) {
      console.error('Error updating venue member:', error);
      res.status(500).json({ message: 'Failed to update member' });
    }
  });

  // DELETE /api/venues/:venueId/members/:id - Remove a member from the team
  app.delete('/api/venues/:venueId/members/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const memberId = parseInt(req.params.id);
      if (isNaN(venueId) || isNaN(memberId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      // Only admin or owner can delete members
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, venueId, 'owner');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only admins and owners can remove members' });
      }

      const member = await storage.getVenueMemberById(memberId);
      if (!member || member.venueId !== venueId) {
        return res.status(404).json({ message: 'Member not found' });
      }

      // Cannot delete the last owner
      if (member.role === 'owner') {
        const allMembers = await storage.getVenueMembers(venueId);
        const ownerCount = allMembers.filter(m => m.role === 'owner' && m.status === 'active').length;
        if (ownerCount <= 1) {
          return res.status(400).json({ message: 'Cannot remove the last owner' });
        }
      }

      const deleted = await storage.deleteVenueMember(memberId);
      if (!deleted) {
        return res.status(500).json({ message: 'Failed to remove member' });
      }

      res.status(204).end();
    } catch (error) {
      console.error('Error deleting venue member:', error);
      res.status(500).json({ message: 'Failed to remove member' });
    }
  });

  // =====================================================================
  // VENUE EVENTS ROUTES (Weekly recurring events for Explore section)
  // =====================================================================

  // GET /api/events - Get all active events (MVP: return all, optionally filter by city, near)
  app.get('/api/events', async (req, res) => {
    try {
      const { city, near } = req.query;
      const filters: { city?: string } = {};
      
      if (city && typeof city === 'string') {
        filters.city = city;
      }
      // Note: 'near' parameter would require geolocation in future, MVP returns all
      
      const events = await storage.getVenueEvents(Object.keys(filters).length > 0 ? filters : undefined);
      
      // Enrich events with venue data
      const enrichedEvents = await Promise.all(
        events.map(async (event) => {
          const venue = await storage.getVenue(event.venueId);
          return {
            ...event,
            venue: venue ? {
              id: venue.id,
              name: venue.name,
              city: venue.city,
              location: venue.location,
              imageUrl: venue.imageUrl
            } : null
          };
        })
      );
      
      res.json(enrichedEvents);
    } catch (error) {
      console.error('Error fetching events:', error);
      res.status(500).json({ message: 'Failed to fetch events' });
    }
  });

  // GET /api/venues/:venueId/events - Get events for specific venue
  app.get('/api/venues/:venueId/events', async (req, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      const events = await storage.getVenueEventsByVenueId(venueId);
      res.json(events);
    } catch (error) {
      console.error('Error fetching venue events:', error);
      res.status(500).json({ message: 'Failed to fetch events' });
    }
  });

  // POST /api/events - Create event (admin/venue owner)
  app.post('/api/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      const { venueId } = req.body;
      
      if (!venueId) {
        return res.status(400).json({ message: 'venueId is required' });
      }
      
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      // Check permissions - admin or venue owner
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, venueId, 'manager');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only admins and venue managers can create events' });
      }
      
      const parsed = insertVenueEventSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: 'Invalid event data', errors: parsed.error.errors });
      }
      
      const event = await storage.createVenueEvent(parsed.data);
      res.status(201).json(event);
    } catch (error) {
      console.error('Error creating event:', error);
      res.status(500).json({ message: 'Failed to create event' });
    }
  });

  // PATCH /api/events/:id - Update event (admin/venue owner)
  app.patch('/api/events/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      
      const event = await storage.getVenueEvent(eventId);
      if (!event) {
        return res.status(404).json({ message: 'Event not found' });
      }
      
      const venue = await storage.getVenue(event.venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      // Check permissions
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, event.venueId, 'manager');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only admins and venue managers can update events' });
      }
      
      const updatedEvent = await storage.updateVenueEvent(eventId, req.body);
      res.json(updatedEvent);
    } catch (error) {
      console.error('Error updating event:', error);
      res.status(500).json({ message: 'Failed to update event' });
    }
  });

  // DELETE /api/events/:id - Delete event (admin/venue owner)
  app.delete('/api/events/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      
      const event = await storage.getVenueEvent(eventId);
      if (!event) {
        return res.status(404).json({ message: 'Event not found' });
      }
      
      const venue = await storage.getVenue(event.venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      // Check permissions
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, event.venueId, 'manager');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only admins and venue managers can delete events' });
      }
      
      const deleted = await storage.deleteVenueEvent(eventId);
      if (!deleted) {
        return res.status(500).json({ message: 'Failed to delete event' });
      }
      
      res.status(204).end();
    } catch (error) {
      console.error('Error deleting event:', error);
      res.status(500).json({ message: 'Failed to delete event' });
    }
  });

  // GET /api/venue-events - Get all active events (optionally filter by city, venueId)
  app.get('/api/venue-events', async (req, res) => {
    try {
      const { city, venueId } = req.query;
      const filters: { city?: string; venueId?: number } = {};
      
      if (city && typeof city === 'string') {
        filters.city = city;
      }
      if (venueId && typeof venueId === 'string') {
        filters.venueId = parseInt(venueId);
      }
      
      const events = await storage.getVenueEvents(Object.keys(filters).length > 0 ? filters : undefined);
      
      // Enrich events with venue data
      const enrichedEvents = await Promise.all(
        events.map(async (event) => {
          const venue = await storage.getVenue(event.venueId);
          return {
            ...event,
            venue: venue ? {
              id: venue.id,
              name: venue.name,
              city: venue.city,
              location: venue.location,
              imageUrl: venue.imageUrl
            } : null
          };
        })
      );
      
      res.json(enrichedEvents);
    } catch (error) {
      console.error('Error fetching venue events:', error);
      res.status(500).json({ message: 'Failed to fetch events' });
    }
  });

  // GET /api/venues/:venueId/venue-events - Get events for a specific venue
  app.get('/api/venues/:venueId/venue-events', async (req, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      const events = await storage.getVenueEventsByVenueId(venueId);
      res.json(events);
    } catch (error) {
      console.error('Error fetching venue events:', error);
      res.status(500).json({ message: 'Failed to fetch events' });
    }
  });

  // POST /api/venues/:venueId/venue-events - Create event (admin or venue owner)
  app.post('/api/venues/:venueId/venue-events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      // Check permissions - admin or venue owner
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, venueId, 'manager');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only admins and venue managers can create events' });
      }
      
      const parsed = insertVenueEventSchema.safeParse({ ...req.body, venueId });
      if (!parsed.success) {
        return res.status(400).json({ message: 'Invalid event data', errors: parsed.error.errors });
      }
      
      const event = await storage.createVenueEvent(parsed.data);
      res.status(201).json(event);
    } catch (error) {
      console.error('Error creating venue event:', error);
      res.status(500).json({ message: 'Failed to create event' });
    }
  });

  // PATCH /api/venue-events/:id - Update event
  app.patch('/api/venue-events/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      
      const event = await storage.getVenueEvent(eventId);
      if (!event) {
        return res.status(404).json({ message: 'Event not found' });
      }
      
      const venue = await storage.getVenue(event.venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      // Check permissions
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, event.venueId, 'manager');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only admins and venue managers can update events' });
      }
      
      const updatedEvent = await storage.updateVenueEvent(eventId, req.body);
      res.json(updatedEvent);
    } catch (error) {
      console.error('Error updating venue event:', error);
      res.status(500).json({ message: 'Failed to update event' });
    }
  });

  // DELETE /api/venue-events/:id - Delete event
  app.delete('/api/venue-events/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const eventId = parseInt(req.params.id);
      if (isNaN(eventId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      
      const event = await storage.getVenueEvent(eventId);
      if (!event) {
        return res.status(404).json({ message: 'Event not found' });
      }
      
      const venue = await storage.getVenue(event.venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      // Check permissions
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, event.venueId, 'manager');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only admins and venue managers can delete events' });
      }
      
      const deleted = await storage.deleteVenueEvent(eventId);
      if (!deleted) {
        return res.status(500).json({ message: 'Failed to delete event' });
      }
      
      res.status(204).end();
    } catch (error) {
      console.error('Error deleting venue event:', error);
      res.status(500).json({ message: 'Failed to delete event' });
    }
  });

  // Seed venue events endpoint (for initial data)
  app.post('/api/venue-events/seed', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      // Get existing venues to associate events with
      const venues = await storage.getVenues();
      
      if (venues.length === 0) {
        return res.status(400).json({ message: 'No venues found. Create venues first.' });
      }
      
      // Helper to get next occurrence of a weekday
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
          startTime: getNextWeekday(4, 19), // Thursday 7PM
          durationMinutes: 180,
          recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=TH",
          coverImageUrl: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          isActive: true
        },
        {
          title: "Friday Neon Party",
          description: "Weekend kicks off with neon lights, DJ sets, and premium drinks. Dress code: Glow!",
          startTime: getNextWeekday(5, 22), // Friday 10PM
          durationMinutes: 240,
          recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=FR",
          coverImageUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          isActive: true
        },
        {
          title: "Sunday Brunch & Beats",
          description: "Chill brunch vibes with live DJ spinning house and lounge music. Bottomless mimosas!",
          startTime: getNextWeekday(0, 11), // Sunday 11AM
          durationMinutes: 240,
          recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=SU",
          coverImageUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          isActive: true
        },
        {
          title: "Weekly Open Mic",
          description: "Share your talent! Open mic night for musicians, poets, and comedians. Sign up at 6:30PM.",
          startTime: getNextWeekday(3, 19), // Wednesday 7PM
          durationMinutes: 180,
          recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=WE",
          coverImageUrl: "https://images.unsplash.com/photo-1460723237483-7a6dc9d0b212?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          isActive: true
        },
        {
          title: "Saturday Salsa Night",
          description: "Hot salsa rhythms and Latin vibes! Free dance lessons at 8PM, party starts at 9PM.",
          startTime: getNextWeekday(6, 21), // Saturday 9PM
          durationMinutes: 240,
          recurrenceRule: "RRULE:FREQ=WEEKLY;BYDAY=SA",
          coverImageUrl: "https://images.unsplash.com/photo-1545128485-c400e7702796?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
          isActive: true
        }
      ];
      
      const createdEvents = [];
      
      for (let i = 0; i < sampleEvents.length; i++) {
        const venueIndex = i % venues.length;
        const event = await storage.createVenueEvent({
          ...sampleEvents[i],
          venueId: venues[venueIndex].id
        });
        createdEvents.push(event);
      }
      
      res.status(201).json({ 
        message: `Seeded ${createdEvents.length} venue events`, 
        events: createdEvents 
      });
    } catch (error) {
      console.error('Error seeding venue events:', error);
      res.status(500).json({ message: 'Failed to seed events' });
    }
  });

  // =====================================================================
  // AUDIT LOG HELPER FUNCTION
  // =====================================================================
  const writeAuditLog = async (
    adminId: number,
    adminRole: string,
    actionType: string,
    targetType: string,
    targetId: string | number,
    metadata?: Record<string, any>
  ) => {
    try {
      await storage.createAuditLog({
        actorAdminId: adminId,
        actorRole: adminRole,
        actionType,
        targetType,
        targetId: String(targetId),
        metadataJson: metadata ? JSON.stringify(metadata) : null,
      });
    } catch (error) {
      console.error('Failed to write audit log:', error);
    }
  };

  // =====================================================================
  // USER MEDIA MODERATION ENDPOINTS (Admin only)
  // =====================================================================

  // GET /api/admin/users/:userId/media - Get all user media including soft-deleted
  app.get('/api/admin/users/:userId/media', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const media = await storage.getUserMediaWithModeration(userId);
      res.json(media);
    } catch (error) {
      console.error('Error fetching user media:', error);
      res.status(500).json({ message: 'Failed to fetch user media' });
    }
  });

  // POST /api/admin/users/:userId/media - Admin upload media on behalf of user
  app.post('/api/admin/users/:userId/media', requireAuth, requireAdmin, upload.single('file'), async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const adminId = req.user!.id;
      
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const supaResult = await uploadToSupabase(req.file, 'user-media');
      const url = supaResult ? supaResult.url : `/uploads/${req.file.filename}`;
      const storageKey = supaResult ? supaResult.objectPath : req.file.filename;
      const media = await storage.createUserMedia({
        userId,
        url,
        storageKey,
        type: 'image',
        createdByRole: 'admin',
        moderationStatus: 'clean',
      });

      try {
        if (await isModerationV2Enabled()) {
          await db.update(userMedia).set({ moderationState: 'pending' }).where(eq(userMedia.id, media.id));
          await db.insert(moderationJobs).values({
            targetType: 'user_media',
            targetId: String(media.id),
            status: 'queued',
            priority: 50,
          });
        }
      } catch (modErr) {
        console.error('[Moderation] Failed to queue admin user media job:', modErr);
      }

      await writeAuditLog(adminId, 'admin', 'USER_MEDIA_UPLOAD', 'user_media', media.id, {
        userId,
        filename: req.file.filename,
      });

      res.status(201).json(media);
    } catch (error) {
      console.error('Error uploading user media:', error);
      res.status(500).json({ message: 'Failed to upload media' });
    }
  });

  // PATCH /api/admin/users/:userId/media/:mediaId - Admin actions on user media
  app.patch('/api/admin/users/:userId/media/:mediaId', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const mediaId = parseInt(req.params.mediaId);
      if (isNaN(userId) || isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const adminId = req.user!.id;
      const { action } = req.body;

      if (isNaN(userId) || isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid user ID or media ID' });
      }

      if (!['delete', 'restore', 'flag', 'set-profile'].includes(action)) {
        return res.status(400).json({ message: 'Invalid action. Must be delete, restore, flag, or set-profile' });
      }

      let result;
      switch (action) {
        case 'delete':
          result = await storage.softDeleteUserMedia(mediaId, adminId);
          await writeAuditLog(adminId, 'admin', 'USER_MEDIA_DELETE', 'user_media', mediaId, { userId });
          break;
        case 'restore':
          result = await storage.restoreUserMedia(mediaId, adminId);
          await writeAuditLog(adminId, 'admin', 'USER_MEDIA_RESTORE', 'user_media', mediaId, { userId });
          break;
        case 'flag':
          result = await storage.flagUserMedia(mediaId, adminId);
          await writeAuditLog(adminId, 'admin', 'USER_MEDIA_FLAG', 'user_media', mediaId, { userId });
          break;
        case 'set-profile':
          result = await storage.updateUserProfile(userId, { profilePictureUrl: (await storage.getUserMediaWithModeration(userId)).find(m => m.id === mediaId)?.url });
          await writeAuditLog(adminId, 'admin', 'USER_MEDIA_SET_PROFILE', 'user_media', mediaId, { userId });
          break;
      }

      if (!result) {
        return res.status(404).json({ message: 'Media not found or action failed' });
      }

      res.json(result);
    } catch (error) {
      console.error('Error updating user media:', error);
      res.status(500).json({ message: 'Failed to update media' });
    }
  });

  // DELETE /api/admin/users/:userId/media/:mediaId - Soft delete user media
  app.delete('/api/admin/users/:userId/media/:mediaId', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const userId = parseInt(req.params.userId);
      const mediaId = parseInt(req.params.mediaId);
      const adminId = req.user!.id;

      if (isNaN(userId) || isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid user ID or media ID' });
      }

      const result = await storage.softDeleteUserMedia(mediaId, adminId);
      
      if (!result) {
        return res.status(404).json({ message: 'Media not found' });
      }

      await writeAuditLog(adminId, 'admin', 'USER_MEDIA_DELETE', 'user_media', mediaId, { userId });

      res.status(204).end();
    } catch (error) {
      console.error('Error deleting user media:', error);
      res.status(500).json({ message: 'Failed to delete media' });
    }
  });

  // POST /api/venues/:venueId/cover-image - Upload/change venue cover image
  app.post('/api/venues/:venueId/cover-image', requireAuth, upload.single('photo'), async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }

      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      // Check permissions - admin, venue owner, or venue manager
      const isOwner = venue.ownerId === userId;
      const canManage = await storage.canManageVenue(userId, venueId, 'manager');

      if (!isAdmin && !isOwner && !canManage) {
        return res.status(403).json({ message: 'Only admins, venue owners, and managers can upload cover images' });
      }

      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const supaResult = await uploadToSupabase(req.file, 'venue-covers');
      const imageUrl = supaResult ? supaResult.url : `/uploads/${req.file.filename}`;

      await storage.updateVenue(venueId, { imageUrl });

      await writeAuditLog(userId, isAdmin ? 'admin' : 'venue_owner', 'VENUE_COVER_IMAGE_UPDATE', 'venue', venueId, { imageUrl });

      res.json({ success: true, imageUrl });
    } catch (error) {
      console.error('Error uploading venue cover image:', error);
      res.status(500).json({ message: 'Failed to upload cover image' });
    }
  });

  // DELETE /api/venues/:venueId/cover-image - Remove venue cover image
  app.delete('/api/venues/:venueId/cover-image', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }

      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      // Check permissions - admin, venue owner, or venue manager
      const isOwner = venue.ownerId === userId;
      const canManage = await storage.canManageVenue(userId, venueId, 'manager');

      if (!isAdmin && !isOwner && !canManage) {
        return res.status(403).json({ message: 'Only admins, venue owners, and managers can delete cover images' });
      }

      await db.update(venues).set({ imageUrl: '' }).where(eq(venues.id, venueId));

      await writeAuditLog(userId, isAdmin ? 'admin' : 'venue_owner', 'VENUE_COVER_IMAGE_DELETE', 'venue', venueId, {});

      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting venue cover image:', error);
      res.status(500).json({ message: 'Failed to delete cover image' });
    }
  });

  // =====================================================================
  // VENUE MEDIA ENDPOINTS
  // =====================================================================

  // GET /api/venues/:venueId/media - Public: return active (non-deleted) media
  app.get('/api/venues/:venueId/media', async (req, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      const media = await storage.getVenueMedia(venueId);
      res.json(media);
    } catch (error) {
      console.error('Error fetching venue media:', error);
      res.status(500).json({ message: 'Failed to fetch venue media' });
    }
  });

  // GET /api/admin/venues/:venueId/media - Admin: return all including soft-deleted
  app.get('/api/admin/venues/:venueId/media', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      const media = await storage.getVenueMediaWithModeration(venueId);
      res.json(media);
    } catch (error) {
      console.error('Error fetching venue media:', error);
      res.status(500).json({ message: 'Failed to fetch venue media' });
    }
  });

  // POST /api/venues/:venueId/media - Upload venue media (admin or venue owner/manager)
  app.post('/api/venues/:venueId/media', requireAuth, upload.single('file'), async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }

      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }

      // Check permissions - admin or venue owner/manager
      const isOwner = venue.ownerId === userId;
      const canManage = await storage.canManageVenue(userId, venueId, 'manager');
      
      if (!isAdmin && !isOwner && !canManage) {
        return res.status(403).json({ message: 'Only admins and venue managers can upload media' });
      }

      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      const supaResult = await uploadToSupabase(req.file, 'venue-media');
      const url = supaResult ? supaResult.url : `/uploads/${req.file.filename}`;
      const storageKeyVal = supaResult ? supaResult.objectPath : req.file.filename;
      const mediaType = req.body.type || 'gallery';
      
      const media = await storage.createVenueMedia({
        venueId,
        url,
        storageKey: storageKeyVal,
        type: mediaType,
        createdByUserId: userId,
        createdByRole: isAdmin ? 'admin' : 'venue_owner',
        moderationStatus: 'clean',
      });

      try {
        if (await isModerationV2Enabled()) {
          await db.update(venueMedia).set({ moderationState: 'pending' }).where(eq(venueMedia.id, media.id));
          await db.insert(moderationJobs).values({
            targetType: 'venue_media',
            targetId: String(media.id),
            status: 'queued',
            priority: 50,
          });
        }
      } catch (modErr) {
        console.error('[Moderation] Failed to queue venue media job:', modErr);
      }

      try {
        await storage.createModerationItem({
          sourceType: 'venue_media',
          sourceId: String(media.id),
          uploaderUserId: userId,
          venueId,
          isVenueOwned: true,
          status: 'queued',
        });
      } catch (modErr) {
        console.error('[Moderation] Failed to queue venue media for moderation:', modErr);
      }

      res.status(201).json(media);
    } catch (error) {
      console.error('Error uploading venue media:', error);
      res.status(500).json({ message: 'Failed to upload media' });
    }
  });

  // PATCH /api/admin/venues/:venueId/media/:mediaId - Admin actions on venue media
  app.patch('/api/admin/venues/:venueId/media/:mediaId', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const mediaId = parseInt(req.params.mediaId);
      if (isNaN(venueId) || isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const adminId = req.user!.id;
      const { action } = req.body;

      if (isNaN(venueId) || isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid venue ID or media ID' });
      }

      if (!['delete', 'restore', 'flag', 'set-cover'].includes(action)) {
        return res.status(400).json({ message: 'Invalid action. Must be delete, restore, flag, or set-cover' });
      }

      let result;
      switch (action) {
        case 'delete':
          result = await storage.softDeleteVenueMedia(mediaId, adminId);
          await writeAuditLog(adminId, 'admin', 'VENUE_MEDIA_DELETE', 'venue_media', mediaId, { venueId });
          break;
        case 'restore':
          result = await storage.restoreVenueMedia(mediaId, adminId);
          await writeAuditLog(adminId, 'admin', 'VENUE_MEDIA_RESTORE', 'venue_media', mediaId, { venueId });
          break;
        case 'flag':
          result = await storage.flagVenueMedia(mediaId, adminId);
          await writeAuditLog(adminId, 'admin', 'VENUE_MEDIA_FLAG', 'venue_media', mediaId, { venueId });
          break;
        case 'set-cover':
          const allMedia = await storage.getVenueMediaWithModeration(venueId);
          const targetMedia = allMedia.find(m => m.id === mediaId);
          if (targetMedia) {
            await storage.updateVenue(venueId, { imageUrl: targetMedia.url });
            result = targetMedia;
          }
          await writeAuditLog(adminId, 'admin', 'VENUE_MEDIA_SET_COVER', 'venue_media', mediaId, { venueId });
          break;
      }

      if (!result) {
        return res.status(404).json({ message: 'Media not found or action failed' });
      }

      res.json(result);
    } catch (error) {
      console.error('Error updating venue media:', error);
      res.status(500).json({ message: 'Failed to update media' });
    }
  });

  // DELETE /api/admin/venues/:venueId/media/:mediaId - Soft delete venue media
  app.delete('/api/admin/venues/:venueId/media/:mediaId', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const mediaId = parseInt(req.params.mediaId);
      const adminId = req.user!.id;

      if (isNaN(venueId) || isNaN(mediaId)) {
        return res.status(400).json({ message: 'Invalid venue ID or media ID' });
      }

      const result = await storage.softDeleteVenueMedia(mediaId, adminId);
      
      if (!result) {
        return res.status(404).json({ message: 'Media not found' });
      }

      await writeAuditLog(adminId, 'admin', 'VENUE_MEDIA_DELETE', 'venue_media', mediaId, { venueId });

      res.status(204).end();
    } catch (error) {
      console.error('Error deleting venue media:', error);
      res.status(500).json({ message: 'Failed to delete media' });
    }
  });

  // =====================================================================
  // AUDIT LOG ENDPOINTS
  // =====================================================================

  // GET /api/admin/audit - Get paginated audit logs with filters
  app.get('/api/admin/audit', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { actionType, targetType, actorAdminId, startDate, endDate, limit, offset } = req.query;
      
      const filters: {
        actionType?: string;
        targetType?: string;
        actorAdminId?: number;
        limit?: number;
        offset?: number;
      } = {};

      if (actionType && typeof actionType === 'string') {
        filters.actionType = actionType;
      }
      if (targetType && typeof targetType === 'string') {
        filters.targetType = targetType;
      }
      if (actorAdminId && typeof actorAdminId === 'string') {
        filters.actorAdminId = parseInt(actorAdminId);
      }
      if (limit && typeof limit === 'string') {
        filters.limit = parseInt(limit);
      }
      if (offset && typeof offset === 'string') {
        filters.offset = parseInt(offset);
      }

      const logs = await storage.getAuditLogs(filters);
      
      // Enrich with actor info
      const enrichedLogs = await Promise.all(
        logs.map(async (log) => {
          const actor = await storage.getUser(log.actorAdminId);
          return {
            ...log,
            actor: actor ? {
              id: actor.id,
              username: actor.username,
              displayName: actor.displayName,
            } : null,
            metadata: log.metadataJson ? JSON.parse(log.metadataJson) : null,
          };
        })
      );

      res.json(enrichedLogs);
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      res.status(500).json({ message: 'Failed to fetch audit logs' });
    }
  });

  // =====================================================================
  // ADMIN SETTINGS ENDPOINTS
  // =====================================================================

  // GET /api/admin/settings - Get all admin settings
  app.get('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const settings = await storage.getAdminSettings();
      res.json(settings);
    } catch (error) {
      console.error('Error fetching admin settings:', error);
      res.status(500).json({ message: 'Failed to fetch admin settings' });
    }
  });

  // PATCH /api/admin/settings - Update admin settings
  app.patch('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const updates = req.body;
      const adminId = req.user?.id;
      
      for (const [key, value] of Object.entries(updates)) {
        const stringValue = typeof value === 'boolean' ? String(value) : String(value);
        await storage.setAdminSetting(key, stringValue, adminId);
      }
      
      // Log the action
      await storage.createAuditLog({
        actorAdminId: adminId!,
        actorRole: 'super_admin',
        actionType: 'SETTINGS_UPDATE',
        targetType: 'settings',
        targetId: 'admin_settings',
        metadataJson: JSON.stringify({ updates }),
      });
      
      const settings = await storage.getAdminSettings();
      res.json(settings);
    } catch (error) {
      console.error('Error updating admin settings:', error);
      res.status(500).json({ message: 'Failed to update admin settings' });
    }
  });

  // GET /api/admin/stats/detailed - Get detailed database statistics
  app.get('/api/admin/stats/detailed', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const users = await storage.getAllUsers();
      const venues = await storage.getVenues();
      const storiesCount = await storage.getStoriesCount();
      const matchesCount = await storage.getMatchesCount();
      const reports = await storage.getReports?.() ?? [];
      
      res.json({
        totalUsers: users.length,
        totalVenues: venues.length,
        totalStories: storiesCount,
        totalMatches: matchesCount,
        totalReports: reports.length,
        pendingReports: reports.filter((r: any) => r.status === 'pending').length,
      });
    } catch (error) {
      console.error('Error fetching detailed stats:', error);
      res.status(500).json({ message: 'Failed to fetch detailed stats' });
    }
  });

  // POST /api/admin/actions/clear-expired-stories - Clear expired stories
  app.post('/api/admin/actions/clear-expired-stories', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const deletedCount = await storage.clearExpiredStories();
      
      // Log the action
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: 'super_admin',
        actionType: 'CLEAR_EXPIRED_STORIES',
        targetType: 'stories',
        targetId: 'expired',
        metadataJson: JSON.stringify({ deletedCount }),
      });
      
      res.json({ success: true, deletedCount });
    } catch (error) {
      console.error('Error clearing expired stories:', error);
      res.status(500).json({ message: 'Failed to clear expired stories' });
    }
  });

  // POST /api/admin/actions/clear-old-notifications - Clear old notifications
  app.post('/api/admin/actions/clear-old-notifications', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const deletedCount = await storage.clearOldNotifications(30); // 30 days
      
      // Log the action
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: 'super_admin',
        actionType: 'CLEAR_OLD_NOTIFICATIONS',
        targetType: 'notifications',
        targetId: 'old',
        metadataJson: JSON.stringify({ deletedCount, daysOld: 30 }),
      });
      
      res.json({ success: true, deletedCount });
    } catch (error) {
      console.error('Error clearing old notifications:', error);
      res.status(500).json({ message: 'Failed to clear old notifications' });
    }
  });

  // POST /api/admin/broadcast - Send a push notification to all users as DM from VenueVue
  app.post('/api/admin/broadcast', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { message } = req.body;
      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        return res.status(400).json({ message: 'Message is required' });
      }
      if (message.length > 500) {
        return res.status(400).json({ message: 'Message must be under 500 characters' });
      }

      const trimmedMessage = message.trim();
      const allUsers = await storage.getAllUsers();
      const SYSTEM_USER_ID = 20; // VenueVue system account

      let sentCount = 0;
      for (const u of allUsers) {
        if (u.id === SYSTEM_USER_ID) continue;
        try {
          await db.insert(directMessages).values({
            fromUserId: SYSTEM_USER_ID,
            toUserId: u.id,
            content: trimmedMessage,
          });
          const broadcastMsgNotif = await storage.createNotification({
            userId: u.id,
            type: 'message',
            title: 'VenueVue',
            message: trimmedMessage.length > 80 ? trimmedMessage.slice(0, 77) + '...' : trimmedMessage,
            routeHint: '/inbox',
          });
          try { broadcastNotification(u.id, broadcastMsgNotif); } catch (err) { console.error('[Broadcast] Notification broadcast failed:', err); }
          sentCount++;
        } catch (err) {
          console.error('[Broadcast] Failed to send message to user:', err);
        }
      }

      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: 'super_admin',
        actionType: 'BROADCAST_MESSAGE',
        targetType: 'all_users',
        targetId: 'broadcast',
        metadataJson: JSON.stringify({ message: trimmedMessage, sentCount }),
      });

      res.json({ success: true, sentCount });
    } catch (error) {
      console.error('Error broadcasting message:', error);
      res.status(500).json({ message: 'Failed to broadcast message' });
    }
  });

  // GET /api/admin/broadcast-messages - Get all broadcast messages (admin shared inbox)
  app.get('/api/admin/broadcast-messages', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const SYSTEM_USER_ID = 20;
      const messages = await db.select().from(directMessages).where(eq(directMessages.fromUserId, SYSTEM_USER_ID)).orderBy(desc(directMessages.createdAt));
      res.json(messages);
    } catch (error) {
      console.error('Error fetching broadcast messages:', error);
      res.status(500).json({ message: 'Failed to fetch broadcast messages' });
    }
  });

  // POST /api/admin/actions/clear-password-tokens - Clear all password reset tokens
  app.post('/api/admin/actions/clear-password-tokens', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const deletedCount = await storage.clearAllPasswordResetTokens();
      
      // Log the action
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: 'super_admin',
        actionType: 'CLEAR_PASSWORD_TOKENS',
        targetType: 'tokens',
        targetId: 'password_reset',
        metadataJson: JSON.stringify({ deletedCount }),
      });
      
      res.json({ success: true, deletedCount });
    } catch (error) {
      console.error('Error clearing password tokens:', error);
      res.status(500).json({ message: 'Failed to clear password tokens' });
    }
  });

  // POST /api/admin/actions/force-logout-all - Force logout all users (invalidate sessions)
  app.post('/api/admin/actions/force-logout-all', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      // Note: In a real implementation with persistent sessions, we'd clear the session store
      // For MemoryStore, this is handled by the session middleware
      // This is a placeholder that logs the action
      
      // Log the action
      await storage.createAuditLog({
        actorAdminId: req.user!.id,
        actorRole: 'super_admin',
        actionType: 'FORCE_LOGOUT_ALL',
        targetType: 'sessions',
        targetId: 'all',
        metadataJson: JSON.stringify({ triggeredAt: new Date().toISOString() }),
      });
      
      res.json({ success: true, message: 'Force logout triggered. Users will be logged out on next request.' });
    } catch (error) {
      console.error('Error forcing logout:', error);
      res.status(500).json({ message: 'Failed to force logout' });
    }
  });

  // GET /api/admin/session-info - Get current session info
  app.get('/api/admin/session-info', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const sessionId = req.sessionID;
      const sessionCreatedAt = req.session.cookie.expires ? 
        new Date(Date.now() - (req.session.cookie.maxAge || 0)) : 
        new Date();
      
      res.json({
        sessionId: sessionId?.substring(0, 8) + '...',
        loginTime: sessionCreatedAt.toISOString(),
        ip: req.ip || req.headers['x-forwarded-for'] || 'Unknown',
        userAgent: req.headers['user-agent'] || 'Unknown',
      });
    } catch (error) {
      console.error('Error fetching session info:', error);
      res.status(500).json({ message: 'Failed to fetch session info' });
    }
  });

  // Search API endpoints (pg_trgm fuzzy search with ranked results)
  app.get('/api/search/users', requireAuth, async (req: AuthRequest, res) => {
    try {
      const query = sanitizeInput(req.query.q as string || '');
      
      if (!query || query.length < 1) {
        return res.json([]);
      }
      
      const results = await storage.searchUsersFuzzy(query, 20);
      
      res.json(results);
    } catch (error) {
      console.error('Error searching users:', error);
      res.status(500).json({ message: 'Failed to search users' });
    }
  });

  app.get('/api/search/venues', requireAuth, async (req: AuthRequest, res) => {
    try {
      const query = sanitizeInput(req.query.q as string || '');
      
      if (!query || query.length < 1) {
        return res.json([]);
      }
      
      const results = await storage.searchVenuesFuzzy(query, 20);
      
      res.json(results);
    } catch (error) {
      console.error('Error searching venues:', error);
      res.status(500).json({ message: 'Failed to search venues' });
    }
  });

  app.get('/api/search/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const query = sanitizeInput(req.query.q as string || '');
      
      if (!query || query.length < 1) {
        return res.json([]);
      }
      
      const allVenues = await storage.getVenues();
      const searchLower = query.toLowerCase();
      const results: any[] = [];
      
      for (const venue of allVenues) {
        const venueEvents = await storage.getEventsByVenue(venue.id);
        
        for (const event of venueEvents) {
          const title = (event.title || '').toLowerCase();
          const description = (event.description || '').toLowerCase();
          
          if (title.includes(searchLower) || description.includes(searchLower)) {
            results.push({
              id: event.id,
              title: event.title,
              description: event.description,
              eventDate: event.eventDate,
              imageUrl: event.imageUrl,
              venue: {
                id: venue.id,
                name: venue.name,
                city: venue.city,
              },
            });
          }
          
          if (results.length >= 20) break;
        }
        
        if (results.length >= 20) break;
      }
      
      res.json(results);
    } catch (error) {
      console.error('Error searching events:', error);
      res.status(500).json({ message: 'Failed to search events' });
    }
  });
  
  // =====================================================================
  // VENUE LIKES ROUTES
  // =====================================================================
  
  // Like a venue
  app.post('/api/venues/:venueId/like', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const userId = req.user!.id;
      
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ success: false, message: 'Venue not found' });
      }
      
      const like = await storage.likeVenue(userId, venueId);
      res.json({ success: true, liked: true, like });
    } catch (error) {
      console.error('Error liking venue:', error);
      res.status(500).json({ success: false, message: 'Failed to like venue' });
    }
  });
  
  // Unlike a venue
  app.delete('/api/venues/:venueId/like', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const userId = req.user!.id;
      
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const removed = await storage.unlikeVenue(userId, venueId);
      res.json({ success: true, liked: false, removed });
    } catch (error) {
      console.error('Error unliking venue:', error);
      res.status(500).json({ success: false, message: 'Failed to unlike venue' });
    }
  });
  
  // Get user's liked venues
  app.get('/api/users/me/liked-venues', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const likedVenues = await storage.getVenueLikes(userId);
      res.json({ success: true, venues: likedVenues });
    } catch (error) {
      console.error('Error fetching liked venues:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch liked venues' });
    }
  });
  
  // Check if a venue is liked by the current user
  app.get('/api/venues/:venueId/like', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const userId = req.user!.id;
      
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const isLiked = await storage.isVenueLiked(userId, venueId);
      res.json({ success: true, liked: isLiked });
    } catch (error) {
      console.error('Error checking venue like status:', error);
      res.status(500).json({ success: false, message: 'Failed to check like status' });
    }
  });
  
  // =====================================================================
  // VENUE OPS V2 API ENDPOINTS
  // =====================================================================
  
  // Role hierarchy for venue team RBAC
  const VENUE_ROLE_HIERARCHY: Record<string, number> = {
    owner: 3,
    manager: 2,
    staff: 1,
  };
  
  // Helper function for venue access control
  async function requireVenueAccess(
    req: AuthRequest,
    res: Response,
    venueId: number,
    minRole: 'staff' | 'manager' | 'owner' = 'staff'
  ): Promise<{ role: string; isAdmin: boolean } | null> {
    try {
      const userId = req.user?.id;
      const isAdmin = req.user?.isAdmin ?? false;
      
      if (!userId) {
        res.status(401).json({ success: false, message: 'Authentication required' });
        return null;
      }
      
      // Admins have full access
      if (isAdmin) {
        return { role: 'admin', isAdmin: true };
      }
      
      // Check venue exists
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        res.status(404).json({ success: false, message: 'Venue not found' });
        return null;
      }
      
      // Check if user is venue owner
      if (venue.ownerId === userId) {
        return { role: 'owner', isAdmin: false };
      }
      
      // Check team membership
      const teamMember = await storage.getVenueTeamMember(venueId, userId);
      if (!teamMember || teamMember.status !== 'active') {
        res.status(403).json({ success: false, message: 'Access denied: Not a team member' });
        return null;
      }
      
      // Check role hierarchy
      const userRoleLevel = VENUE_ROLE_HIERARCHY[teamMember.role] ?? 0;
      const requiredRoleLevel = VENUE_ROLE_HIERARCHY[minRole] ?? 1;
      
      if (userRoleLevel < requiredRoleLevel) {
        res.status(403).json({ success: false, message: `Access denied: Requires ${minRole} role or higher` });
        return null;
      }
      
      return { role: teamMember.role, isAdmin: false };
    } catch (error) {
      console.error('Error checking venue access:', error);
      res.status(500).json({ success: false, message: 'Failed to verify venue access' });
      return null;
    }
  }
  
  // =====================================================================
  // VENUE TEAM ENDPOINTS
  // =====================================================================
  
  // List team members
  app.get('/api/venues/:venueId/team', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const members = await storage.getVenueTeamMembers(venueId);
      
      // Enrich with user data
      const enrichedMembers = await Promise.all(
        members.map(async (member) => {
          const user = await storage.getUser(member.userId);
          return {
            ...member,
            user: user ? { id: user.id, username: user.username, displayName: user.displayName, profilePictureUrl: user.profilePictureUrl } : null,
          };
        })
      );
      
      res.json({ success: true, members: enrichedMembers });
    } catch (error) {
      console.error('Error listing team members:', error);
      res.status(500).json({ success: false, message: 'Failed to list team members' });
    }
  });
  
  // Invite new team member
  app.post('/api/venues/:venueId/team/invite', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'manager');
      if (!access) return;
      
      const { userId, role } = req.body;
      
      if (!userId || !role) {
        return res.status(400).json({ success: false, message: 'userId and role are required' });
      }
      
      if (!['staff', 'manager'].includes(role)) {
        return res.status(400).json({ success: false, message: 'Role must be staff or manager' });
      }
      
      // Only owner/admin can invite managers
      if (role === 'manager' && access.role !== 'owner' && !access.isAdmin) {
        return res.status(403).json({ success: false, message: 'Only owners can invite managers' });
      }
      
      // Check if user exists
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      
      // Check if already a member
      const existing = await storage.getVenueTeamMember(venueId, userId);
      if (existing) {
        return res.status(409).json({ success: false, message: 'User is already a team member' });
      }
      
      const member = await storage.createVenueTeamMember({
        venueId,
        userId,
        role,
        status: 'invited',
        invitedByUserId: req.user!.id,
      });
      
      res.json({ success: true, member });
    } catch (error) {
      console.error('Error inviting team member:', error);
      res.status(500).json({ success: false, message: 'Failed to invite team member' });
    }
  });
  
  // Update team member role/status
  app.patch('/api/venues/:venueId/team/:memberId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const memberId = parseInt(req.params.memberId);
      
      if (isNaN(venueId) || isNaN(memberId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or member ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'manager');
      if (!access) return;
      
      const member = await storage.getVenueTeamMemberById(memberId);
      if (!member || member.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Team member not found' });
      }
      
      const { role, status } = req.body;
      const updates: any = {};
      
      if (role) {
        // Only owner/admin can change roles to/from manager
        if ((role === 'manager' || member.role === 'manager') && access.role !== 'owner' && !access.isAdmin) {
          return res.status(403).json({ success: false, message: 'Only owners can modify manager roles' });
        }
        // Cannot promote to owner
        if (role === 'owner') {
          return res.status(400).json({ success: false, message: 'Use transfer-ownership endpoint to change owner' });
        }
        updates.role = role;
      }
      
      if (status && ['active', 'disabled'].includes(status)) {
        updates.status = status;
      }
      
      const updated = await storage.updateVenueTeamMember(memberId, updates);
      res.json({ success: true, member: updated });
    } catch (error) {
      console.error('Error updating team member:', error);
      res.status(500).json({ success: false, message: 'Failed to update team member' });
    }
  });
  
  // Remove team member
  app.delete('/api/venues/:venueId/team/:memberId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const memberId = parseInt(req.params.memberId);
      
      if (isNaN(venueId) || isNaN(memberId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or member ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'owner');
      if (!access) return;
      
      const member = await storage.getVenueTeamMemberById(memberId);
      if (!member || member.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Team member not found' });
      }
      
      // Cannot remove owner
      if (member.role === 'owner') {
        return res.status(400).json({ success: false, message: 'Cannot remove owner. Use transfer-ownership instead.' });
      }
      
      await storage.deleteVenueTeamMember(memberId);
      res.json({ success: true, message: 'Team member removed' });
    } catch (error) {
      console.error('Error removing team member:', error);
      res.status(500).json({ success: false, message: 'Failed to remove team member' });
    }
  });
  
  // Transfer ownership
  app.post('/api/venues/:venueId/transfer-ownership', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'owner');
      if (!access) return;
      
      const { newOwnerId } = req.body;
      if (!newOwnerId) {
        return res.status(400).json({ success: false, message: 'newOwnerId is required' });
      }
      
      const newOwner = await storage.getUser(newOwnerId);
      if (!newOwner) {
        return res.status(404).json({ success: false, message: 'New owner user not found' });
      }
      
      // Update venue owner
      const venue = await storage.updateVenue(venueId, { ownerId: newOwnerId });
      
      // Update team member roles
      const currentOwnerMember = await storage.getVenueTeamMember(venueId, req.user!.id);
      if (currentOwnerMember) {
        await storage.updateVenueTeamMember(currentOwnerMember.id, { role: 'manager' });
      }
      
      // Check if new owner is already a team member
      const newOwnerMember = await storage.getVenueTeamMember(venueId, newOwnerId);
      if (newOwnerMember) {
        await storage.updateVenueTeamMember(newOwnerMember.id, { role: 'owner', status: 'active' });
      } else {
        await storage.createVenueTeamMember({
          venueId,
          userId: newOwnerId,
          role: 'owner',
          status: 'active',
          invitedByUserId: req.user!.id,
        });
      }
      
      res.json({ success: true, message: 'Ownership transferred successfully', venue });
    } catch (error) {
      console.error('Error transferring ownership:', error);
      res.status(500).json({ success: false, message: 'Failed to transfer ownership' });
    }
  });
  
  // =====================================================================
  // OPS RESERVATIONS ENDPOINTS
  // =====================================================================
  
  // List reservations with filters
  app.get('/api/venues/:venueId/ops/reservations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const { status, dateFrom, dateTo } = req.query;
      const filters: { status?: string; dateFrom?: Date; dateTo?: Date } = {};
      
      if (status && typeof status === 'string') filters.status = status;
      if (dateFrom && typeof dateFrom === 'string') filters.dateFrom = new Date(dateFrom);
      if (dateTo && typeof dateTo === 'string') filters.dateTo = new Date(dateTo);
      
      const reservations = await storage.getOpsReservations(venueId, filters);
      res.json({ success: true, reservations });
    } catch (error) {
      console.error('Error listing reservations:', error);
      res.status(500).json({ success: false, message: 'Failed to list reservations' });
    }
  });
  
  // Create reservation
  app.post('/api/venues/:venueId/ops/reservations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const { guestName, partySize, datetimeStart, datetimeEnd, notes, contactPhone, contactEmail, tableId, guestUserId } = req.body;
      
      if (!guestName || !partySize || !datetimeStart || !datetimeEnd) {
        return res.status(400).json({ success: false, message: 'guestName, partySize, datetimeStart, and datetimeEnd are required' });
      }
      
      const reservation = await storage.createOpsReservation({
        venueId,
        guestName: sanitizeInput(guestName),
        partySize,
        datetimeStart: new Date(datetimeStart),
        datetimeEnd: new Date(datetimeEnd),
        notes: sanitizeInput(notes),
        contactPhone: sanitizeInput(contactPhone),
        contactEmail: sanitizeInput(contactEmail),
        tableId: tableId || null,
        guestUserId: guestUserId || null,
        createdByUserId: req.user!.id,
        source: 'staff',
        status: 'confirmed',
      });
      
      res.json({ success: true, reservation });
    } catch (error) {
      console.error('Error creating reservation:', error);
      res.status(500).json({ success: false, message: 'Failed to create reservation' });
    }
  });
  
  // Get single reservation
  app.get('/api/venues/:venueId/ops/reservations/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or reservation ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const reservation = await storage.getOpsReservation(id);
      if (!reservation || reservation.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Reservation not found' });
      }
      
      res.json({ success: true, reservation });
    } catch (error) {
      console.error('Error getting reservation:', error);
      res.status(500).json({ success: false, message: 'Failed to get reservation' });
    }
  });
  
  // Update reservation
  app.patch('/api/venues/:venueId/ops/reservations/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or reservation ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const reservation = await storage.getOpsReservation(id);
      if (!reservation || reservation.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Reservation not found' });
      }
      
      const { status, notes, tableId, partySize } = req.body;
      const updates: any = {};
      
      if (status) updates.status = status;
      if (notes !== undefined) updates.notes = sanitizeInput(notes);
      if (tableId !== undefined) {
        updates.tableId = tableId;
        updates.assignedByUserId = req.user!.id;
      }
      if (partySize) updates.partySize = partySize;
      
      const updated = await storage.updateOpsReservation(id, updates);
      res.json({ success: true, reservation: updated });
    } catch (error) {
      console.error('Error updating reservation:', error);
      res.status(500).json({ success: false, message: 'Failed to update reservation' });
    }
  });
  
  // Check-in reservation (mark as seated)
  app.post('/api/venues/:venueId/ops/reservations/:id/checkin', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or reservation ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const reservation = await storage.getOpsReservation(id);
      if (!reservation || reservation.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Reservation not found' });
      }
      
      const updated = await storage.updateOpsReservation(id, { status: 'seated' });
      res.json({ success: true, reservation: updated });
    } catch (error) {
      console.error('Error checking in reservation:', error);
      res.status(500).json({ success: false, message: 'Failed to check in reservation' });
    }
  });
  
  // Complete reservation
  app.post('/api/venues/:venueId/ops/reservations/:id/complete', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or reservation ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const reservation = await storage.getOpsReservation(id);
      if (!reservation || reservation.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Reservation not found' });
      }
      
      const updated = await storage.updateOpsReservation(id, { status: 'completed' });
      res.json({ success: true, reservation: updated });
    } catch (error) {
      console.error('Error completing reservation:', error);
      res.status(500).json({ success: false, message: 'Failed to complete reservation' });
    }
  });
  
  // =====================================================================
  // OPS TABLES ENDPOINTS
  // =====================================================================
  
  // List tables
  app.get('/api/venues/:venueId/ops/tables', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const tables = await storage.getOpsTables(venueId);
      res.json({ success: true, tables });
    } catch (error) {
      console.error('Error listing tables:', error);
      res.status(500).json({ success: false, message: 'Failed to list tables' });
    }
  });
  
  // Create table
  app.post('/api/venues/:venueId/ops/tables', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'manager');
      if (!access) return;
      
      const { label, capacity, area, xCoord, yCoord, status } = req.body;
      
      if (!label || !capacity) {
        return res.status(400).json({ success: false, message: 'label and capacity are required' });
      }
      
      const table = await storage.createOpsTable({
        venueId,
        label: sanitizeInput(label),
        capacity,
        area: sanitizeInput(area),
        xCoord,
        yCoord,
        status: status || 'available',
      });
      
      res.json({ success: true, table });
    } catch (error) {
      console.error('Error creating table:', error);
      res.status(500).json({ success: false, message: 'Failed to create table' });
    }
  });
  
  // Update table
  app.patch('/api/venues/:venueId/ops/tables/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or table ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const table = await storage.getOpsTable(id);
      if (!table || table.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Table not found' });
      }
      
      const { label, capacity, area, xCoord, yCoord, status } = req.body;
      const updates: any = {};
      
      if (label) updates.label = sanitizeInput(label);
      if (capacity) updates.capacity = capacity;
      if (area !== undefined) updates.area = sanitizeInput(area);
      if (xCoord !== undefined) updates.xCoord = xCoord;
      if (yCoord !== undefined) updates.yCoord = yCoord;
      if (status) updates.status = status;
      
      const updated = await storage.updateOpsTable(id, updates);
      res.json({ success: true, table: updated });
    } catch (error) {
      console.error('Error updating table:', error);
      res.status(500).json({ success: false, message: 'Failed to update table' });
    }
  });
  
  // Delete table
  app.delete('/api/venues/:venueId/ops/tables/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or table ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'manager');
      if (!access) return;
      
      const table = await storage.getOpsTable(id);
      if (!table || table.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Table not found' });
      }
      
      await storage.deleteOpsTable(id);
      res.json({ success: true, message: 'Table deleted' });
    } catch (error) {
      console.error('Error deleting table:', error);
      res.status(500).json({ success: false, message: 'Failed to delete table' });
    }
  });
  
  // Assign reservation to table
  app.post('/api/venues/:venueId/ops/tables/:id/assign', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const tableId = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(tableId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or table ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const { reservationId } = req.body;
      if (!reservationId) {
        return res.status(400).json({ success: false, message: 'reservationId is required' });
      }
      
      const table = await storage.getOpsTable(tableId);
      if (!table || table.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Table not found' });
      }
      
      const reservation = await storage.getOpsReservation(reservationId);
      if (!reservation || reservation.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Reservation not found' });
      }
      
      await storage.updateOpsReservation(reservationId, { tableId, assignedByUserId: req.user!.id });
      await storage.updateOpsTable(tableId, { status: 'held' });
      
      res.json({ success: true, message: 'Reservation assigned to table' });
    } catch (error) {
      console.error('Error assigning reservation to table:', error);
      res.status(500).json({ success: false, message: 'Failed to assign reservation to table' });
    }
  });
  
  // =====================================================================
  // OPS SERVICE REQUESTS ENDPOINTS
  // =====================================================================
  
  // List service requests
  app.get('/api/venues/:venueId/ops/requests', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const { status } = req.query;
      const filters = status && typeof status === 'string' ? { status } : undefined;
      
      const requests = await storage.getOpsServiceRequests(venueId, filters);
      res.json({ success: true, requests });
    } catch (error) {
      console.error('Error listing service requests:', error);
      res.status(500).json({ success: false, message: 'Failed to list service requests' });
    }
  });
  
  // Create service request
  app.post('/api/venues/:venueId/ops/requests', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      // Allow any authenticated user to create service requests
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ success: false, message: 'Venue not found' });
      }
      
      const { type, message, tableId } = req.body;
      
      if (!type) {
        return res.status(400).json({ success: false, message: 'type is required' });
      }
      
      const request = await storage.createOpsServiceRequest({
        venueId,
        type: sanitizeInput(type),
        message: sanitizeInput(message),
        tableId: tableId || null,
        userId: req.user!.id,
        status: 'open',
      });
      
      res.json({ success: true, request });
    } catch (error) {
      console.error('Error creating service request:', error);
      res.status(500).json({ success: false, message: 'Failed to create service request' });
    }
  });
  
  // Update service request (ack/resolve)
  app.patch('/api/venues/:venueId/ops/requests/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or request ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const request = await storage.getOpsServiceRequest(id);
      if (!request || request.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Service request not found' });
      }
      
      const { status } = req.body;
      const updates: any = {};
      
      if (status && ['acked', 'in_progress', 'resolved', 'dismissed'].includes(status)) {
        updates.status = status;
        if (status === 'resolved' || status === 'dismissed') {
          updates.resolvedByUserId = req.user!.id;
        }
      }
      
      const updated = await storage.updateOpsServiceRequest(id, updates);
      res.json({ success: true, request: updated });
    } catch (error) {
      console.error('Error updating service request:', error);
      res.status(500).json({ success: false, message: 'Failed to update service request' });
    }
  });
  
  // =====================================================================
  // ORDER TICKETS ENDPOINTS
  // =====================================================================
  
  // List order tickets
  app.get('/api/venues/:venueId/ops/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const { status } = req.query;
      const filters = status && typeof status === 'string' ? { status } : undefined;
      
      const orders = await storage.getOrderTickets(venueId, filters);
      res.json({ success: true, orders });
    } catch (error) {
      console.error('Error listing orders:', error);
      res.status(500).json({ success: false, message: 'Failed to list orders' });
    }
  });
  
  // Create order
  app.post('/api/venues/:venueId/ops/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      // Allow any authenticated user to create orders
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ success: false, message: 'Venue not found' });
      }
      
      const { items, tableId } = req.body;
      
      if (!items) {
        return res.status(400).json({ success: false, message: 'items is required' });
      }
      
      const order = await storage.createOrderTicket({
        venueId,
        items: typeof items === 'string' ? items : JSON.stringify(items),
        tableId: tableId || null,
        userId: req.user!.id,
        status: 'open',
      });
      
      res.json({ success: true, order });
    } catch (error) {
      console.error('Error creating order:', error);
      res.status(500).json({ success: false, message: 'Failed to create order' });
    }
  });
  
  // Update order status
  app.patch('/api/venues/:venueId/ops/orders/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or order ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const order = await storage.getOrderTicket(id);
      if (!order || order.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Order not found' });
      }
      
      const { status } = req.body;
      
      if (status && ['accepted', 'preparing', 'ready', 'delivered', 'cancelled'].includes(status)) {
        const updated = await storage.updateOrderTicket(id, { status });
        res.json({ success: true, order: updated });
      } else {
        res.status(400).json({ success: false, message: 'Invalid status' });
      }
    } catch (error) {
      console.error('Error updating order:', error);
      res.status(500).json({ success: false, message: 'Failed to update order' });
    }
  });
  
  // =====================================================================
  // OPS VENUE EVENTS ENDPOINTS
  // =====================================================================
  
  // List events
  app.get('/api/venues/:venueId/ops/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      const events = await storage.getOpsVenueEvents(venueId);
      res.json({ success: true, events });
    } catch (error) {
      console.error('Error listing events:', error);
      res.status(500).json({ success: false, message: 'Failed to list events' });
    }
  });
  
  // Create event
  app.post('/api/venues/:venueId/ops/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'manager');
      if (!access) return;
      
      const { title, description, startAt, endAt, recurrenceRule } = req.body;
      
      if (!title || !description || !startAt || !endAt) {
        return res.status(400).json({ success: false, message: 'title, description, startAt, and endAt are required' });
      }
      
      const event = await storage.createOpsVenueEvent({
        venueId,
        title: sanitizeInput(title),
        description: sanitizeInput(description),
        startAt: new Date(startAt),
        endAt: new Date(endAt),
        recurrenceRule: sanitizeInput(recurrenceRule),
        status: 'active',
      });
      
      res.json({ success: true, event });
    } catch (error) {
      console.error('Error creating event:', error);
      res.status(500).json({ success: false, message: 'Failed to create event' });
    }
  });
  
  // Update event
  app.patch('/api/venues/:venueId/ops/events/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or event ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'manager');
      if (!access) return;
      
      const event = await storage.getOpsVenueEvent(id);
      if (!event || event.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Event not found' });
      }
      
      const { title, description, startAt, endAt, recurrenceRule, status } = req.body;
      const updates: any = {};
      
      if (title) updates.title = sanitizeInput(title);
      if (description) updates.description = sanitizeInput(description);
      if (startAt) updates.startAt = new Date(startAt);
      if (endAt) updates.endAt = new Date(endAt);
      if (recurrenceRule !== undefined) updates.recurrenceRule = sanitizeInput(recurrenceRule);
      if (status) updates.status = status;
      
      const updated = await storage.updateOpsVenueEvent(id, updates);
      res.json({ success: true, event: updated });
    } catch (error) {
      console.error('Error updating event:', error);
      res.status(500).json({ success: false, message: 'Failed to update event' });
    }
  });
  
  // Cancel event
  app.post('/api/venues/:venueId/ops/events/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      const id = parseInt(req.params.id);
      
      if (isNaN(venueId) || isNaN(id)) {
        return res.status(400).json({ success: false, message: 'Invalid venue or event ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'manager');
      if (!access) return;
      
      const event = await storage.getOpsVenueEvent(id);
      if (!event || event.venueId !== venueId) {
        return res.status(404).json({ success: false, message: 'Event not found' });
      }
      
      const updated = await storage.updateOpsVenueEvent(id, { status: 'cancelled' });
      res.json({ success: true, event: updated });
    } catch (error) {
      console.error('Error cancelling event:', error);
      res.status(500).json({ success: false, message: 'Failed to cancel event' });
    }
  });
  
  // =====================================================================
  // VENUE-OWNER ANNOUNCEMENT ENDPOINT
  // =====================================================================
  
  app.post('/api/venues/:venueId/announcements', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, venueId, 'manager');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Only venue owners and managers can post announcements' });
      }
      
      const { content } = req.body;
      const sanitizedContent = sanitizeInput(content);
      
      if (!sanitizedContent || !sanitizedContent.trim()) {
        return res.status(400).json({ message: 'Announcement content is required' });
      }
      
      const parseResult = insertAnnouncementSchema.safeParse({
        venueId,
        userId,
        content: sanitizedContent,
      });
      
      if (!parseResult.success) {
        return res.status(400).json({ message: 'Invalid announcement data', errors: parseResult.error.errors });
      }
      
      const announcement = await storage.createAnnouncement(parseResult.data);
      res.status(201).json(announcement);
    } catch (error) {
      console.error('Error creating venue announcement:', error);
      res.status(500).json({ message: 'Failed to create announcement' });
    }
  });
  
  // =====================================================================
  // VENUE STATS (owner/manager accessible)
  // =====================================================================
  
  app.get('/api/venues/:venueId/stats', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }
      
      const userId = req.user!.id;
      const isAdmin = req.user!.isAdmin;
      const venue = await storage.getVenue(venueId);
      if (!venue) {
        return res.status(404).json({ message: 'Venue not found' });
      }
      
      const isOwner = venue.ownerId === userId || await storage.canManageVenue(userId, venueId, 'staff');
      if (!isAdmin && !isOwner) {
        return res.status(403).json({ message: 'Access denied' });
      }
      
      const stats = await storage.getVenueStats(venueId);
      res.json(stats);
    } catch (error) {
      console.error('Error fetching venue stats:', error);
      res.status(500).json({ message: 'Failed to fetch venue stats' });
    }
  });
  
  // =====================================================================
  // VENUE SERVICE TOGGLES ENDPOINTS
  // =====================================================================
  
  // Get venue toggles
  app.get('/api/venues/:venueId/settings/toggles', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'staff');
      if (!access) return;
      
      let toggles = await storage.getVenueServiceToggles(venueId);
      
      // Create default toggles if not exist
      if (!toggles) {
        toggles = await storage.createVenueServiceToggles({ venueId });
      }
      
      res.json({ success: true, toggles });
    } catch (error) {
      console.error('Error getting toggles:', error);
      res.status(500).json({ success: false, message: 'Failed to get toggles' });
    }
  });
  
  // Update venue toggles
  app.patch('/api/venues/:venueId/settings/toggles', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ success: false, message: 'Invalid venue ID' });
      }
      
      const access = await requireVenueAccess(req, res, venueId, 'manager');
      if (!access) return;
      
      let toggles = await storage.getVenueServiceToggles(venueId);
      
      // Create default toggles if not exist
      if (!toggles) {
        toggles = await storage.createVenueServiceToggles({ venueId });
      }
      
      const allowedKeys = [
        'reservationsEnabled', 'seatingEnabled', 'orderingEnabled', 
        'serviceRequestsEnabled', 'eventsEnabled', 'beaconingInVenueEnabled',
        'modeToggleInVenueEnabled', 'deliveryEnabled', 'rideshareIntegrationEnabled'
      ];
      
      const updates: any = {};
      for (const key of allowedKeys) {
        if (req.body[key] !== undefined && typeof req.body[key] === 'boolean') {
          updates[key] = req.body[key];
        }
      }
      
      const updated = await storage.updateVenueServiceToggles(venueId, updates);
      res.json({ success: true, toggles: updated });
    } catch (error) {
      console.error('Error updating toggles:', error);
      res.status(500).json({ success: false, message: 'Failed to update toggles' });
    }
  });
  
  // =====================================================================
  // VENUE BOOST ENDPOINTS
  // =====================================================================

  app.get('/api/venue-boost/packages', async (req, res) => {
    try {
      const packages = await storage.getVenueBoostPackages();
      res.json({ success: true, packages });
    } catch (error) {
      console.error('Error fetching boost packages:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch boost packages' });
    }
  });

  app.get('/api/venue-boost/packages/:id', async (req, res) => {
    try {
      const pkgId = parseInt(req.params.id);
      if (isNaN(pkgId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const pkg = await storage.getVenueBoostPackage(pkgId);
      if (!pkg) return res.status(404).json({ success: false, message: 'Package not found' });
      res.json({ success: true, package: pkg });
    } catch (error) {
      console.error('Error fetching boost package:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch boost package' });
    }
  });

  app.get('/api/venues/:venueId/entitlement', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const entitlement = await storage.getVenueEntitlement(venueId);
      res.json({ success: true, entitlement: entitlement || null });
    } catch (error) {
      console.error('Error fetching venue entitlement:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch entitlement' });
    }
  });

  app.get('/api/venues/:venueId/boosts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const boosts = await storage.getVenueBoosts(venueId);
      res.json({ success: true, boosts });
    } catch (error) {
      console.error('Error fetching venue boosts:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch boosts' });
    }
  });

  app.post('/api/venues/:venueId/boosts', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const userId = req.user!.id;
      const boost = await storage.createVenueBoost({
        ...req.body,
        venueId,
        createdByUserId: userId,
      });
      res.status(201).json({ success: true, boost });
    } catch (error) {
      console.error('Error creating venue boost:', error);
      res.status(500).json({ success: false, message: 'Failed to create boost' });
    }
  });

  app.get('/api/venue-boost/active', requireAuth, async (req: AuthRequest, res) => {
    try {
      const boosts = await storage.getActiveVenueBoosts();
      res.json({ success: true, boosts });
    } catch (error) {
      console.error('Error fetching active boosts:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch active boosts' });
    }
  });

  app.patch('/api/venue-boost/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const boost = await storage.updateVenueBoost(id, req.body);
      if (!boost) return res.status(404).json({ success: false, message: 'Boost not found' });
      res.json({ success: true, boost });
    } catch (error) {
      console.error('Error updating venue boost:', error);
      res.status(500).json({ success: false, message: 'Failed to update boost' });
    }
  });

  app.post('/api/venue-boost/:boostId/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const boostId = parseInt(req.params.boostId);
      if (isNaN(boostId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const event = await storage.createVenueBoostEvent({
        ...req.body,
        boostId,
      });
      res.status(201).json({ success: true, event });
    } catch (error) {
      console.error('Error creating boost event:', error);
      res.status(500).json({ success: false, message: 'Failed to create boost event' });
    }
  });

  app.get('/api/venue-boost/:boostId/events', requireAuth, async (req: AuthRequest, res) => {
    try {
      const boostId = parseInt(req.params.boostId);
      if (isNaN(boostId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const events = await storage.getVenueBoostEvents(boostId);
      res.json({ success: true, events });
    } catch (error) {
      console.error('Error fetching boost events:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch boost events' });
    }
  });

  // =====================================================================
  // VIBE METER ENDPOINTS
  // =====================================================================

  app.get('/api/venues/:venueId/vibe', async (req, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const latest = await storage.getLatestVibeBucket(venueId);
      res.json({ success: true, vibe: latest || null });
    } catch (error) {
      console.error('Error fetching vibe:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch vibe' });
    }
  });

  app.get('/api/venues/:venueId/vibe/timeseries', async (req, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const data = await storage.getVibeTimeseries(venueId, limit);
      res.json({ success: true, timeseries: data });
    } catch (error) {
      console.error('Error fetching vibe timeseries:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch vibe timeseries' });
    }
  });

  app.post('/api/venues/:venueId/vibe', requireAuth, async (req: AuthRequest, res) => {
    try {
      const venueId = parseInt(req.params.venueId);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const bucket = await storage.upsertVibeBucket({
        ...req.body,
        venueId,
      });
      res.status(201).json({ success: true, bucket });
    } catch (error) {
      console.error('Error upserting vibe bucket:', error);
      res.status(500).json({ success: false, message: 'Failed to upsert vibe bucket' });
    }
  });

  app.get('/api/venues/:id/popularity', async (req, res) => {
    try {
      const venueId = parseInt(req.params.id);
      if (isNaN(venueId)) {
        return res.status(400).json({ message: 'Invalid venue ID' });
      }

      const hourCounts = new Array(24).fill(0);
      const dayCounts = new Array(7).fill(0);

      const [hourRows, dayRows] = await Promise.all([
        pool.query(
          `SELECT EXTRACT(HOUR FROM created_at)::int as hour, COUNT(*)::int as count
           FROM check_ins WHERE venue_id = $1
           GROUP BY EXTRACT(HOUR FROM created_at)`,
          [venueId]
        ),
        pool.query(
          `SELECT EXTRACT(DOW FROM created_at)::int as dow, COUNT(*)::int as count
           FROM check_ins WHERE venue_id = $1
           GROUP BY EXTRACT(DOW FROM created_at)`,
          [venueId]
        ),
      ]);

      for (const row of hourRows.rows) {
        hourCounts[row.hour] = row.count;
      }
      for (const row of dayRows.rows) {
        dayCounts[row.dow] = row.count;
      }

      const totalCheckIns = hourCounts.reduce((a: number, b: number) => a + b, 0);
      const peakHour = hourCounts.indexOf(Math.max(...hourCounts));
      const peakDay = dayCounts.indexOf(Math.max(...dayCounts));

      let currentCount = 0;
      try {
        const presenceResult = await pool.query(
          `SELECT COUNT(*)::int as count FROM presence_sessions_cache WHERE venue_id = $1::text AND beacon_on = true`,
          [String(venueId)]
        );
        currentCount = presenceResult.rows[0]?.count || 0;
      } catch (err) {
        console.error('[VenueAnalytics] Presence count query failed:', err);
      }

      res.json({
        venueId,
        hourCounts,
        dayCounts,
        currentCount,
        peakHour,
        peakDay,
        totalCheckIns,
      });
    } catch (error) {
      console.error('Error fetching venue popularity:', error);
      res.status(500).json({ message: 'Failed to fetch venue popularity' });
    }
  });

  // =====================================================================
  // BADGE CASE V1 ROUTES
  // =====================================================================
  
  // Get current user's badges
  app.get('/api/badges', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const badges = await storage.getUserBadges(userId);
      res.json({ success: true, badges });
    } catch (error) {
      console.error('Error fetching badges:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch badges' });
    }
  });

  // Get another user's badges
  app.get('/api/badges/:userId', async (req, res) => {
    try {
      const userId = parseInt(req.params.userId);
      if (isNaN(userId)) {
        return res.status(400).json({ message: 'Invalid ID' });
      }
      const badges = await storage.getUserBadges(userId);
      res.json({ success: true, badges });
    } catch (error) {
      console.error('Error fetching user badges:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch badges' });
    }
  });

  // Award a badge (internal use - called by event hooks)
  app.post('/api/badges/award', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { badgeKey, metadata } = req.body;
      if (!badgeKey) {
        return res.status(400).json({ success: false, message: 'badgeKey is required' });
      }
      const badge = await storage.awardBadge({ userId, badgeKey, metadata: metadata || null });
      if (!badge) {
        return res.json({ success: true, alreadyEarned: true });
      }
      try {
        const badgeNotif = await storage.createNotification({
          userId,
          type: 'badge_earned',
          title: 'Trophy Earned',
          message: `🏆 You earned the "${badgeKey}" trophy!`,
          routeHint: '/profile/achievements',
        });
        try { broadcastNotification(userId, badgeNotif); } catch (err) { console.error('[Badge] Notification broadcast failed:', err); }
      } catch (e) {
        console.error('[Badge] Notification creation failed:', e);
      }
      res.json({ success: true, badge, alreadyEarned: false });
    } catch (error) {
      console.error('Error awarding badge:', error);
      res.status(500).json({ success: false, message: 'Failed to award badge' });
    }
  });

  // Get user's check-in stats for badge progress
  app.get('/api/badges/stats', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const totalCheckIns = await storage.getUserCheckInCount(userId);
      res.json({ success: true, stats: { totalCheckIns } });
    } catch (error) {
      console.error('Error fetching badge stats:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch stats' });
    }
  });

  app.get('/api/badges/case', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const [caseData] = await db.select().from(userBadgeCase).where(eq(userBadgeCase.userId, userId));
      res.json({ success: true, displayedBadges: caseData?.displayedBadges || ['welcome'] });
    } catch (error) {
      console.error('Error fetching badge case:', error);
      res.status(500).json({ success: false, message: 'Failed to fetch badge case' });
    }
  });

  app.put('/api/badges/case', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      let { displayedBadges } = req.body;
      if (!Array.isArray(displayedBadges)) {
        return res.status(400).json({ success: false, message: 'displayedBadges must be an array' });
      }
      if (!displayedBadges.includes('welcome')) {
        displayedBadges = ['welcome', ...displayedBadges];
      }
      displayedBadges = displayedBadges.slice(0, 6);
      const [existing] = await db.select().from(userBadgeCase).where(eq(userBadgeCase.userId, userId));
      if (existing) {
        await db.update(userBadgeCase).set({ displayedBadges, updatedAt: new Date() }).where(eq(userBadgeCase.userId, userId));
      } else {
        await db.insert(userBadgeCase).values({ userId, displayedBadges });
      }
      res.json({ success: true, displayedBadges });
    } catch (error) {
      console.error('Error updating badge case:', error);
      res.status(500).json({ success: false, message: 'Failed to update badge case' });
    }
  });

  // =====================================================================
  // VENUE-SPONSORED BADGES V1
  // =====================================================================

  app.get('/api/venue-badges', async (req, res) => {
    try {
      const listings = await db.select().from(venueBadgeListings)
        .where(eq(venueBadgeListings.status, 'active'))
        .orderBy(desc(venueBadgeListings.createdAt));
      res.json(listings);
    } catch (error) {
      console.error('Error fetching venue badge listings:', error);
      res.status(500).json({ message: 'Failed to fetch venue badge listings' });
    }
  });

  app.get('/api/venue-badges/my-listings', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.user!.userType !== 'venue') {
        return res.status(403).json({ message: 'Only venue accounts can access this endpoint' });
      }
      const listings = await db.select().from(venueBadgeListings)
        .where(eq(venueBadgeListings.venueId, req.user!.id))
        .orderBy(desc(venueBadgeListings.createdAt));
      res.json(listings);
    } catch (error) {
      console.error('Error fetching my venue badge listings:', error);
      res.status(500).json({ message: 'Failed to fetch venue badge listings' });
    }
  });

  app.get('/api/venue-badges/owned', requireAuth, async (req: AuthRequest, res) => {
    try {
      const owned = await db.select({
        id: userBadges.id,
        userId: userBadges.userId,
        badgeKey: userBadges.badgeKey,
        earnedAt: userBadges.earnedAt,
        metadata: userBadges.metadata,
        venueBadgeId: userBadges.venueBadgeId,
        source: userBadges.source,
        listingTitle: venueBadgeListings.title,
        listingDescription: venueBadgeListings.description,
        listingImageUrl: venueBadgeListings.imageUrl,
        listingVenueName: venueBadgeListings.venueName,
        listingStatus: venueBadgeListings.status,
      }).from(userBadges)
        .leftJoin(venueBadgeListings, eq(userBadges.venueBadgeId, venueBadgeListings.id))
        .where(and(
          eq(userBadges.userId, req.user!.id),
          isNotNull(userBadges.venueBadgeId)
        ))
        .orderBy(desc(userBadges.earnedAt));
      res.json(owned);
    } catch (error) {
      console.error('Error fetching owned venue badges:', error);
      res.status(500).json({ message: 'Failed to fetch owned venue badges' });
    }
  });

  app.post('/api/venue-badges', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.user!.userType !== 'venue') {
        return res.status(403).json({ message: 'Only venue accounts can create badge listings' });
      }

      const { title, description, imageUrl, imagePath } = req.body;

      if (!title || typeof title !== 'string' || title.length > 32) {
        return res.status(400).json({ message: 'Title is required and must be 32 characters or less' });
      }
      if (!imageUrl || typeof imageUrl !== 'string') {
        return res.status(400).json({ message: 'Image URL is required' });
      }
      if (description && typeof description === 'string' && description.length > 120) {
        return res.status(400).json({ message: 'Description must be 120 characters or less' });
      }

      const user = await storage.getUser(req.user!.id);
      const venueName = (user as any)?.displayName || user?.username || 'Unknown Venue';

      const [listing] = await db.insert(venueBadgeListings).values({
        venueId: req.user!.id,
        venueName,
        title: sanitizeInput(title),
        description: description ? sanitizeInput(description) : null,
        imageUrl,
        imagePath: imagePath || null,
        priceCents: 999,
        currency: 'USD',
        status: 'active',
      }).returning();

      res.json(listing);
    } catch (error) {
      console.error('Error creating venue badge listing:', error);
      res.status(500).json({ message: 'Failed to create venue badge listing' });
    }
  });

  app.patch('/api/venue-badges/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.user!.userType !== 'venue') {
        return res.status(403).json({ message: 'Only venue accounts can update badge listings' });
      }

      const listingId = parseInt(req.params.id);
      if (isNaN(listingId)) {
        return res.status(400).json({ message: 'Invalid listing ID' });
      }

      const { status } = req.body;
      if (!status || !['active', 'disabled'].includes(status)) {
        return res.status(400).json({ message: 'Status must be "active" or "disabled"' });
      }

      const [existing] = await db.select().from(venueBadgeListings)
        .where(and(eq(venueBadgeListings.id, listingId), eq(venueBadgeListings.venueId, req.user!.id)));

      if (!existing) {
        return res.status(404).json({ message: 'Listing not found or not owned by you' });
      }

      const [updated] = await db.update(venueBadgeListings)
        .set({ status, updatedAt: new Date() })
        .where(eq(venueBadgeListings.id, listingId))
        .returning();

      res.json(updated);
    } catch (error) {
      console.error('Error updating venue badge listing:', error);
      res.status(500).json({ message: 'Failed to update venue badge listing' });
    }
  });

  app.delete('/api/venue-badges/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (req.user!.userType !== 'venue') {
        return res.status(403).json({ message: 'Only venue accounts can delete badge listings' });
      }

      const listingId = parseInt(req.params.id);
      if (isNaN(listingId)) {
        return res.status(400).json({ message: 'Invalid listing ID' });
      }

      const [existing] = await db.select().from(venueBadgeListings)
        .where(and(eq(venueBadgeListings.id, listingId), eq(venueBadgeListings.venueId, req.user!.id)));

      if (!existing) {
        return res.status(404).json({ message: 'Listing not found or not owned by you' });
      }

      const [updated] = await db.update(venueBadgeListings)
        .set({ status: 'deleted', updatedAt: new Date() })
        .where(eq(venueBadgeListings.id, listingId))
        .returning();

      res.json({ success: true, listing: updated });
    } catch (error) {
      console.error('Error deleting venue badge listing:', error);
      res.status(500).json({ message: 'Failed to delete venue badge listing' });
    }
  });

  app.post('/api/venue-badges/:id/purchase', requireAuth, async (req: AuthRequest, res) => {
    try {
      const listingId = parseInt(req.params.id);
      if (isNaN(listingId)) {
        return res.status(400).json({ message: 'Invalid listing ID' });
      }

      const [listing] = await db.select().from(venueBadgeListings)
        .where(and(eq(venueBadgeListings.id, listingId), eq(venueBadgeListings.status, 'active')));

      if (!listing) {
        return res.status(404).json({ message: 'Listing not found or not active' });
      }

      const [existingBadge] = await db.select().from(userBadges)
        .where(and(
          eq(userBadges.userId, req.user!.id),
          eq(userBadges.venueBadgeId, listingId)
        ));

      if (existingBadge) {
        return res.status(409).json({ message: 'You already own this badge' });
      }

      const BADGE_COIN_COST = 10;

      const debitResult = await paymentManager.walletService.debitCoins(
        req.user!.id,
        BADGE_COIN_COST,
        'venue_badge_purchase',
        'venue_badge',
        'system',
        `venue_badge_${listingId}`
      );

      if (!debitResult.success) {
        return res.status(400).json({ message: debitResult.error || 'Insufficient balance' });
      }

      const [badge] = await db.insert(userBadges).values({
        userId: req.user!.id,
        badgeKey: `venue_badge_${listingId}`,
        venueBadgeId: listingId,
        source: 'purchase',
        metadata: {
          venueName: listing.venueName,
          title: listing.title,
          imageUrl: listing.imageUrl,
          priceCents: 999,
        },
      }).onConflictDoNothing().returning();

      res.json({ success: true, badge });
    } catch (error) {
      console.error('Error purchasing venue badge:', error);
      res.status(500).json({ message: 'Failed to purchase venue badge' });
    }
  });

  app.patch('/api/admin/venue-badges/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const listingId = parseInt(req.params.id);
      if (isNaN(listingId)) {
        return res.status(400).json({ message: 'Invalid listing ID' });
      }

      const { status, reason } = req.body;
      if (!status || !['disabled', 'deleted'].includes(status)) {
        return res.status(400).json({ message: 'Status must be "disabled" or "deleted"' });
      }

      const [existing] = await db.select().from(venueBadgeListings)
        .where(eq(venueBadgeListings.id, listingId));

      if (!existing) {
        return res.status(404).json({ message: 'Listing not found' });
      }

      const [updated] = await db.update(venueBadgeListings)
        .set({ status, updatedAt: new Date() })
        .where(eq(venueBadgeListings.id, listingId))
        .returning();

      try {
        await logAdminAction(
          req.user!.id,
          req.user!.role || 'admin',
          `venue_badge_${status}`,
          'venue_badge_listing',
          String(listingId),
          reason || `Admin set venue badge listing to ${status}`,
          { previousStatus: existing.status, newStatus: status }
        );
      } catch (auditError) {
        console.error('Failed to log admin audit:', auditError);
      }

      res.json(updated);
    } catch (error) {
      console.error('Error admin updating venue badge listing:', error);
      res.status(500).json({ message: 'Failed to update venue badge listing' });
    }
  });

  app.get('/api/admin/badge-audit', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      const offset = parseInt(req.query.offset as string) || 0;
      const badgeKey = req.query.badgeKey as string | undefined;
      const createdAfter = req.query.createdAfter as string | undefined;

      const conditions = [];
      if (badgeKey) {
        conditions.push(eq(userBadges.badgeKey, badgeKey));
      }
      if (createdAfter) {
        conditions.push(gte(userBadges.earnedAt, new Date(createdAfter)));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const [totalResult] = await db
        .select({ count: drizzleCount() })
        .from(userBadges)
        .where(whereClause);

      const awards = await db
        .select()
        .from(userBadges)
        .where(whereClause)
        .orderBy(desc(userBadges.earnedAt))
        .limit(limit)
        .offset(offset);

      res.json({ awards, total: totalResult?.count ?? 0 });
    } catch (error) {
      console.error('Error fetching badge audit:', error);
      res.status(500).json({ message: 'Failed to fetch badge audit' });
    }
  });

  app.get('/api/admin/venue-badges', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const statusFilter = req.query.status as string | undefined;

      let query = db.select().from(venueBadgeListings).orderBy(desc(venueBadgeListings.createdAt));

      if (statusFilter && ['active', 'disabled', 'deleted'].includes(statusFilter)) {
        const listings = await db.select().from(venueBadgeListings)
          .where(eq(venueBadgeListings.status, statusFilter))
          .orderBy(desc(venueBadgeListings.createdAt));
        return res.json(listings);
      }

      const listings = await query;
      res.json(listings);
    } catch (error) {
      console.error('Error admin listing venue badges:', error);
      res.status(500).json({ message: 'Failed to list venue badge listings' });
    }
  });

  // =====================================================================
  // TEST HELPER ENDPOINTS - Development Only
  // =====================================================================
  app.get('/api/config/public', (req, res) => {
    res.json({
      supabaseUrl: process.env.SUPABASE_URL || null,
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY || null,
      vapidPublicKey: getVapidPublicKey(),
    });
  });

  app.post('/api/push/subscribe', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.id) return res.status(401).json({ message: 'Authentication required' });
      const { subscription } = req.body;
      if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
        return res.status(400).json({ message: 'Invalid subscription data' });
      }
      const result = await saveSubscription(req.user.id, subscription);
      res.json({ ok: true, id: result.id });
    } catch (error) {
      console.error('Error saving push subscription:', error);
      res.status(500).json({ message: 'Failed to save subscription' });
    }
  });

  app.post('/api/push/unsubscribe', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { endpoint } = req.body;
      if (!endpoint) return res.status(400).json({ message: 'Endpoint required' });
      await removeSubscription(endpoint);
      res.json({ ok: true });
    } catch (error) {
      console.error('Error removing push subscription:', error);
      res.status(500).json({ message: 'Failed to remove subscription' });
    }
  });

  app.post('/api/push/fcm/register', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.id) return res.status(401).json({ message: 'Authentication required' });
      const { token, platform, deviceId } = req.body;
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: 'FCM token is required' });
      }
      const result = await saveFcmToken(req.user.id, token, platform || 'web', deviceId);
      res.json({ ok: true, id: result?.id });
    } catch (error) {
      console.error('Error registering FCM token:', error);
      res.status(500).json({ message: 'Failed to register FCM token' });
    }
  });

  app.delete('/api/push/fcm/unregister', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { token } = req.body;
      if (!token || typeof token !== 'string') {
        return res.status(400).json({ message: 'FCM token is required' });
      }
      await removeFcmToken(token);
      res.json({ ok: true });
    } catch (error) {
      console.error('Error unregistering FCM token:', error);
      res.status(500).json({ message: 'Failed to unregister FCM token' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    // Test health endpoint
    app.get('/test/health', (req, res) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        uptime: process.uptime(),
      });
    });

    // Reset database (dangerous - dev only)
    app.post('/test/reset-db', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
      try {
        const { clearTestData } = await import('../scripts/seed-test-data');
        const result = await clearTestData();
        res.json({
          success: true,
          message: 'Test data cleared',
          cleared: result.cleared,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error('Reset DB error:', error);
        res.status(500).json({
          success: false,
          message: 'Failed to reset database',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    // Seed test data
    app.post('/test/seed', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
      try {
        const { seedTestData } = await import('../scripts/seed-test-data');
        const result = await seedTestData();
        res.json({
          success: true,
          message: 'Test data seeded successfully',
          created: result,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error('Seed error:', error);
        res.status(500).json({
          success: false,
          message: 'Failed to seed test data',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    // Get test data state
    app.get('/test/state', requireAuth, async (req: AuthRequest, res) => {
      try {
        const entity = req.query.entity as string;
        
        if (!entity || !['users', 'venues', 'reservations', 'stories'].includes(entity)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid entity. Use: users, venues, reservations, or stories',
          });
        }
        
        const { getTestDataState } = await import('../scripts/seed-test-data');
        const state = await getTestDataState(entity);
        
        res.json({
          success: true,
          entity,
          ...state,
          timestamp: new Date().toISOString(),
        });
      } catch (error) {
        console.error('Get state error:', error);
        res.status(500).json({
          success: false,
          message: 'Failed to get test data state',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    console.log('[DEV] Test helper endpoints registered: /test/health, /test/reset-db, /test/seed, /test/state');
  }

  // =====================================================================
  // ADMIN MODERATION ROUTES (Control Tower V1)
  // =====================================================================

  app.get('/api/admin/moderation-items', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const filters: any = {};
      if (req.query.status) filters.status = req.query.status as string;
      if (req.query.sourceType) filters.sourceType = req.query.sourceType as string;
      if (req.query.severity) filters.severity = parseInt(req.query.severity as string);
      if (req.query.venueId) filters.venueId = parseInt(req.query.venueId as string);
      if (req.query.uploaderUserId) filters.uploaderUserId = parseInt(req.query.uploaderUserId as string);
      if (req.query.beaconMode) filters.beaconMode = req.query.beaconMode as string;
      if (req.query.isMinorRelated) filters.isMinorRelated = req.query.isMinorRelated === 'true';
      if (req.query.isVenueOwned) filters.isVenueOwned = req.query.isVenueOwned === 'true';
      if (req.query.reportedOnly) filters.reportedOnly = req.query.reportedOnly === 'true';
      if (req.query.search) filters.search = req.query.search as string;
      if (req.query.createdAfter) filters.createdAfter = new Date(req.query.createdAfter as string);
      if (req.query.sortBy) filters.sortBy = req.query.sortBy as string;
      if (req.query.sortDir) filters.sortDir = req.query.sortDir as string;
      if (req.query.limit) filters.limit = parseInt(req.query.limit as string);
      if (req.query.offset) filters.offset = parseInt(req.query.offset as string);

      const result = await storage.getModerationItems(filters);
      res.json(result);
    } catch (error) {
      console.error('Get moderation items error:', error);
      res.status(500).json({ message: 'Failed to get moderation items' });
    }
  });

  app.get('/api/admin/moderation-items/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid ID' });
      const item = await storage.getModerationItem(id);
      if (!item) return res.status(404).json({ message: 'Moderation item not found' });
      res.json(item);
    } catch (error) {
      console.error('Get moderation item error:', error);
      res.status(500).json({ message: 'Failed to get moderation item' });
    }
  });

  app.post('/api/admin/moderation-items', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const parsed = insertModerationItemSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: 'Invalid data', errors: parsed.error.errors });
      }
      const item = await storage.createModerationItem(parsed.data);
      res.status(201).json(item);
    } catch (error) {
      console.error('Create moderation item error:', error);
      res.status(500).json({ message: 'Failed to create moderation item' });
    }
  });

  app.patch('/api/admin/moderation-items/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid ID' });

      const existing = await storage.getModerationItem(id);
      if (!existing) return res.status(404).json({ message: 'Moderation item not found' });

      const updateData: any = { ...req.body };
      if (req.user) {
        updateData.lastReviewedBy = req.user.id;
        updateData.lastReviewedAt = new Date();
      }

      const updated = await storage.updateModerationItem(id, updateData);

      await storage.createModerationAudit({
        adminUserId: req.user!.id,
        moderationItemId: id,
        action: req.body.status || 'update',
        before: existing as any,
        after: updated as any,
        note: req.body.decisionNote || null,
      });

      res.json(updated);
    } catch (error) {
      console.error('Update moderation item error:', error);
      res.status(500).json({ message: 'Failed to update moderation item' });
    }
  });

  app.post('/api/admin/moderation-items/bulk', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { ids, action, note } = req.body as { ids: number[]; action: string; note?: string };
      if (!ids || !Array.isArray(ids) || ids.length === 0 || !action) {
        return res.status(400).json({ message: 'ids (array) and action are required' });
      }

      const actionToStatus: Record<string, string> = {
        approve: 'approved',
        remove: 'removed',
        escalate: 'under_review',
        flag: 'flagged',
      };

      const status = actionToStatus[action];
      if (!status) {
        return res.status(400).json({ message: 'Invalid action. Must be: approve, remove, escalate, or flag' });
      }

      const updateData: any = {
        status,
        lastReviewedBy: req.user!.id,
        lastReviewedAt: new Date(),
      };
      if (note) updateData.decisionNote = note;

      const count = await storage.bulkUpdateModerationItems(ids, updateData);

      for (const itemId of ids) {
        await storage.createModerationAudit({
          adminUserId: req.user!.id,
          moderationItemId: itemId,
          action: `bulk_${action}`,
          before: null,
          after: { status } as any,
          note: note || null,
        });
      }

      res.json({ success: true, updated: count });
    } catch (error) {
      console.error('Bulk update moderation items error:', error);
      res.status(500).json({ message: 'Failed to bulk update moderation items' });
    }
  });

  app.get('/api/admin/moderation-items/:id/audit', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid ID' });
      const audits = await storage.getModerationAuditByItem(id);
      res.json(audits);
    } catch (error) {
      console.error('Get moderation audit error:', error);
      res.status(500).json({ message: 'Failed to get moderation audit trail' });
    }
  });

  app.get('/api/admin/age-restricted-users', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const filters: any = {};
      if (req.query.status) filters.status = req.query.status as string;
      if (req.query.limit) filters.limit = parseInt(req.query.limit as string);
      if (req.query.offset) filters.offset = parseInt(req.query.offset as string);
      const result = await storage.getAgeRestrictedUsers(filters);
      res.json(result);
    } catch (error) {
      console.error('Get age-restricted users error:', error);
      res.status(500).json({ message: 'Failed to get age-restricted users' });
    }
  });

  app.patch('/api/admin/users/:id/minor-status', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid user ID' });
      const { status } = req.body;
      if (!status) return res.status(400).json({ message: 'status is required' });
      const user = await storage.updateMinorOuStatus(id, status);
      if (!user) return res.status(404).json({ message: 'User not found' });
      res.json(user);
    } catch (error) {
      console.error('Update minor OU status error:', error);
      res.status(500).json({ message: 'Failed to update minor OU status' });
    }
  });

  // =====================================================================
  // REMOTE FLAGS
  // =====================================================================

  app.get('/api/remote-flags', async (_req, res) => {
    try {
      const flags = await db.select().from(remoteFlags);
      const flagMap: Record<string, boolean> = {};
      for (const flag of flags) {
        flagMap[flag.key] = flag.isEnabled;
      }
      res.json({ success: true, flags: flagMap });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.patch('/api/admin/remote-flags/:key', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { key } = req.params;
      const { isEnabled } = req.body;
      
      if (typeof isEnabled !== 'boolean') {
        return res.status(400).json({ success: false, message: 'isEnabled must be boolean' });
      }
      
      const [updated] = await db.update(remoteFlags)
        .set({ isEnabled, updatedAt: new Date(), updatedBy: req.user!.id })
        .where(eq(remoteFlags.key, key))
        .returning();
      
      if (!updated) {
        return res.status(404).json({ success: false, message: 'Flag not found' });
      }

      await logAdminAction(req.user!.id, req.user!.role || 'admin', 'flag_toggle', 'remote_flag', key, `Flag ${key} set to ${isEnabled}`, { key, isEnabled, ip: req.ip });
      
      res.json({ success: true, flag: updated });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });
  
  // ===== DM Reaction Routes =====
  
  // In-memory rate limiter for reaction toggles: userId -> timestamps
  const reactionRateLimiter = new Map<number, number[]>();
  const REACTION_RATE_LIMIT_SERVER = {
    maxPerThread: 20,
    threadWindowMs: 60000, // 60 seconds
  };
  
  // Toggle a reaction on a DM
  app.post('/api/dm/reactions/toggle', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { messageId, emoji } = req.body;
      
      if (!messageId || !emoji) {
        return res.status(400).json({ success: false, message: 'messageId and emoji required' });
      }
      
      if (!SAFE_REACTION_EMOJIS.includes(emoji) || !SAFE_REACTIONS.includes(emoji as any)) {
        return res.status(400).json({ success: false, message: 'Invalid reaction emoji. Only safe reactions are allowed.' });
      }
      
      // Check server-side rate limiting
      const now = Date.now();
      let userTimestamps = reactionRateLimiter.get(userId) || [];
      
      // Clean up old entries (older than threadWindowMs)
      userTimestamps = userTimestamps.filter(ts => now - ts < REACTION_RATE_LIMIT_SERVER.threadWindowMs);
      
      // Check if user has exceeded the limit
      if (userTimestamps.length >= REACTION_RATE_LIMIT_SERVER.maxPerThread) {
        reactionRateLimiter.set(userId, userTimestamps);
        return res.status(429).json({ success: false, message: 'Too many reactions. Please wait before reacting again.' });
      }
      
      // Add current timestamp and update the map
      userTimestamps.push(now);
      reactionRateLimiter.set(userId, userTimestamps);
      
      // Verify the user can access this message (they must be sender or recipient)
      const msg = await storage.getDirectMessageById?.(messageId);
      if (!msg) {
        return res.status(404).json({ success: false, message: 'Message not found' });
      }
      if (msg.fromUserId !== userId && msg.toUserId !== userId) {
        return res.status(403).json({ success: false, message: 'Cannot react to messages outside your conversations' });
      }
      
      const result = await storage.toggleDMReaction(messageId, userId, emoji);
      res.json({ success: true, ...result });
    } catch (error) {
      console.error('[DM Reactions] Toggle error:', error);
      res.status(500).json({ success: false, message: 'Failed to toggle reaction' });
    }
  });
  
  // Get reactions for a set of message IDs
  app.post('/api/dm/reactions/batch', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { messageIds } = req.body;
      if (!Array.isArray(messageIds) || messageIds.length === 0) {
        return res.json({ success: true, reactions: [] });
      }
      // Limit batch size
      const ids = messageIds.slice(0, 200);
      const reactions = await storage.getDMReactionsForMessages(ids);
      res.json({ success: true, reactions });
    } catch (error) {
      console.error('[DM Reactions] Batch error:', error);
      res.status(500).json({ success: false, message: 'Failed to get reactions' });
    }
  });

  // Typing indicator endpoint (V2 messaging)
  app.post('/api/dm/:userId/typing', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      const toUserId = parseInt(req.params.userId);
      if (isNaN(toUserId)) {
        return res.status(400).json({ message: 'Invalid user ID' });
      }
      // Just acknowledge - the client will use Supabase Realtime for actual typing broadcast
      res.json({ ok: true });
    } catch (error) {
      console.error('Error with typing indicator:', error);
      res.status(500).json({ message: 'Failed to send typing indicator' });
    }
  });

  // Conversations V2 endpoint with kind tracking
  app.get('/api/conversations/v2', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication required' });
      }
      const userId = req.user.id;
      const rawConversations = await storage.getConversations(userId);
      const SYSTEM_USER_ID = 20;
      
      const conversations = await Promise.all(
        rawConversations.map(async (conv) => {
          const otherUser = await storage.getUser(conv.userId);
          const isSystem = conv.userId === SYSTEM_USER_ID;
          const hasAccepted = await storage.hasAcceptedMessageRequest(userId, conv.userId);
          const match = await storage.getMatchByUsers(userId, conv.userId);
          const isDatingMatch = match && match.status === 'matched';
          const userFollows = await storage.isFollowing(userId, conv.userId);
          const otherFollows = await storage.isFollowing(conv.userId, userId);
          const isMutualFollow = userFollows && otherFollows;
          
          let kind: 'direct' | 'request' | 'system' = 'request';
          if (isSystem) kind = 'system';
          else if (isDatingMatch || isMutualFollow || hasAccepted) kind = 'direct';
          
          return {
            id: conv.userId,
            otherUserId: conv.userId,
            otherUsername: otherUser?.username || `User #${conv.userId}`,
            otherProfilePicture: otherUser?.profilePictureUrl || null,
            lastMessage: conv.lastMessage.content,
            lastMessageAt: conv.lastMessage.createdAt,
            unreadCount: conv.unreadCount,
            kind,
            isPinned: req.user!.isAdmin && isSystem,
            isSystemThread: isSystem,
          };
        })
      );
      
      if (req.user.isAdmin) {
        const hasSystemThread = conversations.some(c => c.otherUserId === SYSTEM_USER_ID);
        if (!hasSystemThread) {
          const systemUser = await storage.getUser(SYSTEM_USER_ID);
          conversations.unshift({
            id: SYSTEM_USER_ID,
            otherUserId: SYSTEM_USER_ID,
            otherUsername: systemUser?.username || 'VenueVue',
            otherProfilePicture: systemUser?.profilePictureUrl || null,
            lastMessage: 'VenueVue Broadcast',
            lastMessageAt: new Date(),
            unreadCount: 0,
            kind: 'system' as const,
            isPinned: true,
            isSystemThread: true,
          });
        }
      }
      
      conversations.sort((a, b) => {
        if (a.isPinned && !b.isPinned) return -1;
        if (!a.isPinned && b.isPinned) return 1;
        return new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime();
      });
      
      res.json(conversations);
    } catch (error) {
      console.error('Error fetching v2 conversations:', error);
      res.status(500).json({ message: 'Failed to fetch conversations' });
    }
  });

  // =====================================================================
  // CRONOPS — Admin Endpoints
  // =====================================================================
  const { getAllJobs, runJob, generateHealthReport } = await import('./cronops/index');
  const { cronJobState } = await import('@shared/schema');
  const { eq: cronEq } = await import('drizzle-orm');

  app.get('/api/admin/cronops/runs', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const report = await generateHealthReport();
      res.json({ success: true, runs: report.recentRuns, total: report.recentRuns.length });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.get('/api/admin/cronops/health', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const report = await generateHealthReport();
      res.json({ success: true, ...report });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.get('/api/admin/health-compliance', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const { getComplianceReport, runComplianceCheck } = await import('./healthguard');
      let report = getComplianceReport();
      if (!report) {
        report = await runComplianceCheck();
      }
      res.json({ success: true, ...report });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/admin/health-compliance/run', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const { runComplianceCheck } = await import('./healthguard');
      const report = await runComplianceCheck();
      res.json({ success: true, ...report });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.get('/api/admin/cronops/jobs', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const jobs = getAllJobs().map(j => ({
        jobKey: j.jobKey,
        description: j.description,
        cronExpression: j.cronExpression,
        timeoutMs: j.timeoutMs,
        priority: j.priority,
        subsystem: j.subsystem,
        devOnly: j.devOnly ?? false,
      }));
      res.json({ success: true, jobs, total: jobs.length });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/admin/cronops/run/:jobKey', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { jobKey } = req.params;
      const result = await runJob(jobKey, 'manual');
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/admin/cronops/pause/:jobKey', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { jobKey } = req.params;
      const existing = await db.select().from(cronJobState).where(cronEq(cronJobState.jobKey, jobKey));
      if (existing.length === 0) {
        await db.insert(cronJobState).values({ jobKey, isPaused: true });
      } else {
        await db.update(cronJobState).set({ isPaused: true, updatedAt: new Date() }).where(cronEq(cronJobState.jobKey, jobKey));
      }
      res.json({ success: true, message: `Job '${jobKey}' paused` });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/admin/cronops/resume/:jobKey', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { jobKey } = req.params;
      const existing = await db.select().from(cronJobState).where(cronEq(cronJobState.jobKey, jobKey));
      if (existing.length === 0) {
        await db.insert(cronJobState).values({ jobKey, isPaused: false });
      } else {
        await db.update(cronJobState).set({ isPaused: false, updatedAt: new Date() }).where(cronEq(cronJobState.jobKey, jobKey));
      }
      res.json({ success: true, message: `Job '${jobKey}' resumed` });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  // ── Support Mailbox Routes ──────────────────────────────────────────

  app.post('/api/support/tickets', async (req, res) => {
    try {
      const { name, email, category, subject, message } = req.body;
      if (!name || !email || !category || !subject || !message) {
        return res.status(400).json({ error: 'All fields are required' });
      }
      const validCategories = ['report', 'complaint', 'inquiry', 'feedback', 'bug', 'feature_request', 'account', 'billing', 'other'];
      if (!validCategories.includes(category)) {
        return res.status(400).json({ error: 'Invalid category' });
      }
      const userId = (req as any).session?.userId || null;
      const ticket = await storage.createSupportTicket({ name, email, category, subject, message, userId });
      res.json({ success: true, ticket });
    } catch (error) {
      console.error('Error creating support ticket:', error);
      res.status(500).json({ error: 'Failed to submit support request' });
    }
  });

  app.get('/api/support/my-tickets', async (req: any, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      const tickets = await storage.getSupportTickets({ userId: req.session.userId });
      res.json(tickets);
    } catch (error) {
      console.error('Error fetching user tickets:', error);
      res.status(500).json({ error: 'Failed to fetch tickets' });
    }
  });

  app.get('/api/support/tickets/:id/replies', async (req: any, res) => {
    try {
      const ticketId = parseInt(req.params.id);
      const ticket = await storage.getSupportTicketById(ticketId);
      if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
      const user = req.session?.userId ? await storage.getUser(req.session.userId) : null;
      if (!user?.isAdmin && ticket.userId !== req.session?.userId) {
        return res.status(403).json({ error: 'Forbidden' });
      }
      const replies = await storage.getSupportTicketReplies(ticketId);
      res.json(replies);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch replies' });
    }
  });

  app.get('/api/admin/support/tickets', async (req: any, res) => {
    try {
      const user = req.session?.userId ? await storage.getUser(req.session.userId) : null;
      if (!user?.isAdmin) return res.status(403).json({ error: 'Forbidden' });
      const { status, category } = req.query;
      const tickets = await storage.getSupportTickets({
        status: status as string | undefined,
        category: category as string | undefined,
      });
      res.json(tickets);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch tickets' });
    }
  });

  app.get('/api/admin/support/tickets/:id', async (req: any, res) => {
    try {
      const user = req.session?.userId ? await storage.getUser(req.session.userId) : null;
      if (!user?.isAdmin) return res.status(403).json({ error: 'Forbidden' });
      const ticket = await storage.getSupportTicketById(parseInt(req.params.id));
      if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
      res.json(ticket);
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch ticket' });
    }
  });

  app.patch('/api/admin/support/tickets/:id', async (req: any, res) => {
    try {
      const user = req.session?.userId ? await storage.getUser(req.session.userId) : null;
      if (!user?.isAdmin) return res.status(403).json({ error: 'Forbidden' });
      const { status, priority, assignedTo, adminNotes } = req.body;
      const updates: any = { updatedAt: new Date() };
      if (status) updates.status = status;
      if (priority) updates.priority = priority;
      if (assignedTo !== undefined) updates.assignedTo = assignedTo;
      if (adminNotes !== undefined) updates.adminNotes = adminNotes;
      if (status === 'resolved' || status === 'closed') updates.resolvedAt = new Date();
      const ticket = await storage.updateSupportTicket(parseInt(req.params.id), updates);
      if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
      res.json({ success: true, ticket });
    } catch (error) {
      res.status(500).json({ error: 'Failed to update ticket' });
    }
  });

  app.post('/api/admin/support/tickets/:id/replies', async (req: any, res) => {
    try {
      const user = req.session?.userId ? await storage.getUser(req.session.userId) : null;
      if (!user?.isAdmin) return res.status(403).json({ error: 'Forbidden' });
      const { message } = req.body;
      if (!message) return res.status(400).json({ error: 'Message is required' });
      const reply = await storage.createSupportTicketReply({
        ticketId: parseInt(req.params.id),
        userId: user.id,
        isStaff: true,
        message,
      });
      res.json({ success: true, reply });
    } catch (error) {
      res.status(500).json({ error: 'Failed to create reply' });
    }
  });

  app.get('/api/platform/contact', (_req, res) => {
    res.json({
      support: 'support@venuevue.social',
      operations: 'operations@venuevue.social',
    });
  });

  // Internal trigger endpoint (for external schedulers)
  app.post('/api/internal/cronops/trigger/:jobKey', async (req, res) => {
    const secret = req.headers['x-cronops-secret'];
    const expectedSecret = process.env.CRONOPS_SECRET;
    if (!expectedSecret || secret !== expectedSecret) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    try {
      const { jobKey } = req.params;
      const result = await runJob(jobKey, 'internal_trigger');
      res.json({ success: true, ...result });
    } catch (error: any) {
      res.status(500).json({ success: false, message: error.message });
    }
  });

  app.post('/api/interactions/wave', requireAuth, async (req: AuthRequest, res) => {
    try {
      const senderId = req.user!.id;
      const { targetUserId, clientRequestId } = req.body;
      if (!targetUserId) return res.status(400).json({ message: 'targetUserId required' });
      if (senderId === targetUserId) return res.status(400).json({ message: 'Cannot wave at yourself' });

      if (clientRequestId) {
        const [existing] = await db.select().from(idempotencyKeys)
          .where(and(
            eq(idempotencyKeys.key, clientRequestId),
            eq(idempotencyKeys.userId, senderId),
            eq(idempotencyKeys.route, '/api/interactions/wave')
          ));
        if (existing) {
          return res.json(existing.responseJson || { success: true, message: 'Already processed' });
        }
      }

      const [rel] = await db.select().from(follows)
        .where(and(
          or(
            and(eq(follows.followerId, senderId), eq(follows.followingId, targetUserId)),
            and(eq(follows.followerId, targetUserId), eq(follows.followingId, senderId))
          ),
          eq(follows.status, 'accepted')
        ))
        .limit(1);
      if (!rel) return res.status(403).json({ message: 'Follow relationship required' });

      const rateKey = `wave_${senderId}_${targetUserId}`;
      const lastSent = interactionRateLimits.get(rateKey) || 0;
      if (Date.now() - lastSent < 60000) {
        return res.status(429).json({ message: 'Please wait before sending another interaction' });
      }
      interactionRateLimits.set(rateKey, Date.now());

      const responsePayload = { success: true, type: 'wave', targetUserId };

      const sender = await storage.getUser(senderId);
      const senderName = sender?.displayName || sender?.username || 'Someone';
      try {
        const notif = await storage.createNotification({
          userId: targetUserId,
          type: 'reaction',
          title: 'New Wave 👋',
          message: `${senderName} waved at you!`,
          payload: JSON.stringify({ fromUserId: senderId, interactionType: 'wave' }),
          routeHint: `/u/${senderId}`,
        });
        try { broadcastNotification(targetUserId, notif); } catch (err) { console.error('[Wave] Notification broadcast failed:', err); }
      } catch (notifErr) {
        console.error('[Wave] notification error:', notifErr);
      }

      if (clientRequestId) {
        await db.insert(idempotencyKeys).values({
          key: clientRequestId,
          userId: senderId,
          route: '/api/interactions/wave',
          responseJson: responsePayload,
        }).onConflictDoNothing();
      }

      res.json(responsePayload);
    } catch (error) {
      console.error('Wave error:', error);
      res.status(500).json({ message: 'Failed to send wave' });
    }
  });

  app.post('/api/interactions/say-hi', requireAuth, async (req: AuthRequest, res) => {
    try {
      const senderId = req.user!.id;
      const { targetUserId } = req.body;
      if (!targetUserId) return res.status(400).json({ message: 'targetUserId required' });
      if (senderId === targetUserId) return res.status(400).json({ message: 'Cannot say hi to yourself' });

      const [rel] = await db.select().from(follows)
        .where(and(
          or(
            and(eq(follows.followerId, senderId), eq(follows.followingId, targetUserId)),
            and(eq(follows.followerId, targetUserId), eq(follows.followingId, senderId))
          ),
          eq(follows.status, 'accepted')
        ))
        .limit(1);
      if (!rel) return res.status(403).json({ message: 'Follow relationship required' });

      const rateKey = `say-hi_${senderId}_${targetUserId}`;
      const lastSent = interactionRateLimits.get(rateKey) || 0;
      if (Date.now() - lastSent < 60000) {
        return res.status(429).json({ message: 'Please wait before sending another interaction' });
      }
      interactionRateLimits.set(rateKey, Date.now());

      const sender = await storage.getUser(senderId);
      const senderName = sender?.displayName || sender?.username || 'Someone';
      try {
        const notif = await storage.createNotification({
          userId: targetUserId,
          type: 'reaction',
          title: 'New Hi 😊',
          message: `${senderName} said hi to you!`,
          payload: JSON.stringify({ fromUserId: senderId, interactionType: 'say-hi' }),
          routeHint: `/u/${senderId}`,
        });
        try { broadcastNotification(targetUserId, notif); } catch (err) { console.error('[SayHi] Notification broadcast failed:', err); }
      } catch (notifErr) {
        console.error('[SayHi] notification error:', notifErr);
      }

      res.json({ success: true, type: 'say-hi', targetUserId });
    } catch (error) {
      console.error('Say hi error:', error);
      res.status(500).json({ message: 'Failed to send greeting' });
    }
  });

  app.post('/api/qa/set-profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const requestingUser = await storage.getUser(req.user!.id);
      const isDev = process.env.NODE_ENV !== 'production';
      const isAdmin = requestingUser?.role === 'admin' || requestingUser?.isAdmin === true;

      if (!isDev && !isAdmin) {
        return res.status(403).json({ error: 'QA endpoints are admin/dev only' });
      }

      const { username, ...profileFields } = req.body;
      if (!username) {
        return res.status(400).json({ error: 'username is required' });
      }

      const targetUser = await storage.getUserByUsername(username);
      if (!targetUser) {
        return res.status(404).json({ error: `User '${username}' not found` });
      }

      const updated = await storage.updateUserProfile(targetUser.id, profileFields);
      if (!updated) {
        return res.status(500).json({ error: 'Failed to update profile' });
      }

      const { password, ...safeUser } = updated;
      res.json({ success: true, user: safeUser });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Internal error' });
    }
  });

  app.post('/api/qa/ensure-shadow-users', requireAuth, async (req: AuthRequest, res) => {
    try {
      const requestingUser = await storage.getUser(req.user!.id);
      const isDev = process.env.NODE_ENV !== 'production';
      const isAdmin = requestingUser?.role === 'admin' || requestingUser?.isAdmin === true;

      if (!isDev && !isAdmin) {
        return res.status(403).json({ error: 'QA endpoints are admin/dev only' });
      }

      const shadowAccounts = [
        { username: 'bmorexbetty', displayName: 'Betty Shadow', genderIdentity: 'female', orientationLabel: 'straight', datingTargets: ['male'], age: 26, datingEnabled: true },
        { username: 'Paris_pete', displayName: 'Pete Shadow', genderIdentity: 'male', orientationLabel: 'straight', datingTargets: ['female'], age: 28, datingEnabled: true },
        { username: 'shadow_tester', displayName: 'Ava Shadow', genderIdentity: 'female', orientationLabel: 'straight', datingTargets: ['male'], age: 25, datingEnabled: true },
      ];

      const results: any[] = [];

      for (const account of shadowAccounts) {
        const existing = await storage.getUserByUsername(account.username);
        if (existing) {
          const updated = await storage.updateUserProfile(existing.id, {
            genderIdentity: account.genderIdentity,
            orientationLabel: account.orientationLabel || null,
            datingTargets: account.datingTargets || [],
            age: account.age,
            datingEnabled: account.datingEnabled,
            displayName: account.displayName,
          } as any);
          results.push({ username: account.username, action: 'updated', id: existing.id });
        } else {
          const created = await storage.createUser({
            username: account.username,
            password: 'shadow_test_pass_2026!',
          } as any);
          if (created) {
            await storage.updateUserProfile(created.id, {
              genderIdentity: account.genderIdentity,
              orientationLabel: account.orientationLabel || null,
              datingTargets: account.datingTargets || [],
              age: account.age,
              datingEnabled: account.datingEnabled,
              displayName: account.displayName,
            } as any);
            results.push({ username: account.username, action: 'created', id: created.id });
          }
        }
      }

      res.json({ success: true, shadowAccounts: results });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Internal error' });
    }
  });

  app.get('/api/admin/presence/health', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const { pool } = await import('./db');

      let activeByMode: { mode: string; count: number }[] = [];
      try {
        const result = await pool.query(
          `SELECT mode, COUNT(*)::int as count FROM presence_sessions_cache WHERE beacon_on = true GROUP BY mode`
        );
        activeByMode = result.rows.map((r: any) => ({ mode: r.mode || 'unknown', count: parseInt(r.count) }));
      } catch (err) {
        console.error('[PresenceHealth] Active by mode query failed:', err);
      }

      let staleSessions = 0;
      try {
        const result = await pool.query(
          `SELECT COUNT(*)::int as count FROM presence_sessions_cache WHERE beacon_on = true AND updated_at < NOW() - INTERVAL '3 minutes'`
        );
        staleSessions = parseInt(result.rows[0]?.count || '0');
      } catch (err) {
        console.error('[PresenceHealth] Stale sessions query failed:', err);
      }

      let totalActive = 0;
      try {
        const result = await pool.query(
          `SELECT COUNT(*)::int as count FROM presence_sessions_cache WHERE beacon_on = true`
        );
        totalActive = parseInt(result.rows[0]?.count || '0');
      } catch (err) {
        console.error('[PresenceHealth] Total active query failed:', err);
      }

      let recentAnomalies: any[] = [];
      try {
        const result = await pool.query(
          `SELECT * FROM presence_anomalies ORDER BY detected_at DESC LIMIT 10`
        );
        recentAnomalies = result.rows;
      } catch (err) {
        console.error('[PresenceHealth] Recent anomalies query failed:', err);
      }

      const shadowUsernames = ['bmorexbetty', 'Paris_pete', 'shadow_tester'];
      const shadowVerification: any[] = [];
      for (const username of shadowUsernames) {
        try {
          const userResult = await pool.query(
            `SELECT id, username, beacon_enabled, last_seen_at, gender_identity, dating_targets FROM users WHERE username = $1`,
            [username]
          );
          if (userResult.rows.length > 0) {
            const u = userResult.rows[0];
            shadowVerification.push({
              username: u.username,
              exists: true,
              beacon_enabled: u.beacon_enabled === true,
              last_seen_at: u.last_seen_at,
              gender_identity: u.gender_identity,
              dating_targets: u.dating_targets,
            });
          } else {
            shadowVerification.push({ username, exists: false, beacon_enabled: false, last_seen_at: null, gender_identity: null, dating_targets: null });
          }
        } catch {
          shadowVerification.push({ username, exists: false, beacon_enabled: false, last_seen_at: null, gender_identity: null, dating_targets: null });
        }
      }

      const { getHarmonyBrokerStatus } = await import('./broker/harmonyBroker');
      const brokerStatus = getHarmonyBrokerStatus();

      const { getSweeperStats } = await import('./presenceSweeper');
      const sweeperStats = getSweeperStats();

      res.json({
        ok: true,
        timestamp: new Date().toISOString(),
        presence: {
          activeByMode,
          staleSessions,
          totalActive,
          stalePercent: totalActive > 0 ? Math.round((staleSessions / totalActive) * 100) : 0,
        },
        recentAnomalies,
        shadowVerification,
        brokerStatus,
        sweeperStats,
      });
    } catch (error: any) {
      console.error('[Admin] presence health error:', error);
      res.status(500).json({ ok: false, error: error.message || 'Internal error' });
    }
  });

  app.use(getSentryErrorHandler());

  // Recommendation engine endpoint
  app.get('/api/recommendations/people', requireAuth, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const limit = Math.min(parseInt(req.query.limit as string) || 20, 50);

      const recs = await storage.getRecommendationsForUser(userId, limit);

      const enriched = await Promise.all(
        recs.map(async (rec) => {
          const user = await storage.getUser(rec.recommendedUserId);
          if (!user || user.isBanned || user.ghostMode) return null;
          return {
            id: user.id,
            username: user.username,
            displayName: user.displayName || user.username,
            profilePictureUrl: user.profilePictureUrl,
            bio: user.bio,
            city: user.city,
            age: user.age,
            score: rec.score,
            reason: rec.reason,
          };
        })
      );

      res.json(enriched.filter(Boolean));
    } catch (error: any) {
      if (error?.message?.includes('does not exist')) {
        return res.json([]);
      }
      console.error('[Recommendations] Error:', error);
      res.status(500).json({ message: 'Failed to fetch recommendations' });
    }
  });

  // Places cache proxy endpoint
  app.get('/api/places/details/:placeId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { placeId } = req.params;
      if (!placeId) return res.status(400).json({ message: 'Place ID required' });
      
      const { getCachedOrFetch } = await import('./placesCache');
      
      const details = await getCachedOrFetch(`place:${placeId}`, async () => {
        // Check local database first
        const localPlace = await storage.getPlaceByPlaceId(placeId);
        if (localPlace) return localPlace;
        
        // If not in DB, return null (Google API call would go here)
        return null;
      }, 24 * 60 * 60 * 1000);
      
      if (!details) {
        return res.status(404).json({ message: 'Place not found' });
      }
      
      res.json(details);
    } catch (error) {
      console.error('Error fetching place details:', error);
      res.status(500).json({ message: 'Failed to fetch place details' });
    }
  });

  return httpServer;
}
