export type BadgeRarity = 'common' | 'rare' | 'legendary';
export type BadgeCategory = 'activity' | 'location' | 'social' | 'milestone';

export interface BadgeCriteria {
  type: 'registration' | 'checkin_count' | 'venue_checkin_count' | 'first_wave' | 'first_dm' | 'first_match' | 'city_checkin';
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
