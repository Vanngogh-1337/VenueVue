import { useQuery } from "@tanstack/react-query";
import { Activity } from "lucide-react";

interface VibeData {
  id: number;
  venueId: number;
  computedVibeScore: number;
  computedVibeLabel: string;
  trend: string;
  checkinsCount: number;
  storiesCount: number;
  matchesCount: number;
}

const vibeConfig: Record<string, { color: string; bg: string; border: string; glow: string; pulse: boolean }> = {
  QUIET: { color: 'text-slate-400', bg: 'bg-slate-500/20', border: 'border-slate-500/30', glow: '', pulse: false },
  WARM: { color: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/30', glow: 'shadow-amber-500/20', pulse: false },
  LIVE: { color: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/30', glow: 'shadow-emerald-500/30', pulse: true },
  PEAK: { color: 'text-rose-400', bg: 'bg-rose-500/20', border: 'border-rose-500/30', glow: 'shadow-rose-500/40', pulse: true },
};

const trendArrows: Record<string, string> = {
  RISING: '↑',
  STEADY: '→',
  FALLING: '↓',
};

interface VibeMeterProps {
  venueId: number;
  compact?: boolean;
}

export default function VibeMeter({ venueId, compact = false }: VibeMeterProps) {
  const { data: vibeResponse } = useQuery<{ success: boolean; vibe: VibeData | null }>({
    queryKey: ['/api/venues', venueId, 'vibe'],
    refetchInterval: 30000,
  });
  const vibe = vibeResponse?.vibe;

  if (!vibe) {
    if (compact) return null;
    return (
      <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
        <Activity className="w-3 h-3" />
        <span>No vibe data</span>
      </div>
    );
  }

  const config = vibeConfig[vibe.computedVibeLabel] || vibeConfig.QUIET;
  const trendArrow = trendArrows[vibe.trend] || '';

  if (compact) {
    return (
      <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-medium border ${config.bg} ${config.border} ${config.color} ${config.pulse ? 'animate-pulse' : ''}`}>
        <Activity className="w-2.5 h-2.5" />
        <span>{vibe.computedVibeLabel}</span>
        {trendArrow && <span className="opacity-70">{trendArrow}</span>}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${config.bg} ${config.border} ${config.glow ? `shadow-lg ${config.glow}` : ''}`}>
      <Activity className={`w-4 h-4 ${config.color} ${config.pulse ? 'animate-pulse' : ''}`} />
      <div className="flex flex-col">
        <div className="flex items-center gap-1">
          <span className={`text-xs font-semibold ${config.color}`}>{vibe.computedVibeLabel}</span>
          {trendArrow && <span className={`text-[10px] ${config.color} opacity-70`}>{trendArrow}</span>}
        </div>
        <span className="text-[9px] text-muted-foreground">
          Score: {vibe.computedVibeScore}/100
        </span>
      </div>
    </div>
  );
}
