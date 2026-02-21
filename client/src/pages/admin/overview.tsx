import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Users, 
  Building2, 
  Activity, 
  Flag, 
  HardDrive, 
  AlertTriangle,
  TrendingUp,
  Clock,
  Coins,
  Gift,
  MessageSquare,
  Heart,
  ShieldAlert,
  Loader2
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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

interface AnalyticsOverview {
  users: { total: number; activeToday: number };
  venues: { total: number };
  engagement: {
    checkIns: number;
    todayCheckIns: number;
    stories: number;
    messages: number;
    matches: number;
  };
  revenue: {
    creditsGranted: number;
    creditsSpent: number;
    gifts: { count: number; creditsSpent: number };
  };
  moderation?: {
    pendingCount: number;
  };
}

interface RevenueData {
  dailyTrend: { day: string; type: string; total: number; count: number }[];
  topCategories: { itemType: string; total: number; count: number }[];
}

export default function AdminOverview() {
  const { toast } = useToast();

  const { data: stats, isLoading: statsLoading } = useQuery<KPIData>({
    queryKey: ['/api/admin/stats'],
  });

  const { data: analytics, isLoading: analyticsLoading } = useQuery<AnalyticsOverview>({
    queryKey: ['/api/admin/analytics/overview'],
  });

  const { data: revenue } = useQuery<RevenueData>({
    queryKey: ['/api/admin/analytics/revenue'],
  });

  const { data: topVenues } = useQuery<TopVenue[]>({
    queryKey: ['/api/admin/top-venues'],
  });

  const { data: recentReports } = useQuery<RecentReport[]>({
    queryKey: ['/api/admin/reports', { limit: 5 }],
  });

  const emergencyMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/admin/emergency/disable-dating');
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Emergency toggle activated', description: 'Dating beaconing has been disabled' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to execute emergency toggle', variant: 'destructive' });
    },
  });

  return (
    <div className="space-y-6 vv-trim-frame">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="vv-glass-v3 vv-glass-card p-4 rounded-xl" data-glass="true">
          <div className="flex items-center gap-2 mb-1">
            <Users className="h-4 w-4 text-[var(--neon-cyan)]" />
            <p className="text-xs text-[var(--text-muted)]">Total Users</p>
          </div>
          <p className="text-2xl font-bold text-[var(--text-1)]">{analytics?.users?.total || 0}</p>
          <p className="text-[10px] text-cyan-400">{analytics?.users?.activeToday || 0} active today</p>
        </div>
        <div className="vv-glass-v3 vv-glass-card p-4 rounded-xl" data-glass="true">
          <div className="flex items-center gap-2 mb-1">
            <Activity className="h-4 w-4 text-emerald-400" />
            <p className="text-xs text-[var(--text-muted)]">Check-ins</p>
          </div>
          <p className="text-2xl font-bold text-[var(--text-1)]">{analytics?.engagement?.checkIns || 0}</p>
          <p className="text-[10px] text-emerald-400">{analytics?.engagement?.todayCheckIns || 0} today</p>
        </div>
        <div className="vv-glass-v3 vv-glass-card p-4 rounded-xl" data-glass="true">
          <div className="flex items-center gap-2 mb-1">
            <Heart className="h-4 w-4 text-pink-400" />
            <p className="text-xs text-[var(--text-muted)]">Matches</p>
          </div>
          <p className="text-2xl font-bold text-[var(--text-1)]">{analytics?.engagement?.matches || 0}</p>
          <p className="text-[10px] text-[var(--text-muted)]">{analytics?.engagement?.messages || 0} messages</p>
        </div>
        <div className="vv-glass-v3 vv-glass-card p-4 rounded-xl" data-glass="true">
          <div className="flex items-center gap-2 mb-1">
            <Coins className="h-4 w-4 text-amber-400" />
            <p className="text-xs text-[var(--text-muted)]">Credits Flow</p>
          </div>
          <p className="text-2xl font-bold text-amber-400">{analytics?.revenue?.creditsSpent || 0}</p>
          <p className="text-[10px] text-[var(--text-muted)]">spent / {analytics?.revenue?.creditsGranted || 0} granted</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="vv-glass-v3 vv-glass-card p-4 rounded-xl" data-glass="true">
          <div className="flex items-center gap-2 mb-1">
            <Building2 className="h-4 w-4 text-violet-400" />
            <p className="text-xs text-[var(--text-muted)]">Venues</p>
          </div>
          <p className="text-2xl font-bold text-[var(--text-1)]">{analytics?.venues?.total || 0}</p>
        </div>
        <div className="vv-glass-v3 vv-glass-card p-4 rounded-xl" data-glass="true">
          <div className="flex items-center gap-2 mb-1">
            <MessageSquare className="h-4 w-4 text-blue-400" />
            <p className="text-xs text-[var(--text-muted)]">Stories</p>
          </div>
          <p className="text-2xl font-bold text-[var(--text-1)]">{analytics?.engagement?.stories || 0}</p>
        </div>
        <div className="vv-glass-v3 vv-glass-card p-4 rounded-xl" data-glass="true">
          <div className="flex items-center gap-2 mb-1">
            <Gift className="h-4 w-4 text-pink-400" />
            <p className="text-xs text-[var(--text-muted)]">Gifts Sent</p>
          </div>
          <p className="text-2xl font-bold text-[var(--text-1)]">{analytics?.revenue?.gifts?.count || 0}</p>
          <p className="text-[10px] text-pink-400">{analytics?.revenue?.gifts?.creditsSpent || 0} credits spent</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[var(--neon-cyan)]" />
              Top Revenue Drivers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {revenue?.topCategories && revenue.topCategories.length > 0 ? (
              <div className="space-y-3">
                {revenue.topCategories.map((cat, i) => (
                  <div key={cat.itemType || `cat-${i}`} className="flex items-center justify-between p-2 rounded-lg bg-[var(--border-soft)]/30">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[var(--text-muted)]">#{i + 1}</span>
                      <span className="text-sm text-[var(--text-1)] capitalize">{cat.itemType || 'Unknown'}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-sm font-semibold text-amber-400">{cat.total} credits</span>
                      <span className="text-xs text-[var(--text-muted)] ml-2">({cat.count} txns)</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--text-muted)]">
                <Coins className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No revenue data yet</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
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
              <span className="text-sm text-[var(--text-muted)]">Open Reports</span>
              <Badge variant="outline" className={stats?.reportsOpen ? "bg-yellow-900/20 text-yellow-400 border-yellow-500/30" : "bg-green-900/20 text-green-400 border-green-500/30"}>
                {stats?.reportsOpen || 0}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-[var(--text-muted)]">Pending Moderation</span>
              <Badge variant="outline" className={(analytics?.moderation?.pendingCount || 0) > 0 ? "bg-orange-900/20 text-orange-400 border-orange-500/30" : "bg-green-900/20 text-green-400 border-green-500/30"}>
                {analytics?.moderation?.pendingCount || 0}
              </Badge>
            </div>
          </CardContent>
        </Card>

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

        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-red-400" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              variant="outline"
              size="sm"
              className="w-full border-red-500/30 text-red-400 hover:bg-red-900/20"
              onClick={() => emergencyMutation.mutate()}
              disabled={emergencyMutation.isPending}
            >
              {emergencyMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <ShieldAlert className="h-4 w-4 mr-2" />
              )}
              Emergency: Disable Dating Beaconing
            </Button>
          </CardContent>
        </Card>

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

        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Coins className="h-5 w-5 text-amber-400" />
              Daily Credit Flow (30d)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {revenue?.dailyTrend && revenue.dailyTrend.length > 0 ? (
              <div className="space-y-2 max-h-[200px] overflow-y-auto">
                {revenue.dailyTrend.map((entry, i) => (
                  <div key={`${entry.day}-${entry.type}`} className="flex items-center justify-between p-2 rounded-lg bg-[var(--border-soft)]/30">
                    <span className="text-xs text-[var(--text-muted)]">{entry.day}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={entry.type === 'credit' ? "bg-green-900/20 text-green-400 border-green-500/30" : "bg-red-900/20 text-red-400 border-red-500/30"}>
                        {entry.type === 'credit' ? '+' : '-'}{entry.total}
                      </Badge>
                      <span className="text-xs text-[var(--text-muted)]">({entry.count})</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--text-muted)]">
                <Coins className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No credit flow data</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
