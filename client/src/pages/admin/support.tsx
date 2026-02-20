import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  Mail,
  AlertTriangle,
  CheckCircle,
  ChevronRight,
  Loader2,
  Clock,
  Send,
  User,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SupportTicket {
  id: number;
  userId: number | null;
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  assignedTo: number | null;
  adminNotes: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface TicketReply {
  id: number;
  ticketId: number;
  userId: number | null;
  isStaff: boolean;
  message: string;
  createdAt: string;
}

export default function AdminSupport() {
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [newPriority, setNewPriority] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [replyMessage, setReplyMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: tickets = [], isLoading } = useQuery<SupportTicket[]>({
    queryKey: ["/api/admin/support/tickets", statusFilter, categoryFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (categoryFilter !== "all") params.set("category", categoryFilter);
      const qs = params.toString();
      const res = await fetch(`/api/admin/support/tickets${qs ? `?${qs}` : ""}`);
      if (!res.ok) throw new Error("Failed to fetch tickets");
      return res.json();
    },
  });

  const { data: replies = [] } = useQuery<TicketReply[]>({
    queryKey: ["/api/support/tickets", selectedTicket?.id, "replies"],
    queryFn: async () => {
      if (!selectedTicket) return [];
      const res = await fetch(`/api/support/tickets/${selectedTicket.id}/replies`);
      if (!res.ok) throw new Error("Failed to fetch replies");
      return res.json();
    },
    enabled: !!selectedTicket,
  });

  const updateTicketMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTicket) return;
      return apiRequest("PATCH", `/api/admin/support/tickets/${selectedTicket.id}`, {
        status: newStatus,
        priority: newPriority,
        adminNotes,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/support/tickets"] });
      toast({ title: "Ticket updated", description: "Changes have been saved" });
      setDrawerOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update ticket", variant: "destructive" });
    },
  });

  const replyMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTicket) return;
      return apiRequest("POST", `/api/admin/support/tickets/${selectedTicket.id}/replies`, {
        message: replyMessage,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/support/tickets", selectedTicket?.id, "replies"] });
      toast({ title: "Reply sent", description: "Your reply has been sent to the user" });
      setReplyMessage("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send reply", variant: "destructive" });
    },
  });

  const handleTicketClick = (ticket: SupportTicket) => {
    setSelectedTicket(ticket);
    setNewStatus(ticket.status);
    setNewPriority(ticket.priority);
    setAdminNotes(ticket.adminNotes || "");
    setReplyMessage("");
    setDrawerOpen(true);
  };

  const openCount = tickets.filter((t) => t.status === "open").length;
  const inProgressCount = tickets.filter((t) => t.status === "in_progress").length;
  const resolvedTodayCount = tickets.filter((t) => {
    if (t.status !== "resolved") return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(t.updatedAt) >= today;
  }).length;

  const categories = Array.from(new Set(tickets.map((t) => t.category))).filter(Boolean);

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "low":
        return <Badge variant="outline" className="bg-gray-900/20 text-gray-400 border-gray-500/30">Low</Badge>;
      case "normal":
        return <Badge variant="outline" className="bg-blue-900/20 text-blue-400 border-blue-500/30">Normal</Badge>;
      case "high":
        return <Badge variant="outline" className="bg-orange-900/20 text-orange-400 border-orange-500/30">High</Badge>;
      case "urgent":
        return <Badge variant="outline" className="bg-red-900/20 text-red-400 border-red-500/30">Urgent</Badge>;
      default:
        return <Badge variant="outline">{priority}</Badge>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "open":
        return <Badge variant="outline" className="bg-red-900/20 text-red-400 border-red-500/30">Open</Badge>;
      case "in_progress":
        return <Badge variant="outline" className="bg-yellow-900/20 text-yellow-400 border-yellow-500/30">In Progress</Badge>;
      case "resolved":
        return <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">Resolved</Badge>;
      case "closed":
        return <Badge variant="outline" className="bg-gray-900/20 text-gray-400 border-gray-500/30">Closed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 vv-trim-frame" data-testid="admin-support-page">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Mail className="h-5 w-5 text-red-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="open-tickets-count">{openCount}</div>
            <div className="text-xs text-[var(--text-muted)]">Open Tickets</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-5 w-5 text-yellow-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="in-progress-tickets-count">{inProgressCount}</div>
            <div className="text-xs text-[var(--text-muted)]">In Progress</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-5 w-5 text-green-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="resolved-today-count">{resolvedTodayCount}</div>
            <div className="text-xs text-[var(--text-muted)]">Resolved Today</div>
          </CardContent>
        </Card>
      </div>

      <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-[var(--text-1)]">Ticket Queue</CardTitle>
          <div className="flex items-center gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px] bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[150px] bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <Loader2 className="h-8 w-8 mx-auto mb-4 animate-spin" />
              <p>Loading tickets...</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <Mail className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>No support tickets found</p>
              <p className="text-sm mt-2">Tickets will appear here when users submit requests</p>
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <Table data-testid="tickets-table">
                <TableHeader>
                  <TableRow className="border-[var(--border-soft)]">
                    <TableHead className="text-[var(--text-muted)]">Requester Name</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Email</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Category</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Subject</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Priority</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Status</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Date</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tickets.map((ticket) => (
                    <TableRow
                      key={ticket.id}
                      className="border-[var(--border-soft)] hover:bg-[var(--border-soft)]/30 cursor-pointer"
                      onClick={() => handleTicketClick(ticket)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-[var(--text-muted)]" />
                          <span className="text-[var(--text-1)]">{ticket.name}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-[var(--text-muted)]">{ticket.email}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-purple-900/20 text-purple-400 border-purple-500/30">{ticket.category}</Badge>
                      </TableCell>
                      <TableCell className="text-[var(--text-1)] max-w-[200px] truncate">{ticket.subject}</TableCell>
                      <TableCell>{getPriorityBadge(ticket.priority)}</TableCell>
                      <TableCell>{getStatusBadge(ticket.status)}</TableCell>
                      <TableCell className="text-[var(--text-muted)]">
                        {new Date(ticket.createdAt).toLocaleDateString()}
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
          data-testid="admin-ticket-drawer"
        >
          {selectedTicket && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--border-soft)]">
                <div className="flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-blue-500/20 flex items-center justify-center">
                    <Mail className="h-6 w-6 text-blue-400" />
                  </div>
                  <div>
                    <SheetTitle className="text-[var(--text-1)]">Ticket #{selectedTicket.id}</SheetTitle>
                    <p className="text-sm text-[var(--text-muted)]">{selectedTicket.subject}</p>
                  </div>
                </div>
              </SheetHeader>

              <ScrollArea className="h-[calc(100vh-10rem)]">
                <div className="p-6 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Name</div>
                      <div className="text-[var(--text-1)]">{selectedTicket.name}</div>
                    </div>
                    <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Email</div>
                      <div className="text-[var(--text-1)] text-sm break-all">{selectedTicket.email}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Category</div>
                      <div className="text-[var(--text-1)]">{selectedTicket.category}</div>
                    </div>
                    <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Submitted</div>
                      <div className="text-[var(--text-1)]">{new Date(selectedTicket.createdAt).toLocaleString()}</div>
                    </div>
                  </div>

                  <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                    <div className="text-xs text-[var(--text-muted)] mb-1">Subject</div>
                    <div className="text-[var(--text-1)] font-medium">{selectedTicket.subject}</div>
                  </div>

                  <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                    <div className="text-xs text-[var(--text-muted)] mb-1">Message</div>
                    <div className="text-[var(--text-1)] whitespace-pre-wrap">{selectedTicket.message}</div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Update Status</Label>
                    <Select value={newStatus} onValueChange={setNewStatus}>
                      <SelectTrigger className="bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Open</SelectItem>
                        <SelectItem value="in_progress">In Progress</SelectItem>
                        <SelectItem value="resolved">Resolved</SelectItem>
                        <SelectItem value="closed">Closed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Update Priority</Label>
                    <Select value={newPriority} onValueChange={setNewPriority}>
                      <SelectTrigger className="bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-[var(--text-muted)]">Admin Notes</Label>
                    <Textarea
                      value={adminNotes}
                      onChange={(e) => setAdminNotes(e.target.value)}
                      placeholder="Add internal notes about this ticket..."
                      className="vv-glass-input bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)] min-h-[80px]"
                    />
                  </div>

                  <Button
                    onClick={() => updateTicketMutation.mutate()}
                    disabled={updateTicketMutation.isPending}
                    className="w-full bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                  >
                    {updateTicketMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <CheckCircle className="h-4 w-4 mr-2" />
                    )}
                    Update Ticket
                  </Button>

                  <div className="border-t border-[var(--border-soft)] pt-4 space-y-3">
                    <Label className="text-[var(--text-muted)]">Reply to User</Label>
                    <Textarea
                      value={replyMessage}
                      onChange={(e) => setReplyMessage(e.target.value)}
                      placeholder="Type your reply..."
                      className="vv-glass-input bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)] min-h-[80px]"
                    />
                    <Button
                      onClick={() => replyMutation.mutate()}
                      disabled={replyMutation.isPending || !replyMessage.trim()}
                      className="w-full bg-blue-600 text-white hover:bg-blue-700"
                    >
                      {replyMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      Send Reply
                    </Button>
                  </div>

                  {replies.length > 0 && (
                    <div className="border-t border-[var(--border-soft)] pt-4 space-y-3">
                      <Label className="text-[var(--text-muted)]">Previous Replies</Label>
                      {replies.map((reply) => (
                        <div
                          key={reply.id}
                          className={`vv-glass-v3 vv-glass-card p-4 ${reply.isStaff ? "border-l-2 border-l-blue-500" : "border-l-2 border-l-gray-500"}`}
                          data-glass="true"
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-medium text-[var(--text-1)]">
                              {reply.isStaff ? "Staff" : "User"}
                            </span>
                            <span className="text-xs text-[var(--text-muted)]">
                              {new Date(reply.createdAt).toLocaleString()}
                            </span>
                          </div>
                          <div className="text-sm text-[var(--text-1)] whitespace-pre-wrap">{reply.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </ScrollArea>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
