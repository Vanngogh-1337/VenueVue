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
    <div className="bg-white rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-shadow duration-200 flex flex-col h-full">
      {/* Venue image */}
      <div className="h-48 bg-gray-200 relative">
        <img src={venue.imageUrl} alt="Venue interior" className="w-full h-full object-cover" />
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
          <div className="flex items-center text-white">
            <div className="bg-primary text-white text-xs font-bold px-2 py-1 rounded-full flex items-center">
              <Users className="h-3 w-3 mr-1" />
              <span>{venue.activeUsers} here</span>
            </div>
          </div>
        </div>
      </div>

      {/* Venue details */}
      <div className="p-4 flex-grow">
        <h3 className="font-bold text-lg mb-1">{venue.name}</h3>
        <p className="text-gray-500 text-sm mb-3">
          <span className="inline-block mr-1">📍</span>
          <span>{venue.location}</span>
        </p>
        <p className="text-gray-600 text-sm mb-4">{venue.description}</p>
      </div>

      {/* Action buttons */}
      <div className="p-4 border-t border-gray-100">
        <div className="flex items-center justify-between">
          <Button
            variant="ghost"
            className="text-gray-600 text-sm hover:text-primary"
            onClick={viewVenueUsers}
          >
            <Users className="h-4 w-4 mr-1" /> See who's here
          </Button>
          <Button
            className="bg-primary hover:bg-primary/90 text-white text-sm font-medium"
            onClick={checkIntoVenue}
          >
            Check In
          </Button>
        </div>
      </div>
    </div>
  );
}
