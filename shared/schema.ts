import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users Table
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  datingMode: boolean("dating_mode").default(false),
  isAdmin: boolean("is_admin").default(false),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Venues Table
export const venues = pgTable("venues", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  description: text("description").notNull(),
  imageUrl: text("image_url").notNull(),
  activeUsers: integer("active_users").default(0),
});

export const insertVenueSchema = createInsertSchema(venues).omit({
  id: true,
  activeUsers: true,
});

export type InsertVenue = z.infer<typeof insertVenueSchema>;
export type Venue = typeof venues.$inferSelect;

// Check-ins Table
export const checkIns = pgTable("check_ins", {
  id: serial("id").primaryKey(),
  displayName: text("display_name").notNull(),
  status: text("status").notNull(),
  tag: text("tag"),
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

// Matches Table (for dating mode)
export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  userId1: integer("user_id_1").notNull(),
  userId2: integer("user_id_2").notNull(),
  status: text("status").notNull(), // 'pending', 'matched', 'rejected'
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMatchSchema = createInsertSchema(matches).omit({
  id: true,
  createdAt: true,
});

export type InsertMatch = z.infer<typeof insertMatchSchema>;
export type Match = typeof matches.$inferSelect;

// Messages Table (for venue chat)
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  venueId: integer("venue_id").notNull(),
  senderId: integer("sender_id").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

// Direct Messages Table (for DMs between users)
export const directMessages = pgTable("direct_messages", {
  id: serial("id").primaryKey(),
  fromUserId: integer("from_user_id").notNull(),
  toUserId: integer("to_user_id").notNull(),
  content: text("content").notNull(),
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
