import { useState, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ShieldAlert,
  Download,
  MessageSquare,
  UserCircle,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { queryClient } from "@/lib/queryClient";
import { featureFlags } from "@/lib/featureFlags";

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
  id: number;
  createdAt: string;
  updatedAt: string;
  sourceType: string;
  sourceId: number;
  uploaderUserId: number;
  venueId: number | null;
  checkinId: number | null;
  beaconMode: string | null;
  geoLat: number | null;
  geoLng: number | null;
  city: string | null;
  country: string | null;
  status: "queued" | "flagged" | "under_review" | "removed" | "approved";
  severity: number;
  reasonTags: string[];
  reportCount: number;
  isVenueOwned: boolean;
  isMinorRelated: boolean;
  lastReviewedBy: number | null;
  lastReviewedAt: string | null;
  decisionNote: string | null;
}

interface AuditEntry {
  id: number;
  action: string;
  performedBy: number;
  performedAt: string;
  note: string | null;
  previousStatus: string | null;
  newStatus: string | null;
}

interface ModerationFilters {
  status: string[];
  sourceType: string[];
  severity: number | null;
  beaconMode: string[];
  isMinorRelated: boolean | null;
  isVenueOwned: boolean | null;
  reportedOnly: boolean;
  search: string;
  sortBy: string;
  sortDir: string;
  limit: number;
  offset: number;
  timeRange: string;
}

const STATUS_OPTIONS = ["queued", "flagged", "under_review", "removed", "approved"] as const;
const SOURCE_TYPE_OPTIONS = ["user_media", "venue_media", "story", "profile", "message", "comment"] as const;
const BEACON_MODE_OPTIONS = ["dating", "business", "social", "academic"] as const;
const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "severity", label: "Severity (High→Low)" },
  { value: "reports", label: "Most Reported" },
] as const;

const STATUS_COLORS: Record<string, string> = {
  queued: "bg-gray-900/20 text-gray-400 border-gray-500/30",
  flagged: "bg-yellow-900/20 text-yellow-400 border-yellow-500/30",
  under_review: "bg-blue-900/20 text-blue-400 border-blue-500/30",
  removed: "bg-red-900/20 text-red-400 border-red-500/30",
  approved: "bg-green-900/20 text-green-400 border-green-500/30",
};

const SEVERITY_COLORS: Record<number, string> = {
  0: "bg-gray-900/20 text-gray-400 border-gray-500/30",
  1: "bg-yellow-900/20 text-yellow-400 border-yellow-500/30",
  2: "bg-yellow-900/20 text-yellow-400 border-yellow-500/30",
  3: "bg-orange-900/20 text-orange-400 border-orange-500/30",
  4: "bg-orange-900/20 text-orange-400 border-orange-500/30",
  5: "bg-red-900/20 text-red-400 border-red-500/30",
};

function getContentTypeIcon(type: string) {
  switch (type) {
    case "user_media": return <Camera className="h-3 w-3" />;
    case "venue_media": return <Building2 className="h-3 w-3" />;
    case "story": return <Film className="h-3 w-3" />;
    case "profile": return <UserCircle className="h-3 w-3" />;
    case "message": return <MessageSquare className="h-3 w-3" />;
    case "comment": return <StickyNote className="h-3 w-3" />;
    default: return <Image className="h-3 w-3" />;
  }
}

function buildQueryParams(filters: ModerationFilters): string {
  const params = new URLSearchParams();
  if (filters.status.length) params.set("status", filters.status.join(","));
  if (filters.sourceType.length) params.set("sourceType", filters.sourceType.join(","));
  if (filters.severity !== null) params.set("severity", String(filters.severity));
  if (filters.beaconMode.length) params.set("beaconMode", filters.beaconMode.join(","));
  if (filters.isMinorRelated !== null) params.set("isMinorRelated", String(filters.isMinorRelated));
  if (filters.isVenueOwned !== null) params.set("isVenueOwned", String(filters.isVenueOwned));
  if (filters.reportedOnly) params.set("reportedOnly", "true");
  if (filters.search) params.set("search", filters.search);
  if (filters.sortBy) params.set("sortBy", filters.sortBy);
  if (filters.sortDir) params.set("sortDir", filters.sortDir);
  if (filters.timeRange && filters.timeRange !== "all") {
    const msMap: Record<string, number> = { "24h": 86400000, "7d": 7 * 86400000, "30d": 30 * 86400000 };
    const ms = msMap[filters.timeRange];
    if (ms) params.set("createdAfter", new Date(Date.now() - ms).toISOString());
  }
  params.set("limit", String(filters.limit));
  params.set("offset", String(filters.offset));
  return params.toString();
}

function ChipToggle({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "px-2.5 py-1 rounded-full text-xs font-medium transition-all border",
        active
          ? "bg-[var(--neon-cyan)]/15 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/40"
          : "bg-transparent text-[var(--text-muted)] border-[var(--border-soft)] hover:border-[var(--text-muted)]"
      )}
    >
      {label}
    </button>
  );
}

interface OldModerationItem {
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

type OldFilterType = "all" | "flagged" | "recent" | "removed" | "reports";

const oldFilterOptions: { value: OldFilterType; label: string; icon: React.ReactNode }[] = [
  { value: "all", label: "All Content", icon: <Filter className="h-4 w-4" /> },
  { value: "flagged", label: "Flagged Media", icon: <Flag className="h-4 w-4" /> },
  { value: "recent", label: "Recent Uploads", icon: <Clock className="h-4 w-4" /> },
  { value: "removed", label: "Removed Content", icon: <Trash2 className="h-4 w-4" /> },
  { value: "reports", label: "Reports Queue", icon: <AlertTriangle className="h-4 w-4" /> },
];

function getOldStatusBadge(status: string, deletedAt: string | null) {
  if (deletedAt || status === "removed") {
    return <Badge variant="outline" className="bg-red-900/20 text-red-400 border-red-500/30">Removed</Badge>;
  }
  if (status === "flagged") {
    return <Badge variant="outline" className="bg-yellow-900/20 text-yellow-400 border-yellow-500/30">Flagged</Badge>;
  }
  return <Badge variant="outline" className="bg-green-900/20 text-green-400 border-green-500/30">Clean</Badge>;
}

function OldModeration() {
  const [selectedItem, setSelectedItem] = useState<OldModerationItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<OldFilterType>("all");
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

  const { data: queue = [], isLoading } = useQuery<OldModerationItem[]>({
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
      toast({ title: "Action completed", description: `Content ${variables.action}d successfully` });
      setNoteText("");
      if (variables.action === "remove") { setDrawerOpen(false); setSelectedItem(null); }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to perform action", variant: "destructive" });
    },
  });

  const handleAction = (action: "remove" | "restore" | "flag") => {
    if (!selectedItem) return;
    moderationMutation.mutate({ contentType: selectedItem.contentType, id: selectedItem.rawId, action, note: noteText || undefined });
  };

  const openReportsCount = reports.filter((r) => r.status === "pending" || r.status === "open").length;

  return (
    <div className="flex gap-6 h-[calc(100vh-12rem)] vv-trim-frame" data-testid="admin-moderation-page">
      <div className="w-56 shrink-0 space-y-2 vv-glass-v3 vv-glass-card p-4 rounded-2xl" data-glass="true" data-testid="moderation-sidebar">
        <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-3 px-2">Saved Views</div>
        {oldFilterOptions.map((opt) => (
          <button key={opt.value} onClick={() => setActiveFilter(opt.value)}
            className={cn("w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all", "hover:bg-[var(--border-soft)]",
              activeFilter === opt.value ? "bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] border border-[var(--neon-cyan)]/30" : "text-[var(--text-muted)]"
            )} data-testid={`filter-${opt.value}`}>
            {opt.icon}<span>{opt.label}</span>
            {opt.value === "reports" && openReportsCount > 0 && <Badge className="ml-auto bg-red-600 text-white text-xs h-5 px-1.5">{openReportsCount}</Badge>}
          </button>
        ))}
      </div>
      <Card className="flex-1 vv-glass-v3 vv-glass-card overflow-hidden">
        <CardContent className="p-0 h-full">
          <div className="p-4 border-b border-[var(--border-soft)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-[var(--text-1)]">Moderation Queue</h2>
              <Badge variant="outline" className="bg-[var(--border-soft)] text-[var(--text-muted)]">{queue.length} items</Badge>
            </div>
          </div>
          {isLoading ? (
            <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-[var(--neon-cyan)]" /></div>
          ) : queue.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-[var(--text-muted)]"><Image className="h-12 w-12 mb-4 opacity-30" /><p>No content in this view</p></div>
          ) : (
            <ScrollArea className="h-[calc(100%-4rem)]" data-testid="moderation-queue-list">
              <div className="p-4 space-y-2">
                {queue.map((item) => (
                  <div key={item.id} data-testid={`moderation-row-${item.id}`}
                    onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}
                    className={cn("flex items-center gap-4 p-3 rounded-lg cursor-pointer transition-all", "hover:bg-[var(--border-soft)]/50 border border-transparent",
                      selectedItem?.id === item.id && "border-[var(--neon-cyan)]/50 bg-[var(--neon-cyan)]/5")}>
                    <div className="w-14 h-14 rounded-lg bg-[var(--border-soft)] overflow-hidden shrink-0">
                      {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="Content" className="w-full h-full object-cover" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1"><User className="h-3 w-3 text-[var(--text-muted)]" /><span className="text-sm text-[var(--text-1)] truncate">{item.ownerDisplayName}</span></div>
                      {item.venueName && <div className="flex items-center gap-2"><MapPin className="h-3 w-3 text-[var(--text-muted)]" /><span className="text-xs text-[var(--text-muted)] truncate">{item.venueName}</span></div>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="bg-[var(--border-soft)]/50 text-[var(--text-muted)] border-[var(--border-soft)] flex items-center gap-1">
                        {getContentTypeIcon(item.contentType)}<span className="text-xs">{item.contentType.replace("_", " ")}</span>
                      </Badge>
                      {getOldStatusBadge(item.status, item.deletedAt)}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] shrink-0 w-24 text-right">{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "Unknown"}</div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="w-full sm:w-[480px] bg-[var(--surface-1)] border-[var(--border-soft)] p-0" data-testid="moderation-drawer">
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
                  <div className="aspect-square max-h-[300px] rounded-xl overflow-hidden bg-[var(--border-soft)]">
                    {selectedItem.thumbnailUrl && <img src={selectedItem.thumbnailUrl} alt="Content preview" className="w-full h-full object-contain" />}
                  </div>
                  <div className="flex items-center justify-between"><span className="text-sm text-[var(--text-muted)]">Status</span>{getOldStatusBadge(selectedItem.status, selectedItem.deletedAt)}</div>
                  <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg space-y-3">
                    <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">Owner</div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2"><User className="h-4 w-4 text-[var(--text-muted)]" /><span className="text-[var(--text-1)]">{selectedItem.ownerDisplayName}</span></div>
                      <Link href={`/u/${selectedItem.ownerId}`}><Button variant="ghost" size="sm" className="text-[var(--neon-cyan)]"><ExternalLink className="h-4 w-4 mr-1" />View</Button></Link>
                    </div>
                    {selectedItem.venueName && <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-soft)]"><Building2 className="h-4 w-4 text-[var(--text-muted)]" /><span className="text-sm text-[var(--text-muted)]">{selectedItem.venueName}</span></div>}
                  </div>
                  {selectedItem.caption && (
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2">Caption</div>
                      <p className="text-[var(--text-1)] text-sm">{selectedItem.caption}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="vv-glass-v3 vv-glass-card p-3 rounded-lg"><div className="text-xs text-[var(--text-muted)] mb-1">Created</div><div className="text-sm text-[var(--text-1)]">{selectedItem.createdAt ? new Date(selectedItem.createdAt).toLocaleString() : "Unknown"}</div></div>
                    {selectedItem.expiresAt && <div className="vv-glass-v3 vv-glass-card p-3 rounded-lg"><div className="text-xs text-[var(--text-muted)] mb-1">Expires</div><div className="text-sm text-[var(--text-1)]">{new Date(selectedItem.expiresAt).toLocaleString()}</div></div>}
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] uppercase tracking-wider"><StickyNote className="h-3 w-3" />Add Note (audit log)</div>
                    <Textarea placeholder="Enter moderation note..." value={noteText} onChange={(e) => setNoteText(e.target.value)} className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]" />
                  </div>
                  <div className="space-y-3 pt-4 border-t border-[var(--border-soft)]">
                    <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2">Actions</div>
                    <div className="grid grid-cols-3 gap-2">
                      <Button variant="outline" size="sm" data-testid="moderation-remove-btn" onClick={() => handleAction("remove")} disabled={moderationMutation.isPending || selectedItem.deletedAt !== null} className="border-red-500/30 text-red-400 hover:bg-red-900/20"><Trash2 className="h-4 w-4 mr-1" />Remove</Button>
                      <Button variant="outline" size="sm" data-testid="moderation-restore-btn" onClick={() => handleAction("restore")} disabled={moderationMutation.isPending || selectedItem.deletedAt === null} className="border-green-500/30 text-green-400 hover:bg-green-900/20"><RotateCcw className="h-4 w-4 mr-1" />Restore</Button>
                      <Button variant="outline" size="sm" data-testid="moderation-flag-btn" onClick={() => handleAction("flag")} disabled={moderationMutation.isPending || selectedItem.status === "flagged"} className="border-yellow-500/30 text-yellow-400 hover:bg-yellow-900/20"><Flag className="h-4 w-4 mr-1" />Flag</Button>
                    </div>
                    <div className="space-y-2 pt-2">
                      <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">User Actions</div>
                      <div className="flex items-center gap-2">
                        <Select value={banReason} onValueChange={setBanReason}>
                          <SelectTrigger className="flex-1 h-8 text-xs bg-black/20 border-white/10 text-[var(--text-1)]"><SelectValue placeholder="Ban Reason" /></SelectTrigger>
                          <SelectContent>{BAN_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                        </Select>
                        <Button variant="outline" size="sm" className="border-red-500/30 text-red-400 hover:bg-red-900/20" onClick={() => banMutation.mutate({ userId: selectedItem.ownerId, reason: banReason })} disabled={banMutation.isPending}><Ban className="h-4 w-4 mr-1" />Ban</Button>
                        <Button variant="outline" size="sm" className="border-green-500/30 text-green-400 hover:bg-green-900/20" onClick={() => unbanMutation.mutate({ userId: selectedItem.ownerId })} disabled={unbanMutation.isPending}>Unban</Button>
                      </div>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <Link href={`/admin/users?search=${selectedItem.ownerId}`} className="flex-1"><Button variant="ghost" size="sm" className="w-full text-[var(--text-muted)] hover:text-[var(--neon-cyan)]"><ExternalLink className="h-4 w-4 mr-1" />View User</Button></Link>
                      {selectedItem.venueId && <Link href={`/admin/venues?search=${selectedItem.venueId}`} className="flex-1"><Button variant="ghost" size="sm" className="w-full text-[var(--text-muted)] hover:text-red-400"><EyeOff className="h-4 w-4 mr-1" />Hide Venue</Button></Link>}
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

function ControlTowerModeration() {
  const [filters, setFilters] = useState<ModerationFilters>({
    status: [],
    sourceType: [],
    severity: null,
    beaconMode: [],
    isMinorRelated: null,
    isVenueOwned: null,
    reportedOnly: false,
    search: "",
    sortBy: "newest",
    sortDir: "desc",
    limit: 50,
    offset: 0,
    timeRange: "all",
  });
  const [searchInput, setSearchInput] = useState("");
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [selectedItem, setSelectedItem] = useState<ModerationItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [banReason, setBanReason] = useState("spam");
  const [filtersOpen, setFiltersOpen] = useState({
    status: true,
    sourceType: false,
    severity: false,
    beaconMode: false,
    toggles: false,
    time: false,
  });

  const qc = useQueryClient();
  const { toast } = useToast();

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: value, offset: 0 }));
    }, 250);
  }, []);

  useEffect(() => {
    return () => { if (searchTimerRef.current) clearTimeout(searchTimerRef.current); };
  }, []);

  const toggleArrayFilter = (key: "status" | "sourceType" | "beaconMode", value: string) => {
    setFilters((prev) => {
      const arr = prev[key] as string[];
      const next = arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value];
      return { ...prev, [key]: next, offset: 0 };
    });
  };

  const queryParams = buildQueryParams(filters);
  const queryKeyFilters = {
    status: filters.status,
    sourceType: filters.sourceType,
    severity: filters.severity,
    beaconMode: filters.beaconMode,
    isMinorRelated: filters.isMinorRelated,
    isVenueOwned: filters.isVenueOwned,
    reportedOnly: filters.reportedOnly,
    search: filters.search,
    sortBy: filters.sortBy,
    sortDir: filters.sortDir,
    limit: filters.limit,
    offset: filters.offset,
  };

  const { data, isLoading } = useQuery<{ items: ModerationItem[]; total: number }>({
    queryKey: ["/api/admin/moderation-items", queryKeyFilters],
    queryFn: async () => {
      const res = await fetch(`/api/admin/moderation-items?${queryParams}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch moderation items");
      return res.json();
    },
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const currentPage = Math.floor(filters.offset / filters.limit) + 1;
  const totalPages = Math.ceil(total / filters.limit);
  const rangeStart = total === 0 ? 0 : filters.offset + 1;
  const rangeEnd = Math.min(filters.offset + filters.limit, total);

  const { data: selectedItemDetail } = useQuery<ModerationItem>({
    queryKey: ["/api/admin/moderation-items", selectedItem?.id],
    enabled: !!selectedItem,
    queryFn: async () => {
      const res = await fetch(`/api/admin/moderation-items/${selectedItem!.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch item");
      return res.json();
    },
  });

  const { data: auditTrail = [] } = useQuery<AuditEntry[]>({
    queryKey: ["/api/admin/moderation-items", selectedItem?.id, "audit"],
    enabled: !!selectedItem && drawerOpen,
    queryFn: async () => {
      const res = await fetch(`/api/admin/moderation-items/${selectedItem!.id}/audit`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, status, severity, decisionNote }: { id: number; status?: string; severity?: number; decisionNote?: string }) => {
      return apiRequest("PATCH", `/api/admin/moderation-items/${id}`, { status, severity, decisionNote });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/admin/moderation-items"] });
      toast({ title: "Item updated" });
      setNoteText("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update item", variant: "destructive" });
    },
  });

  const bulkMutation = useMutation({
    mutationFn: async ({ ids, action, note }: { ids: number[]; action: string; note?: string }) => {
      return apiRequest("POST", "/api/admin/moderation-items/bulk", { ids, action, note });
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: ["/api/admin/moderation-items"] });
      toast({ title: "Bulk action completed", description: `${variables.ids.length} items ${variables.action}d` });
      setSelectedIds(new Set());
    },
    onError: () => {
      toast({ title: "Error", description: "Bulk action failed", variant: "destructive" });
    },
  });

  const banMutation = useMutation({
    mutationFn: async ({ userId, reason }: { userId: number; reason: string }) => {
      const res = await apiRequest('POST', `/api/admin/users/${userId}/ban`, { reason });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'User banned' });
      qc.invalidateQueries({ queryKey: ['/api/admin'] });
      qc.invalidateQueries({ queryKey: ['/api/admin/moderation-items'] });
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
      qc.invalidateQueries({ queryKey: ['/api/admin'] });
      qc.invalidateQueries({ queryKey: ['/api/admin/moderation-items'] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to unban user', variant: 'destructive' });
    },
  });

  const handleQuickAction = (item: ModerationItem, action: "approve" | "remove") => {
    updateMutation.mutate({ id: item.id, status: action === "approve" ? "approved" : "removed" });
  };

  const handleDrawerAction = (action: "approve" | "remove" | "flag" | "restore") => {
    if (!selectedItem) return;
    const statusMap: Record<string, string> = { approve: "approved", remove: "removed", flag: "flagged", restore: "queued" };
    updateMutation.mutate({
      id: selectedItem.id,
      status: statusMap[action],
      decisionNote: noteText || undefined,
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const exportCSV = () => {
    toast({ title: "Export CSV", description: "CSV export is coming soon" });
  };

  const detailItem = selectedItemDetail ?? selectedItem;

  const savedViews = [
    { label: "All Content", icon: <Filter className="h-4 w-4" />, filters: {} },
    { label: "Flagged", icon: <Flag className="h-4 w-4" />, filters: { status: ["flagged"] } },
    { label: "Needs Review", icon: <Eye className="h-4 w-4" />, filters: { status: ["queued", "under_review"] } },
    { label: "Removed", icon: <Trash2 className="h-4 w-4" />, filters: { status: ["removed"] } },
    { label: "Reports Queue", icon: <AlertTriangle className="h-4 w-4" />, filters: { reportedOnly: true } },
    { label: "Minor-related", icon: <ShieldAlert className="h-4 w-4" />, filters: { isMinorRelated: true } },
  ];

  const applySavedView = (view: typeof savedViews[0]) => {
    setFilters((prev) => ({
      ...prev,
      status: (view.filters as any).status ?? [],
      reportedOnly: (view.filters as any).reportedOnly ?? false,
      isMinorRelated: (view.filters as any).isMinorRelated ?? null,
      offset: 0,
    }));
  };

  return (
    <div className="flex gap-4 h-[calc(100vh-12rem)] vv-trim-frame" data-testid="admin-moderation-page">
      {/* Left Sidebar */}
      <div className="w-64 shrink-0 flex flex-col gap-3 overflow-hidden" data-testid="moderation-sidebar">
        <ScrollArea className="flex-1 vv-glass-v3 vv-glass-card p-4 rounded-2xl" data-glass="true">
          <div className="space-y-4">
            {/* Saved Views */}
            <div>
              <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-3 px-2">Saved Views</div>
              <div className="space-y-1">
                {savedViews.map((view, i) => (
                  <button key={view.label} onClick={() => applySavedView(view)}
                    className={cn("w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all hover:bg-[var(--border-soft)]", "text-[var(--text-muted)]")}
                    data-testid={`saved-view-${i}`}>
                    {view.icon}<span>{view.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Search */}
            <div>
              <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2 px-2">Search</div>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                <Input
                  placeholder="Search content..."
                  value={searchInput}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="pl-8 h-8 text-xs bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                  data-testid="moderation-search"
                />
              </div>
            </div>

            {/* Filters */}
            <div className="space-y-2">
              <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider px-2">Filters</div>

              {/* Status */}
              <Collapsible open={filtersOpen.status} onOpenChange={(v) => setFiltersOpen((p) => ({ ...p, status: v }))}>
                <CollapsibleTrigger className="flex items-center justify-between w-full px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-1)]">
                  <span>Status</span><ChevronDown className={cn("h-3 w-3 transition-transform", filtersOpen.status && "rotate-180")} />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="flex flex-wrap gap-1.5 px-2 pb-2" data-testid="filter-status">
                    {STATUS_OPTIONS.map((s) => (
                      <ChipToggle key={s} label={s.replace("_", " ")} active={filters.status.includes(s)} onClick={() => toggleArrayFilter("status", s)} />
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Source Type */}
              <Collapsible open={filtersOpen.sourceType} onOpenChange={(v) => setFiltersOpen((p) => ({ ...p, sourceType: v }))}>
                <CollapsibleTrigger className="flex items-center justify-between w-full px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-1)]">
                  <span>Source Type</span><ChevronDown className={cn("h-3 w-3 transition-transform", filtersOpen.sourceType && "rotate-180")} />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="flex flex-wrap gap-1.5 px-2 pb-2" data-testid="filter-source-type">
                    {SOURCE_TYPE_OPTIONS.map((s) => (
                      <ChipToggle key={s} label={s.replace("_", " ")} active={filters.sourceType.includes(s)} onClick={() => toggleArrayFilter("sourceType", s)} />
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Severity */}
              <Collapsible open={filtersOpen.severity} onOpenChange={(v) => setFiltersOpen((p) => ({ ...p, severity: v }))}>
                <CollapsibleTrigger className="flex items-center justify-between w-full px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-1)]">
                  <span>Severity</span><ChevronDown className={cn("h-3 w-3 transition-transform", filtersOpen.severity && "rotate-180")} />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="px-2 pb-2 space-y-2" data-testid="filter-severity">
                    <Slider
                      min={0} max={5} step={1}
                      value={[filters.severity ?? 0]}
                      onValueChange={([v]) => setFilters((p) => ({ ...p, severity: v === 0 ? null : v, offset: 0 }))}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-[var(--text-muted)]">
                      <span>Any</span><span>{filters.severity ?? "Any"}</span><span>5</span>
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Beacon Mode */}
              <Collapsible open={filtersOpen.beaconMode} onOpenChange={(v) => setFiltersOpen((p) => ({ ...p, beaconMode: v }))}>
                <CollapsibleTrigger className="flex items-center justify-between w-full px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-1)]">
                  <span>Beacon Mode</span><ChevronDown className={cn("h-3 w-3 transition-transform", filtersOpen.beaconMode && "rotate-180")} />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="flex flex-wrap gap-1.5 px-2 pb-2" data-testid="filter-beacon-mode">
                    {BEACON_MODE_OPTIONS.map((m) => (
                      <ChipToggle key={m} label={m} active={filters.beaconMode.includes(m)} onClick={() => toggleArrayFilter("beaconMode", m)} />
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Toggles */}
              <Collapsible open={filtersOpen.toggles} onOpenChange={(v) => setFiltersOpen((p) => ({ ...p, toggles: v }))}>
                <CollapsibleTrigger className="flex items-center justify-between w-full px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-1)]">
                  <span>Toggles</span><ChevronDown className={cn("h-3 w-3 transition-transform", filtersOpen.toggles && "rotate-180")} />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="space-y-2 px-2 pb-2" data-testid="filter-toggles">
                    <label className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Minor-related</span>
                      <Switch checked={filters.isMinorRelated === true} onCheckedChange={(v) => setFilters((p) => ({ ...p, isMinorRelated: v ? true : null, offset: 0 }))} />
                    </label>
                    <label className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Venue-owned</span>
                      <Switch checked={filters.isVenueOwned === true} onCheckedChange={(v) => setFilters((p) => ({ ...p, isVenueOwned: v ? true : null, offset: 0 }))} />
                    </label>
                    <label className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>Reported only</span>
                      <Switch checked={filters.reportedOnly} onCheckedChange={(v) => setFilters((p) => ({ ...p, reportedOnly: v, offset: 0 }))} />
                    </label>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Time */}
              <Collapsible open={filtersOpen.time} onOpenChange={(v) => setFiltersOpen((p) => ({ ...p, time: v }))}>
                <CollapsibleTrigger className="flex items-center justify-between w-full px-2 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-1)]">
                  <span>Time Range</span><ChevronDown className={cn("h-3 w-3 transition-transform", filtersOpen.time && "rotate-180")} />
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="flex flex-wrap gap-1.5 px-2 pb-2" data-testid="filter-time">
                    {[{ label: "24h", value: "24h" }, { label: "7d", value: "7d" }, { label: "30d", value: "30d" }, { label: "All", value: "all" }].map((t) => (
                      <ChipToggle key={t.value} label={t.label} active={filters.timeRange === t.value}
                        onClick={() => setFilters((p) => ({ ...p, timeRange: t.value, offset: 0 }))} />
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>

            {/* Sort */}
            <div>
              <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2 px-2">Sort</div>
              <Select value={filters.sortBy} onValueChange={(v) => setFilters((p) => ({ ...p, sortBy: v, sortDir: v === "oldest" ? "asc" : "desc", offset: 0 }))}>
                <SelectTrigger className="h-8 text-xs bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]" data-testid="sort-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </ScrollArea>
      </div>

      {/* Center — Queue Table */}
      <Card className="flex-1 vv-glass-v3 vv-glass-card overflow-hidden flex flex-col">
        <CardContent className="p-0 flex-1 flex flex-col">
          {/* Header with bulk actions */}
          <div className="p-4 border-b border-[var(--border-soft)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-[var(--text-1)]">Moderation Queue</h2>
                <Badge variant="outline" className="bg-[var(--border-soft)] text-[var(--text-muted)]">{total} items</Badge>
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {rangeStart}-{rangeEnd} of {total}
              </div>
            </div>

            {/* Bulk actions toolbar */}
            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2 mt-3 p-2 rounded-lg bg-[var(--neon-cyan)]/5 border border-[var(--neon-cyan)]/20" data-testid="bulk-toolbar">
                <span className="text-xs text-[var(--neon-cyan)] font-medium">{selectedIds.size} selected</span>
                <div className="flex gap-1.5 ml-auto">
                  <Button size="sm" variant="outline" className="h-7 text-xs border-green-500/30 text-green-400 hover:bg-green-900/20"
                    onClick={() => bulkMutation.mutate({ ids: Array.from(selectedIds), action: "approve" })}
                    disabled={bulkMutation.isPending} data-testid="bulk-approve">
                    <CheckCircle2 className="h-3 w-3 mr-1" />Approve All
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs border-red-500/30 text-red-400 hover:bg-red-900/20"
                    onClick={() => bulkMutation.mutate({ ids: Array.from(selectedIds), action: "remove" })}
                    disabled={bulkMutation.isPending} data-testid="bulk-remove">
                    <Trash2 className="h-3 w-3 mr-1" />Remove All
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs border-orange-500/30 text-orange-400 hover:bg-orange-900/20"
                    onClick={() => bulkMutation.mutate({ ids: Array.from(selectedIds), action: "escalate" })}
                    disabled={bulkMutation.isPending} data-testid="bulk-escalate">
                    <ShieldAlert className="h-3 w-3 mr-1" />Escalate
                  </Button>
                  <Button size="sm" variant="outline" className="h-7 text-xs border-[var(--border-soft)] text-[var(--text-muted)]"
                    onClick={exportCSV} data-testid="bulk-export">
                    <Download className="h-3 w-3 mr-1" />Export CSV
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Table header */}
          <div className="grid grid-cols-[40px_56px_1fr_100px_100px_80px_70px_60px_80px_100px] gap-2 px-4 py-2 border-b border-[var(--border-soft)] text-xs text-[var(--text-muted)] uppercase tracking-wider items-center">
            <div className="flex items-center justify-center">
              <Checkbox checked={items.length > 0 && selectedIds.size === items.length} onCheckedChange={toggleSelectAll} data-testid="select-all" />
            </div>
            <div></div>
            <div>Uploader</div>
            <div>Venue</div>
            <div>Source</div>
            <div>Status</div>
            <div>Severity</div>
            <div>Reports</div>
            <div>Date</div>
            <div>Actions</div>
          </div>

          {/* Rows */}
          {isLoading ? (
            <div className="flex items-center justify-center flex-1"><Loader2 className="h-8 w-8 animate-spin text-[var(--neon-cyan)]" /></div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center flex-1 text-[var(--text-muted)]">
              <Image className="h-12 w-12 mb-4 opacity-30" /><p>No items match your filters</p>
            </div>
          ) : (
            <ScrollArea className="flex-1" data-testid="moderation-queue-list">
              <div className="divide-y divide-[var(--border-soft)]/30">
                {items.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`moderation-row-${item.id}`}
                    className={cn(
                      "grid grid-cols-[40px_56px_1fr_100px_100px_80px_70px_60px_80px_100px] gap-2 px-4 py-2.5 items-center cursor-pointer transition-all hover:bg-[var(--border-soft)]/30",
                      selectedIds.has(item.id) && "bg-[var(--neon-cyan)]/5",
                      selectedItem?.id === item.id && "bg-[var(--neon-cyan)]/10"
                    )}
                  >
                    <div className="flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
                      <Checkbox checked={selectedIds.has(item.id)} onCheckedChange={() => toggleSelect(item.id)} />
                    </div>
                    <div className="w-10 h-10 rounded-lg bg-[var(--border-soft)] overflow-hidden shrink-0"
                      onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}>
                      <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                        {getContentTypeIcon(item.sourceType)}
                      </div>
                    </div>
                    <div className="truncate text-sm text-[var(--text-1)] min-w-0"
                      onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}>
                      <div className="flex items-center gap-1.5">
                        <User className="h-3 w-3 text-[var(--text-muted)] shrink-0" />
                        <span className="truncate">User #{item.uploaderUserId}</span>
                      </div>
                    </div>
                    <div className="truncate text-xs text-[var(--text-muted)]"
                      onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}>
                      {item.venueId ? (
                        <span className="flex items-center gap-1"><MapPin className="h-3 w-3 shrink-0" />#{item.venueId}</span>
                      ) : "—"}
                    </div>
                    <div onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}>
                      <Badge variant="outline" className="bg-[var(--border-soft)]/50 text-[var(--text-muted)] border-[var(--border-soft)] text-xs flex items-center gap-1 w-fit">
                        {getContentTypeIcon(item.sourceType)}
                        <span>{item.sourceType.replace(/_/g, " ")}</span>
                      </Badge>
                    </div>
                    <div onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}>
                      <Badge variant="outline" className={cn("text-xs capitalize w-fit", STATUS_COLORS[item.status] || STATUS_COLORS.queued)}>
                        {item.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <div onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}>
                      <Badge variant="outline" className={cn("text-xs w-fit", SEVERITY_COLORS[item.severity] || SEVERITY_COLORS[0])}>
                        {item.severity}
                      </Badge>
                    </div>
                    <div className="text-xs text-[var(--text-muted)] text-center"
                      onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}>
                      {item.reportCount || 0}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]"
                      onClick={() => { setSelectedItem(item); setDrawerOpen(true); }}>
                      {new Date(item.createdAt).toLocaleDateString()}
                    </div>
                    <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-green-400 hover:bg-green-900/20"
                        onClick={() => handleQuickAction(item, "approve")}
                        disabled={updateMutation.isPending || item.status === "approved"}
                        data-testid={`quick-approve-${item.id}`}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-400 hover:bg-red-900/20"
                        onClick={() => handleQuickAction(item, "remove")}
                        disabled={updateMutation.isPending || item.status === "removed"}
                        data-testid={`quick-remove-${item.id}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}

          {/* Pagination */}
          <div className="p-3 border-t border-[var(--border-soft)] flex items-center justify-between" data-testid="pagination">
            <div className="text-xs text-[var(--text-muted)]">
              {rangeStart}-{rangeEnd} of {total}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-[var(--text-muted)]"
                disabled={filters.offset === 0}
                onClick={() => setFilters((p) => ({ ...p, offset: Math.max(0, p.offset - p.limit) }))}
                data-testid="pagination-prev">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs text-[var(--text-muted)]">
                Page {currentPage} of {totalPages || 1}
              </span>
              <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-[var(--text-muted)]"
                disabled={filters.offset + filters.limit >= total}
                onClick={() => setFilters((p) => ({ ...p, offset: p.offset + p.limit }))}
                data-testid="pagination-next">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Right Detail Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          className="w-full sm:w-[480px] bg-[var(--surface-1)] border-[var(--border-soft)] p-0"
          data-testid="moderation-drawer"
        >
          {detailItem && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--border-soft)]">
                <SheetTitle className="text-[var(--text-1)] flex items-center gap-2">
                  {getContentTypeIcon(detailItem.sourceType)}
                  <span className="capitalize">{detailItem.sourceType.replace(/_/g, " ")}</span>
                  <span className="text-[var(--text-muted)] font-normal">#{detailItem.id}</span>
                </SheetTitle>
              </SheetHeader>

              <ScrollArea className="h-[calc(100vh-10rem)]">
                <div className="p-6 space-y-6">
                  {/* Preview placeholder */}
                  <div className="aspect-video max-h-[200px] rounded-xl overflow-hidden bg-[var(--border-soft)] flex items-center justify-center">
                    <div className="text-[var(--text-muted)] text-sm flex flex-col items-center gap-2">
                      {getContentTypeIcon(detailItem.sourceType)}
                      <span className="capitalize">{detailItem.sourceType.replace(/_/g, " ")} #{detailItem.sourceId}</span>
                    </div>
                  </div>

                  {/* Status + Severity */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-[var(--text-muted)]">Status</span>
                      <Badge variant="outline" className={cn("text-xs capitalize", STATUS_COLORS[detailItem.status])}>
                        {detailItem.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-[var(--text-muted)]">Severity</span>
                      <Badge variant="outline" className={cn("text-xs", SEVERITY_COLORS[detailItem.severity] || SEVERITY_COLORS[0])}>
                        {detailItem.severity}
                      </Badge>
                    </div>
                  </div>

                  {/* Info Cards */}
                  <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg space-y-3">
                    <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">Details</div>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div><span className="text-[var(--text-muted)] text-xs">Uploader</span><div className="text-[var(--text-1)] flex items-center gap-1"><User className="h-3 w-3" />#{detailItem.uploaderUserId}</div></div>
                      <div><span className="text-[var(--text-muted)] text-xs">Venue</span><div className="text-[var(--text-1)]">{detailItem.venueId ? `#${detailItem.venueId}` : "—"}</div></div>
                      <div><span className="text-[var(--text-muted)] text-xs">Reports</span><div className="text-[var(--text-1)]">{detailItem.reportCount}</div></div>
                      <div><span className="text-[var(--text-muted)] text-xs">Beacon Mode</span><div className="text-[var(--text-1)] capitalize">{detailItem.beaconMode || "—"}</div></div>
                      {detailItem.city && <div><span className="text-[var(--text-muted)] text-xs">Location</span><div className="text-[var(--text-1)]">{detailItem.city}{detailItem.country ? `, ${detailItem.country}` : ""}</div></div>}
                    </div>
                    <div className="flex gap-2 pt-2 border-t border-[var(--border-soft)]">
                      {detailItem.isMinorRelated && <Badge variant="outline" className="text-xs bg-red-900/20 text-red-400 border-red-500/30">Minor-related</Badge>}
                      {detailItem.isVenueOwned && <Badge variant="outline" className="text-xs bg-blue-900/20 text-blue-400 border-blue-500/30">Venue-owned</Badge>}
                      {detailItem.reasonTags?.map((tag) => (
                        <Badge key={tag} variant="outline" className="text-xs bg-[var(--border-soft)] text-[var(--text-muted)]">{tag}</Badge>
                      ))}
                    </div>
                  </div>

                  {/* Decision Note */}
                  {detailItem.decisionNote && (
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2">Decision Note</div>
                      <p className="text-[var(--text-1)] text-sm">{detailItem.decisionNote}</p>
                    </div>
                  )}

                  {/* Timestamps */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="vv-glass-v3 vv-glass-card p-3 rounded-lg">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Created</div>
                      <div className="text-sm text-[var(--text-1)]">{new Date(detailItem.createdAt).toLocaleString()}</div>
                    </div>
                    {detailItem.lastReviewedAt && (
                      <div className="vv-glass-v3 vv-glass-card p-3 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">Last Reviewed</div>
                        <div className="text-sm text-[var(--text-1)]">{new Date(detailItem.lastReviewedAt).toLocaleString()}</div>
                      </div>
                    )}
                  </div>

                  {/* Add Note */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] uppercase tracking-wider">
                      <StickyNote className="h-3 w-3" />Add Note (audit log)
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
                    <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider mb-2">Actions</div>
                    <div className="grid grid-cols-4 gap-2">
                      <Button variant="outline" size="sm" data-testid="moderation-approve-btn"
                        onClick={() => handleDrawerAction("approve")}
                        disabled={updateMutation.isPending || detailItem.status === "approved"}
                        className="border-green-500/30 text-green-400 hover:bg-green-900/20">
                        <CheckCircle2 className="h-4 w-4 mr-1" />Approve
                      </Button>
                      <Button variant="outline" size="sm" data-testid="moderation-remove-btn"
                        onClick={() => handleDrawerAction("remove")}
                        disabled={updateMutation.isPending || detailItem.status === "removed"}
                        className="border-red-500/30 text-red-400 hover:bg-red-900/20">
                        <Trash2 className="h-4 w-4 mr-1" />Remove
                      </Button>
                      <Button variant="outline" size="sm" data-testid="moderation-restore-btn"
                        onClick={() => handleDrawerAction("restore")}
                        disabled={updateMutation.isPending || detailItem.status === "queued"}
                        className="border-blue-500/30 text-blue-400 hover:bg-blue-900/20">
                        <RotateCcw className="h-4 w-4 mr-1" />Restore
                      </Button>
                      <Button variant="outline" size="sm" data-testid="moderation-flag-btn"
                        onClick={() => handleDrawerAction("flag")}
                        disabled={updateMutation.isPending || detailItem.status === "flagged"}
                        className="border-yellow-500/30 text-yellow-400 hover:bg-yellow-900/20">
                        <Flag className="h-4 w-4 mr-1" />Flag
                      </Button>
                    </div>

                    {/* Ban/Unban User */}
                    <div className="space-y-2 pt-2">
                      <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">User Actions</div>
                      <div className="flex items-center gap-2">
                        <Select value={banReason} onValueChange={setBanReason}>
                          <SelectTrigger className="flex-1 h-8 text-xs bg-black/20 border-white/10 text-[var(--text-1)]">
                            <SelectValue placeholder="Ban Reason" />
                          </SelectTrigger>
                          <SelectContent>
                            {BAN_REASONS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button variant="outline" size="sm"
                          className="border-red-500/30 text-red-400 hover:bg-red-900/20"
                          onClick={() => banMutation.mutate({ userId: detailItem.uploaderUserId, reason: banReason })}
                          disabled={banMutation.isPending}>
                          <Ban className="h-4 w-4 mr-1" />Ban
                        </Button>
                        <Button variant="outline" size="sm"
                          className="border-green-500/30 text-green-400 hover:bg-green-900/20"
                          onClick={() => unbanMutation.mutate({ userId: detailItem.uploaderUserId })}
                          disabled={unbanMutation.isPending}>
                          Unban
                        </Button>
                      </div>
                    </div>

                    {/* Quick Links */}
                    <div className="flex gap-2 pt-2">
                      <Link href={`/admin/users?search=${detailItem.uploaderUserId}`} className="flex-1">
                        <Button variant="ghost" size="sm" className="w-full text-[var(--text-muted)] hover:text-[var(--neon-cyan)]">
                          <ExternalLink className="h-4 w-4 mr-1" />View User
                        </Button>
                      </Link>
                      {detailItem.venueId && (
                        <Link href={`/admin/venues?search=${detailItem.venueId}`} className="flex-1">
                          <Button variant="ghost" size="sm" className="w-full text-[var(--text-muted)] hover:text-red-400">
                            <EyeOff className="h-4 w-4 mr-1" />Hide Venue
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Audit Trail */}
                  <div className="space-y-3 pt-4 border-t border-[var(--border-soft)]">
                    <div className="text-xs text-[var(--text-muted)] uppercase tracking-wider">Audit Trail</div>
                    {auditTrail.length === 0 ? (
                      <div className="text-xs text-[var(--text-muted)] py-2">No audit entries yet</div>
                    ) : (
                      <div className="space-y-2" data-testid="audit-trail">
                        {auditTrail.map((entry) => (
                          <div key={entry.id} className="vv-glass-v3 vv-glass-card p-3 rounded-lg text-xs space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-[var(--text-1)] capitalize">{entry.action.replace(/_/g, " ")}</span>
                              <span className="text-[var(--text-muted)]">{new Date(entry.performedAt).toLocaleString()}</span>
                            </div>
                            {entry.previousStatus && entry.newStatus && (
                              <div className="text-[var(--text-muted)]">
                                <span className="capitalize">{entry.previousStatus}</span> → <span className="capitalize">{entry.newStatus}</span>
                              </div>
                            )}
                            {entry.note && <div className="text-[var(--text-muted)] italic">"{entry.note}"</div>}
                            <div className="text-[var(--text-muted)]">By user #{entry.performedBy}</div>
                          </div>
                        ))}
                      </div>
                    )}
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

export default function AdminModeration() {
  if (featureFlags.adminControlTowerV1) {
    return <ControlTowerModeration />;
  }
  return <OldModeration />;
}
