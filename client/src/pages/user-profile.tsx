import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { getPublicProfile, blockUser, unblockUser, reportUser, followUser, unfollowUser, getFollowStatus, type PublicProfile } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { MapPin, MessageCircle, Ban, Flag, UserPlus, UserCheck, Loader2, Heart, Briefcase, Users, X, Eye, Sparkles, ImageIcon } from "lucide-react";
import { useState, useEffect } from "react";
import { tryAwardFollowBadge } from '@/badges/badgeService';
import { FollowActionButton } from '@/components/FollowActionButton';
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
      if (!followStatus?.isFollowing) {
        tryAwardFollowBadge();
      }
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

  if (isLoading) {
    return (
      <div data-testid="public-profile-page" className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-6" data-glass="true">
        <div className="space-y-6">
          <Skeleton className="w-full h-48 rounded-xl" />
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-20 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div data-testid="public-profile-page" className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl p-6" data-glass="true">
        <Button 
          variant="ghost" 
          onClick={() => window.history.back()}
          className="mb-4"
        >
          <X className="h-4 w-4 mr-2" /> Go Back
        </Button>
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-foreground mb-2">User not found</h3>
          <p className="text-muted-foreground">
            This user may have deleted their account.
          </p>
        </div>
      </div>
    );
  }

  const displayName = user.displayName || user.username;
  const isBusinessMode = user.profileModes?.includes('Business');
  const isDatingMode = user.profileModes?.includes('Dating');
  const isFollowing = followStatus?.isFollowing === true;

  const gallery = user.photoGallery || [];
  const heroUrl = user.profilePictureUrl;

  return (
    <div data-testid="public-profile-page" className="vv-glass-v3 vv-glass-card rounded-t-2xl sm:rounded-2xl overflow-hidden" data-glass="true">
      <button
        onClick={() => window.history.back()}
        className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/40 text-white hover:bg-black/60 transition-colors"
        aria-label="Close"
      >
        <X className="h-4 w-4" />
      </button>

      {heroUrl ? (
        <div className="relative h-48 bg-muted">
          <img
            src={heroUrl}
            alt={displayName}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-4">
            <h3 className="text-xl font-bold text-white">
              {displayName}
              {user.age && <span>, {user.age}</span>}
            </h3>
            {user.city && (
              <p className="text-sm text-white/80 flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {user.city}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="relative h-48 bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center">
          <span className="text-6xl font-bold text-foreground/20">{displayName.charAt(0)}</span>
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-4">
            <h3 className="text-xl font-bold text-white">
              {displayName}
              {user.age && <span>, {user.age}</span>}
            </h3>
            {user.city && (
              <p className="text-sm text-white/80 flex items-center gap-1">
                <MapPin className="h-3 w-3" /> {user.city}
              </p>
            )}
          </div>
        </div>
      )}

      {isFollowing && (
        <div className="px-4 pt-3">
          <button
            data-testid="profile-view-btn"
            onClick={() => setLocation(`/user/${userId}`)}
            className="w-full py-2.5 rounded-xl text-sm font-medium bg-white/10 backdrop-blur-sm border border-white/20 hover:bg-white/15 text-white/90 transition-all flex items-center justify-center gap-2"
          >
            <Eye className="h-4 w-4" />
            View Profile
          </button>
        </div>
      )}

      <div className="px-4 pt-2 flex items-center justify-between">
        <div className="flex items-center gap-4 text-sm">
          <span className="text-foreground">
            <span className="font-bold">{user.followerCount ?? 0}</span>{' '}
            <span className="text-muted-foreground">Followers</span>
          </span>
          <span className="text-foreground">
            <span className="font-bold">{user.followingCount ?? 0}</span>{' '}
            <span className="text-muted-foreground">Following</span>
          </span>
        </div>
        {currentUser?.id !== userId && (
          <FollowActionButton targetUserId={userId} size="sm" compact />
        )}
      </div>

      {isDatingMode && user.relationshipStatus && (
        <div className="px-4 pt-2">
          <Badge className="bg-pink-500/15 text-pink-400 border border-pink-500/30">
            <Heart className="h-3 w-3 mr-1 fill-current" />
            {user.relationshipStatus.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
          </Badge>
        </div>
      )}

      <ScrollArea className="max-h-[40vh]">
        <div className="px-4 py-4 space-y-4">

          {isBusinessMode && user.occupation && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Briefcase className="h-3 w-3" /> Occupation
              </p>
              <p className="text-sm text-foreground font-medium">
                {user.occupation}
                {user.company && <span className="text-muted-foreground"> at {user.company}</span>}
              </p>
            </div>
          )}

          {user.interests && user.interests.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="h-3 w-3" /> {isBusinessMode ? 'Skills' : 'Interests'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {user.interests.map((interest) => (
                  <Badge key={interest} variant="secondary" className="text-xs bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                    {interest.charAt(0).toUpperCase() + interest.slice(1)}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {user.lookingFor && user.lookingFor.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Open To</p>
              <div className="flex flex-wrap gap-1.5">
                {user.lookingFor.map((item) => (
                  <Badge key={item} variant="secondary" className="text-xs bg-green-500/10 text-green-400 border border-green-500/20">
                    {item}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {user.profileModes && user.profileModes.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Here For</p>
              <div className="flex flex-wrap gap-1.5">
                {user.profileModes.map((mode) => {
                  const modeStyles: Record<string, string> = {
                    'Dating': 'bg-pink-500/10 text-pink-400 border border-pink-500/20',
                    'Business': 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
                    'Academic': 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
                    'Social': 'bg-green-500/10 text-green-400 border border-green-500/20',
                  };
                  return (
                    <Badge key={mode} variant="secondary" className={`text-xs ${modeStyles[mode] || 'bg-muted text-muted-foreground'}`}>
                      {mode}
                    </Badge>
                  );
                })}
              </div>
            </div>
          )}

          {gallery.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Photos</p>
              <div className="flex gap-1.5">
                {[0, 1, 2, 3].map((slotIdx) => {
                  const photo = gallery[slotIdx];
                  if (photo) {
                    return (
                      <div key={slotIdx} className="flex-1 aspect-square rounded-lg overflow-hidden bg-muted">
                        <img src={photo} alt="" className="w-full h-full object-cover" loading="lazy" />
                      </div>
                    );
                  }
                  return (
                    <div key={slotIdx} className="flex-1 aspect-square rounded-lg bg-muted/30 border border-border/50 flex items-center justify-center">
                      <ImageIcon className="h-4 w-4 text-muted-foreground opacity-20" />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {user.bio && (
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground leading-relaxed">{user.bio}</p>
            </div>
          )}
        </div>
      </ScrollArea>

      {currentUser?.id !== userId && (
        <div className="px-4 pb-4 pt-1 border-t border-border">
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={() => window.history.back()}
              className="flex-1 vv-btn-outline"
              data-testid="profile-pass-btn"
            >
              <X className="h-4 w-4 mr-1.5" /> Pass
            </Button>
            <Button
              data-testid="profile-connect-btn"
              className="flex-1 bg-cyan-500 hover:bg-cyan-600 text-white"
              onClick={() => {
                if (isFollowing) {
                  setLocation(`/chat/${userId}`);
                } else {
                  followMutation.mutate();
                }
              }}
              disabled={followMutation.isPending}
            >
              {isFollowing ? (
                <><MessageCircle className="h-4 w-4 mr-1.5" /> Message</>
              ) : (
                <><UserPlus className="h-4 w-4 mr-1.5" /> Connect</>
              )}
            </Button>
          </div>
        </div>
      )}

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
