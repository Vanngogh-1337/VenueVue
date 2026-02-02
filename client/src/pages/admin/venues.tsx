import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  Filter,
  Building2,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Flag,
  MapPin,
  ChevronRight,
  ChevronLeft,
  Users,
  Calendar,
  QrCode,
  Image,
  Save,
  Loader2,
  ExternalLink,
  Settings,
} from "lucide-react";
import { Venue } from "@shared/schema";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface SavedView {
  id: string;
  label: string;
  icon: React.ReactNode;
}

const savedViews: SavedView[] = [
  { id: "all", label: "All Venues", icon: <Building2 className="h-4 w-4" /> },
  { id: "pending", label: "Pending Verification", icon: <AlertCircle className="h-4 w-4" /> },
  { id: "verified", label: "Verified", icon: <CheckCircle className="h-4 w-4" /> },
  { id: "trending", label: "High Traffic", icon: <TrendingUp className="h-4 w-4" /> },
  { id: "reported", label: "Reported", icon: <Flag className="h-4 w-4" /> },
];

export default function AdminVenues() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedView, setSelectedView] = useState("all");
  const [selectedVenue, setSelectedVenue] = useState<Venue | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("id");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const limit = 50;

  const [editDescription, setEditDescription] = useState("");
  const [editVenueType, setEditVenueType] = useState("");

  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const capabilityToggles = [
    { field: "reservationsEnabled", label: "Reservations" },
    { field: "waitlistEnabled", label: "Waitlist" },
    { field: "tableSeatingEnabled", label: "Table Seating" },
    { field: "orderingEnabled", label: "In-App Ordering" },
    { field: "serviceRequestsEnabled", label: "Service Requests" },
    { field: "eventsEnabled", label: "Events" },
    { field: "customModulesEnabled", label: "Custom Modules" },
  ] as const;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, selectedView]);

  const queryParams = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    search: debouncedSearch,
    filter: selectedView,
    sort: sortBy,
    order: sortOrder,
  });

  const { data, isLoading } = useQuery<PaginatedResponse<Venue>>({
    queryKey: ['/api/admin/venues', page, debouncedSearch, selectedView, sortBy, sortOrder],
    queryFn: async () => {
      const res = await fetch(`/api/admin/venues?${queryParams}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
  });

  const venues = data?.data ?? [];
  const pagination = data?.pagination;

  const handleVenueClick = (venue: Venue) => {
    setSelectedVenue(venue);
    setEditDescription(venue.description || "");
    setEditVenueType(venue.venueType || "");
    setDrawerOpen(true);
  };

  const updateVenueMutation = useMutation({
    mutationFn: async (data: { description: string; venueType: string }) => {
      if (!selectedVenue) return;
      return apiRequest('PUT', `/api/venues/${selectedVenue.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Venue updated", description: "Venue details have been saved" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update venue", variant: "destructive" });
    },
  });

  const updateCapabilitiesMutation = useMutation({
    mutationFn: async (data: Record<string, boolean>) => {
      if (!selectedVenue) return;
      return apiRequest('PUT', `/api/admin/venues/${selectedVenue.id}/capabilities`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Capabilities updated", description: "Venue capabilities have been saved" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update capabilities", variant: "destructive" });
    },
  });

  const handleCapabilityToggle = (field: string, checked: boolean) => {
    if (!selectedVenue) return;
    setSelectedVenue({ ...selectedVenue, [field]: checked } as Venue);
    updateCapabilitiesMutation.mutate({ [field]: checked });
  };

  return (
    <div className="flex gap-4 h-[calc(100vh-12rem)]">
      {/* Left Explorer Tree */}
      <div
        className="hidden lg:block w-56 shrink-0 vv-card rounded-xl p-3"
        data-testid="admin-venues-tree"
      >
        <h3 className="text-xs font-semibold text-[var(--vv-muted)] uppercase mb-3 px-2">
          Saved Views
        </h3>
        <nav className="space-y-1">
          {savedViews.map((view) => (
            <button
              key={view.id}
              onClick={() => setSelectedView(view.id)}
              className={cn(
                "w-full flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition-colors",
                "hover:bg-[var(--vv-stroke)] text-[var(--vv-muted)] hover:text-[var(--vv-text)]",
                selectedView === view.id && "bg-[var(--vv-neon-cyan)]/10 text-[var(--vv-neon-cyan)]"
              )}
            >
              {view.icon}
              <span>{view.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Center Table */}
      <div className="flex-1 vv-card rounded-xl overflow-hidden" data-testid="admin-venues-table">
        {/* Filterbar */}
        <div className="p-4 border-b border-[var(--vv-stroke)]" data-testid="admin-filterbar">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--vv-muted)]" />
              <Input
                placeholder="Search venues..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 bg-[var(--vv-bg)] border-[var(--vv-stroke)]"
              />
            </div>
            <Button variant="outline" size="sm" className="vv-btn-outline">
              <Filter className="h-4 w-4 mr-2" />
              Filters
            </Button>
          </div>
        </div>

        {/* Table */}
        <ScrollArea className="h-[calc(100%-5rem)]">
          <Table>
            <TableHeader>
              <TableRow className="border-[var(--vv-stroke)] hover:bg-transparent">
                <TableHead className="text-[var(--vv-muted)]">Venue</TableHead>
                <TableHead className="text-[var(--vv-muted)]">Type</TableHead>
                <TableHead className="text-[var(--vv-muted)]">City</TableHead>
                <TableHead className="text-[var(--vv-muted)]">Active</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--vv-muted)]">
                    Loading venues...
                  </TableCell>
                </TableRow>
              ) : venues.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--vv-muted)]">
                    No venues found
                  </TableCell>
                </TableRow>
              ) : (
                venues.map((venue) => (
                  <TableRow
                    key={venue.id}
                    className="border-[var(--vv-stroke)] hover:bg-[var(--vv-stroke)]/30 cursor-pointer"
                    onClick={() => handleVenueClick(venue)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-[var(--vv-stroke)] overflow-hidden">
                          {venue.imageUrl && (
                            <img
                              src={venue.imageUrl}
                              alt={venue.name}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-[var(--vv-text)]">{venue.name}</div>
                          <div className="text-xs text-[var(--vv-muted)] flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {venue.location}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="bg-[var(--vv-stroke)] text-[var(--vv-muted)] border-[var(--vv-stroke)]"
                      >
                        {venue.venueType || "General"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[var(--vv-muted)]">{venue.city || "-"}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="bg-[var(--vv-neon-cyan)]/10 text-[var(--vv-neon-cyan)] border-[var(--vv-neon-cyan)]/30"
                      >
                        {venue.activeUsers || 0}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <ChevronRight className="h-4 w-4 text-[var(--vv-muted)]" />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="p-4 border-t border-[var(--vv-stroke)] flex items-center justify-between" data-testid="admin-pagination">
            <span className="text-sm text-[var(--vv-muted)]">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="vv-btn-outline"
                disabled={page === 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="vv-btn-outline"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Right Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          className="w-full sm:w-[540px] bg-[var(--vv-card)] border-[var(--vv-stroke)] p-0"
          data-testid="admin-venue-drawer"
        >
          {selectedVenue && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--vv-stroke)]">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-xl bg-[var(--vv-stroke)] overflow-hidden">
                    {selectedVenue.imageUrl && (
                      <img
                        src={selectedVenue.imageUrl}
                        alt={selectedVenue.name}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div>
                    <SheetTitle className="text-[var(--vv-text)]">{selectedVenue.name}</SheetTitle>
                    <p className="text-sm text-[var(--vv-muted)]">{selectedVenue.location}</p>
                  </div>
                </div>
              </SheetHeader>

              <Tabs defaultValue="overview" className="flex-1">
                <TabsList className="w-full justify-start rounded-none border-b border-[var(--vv-stroke)] bg-transparent px-6">
                  <TabsTrigger value="overview" className="data-[state=active]:bg-[var(--vv-neon-cyan)]/10 data-[state=active]:text-[var(--vv-neon-cyan)]">
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="profile" className="data-[state=active]:bg-[var(--vv-neon-cyan)]/10 data-[state=active]:text-[var(--vv-neon-cyan)]">
                    Profile
                  </TabsTrigger>
                  <TabsTrigger value="media" className="data-[state=active]:bg-[var(--vv-neon-cyan)]/10 data-[state=active]:text-[var(--vv-neon-cyan)]">
                    Media
                  </TabsTrigger>
                  <TabsTrigger value="controls" className="data-[state=active]:bg-[var(--vv-neon-cyan)]/10 data-[state=active]:text-[var(--vv-neon-cyan)]">
                    Controls
                  </TabsTrigger>
                </TabsList>

                <ScrollArea className="h-[calc(100vh-14rem)]">
                  <TabsContent value="overview" className="p-6 space-y-4 mt-0">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="vv-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--vv-muted)] mb-1">Venue ID</div>
                        <div className="text-[var(--vv-text)] font-mono">{selectedVenue.id}</div>
                      </div>
                      <div className="vv-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--vv-muted)] mb-1">Type</div>
                        <div className="text-[var(--vv-text)]">{selectedVenue.venueType || "General"}</div>
                      </div>
                      <div className="vv-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--vv-muted)] mb-1">City</div>
                        <div className="text-[var(--vv-text)]">{selectedVenue.city || "Not set"}</div>
                      </div>
                      <div className="vv-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--vv-muted)] mb-1">Active Users</div>
                        <div className="text-[var(--vv-text)]">{selectedVenue.activeUsers || 0}</div>
                      </div>
                    </div>
                    <div className="vv-card p-4 rounded-lg">
                      <div className="text-xs text-[var(--vv-muted)] mb-1">Description</div>
                      <div className="text-[var(--vv-text)]">{selectedVenue.description || "No description"}</div>
                    </div>
                  </TabsContent>

                  <TabsContent value="profile" className="p-6 space-y-4 mt-0" data-testid="admin-venue-profile-tab">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-[var(--vv-muted)]">Description</Label>
                        <Textarea
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Venue description..."
                          className="bg-[var(--vv-bg)] border-[var(--vv-stroke)] text-[var(--vv-text)] min-h-[100px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--vv-muted)]">Venue Type</Label>
                        <Select value={editVenueType} onValueChange={setEditVenueType}>
                          <SelectTrigger className="bg-[var(--vv-bg)] border-[var(--vv-stroke)]">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Bar">Bar</SelectItem>
                            <SelectItem value="Restaurant">Restaurant</SelectItem>
                            <SelectItem value="Cafe">Cafe</SelectItem>
                            <SelectItem value="Nightclub">Nightclub</SelectItem>
                            <SelectItem value="Gym">Gym</SelectItem>
                            <SelectItem value="Gallery">Gallery</SelectItem>
                            <SelectItem value="Other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        onClick={() => updateVenueMutation.mutate({ description: editDescription, venueType: editVenueType })}
                        disabled={updateVenueMutation.isPending}
                        className="w-full bg-[var(--vv-neon-cyan)] text-black hover:bg-[var(--vv-neon-cyan)]/80"
                      >
                        {updateVenueMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4 mr-2" />
                        )}
                        Save Changes
                      </Button>
                    </div>
                  </TabsContent>

                  <TabsContent value="media" className="p-6 space-y-4 mt-0" data-testid="admin-venue-media-tab">
                    <div className="vv-card p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-3">
                        <Image className="h-4 w-4 text-[var(--vv-neon-violet)]" />
                        <span className="text-sm font-medium text-[var(--vv-text)]">Venue Media</span>
                      </div>
                      {selectedVenue.imageUrl ? (
                        <div className="aspect-video rounded-lg overflow-hidden bg-[var(--vv-stroke)]">
                          <img
                            src={selectedVenue.imageUrl}
                            alt={selectedVenue.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="aspect-video rounded-lg bg-[var(--vv-stroke)] flex items-center justify-center">
                          <span className="text-[var(--vv-muted)]">No image uploaded</span>
                        </div>
                      )}
                    </div>
                    <div className="vv-card p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-3">
                        <QrCode className="h-4 w-4 text-[var(--vv-neon-pink)]" />
                        <span className="text-sm font-medium text-[var(--vv-text)]">Check-in Code</span>
                      </div>
                      <div className="text-2xl font-mono font-bold text-[var(--vv-neon-cyan)]">
                        {selectedVenue.checkInCode || "N/A"}
                      </div>
                      <p className="text-xs text-[var(--vv-muted)] mt-1">6-character code for quick check-in</p>
                    </div>
                  </TabsContent>

                  <TabsContent value="controls" className="p-6 space-y-4 mt-0" data-testid="admin-venue-controls-tab">
                    <div className="vv-card p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-4">
                        <Settings className="h-4 w-4 text-[var(--vv-neon-cyan)]" />
                        <span className="text-sm font-medium text-[var(--vv-text)]">Venue Capabilities</span>
                      </div>
                      <div className="space-y-4">
                        {capabilityToggles.map((toggle) => (
                          <div
                            key={toggle.field}
                            className="flex items-center justify-between py-2 border-b border-[var(--vv-stroke)] last:border-0"
                          >
                            <Label className="text-[var(--vv-text)]">{toggle.label}</Label>
                            <Switch
                              data-testid={`venue-capabilities-toggle-${toggle.field}`}
                              checked={selectedVenue[toggle.field as keyof Venue] === true}
                              onCheckedChange={(checked) => handleCapabilityToggle(toggle.field, checked)}
                              disabled={updateCapabilitiesMutation.isPending}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <Button
                      className="w-full bg-[var(--vv-neon-cyan)] text-black hover:bg-[var(--vv-neon-cyan)]/80"
                      onClick={() => navigate(`/venue-ops?venueId=${selectedVenue.id}`)}
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Open Venue Ops
                    </Button>
                  </TabsContent>
                </ScrollArea>
              </Tabs>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
