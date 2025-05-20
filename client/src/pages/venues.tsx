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

  // Filter venues based on search query
  const filteredVenues = venues?.filter(venue => 
    venue.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    venue.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
    venue.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Explore Venues</h2>
        <div className="relative">
          <Input
            placeholder="Search venues..."
            className="w-full rounded-lg pl-10 py-3"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <Search className="text-gray-400 h-5 w-5" />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl shadow-sm overflow-hidden h-full">
              <Skeleton className="h-48 w-full" />
              <div className="p-4">
                <Skeleton className="h-6 w-2/3 mb-2" />
                <Skeleton className="h-4 w-1/2 mb-3" />
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-4 w-3/4" />
              </div>
              <div className="p-4 border-t border-gray-100">
                <div className="flex justify-between">
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-8 w-20" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-8">
          <p className="text-red-500">Error loading venues. Please try again.</p>
        </div>
      ) : filteredVenues?.length === 0 ? (
        <div className="text-center py-8">
          <p className="text-gray-500">No venues found matching your search.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVenues?.map((venue) => (
            <VenueCard key={venue.id} venue={venue} />
          ))}
        </div>
      )}
    </div>
  );
}
