import { createClient } from '@supabase/supabase-js';

let supabaseClient: ReturnType<typeof createClient> | null = null;
let notificationChannel: any = null;
let configLoaded = false;
let configPromise: Promise<void> | null = null;

async function loadConfig() {
  if (configLoaded) return;
  if (configPromise) return configPromise;

  configPromise = (async () => {
    try {
      const res = await fetch('/api/config/public');
      if (res.ok) {
        const data = await res.json();
        if (data.supabaseUrl && data.supabaseAnonKey) {
          supabaseClient = createClient(data.supabaseUrl, data.supabaseAnonKey);
        }
      }
    } catch (err) {
      console.error('[RealtimeNotifications] Failed to load config:', err);
    }
    configLoaded = true;
  })();

  return configPromise;
}

function getClient() {
  return supabaseClient;
}

export async function subscribeToNotifications(userId: number, onNotification: (notification: any) => void) {
  await loadConfig();
  const client = getClient();
  if (!client) return;

  unsubscribeFromNotifications();

  notificationChannel = client
    .channel(`notifications:${userId}`)
    .on('broadcast', { event: 'new_notification' }, (payload) => {
      onNotification(payload.payload);
    })
    .subscribe();
}

export function unsubscribeFromNotifications() {
  if (notificationChannel) {
    notificationChannel.unsubscribe();
    notificationChannel = null;
  }
}

let typingChannels: Map<string, any> = new Map();

export async function broadcastTypingIndicator(channelKey: string, userId: number, isTyping: boolean) {
  await loadConfig();
  const client = getClient();
  if (!client) return;

  let channel = typingChannels.get(channelKey);
  if (!channel) {
    channel = client.channel(`typing:${channelKey}`);
    channel.subscribe();
    typingChannels.set(channelKey, channel);
  }

  channel.send({
    type: 'broadcast',
    event: 'typing',
    payload: { userId, isTyping }
  });
}

export async function subscribeToTyping(channelKey: string, onTyping: (data: {userId: number, isTyping: boolean}) => void) {
  await loadConfig();
  const client = getClient();
  if (!client) return () => {};

  const channel = client
    .channel(`typing:${channelKey}`)
    .on('broadcast', { event: 'typing' }, (payload) => {
      onTyping(payload.payload);
    })
    .subscribe();

  typingChannels.set(channelKey, channel);

  return () => {
    channel.unsubscribe();
    typingChannels.delete(channelKey);
  };
}
