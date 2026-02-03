import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Settings, Bell, Shield, Database } from "lucide-react";

export default function AdminSettings() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Bell className="h-5 w-5 text-[var(--neon-cyan)]" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--text-muted)]">Notification settings coming soon...</p>
          </CardContent>
        </Card>

        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Shield className="h-5 w-5 text-[var(--neon-purple)]" />
              Security
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--text-muted)]">Security settings coming soon...</p>
          </CardContent>
        </Card>

        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Database className="h-5 w-5 text-[var(--neon-magenta)]" />
              Data Management
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--text-muted)]">Data management coming soon...</p>
          </CardContent>
        </Card>

        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Settings className="h-5 w-5 text-green-400" />
              General
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--text-muted)]">General settings coming soon...</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
