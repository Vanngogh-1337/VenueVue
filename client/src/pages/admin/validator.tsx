import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckSquare, Play, CheckCircle, XCircle, Clock, RefreshCw } from "lucide-react";

interface ValidationCheck {
  id: string;
  name: string;
  description: string;
  status: "pending" | "running" | "pass" | "fail";
  proof?: string;
  apiEndpoint?: string;
}

const initialChecks: ValidationCheck[] = [
  { id: "api-health", name: "API Health", description: "Server responds to health check", status: "pending", apiEndpoint: "/api/auth/user" },
  { id: "admin-stats", name: "Admin Stats API", description: "Admin stats endpoint returns data", status: "pending", apiEndpoint: "/api/admin/stats" },
  { id: "users-api", name: "Users API", description: "Users pagination API returns data", status: "pending", apiEndpoint: "/api/admin/users?page=1&limit=10" },
  { id: "venues-api", name: "Venues API", description: "Venues pagination API returns data", status: "pending", apiEndpoint: "/api/admin/venues?page=1&limit=10" },
  { id: "stories-api", name: "Stories API", description: "Stories API returns data", status: "pending", apiEndpoint: "/api/stories" },
  { id: "reports-api", name: "Reports API", description: "Reports API returns data", status: "pending", apiEndpoint: "/api/reports" },
  { id: "venues-public", name: "Public Venues", description: "Public venues endpoint works", status: "pending", apiEndpoint: "/api/venues" },
  { id: "notifications", name: "Notifications API", description: "Notifications count endpoint works", status: "pending", apiEndpoint: "/api/notifications/count" },
];

export default function AdminValidator() {
  const [checks, setChecks] = useState<ValidationCheck[]>(initialChecks);
  const [isRunning, setIsRunning] = useState(false);
  const [lastRunTime, setLastRunTime] = useState<Date | null>(null);

  const runValidation = async () => {
    setIsRunning(true);
    setChecks(initialChecks.map(c => ({ ...c, status: "pending", proof: undefined })));

    for (let i = 0; i < initialChecks.length; i++) {
      const check = initialChecks[i];
      
      setChecks(prev => prev.map((c, idx) => 
        idx === i ? { ...c, status: "running" } : c
      ));

      try {
        const response = await fetch(check.apiEndpoint || "/api/health", {
          credentials: "include",
        });
        
        const isSuccess = response.ok;
        let proof = `Status: ${response.status}`;
        
        if (isSuccess) {
          try {
            const data = await response.json();
            if (Array.isArray(data)) {
              proof = `Status: ${response.status}, Items: ${data.length}`;
            } else if (data.data && Array.isArray(data.data)) {
              proof = `Status: ${response.status}, Items: ${data.data.length}, Total: ${data.pagination?.total || "N/A"}`;
            } else if (typeof data === "object") {
              proof = `Status: ${response.status}, Keys: ${Object.keys(data).slice(0, 3).join(", ")}...`;
            }
          } catch {
            proof = `Status: ${response.status}`;
          }
        }

        setChecks(prev => prev.map((c, idx) => 
          idx === i ? { ...c, status: isSuccess ? "pass" : "fail", proof } : c
        ));
      } catch (error) {
        setChecks(prev => prev.map((c, idx) => 
          idx === i ? { ...c, status: "fail", proof: `Error: ${error instanceof Error ? error.message : "Unknown error"}` } : c
        ));
      }

      await new Promise(resolve => setTimeout(resolve, 200));
    }

    setIsRunning(false);
    setLastRunTime(new Date());
  };

  const passCount = checks.filter(c => c.status === "pass").length;
  const failCount = checks.filter(c => c.status === "fail").length;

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
            data-testid="run-validation-btn"
          >
            {isRunning ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-2" />
                Run Full Validation
              </>
            )}
          </Button>
        </CardHeader>
        <CardContent>
          {(passCount > 0 || failCount > 0) && (
            <div className="flex gap-4 mb-6 p-4 rounded-lg bg-[var(--vv-stroke)]/30" data-testid="validation-summary">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-400" />
                <span className="text-[var(--vv-text)]" data-testid="pass-count">{passCount} passed</span>
              </div>
              <div className="flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-400" />
                <span className="text-[var(--vv-text)]" data-testid="fail-count">{failCount} failed</span>
              </div>
              <div className="ml-auto">
                <Badge
                  variant="outline"
                  className={
                    failCount === 0 && passCount > 0
                      ? "bg-green-900/20 text-green-400 border-green-500/30"
                      : failCount > 0
                      ? "bg-red-900/20 text-red-400 border-red-500/30"
                      : "bg-[var(--vv-stroke)] text-[var(--vv-muted)]"
                  }
                >
                  {failCount === 0 && passCount > 0 ? "ALL PASS" : failCount > 0 ? "HAS FAILURES" : "PENDING"}
                </Badge>
              </div>
            </div>
          )}

          <ScrollArea className="h-[500px]">
            <div className="space-y-3" data-testid="validation-checks">
              {checks.map((check) => (
                <div 
                  key={check.id} 
                  className="p-4 rounded-lg bg-[var(--vv-stroke)]/30"
                  data-testid={`check-${check.id}`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium text-[var(--vv-text)]">{check.name}</div>
                      <div className="text-xs text-[var(--vv-muted)]">{check.description}</div>
                      {check.proof && (
                        <div className="text-xs text-[var(--vv-neon-cyan)] mt-1 font-mono">{check.proof}</div>
                      )}
                    </div>
                    {check.status === "pending" && (
                      <Badge variant="outline" className="bg-[var(--vv-stroke)] text-[var(--vv-muted)]">
                        <Clock className="h-3 w-3 mr-1" />
                        Pending
                      </Badge>
                    )}
                    {check.status === "running" && (
                      <Badge variant="outline" className="bg-blue-900/20 text-blue-400 border-blue-500/30">
                        <div className="h-3 w-3 mr-1 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                        Running
                      </Badge>
                    )}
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
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
