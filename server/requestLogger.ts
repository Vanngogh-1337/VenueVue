import crypto from 'crypto';
import { INSTANCE_ID } from './db';

export interface RequestLog {
  traceId: string;
  requestId: string;
  instanceId: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  userId?: number;
  timestamp: string;
  userAgent?: string;
  error?: string;
}

const recentLogs: RequestLog[] = [];
const MAX_LOGS = 1000;

export function getRecentLogs(limit = 100): RequestLog[] {
  return recentLogs.slice(-limit);
}

export function getLogStats(): {
  totalRequests: number;
  errorCount: number;
  avgDurationMs: number;
  pathStats: Record<string, { count: number; avgMs: number; errors: number }>;
} {
  const now = Date.now();
  const oneHourAgo = now - 60 * 60 * 1000;
  const recent = recentLogs.filter(l => new Date(l.timestamp).getTime() > oneHourAgo);
  
  const pathStats: Record<string, { count: number; totalMs: number; errors: number }> = {};
  let errorCount = 0;
  let totalDuration = 0;
  
  for (const log of recent) {
    totalDuration += log.durationMs;
    if (log.statusCode >= 500) errorCount++;
    
    const pathKey = log.path.replace(/\/\d+/g, '/:id');
    if (!pathStats[pathKey]) pathStats[pathKey] = { count: 0, totalMs: 0, errors: 0 };
    pathStats[pathKey].count++;
    pathStats[pathKey].totalMs += log.durationMs;
    if (log.statusCode >= 500) pathStats[pathKey].errors++;
  }
  
  const formattedPathStats: Record<string, { count: number; avgMs: number; errors: number }> = {};
  for (const [path, stats] of Object.entries(pathStats)) {
    formattedPathStats[path] = {
      count: stats.count,
      avgMs: Math.round(stats.totalMs / stats.count),
      errors: stats.errors,
    };
  }
  
  return {
    totalRequests: recent.length,
    errorCount,
    avgDurationMs: recent.length > 0 ? Math.round(totalDuration / recent.length) : 0,
    pathStats: formattedPathStats,
  };
}

export function requestLoggerMiddleware() {
  return (req: any, res: any, next: any) => {
    const clientRequestId = req.headers['x-request-id'] as string | undefined;
    const traceId = clientRequestId || crypto.randomUUID().slice(0, 8);
    const start = Date.now();
    
    req.traceId = traceId;
    req.requestId = traceId;
    res.setHeader('x-trace-id', traceId);
    res.setHeader('x-request-id', traceId);
    
    const originalEnd = res.end;
    res.end = function(...args: any[]) {
      const duration = Date.now() - start;
      
      if (req.path.startsWith('/api/')) {
        const log: RequestLog = {
          traceId,
          requestId: traceId,
          instanceId: INSTANCE_ID,
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          durationMs: duration,
          userId: req.user?.id,
          timestamp: new Date().toISOString(),
          userAgent: req.headers['user-agent']?.slice(0, 100),
        };
        
        recentLogs.push(log);
        if (recentLogs.length > MAX_LOGS) {
          recentLogs.splice(0, recentLogs.length - MAX_LOGS);
        }
        
        if (res.statusCode >= 500) {
          console.error(`[${INSTANCE_ID}][${traceId}] ${req.method} ${req.path} ${res.statusCode} ${duration}ms user=${req.user?.id || 'anon'}`);
        } else if (duration > 2000) {
          console.warn(`[${INSTANCE_ID}][${traceId}] SLOW: ${req.method} ${req.path} ${res.statusCode} ${duration}ms`);
        }
      }
      
      return originalEnd.apply(this, args);
    };
    
    next();
  };
}
