import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getVenues } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import VenueCard from "@/components/venue-card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Venues() {
  const [searchQuery, setSearchQuery] = useState("");
  
  const { data: venues, isLoading, error } = useQuery({
    queryKey: ['/api/venues'],
    queryFn: getVenues,
  });

  const filteredVenues = venues?.filter(venue => 
    venue.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    venue.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
    venue.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Explore Venues</h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6">Discover what's happening around you</p>
        <div className="relative">
          <Input
            placeholder="Search venues, locations..."
            className="w-full rounded-2xl pl-12 py-6 text-base bg-white dark:bg-gray-800 dark:text-white shadow-sm border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
            <Search className="text-gray-400 dark:text-gray-500 h-5 w-5" />
          </div>
        </div>
      </div>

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
          <p className="text-gray-400 mt-2">Try adjusting your search</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-stagger">
          {filteredVenues?.map((venue, index) => (
            <div 
              key={venue.id} 
              className="animate-slide-up"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <VenueCard venue={venue} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
