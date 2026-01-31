import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getRecentlyMet } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, MapPin, Clock } from "lucide-react";
import type { User } from "@shared/schema";

interface RecentlyMetUser {
  id: number;
  userId: number;
  metUserId: number;
  venueId: number;
  createdAt: string | Date;
  user: {
    id: number;
    username: string;
    profilePictureUrl: string | null;
  } | null;
  venue: {
    id: number;
    name: string;
  } | null;
}

function formatTimeAgo(date: string | Date): string {
  const now = new Date();
  const createdDate = typeof date === 'string' ? new Date(date) : date;
  const diff = now.getTime() - createdDate.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function RecentlyMet() {
  const [_, setLocation] = useLocation();
  
  const { data: recentlyMet, isLoading } = useQuery<RecentlyMetUser[]>({
    queryKey: ['/api/recently-met'],
    queryFn: getRecentlyMet,
  });

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
      <div className="flex items-center space-x-2 mb-6">
        <Users className="text-purple-500 h-6 w-6" />
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Recently Met</h2>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center space-x-4 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
              <Skeleton className="w-12 h-12 rounded-full" />
              <div className="flex-grow">
                <Skeleton className="h-5 w-32 mb-2" />
                <Skeleton className="h-4 w-48" />
              </div>
              <Skeleton className="h-9 w-24" />
            </div>
          ))}
        </div>
      ) : !recentlyMet || recentlyMet.length === 0 ? (
        <div className="text-center py-12">
          <Users className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No recent encounters yet</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-4">
            Check in at venues to meet other people and see them here!
          </p>
          <Button 
            onClick={() => setLocation('/venues')}
            className="bg-primary hover:bg-primary/90 text-white"
          >
            Browse Venues
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {recentlyMet.map((entry) => {
            const user = entry.user;
            const venue = entry.venue;
            
            if (!user) return null;

            return (
              <div 
                key={`${entry.metUserId}-${entry.venueId}-${entry.createdAt}`}
                className="flex items-center space-x-4 p-4 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                {/* User Avatar */}
                {user.profilePictureUrl ? (
                  <img
                    src={user.profilePictureUrl}
                    alt={user.username}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center">
                    <span className="text-purple-600 dark:text-purple-400 font-bold">
                      {user.username.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}

                {/* User Info */}
                <div className="flex-grow">
                  <h4 className="font-semibold text-gray-900 dark:text-white">
                    {user.username}
                  </h4>
                  <div className="flex flex-col gap-1 text-sm text-gray-600 dark:text-gray-400">
                    {venue && (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-purple-500 flex-shrink-0" />
                        <span>{venue.name}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-gray-400 flex-shrink-0" />
                      <span>{formatTimeAgo(entry.createdAt)}</span>
                    </div>
                  </div>
                </div>

                {/* View Profile Button */}
                <Button 
                  variant="outline"
                  size="sm"
                  onClick={() => setLocation(`/user/${user.id}`)}
                  className="flex-shrink-0"
                >
                  View Profile
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
