import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { getPublicProfile, blockUser, unblockUser, reportUser, followUser, unfollowUser, getFollowStatus, type PublicProfile } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { ArrowLeft, MapPin, MessageCircle, Ban, Flag, UserPlus, UserCheck, Loader2, Heart, Briefcase, Users } from "lucide-react";
import { useState, useEffect } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

export default function UserProfile() {
  const params = useParams<{ id: string }>();
  const userId = parseInt(params?.id || "0", 10);
  const [_, setLocation] = useLocation();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [isBlockingUser, setIsBlockingUser] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);

  useEffect(() => {
    if (currentUser?.id === userId) {
      setLocation('/profile');
    }
  }, [currentUser?.id, userId, setLocation]);

  if (currentUser?.id === userId) {
    return null;
  }

  const { data: user, isLoading } = useQuery<PublicProfile>({
    queryKey: ['/api/users', userId, 'public-profile'],
    queryFn: () => getPublicProfile(userId),
    enabled: userId > 0,
  });

  const { data: blockedUsersData } = useQuery({
    queryKey: ['/api/user/blocked'],
    queryFn: () => fetch('/api/user/blocked', { credentials: 'include' }).then(r => r.json()),
  });

  const { data: followStatus } = useQuery({
    queryKey: ['/api/follow/status', userId],
    queryFn: () => getFollowStatus(userId),
    enabled: userId > 0 && currentUser?.id !== userId,
  });

  const followMutation = useMutation({
    mutationFn: () => followStatus?.isFollowing ? unfollowUser(userId) : followUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', userId] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users', userId, 'public-profile'] });
      toast({
        title: followStatus?.isFollowing ? "Unfollowed" : "Following",
        description: followStatus?.isFollowing 
          ? `You unfollowed ${user?.displayName || user?.username}`
          : `You are now following ${user?.displayName || user?.username}`,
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

  const blockedUsers = Array.isArray(blockedUsersData) ? blockedUsersData : [];
  const isUserBlocked = blockedUsers.some((u: any) => u.blockedUserId === userId);

  const handleBlock = async () => {
    try {
      setIsBlockingUser(true);
      if (isUserBlocked) {
        await unblockUser(userId);
        toast({
          title: "User Unblocked",
          description: `${user?.displayName || user?.username} has been unblocked`,
        });
      } else {
        await blockUser(userId);
        toast({
          title: "User Blocked",
          description: `${user?.displayName || user?.username} has been blocked`,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/user/blocked'] });
      setShowBlockDialog(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update block status",
        variant: "destructive",
      });
    } finally {
      setIsBlockingUser(false);
    }
  };

  const handleReport = async () => {
    if (!reportReason.trim()) {
      toast({
        title: "Error",
        description: "Please provide a reason for reporting",
        variant: "destructive",
      });
      return;
    }

    try {
      setIsReporting(true);
      await reportUser(userId, reportReason);
      toast({
        title: "Report Submitted",
        description: "Thank you for helping us keep our community safe",
      });
      setShowReportDialog(false);
      setReportReason("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to submit report",
        variant: "destructive",
      });
    } finally {
      setIsReporting(false);
    }
  };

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

  const getModeStyle = (mode: string) => {
    const styles: Record<string, { bg: string; icon: any }> = {
      'Dating': { bg: 'bg-pink-500/20 text-pink-400 border-pink-500/50', icon: Heart },
      'Business': { bg: 'bg-blue-500/20 text-blue-400 border-blue-500/50', icon: Briefcase },
      'Academic': { bg: 'bg-purple-500/20 text-purple-400 border-purple-500/50', icon: null },
      'Social': { bg: 'bg-green-500/20 text-green-400 border-green-500/50', icon: Users },
    };
    return styles[mode] || { bg: 'bg-gray-500/20 text-gray-400 border-gray-500/50', icon: null };
  };

  if (isLoading) {
    return (
      <div data-testid="public-profile-page" className="vv-glass-v3 vv-glass-card vv-trim-frame rounded-2xl p-6" style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}>
        <div className="space-y-6">
          <Skeleton className="w-24 h-24 rounded-full mx-auto" />
          <Skeleton className="h-6 w-32 mx-auto" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div data-testid="public-profile-page" className="vv-glass-v3 vv-glass-card vv-trim-frame rounded-2xl p-6" style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}>
        <Button 
          variant="ghost" 
          onClick={() => window.history.back()}
          className="mb-4"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Go Back
        </Button>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-white mb-2">User not found</h3>
          <p className="text-gray-400">
            This user may have deleted their account.
          </p>
        </div>
      </div>
    );
  }

  const displayName = user.displayName || user.username;
  const isBusinessMode = user.profileModes?.includes('Business');
  const isDatingMode = user.profileModes?.includes('Dating');

  return (
    <div data-testid="public-profile-page" className="vv-page-root vv-glass-v3 vv-glass-card vv-trim-frame rounded-2xl overflow-hidden" style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}>
      <div className="relative h-32 bg-gradient-to-r from-[var(--neon-cyan)]/30 to-[var(--neon-purple)]/30">
        <Button 
          variant="ghost" 
          onClick={() => window.history.back()}
          className="absolute top-4 left-4 text-white hover:bg-white/20"
        >
          <ArrowLeft className="h-4 w-4 mr-2" /> Go Back
        </Button>
      </div>

      <div className="px-6 pb-6">
        <div className="relative -mt-16 mb-4 flex flex-col items-center">
          {user.profilePictureUrl ? (
            <img
              src={user.profilePictureUrl}
              alt={displayName}
              className="w-32 h-32 rounded-full object-cover shadow-lg"
              style={{ border: "3px solid hsla(187, 92%, 49%, 0.3)" }}
            />
          ) : (
            <div className="w-32 h-32 rounded-full flex items-center justify-center shadow-lg" style={{ background: "linear-gradient(135deg, var(--neon-cyan), var(--neon-purple))", border: "3px solid hsla(187, 92%, 49%, 0.3)" }}>
              <span className="text-white uppercase font-bold text-4xl">
                {displayName.charAt(0)}
              </span>
            </div>
          )}
        </div>

        <div className="text-center space-y-2">
          <h3 className="text-2xl font-bold text-white">
            {displayName}
            {user.age && <span className="font-normal text-gray-400">, {user.age}</span>}
          </h3>
          
          <p className="text-gray-400">@{user.username}</p>
          
          {user.city && (
            <div className="flex items-center justify-center text-gray-400">
              <MapPin className="h-4 w-4 mr-1" style={{ color: "var(--neon-cyan)" }} />
              <span>{user.city}</span>
            </div>
          )}

          {isDatingMode && user.relationshipStatus && (
            <Badge style={{ background: "hsla(330, 80%, 50%, 0.15)", color: "var(--neon-magenta)", border: "1px solid hsla(330, 80%, 50%, 0.3)" }}>
              <Heart className="h-3 w-3 mr-1 fill-current" />
              {user.relationshipStatus.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
            </Badge>
          )}
        </div>

        <div className="flex justify-center gap-8 my-6 py-4" style={{ borderTop: "1px solid hsla(187, 92%, 49%, 0.1)", borderBottom: "1px solid hsla(187, 92%, 49%, 0.1)" }}>
          <div className="text-center">
            <p className="text-xl font-bold text-white">{user.followerCount}</p>
            <p className="text-sm text-gray-400">Followers</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-white">{user.followingCount}</p>
            <p className="text-sm text-gray-400">Following</p>
          </div>
        </div>

        {currentUser?.id !== userId && (
          <div className="flex gap-3 mb-6">
            <Button 
              data-testid="profile-follow-btn"
              className="flex-1 vv-neon-bubble"
              style={followStatus?.isFollowing 
                ? { background: "hsla(187, 92%, 49%, 0.15)", color: "var(--neon-cyan)", border: "1px solid hsla(187, 92%, 49%, 0.3)" }
                : {}
              }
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
            <Button 
              data-testid="profile-message-btn"
              className="flex-1 vv-neon-bubble"
              onClick={() => setLocation(`/chat/${userId}`)}
            >
              <MessageCircle className="h-4 w-4 mr-2" /> Message
            </Button>
          </div>
        )}

        {user.profileModes && user.profileModes.length > 0 && (
          <div className="mb-4">
            <h4 className="font-medium text-gray-300 mb-2">Here For</h4>
            <div className="flex flex-wrap gap-2">
              {user.profileModes.map((mode) => {
                const modeStyle = getModeStyle(mode);
                const Icon = modeStyle.icon;
                return (
                  <Badge key={mode} className={`${modeStyle.bg} border`}>
                    {Icon && <Icon className="h-3 w-3 mr-1" />}
                    {mode}
                  </Badge>
                );
              })}
            </div>
          </div>
        )}

        {isBusinessMode && user.occupation && (
          <div className="mb-4">
            <h4 className="font-medium text-gray-300 mb-2">Occupation</h4>
            <div className="flex items-center text-gray-400">
              <Briefcase className="h-4 w-4 mr-2" />
              <span>{user.occupation}</span>
              {user.company && <span className="ml-1">at {user.company}</span>}
            </div>
          </div>
        )}

        {user.bio && (
          <div className="mb-4">
            <h4 className="font-medium text-gray-300 mb-2">About</h4>
            <p className="text-gray-400">{user.bio}</p>
          </div>
        )}

        {user.lookingFor && user.lookingFor.length > 0 && (
          <div className="mb-4">
            <h4 className="font-medium text-gray-300 mb-2">Looking for</h4>
            <div className="flex flex-wrap gap-2">
              {user.lookingFor.map((item) => (
                <Badge key={item} className={getTagStyle(item)}>
                  {item}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {user.interests && user.interests.length > 0 && (
          <div className="mb-4">
            <h4 className="font-medium text-gray-300 mb-2">Top Interests</h4>
            <div className="flex flex-wrap gap-2">
              {user.interests.map((interest) => (
                <Badge key={interest} className={getInterestStyle(interest)}>
                  {interest.charAt(0).toUpperCase() + interest.slice(1)}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {user.photoGallery && user.photoGallery.length > 0 && (
          <div className="mb-4">
            <h4 className="font-medium text-gray-300 mb-2">Photos</h4>
            <div className="grid grid-cols-3 gap-2">
              {user.photoGallery.map((photo, index) => (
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

        {currentUser?.id !== userId && (
          <div className="flex gap-3 pt-4" style={{ borderTop: "1px solid hsla(187, 92%, 49%, 0.1)" }}>
            <Button 
              variant="outline"
              onClick={() => setShowBlockDialog(true)}
              className="flex-1"
              style={{ background: "hsla(225, 20%, 12%, 0.6)", border: "1px solid hsla(187, 92%, 49%, 0.15)", color: "var(--text-muted)" }}
            >
              <Ban className="h-4 w-4 mr-2" /> 
              {isUserBlocked ? 'Unblock' : 'Block'}
            </Button>
            
            <Button 
              variant="outline"
              onClick={() => setShowReportDialog(true)}
              className="flex-1"
              style={{ background: "hsla(0, 60%, 20%, 0.3)", border: "1px solid hsla(0, 70%, 50%, 0.3)", color: "hsl(0, 70%, 60%)" }}
            >
              <Flag className="h-4 w-4 mr-2" /> Report
            </Button>
          </div>
        )}
      </div>

      <AlertDialog open={showBlockDialog} onOpenChange={setShowBlockDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isUserBlocked ? 'Unblock User' : 'Block User'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isUserBlocked 
                ? `Are you sure you want to unblock ${displayName}? You'll be able to see their profile again.`
                : `Are you sure you want to block ${displayName}? You won't see their profile or interactions.`
              }
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBlock}
              disabled={isBlockingUser}
              className={isUserBlocked ? '' : 'bg-red-600 hover:bg-red-700 text-white'}
            >
              {isBlockingUser ? 'Loading...' : (isUserBlocked ? 'Unblock' : 'Block')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showReportDialog} onOpenChange={setShowReportDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Report User</AlertDialogTitle>
            <AlertDialogDescription>
              Please tell us why you're reporting {displayName}. We take safety seriously.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="Please describe the issue..."
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setReportReason("")}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReport}
              disabled={isReporting || !reportReason.trim()}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isReporting ? 'Submitting...' : 'Report'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
