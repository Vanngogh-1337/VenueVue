import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, Database, HardDrive, Wifi, Shield, ToggleLeft } from "lucide-react";

export default function AdminSystem() {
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
          {[
            { name: "enableStories", enabled: true },
            { name: "enableTonightLook", enabled: true },
            { name: "enableReservations", enabled: true },
            { name: "enableOrdering", enabled: false },
            { name: "enableDMRequests", enabled: true },
            { name: "enableMapClustering", enabled: false },
          ].map((flag) => (
            <div key={flag.name} className="flex items-center justify-between p-3 rounded-lg bg-[var(--vv-stroke)]/30">
              <span className="text-sm text-[var(--vv-text)] font-mono">{flag.name}</span>
              <Badge
                variant="outline"
                className={
                  flag.enabled
                    ? "bg-green-900/20 text-green-400 border-green-500/30"
                    : "bg-[var(--vv-stroke)] text-[var(--vv-muted)] border-[var(--vv-stroke)]"
                }
              >
                {flag.enabled ? "ON" : "OFF"}
              </Badge>
            </div>
          ))}
          <p className="text-xs text-[var(--vv-muted)] mt-4">
            Feature flag management requires SUPER_ADMIN role
          </p>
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
