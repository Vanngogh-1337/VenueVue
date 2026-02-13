import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Settings, Bell, Shield, Database, Users, MapPin, BookOpen, Heart, Trash2, Download, Key, LogOut, Loader2, Check, Monitor, Sun, Moon, ToggleRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface AdminSettings {
  platformName: string;
  defaultTheme: string;
  registrationEnabled: string;
  maintenanceMode: string;
  emailNotifications: string;
  pushNotifications: string;
  notificationFrequency: string;
  twoFactorEnabled: string;
}

interface SessionInfo {
  sessionId: string;
  loginTime: string;
  ip: string;
  userAgent: string;
}

interface DetailedStats {
  totalUsers: number;
  totalVenues: number;
  totalStories: number;
  totalMatches: number;
  totalReports: number;
  pendingReports: number;
}

interface RemoteFlagsResponse {
  success: boolean;
  flags: Record<string, boolean>;
}

export default function AdminSettings() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [localSettings, setLocalSettings] = useState<Partial<AdminSettings>>({});
  const [showDisableDialog, setShowDisableDialog] = useState(false);

  const { data: settings, isLoading: settingsLoading } = useQuery<AdminSettings>({
    queryKey: ['/api/admin/settings'],
  });

  const { data: sessionInfo, isLoading: sessionLoading } = useQuery<SessionInfo>({
    queryKey: ['/api/admin/session-info'],
  });

  const { data: stats, isLoading: statsLoading } = useQuery<DetailedStats>({
    queryKey: ['/api/admin/stats/detailed'],
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (updates: Partial<AdminSettings>) => {
      const res = await apiRequest('PATCH', '/api/admin/settings', updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/settings'] });
      toast({ title: "Settings updated", description: "Your changes have been saved." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update settings", variant: "destructive" });
    },
  });

  const clearStoriesMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/admin/actions/clear-expired-stories');
      return res.json();
    },
    onSuccess: (data: { deletedCount: number }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/stats/detailed'] });
      toast({ title: "Stories cleared", description: `Removed ${data.deletedCount} expired stories.` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to clear stories", variant: "destructive" });
    },
  });

  const clearNotificationsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/admin/actions/clear-old-notifications');
      return res.json();
    },
    onSuccess: (data: { deletedCount: number }) => {
      toast({ title: "Notifications cleared", description: `Removed ${data.deletedCount} old notifications.` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to clear notifications", variant: "destructive" });
    },
  });

  const [broadcastMessage, setBroadcastMessage] = useState('');

  const broadcastMutation = useMutation({
    mutationFn: async (message: string) => {
      const res = await apiRequest('POST', '/api/admin/broadcast', { message });
      return res.json();
    },
    onSuccess: (data: { sentCount: number }) => {
      toast({ title: "Broadcast sent!", description: `Message delivered to ${data.sentCount} users.` });
      setBroadcastMessage('');
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send broadcast", variant: "destructive" });
    },
  });

  const clearTokensMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/admin/actions/clear-password-tokens');
      return res.json();
    },
    onSuccess: (data: { deletedCount: number }) => {
      toast({ title: "Tokens cleared", description: `Removed ${data.deletedCount} password reset tokens.` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to clear tokens", variant: "destructive" });
    },
  });

  const forceLogoutMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/admin/actions/force-logout-all');
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Logout triggered", description: "All users will be logged out on their next request." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to trigger logout", variant: "destructive" });
    },
  });

  const { data: remoteFlags, isLoading: remoteFlagsLoading } = useQuery<RemoteFlagsResponse>({
    queryKey: ['/api/remote-flags'],
  });

  const toggleRemoteFlagMutation = useMutation({
    mutationFn: async ({ key, isEnabled }: { key: string; isEnabled: boolean }) => {
      const res = await apiRequest('PATCH', `/api/admin/remote-flags/${key}`, { isEnabled });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['/api/remote-flags'] });
      toast({ title: "Remote flag updated", description: "The flag has been toggled successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update remote flag", variant: "destructive" });
    },
  });

  const placeShadowEnabled = remoteFlags?.flags?.placeShadowVenuesEnabled ?? false;

  const getCurrentValue = (key: keyof AdminSettings): string => {
    return localSettings[key] ?? settings?.[key] ?? '';
  };

  const getBoolValue = (key: keyof AdminSettings): boolean => {
    const value = getCurrentValue(key);
    return value === 'true';
  };

  const handleToggle = (key: keyof AdminSettings, value: boolean) => {
    const strValue = String(value);
    setLocalSettings(prev => ({ ...prev, [key]: strValue }));
    updateSettingsMutation.mutate({ [key]: strValue });
  };

  const handleSelectChange = (key: keyof AdminSettings, value: string) => {
    setLocalSettings(prev => ({ ...prev, [key]: value }));
    updateSettingsMutation.mutate({ [key]: value });
  };

  const handleInputChange = (key: keyof AdminSettings, value: string) => {
    setLocalSettings(prev => ({ ...prev, [key]: value }));
  };

  const handleInputBlur = (key: keyof AdminSettings) => {
    const value = localSettings[key];
    if (value !== undefined && value !== settings?.[key]) {
      updateSettingsMutation.mutate({ [key]: value });
    }
  };

  const exportData = () => {
    const exportData = {
      exportedAt: new Date().toISOString(),
      settings: settings,
      stats: stats,
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `venuevue-admin-export-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "Export complete", description: "System data has been downloaded." });
  };

  return (
    <div className="space-y-6 vv-trim-frame">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Notifications Settings Card */}
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Bell className="h-5 w-5 text-[var(--neon-cyan)]" />
              Notifications
            </CardTitle>
            <CardDescription className="text-[var(--text-muted)]">
              Configure admin notification preferences
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {settingsLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="email-notifications" className="text-[var(--text-1)]">
                      Email Notifications
                    </Label>
                    <p className="text-sm text-[var(--text-muted)]">Receive admin alerts via email</p>
                  </div>
                  <Switch
                    id="email-notifications"
                    data-testid="admin-settings-notifications-email"
                    checked={getBoolValue('emailNotifications')}
                    onCheckedChange={(checked) => handleToggle('emailNotifications', checked)}
                    disabled={updateSettingsMutation.isPending}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="push-notifications" className="text-[var(--text-1)]">
                      Push Notifications
                    </Label>
                    <p className="text-sm text-[var(--text-muted)]">Real-time browser alerts</p>
                  </div>
                  <Switch
                    id="push-notifications"
                    data-testid="admin-settings-notifications-push"
                    checked={getBoolValue('pushNotifications')}
                    onCheckedChange={(checked) => handleToggle('pushNotifications', checked)}
                    disabled={updateSettingsMutation.isPending}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notification-frequency" className="text-[var(--text-1)]">
                    Notification Frequency
                  </Label>
                  <Select
                    value={getCurrentValue('notificationFrequency') || 'immediate'}
                    onValueChange={(value) => handleSelectChange('notificationFrequency', value)}
                    disabled={updateSettingsMutation.isPending}
                  >
                    <SelectTrigger className="w-full bg-[var(--surface-1)] border-[var(--border-soft)]">
                      <SelectValue placeholder="Select frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="immediate">Immediate</SelectItem>
                      <SelectItem value="hourly">Hourly Digest</SelectItem>
                      <SelectItem value="daily">Daily Digest</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </>
            )}

            <div className="border-t border-[var(--border-soft)] pt-4 mt-4 space-y-3">
              <Label className="text-[var(--text-1)] font-medium">Broadcast to All Users</Label>
              <p className="text-xs text-[var(--text-muted)]">Send a push notification and inbox message from VenueVue to every user</p>
              <div className="flex gap-2">
                <Input
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Type your broadcast message..."
                  maxLength={500}
                  className="flex-1 bg-[var(--surface-1)] border-[var(--border-soft)] text-[var(--text-1)]"
                  data-testid="broadcast-input"
                />
                <Button
                  onClick={() => broadcastMutation.mutate(broadcastMessage)}
                  disabled={broadcastMutation.isPending || !broadcastMessage.trim()}
                  className="bg-pink-500 hover:bg-pink-600 text-white whitespace-nowrap"
                  data-testid="broadcast-send-btn"
                >
                  {broadcastMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-1" />
                  ) : (
                    <Bell className="h-4 w-4 mr-1" />
                  )}
                  Send
                </Button>
              </div>
              <p className="text-[10px] text-[var(--text-muted)]">{broadcastMessage.length}/500 characters</p>
            </div>
          </CardContent>
        </Card>

        {/* Security Settings Card */}
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Shield className="h-5 w-5 text-[var(--neon-purple)]" />
              Security
            </CardTitle>
            <CardDescription className="text-[var(--text-muted)]">
              Session and security management
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Session Info */}
            <div className="space-y-3 p-4 rounded-lg bg-[var(--surface-1)] border border-[var(--border-soft)]">
              <h4 className="text-sm font-medium text-[var(--text-1)]">Current Session</h4>
              {sessionLoading ? (
                <Skeleton className="h-16 w-full" />
              ) : (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Login Time:</span>
                    <span className="text-[var(--text-2)]">
                      {sessionInfo?.loginTime ? new Date(sessionInfo.loginTime).toLocaleString() : 'Unknown'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">IP Address:</span>
                    <span className="text-[var(--text-2)]">{sessionInfo?.ip || 'Unknown'}</span>
                  </div>
                </div>
              )}
            </div>

            {/* 2FA Status */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="two-factor" className="text-[var(--text-1)]">
                  Two-Factor Authentication
                </Label>
                <p className="text-sm text-[var(--text-muted)]">Extra security for admin accounts</p>
              </div>
              <div className="flex items-center gap-2">
                {settingsLoading ? (
                  <Skeleton className="h-6 w-12" />
                ) : (
                  <>
                    <Badge variant={getBoolValue('twoFactorEnabled') ? 'default' : 'secondary'}>
                      {getBoolValue('twoFactorEnabled') ? 'Enabled' : 'Disabled'}
                    </Badge>
                    <Switch
                      id="two-factor"
                      checked={getBoolValue('twoFactorEnabled')}
                      onCheckedChange={(checked) => handleToggle('twoFactorEnabled', checked)}
                      disabled={updateSettingsMutation.isPending}
                    />
                  </>
                )}
              </div>
            </div>

            {/* Security Actions */}
            <div className="space-y-3">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="w-full justify-start gap-2 border-orange-500/30 text-orange-500 hover:bg-orange-500/10">
                    <LogOut className="h-4 w-4" />
                    Force Logout All Users
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-[var(--surface-2)] border-[var(--border-soft)]">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-[var(--text-1)]">Force Logout All Users?</AlertDialogTitle>
                    <AlertDialogDescription className="text-[var(--text-muted)]">
                      This will invalidate all user sessions. All users (including you) will need to log in again.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-[var(--surface-1)] border-[var(--border-soft)]">Cancel</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={() => forceLogoutMutation.mutate()}
                      className="bg-orange-600 hover:bg-orange-700"
                    >
                      {forceLogoutMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Force Logout'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="w-full justify-start gap-2 border-red-500/30 text-red-500 hover:bg-red-500/10">
                    <Key className="h-4 w-4" />
                    Clear All Password Reset Tokens
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-[var(--surface-2)] border-[var(--border-soft)]">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-[var(--text-1)]">Clear Password Reset Tokens?</AlertDialogTitle>
                    <AlertDialogDescription className="text-[var(--text-muted)]">
                      This will invalidate all pending password reset links. Use this during security incidents.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-[var(--surface-1)] border-[var(--border-soft)]">Cancel</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={() => clearTokensMutation.mutate()}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      {clearTokensMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Clear Tokens'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>

        {/* Data Management Card */}
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Database className="h-5 w-5 text-[var(--neon-magenta)]" />
              Data Management
            </CardTitle>
            <CardDescription className="text-[var(--text-muted)]">
              Database statistics and maintenance
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Database Stats */}
            <div className="grid grid-cols-2 gap-3">
              {statsLoading ? (
                <>
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                  <Skeleton className="h-20" />
                </>
              ) : (
                <>
                  <div className="p-3 rounded-lg bg-[var(--surface-1)] border border-[var(--border-soft)]">
                    <div className="flex items-center gap-2 text-[var(--text-muted)] text-xs mb-1">
                      <Users className="h-3 w-3" /> Users
                    </div>
                    <div className="text-2xl font-bold text-[var(--neon-cyan)]">{stats?.totalUsers ?? 0}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--surface-1)] border border-[var(--border-soft)]">
                    <div className="flex items-center gap-2 text-[var(--text-muted)] text-xs mb-1">
                      <MapPin className="h-3 w-3" /> Venues
                    </div>
                    <div className="text-2xl font-bold text-[var(--neon-purple)]">{stats?.totalVenues ?? 0}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--surface-1)] border border-[var(--border-soft)]">
                    <div className="flex items-center gap-2 text-[var(--text-muted)] text-xs mb-1">
                      <BookOpen className="h-3 w-3" /> Stories
                    </div>
                    <div className="text-2xl font-bold text-[var(--neon-magenta)]">{stats?.totalStories ?? 0}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-[var(--surface-1)] border border-[var(--border-soft)]">
                    <div className="flex items-center gap-2 text-[var(--text-muted)] text-xs mb-1">
                      <Heart className="h-3 w-3" /> Matches
                    </div>
                    <div className="text-2xl font-bold text-pink-500">{stats?.totalMatches ?? 0}</div>
                  </div>
                </>
              )}
            </div>

            {/* Data Actions */}
            <div className="space-y-3">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    className="w-full justify-start gap-2 border-[var(--border-soft)]"
                    data-testid="admin-settings-clear-stories-btn"
                  >
                    <Trash2 className="h-4 w-4" />
                    Clear Expired Stories
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-[var(--surface-2)] border-[var(--border-soft)]">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-[var(--text-1)]">Clear Expired Stories?</AlertDialogTitle>
                    <AlertDialogDescription className="text-[var(--text-muted)]">
                      This will permanently delete all stories that have passed their expiration date.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-[var(--surface-1)] border-[var(--border-soft)]">Cancel</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={() => clearStoriesMutation.mutate()}
                      className="bg-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/80"
                    >
                      {clearStoriesMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Clear Stories'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button 
                    variant="outline" 
                    className="w-full justify-start gap-2 border-[var(--border-soft)]"
                    data-testid="admin-settings-clear-notifications-btn"
                  >
                    <Bell className="h-4 w-4" />
                    Clear Old Notifications (30+ days)
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent className="bg-[var(--surface-2)] border-[var(--border-soft)]">
                  <AlertDialogHeader>
                    <AlertDialogTitle className="text-[var(--text-1)]">Clear Old Notifications?</AlertDialogTitle>
                    <AlertDialogDescription className="text-[var(--text-muted)]">
                      This will permanently delete all notifications older than 30 days.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel className="bg-[var(--surface-1)] border-[var(--border-soft)]">Cancel</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={() => clearNotificationsMutation.mutate()}
                      className="bg-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/80"
                    >
                      {clearNotificationsMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Clear Notifications'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>

              <Button 
                variant="outline" 
                className="w-full justify-start gap-2 border-[var(--neon-cyan)]/30 text-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/10"
                onClick={exportData}
              >
                <Download className="h-4 w-4" />
                Export System Data (JSON)
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* General Settings Card */}
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Settings className="h-5 w-5 text-green-400" />
              General
            </CardTitle>
            <CardDescription className="text-[var(--text-muted)]">
              Platform-wide configuration
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {settingsLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <>
                {/* Platform Name */}
                <div className="space-y-2">
                  <Label htmlFor="platform-name" className="text-[var(--text-1)]">
                    Platform Name
                  </Label>
                  <Input
                    id="platform-name"
                    value={localSettings.platformName ?? settings?.platformName ?? 'VenueVue'}
                    onChange={(e) => handleInputChange('platformName', e.target.value)}
                    onBlur={() => handleInputBlur('platformName')}
                    className="vv-glass-input bg-[var(--surface-1)] border-[var(--border-soft)]"
                    disabled={updateSettingsMutation.isPending}
                  />
                </div>

                {/* Default Theme */}
                <div className="space-y-2">
                  <Label htmlFor="default-theme" className="text-[var(--text-1)]">
                    Default Theme
                  </Label>
                  <Select
                    value={getCurrentValue('defaultTheme') || 'system'}
                    onValueChange={(value) => handleSelectChange('defaultTheme', value)}
                    disabled={updateSettingsMutation.isPending}
                  >
                    <SelectTrigger className="w-full bg-[var(--surface-1)] border-[var(--border-soft)]">
                      <SelectValue placeholder="Select theme" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="system">
                        <div className="flex items-center gap-2">
                          <Monitor className="h-4 w-4" /> System
                        </div>
                      </SelectItem>
                      <SelectItem value="light">
                        <div className="flex items-center gap-2">
                          <Sun className="h-4 w-4" /> Light
                        </div>
                      </SelectItem>
                      <SelectItem value="dark">
                        <div className="flex items-center gap-2">
                          <Moon className="h-4 w-4" /> Dark
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Registration Toggle */}
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="registration-enabled" className="text-[var(--text-1)]">
                      Registration Enabled
                    </Label>
                    <p className="text-sm text-[var(--text-muted)]">Allow new users to sign up</p>
                  </div>
                  <Switch
                    id="registration-enabled"
                    data-testid="admin-settings-registration-toggle"
                    checked={getBoolValue('registrationEnabled')}
                    onCheckedChange={(checked) => handleToggle('registrationEnabled', checked)}
                    disabled={updateSettingsMutation.isPending}
                  />
                </div>

                {/* Maintenance Mode Toggle */}
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="maintenance-mode" className="text-[var(--text-1)]">
                      Maintenance Mode
                    </Label>
                    <p className="text-sm text-[var(--text-muted)]">Show maintenance page to non-admins</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {getBoolValue('maintenanceMode') && (
                      <Badge variant="destructive" className="animate-pulse">Active</Badge>
                    )}
                    <Switch
                      id="maintenance-mode"
                      data-testid="admin-settings-maintenance-toggle"
                      checked={getBoolValue('maintenanceMode')}
                      onCheckedChange={(checked) => handleToggle('maintenanceMode', checked)}
                      disabled={updateSettingsMutation.isPending}
                    />
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Platform Controls Card - Remote Flags */}
      <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
        <CardHeader>
          <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
            <ToggleRight className="h-5 w-5 text-[var(--neon-cyan)]" />
            Platform Controls
          </CardTitle>
          <CardDescription className="text-[var(--text-muted)]">
            Remote feature flags that apply platform-wide in real time
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {remoteFlagsLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <div className="flex items-center justify-between p-4 rounded-lg bg-[var(--surface-1)] border border-[var(--border-soft)]">
              <div className="space-y-0.5">
                <Label className="text-[var(--text-1)] font-medium">
                  Map Venues (Shadow Venues)
                </Label>
                <p className="text-sm text-[var(--text-muted)]">
                  Enable map-based PlaceID venue labeling for all users
                </p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={placeShadowEnabled ? 'default' : 'secondary'}>
                  {placeShadowEnabled ? 'ON' : 'OFF'}
                </Badge>
                <Switch
                  checked={placeShadowEnabled}
                  disabled={toggleRemoteFlagMutation.isPending}
                  onCheckedChange={(checked) => {
                    if (!checked) {
                      setShowDisableDialog(true);
                    } else {
                      toggleRemoteFlagMutation.mutate({ key: 'placeShadowVenuesEnabled', isEnabled: true });
                    }
                  }}
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={showDisableDialog} onOpenChange={setShowDisableDialog}>
        <AlertDialogContent className="bg-[var(--surface-2)] border-[var(--border-soft)]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[var(--text-1)]">Disable Shadow Venues?</AlertDialogTitle>
            <AlertDialogDescription className="text-[var(--text-muted)]">
              This will disable map-based venue labeling for all users instantly.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-[var(--surface-1)] border-[var(--border-soft)]">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                toggleRemoteFlagMutation.mutate({ key: 'placeShadowVenuesEnabled', isEnabled: false });
                setShowDisableDialog(false);
              }}
              className="bg-orange-600 hover:bg-orange-700"
            >
              {toggleRemoteFlagMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Disable'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Save indicator */}
      {updateSettingsMutation.isPending && (
        <div className="fixed bottom-4 right-4 flex items-center gap-2 bg-[var(--surface-2)] border border-[var(--border-soft)] rounded-lg px-4 py-2 shadow-lg">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--neon-cyan)]" />
          <span className="text-sm text-[var(--text-2)]">Saving...</span>
        </div>
      )}

      {updateSettingsMutation.isSuccess && !updateSettingsMutation.isPending && (
        <div className="fixed bottom-4 right-4 flex items-center gap-2 bg-[var(--surface-2)] border border-green-500/30 rounded-lg px-4 py-2 shadow-lg animate-in fade-in slide-in-from-bottom-2">
          <Check className="h-4 w-4 text-green-500" />
          <span className="text-sm text-green-500">Saved</span>
        </div>
      )}
    </div>
  );
}
