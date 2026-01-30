import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getMatches } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { Heart, MessageCircle } from "lucide-react";
import type { Match } from "@shared/schema";

interface MatchWithUser extends Match {
  otherUsername?: string;
}

export default function Matches() {
  const { user } = useAuth();
  const [_, setLocation] = useLocation();
  
  const { data: matches, isLoading } = useQuery<Match[]>({
    queryKey: ['/api/dating/matches'],
    queryFn: getMatches,
  });

  const confirmedMatches = matches?.filter(m => m.status === 'matched') || [];

  const getOtherUserId = (match: Match) => {
    return match.userId1 === user?.id ? match.userId2 : match.userId1;
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
      <div className="flex items-center space-x-2 mb-6">
        <Heart className="text-pink-500 h-6 w-6" />
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Your Matches</h2>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center space-x-4 p-4 rounded-lg border dark:border-gray-700">
              <Skeleton className="w-12 h-12 rounded-full" />
              <div className="flex-grow">
                <Skeleton className="h-5 w-32 mb-2" />
                <Skeleton className="h-4 w-24" />
              </div>
              <Skeleton className="h-9 w-20" />
            </div>
          ))}
        </div>
      ) : confirmedMatches.length === 0 ? (
        <div className="text-center py-12">
          <Heart className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No matches yet</h3>
          <p className="text-gray-500 dark:text-gray-400">
            Keep liking people to find your matches!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {confirmedMatches.map((match) => {
            const otherUserId = getOtherUserId(match);
            return (
              <div 
                key={match.id} 
                className="flex items-center space-x-4 p-4 rounded-lg border dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <div className="w-12 h-12 bg-pink-100 dark:bg-pink-900/30 rounded-full flex items-center justify-center">
                  <span className="text-pink-600 dark:text-pink-400 font-bold text-lg">
                    U
                  </span>
                </div>
                <div className="flex-grow">
                  <h4 className="font-semibold text-gray-900 dark:text-white">User #{otherUserId}</h4>
                  <span className="text-sm text-pink-500 flex items-center">
                    <Heart className="h-3 w-3 mr-1 fill-current" /> Matched!
                  </span>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setLocation(`/chat/${otherUserId}`)}
                >
                  <MessageCircle className="h-4 w-4 mr-1" /> Chat
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
