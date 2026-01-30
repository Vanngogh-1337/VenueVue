import { useEffect, useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getVenue, getVenueUsers, getCurrentUser, checkOut } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MapPin, ArrowLeft, Users, LogOut, Clock } from "lucide-react";
import UserCard from "@/components/user-card";
import CheckInModal from "@/components/check-in-modal";
import VenueChat from "@/components/venue-chat";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { boostProfile } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";

export default function CheckIn() {
  const { toast } = useToast();
  const [match, params] = useRoute('/venue/:id');
  const [_, setLocation] = useLocation();
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<string>("");
  const [isLeavingVenue, setIsLeavingVenue] = useState(false);

  useEffect(() => {
    if (!match) {
      setLocation('/venues');
    }
  }, [match, setLocation]);

  const venueId = params?.id ? parseInt(params.id) : 0;

  const { data: venue, isLoading: venueLoading } = useQuery({
    queryKey: [`/api/venues/${venueId}`],
    queryFn: () => getVenue(venueId),
    enabled: !!venueId,
  });

  const { data: users, isLoading: usersLoading, refetch: refetchUsers } = useQuery({
    queryKey: [`/api/venue/${venueId}/users`],
    queryFn: () => getVenueUsers(venueId),
    enabled: !!venueId,
  });

  const { data: currentUser, isLoading: currentUserLoading, refetch: refetchCurrentUser } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: getCurrentUser,
  });

  // Calculate time remaining until check-in expires (2 hours from check-in)
  useEffect(() => {
    if (!currentUser?.createdAt) {
      setTimeRemaining("");
      return;
    }

    const updateTimer = () => {
      const createdAt = new Date(currentUser.createdAt!).getTime();
      const expiresAt = createdAt + 2 * 60 * 60 * 1000; // 2 hours
      const now = Date.now();
      const remaining = expiresAt - now;

      if (remaining <= 0) {
        setTimeRemaining("Expired");
        refetchCurrentUser();
        refetchUsers();
        return;
      }

      const hours = Math.floor(remaining / (60 * 60 * 1000));
      const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));
      
      if (hours > 0) {
        setTimeRemaining(`${hours}h ${minutes}m left`);
      } else {
        setTimeRemaining(`${minutes}m left`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [currentUser?.createdAt, refetchCurrentUser, refetchUsers]);

  const isCheckedInHere = currentUser?.venueId === venueId;

  const handleCheckInClick = () => {
    setShowCheckInModal(true);
  };

  const handleCheckInSuccess = () => {
    setShowCheckInModal(false);
    refetchUsers();
    refetchCurrentUser();
    toast({
      title: "Checked In!",
      description: `You're now checked in to ${venue?.name}`,
      variant: "default",
    });
  };

  const handleBoostProfile = async () => {
    try {
      await boostProfile();
      refetchCurrentUser();
      refetchUsers();
      toast({
        title: "Profile Boosted! 🔥",
        description: "Your profile will appear at the top of the list for 5 minutes",
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to boost profile",
        variant: "destructive",
      });
    }
  };

  const handleLeaveVenue = async () => {
    setIsLeavingVenue(true);
    try {
      await checkOut();
      queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
      queryClient.invalidateQueries({ queryKey: [`/api/venue/${venueId}/users`] });
      refetchCurrentUser();
      refetchUsers();
      toast({
        title: "Left Venue",
        description: `You've checked out from ${venue?.name}`,
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to leave venue",
        variant: "destructive",
      });
    } finally {
      setIsLeavingVenue(false);
    }
  };

  const sortedUsers = [...(users || [])].sort((a, b) => {
    if (a.boosted && !b.boosted) return -1;
    if (!a.boosted && b.boosted) return 1;
    return 0;
  });

  if (venueLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <Skeleton className="h-8 w-1/3 mb-2" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      </div>
    );
  }

  if (!venue) {
    return (
      <div className="text-center py-16 bg-white rounded-2xl shadow-sm">
        <span className="text-6xl mb-4 block">🏢</span>
        <p className="text-red-500 text-lg font-medium">Venue not found</p>
        <p className="text-gray-400 mt-2">Please select another venue</p>
        <Button onClick={() => setLocation('/venues')} className="mt-6">
          Browse Venues
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Venue Hero Image */}
      <div className="relative -mx-4 md:mx-0 md:rounded-2xl overflow-hidden shadow-lg">
        <div className="h-64 md:h-80 bg-gray-200">
          <img 
            src={venue.imageUrl} 
            alt={venue.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        </div>
        
        {/* Back button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setLocation('/venues')}
          className="absolute top-4 left-4 bg-white/20 backdrop-blur-sm text-white hover:bg-white/30 rounded-full"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        
        {/* Venue info overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-6">
          <h2 className="text-3xl font-bold text-white mb-2">{venue.name}</h2>
          <p className="text-white/90 flex items-center">
            <MapPin className="h-4 w-4 mr-1" />
            <span>{venue.location}</span>
          </p>
        </div>
        
        {/* Active users badge */}
        <div className="absolute top-4 right-4">
          <div className="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-sm font-bold px-4 py-2 rounded-full flex items-center shadow-lg badge-pulse">
            <Users className="h-4 w-4 mr-2" />
            <span>{sortedUsers.length} here now</span>
          </div>
        </div>
      </div>

      {/* Check-in action bar */}
      <div className="bg-white rounded-2xl shadow-sm p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-gray-600">{venue.description}</p>
          <div className="flex-shrink-0">
            {isCheckedInHere ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <div className="flex items-center space-x-2">
                  <span className="bg-green-100 text-green-700 text-sm font-medium px-4 py-2 rounded-full flex items-center">
                    <span className="mr-1">✓</span> Checked In
                  </span>
                  {timeRemaining && (
                    <span className="bg-blue-50 text-blue-600 text-xs font-medium px-3 py-1.5 rounded-full flex items-center">
                      <Clock className="h-3 w-3 mr-1" />
                      {timeRemaining}
                    </span>
                  )}
                </div>
                <div className="flex items-center space-x-2">
                  <Button 
                    onClick={handleBoostProfile}
                    className={`rounded-full text-sm font-medium px-4 ${
                      currentUser?.boosted 
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white hover:from-amber-500 hover:to-orange-600' 
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                    disabled={currentUserLoading}
                  >
                    <span className="mr-1">{currentUser?.boosted ? '🔥' : '⚡'}</span>
                    {currentUser?.boosted ? 'Boosted!' : 'Boost'}
                  </Button>
                  <Button 
                    onClick={handleLeaveVenue}
                    variant="outline"
                    className="rounded-full text-sm font-medium px-4 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                    disabled={isLeavingVenue}
                  >
                    <LogOut className="h-4 w-4 mr-1" />
                    {isLeavingVenue ? 'Leaving...' : 'Leave'}
                  </Button>
                </div>
              </div>
            ) : (
              <Button 
                onClick={handleCheckInClick}
                className="bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white font-medium py-3 px-6 rounded-full shadow-md transition-transform hover:scale-105"
              >
                <span className="mr-2">📍</span> Check In Here
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* User list */}
      <div className="bg-white rounded-2xl shadow-sm p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-gray-900">People Here</h3>
          <span className="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-sm font-bold px-4 py-1.5 rounded-full">
            {usersLoading ? '...' : `${sortedUsers.length} active`}
          </span>
        </div>

        {usersLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-start space-x-4 p-4 rounded-xl bg-gray-50 animate-pulse">
                <Skeleton className="w-14 h-14 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-5 w-1/4 mb-2" />
                  <Skeleton className="h-4 w-3/4" />
                  <div className="mt-3 flex space-x-2">
                    <Skeleton className="h-9 w-20 rounded-full" />
                    <Skeleton className="h-9 w-20 rounded-full" />
                    <Skeleton className="h-9 w-20 rounded-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : sortedUsers.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <span className="text-5xl mb-4 block opacity-50">👥</span>
            <p className="font-medium text-lg">No one here yet</p>
            <p className="text-sm mt-1 text-gray-400">Be the first to check in!</p>
          </div>
        ) : (
          <div className="space-y-3 animate-stagger">
            {sortedUsers.map((user, index) => (
              <div 
                key={user.id} 
                className="animate-slide-up"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <UserCard 
                  user={user} 
                  isCheckedIn={isCheckedInHere}
                  currentUserId={currentUser?.id}
                />
              </div>
            ))}
          </div>
        )}

        {!isCheckedInHere && (
          <div className="mt-6 bg-gradient-to-r from-blue-50 to-teal-50 rounded-xl p-4 text-sm text-gray-600 flex items-center border border-blue-100">
            <span className="text-primary mr-3 text-xl">💡</span>
            <span>Check in to interact with people at this venue</span>
          </div>
        )}
      </div>

      {/* Venue Chat */}
      <VenueChat venueId={venueId} isCheckedInHere={isCheckedInHere} />

      {/* Check-in Modal */}
      <CheckInModal 
        show={showCheckInModal} 
        onClose={() => setShowCheckInModal(false)}
        venueId={venueId}
        venueName={venue.name}
        onSuccess={handleCheckInSuccess}
      />
    </div>
  );
}
