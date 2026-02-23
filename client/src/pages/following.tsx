import { useState, useMemo, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Users, MapPin, Building2, Dumbbell, GraduationCap, Calendar, Flame, UserPlus, Clock, UserMinus, Search, Check, X, ArrowRight, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useFeatureFlag } from "@/lib/featureFlags";
import { getFollowing, getFollowers, unfollowUser, getVenues } from "@/lib/api";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { FollowActionButton } from '@/components/FollowActionButton';
import { MiniProfileModal } from '@/components/MiniProfileModal';
import { ErrorBoundary } from "@/components/ErrorBoundary";
import type { User, Venue } from "@shared/schema";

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
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab && ['people', 'venues'].includes(tab)) {
        return tab as TabType;
      }
    }
    return 'people';
  });
  const [venueCategory, setVenueCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [modalContext, setModalContext] = useState<'followingTab' | 'inYourVue' | 'peopleHere' | 'search' | 'messages'>('followingTab');
  const followFixEnabled = useFeatureFlag('followFixV1');
  const followBubbleEnabled = useFeatureFlag('followBubbleV1');
  const [bubbleSubTab, setBubbleSubTab] = useState<'followers' | 'following'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const subtab = params.get('subtab');
      if (subtab && ['followers', 'following'].includes(subtab)) {
        return subtab as 'followers' | 'following';
      }
    }
    return 'followers';
  });
  const [seeAllOverlay, setSeeAllOverlay] = useState<'followers' | 'following' | null>(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const globalSearchEnabled = debouncedSearch.length >= 3;

  const { data: searchUsers = [], isLoading: searchUsersLoading } = useQuery<User[]>({
    queryKey: ['/api/search/users', debouncedSearch],
    queryFn: async () => {
      const res = await fetch(`/api/search/users?q=${encodeURIComponent(debouncedSearch)}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Search failed');
      return res.json();
    },
    enabled: globalSearchEnabled,
  });

  const { data: searchVenues = [], isLoading: searchVenuesLoading } = useQuery<Venue[]>({
    queryKey: ['/api/search/venues', debouncedSearch],
    queryFn: async () => {
      const res = await fetch(`/api/search/venues?q=${encodeURIComponent(debouncedSearch)}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Search failed');
      return res.json();
    },
    enabled: globalSearchEnabled,
  });

  const globalSearchLoading = searchUsersLoading || searchVenuesLoading;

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

  const { data: outgoingRequests = [], isLoading: outgoingLoading } = useQuery<any[]>({
    queryKey: ['/api/follow/requests/outgoing'],
    enabled: activeTab === 'people' && !!user?.id,
  });

  const { data: followRequests = [], isLoading: followRequestsLoading } = useQuery<any>({
    queryKey: ['/api/follow/requests'],
    enabled: activeTab === 'people' && !!user?.id,
    select: (data: any) => data?.requests || [],
  });

  const acceptRequestMutation = useMutation({
    mutationFn: (followId: number) => apiRequest('PATCH', `/api/follow/requests/${followId}`, { action: 'accept' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
    },
  });

  const declineRequestMutation = useMutation({
    mutationFn: (followId: number) => apiRequest('PATCH', `/api/follow/requests/${followId}`, { action: 'decline' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
    },
  });

  const { data: venues = [], isLoading: venuesLoading } = useQuery<Venue[]>({
    queryKey: ['/api/venues'],
    queryFn: getVenues,
    staleTime: 30_000,
  });

  const allVenues = venues;
  const allVenuesLoading = venuesLoading;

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

  const suggestedVenues = useMemo(() => {
    // Filter and sort venues for suggestions
    let suggestions = [...allVenues];
    
    // Sort by active users descending (most popular first)
    suggestions.sort((a, b) => (b.activeUsers ?? 0) - (a.activeUsers ?? 0));
    
    // Return top 5 venues
    return suggestions.slice(0, 5);
  }, [allVenues]);

  return (
    <div className="animate-fade-in" data-testid="following-page">
      <div className="mb-6">
        <h1 className="text-display mb-2">Following</h1>
        <p className="text-caption">People and venues you're connected with</p>
      </div>

      {/* Search Bar - Glass Pill Styling */}
      <div className="mb-6" data-testid="follow-search-surface">
        <div className="relative vv-glass vv-glass-v3 rounded-full overflow-hidden">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-cyan-400/70" />
          <Input
            type="text"
            placeholder="Search people & venues..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11 pr-4 py-3 bg-transparent border-none focus:ring-0 focus:border-none placeholder:text-muted-foreground text-foreground"
          />
        </div>
      </div>

      {/* Sub-tabs - Neon Bubble Styling */}
      <div className="flex gap-3 mb-6">
        <button
          data-testid="follow-tab-people"
          onClick={() => { setActiveTab('people'); setSearchQuery(''); }}
          className={`vv-btn-outline flex items-center gap-2 px-5 py-2.5 rounded-full font-medium text-sm transition-all duration-200 min-h-[44px] ${
            activeTab === 'people' 
              ? 'bg-cyan-500/10 border-cyan-400/50 text-cyan-400' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="h-4 w-4" />
          People
        </button>
        <button
          data-testid="follow-tab-venues"
          onClick={() => { setActiveTab('venues'); setSearchQuery(''); }}
          className={`vv-btn-outline flex items-center gap-2 px-5 py-2.5 rounded-full font-medium text-sm transition-all duration-200 min-h-[44px] ${
            activeTab === 'venues' 
              ? 'bg-cyan-500/10 border-cyan-400/50 text-cyan-400' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <MapPin className="h-4 w-4" />
          Venues
        </button>
      </div>

      {/* Global Search Results */}
      {globalSearchEnabled && (
        <div className="space-y-4 mb-6" data-testid="global-search-results">
          <div className="vv-trim-frame">
            <section className="vv-glass vv-glass-v3 vv-glass-card p-5" data-glass="true">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Search className="h-5 w-5 text-cyan-400" />
                  Directory
                </h3>
                {globalSearchLoading && <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />}
              </div>

              {globalSearchLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-14 rounded-xl" />
                  ))}
                </div>
              ) : (searchUsers.length === 0 && searchVenues.length === 0) ? (
                <div className="text-center py-6">
                  <Search className="h-10 w-10 mx-auto text-gray-500 mb-2" />
                  <p className="text-caption">No results for "{debouncedSearch}"</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {searchUsers.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">People</p>
                      <div className="space-y-2">
                        {searchUsers.slice(0, 10).map((person: User) => (
                          <button
                            key={person.id}
                            onClick={() => setLocation(`/u/${person.id}`)}
                            className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 dark:bg-white/5 border border-white/10 hover:bg-white/10 transition-all text-left min-h-[44px]"
                          >
                            <div className="w-10 h-10 rounded-full overflow-hidden bg-muted flex-shrink-0">
                              {person.profilePictureUrl ? (
                                <img src={person.profilePictureUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <span className="text-sm font-bold text-muted-foreground">
                                    {(person.username || '?').charAt(0).toUpperCase()}
                                  </span>
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate text-foreground">
                                {person.displayName || person.username}
                              </p>
                              {person.username && person.displayName && (
                                <p className="text-xs text-muted-foreground truncate">@{person.username}</p>
                              )}
                            </div>
                            {person.city && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1 flex-shrink-0">
                                <MapPin className="h-3 w-3" />
                                {person.city}
                              </p>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchVenues.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Venues</p>
                      <div className="space-y-2">
                        {searchVenues.slice(0, 10).map((venue: Venue) => (
                          <button
                            key={venue.id}
                            onClick={() => setLocation(`/venue/${venue.id}`)}
                            className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 dark:bg-white/5 border border-white/10 hover:bg-white/10 transition-all text-left min-h-[44px]"
                          >
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-muted flex-shrink-0 border border-border">
                              {(venue as any).venueImageUrl || venue.imageUrl ? (
                                <img src={(venue as any).venueImageUrl || venue.imageUrl || ''} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-cyan-500/10 to-blue-500/10">
                                  <MapPin className="h-4 w-4 text-cyan-400/50" />
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate text-foreground">{venue.name}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {(venue as any).venueType} {venue.city ? `· ${venue.city}` : ''}
                              </p>
                            </div>
                            <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* People Tab Content */}
      {activeTab === 'people' && (
        <div className="space-y-6" data-testid="following-list">
          {/* Follow Requests Section */}
          {followRequests.length > 0 && (
            <div className="vv-trim-frame">
              <section
                className="vv-glass vv-glass-v3 vv-glass-card p-5"
                data-testid="follow-requests-panel"
                data-glass="true"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-title flex items-center gap-2">
                    <UserPlus className="h-5 w-5 text-green-400" />
                    Follow Requests
                    <Badge variant="secondary" className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">
                      {followRequests.length}
                    </Badge>
                  </h3>
                </div>
                {followRequestsLoading ? (
                  <div className="space-y-3">
                    {[...Array(2)].map((_, i) => (
                      <Skeleton key={i} className="h-16 rounded-xl" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {followRequests.map((req: any) => {
                      const reqUser = req.user || {};
                      return (
                        <div
                          key={req.id}
                          className="flex items-center gap-3 p-3 rounded-xl bg-white/5 dark:bg-white/5 border border-white/10"
                        >
                          <div className="w-12 h-12 rounded-full overflow-hidden bg-muted flex-shrink-0">
                            {reqUser.profilePictureUrl ? (
                              <img src={reqUser.profilePictureUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <span className="text-lg font-bold text-muted-foreground">
                                  {(reqUser.username || reqUser.displayName || '?').charAt(0).toUpperCase()}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate text-foreground">
                              {reqUser.displayName || reqUser.username || 'User'}
                            </p>
                            {reqUser.username && reqUser.displayName && (
                              <p className="text-xs text-muted-foreground truncate">@{reqUser.username}</p>
                            )}
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 px-3 bg-green-500/10 border-green-400/30 text-green-400 hover:bg-green-500/20"
                              disabled={acceptRequestMutation.isPending || declineRequestMutation.isPending}
                              onClick={() => acceptRequestMutation.mutate(req.id)}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 px-3 bg-red-500/10 border-red-400/30 text-red-400 hover:bg-red-500/20"
                              disabled={acceptRequestMutation.isPending || declineRequestMutation.isPending}
                              onClick={() => declineRequestMutation.mutate(req.id)}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Decline
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {followBubbleEnabled ? (
            /* Unified Followers/Following Bubble Card */
            <div className="vv-trim-frame">
              <section
                className="vv-glass vv-glass-v3 vv-glass-card p-5"
                data-testid="follow-bubble-unified-card"
                data-glass="true"
              >
                <div className="flex gap-3 mb-4">
                  <button
                    onClick={() => setBubbleSubTab('followers')}
                    className={`vv-btn-outline flex items-center gap-2 px-5 py-2 rounded-full font-medium text-sm transition-all duration-200 min-h-[40px] ${
                      bubbleSubTab === 'followers'
                        ? 'bg-cyan-500/10 border-cyan-400/50 text-cyan-400'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <UserPlus className="h-4 w-4" />
                    Followers
                    <span className={bubbleSubTab === 'followers' ? 'text-cyan-400' : 'text-muted-foreground'}>{filteredFollowers.length}</span>
                  </button>
                  <button
                    onClick={() => setBubbleSubTab('following')}
                    className={`vv-btn-outline flex items-center gap-2 px-5 py-2 rounded-full font-medium text-sm transition-all duration-200 min-h-[40px] ${
                      bubbleSubTab === 'following'
                        ? 'bg-cyan-500/10 border-cyan-400/50 text-cyan-400'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                    Following
                    <span className={bubbleSubTab === 'following' ? 'text-cyan-400' : 'text-muted-foreground'}>{filteredFollowing.length}</span>
                  </button>
                </div>

                {bubbleSubTab === 'followers' && (
                  <>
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
                      <>
                        <div className="flex flex-wrap gap-1">
                          {filteredFollowers.slice(0, 12).map((person: User) => (
                            <div
                              key={person.id}
                              data-testid="mini-profile-view-profile-btn"
                              role="button"
                              tabIndex={0}
                              onClick={() => { setSelectedUserId(person.id); setModalContext('followingTab'); }}
                              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { setSelectedUserId(person.id); setModalContext('followingTab'); } }}
                              className="flex flex-col items-center gap-1 w-[72px] transition-all duration-200 hover:scale-105 cursor-pointer"
                            >
                              <div className="vv-rgb-rim rounded-full p-[2px]">
                                <div className="w-16 h-16 rounded-full overflow-hidden bg-muted">
                                  {person.profilePictureUrl ? (
                                    <img src={person.profilePictureUrl} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center">
                                      <span className="text-lg font-bold text-muted-foreground">{person.username?.charAt(0).toUpperCase()}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              <p className="text-xs font-medium truncate w-full text-center text-foreground">{person.username}</p>
                              {followFixEnabled && followingList.some(f => f.id === person.id) && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-400/30">Mutual</span>
                              )}
                              {!followingList.some(f => f.id === person.id) && (
                                <div className="mt-0.5" onClick={(e) => e.stopPropagation()}>
                                  <FollowActionButton targetUserId={person.id} size="sm" compact />
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                        {filteredFollowers.length > 12 && (
                          <button
                            onClick={() => setSeeAllOverlay('followers')}
                            className="mt-4 w-full flex items-center justify-center gap-2 text-sm font-medium text-cyan-400 hover:text-cyan-300 transition-colors py-2"
                          >
                            See All <ArrowRight className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </>
                )}

                {bubbleSubTab === 'following' && (
                  <>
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
                      <>
                        <div className="flex flex-wrap gap-1">
                          {filteredFollowing.slice(0, 12).map((person: User) => (
                            <div
                              key={person.id}
                              className="relative group flex flex-col items-center gap-1 w-[72px] transition-all duration-200 hover:scale-105"
                            >
                              <button
                                data-testid="mini-profile-view-profile-btn"
                                onClick={() => { setSelectedUserId(person.id); setModalContext('followingTab'); }}
                                className="flex flex-col items-center gap-1"
                              >
                                <div className="vv-rgb-rim rounded-full p-[2px]">
                                  <div className="w-16 h-16 rounded-full overflow-hidden bg-muted">
                                    {person.profilePictureUrl ? (
                                      <img src={person.profilePictureUrl} alt="" className="w-full h-full object-cover" />
                                    ) : (
                                      <div className="w-full h-full flex items-center justify-center">
                                        <span className="text-lg font-bold text-muted-foreground">{person.username?.charAt(0).toUpperCase()}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <p className="text-xs font-medium truncate w-full text-center text-foreground">{person.username}</p>
                                {followFixEnabled && followersList.some(f => f.id === person.id) && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-400/30">Mutual</span>
                                )}
                              </button>
                              <div className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                <FollowActionButton targetUserId={person.id} size="sm" compact variant="ghost" />
                              </div>
                            </div>
                          ))}
                        </div>
                        {filteredFollowing.length > 12 && (
                          <button
                            onClick={() => setSeeAllOverlay('following')}
                            className="mt-4 w-full flex items-center justify-center gap-2 text-sm font-medium text-cyan-400 hover:text-cyan-300 transition-colors py-2"
                          >
                            See All <ArrowRight className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </>
                )}
              </section>
            </div>
          ) : (
            <>
              {/* Followers Section (Legacy) */}
              <div className="vv-trim-frame">
                <section 
                  className="vv-glass vv-glass-v3 vv-glass-card p-5"
                  data-testid="followers-panel-surface"
                  data-glass="true"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-title flex items-center gap-2">
                      <UserPlus className="h-5 w-5 text-cyan-400" />
                      Followers <span className="text-cyan-400">{filteredFollowers.length}</span>
                    </h3>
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
                    <div className="flex flex-wrap gap-1">
                      {filteredFollowers.slice(0, 14).map((person: User) => (
                        <div
                          key={person.id}
                          data-testid="mini-profile-view-profile-btn"
                          role="button"
                          tabIndex={0}
                          onClick={() => { setSelectedUserId(person.id); setModalContext('followingTab'); }}
                          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { setSelectedUserId(person.id); setModalContext('followingTab'); } }}
                          className="flex flex-col items-center gap-1 w-[72px] transition-all duration-200 hover:scale-105 cursor-pointer"
                        >
                          <div className="vv-rgb-rim rounded-full p-[2px]">
                            <div className="w-16 h-16 rounded-full overflow-hidden bg-muted">
                              {person.profilePictureUrl ? (
                                <img src={person.profilePictureUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <span className="text-lg font-bold text-muted-foreground">{person.username?.charAt(0).toUpperCase()}</span>
                                </div>
                              )}
                            </div>
                          </div>
                          <p className="text-xs font-medium truncate w-full text-center text-foreground">{person.username}</p>
                          {followFixEnabled && followingList.some(f => f.id === person.id) && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-400/30">Mutual</span>
                          )}
                          {!followingList.some(f => f.id === person.id) && (
                            <div className="mt-0.5" onClick={(e) => e.stopPropagation()}>
                              <FollowActionButton targetUserId={person.id} size="sm" compact />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Following Section (Legacy) */}
              <div className="vv-trim-frame">
                <section 
                  className="vv-glass vv-glass-v3 vv-glass-card p-5"
                  data-testid="following-panel-surface"
                  data-glass="true"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-title flex items-center gap-2">
                      <Users className="h-5 w-5 text-blue-400" />
                      Following <span className="text-blue-400">{filteredFollowing.length}</span>
                    </h3>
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
                    <div className="flex flex-wrap gap-1">
                      {filteredFollowing.map((person: User) => (
                        <div
                          key={person.id}
                          className="relative group flex flex-col items-center gap-1 w-[72px] transition-all duration-200 hover:scale-105"
                        >
                          <button
                            data-testid="mini-profile-view-profile-btn"
                            onClick={() => { setSelectedUserId(person.id); setModalContext('followingTab'); }}
                            className="flex flex-col items-center gap-1"
                          >
                            <div className="vv-rgb-rim rounded-full p-[2px]">
                              <div className="w-16 h-16 rounded-full overflow-hidden bg-muted">
                                {person.profilePictureUrl ? (
                                  <img src={person.profilePictureUrl} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center">
                                    <span className="text-lg font-bold text-muted-foreground">{person.username?.charAt(0).toUpperCase()}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                            <p className="text-xs font-medium truncate w-full text-center text-foreground">{person.username}</p>
                            {followFixEnabled && followersList.some(f => f.id === person.id) && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-400/30">Mutual</span>
                            )}
                          </button>
                          <div className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                            <FollowActionButton targetUserId={person.id} size="sm" compact variant="ghost" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          <div className="vv-trim-frame">
            <section className="vv-glass vv-glass-v3 vv-glass-card p-5" data-testid="outgoing-requests-panel" data-glass="true">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Clock className="h-5 w-5 text-amber-400" />
                  Sent Requests <span className="text-amber-400">{outgoingRequests.length}</span>
                </h3>
              </div>
              {outgoingLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : outgoingRequests.length === 0 ? (
                <p className="text-caption text-center py-4">No pending follow requests</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {outgoingRequests.map((req: any) => (
                    <button key={req.id} className="flex flex-col items-center gap-1 w-[72px]" onClick={() => { setSelectedUserId(req.targetUserId || req.followingId); setModalContext('followingTab'); }}>
                      <div className="w-16 h-16 rounded-full overflow-hidden bg-muted border-2 border-amber-400/30">
                        {req.profilePictureUrl ? (
                          <img src={req.profilePictureUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <span className="text-lg font-bold text-muted-foreground">{(req.username || '?').charAt(0).toUpperCase()}</span>
                          </div>
                        )}
                      </div>
                      <p className="text-xs font-medium truncate w-full text-center text-foreground">{req.username || 'User'}</p>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-400/30">Pending</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          <div className="vv-trim-frame">
            <section 
              className="vv-glass vv-glass-v3 vv-glass-card p-5"
              data-testid="recentlymet-panel-surface"
              data-glass="true"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Clock className="h-5 w-5 text-purple-400" />
                  Recently Met
                </h3>
                <button 
                  onClick={() => setLocation('/recently-met')}
                  className="text-sm text-cyan-400 hover:text-cyan-400 transition-colors"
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
                        className="vv-glass vv-glass-v3 vv-glass-card p-3 text-left transition-all duration-200 hover:scale-[1.02] min-h-[44px] rounded-2xl"
                        data-glass="true"
                      >
                        <div className="flex items-start gap-2">
                          <div 
                            className="w-14 h-14 flex-shrink-0 rounded-full flex items-center justify-center overflow-hidden bg-muted border-2 border-border"
                          >
                            {user.profilePictureUrl ? (
                              <img src={user.profilePictureUrl} alt="" className="w-full h-full rounded-full object-cover" />
                            ) : (
                              <span className="text-lg font-bold text-muted-foreground">{(user.username || 'U')?.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0 pt-1">
                            <p className="text-sm font-medium truncate text-foreground">{displayName}</p>
                            {user.displayName && user.username && (
                              <p className="text-xs text-muted-foreground truncate">@{user.username}</p>
                            )}
                            {user.city && (
                              <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                                <MapPin className="h-3 w-3" />
                                {user.city}
                              </p>
                            )}
                          </div>
                        </div>
                        {person.venue?.name && (
                          <div className="mt-2 pt-2 border-t border-border">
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
              className="vv-glass vv-glass-v3 vv-glass-card p-5"
              data-glass="true"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Flame className="h-5 w-5 text-orange-400" />
                  Suggested for You
                </h3>
              </div>
              <p className="text-caption text-sm text-muted-foreground">Based on your city and venues you visit</p>
              
              {allVenuesLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  {[...Array(4)].map((_, i) => (
                    <Skeleton key={i} className="h-32 rounded-2xl" />
                  ))}
                </div>
              ) : suggestedVenues.length === 0 ? (
                <div className="text-center py-8">
                  <MapPin className="h-12 w-12 mx-auto text-gray-500 mb-3" />
                  <p className="text-caption">No venues found yet</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  {suggestedVenues.map((venue) => (
                    <button
                      key={venue.id}
                      onClick={() => setLocation(`/venue/${venue.id}`)}
                      className="vv-glass vv-glass-v3 vv-glass-card p-4 text-left transition-all duration-200 hover:scale-[1.01] flex gap-4 min-h-[44px] rounded-2xl"
                      data-glass="true"
                    >
                      <div 
                        className="w-16 h-16 rounded-xl flex-shrink-0 overflow-hidden bg-muted border border-border"
                      >
                        {venue.imageUrl ? (
                          <img src={venue.imageUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-cyan-500/10 to-blue-500/10">
                            <MapPin className="h-6 w-6 text-cyan-400/50" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate text-foreground">{venue.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{venue.venueType} · {venue.city}</p>
                        {(venue.activeUsers ?? 0) > 0 && (
                          <Badge 
                            variant="secondary" 
                            className="mt-2 text-xs bg-cyan-500/10 text-cyan-400 border-cyan-500/20"
                          >
                            <Users className="h-3 w-3 mr-1" />
                            {venue.activeUsers} here
                          </Badge>
                        )}
                        {venue.isTrending && (
                          <Badge 
                            variant="secondary" 
                            className="mt-2 text-xs bg-orange-500/10 text-orange-400 border-orange-500/20 ml-2"
                          >
                            <Flame className="h-3 w-3 mr-1" />
                            Trending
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
                  className={`vv-btn-outline flex items-center gap-2 px-4 py-2 rounded-full font-medium text-sm transition-all duration-200 whitespace-nowrap min-h-[44px] ${
                    venueCategory === cat.id 
                      ? 'bg-cyan-500/10 border-cyan-400/50 text-cyan-400' 
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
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
              className="vv-glass vv-glass-v3 vv-glass-card p-5"
              data-glass="true"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-cyan-400" />
                  Followed Venues
                </h3>
                <Badge variant="secondary" className="bg-cyan-500/10 text-cyan-400 border-cyan-500/20">Coming soon</Badge>
              </div>
              <p className="text-caption text-sm text-muted-foreground">Follow venues to get updates on events and activity</p>
            </section>
          </div>

          {/* Hot Near You Section */}
          <div className="vv-trim-frame">
            <section 
              className="vv-glass vv-glass-v3 vv-glass-card p-5"
              data-glass="true"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-title flex items-center gap-2">
                  <Flame className="h-5 w-5 text-orange-400" />
                  Hot Near You
                </h3>
                <button 
                  onClick={() => setLocation('/venues')}
                  className="text-sm text-cyan-400 hover:text-cyan-400 transition-colors"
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
                      className="vv-glass vv-glass-v3 vv-glass-card p-4 text-left transition-all duration-200 hover:scale-[1.01] flex gap-4 min-h-[44px] rounded-2xl"
                      data-glass="true"
                    >
                      <div 
                        className="w-16 h-16 rounded-xl flex-shrink-0 overflow-hidden bg-muted border border-border"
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
                        <p className="font-medium truncate text-foreground">{venue.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{venue.venueType} · {venue.city}</p>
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
      {seeAllOverlay && createPortal(
        <div
          className="fixed inset-0 z-[9980] flex flex-col"
          data-testid="see-all-overlay"
        >
          <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setSeeAllOverlay(null)} />
          <div className="relative z-[1] flex flex-col h-full">
            <div className="flex items-center justify-between p-4 border-b border-white/10">
              <h2 className="text-lg font-bold text-foreground">
                {seeAllOverlay === 'followers' ? `Followers (${filteredFollowers.length})` : `Following (${filteredFollowing.length})`}
              </h2>
              <button
                onClick={() => setSeeAllOverlay(null)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                aria-label="Close"
              >
                <X className="h-5 w-5 text-foreground" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4" style={{ overscrollBehavior: 'contain' }}>
              <div className="flex flex-wrap gap-2 justify-center">
                {(seeAllOverlay === 'followers' ? filteredFollowers : filteredFollowing).map((person: User) => (
                  <div
                    key={person.id}
                    className={`flex flex-col items-center gap-1 w-[72px] transition-all duration-200 hover:scale-105 ${seeAllOverlay === 'followers' ? 'cursor-pointer' : 'relative group'}`}
                  >
                    <button
                      data-testid="mini-profile-view-profile-btn"
                      onClick={() => { setSelectedUserId(person.id); setModalContext('followingTab'); }}
                      className="flex flex-col items-center gap-1"
                    >
                      <div className="vv-rgb-rim rounded-full p-[2px]">
                        <div className="w-16 h-16 rounded-full overflow-hidden bg-muted">
                          {person.profilePictureUrl ? (
                            <img src={person.profilePictureUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <span className="text-lg font-bold text-muted-foreground">{person.username?.charAt(0).toUpperCase()}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <p className="text-xs font-medium truncate w-full text-center text-foreground">{person.username}</p>
                      {followFixEnabled && seeAllOverlay === 'followers' && followingList.some(f => f.id === person.id) && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-400/30">Mutual</span>
                      )}
                      {followFixEnabled && seeAllOverlay === 'following' && followersList.some(f => f.id === person.id) && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-400/30">Mutual</span>
                      )}
                    </button>
                    {seeAllOverlay === 'followers' && !followingList.some(f => f.id === person.id) && (
                      <div className="mt-0.5" onClick={(e) => e.stopPropagation()}>
                        <FollowActionButton targetUserId={person.id} size="sm" compact />
                      </div>
                    )}
                    {seeAllOverlay === 'following' && (
                      <div className="absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                        <FollowActionButton targetUserId={person.id} size="sm" compact variant="ghost" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
      {selectedUserId && (
        <ErrorBoundary>
          <MiniProfileModal
            userId={selectedUserId}
            context={modalContext}
            onClose={() => setSelectedUserId(null)}
          />
        </ErrorBoundary>
      )}
    </div>
  );
}
