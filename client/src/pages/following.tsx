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

      {/* Search Bar - Glass Pill Styling */}
      <div className="mb-6" data-testid="follow-search-surface">
        <div 
          className="relative vv-glass-v3 rounded-full overflow-hidden"
          style={{
            background: 'hsla(225, 20%, 10%, 0.54)',
            backdropFilter: 'blur(18px) saturate(1.4)',
            border: '1px solid hsla(187, 92%, 49%, 0.15)',
          }}
        >
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-cyan-400/70" />
          <Input
            type="text"
            placeholder={activeTab === 'people' ? "Search people..." : "Search venues..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11 pr-4 py-3 bg-transparent border-none focus:ring-0 focus:border-none placeholder:text-white/40 text-white/90"
            style={{ boxShadow: 'none' }}
          />
        </div>
      </div>

      {/* Sub-tabs - Neon Bubble Styling */}
      <div className="flex gap-3 mb-6">
        <button
          data-testid="follow-tab-people"
          onClick={() => { setActiveTab('people'); setSearchQuery(''); }}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-medium text-sm transition-all duration-200 min-h-[44px] ${
            activeTab === 'people' 
              ? 'text-white shadow-[0_0_16px_rgba(24,241,255,0.4)]' 
              : 'text-white/70 hover:text-white/90'
          }`}
          style={{
            background: activeTab === 'people' 
              ? 'hsla(187, 92%, 49%, 0.18)' 
              : 'hsla(225, 20%, 10%, 0.54)',
            backdropFilter: 'blur(18px) saturate(1.4)',
            border: activeTab === 'people' 
              ? '1px solid hsla(187, 92%, 49%, 0.45)' 
              : '1px solid hsla(187, 92%, 49%, 0.12)',
          }}
        >
          <Users className="h-4 w-4" />
          People
        </button>
        <button
          data-testid="follow-tab-venues"
          onClick={() => { setActiveTab('venues'); setSearchQuery(''); }}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-full font-medium text-sm transition-all duration-200 min-h-[44px] ${
            activeTab === 'venues' 
              ? 'text-white shadow-[0_0_16px_rgba(24,241,255,0.4)]' 
              : 'text-white/70 hover:text-white/90'
          }`}
          style={{
            background: activeTab === 'venues' 
              ? 'hsla(187, 92%, 49%, 0.18)' 
              : 'hsla(225, 20%, 10%, 0.54)',
            backdropFilter: 'blur(18px) saturate(1.4)',
            border: activeTab === 'venues' 
              ? '1px solid hsla(187, 92%, 49%, 0.45)' 
              : '1px solid hsla(187, 92%, 49%, 0.12)',
          }}
        >
          <MapPin className="h-4 w-4" />
          Venues
        </button>
      </div>

      {/* People Tab Content */}
      {activeTab === 'people' && (
        <div className="space-y-6" data-testid="following-list">
          {/* Followers Section */}
          <div className="vv-trim-frame">
            <section 
              className="vv-glass-v3 vv-glass-card p-5"
              data-testid="followers-panel-surface"
              style={{
                background: 'hsla(225, 20%, 10%, 0.54)',
                backdropFilter: 'blur(18px) saturate(1.4)',
                border: '1px solid hsla(187, 92%, 49%, 0.15)',
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-cyan-400" />
                  Followers
                </h3>
                <Badge variant="secondary" className="bg-cyan-500/10 text-cyan-400 border-cyan-500/20">{filteredFollowers.length}</Badge>
              </div>
              
              {followersLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {[...Array(4)].map((_, i) => (
                    <Skeleton key={i} className="h-28 rounded-2xl" />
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
                      data-testid="mini-profile-view-profile-btn"
                      onClick={() => setLocation(`/u/${person.id}`)}
                      className="vv-glass-pill p-3 text-center transition-all duration-200 hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(24,241,255,0.25)] min-h-[44px]"
                      style={{
                        background: 'hsla(225, 20%, 12%, 0.62)',
                        backdropFilter: 'blur(14px) saturate(1.3)',
                        border: '1px solid hsla(187, 92%, 49%, 0.12)',
                        borderRadius: '16px',
                      }}
                    >
                      <div 
                        className="w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-2 overflow-hidden"
                        style={{
                          background: 'linear-gradient(135deg, rgba(24,241,255,0.15), rgba(122,92,255,0.15))',
                          border: '2px solid hsla(187, 92%, 49%, 0.25)',
                        }}
                      >
                        {person.profilePictureUrl ? (
                          <img src={person.profilePictureUrl} alt="" className="w-full h-full rounded-full object-cover" />
                        ) : (
                          <span className="text-lg font-bold text-white/80">{person.username?.charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                      <p className="text-sm font-medium truncate text-white/90">{person.username}</p>
                      {person.city && <p className="text-xs text-white/50 truncate">{person.city}</p>}
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Following Section */}
          <div className="vv-trim-frame">
            <section 
              className="vv-glass-v3 vv-glass-card p-5"
              data-testid="following-panel-surface"
              style={{
                background: 'hsla(225, 20%, 10%, 0.54)',
                backdropFilter: 'blur(18px) saturate(1.4)',
                border: '1px solid hsla(187, 92%, 49%, 0.15)',
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Users className="h-5 w-5 text-blue-400" />
                  Following
                </h3>
                <Badge variant="secondary" className="bg-blue-500/10 text-blue-400 border-blue-500/20">{filteredFollowing.length}</Badge>
              </div>
              
              {followingLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {[...Array(4)].map((_, i) => (
                    <Skeleton key={i} className="h-28 rounded-2xl" />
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
                      className="vv-glass-pill p-3 text-center transition-all duration-200 hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(24,241,255,0.25)] relative group"
                      style={{
                        background: 'hsla(225, 20%, 12%, 0.62)',
                        backdropFilter: 'blur(14px) saturate(1.3)',
                        border: '1px solid hsla(187, 92%, 49%, 0.12)',
                        borderRadius: '16px',
                      }}
                    >
                      <button
                        data-testid="mini-profile-view-profile-btn"
                        onClick={() => setLocation(`/u/${person.id}`)}
                        className="w-full min-h-[44px]"
                      >
                        <div 
                          className="w-14 h-14 mx-auto rounded-full flex items-center justify-center mb-2 overflow-hidden"
                          style={{
                            background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(24,241,255,0.15))',
                            border: '2px solid hsla(217, 91%, 60%, 0.25)',
                          }}
                        >
                          {person.profilePictureUrl ? (
                            <img src={person.profilePictureUrl} alt="" className="w-full h-full rounded-full object-cover" />
                          ) : (
                            <span className="text-lg font-bold text-white/80">{person.username?.charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <p className="text-sm font-medium truncate text-white/90">{person.username}</p>
                        {person.city && <p className="text-xs text-white/50 truncate">{person.city}</p>}
                      </button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          unfollowMutation.mutate(person.id);
                        }}
                        disabled={unfollowMutation.isPending}
                        className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0 hover:bg-red-500/20"
                      >
                        <UserMinus className="h-3 w-3 text-red-400" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Recently Met Section */}
          <div className="vv-trim-frame">
            <section 
              className="vv-glass-v3 vv-glass-card p-5"
              data-testid="recentlymet-panel-surface"
              style={{
                background: 'hsla(225, 20%, 10%, 0.54)',
                backdropFilter: 'blur(18px) saturate(1.4)',
                border: '1px solid hsla(187, 92%, 49%, 0.15)',
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Clock className="h-5 w-5 text-purple-400" />
                  Recently Met
                </h3>
                <button 
                  onClick={() => setLocation('/recently-met')}
                  className="text-sm text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  View all
                </button>
              </div>
              
              {recentlyMetLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {[...Array(4)].map((_, i) => (
                    <Skeleton key={i} className="h-28 rounded-2xl" />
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
                        data-testid="mini-profile-view-profile-btn"
                        onClick={() => setLocation(`/u/${user.id || person.id}`)}
                        className="vv-glass-pill p-3 text-left transition-all duration-200 hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(168,85,247,0.25)] min-h-[44px]"
                        style={{
                          background: 'hsla(225, 20%, 12%, 0.62)',
                          backdropFilter: 'blur(14px) saturate(1.3)',
                          border: '1px solid hsla(263, 70%, 58%, 0.12)',
                          borderRadius: '16px',
                        }}
                      >
                        <div className="flex items-start gap-2">
                          <div 
                            className="w-14 h-14 flex-shrink-0 rounded-full flex items-center justify-center overflow-hidden"
                            style={{
                              background: 'linear-gradient(135deg, rgba(24,241,255,0.15), rgba(168,85,247,0.15))',
                              border: '2px solid hsla(263, 70%, 58%, 0.25)',
                            }}
                          >
                            {user.profilePictureUrl ? (
                              <img src={user.profilePictureUrl} alt="" className="w-full h-full rounded-full object-cover" />
                            ) : (
                              <span className="text-lg font-bold text-white/80">{(user.username || 'U')?.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 pt-1">
                            <p className="text-sm font-medium truncate text-white/90">{displayName}</p>
                            {user.displayName && user.username && (
                              <p className="text-xs text-white/50 truncate">@{user.username}</p>
                            )}
                            {user.city && (
                              <p className="text-xs text-white/50 truncate flex items-center gap-1 mt-0.5">
                                <MapPin className="h-3 w-3" />
                                {user.city}
                              </p>
                            )}
                          </div>
                        </div>
                        {person.venue?.name && (
                          <div className="mt-2 pt-2 border-t border-white/10">
                            <p className="text-xs text-cyan-400/80 truncate flex items-center gap-1">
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
          </div>

          {/* Suggested Section */}
          <div className="vv-trim-frame">
            <section 
              className="vv-glass-v3 vv-glass-card p-5"
              style={{
                background: 'hsla(225, 20%, 10%, 0.54)',
                backdropFilter: 'blur(18px) saturate(1.4)',
                border: '1px solid hsla(187, 92%, 49%, 0.15)',
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Flame className="h-5 w-5 text-orange-400" />
                  Suggested for You
                </h3>
              </div>
              <p className="text-caption text-sm text-white/60">Based on your city and venues you visit</p>
              <div 
                className="mt-4 py-8 text-center rounded-xl"
                style={{
                  border: '1px dashed hsla(187, 92%, 49%, 0.2)',
                  background: 'hsla(225, 20%, 10%, 0.3)',
                }}
              >
                <p className="text-white/40">Suggestions will appear here</p>
              </div>
            </section>
          </div>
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
                  className={`flex items-center gap-2 px-4 py-2 rounded-full font-medium text-sm transition-all duration-200 whitespace-nowrap min-h-[44px] ${
                    venueCategory === cat.id 
                      ? 'text-white shadow-[0_0_14px_rgba(24,241,255,0.35)]' 
                      : 'text-white/70 hover:text-white/90'
                  }`}
                  style={{
                    background: venueCategory === cat.id 
                      ? 'hsla(187, 92%, 49%, 0.18)' 
                      : 'hsla(225, 20%, 10%, 0.54)',
                    backdropFilter: 'blur(14px) saturate(1.3)',
                    border: venueCategory === cat.id 
                      ? '1px solid hsla(187, 92%, 49%, 0.45)' 
                      : '1px solid hsla(187, 92%, 49%, 0.10)',
                  }}
                >
                  <Icon className="h-4 w-4" />
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Followed Venues Section */}
          <div className="vv-trim-frame">
            <section 
              className="vv-glass-v3 vv-glass-card p-5"
              style={{
                background: 'hsla(225, 20%, 10%, 0.54)',
                backdropFilter: 'blur(18px) saturate(1.4)',
                border: '1px solid hsla(187, 92%, 49%, 0.15)',
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-cyan-400" />
                  Followed Venues
                </h3>
                <Badge variant="secondary" className="bg-cyan-500/10 text-cyan-400 border-cyan-500/20">Coming soon</Badge>
              </div>
              <p className="text-caption text-sm text-white/60">Follow venues to get updates on events and activity</p>
            </section>
          </div>

          {/* Hot Near You Section */}
          <div className="vv-trim-frame">
            <section 
              className="vv-glass-v3 vv-glass-card p-5"
              style={{
                background: 'hsla(225, 20%, 10%, 0.54)',
                backdropFilter: 'blur(18px) saturate(1.4)',
                border: '1px solid hsla(187, 92%, 49%, 0.15)',
              }}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Flame className="h-5 w-5 text-orange-400" />
                  Hot Near You
                </h3>
                <button 
                  onClick={() => setLocation('/venues')}
                  className="text-sm text-cyan-400 hover:text-cyan-300 transition-colors"
                >
                  View all
                </button>
              </div>
              
              {venuesLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[...Array(4)].map((_, i) => (
                    <Skeleton key={i} className="h-32 rounded-2xl" />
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
                      className="vv-glass-pill p-4 text-left transition-all duration-200 hover:scale-[1.01] hover:shadow-[0_0_20px_rgba(24,241,255,0.2)] flex gap-4 min-h-[44px]"
                      style={{
                        background: 'hsla(225, 20%, 12%, 0.62)',
                        backdropFilter: 'blur(14px) saturate(1.3)',
                        border: '1px solid hsla(187, 92%, 49%, 0.12)',
                        borderRadius: '16px',
                      }}
                    >
                      <div 
                        className="w-16 h-16 rounded-xl flex-shrink-0 overflow-hidden"
                        style={{
                          background: 'linear-gradient(135deg, rgba(24,241,255,0.15), rgba(168,85,247,0.15))',
                          border: '1px solid hsla(187, 92%, 49%, 0.15)',
                        }}
                      >
                        {venue.venueImageUrl ? (
                          <img src={venue.venueImageUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <MapPin className="h-6 w-6 text-cyan-400/50" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate text-white/90">{venue.name}</p>
                        <p className="text-xs text-white/50 truncate">{venue.venueType} • {venue.city}</p>
                        {venue.activeUserCount > 0 && (
                          <Badge 
                            variant="secondary" 
                            className="mt-2 text-xs bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                          >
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
        </div>
      )}
    </div>
  );
}
