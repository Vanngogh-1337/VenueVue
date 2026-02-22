import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity, AlertTriangle, Clock, Server } from 'lucide-react';

interface ObsStats {
  totalRequests: number;
  errorCount: number;
  avgDurationMs: number;
  pathStats: Record<string, { count: number; avgMs: number; errors: number }>;
}

interface ObsLogs {
  logs: Array<{ traceId: string; method: string; path: string; statusCode: number; durationMs: number; userId?: number; timestamp: string }>;
  count: number;
}

function AdminObservabilityPage() {
  const { data: stats, isLoading: statsLoading } = useQuery<ObsStats>({
    queryKey: ['/api/admin/observability/stats'],
    refetchInterval: 15000,
  });

  const { data: logsData, isLoading: logsLoading } = useQuery<ObsLogs>({
    queryKey: ['/api/admin/observability/logs'],
    refetchInterval: 15000,
  });

  if (statsLoading) {
    return <div className="p-6 text-white/60">Loading observability data...</div>;
  }

  const topPaths = stats?.pathStats 
    ? Object.entries(stats.pathStats as Record<string, {count: number; avgMs: number; errors: number}>)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 15)
    : [];

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold text-white">Observability Dashboard</h1>
      <p className="text-white/60">Last hour request metrics and API health</p>
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-white/5 border-white/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-white/60 flex items-center gap-2">
              <Activity className="h-4 w-4" /> Requests (1h)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{stats?.totalRequests || 0}</div>
          </CardContent>
        </Card>
        
        <Card className="bg-white/5 border-white/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-white/60 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Errors (5xx)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold ${(stats?.errorCount || 0) > 0 ? 'text-red-400' : 'text-green-400'}`}>
              {stats?.errorCount || 0}
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-white/5 border-white/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-white/60 flex items-center gap-2">
              <Clock className="h-4 w-4" /> Avg Response
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-white">{stats?.avgDurationMs || 0}ms</div>
          </CardContent>
        </Card>
        
        <Card className="bg-white/5 border-white/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-white/60 flex items-center gap-2">
              <Server className="h-4 w-4" /> Error Rate
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-3xl font-bold ${((stats?.errorCount || 0) / Math.max(stats?.totalRequests || 1, 1) * 100) > 5 ? 'text-red-400' : 'text-green-400'}`}>
              {((stats?.errorCount || 0) / Math.max(stats?.totalRequests || 1, 1) * 100).toFixed(1)}%
            </div>
          </CardContent>
        </Card>
      </div>
      
      <Card className="bg-white/5 border-white/10">
        <CardHeader>
          <CardTitle className="text-white">Top API Endpoints (Last Hour)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {topPaths.map(([path, stat]) => (
              <div key={path} className="flex items-center justify-between py-2 border-b border-white/5">
                <code className="text-sm text-white/80 font-mono">{path}</code>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-white/60">{stat.count} calls</span>
                  <span className="text-white/60">{stat.avgMs}ms avg</span>
                  {stat.errors > 0 && (
                    <Badge variant="destructive" className="text-xs">{stat.errors} errors</Badge>
                  )}
                </div>
              </div>
            ))}
            {topPaths.length === 0 && (
              <p className="text-white/40 text-sm">No API requests in the last hour</p>
            )}
          </div>
        </CardContent>
      </Card>
      
      <Card className="bg-white/5 border-white/10">
        <CardHeader>
          <CardTitle className="text-white">Recent Request Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-96 overflow-y-auto space-y-1">
            {(logsData?.logs || []).slice(-50).reverse().map((log: any, i: number) => (
              <div key={i} className="flex items-center gap-3 py-1 text-xs font-mono border-b border-white/5">
                <span className="text-white/40 w-16">{log.traceId}</span>
                <span className={`w-8 ${log.statusCode >= 500 ? 'text-red-400' : log.statusCode >= 400 ? 'text-yellow-400' : 'text-green-400'}`}>
                  {log.statusCode}
                </span>
                <span className="text-white/60 w-12">{log.method}</span>
                <span className="text-white/80 flex-1 truncate">{log.path}</span>
                <span className="text-white/40 w-16 text-right">{log.durationMs}ms</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default AdminObservabilityPage;
