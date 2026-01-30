import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getCurrentUser, getVenue, toggleDatingMode } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MapPin, Heart } from "lucide-react";
import ProfileEditModal from "@/components/profile-edit-modal";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

export default function Profile() {
  const [_, setLocation] = useLocation();
  const [showEditModal, setShowEditModal] = useState(false);
  const { user } = useAuth();
  const { toast } = useToast();
  
  const { data: currentUser, isLoading: userLoading, refetch: refetchUser } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: getCurrentUser,
  });
  
  const { data: currentVenue, isLoading: venueLoading } = useQuery({
    queryKey: [`/api/venues/${currentUser?.venueId}`],
    queryFn: () => getVenue(currentUser!.venueId),
    enabled: !!currentUser?.venueId,
  });

  const { data: authData } = useQuery<{ success: boolean; user: { id: number; username: string; datingMode: boolean } }>({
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

  const getTagStyle = (tag: string | null) => {
    if (!tag) return '';
    
    const styles: Record<string, string> = {
      'Networking': 'bg-blue-100 text-blue-800',
      'Single': 'bg-pink-100 text-pink-800',
      'New in Town': 'bg-purple-100 text-purple-800',
      'Local': 'bg-green-100 text-green-800',
      'Tourist': 'bg-amber-100 text-amber-800'
    };
    
    return styles[tag] || 'bg-gray-100 text-gray-800';
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    refetchUser();
  };

  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h2 className="text-2xl font-bold mb-6">Your Profile</h2>

      {userLoading ? (
        <div className="space-y-6">
          <div className="flex items-center space-x-4">
            <Skeleton className="w-16 h-16 rounded-full" />
            <div>
              <Skeleton className="h-6 w-32 mb-1" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
          <Skeleton className="h-20 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center bg-primary-100 text-primary uppercase font-bold text-2xl">
              <span>{(currentUser?.displayName || authData?.user?.username || 'U').charAt(0)}</span>
            </div>
            <div>
              <h3 className="text-xl font-bold">{currentUser?.displayName || authData?.user?.username || 'User'}</h3>
              {currentUser?.tag && (
                <div className="mt-1">
                  <span className={`text-xs px-2 py-1 rounded-full ${getTagStyle(currentUser.tag)}`}>
                    {currentUser.tag}
                  </span>
                </div>
              )}
              {!currentUser && (
                <p className="text-sm text-gray-500 mt-1">Not checked in</p>
              )}
            </div>
          </div>

          {currentUser && (
            <div>
              <h4 className="font-medium text-gray-700 mb-2">Your Status</h4>
              <p className="text-gray-600 italic">{currentUser.status}</p>
            </div>
          )}

          {currentUser && (venueLoading ? (
            <Skeleton className="h-6 w-full" />
          ) : currentVenue ? (
            <div>
              <h4 className="font-medium text-gray-700 mb-2">Currently At</h4>
              <div className="flex items-center">
                <MapPin className="text-primary h-4 w-4 mr-2" />
                <span>{currentVenue.name}</span>
              </div>
            </div>
          ) : null)}

          {!currentUser && (
            <div className="bg-gray-50 rounded-lg p-4">
              <p className="text-gray-600 mb-3">Check in to a venue to set your status and connect with others!</p>
              <Button 
                onClick={() => setLocation('/venues')} 
                className="bg-primary hover:bg-primary/90 text-white font-medium py-2 px-4 rounded-lg"
              >
                Browse Venues
              </Button>
            </div>
          )}

          <div className="pt-4 border-t border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <Heart className={`h-5 w-5 ${isDatingMode ? 'text-pink-500' : 'text-gray-400'}`} />
                <Label htmlFor="dating-mode" className="font-medium">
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
            <p className="text-sm text-gray-500 mb-4">
              {isDatingMode 
                ? "You're visible to other singles. Look for the ❤️ button on profiles!" 
                : "Enable to see and be seen by other users in dating mode"}
            </p>
            
            {currentUser && (
              <Button 
                onClick={() => setShowEditModal(true)} 
                variant="outline"
                className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-2 px-4 rounded-lg"
              >
                <span className="mr-2">✏️</span> Edit Profile
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {currentUser && (
        <ProfileEditModal
          show={showEditModal}
          onClose={() => setShowEditModal(false)}
          currentUser={currentUser}
          onSuccess={handleEditSuccess}
        />
      )}
    </div>
  );
}
