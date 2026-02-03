import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Users, MapPin, Building2, Dumbbell, GraduationCap, Calendar, Flame, UserPlus, Clock, UserMinus, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { getFollowing, getFollowers, unfollowUser } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import type { User } from "@shared/schema";

type TabType = 'people' | 'venues';

const VENUE_CATEGORIES = [
  { id: 'all', label: 'All', icon: MapPin },
  { id: 'bar', label: 'Bars', icon: Building2 },
  { id: 'restaurant', label: 'Restaurants', icon: Building2 },
  { id: 'gym', label: 'Gyms', icon: Dumbbell },
  { id: 'school', label: 'Schools', icon: GraduationCap },
  { id: 'event', label: 'Events', icon: Calendar },
];

export default function Following() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('people');
  const [venueCategory, setVenueCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: recentlyMet = [], isLoading: recentlyMetLoading } = useQuery<any[]>({
    queryKey: ['/api/recently-met'],
    enabled: activeTab === 'people',
  });

  const { data: followingList = [], isLoading: followingLoading } = useQuery<User[]>({
    queryKey: ['/api/following', user?.id],
    queryFn: () => getFollowing(user!.id),
    enabled: activeTab === 'people' && !!user?.id,
  });

  const { data: followersList = [], isLoading: followersLoading } = useQuery<User[]>({
    queryKey: ['/api/followers', user?.id],
    queryFn: () => getFollowers(user!.id),
    enabled: activeTab === 'people' && !!user?.id,
  });

  const unfollowMutation = useMutation({
    mutationFn: unfollowUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
    },
  });

  const { data: venues = [], isLoading: venuesLoading } = useQuery<any[]>({
    queryKey: ['/api/venues'],
    enabled: activeTab === 'venues',
  });

  const filteredFollowing = useMemo(() => {
    if (!searchQuery.trim()) return followingList;
    const query = searchQuery.toLowerCase();
    return followingList.filter((person: User) =>
      person.username?.toLowerCase().includes(query) ||
      person.city?.toLowerCase().includes(query)
    );
  }, [followingList, searchQuery]);

  const filteredFollowers = useMemo(() => {
    if (!searchQuery.trim()) return followersList;
    const query = searchQuery.toLowerCase();
    return followersList.filter((person: User) =>
      person.username?.toLowerCase().includes(query) ||
      person.city?.toLowerCase().includes(query)
    );
  }, [followersList, searchQuery]);

  const filteredVenues = useMemo(() => {
    let filtered = venueCategory === 'all' 
      ? venues 
      : venues.filter((v: any) => v.venueType === venueCategory);
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((venue: any) =>
        venue.name?.toLowerCase().includes(query) ||
        venue.city?.toLowerCase().includes(query) ||
        venue.venueType?.toLowerCase().includes(query)
      );
    }
    return filtered;
  }, [venues, venueCategory, searchQuery]);

  return (
    <div className="animate-fade-in" data-testid="following-page">
      <div className="mb-6">
        <h1 className="text-display mb-2">Following</h1>
        <p className="text-caption">People and venues you're connected with</p>
      </div>

      {/* Search Bar */}
      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            type="text"
            placeholder={activeTab === 'people' ? "Search people..." : "Search venues..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-white/5 border-white/10 focus:border-cyan-400"
          />
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => { setActiveTab('people'); setSearchQuery(''); }}
          className={`ps5-chip ${activeTab === 'people' ? 'active' : ''}`}
        >
          <Users className="h-4 w-4" />
          People
        </button>
        <button
          onClick={() => { setActiveTab('venues'); setSearchQuery(''); }}
          className={`ps5-chip ${activeTab === 'venues' ? 'active' : ''}`}
        >
          <MapPin className="h-4 w-4" />
          Venues
        </button>
      </div>

      {/* People Tab Content */}
      {activeTab === 'people' && (
        <div className="space-y-6" data-testid="following-list">
          {/* Followers Section */}
          <section className="ps5-card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-title flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-cyan-400" />
                Followers
              </h3>
              <Badge variant="secondary">{filteredFollowers.length}</Badge>
            </div>
            
            {followersLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
              </div>
            ) : filteredFollowers.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 mx-auto text-gray-500 mb-3" />
                <p className="text-caption">{searchQuery ? 'No followers match your search' : 'No followers yet'}</p>
                {!searchQuery && <p className="text-xs text-gray-500 mt-1">Check into venues to meet people</p>}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filteredFollowers.slice(0, 8).map((person: User) => (
                  <button
                    key={person.id}
                    data-testid={`view-profile-btn-${person.id}`}
                    onClick={() => setLocation(`/u/${person.id}`)}
                    className="ps5-card p-3 text-center hover:scale-[1.02] transition-transform"
                  >
                    <div className="w-12 h-12 mx-auto rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center mb-2 overflow-hidden">
                      {person.profilePictureUrl ? (
                        <img src={person.profilePictureUrl} alt="" className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <span className="text-lg font-bold text-white/80">{person.username?.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <p className="text-sm font-medium truncate">{person.username}</p>
                    {person.city && <p className="text-xs text-gray-500 truncate">{person.city}</p>}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Following Section */}
          <section className="ps5-card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-title flex items-center gap-2">
                <Users className="h-5 w-5 text-blue-400" />
                Following
              </h3>
              <Badge variant="secondary">{filteredFollowing.length}</Badge>
            </div>
            
            {followingLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
              </div>
            ) : filteredFollowing.length === 0 ? (
              <div className="text-center py-8">
                <UserPlus className="h-12 w-12 mx-auto text-gray-500 mb-3" />
                <p className="text-caption">{searchQuery ? 'No following match your search' : 'Not following anyone yet'}</p>
                {!searchQuery && <p className="text-xs text-gray-500 mt-1">Follow people you meet at venues</p>}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {filteredFollowing.map((person: User) => (
                  <div
                    key={person.id}
                    className="ps5-card p-3 text-center hover:scale-[1.02] transition-transform relative group"
                  >
                    <button
                      data-testid={`view-profile-btn-${person.id}`}
                      onClick={() => setLocation(`/u/${person.id}`)}
                      className="w-full"
                    >
                      <div className="w-12 h-12 mx-auto rounded-full bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center mb-2 overflow-hidden">
                        {person.profilePictureUrl ? (
                          <img src={person.profilePictureUrl} alt="" className="w-full h-full rounded-full object-cover" />
                        ) : (
                          <span className="text-lg font-bold text-white/80">{person.username?.charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <p className="text-sm font-medium truncate">{person.username}</p>
                      {person.city && <p className="text-xs text-gray-500 truncate">{person.city}</p>}
                    </button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        unfollowMutation.mutate(person.id);
                      }}
                      disabled={unfollowMutation.isPending}
                      className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0"
                    >
                      <UserMinus className="h-3 w-3 text-red-400" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recently Met Section */}
          <section className="ps5-card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-title flex items-center gap-2">
                <Clock className="h-5 w-5 text-purple-400" />
                Recently Met
              </h3>
              <button 
                onClick={() => setLocation('/recently-met')}
                className="text-sm text-cyan-400 hover:text-cyan-300"
              >
                View all
              </button>
            </div>
            
            {recentlyMetLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
              </div>
            ) : recentlyMet.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 mx-auto text-gray-500 mb-3" />
                <p className="text-caption">No recent encounters</p>
                <p className="text-xs text-gray-500 mt-1">Check into a venue to meet people</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {recentlyMet.slice(0, 8).map((person: any) => {
                  const user = person.user || person;
                  const displayName = user.displayName || user.username;
                  return (
                    <button
                      key={person.id}
                      data-testid={`view-profile-btn-${user.id || person.id}`}
                      onClick={() => setLocation(`/u/${user.id || person.id}`)}
                      className="ps5-card p-4 text-left hover:scale-[1.02] transition-transform"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-14 h-14 flex-shrink-0 rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center overflow-hidden">
                          {user.profilePictureUrl ? (
                            <img src={user.profilePictureUrl} alt="" className="w-full h-full rounded-full object-cover" />
                          ) : (
                            <span className="text-lg font-bold text-white/80">{(user.username || 'U')?.charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{displayName}</p>
                          {user.displayName && user.username && (
                            <p className="text-xs text-[var(--text-muted)] truncate">@{user.username}</p>
                          )}
                          {user.city && (
                            <p className="text-xs text-[var(--text-muted)] truncate flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3 w-3" />
                              {user.city}
                            </p>
                          )}
                          {user.occupation && (
                            <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{user.occupation}</p>
                          )}
                        </div>
                      </div>
                      {user.bio && (
                        <p className="text-xs text-[var(--text-muted)] mt-2 line-clamp-2">{user.bio}</p>
                      )}
                      {person.venue?.name && (
                        <div className="mt-2 pt-2 border-t border-[var(--border-soft)]">
                          <p className="text-xs text-cyan-400 truncate flex items-center gap-1">
                            <Building2 className="h-3 w-3" />
                            Met at {person.venue.name}
                          </p>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Suggested Section */}
          <section className="ps5-card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-title flex items-center gap-2">
                <Flame className="h-5 w-5 text-orange-400" />
                Suggested for You
              </h3>
            </div>
            <p className="text-caption text-sm">Based on your city and venues you visit</p>
            <div className="mt-4 py-8 text-center border border-dashed border-gray-700 rounded-xl">
              <p className="text-gray-500">Suggestions will appear here</p>
            </div>
          </section>
        </div>
      )}

      {/* Venues Tab Content */}
      {activeTab === 'venues' && (
        <div className="space-y-6" data-testid="following-list">
          {/* Category Chips */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {VENUE_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  onClick={() => setVenueCategory(cat.id)}
                  className={`ps5-chip whitespace-nowrap ${venueCategory === cat.id ? 'active' : ''}`}
                >
                  <Icon className="h-4 w-4" />
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Followed Venues Section */}
          <section className="ps5-card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-title flex items-center gap-2">
                <MapPin className="h-5 w-5 text-cyan-400" />
                Followed Venues
              </h3>
              <Badge variant="secondary">Coming soon</Badge>
            </div>
            <p className="text-caption text-sm">Follow venues to get updates on events and activity</p>
          </section>

          {/* Hot Near You Section */}
          <section className="ps5-card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-title flex items-center gap-2">
                <Flame className="h-5 w-5 text-orange-400" />
                Hot Near You
              </h3>
              <button 
                onClick={() => setLocation('/venues')}
                className="text-sm text-cyan-400 hover:text-cyan-300"
              >
                View all
              </button>
            </div>
            
            {venuesLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-32 rounded-xl" />
                ))}
              </div>
            ) : filteredVenues.length === 0 ? (
              <div className="text-center py-8">
                <MapPin className="h-12 w-12 mx-auto text-gray-500 mb-3" />
                <p className="text-caption">{searchQuery ? 'No venues match your search' : 'No venues found'}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredVenues.slice(0, 6).map((venue: any) => (
                  <button
                    key={venue.id}
                    onClick={() => setLocation(`/venue/${venue.id}`)}
                    className="ps5-card p-4 text-left hover:scale-[1.01] transition-transform flex gap-4"
                  >
                    <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex-shrink-0 overflow-hidden">
                      {venue.venueImageUrl ? (
                        <img src={venue.venueImageUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <MapPin className="h-6 w-6 text-gray-500" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{venue.name}</p>
                      <p className="text-xs text-gray-500 truncate">{venue.venueType} • {venue.city}</p>
                      {venue.activeUserCount > 0 && (
                        <Badge variant="secondary" className="mt-2 text-xs">
                          <Users className="h-3 w-3 mr-1" />
                          {venue.activeUserCount} here
                        </Badge>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
