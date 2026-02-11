import { useQuery } from '@tanstack/react-query';
import { Award, ChevronRight } from 'lucide-react';
import { BADGE_REGISTRY, getBadgeDefinition } from '@/badges/badgeRegistry';
import type { EarnedBadge } from '@/badges/types';
import BadgeChip from '@/ui/Badge/BadgeChip';
import BadgePopover from '@/ui/Badge/BadgePopover';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

export default function BadgeCase() {
  const { data: badgeData } = useQuery<{ success: boolean; badges: EarnedBadge[] }>({
    queryKey: ['/api/badges'],
  });

  const earnedBadges = badgeData?.badges || [];
  const earnedKeys = new Set(earnedBadges.map(b => b.badgeKey));

  const featuredDefs = BADGE_REGISTRY.slice(0, 6);

  const recentEarned = earnedBadges
    .sort((a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime())
    .slice(0, 8);

  if (earnedBadges.length === 0) {
    return (
      <div data-testid="badge-case" className="flex flex-col items-center justify-center py-4 text-center">
        <Award className="w-8 h-8 text-muted-foreground/40 mb-2" />
        <p className="text-xs text-muted-foreground">Start collecting — Check in to earn your first badge</p>
        <span className="text-[10px] text-cyan-400/60 mt-1 cursor-pointer hover:text-cyan-400">
          View How Badges Work
        </span>
      </div>
    );
  }

  return (
    <div data-testid="badge-case" className="space-y-3">
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Featured Badges</span>
          <span className="text-[10px] text-muted-foreground">{earnedBadges.length}/{BADGE_REGISTRY.length}</span>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
          {featuredDefs.map(def => {
            const earned = earnedKeys.has(def.key);
            const earnedData = earnedBadges.find(b => b.badgeKey === def.key);
            return (
              <BadgePopover key={def.key} badge={def} earned={earned} earnedAt={earnedData?.earnedAt}>
                <div>
                  <BadgeChip badge={def} earned={earned} earnedAt={earnedData?.earnedAt} />
                </div>
              </BadgePopover>
            );
          })}
        </div>
      </div>

      {recentEarned.length > 0 && (
        <div>
          <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Recently Earned</span>
          <ScrollArea className="w-full">
            <div className="flex gap-1.5 pb-2">
              {recentEarned.map(earned => {
                const def = getBadgeDefinition(earned.badgeKey);
                if (!def) return null;
                return (
                  <BadgePopover key={earned.badgeKey} badge={def} earned={true} earnedAt={earned.earnedAt}>
                    <div className="shrink-0">
                      <BadgeChip badge={def} earned={true} earnedAt={earned.earnedAt} />
                    </div>
                  </BadgePopover>
                );
              })}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
      )}

      <p className="text-[9px] text-muted-foreground/50 text-center">Earn badges by checking in, meeting people, attending events.</p>
    </div>
  );
}
