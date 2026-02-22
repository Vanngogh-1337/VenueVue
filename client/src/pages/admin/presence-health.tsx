import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import {
  Activity,
  HeartPulse,
  Users,
  AlertTriangle,
  Ghost,
  RefreshCw,
  Wifi,
  WifiOff,
  Clock,
  Shield,
  Loader2,
  CheckCircle2,
  XCircle,
  Radio,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface ActiveByMode {
  mode: string;
  count: number;
}

interface Anomaly {
  id: number;
  anomaly_type: string;
  user_id: string | null;
  details: any;
  detected_at: string;
}

interface ShadowUser {
  username: string;
  exists: boolean;
  beacon_enabled?: boolean;
  last_seen_at?: string;
  gender_identity?: string;
  dating_targets?: string[];
}

interface HealthCheckResult {
  totalActive: number;
  staleSessions: number;
  nullCoordsNoVenue: number;
  stalePercent: number;
  shadowUserStatus: { username: string; beaconEnabled: boolean; hasActiveSession: boolean }[];
  timestamp: string;
  warnings: string[];
}

interface PresenceHealthData {
  ok: boolean;
  timestamp: string;
  presence: {
    activeByMode: ActiveByMode[];
    staleSessions: number;
    totalActive: number;
    stalePercent: number;
  };
  recentAnomalies: Anomaly[];
  shadowVerification: ShadowUser[];
  brokerStatus: {
    isRunning: boolean;
    sweeper: any;
    anomalyWatchdogActive: boolean;
    passJanitorActive: boolean;
    lastHealthCheck: HealthCheckResult | null;
  };
  sweeperStats: any;
}

const modeColors: Record<string, string> = {
  dating: "bg-pink-500/20 text-pink-300 border-pink-500/30",
  social: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  business: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  networking: "bg-green-500/20 text-green-300 border-green-500/30",
  academic: "bg-purple-500/20 text-purple-300 border-purple-500/30",
};

const modeIcons: Record<string, string> = {
  dating: "💕",
  social: "🌐",
  business: "💼",
  networking: "🤝",
  academic: "🎓",
};

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      className={`inline-block w-2 h-2 rounded-full ${
        ok ? "bg-green-400 shadow-[0_0_6px_rgba(74,222,128,0.6)]" : "bg-red-400 shadow-[0_0_6px_rgba(248,113,113,0.6)]"
      }`}
    />
  );
}

export default function AdminPresenceHealth() {
  const [autoRefresh, setAutoRefresh] = useState(true);

  const { data, isLoading, isError, refetch, isFetching } = useQuery<PresenceHealthData>({
    queryKey: ["/api/admin/presence/health"],
    refetchInterval: autoRefresh ? 30000 : false,
  });

  if (isLoading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="p-4">
        <Card className="bg-red-950/30 border-red-500/30">
          <CardContent className="p-6 text-center">
            <XCircle className="h-8 w-8 text-red-400 mx-auto mb-2" />
            <p className="text-red-300">Failed to load presence health data</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const p = data.presence;
  const healthScore = p.totalActive > 0
    ? Math.max(0, Math.round(100 - p.stalePercent))
    : 100;

  const brokerOk = data.brokerStatus?.isRunning;
  const watchdogOk = data.brokerStatus?.anomalyWatchdogActive;
  const sweepOk = !!data.brokerStatus?.sweeper;

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <HeartPulse className="h-6 w-6 text-cyan-400" />
            Presence Health
          </h1>
          <p className="text-sm text-gray-400 mt-1">
            Real-time beaconing system monitor
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="border-gray-600"
            onClick={() => setAutoRefresh(!autoRefresh)}
          >
            {autoRefresh ? (
              <>
                <Wifi className="h-3 w-3 mr-1 text-green-400" /> Live
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3 mr-1 text-gray-400" /> Paused
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="border-gray-600"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <RefreshCw className="h-3 w-3" />
            )}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gray-900/60 border-gray-700/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-400 uppercase tracking-wider">Health Score</span>
              <Activity className="h-4 w-4 text-cyan-400" />
            </div>
            <div className="text-3xl font-bold text-white">{healthScore}%</div>
            <Progress
              value={healthScore}
              className="mt-2 h-1.5"
            />
            <p className="text-xs text-gray-500 mt-1">
              {p.stalePercent > 0 ? `${p.stalePercent.toFixed(1)}% stale` : "All sessions healthy"}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gray-900/60 border-gray-700/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-400 uppercase tracking-wider">Active Beacons</span>
              <Radio className="h-4 w-4 text-green-400" />
            </div>
            <div className="text-3xl font-bold text-white">{p.totalActive}</div>
            <div className="flex flex-wrap gap-1 mt-2">
              {p.activeByMode.map((m) => (
                <Badge
                  key={m.mode}
                  variant="outline"
                  className={`text-[10px] ${modeColors[m.mode] || "bg-gray-500/20 text-gray-300"}`}
                >
                  {modeIcons[m.mode] || "📡"} {m.mode}: {m.count}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gray-900/60 border-gray-700/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-400 uppercase tracking-wider">Stale Sessions</span>
              <Clock className="h-4 w-4 text-amber-400" />
            </div>
            <div className={`text-3xl font-bold ${p.staleSessions > 0 ? "text-amber-400" : "text-white"}`}>
              {p.staleSessions}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Updated &gt; 3 min ago
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gray-900/60 border-gray-700/50">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-400 uppercase tracking-wider">Anomalies</span>
              <AlertTriangle className="h-4 w-4 text-red-400" />
            </div>
            <div className={`text-3xl font-bold ${data.recentAnomalies.length > 0 ? "text-red-400" : "text-white"}`}>
              {data.recentAnomalies.length}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Last 10 detected
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="bg-gray-900/60 border-gray-700/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Shield className="h-4 w-4 text-cyan-400" />
              Harmony Broker Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between py-1.5 border-b border-gray-800">
              <span className="text-sm text-gray-400">Broker Engine</span>
              <div className="flex items-center gap-2">
                <StatusDot ok={!!brokerOk} />
                <span className="text-sm text-white">{brokerOk ? "Running" : "Stopped"}</span>
              </div>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-gray-800">
              <span className="text-sm text-gray-400">Anomaly Watchdog</span>
              <div className="flex items-center gap-2">
                <StatusDot ok={!!watchdogOk} />
                <span className="text-sm text-white">{watchdogOk ? "Active" : "Inactive"}</span>
              </div>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-gray-800">
              <span className="text-sm text-gray-400">Pass Janitor</span>
              <div className="flex items-center gap-2">
                <StatusDot ok={!!data.brokerStatus?.passJanitorActive} />
                <span className="text-sm text-white">
                  {data.brokerStatus?.passJanitorActive ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-gray-800">
              <span className="text-sm text-gray-400">Presence Sweeper</span>
              <div className="flex items-center gap-2">
                <StatusDot ok={!!sweepOk} />
                <span className="text-sm text-white">
                  {sweepOk ? "Active" : "Inactive"}
                </span>
              </div>
            </div>

            {data.brokerStatus?.lastHealthCheck && (
              <div className="mt-3 p-3 bg-gray-800/50 rounded-lg">
                <p className="text-xs text-gray-400 mb-2">Last Auto-Recovery Check</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-lg font-bold text-white">
                      {data.brokerStatus.lastHealthCheck.totalActive}
                    </div>
                    <div className="text-[10px] text-gray-500">Active</div>
                  </div>
                  <div>
                    <div className={`text-lg font-bold ${data.brokerStatus.lastHealthCheck.staleSessions > 0 ? "text-amber-400" : "text-white"}`}>
                      {data.brokerStatus.lastHealthCheck.staleSessions}
                    </div>
                    <div className="text-[10px] text-gray-500">Stale</div>
                  </div>
                  <div>
                    <div className={`text-lg font-bold ${data.brokerStatus.lastHealthCheck.nullCoordsNoVenue > 0 ? "text-amber-400" : "text-white"}`}>
                      {data.brokerStatus.lastHealthCheck.nullCoordsNoVenue}
                    </div>
                    <div className="text-[10px] text-gray-500">No GPS</div>
                  </div>
                </div>
                {data.brokerStatus.lastHealthCheck.warnings && data.brokerStatus.lastHealthCheck.warnings.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {data.brokerStatus.lastHealthCheck.warnings.map((w: string, i: number) => (
                      <p key={i} className="text-xs text-amber-400 flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3 flex-shrink-0" /> {w}
                      </p>
                    ))}
                  </div>
                )}
                <p className="text-[10px] text-gray-600 mt-2">
                  {new Date(data.brokerStatus.lastHealthCheck.timestamp).toLocaleString()}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-gray-900/60 border-gray-700/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Ghost className="h-4 w-4 text-purple-400" />
              Shadow User Verification
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.shadowVerification.map((shadow) => (
              <div
                key={shadow.username}
                className="flex items-center justify-between p-3 bg-gray-800/40 rounded-lg border border-gray-700/30"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-white">{shadow.username}</span>
                    {shadow.exists ? (
                      <CheckCircle2 className="h-3 w-3 text-green-400" />
                    ) : (
                      <XCircle className="h-3 w-3 text-red-400" />
                    )}
                  </div>
                  {shadow.exists && (
                    <div className="flex gap-2 mt-1">
                      <span className="text-[10px] text-gray-500">
                        {shadow.gender_identity || "—"}
                      </span>
                      {shadow.dating_targets && shadow.dating_targets.length > 0 && (
                        <span className="text-[10px] text-purple-400">
                          → {shadow.dating_targets.join(", ")}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <Badge
                    variant="outline"
                    className={`text-[10px] ${
                      shadow.beacon_enabled
                        ? "bg-green-500/20 text-green-300 border-green-500/30"
                        : "bg-gray-500/20 text-gray-400 border-gray-500/30"
                    }`}
                  >
                    {shadow.beacon_enabled ? "Beacon ON" : "Beacon OFF"}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {data.recentAnomalies.length > 0 && (
        <Card className="bg-gray-900/60 border-gray-700/50">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Recent Anomalies
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.recentAnomalies.map((anomaly) => (
                <div
                  key={anomaly.id}
                  className="flex items-center justify-between p-2 bg-gray-800/30 rounded border border-gray-700/20"
                >
                  <div className="flex items-center gap-3">
                    <Badge
                      variant="outline"
                      className={`text-[10px] ${
                        anomaly.anomaly_type === "BEACON_WITHOUT_MODE"
                          ? "bg-red-500/20 text-red-300 border-red-500/30"
                          : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                      }`}
                    >
                      {anomaly.anomaly_type}
                    </Badge>
                    {anomaly.user_id && (
                      <span className="text-xs text-gray-400">User #{anomaly.user_id}</span>
                    )}
                  </div>
                  <span className="text-[10px] text-gray-500">
                    {new Date(anomaly.detected_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="text-center text-[10px] text-gray-600">
        Last updated: {new Date(data.timestamp).toLocaleString()}
        {autoRefresh && " · Auto-refreshing every 30s"}
      </div>
    </div>
  );
}