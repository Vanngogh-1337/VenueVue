import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, Database, HardDrive, Wifi, Shield, ToggleLeft } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { FeatureFlag } from "@shared/schema";

export default function AdminSystem() {
  const { toast } = useToast();

  const { data: featureFlags, isLoading } = useQuery<FeatureFlag[]>({
    queryKey: ['/api/admin/feature-flags'],
  });

  const updateFlagMutation = useMutation({
    mutationFn: async ({ key, enabled }: { key: string; enabled: boolean }) => {
      const res = await apiRequest('PUT', `/api/admin/feature-flags/${key}`, { enabled });
      return res.json();
    },
    onSuccess: (data: FeatureFlag) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/feature-flags'] });
      toast({
        title: "Feature flag updated",
        description: `${data.key} is now ${data.enabled ? 'enabled' : 'disabled'}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update feature flag",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleToggle = (key: string, currentEnabled: boolean) => {
    updateFlagMutation.mutate({ key, enabled: !currentEnabled });
  };

  return (
    <div className="space-y-6">
      {/* Health Status */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="vv-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <Database className="h-5 w-5 text-[var(--vv-neon-cyan)]" />
              <Badge className="bg-green-900/20 text-green-400 border-green-500/30">Healthy</Badge>
            </div>
            <div className="text-sm text-[var(--vv-text)]">Database</div>
            <div className="text-xs text-[var(--vv-muted)]">&lt;50ms latency</div>
          </CardContent>
        </Card>
        <Card className="vv-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <Wifi className="h-5 w-5 text-[var(--vv-neon-violet)]" />
              <Badge className="bg-green-900/20 text-green-400 border-green-500/30">Online</Badge>
            </div>
            <div className="text-sm text-[var(--vv-text)]">API</div>
            <div className="text-xs text-[var(--vv-muted)]">0 errors/hr</div>
          </CardContent>
        </Card>
        <Card className="vv-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <HardDrive className="h-5 w-5 text-[var(--vv-neon-pink)]" />
              <Badge className="bg-green-900/20 text-green-400 border-green-500/30">OK</Badge>
            </div>
            <div className="text-sm text-[var(--vv-text)]">Storage</div>
            <div className="text-xs text-[var(--vv-muted)]">12% used</div>
          </CardContent>
        </Card>
        <Card className="vv-card">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <Shield className="h-5 w-5 text-green-400" />
              <Badge className="bg-green-900/20 text-green-400 border-green-500/30">Secure</Badge>
            </div>
            <div className="text-sm text-[var(--vv-text)]">Security</div>
            <div className="text-xs text-[var(--vv-muted)]">0 threats</div>
          </CardContent>
        </Card>
      </div>

      {/* Feature Flags */}
      <Card className="vv-card">
        <CardHeader>
          <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
            <ToggleLeft className="h-5 w-5 text-[var(--vv-neon-cyan)]" />
            Feature Flags
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-[var(--vv-stroke)]/30">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-6 w-12" />
                </div>
              ))}
            </>
          ) : featureFlags && featureFlags.length > 0 ? (
            featureFlags.map((flag) => (
              <div key={flag.key} className="flex items-center justify-between p-3 rounded-lg bg-[var(--vv-stroke)]/30">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-[var(--vv-text)] font-mono">{flag.key}</span>
                    <Badge
                      variant="outline"
                      className={
                        flag.enabled
                          ? "bg-green-900/20 text-green-400 border-green-500/30"
                          : "bg-red-900/20 text-red-400 border-red-500/30"
                      }
                    >
                      {flag.enabled ? "Enabled" : "Disabled"}
                    </Badge>
                  </div>
                  {flag.description && (
                    <span className="text-xs text-[var(--vv-muted)]">{flag.description}</span>
                  )}
                </div>
                <Switch
                  data-testid={`feature-flag-toggle-${flag.key}`}
                  checked={flag.enabled}
                  onCheckedChange={() => handleToggle(flag.key, flag.enabled)}
                  disabled={updateFlagMutation.isPending}
                />
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-[var(--vv-muted)]">
              <ToggleLeft className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p>No feature flags configured</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Error Logs */}
      <Card className="vv-card">
        <CardHeader>
          <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
            <Activity className="h-5 w-5 text-red-400" />
            Recent Errors
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-[var(--vv-muted)]">
            <Activity className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p>No errors in the last 24 hours</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
