import { useQuery } from "@tanstack/react-query";
import { getUserById } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Briefcase, Building2, Calendar } from "lucide-react";
import type { User } from "@shared/schema";

interface UserProfileModalProps {
  userId: number | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function UserProfileModal({ userId, isOpen, onClose }: UserProfileModalProps) {
  const { data: user, isLoading } = useQuery<Omit<User, 'password'>>({
    queryKey: ['/api/user', userId],
    queryFn: () => getUserById(userId!),
    enabled: !!userId && isOpen,
  });

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        {isLoading ? (
          <div className="space-y-4">
            <div className="flex items-center space-x-4">
              <Skeleton className="w-20 h-20 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : user ? (
          <div className="space-y-5">
            <DialogHeader>
              <div className="flex items-start space-x-4">
                <div className="w-20 h-20 rounded-full flex items-center justify-center bg-gradient-to-br from-primary/80 to-teal-500 text-white text-2xl font-bold shadow-lg flex-shrink-0">
                  {user.profilePictureUrl ? (
                    <img
                      src={user.profilePictureUrl}
                      alt={user.username}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    user.username.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <DialogTitle className="text-xl font-bold text-gray-900 dark:text-white">
                    {user.username}
                  </DialogTitle>
                  <div className="flex items-center gap-2 mt-1 text-sm text-gray-500 dark:text-gray-400 flex-wrap">
                    {user.age && (
                      <span className="flex items-center">
                        <Calendar className="h-3.5 w-3.5 mr-1" />
                        {user.age} years
                      </span>
                    )}
                    {user.city && (
                      <span className="flex items-center">
                        <MapPin className="h-3.5 w-3.5 mr-1" />
                        {user.city}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </DialogHeader>

            {(user.occupation || user.company) && (
              <div className="flex items-center text-sm text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 rounded-lg p-3">
                <Briefcase className="h-4 w-4 mr-2 text-primary" />
                <span>
                  {user.occupation}
                  {user.occupation && user.company && " at "}
                  {user.company && (
                    <span className="font-medium">{user.company}</span>
                  )}
                </span>
              </div>
            )}

            {user.bio && (
              <div>
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">About</h4>
                <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                  {user.bio}
                </p>
              </div>
            )}

            {user.interests && user.interests.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Interests</h4>
                <div className="flex flex-wrap gap-2">
                  {user.interests.map((interest, index) => (
                    <Badge key={index} variant="secondary" className="text-xs">
                      {interest}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {user.lookingFor && user.lookingFor.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Looking For</h4>
                <div className="flex flex-wrap gap-2">
                  {user.lookingFor.map((item, index) => (
                    <Badge key={index} variant="outline" className="text-xs border-primary/30 text-primary">
                      {item}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {user.photoGallery && user.photoGallery.length > 0 && (
              <div>
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Photos</h4>
                <div className="grid grid-cols-3 gap-2">
                  {user.photoGallery.map((photo, index) => (
                    <div key={index} className="aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
                      <img
                        src={photo}
                        alt={`Photo ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!user.bio && !user.interests?.length && !user.occupation && !user.city && (
              <div className="text-center py-6 text-gray-400">
                <span className="text-3xl mb-2 block">👤</span>
                <p className="text-sm">This user hasn't completed their profile yet</p>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <p>User not found</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
