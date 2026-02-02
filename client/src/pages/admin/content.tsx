import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Image, Video, FileText } from "lucide-react";

export default function AdminContent() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
              <Image className="h-5 w-5 text-[var(--vv-neon-cyan)]" />
              Stories
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--vv-muted)]">Story moderation coming in Phase 3...</p>
          </CardContent>
        </Card>
        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
              <Video className="h-5 w-5 text-[var(--vv-neon-violet)]" />
              Photos
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--vv-muted)]">Photo moderation coming in Phase 3...</p>
          </CardContent>
        </Card>
        <Card className="vv-card">
          <CardHeader>
            <CardTitle className="text-[var(--vv-text)] flex items-center gap-2">
              <FileText className="h-5 w-5 text-[var(--vv-neon-pink)]" />
              Posts
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[var(--vv-muted)]">Post moderation coming in Phase 3...</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
