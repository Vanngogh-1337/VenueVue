export type NotificationCategory = 'all' | 'messages' | 'social' | 'likes' | 'follows' | 'matches' | 'system' | 'admin';

export const NOTIFICATION_CATEGORIES: { key: NotificationCategory; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'messages', label: 'Messages' },
  { key: 'social', label: 'Social' },
  { key: 'likes', label: 'Likes' },
  { key: 'follows', label: 'Follows' },
  { key: 'matches', label: 'Matches' },
  { key: 'system', label: 'System' },
  { key: 'admin', label: 'Admin' },
];

export const TYPE_TO_CATEGORY: Record<string, NotificationCategory> = {
  message: 'messages',
  message_received: 'messages',
  message_request: 'messages',
  wave_received: 'social',
  sayhi_received: 'social',
  profile_view: 'social',
  like_received: 'likes',
  story_like: 'likes',
  post_like: 'likes',
  reaction: 'likes',
  follow_request: 'follows',
  follow_accepted: 'follows',
  new_follower: 'follows',
  match: 'matches',
  match_created: 'matches',
  system: 'system',
  safety: 'system',
  warning: 'system',
  boost_expiry: 'system',
  rsvp: 'system',
  moderation_flagged: 'admin',
  report_received: 'admin',
  gift_received: 'social',
};

export const TYPE_EMOJI: Record<string, string> = {
  message: '💬',
  message_received: '💬',
  message_request: '📩',
  wave_received: '👋',
  sayhi_received: '🙌',
  profile_view: '👁️',
  like_received: '❤️',
  story_like: '🌟',
  post_like: '👍',
  reaction: '❤️',
  follow_request: '🔔',
  follow_accepted: '✅',
  new_follower: '👤',
  match: '💕',
  match_created: '💕',
  system: '⚙️',
  safety: '🛡️',
  warning: '⚠️',
  boost_expiry: '🚀',
  rsvp: '🎟️',
  moderation_flagged: '🚩',
  report_received: '📋',
  gift_received: '🎁',
};

export const CATEGORY_ICON: Record<NotificationCategory, string> = {
  all: '🔔',
  messages: '💬',
  social: '👋',
  likes: '❤️',
  follows: '👤',
  matches: '💕',
  system: '⚙️',
  admin: '🛡️',
};

export function getCategoryForType(type: string): NotificationCategory {
  return TYPE_TO_CATEGORY[type] || 'system';
}

export function getEmojiForType(type: string): string {
  return TYPE_EMOJI[type] || '🔔';
}

export function getRouteForNotification(notification: { type: string; payload?: string | null }): string | null {
  try {
    const data = notification.payload ? JSON.parse(notification.payload) : null;
    switch (notification.type) {
      case 'message':
      case 'message_received':
        return data?.fromUserId ? `/chat/${data.fromUserId}` : '/inbox';
      case 'message_request':
        return '/inbox';
      case 'wave_received':
      case 'sayhi_received':
      case 'profile_view':
        return data?.userId ? `/u/${data.userId}` : '/venues';
      case 'like_received':
      case 'story_like':
      case 'post_like':
      case 'reaction':
        return '/inbox';
      case 'follow_request':
      case 'follow_accepted':
      case 'new_follower':
        return '/following';
      case 'match':
      case 'match_created':
        return '/matches';
      case 'rsvp':
        return data?.venueId ? `/venue/${data.venueId}` : '/venues';
      case 'gift_received':
        return '/gift-box';
      case 'boost_expiry':
        return '/store';
      case 'moderation_flagged':
      case 'report_received':
        return '/admin';
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export function formatNotificationTime(dateStr: string | Date | null | undefined): string {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}