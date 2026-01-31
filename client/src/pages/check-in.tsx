import { useEffect, useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getVenue, getVenueUsers, getCurrentUser, checkOut, getVenueEvents, createRSVP, getUserRSVPs, getVenueQRCode, checkInWithCode } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MapPin, ArrowLeft, Users, LogOut, Clock, Calendar, Star, CalendarCheck, QrCode, KeyRound, Sparkles, Phone, ShoppingCart, MessageCircle } from "lucide-react";
import UserCard from "@/components/user-card";
import CheckInModal from "@/components/check-in-modal";
import VenueChat from "@/components/venue-chat";
import UserProfileModal from "@/components/user-profile-modal";
import ReservationModal from "@/components/reservation-modal";
import QRCodeModal from "@/components/qr-code-modal";
import StoriesCarousel from "@/components/stories-carousel";
import StoryModal from "@/components/story-modal";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { boostProfile } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Event, Rsvp } from "@shared/schema";

export default function CheckIn() {
  const { toast } = useToast();
  const { user: authUser } = useAuth();
  const [match, params] = useRoute('/venue/:id');
  const [_, setLocation] = useLocation();
  const [showCheckInModal, setShowCheckInModal] = useState(false);
  const [showReservationModal, setShowReservationModal] = useState(false);
  const [showQRCodeModal, setShowQRCodeModal] = useState(false);
  const [showCodeEntryModal, setShowCodeEntryModal] = useState(false);
  const [showStoryModal, setShowStoryModal] = useState(false);
  const [checkInCodeInput, setCheckInCodeInput] = useState("");
  const [isSubmittingCode, setIsSubmittingCode] = useState(false);
  const [timeRemaining, setTimeRemaining] = useState<string>("");
  const [isLeavingVenue, setIsLeavingVenue] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showCallStaffModal, setShowCallStaffModal] = useState(false);
  const [staffCallMessage, setStaffCallMessage] = useState("");
  const [isCallingStaff, setIsCallingStaff] = useState(false);

  const handleOpenProfile = (userId: number) => {
    setSelectedUserId(userId);
    setShowProfileModal(true);
  };

  const handleCloseProfile = () => {
    setShowProfileModal(false);
    setSelectedUserId(null);
  };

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

  const { data: events, isLoading: eventsLoading } = useQuery<Event[]>({
    queryKey: ['/api/venue', venueId, 'events'],
    queryFn: () => getVenueEvents(venueId),
    enabled: !!venueId,
  });

  const { data: userRsvps } = useQuery<Rsvp[]>({
    queryKey: ['/api/user/rsvps'],
    queryFn: getUserRSVPs,
  });

  const { data: qrCodeData, refetch: refetchQRCode } = useQuery({
    queryKey: ['/api/venue', venueId, 'qr'],
    queryFn: () => getVenueQRCode(venueId),
    enabled: false,
  });

  const handleShowQRCode = async () => {
    await refetchQRCode();
    setShowQRCodeModal(true);
  };

  const handleCodeCheckIn = async () => {
    if (!checkInCodeInput.trim()) {
      toast({
        title: "Error",
        description: "Please enter a check-in code",
        variant: "destructive",
      });
      return;
    }

    setIsSubmittingCode(true);
    try {
      const result = await checkInWithCode(checkInCodeInput.trim());
      if (result.checkIn && result.venue) {
        setShowCodeEntryModal(false);
        setCheckInCodeInput("");
        setLocation(`/venue/${result.venue.id}`);
        queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
        toast({
          title: "Checked In!",
          description: `You're now checked in to ${result.venue.name}`,
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Invalid check-in code. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmittingCode(false);
    }
  };

  const rsvpMutation = useMutation({
    mutationFn: ({ eventId, status }: { eventId: number; status: 'going' | 'interested' | 'not_going' }) => 
      createRSVP(eventId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/rsvps'] });
      toast({
        title: "RSVP Updated!",
        description: "Your response has been recorded",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update RSVP",
        variant: "destructive",
      });
    }
  });

  const getUserRsvpForEvent = (eventId: number) => {
    return userRsvps?.find(rsvp => rsvp.eventId === eventId);
  };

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

  const handleCallStaff = async () => {
    if (!isCheckedInHere) {
      toast({
        title: "Check in first",
        description: "You need to be checked in to call staff",
        variant: "destructive",
      });
      return;
    }
    setShowCallStaffModal(true);
  };

  const submitCallStaff = async () => {
    setIsCallingStaff(true);
    try {
      // Send a message to the venue chat to call staff
      const message = staffCallMessage.trim() || "I need assistance";
      await fetch('/api/venue-messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          venueId,
          content: `🔔 STAFF CALL: ${message}`,
        }),
      });
      queryClient.invalidateQueries({ queryKey: [`/api/venue/${venueId}/messages`] });
      setShowCallStaffModal(false);
      setStaffCallMessage("");
      toast({
        title: "Staff Notified",
        description: "A staff member will assist you shortly",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to call staff. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsCallingStaff(false);
    }
  };

  const handleOrderInApp = () => {
    toast({
      title: "Order In-App",
      description: "This feature is coming soon! Ask your server in the meantime.",
    });
  };

  if (venueLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-6">
          <Skeleton className="h-8 w-1/3 mb-2" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      </div>
    );
  }

  if (!venue) {
    return (
      <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl shadow-sm">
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
      {/* Venue Hero Image - Full Width */}
      <div className="relative -mx-4 md:-mx-6 lg:-mx-8 md:rounded-none overflow-hidden shadow-xl">
        <div className="h-72 md:h-96 lg:h-[28rem] bg-gray-200">
          <img 
            src={venue.imageUrl} 
            alt={venue.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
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
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-gray-600 dark:text-gray-300">{venue.description}</p>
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
              <div className="flex items-center gap-2">
                <Button 
                  onClick={handleCheckInClick}
                  className="bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white font-medium py-3 px-6 rounded-full shadow-md transition-transform hover:scale-105"
                >
                  <span className="mr-2">📍</span> Check In Here
                </Button>
                <Button
                  onClick={() => setShowCodeEntryModal(true)}
                  variant="outline"
                  className="rounded-full py-3 px-4 border-primary/30 text-primary hover:bg-primary/5"
                >
                  <KeyRound className="h-4 w-4 mr-1" />
                  Enter Code
                </Button>
              </div>
            )}
          </div>
        </div>
        {authUser?.userType === 'venue' && (
          <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-primary" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Venue QR Check-in</span>
              </div>
              <Button
                onClick={handleShowQRCode}
                variant="outline"
                className="rounded-full border-primary text-primary hover:bg-primary/10"
              >
                <QrCode className="h-4 w-4 mr-2" />
                Show QR Code
              </Button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Share this QR code with guests for quick check-in
            </p>
          </div>
        )}
      </div>

      {/* Venue Service Actions */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-3 uppercase tracking-wide">Quick Actions</h3>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={handleCallStaff}
            variant="outline"
            className="flex-1 min-w-[140px] rounded-full border-amber-300 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 dark:border-amber-600 dark:text-amber-400"
          >
            <Phone className="h-4 w-4 mr-2" />
            Call Staff
          </Button>
          <Button
            onClick={handleOrderInApp}
            variant="outline"
            className="flex-1 min-w-[140px] rounded-full border-green-300 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 dark:border-green-600 dark:text-green-400"
          >
            <ShoppingCart className="h-4 w-4 mr-2" />
            Order In-App
          </Button>
          <Button
            onClick={() => setShowReservationModal(true)}
            variant="outline"
            className="flex-1 min-w-[140px] rounded-full border-primary/30 text-primary hover:bg-primary/5"
          >
            <Calendar className="h-4 w-4 mr-2" />
            Make Reservation
          </Button>
        </div>
      </div>

      {/* Tonight's Look Stories Section */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center">
            <Sparkles className="h-5 w-5 mr-2 text-primary" />
            Tonight's Look
          </h3>
          <span className="text-xs text-gray-500 dark:text-gray-400">24h stories</span>
        </div>
        <StoriesCarousel 
          venueId={venueId} 
          isCheckedIn={isCheckedInHere}
          onAddStory={() => setShowStoryModal(true)}
        />
      </div>

      {/* Guest Avatars - Horizontal Scrollable - Visible to Everyone */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-5">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center">
            <Users className="h-5 w-5 mr-2 text-primary" />
            Who's Here
          </h3>
          <span className="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-xs font-bold px-3 py-1 rounded-full animate-pulse">
            {usersLoading ? '...' : `${sortedUsers.length} live`}
          </span>
        </div>

        {usersLoading ? (
          <div className="flex space-x-3 overflow-x-auto pb-2">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="w-14 h-14 rounded-full flex-shrink-0" />
            ))}
          </div>
        ) : sortedUsers.length === 0 ? (
          <div className="text-center py-6 text-gray-400">
            <span className="text-3xl block mb-2">👥</span>
            <p className="text-sm">No one here yet. Be the first!</p>
          </div>
        ) : (
          <div className="flex space-x-3 overflow-x-auto pb-2 scrollbar-hide">
            {sortedUsers.map((user) => {
              const userId = parseInt(user.sessionId);
              return (
                <button
                  key={user.id}
                  onClick={() => !isNaN(userId) && handleOpenProfile(userId)}
                  className="relative flex-shrink-0 group cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-full transition-transform hover:scale-110"
                  title={user.displayName}
                >
                  <div className={`w-14 h-14 rounded-full flex items-center justify-center bg-gradient-to-br from-primary/80 to-teal-500 text-white uppercase font-bold text-lg shadow-md overflow-hidden ${user.boosted ? 'ring-2 ring-amber-400 ring-offset-2' : ''}`}>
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
                    <div className="absolute -right-1 -top-1 text-sm">🔥</div>
                  )}
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-gray-900/80 text-white text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity">
                    {user.displayName}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <p className="text-xs text-gray-400 mt-3 text-center">
          Tap on a profile to view details
        </p>
      </div>

      {/* User list - Detailed Cards */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">People Here</h3>
          <span className="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-sm font-bold px-4 py-1.5 rounded-full">
            {usersLoading ? '...' : `${sortedUsers.length} active`}
          </span>
        </div>

        {usersLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-start space-x-4 p-4 rounded-xl bg-gray-50 dark:bg-gray-700 animate-pulse">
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
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">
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
                  onOpenProfile={handleOpenProfile}
                />
              </div>
            ))}
          </div>
        )}

        {!isCheckedInHere && (
          <div className="mt-6 bg-gradient-to-r from-blue-50 to-teal-50 dark:from-blue-900/30 dark:to-teal-900/30 rounded-xl p-4 text-sm text-gray-600 dark:text-gray-300 flex items-center border border-blue-100 dark:border-blue-800">
            <span className="text-primary mr-3 text-xl">💡</span>
            <span>Check in to interact with people at this venue</span>
          </div>
        )}
      </div>

      {/* Events Section */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm p-6">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center">
            <Calendar className="h-5 w-5 mr-2 text-primary" />
            Upcoming Events
          </h3>
          <Button 
            onClick={() => setShowReservationModal(true)}
            className="bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white font-medium rounded-full"
          >
            <CalendarCheck className="h-4 w-4 mr-2" />
            Make Reservation
          </Button>
        </div>

        {eventsLoading ? (
          <div className="space-y-4">
            {[...Array(2)].map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : !events || events.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No upcoming events</p>
            <p className="text-sm mt-1 text-gray-400">Check back later for events at this venue</p>
          </div>
        ) : (
          <div className="space-y-4">
            {events.filter(event => new Date(event.eventDate) >= new Date()).map((event) => {
              const userRsvp = getUserRsvpForEvent(event.id);
              const eventDate = new Date(event.eventDate);
              
              return (
                <div key={event.id} className="border border-gray-100 dark:border-gray-700 rounded-xl p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                  <div className="flex items-start gap-4">
                    {event.imageUrl ? (
                      <img src={event.imageUrl} alt={event.title} className="w-20 h-20 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-primary/20 to-teal-500/20 flex items-center justify-center flex-shrink-0">
                        <Calendar className="h-8 w-8 text-primary" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-gray-900 dark:text-white">{event.title}</h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mt-1">{event.description}</p>
                      <div className="flex items-center gap-2 mt-2 text-sm text-primary">
                        <Clock className="h-4 w-4" />
                        <span>{eventDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at {eventDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex gap-2 mt-4">
                    <Button
                      size="sm"
                      variant={userRsvp?.status === 'going' ? 'default' : 'outline'}
                      onClick={() => rsvpMutation.mutate({ eventId: event.id, status: 'going' })}
                      disabled={rsvpMutation.isPending}
                      className={userRsvp?.status === 'going' ? 'bg-green-500 hover:bg-green-600' : ''}
                    >
                      <Star className="h-4 w-4 mr-1" />
                      Going
                    </Button>
                    <Button
                      size="sm"
                      variant={userRsvp?.status === 'interested' ? 'default' : 'outline'}
                      onClick={() => rsvpMutation.mutate({ eventId: event.id, status: 'interested' })}
                      disabled={rsvpMutation.isPending}
                      className={userRsvp?.status === 'interested' ? 'bg-blue-500 hover:bg-blue-600' : ''}
                    >
                      Interested
                    </Button>
                  </div>
                </div>
              );
            })}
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

      {/* User Profile Modal */}
      <UserProfileModal 
        userId={selectedUserId}
        isOpen={showProfileModal}
        onClose={handleCloseProfile}
      />

      {/* Reservation Modal */}
      <ReservationModal
        isOpen={showReservationModal}
        onClose={() => setShowReservationModal(false)}
        venueId={venueId}
        venueName={venue?.name || ""}
      />

      {/* QR Code Modal */}
      {qrCodeData && (
        <QRCodeModal
          isOpen={showQRCodeModal}
          onClose={() => setShowQRCodeModal(false)}
          qrCode={qrCodeData.qrCode}
          checkInCode={qrCodeData.checkInCode}
          venueName={venue?.name || ""}
        />
      )}

      {/* Story Modal */}
      <StoryModal
        isOpen={showStoryModal}
        onClose={() => setShowStoryModal(false)}
        venueId={venueId}
      />

      {/* Code Entry Modal */}
      <Dialog open={showCodeEntryModal} onOpenChange={setShowCodeEntryModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              Quick Check-in with Code
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Enter the 6-character venue code to check in instantly
            </p>
            <Input
              value={checkInCodeInput}
              onChange={(e) => setCheckInCodeInput(e.target.value.toUpperCase())}
              placeholder="Enter code (e.g., ABC123)"
              maxLength={6}
              className="text-center text-2xl font-mono tracking-widest uppercase"
            />
            <Button
              onClick={handleCodeCheckIn}
              disabled={isSubmittingCode || checkInCodeInput.length < 6}
              className="w-full bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90"
            >
              {isSubmittingCode ? 'Checking in...' : 'Check In'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Call Staff Modal */}
      <Dialog open={showCallStaffModal} onOpenChange={setShowCallStaffModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Phone className="h-5 w-5 text-amber-500" />
              Call Staff
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              A staff member will be notified and come to assist you.
            </p>
            <Input
              placeholder="What do you need help with? (optional)"
              value={staffCallMessage}
              onChange={(e) => setStaffCallMessage(e.target.value)}
              className="text-center"
            />
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setShowCallStaffModal(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={submitCallStaff}
                disabled={isCallingStaff}
                className="flex-1 bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600"
              >
                {isCallingStaff ? 'Calling...' : 'Call Staff'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
