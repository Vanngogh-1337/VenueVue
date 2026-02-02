import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Users, MapPin, Building2, Dumbbell, GraduationCap, Calendar, Flame, UserPlus, Clock, UserMinus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
    },
  });

  const { data: venues = [], isLoading: venuesLoading } = useQuery<any[]>({
    queryKey: ['/api/venues'],
    enabled: activeTab === 'venues',
  });

  const filteredVenues = venueCategory === 'all' 
    ? venues 
    : venues.filter((v: any) => v.venueType === venueCategory);

  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <h1 className="text-display mb-2">Following</h1>
        <p className="text-caption">People and venues you're connected with</p>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setActiveTab('people')}
          className={`ps5-chip ${activeTab === 'people' ? 'active' : ''}`}
        >
          <Users className="h-4 w-4" />
          People
        </button>
        <button
          onClick={() => setActiveTab('venues')}
          className={`ps5-chip ${activeTab === 'venues' ? 'active' : ''}`}
        >
          <MapPin className="h-4 w-4" />
          Venues
        </button>
      </div>

      {/* People Tab Content */}
      {activeTab === 'people' && (
        <div className="space-y-6">
          {/* Followers Section */}
          <section className="ps5-card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-title flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-cyan-400" />
                Followers
              </h3>
              <Badge variant="secondary">{followersList.length}</Badge>
            </div>
            
            {followersLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
              </div>
            ) : followersList.length === 0 ? (
              <div className="text-center py-8">
                <Users className="h-12 w-12 mx-auto text-gray-500 mb-3" />
                <p className="text-caption">No followers yet</p>
                <p className="text-xs text-gray-500 mt-1">Check into venues to meet people</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {followersList.slice(0, 8).map((person: User) => (
                  <button
                    key={person.id}
                    onClick={() => setLocation(`/user/${person.id}`)}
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
                {recentlyMet.slice(0, 8).map((person: any) => (
                  <button
                    key={person.id}
                    onClick={() => setLocation(`/user/${person.id}`)}
                    className="ps5-card p-3 text-center hover:scale-[1.02] transition-transform"
                  >
                    <div className="w-12 h-12 mx-auto rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center mb-2">
                      {person.profilePictureUrl ? (
                        <img src={person.profilePictureUrl} alt="" className="w-full h-full rounded-full object-cover" />
                      ) : (
                        <span className="text-lg font-bold text-white/80">{person.username?.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <p className="text-sm font-medium truncate">{person.username}</p>
                    <p className="text-xs text-gray-500 truncate">{person.venueName}</p>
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
              <Badge variant="secondary">{followingList.length}</Badge>
            </div>
            
            {followingLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl" />
                ))}
              </div>
            ) : followingList.length === 0 ? (
              <div className="text-center py-8">
                <UserPlus className="h-12 w-12 mx-auto text-gray-500 mb-3" />
                <p className="text-caption">Not following anyone yet</p>
                <p className="text-xs text-gray-500 mt-1">Follow people you meet at venues</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {followingList.map((person: User) => (
                  <div
                    key={person.id}
                    className="ps5-card p-3 text-center hover:scale-[1.02] transition-transform relative group"
                  >
                    <button
                      onClick={() => setLocation(`/user/${person.id}`)}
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
                      onClick={() => unfollowMutation.mutate(person.id)}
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
        <div className="space-y-6">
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
                <p className="text-caption">No venues found</p>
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
