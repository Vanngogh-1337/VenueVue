import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapContainer, TileLayer, Marker, Popup, useMap, Circle } from "react-leaflet";
import { Link } from "wouter";
import L from "leaflet";
import { getMapVenues } from "@/lib/api";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MapPin, Users, Navigation, ExternalLink } from "lucide-react";
import "leaflet/dist/leaflet.css";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const venueIcon = new L.Icon({
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const userLocationIcon = new L.DivIcon({
  className: "user-location-marker",
  html: `<div class="w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-lg animate-pulse"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

interface MapVenue {
  id: number;
  name: string;
  location: string;
  latitude: string | null;
  longitude: string | null;
  activeUsers: number | null;
  isTrending: boolean;
  venueType: string | null;
  city: string | null;
  imageUrl: string | null;
}

interface UserLocation {
  lat: number;
  lng: number;
}

function FlyToUserLocation({ userLocation }: { userLocation: UserLocation | null }) {
  const map = useMap();
  const [hasCentered, setHasCentered] = useState(false);

  useEffect(() => {
    if (userLocation && !hasCentered) {
      map.flyTo([userLocation.lat, userLocation.lng], 14, { duration: 1.5 });
      setHasCentered(true);
    }
  }, [userLocation, map, hasCentered]);

  return null;
}

function LocationControl({ userLocation }: { userLocation: UserLocation | null }) {
  const map = useMap();

  const handleCenterOnUser = () => {
    if (userLocation) {
      map.flyTo([userLocation.lat, userLocation.lng], 15);
    }
  };

  if (!userLocation) return null;

  return (
    <div className="leaflet-top leaflet-right" style={{ marginTop: "10px", marginRight: "10px" }}>
      <div className="leaflet-control">
        <Button
          size="sm"
          variant="secondary"
          onClick={handleCenterOnUser}
          className="bg-white dark:bg-gray-800 shadow-lg"
        >
          <Navigation className="h-4 w-4 mr-1" />
          My Location
        </Button>
      </div>
    </div>
  );
}

function getVenueTypeColor(venueType: string | null): string {
  switch (venueType) {
    case "bar":
      return "bg-purple-500";
    case "club":
      return "bg-pink-500";
    case "cafe":
      return "bg-yellow-500";
    case "lounge":
      return "bg-indigo-500";
    case "restaurant":
      return "bg-green-500";
    default:
      return "bg-gray-500";
  }
}

export default function MapPage() {
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const { data: venues, isLoading, error } = useQuery<MapVenue[]>({
    queryKey: ["/api/venues/map"],
    queryFn: getMapVenues,
  });

  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (error) => {
          console.log("Geolocation error:", error.message);
          setLocationError("Location access denied");
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  }, []);

  const venuesWithCoords = venues?.filter(
    (v) => v.latitude && v.longitude && !isNaN(parseFloat(v.latitude)) && !isNaN(parseFloat(v.longitude))
  ) || [];

  const defaultCenter: [number, number] = userLocation
    ? [userLocation.lat, userLocation.lng]
    : venuesWithCoords.length > 0
    ? [parseFloat(venuesWithCoords[0].latitude!), parseFloat(venuesWithCoords[0].longitude!)]
    : [40.7128, -74.006];

  if (isLoading) {
    return (
      <div className="h-[calc(100vh-180px)] md:h-[calc(100vh-140px)] flex items-center justify-center">
        <div className="text-center">
          <Skeleton className="h-12 w-12 rounded-full mx-auto mb-4" />
          <Skeleton className="h-4 w-32 mx-auto" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-[calc(100vh-180px)] md:h-[calc(100vh-140px)] flex items-center justify-center">
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-2xl shadow-sm px-8">
          <span className="text-6xl mb-4 block">😕</span>
          <p className="text-red-500 text-lg font-medium">Error loading map</p>
          <p className="text-gray-400 mt-2">Please try again later</p>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in -mx-4 -mt-6 md:-mt-8">
      <div className="px-4 py-4 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <MapPin className="h-6 w-6 text-primary" />
              Venue Map
            </h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
              {venuesWithCoords.length} venues with locations
              {locationError && " • " + locationError}
            </p>
          </div>
          <Link href="/venues">
            <Button variant="outline" size="sm">
              List View
            </Button>
          </Link>
        </div>
      </div>

      <div className="h-[calc(100vh-280px)] md:h-[calc(100vh-220px)] relative">
        <MapContainer
          center={defaultCenter}
          zoom={13}
          className="h-full w-full z-0"
          style={{ background: "#1a1a2e" }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FlyToUserLocation userLocation={userLocation} />

          {venuesWithCoords.map((venue) => (
            <Marker
              key={venue.id}
              position={[parseFloat(venue.latitude!), parseFloat(venue.longitude!)]}
              icon={venueIcon}
            >
              <Popup className="venue-popup">
                <div className="min-w-[200px]">
                  {venue.imageUrl && (
                    <img
                      src={venue.imageUrl}
                      alt={venue.name}
                      className="w-full h-24 object-cover rounded-t-md -mt-3 -mx-3 mb-2"
                      style={{ width: "calc(100% + 24px)" }}
                    />
                  )}
                  <h3 className="font-bold text-gray-900 text-base">{venue.name}</h3>
                  <p className="text-gray-500 text-sm mb-2">{venue.location}</p>
                  
                  <div className="flex items-center gap-2 mb-3">
                    {venue.venueType && (
                      <Badge variant="secondary" className={`${getVenueTypeColor(venue.venueType)} text-white text-xs`}>
                        {venue.venueType}
                      </Badge>
                    )}
                    <div className="flex items-center text-gray-600 text-sm">
                      <Users className="h-3 w-3 mr-1" />
                      {venue.activeUsers || 0} guests
                    </div>
                  </div>

                  <Link href={`/venue/${venue.id}`}>
                    <Button size="sm" className="w-full">
                      <ExternalLink className="h-3 w-3 mr-1" />
                      View Venue
                    </Button>
                  </Link>
                </div>
              </Popup>
            </Marker>
          ))}

          {userLocation && (
            <>
              <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocationIcon}>
                <Popup>
                  <div className="text-center">
                    <p className="font-medium text-gray-900">Your Location</p>
                  </div>
                </Popup>
              </Marker>
              <Circle
                center={[userLocation.lat, userLocation.lng]}
                radius={100}
                pathOptions={{
                  color: "#3b82f6",
                  fillColor: "#3b82f6",
                  fillOpacity: 0.1,
                  weight: 2,
                }}
              />
            </>
          )}

          <LocationControl userLocation={userLocation} />
        </MapContainer>
      </div>

      <style>{`
        .leaflet-container {
          font-family: inherit;
        }
        .leaflet-popup-content-wrapper {
          border-radius: 12px;
          padding: 0;
        }
        .leaflet-popup-content {
          margin: 12px;
        }
        .user-location-marker {
          background: transparent;
          border: none;
        }
        .dark .leaflet-tile {
          filter: invert(1) hue-rotate(180deg) brightness(0.95) contrast(0.9);
        }
        .dark .leaflet-popup-content-wrapper {
          background: #1f2937;
          color: white;
        }
        .dark .leaflet-popup-content h3 {
          color: white;
        }
        .dark .leaflet-popup-content p {
          color: #9ca3af;
        }
        .dark .leaflet-popup-tip {
          background: #1f2937;
        }
        .dark .leaflet-control-attribution {
          background: rgba(31, 41, 55, 0.8);
          color: #9ca3af;
        }
        .dark .leaflet-control-attribution a {
          color: #60a5fa;
        }
      `}</style>
    </div>
  );
}
