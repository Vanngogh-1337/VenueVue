import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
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
} from "lucide-react";
import { Venue } from "@shared/schema";
import { cn } from "@/lib/utils";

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
  const [selectedView, setSelectedView] = useState("all");
  const [selectedVenue, setSelectedVenue] = useState<Venue | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: venues, isLoading } = useQuery<Venue[]>({
    queryKey: ['/api/venues'],
  });

  const filteredVenues = venues?.filter((venue) =>
    venue.name.toLowerCase().includes(search.toLowerCase()) ||
    venue.location.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  const handleVenueClick = (venue: Venue) => {
    setSelectedVenue(venue);
    setDrawerOpen(true);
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
              ) : filteredVenues.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--vv-muted)]">
                    No venues found
                  </TableCell>
                </TableRow>
              ) : (
                filteredVenues.map((venue) => (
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

                  <TabsContent value="profile" className="p-6 mt-0">
                    <p className="text-[var(--vv-muted)]">Venue profile editing coming in Phase 4...</p>
                  </TabsContent>

                  <TabsContent value="media" className="p-6 mt-0">
                    <p className="text-[var(--vv-muted)]">Media management coming in Phase 4...</p>
                  </TabsContent>

                  <TabsContent value="controls" className="p-6 mt-0">
                    <p className="text-[var(--vv-muted)]">Venue controls coming in Phase 4...</p>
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
