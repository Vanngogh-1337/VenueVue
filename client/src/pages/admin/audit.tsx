import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, Shield, Clock, User, AlertTriangle, ChevronDown, Filter, Loader2 } from "lucide-react";

interface AuditLog {
  id: number;
  actorAdminId: number;
  actorRole: string;
  actionType: string;
  targetType: string;
  targetId: string;
  metadataJson: string | null;
  createdAt: string;
  actor: { id: number; username: string; displayName: string | null } | null;
  metadata: Record<string, any> | null;
}

const ACTION_TYPES = [
  "all",
  "USER_BAN",
  "USER_UNBAN",
  "USER_ROLE_CHANGE",
  "USER_DELETE",
  "FORCE_CHECKOUT",
  "USER_MEDIA_DELETE",
  "VENUE_MEDIA_DELETE",
  "FORCE_LOGOUT_ALL",
  "BAN_USER",
  "UNBAN_USER",
  "EMERGENCY_DISABLE_DATING",
] as const;

const TARGET_TYPES = ["all", "user", "venue", "story", "media", "sessions", "system"] as const;

interface AuditLogV2 {
  id: number;
  actorUserId: number;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  metadata: string | null;
  createdAt: string;
}

const LIMIT = 25;

function getActionBadgeStyle(actionType: string): string {
  if (actionType.includes("BAN")) return "bg-red-500/20 text-red-400 border-red-500/30";
  if (actionType.includes("ROLE")) return "bg-blue-500/20 text-blue-400 border-blue-500/30";
  if (actionType.includes("DELETE")) return "bg-orange-500/20 text-orange-400 border-orange-500/30";
  if (actionType.includes("CHECKOUT")) return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
  if (actionType.includes("LOGOUT")) return "bg-purple-500/20 text-purple-400 border-purple-500/30";
  return "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/30";
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function MetadataDetails({ metadata }: { metadata: Record<string, any> | null }) {
  const [expanded, setExpanded] = useState(false);
  if (!metadata || Object.keys(metadata).length === 0) {
    return <span className="text-[var(--text-muted)] text-xs">—</span>;
  }
  return (
    <div>
      <Button
        variant="ghost"
        size="sm"
        className="h-6 px-2 text-xs text-[var(--neon-cyan)] hover:text-[var(--neon-cyan)]"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "Hide" : "View"}
        <ChevronDown className={`h-3 w-3 ml-1 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </Button>
      {expanded && (
        <div className="mt-1 p-2 rounded text-xs bg-black/30 border border-white/5 max-w-xs overflow-auto">
          {Object.entries(metadata).map(([key, value]) => (
            <div key={key} className="flex gap-2 py-0.5">
              <span className="text-[var(--text-muted)] shrink-0">{key}:</span>
              <span className="text-[var(--text-1)] break-all">{typeof value === "object" ? JSON.stringify(value) : String(value)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminAudit() {
  const [actionType, setActionType] = useState("all");
  const [targetType, setTargetType] = useState("all");
  const [offset, setOffset] = useState(0);

  const queryParams = new URLSearchParams();
  if (actionType !== "all") queryParams.set("actionType", actionType);
  if (targetType !== "all") queryParams.set("targetType", targetType);
  queryParams.set("limit", String(LIMIT));
  queryParams.set("offset", String(offset));

  const { data: logs, isLoading, isFetching } = useQuery<AuditLog[]>({
    queryKey: ["/api/admin/audit", actionType, targetType, offset],
    queryFn: async () => {
      const res = await fetch(`/api/admin/audit?${queryParams.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch audit logs");
      return res.json();
    },
  });

  const { data: auditLogsV2 } = useQuery<AuditLogV2[]>({
    queryKey: ['/api/admin/audit-log'],
  });

  const handleFilterChange = (type: "action" | "target", value: string) => {
    setOffset(0);
    if (type === "action") setActionType(value);
    else setTargetType(value);
  };

  return (
    <div className="space-y-4 vv-trim-frame">
      <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
        <CardHeader className="pb-3">
          <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
            <FileText className="h-5 w-5 text-[var(--neon-cyan)]" />
            Audit Logs
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-[var(--text-muted)]" />
              <span className="text-sm text-[var(--text-muted)]">Filters:</span>
            </div>
            <Select value={actionType} onValueChange={(v) => handleFilterChange("action", v)}>
              <SelectTrigger className="w-[180px] h-8 text-xs bg-black/20 border-white/10 text-[var(--text-1)]">
                <SelectValue placeholder="Action Type" />
              </SelectTrigger>
              <SelectContent>
                {ACTION_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t === "all" ? "All Actions" : t.replace(/_/g, " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={targetType} onValueChange={(v) => handleFilterChange("target", v)}>
              <SelectTrigger className="w-[150px] h-8 text-xs bg-black/20 border-white/10 text-[var(--text-1)]">
                <SelectValue placeholder="Target Type" />
              </SelectTrigger>
              <SelectContent>
                {TARGET_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t === "all" ? "All Targets" : t.charAt(0).toUpperCase() + t.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isFetching && <Loader2 className="h-4 w-4 animate-spin text-[var(--neon-cyan)]" />}
          </div>

          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full bg-white/5" />
              ))}
            </div>
          ) : !logs || logs.length === 0 ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <Clock className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>No audit logs found</p>
              <p className="text-sm mt-2">Try adjusting your filters</p>
            </div>
          ) : (
            <>
              <ScrollArea className="w-full">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="text-[var(--text-muted)] text-xs">Date</TableHead>
                      <TableHead className="text-[var(--text-muted)] text-xs">Admin</TableHead>
                      <TableHead className="text-[var(--text-muted)] text-xs">Action</TableHead>
                      <TableHead className="text-[var(--text-muted)] text-xs">Target</TableHead>
                      <TableHead className="text-[var(--text-muted)] text-xs">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.map((log) => (
                      <TableRow key={log.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="text-xs text-[var(--text-muted)] whitespace-nowrap">
                          {formatDate(log.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {log.actorRole === "super_admin" ? (
                              <Shield className="h-3.5 w-3.5 text-[var(--neon-cyan)]" />
                            ) : (
                              <User className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            )}
                            <span className="text-xs text-[var(--text-1)]">
                              {log.actor?.displayName || log.actor?.username || `Admin #${log.actorAdminId}`}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-xs border ${getActionBadgeStyle(log.actionType)}`}>
                            {log.actionType.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs text-[var(--text-1)]">
                            {log.targetType}
                            <span className="text-[var(--text-muted)]"> #{log.targetId}</span>
                          </span>
                        </TableCell>
                        <TableCell>
                          <MetadataDetails metadata={log.metadata} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[var(--text-muted)]">
                  Showing {offset + 1}–{offset + logs.length} entries
                </span>
                <div className="flex gap-2">
                  {offset > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs border-white/10 text-[var(--text-1)] hover:bg-white/5"
                      onClick={() => setOffset(Math.max(0, offset - LIMIT))}
                    >
                      Previous
                    </Button>
                  )}
                  {logs.length === LIMIT && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs border-white/10 text-[var(--text-1)] hover:bg-white/5"
                      onClick={() => setOffset(offset + LIMIT)}
                    >
                      Load More
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {auditLogsV2 && auditLogsV2.length > 0 && (
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader className="pb-3">
            <CardTitle className="text-[var(--text-1)] flex items-center gap-2">
              <Shield className="h-5 w-5 text-[var(--neon-cyan)]" />
              Admin Actions (v2 Audit Trail)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="w-full">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/10 hover:bg-transparent">
                    <TableHead className="text-[var(--text-muted)] text-xs">Timestamp</TableHead>
                    <TableHead className="text-[var(--text-muted)] text-xs">Actor</TableHead>
                    <TableHead className="text-[var(--text-muted)] text-xs">Action</TableHead>
                    <TableHead className="text-[var(--text-muted)] text-xs">Target</TableHead>
                    <TableHead className="text-[var(--text-muted)] text-xs">Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogsV2.map((log) => (
                    <TableRow key={log.id} className="border-white/5 hover:bg-white/5">
                      <TableCell className="text-xs text-[var(--text-muted)] whitespace-nowrap">
                        {formatDate(log.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          {log.actorRole === "super_admin" ? (
                            <Shield className="h-3.5 w-3.5 text-[var(--neon-cyan)]" />
                          ) : (
                            <User className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                          )}
                          <span className="text-xs text-[var(--text-1)]">
                            {log.actorRole} #{log.actorUserId}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-xs border ${getActionBadgeStyle(log.action)}`}>
                          {log.action.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-[var(--text-1)]">
                          {log.targetType}
                          <span className="text-[var(--text-muted)]"> #{log.targetId}</span>
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-[var(--text-muted)]">
                          {log.reason || "—"}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
