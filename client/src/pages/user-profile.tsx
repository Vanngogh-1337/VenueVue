import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { getPublicProfile, blockUser, unblockUser, reportUser, followUser, unfollowUser, getFollowStatus, type PublicProfile } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { ArrowLeft, MapPin, MessageCircle, Ban, Flag, UserPlus, UserCheck, Loader2, Heart, Briefcase, Users, X, MoreVertical, Eye, Globe, Sparkles } from "lucide-react";
import { useState, useEffect } from "react";
import { tryAwardFollowBadge } from '@/badges/badgeService';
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
  const [showMoreMenu, setShowMoreMenu] = useState(false);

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

  const getTagStyle = (tag: string) => {
    const styles: Record<string, string> = {
      'Networking': 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
      'Single': 'bg-pink-500/10 text-pink-400 border border-pink-500/20',
      'New in Town': 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
      'Local': 'bg-green-500/10 text-green-400 border border-green-500/20',
      'Tourist': 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
      'Dating': 'bg-pink-500/10 text-pink-400 border border-pink-500/20',
      'Partying': 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
      'Exploring': 'bg-teal-500/10 text-teal-400 border border-teal-500/20',
      'Studying': 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20',
    };
    return styles[tag] || 'bg-white/5 text-white/70 border border-white/10';
  };

  const getInterestStyle = (interest: string) => {
    const styles: Record<string, string> = {
      'music': 'bg-violet-500/10 text-violet-400 border border-violet-500/20',
      'fitness': 'bg-orange-500/10 text-orange-400 border border-orange-500/20',
      'tech': 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20',
      'art': 'bg-rose-500/10 text-rose-400 border border-rose-500/20',
      'travel': 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
      'nightlife': 'bg-fuchsia-500/10 text-fuchsia-400 border border-fuchsia-500/20',
      'food': 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
    };
    return styles[interest.toLowerCase()] || 'bg-white/5 text-white/70 border border-white/10';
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
          <ArrowLeft className="h-4 w-4 mr-2" /> Go Back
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

  return (
    <div data-testid="public-profile-page" className="vv-page-root vv-glass vv-glass-v3 rounded-2xl overflow-hidden bg-[hsla(225,20%,8%,0.92)] backdrop-blur-xl border border-white/10 relative flex flex-col" data-glass="true" style={{ maxHeight: 'calc(100vh - 120px)' }}>

      <div className="relative w-full" style={{ minHeight: '220px' }}>
        {user.profilePictureUrl ? (
          <img
            src={user.profilePictureUrl}
            alt={displayName}
            className="w-full h-full object-cover absolute inset-0"
            style={{ minHeight: '220px', maxHeight: '280px' }}
          />
        ) : (
          <div className="w-full absolute inset-0 flex items-center justify-center bg-gradient-to-br from-cyan-500/30 to-purple-500/30" style={{ minHeight: '220px' }}>
            <span className="text-foreground uppercase font-bold text-6xl opacity-40">
              {displayName.charAt(0)}
            </span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[hsla(225,20%,8%,0.95)] via-[hsla(225,20%,8%,0.3)] to-transparent" />

        <button
          onClick={() => window.history.back()}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 flex items-center justify-center hover:bg-black/60 transition-colors z-10"
          aria-label="Close"
        >
          <X className="h-4 w-4 text-white" />
        </button>

        <div className="absolute bottom-4 left-4 right-4 z-10">
          <h3 className="text-xl font-bold text-white">
            {displayName}
            {user.age && <span className="font-normal text-white/70">, {user.age}</span>}
          </h3>
          {user.city && (
            <div className="flex items-center text-white/60 mt-1">
              <MapPin className="h-3.5 w-3.5 mr-1 text-cyan-400" />
              <span className="text-sm">{user.city}</span>
            </div>
          )}
        </div>
      </div>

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

      <div className="flex-1 overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
        <div className="px-4 pt-3 pb-2">
          {currentUser?.id !== userId && (
            <div className="flex items-center gap-2 mb-4">
              {!isFollowing ? (
                <>
                  <Button 
                    data-testid="profile-follow-btn"
                    className="flex-1 bg-cyan-500 hover:bg-cyan-600 text-white rounded-xl"
                    onClick={() => followMutation.mutate()}
                    disabled={followMutation.isPending}
                    size="sm"
                  >
                    {followMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    ) : (
                      <UserPlus className="h-4 w-4 mr-1.5" />
                    )}
                    {followMutation.isPending ? 'Loading...' : 'Follow'}
                  </Button>
                  <Button 
                    data-testid="profile-message-btn"
                    className="flex-1 vv-btn-outline rounded-xl"
                    onClick={() => setLocation(`/chat/${userId}`)}
                    size="sm"
                  >
                    <MessageCircle className="h-4 w-4 mr-1.5" /> Message
                  </Button>
                </>
              ) : (
                <Button 
                  data-testid="profile-follow-btn"
                  className="flex-1 vv-btn-outline rounded-xl"
                  onClick={() => followMutation.mutate()}
                  disabled={followMutation.isPending}
                  size="sm"
                >
                  {followMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  ) : (
                    <UserCheck className="h-4 w-4 mr-1.5" />
                  )}
                  {followMutation.isPending ? 'Loading...' : 'Following'}
                </Button>
              )}

              <div className="relative">
                <button
                  onClick={() => setShowMoreMenu(!showMoreMenu)}
                  className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors"
                  aria-label="More actions"
                >
                  <MoreVertical className="h-4 w-4 text-white/60" />
                </button>
                {showMoreMenu && (
                  <div className="absolute right-0 top-11 w-44 rounded-xl bg-[hsla(225,20%,12%,0.95)] backdrop-blur-xl border border-white/10 shadow-xl z-50 overflow-hidden">
                    <button
                      onClick={() => { setShowMoreMenu(false); setLocation(`/chat/${userId}`); }}
                      className="w-full px-4 py-2.5 text-left text-sm text-white/80 hover:bg-white/5 flex items-center gap-2 transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> Message
                    </button>
                    <button
                      onClick={() => { setShowMoreMenu(false); setShowBlockDialog(true); }}
                      className="w-full px-4 py-2.5 text-left text-sm text-white/80 hover:bg-white/5 flex items-center gap-2 transition-colors"
                    >
                      <Ban className="h-3.5 w-3.5" /> {isUserBlocked ? 'Unblock' : 'Block'}
                    </button>
                    <button
                      onClick={() => { setShowMoreMenu(false); setShowReportDialog(true); }}
                      className="w-full px-4 py-2.5 text-left text-sm text-red-400 hover:bg-red-500/10 flex items-center gap-2 transition-colors"
                    >
                      <Flag className="h-3.5 w-3.5" /> Report
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {isDatingMode && user.relationshipStatus && (
            <div className="mb-3">
              <Badge className="bg-pink-500/15 text-pink-400 border border-pink-500/30">
                <Heart className="h-3 w-3 mr-1 fill-current" />
                {user.relationshipStatus.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
              </Badge>
            </div>
          )}

          <div className="flex gap-4 mb-4 py-3 border-t border-b border-white/5">
            <div className="text-center flex-1">
              <p className="text-lg font-bold text-foreground">{user.followerCount}</p>
              <p className="text-xs text-muted-foreground">Followers</p>
            </div>
            <div className="text-center flex-1">
              <p className="text-lg font-bold text-foreground">{user.followingCount}</p>
              <p className="text-xs text-muted-foreground">Following</p>
            </div>
          </div>
        </div>

        <div className="px-4 space-y-4 pb-24">
          {isBusinessMode && user.occupation && (
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-2">
                <Briefcase className="h-3 w-3" /> OCCUPATION
              </p>
              <p className="text-sm text-foreground">
                {user.occupation}
                {user.company && <span className="text-muted-foreground"> at {user.company}</span>}
              </p>
            </div>
          )}

          {user.interests && user.interests.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-2">
                <Sparkles className="h-3 w-3" /> {isBusinessMode ? 'SKILLS' : 'INTERESTS'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {user.interests.map((interest) => (
                  <Badge key={interest} className={`text-xs ${getInterestStyle(interest)}`}>
                    {interest.charAt(0).toUpperCase() + interest.slice(1)}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {user.lookingFor && user.lookingFor.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                OPEN TO
              </p>
              <div className="flex flex-wrap gap-1.5">
                {user.lookingFor.map((item) => (
                  <Badge key={item} className={`text-xs ${getTagStyle(item)}`}>
                    {item}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {user.profileModes && user.profileModes.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                HERE FOR
              </p>
              <div className="flex flex-wrap gap-1.5">
                {user.profileModes.map((mode) => {
                  const modeStyle = getModeStyle(mode);
                  const Icon = modeStyle.icon;
                  return (
                    <Badge key={mode} className={`text-xs ${modeStyle.bg} border`}>
                      {Icon && <Icon className="h-3 w-3 mr-1" />}
                      {mode}
                    </Badge>
                  );
                })}
              </div>
            </div>
          )}

          {user.photoGallery && user.photoGallery.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                PHOTOS
              </p>
              <div className="grid grid-cols-3 gap-1.5">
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

          {user.bio && (
            <div>
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                ABOUT
              </p>
              <p className="text-sm text-muted-foreground leading-relaxed">{user.bio}</p>
            </div>
          )}
        </div>
      </div>

      {currentUser?.id !== userId && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[hsla(225,20%,8%,0.98)] via-[hsla(225,20%,8%,0.9)] to-transparent pt-6 pb-4 px-4">
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => setShowBlockDialog(true)}
              className="flex-1 rounded-xl bg-white/5 border-white/10 text-white/70 hover:bg-white/10 hover:text-white"
              size="sm"
            >
              <X className="h-4 w-4 mr-1.5" /> Pass
            </Button>
            <Button
              data-testid="profile-connect-btn"
              className="flex-1 bg-cyan-500 hover:bg-cyan-600 text-white rounded-xl"
              onClick={() => {
                if (!isFollowing) {
                  followMutation.mutate();
                } else {
                  setLocation(`/chat/${userId}`);
                }
              }}
              disabled={followMutation.isPending}
              size="sm"
            >
              {isFollowing ? (
                <>
                  <MessageCircle className="h-4 w-4 mr-1.5" /> Message
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4 mr-1.5" /> Connect
                </>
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
