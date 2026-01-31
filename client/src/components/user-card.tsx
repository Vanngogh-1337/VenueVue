import { useState } from "react";
import { Match } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { createReaction, likeUser, CheckInWithProfile } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Heart } from "lucide-react";
import { queryClient } from "@/lib/queryClient";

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
  const [isReacting, setIsReacting] = useState(false);
  const [isLiking, setIsLiking] = useState(false);
  const [isWaving, setIsWaving] = useState(false);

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
    if (!isCheckedIn || user.id === currentUserId) return;
    
    setIsReacting(true);
    
    // Trigger wave animation if waving
    if (type === 'wave') {
      setIsWaving(true);
      setTimeout(() => setIsWaving(false), 1000);
    }
    
    try {
      await createReaction({
        toUserId: user.id,
        type,
        venueId: user.venueId
      });
      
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
        title: "Reaction Sent",
        description: `You ${reactionText.toLowerCase()} ${user.displayName}`,
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to send reaction",
        variant: "destructive",
      });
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
    <div className={`user-card flex items-start space-x-4 ${user.boosted ? 'bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/30 dark:to-orange-900/30 border-amber-200 dark:border-amber-700' : ''}`}>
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
            <span>{user.displayName.charAt(0)}</span>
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
          
          {/* Mode badge with tooltip */}
          {user.mode && modeConfig[user.mode as keyof typeof modeConfig] && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-full text-sm font-medium ${modeConfig[user.mode as keyof typeof modeConfig].lightBg} cursor-help transition-all hover:scale-110`}>
                    <span>{modeConfig[user.mode as keyof typeof modeConfig].emoji}</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p className="text-xs font-medium">{modeConfig[user.mode as keyof typeof modeConfig].label}</p>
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
        
        {/* Interaction buttons */}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleReaction('wave')}
            disabled={!isCheckedIn || isReacting || user.id === currentUserId}
            className={`text-gray-500 dark:text-gray-400 hover:text-primary text-sm rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-primary/10 dark:hover:bg-primary/20 px-3 ${
              (!isCheckedIn || user.id === currentUserId) ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <span className={isWaving ? 'animate-wave' : ''}>👋</span> Wave
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleReaction('like')}
            disabled={!isCheckedIn || isReacting || user.id === currentUserId}
            className={`text-gray-500 dark:text-gray-400 hover:text-primary text-sm rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-primary/10 dark:hover:bg-primary/20 px-3 ${
              (!isCheckedIn || user.id === currentUserId) ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            👍 Like
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleReaction('message')}
            disabled={!isCheckedIn || isReacting || user.id === currentUserId}
            className={`text-gray-500 dark:text-gray-400 hover:text-primary text-sm rounded-full bg-gray-100 dark:bg-gray-700 hover:bg-primary/10 dark:hover:bg-primary/20 px-3 ${
              (!isCheckedIn || user.id === currentUserId) ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            💬 Say Hi
          </Button>
          
          {showDatingHeart && (
            isMatched ? (
              <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm bg-gradient-to-r from-pink-100 to-rose-100 text-pink-700 font-medium">
                Matched! 💕
              </span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDatingLike}
                disabled={!isCheckedIn || isLiking || user.id === currentUserId}
                className="text-pink-500 hover:text-pink-600 hover:bg-pink-50 rounded-full"
              >
                <Heart className="h-4 w-4 mr-1" /> ❤️
              </Button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
