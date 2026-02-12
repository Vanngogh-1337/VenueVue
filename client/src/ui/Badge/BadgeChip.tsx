import { Sparkles, MapPin, Users, Crown, Hand, MessageCircle, Heart, Flag, Award, UserPlus, Bookmark, Settings, Pin, RotateCw, Globe, PartyPopper, Sunrise, Moon, Flame, Smile, ThumbsUp, Inbox, Network, Gift, Calendar, Briefcase, Handshake, FolderOpen, TrendingUp, GraduationCap, BookOpen, MessageSquare, School, Book, Camera, Video, Film, ImageIcon, Sliders, Star, Shield, Scale, CheckCircle } from 'lucide-react';
import type { BadgeDefinition, BadgeRarity } from '@/badges/types';

const ICON_MAP: Record<string, any> = {
  Sparkles, MapPin, Users, Crown, Hand, MessageCircle, Heart, Flag, Award,
  UserPlus, Bookmark, Settings, Pin, RotateCw, Globe, PartyPopper, Sunrise,
  Moon, Flame, Smile, ThumbsUp, Inbox, Network, Gift, Calendar, Briefcase,
  Handshake, FolderOpen, TrendingUp, GraduationCap, BookOpen, MessageSquare,
  School, Book, Camera, Video, Film, ImageIcon, Sliders, Star, Shield, Scale,
  CheckCircle,
};

const RARITY_STYLES: Record<BadgeRarity, { border: string; bg: string; halo: string }> = {
  common: {
    border: 'border-white/10',
    bg: 'bg-white/5',
    halo: '',
  },
  uncommon: {
    border: 'border-green-400/20',
    bg: 'bg-green-500/8',
    halo: 'shadow-[0_0_6px_rgba(74,222,128,0.2)]',
  },
  rare: {
    border: 'border-cyan-400/30',
    bg: 'bg-cyan-500/10',
    halo: 'shadow-[0_0_8px_rgba(34,211,238,0.25)]',
  },
  epic: {
    border: 'border-purple-400/30',
    bg: 'bg-purple-500/10',
    halo: 'shadow-[0_0_10px_rgba(168,85,247,0.3)]',
  },
  legendary: {
    border: 'border-amber-400/40',
    bg: 'bg-amber-500/10',
    halo: 'shadow-[0_0_12px_rgba(251,191,36,0.35)]',
  },
};

interface BadgeChipProps {
  badge: BadgeDefinition;
  earned?: boolean;
  earnedAt?: string;
  onClick?: () => void;
}

export default function BadgeChip({ badge, earned = false, earnedAt, onClick }: BadgeChipProps) {
  const Icon = ICON_MAP[badge.iconName] || Award;
  const style = RARITY_STYLES[badge.rarity];
  const freezeAnimations = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('freezeAnimations') === '1';

  return (
    <button
      onClick={onClick}
      data-testid={`badge-chip-${badge.key}`}
      className={`
        relative flex flex-col items-center gap-1 p-2.5 rounded-xl border
        transition-all duration-200 cursor-pointer
        ${earned ? style.bg : 'bg-white/[0.02]'}
        ${earned ? style.border : 'border-white/5'}
        ${earned ? style.halo : ''}
        ${!earned ? 'opacity-40 grayscale' : 'hover:scale-105'}
      `}
      style={{ minWidth: '64px' }}
    >
      {badge.rarity === 'legendary' && earned && !freezeAnimations && (
        <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-300 animate-ping" />
      )}
      {badge.rarity === 'epic' && earned && !freezeAnimations && (
        <span className="absolute inset-0 rounded-xl animate-[spin_13s_linear_infinite] opacity-20"
          style={{ background: 'conic-gradient(from 0deg, transparent, rgba(168,85,247,0.3), transparent)' }} />
      )}
      {badge.rarity === 'rare' && earned && !freezeAnimations && (
        <span className="absolute inset-0 rounded-xl animate-[spin_14s_linear_infinite] opacity-20"
          style={{ background: 'conic-gradient(from 0deg, transparent, rgba(34,211,238,0.3), transparent)' }} />
      )}
      {badge.imageUrl ? (
        <img src={badge.imageUrl} alt={badge.name} className={`w-[50px] h-[50px] object-contain drop-shadow-lg scale-[2.5] ${!earned ? 'opacity-50 grayscale' : ''}`} />
      ) : (
        <Icon className={`w-[50px] h-[50px] ${earned ? 'text-foreground' : 'text-muted-foreground'}`} />
      )}
      <span className={`text-[9px] font-medium leading-tight text-center ${earned ? 'text-foreground/80' : 'text-muted-foreground/50'}`}>
        {badge.name}
      </span>
    </button>
  );
}
