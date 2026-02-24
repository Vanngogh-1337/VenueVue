import { db } from './db';
import { fcmTokens } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { encrypt, decrypt } from './encryption';

let _firebaseInitialized = false;
let _messaging: any = null;

export async function initFirebasePush() {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    console.log('[FCM] Firebase credentials not configured, FCM push disabled');
    return;
  }

  try {
    const firebaseAdmin = await import('firebase-admin');
    const { getMessaging } = await import('firebase-admin/messaging');

    const formattedKey = privateKey.replace(/\\n/g, '\n');

    firebaseAdmin.default.initializeApp({
      credential: firebaseAdmin.default.credential.cert({
        projectId,
        clientEmail,
        privateKey: formattedKey,
      }),
    });

    _messaging = getMessaging();
    _firebaseInitialized = true;
    console.log('[FCM] Firebase Admin SDK initialized successfully');
  } catch (err: any) {
    console.error('[FCM] Failed to initialize Firebase Admin SDK:', err.message);
    _firebaseInitialized = false;
  }
}

export function isFirebasePushEnabled(): boolean {
  return _firebaseInitialized;
}

export async function sendFcmToUser(
  userId: number,
  payload: { title: string; body: string; icon?: string; url?: string; data?: Record<string, string> }
) {
  if (!_firebaseInitialized || !_messaging) return;

  try {
    const tokens = await db.select().from(fcmTokens).where(eq(fcmTokens.userId, userId));

    if (tokens.length === 0) return;

    for (const tokenRecord of tokens) {
      try {
        const decryptedToken = decrypt(tokenRecord.token);
        await _messaging.send({
          token: decryptedToken,
          notification: {
            title: payload.title,
            body: payload.body,
            ...(payload.icon ? { imageUrl: payload.icon } : {}),
          },
          data: {
            ...(payload.url ? { url: payload.url } : {}),
            ...(payload.data || {}),
          },
          webpush: payload.url ? {
            fcmOptions: {
              link: payload.url,
            },
          } : undefined,
        });

        await db.update(fcmTokens)
          .set({ lastUsedAt: new Date() })
          .where(eq(fcmTokens.id, tokenRecord.id));
      } catch (sendErr: any) {
        const errorCode = sendErr?.code || sendErr?.errorInfo?.code || '';
        if (
          errorCode === 'messaging/registration-token-not-registered' ||
          errorCode === 'messaging/invalid-registration-token' ||
          errorCode === 'messaging/invalid-argument'
        ) {
          console.log(`[FCM] Removing invalid token for user ${userId}: ${errorCode}`);
          await db.delete(fcmTokens).where(eq(fcmTokens.id, tokenRecord.id));
        } else {
          console.error(`[FCM] Send error for user ${userId}:`, sendErr.message || sendErr);
        }
      }
    }
  } catch (err: any) {
    console.error('[FCM] sendFcmToUser error:', err.message);
  }
}

export async function saveFcmToken(userId: number, token: string, platform: string = 'web', deviceId?: string) {
  try {
    const existing = await db.select().from(fcmTokens).where(eq(fcmTokens.token, token));

    if (existing.length > 0) {
      await db.update(fcmTokens)
        .set({ userId, lastUsedAt: new Date(), platform, ...(deviceId ? { deviceId } : {}) })
        .where(eq(fcmTokens.token, token));
      return existing[0];
    }

    const [result] = await db.insert(fcmTokens).values({
      userId,
      token,
      platform,
      ...(deviceId ? { deviceId } : {}),
    }).returning();

    return result;
  } catch (err: any) {
    console.error('[FCM] saveFcmToken error:', err.message);
    return null;
  }
}

export async function removeFcmToken(token: string) {
  try {
    await db.delete(fcmTokens).where(eq(fcmTokens.token, token));
  } catch (err: any) {
    console.error('[FCM] removeFcmToken error:', err.message);
  }
}
