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
    <div className="vv-page-root animate-fade-in">
      <div
        className="vv-glass-v3 vv-glass-card vv-trim-frame rounded-2xl p-6"
        style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}
      >
        <div className="flex items-center space-x-2 mb-6">
          <Users className="h-6 w-6" style={{ color: "var(--neon-cyan)" }} />
          <h2 className="text-2xl font-bold text-white">Recently Met</h2>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center space-x-4 p-4 rounded-lg" style={{ background: "hsla(225, 20%, 12%, 0.6)", border: "1px solid hsla(187, 92%, 49%, 0.1)" }}>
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
            <Users className="h-16 w-16 mx-auto mb-4" style={{ color: "hsla(187, 92%, 49%, 0.3)" }} />
            <h3 className="text-lg font-medium text-white mb-2">No recent encounters yet</h3>
            <p className="text-gray-400 mb-4">
              Check in at venues to meet other people and see them here!
            </p>
            <Button 
              onClick={() => setLocation('/venues')}
              className="vv-neon-bubble"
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
                  className="vv-glass-v3 flex items-center space-x-4 p-4 rounded-xl transition-all hover:scale-[1.01]"
                  style={{ background: "hsla(225, 20%, 12%, 0.6)", border: "1px solid hsla(187, 92%, 49%, 0.1)", backdropFilter: "blur(12px) saturate(1.2)" }}
                >
                  {user.profilePictureUrl ? (
                    <img
                      src={user.profilePictureUrl}
                      alt={user.username}
                      className="w-12 h-12 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: "linear-gradient(135deg, var(--neon-cyan), var(--neon-purple))" }}>
                      <span className="text-white font-bold">
                        {user.username.charAt(0).toUpperCase()}
                      </span>
                    </div>
                  )}

                  <div className="flex-grow">
                    <h4 className="font-semibold text-white">
                      {user.username}
                    </h4>
                    <div className="flex flex-col gap-1 text-sm text-gray-400">
                      {venue && (
                        <div className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "var(--neon-cyan)" }} />
                          <span>{venue.name}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-gray-500 flex-shrink-0" />
                        <span>{formatTimeAgo(entry.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <Button 
                    variant="outline"
                    size="sm"
                    onClick={() => setLocation(`/user/${user.id}`)}
                    className="flex-shrink-0 vv-glass-pill"
                    style={{ borderColor: "hsla(187, 92%, 49%, 0.3)", color: "var(--neon-cyan)" }}
                  >
                    View Profile
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
