import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Venue } from "@shared/schema";

interface VenueCardProps {
  venue: Venue;
}

export default function VenueCard({ venue }: VenueCardProps) {
  const [_, setLocation] = useLocation();

  const viewVenueUsers = () => {
    setLocation(`/venue/${venue.id}`);
  };

  const checkIntoVenue = () => {
    setLocation(`/venue/${venue.id}`);
  };

  return (
    <div className="venue-card flex flex-col h-full">
      {/* Venue image */}
      <div className="h-56 bg-gray-200 relative overflow-hidden">
        <img 
          src={venue.imageUrl} 
          alt={venue.name} 
          className="w-full h-full object-cover transition-transform duration-500 hover:scale-110" 
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        
        {/* Active users badge - prominent */}
        <div className="absolute top-4 right-4">
          <div className="bg-gradient-to-r from-pink-500 to-orange-400 text-white text-sm font-bold px-4 py-2 rounded-full flex items-center shadow-lg badge-pulse">
            <Users className="h-4 w-4 mr-1" />
            <span>{venue.activeUsers}</span>
          </div>
        </div>
        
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
      <div className="p-5 flex-grow">
        <p className="text-gray-600 dark:text-gray-300 text-sm line-clamp-2">{venue.description}</p>
      </div>

      {/* Action buttons */}
      <div className="p-5 pt-0">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            className="flex-1 text-gray-600 dark:text-gray-300 text-sm hover:text-primary hover:border-primary dark:border-gray-600 dark:hover:border-primary rounded-full transition-all"
            onClick={viewVenueUsers}
          >
            <Users className="h-4 w-4 mr-1" /> See People
          </Button>
          <Button
            className="flex-1 bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90 text-white text-sm font-medium rounded-full shadow-md transition-transform hover:scale-105"
            onClick={checkIntoVenue}
          >
            Check In
          </Button>
        </div>
      </div>
    </div>
  );
}
