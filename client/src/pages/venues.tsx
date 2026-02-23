import { useState, useMemo, useEffect, useRef, KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getVenues, getCurrentUser } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Search, Flame, Users, SlidersHorizontal, X, Calendar, MapPin, Clock, ChevronLeft, ChevronRight, Eye, CalendarPlus, Zap, Info, Loader2, Megaphone, Tag } from "lucide-react";
import VenueCard from "@/components/venue-card";
import PromotedVenueCard from "@/components/promoted-venue-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Venue, VenueEvent } from "@shared/schema";
import { InYourView } from '@/components/in-your-view';
import { MiniProfileModal } from '@/components/MiniProfileModal';
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { BeaconCandidate } from '@/lib/api';
import OnboardingTour from "@/components/onboarding/OnboardingTour";
import { useOnboardingStore } from "@/lib/onboardingStore";
import TooltipCoachmarks from "@/components/onboarding/TooltipCoachmarks";
import { BeaconDebugOverlay } from '@/components/beacon-debug-overlay';
import CommunityGuidelinesModal, { areGuidelinesAccepted } from "@/components/community-guidelines-modal";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useFeatureFlag } from "@/lib/featureFlags";
import { Link } from "wouter";
import { useEffectivePlaceShadowVenues } from '@/lib/remoteFlags';
import { usePlaceStore } from '@/lib/placeStore';
import { getDeviceLocation } from '@/lib/presenceService';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollHintWrapper } from '@/components/ui/ScrollHintWrapper';
import { useTranslation } from 'react-i18next';

interface EnrichedVenueEvent extends VenueEvent {
  venue: {
    id: number;
    name: string;
    city: string | null;
    location: string;
    imageUrl: string | null;
  } | null;
}

const VENUE_TYPES = [
  { value: "all", label: "All Types" },
  { value: "bar", label: "Bar" },
  { value: "club", label: "Club" },
  { value: "cafe", label: "Cafe" },
  { value: "lounge", label: "Lounge" },
  { value: "restaurant", label: "Restaurant" },
];

export default function Venues() {
  const { t } = useTranslation();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [venueTypeFilter, setVenueTypeFilter] = useState("all");
  const [minGuestCount, setMinGuestCount] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [showGuidelinesModal, setShowGuidelinesModal] = useState(false);
  const [showOnboardingTour, setShowOnboardingTour] = useState(false);
  const completeGlobalTour = useOnboardingStore((s) => s.completeGlobalTour);
  const shouldShowGlobalTour = useOnboardingStore((s) => s.shouldShowGlobalTour);
  const markSessionShown = useOnboardingStore((s) => s.markSessionShown);
  const [selectedBeaconUser, setSelectedBeaconUser] = useState<BeaconCandidate | null>(null);
  const eventsScrollRef = useRef<HTMLDivElement>(null);
  const trendingScrollRef = useRef<HTMLDivElement>(null);
  const venuesScrollRef = useRef<HTMLDivElement>(null);
  const bulletinsScrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const { isAuthenticated, user } = useAuth();
  const venueBoostEnabled = useFeatureFlag('enableVenueBoostV1');
  const [showMapVenuesInfo, setShowMapVenuesInfo] = useState(false);
  const effectiveShadowVenues = useEffectivePlaceShadowVenues();
  const currentPlace = usePlaceStore((s) => s.currentPlace);
  const isOutAndAbout = usePlaceStore((s) => s.isOutAndAbout);
  const isResolving = usePlaceStore((s) => s.isResolving);
  const resolvePlace = usePlaceStore((s) => s.resolvePlace);
  const clearPlace = usePlaceStore((s) => s.clearPlace);

  const handleMapVenuesClick = () => {
    if (isResolving) return;
    if (currentPlace || isOutAndAbout) {
      clearPlace();
      return;
    }
    const device = getDeviceLocation();
    if (device.lat && device.lng) {
      resolvePlace(device.lat, device.lng);
      return;
    }
    if (!navigator.geolocation) {
      toast({ title: 'Location unavailable', description: 'Your browser does not support geolocation.', variant: 'destructive' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolvePlace(position.coords.latitude, position.coords.longitude);
      },
      (error) => {
        toast({ title: 'Location access denied', description: 'Please enable location services to use Map Venues.', variant: 'destructive' });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && searchQuery.trim()) {
      setLocation(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  useEffect(() => {
    if (!areGuidelinesAccepted()) {
      setShowGuidelinesModal(true);
    } else if (shouldShowGlobalTour()) {
      setShowOnboardingTour(true);
    }
  }, []);

  const handleGuidelinesAccept = () => {
    setShowGuidelinesModal(false);
    if (shouldShowGlobalTour()) {
      setShowOnboardingTour(true);
    }
  };

  const handleOnboardingClose = () => {
    completeGlobalTour();
    markSessionShown();
    setShowOnboardingTour(false);
  };

  const handleOnboardingNavigate = (path: string) => {
    completeGlobalTour();
    markSessionShown();
    setShowOnboardingTour(false);
    setLocation(path);
  };
  
  const { data: venues, isLoading, error, refetch: refetchVenues } = useQuery<Venue[]>({
    queryKey: ['/api/venues'],
    queryFn: getVenues,
    staleTime: 30_000,
    refetchInterval: 30000,
    refetchOnWindowFocus: false,
  });

  const { data: currentUser } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: getCurrentUser,
  });

  const { data: venueEvents, isLoading: eventsLoading } = useQuery<EnrichedVenueEvent[]>({
    queryKey: ['/api/venue-events'],
  });

  const { data: activeBoostsData } = useQuery<{ success: boolean; boosts: any[] }>({
    queryKey: ['/api/venue-boost/active'],
  });
  const activeBoosts = activeBoostsData?.boosts || [];

  const checkedInVenueCity = useMemo(() => {
    if (!currentUser?.venueId || !venues) return '';
    const venue = venues.find(v => v.id === currentUser.venueId);
    return venue?.city || '';
  }, [currentUser?.venueId, venues]);
  const userCity = (user as any)?.city || checkedInVenueCity || '';
  const regionKey = userCity.toLowerCase().trim();
  
  const { data: regionalBulletins = [], isLoading: bulletinsLoading } = useQuery<any[]>({
    queryKey: ['/api/bulletins', regionKey],
    queryFn: async () => {
      if (!regionKey) return [];
      const res = await fetch(`/api/bulletins?region=${encodeURIComponent(regionKey)}`, { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return data.bulletins || [];
    },
    enabled: !!regionKey,
  });

  const scrollEvents = (direction: 'left' | 'right') => {
    if (eventsScrollRef.current) {
      const scrollAmount = 320;
      eventsScrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  const formatEventDay = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', { weekday: 'long' });
  };

  const formatEventTime = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const handleAddToCalendar = (event: EnrichedVenueEvent) => {
    toast({
      title: "Coming Soon!",
      description: "Calendar integration will be available soon.",
    });
  };

  const cities = useMemo(() => {
    if (!venues) return [];
    const citySet = new Set(venues.map(v => v.city).filter(Boolean));
    return Array.from(citySet) as string[];
  }, [venues]);

  const filteredVenues = useMemo(() => {
    if (!venues) return [];
    
    return venues.filter(venue => {
      const matchesSearch = 
        venue.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        venue.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        venue.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (venue.city && venue.city.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchesType = venueTypeFilter === "all" || venue.venueType === venueTypeFilter;
      const matchesGuestCount = (venue.activeUsers || 0) >= minGuestCount;
      
      return matchesSearch && matchesType && matchesGuestCount;
    });
  }, [venues, searchQuery, venueTypeFilter, minGuestCount]);

  const trendingVenues = filteredVenues.filter(v => v.isTrending);
  const hasActiveFilters = venueTypeFilter !== "all" || minGuestCount > 0;

  const clearFilters = () => {
    setVenueTypeFilter("all");
    setMinGuestCount(0);
    setSearchQuery("");
  };

  return (
    <div className="animate-fade-in vv-glass vv-glass-v3 vv-glass-card" data-glass="true">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-display mb-2">{t('venues.nearMe')}</h2>
            <p className="text-caption">Discover what's happening around you</p>
          </div>
          {isAuthenticated && (
            <button
              onClick={() => setLocation('/store')}
              className="relative px-3 py-1.5 rounded-full text-xs font-semibold text-white vv-gemini-rgb overflow-hidden"
            >
              <Zap className="w-3 h-3 inline mr-1" />
              Boost Now
            </button>
          )}
        </div>
        <div className="mb-6" />
        
        <div className="space-y-4">
          <div className="flex gap-2 vv-glass vv-glass-nav" data-glass="true">
            <div className="relative flex-1">
              <Search 
                data-testid="explore-search-icon"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" 
              />
              <Input
                data-testid="explore-search-input"
                placeholder="Search venues, locations, cities..."
                className="pl-10 vv-glass vv-glass-v3 vv-glass-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
              />
            </div>
            <Button
              className="vv-btn-outline press-scale"
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal className="h-5 w-5" />
            </Button>
          </div>
          
          {showFilters && (
            <div className="vv-glass-v3 vv-glass-card space-y-4" data-glass="true">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-foreground">Filters</h3>
                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear all
                  </Button>
                )}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">
                    Venue Type
                  </label>
                  <Select value={venueTypeFilter} onValueChange={setVenueTypeFilter}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {VENUE_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">
                    Minimum Guests: {minGuestCount}+
                  </label>
                  <Slider
                    value={[minGuestCount]}
                    onValueChange={(value) => setMinGuestCount(value[0])}
                    max={50}
                    step={1}
                    className="w-full"
                  />
                </div>
              </div>
              
              {cities.length > 0 && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">
                    Quick City Search
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {cities.map((city) => (
                      <Badge
                        key={city}
                        variant={searchQuery === city ? "default" : "outline"}
                        className="cursor-pointer hover:bg-primary/10"
                        onClick={() => setSearchQuery(searchQuery === city ? "" : city)}
                      >
                        {city}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          
          {hasActiveFilters && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-muted-foreground">Active filters:</span>
              {venueTypeFilter !== "all" && (
                <Badge variant="secondary" className="gap-1">
                  Type: {VENUE_TYPES.find(t => t.value === venueTypeFilter)?.label}
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => setVenueTypeFilter("all")}
                  />
                </Badge>
              )}
              {minGuestCount > 0 && (
                <Badge variant="secondary" className="gap-1">
                  {minGuestCount}+ guests
                  <X
                    className="h-3 w-3 cursor-pointer"
                    onClick={() => setMinGuestCount(0)}
                  />
                </Badge>
              )}
            </div>
          )}
        </div>
      </div>

      {effectiveShadowVenues && (
        <div className="mb-4 flex items-center gap-3">
          <button
            onClick={handleMapVenuesClick}
            disabled={isResolving}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium transition-all
              bg-[var(--glass-bg)] border border-[var(--border-soft)] text-cyan-400
              hover:border-cyan-400/50 hover:shadow-[0_0_8px_rgba(45,226,230,0.2)]
              disabled:opacity-50 disabled:cursor-not-allowed"
            data-testid="map-venues-pill"
          >
            {isResolving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MapPin className="h-4 w-4" />
            )}
            <span>{isResolving ? 'Locating...' : (currentPlace || isOutAndAbout) ? 'Disable Map' : 'Map Venues'}</span>
          </button>
          {currentPlace && (
            <button
              onClick={() => setShowMapVenuesInfo(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all
                bg-[var(--glass-bg)] border border-cyan-400/30 text-cyan-400
                hover:border-cyan-400/50 hover:shadow-[0_0_8px_rgba(45,226,230,0.2)]
                max-w-[200px] truncate"
            >
              <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
              <span className="truncate">{currentPlace.displayLabel || currentPlace.name}</span>
            </button>
          )}
          {isOutAndAbout && !currentPlace && (
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs
              bg-[var(--glass-bg)] border border-white/10 text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
              Out & About
            </span>
          )}
        </div>
      )}

      <Dialog open={showMapVenuesInfo} onOpenChange={setShowMapVenuesInfo}>
        <DialogContent className="vv-glass vv-glass-v3 border-[var(--border-soft)] max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              <MapPin className="h-5 w-5 text-cyan-400" />
              Map Venues (Google Places)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>VenueVue can label real places using Google Maps even before venues register.</p>
            <p>This lets you see who's nearby in the same spot.</p>
            <p>Places labeled <span className="text-cyan-400 font-medium">"Map Location"</span> are not yet claimed by the venue.</p>
            <p>A venue can claim this place later to unlock official features.</p>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowMapVenuesInfo(false)} className="w-full">Got it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <InYourView onSelectUser={setSelectedBeaconUser} viewerId={user?.id} />

      {trendingVenues.length > 0 && (
        <div className="mb-8" data-testid="explore.section.trending">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Flame className="h-5 w-5 text-orange-500" />
              <h3 className="text-lg font-semibold text-foreground">{t('venues.trending')}</h3>
              <Badge variant="secondary" className="bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300">
                10+ people
              </Badge>
            </div>
            {trendingVenues.length > 2 && (
              <div className="hidden md:flex gap-2">
                <Button variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => trendingScrollRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => trendingScrollRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
          <ScrollHintWrapper scrollRef={trendingScrollRef}>
            <div
              ref={trendingScrollRef}
              className="flex gap-4 overflow-x-auto pt-4 pb-2 -mt-2 snap-x snap-mandatory"
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              data-testid="explore.rail.trending"
            >
              {trendingVenues.map((venue) => (
                <div key={venue.id} className="flex-shrink-0 w-[300px] relative snap-start">
                  <div className="absolute -top-2 -right-2 z-10">
                    <div className="trending-badge vv-trending-badge vv-badge-neon vv-neon-glow" data-testid="trending-badge" data-glass="true">
                      <Flame className="h-3 w-3" />
                      {t('venues.trending')}
                    </div>
                  </div>
                  <VenueCard venue={venue} showActiveCount userCheckedInVenueId={currentUser?.venueId} />
                </div>
              ))}
            </div>
          </ScrollHintWrapper>
        </div>
      )}

      {/* Promoted Venues Section */}
      {venueBoostEnabled && activeBoosts && activeBoosts.length > 0 && (
        <div className="mb-8" data-testid="explore-promoted-section">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="h-5 w-5 text-amber-400" />
            <h3 className="text-lg font-semibold text-foreground">Promoted Tonight</h3>
          </div>
          <div className="space-y-3">
            {activeBoosts.slice(0, 3).map((boost: any) => {
              const boostVenue = venues?.find((v: any) => v.id === boost.venueId);
              return (
                <PromotedVenueCard 
                  key={boost.id} 
                  boost={boost}
                  venue={boostVenue ? {
                    id: boostVenue.id,
                    name: boostVenue.name,
                    location: boostVenue.location,
                    imageUrl: boostVenue.imageUrl,
                    activeUsers: boostVenue.activeUsers,
                  } : undefined}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Events Near Me Section */}
      <div className="mb-8" data-testid="explore-events-section">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-foreground">{t('venues.events')}</h3>
            <Badge variant="secondary" className="bg-primary/10 text-primary">
              Weekly
            </Badge>
          </div>
          {venueEvents && venueEvents.length > 2 && (
            <div className="hidden md:flex gap-2">
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={() => scrollEvents('left')}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-full"
                onClick={() => scrollEvents('right')}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
        
        {eventsLoading ? (
          <div className="flex gap-4 overflow-hidden">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="flex-shrink-0 w-[300px]">
                <div className="vv-glass-v3 vv-glass-card overflow-hidden animate-pulse" data-glass="true">
                  <Skeleton className="h-40 w-full" />
                  <div className="p-4">
                    <Skeleton className="h-5 w-3/4 mb-2" />
                    <Skeleton className="h-4 w-1/2 mb-3" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <div className="flex gap-2 mt-4">
                      <Skeleton className="h-9 flex-1" />
                      <Skeleton className="h-9 flex-1" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : venueEvents && venueEvents.length > 0 ? (
          <ScrollHintWrapper scrollRef={eventsScrollRef}>
            <div
              ref={eventsScrollRef}
              className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide snap-x snap-mandatory"
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            >
            {venueEvents.map((event) => (
              <div
                key={event.id}
                data-testid={`explore-event-card-${event.id}`}
                className="flex-shrink-0 w-[300px] snap-start"
              >
                <div className="relative vv-glass-v3 vv-glass-card overflow-hidden hover:shadow-xl transition-all duration-300 hover:-translate-y-1 group vv-focusable" data-glass="true">
                  {/* Cover Image */}
                  <div className="relative h-40 overflow-hidden">
                    {event.coverImageUrl ? (
                      <img
                        src={event.coverImageUrl}
                        alt={event.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-purple-500/20 flex items-center justify-center">
                        <Calendar className="h-12 w-12 text-primary/50" />
                      </div>
                    )}
                    {/* Weekly Badge */}
                    <div className="absolute top-3 right-3">
                      <Badge className="bg-primary/90 backdrop-blur-sm text-white border-0 shadow-lg">
                        Weekly
                      </Badge>
                    </div>
                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                  </div>
                  
                  {/* Event Details */}
                  <div className="p-4">
                    <h4 className="font-semibold text-foreground mb-1 line-clamp-1">
                      {event.title}
                    </h4>
                    
                    {event.venue && (
                      <div className="flex items-center gap-1 text-sm text-muted-foreground mb-2">
                        <MapPin className="h-3.5 w-3.5" />
                        <span className="line-clamp-1">{event.venue.name}</span>
                      </div>
                    )}
                    
                    <div className="flex items-center gap-3 text-sm text-muted-foreground mb-3">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-primary" />
                        <span>{formatEventDay(event.startTime)}</span>
                      </div>
                      <span className="text-muted-foreground">|</span>
                      <span className="font-medium">{formatEventTime(event.startTime)}</span>
                    </div>
                    
                    {/* CTA Buttons */}
                    <div className="flex gap-2">
                      {event.venue && (
                        <Link href={`/venue/${event.venue.id}`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full gap-1">
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </Link>
                      )}
                      <Button
                        variant="default"
                        size="sm"
                        className="flex-1 gap-1"
                        onClick={() => handleAddToCalendar(event)}
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Add to Calendar
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            </div>
          </ScrollHintWrapper>
        ) : (
          <div className="text-center py-8 vv-glass-v3 vv-glass-card" data-glass="true">
            <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">No events scheduled yet</p>
            <p className="text-sm text-muted-foreground mt-1">Check back soon for exciting weekly events!</p>
          </div>
        )}
      </div>

      <div className="mb-8" data-testid="explore.section.venues">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-primary" />
            <h3 className="text-lg font-semibold text-foreground">{t('venues.nearMe')}</h3>
            {filteredVenues && (
              <Badge variant="secondary">
                {filteredVenues.length} venue{filteredVenues.length !== 1 ? 's' : ''}
              </Badge>
            )}
          </div>
          {filteredVenues && filteredVenues.length > 2 && (
            <div className="hidden md:flex gap-2">
              <Button variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => venuesScrollRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => venuesScrollRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

      {isLoading ? (
        <div className="flex gap-4 overflow-hidden">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="flex-shrink-0 w-[300px] vv-glass-v3 vv-glass-card overflow-hidden animate-pulse" data-glass="true">
              <Skeleton className="h-44 w-full" />
              <div className="p-4">
                <Skeleton className="h-5 w-2/3 mb-2" />
                <Skeleton className="h-4 w-1/2 mb-3" />
                <Skeleton className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-16 vv-glass-v3 vv-glass-card" data-glass="true">
          <span className="text-6xl mb-4 block">😕</span>
          <p className="text-red-500 text-lg font-medium">Error loading venues</p>
          <p className="text-muted-foreground mt-2 mb-4">Please try again later</p>
          <Button variant="outline" onClick={() => refetchVenues()}>
            Try Again
          </Button>
        </div>
      ) : filteredVenues?.length === 0 ? (
        <div className="text-center py-16 vv-glass-v3 vv-glass-card" data-glass="true">
          <span className="text-6xl mb-4 block">🔍</span>
          <p className="text-muted-foreground text-lg font-medium">No venues found</p>
          <p className="text-muted-foreground mt-2">Try adjusting your search or filters</p>
          {hasActiveFilters && (
            <Button variant="outline" className="mt-4" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <ScrollHintWrapper scrollRef={venuesScrollRef}>
        <div
          ref={venuesScrollRef}
          className="flex gap-4 overflow-x-auto pt-4 pb-2 -mt-2 snap-x snap-mandatory"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          data-testid="explore.rail.venues"
        >
          {filteredVenues?.map((venue) => (
            <div 
              key={venue.id} 
              className="flex-shrink-0 w-[300px] relative snap-start"
            >
              {venue.isTrending && (
                <div className="absolute -top-2 -right-2 z-10">
                  <div className="trending-badge vv-trending-badge vv-badge-neon vv-neon-glow" data-testid="trending-badge" data-glass="true">
                    <Flame className="h-3 w-3" />
                    Hot
                  </div>
                </div>
              )}
              <VenueCard venue={venue} showActiveCount userCheckedInVenueId={currentUser?.venueId} />
            </div>
            ))}
          </div>
        </ScrollHintWrapper>
      )}
      </div>

      {/* Regional Bulletin Board */}
      <div className="mb-8" data-testid="explore-bulletins-section">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Megaphone className="h-5 w-5 text-cyan-400" />
            <h3 className="text-lg font-semibold text-foreground">Bulletin Board: {userCity || 'Nearby'}</h3>
          </div>
          {regionalBulletins.length > 2 && (
            <div className="hidden md:flex gap-2">
              <Button variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => bulletinsScrollRef.current?.scrollBy({ left: -320, behavior: 'smooth' })}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-8 w-8 rounded-full" onClick={() => bulletinsScrollRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
        {regionalBulletins.length > 0 ? (
          <ScrollHintWrapper scrollRef={bulletinsScrollRef}>
            <div
              ref={bulletinsScrollRef}
              className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory"
              style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              data-testid="explore.rail.bulletins"
            >
              {regionalBulletins.map((bulletin: any) => (
                <div
                  key={bulletin.id}
                  className="flex-shrink-0 w-[280px] snap-start vv-glass vv-glass-v3 vv-glass-card rounded-2xl overflow-hidden cursor-pointer hover:ring-1 hover:ring-cyan-400/40 transition-all"
                  data-glass="true"
                  onClick={() => bulletin.venueId && setLocation(`/venue/${bulletin.venueId}`)}
                >
                  <div className="p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide ${
                        bulletin.type === 'deal' ? 'bg-emerald-500/20 text-emerald-400' :
                        bulletin.type === 'promo' ? 'bg-purple-500/20 text-purple-400' :
                        bulletin.type === 'discount' ? 'bg-amber-500/20 text-amber-400' :
                        bulletin.type === 'special' ? 'bg-rose-500/20 text-rose-400' :
                        bulletin.type === 'reservation' ? 'bg-sky-500/20 text-sky-400' :
                        'bg-gray-500/20 text-gray-400'
                      }`}>
                        {bulletin.type}
                      </span>
                      {bulletin.type === 'deal' && <Tag className="h-3 w-3 text-emerald-400" />}
                    </div>
                    <h4 className="font-bold text-foreground text-sm truncate">{bulletin.title}</h4>
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{bulletin.body}</p>
                    <div className="flex items-center gap-2 mt-3 pt-2 border-t border-white/5">
                      {bulletin.venueImageUrl && (
                        <img src={bulletin.venueImageUrl} alt="" className="w-5 h-5 rounded-full object-cover" />
                      )}
                      <span className="text-xs text-cyan-400 truncate">{bulletin.venueName}</span>
                      <span className="text-xs text-muted-foreground ml-auto">
                        {new Date(bulletin.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollHintWrapper>
        ) : (
          <div className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-6 text-center" data-glass="true" data-testid="explore.bulletins.empty">
            <Megaphone className="h-8 w-8 text-cyan-400/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No bulletins in {userCity || 'your area'} yet.</p>
            <p className="text-xs text-muted-foreground mt-1">Venue owners can post deals, promos, and news here.</p>
          </div>
        )}
      </div>

      <CommunityGuidelinesModal 
        show={showGuidelinesModal} 
        onAccept={handleGuidelinesAccept} 
      />
      <OnboardingTour 
        show={showOnboardingTour} 
        onClose={handleOnboardingClose}
        onNavigate={handleOnboardingNavigate}
      />
      <TooltipCoachmarks tabKey="explore" />
      {selectedBeaconUser && (
        <ErrorBoundary>
          <MiniProfileModal
            userId={selectedBeaconUser.id}
            context="peopleHere"
            onClose={() => setSelectedBeaconUser(null)}
          />
        </ErrorBoundary>
      )}
      <BeaconDebugOverlay />
    </div>
  );
}
