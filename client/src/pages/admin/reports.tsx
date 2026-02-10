import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Flag,
  AlertTriangle,
  CheckCircle,
  Clock,
  ChevronRight,
  Loader2,
  User,
  MessageSquare,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface Report {
  id: number;
  reporterId: number;
  reportedUserId: number;
  reason: string;
  description: string;
  status: string;
  createdAt: string;
  reporterUsername?: string;
  reportedUsername?: string;
}

export default function AdminReports() {
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [filter, setFilter] = useState("all");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: reports = [], isLoading } = useQuery<Report[]>({
    queryKey: ["/api/reports"],
  });

  const updateReportMutation = useMutation({
    mutationFn: async ({ reportId, status }: { reportId: number; status: string }) => {
      return apiRequest("PUT", `/api/reports/${reportId}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/reports"] });
      toast({ title: "Report updated", description: "Status has been changed" });
      setDrawerOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update report", variant: "destructive" });
    },
  });

  const handleReportClick = (report: Report) => {
    setSelectedReport(report);
    setNewStatus(report.status);
    setAdminNotes("");
    setDrawerOpen(true);
  };

  const filteredReports = reports.filter((report) => {
    if (filter === "all") return true;
    if (filter === "open") return report.status === "open" || report.status === "pending";
    if (filter === "resolved") return report.status === "resolved" || report.status === "dismissed";
    return true;
  });

  const openCount = reports.filter((r) => r.status === "open" || r.status === "pending").length;
  const inProgressCount = reports.filter((r) => r.status === "investigating").length;
  const resolvedTodayCount = reports.filter((r) => {
    if (r.status !== "resolved") return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(r.createdAt) >= today;
  }).length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "open":
      case "pending":
        return <Badge variant="outline" className="bg-red-900/20 text-red-400 border-red-500/30">Open</Badge>;
      case "investigating":
        return <Badge variant="outline" className="bg-yellow-900/20 text-yellow-400 border-yellow-500/30">In Progress</Badge>;
      case "resolved":
        return <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">Resolved</Badge>;
      case "dismissed":
        return <Badge variant="outline" className="bg-gray-900/20 text-gray-400 border-gray-500/30">Dismissed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 vv-trim-frame" data-testid="admin-reports-page">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Flag className="h-5 w-5 text-red-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="open-reports-count">{openCount}</div>
            <div className="text-xs text-[var(--text-muted)]">Open Reports</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="h-5 w-5 text-yellow-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="in-progress-count">{inProgressCount}</div>
            <div className="text-xs text-[var(--text-muted)]">In Progress</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-5 w-5 text-green-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="resolved-count">{resolvedTodayCount}</div>
            <div className="text-xs text-[var(--text-muted)]">Resolved Today</div>
          </CardContent>
        </Card>
      </div>

      <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-[var(--text-1)]">Report Queue</CardTitle>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-[150px] bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Reports</SelectItem>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <Loader2 className="h-8 w-8 mx-auto mb-4 animate-spin" />
              <p>Loading reports...</p>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <Flag className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>No reports found</p>
              <p className="text-sm mt-2">Reports will appear here when users flag content</p>
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <Table data-testid="reports-table">
                <TableHeader>
                  <TableRow className="border-[var(--border-soft)]">
                    <TableHead className="text-[var(--text-muted)]">Reporter</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Reported User</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Reason</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Status</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Date</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReports.map((report) => (
                    <TableRow
                      key={report.id}
                      className="border-[var(--border-soft)] hover:bg-[var(--border-soft)]/30 cursor-pointer"
                      onClick={() => handleReportClick(report)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-[var(--text-muted)]" />
                          <span className="text-[var(--text-1)]">{report.reporterUsername || `User #${report.reporterId}`}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-[var(--text-1)]">{report.reportedUsername || `User #${report.reportedUserId}`}</span>
                      </TableCell>
                      <TableCell className="text-[var(--text-muted)]">{report.reason}</TableCell>
                      <TableCell>{getStatusBadge(report.status)}</TableCell>
                      <TableCell className="text-[var(--text-muted)]">
                        {new Date(report.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          className="w-full sm:w-[540px] bg-[var(--surface-1)] border-[var(--border-soft)] p-0"
          data-testid="admin-report-drawer"
        >
          {selectedReport && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--border-soft)]">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-red-500/20 flex items-center justify-center">
                    <Flag className="h-6 w-6 text-red-400" />
                  </div>
                  <div>
                    <SheetTitle className="text-[var(--text-1)]">Report #{selectedReport.id}</SheetTitle>
                    <p className="text-sm text-[var(--text-muted)]">{selectedReport.reason}</p>
                  </div>
                </div>
              </SheetHeader>

              <ScrollArea className="h-[calc(100vh-10rem)]">
                <div className="p-6 space-y-4">
                  <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                    <div className="text-xs text-[var(--text-muted)] mb-1">Description</div>
                    <div className="text-[var(--text-1)]">{selectedReport.description || "No description provided"}</div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Reporter</div>
                      <div className="text-[var(--text-1)]">{selectedReport.reporterUsername || `User #${selectedReport.reporterId}`}</div>
                    </div>
                    <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Reported User</div>
                      <div className="text-[var(--text-1)]">{selectedReport.reportedUsername || `User #${selectedReport.reportedUserId}`}</div>
                    </div>
                  </div>

                  <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                    <div className="text-xs text-[var(--text-muted)] mb-1">Submitted</div>
                    <div className="text-[var(--text-1)]">{new Date(selectedReport.createdAt).toLocaleString()}</div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Update Status</Label>
                    <Select value={newStatus} onValueChange={setNewStatus}>
                      <SelectTrigger className="bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="investigating">Investigating</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="dismissed">Dismissed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Admin Notes</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Add notes about this report..."
                      className="vv-glass-input bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)] min-h-[80px]"
                    />
                  </div>

                  <Button
                    onClick={() => updateReportMutation.mutate({ reportId: selectedReport.id, status: newStatus })}
                    disabled={updateReportMutation.isPending}
                    className="w-full bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                  >
                    {updateReportMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <CheckCircle className="h-4 w-4 mr-2" />
                    )}
                    Update Report
                  </Button>
                </div>
              </ScrollArea>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
