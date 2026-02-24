import { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Award, ChevronRight, MoreHorizontal, Pin, Lock, Search, X } from 'lucide-react';
import { BADGE_REGISTRY, getBadgeDefinition } from '@/badges/badgeRegistry';
import type { BadgeDefinition, EarnedBadge, BadgeCategory } from '@/badges/types';
import BadgeChip from '@/ui/Badge/BadgeChip';
import BadgePopover from '@/ui/Badge/BadgePopover';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { tryAwardBadgePinned } from '@/badges/badgeService';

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
  { value: 'venue', label: 'Venue' },
];

export default function BadgeCase() {
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [editorInitialized, setEditorInitialized] = useState(false);

  const { data: badgeData } = useQuery<{ success: boolean; badges: EarnedBadge[] }>({
    queryKey: ['/api/badges'],
  });

  const { data: caseData } = useQuery<{ success: boolean; displayedBadges: string[] }>({
    queryKey: ['/api/badges/case'],
  });

  const { data: ownedVenueBadges } = useQuery<any[]>({
    queryKey: ['/api/venue-badges/owned'],
  });

  const displayedBadgeKeys = caseData?.displayedBadges || ['welcome'];
  const earnedBadges = badgeData?.badges || [];
  const earnedKeys = new Set(earnedBadges.map(b => b.badgeKey));

  const featuredDefs = useMemo(() => {
    return displayedBadgeKeys
      .map(key => getBadgeDefinition(key))
      .filter((d): d is BadgeDefinition => d !== undefined);
  }, [displayedBadgeKeys]);

  const recentEarned = earnedBadges
    .sort((a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime())
    .slice(0, 8);

  const saveMutation = useMutation({
    mutationFn: async (badges: string[]) => {
      const res = await apiRequest('PUT', '/api/badges/case', { displayedBadges: badges });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/badges/case'] });
      tryAwardBadgePinned();
      setEditorOpen(false);
    },
  });

  const handleOpenEditor = () => {
    setSelectedKeys([...displayedBadgeKeys]);
    setEditorInitialized(true);
    setSearchQuery('');
    setCategoryFilter('all');
  };

  const toggleBadge = (key: string) => {
    if (key === 'welcome') return;
    setSelectedKeys(prev => {
      if (prev.includes(key)) {
        return prev.filter(k => k !== key);
      }
      if (prev.length >= 6) return prev;
      return [...prev, key];
    });
  };

  const filteredEarnedBadges = useMemo(() => {
    let badges = BADGE_REGISTRY.filter(def => earnedKeys.has(def.key));
    if (categoryFilter !== 'all') {
      badges = badges.filter(def => def.category === categoryFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      badges = badges.filter(def =>
        def.name.toLowerCase().includes(q) || def.description.toLowerCase().includes(q)
      );
    }
    return badges;
  }, [earnedKeys, categoryFilter, searchQuery]);

  if (earnedBadges.length === 0 && (!ownedVenueBadges || ownedVenueBadges.length === 0)) {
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
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground">{earnedBadges.length + (ownedVenueBadges?.length || 0)}/{BADGE_REGISTRY.length + (ownedVenueBadges?.length || 0)}</span>
            <Sheet open={editorOpen} onOpenChange={(open) => {
              setEditorOpen(open);
              if (open) handleOpenEditor();
            }}>
              <SheetTrigger asChild>
                <button
                  data-testid="badgecase-ellipsis"
                  className="p-1 rounded-md hover:bg-white/10 transition-colors"
                >
                  <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
                </button>
              </SheetTrigger>
              <SheetContent data-testid="badgecase-editor" className="w-[380px] sm:w-[420px] bg-background/95 dark:bg-black/95 backdrop-blur-xl border-border overflow-y-auto">
                <SheetHeader>
                  <SheetTitle className="text-foreground">Edit Badge Case</SheetTitle>
                </SheetHeader>

                <div className="mt-4 space-y-4">
                  <div>
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                      Displayed ({selectedKeys.length}/6 max)
                    </span>
                    <div className="grid grid-cols-3 gap-2 mt-2">
                      {selectedKeys.map(key => {
                        const def = getBadgeDefinition(key);
                        if (!def) return null;
                        const isWelcome = key === 'welcome';
                        return (
                          <div key={key} className="relative group">
                            <BadgeChip badge={def} earned={earnedKeys.has(key)} />
                            {isWelcome ? (
                              <div
                                data-testid="badgecase-locked-vv"
                                className="absolute top-1 right-1 p-0.5 rounded-full bg-black/60"
                              >
                                <Lock className="w-3 h-3 text-amber-400" />
                              </div>
                            ) : (
                              <button
                                onClick={() => toggleBadge(key)}
                                className="absolute top-1 right-1 p-0.5 rounded-full bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <X className="w-3 h-3 text-red-400" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-border pt-4">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 block">
                      All Earned Badges
                    </span>
                    <div className="relative mb-2">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                      <Input
                        placeholder="Search badges..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="pl-8 h-8 text-xs bg-white/5 border-white/10"
                      />
                    </div>
                    <ScrollArea className="w-full">
                      <div className="flex gap-1.5 pb-2">
                        {CATEGORIES.map(cat => (
                          <button
                            key={cat.value}
                            onClick={() => setCategoryFilter(cat.value)}
                            className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-medium transition-colors ${
                              categoryFilter === cat.value
                                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-400/30'
                                : 'bg-white/5 text-muted-foreground border border-white/10 hover:bg-white/10'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                      <ScrollBar orientation="horizontal" />
                    </ScrollArea>

                    <div className="grid grid-cols-3 gap-2 mt-2 max-h-[300px] overflow-y-auto pr-1">
                      {filteredEarnedBadges.map(def => {
                        const isSelected = selectedKeys.includes(def.key);
                        const isWelcome = def.key === 'welcome';
                        return (
                          <div key={def.key} className="relative group">
                            <BadgeChip badge={def} earned={true} />
                            {isWelcome ? (
                              <div className="absolute top-1 right-1 p-0.5 rounded-full bg-black/60">
                                <Lock className="w-3 h-3 text-amber-400" />
                              </div>
                            ) : (
                              <button
                                onClick={() => toggleBadge(def.key)}
                                className={`absolute top-1 right-1 p-0.5 rounded-full transition-all ${
                                  isSelected
                                    ? 'bg-cyan-500/80 opacity-100'
                                    : 'bg-black/60 opacity-0 group-hover:opacity-100'
                                }`}
                              >
                                <Pin className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-muted-foreground'}`} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {filteredEarnedBadges.length === 0 && (
                        <p className="col-span-3 text-xs text-muted-foreground text-center py-4">
                          No badges found
                        </p>
                      )}
                    </div>
                  </div>

                  <Button
                    onClick={() => saveMutation.mutate(selectedKeys)}
                    disabled={saveMutation.isPending}
                    className="w-full bg-cyan-500/20 text-cyan-400 border border-cyan-400/30 hover:bg-cyan-500/30"
                  >
                    {saveMutation.isPending ? 'Saving...' : 'Save Badge Case'}
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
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

      {ownedVenueBadges && ownedVenueBadges.length > 0 && (
        <div>
          <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider mb-2 block">Purchased Badges</span>
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            {ownedVenueBadges.map((owned: any) => {
              const listing = owned.listing;
              if (!listing) return null;
              return (
                <BadgePopover 
                  key={`venue-${owned.venueBadgeId}`} 
                  badge={{
                    key: `venue_badge_${owned.venueBadgeId}`,
                    name: listing.title,
                    description: listing.description || `From ${listing.venueName}`,
                    iconName: 'Award',
                    imageUrl: listing.imageUrl,
                    rarity: 'rare' as const,
                    category: 'venue' as const,
                    criteria: { type: 'registration' as const },
                    howToEarn: `Purchase from ${listing.venueName} for $9.99`,
                  }} 
                  earned={true} 
                  earnedAt={owned.earnedAt}
                  venueName={listing.venueName}
                  purchasePrice="$9.99"
                >
                  <div>
                    <BadgeChip 
                      badge={{
                        key: `venue_badge_${owned.venueBadgeId}`,
                        name: listing.title,
                        description: listing.description || `From ${listing.venueName}`,
                        iconName: 'Award',
                        imageUrl: listing.imageUrl,
                        rarity: 'rare' as const,
                        category: 'venue' as const,
                        criteria: { type: 'registration' as const },
                        howToEarn: `Purchase from ${listing.venueName}`,
                      }} 
                      earned={true} 
                      earnedAt={owned.earnedAt}
                    />
                  </div>
                </BadgePopover>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-[9px] text-muted-foreground/50 text-center">Earn badges by checking in, meeting people, attending events.</p>
    </div>
  );
}
