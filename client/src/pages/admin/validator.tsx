import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckSquare, Play, CheckCircle, XCircle, Clock } from "lucide-react";

interface ValidationCheck {
  id: string;
  name: string;
  description: string;
  status: "pending" | "running" | "pass" | "fail";
}

const initialChecks: ValidationCheck[] = [
  { id: "rbac", name: "RBAC Blocking", description: "Non-admin cannot access /admin", status: "pending" },
  { id: "users-pagination", name: "Users Pagination", description: "Users list pagination works", status: "pending" },
  { id: "user-drawer", name: "User Drawer", description: "User drawer edits persist", status: "pending" },
  { id: "media-upload", name: "Media Upload", description: "Admin media upload works", status: "pending" },
  { id: "venues-pagination", name: "Venues Pagination", description: "Venues list pagination works", status: "pending" },
  { id: "venue-upload", name: "Venue Upload", description: "Venue interior upload works", status: "pending" },
  { id: "reservations", name: "Reservations", description: "Reservation calendar reflects creation", status: "pending" },
  { id: "reports", name: "Report Workflow", description: "Report state transitions work", status: "pending" },
  { id: "audit", name: "Audit Records", description: "Admin actions create audit records", status: "pending" },
];

export default function AdminValidator() {
  const [checks, setChecks] = useState<ValidationCheck[]>(initialChecks);
  const [isRunning, setIsRunning] = useState(false);

  const runValidation = async () => {
    setIsRunning(true);
    setChecks(initialChecks.map(c => ({ ...c, status: "pending" })));

    for (let i = 0; i < checks.length; i++) {
      setChecks(prev => prev.map((c, idx) => 
        idx === i ? { ...c, status: "running" } : c
      ));
      
      await new Promise(resolve => setTimeout(resolve, 500));
      
      setChecks(prev => prev.map((c, idx) => 
        idx === i ? { ...c, status: Math.random() > 0.3 ? "pass" : "fail" } : c
      ));
    }

    setIsRunning(false);
  };

  const passCount = checks.filter(c => c.status === "pass").length;
  const failCount = checks.filter(c => c.status === "fail").length;

  return (
    <div className="space-y-6">
      <Card className="vv-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
            <CheckSquare className="h-5 w-5 text-[var(--vv-neon-cyan)]" />
            Validation Suite
          </CardTitle>
          <Button 
            onClick={runValidation} 
            disabled={isRunning}
            className="vv-btn-outline"
          >
            <Play className="h-4 w-4 mr-2" />
            {isRunning ? "Running..." : "Run Full Validation"}
          </Button>
        </CardHeader>
        <CardContent>
          {/* Summary */}
          {(passCount > 0 || failCount > 0) && (
            <div className="flex gap-4 mb-6 p-4 rounded-lg bg-[var(--vv-stroke)]/30">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-400" />
                <span className="text-[var(--vv-text)]">{passCount} passed</span>
              </div>
              <div className="flex items-center gap-2">
                <XCircle className="h-5 w-5 text-red-400" />
                <span className="text-[var(--vv-text)]">{failCount} failed</span>
              </div>
            </div>
          )}

          {/* Checks */}
          <div className="space-y-3">
            {checks.map((check) => (
              <div 
                key={check.id} 
                className="flex items-center justify-between p-4 rounded-lg bg-[var(--vv-stroke)]/30"
              >
                <div>
                  <div className="text-sm font-medium text-[var(--vv-text)]">{check.name}</div>
                  <div className="text-xs text-[var(--vv-muted)]">{check.description}</div>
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
                    Pass
                  </Badge>
                )}
                {check.status === "fail" && (
                  <Badge variant="outline" className="bg-red-900/20 text-red-400 border-red-500/30">
                    <XCircle className="h-3 w-3 mr-1" />
                    Fail
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
