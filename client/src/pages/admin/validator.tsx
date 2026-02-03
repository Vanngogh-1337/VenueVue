import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckSquare, Play, CheckCircle, XCircle, RefreshCw, AlertTriangle } from "lucide-react";

interface ValidationCheck {
  name: string;
  status: "pass" | "fail" | "warn";
  message: string;
  details?: any;
}

interface ValidatorResponse {
  status: "healthy" | "unhealthy" | "needs_attention" | "error";
  timestamp: string;
  checks: ValidationCheck[];
  message?: string;
}

export default function AdminValidator() {
  const [validationResult, setValidationResult] = useState<ValidatorResponse | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [lastRunTime, setLastRunTime] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runValidation = async () => {
    setIsRunning(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/validator", {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`Validation failed: ${response.status}`);
      }

      const data: ValidatorResponse = await response.json();
      setValidationResult(data);
      setLastRunTime(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setValidationResult(null);
    } finally {
      setIsRunning(false);
    }
  };

  const checks = validationResult?.checks || [];
  const passCount = checks.filter(c => c.status === "pass").length;
  const failCount = checks.filter(c => c.status === "fail").length;
  const warnCount = checks.filter(c => c.status === "warn").length;

  const getCheckId = (name: string): string => {
    return name.toLowerCase().replace(/\s+/g, "-");
  };

  const formatProof = (check: ValidationCheck): string => {
    if (check.details) {
      const parts: string[] = [];
      if (check.details.count !== undefined) parts.push(`Count: ${check.details.count}`);
      if (check.details.totalUsers !== undefined) parts.push(`Users: ${check.details.totalUsers}`);
      if (check.details.adminCount !== undefined) parts.push(`Admins: ${check.details.adminCount}`);
      if (check.details.pending !== undefined) parts.push(`Pending: ${check.details.pending}`);
      if (check.details.total !== undefined && check.details.pending !== undefined) parts.push(`Total: ${check.details.total}`);
      if (check.details.flags && Array.isArray(check.details.flags)) {
        parts.push(`Flags: ${check.details.flags.slice(0, 3).join(", ")}${check.details.flags.length > 3 ? "..." : ""}`);
      }
      return parts.length > 0 ? parts.join(" | ") : check.message;
    }
    return check.message;
  };

  return (
    <div className="space-y-6" data-testid="admin-validator-page">
      <Card className="vv-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-[var(--vv-neon-cyan)]" />
              Validation Suite
            </CardTitle>
            {lastRunTime && (
              <p className="text-xs text-[var(--vv-muted)] mt-1">
                Last run: {lastRunTime.toLocaleTimeString()}
              </p>
            )}
          </div>
          <Button 
            onClick={runValidation} 
            disabled={isRunning}
            className="bg-[var(--vv-neon-cyan)] text-black hover:bg-[var(--vv-neon-cyan)]/80"
            data-testid="validator-run-all"
          >
            {isRunning ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Run All Checks
              </>
            )}
          </Button>
        </CardHeader>
        <CardContent>
          {error && (
            <div className="mb-6 p-4 rounded-lg bg-red-900/20 border border-red-500/30 text-red-400">
              <span className="font-medium">Error:</span> {error}
            </div>
          )}

          {validationResult && (
            <div className="flex flex-wrap gap-4 mb-6 p-4 rounded-lg bg-[var(--vv-stroke)]/30" data-testid="validation-summary">
              <div className="flex items-center gap-2 font-semibold text-lg">
                <span className="text-[var(--vv-text)]" data-testid="summary-text">
                  {passCount} of {checks.length} checks passed
                </span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-400" />
                <span className="text-[var(--vv-text)]" data-testid="pass-count">{passCount} passed</span>
              </div>
              <div className="flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-400" />
                <span className="text-[var(--vv-text)]" data-testid="fail-count">{failCount} failed</span>
              </div>
              {warnCount > 0 && (
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-yellow-400" />
                  <span className="text-[var(--vv-text)]" data-testid="warn-count">{warnCount} warnings</span>
                </div>
              )}
              <div className="ml-auto">
                <Badge
                  variant="outline"
                  className={
                    validationResult.status === "healthy"
                      ? "bg-green-900/20 text-green-400 border-green-500/30"
                      : validationResult.status === "unhealthy"
                      ? "bg-red-900/20 text-red-400 border-red-500/30"
                      : "bg-yellow-900/20 text-yellow-400 border-yellow-500/30"
                  }
                >
                  {validationResult.status === "healthy" ? "ALL PASS" : 
                   validationResult.status === "unhealthy" ? "HAS FAILURES" : "NEEDS ATTENTION"}
                </Badge>
              </div>
            </div>
          )}

          {!validationResult && !error && (
            <div className="text-center py-12 text-[var(--vv-muted)]">
              <CheckSquare className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Click "Run All Checks" to check system status</p>
            </div>
          )}

          {checks.length > 0 && (
            <ScrollArea className="h-[500px]">
              <div className="space-y-3" data-testid="validation-checks">
                {checks.map((check) => {
                  const checkId = getCheckId(check.name);
                  return (
                    <div 
                      key={checkId} 
                      className="p-4 rounded-lg bg-[var(--vv-stroke)]/30"
                      data-testid={`validator-check-${checkId}`}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-medium text-[var(--vv-text)]">{check.name}</div>
                          <div className="text-xs text-[var(--vv-muted)]">{check.message}</div>
                          <div className="text-xs text-[var(--vv-neon-cyan)] mt-1 font-mono">
                            {formatProof(check)}
                          </div>
                        </div>
                        {check.status === "pass" && (
                          <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            PASS
                          </Badge>
                        )}
                        {check.status === "fail" && (
                          <Badge variant="outline" className="bg-red-900/20 text-red-400 border-red-500/30">
                            <XCircle className="h-3 w-3 mr-1" />
                            FAIL
                          </Badge>
                        )}
                        {check.status === "warn" && (
                          <Badge variant="outline" className="bg-yellow-900/20 text-yellow-400 border-yellow-500/30">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            WARN
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
