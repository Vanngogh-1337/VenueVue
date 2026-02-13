import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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

export default function PersonHereRailCard({ user, isNew, onTap }: PersonHereRailCardProps) {
  const userId = parseInt(user.sessionId);

  const handleClick = () => {
    if (!isNaN(userId) && onTap) {
      onTap(userId);
    }
  };

  const displayInterests = (user.interests || []).slice(0, 3);
  const bioSnippet = user.bio ? (user.bio.length > 40 ? user.bio.slice(0, 40) + '…' : user.bio) : null;

  return (
    <button
      onClick={handleClick}
      className={`vv-peopleHere__railCard vv-glass vv-glass-v3 rounded-2xl p-3 flex flex-col items-center gap-1.5 transition-all hover:scale-[1.03] cursor-pointer border border-white/10 w-[160px] min-w-[160px] ${isNew ? 'vv-peopleHere__railCard--new' : ''}`}
      data-glass="true"
      data-testid="people-here-rail-card"
    >
      <div className="relative">
        <div className={`w-16 h-16 rounded-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-primary/80 to-teal-500 text-white uppercase font-bold text-lg shadow-md ${user.boosted ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-transparent' : ''}`}>
          {user.profilePictureUrl ? (
            <img src={user.profilePictureUrl} alt={user.displayName} className="w-full h-full object-cover" />
          ) : (
            <span>{user.displayName.charAt(0)}</span>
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

      {displayInterests.length > 0 && (
        <div className="flex flex-wrap gap-1 justify-center w-full">
          {displayInterests.map((interest, i) => (
            <span key={i} className="text-[9px] px-1.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/20 truncate max-w-[70px]">
              {interest}
            </span>
          ))}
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
