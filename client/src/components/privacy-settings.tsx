import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { updateUserPrivacy } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Shield, Eye, Ghost, Loader2 } from "lucide-react";

const VISIBILITY_OPTIONS = [
  { value: "public", label: "Public", description: "Anyone can see your profile" },
  { value: "private", label: "Friends Only", description: "Only matched users can see your profile" },
  { value: "hidden", label: "Hidden", description: "Your profile is completely hidden" },
];

export default function PrivacySettings() {
  const { user, refetchUser } = useAuth();
  const { toast } = useToast();
  const [profileVisibility, setProfileVisibility] = useState<string>("public");
  const [ghostMode, setGhostMode] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileVisibility(user.profileVisibility || "public");
      setGhostMode(user.ghostMode || false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      const visibilityChanged = profileVisibility !== (user.profileVisibility || "public");
      const ghostModeChanged = ghostMode !== (user.ghostMode || false);
      setHasChanges(visibilityChanged || ghostModeChanged);
    }
  }, [profileVisibility, ghostMode, user]);

  const updatePrivacyMutation = useMutation({
    mutationFn: () => updateUserPrivacy({
      profileVisibility: profileVisibility as 'public' | 'private' | 'hidden',
      ghostMode,
    }),
    onSuccess: () => {
      toast({
        title: "Privacy Settings Updated",
        description: "Your privacy preferences have been saved.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      refetchUser();
      setHasChanges(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update settings",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSave = () => {
    updatePrivacyMutation.mutate();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          Privacy Settings
        </CardTitle>
        <CardDescription>
          Control who can see your profile and your visibility in venues
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <Label className="flex items-center gap-2">
            <Eye className="h-4 w-4" />
            Profile Visibility
          </Label>
          <Select value={profileVisibility} onValueChange={setProfileVisibility}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VISIBILITY_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <div className="flex flex-col">
                    <span>{option.label}</span>
                    <span className="text-xs text-muted-foreground">{option.description}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm text-muted-foreground">
            {VISIBILITY_OPTIONS.find(o => o.value === profileVisibility)?.description}
          </p>
        </div>

        <div className="flex items-center justify-between rounded-lg border p-4">
          <div className="space-y-1">
            <Label className="flex items-center gap-2 cursor-pointer">
              <Ghost className="h-4 w-4" />
              Ghost Mode
            </Label>
            <p className="text-sm text-muted-foreground">
              Hide from venue guest lists. You can still check in, but others won't see you.
            </p>
          </div>
          <Switch
            checked={ghostMode}
            onCheckedChange={setGhostMode}
          />
        </div>

        <Button
          onClick={handleSave}
          disabled={!hasChanges || updatePrivacyMutation.isPending}
          className="w-full"
        >
          {updatePrivacyMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Privacy Settings"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
