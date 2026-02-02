import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Flag, AlertTriangle, CheckCircle } from "lucide-react";

export default function AdminReports() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="vv-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Flag className="h-5 w-5 text-red-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--vv-text)]">0</div>
            <div className="text-xs text-[var(--vv-muted)]">Open Reports</div>
          </CardContent>
        </Card>
        <Card className="vv-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="h-5 w-5 text-yellow-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--vv-text)]">0</div>
            <div className="text-xs text-[var(--vv-muted)]">In Progress</div>
          </CardContent>
        </Card>
        <Card className="vv-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-5 w-5 text-green-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--vv-text)]">0</div>
            <div className="text-xs text-[var(--vv-muted)]">Resolved Today</div>
          </CardContent>
        </Card>
      </div>

      <Card className="vv-card">
        <CardHeader>
          <CardTitle className="text-[var(--vv-text)]">Report Queue</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-[var(--vv-muted)]">
            <Flag className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>No open reports</p>
            <p className="text-sm mt-2">Reports will appear here when users flag content</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
