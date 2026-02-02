import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings, Bell, Shield, Database } from "lucide-react";

export default function AdminSettings() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
              <Bell className="h-5 w-5 text-[var(--vv-neon-cyan)]" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--vv-muted)]">Notification settings coming soon...</p>
          </CardContent>
        </Card>

        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
              <Shield className="h-5 w-5 text-[var(--vv-neon-violet)]" />
              Security
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--vv-muted)]">Security settings coming soon...</p>
          </CardContent>
        </Card>

        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
              <Database className="h-5 w-5 text-[var(--vv-neon-pink)]" />
              Data Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--vv-muted)]">Data management coming soon...</p>
          </CardContent>
        </Card>

        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
              <Settings className="h-5 w-5 text-green-400" />
              General
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--vv-muted)]">General settings coming soon...</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
