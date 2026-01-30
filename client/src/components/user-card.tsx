import { useState } from "react";
import { CheckIn, Match } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { createReaction, likeUser } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Heart } from "lucide-react";
import { queryClient } from "@/lib/queryClient";

interface UserCardProps {
  user: CheckIn;
  isCheckedIn: boolean;
  currentUserId?: number | null;
  currentUserDatingMode?: boolean;
  targetUserDatingMode?: boolean;
  matchStatus?: Match | null;
}

export default function UserCard({ 
  user, 
  isCheckedIn, 
  currentUserId,
  currentUserDatingMode = false,
  targetUserDatingMode = false,
  matchStatus = null
}: UserCardProps) {
  const { toast } = useToast();
  const [isReacting, setIsReacting] = useState(false);
  const [isLiking, setIsLiking] = useState(false);

  // Get tag style based on tag value
  const getTagStyle = (tag: string | null) => {
    if (!tag) return '';
    
    const styles: Record<string, string> = {
      'Networking': 'bg-blue-100 text-blue-800',
      'Single': 'bg-pink-100 text-pink-800',
      'New in Town': 'bg-purple-100 text-purple-800',
      'Local': 'bg-green-100 text-green-800',
      'Tourist': 'bg-amber-100 text-amber-800'
    };
    
    return styles[tag] || 'bg-gray-100 text-gray-800';
  };

  const handleReaction = async (type: string) => {
    if (!isCheckedIn || user.id === currentUserId) return;
    
    setIsReacting(true);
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

  return (
    <div className={`flex items-start space-x-4 p-4 rounded-lg ${user.boosted ? 'bg-amber-50' : 'hover:bg-gray-50'}`}>
      {/* User avatar */}
      <div className="w-12 h-12 bg-gray-200 rounded-full flex-shrink-0 relative">
        <div className="w-full h-full rounded-full flex items-center justify-center bg-primary-100 text-primary uppercase font-bold text-lg">
          <span>{user.displayName.charAt(0)}</span>
        </div>
        {user.boosted && (
          <div className="absolute -right-1 -top-1 text-amber-500">
            🔥
          </div>
        )}
      </div>

      {/* User details */}
      <div className="flex-grow">
        <div className="flex items-center">
          <h4 className="font-bold">{user.displayName}</h4>
          {user.tag && (
            <span className={`ml-2 text-xs px-2 py-1 rounded-full ${getTagStyle(user.tag)}`}>
              {user.tag}
            </span>
          )}
        </div>
        <p className="text-gray-600 text-sm mt-1">{user.status}</p>
        
        {/* Interaction buttons */}
        <div className="mt-3 flex space-x-2 flex-wrap gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleReaction('wave')}
            disabled={!isCheckedIn || isReacting || user.id === currentUserId}
            className={`text-gray-500 hover:text-primary text-sm py-1 px-2 rounded hover:bg-gray-100 ${
              (!isCheckedIn || user.id === currentUserId) ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            👋 Wave
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleReaction('like')}
            disabled={!isCheckedIn || isReacting || user.id === currentUserId}
            className={`text-gray-500 hover:text-primary text-sm py-1 px-2 rounded hover:bg-gray-100 ${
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
            className={`text-gray-500 hover:text-primary text-sm py-1 px-2 rounded hover:bg-gray-100 ${
              (!isCheckedIn || user.id === currentUserId) ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            💬 Say Hi
          </Button>
          
          {showDatingHeart && (
            isMatched ? (
              <span className="inline-flex items-center px-2 py-1 rounded-full text-sm bg-pink-100 text-pink-700">
                Matched! 💕
              </span>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDatingLike}
                disabled={!isCheckedIn || isLiking || user.id === currentUserId}
                className="text-pink-500 hover:text-pink-600 hover:bg-pink-50"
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
