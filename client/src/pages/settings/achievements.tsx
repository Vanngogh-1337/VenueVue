import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Search, Trophy, Filter, Lock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { BADGE_REGISTRY, getBadgeCount } from '@/badges/badgeRegistry';
import type { EarnedBadge, BadgeCategory, BadgeRarity } from '@/badges/types';
import BadgeChip from '@/ui/Badge/BadgeChip';
import BadgePopover from '@/ui/Badge/BadgePopover';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import SettingsLayout from '@/components/layouts/settings-layout';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const CATEGORIES: { value: string; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'exploration', label: 'Exploration' },
  { value: 'social', label: 'Social' },
  { value: 'dating', label: 'Dating' },
  { value: 'business', label: 'Business' },
  { value: 'academic', label: 'Academic' },
  { value: 'creator', label: 'Creator' },
  { value: 'safety', label: 'Safety' },
  { value: 'streaks', label: 'Streaks' },
  { value: 'venue', label: 'Venue' },
  { value: 'milestone', label: 'Milestone' },
];

const RARITIES: { value: string; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'common', label: 'Common' },
  { value: 'uncommon', label: 'Uncommon' },
  { value: 'rare', label: 'Rare' },
  { value: 'epic', label: 'Epic' },
  { value: 'legendary', label: 'Legendary' },
];

const RARITY_ORDER: Record<string, number> = {
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

type SortMode = 'newest' | 'rarity' | 'category';

export default function AchievementsSettings() {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedRarity, setSelectedRarity] = useState('all');
  const [sortMode, setSortMode] = useState<SortMode>('rarity');

  const { data: badgeData } = useQuery<{ success: boolean; badges: EarnedBadge[] }>({
    queryKey: ['/api/badges'],
  });

  const earnedBadges = badgeData?.badges || [];
  const earnedKeys = new Set(earnedBadges.map(b => b.badgeKey));
  earnedKeys.add('welcome');

  const earnedMap = useMemo(() => {
    const map = new Map<string, EarnedBadge>();
    earnedBadges.forEach(b => map.set(b.badgeKey, b));
    return map;
  }, [earnedBadges]);

  const totalBadges = getBadgeCount();
  const earnedCount = BADGE_REGISTRY.filter(b => earnedKeys.has(b.key)).length;
  const progressPercent = Math.round((earnedCount / totalBadges) * 100);

  const categoryBreakdown = useMemo(() => {
    const cats: Record<string, { total: number; earned: number }> = {};
    BADGE_REGISTRY.forEach(b => {
      if (!cats[b.category]) cats[b.category] = { total: 0, earned: 0 };
      cats[b.category].total++;
      if (earnedKeys.has(b.key)) cats[b.category].earned++;
    });
    return cats;
  }, [earnedKeys]);

  const filteredBadges = useMemo(() => {
    let badges = [...BADGE_REGISTRY];

    if (search.trim()) {
      const q = search.toLowerCase();
      badges = badges.filter(b =>
        b.name.toLowerCase().includes(q) || b.description.toLowerCase().includes(q)
      );
    }

    if (selectedCategory !== 'all') {
      badges = badges.filter(b => b.category === selectedCategory);
    }

    if (selectedRarity !== 'all') {
      badges = badges.filter(b => b.rarity === selectedRarity);
    }

    if (sortMode === 'rarity') {
      badges.sort((a, b) => (RARITY_ORDER[b.rarity] || 0) - (RARITY_ORDER[a.rarity] || 0));
    } else if (sortMode === 'category') {
      badges.sort((a, b) => a.category.localeCompare(b.category));
    } else if (sortMode === 'newest') {
      badges.sort((a, b) => {
        const aEarned = earnedKeys.has(a.key);
        const bEarned = earnedKeys.has(b.key);
        if (aEarned && !bEarned) return -1;
        if (!aEarned && bEarned) return 1;
        if (aEarned && bEarned) {
          const aDate = earnedMap.get(a.key)?.earnedAt || '';
          const bDate = earnedMap.get(b.key)?.earnedAt || '';
          return bDate.localeCompare(aDate);
        }
        return 0;
      });
    }

    return badges;
  }, [search, selectedCategory, selectedRarity, sortMode, earnedKeys, earnedMap]);

  return (
    <SettingsLayout>
      <div className="space-y-6" data-testid="settings-achievements">
        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl">
          <div className="flex items-center gap-3 mb-4">
            <Trophy className="h-6 w-6 text-amber-400" />
            <h2 className="text-lg font-semibold text-foreground">Achievements</h2>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-foreground">{earnedCount} / {totalBadges} Badges Earned</span>
              <span className="text-xs text-muted-foreground">{progressPercent}%</span>
            </div>
            <Progress value={progressPercent} className="h-2" />

            <ScrollArea className="w-full">
              <div className="flex gap-2 pb-1">
                {Object.entries(categoryBreakdown).map(([cat, { total, earned }]) => (
                  <Badge
                    key={cat}
                    variant="outline"
                    className="whitespace-nowrap text-[10px] border-white/10 text-muted-foreground"
                  >
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}: {earned}/{total}
                  </Badge>
                ))}
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>
          </div>
        </div>

        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl">
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search badges..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-[var(--surface-2)] border-[var(--border-soft)]"
              />
            </div>

            <ScrollArea className="w-full">
              <div className="flex gap-2 pb-1">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat.value}
                    onClick={() => setSelectedCategory(cat.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                      selectedCategory === cat.value
                        ? 'bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border border-[var(--neon-cyan)]/30'
                        : 'bg-[var(--surface-2)] text-[var(--text-2)] border border-[var(--border-soft)] hover:border-[var(--neon-cyan)]/30'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>

            <ScrollArea className="w-full">
              <div className="flex gap-2 pb-1">
                {RARITIES.map(r => (
                  <button
                    key={r.value}
                    onClick={() => setSelectedRarity(r.value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                      selectedRarity === r.value
                        ? 'bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border border-[var(--neon-cyan)]/30'
                        : 'bg-[var(--surface-2)] text-[var(--text-2)] border border-[var(--border-soft)] hover:border-[var(--neon-cyan)]/30'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>

            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={sortMode} onValueChange={(v) => setSortMode(v as SortMode)}>
                <SelectTrigger className="w-44 h-8 text-xs bg-[var(--surface-2)] border-[var(--border-soft)]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="rarity">Rarity (High to Low)</SelectItem>
                  <SelectItem value="category">Category</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl">
          <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-6 gap-3">
            {filteredBadges.map(badge => {
              const isEarned = earnedKeys.has(badge.key);
              const earned = earnedMap.get(badge.key);
              return (
                <BadgePopover
                  key={badge.key}
                  badge={badge}
                  earned={isEarned}
                  earnedAt={earned?.earnedAt}
                >
                  <div className="relative">
                    <BadgeChip
                      badge={badge}
                      earned={isEarned}
                      earnedAt={earned?.earnedAt}
                    />
                    {!isEarned && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-xl pointer-events-none">
                        <Lock className="h-4 w-4 text-muted-foreground/40" />
                      </div>
                    )}
                  </div>
                </BadgePopover>
              );
            })}
          </div>
          {filteredBadges.length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No badges match your filters
            </div>
          )}
        </div>
      </div>
    </SettingsLayout>
  );
}