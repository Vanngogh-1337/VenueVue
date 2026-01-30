import { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { getVenues } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Search, Flame, Users, SlidersHorizontal, X } from "lucide-react";
import VenueCard from "@/components/venue-card";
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
import type { Venue } from "@shared/schema";
import OnboardingModal, { isOnboardingCompleted } from "@/components/onboarding-modal";
import CommunityGuidelinesModal, { areGuidelinesAccepted } from "@/components/community-guidelines-modal";

type VenueWithActiveCount = Venue & { activeUserCount: number; isTrending: boolean };

const VENUE_TYPES = [
  { value: "all", label: "All Types" },
  { value: "bar", label: "Bar" },
  { value: "club", label: "Club" },
  { value: "cafe", label: "Cafe" },
  { value: "lounge", label: "Lounge" },
  { value: "restaurant", label: "Restaurant" },
];

export default function Venues() {
  const [searchQuery, setSearchQuery] = useState("");
  const [venueTypeFilter, setVenueTypeFilter] = useState("all");
  const [minGuestCount, setMinGuestCount] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [showGuidelinesModal, setShowGuidelinesModal] = useState(false);
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);

  useEffect(() => {
    if (!areGuidelinesAccepted()) {
      setShowGuidelinesModal(true);
    } else if (!isOnboardingCompleted()) {
      setShowOnboardingModal(true);
    }
  }, []);

  const handleGuidelinesAccept = () => {
    setShowGuidelinesModal(false);
    if (!isOnboardingCompleted()) {
      setShowOnboardingModal(true);
    }
  };

  const handleOnboardingClose = () => {
    setShowOnboardingModal(false);
  };
  
  const { data: venues, isLoading, error } = useQuery<VenueWithActiveCount[]>({
    queryKey: ['/api/venues'],
    queryFn: getVenues,
  });

  const cities = useMemo(() => {
    if (!venues) return [];
    const uniqueCities = [...new Set(venues.map(v => v.city).filter(Boolean))];
    return uniqueCities as string[];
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
      const matchesGuestCount = (venue.activeUserCount || 0) >= minGuestCount;
      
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
    <div className="animate-fade-in">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Explore Venues</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6">Discover what's happening around you</p>
        
        <div className="space-y-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Input
                placeholder="Search venues, locations, cities..."
                className="w-full rounded-2xl pl-12 py-6 text-base bg-white dark:bg-gray-800 dark:text-white shadow-sm border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                <Search className="text-gray-400 dark:text-gray-500 h-5 w-5" />
              </div>
            </div>
            <Button
              variant={showFilters ? "default" : "outline"}
              size="lg"
              className="rounded-2xl px-4"
              onClick={() => setShowFilters(!showFilters)}
            >
              <SlidersHorizontal className="h-5 w-5" />
            </Button>
          </div>
          
          {showFilters && (
            <div className="bg-white dark:bg-gray-800 rounded-2xl p-4 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 dark:text-white">Filters</h3>
                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearFilters}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    <X className="h-4 w-4 mr-1" />
                    Clear all
                  </Button>
                )}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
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
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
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
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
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
              <span className="text-sm text-gray-500">Active filters:</span>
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

      {trendingVenues.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Flame className="h-5 w-5 text-orange-500" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Trending Now</h3>
            <Badge variant="secondary" className="bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300">
              10+ people
            </Badge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {trendingVenues.slice(0, 3).map((venue) => (
              <div key={venue.id} className="relative">
                <div className="absolute -top-2 -right-2 z-10">
                  <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white gap-1 shadow-lg">
                    <Flame className="h-3 w-3" />
                    Trending
                  </Badge>
                </div>
                <VenueCard venue={venue} showActiveCount />
              </div>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white dark:bg-gray-800 rounded-2xl shadow-md overflow-hidden h-full animate-pulse">
              <Skeleton className="h-56 w-full" />
              <div className="p-5">
                <Skeleton className="h-7 w-2/3 mb-3" />
                <Skeleton className="h-4 w-1/2 mb-4" />
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-3/4" />
              </div>
              <div className="p-5 border-t border-gray-100 dark:border-gray-700">
                <div className="flex justify-between">
                  <Skeleton className="h-10 w-28" />
                  <Skeleton className="h-10 w-24" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl shadow-sm">
          <span className="text-6xl mb-4 block">😕</span>
          <p className="text-red-500 text-lg font-medium">Error loading venues</p>
          <p className="text-gray-400 mt-2">Please try again later</p>
        </div>
      ) : filteredVenues?.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl shadow-sm">
          <span className="text-6xl mb-4 block">🔍</span>
          <p className="text-gray-600 dark:text-gray-300 text-lg font-medium">No venues found</p>
          <p className="text-gray-400 mt-2">Try adjusting your search or filters</p>
          {hasActiveFilters && (
            <Button variant="outline" className="mt-4" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-gray-500">
              Showing {filteredVenues.length} venue{filteredVenues.length !== 1 ? 's' : ''}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-stagger">
            {filteredVenues?.map((venue, index) => (
              <div 
                key={venue.id} 
                className="animate-slide-up relative"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                {venue.isTrending && !trendingVenues.slice(0, 3).find(v => v.id === venue.id) && (
                  <div className="absolute -top-2 -right-2 z-10">
                    <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white gap-1 shadow-lg text-xs">
                      <Flame className="h-3 w-3" />
                      Hot
                    </Badge>
                  </div>
                )}
                <VenueCard venue={venue} showActiveCount />
              </div>
            ))}
          </div>
        </>
      )}

      <CommunityGuidelinesModal 
        show={showGuidelinesModal} 
        onAccept={handleGuidelinesAccept} 
      />
      <OnboardingModal 
        show={showOnboardingModal} 
        onClose={handleOnboardingClose} 
      />
    </div>
  );
}
