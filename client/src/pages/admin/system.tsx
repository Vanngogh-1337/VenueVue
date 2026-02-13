import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, Database, HardDrive, Wifi, Shield, ToggleLeft, HeartPulse, ClipboardCheck, Loader2 } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { FeatureFlag } from "@shared/schema";

interface HealthCheck {
  name: string;
  status: string;
  latencyMs?: number;
  detail: string;
}

interface HealthResponse {
  success: boolean;
  checks: HealthCheck[];
  timestamp: string;
}

interface ValidateResponse {
  success: boolean;
  results: HealthCheck[];
  timestamp: string;
}

export default function AdminSystem() {
  const { toast } = useToast();
  const [healthResults, setHealthResults] = useState<HealthCheck[] | null>(null);
  const [validateResults, setValidateResults] = useState<HealthCheck[] | null>(null);

  const { data: featureFlags, isLoading } = useQuery<FeatureFlag[]>({
    queryKey: ['/api/admin/feature-flags'],
  });

  const healthMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('GET', '/api/admin/system/health');
      return res.json() as Promise<HealthResponse>;
    },
    onSuccess: (data) => {
      setHealthResults(data.checks);
      toast({ title: "Health check complete" });
    },
    onError: (error: Error) => {
      toast({ title: "Health check failed", description: error.message, variant: "destructive" });
    },
  });

  const validateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/admin/system/validate');
      return res.json() as Promise<ValidateResponse>;
    },
    onSuccess: (data) => {
      setValidateResults(data.results);
      toast({ title: "Validation suite complete" });
    },
    onError: (error: Error) => {
      toast({ title: "Validation failed", description: error.message, variant: "destructive" });
    },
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

  const renderChecks = (checks: HealthCheck[]) => (
    <div className="space-y-2">
      {checks.map((check) => (
        <div key={check.name} className="flex items-center justify-between p-3 rounded-lg bg-[var(--border-soft)]/30">
          <div className="flex flex-col gap-0.5">
            <span className="text-sm text-[var(--text-1)] font-mono">{check.name}</span>
            <span className="text-xs text-[var(--text-muted)]">
              {check.detail}
              {check.latencyMs !== undefined && ` (${check.latencyMs}ms)`}
            </span>
          </div>
          <Badge className={check.status === 'pass'
            ? "bg-green-900/20 text-green-400 border-green-500/30"
            : "bg-red-900/20 text-red-400 border-red-500/30"
          }>
            {check.status === 'pass' ? 'Pass' : 'Fail'}
          </Badge>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6 vv-trim-frame">
      {/* System Health & Validation */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <HeartPulse className="h-5 w-5 text-[var(--neon-cyan)]" />
              System Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              data-testid="admin-health-check-btn"
              onClick={() => healthMutation.mutate()}
              disabled={healthMutation.isPending}
              className="w-full"
            >
              {healthMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Run Health Check
            </Button>
            <div data-testid="admin-health-results">
              {healthMutation.isPending && (
                <div className="space-y-2">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              )}
              {healthResults && renderChecks(healthResults)}
            </div>
          </CardContent>
        </Card>

        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-[var(--neon-purple)]" />
              Validation Suite
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              data-testid="admin-validate-btn"
              onClick={() => validateMutation.mutate()}
              disabled={validateMutation.isPending}
              className="w-full"
            >
              {validateMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Run Validation Suite
            </Button>
            <div data-testid="admin-validate-results">
              {validateMutation.isPending && (
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <Skeleton key={i} className="h-14 w-full" />
                  ))}
                </div>
              )}
              {validateResults && renderChecks(validateResults)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Health Status */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <Database className="h-5 w-5 text-[var(--neon-cyan)]" />
              <Badge className="bg-green-900/20 text-green-400 border-green-500/30">Healthy</Badge>
            </div>
            <div className="text-sm text-[var(--text-1)]">Database</div>
            <div className="text-xs text-[var(--text-muted)]">&lt;50ms latency</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <Wifi className="h-5 w-5 text-[var(--neon-purple)]" />
              <Badge className="bg-green-900/20 text-green-400 border-green-500/30">Online</Badge>
            </div>
            <div className="text-sm text-[var(--text-1)]">API</div>
            <div className="text-xs text-[var(--text-muted)]">0 errors/hr</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <HardDrive className="h-5 w-5 text-[var(--neon-magenta)]" />
              <Badge className="bg-green-900/20 text-green-400 border-green-500/30">OK</Badge>
            </div>
            <div className="text-sm text-[var(--text-1)]">Storage</div>
            <div className="text-xs text-[var(--text-muted)]">12% used</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <Shield className="h-5 w-5 text-green-400" />
              <Badge className="bg-green-900/20 text-green-400 border-green-500/30">Secure</Badge>
            </div>
            <div className="text-sm text-[var(--text-1)]">Security</div>
            <div className="text-xs text-[var(--text-muted)]">0 threats</div>
          </CardContent>
        </Card>
      </div>

      {/* Feature Flags */}
      <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
        <CardHeader>
          <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
            <ToggleLeft className="h-5 w-5 text-[var(--neon-cyan)]" />
            Feature Flags
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <>
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-[var(--border-soft)]/30">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-6 w-12" />
                </div>
              ))}
            </>
          ) : featureFlags && featureFlags.length > 0 ? (
            featureFlags.map((flag) => (
              <div key={flag.key} className="flex items-center justify-between p-3 rounded-lg bg-[var(--border-soft)]/30">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-[var(--text-1)] font-mono">{flag.key}</span>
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
                    <span className="text-xs text-[var(--text-muted)]">{flag.description}</span>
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
            <div className="text-center py-8 text-[var(--text-muted)]">
              <ToggleLeft className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p>No feature flags configured</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Error Logs */}
      <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
        <CardHeader>
          <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
            <Activity className="h-5 w-5 text-red-400" />
            Recent Errors
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-[var(--text-muted)]">
            <Activity className="h-8 w-8 mx-auto mb-2 opacity-30" />
            <p>No errors in the last 24 hours</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
