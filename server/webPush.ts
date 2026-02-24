// @ts-ignore - web-push lacks proper TS declarations
import webPush from 'web-push';
import { db } from './db';
import { pushSubscriptions } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { encrypt, decrypt } from './encryption';

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || 'mailto:admin@venuevue.social';

let _initialized = false;

export function initWebPush() {
  if (_initialized || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
      console.log('[WebPush] VAPID keys not configured, push notifications disabled');
    }
    return;
  }
  webPush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  _initialized = true;
  console.log('[WebPush] Initialized with VAPID keys');
}

export function getVapidPublicKey(): string | null {
  return VAPID_PUBLIC_KEY || null;
}

export async function saveSubscription(userId: number, subscription: { endpoint: string; keys: { p256dh: string; auth: string } }) {
  const existing = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, subscription.endpoint));
  if (existing.length > 0) {
    return existing[0];
  }
  const [result] = await db.insert(pushSubscriptions).values({
    userId,
    endpoint: subscription.endpoint,
    p256dh: subscription.keys.p256dh,
    auth: encrypt(subscription.keys.auth),
  }).returning();
  return result;
}

export async function removeSubscription(endpoint: string) {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}

export async function sendPushToUser(userId: number, payload: { title: string; body: string; icon?: string; url?: string; data?: Record<string, string> }) {
  if (_initialized) {
    const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));

    const payloadStr = JSON.stringify(payload);

    for (const sub of subs) {
      try {
        await webPush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: decrypt(sub.auth) }
          },
          payloadStr
        );
      } catch (err: any) {
        if (err.statusCode === 404 || err.statusCode === 410) {
          await removeSubscription(sub.endpoint);
        } else {
          console.error('[WebPush] Send error:', err.message);
        }
      }
    }
  }

  try {
    const { sendFcmToUser } = await import('./firebasePush');
    await sendFcmToUser(userId, payload);
  } catch (err: any) {
    console.error('[WebPush] FCM fallback error:', err.message);
  }
}

export function isWebPushEnabled(): boolean {
  return _initialized;
}
