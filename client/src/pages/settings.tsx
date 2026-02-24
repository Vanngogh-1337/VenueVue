import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { deleteAccount, updateUserProfile } from "@/lib/api";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Trash2, AlertTriangle, ArrowLeft, Bell, Eye, Lock, UserPlus, Check, X, Heart, Monitor, ShieldCheck, LifeBuoy, Send, ChevronDown, ChevronUp, RotateCcw, LogOut, Smartphone, Copy, ShieldAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { tryAwardSettingsBadge } from '@/badges/badgeService';
import { featureFlags } from "@/lib/featureFlags";
import { useBeaconStore } from "@/lib/beaconStore";
import { useGraphicsQualityStore, type GraphicsQuality } from "@/lib/graphicsQuality";
import { useOnboardingStore } from "@/lib/onboardingStore";
import OnboardingTour from "@/components/onboarding/OnboardingTour";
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
import TooltipCoachmarks from "@/components/onboarding/TooltipCoachmarks";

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
  const { mode: beaconMode } = useBeaconStore();
  const [showSupportForm, setShowSupportForm] = useState(false);
  const [showMyRequests, setShowMyRequests] = useState(false);
  const [supportForm, setSupportForm] = useState({ name: "", email: "", category: "inquiry", subject: "", message: "" });
  const resetAllOnboarding = useOnboardingStore((s) => s.resetAllOnboarding);
  const globalCompleted = useOnboardingStore((s) => s.globalCompleted);
  const tabSeenCounts = useOnboardingStore((s) => s.tabSeenCounts);
  const [showReplayTour, setShowReplayTour] = useState(false);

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
      tryAwardSettingsBadge();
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

  const updateDatingSettingsMutation = useMutation({
    mutationFn: (data: { datingAgeMin?: number; datingAgeMax?: number; datingDistanceStrict?: boolean }) =>
      updateUserProfile(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      tryAwardSettingsBadge();
      toast({
        title: "Settings Updated",
        description: "Your dating preferences have been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update dating settings.",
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

  const { data: myTicketsData } = useQuery<Array<{ id: number; subject: string; category: string; status: string; createdAt: string }>>({
    queryKey: ['/api/support/my-tickets'],
    enabled: !!userProfile,
  });

  const myTickets = myTicketsData || [];

  const submitSupportMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; category: string; subject: string; message: string }) => {
      const res = await apiRequest('POST', '/api/support/tickets', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/my-tickets'] });
      toast({ title: "Request Submitted", description: "Your support request has been submitted successfully." });
      setSupportForm({ name: userProfile?.displayName || userProfile?.username || "", email: (userProfile as any)?.email || "", category: "inquiry", subject: "", message: "" });
      setShowSupportForm(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to submit support request.", variant: "destructive" });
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

  const handleReplayTour = () => {
    resetAllOnboarding();
    setShowReplayTour(true);
  };

  const handleReplayTourClose = () => {
    setShowReplayTour(false);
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
          className="w-10 h-10 rounded-full bg-muted hover:bg-muted/80 flex items-center justify-center transition-colors"
        >
          <ArrowLeft className="h-5 w-5 text-foreground" />
        </button>
        <h1 className="text-display">Account Settings</h1>
      </div>

      <div className="space-y-6">
        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="privacy-section">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <Eye className="h-5 w-5 text-cyan-400" />
            Privacy
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">Require Approval for New Followers</p>
                <p className="text-xs text-muted-foreground">New followers will need your approval before they can follow you</p>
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
                <p className="text-sm font-medium text-foreground">Ghost Mode</p>
                <p className="text-xs text-muted-foreground">Hide your presence from other users</p>
              </div>
              <Switch checked={userProfile?.ghostMode || false} disabled />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">Profile Visibility</p>
                <p className="text-xs text-muted-foreground">Control who can see your profile</p>
              </div>
              <span className="text-sm text-cyan-400 capitalize">{userProfile?.profileVisibility || 'public'}</span>
            </div>
          </div>
        </div>

        {beaconMode === 'dating' && featureFlags.enableMatchEngineV1 && (
          <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="dating-in-section">
            <h3 className="text-title flex items-center gap-2 mb-4">
              <Heart className="h-5 w-5 text-pink-400" />
              DatingIn
            </h3>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="flex-1">
                  <Label htmlFor="dating-age-min" className="text-sm font-medium text-foreground">Min Age</Label>
                  <Input
                    id="dating-age-min"
                    type="number"
                    min={18}
                    max={99}
                    value={userProfile?.datingAgeMin ?? 18}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 18 && val <= 99) {
                        updateDatingSettingsMutation.mutate({ datingAgeMin: val });
                      }
                    }}
                    className="mt-1"
                    disabled={updateDatingSettingsMutation.isPending}
                  />
                </div>
                <div className="flex-1">
                  <Label htmlFor="dating-age-max" className="text-sm font-medium text-foreground">Max Age</Label>
                  <Input
                    id="dating-age-max"
                    type="number"
                    min={18}
                    max={99}
                    value={userProfile?.datingAgeMax ?? 99}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 18 && val <= 99) {
                        updateDatingSettingsMutation.mutate({ datingAgeMax: val });
                      }
                    }}
                    className="mt-1"
                    disabled={updateDatingSettingsMutation.isPending}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">Strict Distance</p>
                  <p className="text-xs text-muted-foreground">Only show users within a tighter radius</p>
                </div>
                <Switch
                  checked={userProfile?.datingDistanceStrict || false}
                  onCheckedChange={(checked) => updateDatingSettingsMutation.mutate({ datingDistanceStrict: checked })}
                  disabled={updateDatingSettingsMutation.isPending}
                />
              </div>
            </div>
          </div>
        )}

        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="follow-requests-section">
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
            <p className="text-sm text-muted-foreground">No pending follow requests</p>
          ) : (
            <div className="space-y-3">
              {followRequests.map((request) => (
                <div 
                  key={request.id}
                  data-testid={`follow-request-row-${request.id}`}
                  className="flex items-center justify-between p-3 bg-muted rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={request.user.profilePictureUrl || undefined} />
                      <AvatarFallback className="bg-cyan-600 text-white">
                        {(request.user.displayName || request.user.username).charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        {request.user.displayName || request.user.username}
                      </p>
                      <p className="text-xs text-muted-foreground">@{request.user.username}</p>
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

        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="security-section">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <Lock className="h-5 w-5 text-cyan-400" />
            Security
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">Password</p>
                <p className="text-xs text-muted-foreground">Change your account password</p>
              </div>
              <Button variant="outline" size="sm" disabled>
                Change
              </Button>
            </div>
          </div>
        </div>

        <TwoFactorAuthSection />

        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="notifications-section">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <Bell className="h-5 w-5 text-cyan-400" />
            Notifications
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">Push Notifications</p>
                <p className="text-xs text-muted-foreground">Receive notifications about activity</p>
              </div>
              <Switch checked={true} disabled />
            </div>
          </div>
        </div>

        {(userProfile?.isAdmin || userProfile?.role === 'venue_owner' || userProfile?.role === 'super_admin' || userProfile?.role === 'org_admin' || userProfile?.role === 'moderator') && (
          <Link href="/admin" data-testid="settings-admin-link">
            <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl cursor-pointer hover:bg-white/5 transition-colors" data-glass="true">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-cyan-400" />
                <div>
                  <p className="text-sm font-medium text-foreground">Admin Dashboard</p>
                  <p className="text-xs text-muted-foreground">Access the admin control panel</p>
                </div>
              </div>
            </div>
          </Link>
        )}

        {featureFlags.graphicsQualityV1 && (
          <GraphicsQualitySection />
        )}

        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="help-support-section">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <LifeBuoy className="h-5 w-5 text-cyan-400" />
            Help & Support
          </h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-foreground">Contact Us</p>
              <a href="mailto:support@venuevue.social" className="text-sm text-cyan-400 hover:underline">support@venuevue.social</a>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setShowSupportForm(!showSupportForm);
                if (!showSupportForm && userProfile) {
                  setSupportForm(prev => ({
                    ...prev,
                    name: prev.name || userProfile.displayName || userProfile.username || "",
                    email: prev.email || (userProfile as any)?.email || "",
                  }));
                }
              }}
              className="flex items-center gap-2"
            >
              <Send className="h-4 w-4" />
              Submit a Request
              {showSupportForm ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>

            {showSupportForm && (
              <div className="space-y-3 pt-2">
                <div>
                  <Label htmlFor="support-name" className="text-sm font-medium text-foreground">Name</Label>
                  <Input
                    id="support-name"
                    value={supportForm.name}
                    onChange={(e) => setSupportForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Your name"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="support-email" className="text-sm font-medium text-foreground">Email</Label>
                  <Input
                    id="support-email"
                    type="email"
                    value={supportForm.email}
                    onChange={(e) => setSupportForm(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="Your email"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="support-category" className="text-sm font-medium text-foreground">Category</Label>
                  <select
                    id="support-category"
                    value={supportForm.category}
                    onChange={(e) => setSupportForm(prev => ({ ...prev, category: e.target.value }))}
                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="report">Report</option>
                    <option value="complaint">Complaint</option>
                    <option value="inquiry">Inquiry</option>
                    <option value="feedback">Feedback</option>
                    <option value="bug">Bug Report</option>
                    <option value="feature_request">Feature Request</option>
                    <option value="account">Account Issue</option>
                    <option value="billing">Billing</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="support-subject" className="text-sm font-medium text-foreground">Subject</Label>
                  <Input
                    id="support-subject"
                    value={supportForm.subject}
                    onChange={(e) => setSupportForm(prev => ({ ...prev, subject: e.target.value }))}
                    placeholder="Subject"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="support-message" className="text-sm font-medium text-foreground">Message</Label>
                  <textarea
                    id="support-message"
                    value={supportForm.message}
                    onChange={(e) => setSupportForm(prev => ({ ...prev, message: e.target.value }))}
                    placeholder="Describe your issue or request..."
                    rows={4}
                    className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                  />
                </div>
                <Button
                  onClick={() => submitSupportMutation.mutate(supportForm)}
                  disabled={submitSupportMutation.isPending || !supportForm.subject || !supportForm.message}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white"
                >
                  {submitSupportMutation.isPending ? "Submitting..." : "Submit"}
                </Button>
              </div>
            )}

            <div className="pt-2">
              <button
                onClick={() => setShowMyRequests(!showMyRequests)}
                className="flex items-center gap-2 text-sm font-medium text-foreground hover:text-cyan-400 transition-colors"
              >
                My Requests
                {showMyRequests ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showMyRequests && (
                <div className="mt-3 space-y-2">
                  {myTickets.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No previous requests</p>
                  ) : (
                    myTickets.map((ticket) => (
                      <div key={ticket.id} className="p-3 bg-muted rounded-lg">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-sm font-medium text-foreground truncate">{ticket.subject}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full ${
                            ticket.status === 'open' ? 'bg-yellow-500/20 text-yellow-400' :
                            ticket.status === 'in_progress' ? 'bg-blue-500/20 text-blue-400' :
                            ticket.status === 'resolved' ? 'bg-green-500/20 text-green-400' :
                            'bg-gray-500/20 text-gray-400'
                          }`}>
                            {ticket.status === 'in_progress' ? 'In Progress' : ticket.status.charAt(0).toUpperCase() + ticket.status.slice(1)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400">
                            {ticket.category === 'bug' ? 'Bug Report' :
                             ticket.category === 'feature_request' ? 'Feature Request' :
                             ticket.category === 'account' ? 'Account Issue' :
                             ticket.category.charAt(0).toUpperCase() + ticket.category.slice(1)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(ticket.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-border">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-medium">App Walkthrough</h4>
                  <p className="text-xs text-muted-foreground">
                    {globalCompleted ? 'Walkthrough completed' : 'Not started yet'}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={handleReplayTour}>
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Replay
                </Button>
              </div>
            </div>
          </div>
        </div>

        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true">
          <h3 className="text-title flex items-center gap-2 mb-4">
            <LogOut className="h-5 w-5 text-[var(--neon-cyan)]" />
            Sign Out
          </h3>
          <p className="text-sm text-muted-foreground mb-4">
            Sign out of your account on this device.
          </p>
          <Button
            onClick={async () => {
              try {
                const { checkOut } = await import("@/lib/api");
                await checkOut();
                await logout();
                toast({ title: "Signed Out", description: "You have been signed out successfully." });
              } catch (e) {
                toast({ title: "Error", description: "Failed to sign out. Please try again.", variant: "destructive" });
              }
            }}
            variant="outline"
            className="border-red-500/30 text-red-400 hover:bg-red-500/10 press-scale"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>

        <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl border border-red-500/30" data-glass="true" data-testid="danger-zone-section">
          <h3 className="text-title text-red-500 flex items-center gap-2 mb-4">
            <AlertTriangle className="h-5 w-5" />
            Danger Zone
          </h3>
          <p className="text-sm text-muted-foreground mb-4">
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
      <OnboardingTour 
        show={showReplayTour} 
        onClose={handleReplayTourClose}
        onNavigate={(path) => { handleReplayTourClose(); setLocation(path); }}
      />
      <TooltipCoachmarks tabKey="settings" />
    </div>
  );
}

function TwoFactorAuthSection() {
  const { toast } = useToast();
  const [setupData, setSetupData] = useState<{ secret: string; qrCode: string; otpauth: string } | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [showDisableForm, setShowDisableForm] = useState(false);

  const { data: statusData, isLoading } = useQuery<{ enabled: boolean }>({
    queryKey: ['/api/2fa/status'],
  });

  const is2FAEnabled = statusData?.enabled ?? false;

  const setupMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/2fa/setup');
      return res.json();
    },
    onSuccess: (data) => {
      setSetupData(data);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to start 2FA setup.", variant: "destructive" });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await apiRequest('POST', '/api/2fa/verify', { code });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.backupCodes) {
        setBackupCodes(data.backupCodes);
      }
      setSetupData(null);
      setVerifyCode("");
      queryClient.invalidateQueries({ queryKey: ['/api/2fa/status'] });
      toast({ title: "2FA Enabled", description: "Two-factor authentication has been enabled successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Verification Failed", description: error.message || "Invalid verification code. Please try again.", variant: "destructive" });
    },
  });

  const disableMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await apiRequest('POST', '/api/2fa/disable', { code });
      return res.json();
    },
    onSuccess: () => {
      setShowDisableForm(false);
      setDisableCode("");
      queryClient.invalidateQueries({ queryKey: ['/api/2fa/status'] });
      toast({ title: "2FA Disabled", description: "Two-factor authentication has been disabled." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to disable 2FA. Check your code.", variant: "destructive" });
    },
  });

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({ title: "Copied", description: "Copied to clipboard." });
    });
  };

  if (isLoading) {
    return (
      <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true">
        <Skeleton className="h-6 w-48 mb-4" />
        <Skeleton className="h-4 w-full" />
      </div>
    );
  }

  return (
    <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="2fa-section">
      <h3 className="text-title flex items-center gap-2 mb-4">
        <Smartphone className="h-5 w-5 text-cyan-400" />
        Two-Factor Authentication
        <span className={`text-xs px-2 py-0.5 rounded-full ml-2 ${is2FAEnabled ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>
          {is2FAEnabled ? 'Enabled' : 'Disabled'}
        </span>
      </h3>

      {!is2FAEnabled && !setupData && !backupCodes && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Add an extra layer of security to your account by enabling two-factor authentication.
          </p>
          <Button
            onClick={() => setupMutation.mutate()}
            disabled={setupMutation.isPending}
            className="bg-cyan-600 hover:bg-cyan-700 text-white"
          >
            <ShieldAlert className="h-4 w-4 mr-2" />
            {setupMutation.isPending ? "Setting up..." : "Enable 2FA"}
          </Button>
        </div>
      )}

      {setupData && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Scan the QR code below with your authenticator app (Google Authenticator, Authy, etc.)
          </p>
          <div className="flex justify-center p-4 bg-white rounded-xl">
            <img src={setupData.qrCode} alt="2FA QR Code" className="w-48 h-48" />
          </div>
          <div className="space-y-2">
            <Label className="text-sm font-medium text-foreground">Manual Entry Key</Label>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-xs font-mono bg-muted p-2 rounded-lg text-cyan-400 break-all select-all">
                {setupData.secret}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyToClipboard(setupData.secret)}
              >
                <Copy className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="2fa-verify-code" className="text-sm font-medium text-foreground">Verification Code</Label>
            <div className="flex items-center gap-2">
              <Input
                id="2fa-verify-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit code"
                className="font-mono tracking-widest"
              />
              <Button
                onClick={() => verifyMutation.mutate(verifyCode)}
                disabled={verifyMutation.isPending || verifyCode.length !== 6}
                className="bg-cyan-600 hover:bg-cyan-700 text-white"
              >
                {verifyMutation.isPending ? "Verifying..." : "Verify"}
              </Button>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setSetupData(null); setVerifyCode(""); }}
            className="text-muted-foreground"
          >
            Cancel
          </Button>
        </div>
      )}

      {backupCodes && (
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
            <p className="text-sm font-medium text-yellow-400 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Save Your Backup Codes
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Store these codes in a safe place. Each code can only be used once if you lose access to your authenticator app.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {backupCodes.map((code, i) => (
              <code key={i} className="text-sm font-mono bg-muted p-2 rounded-lg text-center text-foreground select-all">
                {code}
              </code>
            ))}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => copyToClipboard(backupCodes.join('\n'))}
            >
              <Copy className="h-4 w-4 mr-2" />
              Copy All
            </Button>
            <Button
              size="sm"
              onClick={() => setBackupCodes(null)}
              className="bg-cyan-600 hover:bg-cyan-700 text-white"
            >
              Done
            </Button>
          </div>
        </div>
      )}

      {is2FAEnabled && !showDisableForm && !backupCodes && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Your account is protected with two-factor authentication.
          </p>
          <Button
            variant="outline"
            onClick={() => setShowDisableForm(true)}
            className="border-red-500/30 text-red-400 hover:bg-red-500/10"
          >
            Disable 2FA
          </Button>
        </div>
      )}

      {showDisableForm && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Enter your authenticator code to disable two-factor authentication.
          </p>
          <div className="flex items-center gap-2">
            <Input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              value={disableCode}
              onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, ''))}
              placeholder="Enter 6-digit code"
              className="font-mono tracking-widest"
            />
            <Button
              onClick={() => disableMutation.mutate(disableCode)}
              disabled={disableMutation.isPending || disableCode.length !== 6}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {disableMutation.isPending ? "Disabling..." : "Confirm Disable"}
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setShowDisableForm(false); setDisableCode(""); }}
            className="text-muted-foreground"
          >
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

function GraphicsQualitySection() {
  const { quality, setQuality } = useGraphicsQualityStore();
  const tiers: { value: GraphicsQuality; label: string; desc: string }[] = [
    { value: 'low', label: 'Low', desc: 'Less blur, simpler effects' },
    { value: 'balanced', label: 'Balanced', desc: 'Default glass quality' },
    { value: 'high', label: 'High', desc: 'Maximum glass depth' },
  ];

  return (
    <div className="vv-glass vv-glass-v3 vv-glass-card p-5 rounded-2xl" data-glass="true" data-testid="graphics-quality-section">
      <h3 className="text-title flex items-center gap-2 mb-4">
        <Monitor className="h-5 w-5 text-cyan-400" />
        Graphics Quality
      </h3>
      <div className="space-y-2">
        {tiers.map((tier) => (
          <button
            key={tier.value}
            onClick={() => setQuality(tier.value)}
            className={`w-full flex items-center justify-between p-3 rounded-xl transition-all ${
              quality === tier.value
                ? 'bg-cyan-500/15 border border-cyan-400/30'
                : 'bg-white/5 border border-white/10 hover:bg-white/10'
            }`}
          >
            <div className="text-left">
              <p className="text-sm font-medium text-foreground">{tier.label}</p>
              <p className="text-xs text-muted-foreground">{tier.desc}</p>
            </div>
            {quality === tier.value && (
              <div className="w-5 h-5 rounded-full bg-cyan-500 flex items-center justify-center">
                <Check className="h-3 w-3 text-white" />
              </div>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
