import { getUncachableStripeClient, getStripeSync } from './stripeClient';
import { db } from './db';
import { storeProducts } from '@shared/schema';
import { eq } from 'drizzle-orm';

const STRIPE_PRODUCTS = [
  {
    slug: 'coin_pack_100',
    name: '100 Coins',
    description: 'Get 100 coins to spend on boosts and stories',
    unitAmountCents: 499,
  },
  {
    slug: 'coin_pack_500',
    name: '500 Coins',
    description: 'Get 500 coins — best value!',
    unitAmountCents: 1999,
  },
  {
    slug: 'venue_happy_hour',
    name: 'Happy Hour Blast',
    description: 'Broadcast a happy hour announcement to checked-in users',
    unitAmountCents: 999,
  },
  {
    slug: 'venue_featured_spot',
    name: 'Featured Spot',
    description: 'Get featured prominently for 24 hours',
    unitAmountCents: 2499,
  },
  {
    slug: 'venue_event_boost',
    name: 'Event Boost',
    description: 'Boost your event visibility for 12 hours',
    unitAmountCents: 1499,
  },
  {
    slug: 'venue_welcome_drink',
    name: 'Welcome Drink Voucher',
    description: 'Offer welcome drink vouchers to attract visitors',
    unitAmountCents: 499,
  },
];

export async function createStripeProducts(): Promise<{ created: string[]; skipped: string[]; errors: string[] }> {
  const stripe = await getUncachableStripeClient();
  const created: string[] = [];
  const skipped: string[] = [];
  const errors: string[] = [];

  const existingProducts = await stripe.products.list({ limit: 100, active: true });
  const existingSlugs = new Set<string>();
  for (const prod of existingProducts.data) {
    if (prod.metadata?.slug) {
      existingSlugs.add(prod.metadata.slug);
    }
  }

  for (const item of STRIPE_PRODUCTS) {
    try {
      if (existingSlugs.has(item.slug)) {
        console.log(`[StripeProducts] Skipping "${item.name}" — already exists with slug "${item.slug}"`);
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
    await sync.syncAll();
    console.log('[StripeProducts] Sync complete');
  } catch (err: any) {
    console.error('[StripeProducts] Sync error:', err.message);
    errors.push(`sync: ${err.message}`);
  }

  const allProducts = await stripe.products.list({ limit: 100, active: true });
  const slugToProductId = new Map<string, string>();
  for (const prod of allProducts.data) {
    if (prod.metadata?.slug) {
      slugToProductId.set(prod.metadata.slug, prod.id);
    }
  }

  for (const item of STRIPE_PRODUCTS) {
    try {
      const productId = slugToProductId.get(item.slug);
      if (!productId) continue;

      const prices = await stripe.prices.list({ product: productId, active: true, limit: 1 });
      const priceId = prices.data[0]?.id;

      if (priceId) {
        await db.update(storeProducts)
          .set({ stripePriceId: priceId })
          .where(eq(storeProducts.slug, item.slug));
        console.log(`[StripeProducts] Updated store_products slug="${item.slug}" → stripePriceId="${priceId}"`);
      }
    } catch (err: any) {
      console.error(`[StripeProducts] Error updating store_products for "${item.slug}":`, err.message);
      errors.push(`db_update_${item.slug}: ${err.message}`);
    }
  }

  return { created, skipped, errors };
}
