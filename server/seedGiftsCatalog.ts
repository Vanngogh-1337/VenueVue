import { db } from './db';
import { giftsCatalog } from '@shared/schema';

export async function seedGiftsCatalog() {
  const existing = await db.select().from(giftsCatalog).limit(1);
  if (existing.length > 0) return;

  await db.insert(giftsCatalog).values([
    { giftId: 'rose', label: 'Rose', costCredits: 25, modeAllowlist: ['dating', 'social'], emoji: '🌹', isEnabled: true, isRomance: true },
    { giftId: 'drink', label: 'Drink', costCredits: 35, modeAllowlist: ['dating', 'social', 'business'], emoji: '🍸', isEnabled: true, isRomance: false },
    { giftId: 'coffee', label: 'Coffee', costCredits: 20, modeAllowlist: ['business', 'social', 'academic'], emoji: '☕', isEnabled: true, isRomance: false },
    { giftId: 'sticker', label: 'Sticker', costCredits: 15, modeAllowlist: ['dating', 'social', 'business'], emoji: '⭐', isEnabled: true, isRomance: false },
    { giftId: 'golden_rose', label: 'Golden Rose', costCredits: 100, modeAllowlist: ['dating'], emoji: '🏆', isEnabled: true, isRomance: true },
  ]);

  console.log('[GiftsCatalog] Seeded default gifts');
}
