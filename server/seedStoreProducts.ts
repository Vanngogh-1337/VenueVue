import { db } from './db';
import { storeProducts } from '@shared/schema';

export async function seedDefaultProducts() {
  const existing = await db.select().from(storeProducts);
  if (existing.length > 0) return;

  await db.insert(storeProducts).values([
    {
      slug: 'boost_5min',
      name: 'Profile Boost',
      description: 'Appear at the top of the venue list for 5 minutes',
      category: 'boost',
      coinPrice: 10,
      metadata: JSON.stringify({ duration_minutes: 5 }),
      sortOrder: 1,
    },
    {
      slug: 'boost_15min',
      name: 'Super Boost',
      description: 'Appear at the top for 15 minutes with a glow effect',
      category: 'boost',
      coinPrice: 25,
      metadata: JSON.stringify({ duration_minutes: 15 }),
      sortOrder: 2,
    },
    {
      slug: 'story_pack_3',
      name: 'Story Pack (3)',
      description: '3 extra story slots for tonight',
      category: 'story_pack',
      coinPrice: 15,
      metadata: JSON.stringify({ story_count: 3 }),
      sortOrder: 3,
    },
    {
      slug: 'story_pack_10',
      name: 'Story Pack (10)',
      description: '10 extra story slots for tonight',
      category: 'story_pack',
      coinPrice: 40,
      metadata: JSON.stringify({ story_count: 10 }),
      sortOrder: 4,
    },
    {
      slug: 'coin_pack_100',
      name: '100 Coins',
      description: 'Get 100 coins to spend on boosts and stories',
      category: 'coin_pack',
      coinPrice: null,
      stripePriceId: null,
      metadata: JSON.stringify({ coin_amount: 100 }),
      sortOrder: 10,
    },
    {
      slug: 'coin_pack_500',
      name: '500 Coins',
      description: 'Get 500 coins — best value!',
      category: 'coin_pack',
      coinPrice: null,
      stripePriceId: null,
      metadata: JSON.stringify({ coin_amount: 500 }),
      sortOrder: 11,
    },
  ]);

  console.log('[PaymentSystem] Seeded default store products');
}
