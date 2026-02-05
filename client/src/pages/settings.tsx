import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { deleteAccount, updateUserProfile } from "@/lib/api";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Trash2, AlertTriangle, ArrowLeft, Bell, Eye, Lock, UserPlus, Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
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
import type { User as UserType } from "@shared/schema";

interface FollowRequest {
  id: number;
  followerId: number;
  createdAt: string;
  user: {
    id: number;
    username: string;
    displayName: string | null;
    profilePictureUrl: string | null;
  };
}

export default function Settings() {
  const [, setLocation] = useLocation();
  const { logout } = useAuth();
  const { toast } = useToast();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  const { data: authData, isLoading } = useQuery<{ success: boolean; user: UserType }>({
    queryKey: ['/api/auth/user'],
  });

  const userProfile = authData?.user;

  const { data: followRequestsData } = useQuery<{ success: boolean; requests: FollowRequest[] }>({
    queryKey: ['/api/follow/requests'],
    enabled: !!userProfile,
  });

  const followRequests = followRequestsData?.requests || [];

  const updateApprovalMutation = useMutation({
    mutationFn: (followerApprovalRequired: boolean) => updateUserProfile({ followerApprovalRequired }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({
        title: "Settings Updated",
        description: "Your follower approval settings have been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update settings.",
        variant: "destructive",
      });
    },
  });

  const handleFollowRequest = useMutation({
    mutationFn: async ({ followId, action }: { followId: number; action: 'accept' | 'decline' }) => {
      const res = await apiRequest('PATCH', `/api/follow/requests/${followId}`, { action });
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/follow/counts'] });
      toast({
        title: variables.action === 'accept' ? "Request Accepted" : "Request Declined",
        description: variables.action === 'accept' 
          ? "You have a new follower!" 
          : "Follow request declined.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to process follow request.",
        variant: "destructive",
      });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: (password: string) => deleteAccount(password),
    onSuccess: () => {
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted.",
      });
      logout();
      setLocation('/');
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete account. Please check your password.",
        variant: "destructive",
      });
    },
  });

  const handleDeleteAccount = () => {
    if (!deletePassword) {
      toast({
        title: "Password Required",
        description: "Please enter your password to confirm account deletion.",
        variant: "destructive",
      });
      return;
    }
    deleteAccountMutation.mutate(deletePassword);
  };

  if (isLoading) {
    return (
      <div className="animate-fade-in max-w-2xl mx-auto">
        <Skeleton className="h-8 w-48 mb-6" />
        <div className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => setLocation('/profile')}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
        >
          <ArrowLeft className="h-5 w-5 text-white" />
        </button>
        <h1 className="text-display">Account Settings</h1>
      </div>

      <div className="space-y-6">
        {/* Privacy Settings */}
        <div className="vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="privacy-section">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <Eye className="h-5 w-5 text-cyan-400" />
            Privacy
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">Require Approval for New Followers</p>
                <p className="text-xs text-gray-400">New followers will need your approval before they can follow you</p>
              </div>
              <Switch 
                data-testid="follower-approval-toggle"
                checked={userProfile?.followerApprovalRequired || false}
                onCheckedChange={(checked) => updateApprovalMutation.mutate(checked)}
                disabled={updateApprovalMutation.isPending}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">Ghost Mode</p>
                <p className="text-xs text-gray-400">Hide your presence from other users</p>
              </div>
              <Switch checked={userProfile?.ghostMode || false} disabled />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">Profile Visibility</p>
                <p className="text-xs text-gray-400">Control who can see your profile</p>
              </div>
              <span className="text-sm text-cyan-400 capitalize">{userProfile?.profileVisibility || 'public'}</span>
            </div>
          </div>
        </div>

        {/* Follow Requests */}
        <div className="vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="follow-requests-section">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <UserPlus className="h-5 w-5 text-cyan-400" />
            Follow Requests
            {followRequests.length > 0 && (
              <span className="bg-cyan-500 text-white text-xs px-2 py-0.5 rounded-full ml-2">
                {followRequests.length}
              </span>
            )}
          </h3>
          {followRequests.length === 0 ? (
            <p className="text-sm text-gray-400">No pending follow requests</p>
          ) : (
            <div className="space-y-3">
              {followRequests.map((request) => (
                <div 
                  key={request.id}
                  data-testid={`follow-request-row-${request.id}`}
                  className="flex items-center justify-between p-3 bg-white/5 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={request.user.profilePictureUrl || undefined} />
                      <AvatarFallback className="bg-cyan-600 text-white">
                        {(request.user.displayName || request.user.username).charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium text-white">
                        {request.user.displayName || request.user.username}
                      </p>
                      <p className="text-xs text-gray-400">@{request.user.username}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      data-testid={`follow-request-accept-${request.id}`}
                      size="sm"
                      className="bg-cyan-600 hover:bg-cyan-700 text-white"
                      onClick={() => handleFollowRequest.mutate({ followId: request.id, action: 'accept' })}
                      disabled={handleFollowRequest.isPending}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      data-testid={`follow-request-decline-${request.id}`}
                      size="sm"
                      variant="outline"
                      className="border-red-500/50 text-red-400 hover:bg-red-500/20"
                      onClick={() => handleFollowRequest.mutate({ followId: request.id, action: 'decline' })}
                      disabled={handleFollowRequest.isPending}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Security Settings */}
        <div className="vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="security-section">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <Lock className="h-5 w-5 text-cyan-400" />
            Security
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">Password</p>
                <p className="text-xs text-gray-400">Change your account password</p>
              </div>
              <Button variant="outline" size="sm" disabled>
                Change
              </Button>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="notifications-section">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <Bell className="h-5 w-5 text-cyan-400" />
            Notifications
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">Push Notifications</p>
                <p className="text-xs text-gray-400">Receive notifications about activity</p>
              </div>
              <Switch checked={true} disabled />
            </div>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="vv-glass-v3 vv-glass-card p-5 rounded-2xl border border-red-500/30" data-glass="true" data-testid="danger-zone-section">
          <h3 className="text-title text-red-500 flex items-center gap-2 mb-4">
            <AlertTriangle className="h-5 w-5" />
            Danger Zone
          </h3>
          <p className="text-sm text-gray-400 mb-4">
            Once you delete your account, there is no going back. Please be certain.
          </p>
          <Button
            onClick={() => setShowDeleteDialog(true)}
            className="bg-red-600 hover:bg-red-700 text-white press-scale"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Account
          </Button>
        </div>
      </div>

      {/* Delete Account Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Delete Account
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>Are you sure you want to delete your account? This action is permanent and cannot be undone.</p>
              <p className="text-red-400">All your data, check-ins, stories, matches, and messages will be permanently deleted.</p>
              <div className="pt-2">
                <Label htmlFor="delete-password">Enter your password to confirm</Label>
                <Input
                  id="delete-password"
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Your password"
                  className="mt-2"
                />
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletePassword("")}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              className="bg-red-600 hover:bg-red-700"
              disabled={deleteAccountMutation.isPending}
            >
              {deleteAccountMutation.isPending ? "Deleting..." : "Delete Account"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
