import { db } from './db';
import { storeProducts } from '@shared/schema';
import { eq } from 'drizzle-orm';

const ALL_PRODUCTS = [
  // ==================== BOOST TIER PRODUCTS ====================
  {
    slug: 'boost_basic_30m',
    name: 'Basic Boost',
    description: 'Appear at the top for 30 minutes',
    category: 'boost',
    purchaser: 'both',
    coinPrice: 50,
    usdPrice: 199,
    metadata: JSON.stringify({
      duration_minutes: 30,
      tier: 'basic',
      visibility_priority: 1,
      ringStyle: 'thin_cyan',
      haloIntensity: 0.3,
    }),
    sortOrder: 1,
  },
  {
    slug: 'boost_plus_2h',
    name: 'Plus Boost',
    description: 'Appear at the top for 2 hours with shimmer effect',
    category: 'boost',
    purchaser: 'both',
    coinPrice: 150,
    usdPrice: 499,
    metadata: JSON.stringify({
      duration_minutes: 120,
      tier: 'plus',
      visibility_priority: 2,
      ringStyle: 'thick_shimmer',
      haloIntensity: 0.6,
    }),
    sortOrder: 2,
  },
  {
    slug: 'boost_super_24h',
    name: 'Super Boost',
    description: 'Dominate for 24 hours with a flame crown effect',
    category: 'boost',
    purchaser: 'both',
    coinPrice: 500,
    usdPrice: 999,
    metadata: JSON.stringify({
      duration_minutes: 1440,
      tier: 'super',
      visibility_priority: 3,
      ringStyle: 'flame_crown',
      haloIntensity: 1.0,
    }),
    sortOrder: 3,
  },

  // ==================== STORY PACKS ====================
  {
    slug: 'story_pack_3',
    name: 'Story Pack (3)',
    description: '3 extra story slots for tonight',
    category: 'story_pack',
    purchaser: 'both',
    coinPrice: 15,
    metadata: JSON.stringify({ story_count: 3 }),
    sortOrder: 4,
  },
  {
    slug: 'story_pack_10',
    name: 'Story Pack (10)',
    description: '10 extra story slots for tonight',
    category: 'story_pack',
    purchaser: 'both',
    coinPrice: 40,
    metadata: JSON.stringify({ story_count: 10 }),
    sortOrder: 5,
  },

  // ==================== COIN PACKS ====================
  {
    slug: 'coin_pack_25',
    name: '25 Coins',
    description: 'Get 25 coins',
    category: 'coin_pack',
    purchaser: 'both',
    coinPrice: null,
    usdPrice: 199,
    stripePriceId: 'price_1T30ueEQJudVsEhzU1qhf4S2',
    metadata: JSON.stringify({ coin_amount: 25 }),
    sortOrder: 10,
  },
  {
    slug: 'coin_pack_100',
    name: '100 Coins',
    description: 'Get 100 coins to spend on boosts and stories',
    category: 'coin_pack',
    purchaser: 'both',
    coinPrice: null,
    usdPrice: 499,
    stripePriceId: 'price_1T2YD7EQJudVsEhzowNcSLzW',
    metadata: JSON.stringify({ coin_amount: 100 }),
    sortOrder: 11,
  },
  {
    slug: 'coin_pack_500',
    name: '500 Coins',
    description: 'Get 500 coins — best value!',
    category: 'coin_pack',
    purchaser: 'both',
    coinPrice: null,
    usdPrice: 1999,
    stripePriceId: 'price_1T2YD7EQJudVsEhzPhwHgN7N',
    metadata: JSON.stringify({ coin_amount: 500 }),
    sortOrder: 12,
  },

  // ==================== CREDIT PACKS ====================
  {
    slug: 'credit_pack_120',
    name: '120 Credits',
    description: 'Get 120 credits for premium features',
    category: 'credit_pack',
    purchaser: 'both',
    coinPrice: null,
    usdPrice: 216,
    stripePriceId: 'price_1T33NoEQJudVsEhzuf5spQAI',
    metadata: JSON.stringify({ credit_amount: 120 }),
    sortOrder: 20,
  },
  {
    slug: 'credit_pack_350',
    name: '350 Credits',
    description: 'Get 350 credits',
    category: 'credit_pack',
    purchaser: 'both',
    coinPrice: null,
    usdPrice: 542,
    stripePriceId: 'price_1T33NpEQJudVsEhztCiVCcx0',
    metadata: JSON.stringify({ credit_amount: 350 }),
    sortOrder: 21,
  },
  {
    slug: 'credit_pack_800',
    name: '800 Credits',
    description: 'Get 800 credits — better value',
    category: 'credit_pack',
    purchaser: 'both',
    coinPrice: null,
    usdPrice: 1086,
    stripePriceId: 'price_1T33NpEQJudVsEhzHM69tgwG',
    metadata: JSON.stringify({ credit_amount: 800 }),
    sortOrder: 22,
  },
  {
    slug: 'credit_pack_1700',
    name: '1700 Credits',
    description: 'Get 1700 credits — great value',
    category: 'credit_pack',
    purchaser: 'both',
    coinPrice: null,
    usdPrice: 2173,
    stripePriceId: 'price_1T33NqEQJudVsEhzla9CiezM',
    metadata: JSON.stringify({ credit_amount: 1700 }),
    sortOrder: 23,
  },
  {
    slug: 'credit_pack_4500',
    name: '4500 Credits',
    description: 'Get 4500 credits — best value',
    category: 'credit_pack',
    purchaser: 'both',
    coinPrice: null,
    usdPrice: 5434,
    stripePriceId: 'price_1T33NrEQJudVsEhz6E6NrPMY',
    metadata: JSON.stringify({ credit_amount: 4500 }),
    sortOrder: 24,
  },

  // ==================== ROMANCE PRODUCTS ====================
  {
    slug: 'romance_rose',
    name: 'Digital Rose',
    description: 'Send a beautiful digital rose',
    category: 'romance',
    purchaser: 'user',
    coinPrice: 25,
    metadata: JSON.stringify({ emoji: '🌹', quantity: 1 }),
    sortOrder: 30,
  },
  {
    slug: 'romance_bouquet',
    name: 'Rose Bouquet',
    description: 'A stunning bouquet of roses',
    category: 'romance',
    purchaser: 'user',
    coinPrice: 100,
    metadata: JSON.stringify({ emoji: '💐', quantity: 6 }),
    sortOrder: 31,
  },
  {
    slug: 'romance_love_letter',
    name: 'Love Letter',
    description: 'Send a heartfelt love letter',
    category: 'romance',
    purchaser: 'user',
    coinPrice: 40,
    metadata: JSON.stringify({ emoji: '💌', quantity: 1 }),
    sortOrder: 32,
  },
  {
    slug: 'romance_chocolate',
    name: 'Chocolate Box',
    description: 'A sweet box of chocolates',
    category: 'romance',
    purchaser: 'user',
    coinPrice: 35,
    metadata: JSON.stringify({ emoji: '🍫', quantity: 1 }),
    sortOrder: 33,
  },
  {
    slug: 'romance_champagne',
    name: 'Champagne Toast',
    description: 'Toast with champagne glasses',
    category: 'romance',
    purchaser: 'user',
    coinPrice: 75,
    metadata: JSON.stringify({ emoji: '🥂', quantity: 2 }),
    sortOrder: 34,
  },
  {
    slug: 'romance_digital_drink',
    name: 'Digital Drink 🍸',
    description: 'Buy someone a virtual drink',
    category: 'romance',
    purchaser: 'user',
    coinPrice: 30,
    metadata: JSON.stringify({ emoji: '🍸', quantity: 1 }),
    sortOrder: 35,
  },
  {
    slug: 'romance_heartburst_pack',
    name: 'Heartburst Reaction Pack 💖',
    description: 'Special reactions to show appreciation',
    category: 'romance',
    purchaser: 'user',
    coinPrice: 45,
    metadata: JSON.stringify({ emoji: '💖', quantity: 10 }),
    sortOrder: 36,
  },

  // ==================== GIFT PRODUCTS ====================
  {
    slug: 'gift_coffee',
    name: 'Coffee',
    description: 'Buy someone a coffee',
    category: 'gift',
    purchaser: 'user',
    coinPrice: 20,
    metadata: JSON.stringify({ emoji: '☕', quantity: 1 }),
    sortOrder: 40,
  },
  {
    slug: 'gift_golden_rose',
    name: 'Golden Rose',
    description: 'A rare legendary golden rose',
    category: 'gift',
    purchaser: 'user',
    coinPrice: 100,
    metadata: JSON.stringify({ emoji: '🌹', rarity: 'legendary', quantity: 1 }),
    sortOrder: 41,
  },
  {
    slug: 'gift_sticker_pack',
    name: 'Sticker Pack',
    description: 'A fun pack of stickers',
    category: 'gift',
    purchaser: 'user',
    coinPrice: 15,
    metadata: JSON.stringify({ emoji: '🎨', quantity: 5 }),
    sortOrder: 42,
  },

  // ==================== COSMETIC PRODUCTS ====================
  {
    slug: 'cosmetic_halo_pack',
    name: 'Halo Effect Pack',
    description: 'Glowing visual effects for your profile',
    category: 'cosmetic',
    purchaser: 'user',
    coinPrice: 60,
    metadata: JSON.stringify({ effects: ['glow', 'pulse', 'aurora'] }),
    sortOrder: 50,
  },
  {
    slug: 'cosmetic_profile_frame',
    name: 'Premium Frame',
    description: 'Premium profile frame options',
    category: 'cosmetic',
    purchaser: 'user',
    coinPrice: 80,
    metadata: JSON.stringify({ frames: ['gold', 'neon', 'gradient'] }),
    sortOrder: 51,
  },
  {
    slug: 'cosmetic_icon_frame_pack',
    name: 'Profile Icon Frames 🖼️',
    description: 'Decorative frames for your profile icon',
    category: 'cosmetic',
    purchaser: 'user',
    coinPrice: 75,
    metadata: JSON.stringify({ frames: 10 }),
    sortOrder: 52,
  },
  {
    slug: 'cosmetic_chat_sticker_pack',
    name: 'Chat Sticker Pack 💬',
    description: 'Fun stickers for chat messages',
    category: 'cosmetic',
    purchaser: 'user',
    coinPrice: 40,
    metadata: JSON.stringify({ stickers: 15 }),
    sortOrder: 53,
  },
  {
    slug: 'cosmetic_story_sticker_pack',
    name: 'Story Sticker Pack ✨',
    description: 'Decorative stickers for your stories',
    category: 'cosmetic',
    purchaser: 'user',
    coinPrice: 35,
    metadata: JSON.stringify({ stickers: 20 }),
    sortOrder: 54,
  },

  // ==================== VENUE INCENTIVE PRODUCTS ====================
  {
    slug: 'venue_happy_hour',
    name: 'Happy Hour Blast',
    description: 'Broadcast a happy hour announcement to checked-in users',
    category: 'venue_incentive',
    purchaser: 'venue',
    coinPrice: null,
    usdPrice: 999,
    metadata: JSON.stringify({ type: 'broadcast', reach: 'checkedin' }),
    sortOrder: 60,
  },
  {
    slug: 'venue_featured_spot',
    name: 'Featured Spot',
    description: 'Get featured prominently for 24 hours',
    category: 'venue_incentive',
    purchaser: 'venue',
    coinPrice: null,
    usdPrice: 2499,
    metadata: JSON.stringify({ type: 'featured', duration_hours: 24 }),
    sortOrder: 61,
  },
  {
    slug: 'venue_event_boost',
    name: 'Event Boost',
    description: 'Boost your event visibility for 12 hours',
    category: 'venue_incentive',
    purchaser: 'venue',
    coinPrice: null,
    usdPrice: 1499,
    metadata: JSON.stringify({ type: 'boost', duration_hours: 12 }),
    sortOrder: 62,
  },
  {
    slug: 'venue_welcome_drink',
    name: 'Welcome Drink Voucher',
    description: 'Offer welcome drink vouchers to attract visitors',
    category: 'venue_incentive',
    purchaser: 'venue',
    coinPrice: null,
    usdPrice: 499,
    metadata: JSON.stringify({ type: 'voucher', quantity: 50 }),
    sortOrder: 63,
  },
  {
    slug: 'venue_boost_2h',
    name: 'Venue Boost 2Hr',
    description: 'Boost your venue visibility for 2 hours',
    category: 'venue_incentive',
    purchaser: 'venue',
    coinPrice: null,
    usdPrice: 799,
    metadata: JSON.stringify({ type: 'boost', duration_hours: 2 }),
    sortOrder: 64,
  },
  {
    slug: 'venue_boost_weekend_6h',
    name: 'Venue Weekend Boost 6Hr',
    description: 'Weekend boost for 6 hours maximum visibility',
    category: 'venue_incentive',
    purchaser: 'venue',
    coinPrice: null,
    usdPrice: 1499,
    metadata: JSON.stringify({ type: 'boost', duration_hours: 6, weekend_only: true }),
    sortOrder: 65,
  },
  {
    slug: 'venue_bulletin_pin_24h',
    name: 'Bulletin Board Pin 24Hr',
    description: 'Pin your announcement to the bulletin board for 24 hours',
    category: 'venue_incentive',
    purchaser: 'venue',
    coinPrice: null,
    usdPrice: 499,
    metadata: JSON.stringify({ type: 'pin', duration_hours: 24 }),
    sortOrder: 66,
  },
  {
    slug: 'venue_badge_create',
    name: 'Create Venue Badge',
    description: 'Create a custom badge for your venue members',
    category: 'venue_incentive',
    purchaser: 'venue',
    coinPrice: null,
    usdPrice: 999,
    metadata: JSON.stringify({ type: 'badge' }),
    sortOrder: 67,
  },
];

export async function seedDefaultProducts() {
  const existing = await db.select().from(storeProducts);
  const existingSlugs = new Set(existing.map(p => p.slug));

  // Fix any empty purchaser fields
  for (const existingProduct of existing) {
    if (!existingProduct.purchaser || existingProduct.purchaser === '') {
      await db.update(storeProducts)
        .set({ purchaser: 'both' })
        .where(eq(storeProducts.id, existingProduct.id));
    }
  }

  // Define slugs to remove (old boost products)
  const slugsToRemove = new Set([
    'boost_5min',
    'boost_15min',
    'boost_30min',
    'boost_2h',
    'smart_boost',
  ]);

  // Delete old boost products
  for (const existingProduct of existing) {
    if (slugsToRemove.has(existingProduct.slug)) {
      await db.delete(storeProducts)
        .where(eq(storeProducts.slug, existingProduct.slug));
    }
  }

  // Insert new products and update existing ones
  for (const product of ALL_PRODUCTS) {
    const existing_record = existing.find(p => p.slug === product.slug);
    
    if (existing_record) {
      // Update existing product if fields have changed
      await db.update(storeProducts)
        .set({
          name: product.name,
          description: product.description,
          category: product.category,
          purchaser: product.purchaser,
          coinPrice: product.coinPrice,
          usdPrice: product.usdPrice,
          stripePriceId: product.stripePriceId || null,
          metadata: product.metadata,
          sortOrder: product.sortOrder,
        })
        .where(eq(storeProducts.slug, product.slug));
    } else {
      // Insert new product
      await db.insert(storeProducts).values(product);
    }
  }

  console.log('[PaymentSystem] Seeded store products: replaced boost tiers, added new romance and cosmetic items, updated venue packages');
}
