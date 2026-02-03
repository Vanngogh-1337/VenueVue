import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be at most 30 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  email: z.string().email('Invalid email format'),
  password: z.string()
    .min(6, 'Password must be at least 6 characters')
    .max(100, 'Password must be at most 100 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const createReservationSchema = z.object({
  venueId: z.number().int().positive('Venue ID is required'),
  date: z.string().min(1, 'Date is required'),
  time: z.string().min(1, 'Time is required'),
  partySize: z.number().int().min(1, 'Party size must be at least 1').max(50, 'Party size cannot exceed 50'),
  notes: z.string().max(500, 'Notes cannot exceed 500 characters').optional(),
});

export type CreateReservationInput = z.infer<typeof createReservationSchema>;

export const updateReservationSchema = z.object({
  date: z.string().optional(),
  time: z.string().optional(),
  partySize: z.number().int().min(1).max(50).optional(),
  notes: z.string().max(500).optional(),
  status: z.enum(['requested', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show', 'waitlisted']).optional(),
});

export type UpdateReservationInput = z.infer<typeof updateReservationSchema>;

export const createOpsReservationSchema = z.object({
  venueId: z.number().int().positive('Venue ID is required'),
  guestName: z.string().min(1, 'Guest name is required').max(100, 'Guest name too long'),
  guestUserId: z.number().int().positive().optional(),
  partySize: z.number().int().min(1, 'Party size must be at least 1').max(100, 'Party size cannot exceed 100'),
  datetimeStart: z.string().min(1, 'Start time is required'),
  datetimeEnd: z.string().min(1, 'End time is required'),
  notes: z.string().max(500).optional(),
  contactPhone: z.string().max(20).optional(),
  contactEmail: z.string().email().optional(),
  tableId: z.number().int().positive().optional(),
  source: z.enum(['user', 'staff', 'admin']).default('user'),
});

export type CreateOpsReservationInput = z.infer<typeof createOpsReservationSchema>;

export const createServiceRequestSchema = z.object({
  venueId: z.number().int().positive('Venue ID is required'),
  tableId: z.number().int().positive().optional(),
  type: z.enum(['call_staff', 'bill', 'water', 'security', 'assistance', 'custom']),
  message: z.string().max(500, 'Message cannot exceed 500 characters').optional(),
});

export type CreateServiceRequestInput = z.infer<typeof createServiceRequestSchema>;

export const updateServiceRequestSchema = z.object({
  status: z.enum(['open', 'acked', 'in_progress', 'resolved', 'dismissed']),
  resolvedByUserId: z.number().int().positive().optional(),
});

export type UpdateServiceRequestInput = z.infer<typeof updateServiceRequestSchema>;

export const orderItemSchema = z.object({
  name: z.string().min(1, 'Item name is required'),
  qty: z.number().int().min(1, 'Quantity must be at least 1'),
  notes: z.string().max(200).optional(),
});

export const createOrderSchema = z.object({
  venueId: z.number().int().positive('Venue ID is required'),
  tableId: z.number().int().positive().optional(),
  items: z.array(orderItemSchema).min(1, 'At least one item is required'),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const updateOrderSchema = z.object({
  status: z.enum(['open', 'accepted', 'preparing', 'ready', 'delivered', 'cancelled']),
  items: z.array(orderItemSchema).optional(),
});

export type UpdateOrderInput = z.infer<typeof updateOrderSchema>;

export const createStorySchema = z.object({
  imageUrl: z.string().url('Valid image URL is required'),
  caption: z.string().max(200, 'Caption cannot exceed 200 characters').optional(),
  venueId: z.number().int().positive().optional(),
});

export type CreateStoryInput = z.infer<typeof createStorySchema>;

export const checkInSchema = z.object({
  venueId: z.number().int().positive('Venue ID is required'),
  status: z.string().min(1, 'Status is required').max(100, 'Status too long'),
  tag: z.string().max(50).optional(),
  mode: z.enum(['party', 'chill', 'network', 'study', 'explore']).default('chill'),
});

export type CheckInInput = z.infer<typeof checkInSchema>;

export const sendMessageSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty').max(2000, 'Message too long'),
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const sendDirectMessageSchema = z.object({
  toUserId: z.number().int().positive('Recipient is required'),
  content: z.string().min(1, 'Message cannot be empty').max(2000, 'Message too long'),
});

export type SendDirectMessageInput = z.infer<typeof sendDirectMessageSchema>;

export const updateProfileSchema = z.object({
  displayName: z.string().max(50).optional(),
  profilePictureUrl: z.string().url().optional(),
  bio: z.string().max(500).optional(),
  interests: z.array(z.string()).optional(),
  lookingFor: z.array(z.string()).optional(),
  occupation: z.string().max(100).optional(),
  company: z.string().max(100).optional(),
  education: z.string().max(100).optional(),
  age: z.number().int().min(13).max(120).optional(),
  city: z.string().max(100).optional(),
  photoGallery: z.array(z.string().url()).optional(),
  profileModes: z.array(z.string()).optional(),
  citiesTraveled: z.array(z.string()).optional(),
  languages: z.array(z.string()).optional(),
  favoriteMusic: z.string().max(200).optional(),
  dislikes: z.string().max(200).optional(),
  funFact: z.string().max(200).optional(),
  relationshipStatus: z.enum([
    'single', 'in_a_relationship', 'married', 'divorced', 
    'widowed', 'its_complicated', 'prefer_not_to_say'
  ]).optional(),
  followerApprovalRequired: z.boolean().optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updatePrivacySchema = z.object({
  profileVisibility: z.enum(['public', 'private', 'hidden']).optional(),
  ghostMode: z.boolean().optional(),
});

export type UpdatePrivacyInput = z.infer<typeof updatePrivacySchema>;
