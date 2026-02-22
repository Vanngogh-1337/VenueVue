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
  MapPin,
  Lock,
} from "lucide-react";
import type { User as UserType, BlockedUser } from "@shared/schema";

interface BlockedUserWithDetails extends BlockedUser {
  username?: string;
  displayName?: string;
  profilePictureUrl?: string;
}

export default function PrivacySettings() {
  const { toast } = useToast();

  const [accountPrivate, setAccountPrivate] = useState(true);
  const [storyPrivacy, setStoryPrivacy] = useState("followers");
  const [checkinVisibility, setCheckinVisibility] = useState("mutuals");
  const [dmPolicy, setDmPolicy] = useState("requests");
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
      setAccountPrivate(userProfile.accountPrivate ?? true);
      setStoryPrivacy(userProfile.storyPrivacy || "followers");
      setCheckinVisibility(userProfile.checkinVisibility || "mutuals");
      setDmPolicy(userProfile.dmPolicy || "requests");
    }
  }, [userProfile]);

  const hasChanges = useMemo(() => {
    if (!userProfile) return false;
    return (
      accountPrivate !== (userProfile.accountPrivate ?? true) ||
      storyPrivacy !== (userProfile.storyPrivacy || "followers") ||
      checkinVisibility !== (userProfile.checkinVisibility || "mutuals") ||
      dmPolicy !== (userProfile.dmPolicy || "requests")
    );
  }, [accountPrivate, storyPrivacy, checkinVisibility, dmPolicy, userProfile]);

  const updatePrivacyMutation = useMutation({
    mutationFn: (data: {
      accountPrivate?: boolean;
      storyPrivacy?: string;
      checkinVisibility?: string;
      dmPolicy?: string;
    }) => updateUserProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({
        title: "Privacy Settings Updated",
        description: "Your privacy preferences have been saved.",
      });
    },
    onError: (error: Error) => {
      if (userProfile) {
        setAccountPrivate(userProfile.accountPrivate ?? true);
        setStoryPrivacy(userProfile.storyPrivacy || "followers");
        setCheckinVisibility(userProfile.checkinVisibility || "mutuals");
        setDmPolicy(userProfile.dmPolicy || "requests");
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
      accountPrivate,
      storyPrivacy,
      checkinVisibility,
      dmPolicy,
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
            <Lock className="h-5 w-5 text-[var(--neon-cyan)]" />
            Account Privacy
          </h2>

          <div className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl">
            <div className="flex-1">
              <p className="text-sm font-medium text-white">Private Account</p>
              <p className="text-xs text-[var(--text-3)]">
                {accountPrivate
                  ? "Only approved followers can see your full profile and content. New followers require your approval."
                  : "Anyone can follow you and see your profile without approval."}
              </p>
            </div>
            <Switch
              checked={accountPrivate}
              onCheckedChange={setAccountPrivate}
            />
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Camera className="h-5 w-5 text-[var(--neon-cyan)]" />
            Story Privacy
          </h2>

          <div className="space-y-2">
            <Label className="text-[var(--text-2)]">Who can view your stories</Label>
            <Select value={storyPrivacy} onValueChange={setStoryPrivacy}>
              <SelectTrigger className="bg-[var(--surface-2)] border-[var(--border-soft)] text-white">
                <SelectValue placeholder="Select story visibility" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="private">Private (Only You)</SelectItem>
                <SelectItem value="followers">Followers Only</SelectItem>
                <SelectItem value="mutuals">Mutuals Only</SelectItem>
                <SelectItem value="public">Public (Everyone)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-[var(--text-3)]">
              {storyPrivacy === "private" && "Only you can see your stories."}
              {storyPrivacy === "followers" && "Only people who follow you can see your stories."}
              {storyPrivacy === "mutuals" && "Only people you both follow each other with can see your stories."}
              {storyPrivacy === "public" && "Anyone on VenueVue can see your stories."}
            </p>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <MapPin className="h-5 w-5 text-[var(--neon-cyan)]" />
            Check-in Visibility
          </h2>

          <div className="space-y-2">
            <Label className="text-[var(--text-2)]">Show my check-ins to</Label>
            <Select value={checkinVisibility} onValueChange={setCheckinVisibility}>
              <SelectTrigger className="bg-[var(--surface-2)] border-[var(--border-soft)] text-white">
                <SelectValue placeholder="Select check-in visibility" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nobody">Nobody</SelectItem>
                <SelectItem value="mutuals">Mutuals Only</SelectItem>
                <SelectItem value="followers">Followers</SelectItem>
                <SelectItem value="everyone">Everyone</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-[var(--text-3)]">
              {checkinVisibility === "nobody" && "No one can see where you're checked in."}
              {checkinVisibility === "mutuals" && "Only mutual followers can see your check-ins."}
              {checkinVisibility === "followers" && "Your followers can see where you're checked in."}
              {checkinVisibility === "everyone" && "Anyone can see where you're checked in."}
            </p>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <MessageSquare className="h-5 w-5 text-[var(--neon-cyan)]" />
            Direct Messages
          </h2>

          <div className="space-y-2">
            <Label className="text-[var(--text-2)]">Allow DMs from</Label>
            <Select value={dmPolicy} onValueChange={setDmPolicy}>
              <SelectTrigger className="bg-[var(--surface-2)] border-[var(--border-soft)] text-white">
                <SelectValue placeholder="Select DM policy" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nobody">Nobody</SelectItem>
                <SelectItem value="requests">Requests Only</SelectItem>
                <SelectItem value="mutuals">Mutuals Only</SelectItem>
                <SelectItem value="everyone">Everyone</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-[var(--text-3)]">
              {dmPolicy === "nobody" && "No one can send you direct messages."}
              {dmPolicy === "requests" && "Anyone can send a message request. You'll approve before they can message you."}
              {dmPolicy === "mutuals" && "Only mutual followers can message you directly."}
              {dmPolicy === "everyone" && "Anyone can send you direct messages."}
            </p>
          </div>
        </div>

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
