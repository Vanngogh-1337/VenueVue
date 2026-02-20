import { getUncachableStripeClient, getStripeSync } from './stripeClient';
import { db } from './db';
import { storeProducts } from '@shared/schema';
import { eq } from 'drizzle-orm';

const STRIPE_PRODUCTS = [
  {
    slug: 'coin_pack_25',
    name: '25 Coins',
    description: 'A small pack of 25 coins',
    unitAmountCents: 199,
    coinAmount: 25,
    category: 'coin_pack',
  },
  {
    slug: 'coin_pack_100',
    name: '100 Coins',
    description: 'Get 100 coins to spend on boosts and stories',
    unitAmountCents: 499,
    coinAmount: 100,
    category: 'coin_pack',
  },
  {
    slug: 'coin_pack_500',
    name: '500 Coins',
    description: 'Get 500 coins — best value!',
    unitAmountCents: 1999,
    coinAmount: 500,
    category: 'coin_pack',
  },
  {
    slug: 'venue_happy_hour',
    name: 'Happy Hour Blast',
    description: 'Broadcast a happy hour announcement to checked-in users',
    unitAmountCents: 999,
    category: 'venue_incentive',
  },
  {
    slug: 'venue_featured_spot',
    name: 'Featured Spot',
    description: 'Get featured prominently for 24 hours',
    unitAmountCents: 2499,
    category: 'venue_incentive',
  },
  {
    slug: 'venue_event_boost',
    name: 'Event Boost',
    description: 'Boost your event visibility for 12 hours',
    unitAmountCents: 1499,
    category: 'venue_incentive',
  },
  {
    slug: 'venue_welcome_drink',
    name: 'Welcome Drink Voucher',
    description: 'Offer welcome drink vouchers to attract visitors',
    unitAmountCents: 499,
    category: 'venue_incentive',
  },
  {
    slug: 'credit_pack_120',
    name: '120 Credits',
    description: 'A starter pack of 120 credits',
    unitAmountCents: 216,
    coinAmount: 120,
    category: 'coin_pack',
  },
  {
    slug: 'credit_pack_350',
    name: '350 Credits',
    description: 'Get 350 credits for boosts, gifts and more',
    unitAmountCents: 542,
    coinAmount: 350,
    category: 'coin_pack',
  },
  {
    slug: 'credit_pack_800',
    name: '800 Credits',
    description: 'Get 800 credits — great value',
    unitAmountCents: 1086,
    coinAmount: 800,
    category: 'coin_pack',
  },
  {
    slug: 'credit_pack_1700',
    name: '1700 Credits',
    description: 'Get 1700 credits — popular choice',
    unitAmountCents: 2173,
    coinAmount: 1700,
    category: 'coin_pack',
  },
  {
    slug: 'credit_pack_4500',
    name: '4500 Credits',
    description: 'Get 4500 credits — best value!',
    unitAmountCents: 5434,
    coinAmount: 4500,
    category: 'coin_pack',
  },
];

export async function createStripeProducts(): Promise<{ created: string[]; skipped: string[]; updated: string[]; errors: string[] }> {
  const stripe = await getUncachableStripeClient();
  const created: string[] = [];
  const skipped: string[] = [];
  const updated: string[] = [];
  const errors: string[] = [];

  const existingProducts = await stripe.products.list({ limit: 100, active: true });
  const slugToProduct = new Map<string, string>();
  for (const prod of existingProducts.data) {
    if (prod.metadata?.slug) {
      slugToProduct.set(prod.metadata.slug, prod.id);
    }
  }

  for (const item of STRIPE_PRODUCTS) {
    try {
      if (slugToProduct.has(item.slug)) {
        console.log(`[StripeProducts] "${item.name}" already exists in Stripe with slug "${item.slug}"`);
        skipped.push(item.slug);
        continue;
      }

      const product = await stripe.products.create({
        name: item.name,
        description: item.description,
        metadata: { slug: item.slug },
      });

      const price = await stripe.prices.create({
        product: product.id,
        currency: 'usd',
        unit_amount: item.unitAmountCents,
      });

      slugToProduct.set(item.slug, product.id);
      console.log(`[StripeProducts] Created "${item.name}" → product=${product.id}, price=${price.id}`);
      created.push(item.slug);
    } catch (err: any) {
      console.error(`[StripeProducts] Error creating "${item.name}":`, err.message);
      errors.push(`${item.slug}: ${err.message}`);
    }
  }

  try {
    console.log('[StripeProducts] Syncing Stripe data to local DB...');
    const sync = await getStripeSync();
    if (typeof sync.sync === 'function') {
      await sync.sync();
    } else if (typeof sync.syncAll === 'function') {
      await sync.syncAll();
    }
    console.log('[StripeProducts] Sync complete');
  } catch (err: any) {
    console.warn('[StripeProducts] Stripe sync skipped:', err.message);
  }

  for (const item of STRIPE_PRODUCTS) {
    try {
      const productId = slugToProduct.get(item.slug);
      if (!productId) {
        console.warn(`[StripeProducts] No Stripe product found for slug="${item.slug}", skipping DB update`);
        continue;
      }

      const prices = await stripe.prices.list({ product: productId, active: true, limit: 1 });
      const priceId = prices.data[0]?.id;

      if (!priceId) {
        console.warn(`[StripeProducts] No active price found for product="${productId}" (slug="${item.slug}")`);
        continue;
      }

      const existingRow = await db.select().from(storeProducts).where(eq(storeProducts.slug, item.slug));

      if (existingRow.length === 0 && item.category === 'coin_pack') {
        await db.insert(storeProducts).values({
          slug: item.slug,
          name: item.name,
          description: item.description,
          category: item.category,
          coinPrice: null,
          usdPrice: item.unitAmountCents,
          stripePriceId: priceId,
          purchaser: 'both',
          metadata: JSON.stringify({ coin_amount: (item as any).coinAmount || 0 }),
          sortOrder: item.slug === 'coin_pack_25' ? 9 : undefined,
          active: true,
        });
        console.log(`[StripeProducts] Inserted new store_product slug="${item.slug}" with stripePriceId="${priceId}"`);
        updated.push(item.slug);
      } else if (existingRow.length > 0) {
        await db.update(storeProducts)
          .set({ stripePriceId: priceId, usdPrice: item.unitAmountCents })
          .where(eq(storeProducts.slug, item.slug));
        console.log(`[StripeProducts] Updated store_products slug="${item.slug}" → stripePriceId="${priceId}"`);
        updated.push(item.slug);
      }
    } catch (err: any) {
      console.error(`[StripeProducts] Error updating store_products for "${item.slug}":`, err.message);
      errors.push(`db_update_${item.slug}: ${err.message}`);
    }
  }

  return { created, skipped, updated, errors };
}
