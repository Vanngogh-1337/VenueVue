import { apiRequest } from '@/lib/queryClient';
import { queryClient } from '@/lib/queryClient';

export async function tryAwardBadge(badgeKey: string, metadata?: Record<string, any>): Promise<boolean> {
  try {
    const res = await apiRequest('POST', '/api/badges/award', {
      badgeKey,
      metadata: metadata || null,
    });
    const data = await res.json();
    if (data.success && !data.alreadyEarned) {
      queryClient.invalidateQueries({ queryKey: ['/api/badges'] });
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
  await tryAwardBadge('regular', metadata);
  await tryAwardBadge('local_legend', metadata);
  if (metadata?.city === 'Stuttgart') {
    await tryAwardBadge('stuttgart_starter', metadata);
  }
}

export async function tryAwardWelcomeBadge(): Promise<void> {
  await tryAwardBadge('welcome');
}

export async function tryAwardWaveBadge(): Promise<void> {
  await tryAwardBadge('first_wave');
}

export async function tryAwardDMBadge(): Promise<void> {
  await tryAwardBadge('first_dm');
}

export async function tryAwardMatchBadge(): Promise<void> {
  await tryAwardBadge('first_match');
}
