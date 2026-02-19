import { apiRequest } from '@/lib/queryClient';
import { queryClient } from '@/lib/queryClient';
import { BADGE_REGISTRY } from './badgeRegistry';

let toastFn: ((opts: { title: string; description?: string }) => void) | null = null;

export function registerBadgeToast(fn: (opts: { title: string; description?: string }) => void) {
  toastFn = fn;
}

export async function tryAwardBadge(badgeKey: string, metadata?: Record<string, any>): Promise<boolean> {
  try {
    const res = await apiRequest('POST', '/api/badges/award', {
      badgeKey,
      metadata: metadata || null,
    });
    const data = await res.json();
    if (data.success && !data.alreadyEarned) {
      queryClient.invalidateQueries({ queryKey: ['/api/badges'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      const badge = BADGE_REGISTRY.find(b => b.key === badgeKey);
      if (toastFn) {
        toastFn({
          title: `🏆 Trophy Earned: ${badge?.name || badgeKey}`,
          description: badge?.description || 'You unlocked a new trophy!',
        });
      }
      return true;
    }
    return false;
  } catch (error) {
    console.error(`[BadgeService] Failed to award badge: ${badgeKey}`, error);
    return false;
  }
}

export async function tryAwardCheckInBadges(metadata?: { venueId?: number; city?: string }): Promise<void> {
  await tryAwardBadge('first_checkin', metadata);
  await tryAwardBadge('checkin_5', metadata);
  await tryAwardBadge('checkin_25', metadata);
  await tryAwardBadge('checkin_100', metadata);
  if (metadata?.city) {
    await tryAwardBadge('new_city_checkin', metadata);
  }
  const now = new Date();
  const day = now.getDay();
  if (day === 5 || day === 6) {
    await tryAwardBadge('weekend_warrior', metadata);
  }
  const hour = now.getHours();
  if (hour < 9) {
    await tryAwardBadge('early_bird', metadata);
  }
  if (hour >= 23) {
    await tryAwardBadge('night_owl', metadata);
  }
}

export async function tryAwardWelcomeBadge(): Promise<void> {
  await tryAwardBadge('welcome');
}

export async function tryAwardWaveBadge(): Promise<void> {
  await tryAwardBadge('first_wave');
}

export async function tryAwardDMBadge(): Promise<void> {
  await tryAwardBadge('first_dm_sent');
}

export async function tryAwardMatchBadge(): Promise<void> {
  await tryAwardBadge('first_mutual_match');
}

export async function tryAwardStoryBadge(isVideo?: boolean): Promise<void> {
  await tryAwardBadge('first_story_upload');
  if (isVideo) {
    await tryAwardBadge('first_video_story');
  }
}

export async function tryAwardProfileBadge(): Promise<void> {
  await tryAwardBadge('profile_published');
}

export async function tryAwardFollowBadge(): Promise<void> {
  await tryAwardBadge('first_follow');
}

export async function tryAwardSettingsBadge(): Promise<void> {
  await tryAwardBadge('first_settings_customization');
}

export async function tryAwardReactionBadge(): Promise<void> {
  await tryAwardBadge('first_reaction');
  await tryAwardBadge('first_hello');
}

export async function tryAwardReportBadge(): Promise<void> {
  await tryAwardBadge('report_submitted');
}

export async function tryAwardLikeBadge(): Promise<void> {
  await tryAwardBadge('first_like');
}

export async function tryAwardBadgePinned(): Promise<void> {
  await tryAwardBadge('first_badge_pinned');
}
