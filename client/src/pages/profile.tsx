import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getCurrentUser, getVenue } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { MapPin } from "lucide-react";
import ProfileEditModal from "@/components/profile-edit-modal";
import { Skeleton } from "@/components/ui/skeleton";

export default function Profile() {
  const [_, setLocation] = useLocation();
  const [showEditModal, setShowEditModal] = useState(false);
  
  const { data: currentUser, isLoading: userLoading, refetch: refetchUser } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: getCurrentUser,
  });
  
  const { data: currentVenue, isLoading: venueLoading } = useQuery({
    queryKey: [`/api/venues/${currentUser?.venueId}`],
    queryFn: () => getVenue(currentUser!.venueId),
    enabled: !!currentUser?.venueId,
  });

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
      ) : !currentUser ? (
        <div className="text-center py-8">
          <p className="text-gray-600 mb-4">You need to check in to a venue first</p>
          <Button 
            onClick={() => setLocation('/venues')} 
            className="bg-primary hover:bg-primary/90 text-white font-medium py-2 px-4 rounded-lg"
          >
            Browse Venues
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center bg-primary-100 text-primary uppercase font-bold text-2xl">
              <span>{currentUser.displayName.charAt(0)}</span>
            </div>
            <div>
              <h3 className="text-xl font-bold">{currentUser.displayName}</h3>
              {currentUser.tag && (
                <div className="mt-1">
                  <span className={`text-xs px-2 py-1 rounded-full ${getTagStyle(currentUser.tag)}`}>
                    {currentUser.tag}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div>
            <h4 className="font-medium text-gray-700 mb-2">Your Status</h4>
            <p className="text-gray-600 italic">{currentUser.status}</p>
          </div>

          {venueLoading ? (
            <Skeleton className="h-6 w-full" />
          ) : currentVenue ? (
            <div>
              <h4 className="font-medium text-gray-700 mb-2">Currently At</h4>
              <div className="flex items-center">
                <MapPin className="text-primary h-4 w-4 mr-2" />
                <span>{currentVenue.name}</span>
              </div>
            </div>
          ) : null}

          <div className="pt-4 border-t border-gray-200">
            <Button 
              onClick={() => setShowEditModal(true)} 
              variant="outline"
              className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-2 px-4 rounded-lg"
            >
              <span className="mr-2">✏️</span> Edit Profile
            </Button>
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
