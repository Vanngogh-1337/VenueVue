import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getCurrentUser, getVenue, toggleDatingMode } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MapPin, Heart, Briefcase, Building, User, Camera } from "lucide-react";
import ProfileEditModal from "@/components/profile-edit-modal";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import type { User as UserType } from "@shared/schema";

export default function Profile() {
  const [_, setLocation] = useLocation();
  const [showEditModal, setShowEditModal] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  
  const { data: currentCheckIn, isLoading: checkInLoading } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: getCurrentUser,
  });
  
  const { data: currentVenue, isLoading: venueLoading } = useQuery({
    queryKey: [`/api/venues/${currentCheckIn?.venueId}`],
    queryFn: () => getVenue(currentCheckIn!.venueId),
    enabled: !!currentCheckIn?.venueId,
  });

  const { data: authData, isLoading: userLoading, refetch: refetchUser } = useQuery<{ success: boolean; user: UserType }>({
    queryKey: ['/api/auth/user'],
  });

  const datingModeMutation = useMutation({
    mutationFn: toggleDatingMode,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({
        title: data.user?.datingMode ? "Dating Mode Enabled" : "Dating Mode Disabled",
        description: data.user?.datingMode 
          ? "You can now see and be seen by other users in dating mode" 
          : "Dating mode has been turned off",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to toggle dating mode",
        variant: "destructive",
      });
    },
  });

  const isDatingMode = authData?.user?.datingMode ?? false;
  const userProfile = authData?.user;

  const getTagStyle = (tag: string) => {
    const styles: Record<string, string> = {
      'Networking': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      'Single': 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
      'New in Town': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
      'Local': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      'Tourist': 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
      'Dating': 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
      'Partying': 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
      'Exploring': 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200',
      'Studying': 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
    };
    return styles[tag] || 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
  };

  const getInterestStyle = (interest: string) => {
    const styles: Record<string, string> = {
      'music': 'bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-200',
      'fitness': 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
      'tech': 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200',
      'art': 'bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200',
      'travel': 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
      'nightlife': 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900 dark:text-fuchsia-200',
      'food': 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
    };
    return styles[interest.toLowerCase()] || 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    refetchUser();
    queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
  };

  if (userLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
        <div className="space-y-6">
          <Skeleton className="w-24 h-24 rounded-full mx-auto" />
          <Skeleton className="h-6 w-32 mx-auto" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6">
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Your Profile</h2>

      <div className="space-y-6">
        {/* Profile Header */}
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-4">
            {userProfile?.profilePictureUrl ? (
              <img
                src={userProfile.profilePictureUrl}
                alt={userProfile.username}
                className="w-24 h-24 rounded-full object-cover border-4 border-primary/20"
              />
            ) : (
              <div className="w-24 h-24 bg-primary-100 dark:bg-gray-700 rounded-full flex items-center justify-center border-4 border-primary/20">
                <span className="text-primary uppercase font-bold text-3xl">
                  {(userProfile?.username || 'U').charAt(0)}
                </span>
              </div>
            )}
            {currentCheckIn && (
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-green-500 rounded-full border-2 border-white dark:border-gray-800" title="Checked in" />
            )}
          </div>
          
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">
            {userProfile?.username || 'User'}
            {userProfile?.age && <span className="font-normal text-gray-600 dark:text-gray-400">, {userProfile.age}</span>}
          </h3>
          
          {userProfile?.city && (
            <div className="flex items-center text-gray-500 dark:text-gray-400 mt-1">
              <MapPin className="h-4 w-4 mr-1" />
              <span>{userProfile.city}</span>
            </div>
          )}
          
          {currentCheckIn ? (
            <Badge variant="secondary" className="mt-2 bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
              Checked in{currentVenue ? ` at ${currentVenue.name}` : ''}
            </Badge>
          ) : (
            <Badge variant="outline" className="mt-2">
              Not checked in
            </Badge>
          )}
        </div>

        {/* About Section */}
        {userProfile?.bio && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
              <User className="h-4 w-4 mr-2" />
              About Me
            </h4>
            <p className="text-gray-600 dark:text-gray-400">{userProfile.bio}</p>
          </div>
        )}

        {/* What I'm Here For */}
        {userProfile?.lookingFor && userProfile.lookingFor.length > 0 && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2">What I'm here for</h4>
            <div className="flex flex-wrap gap-2">
              {userProfile.lookingFor.map((item) => (
                <Badge key={item} className={getTagStyle(item)}>
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Interests */}
        {userProfile?.interests && userProfile.interests.length > 0 && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2">Interests</h4>
            <div className="flex flex-wrap gap-2">
              {userProfile.interests.map((interest) => (
                <Badge key={interest} className={getInterestStyle(interest)}>
                  {interest.charAt(0).toUpperCase() + interest.slice(1)}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Occupation */}
        {(userProfile?.occupation || userProfile?.company) && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
              <Briefcase className="h-4 w-4 mr-2" />
              Work
            </h4>
            <div className="flex items-center text-gray-600 dark:text-gray-400">
              {userProfile.occupation && <span>{userProfile.occupation}</span>}
              {userProfile.occupation && userProfile.company && <span className="mx-2">at</span>}
              {userProfile.company && (
                <span className="flex items-center">
                  <Building className="h-4 w-4 mr-1" />
                  {userProfile.company}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Photo Gallery */}
        {userProfile?.photoGallery && userProfile.photoGallery.length > 0 && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
              <Camera className="h-4 w-4 mr-2" />
              Photos
            </h4>
            <div className="grid grid-cols-3 gap-2 overflow-x-auto">
              {userProfile.photoGallery.map((photo, index) => (
                <div key={index} className="aspect-square rounded-lg overflow-hidden">
                  <img
                    src={photo}
                    alt={`Photo ${index + 1}`}
                    className="w-full h-full object-cover hover:scale-105 transition-transform cursor-pointer"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Check-in Status */}
        {currentCheckIn && (
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h4 className="font-medium text-gray-700 dark:text-gray-300 mb-2">Your Status</h4>
            <p className="text-gray-600 dark:text-gray-400 italic">{currentCheckIn.status}</p>
            {currentCheckIn.tag && (
              <Badge className={`mt-2 ${getTagStyle(currentCheckIn.tag)}`}>
                {currentCheckIn.tag}
              </Badge>
            )}
          </div>
        )}

        {!currentCheckIn && !userProfile?.bio && !userProfile?.lookingFor?.length && (
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
            <p className="text-gray-600 dark:text-gray-300 mb-3">
              Complete your profile to connect with others!
            </p>
            <Button 
              onClick={() => setShowEditModal(true)} 
              className="bg-primary hover:bg-primary/90 text-white font-medium py-2 px-4 rounded-lg"
            >
              Customize Profile
            </Button>
          </div>
        )}

        {/* Dating Mode Toggle */}
        <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-2">
              <Heart className={`h-5 w-5 ${isDatingMode ? 'text-pink-500' : 'text-gray-400'}`} />
              <Label htmlFor="dating-mode" className="font-medium text-gray-900 dark:text-white">
                Dating Mode
              </Label>
            </div>
            <Switch
              id="dating-mode"
              checked={isDatingMode}
              onCheckedChange={() => datingModeMutation.mutate()}
              disabled={datingModeMutation.isPending}
            />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            {isDatingMode 
              ? "You're visible to other singles. Look for the ❤️ button on profiles!" 
              : "Enable to see and be seen by other users in dating mode"}
          </p>
          
          <div className="flex gap-2">
            <Button 
              onClick={() => setShowEditModal(true)} 
              variant="outline"
              className="flex-1"
            >
              <span className="mr-2">✏️</span> Customize Profile
            </Button>
            
            {!currentCheckIn && (
              <Button 
                onClick={() => setLocation('/venues')} 
                className="flex-1 bg-primary hover:bg-primary/90 text-white"
              >
                Browse Venues
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <ProfileEditModal
        show={showEditModal}
        onClose={() => setShowEditModal(false)}
        currentUser={userProfile || null}
        currentCheckIn={currentCheckIn}
        onSuccess={handleEditSuccess}
      />
    </div>
  );
}
