import { useQuery } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { getPublicProfile, blockUser, unblockUser, reportUser, type PublicProfile } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { useFollowStatus } from "@/hooks/useFollowStatus";
import { FollowActionButton } from '@/components/FollowActionButton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MapPin, MessageCircle, Ban, Flag, Heart, Briefcase, Users, ArrowLeft, Sparkles, ImageIcon, MoreHorizontal, Check } from "lucide-react";
import { useState, useEffect } from "react";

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

  const {
    relationship,
    isMutual,
    followerCount,
    followingCount,
  } = useFollowStatus(userId);

  const blockedUsers = Array.isArray(blockedUsersData) ? blockedUsersData : [];
  const isUserBlocked = blockedUsers.some((u: any) => u.blockedUserId === userId);

  const handleBlock = async () => {
    try {
      setIsBlockingUser(true);
      const name = user?.displayName || user?.username || 'User';
      if (isUserBlocked) {
        await unblockUser(userId);
        toast({
          title: "User Unblocked",
          description: `${name} has been unblocked`,
        });
      } else {
        await blockUser(userId);
        toast({
          title: "User Blocked",
          description: `${name} has been blocked`,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/user/blocked'] });
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', userId] });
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
      <div data-testid="public-profile-page" className="profile-page px-4 py-4 lg:px-8 max-w-[1400px] mx-auto overflow-x-hidden">
        <div className="vv-card p-6 animate-fade-in mx-4">
          <div className="space-y-6">
            <Skeleton className="w-28 h-28 rounded-full mx-auto" />
            <Skeleton className="h-6 w-32 mx-auto" />
            <div className="flex justify-center gap-8">
              <Skeleton className="h-12 w-16" />
              <Skeleton className="h-12 w-16" />
              <Skeleton className="h-12 w-16" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div data-testid="public-profile-page" className="profile-page animate-fade-in px-2 pt-16 pb-4 lg:px-6 max-w-[1400px] mx-auto overflow-x-hidden">
        <div className="px-4">
          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-4"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="text-sm font-medium">Back</span>
          </button>
          <div className="vv-glass vv-glass-v3 vv-glass-card p-6" data-glass="true">
            <div className="text-center py-12">
              <h3 className="text-lg font-medium text-foreground mb-2">User not found</h3>
              <p className="text-muted-foreground">
                This user may have deleted their account.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const displayName = user.displayName || user.username;
  const isDatingMode = user.profileModes?.includes('Dating');
  const isBusinessMode = user.profileModes?.includes('Business');
  const gallery = user.photoGallery || [];
  const canMessage = relationship === 'following' || isMutual;

  return (
    <div data-testid="public-profile-page" className="profile-page animate-fade-in px-2 pt-16 pb-4 lg:px-6 max-w-[1400px] mx-auto overflow-x-hidden">

      <div className="px-4 mb-4">
        <button
          onClick={() => window.history.back()}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
          <span className="text-sm font-medium">Back</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 px-4">

        <div className="space-y-4">
          <div
            className="vv-glass vv-glass-v3 vv-glass-card vv-neon-bubble p-5"
            data-glass="true"
            data-golden="true"
          >
            <div className="flex items-start gap-4">
              <div className="vv-rgb-rim profile-avatar-ring w-20 h-20 flex-shrink-0">
                {user.profilePictureUrl ? (
                  <img src={user.profilePictureUrl} alt={displayName} className="profile-avatar-inner" />
                ) : (
                  <div className="profile-avatar-inner bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                    <span className="text-3xl font-bold text-gray-600 dark:text-gray-300 uppercase">
                      {displayName.charAt(0)}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <div className="min-w-0">
                    <h2 className="text-xl font-bold text-foreground flex items-center gap-2 truncate">
                      {displayName}
                      {user.age && <span className="opacity-70">, {user.age}</span>}
                    </h2>
                    {isDatingMode && user.relationshipStatus && (
                      <div className="flex items-center text-pink-600 dark:text-pink-300 text-sm mt-0.5">
                        <Heart className="h-3.5 w-3.5 mr-1 fill-current" />
                        {user.relationshipStatus.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                      </div>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="p-2 text-muted-foreground hover:text-foreground transition-colors flex-shrink-0">
                        <MoreHorizontal className="h-5 w-5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="vv-glass border-white/10">
                      <DropdownMenuItem
                        onClick={() => setShowBlockDialog(true)}
                        className="cursor-pointer"
                      >
                        <Ban className="h-4 w-4 mr-2" />
                        {isUserBlocked ? 'Unblock User' : 'Block User'}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => setShowReportDialog(true)}
                        className="text-destructive cursor-pointer"
                      >
                        <Flag className="h-4 w-4 mr-2" />
                        Report User
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                {user.city && (
                  <div className="flex items-center text-muted-foreground text-sm mt-2">
                    <MapPin className="h-3.5 w-3.5 mr-1 flex-shrink-0" />
                    <span className="truncate">{user.city}</span>
                  </div>
                )}

                {user.bio && (
                  <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed mt-3 line-clamp-2">
                    {user.bio}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-around text-center mt-4 pt-4 border-t border-border">
              <div>
                <p className="text-lg font-bold text-foreground">{user.followerCount ?? followerCount ?? 0}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Followers</p>
              </div>
              <div>
                <p className="text-lg font-bold text-foreground">{user.followingCount ?? followingCount ?? 0}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Following</p>
              </div>
              <div>
                <p className="text-lg font-bold text-foreground">0</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Venues</p>
              </div>
            </div>

            <div className="flex gap-2 mt-4">
              <FollowActionButton targetUserId={userId} size="sm" className="flex-1" />
              {canMessage && (
                <button
                  onClick={() => setLocation(`/chat/${userId}`)}
                  className="vv-btn-outline flex-1 text-sm py-2 flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Message</span>
                </button>
              )}
            </div>
          </div>

          <div
            className="vv-glass vv-glass-v3 vv-glass-card p-5"
            data-glass="true"
          >
            <h3 className="font-semibold text-foreground text-sm mb-4">About Me</h3>
            <div className="space-y-4">
              {user.occupation && (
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

              {isDatingMode && user.relationshipStatus && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                    <Heart className="h-3 w-3" /> Relationship Status
                  </p>
                  <Badge className="bg-pink-500/15 text-pink-400 border border-pink-500/30">
                    <Heart className="h-3 w-3 mr-1 fill-current" />
                    {user.relationshipStatus.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}
                  </Badge>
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

              {!user.occupation && !user.relationshipStatus && (!user.interests || user.interests.length === 0) && (!user.lookingFor || user.lookingFor.length === 0) && (!user.profileModes || user.profileModes.length === 0) && (
                <p className="text-sm text-muted-foreground text-center py-4">No details shared yet.</p>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div
            className="vv-glass vv-glass-v3 vv-glass-card p-5"
            data-glass="true"
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                <ImageIcon className="h-4 w-4" /> Photos
              </h3>
              {gallery.length > 0 && (
                <span className="text-muted-foreground text-xs">{gallery.length} photo{gallery.length !== 1 ? 's' : ''}</span>
              )}
            </div>
            {gallery.length > 0 ? (
              <div className="grid grid-cols-3 gap-2">
                {gallery.map((photo, idx) => (
                  <div key={idx} className="aspect-square rounded-lg overflow-hidden bg-muted">
                    <img src={photo} alt="" className="w-full h-full object-cover" loading="lazy" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <ImageIcon className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No photos yet</p>
              </div>
            )}
          </div>
        </div>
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
