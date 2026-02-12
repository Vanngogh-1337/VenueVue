import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Search,
  Award,
  Shield,
  ToggleLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Trash2,
  Ban,
  Info,
} from "lucide-react";
import { BADGE_REGISTRY, getBadgeCount } from "@/badges/badgeRegistry";
import { featureFlags, setFeatureFlag, type FeatureFlagKey } from "@/lib/featureFlags";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { VenueBadgeListing } from "@shared/schema";

const RARITY_COLORS: Record<string, string> = {
  common: "bg-gray-700/50 text-gray-300 border-gray-500/30",
  uncommon: "bg-green-900/30 text-green-400 border-green-500/30",
  rare: "bg-blue-900/30 text-blue-400 border-blue-500/30",
  epic: "bg-purple-900/30 text-purple-400 border-purple-500/30",
  legendary: "bg-yellow-900/30 text-yellow-400 border-yellow-500/30",
};

const CATEGORY_COLORS: Record<string, string> = {
  onboarding: "bg-cyan-900/30 text-cyan-400 border-cyan-500/30",
  exploration: "bg-emerald-900/30 text-emerald-400 border-emerald-500/30",
  social: "bg-pink-900/30 text-pink-400 border-pink-500/30",
  dating: "bg-red-900/30 text-red-400 border-red-500/30",
  business: "bg-indigo-900/30 text-indigo-400 border-indigo-500/30",
  academic: "bg-amber-900/30 text-amber-400 border-amber-500/30",
  creator: "bg-violet-900/30 text-violet-400 border-violet-500/30",
  safety: "bg-teal-900/30 text-teal-400 border-teal-500/30",
  venue: "bg-orange-900/30 text-orange-400 border-orange-500/30",
  streaks: "bg-rose-900/30 text-rose-400 border-rose-500/30",
  milestone: "bg-sky-900/30 text-sky-400 border-sky-500/30",
};

interface BadgeAuditEntry {
  id: number;
  userId: number;
  badgeKey: string;
  earnedAt: string;
  source: string | null;
  metadata: any;
}

interface BadgeAuditResponse {
  awards: BadgeAuditEntry[];
  total: number;
}

export default function AdminBadges() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [badgeCaseEnabled, setBadgeCaseEnabled] = useState(featureFlags.badgeCaseV1);
  const [venueBadgesEnabled, setVenueBadgesEnabled] = useState(featureFlags.enableVenueBadgesV1);

  const [catalogSearch, setCatalogSearch] = useState("");

  const [auditPage, setAuditPage] = useState(0);
  const [auditBadgeKey, setAuditBadgeKey] = useState("all");
  const [auditDateRange, setAuditDateRange] = useState("all");
  const auditLimit = 50;

  const handleToggleFlag = (flag: FeatureFlagKey, value: boolean) => {
    setFeatureFlag(flag, value);
    if (flag === "badgeCaseV1") setBadgeCaseEnabled(value);
    if (flag === "enableVenueBadgesV1") setVenueBadgesEnabled(value);
    toast({
      title: `${flag} ${value ? "enabled" : "disabled"}`,
      description: "Refresh the page for changes to take full effect.",
    });
  };

  const filteredBadges = BADGE_REGISTRY.filter((b) =>
    b.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
    b.key.toLowerCase().includes(catalogSearch.toLowerCase())
  );

  const getCreatedAfter = () => {
    if (auditDateRange === "all") return undefined;
    const now = new Date();
    if (auditDateRange === "24h") return new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    if (auditDateRange === "7d") return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    if (auditDateRange === "30d") return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    return undefined;
  };

  const auditParams = new URLSearchParams({
    limit: auditLimit.toString(),
    offset: (auditPage * auditLimit).toString(),
    ...(auditBadgeKey !== "all" ? { badgeKey: auditBadgeKey } : {}),
    ...(getCreatedAfter() ? { createdAfter: getCreatedAfter()! } : {}),
  });

  const { data: auditData, isLoading: auditLoading } = useQuery<BadgeAuditResponse>({
    queryKey: ["/api/admin/badge-audit", auditPage, auditBadgeKey, auditDateRange],
    queryFn: async () => {
      const res = await fetch(`/api/admin/badge-audit?${auditParams}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch badge audit");
      return res.json();
    },
  });

  const { data: venueBadgeListings, isLoading: venueBadgesLoading } = useQuery<VenueBadgeListing[]>({
    queryKey: ["/api/admin/venue-badges"],
    queryFn: async () => {
      const res = await fetch("/api/admin/venue-badges", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch venue badges");
      return res.json();
    },
  });

  const updateVenueBadgeMutation = useMutation({
    mutationFn: async ({ id, status, reason }: { id: number; status: string; reason?: string }) => {
      return apiRequest("PATCH", `/api/admin/venue-badges/${id}`, { status, reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/venue-badges"] });
      toast({ title: "Venue badge updated", description: "Listing status has been changed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update venue badge", variant: "destructive" });
    },
  });

  useEffect(() => {
    setAuditPage(0);
  }, [auditBadgeKey, auditDateRange]);

  const uniqueBadgeKeys = Array.from(new Set(BADGE_REGISTRY.map((b) => b.key)));
  const auditTotal = auditData?.total ?? 0;
  const auditTotalPages = Math.ceil(auditTotal / auditLimit);

  return (
    <div className="space-y-6" data-testid="admin-badges-panel">
      {/* Section 1: Feature Flag Kill Switches */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-xl p-6" data-glass="true">
        <div className="flex items-center gap-3 mb-4">
          <ToggleLeft className="h-5 w-5 text-[var(--neon-cyan)]" />
          <h2 className="text-lg font-bold text-white">Badge System Controls</h2>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-lg bg-white/5">
            <div>
              <Label className="text-white font-medium">Badge Case (Profile)</Label>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Flag: <code className="text-[var(--neon-cyan)]">badgeCaseV1</code>
              </p>
            </div>
            <Switch
              checked={badgeCaseEnabled}
              onCheckedChange={(v) => handleToggleFlag("badgeCaseV1", v)}
            />
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-white/5">
            <div>
              <Label className="text-white font-medium">Venue-Sponsored Badges</Label>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Flag: <code className="text-[var(--neon-cyan)]">enableVenueBadgesV1</code>
              </p>
            </div>
            <Switch
              checked={venueBadgesEnabled}
              onCheckedChange={(v) => handleToggleFlag("enableVenueBadgesV1", v)}
            />
          </div>

          <div className="flex items-center gap-2 p-3 rounded-lg bg-blue-900/20 border border-blue-500/20">
            <Info className="h-4 w-4 text-blue-400 shrink-0" />
            <p className="text-xs text-blue-300">
              These are client-side feature flags. Toggling them applies to this browser session.
              A page refresh may be required for all components to reflect the change.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Badge Catalog Overview */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-xl p-6" data-glass="true">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Award className="h-5 w-5 text-[var(--neon-cyan)]" />
            <h2 className="text-lg font-bold text-white">Badge Catalog</h2>
          </div>
          <Badge variant="outline" className="text-[var(--neon-cyan)] border-[var(--neon-cyan)]/30">
            {getBadgeCount()} badges
          </Badge>
        </div>

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
          <Input
            placeholder="Search badges by name or key..."
            value={catalogSearch}
            onChange={(e) => setCatalogSearch(e.target.value)}
            className="pl-10 bg-[var(--app-bg-solid)] border-[var(--border-soft)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 max-h-[500px] overflow-y-auto">
          {filteredBadges.map((badge) => (
            <div
              key={badge.key}
              className="p-3 rounded-lg bg-white/5 border border-white/10 hover:border-white/20 transition-colors"
            >
              <div className="flex items-start gap-2">
                <div className="w-8 h-8 rounded-lg bg-[var(--neon-cyan)]/10 flex items-center justify-center shrink-0">
                  <Award className="h-4 w-4 text-[var(--neon-cyan)]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-white truncate">{badge.name}</p>
                  <p className="text-xs text-[var(--text-muted)] truncate">{badge.key}</p>
                </div>
              </div>
              <div className="flex gap-1.5 mt-2 flex-wrap">
                <span className={cn("text-[10px] px-1.5 py-0.5 rounded border", RARITY_COLORS[badge.rarity] || "")}>
                  {badge.rarity}
                </span>
                <span className={cn("text-[10px] px-1.5 py-0.5 rounded border", CATEGORY_COLORS[badge.category] || "")}>
                  {badge.category}
                </span>
              </div>
            </div>
          ))}
          {filteredBadges.length === 0 && (
            <div className="col-span-full text-center py-8 text-[var(--text-muted)]">
              No badges match your search.
            </div>
          )}
        </div>
      </div>

      {/* Section 3: Badge Audit Log */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-xl p-6" data-glass="true">
        <div className="flex items-center gap-3 mb-4">
          <Shield className="h-5 w-5 text-[var(--neon-cyan)]" />
          <h2 className="text-lg font-bold text-white">Recent Badge Awards</h2>
        </div>

        <div className="flex flex-wrap gap-3 mb-4">
          <Select value={auditBadgeKey} onValueChange={setAuditBadgeKey}>
            <SelectTrigger className="w-48 bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
              <SelectValue placeholder="Filter by badge" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Badges</SelectItem>
              {uniqueBadgeKeys.map((key) => (
                <SelectItem key={key} value={key}>{key}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={auditDateRange} onValueChange={setAuditDateRange}>
            <SelectTrigger className="w-40 bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
              <SelectValue placeholder="Date range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="24h">Last 24 Hours</SelectItem>
              <SelectItem value="7d">Last 7 Days</SelectItem>
              <SelectItem value="30d">Last 30 Days</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-lg border border-[var(--border-soft)] overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-[var(--border-soft)] hover:bg-transparent">
                <TableHead className="text-[var(--text-muted)]">User ID</TableHead>
                <TableHead className="text-[var(--text-muted)]">Badge Key</TableHead>
                <TableHead className="text-[var(--text-muted)]">Earned At</TableHead>
                <TableHead className="text-[var(--text-muted)]">Source</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditLoading ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-[var(--text-muted)]">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                    Loading badge audit...
                  </TableCell>
                </TableRow>
              ) : (auditData?.awards ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-8 text-[var(--text-muted)]">
                    No badge awards found.
                  </TableCell>
                </TableRow>
              ) : (
                (auditData?.awards ?? []).map((award) => (
                  <TableRow key={award.id} className="border-[var(--border-soft)] hover:bg-white/5">
                    <TableCell className="text-white font-mono text-sm">{award.userId}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[var(--neon-cyan)] border-[var(--neon-cyan)]/30">
                        {award.badgeKey}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[var(--text-muted)] text-sm">
                      {new Date(award.earnedAt).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-[var(--text-muted)] text-sm">
                      {award.source || "earned"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {auditTotalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-xs text-[var(--text-muted)]">
              Page {auditPage + 1} of {auditTotalPages} ({auditTotal} total)
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={auditPage === 0}
                onClick={() => setAuditPage((p) => p - 1)}
                className="vv-neon-bubble"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={auditPage >= auditTotalPages - 1}
                onClick={() => setAuditPage((p) => p + 1)}
                className="vv-neon-bubble"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Section 4: Venue Badge Listings Management */}
      <div className="vv-glass vv-glass-v3 vv-glass-card rounded-xl p-6" data-glass="true">
        <div className="flex items-center gap-3 mb-4">
          <Award className="h-5 w-5 text-[var(--neon-cyan)]" />
          <h2 className="text-lg font-bold text-white">Venue Badge Listings</h2>
        </div>

        <div className="rounded-lg border border-[var(--border-soft)] overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-[var(--border-soft)] hover:bg-transparent">
                <TableHead className="text-[var(--text-muted)]">ID</TableHead>
                <TableHead className="text-[var(--text-muted)]">Title</TableHead>
                <TableHead className="text-[var(--text-muted)]">Venue</TableHead>
                <TableHead className="text-[var(--text-muted)]">Price</TableHead>
                <TableHead className="text-[var(--text-muted)]">Status</TableHead>
                <TableHead className="text-[var(--text-muted)]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {venueBadgesLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-[var(--text-muted)]">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2" />
                    Loading venue badges...
                  </TableCell>
                </TableRow>
              ) : (venueBadgeListings ?? []).length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-[var(--text-muted)]">
                    No venue badge listings found.
                  </TableCell>
                </TableRow>
              ) : (
                (venueBadgeListings ?? []).map((listing) => (
                  <TableRow key={listing.id} className="border-[var(--border-soft)] hover:bg-white/5">
                    <TableCell className="text-white font-mono text-sm">{listing.id}</TableCell>
                    <TableCell className="text-white text-sm">{listing.title}</TableCell>
                    <TableCell className="text-[var(--text-muted)] text-sm">{listing.venueName}</TableCell>
                    <TableCell className="text-[var(--text-muted)] text-sm">
                      ${(listing.priceCents / 100).toFixed(2)} {listing.currency}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={cn(
                          listing.status === "active"
                            ? "text-green-400 border-green-500/30"
                            : listing.status === "disabled"
                            ? "text-yellow-400 border-yellow-500/30"
                            : "text-red-400 border-red-500/30"
                        )}
                      >
                        {listing.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {listing.status === "active" && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-yellow-400 border-yellow-500/30 hover:bg-yellow-900/20"
                            onClick={() =>
                              updateVenueBadgeMutation.mutate({
                                id: listing.id,
                                status: "disabled",
                                reason: "Disabled by admin",
                              })
                            }
                            disabled={updateVenueBadgeMutation.isPending}
                          >
                            <Ban className="h-3 w-3 mr-1" />
                            Disable
                          </Button>
                        )}

                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className="text-red-400 border-red-500/30 hover:bg-red-900/20"
                              disabled={updateVenueBadgeMutation.isPending}
                            >
                              <Trash2 className="h-3 w-3 mr-1" />
                              Delete
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Venue Badge Listing</AlertDialogTitle>
                              <AlertDialogDescription>
                                Are you sure you want to delete "{listing.title}" from {listing.venueName}?
                                This action marks the listing as deleted.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() =>
                                  updateVenueBadgeMutation.mutate({
                                    id: listing.id,
                                    status: "deleted",
                                    reason: "Deleted by admin",
                                  })
                                }
                                className="bg-red-600 hover:bg-red-700"
                              >
                                Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}
