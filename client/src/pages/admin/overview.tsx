import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Users, 
  Building2, 
  Activity, 
  Flag, 
  HardDrive, 
  AlertTriangle,
  TrendingUp,
  Clock
} from "lucide-react";

interface KPIData {
  totalUsers: number;
  activeToday: number;
  totalVenues: number;
  activeCheckIns: number;
  reportsOpen: number;
  storageUsed: string;
  errorRate: number;
}

interface TopVenue {
  id: number;
  name: string;
  activeUsers: number;
}

interface RecentReport {
  id: number;
  type: string;
  severity: string;
  createdAt: string;
}

interface RecentAction {
  id: number;
  action: string;
  actor: string;
  createdAt: string;
}

export default function AdminOverview() {
  const { data: stats, isLoading: statsLoading } = useQuery<KPIData>({
    queryKey: ['/api/admin/stats'],
  });

  const { data: topVenues } = useQuery<TopVenue[]>({
    queryKey: ['/api/admin/top-venues'],
  });

  const { data: recentReports } = useQuery<RecentReport[]>({
    queryKey: ['/api/admin/reports', { limit: 5 }],
  });

  const kpiCards = [
    { label: "Total Users", value: stats?.totalUsers ?? "-", icon: <Users className="h-4 w-4" />, color: "cyan" },
    { label: "Active Today", value: stats?.activeToday ?? "-", icon: <Activity className="h-4 w-4" />, color: "green" },
    { label: "Total Venues", value: stats?.totalVenues ?? "-", icon: <Building2 className="h-4 w-4" />, color: "violet" },
    { label: "Active Check-ins", value: stats?.activeCheckIns ?? "-", icon: <TrendingUp className="h-4 w-4" />, color: "pink" },
    { label: "Reports Open", value: stats?.reportsOpen ?? "-", icon: <Flag className="h-4 w-4" />, color: "orange" },
    { label: "Storage Used", value: stats?.storageUsed ?? "-", icon: <HardDrive className="h-4 w-4" />, color: "blue" },
    { label: "Error Rate", value: stats?.errorRate !== undefined ? `${stats.errorRate}%` : "-", icon: <AlertTriangle className="h-4 w-4" />, color: "red" },
  ];

  return (
    <div className="space-y-6 vv-trim-frame">
      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4" data-testid="admin-kpi-row">
        {kpiCards.map((kpi, index) => (
          <Card key={index} className="vv-glass-v3 vv-glass-card" data-glass="true">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className={`p-2 rounded-lg bg-[var(--neon-${kpi.color})]/10`}>
                  {kpi.icon}
                </div>
              </div>
              <div className="text-2xl font-bold text-[var(--text-1)]">{kpi.value}</div>
              <div className="text-xs text-[var(--text-muted)]">{kpi.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Risk & Health Panel */}
        <Card className="vv-glass-v3 vv-glass-card" data-testid="admin-health-panel" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Activity className="h-5 w-5 text-[var(--neon-cyan)]" />
              Risk & Health
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--text-muted)]">Upload Failures</span>
              <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">0</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--text-muted)]">Message Failures</span>
              <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">0</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--text-muted)]">DB Latency</span>
              <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">&lt;50ms</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--text-muted)]">API Errors (24h)</span>
              <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">0</Badge>
            </div>
          </CardContent>
        </Card>

        {/* Moderation Queue Preview */}
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Flag className="h-5 w-5 text-[var(--neon-magenta)]" />
              Moderation Queue
            </CardTitle>
          </CardHeader>
          <CardContent>
            {recentReports && recentReports.length > 0 ? (
              <div className="space-y-2">
                {recentReports.slice(0, 5).map((report) => (
                  <div key={report.id} className="flex items-center justify-between p-2 rounded-lg bg-[var(--border-soft)]/30">
                    <span className="text-sm text-[var(--text-1)]">{report.type}</span>
                    <Badge
                      variant="outline"
                      className={
                        report.severity === "high"
                          ? "bg-red-900/20 text-red-400 border-red-500/30"
                          : report.severity === "medium"
                          ? "bg-yellow-900/20 text-yellow-400 border-yellow-500/30"
                          : "bg-blue-900/20 text-blue-400 border-blue-500/30"
                      }
                    >
                      {report.severity}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--text-muted)]">
                <Flag className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No open reports</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Top Venues Now */}
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[var(--neon-purple)]" />
              Top Venues Now
            </CardTitle>
          </CardHeader>
          <CardContent>
            {topVenues && topVenues.length > 0 ? (
              <div className="space-y-2">
                {topVenues.slice(0, 5).map((venue, index) => (
                  <div key={venue.id} className="flex items-center justify-between p-2 rounded-lg bg-[var(--border-soft)]/30">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--text-muted)]">#{index + 1}</span>
                      <span className="text-sm text-[var(--text-1)]">{venue.name}</span>
                    </div>
                    <Badge variant="outline" className="bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/30">
                      {venue.activeUsers} active
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--text-muted)]">
                <Building2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No active venues</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Admin Actions */}
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Clock className="h-5 w-5 text-[var(--neon-cyan)]" />
              Recent Admin Actions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8 text-[var(--text-muted)]">
              <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No recent actions</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
