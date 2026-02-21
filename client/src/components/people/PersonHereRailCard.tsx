import { memo } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useTranslation } from 'react-i18next';
import { formatTimeAgo as i18nFormatTimeAgo } from '@/i18n/relativeTime';

interface PersonHereRailCardProps {
  user: {
    id: number;
    sessionId: string;
    displayName: string;
    profilePictureUrl?: string | null;
    status?: string | null;
    mode?: string | null;
    beaconMode?: string | null;
    beaconEnabled?: boolean | null;
    boosted?: boolean | null;
    tag?: string | null;
    venueId?: number | null;
    bio?: string | null;
    interests?: string[];
    city?: string | null;
    age?: number | null;
    occupation?: string | null;
    badges?: Array<{ badgeKey?: string; badgeId?: string }>;
    lastSeen?: string | null;
  };
  isNew?: boolean;
  onTap?: (userId: number) => void;
}

const modeEmoji: Record<string, string> = {
  social: '🎉',
  dating: '💕',
  business: '💼',
  academic: '📚',
};

const badgeEmoji: Record<string, string> = {
  welcome: '⭐',
  first_checkin: '📍',
  checkin_5: '🔥',
  checkin_25: '👑',
  first_wave: '👋',
  first_like: '❤️',
  first_mutual_match: '💞',
  first_dm_sent: '💬',
  weekend_warrior: '🎉',
  early_bird: '🌅',
  night_owl: '🌙',
  'safety_first': '🛡️',
  profile_published: '✨',
  first_follow: '👥',
};

function calculateFreshness(lastSeenIso: string | null | undefined, t: any): string {
  if (!lastSeenIso) {
    return t('time.justNow');
  }

  const lastSeenDate = new Date(lastSeenIso);
  const diffMs = Date.now() - lastSeenDate.getTime();

  if (diffMs < 60_000) {
    return t('time.justNow');
  }
  return `seen ${i18nFormatTimeAgo(diffMs)}`;
}

function isFreshPresence(lastSeenIso: string | null | undefined): boolean {
  if (!lastSeenIso) {
    return true;
  }
  const lastSeenDate = new Date(lastSeenIso);
  const now = new Date();
  const diffMins = Math.floor((now.getTime() - lastSeenDate.getTime()) / 60000);
  return diffMins < 5;
}

function PersonHereRailCard({ user, isNew, onTap }: PersonHereRailCardProps) {
  const { t } = useTranslation();
  const userId = parseInt(user.sessionId);

  const handleClick = () => {
    if (!isNaN(userId) && onTap) {
      onTap(userId);
    }
  };

  const displayInterests = (user.interests || []).slice(0, 3);
  const displayBadges = (user.badges || []).slice(0, 3);
  const bioSnippet = user.bio ? (user.bio.length > 40 ? user.bio.slice(0, 40) + '…' : user.bio) : null;
  const freshness = calculateFreshness(user.lastSeen, t);
  const isFresh = isFreshPresence(user.lastSeen);

  return (
    <button
      onClick={handleClick}
      className={`vv-peopleHere__railCard vv-glass vv-glass-v3 rounded-2xl p-3 flex flex-col items-center gap-1.5 transition-all hover:scale-[1.03] cursor-pointer border border-white/10 w-[160px] min-w-[160px] ${isNew ? 'vv-peopleHere__railCard--new' : ''}`}
      data-glass="true"
      data-testid="people-here-rail-card"
      style={{
        contain: 'layout paint',
        willChange: 'transform',
      }}
    >
      <div className="relative">
        <div className={`w-16 h-16 rounded-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-primary/80 to-teal-500 text-white uppercase font-bold text-lg shadow-md ${user.boosted ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-transparent' : ''}`}>
          {user.profilePictureUrl ? (
            <img src={user.profilePictureUrl} alt={user.displayName} className="w-full h-full object-cover" loading="lazy" decoding="async" width={64} height={64} />
          ) : (
            <span>{(user.displayName || '?').charAt(0)}</span>
          )}
        </div>
        {user.boosted && (
          <span className="absolute -top-1 -right-1 text-xs">🔥</span>
        )}
      </div>

      <div className="w-full text-center">
        <p className="text-xs font-semibold text-foreground truncate">
          {user.displayName}
          {user.age ? <span className="text-muted-foreground font-normal">, {user.age}</span> : null}
        </p>
        {user.city && (
          <p className="text-[10px] text-muted-foreground truncate">{user.city}</p>
        )}
      </div>

      <div className="flex items-center gap-1 flex-wrap justify-center">
        {user.mode && modeEmoji[user.mode] && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="text-xs cursor-help">{modeEmoji[user.mode]}</span>
              </TooltipTrigger>
              <TooltipContent><p className="text-xs capitalize">{user.mode}</p></TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        {user.tag && (
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10 text-muted-foreground truncate max-w-[80px]">
            {user.tag}
          </span>
        )}
      </div>

      <div className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${isFresh ? 'text-green-400 bg-green-500/10 border border-green-500/20' : 'text-muted-foreground bg-white/5 border border-white/10'}`}>
        {freshness}
      </div>

      {displayInterests.length > 0 && (
        <div className="flex flex-wrap gap-1 justify-center w-full">
          {displayInterests.map((interest, i) => (
            <span key={interest} className="text-[9px] px-1.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/20 truncate max-w-[70px]">
              {interest}
            </span>
          ))}
        </div>
      )}

      {displayBadges.length > 0 && (
        <div className="flex gap-1 justify-center w-full">
          {displayBadges.map((badge, i) => {
            const key = badge.badgeKey || badge.badgeId || '';
            return (
              <TooltipProvider key={key || `badge-${i}`}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="text-xs cursor-help">
                      {badgeEmoji[key] || '🏆'}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-xs capitalize">{key.replace(/_/g, ' ')}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            );
          })}
        </div>
      )}

      {bioSnippet && (
        <p className="text-[10px] text-muted-foreground/70 line-clamp-2 w-full text-center leading-tight">
          {bioSnippet}
        </p>
      )}
    </button>
  );
}

export default memo(PersonHereRailCard);
