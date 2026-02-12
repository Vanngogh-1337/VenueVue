import { Sparkles, MapPin, Users, Crown, Hand, MessageCircle, Heart, Flag, Award, UserPlus, Bookmark, Settings, Pin, RotateCw, Globe, PartyPopper, Sunrise, Moon, Flame, Smile, ThumbsUp, Inbox, Network, Gift, Calendar, Briefcase, Handshake, FolderOpen, TrendingUp, GraduationCap, BookOpen, MessageSquare, School, Book, Camera, Video, Film, ImageIcon, Sliders, Star, Shield, Scale, CheckCircle, Clock, Target } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { BadgeDefinition } from '@/badges/types';

const ICON_MAP: Record<string, any> = {
  Sparkles, MapPin, Users, Crown, Hand, MessageCircle, Heart, Flag, Award,
  UserPlus, Bookmark, Settings, Pin, RotateCw, Globe, PartyPopper, Sunrise,
  Moon, Flame, Smile, ThumbsUp, Inbox, Network, Gift, Calendar, Briefcase,
  Handshake, FolderOpen, TrendingUp, GraduationCap, BookOpen, MessageSquare,
  School, Book, Camera, Video, Film, ImageIcon, Sliders, Star, Shield, Scale,
  CheckCircle,
};

const RARITY_LABELS: Record<string, { label: string; color: string }> = {
  common: { label: 'Common', color: 'text-slate-400' },
  uncommon: { label: 'Uncommon', color: 'text-green-400' },
  rare: { label: 'Rare', color: 'text-cyan-400' },
  epic: { label: 'Epic', color: 'text-purple-400' },
  legendary: { label: 'Legendary', color: 'text-amber-400' },
};

interface BadgePopoverProps {
  badge: BadgeDefinition;
  earned: boolean;
  earnedAt?: string;
  children: React.ReactNode;
  venueName?: string;
  purchasePrice?: string;
}

export default function BadgePopover({ badge, earned, earnedAt, children, venueName, purchasePrice }: BadgePopoverProps) {
  const Icon = ICON_MAP[badge.iconName] || Award;
  const rarityInfo = RARITY_LABELS[badge.rarity] || RARITY_LABELS.common;

  return (
    <Popover>
      <PopoverTrigger asChild>
        {children}
      </PopoverTrigger>
      <PopoverContent
        data-testid="badge-popover"
        className="w-64 p-4 border-white/10 bg-black/80 backdrop-blur-xl"
        sideOffset={8}
      >
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-white/5 border border-white/10">
            {badge.imageUrl ? (
              <img src={badge.imageUrl} alt={badge.name} className="w-12 h-12 object-contain drop-shadow-lg" />
            ) : (
              <Icon className="w-6 h-6 text-foreground" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-sm text-foreground">{badge.name}</h4>
            <span className={`text-[10px] font-medium ${rarityInfo.color}`}>{rarityInfo.label}</span>
          </div>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{badge.description}</p>
        {earned && earnedAt && (
          <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <Clock className="w-3 h-3" />
            <span>Earned {new Date(earnedAt).toLocaleDateString()}</span>
          </div>
        )}
        <div className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground/70">
          <Target className="w-3 h-3" />
          <span>{badge.howToEarn}</span>
        </div>
        {venueName && (
          <div className="text-[9px] text-purple-400/80 mt-1">
            <span>From: {venueName}</span>
            {purchasePrice && <span className="ml-2">• Purchased for {purchasePrice}</span>}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
