import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { updateUserProfile, getBlockedUsers, unblockUser } from "@/lib/api";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import SettingsLayout from "@/components/layouts/settings-layout";
import { useFeatureFlag } from "@/lib/featureFlags";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Eye,
  MessageSquare,
  Users,
  Ban,
  Camera,
  Search,
  Loader2,
  Save,
  UserX,
  Shield,
} from "lucide-react";
import type { User as UserType, BlockedUser } from "@shared/schema";

interface BlockedUserWithDetails extends BlockedUser {
  username?: string;
  displayName?: string;
  profilePictureUrl?: string;
}

export default function PrivacySettings() {
  const { toast } = useToast();
  const defaultPrivateAccountsEnabled = useFeatureFlag('defaultPrivateAccountsV1');
  
  const [profileVisibility, setProfileVisibility] = useState<string>("public");
  const [whoCanMessage, setWhoCanMessage] = useState<string>("everyone");
  const [messageRequestsEnabled, setMessageRequestsEnabled] = useState(true);
  const [followerApprovalRequired, setFollowerApprovalRequired] = useState(false);
  const [storyVisibility, setStoryVisibility] = useState<string>("everyone");
  const [hideStoryFrom, setHideStoryFrom] = useState<number[]>([]);
  const [blockedSearchQuery, setBlockedSearchQuery] = useState("");

  const { data: authData, isLoading } = useQuery<{ success: boolean; user: UserType }>({
    queryKey: ['/api/auth/user'],
  });

  const userProfile = authData?.user;

  const { data: blockedUsers, isLoading: loadingBlocked } = useQuery<BlockedUserWithDetails[]>({
    queryKey: ['/api/user/blocked'],
    queryFn: getBlockedUsers,
  });

  useEffect(() => {
    if (userProfile) {
      setProfileVisibility(userProfile.profileVisibility || "public");
      setFollowerApprovalRequired(userProfile.followerApprovalRequired || false);
    }
  }, [userProfile]);

  const hasChanges = useMemo(() => {
    if (!userProfile) return false;
    return (
      profileVisibility !== (userProfile.profileVisibility || "public") ||
      followerApprovalRequired !== (userProfile.followerApprovalRequired || false)
    );
  }, [profileVisibility, followerApprovalRequired, userProfile]);

  const updatePrivacyMutation = useMutation({
    mutationFn: (data: { profileVisibility?: string; followerApprovalRequired?: boolean }) => 
      updateUserProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({
        title: "Privacy Settings Updated",
        description: "Your privacy preferences have been saved.",
      });
    },
    onError: (error: Error) => {
      if (userProfile) {
        setProfileVisibility(userProfile.profileVisibility || "public");
        setFollowerApprovalRequired(userProfile.followerApprovalRequired || false);
      }
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update privacy settings.",
        variant: "destructive",
      });
    },
  });

  const unblockMutation = useMutation({
    mutationFn: (userId: number) => unblockUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/blocked'] });
      toast({
        title: "User Unblocked",
        description: "You can now see this user's content again.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Unblock",
        description: error.message || "Could not unblock user.",
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updatePrivacyMutation.mutate({
      profileVisibility,
      followerApprovalRequired,
    });
  };

  const filteredBlockedUsers = useMemo(() => {
    if (!blockedUsers) return [];
    if (!blockedSearchQuery.trim()) return blockedUsers;
    const query = blockedSearchQuery.toLowerCase();
    return blockedUsers.filter(user => 
      user.username?.toLowerCase().includes(query) ||
      user.displayName?.toLowerCase().includes(query) ||
      `user #${user.blockedUserId}`.toLowerCase().includes(query)
    );
  }, [blockedUsers, blockedSearchQuery]);

  if (isLoading) {
    return (
      <SettingsLayout>
        <div className="space-y-6">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </SettingsLayout>
    );
  }

  return (
    <SettingsLayout>
      <div className="space-y-6">
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Eye className="h-5 w-5 text-[var(--neon-cyan)]" />
            Profile Visibility
          </h2>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-[var(--text-2)]">Who can see your profile</Label>
              <Select value={profileVisibility} onValueChange={setProfileVisibility}>
                <SelectTrigger className="bg-[var(--surface-2)] border-[var(--border-soft)] text-white">
                  <SelectValue placeholder="Select visibility" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">
                    <div className="flex flex-col">
                      <span>Public</span>
                      <span className="text-xs text-[var(--text-muted)]">Anyone can see your profile</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="followers">
                    <div className="flex flex-col">
                      <span>Followers Only</span>
                      <span className="text-xs text-[var(--text-muted)]">Only your followers can see your profile</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="private">
                    <div className="flex flex-col">
                      <span>Private</span>
                      <span className="text-xs text-[var(--text-muted)]">Your profile is hidden from everyone</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <MessageSquare className="h-5 w-5 text-[var(--neon-cyan)]" />
            Messaging
          </h2>
          
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-[var(--text-2)]">Who can message you</Label>
              <Select value={whoCanMessage} onValueChange={setWhoCanMessage}>
                <SelectTrigger className="bg-[var(--surface-2)] border-[var(--border-soft)] text-white">
                  <SelectValue placeholder="Select messaging preference" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="everyone">Everyone</SelectItem>
                  <SelectItem value="following">People you follow</SelectItem>
                  <SelectItem value="nobody">Nobody</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl">
              <div className="flex-1">
                <p className="text-sm font-medium text-white">Message Requests</p>
                <p className="text-xs text-[var(--text-3)]">Allow message requests from users you don't follow</p>
              </div>
              <Switch
                checked={messageRequestsEnabled}
                onCheckedChange={setMessageRequestsEnabled}
              />
            </div>
          </div>
        </div>

        {defaultPrivateAccountsEnabled && (
          <div className="vv-glass p-6 rounded-2xl" data-glass="true">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
              <Users className="h-5 w-5 text-[var(--neon-cyan)]" />
              Account Privacy
            </h2>
            
            <div className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl">
              <div className="flex-1">
                <p className="text-sm font-medium text-white">Private Account</p>
                <p className="text-xs text-[var(--text-3)]">When enabled, new followers need your approval</p>
              </div>
              <Switch
                checked={followerApprovalRequired}
                onCheckedChange={setFollowerApprovalRequired}
              />
            </div>
          </div>
        )}

        <div className="vv-glass-v3 vv-glass-card p-6 rounded-2xl" data-glass="true" data-testid="blocked-users-section">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Ban className="h-5 w-5 text-red-500" />
            Blocked Users
          </h2>
          
          <p className="text-sm text-[var(--text-3)] mb-4">
            Blocked users can't see your profile, stories, or send you messages.
          </p>

          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-3)]" />
            <Input
              value={blockedSearchQuery}
              onChange={(e) => setBlockedSearchQuery(e.target.value)}
              placeholder="Search blocked users..."
              className="pl-9 bg-[var(--surface-2)] border-[var(--border-soft)] text-white"
            />
          </div>

          {loadingBlocked ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-[var(--neon-cyan)]" />
            </div>
          ) : filteredBlockedUsers.length === 0 ? (
            <div className="text-center py-8 text-[var(--text-3)]">
              {blockedSearchQuery 
                ? "No blocked users match your search" 
                : "You haven't blocked anyone yet"
              }
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {filteredBlockedUsers.map((blocked) => (
                <div
                  key={blocked.id}
                  className="flex items-center justify-between p-3 bg-[var(--surface-2)] rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={blocked.profilePictureUrl || undefined} />
                      <AvatarFallback className="bg-red-900/30 text-red-400">
                        <UserX className="h-5 w-5" />
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium text-white">
                        {blocked.displayName || blocked.username || `User #${blocked.blockedUserId}`}
                      </p>
                      {blocked.username && (
                        <p className="text-xs text-[var(--text-3)]">@{blocked.username}</p>
                      )}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => unblockMutation.mutate(blocked.blockedUserId)}
                    disabled={unblockMutation.isPending}
                    className="border-[var(--neon-cyan)]/30 text-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/10"
                  >
                    {unblockMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Unblock"
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Camera className="h-5 w-5 text-[var(--neon-cyan)]" />
            Story Privacy
          </h2>
          
          <div className="space-y-5">
            <div className="space-y-2">
              <Label className="text-[var(--text-2)]">Who can view your stories</Label>
              <Select value={storyVisibility} onValueChange={setStoryVisibility}>
                <SelectTrigger className="bg-[var(--surface-2)] border-[var(--border-soft)] text-white">
                  <SelectValue placeholder="Select story visibility" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="everyone">Everyone</SelectItem>
                  <SelectItem value="followers">Followers Only</SelectItem>
                  <SelectItem value="close_friends">Close Friends Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="text-[var(--text-2)]">Hide Stories From</Label>
              <div className="p-4 bg-[var(--surface-2)] rounded-xl">
                <p className="text-sm text-[var(--text-3)]">
                  {hideStoryFrom.length === 0 
                    ? "No users hidden from your stories" 
                    : `${hideStoryFrom.length} user(s) hidden from your stories`
                  }
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 border-[var(--border-soft)] text-[var(--text-2)]"
                  disabled
                >
                  Manage Hidden List
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            onClick={handleSave}
            disabled={!hasChanges || updatePrivacyMutation.isPending}
            className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {updatePrivacyMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </div>
    </SettingsLayout>
  );
}
