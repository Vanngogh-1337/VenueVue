import { useEffect, useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getVenue, getVenueUsers, getCurrentUser } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";
import UserCard from "@/components/user-card";
import CheckInModal from "@/components/check-in-modal";
import VenueChat from "@/components/venue-chat";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { boostProfile } from "@/lib/api";

export default function CheckIn() {
  const { toast } = useToast();
  const [match, params] = useRoute('/venue/:id');
  const [_, setLocation] = useLocation();
  const [showCheckInModal, setShowCheckInModal] = useState(false);

  // If we don't have a match, redirect to the venues page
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

  // Sort users with boosted profiles first
  const sortedUsers = [...(users || [])].sort((a, b) => {
    if (a.boosted && !b.boosted) return -1;
    if (!a.boosted && b.boosted) return 1;
    return 0;
  });

  if (venueLoading) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <Skeleton className="h-8 w-1/3 mb-2" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      </div>
    );
  }

  if (!venue) {
    return (
      <div className="text-center py-8">
        <p className="text-red-500">Venue not found. Please select another venue.</p>
        <Button onClick={() => setLocation('/venues')} className="mt-4">
          Browse Venues
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Venue header */}
      <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">{venue.name}</h2>
            <p className="text-gray-600">
              <MapPin className="inline-block h-4 w-4 mr-1" />
              <span>{venue.location}</span>
            </p>
          </div>
          <div className="mt-4 md:mt-0">
            {isCheckedInHere ? (
              <div className="flex items-center space-x-4">
                <span className="bg-green-100 text-green-800 text-xs font-medium px-3 py-1 rounded-full flex items-center">
                  <span className="mr-1">✓</span> Checked In
                </span>
                <Button 
                  onClick={handleBoostProfile}
                  className={`flex items-center text-sm font-medium py-1 px-3 rounded-lg ${
                    currentUser?.boosted 
                      ? 'bg-amber-100 text-amber-800' 
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                  disabled={currentUserLoading}
                >
                  <span className={`mr-1 ${currentUser?.boosted ? 'text-amber-500' : ''}`}>
                    {currentUser?.boosted ? '🔥' : '⚡'}
                  </span>
                  <span>{currentUser?.boosted ? 'Boosted!' : 'Boost Profile'}</span>
                </Button>
              </div>
            ) : (
              <Button 
                onClick={handleCheckInClick}
                className="bg-primary hover:bg-primary/90 text-white font-medium py-2 px-4 rounded-lg flex items-center"
              >
                <span className="mr-2">📍</span> Check In Here
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* User list */}
      <div className="bg-white rounded-xl shadow-sm p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold">People at this venue</h3>
          <span className="bg-primary-100 text-primary-800 text-sm font-medium px-3 py-1 rounded-full">
            {usersLoading ? '...' : `${sortedUsers.length} here`}
          </span>
        </div>

        {usersLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-start space-x-4 p-4 rounded-lg">
                <Skeleton className="w-12 h-12 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-5 w-1/4 mb-2" />
                  <Skeleton className="h-4 w-3/4" />
                  <div className="mt-3 flex space-x-2">
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="h-8 w-16" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : sortedUsers.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <span className="text-4xl mb-3 block opacity-30">👥</span>
            <p>No one has checked in yet</p>
            <p className="text-sm mt-1">Be the first!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sortedUsers.map((user) => (
              <UserCard 
                key={user.id} 
                user={user} 
                isCheckedIn={isCheckedInHere}
                currentUserId={currentUser?.id}
              />
            ))}
          </div>
        )}

        {/* Not checked in message */}
        {!isCheckedInHere && (
          <div className="mt-6 bg-gray-50 rounded-lg p-4 text-sm text-gray-600 flex items-center">
            <span className="text-primary mr-2">ℹ️</span>
            <span>You need to check in to interact with people at this venue</span>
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
