import { apiRequest } from './queryClient';

let _vapidKey: string | null = null;

async function getVapidKey(): Promise<string | null> {
  if (_vapidKey) return _vapidKey;
  try {
    const res = await fetch('/api/config/public');
    if (res.ok) {
      const data = await res.json();
      _vapidKey = data.vapidPublicKey || null;
    }
  } catch (err) {
    console.error('[PushNotifications] Failed to get VAPID key:', err);
  }
  return _vapidKey;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function isPushSupported(): Promise<boolean> {
  return 'serviceWorker' in navigator && 'PushManager' in window;
}

export async function isPushSubscribed(): Promise<boolean> {
  if (!await isPushSupported()) return false;
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  return !!subscription;
}

export async function subscribeToPush(): Promise<boolean> {
  try {
    if (!await isPushSupported()) return false;

    const vapidKey = await getVapidKey();
    if (!vapidKey) {
      console.log('[PushNotifications] No VAPID key available');
      return false;
    }

    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidKey),
    });

    await apiRequest('POST', '/api/push/subscribe', {
      subscription: subscription.toJSON(),
    });

    return true;
  } catch (err) {
    console.error('[PushNotifications] Subscribe error:', err);
    return false;
  }
}

export async function unsubscribeFromPush(): Promise<boolean> {
  try {
    if (!await isPushSupported()) return false;

    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();

    if (subscription) {
      await apiRequest('POST', '/api/push/unsubscribe', {
        endpoint: subscription.endpoint,
      });
      await subscription.unsubscribe();
    }

    return true;
  } catch (err) {
    console.error('[PushNotifications] Unsubscribe error:', err);
    return false;
  }
}
