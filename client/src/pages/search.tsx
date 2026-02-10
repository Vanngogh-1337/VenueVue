import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Search, Users, MapPin, Calendar, UserPlus, UserCheck, Eye, Heart, Loader2 } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SearchUser {
  id: number;
  username: string;
  displayName: string | null;
  profilePictureUrl: string | null;
  city: string | null;
  bio: string | null;
}

interface SearchVenue {
  id: number;
  name: string;
  imageUrl: string | null;
  venueType: string | null;
  city: string | null;
  location: string;
  activeUsers: number | null;
}

interface SearchEvent {
  id: number;
  title: string;
  description: string;
  eventDate: string;
  imageUrl: string | null;
  venue: {
    id: number;
    name: string;
    city: string | null;
  };
}

type TabType = "people" | "venues" | "events";

export default function SearchPage() {
  const [location] = useLocation();
  const { toast } = useToast();
  
  const urlParams = new URLSearchParams(location.split("?")[1] || "");
  const initialQuery = urlParams.get("q") || "";
  
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [activeTab, setActiveTab] = useState<TabType>("people");
  const [followingUsers, setFollowingUsers] = useState<Set<number>>(new Set());
  const [savedVenues, setSavedVenues] = useState<Set<number>>(new Set());

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const { data: users, isLoading: usersLoading } = useQuery<SearchUser[]>({
    queryKey: ["/api/search/users", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery) return [];
      const res = await fetch(`/api/search/users?q=${encodeURIComponent(debouncedQuery)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to search users");
      return res.json();
    },
    enabled: activeTab === "people" && debouncedQuery.length > 0,
  });

  const { data: venues, isLoading: venuesLoading } = useQuery<SearchVenue[]>({
    queryKey: ["/api/search/venues", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery) return [];
      const res = await fetch(`/api/search/venues?q=${encodeURIComponent(debouncedQuery)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to search venues");
      return res.json();
    },
    enabled: activeTab === "venues" && debouncedQuery.length > 0,
  });

  const { data: events, isLoading: eventsLoading } = useQuery<SearchEvent[]>({
    queryKey: ["/api/search/events", debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery) return [];
      const res = await fetch(`/api/search/events?q=${encodeURIComponent(debouncedQuery)}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to search events");
      return res.json();
    },
    enabled: activeTab === "events" && debouncedQuery.length > 0,
  });

  const followMutation = useMutation({
    mutationFn: async ({ userId, isFollowing }: { userId: number; isFollowing: boolean }) => {
      if (isFollowing) {
        await apiRequest("DELETE", `/api/follow/${userId}`, {});
      } else {
        await apiRequest("POST", `/api/follow/${userId}`, {});
      }
      return { userId, isFollowing };
    },
    onSuccess: ({ userId, isFollowing }) => {
      setFollowingUsers(prev => {
        const next = new Set(prev);
        if (isFollowing) {
          next.delete(userId);
        } else {
          next.add(userId);
        }
        return next;
      });
      queryClient.invalidateQueries({ queryKey: ["/api/following"] });
      toast({
        title: isFollowing ? "Unfollowed" : "Following",
        description: isFollowing ? "User unfollowed" : "You are now following this user",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update follow status",
        variant: "destructive",
      });
    },
  });

  const handleFollow = (userId: number) => {
    const isFollowing = followingUsers.has(userId);
    followMutation.mutate({ userId, isFollowing });
  };

  const handleSaveVenue = (venueId: number) => {
    setSavedVenues(prev => {
      const next = new Set(prev);
      if (next.has(venueId)) {
        next.delete(venueId);
        toast({ title: "Removed", description: "Venue removed from saved" });
      } else {
        next.add(venueId);
        toast({ title: "Saved", description: "Venue saved" });
      }
      return next;
    });
  };

  const formatEventDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  const isLoading = 
    (activeTab === "people" && usersLoading) ||
    (activeTab === "venues" && venuesLoading) ||
    (activeTab === "events" && eventsLoading);

  const tabs: { id: TabType; label: string; icon: any }[] = [
    { id: "people", label: "People", icon: Users },
    { id: "venues", label: "Venues", icon: MapPin },
    { id: "events", label: "Events", icon: Calendar },
  ];

  return (
    <div className="vv-page-root animate-fade-in">
      <div className="mb-6">
        <h2 className="text-display mb-2">Search</h2>
        <p className="text-caption mb-4">Find people, venues, and events</p>
        
        <div className="relative">
          <Input
            data-testid="search-input"
            placeholder="Search..."
            className="vv-glass-pill pl-12"
            style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
          <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
            <Search className="h-5 w-5" style={{ color: "var(--neon-cyan)" }} />
          </div>
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        {tabs.map((tab) => (
          <Button
            key={tab.id}
            variant={activeTab === tab.id ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab(tab.id)}
            className={`vv-neon-bubble rounded-full px-4 ${
              activeTab === tab.id 
                ? "" 
                : ""
            }`}
            style={activeTab === tab.id 
              ? {} 
              : { background: "hsla(225, 20%, 10%, 0.54)", border: "1px solid hsla(187, 92%, 49%, 0.15)", color: "hsla(220, 10%, 70%, 1)" }
            }
          >
            <tab.icon className="h-4 w-4 mr-2" />
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="space-y-4">
        {!debouncedQuery ? (
          <div className="text-center py-12">
            <Search className="h-12 w-12 mx-auto mb-4" style={{ color: "hsla(187, 92%, 49%, 0.3)" }} />
            <p className="text-gray-400">Enter a search term to find {activeTab}</p>
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-xl" style={{ background: "hsla(225, 20%, 10%, 0.54)", border: "1px solid hsla(187, 92%, 49%, 0.1)" }}>
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="flex-1">
                  <Skeleton className="h-4 w-32 mb-2" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : activeTab === "people" ? (
          users && users.length > 0 ? (
            <div className="space-y-3">
              {users.map((user) => (
                <div
                  key={user.id}
                  data-testid={`search-user-row-${user.id}`}
                  className="vv-glass-v3 flex items-center gap-4 p-4 rounded-xl transition-all hover:scale-[1.01]"
                  style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}
                >
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={user.profilePictureUrl || undefined} />
                    <AvatarFallback style={{ background: "linear-gradient(135deg, var(--neon-cyan), var(--neon-purple))" }} className="text-white">
                      {(user.displayName || user.username || "U").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white truncate">
                      {user.displayName || user.username}
                    </p>
                    <p className="text-sm text-gray-400">@{user.username}</p>
                    {user.city && (
                      <p className="text-xs text-gray-500 flex items-center mt-1">
                        <MapPin className="h-3 w-3 mr-1" />
                        {user.city}
                      </p>
                    )}
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleFollow(user.id)}
                      disabled={followMutation.isPending}
                      className={`rounded-full px-3 ${
                        followingUsers.has(user.id)
                          ? ""
                          : ""
                      }`}
                      style={followingUsers.has(user.id) 
                        ? { background: "hsla(187, 92%, 49%, 0.15)", color: "var(--neon-cyan)", border: "1px solid hsla(187, 92%, 49%, 0.3)" }
                        : { background: "hsla(225, 20%, 12%, 0.6)", color: "var(--text-muted)", border: "1px solid hsla(187, 92%, 49%, 0.1)" }
                      }
                    >
                      {followMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : followingUsers.has(user.id) ? (
                        <UserCheck className="h-4 w-4" />
                      ) : (
                        <UserPlus className="h-4 w-4" />
                      )}
                    </Button>
                    <Link href={`/u/${user.id}`}>
                      <Button
                        data-testid={`search-view-profile-${user.id}`}
                        variant="ghost"
                        size="sm"
                        className="rounded-full px-3"
                        style={{ background: "hsla(225, 20%, 12%, 0.6)", color: "var(--text-muted)", border: "1px solid hsla(187, 92%, 49%, 0.1)" }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto mb-4" style={{ color: "hsla(187, 92%, 49%, 0.3)" }} />
              <p className="text-gray-400">No users found for "{debouncedQuery}"</p>
            </div>
          )
        ) : activeTab === "venues" ? (
          venues && venues.length > 0 ? (
            <div className="space-y-3">
              {venues.map((venue) => (
                <div
                  key={venue.id}
                  data-testid={`search-venue-row-${venue.id}`}
                  className="vv-glass-v3 flex items-center gap-4 p-4 rounded-xl transition-all hover:scale-[1.01]"
                  style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}
                >
                  <div className="h-16 w-16 rounded-lg overflow-hidden flex-shrink-0" style={{ background: "hsla(225, 20%, 12%, 0.6)" }}>
                    {venue.imageUrl ? (
                      <img src={venue.imageUrl} alt={venue.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center">
                        <MapPin className="h-6 w-6 text-gray-500" />
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white truncate">{venue.name}</p>
                    {venue.venueType && (
                      <Badge variant="secondary" className="text-xs mt-1" style={{ background: "hsla(187, 92%, 49%, 0.1)", color: "var(--neon-cyan)", border: "1px solid hsla(187, 92%, 49%, 0.2)" }}>
                        {venue.venueType}
                      </Badge>
                    )}
                    {venue.city && (
                      <p className="text-xs text-gray-500 flex items-center mt-1">
                        <MapPin className="h-3 w-3 mr-1" />
                        {venue.city}
                      </p>
                    )}
                  </div>
                  
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSaveVenue(venue.id)}
                      className="rounded-full px-3"
                      style={savedVenues.has(venue.id)
                        ? { background: "hsla(330, 80%, 50%, 0.15)", color: "var(--neon-magenta)", border: "1px solid hsla(330, 80%, 50%, 0.3)" }
                        : { background: "hsla(225, 20%, 12%, 0.6)", color: "var(--text-muted)", border: "1px solid hsla(187, 92%, 49%, 0.1)" }
                      }
                    >
                      <Heart className={`h-4 w-4 ${savedVenues.has(venue.id) ? "fill-current" : ""}`} />
                    </Button>
                    <Link href={`/venue/${venue.id}`}>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="rounded-full px-3"
                        style={{ background: "hsla(225, 20%, 12%, 0.6)", color: "var(--text-muted)", border: "1px solid hsla(187, 92%, 49%, 0.1)" }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <MapPin className="h-12 w-12 mx-auto mb-4" style={{ color: "hsla(187, 92%, 49%, 0.3)" }} />
              <p className="text-gray-400">No venues found for "{debouncedQuery}"</p>
            </div>
          )
        ) : activeTab === "events" ? (
          events && events.length > 0 ? (
            <div className="space-y-3">
              {events.map((event) => (
                <div
                  key={event.id}
                  data-testid={`search-event-row-${event.id}`}
                  className="vv-glass-v3 flex items-center gap-4 p-4 rounded-xl transition-all hover:scale-[1.01]"
                  style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}
                >
                  <div className="h-16 w-16 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center" style={{ background: "linear-gradient(135deg, hsla(187, 92%, 49%, 0.1), hsla(270, 80%, 60%, 0.1))" }}>
                    {event.imageUrl ? (
                      <img src={event.imageUrl} alt={event.title} className="h-full w-full object-cover" />
                    ) : (
                      <Calendar className="h-6 w-6" style={{ color: "var(--neon-cyan)" }} />
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white truncate">{event.title}</p>
                    <p className="text-sm text-gray-400 truncate">{event.venue.name}</p>
                    <p className="text-xs text-gray-500 flex items-center mt-1">
                      <Calendar className="h-3 w-3 mr-1" />
                      {formatEventDate(event.eventDate)}
                    </p>
                  </div>
                  
                  <Link href={`/venue/${event.venue.id}`}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="rounded-full px-3"
                      style={{ background: "hsla(225, 20%, 12%, 0.6)", color: "var(--text-muted)", border: "1px solid hsla(187, 92%, 49%, 0.1)" }}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 mx-auto mb-4" style={{ color: "hsla(187, 92%, 49%, 0.3)" }} />
              <p className="text-gray-400">No events found for "{debouncedQuery}"</p>
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
