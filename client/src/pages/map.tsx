import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { GoogleMap, useLoadScript, Marker, Autocomplete } from "@react-google-maps/api";
import { Link, useLocation } from "wouter";
import { getMapVenues } from "@/lib/api";
import { useBeaconStore } from '@/lib/beaconStore';
import { featureFlags, useFeatureFlag } from '@/lib/featureFlags';
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Users, Navigation, ExternalLink, AlertTriangle, MapPinOff, X, Search, Locate, Building2, ChevronDown, Map as MapIcon, List } from "lucide-react";

const libraries: ("places")[] = ["places"];

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  "Miami": { lat: 25.7617, lng: -80.1918 },
  "New York": { lat: 40.7128, lng: -74.0060 },
  "Barcelona": { lat: 41.3874, lng: 2.1686 },
  "Stuttgart": { lat: 48.7758, lng: 9.1829 },
};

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

const mapContainerStyle = {
  width: "100%",
  height: "100%",
};

const defaultCenter = { lat: 40.7128, lng: -74.006 };

const darkMapStyles = [
  { elementType: "geometry", stylers: [{ color: "#1a1a2e" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1a1a2e" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
  { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#263c3f" }] },
  { featureType: "poi.park", elementType: "labels.text.fill", stylers: [{ color: "#6b9a76" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#38414e" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#212a37" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#9ca5b3" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#746855" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#1f2835" }] },
  { featureType: "road.highway", elementType: "labels.text.fill", stylers: [{ color: "#f3d19c" }] },
  { featureType: "transit", elementType: "geometry", stylers: [{ color: "#2f3948" }] },
  { featureType: "transit.station", elementType: "labels.text.fill", stylers: [{ color: "#d59563" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#17263c" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#515c6d" }] },
  { featureType: "water", elementType: "labels.text.stroke", stylers: [{ color: "#17263c" }] },
];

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

function MapUnavailablePanel() {
  return (
    <div 
      data-testid="map-unavailable-panel"
      className="h-[calc(100vh-280px)] md:h-[calc(100vh-220px)] flex items-center justify-center"
    >
      <Card className="max-w-md mx-4 vv-glass-v3 vv-glass-card" data-glass="true">
        <CardContent className="pt-8 pb-8 text-center">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-gradient-to-br from-amber-500/20 to-orange-500/20 flex items-center justify-center">
            <MapPinOff className="h-8 w-8 text-amber-500" />
          </div>
          <h3 className="text-xl font-bold text-foreground mb-3">
            Map Unavailable
          </h3>
          <p className="text-muted-foreground mb-6">
            The interactive map feature requires a Google Maps API key to function. 
            Please configure your environment to enable this feature.
          </p>
          <div className="bg-muted/50 rounded-lg p-4 text-left mb-6">
            <p className="text-sm font-medium text-foreground mb-2">Setup Instructions:</p>
            <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Get an API key from Google Cloud Console</li>
              <li>Enable Maps JavaScript API</li>
              <li>Add <code className="bg-muted px-1 rounded">VITE_GOOGLE_MAPS_API_KEY</code> to your environment</li>
            </ol>
          </div>
          <Link href="/venues">
            <Button variant="outline" className="w-full">
              <ExternalLink className="h-4 w-4 mr-2" />
              Browse Venues Instead
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

function GeoPermissionBanner({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div 
      data-testid="map-geo-permission-banner"
      className="vv-glass-v3 vv-glass-card rounded-lg p-3 mx-4 mb-4 flex items-center gap-3 border-amber-500/30"
    >
      <AlertTriangle className="h-5 w-5 text-amber-500 flex-shrink-0" />
      <div className="flex-1">
        <p className="text-sm text-foreground font-medium">Location access denied</p>
        <p className="text-xs text-muted-foreground">
          Enable location services to see venues near you
        </p>
      </div>
      <Button variant="ghost" size="sm" onClick={onDismiss} className="h-8 w-8 p-0">
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

interface VenueCardProps {
  venue: MapVenue;
  onClose: () => void;
}

function VenueCard({ venue, onClose }: VenueCardProps) {
  return (
    <Card 
      data-testid="map-venue-card"
      className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 z-10 vv-glass-v3 vv-glass-card shadow-xl"
    >
      <CardContent className="p-0">
        {venue.imageUrl && (
          <div className="relative h-32 overflow-hidden rounded-t-lg">
            <img
              src={venue.imageUrl}
              alt={venue.name}
              className="w-full h-full object-cover"
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="absolute top-2 right-2 h-8 w-8 p-0 bg-black/50 hover:bg-black/70 text-white rounded-full"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        )}
        <div className="p-4">
          <div className="flex items-start justify-between mb-2">
            <h3 className="font-bold text-lg text-foreground">{venue.name}</h3>
            {!venue.imageUrl && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="h-8 w-8 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
          <p className="text-sm text-muted-foreground mb-3">{venue.location}</p>
          
          <div className="flex items-center gap-2 mb-4">
            {venue.venueType && (
              <Badge variant="secondary" className={`${getVenueTypeColor(venue.venueType)} text-white text-xs`}>
                {venue.venueType}
              </Badge>
            )}
            <Badge variant="outline" className="flex items-center gap-1">
              <Users className="h-3 w-3" />
              {venue.activeUsers || 0} here now
            </Badge>
          </div>

          <div className="flex gap-2">
            <Link href={`/venue/${venue.id}`} className="flex-1">
              <Button variant="outline" size="sm" className="w-full">
                <ExternalLink className="h-3 w-3 mr-1" />
                View Venue
              </Button>
            </Link>
            <Link href={`/venue/${venue.id}`} className="flex-1">
              <Button size="sm" className="w-full">
                Check In
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function MapPage() {
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locationDenied, setLocationDenied] = useState(false);
  const [showGeoBanner, setShowGeoBanner] = useState(false);
  const [selectedVenue, setSelectedVenue] = useState<MapVenue | null>(null);
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [searchLocation, setSearchLocation] = useState<UserLocation | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [selectedCity, setSelectedCity] = useState<string>("all");
  const [selectedVenueId, setSelectedVenueId] = useState<string>("all");
  const [selectedPlace, setSelectedPlace] = useState<{placeId: string; name: string; lat: number; lng: number} | null>(null);
  const [tappedPin, setTappedPin] = useState<{lat: number; lng: number} | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [resolvedPlace, setResolvedPlace] = useState<{placeId: string; name: string; lat: number; lng: number; address?: string; confidence?: number} | null>(null);
  const [showConfirmSheet, setShowConfirmSheet] = useState(false);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { setPlaceId, setVenueId, setLocation, enabled: beaconEnabled } = useBeaconStore();
  const [, navigate] = useLocation();
  const showListToggle = useFeatureFlag('mapListViewV1');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: apiKey || "",
    libraries,
  });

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
          setLocationDenied(true);
          setShowGeoBanner(true);
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  }, []);

  useEffect(() => {
    if (map && userLocation) {
      map.panTo(userLocation);
      map.setZoom(14);
    }
  }, [map, userLocation]);

  const onMapLoad = useCallback((mapInstance: google.maps.Map) => {
    setMap(mapInstance);
  }, []);

  const venuesWithCoords = venues?.filter(
    (v) => v.latitude && v.longitude && !isNaN(parseFloat(v.latitude)) && !isNaN(parseFloat(v.longitude))
  ) || [];

  const cities = useMemo(() => {
    const citySet = new Set<string>();
    venues?.forEach((v) => { if (v.city) citySet.add(v.city); });
    return Array.from(citySet).sort();
  }, [venues]);

  const [showCityDropdown, setShowCityDropdown] = useState(false);
  const [citySearchQuery, setCitySearchQuery] = useState("");
  const [citySearchResults, setCitySearchResults] = useState<Array<{ name: string; countryCode: string; latitude: number; longitude: number; population: number }>>([]);
  const [isCitySearching, setIsCitySearching] = useState(false);
  const cityDropdownRef = useRef<HTMLDivElement>(null);
  const citySearchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (cityDropdownRef.current && !cityDropdownRef.current.contains(e.target as Node)) {
        setShowCityDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (showCityDropdown && citySearchQuery.length === 0) {
      setIsCitySearching(true);
      fetch('/api/cities/search?limit=20')
        .then(r => r.json())
        .then(data => setCitySearchResults(data.cities || []))
        .catch(() => {})
        .finally(() => setIsCitySearching(false));
    }
  }, [showCityDropdown]);

  const handleCitySearch = (query: string) => {
    setCitySearchQuery(query);
    if (citySearchTimerRef.current) clearTimeout(citySearchTimerRef.current);
    citySearchTimerRef.current = setTimeout(() => {
      setIsCitySearching(true);
      fetch(`/api/cities/search?q=${encodeURIComponent(query)}&limit=20`)
        .then(r => r.json())
        .then(data => setCitySearchResults(data.cities || []))
        .catch(() => {})
        .finally(() => setIsCitySearching(false));
    }, 300);
  };

  const handleCitySelect = (city: { name: string; latitude: number; longitude: number }) => {
    setSelectedCity(city.name);
    setSelectedVenueId("all");
    setShowCityDropdown(false);
    setCitySearchQuery("");
    if (map) {
      map.panTo({ lat: city.latitude, lng: city.longitude });
      map.setZoom(12);
    }
  };

  const venuesGroupedByCity = useMemo(() => {
    if (!venues) return {};
    const groups: Record<string, MapVenue[]> = {};
    venues.forEach((v) => {
      const key = v.city || 'Other';
      if (!groups[key]) groups[key] = [];
      groups[key].push(v);
    });
    const sortedKeys = Object.keys(groups).sort((a, b) => {
      if (a === 'Other') return 1;
      if (b === 'Other') return -1;
      return a.localeCompare(b);
    });
    const sorted: Record<string, MapVenue[]> = {};
    sortedKeys.forEach((k) => { sorted[k] = groups[k]; });
    return sorted;
  }, [venues]);

  const filteredVenues = useMemo(() => {
    let filtered = venuesWithCoords;
    if (selectedCity !== "all") {
      filtered = filtered.filter((v) => v.city === selectedCity);
    }
    return filtered;
  }, [venuesWithCoords, selectedCity]);

  const venuesInCity = useMemo(() => {
    if (selectedCity === "all") return venuesWithCoords;
    return venuesWithCoords.filter((v) => v.city === selectedCity);
  }, [venuesWithCoords, selectedCity]);

  const handleCityChange = (city: string) => {
    setSelectedCity(city);
    setSelectedVenueId("all");
    if (city !== "all" && map) {
      const coords = CITY_COORDS[city];
      if (coords) {
        map.panTo(coords);
        map.setZoom(12);
      } else {
        const cityVenues = venuesWithCoords.filter((v) => v.city === city);
        if (cityVenues.length > 0) {
          map.panTo({ lat: parseFloat(cityVenues[0].latitude!), lng: parseFloat(cityVenues[0].longitude!) });
          map.setZoom(13);
        }
      }
    }
  };

  const handleVenueSelect = (venueIdStr: string) => {
    setSelectedVenueId(venueIdStr);
    if (venueIdStr !== "all" && map) {
      const venue = venuesWithCoords.find((v) => v.id.toString() === venueIdStr);
      if (venue) {
        map.panTo({ lat: parseFloat(venue.latitude!), lng: parseFloat(venue.longitude!) });
        map.setZoom(16);
        setSelectedVenue(venue);
      }
    }
  };

  const mapCenter = userLocation
    ? userLocation
    : venuesWithCoords.length > 0
    ? { lat: parseFloat(venuesWithCoords[0].latitude!), lng: parseFloat(venuesWithCoords[0].longitude!) }
    : defaultCenter;

  const handleCenterOnUser = () => {
    if (map && userLocation) {
      map.panTo(userLocation);
      map.setZoom(15);
    }
  };

  const handleMapClick = async (lat: number, lng: number) => {
    setTappedPin({ lat, lng });
    setIsResolving(true);
    try {
      const res = await fetch('/api/places/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ lat, lng, accuracy_m: 50 }),
      });
      const data = await res.json();
      if (data.status === 'PLACE_FOUND' && data.place) {
        setResolvedPlace({
          placeId: data.place.placeId,
          name: data.place.name,
          lat: data.place.lat,
          lng: data.place.lng,
          address: data.place.address,
          confidence: data.confidence,
        });
      } else {
        setResolvedPlace({
          placeId: '',
          name: 'Out & About',
          lat, lng,
          confidence: data.confidence || 0,
        });
      }
      setShowConfirmSheet(true);
    } catch (err) {
      console.error('Place resolve failed:', err);
    } finally {
      setIsResolving(false);
    }
  };

  const handleConfirmPlace = async () => {
    if (!resolvedPlace) return;

    if (resolvedPlace.placeId) {
      setPlaceId(resolvedPlace.placeId);
    }
    setVenueId(null);
    setLocation(resolvedPlace.lat, resolvedPlace.lng);

    setSelectedPlace({
      placeId: resolvedPlace.placeId,
      name: resolvedPlace.name,
      lat: resolvedPlace.lat,
      lng: resolvedPlace.lng,
    });

    if (beaconEnabled) {
      try {
        const beaconState = useBeaconStore.getState();
        await fetch('/api/presence/heartbeat', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            mode: beaconState.mode || 'social',
            presence: beaconState.presence || 'out_and_about',
            venue_id: null,
            place_id: resolvedPlace.placeId || null,
            lat: resolvedPlace.lat,
            lng: resolvedPlace.lng,
            accuracy_m: 50,
            boost_active: beaconState.boostActive || false,
          }),
        });
      } catch (err) {
        console.error('Immediate heartbeat failed:', err);
      }
    }

    setShowConfirmSheet(false);
    setTappedPin(null);
    navigate('/');
  };

  const handleLocateMe = () => {
    if (!("geolocation" in navigator)) return;
    
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const newLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserLocation(newLocation);
        setSearchLocation(null);
        if (map) {
          map.panTo(newLocation);
          map.setZoom(15);
        }
        setIsLocating(false);
        setLocationDenied(false);
        setShowGeoBanner(false);
        if (featureFlags.mapVenueSelectV1) {
          handleMapClick(newLocation.lat, newLocation.lng);
        }
      },
      (error) => {
        console.log("Geolocation error:", error.message);
        setLocationDenied(true);
        setShowGeoBanner(true);
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const onAutocompleteLoad = (autocomplete: google.maps.places.Autocomplete) => {
    autocompleteRef.current = autocomplete;
  };

  const onPlaceChanged = () => {
    if (autocompleteRef.current) {
      const place = autocompleteRef.current.getPlace();
      if (place.geometry?.location) {
        const newLocation = {
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng(),
        };
        setSearchLocation(newLocation);
        if (map) {
          map.panTo(newLocation);
          map.setZoom(15);
        }

        if (featureFlags.mapVenueSelectV1 && place.place_id) {
          setResolvedPlace({
            placeId: place.place_id,
            name: place.name || 'Selected Place',
            lat: newLocation.lat,
            lng: newLocation.lng,
            address: place.formatted_address || undefined,
            confidence: 0.95,
          });
          setShowConfirmSheet(true);
        }
      }
    }
  };

  const handleMarkerClick = (venue: MapVenue) => {
    setSelectedVenue(venue);
    if (map && venue.latitude && venue.longitude) {
      map.panTo({ lat: parseFloat(venue.latitude), lng: parseFloat(venue.longitude) });
    }
  };

  if (isLoading) {
    return (
      <div className="h-[calc(100vh-180px)] md:h-[calc(100vh-140px)] flex items-center justify-center px-4">
        <div className="w-full max-w-lg space-y-3">
          <div className="animate-pulse rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
            <div className="h-40 rounded bg-white/10 mb-3" />
            <div className="h-4 rounded bg-white/10 mb-2 w-3/4" />
            <div className="h-3 rounded bg-white/10 w-1/2" />
          </div>
          <div className="animate-pulse rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-white/10" />
              <div className="flex-1">
                <div className="h-4 w-24 rounded bg-white/10 mb-1" />
                <div className="h-3 w-16 rounded bg-white/10" />
              </div>
            </div>
            <div className="h-3 rounded bg-white/10 mb-2 w-full" />
            <div className="h-3 rounded bg-white/10 w-2/3" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-[calc(100vh-180px)] md:h-[calc(100vh-140px)] flex items-center justify-center">
        <div className="text-center py-16 vv-glass-v3 vv-glass-card rounded-2xl px-8">
          <span className="text-6xl mb-4 block">😕</span>
          <p className="text-red-500 text-lg font-medium">Error loading map</p>
          <p className="text-muted-foreground mt-2">Please try again later</p>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="map-root" className="animate-fade-in px-4 md:px-6 overflow-y-auto">
      <div className="py-4 vv-glass vv-glass-v3 vv-glass-card border-b border-border" data-glass="true">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <MapPin className="h-6 w-6 text-primary" />
              Venue Map
            </h2>
            <p className="text-muted-foreground text-sm mt-1">
              {filteredVenues.length} venues{selectedCity !== "all" ? ` in ${selectedCity}` : " with locations"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {showListToggle && (
              <div className="flex rounded-full border border-cyan-500/30 overflow-hidden">
                <button
                  onClick={() => setViewMode('map')}
                  className={`flex items-center gap-1 px-3 py-1.5 text-xs font-medium transition-colors ${viewMode === 'map' ? 'bg-cyan-500 text-white shadow-[0_0_8px_rgba(0,255,255,0.4)]' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  <MapIcon className="h-3.5 w-3.5" />
                  Map
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`flex items-center gap-1 px-3 py-1.5 text-xs font-medium transition-colors ${viewMode === 'list' ? 'bg-cyan-500 text-white shadow-[0_0_8px_rgba(0,255,255,0.4)]' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  <List className="h-3.5 w-3.5" />
                  List
                </button>
              </div>
            )}
            <Button 
              variant="outline" 
              size="sm" 
              onClick={handleLocateMe}
              disabled={isLocating}
              data-testid="map-locate-btn"
            >
              <Locate className={`h-4 w-4 mr-1 ${isLocating ? 'animate-pulse' : ''}`} />
              {isLocating ? 'Locating...' : 'Locate Me'}
            </Button>
          </div>
        </div>
      </div>

      {viewMode === 'list' && showListToggle ? (
        <div className="h-[calc(100vh-280px)] md:h-[calc(100vh-220px)] overflow-y-auto mt-3 space-y-4 pb-4">
          {Object.entries(venuesGroupedByCity).map(([city, cityVenuesList]) => (
            <div key={city}>
              <div className="flex items-center justify-between px-1 mb-2">
                <h3 className="text-lg font-bold text-foreground">{city}</h3>
                <span className="text-xs text-muted-foreground">{cityVenuesList.length} venue{cityVenuesList.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="space-y-2">
                {cityVenuesList.map((venue) => (
                  <div
                    key={venue.id}
                    onClick={() => navigate(`/venue/${venue.id}`)}
                    className="vv-glass vv-glass-v3 vv-glass-card rounded-xl p-4 cursor-pointer hover:border-cyan-500/30 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h4 className="font-semibold text-foreground truncate">{venue.name}</h4>
                        <p className="text-sm text-muted-foreground truncate mt-0.5">{venue.location}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {venue.venueType && (
                          <Badge variant="secondary" className={`${getVenueTypeColor(venue.venueType)} text-white text-xs`}>
                            {venue.venueType}
                          </Badge>
                        )}
                        <Badge variant="outline" className="flex items-center gap-1 text-xs">
                          <Users className="h-3 w-3" />
                          {venue.activeUsers || 0}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {Object.keys(venuesGroupedByCity).length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <List className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No venues available</p>
            </div>
          )}
        </div>
      ) : (
      <>
      <div className="flex gap-2 mt-3 mb-2">
        <div className="relative flex-1" ref={cityDropdownRef}>
          <button
            onClick={() => setShowCityDropdown(!showCityDropdown)}
            className="w-full flex items-center justify-between h-9 px-3 text-sm rounded-md border border-border/40 vv-glass vv-glass-v3 text-foreground"
          >
            <span className="flex items-center gap-1 truncate">
              <Building2 className="h-4 w-4 opacity-60 flex-shrink-0" />
              {selectedCity === "all" ? "All Cities" : selectedCity}
            </span>
            <ChevronDown className={`h-4 w-4 opacity-60 transition-transform ${showCityDropdown ? 'rotate-180' : ''}`} />
          </button>
          {showCityDropdown && (
            <div className="absolute top-full mt-1 w-72 vv-glass-v3 vv-glass-card rounded-xl z-50 border border-border/30 shadow-xl overflow-hidden">
              <div className="p-2 border-b border-border/20">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    placeholder="Search cities..."
                    value={citySearchQuery}
                    onChange={(e) => handleCitySearch(e.target.value)}
                    className="w-full h-8 pl-8 pr-3 text-sm bg-transparent border border-border/30 rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                    autoFocus
                  />
                </div>
              </div>
              <div className="max-h-60 overflow-y-auto">
                <button
                  onClick={() => { setSelectedCity("all"); setSelectedVenueId("all"); setShowCityDropdown(false); setCitySearchQuery(""); }}
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-white/10 transition-colors flex items-center gap-2 ${selectedCity === "all" ? "text-primary font-medium" : "text-foreground"}`}
                >
                  <MapPin className="h-3.5 w-3.5 opacity-60" />
                  All Cities
                </button>
                {isCitySearching ? (
                  <div className="flex items-center justify-center py-4">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary border-t-transparent" />
                  </div>
                ) : citySearchResults.length > 0 ? (
                  citySearchResults.map((city, idx) => (
                    <button
                      key={`${city.name}-${city.countryCode}-${idx}`}
                      onClick={() => handleCitySelect(city)}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-white/10 transition-colors flex items-center justify-between ${selectedCity === city.name ? "text-primary font-medium" : "text-foreground"}`}
                    >
                      <span className="truncate">{city.name}</span>
                      <span className="text-xs text-muted-foreground ml-2 flex-shrink-0">{city.countryCode}</span>
                    </button>
                  ))
                ) : (
                  <div className="px-3 py-4 text-sm text-muted-foreground text-center">
                    No cities found
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        <Select value={selectedVenueId} onValueChange={handleVenueSelect}>
          <SelectTrigger className="flex-1 vv-glass vv-glass-v3 h-9 text-sm">
            <MapPin className="h-4 w-4 mr-1 opacity-60" />
            <SelectValue placeholder="All Venues" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Venues</SelectItem>
            {venuesInCity.map((v) => (
              <SelectItem key={v.id} value={v.id.toString()}>{v.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {showGeoBanner && locationDenied && (
        <GeoPermissionBanner onDismiss={() => setShowGeoBanner(false)} />
      )}

      <div className="h-[calc(100vh-340px)] md:h-[calc(100vh-280px)] relative rounded-xl overflow-hidden my-4">
        {!apiKey ? (
          <MapUnavailablePanel />
        ) : loadError ? (
          <div className="flex flex-col items-center justify-center h-full bg-muted">
            <AlertTriangle className="h-12 w-12 text-red-500 mb-4" />
            <p className="text-foreground">Failed to load Google Maps</p>
            <p className="text-muted-foreground text-sm mt-2">Please check your API key configuration</p>
          </div>
        ) : !isLoaded ? (
          <div className="flex flex-col items-center justify-center h-full bg-muted">
            <div className="animate-spin rounded-full h-12 w-12 border-4 border-cyan-500 border-t-transparent mb-4"></div>
            <p className="text-muted-foreground">Loading map...</p>
          </div>
        ) : (
          <div data-testid="map-google-container" className="w-full h-full relative rounded-xl overflow-hidden">
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] md:w-96 md:left-4 md:translate-x-0 z-20 vv-glass vv-glass-v3 vv-glass-card rounded-lg" data-glass="true">
              <Autocomplete
                onLoad={onAutocompleteLoad}
                onPlaceChanged={onPlaceChanged}
                options={{
                  types: ['establishment', 'geocode'],
                  fields: ['geometry', 'name', 'formatted_address', 'place_id'],
                }}
              >
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                  <Input
                    ref={searchInputRef}
                    type="text"
                    placeholder="Search location or address..."
                    className="pl-10 pr-4 bg-transparent border-0 shadow-none"
                    data-testid="map-search-input"
                  />
                </div>
              </Autocomplete>
            </div>
            {selectedPlace && featureFlags.mapVenueSelectV1 && (
              <div className="absolute top-16 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] md:w-96 md:left-4 md:translate-x-0 z-20">
                <div className="vv-glass-v3 vv-glass-card rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="h-4 w-4 text-primary flex-shrink-0" />
                    <span className="text-sm font-medium text-foreground truncate">{selectedPlace.name}</span>
                    {beaconEnabled && (
                      <Badge variant="outline" className="text-xs text-green-400 border-green-400/30 flex-shrink-0">
                        Broadcasting
                      </Badge>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedPlace(null);
                      setPlaceId(null);
                    }}
                    className="h-6 w-6 p-0 flex-shrink-0"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            )}
            <GoogleMap
              mapContainerStyle={mapContainerStyle}
              center={mapCenter}
              zoom={13}
              onLoad={onMapLoad}
              onClick={(e) => {
                if (!featureFlags.mapVenueSelectV1) return;
                const lat = e.latLng?.lat();
                const lng = e.latLng?.lng();
                if (lat && lng) {
                  handleMapClick(lat, lng);
                }
              }}
              options={{
                styles: darkMapStyles,
                disableDefaultUI: false,
                zoomControl: true,
                mapTypeControl: false,
                streetViewControl: false,
                fullscreenControl: true,
              }}
            >
              {filteredVenues.map((venue) => (
                <Marker
                  key={venue.id}
                  position={{
                    lat: parseFloat(venue.latitude!),
                    lng: parseFloat(venue.longitude!),
                  }}
                  onClick={() => handleMarkerClick(venue)}
                  title={venue.name}
                  icon={{
                    url: "https://maps.google.com/mapfiles/ms/icons/red-dot.png",
                  }}
                />
              ))}

              {userLocation && (
                <Marker
                  position={userLocation}
                  icon={{
                    path: window.google?.maps?.SymbolPath?.CIRCLE ?? 0,
                    scale: 8,
                    fillColor: "#3b82f6",
                    fillOpacity: 1,
                    strokeColor: "#ffffff",
                    strokeWeight: 2,
                  }}
                  title="Your Location"
                />
              )}

              {searchLocation && (
                <Marker
                  position={searchLocation}
                  icon={{
                    path: window.google?.maps?.SymbolPath?.BACKWARD_CLOSED_ARROW ?? 3,
                    scale: 6,
                    fillColor: "#10b981",
                    fillOpacity: 1,
                    strokeColor: "#ffffff",
                    strokeWeight: 2,
                  }}
                  title="Search Location"
                />
              )}

              {tappedPin && (
                <Marker
                  position={tappedPin}
                  icon={{
                    path: window.google?.maps?.SymbolPath?.BACKWARD_CLOSED_ARROW ?? 3,
                    scale: 7,
                    fillColor: "#2DE2E6",
                    fillOpacity: 1,
                    strokeColor: "#ffffff",
                    strokeWeight: 2,
                  }}
                  title="Selected Location"
                />
              )}
            </GoogleMap>
          </div>
        )}

        {selectedVenue && (
          <VenueCard venue={selectedVenue} onClose={() => setSelectedVenue(null)} />
        )}

        {isResolving && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20">
            <div className="vv-glass-v3 vv-glass-card rounded-full px-4 py-2 flex items-center gap-2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-cyan-500 border-t-transparent"></div>
              <span className="text-sm text-foreground">Resolving place...</span>
            </div>
          </div>
        )}

        {showConfirmSheet && resolvedPlace && (
          <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 z-20 animate-in slide-in-from-bottom-4">
            <Card className="vv-glass-v3 vv-glass-card shadow-xl border-primary/30">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-500/20 to-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <MapPin className="h-5 w-5 text-cyan-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">You're at:</p>
                    <h3 className="font-bold text-foreground truncate">{resolvedPlace.name}</h3>
                    {resolvedPlace.address && (
                      <p className="text-xs text-muted-foreground truncate">{resolvedPlace.address}</p>
                    )}
                  </div>
                </div>

                {resolvedPlace.confidence !== undefined && resolvedPlace.confidence < 0.65 && (
                  <div className="mb-3 px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/30">
                    <p className="text-xs text-amber-400">
                      <Navigation className="h-3 w-3 inline mr-1" />
                      Low confidence match — you'll be in "Out & About" mode
                    </p>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => {
                      setShowConfirmSheet(false);
                      setResolvedPlace(null);
                      setTappedPin(null);
                    }}
                  >
                    Choose Different
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 bg-gradient-to-r from-cyan-500 to-blue-500 text-white"
                    onClick={handleConfirmPlace}
                  >
                    <MapPin className="h-3 w-3 mr-1" />
                    Confirm
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Hidden elements for test automation - markers are rendered on canvas */}
        <div className="sr-only" aria-hidden="true">
          {filteredVenues.map((venue) => (
            <div
              key={venue.id}
              data-testid={`map-venue-marker-${venue.id}`}
              data-venue-id={venue.id}
              data-venue-name={venue.name}
            />
          ))}
        </div>
      </div>
      </>
      )}
    </div>
  );
}
