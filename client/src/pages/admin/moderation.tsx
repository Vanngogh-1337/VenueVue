import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Image,
  Trash2,
  Eye,
  Flag,
  RotateCcw,
  User,
  MapPin,
  Loader2,
  Clock,
  AlertTriangle,
  Filter,
  Building2,
  Camera,
  Film,
  StickyNote,
  Ban,
  EyeOff,
  ExternalLink,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { queryClient } from "@/lib/queryClient";

const BAN_REASONS = [
  { value: "spam", label: "Spam" },
  { value: "harassment", label: "Harassment" },
  { value: "minor_safety", label: "Minor Safety Risk" },
  { value: "fraud", label: "Fraud" },
  { value: "impersonation", label: "Impersonation" },
  { value: "explicit_content", label: "Explicit Content" },
  { value: "other", label: "Other" },
] as const;

interface ModerationItem {
  id: string;
  rawId: number;
  contentType: "user_media" | "venue_media" | "story";
  thumbnailUrl: string;
  ownerId: number;
  ownerDisplayName: string;
  venueId: number | null;
  venueName: string | null;
  status: "clean" | "flagged" | "removed";
  createdAt: string;
  deletedAt: string | null;
  caption?: string;
  expiresAt?: string;
}

type FilterType = "all" | "flagged" | "recent" | "removed" | "reports";

const filterOptions: { value: FilterType; label: string; icon: React.ReactNode }[] = [
  { value: "all", label: "All Content", icon: <Filter className="h-4 w-4" /> },
  { value: "flagged", label: "Flagged Media", icon: <Flag className="h-4 w-4" /> },
  { value: "recent", label: "Recent Uploads", icon: <Clock className="h-4 w-4" /> },
  { value: "removed", label: "Removed Content", icon: <Trash2 className="h-4 w-4" /> },
  { value: "reports", label: "Reports Queue", icon: <AlertTriangle className="h-4 w-4" /> },
];

function getContentTypeIcon(type: string) {
  switch (type) {
    case "user_media":
      return <Camera className="h-3 w-3" />;
    case "venue_media":
      return <Building2 className="h-3 w-3" />;
    case "story":
      return <Film className="h-3 w-3" />;
    default:
      return <Image className="h-3 w-3" />;
  }
}

function getStatusBadge(status: string, deletedAt: string | null) {
  if (deletedAt || status === "removed") {
    return (
      <Badge variant="outline" className="bg-red-900/20 text-red-400 border-red-500/30">
        Removed
      </Badge>
    );
  }
  if (status === "flagged") {
    return (
      <Badge variant="outline" className="bg-yellow-900/20 text-yellow-400 border-yellow-500/30">
        Flagged
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">
      Clean
    </Badge>
  );
}

export default function AdminModeration() {
  const [selectedItem, setSelectedItem] = useState<ModerationItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [noteText, setNoteText] = useState("");
  const [banReason, setBanReason] = useState("spam");

  const qc = useQueryClient();
  const { toast } = useToast();

  const banMutation = useMutation({
    mutationFn: async ({ userId, reason }: { userId: number; reason: string }) => {
      const res = await apiRequest('POST', `/api/admin/users/${userId}/ban`, { reason });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'User banned' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin'] });
      qc.invalidateQueries({ queryKey: ['/api/admin/moderation/queue'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to ban user', variant: 'destructive' });
    },
  });

  const unbanMutation = useMutation({
    mutationFn: async ({ userId }: { userId: number }) => {
      const res = await apiRequest('POST', `/api/admin/users/${userId}/unban`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'User unbanned' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin'] });
      qc.invalidateQueries({ queryKey: ['/api/admin/moderation/queue'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to unban user', variant: 'destructive' });
    },
  });

  const { data: queue = [], isLoading } = useQuery<ModerationItem[]>({
    queryKey: ["/api/admin/moderation/queue", activeFilter],
    queryFn: async () => {
      const res = await fetch(`/api/admin/moderation/queue?filter=${activeFilter}`);
      if (!res.ok) throw new Error("Failed to fetch queue");
      return res.json();
    },
  });

  const { data: reports = [] } = useQuery<{ id: number; status: string }[]>({
    queryKey: ["/api/admin/reports"],
  });

  const moderationMutation = useMutation({
    mutationFn: async ({ contentType, id, action, note }: { contentType: string; id: number; action: string; note?: string }) => {
      return apiRequest("POST", `/api/admin/moderation/${contentType}/${id}/action`, { action, note });
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ["/api/admin/moderation/queue"] });
      toast({
        title: "Action completed",
        description: `Content ${variables.action}d successfully`,
      });
      setNoteText("");
      if (variables.action === "remove") {
        setDrawerOpen(false);
        setSelectedItem(null);
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to perform action",
        variant: "destructive",
      });
    },
  });

  const handleAction = (action: "remove" | "restore" | "flag") => {
    if (!selectedItem) return;
    moderationMutation.mutate({
      contentType: selectedItem.contentType,
      id: selectedItem.rawId,
      action,
      note: noteText || undefined,
    });
  };

  const openReportsCount = reports.filter((r) => r.status === "pending" || r.status === "open").length;

  return (
    <div className="flex gap-6 h-[calc(100vh-12rem)] vv-trim-frame" data-testid="admin-moderation-page">
      {/* Left Sidebar - Saved Views */}
      <div className="w-56 shrink-0 space-y-2 vv-glass-v3 vv-glass-card p-4 rounded-2xl" data-glass="true" data-testid="moderation-sidebar">
        <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-3 px-2">
          Saved Views
        </div>
        {filterOptions.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setActiveFilter(opt.value)}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all",
              "hover:bg-[var(--border-soft)]",
              activeFilter === opt.value
                ? "bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] border border-[var(--neon-cyan)]/30"
                : "text-[var(--text-muted)]"
            )}
            data-testid={`filter-${opt.value}`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.value === "reports" && openReportsCount > 0 && (
              <Badge className="ml-auto bg-red-600 text-white text-xs h-5 px-1.5">
                {openReportsCount}
              </Badge>
            )}
          </button>
        ))}
      </div>

      {/* Center - Queue List */}
      <Card className="flex-1 vv-glass-v3 vv-glass-card overflow-hidden">
        <CardContent className="p-0 h-full">
          <div className="p-4 border-b border-[var(--border-soft)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-[var(--text-1)]">Moderation Queue</h2>
              <Badge variant="outline" className="bg-[var(--border-soft)] text-[var(--text-muted)]">
                {queue.length} items
              </Badge>
            </div>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-[var(--neon-cyan)]" />
            </div>
          ) : queue.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-[var(--text-muted)]">
              <Image className="h-12 w-12 mb-4 opacity-30" />
              <p>No content in this view</p>
            </div>
          ) : (
            <ScrollArea className="h-[calc(100%-4rem)]" data-testid="moderation-queue-list">
              <div className="p-4 space-y-2">
                {queue.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`moderation-row-${item.id}`}
                    onClick={() => {
                      setSelectedItem(item);
                      setDrawerOpen(true);
                    }}
                    className={cn(
                      "flex items-center gap-4 p-3 rounded-lg cursor-pointer transition-all",
                      "hover:bg-[var(--border-soft)]/50 border border-transparent",
                      selectedItem?.id === item.id && "border-[var(--neon-cyan)]/50 bg-[var(--neon-cyan)]/5"
                    )}
                  >
                    {/* Thumbnail */}
                    <div className="w-14 h-14 rounded-lg bg-[var(--border-soft)] overflow-hidden shrink-0">
                      {item.thumbnailUrl && (
                        <img
                          src={item.thumbnailUrl}
                          alt="Content"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <User className="h-3 w-3 text-[var(--text-muted)]" />
                        <span className="text-sm text-[var(--text-1)] truncate">
                          {item.ownerDisplayName}
                        </span>
                      </div>
                      {item.venueName && (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-3 w-3 text-[var(--text-muted)]" />
                          <span className="text-xs text-[var(--text-muted)] truncate">
                            {item.venueName}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Badges */}
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge
                        variant="outline"
                        className="bg-[var(--border-soft)]/50 text-[var(--text-muted)] border-[var(--border-soft)] flex items-center gap-1"
                      >
                        {getContentTypeIcon(item.contentType)}
                        <span className="text-xs">{item.contentType.replace("_", " ")}</span>
                      </Badge>
                      {getStatusBadge(item.status, item.deletedAt)}
                    </div>

                    {/* Time */}
                    <div className="text-xs text-[var(--text-muted)] shrink-0 w-24 text-right">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleDateString()
                        : "Unknown"}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Right - Detail Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          className="w-full sm:w-[480px] bg-[var(--surface-1)] border-[var(--border-soft)] p-0"
          data-testid="moderation-drawer"
        >
          {selectedItem && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--border-soft)]">
                <SheetTitle className="text-[var(--text-1)] flex items-center gap-2">
                  {getContentTypeIcon(selectedItem.contentType)}
                  <span className="capitalize">{selectedItem.contentType.replace("_", " ")}</span>
                  <span className="text-[var(--text-muted)] font-normal">#{selectedItem.rawId}</span>
                </SheetTitle>
              </SheetHeader>

              <ScrollArea className="h-[calc(100vh-10rem)]">
                <div className="p-6 space-y-6">
                  {/* Large Preview */}
                  <div className="aspect-square max-h-[300px] rounded-xl overflow-hidden bg-[var(--border-soft)]">
                    {selectedItem.thumbnailUrl && (
                      <img
                        src={selectedItem.thumbnailUrl}
                        alt="Content preview"
                        className="w-full h-full object-contain"
                      />
                    )}
                  </div>

                  {/* Status */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-[var(--text-muted)]">Status</span>
                    {getStatusBadge(selectedItem.status, selectedItem.deletedAt)}
                  </div>

                  {/* Owner Info */}
                  <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg space-y-3">
                    <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">
                      Owner
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-[var(--text-muted)]" />
                        <span className="text-[var(--text-1)]">{selectedItem.ownerDisplayName}</span>
                      </div>
                      <Link href={`/user/${selectedItem.ownerId}`}>
                        <Button variant="ghost" size="sm" className="text-[var(--neon-cyan)]">
                          <ExternalLink className="h-4 w-4 mr-1" />
                          View
                        </Button>
                      </Link>
                    </div>
                    {selectedItem.venueName && (
                      <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-soft)]">
                        <Building2 className="h-4 w-4 text-[var(--text-muted)]" />
                        <span className="text-sm text-[var(--text-muted)]">{selectedItem.venueName}</span>
                      </div>
                    )}
                  </div>

                  {/* Caption (for stories) */}
                  {selectedItem.caption && (
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2">
                        Caption
                      </div>
                      <p className="text-[var(--text-1)] text-sm">{selectedItem.caption}</p>
                    </div>
                  )}

                  {/* Timestamps */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="vv-glass-v3 vv-glass-card p-3 rounded-lg">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Created</div>
                      <div className="text-sm text-[var(--text-1)]">
                        {selectedItem.createdAt
                          ? new Date(selectedItem.createdAt).toLocaleString()
                          : "Unknown"}
                      </div>
                    </div>
                    {selectedItem.expiresAt && (
                      <div className="vv-glass-v3 vv-glass-card p-3 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">Expires</div>
                        <div className="text-sm text-[var(--text-1)]">
                          {new Date(selectedItem.expiresAt).toLocaleString()}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Add Note */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] uppercase tracking-wider">
                      <StickyNote className="h-3 w-3" />
                      Add Note (audit log)
                    </div>
                    <Textarea
                      placeholder="Enter moderation note..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-3 pt-4 border-t border-[var(--border-soft)]">
                    <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2">
                      Actions
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        data-testid="moderation-remove-btn"
                        onClick={() => handleAction("remove")}
                        disabled={moderationMutation.isPending || selectedItem.deletedAt !== null}
                        className="border-red-500/30 text-red-400 hover:bg-red-900/20"
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Remove
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        data-testid="moderation-restore-btn"
                        onClick={() => handleAction("restore")}
                        disabled={moderationMutation.isPending || selectedItem.deletedAt === null}
                        className="border-green-500/30 text-green-400 hover:bg-green-900/20"
                      >
                        <RotateCcw className="h-4 w-4 mr-1" />
                        Restore
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        data-testid="moderation-flag-btn"
                        onClick={() => handleAction("flag")}
                        disabled={moderationMutation.isPending || selectedItem.status === "flagged"}
                        className="border-yellow-500/30 text-yellow-400 hover:bg-yellow-900/20"
                      >
                        <Flag className="h-4 w-4 mr-1" />
                        Flag
                      </Button>
                    </div>

                    {/* Ban/Unban User */}
                    <div className="space-y-2 pt-2">
                      <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">
                        User Actions
                      </div>
                      <div className="flex items-center gap-2">
                        <Select value={banReason} onValueChange={setBanReason}>
                          <SelectTrigger className="flex-1 h-8 text-xs bg-black/20 border-white/10 text-[var(--text-1)]">
                            <SelectValue placeholder="Ban Reason" />
                          </SelectTrigger>
                          <SelectContent>
                            {BAN_REASONS.map((r) => (
                              <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-red-500/30 text-red-400 hover:bg-red-900/20"
                          onClick={() => banMutation.mutate({ userId: selectedItem.ownerId, reason: banReason })}
                          disabled={banMutation.isPending}
                        >
                          <Ban className="h-4 w-4 mr-1" />
                          Ban
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-green-500/30 text-green-400 hover:bg-green-900/20"
                          onClick={() => unbanMutation.mutate({ userId: selectedItem.ownerId })}
                          disabled={unbanMutation.isPending}
                        >
                          Unban
                        </Button>
                      </div>
                    </div>

                    {/* Quick Links */}
                    <div className="flex gap-2 pt-2">
                      <Link href={`/admin/users?search=${selectedItem.ownerId}`} className="flex-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full text-[var(--text-muted)] hover:text-[var(--neon-cyan)]"
                        >
                          <ExternalLink className="h-4 w-4 mr-1" />
                          View User
                        </Button>
                      </Link>
                      {selectedItem.venueId && (
                        <Link href={`/admin/venues?search=${selectedItem.venueId}`} className="flex-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="w-full text-[var(--text-muted)] hover:text-red-400"
                          >
                            <EyeOff className="h-4 w-4 mr-1" />
                            Hide Venue
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </ScrollArea>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
