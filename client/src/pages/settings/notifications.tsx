import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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
  Bell,
  Mail,
  Smartphone,
  Heart,
  UserPlus,
  MessageSquare,
  AtSign,
  Reply,
  MessageCircle,
  MapPin,
  CalendarCheck,
  Moon,
  Clock,
  Save,
  Loader2,
  Zap,
  Gift,
  Users,
  Settings,
} from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface NotificationSettings {
  pushEnabled: boolean;
  emailEnabled: boolean;
  likes: boolean;
  follows: boolean;
  comments: boolean;
  mentions: boolean;
  storyReplies: boolean;
  messages: boolean;
  venueInvites: boolean;
  reservationUpdates: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
}

interface ServerNotificationPrefs {
  gifts: boolean;
  matches: boolean;
  follows: boolean;
  messages: boolean;
  system: boolean;
}

const DEFAULT_SETTINGS: NotificationSettings = {
  pushEnabled: true,
  emailEnabled: true,
  likes: true,
  follows: true,
  comments: true,
  mentions: true,
  storyReplies: true,
  messages: true,
  venueInvites: true,
  reservationUpdates: true,
  quietHoursEnabled: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "08:00",
};

const STORAGE_KEY = "venuevue_notification_settings";

const TIME_OPTIONS = [
  "00:00", "01:00", "02:00", "03:00", "04:00", "05:00",
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00", "22:00", "23:00",
];

function formatTime(time: string): string {
  const [hours] = time.split(":");
  const hour = parseInt(hours);
  if (hour === 0) return "12:00 AM";
  if (hour === 12) return "12:00 PM";
  if (hour > 12) return `${hour - 12}:00 PM`;
  return `${hour}:00 AM`;
}

export default function NotificationSettings() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_SETTINGS);
  const [initialSettings, setInitialSettings] = useState<NotificationSettings>(DEFAULT_SETTINGS);

  const { data: serverPrefs, isLoading: prefsLoading } = useQuery<ServerNotificationPrefs>({
    queryKey: ['/api/user/notification-prefs'],
  });

  const updatePrefsMutation = useMutation({
    mutationFn: async (prefs: Partial<ServerNotificationPrefs>) => {
      const res = await apiRequest('PATCH', '/api/user/notification-prefs', prefs);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/notification-prefs'] });
      toast({
        title: "Preference Updated",
        description: "Your notification preference has been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Failed to update notification preference.",
        variant: "destructive",
      });
    },
  });

  const handleServerPrefToggle = (key: keyof ServerNotificationPrefs, value: boolean) => {
    if (!serverPrefs) return;
    const updated = { ...serverPrefs, [key]: value };
    updatePrefsMutation.mutate(updated);
  };

  useEffect(() => {
    const savedSettings = localStorage.getItem(STORAGE_KEY);
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setSettings({ ...DEFAULT_SETTINGS, ...parsed });
        setInitialSettings({ ...DEFAULT_SETTINGS, ...parsed });
      } catch {
        setSettings(DEFAULT_SETTINGS);
        setInitialSettings(DEFAULT_SETTINGS);
      }
    }
    setIsLoading(false);
  }, []);

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(initialSettings);

  const handleSave = () => {
    setIsSaving(true);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
      setInitialSettings(settings);
      toast({
        title: "Settings Saved",
        description: "Your notification preferences have been updated.",
      });
    } catch {
      toast({
        title: "Save Failed",
        description: "Failed to save notification settings.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestNotification = () => {
    if ("Notification" in window) {
      Notification.requestPermission().then((permission) => {
        if (permission === "granted") {
          new Notification("VenueVue Test", {
            body: "This is a test notification from VenueVue!",
            icon: "/favicon.ico",
          });
          toast({
            title: "Test Sent",
            description: "Check your notifications!",
          });
        } else {
          toast({
            title: "Permission Denied",
            description: "Please enable notifications in your browser settings.",
            variant: "destructive",
          });
        }
      });
    } else {
      toast({
        title: "Not Supported",
        description: "Your browser doesn't support notifications.",
        variant: "destructive",
      });
    }
  };

  const updateSetting = <K extends keyof NotificationSettings>(
    key: K,
    value: NotificationSettings[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const categoryToggles = [
    { key: "likes" as const, label: "Likes", description: "When someone likes your content", icon: Heart },
    { key: "follows" as const, label: "Follows", description: "When someone follows you", icon: UserPlus },
    { key: "comments" as const, label: "Comments", description: "When someone comments on your posts", icon: MessageSquare },
    { key: "mentions" as const, label: "Mentions", description: "When someone mentions you", icon: AtSign },
    { key: "storyReplies" as const, label: "Story Replies", description: "When someone replies to your story", icon: Reply },
    { key: "messages" as const, label: "Messages", description: "When you receive direct messages", icon: MessageCircle },
    { key: "venueInvites" as const, label: "Venue Invites", description: "When someone invites you to a venue", icon: MapPin },
    { key: "reservationUpdates" as const, label: "Reservation Updates", description: "Updates about your reservations", icon: CalendarCheck },
  ];

  const serverPrefToggles: { key: keyof ServerNotificationPrefs; label: string; description: string; icon: typeof Gift }[] = [
    { key: "gifts", label: "Gifts", description: "When someone sends you a gift", icon: Gift },
    { key: "matches", label: "Matches", description: "When you get a new match", icon: Users },
    { key: "follows", label: "Follows", description: "When someone follows you", icon: UserPlus },
    { key: "messages", label: "Messages", description: "When you receive a new message", icon: MessageCircle },
    { key: "system", label: "System", description: "System updates and announcements", icon: Settings },
  ];

  if (isLoading) {
    return (
      <SettingsLayout>
        <div className="space-y-6">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-96 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      </SettingsLayout>
    );
  }

  return (
    <SettingsLayout>
      <div className="space-y-6">
        {/* Server-side Notification Preferences */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Bell className="h-5 w-5 text-[var(--neon-cyan)]" />
            Notification Preferences
          </h2>

          {prefsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {serverPrefToggles.map(({ key, label, description, icon: Icon }) => (
                <div
                  key={key}
                  className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <Icon className="h-5 w-5 text-[var(--neon-cyan)] flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{label}</p>
                      <p className="text-xs text-[var(--text-3)] truncate">{description}</p>
                    </div>
                  </div>
                  <Switch
                    checked={serverPrefs?.[key] ?? true}
                    onCheckedChange={(checked) => handleServerPrefToggle(key, checked)}
                    disabled={updatePrefsMutation.isPending}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Master Toggles Section */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Bell className="h-5 w-5 text-[var(--neon-cyan)]" />
            Notification Channels
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl">
              <div className="flex items-center gap-3 flex-1">
                <Smartphone className="h-5 w-5 text-[var(--neon-cyan)]" />
                <div>
                  <p className="text-sm font-medium text-white">Push Notifications</p>
                  <p className="text-xs text-[var(--text-3)]">Receive notifications on your device</p>
                </div>
              </div>
              <Switch
                checked={settings.pushEnabled}
                onCheckedChange={(checked) => updateSetting("pushEnabled", checked)}
              />
            </div>

            <div className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl">
              <div className="flex items-center gap-3 flex-1">
                <Mail className="h-5 w-5 text-[var(--neon-cyan)]" />
                <div>
                  <p className="text-sm font-medium text-white">Email Notifications</p>
                  <p className="text-xs text-[var(--text-3)]">Receive notifications via email</p>
                </div>
              </div>
              <Switch
                checked={settings.emailEnabled}
                onCheckedChange={(checked) => updateSetting("emailEnabled", checked)}
              />
            </div>
          </div>
        </div>

        {/* Per-Category Toggles Section */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Bell className="h-5 w-5 text-[var(--neon-cyan)]" />
            Notification Categories
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {categoryToggles.map(({ key, label, description, icon: Icon }) => (
              <div
                key={key}
                className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Icon className="h-4 w-4 text-[var(--text-3)] flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{label}</p>
                    <p className="text-xs text-[var(--text-3)] truncate">{description}</p>
                  </div>
                </div>
                <Switch
                  checked={settings[key]}
                  onCheckedChange={(checked) => updateSetting(key, checked)}
                  disabled={!settings.pushEnabled && !settings.emailEnabled}
                />
              </div>
            ))}
          </div>

          {!settings.pushEnabled && !settings.emailEnabled && (
            <p className="text-xs text-yellow-500 mt-4 flex items-center gap-2">
              <Bell className="h-4 w-4" />
              Enable at least one notification channel to receive category notifications
            </p>
          )}
        </div>

        {/* Quiet Hours Section */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Moon className="h-5 w-5 text-[var(--neon-cyan)]" />
            Quiet Hours
          </h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl">
              <div className="flex items-center gap-3 flex-1">
                <Moon className="h-5 w-5 text-[var(--neon-cyan)]" />
                <div>
                  <p className="text-sm font-medium text-white">Enable Quiet Hours</p>
                  <p className="text-xs text-[var(--text-3)]">Pause notifications during set hours</p>
                </div>
              </div>
              <Switch
                checked={settings.quietHoursEnabled}
                onCheckedChange={(checked) => updateSetting("quietHoursEnabled", checked)}
              />
            </div>

            {settings.quietHoursEnabled && (
              <div className="grid grid-cols-2 gap-4 p-4 bg-[var(--surface-2)] rounded-xl">
                <div className="space-y-2">
                  <Label className="text-[var(--text-2)] flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    Start Time
                  </Label>
                  <Select
                    value={settings.quietHoursStart}
                    onValueChange={(value) => updateSetting("quietHoursStart", value)}
                  >
                    <SelectTrigger className="bg-[var(--surface-3)] border-[var(--border-soft)] text-white">
                      <SelectValue placeholder="Select start time" />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_OPTIONS.map((time) => (
                        <SelectItem key={time} value={time}>
                          {formatTime(time)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-[var(--text-2)] flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    End Time
                  </Label>
                  <Select
                    value={settings.quietHoursEnd}
                    onValueChange={(value) => updateSetting("quietHoursEnd", value)}
                  >
                    <SelectTrigger className="bg-[var(--surface-3)] border-[var(--border-soft)] text-white">
                      <SelectValue placeholder="Select end time" />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_OPTIONS.map((time) => (
                        <SelectItem key={time} value={time}>
                          {formatTime(time)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Developer Section (dev-only) */}
        {import.meta.env.DEV && (
          <div className="vv-glass-v3 vv-glass-card p-6 rounded-2xl border border-purple-500/30" data-glass="true" data-testid="developer-tools-section">
            <h2 className="text-lg font-semibold text-purple-400 flex items-center gap-2 mb-5">
              <Zap className="h-5 w-5" />
              Developer Tools
            </h2>

            <div className="flex items-center justify-between p-4 bg-[var(--surface-2)] rounded-xl">
              <div>
                <p className="text-sm font-medium text-white">Test Notification</p>
                <p className="text-xs text-[var(--text-3)]">Send a test browser notification</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleTestNotification}
                className="border-purple-500/50 text-purple-400 hover:bg-purple-500/10"
              >
                <Zap className="h-4 w-4 mr-2" />
                Test
              </Button>
            </div>
          </div>
        )}

        {/* Save Button */}
        <div className="flex justify-end">
          <Button
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
            className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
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
