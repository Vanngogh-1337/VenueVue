import { useEffect, useState, useRef, useMemo } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getVenue, getVenueUsers, getCurrentUser, checkOut, getVenueEvents, createRSVP, getUserRSVPs, getVenueQRCode, checkInWithCode } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MapPin, ArrowLeft, Users, LogOut, Clock, Calendar, Star, CalendarCheck, QrCode, KeyRound, Sparkles, Phone, ShoppingCart, MessageCircle, UtensilsCrossed, ChevronDown, Image, Video } from "lucide-react";
import UserCard from "@/components/user-card";
import PersonHereRailCard from "@/components/people/PersonHereRailCard";
import CheckInModal from "@/components/check-in-modal";
import VenueChat from "@/components/venue-chat";
import UserProfileModal from "@/components/user-profile-modal";
import ReservationModal from "@/components/reservation-modal";
import QRCodeModal from "@/components/qr-code-modal";
import StoriesCarousel from "@/components/stories-carousel";
import StoryModal from "@/components/story-modal";
import { formatTimeRemaining as i18nFormatTimeRemaining } from '@/i18n/relativeTime';
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { boostProfile } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import type { Event, Rsvp } from "@shared/schema";
import { tryAwardCheckInBadges } from '@/badges/badgeService';
import { ScrollHintWrapper } from '@/components/ui/ScrollHintWrapper';
import { useStableRealtimeList } from '@/hooks/useStableRealtimeList';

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
  const peopleHereRailRef = useRef<HTMLDivElement>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [activeMenuSection, setActiveMenuSection] = useState<string | null>(null);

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

  const { data: venue, isLoading: venueLoading, isError: venueError, refetch: refetchVenue } = useQuery({
    queryKey: ['/api/venues', venueId],
    queryFn: () => getVenue(venueId),
    enabled: !!venueId,
  });

  const { data: users, isLoading: usersLoading, refetch: refetchUsers } = useQuery({
    queryKey: ['/api/venue', venueId, 'users'],
    queryFn: () => getVenueUsers(venueId),
    enabled: !!venueId,
    refetchInterval: 20000,
    staleTime: 15000,
    refetchOnWindowFocus: false,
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

  const { data: venueMedia = [], isLoading: venueMediaLoading } = useQuery<any[]>({
    queryKey: ['/api/venues', venueId, 'media'],
    queryFn: async () => {
      const res = await fetch(`/api/venues/${venueId}/media`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!venueId,
  });

  const { data: wallet, refetch: refetchWallet } = useQuery<{ balance: number }>({
    queryKey: ['/api/wallet'],
    enabled: !!currentUser,
  });

  const { data: venueMenuData } = useQuery<any>({
    queryKey: ['/api/venues', venueId, 'menu'],
    queryFn: () => fetch(`/api/venues/${venueId}/menu`).then(r => r.json()),
    enabled: !!venueId,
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
        queryClient.invalidateQueries({ queryKey: ['/api/venues'] });
        queryClient.invalidateQueries({ queryKey: ['/api/venue', result.venue.id, 'users'] });

        const { useBeaconStore } = await import("@/lib/beaconStore");
        const beaconState = useBeaconStore.getState();
        beaconState.setVenueId(result.venue.id);
        if (result.venue.placeId) {
          beaconState.setPlaceId(result.venue.placeId);
        }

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
        setTimeRemaining(i18nFormatTimeRemaining(0));
        refetchCurrentUser();
        refetchUsers();
        return;
      }

      setTimeRemaining(i18nFormatTimeRemaining(remaining));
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
    queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
    queryClient.invalidateQueries({ queryKey: ['/api/venue', venueId, 'users'] });
    queryClient.invalidateQueries({ queryKey: ['/api/venues'] });
    queryClient.invalidateQueries({ queryKey: ['/api/venues', venueId] });
    toast({
      title: "Checked In!",
      description: `You're now checked in to ${venue?.name}`,
      variant: "default",
    });
    tryAwardCheckInBadges({ venueId });
  };

  const handleBoostProfile = async () => {
    try {
      await boostProfile();
      refetchCurrentUser();
      refetchUsers();
      refetchWallet();
      toast({
        title: "Profile Boosted! 🔥",
        description: "Your profile will appear at the top of the list for 5 minutes",
        variant: "default",
      });
    } catch (error: any) {
      const message = error?.message || 'Failed to boost profile';
      toast({
        title: "Boost Failed",
        description: message.includes('Insufficient') ? `Not enough coins. Visit the Store to get more!` : message,
        variant: "destructive",
      });
    }
  };

  const handleLeaveVenue = async () => {
    setIsLeavingVenue(true);
    try {
      await checkOut();
      const { useBeaconStore } = await import("@/lib/beaconStore");
      const beaconState = useBeaconStore.getState();
      beaconState.setVenueId(null);
      beaconState.setPlaceId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venue', venueId, 'users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venues'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venues', venueId] });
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

  const boostSortedUsers = useMemo(() => {
    return [...(users || [])].sort((a, b) => {
      if (a.boosted && !b.boosted) return -1;
      if (!a.boosted && b.boosted) return 1;
      return 0;
    });
  }, [users]);

  const { items: sortedUsers, leaving: leavingUsers } = useStableRealtimeList(
    boostSortedUsers,
    `venue-${venueId}`
  );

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
      queryClient.invalidateQueries({ queryKey: ['/api/venue', venueId, 'messages'] });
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
      <div className="space-y-6 animate-fade-in">
        <Skeleton className="h-64 w-full rounded-2xl" />
        <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-6" data-glass="true">
          <Skeleton className="h-8 w-1/3 mb-2" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      </div>
    );
  }

  if (venueError) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <p className="text-muted-foreground mb-4">Something went wrong loading this venue.</p>
        <Button variant="outline" onClick={() => refetchVenue()}>
          Try Again
        </Button>
      </div>
    );
  }

  if (!venue) {
    return (
      <div className="text-center py-16 vv-glass vv-glass-v3 vv-glass-card rounded-2xl" data-glass="true">
        <span className="text-6xl mb-4 block">🏢</span>
        <p className="text-red-500 text-lg font-medium">Venue not found</p>
        <p className="text-muted-foreground mt-2">Please select another venue</p>
        <Button onClick={() => setLocation('/venues')} className="mt-6 bg-cyan-500 hover:bg-cyan-600 text-white press-scale">
          Browse Venues
        </Button>
      </div>
    );
  }

  return (
    <div className="vv-page-root space-y-6 animate-fade-in">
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
          <h2 className="text-headline text-white mb-2">{venue.name}</h2>
          <p className="text-white/90 flex items-center">
            <MapPin className="h-4 w-4 mr-1" />
            <span>{venue.location}</span>
          </p>
        </div>
        
        {/* Active users badge */}
        <div className="absolute top-4 right-4">
          <div className="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-sm font-bold px-4 py-2 rounded-full flex items-center shadow-lg badge-pulse">
            <Users className="h-4 w-4 mr-2" />
            <span data-testid="venue-peoplehere-count">{sortedUsers.length} here now</span>
          </div>
        </div>
      </div>

      {/* Check-in action bar */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-5" data-glass="true">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-muted-foreground">{venue.description}</p>
          <div className="flex-shrink-0">
            {isCheckedInHere ? (
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium px-4 py-2 rounded-full flex items-center bg-green-500/20 text-green-400 border border-green-500/30">
                    <span className="mr-1">✓</span> Checked In
                  </span>
                </div>
                <div className="flex items-center space-x-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button 
                        className={`vv-btn-outline press-scale rounded-full text-sm font-medium px-4 ${
                          currentUser?.boosted 
                            ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-white' 
                            : ''
                        }`}
                        disabled={currentUserLoading}
                      >
                        <span className="mr-1">{currentUser?.boosted ? '🔥' : '⚡'}</span>
                        {currentUser?.boosted ? 'Boosted!' : 'Boost'}
                        <ChevronDown className="h-3 w-3 ml-1 opacity-60" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="vv-glass vv-glass-v3 border-white/10 min-w-[200px]">
                      <DropdownMenuLabel className="text-xs text-muted-foreground">Boost Options</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={handleBoostProfile} className="cursor-pointer">
                        <span className="mr-2">⚡</span>
                        Profile Boost
                        <span className="ml-auto text-xs text-muted-foreground">10 🪙</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => toast({ title: "Coming Soon!", description: "Super Boost will be available soon", variant: "default" })} className="cursor-pointer">
                        <span className="mr-2">🚀</span>
                        Super Boost
                        <span className="ml-auto text-xs text-muted-foreground">25 🪙</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => toast({ title: "Coming Soon!", description: "Venue Highlight will be available soon", variant: "default" })} className="cursor-pointer">
                        <span className="mr-2">✨</span>
                        Venue Highlight
                        <span className="ml-auto text-xs text-muted-foreground">15 🪙</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  {wallet && (
                    <span className="text-[10px] text-muted-foreground">
                      {wallet.balance} 🪙
                    </span>
                  )}
                  <Button 
                    onClick={handleLeaveVenue}
                    className="vv-btn-outline press-scale rounded-full text-sm font-medium px-4"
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
                  className="vv-btn-glass-rgb text-sm font-medium rounded-full press-scale"
                >
                  <span>Check In</span>
                </Button>
                <Button
                  onClick={() => setShowCodeEntryModal(true)}
                  className="vv-btn-outline press-scale rounded-full"
                >
                  <KeyRound className="h-4 w-4 mr-1" />
                  Enter Code
                </Button>
              </div>
            )}
          </div>
        </div>
        {authUser?.userType === 'venue' && (
          <div className="mt-4 pt-4 border-t border-border">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="h-5 w-5 text-cyan-400" />
                <span className="text-sm font-medium text-muted-foreground">Venue QR Check-in</span>
              </div>
              <Button
                onClick={handleShowQRCode}
                className="vv-btn-outline press-scale rounded-full"
              >
                <QrCode className="h-4 w-4 mr-2" />
                Show QR Code
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Share this QR code with guests for quick check-in
            </p>
          </div>
        )}
      </div>

      {/* Venue Service Actions - Action Bubbles */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-5" data-glass="true">
        <h3 className="text-sm font-semibold text-foreground mb-3 uppercase tracking-wide">Quick Actions</h3>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            onClick={() => setShowMenu(!showMenu)}
            className="venue-action-bubble press-scale"
            data-testid="venue-menu-open"
          >
            <UtensilsCrossed className="h-4 w-4" />
            <span className="text-sm font-medium">Menu</span>
          </Button>
          <Button
            variant="ghost"
            onClick={handleCallStaff}
            className="venue-action-bubble press-scale"
          >
            <Phone className="h-4 w-4" />
            <span className="text-sm font-medium">Call Staff</span>
          </Button>
          <Button
            variant="ghost"
            onClick={handleOrderInApp}
            className="venue-action-bubble press-scale"
          >
            <ShoppingCart className="h-4 w-4" />
            <span className="text-sm font-medium">Order</span>
          </Button>
          <Button
            variant="ghost"
            onClick={() => setShowReservationModal(true)}
            className="venue-action-bubble press-scale"
          >
            <Calendar className="h-4 w-4" />
            <span className="text-sm font-medium">Reserve</span>
          </Button>
        </div>
      </div>

      {showMenu && venueMenuData?.menu && (
        <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-5" data-glass="true" data-testid="venue-menu-section">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-foreground flex items-center">
              <UtensilsCrossed className="h-5 w-5 mr-2 text-amber-400" />
              Menu
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setShowMenu(false)} className="text-muted-foreground">
              ✕
            </Button>
          </div>
          
          {venueMenuData.sections?.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-3 mb-4" style={{ scrollbarWidth: 'none' }}>
              <button
                onClick={() => setActiveMenuSection(null)}
                className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${!activeMenuSection ? 'bg-cyan-500 text-white' : 'bg-white/10 text-muted-foreground hover:bg-white/20'}`}
              >
                All
              </button>
              {(venueMenuData.sections || []).map((section: any) => (
                <button
                  key={section.id}
                  onClick={() => setActiveMenuSection(section.id.toString())}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${activeMenuSection === section.id.toString() ? 'bg-cyan-500 text-white' : 'bg-white/10 text-muted-foreground hover:bg-white/20'}`}
                >
                  {section.name}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-4">
            {(venueMenuData.sections || [])
              .filter((section: any) => !activeMenuSection || section.id.toString() === activeMenuSection)
              .map((section: any) => {
                const sectionItems = (venueMenuData.items || []).filter((item: any) => item.menuSectionId === section.id && item.isAvailable);
                if (sectionItems.length === 0) return null;
                return (
                  <div key={section.id}>
                    <h4 className="text-sm font-semibold text-cyan-400 uppercase tracking-wide mb-2">{section.name}</h4>
                    <div className="space-y-2">
                      {sectionItems.sort((a: any, b: any) => a.sortOrder - b.sortOrder).map((item: any) => (
                        <div key={item.id} className="flex items-start justify-between p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors" data-testid="menu-item-card">
                          <div className="flex-1 min-w-0 mr-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-foreground text-sm">{item.name}</span>
                              {item.tags && Array.isArray(item.tags) && item.tags.map((tag: string, i: number) => (
                                <span key={tag} className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                                  tag === 'Vegan' ? 'bg-green-500/20 text-green-400' :
                                  tag === 'Vegetarian' ? 'bg-emerald-500/20 text-emerald-400' :
                                  tag === 'Fish' ? 'bg-blue-500/20 text-blue-400' :
                                  tag === 'Meat' ? 'bg-red-500/20 text-red-400' :
                                  'bg-gray-500/20 text-gray-400'
                                }`}>{tag}</span>
                              ))}
                            </div>
                            {item.description && <p className="text-xs text-muted-foreground mt-1">{item.description}</p>}
                          </div>
                          <span className="text-sm font-bold text-foreground whitespace-nowrap">€{(item.priceCents / 100).toFixed(2)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {showMenu && (!venueMenuData?.menu) && (
        <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-5" data-glass="true">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-foreground flex items-center">
              <UtensilsCrossed className="h-5 w-5 mr-2 text-amber-400" />
              Menu
            </h3>
            <Button variant="ghost" size="sm" onClick={() => setShowMenu(false)} className="text-muted-foreground">
              ✕
            </Button>
          </div>
          <div className="text-center py-8 text-muted-foreground">
            <UtensilsCrossed className="h-10 w-10 mx-auto mb-2 opacity-50" />
            <p className="text-sm">Menu not available yet</p>
          </div>
        </div>
      )}

      {/* Venue Photo Gallery */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-5" data-glass="true" data-testid="venue-photo-gallery">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-foreground flex items-center">
            <Image className="h-5 w-5 mr-2 text-cyan-400" />
            Photos
          </h3>
          <span className="text-xs text-muted-foreground">
            {venueMediaLoading ? '...' : `${venueMedia.filter((m: any) => !m.deletedAt && (!m.mediaType || m.mediaType === 'image')).length} photos`}
          </span>
        </div>

        {venueMediaLoading ? (
          <div className="flex space-x-3 overflow-x-auto pb-2">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="w-32 h-32 rounded-xl flex-shrink-0" />
            ))}
          </div>
        ) : venueMedia.filter((m: any) => !m.deletedAt && (!m.mediaType || m.mediaType === 'image')).length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <span className="text-3xl block mb-2">📷</span>
            <p className="text-sm">No photos yet</p>
          </div>
        ) : (
          <div
            className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {venueMedia
              .filter((m: any) => !m.deletedAt && (!m.mediaType || m.mediaType === 'image'))
              .map((media: any) => (
              <button
                key={media.id}
                onClick={() => setLightboxPhoto(media.url)}
                className="flex-shrink-0 w-36 h-36 rounded-xl overflow-hidden group cursor-pointer snap-start focus:outline-none focus:ring-2 focus:ring-cyan-400"
              >
                <img
                  src={media.url}
                  alt="Venue photo"
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-200"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Venue Video Gallery */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-5" data-glass="true" data-testid="venue-video-gallery">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-foreground flex items-center">
            <Video className="h-5 w-5 mr-2 text-purple-400" />
            Videos
          </h3>
          <span className="text-xs text-muted-foreground">
            {venueMediaLoading ? '...' : `${venueMedia.filter((m: any) => !m.deletedAt && m.mediaType === 'video').length} videos`}
          </span>
        </div>

        {venueMediaLoading ? (
          <div className="flex space-x-3 overflow-x-auto pb-2">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="w-44 h-28 rounded-xl flex-shrink-0" />
            ))}
          </div>
        ) : venueMedia.filter((m: any) => !m.deletedAt && m.mediaType === 'video').length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <span className="text-3xl block mb-2">🎬</span>
            <p className="text-sm">No videos yet</p>
          </div>
        ) : (
          <div
            className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {venueMedia
              .filter((m: any) => !m.deletedAt && m.mediaType === 'video')
              .map((media: any) => (
              <div
                key={media.id}
                className="flex-shrink-0 w-48 rounded-xl overflow-hidden snap-start bg-black/30"
              >
                <video
                  src={media.url}
                  className="w-full h-32 object-cover"
                  controls
                  preload="metadata"
                  playsInline
                />
                {media.caption && (
                  <p className="text-xs text-muted-foreground p-2 truncate">{media.caption}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tonight's Look Stories Section */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-5" data-glass="true">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-foreground flex items-center">
            <Sparkles className="h-5 w-5 mr-2 text-cyan-400" />
            Tonight's Look
          </h3>
          <span className="text-xs text-muted-foreground">24h stories</span>
        </div>
        <StoriesCarousel 
          venueId={venueId} 
          isCheckedIn={isCheckedInHere}
          onAddStory={() => setShowStoryModal(true)}
        />
      </div>

      {/* Photo Lightbox */}
      {lightboxPhoto && (
        <Dialog open={!!lightboxPhoto} onOpenChange={() => setLightboxPhoto(null)}>
          <DialogContent className="max-w-3xl p-0 border-0 overflow-hidden bg-black rounded-2xl">
            <div className="relative">
              <img
                src={lightboxPhoto}
                alt="Venue photo"
                className="w-full max-h-[80vh] object-contain"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* User list - Detailed Cards */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-6 vv-peopleHere" data-glass="true" data-testid="people-here-section">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-foreground">People Here</h3>
          <span className="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-sm font-bold px-4 py-1.5 rounded-full">
            {usersLoading ? '...' : `${sortedUsers.length} active`}
          </span>
        </div>

        {usersLoading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex items-start space-x-4 p-4 rounded-xl animate-pulse bg-muted">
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
          <div className="text-center py-12 text-muted-foreground">
            <span className="text-5xl mb-4 block opacity-50">👥</span>
            <p className="font-medium text-lg">No one here yet</p>
            <p className="text-sm mt-1 text-muted-foreground">Be the first to check in!</p>
          </div>
        ) : (
          <ScrollHintWrapper scrollRef={peopleHereRailRef}>
            <div ref={peopleHereRailRef} className="vv-peopleHere__rail" data-testid="people-here-list">
              {sortedUsers.map((user, index) => (
                <PersonHereRailCard
                  key={user.id}
                  user={user}
                  onTap={handleOpenProfile}
                />
              ))}
            </div>
          </ScrollHintWrapper>
        )}

        {!isCheckedInHere && (
          <div className="mt-6 rounded-xl p-4 text-sm text-muted-foreground flex items-center bg-muted border border-border">
            <span className="mr-3 text-xl text-cyan-400">💡</span>
            <span>Check in to interact with people at this venue</span>
          </div>
        )}
      </div>

      {/* Events Section */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-6" data-glass="true">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-xl font-bold text-foreground flex items-center">
            <Calendar className="h-5 w-5 mr-2 text-cyan-400" />
            Upcoming Events
          </h3>
          <Button 
            onClick={() => setShowReservationModal(true)}
            className="vv-btn-outline press-scale rounded-full"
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
          <div className="text-center py-8 text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No upcoming events</p>
            <p className="text-sm mt-1 text-muted-foreground">Check back later for events at this venue</p>
          </div>
        ) : (
          <div className="space-y-4">
            {events.filter(event => new Date(event.eventDate) >= new Date()).map((event) => {
              const userRsvp = getUserRsvpForEvent(event.id);
              const eventDate = new Date(event.eventDate);
              
              return (
                <div key={event.id} className="rounded-xl p-4 transition-colors bg-muted border border-border">
                  <div className="flex items-start gap-4">
                    {event.imageUrl ? (
                      <img src={event.imageUrl} alt={event.title} className="w-20 h-20 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-20 h-20 rounded-lg bg-gradient-to-br from-primary/20 to-teal-500/20 flex items-center justify-center flex-shrink-0">
                        <Calendar className="h-8 w-8 text-primary" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-foreground">{event.title}</h4>
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{event.description}</p>
                      <div className="flex items-center gap-2 mt-2 text-sm text-cyan-400">
                        <Clock className="h-4 w-4" />
                        <span>{eventDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at {eventDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex gap-2 mt-4">
                    <Button
                      size="sm"
                      onClick={() => rsvpMutation.mutate({ eventId: event.id, status: 'going' })}
                      disabled={rsvpMutation.isPending}
                      className={`vv-btn-outline press-scale ${userRsvp?.status === 'going' ? 'bg-green-500 text-white' : ''}`}
                    >
                      <Star className="h-4 w-4 mr-1" />
                      Going
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => rsvpMutation.mutate({ eventId: event.id, status: 'interested' })}
                      disabled={rsvpMutation.isPending}
                      className={`vv-btn-outline press-scale ${userRsvp?.status === 'interested' ? 'bg-blue-500 text-white' : ''}`}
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
        placeId={(venue as any).placeId}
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
            <p className="text-sm text-muted-foreground">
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
              className="w-full bg-cyan-500 hover:bg-cyan-600 text-white press-scale"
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
            <p className="text-sm text-muted-foreground">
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
                onClick={() => setShowCallStaffModal(false)}
                className="flex-1 vv-btn-outline press-scale"
              >
                Cancel
              </Button>
              <Button
                onClick={submitCallStaff}
                disabled={isCallingStaff}
                className="flex-1 bg-cyan-500 hover:bg-cyan-600 text-white press-scale"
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
