import type { BadgeDefinition } from './types';
import logoImage from '@assets/Gemini_Generated_Image_1umytx1umytx1umy-removebg-preview_(1)_1769879349191.png';

export const BADGE_REGISTRY: BadgeDefinition[] = [
  {
    key: 'welcome',
    name: 'Welcome to VenueVue',
    description: 'Joined the VenueVue community',
    iconName: 'Sparkles',
    imageUrl: logoImage,
    rarity: 'common',
    category: 'milestone',
    criteria: { type: 'registration' },
    howToEarn: 'Create your VenueVue account',
  },
  {
    key: 'first_checkin',
    name: 'First Check-In',
    description: 'Checked into your first venue',
    iconName: 'MapPin',
    rarity: 'common',
    category: 'activity',
    criteria: { type: 'checkin_count', threshold: 1 },
    howToEarn: 'Check in at any venue',
  },
  {
    key: 'regular',
    name: 'Regular',
    description: 'A familiar face in the scene',
    iconName: 'Users',
    rarity: 'rare',
    category: 'activity',
    criteria: { type: 'checkin_count', threshold: 5 },
    howToEarn: 'Check in at 5 different times',
  },
  {
    key: 'local_legend',
    name: 'Local Legend',
    description: 'A true VenueVue veteran',
    iconName: 'Crown',
    rarity: 'legendary',
    category: 'activity',
    criteria: { type: 'checkin_count', threshold: 25 },
    howToEarn: 'Check in 25 times total',
  },
  {
    key: 'first_wave',
    name: 'First Wave',
    description: 'Sent your first wave to someone',
    iconName: 'Hand',
    rarity: 'common',
    category: 'social',
    criteria: { type: 'first_wave' },
    howToEarn: 'Send a wave reaction to another user',
  },
  {
    key: 'first_dm',
    name: 'First DM',
    description: 'Started your first conversation',
    iconName: 'MessageCircle',
    rarity: 'common',
    category: 'social',
    criteria: { type: 'first_dm' },
    howToEarn: 'Send a direct message to someone',
  },
  {
    key: 'first_match',
    name: 'First Match',
    description: 'Made your first mutual match',
    iconName: 'Heart',
    rarity: 'rare',
    category: 'social',
    criteria: { type: 'first_match' },
    howToEarn: 'Get a mutual match in dating mode',
  },
  {
    key: 'stuttgart_starter',
    name: 'Stuttgart Starter',
    description: 'Checked in within Stuttgart',
    iconName: 'Flag',
    rarity: 'rare',
    category: 'location',
    criteria: { type: 'city_checkin', city: 'Stuttgart' },
    howToEarn: 'Check in at a venue in Stuttgart',
  },
];

export function getBadgeDefinition(key: string): BadgeDefinition | undefined {
  return BADGE_REGISTRY.find(b => b.key === key);
}

export function getBadgesByCategory(category: string): BadgeDefinition[] {
  return BADGE_REGISTRY.filter(b => b.category === category);
}
