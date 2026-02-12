import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getUserById, blockUser, reportUser, getVenue, followUser, unfollowUser, getFollowStatus } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, Briefcase, Calendar, Ban, Flag, AlertTriangle, Clock, ExternalLink, MessageCircle, User as UserIcon, UserPlus, UserCheck, Loader2 } from "lucide-react";
import type { User, CheckIn, Venue } from "@shared/schema";
import { tryAwardFollowBadge } from '@/badges/badgeService';

function formatCountdown(expiryTime: Date): string {
  const now = new Date();
  const diff = expiryTime.getTime() - now.getTime();
  
  if (diff <= 0) return "Expired";
  
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours}h ${minutes}m left`;
  }
  return `${minutes}m left`;
}

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

interface UserProfileModalProps {
  userId: number | null;
  isOpen: boolean;
  onClose: () => void;
}

const REPORT_REASONS = [
  { value: "harassment", label: "Harassment" },
  { value: "spam", label: "Spam" },
  { value: "inappropriate", label: "Inappropriate Content" },
  { value: "fake", label: "Fake Profile" },
  { value: "other", label: "Other" },
];

export default function UserProfileModal({ userId, isOpen, onClose }: UserProfileModalProps) {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [_, setLocation] = useLocation();
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [countdown, setCountdown] = useState<string>("");

  const isOwnProfile = currentUser?.id === userId;

  const { data: user, isLoading } = useQuery<Omit<User, 'password'>>({
    queryKey: ['/api/user', userId],
    queryFn: () => getUserById(userId!),
    enabled: !!userId && isOpen,
  });
  
  const { data: userCheckIn } = useQuery<CheckIn | null>({
    queryKey: ['/api/user', userId, 'checkin'],
    queryFn: async () => {
      const res = await fetch(`/api/user/${userId}/checkin`, { credentials: 'include' });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('Failed to fetch check-in');
      return res.json();
    },
    enabled: !!userId && isOpen,
  });
  
  const { data: userVenue } = useQuery<Venue | null>({
    queryKey: ['/api/venues', userCheckIn?.venueId],
    queryFn: () => userCheckIn?.venueId ? getVenue(userCheckIn.venueId) : null,
    enabled: !!userCheckIn?.venueId && isOpen,
  });
  
  useEffect(() => {
    if (!userCheckIn?.createdAt) return;
    
    const checkInTime = new Date(userCheckIn.createdAt);
    const expiryTime = new Date(checkInTime.getTime() + 2 * 60 * 60 * 1000);
    
    const updateCountdown = () => {
      setCountdown(formatCountdown(expiryTime));
    };
    
    updateCountdown();
    const interval = setInterval(updateCountdown, 60000);
    
    return () => clearInterval(interval);
  }, [userCheckIn?.createdAt]);

  const blockMutation = useMutation({
    mutationFn: (targetUserId: number) => blockUser(targetUserId),
    onSuccess: () => {
      toast({
        title: "User Blocked",
        description: "You will no longer see this user's activity.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/user/blocked'] });
      onClose();
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to block user",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const reportMutation = useMutation({
    mutationFn: ({ targetUserId, reason }: { targetUserId: number; reason: string }) => 
      reportUser(targetUserId, reason),
    onSuccess: () => {
      toast({
        title: "Report Submitted",
        description: "Thank you for helping keep our community safe.",
      });
      setShowReportForm(false);
      setReportReason("");
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to submit report",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const { data: followStatus } = useQuery({
    queryKey: ['/api/follow/status', userId],
    queryFn: () => getFollowStatus(userId!),
    enabled: !!userId && !isOwnProfile,
  });

  const followMutation = useMutation({
    mutationFn: () => followStatus?.isFollowing ? unfollowUser(userId!) : followUser(userId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', userId] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      if (!followStatus?.isFollowing) {
        tryAwardFollowBadge();
      }
      toast({
        title: followStatus?.isFollowing ? "Unfollowed" : "Following",
        description: followStatus?.isFollowing 
          ? `You unfollowed ${user?.username}`
          : `You are now following ${user?.username}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleBlock = () => {
    if (userId) {
      blockMutation.mutate(userId);
    }
  };

  const handleReport = () => {
    if (userId && reportReason) {
      reportMutation.mutate({ targetUserId: userId, reason: reportReason });
    }
  };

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
            {userCheckIn && userVenue && (
              <div className="p-3 rounded-xl bg-gradient-to-r from-pink-500 to-orange-400 text-white shadow-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-medium opacity-90">Currently at</p>
                      <h4 className="text-sm font-bold">{userVenue.name}</h4>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-white hover:bg-white/20 text-xs h-7 px-2"
                    onClick={() => {
                      onClose();
                      setLocation(`/venue/${userVenue.id}`);
                    }}
                  >
                    <ExternalLink className="h-3 w-3 mr-1" />
                    View
                  </Button>
                </div>
                <div className="mt-2 flex items-center gap-3 text-xs opacity-90">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {userCheckIn.createdAt ? formatTimeAgo(new Date(userCheckIn.createdAt)) : ""}
                  </span>
                  <span className="flex items-center gap-1 bg-white/20 px-2 py-0.5 rounded-full">
                    ⏳ {countdown}
                  </span>
                </div>
              </div>
            )}
            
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

            {!isOwnProfile && (
              <>
                {/* Action CTAs */}
                <div className="border-t pt-4 space-y-2">
                  <Button
                    data-testid="modal-follow-btn"
                    className={`w-full ${followStatus?.isFollowing 
                      ? 'bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200' 
                      : 'bg-primary hover:bg-primary/90 text-white'}`}
                    onClick={() => followMutation.mutate()}
                    disabled={followMutation.isPending}
                  >
                    {followMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : followStatus?.isFollowing ? (
                      <UserCheck className="h-4 w-4 mr-2" />
                    ) : (
                      <UserPlus className="h-4 w-4 mr-2" />
                    )}
                    {followMutation.isPending ? 'Loading...' : followStatus?.isFollowing ? 'Following' : 'Follow'}
                  </Button>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1 bg-primary hover:bg-primary/90 text-white"
                      onClick={() => {
                        onClose();
                        setLocation(`/chat/${userId}`);
                      }}
                    >
                      <MessageCircle className="h-4 w-4 mr-2" />
                      Message
                    </Button>
                    <Button
                      data-testid={`view-profile-btn-${userId}`}
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        onClose();
                        setLocation(`/u/${userId}`);
                      }}
                    >
                      <UserIcon className="h-4 w-4 mr-2" />
                      View Profile
                    </Button>
                  </div>
                </div>
                
                {showReportForm ? (
                  <div className="border-t pt-4 space-y-3">
                    <div className="flex items-center gap-2 text-amber-600 dark:text-amber-500">
                      <AlertTriangle className="h-4 w-4" />
                      <span className="text-sm font-medium">Report User</span>
                    </div>
                    <Select value={reportReason} onValueChange={setReportReason}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a reason..." />
                      </SelectTrigger>
                      <SelectContent>
                        {REPORT_REASONS.map((reason) => (
                          <SelectItem key={reason.value} value={reason.value}>
                            {reason.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setShowReportForm(false);
                          setReportReason("");
                        }}
                        className="flex-1"
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={handleReport}
                        disabled={!reportReason || reportMutation.isPending}
                        className="flex-1"
                      >
                        {reportMutation.isPending ? "Submitting..." : "Submit Report"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t pt-4 flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleBlock}
                      disabled={blockMutation.isPending}
                      className="flex-1 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-950"
                    >
                      <Ban className="h-4 w-4 mr-2" />
                      {blockMutation.isPending ? "Blocking..." : "Block User"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowReportForm(true)}
                      className="flex-1 text-amber-600 border-amber-200 hover:bg-amber-50 hover:text-amber-700 dark:text-amber-400 dark:border-amber-800 dark:hover:bg-amber-950"
                    >
                      <Flag className="h-4 w-4 mr-2" />
                      Report User
                    </Button>
                  </div>
                )}
              </>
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
