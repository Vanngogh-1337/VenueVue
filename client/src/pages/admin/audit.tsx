import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Clock } from "lucide-react";

export default function AdminAudit() {
  return (
    <div className="space-y-6">
      <Card className="vv-card">
        <CardHeader>
          <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
            <FileText className="h-5 w-5 text-[var(--vv-neon-cyan)]" />
            Audit Logs
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-12 text-[var(--vv-muted)]">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>No audit logs yet</p>
            <p className="text-sm mt-2">Admin actions will be logged here</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
