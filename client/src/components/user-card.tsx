import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Match } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { createReaction, likeUser, CheckInWithProfile, followUser, unfollowUser, getFollowStatus } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Heart, UserPlus, UserCheck, Loader2, User, Clock } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { tryAwardWaveBadge, tryAwardReactionBadge, tryAwardLikeBadge, tryAwardFollowBadge } from '@/badges/badgeService';

interface UserCardProps {
  user: CheckInWithProfile;
  isCheckedIn: boolean;
  currentUserId?: number | null;
  currentUserDatingMode?: boolean;
  targetUserDatingMode?: boolean;
  matchStatus?: Match | null;
  onOpenProfile?: (userId: number) => void;
}

const modeConfig = {
  party: { emoji: '🎉', label: 'Party', bgColor: 'bg-pink-500 dark:bg-pink-600', lightBg: 'bg-pink-100 dark:bg-pink-900/40' },
  chill: { emoji: '😎', label: 'Chill', bgColor: 'bg-blue-500 dark:bg-blue-600', lightBg: 'bg-blue-100 dark:bg-blue-900/40' },
  network: { emoji: '💼', label: 'Network', bgColor: 'bg-purple-500 dark:bg-purple-600', lightBg: 'bg-purple-100 dark:bg-purple-900/40' },
  study: { emoji: '📚', label: 'Study', bgColor: 'bg-green-500 dark:bg-green-600', lightBg: 'bg-green-100 dark:bg-green-900/40' },
  explore: { emoji: '🧭', label: 'Explore', bgColor: 'bg-orange-500 dark:bg-orange-600', lightBg: 'bg-orange-100 dark:bg-orange-900/40' },
} as const;

const beaconModeConfig = {
  dating: { emoji: '💕', label: 'Dating', color: 'text-pink-400', bg: 'bg-pink-500/20', border: 'border-pink-500/40' },
  business: { emoji: '💼', label: 'Networking', color: 'text-blue-400', bg: 'bg-blue-500/20', border: 'border-blue-500/40' },
  academic: { emoji: '📚', label: 'Academic', color: 'text-green-400', bg: 'bg-green-500/20', border: 'border-green-500/40' },
  social: { emoji: '🎉', label: 'Social', color: 'text-purple-400', bg: 'bg-purple-500/20', border: 'border-purple-500/40' },
} as const;

export default function UserCard({ 
  user, 
  isCheckedIn, 
  currentUserId,
  currentUserDatingMode = false,
  targetUserDatingMode = false,
  matchStatus = null,
  onOpenProfile
}: UserCardProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isReacting, setIsReacting] = useState(false);
  const [isLiking, setIsLiking] = useState(false);
  const [isWaving, setIsWaving] = useState(false);

  const targetUserId = parseInt(user.sessionId);
  const isValidUserId = !isNaN(targetUserId) && targetUserId !== currentUserId;

  const { data: followStatus } = useQuery({
    queryKey: ['/api/follow/status', targetUserId],
    queryFn: () => getFollowStatus(targetUserId),
    enabled: isValidUserId,
  });

  const followMutation = useMutation({
    mutationFn: () => followStatus?.isFollowing ? unfollowUser(targetUserId) : followUser(targetUserId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', targetUserId] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      if (!followStatus?.isFollowing) {
        tryAwardFollowBadge();
      }
      toast({
        title: followStatus?.isFollowing ? "Unfollowed" : "Following",
        description: followStatus?.isFollowing 
          ? `You unfollowed ${user.displayName}`
          : `You are now following ${user.displayName}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getTagStyle = (tag: string | null) => {
    if (!tag) return '';
    
    const styles: Record<string, string> = {
      'Networking': 'bg-blue-100 text-blue-700 border-blue-200',
      'Single': 'bg-gradient-to-r from-pink-100 to-rose-100 text-pink-700 border-pink-200',
      'New in Town': 'bg-purple-100 text-purple-700 border-purple-200',
      'Local': 'bg-green-100 text-green-700 border-green-200',
      'Tourist': 'bg-amber-100 text-amber-700 border-amber-200'
    };
    
    return styles[tag] || 'bg-gray-100 text-gray-700 border-gray-200';
  };

  const handleReaction = async (type: string) => {
    if (!isCheckedIn || targetUserId === currentUserId) return;
    
    setIsReacting(true);
    
    // Trigger wave animation if waving
    if (type === 'wave') {
      setIsWaving(true);
      setTimeout(() => setIsWaving(false), 1000);
    }
    
    try {
      // Note: toUserId is actually the check-in ID (the server extracts the real user ID from it)
      await createReaction({
        toUserId: user.id,
        type,
        venueId: user.venueId
      });
      
      if (type === 'wave') {
        tryAwardWaveBadge();
      }
      if (type === 'like') {
        tryAwardLikeBadge();
      }
      if (type === 'message') {
        tryAwardReactionBadge();
      }
      
      let reactionText = '';
      switch (type) {
        case 'wave':
          reactionText = 'Waved at';
          break;
        case 'like':
          reactionText = 'Liked';
          break;
        case 'message':
          reactionText = 'Said hi to';
          break;
      }
      
      toast({
        title: type === 'wave' ? "👋 Wave Sent!" : type === 'message' ? "💬 Said Hi!" : "👍 Liked!",
        description: `You ${reactionText.toLowerCase()} ${user.displayName}`,
        variant: "default",
      });
    } catch (error: any) {
      // Check if this is a cooldown error (429 status)
      if (error?.message?.includes('hour')) {
        toast({
          title: "Cooldown Active",
          description: error.message,
          variant: "default",
        });
      } else {
        toast({
          title: "Error",
          description: error?.message || "Failed to send reaction",
          variant: "destructive",
        });
      }
    } finally {
      setIsReacting(false);
    }
  };

  const handleDatingLike = async () => {
    if (!isCheckedIn || user.id === currentUserId) return;
    
    const targetUserId = parseInt(user.sessionId);
    if (isNaN(targetUserId)) return;
    
    setIsLiking(true);
    try {
      const result = await likeUser(targetUserId);
      
      queryClient.invalidateQueries({ queryKey: ['/api/dating/matches'] });
      
      if (result.isNewMatch) {
        toast({
          title: "It's a Match! 💕",
          description: `You and ${user.displayName} matched!`,
          variant: "default",
        });
      } else {
        toast({
          title: "Like Sent ❤️",
          description: `You liked ${user.displayName}`,
          variant: "default",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to send like",
        variant: "destructive",
      });
    } finally {
      setIsLiking(false);
    }
  };

  const showDatingHeart = currentUserDatingMode && targetUserDatingMode && user.id !== currentUserId;
  const isMatched = matchStatus?.status === 'matched';
  
  const handleAvatarClick = () => {
    const userId = parseInt(user.sessionId);
    if (!isNaN(userId) && onOpenProfile) {
      onOpenProfile(userId);
    }
  };

  return (
    <div className={`user-card hover-glow flex items-start space-x-4 ${user.boosted ? 'bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/30 dark:to-orange-900/30 border-amber-200 dark:border-amber-700' : ''}`}>
      {/* User avatar - clickable to view profile */}
      <button 
        onClick={handleAvatarClick}
        className="relative flex-shrink-0 cursor-pointer group focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-full transition-transform hover:scale-105"
      >
        <div className={`w-14 h-14 rounded-full flex items-center justify-center bg-gradient-to-br from-primary/80 to-teal-500 text-white uppercase font-bold text-lg shadow-md group-hover:shadow-lg transition-shadow overflow-hidden ${user.boosted ? 'ring-2 ring-amber-400 ring-offset-2' : ''}`}>
          {user.profilePictureUrl ? (
            <img 
              src={user.profilePictureUrl} 
              alt={user.displayName}
              className="w-full h-full object-cover"
            />
          ) : (
            <span>{(user.displayName || '?').charAt(0)}</span>
          )}
        </div>
        {user.boosted && (
          <div className="absolute -right-1 -top-1 text-lg">
            🔥
          </div>
        )}
      </button>

      {/* User details */}
      <div className="flex-grow min-w-0">
        <div className="flex items-center flex-wrap gap-2">
          <h4 className="font-bold text-gray-900 dark:text-white">{user.displayName}</h4>
          
          {/* Mode badge - PS5 pixel chip styling */}
          {user.mode && modeConfig[user.mode as keyof typeof modeConfig] && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className={`pixel-chip active cursor-help`} data-mode={user.mode}>
                    <span>{modeConfig[user.mode as keyof typeof modeConfig].emoji}</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="text-xs font-medium">{modeConfig[user.mode as keyof typeof modeConfig].label}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          
          {/* Beacon mode indicator */}
          {user.beaconEnabled && user.beaconMode && beaconModeConfig[user.beaconMode as keyof typeof beaconModeConfig] && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium cursor-help border ${beaconModeConfig[user.beaconMode as keyof typeof beaconModeConfig].bg} ${beaconModeConfig[user.beaconMode as keyof typeof beaconModeConfig].color} ${beaconModeConfig[user.beaconMode as keyof typeof beaconModeConfig].border}`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
                    <span>{beaconModeConfig[user.beaconMode as keyof typeof beaconModeConfig].emoji}</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="text-xs font-medium">Beacon: {beaconModeConfig[user.beaconMode as keyof typeof beaconModeConfig].label}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
          
          {user.tag && (
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium border ${getTagStyle(user.tag)}`}>
              {user.tag}
            </span>
          )}
        </div>
        <p className="text-gray-500 dark:text-gray-400 text-sm mt-1 truncate">{user.status}</p>
        
        {/* Interaction buttons - VV Neon Bubble styling */}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            data-testid="interax-wave-btn"
            variant="ghost"
            size="sm"
            onClick={() => handleReaction('wave')}
            disabled={!isCheckedIn || isReacting || user.id === currentUserId}
            className={`vv-neon-bubble press-scale text-sm rounded-full px-3 py-1.5 transition-[color,background-color,border-color,transform] duration-200 ${
              (!isCheckedIn || user.id === currentUserId) 
                ? 'opacity-50 cursor-not-allowed' 
                : 'text-cyan-400 hover:text-cyan-300 border-cyan-500/40 hover:border-cyan-400/60 hover:shadow-[0_0_12px_rgba(45,226,230,0.3)]'
            }`}
          >
            <span className={isWaving ? 'animate-wave' : ''}>👋</span> Wave
          </Button>
          <Button
            data-testid="interax-hi-btn"
            variant="ghost"
            size="sm"
            onClick={() => handleReaction('message')}
            disabled={!isCheckedIn || isReacting || user.id === currentUserId}
            className={`vv-neon-bubble press-scale text-sm rounded-full px-3 py-1.5 transition-[color,background-color,border-color,transform] duration-200 ${
              (!isCheckedIn || user.id === currentUserId) 
                ? 'opacity-50 cursor-not-allowed' 
                : 'text-fuchsia-400 hover:text-fuchsia-300 border-fuchsia-500/40 hover:border-fuchsia-400/60 hover:shadow-[0_0_12px_rgba(217,70,239,0.3)]'
            }`}
          >
            💬 Say Hi
          </Button>
          <Button
            data-testid="people-here-action-like"
            variant="ghost"
            size="sm"
            onClick={() => handleReaction('like')}
            disabled={!isCheckedIn || isReacting || user.id === currentUserId}
            className={`vv-neon-bubble press-scale text-sm rounded-full px-3 py-1.5 transition-[color,background-color,border-color,transform] duration-200 ${
              (!isCheckedIn || user.id === currentUserId) 
                ? 'opacity-50 cursor-not-allowed' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            👍 Like
          </Button>
          
          {isValidUserId && (
            <Button
              data-testid={`usercard-follow-btn-${targetUserId}`}
              variant="ghost"
              size="sm"
              onClick={() => followMutation.mutate()}
              disabled={followMutation.isPending || followStatus?.relationship === 'requested'}
              className={`press-scale text-sm rounded-full px-3 transition-colors ${
                followStatus?.relationship === 'requested'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  : followStatus?.isFollowing
                    ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/50 hover:bg-cyan-500/30'
                    : 'text-muted-foreground hover:text-foreground bg-muted hover:bg-muted/80 border border-border'
              }`}
            >
              {followMutation.isPending ? (
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
              ) : followStatus?.relationship === 'requested' ? (
                <Clock className="h-3 w-3 mr-1" />
              ) : followStatus?.isFollowing ? (
                <UserCheck className="h-3 w-3 mr-1" />
              ) : (
                <UserPlus className="h-3 w-3 mr-1" />
              )}
              {followMutation.isPending ? '...' : followStatus?.relationship === 'requested' ? 'Requested' : followStatus?.isFollowing ? 'Following' : 'Follow'}
            </Button>
          )}
          
          {showDatingHeart && (
            isMatched ? (
              <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm bg-[hsl(330,81%,60%,0.15)] dark:bg-[hsl(330,81%,60%,0.15)] text-[hsl(330,81%,65%)] dark:text-[hsl(330,81%,65%)] font-medium border border-[hsl(330,81%,60%,0.5)] dark:border-[hsl(330,81%,60%,0.5)]">
                Matched! 💕
              </span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDatingLike}
                disabled={!isCheckedIn || isLiking || user.id === currentUserId}
                className={`press-scale text-[hsl(330,81%,60%)] hover:text-[hsl(330,81%,65%)] dark:text-[hsl(330,81%,60%)] dark:hover:text-[hsl(330,81%,65%)] bg-[hsl(330,81%,60%,0.08)] dark:bg-[hsl(330,81%,60%,0.08)] hover:bg-[hsl(330,81%,60%,0.12)] dark:hover:bg-[hsl(330,81%,60%,0.12)] rounded-full border border-[hsl(330,81%,60%,0.3)] dark:border-[hsl(330,81%,60%,0.3)] transition-colors`}
              >
                <Heart className="h-4 w-4 mr-1" /> ❤️
              </Button>
            )
          )}
          
          {isValidUserId && (
            <Button
              data-testid={`view-profile-btn-${targetUserId}`}
              variant="ghost"
              size="sm"
              onClick={() => setLocation(`/u/${targetUserId}`)}
              className="press-scale text-muted-foreground hover:text-foreground text-sm rounded-full bg-[hsl(225,12%,15%)] hover:bg-[hsl(225,12%,20%)] border border-[hsl(225,10%,18%)] px-3 transition-colors"
            >
              <User className="h-3 w-3 mr-1" />
              View Profile
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
