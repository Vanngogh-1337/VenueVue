import { Users, QrCode, Heart } from "lucide-react";
import VibeMeter from "@/components/vibe-meter";
import { useFeatureFlag, featureFlags } from "@/lib/featureFlags";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Venue } from "@shared/schema";

type VenueWithActiveCount = Venue & { activeUserCount?: number; liveCheckIns?: number };

interface VenueCardProps {
  venue: VenueWithActiveCount;
  showActiveCount?: boolean;
  showLikeButton?: boolean;
  userCheckedInVenueId?: number | null;
}

export default function VenueCard({ venue, showActiveCount = false, showLikeButton = true, userCheckedInVenueId }: VenueCardProps) {
  const [_, setLocation] = useLocation();
  const vibeMeterEnabled = useFeatureFlag('enableVibeMeterV1');
  
  const { data: likeStatus } = useQuery<{ success: boolean; liked: boolean }>({
    queryKey: ['/api/venues', venue.id, 'like'],
    enabled: showLikeButton,
  });
  
  const likeMutation = useMutation({
    mutationFn: async () => {
      if (likeStatus?.liked) {
        await apiRequest('DELETE', `/api/venues/${venue.id}/like`);
      } else {
        await apiRequest('POST', `/api/venues/${venue.id}/like`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', venue.id, 'like'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users/me/liked-venues'] });
    },
  });
  
  const handleLikeClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    likeMutation.mutate();
  };
  
  const isLiked = likeStatus?.liked ?? false;
  const isCheckedInHere = userCheckedInVenueId === venue.id;

  const viewVenueUsers = () => {
    setLocation(`/venue/${venue.id}`);
  };

  const checkIntoVenue = () => {
    setLocation(`/venue/${venue.id}`);
  };

  const displayUserCount = featureFlags.exploreLiveCountFixV1
    ? (venue.liveCheckIns ?? venue.activeUserCount ?? venue.activeUsers)
    : (showActiveCount && venue.activeUserCount !== undefined 
        ? venue.activeUserCount 
        : venue.activeUsers);

  return (
    <div className="vv-glass vv-glass-v3 vv-glass-card vv-activity-card vv-focusable flex flex-col h-full press-scale" data-glass="true" data-golden="true">
      {/* Venue image */}
      <div className="h-56 bg-[hsl(225,14%,11%)] relative overflow-hidden rounded-t-[1.25rem]">
        {venue.imageUrl ? (
          <img 
            src={venue.imageUrl} 
            alt={venue.name} 
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-110" 
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/20 to-teal-500/20">
            <span className="text-6xl">🏢</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        
        {/* Active users badge - prominent */}
        <div className="absolute top-4 right-4 flex flex-col gap-2 items-end">
          <div data-testid="trending-badge" className="trending-badge vv-badge-neon vv-glass-v3 vv-glass-pill vv-focusable" data-glass="true">
            <Users className="h-4 w-4 mr-1" />
            <span data-testid="explore-venue-livecount">{displayUserCount}</span>
            <span data-testid="explore-venue-livecount-key" hidden>{venue.id}</span>
          </div>
          {venue.checkInCode && (
            <div className="vv-badge-neon bg-[hsl(225,14%,11%)] backdrop-blur-sm text-[hsl(220,14%,92%)] text-xs font-medium px-2 py-1 rounded-full flex items-center shadow-md border border-[hsl(225,10%,18%)]">
              <QrCode className="h-3 w-3 mr-1 text-primary" />
              QR Check-in
            </div>
          )}
          {vibeMeterEnabled && <VibeMeter venueId={venue.id} compact />}
        </div>
        
        {/* Like/Save button */}
        {showLikeButton && (
          <button
            data-testid="venue-like-btn"
            onClick={handleLikeClick}
            disabled={likeMutation.isPending}
            className={`absolute top-4 left-4 w-10 h-10 rounded-full flex items-center justify-center transition-all shadow-lg ${
              isLiked 
                ? 'bg-red-500 text-white hover:bg-red-600' 
                : 'bg-black/50 backdrop-blur-sm text-white hover:bg-black/70'
            }`}
          >
            <Heart className={`h-5 w-5 ${isLiked ? 'fill-current' : ''}`} />
          </button>
        )}
        
        {/* Venue name overlay */}
        <div className="absolute bottom-4 left-4 right-4">
          <h3 className="font-bold text-xl text-white mb-1 drop-shadow-lg">{venue.name}</h3>
          <p className="text-white/90 text-sm flex items-center">
            <span className="mr-1">📍</span>
            <span>{venue.location}</span>
          </p>
        </div>
      </div>

      {/* Venue details */}
      <div className="p-5 flex-grow bg-[hsl(225,14%,11%)]">
        <p className="text-[hsl(220,10%,58%)] text-sm line-clamp-2">{venue.description}</p>
      </div>

      {/* Action buttons */}
      <div className="p-5 pt-0 bg-[hsl(225,14%,11%)] rounded-b-[1.25rem]">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="flex-1 vv-btn-glass-outline text-sm rounded-full transition-all"
            onClick={viewVenueUsers}
          >
            <Users className="h-4 w-4 mr-1" /> See People
          </Button>
          {isCheckedInHere ? (
            <Button
              className="flex-1 bg-green-500/25 hover:bg-green-500/35 text-green-400 border border-green-500/40 backdrop-blur-sm text-sm font-medium rounded-full shadow-md press-scale"
              onClick={viewVenueUsers}
            >
              ✓ Checked In
            </Button>
          ) : (
            <Button
              className="flex-1 vv-btn-glass-rgb text-sm font-medium rounded-full press-scale"
              onClick={checkIntoVenue}
            >
              <span>Check In</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
