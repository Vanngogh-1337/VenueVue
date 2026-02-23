import { getStripeSync, getUncachableStripeClient } from './stripeClient';
import { db } from './db';
import { storeProducts, purchases, walletLedger, wallets, checkIns, proBadgeSlots, venueEntitlements, venueBoosts, venues } from '@shared/schema';
import { eq, and, sql } from 'drizzle-orm';

async function fulfillCheckoutSession(sessionId: string): Promise<void> {
  try {
    const stripe = await getUncachableStripeClient();
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['line_items', 'line_items.data.price']
    });

    if (session.payment_status !== 'paid') {
      console.log(`[Fulfillment] Session ${sessionId} not paid (status: ${session.payment_status}), skipping`);
      return;
    }

    const userId = session.metadata?.userId ? parseInt(session.metadata.userId) : null;
    const productSlug = session.metadata?.productSlug;

    if (!userId || !productSlug) {
      console.error(`[Fulfillment] Missing metadata on session ${sessionId}: userId=${userId}, slug=${productSlug}`);
      return;
    }

    const [existingPurchase] = await db.select().from(purchases)
      .where(eq(purchases.stripeSessionId, sessionId));
    if (existingPurchase && existingPurchase.status === 'completed') {
      console.log(`[Fulfillment] Session ${sessionId} already fulfilled, skipping`);
      return;
    }

    const [product] = await db.select().from(storeProducts)
      .where(eq(storeProducts.slug, productSlug));
    if (!product) {
      console.error(`[Fulfillment] Product not found for slug: ${productSlug}`);
      return;
    }

    const amountCents = session.amount_total || product.usdPrice || 0;
    const currency = (session.currency || 'usd').toUpperCase();

    if (existingPurchase) {
      await db.update(purchases).set({
        status: 'completed',
        stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
        fulfilledAt: new Date(),
      }).where(eq(purchases.id, existingPurchase.id));
    } else {
      await db.insert(purchases).values({
        userId,
        productSlug,
        productName: product.name,
        priceCents: amountCents,
        currency,
        provider: 'stripe',
        stripeSessionId: sessionId,
        stripePaymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
        status: 'completed',
        fulfilledAt: new Date(),
        metadata: JSON.stringify({ category: product.category, stripePriceId: session.line_items?.data?.[0]?.price?.id }),
      });
    }

    const meta = product.metadata ? JSON.parse(product.metadata) : {};

    if (product.category === 'coin_pack' || product.category === 'credit_pack') {
      const coinAmount = meta.coin_amount || 0;
      if (coinAmount > 0) {
        const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId));
        const currentBalance = wallet?.balance || 0;
        const newBalance = currentBalance + coinAmount;

        if (wallet) {
          await db.update(wallets).set({
            balance: newBalance,
            lifetimeEarned: sql`${wallets.lifetimeEarned} + ${coinAmount}`,
          }).where(eq(wallets.userId, userId));
        } else {
          await db.insert(wallets).values({
            userId,
            balance: coinAmount,
            lifetimeEarned: coinAmount,
            lifetimeSpent: 0,
          });
        }

        await db.insert(walletLedger).values({
          userId,
          type: 'credit',
          amount: coinAmount,
          reason: 'purchase',
          itemType: 'coin_pack',
          referenceId: sessionId,
          balanceAfter: newBalance,
          provider: 'stripe',
        });

        console.log(`[Fulfillment] Credited ${coinAmount} coins to user ${userId} for ${productSlug}`);
      }
    } else if (product.category === 'boost') {
      const durationMinutes = meta.duration_minutes || 30;
      const now = new Date();
      const boostExpiry = new Date(now.getTime() + durationMinutes * 60 * 1000);
      const sessionIdStr = userId.toString();

      const [checkIn] = await db.select().from(checkIns)
        .where(eq(checkIns.sessionId, sessionIdStr));

      if (checkIn) {
        await db.update(checkIns).set({
          boosted: true,
          boostExpiry,
        }).where(eq(checkIns.id, checkIn.id));
        console.log(`[Fulfillment] Activated ${durationMinutes}min boost for user ${userId}`);
      } else {
        console.log(`[Fulfillment] User ${userId} not checked in, boost will activate on next check-in`);
      }
    } else if (product.category === 'pro_badge_slot') {
      const slotIndex = parseInt(session.metadata?.slotIndex || '0');
      try {
        await db.insert(proBadgeSlots).values({
          userId,
          slotIndex,
          purchaseId: existingPurchase?.id || null,
          status: 'empty',
        }).onConflictDoNothing();
        console.log(`[Fulfillment] Created pro badge slot ${slotIndex} for user ${userId}`);
      } catch (err: any) {
        if (!err.message?.includes('unique') && !err.message?.includes('duplicate')) {
          console.error('[Fulfillment] Error creating pro badge slot:', err.message);
        }
      }
    } else if (product.category === 'venue_incentive') {
      const venueId = session.metadata?.venueId ? parseInt(session.metadata.venueId) : null;
      const incentiveType = meta.type || 'boost';
      const durationHours = meta.duration_hours || 1;

      if (!venueId) {
        console.error(`[Fulfillment] venue_incentive missing venueId in metadata for session ${sessionId}`);
      } else {
        const [venue] = await db.select().from(venues).where(eq(venues.id, venueId));
        if (!venue) {
          console.error(`[Fulfillment] Venue ${venueId} not found for incentive ${productSlug}`);
        } else {
          if (incentiveType === 'boost' || incentiveType === 'featured') {
            const now = new Date();
            const endAt = new Date(now.getTime() + durationHours * 60 * 60 * 1000);

            await db.insert(venueBoosts).values({
              venueId,
              createdByUserId: userId,
              status: 'ACTIVE',
              startAt: now,
              endAt,
              durationMinutes: durationHours * 60,
              radiusKm: 5,
              mode: 'SOCIAL',
              promoType: incentiveType === 'featured' ? 'FEATURED_TONIGHTS_LOOK' : 'CUSTOM',
              promoTitle: product.name,
              promoDetails: product.description,
              impressionsCap: 5000,
              approvalsRequired: false,
            });

            const [entitlement] = await db.select().from(venueEntitlements).where(eq(venueEntitlements.venueId, venueId));
            if (entitlement) {
              await db.update(venueEntitlements).set({
                boostCreditsLifetime: sql`${venueEntitlements.boostCreditsLifetime} + 1`,
                lastPurchaseAt: now,
                updatedAt: now,
              }).where(eq(venueEntitlements.venueId, venueId));
            } else {
              await db.insert(venueEntitlements).values({
                venueId,
                boostCreditsBalance: 0,
                boostCreditsLifetime: 1,
                lastPurchaseAt: now,
              });
            }

            console.log(`[Fulfillment] Activated venue ${incentiveType} for venue ${venueId} (${venue.name}), duration: ${durationHours}h`);
          } else {
            console.log(`[Fulfillment] Applied venue incentive type="${incentiveType}" for venue ${venueId} (${venue.name}), product=${productSlug}`);
          }
        }
      }
    }

    console.log(`[Fulfillment] Completed: user=${userId}, product=${productSlug}, amount=${amountCents}c ${currency}`);
  } catch (error) {
    console.error(`[Fulfillment] Error for session ${sessionId}:`, error);
  }
}

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: Payload must be a Buffer. ' +
        'Received type: ' + typeof payload + '. ' +
        'This usually means express.json() parsed the body before reaching this handler. ' +
        'FIX: Ensure webhook route is registered BEFORE app.use(express.json()).'
      );
    }

    const sync = await getStripeSync();
    await sync.processWebhook(payload, signature);

    try {
      const event = JSON.parse(payload.toString());

      if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        console.log(`[Webhook] checkout.session.completed: ${session.id}`);
        await fulfillCheckoutSession(session.id);
      } else if (event.type === 'payment_intent.succeeded') {
        console.log(`[Webhook] payment_intent.succeeded: ${event.data.object.id}`);
      } else if (event.type === 'charge.refunded') {
        const charge = event.data.object;
        const paymentIntentId = charge.payment_intent;
        if (paymentIntentId) {
          const [purchase] = await db.select().from(purchases)
            .where(eq(purchases.stripePaymentIntentId, paymentIntentId));
          if (purchase) {
            await db.update(purchases).set({ status: 'refunded' }).where(eq(purchases.id, purchase.id));
            console.log(`[Webhook] Marked purchase ${purchase.id} as refunded`);
          }
        }
      }
    } catch (parseError) {
      console.error('[Webhook] Error processing fulfillment:', parseError);
    }
  }
}
