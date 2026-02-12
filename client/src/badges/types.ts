export type BadgeRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type BadgeCategory = 'onboarding' | 'exploration' | 'social' | 'dating' | 'business' | 'academic' | 'creator' | 'safety' | 'streaks' | 'venue' | 'milestone';

export interface BadgeCriteria {
  type: 'registration' | 'checkin_count' | 'venue_checkin_count' | 'first_wave' | 'first_dm' | 'first_match' | 'city_checkin' | 'story_upload' | 'video_upload' | 'photo_count' | 'dm_received' | 'reaction_received' | 'follow' | 'settings_change' | 'report_submitted' | 'safety_complete' | 'profile_complete' | 'badge_pinned' | 'weekend_checkin' | 'morning_checkin' | 'night_checkin' | 'streak' | 'business_match' | 'academic_match' | 'rose_sent' | 'rose_received' | 'match_streak' | 'endorsement' | 'portfolio_share' | 'filter_used' | 'venue_repost' | 'saved_venue' | 'group_join' | 'manual';
  threshold?: number;
  venueId?: number;
  city?: string;
}

export interface BadgeDefinition {
  key: string;
  name: string;
  description: string;
  iconName: string;
  imageUrl?: string;
  rarity: BadgeRarity;
  category: BadgeCategory;
  criteria: BadgeCriteria;
  howToEarn: string;
  isSystemLocked?: boolean;
}

export interface EarnedBadge {
  id: number;
  userId: number;
  badgeKey: string;
  earnedAt: string;
  metadata: Record<string, any> | null;
}

export interface VenueBadgeOwned {
  id: number;
  userId: number;
  badgeKey: string;
  earnedAt: string;
  venueBadgeId: number;
  source: string;
  metadata: Record<string, any> | null;
  listing?: {
    id: number;
    title: string;
    venueName: string;
    imageUrl: string;
    description: string | null;
  };
}
