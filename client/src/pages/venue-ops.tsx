import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { getVenues } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  LayoutGrid,
  Calendar,
  Users,
  ShoppingCart,
  Bell,
  Settings,
  Search,
  X,
  Plus,
  Check,
  Clock,
  AlertCircle,
  ChevronRight,
  UserPlus,
  Trash2,
  Edit3,
  Phone,
  MessageSquare,
  CircleDot,
  Circle,
  Square,
  ShieldX,
  Building2,
  MoreVertical,
  Shield,
  ExternalLink,
  Loader2
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import type { Venue, VenueTable, VenueOpsReservation, WaitlistEntry, VenueOrder, ServiceRequest } from "@shared/schema";

type ModuleType = "seating" | "reservations" | "waitlist" | "orders" | "requests" | "settings";

interface VenueMemberUser {
  id: number;
  username: string;
  displayName: string | null;
  profilePictureUrl: string | null;
}

interface VenueMemberWithUser {
  id: number;
  venueId: number;
  userId: number;
  role: string;
  status: string;
  createdAt: string;
  invitedByUserId: number | null;
  user: VenueMemberUser | null;
}

interface VenueOpsModule {
  id: ModuleType;
  label: string;
  icon: React.ReactNode;
  capability?: keyof Venue;
  adminOnly?: boolean;
}

const MODULES: VenueOpsModule[] = [
  { id: "seating", label: "Seating", icon: <LayoutGrid className="h-5 w-5" />, capability: "tableSeatingEnabled" },
  { id: "reservations", label: "Reservations", icon: <Calendar className="h-5 w-5" />, capability: "reservationsEnabled" },
  { id: "waitlist", label: "Waitlist", icon: <Users className="h-5 w-5" />, capability: "waitlistEnabled" },
  { id: "orders", label: "Orders", icon: <ShoppingCart className="h-5 w-5" />, capability: "orderingEnabled" },
  { id: "requests", label: "Requests", icon: <Bell className="h-5 w-5" />, capability: "serviceRequestsEnabled" },
  { id: "settings", label: "Settings", icon: <Settings className="h-5 w-5" />, adminOnly: true },
];

const TABLE_STATUS_COLORS: Record<string, string> = {
  available: "bg-emerald-500/20 border-emerald-500/50 text-emerald-400",
  occupied: "bg-rose-500/20 border-rose-500/50 text-rose-400",
  reserved: "bg-amber-500/20 border-amber-500/50 text-amber-400",
  cleaning: "bg-sky-500/20 border-sky-500/50 text-sky-400",
};

const RESERVATION_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-500/20 text-amber-400",
  confirmed: "bg-emerald-500/20 text-emerald-400",
  seated: "bg-sky-500/20 text-sky-400",
  completed: "bg-gray-500/20 text-gray-400",
  cancelled: "bg-rose-500/20 text-rose-400",
  no_show: "bg-red-500/20 text-red-400",
};

const WAITLIST_STATUS_COLORS: Record<string, string> = {
  waiting: "bg-amber-500/20 text-amber-400",
  notified: "bg-sky-500/20 text-sky-400",
  seated: "bg-emerald-500/20 text-emerald-400",
  cancelled: "bg-rose-500/20 text-rose-400",
  no_show: "bg-red-500/20 text-red-400",
};

const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-500/20 text-amber-400",
  preparing: "bg-sky-500/20 text-sky-400",
  ready: "bg-violet-500/20 text-violet-400",
  served: "bg-emerald-500/20 text-emerald-400",
  paid: "bg-gray-500/20 text-gray-400",
  cancelled: "bg-rose-500/20 text-rose-400",
};

const REQUEST_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-500/20 text-amber-400",
  acknowledged: "bg-sky-500/20 text-sky-400",
  in_progress: "bg-violet-500/20 text-violet-400",
  completed: "bg-emerald-500/20 text-emerald-400",
  cancelled: "bg-rose-500/20 text-rose-400",
};

export default function VenueOps() {
  const { user, isLoading: authLoading } = useAuth();
  const [_, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();

  const params = new URLSearchParams(search);
  const venueIdParam = params.get("venueId");
  const venueId = venueIdParam ? parseInt(venueIdParam) : null;

  const [activeModule, setActiveModule] = useState<ModuleType>("seating");
  const [showVenuePicker, setShowVenuePicker] = useState(!venueId);
  const [venueSearchQuery, setVenueSearchQuery] = useState("");
  const [selectedTable, setSelectedTable] = useState<VenueTable | null>(null);
  const [showTableDetail, setShowTableDetail] = useState(false);
  const [showCreateReservation, setShowCreateReservation] = useState(false);
  const [showAddWaitlist, setShowAddWaitlist] = useState(false);
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [showAddTable, setShowAddTable] = useState(false);

  const [newReservation, setNewReservation] = useState({
    guestName: "",
    guestPhone: "",
    partySize: 2,
    reservationDate: "",
    reservationTime: "",
    notes: "",
  });

  const [newWaitlist, setNewWaitlist] = useState({
    guestName: "",
    guestPhone: "",
    partySize: 2,
    notes: "",
  });

  const [newOrder, setNewOrder] = useState({
    tableId: null as number | null,
    items: "",
    notes: "",
  });

  const [newTable, setNewTable] = useState({
    tableNumber: "",
    capacity: 4,
  });

  // Team management state
  const [showTeamInvite, setShowTeamInvite] = useState(false);
  const [teamInviteUsername, setTeamInviteUsername] = useState("");
  const [teamInviteRole, setTeamInviteRole] = useState<string>("staff");

  const { data: venues, isLoading: venuesLoading } = useQuery({
    queryKey: ["/api/venues"],
    queryFn: getVenues,
  });

  const venue = useMemo(() => {
    if (!venueId || !venues) return null;
    return venues.find((v: Venue) => v.id === venueId) || null;
  }, [venueId, venues]);

  const hasAccess = useMemo(() => {
    if (!user || !venue) return false;
    if (user.isAdmin) return true;
    return venue.ownerId === user.id;
  }, [user, venue]);

  const { data: tables = [], isLoading: tablesLoading } = useQuery({
    queryKey: ["/api/venue-ops", venueId, "tables"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${venueId}/tables`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch tables");
      return res.json() as Promise<VenueTable[]>;
    },
    enabled: !!venueId && hasAccess,
  });

  const { data: reservations = [], isLoading: reservationsLoading } = useQuery({
    queryKey: ["/api/venue-ops", venueId, "reservations"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${venueId}/reservations`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch reservations");
      return res.json() as Promise<VenueOpsReservation[]>;
    },
    enabled: !!venueId && hasAccess,
  });

  const { data: waitlist = [], isLoading: waitlistLoading } = useQuery({
    queryKey: ["/api/venue-ops", venueId, "waitlist"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${venueId}/waitlist`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch waitlist");
      return res.json() as Promise<WaitlistEntry[]>;
    },
    enabled: !!venueId && hasAccess,
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["/api/venue-ops", venueId, "orders"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${venueId}/orders`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch orders");
      return res.json() as Promise<VenueOrder[]>;
    },
    enabled: !!venueId && hasAccess,
  });

  const { data: requests = [], isLoading: requestsLoading } = useQuery({
    queryKey: ["/api/venue-ops", venueId, "requests"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${venueId}/requests`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch requests");
      return res.json() as Promise<ServiceRequest[]>;
    },
    enabled: !!venueId && hasAccess,
  });

  const updateTableMutation = useMutation({
    mutationFn: async ({ tableId, status }: { tableId: number; status: string }) => {
      const res = await apiRequest("PUT", `/api/venue-ops/${venueId}/tables/${tableId}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "tables"] });
      setShowTableDetail(false);
      setSelectedTable(null);
      toast({ title: "Table Updated", description: "Table status has been updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update table", variant: "destructive" });
    },
  });

  const createTableMutation = useMutation({
    mutationFn: async (data: { tableNumber: string; capacity: number }) => {
      const res = await apiRequest("POST", `/api/venue-ops/${venueId}/tables`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "tables"] });
      setShowAddTable(false);
      setNewTable({ tableNumber: "", capacity: 4 });
      toast({ title: "Table Added", description: "New table has been added" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add table", variant: "destructive" });
    },
  });

  const deleteTableMutation = useMutation({
    mutationFn: async (tableId: number) => {
      await apiRequest("DELETE", `/api/venue-ops/${venueId}/tables/${tableId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "tables"] });
      toast({ title: "Table Removed", description: "Table has been removed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove table", variant: "destructive" });
    },
  });

  const createReservationMutation = useMutation({
    mutationFn: async (data: typeof newReservation) => {
      const res = await apiRequest("POST", `/api/venue-ops/${venueId}/reservations`, {
        ...data,
        reservationDate: new Date(data.reservationDate).toISOString(),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "reservations"] });
      setShowCreateReservation(false);
      setNewReservation({ guestName: "", guestPhone: "", partySize: 2, reservationDate: "", reservationTime: "", notes: "" });
      toast({ title: "Reservation Created", description: "New reservation has been added" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create reservation", variant: "destructive" });
    },
  });

  const updateReservationMutation = useMutation({
    mutationFn: async ({ id, status, tableId }: { id: number; status?: string; tableId?: number }) => {
      const res = await apiRequest("PUT", `/api/venue-ops/${venueId}/reservations/${id}`, { status, tableId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "reservations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "tables"] });
      toast({ title: "Reservation Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update reservation", variant: "destructive" });
    },
  });

  const createWaitlistMutation = useMutation({
    mutationFn: async (data: typeof newWaitlist) => {
      const res = await apiRequest("POST", `/api/venue-ops/${venueId}/waitlist`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "waitlist"] });
      setShowAddWaitlist(false);
      setNewWaitlist({ guestName: "", guestPhone: "", partySize: 2, notes: "" });
      toast({ title: "Added to Waitlist" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add to waitlist", variant: "destructive" });
    },
  });

  const updateWaitlistMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest("PUT", `/api/venue-ops/${venueId}/waitlist/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "waitlist"] });
      toast({ title: "Waitlist Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update waitlist", variant: "destructive" });
    },
  });

  const deleteWaitlistMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/venue-ops/${venueId}/waitlist/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "waitlist"] });
      toast({ title: "Removed from Waitlist" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove from waitlist", variant: "destructive" });
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: async (data: typeof newOrder) => {
      const res = await apiRequest("POST", `/api/venue-ops/${venueId}/orders`, {
        ...data,
        items: JSON.stringify([{ name: data.items, quantity: 1, price: 0 }]),
        subtotal: 0,
        tax: 0,
        total: 0,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "orders"] });
      setShowCreateOrder(false);
      setNewOrder({ tableId: null, items: "", notes: "" });
      toast({ title: "Order Created" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create order", variant: "destructive" });
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest("PUT", `/api/venue-ops/${venueId}/orders/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "orders"] });
      toast({ title: "Order Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update order", variant: "destructive" });
    },
  });

  const updateRequestMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest("PUT", `/api/venue-ops/${venueId}/requests/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", venueId, "requests"] });
      toast({ title: "Request Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update request", variant: "destructive" });
    },
  });

  // Team members query
  const { data: venueMembers = [], isLoading: membersLoading } = useQuery<VenueMemberWithUser[]>({
    queryKey: ['/api/venues', venueId, 'members'],
    queryFn: async () => {
      if (!venueId) return [];
      const res = await fetch(`/api/venues/${venueId}/members`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch members');
      return res.json();
    },
    enabled: !!venueId && hasAccess,
  });

  // Check if current user is owner/manager
  const userVenueRole = useMemo(() => {
    if (!user || !venue) return null;
    if (user.isAdmin) return 'owner';
    if (venue.ownerId === user.id) return 'owner';
    const member = venueMembers.find(m => m.userId === user.id);
    return member?.role || null;
  }, [user, venue, venueMembers]);

  const canManageTeam = userVenueRole === 'owner' || userVenueRole === 'manager';

  // Team invite mutation
  const inviteTeamMemberMutation = useMutation({
    mutationFn: async (data: { emailOrUsername: string; role: string }) => {
      if (!venueId) return;
      return apiRequest('POST', `/api/venues/${venueId}/members/invite`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', venueId, 'members'] });
      toast({ title: "Member Invited", description: "Team member has been added" });
      setShowTeamInvite(false);
      setTeamInviteUsername("");
      setTeamInviteRole("staff");
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to invite member", 
        variant: "destructive" 
      });
    },
  });

  // Update team member mutation
  const updateTeamMemberMutation = useMutation({
    mutationFn: async ({ memberId, data }: { memberId: number; data: { role?: string; status?: string } }) => {
      if (!venueId) return;
      return apiRequest('PATCH', `/api/venues/${venueId}/members/${memberId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', venueId, 'members'] });
      toast({ title: "Member Updated", description: "Team member has been updated" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to update member", 
        variant: "destructive" 
      });
    },
  });

  // Delete team member mutation
  const deleteTeamMemberMutation = useMutation({
    mutationFn: async (memberId: number) => {
      if (!venueId) return;
      return apiRequest('DELETE', `/api/venues/${venueId}/members/${memberId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', venueId, 'members'] });
      toast({ title: "Member Removed", description: "Team member has been removed" });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to remove member", 
        variant: "destructive" 
      });
    },
  });

  const handleTeamInvite = () => {
    if (!teamInviteUsername.trim()) {
      toast({ title: "Error", description: "Please enter a username", variant: "destructive" });
      return;
    }
    inviteTeamMemberMutation.mutate({ emailOrUsername: teamInviteUsername, role: teamInviteRole });
  };

  const getTeamRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'owner': return 'bg-[var(--neon-magenta)]/20 text-[var(--neon-magenta)]';
      case 'manager': return 'bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)]';
      case 'staff': return 'bg-[var(--neon-purple)]/20 text-[var(--neon-purple)]';
      default: return 'bg-[var(--border-soft)] text-[var(--text-muted)]';
    }
  };

  const getTeamStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-400';
      case 'invited': return 'bg-yellow-500/20 text-yellow-400';
      case 'disabled': return 'bg-red-500/20 text-red-400';
      default: return 'bg-[var(--border-soft)] text-[var(--text-muted)]';
    }
  };

  const filteredVenues = useMemo(() => {
    if (!venues) return [];
    if (!venueSearchQuery.trim()) return venues;
    const query = venueSearchQuery.toLowerCase();
    return venues.filter(
      (v: Venue) =>
        v.name.toLowerCase().includes(query) ||
        v.location?.toLowerCase().includes(query) ||
        v.city?.toLowerCase().includes(query)
    );
  }, [venues, venueSearchQuery]);

  const enabledModules = useMemo(() => {
    if (!venue) return [];
    return MODULES.filter((m) => {
      if (m.adminOnly) return user?.isAdmin || venue.ownerId === user?.id;
      if (!m.capability) return true;
      return venue[m.capability as keyof Venue];
    });
  }, [venue, user]);

  const availableTables = useMemo(() => {
    return tables.filter((t: VenueTable) => t.status === "available");
  }, [tables]);

  const activeWaitlist = useMemo(() => {
    return waitlist.filter((w: WaitlistEntry) => w.status === "waiting" || w.status === "notified");
  }, [waitlist]);

  const seatReservation = (reservation: VenueOpsReservation) => {
    if (availableTables.length === 0) {
      toast({ title: "No Available Tables", description: "There are no open tables to seat this party", variant: "destructive" });
      return;
    }
    const table = availableTables[0];
    updateReservationMutation.mutate({ id: reservation.id, status: "seated", tableId: table.id });
    updateTableMutation.mutate({ tableId: table.id, status: "occupied" });
  };

  if (authLoading || venuesLoading) {
    return (
      <div className="min-h-screen p-6" style={{ background: "var(--app-bg-solid)" }}>
        <Skeleton className="h-16 w-full mb-6" />
        <div className="flex gap-6">
          <Skeleton className="h-[600px] w-64" />
          <Skeleton className="h-[600px] flex-1" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--app-bg-solid)" }}>
        <div className="vv-card p-8 text-center max-w-md">
          <ShieldX className="h-16 w-16 mx-auto mb-4 text-rose-400" />
          <h2 className="text-xl font-semibold mb-2" style={{ color: "var(--text-1)" }}>
            Authentication Required
          </h2>
          <p style={{ color: "var(--text-muted)" }}>Please log in to access Venue Ops</p>
        </div>
      </div>
    );
  }

  if (venueId && venue && !hasAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--app-bg-solid)" }}>
        <div className="vv-card p-8 text-center max-w-md">
          <ShieldX className="h-16 w-16 mx-auto mb-4 text-rose-400" />
          <h2 className="text-xl font-semibold mb-2" style={{ color: "var(--text-1)" }}>
            Access Denied
          </h2>
          <p style={{ color: "var(--text-muted)" }}>Only venue owners or admins can access Venue Ops</p>
        </div>
      </div>
    );
  }

  const renderSeatingModule = () => (
    <div data-testid="venue-ops-module-seating" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Table Map</h3>
        <div className="flex items-center gap-4 text-sm" style={{ color: "var(--text-muted)" }}>
          <span className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-emerald-500 text-emerald-500" /> Available ({availableTables.length})
          </span>
          <span className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-rose-500 text-rose-500" /> Occupied
          </span>
          <span className="flex items-center gap-2">
            <Circle className="h-3 w-3 fill-amber-500 text-amber-500" /> Reserved
          </span>
        </div>
      </div>

      {tablesLoading ? (
        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <div className="vv-card p-12 text-center">
          <LayoutGrid className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No tables configured yet</p>
          <Button className="mt-4" variant="outline" onClick={() => setShowAddTable(true)}>
            <Plus className="h-4 w-4 mr-2" /> Add First Table
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {tables.map((table: VenueTable) => (
            <button
              key={table.id}
              data-testid={`tablemap-table-${table.id}`}
              onClick={() => {
                setSelectedTable(table);
                setShowTableDetail(true);
              }}
              className={`vv-card p-4 text-left transition-all hover:scale-105 ${TABLE_STATUS_COLORS[table.status] || ""}`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-bold text-lg" style={{ color: "var(--text-1)" }}>
                  {table.tableNumber}
                </span>
                <Badge variant="outline" className="text-xs">
                  {table.capacity} seats
                </Badge>
              </div>
              <p className="text-sm capitalize">{table.status}</p>
            </button>
          ))}
        </div>
      )}

      <Dialog open={showTableDetail} onOpenChange={setShowTableDetail}>
        <DialogContent className="vv-card border-0" style={{ background: "var(--surface-1)" }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>
              Table {selectedTable?.tableNumber}
            </DialogTitle>
          </DialogHeader>
          {selectedTable && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span style={{ color: "var(--text-muted)" }}>Status:</span>
                <Badge className={RESERVATION_STATUS_COLORS[selectedTable.status] || ""}>
                  {selectedTable.status}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <span style={{ color: "var(--text-muted)" }}>Capacity:</span>
                <span style={{ color: "var(--text-1)" }}>{selectedTable.capacity} seats</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-4">
                <Button
                  variant="outline"
                  onClick={() => updateTableMutation.mutate({ tableId: selectedTable.id, status: "occupied" })}
                  disabled={selectedTable.status === "occupied"}
                >
                  <UserPlus className="h-4 w-4 mr-2" /> Seat Party
                </Button>
                <Button
                  variant="outline"
                  onClick={() => updateTableMutation.mutate({ tableId: selectedTable.id, status: "cleaning" })}
                >
                  Mark Dirty
                </Button>
                <Button
                  variant="outline"
                  onClick={() => updateTableMutation.mutate({ tableId: selectedTable.id, status: "available" })}
                >
                  <Check className="h-4 w-4 mr-2" /> Mark Clean
                </Button>
                <Button
                  variant="outline"
                  onClick={() => updateTableMutation.mutate({ tableId: selectedTable.id, status: "reserved" })}
                >
                  Block Table
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderReservationsModule = () => (
    <div data-testid="venue-ops-module-reservations" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Reservations</h3>
        <Button onClick={() => setShowCreateReservation(true)} className="vv-btn-outline">
          <Plus className="h-4 w-4 mr-2" /> Create Reservation
        </Button>
      </div>

      {reservationsLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : reservations.length === 0 ? (
        <div className="vv-card p-12 text-center">
          <Calendar className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No reservations yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reservations.map((res: VenueOpsReservation) => (
            <div key={res.id} className="vv-card p-4 flex items-center justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-medium" style={{ color: "var(--text-1)" }}>
                    {res.guestName}
                  </span>
                  <Badge className={RESERVATION_STATUS_COLORS[res.status] || ""}>
                    {res.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-4 text-sm" style={{ color: "var(--text-muted)" }}>
                  <span>Party of {res.partySize}</span>
                  <span>{res.reservationTime}</span>
                  {res.guestPhone && <span>{res.guestPhone}</span>}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {res.status === "confirmed" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => seatReservation(res)}
                    disabled={availableTables.length === 0}
                  >
                    <ChevronRight className="h-4 w-4 mr-1" /> Seat
                  </Button>
                )}
                {res.status === "pending" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateReservationMutation.mutate({ id: res.id, status: "confirmed" })}
                  >
                    <Check className="h-4 w-4 mr-1" /> Confirm
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showCreateReservation} onOpenChange={setShowCreateReservation}>
        <DialogContent className="vv-card border-0" style={{ background: "var(--surface-1)" }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Create Reservation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Guest Name</Label>
              <Input
                value={newReservation.guestName}
                onChange={(e) => setNewReservation({ ...newReservation, guestName: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Phone</Label>
              <Input
                value={newReservation.guestPhone}
                onChange={(e) => setNewReservation({ ...newReservation, guestPhone: e.target.value })}
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Party Size</Label>
                <Input
                  type="number"
                  min="1"
                  value={newReservation.partySize}
                  onChange={(e) => setNewReservation({ ...newReservation, partySize: parseInt(e.target.value) || 1 })}
                  className="mt-1"
                />
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Date</Label>
                <Input
                  type="date"
                  value={newReservation.reservationDate}
                  onChange={(e) => setNewReservation({ ...newReservation, reservationDate: e.target.value })}
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Time</Label>
              <Input
                type="time"
                value={newReservation.reservationTime}
                onChange={(e) => setNewReservation({ ...newReservation, reservationTime: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Notes</Label>
              <Input
                value={newReservation.notes}
                onChange={(e) => setNewReservation({ ...newReservation, notes: e.target.value })}
                className="mt-1"
              />
            </div>
            <Button
              onClick={() => createReservationMutation.mutate(newReservation)}
              disabled={!newReservation.guestName || !newReservation.reservationDate || !newReservation.reservationTime}
              className="w-full"
            >
              Create Reservation
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderWaitlistModule = () => (
    <div data-testid="venue-ops-module-waitlist" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>
          Waitlist ({activeWaitlist.length})
        </h3>
        <Button onClick={() => setShowAddWaitlist(true)} className="vv-btn-outline">
          <Plus className="h-4 w-4 mr-2" /> Add to Waitlist
        </Button>
      </div>

      {waitlistLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : waitlist.length === 0 ? (
        <div className="vv-card p-12 text-center">
          <Users className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No one on the waitlist</p>
        </div>
      ) : (
        <div className="space-y-3">
          {waitlist.map((entry: WaitlistEntry, index: number) => (
            <div key={entry.id} className="vv-card p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold"
                  style={{ background: "var(--neon-cyan)", color: "var(--app-bg-solid)" }}
                >
                  {index + 1}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium" style={{ color: "var(--text-1)" }}>
                      {entry.guestName}
                    </span>
                    <Badge className={WAITLIST_STATUS_COLORS[entry.status] || ""}>
                      {entry.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-3 text-sm" style={{ color: "var(--text-muted)" }}>
                    <span>Party of {entry.partySize}</span>
                    {entry.estimatedWait && <span>~{entry.estimatedWait} min</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {entry.status === "waiting" && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateWaitlistMutation.mutate({ id: entry.id, status: "notified" })}
                    >
                      <MessageSquare className="h-4 w-4 mr-1" /> Notify
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateWaitlistMutation.mutate({ id: entry.id, status: "seated" })}
                    >
                      <ChevronRight className="h-4 w-4 mr-1" /> Seat
                    </Button>
                  </>
                )}
                {entry.status === "notified" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateWaitlistMutation.mutate({ id: entry.id, status: "seated" })}
                  >
                    <ChevronRight className="h-4 w-4 mr-1" /> Seat
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => deleteWaitlistMutation.mutate(entry.id)}
                >
                  <Trash2 className="h-4 w-4 text-rose-400" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showAddWaitlist} onOpenChange={setShowAddWaitlist}>
        <DialogContent className="vv-card border-0" style={{ background: "var(--surface-1)" }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Add to Waitlist</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Guest Name</Label>
              <Input
                value={newWaitlist.guestName}
                onChange={(e) => setNewWaitlist({ ...newWaitlist, guestName: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Phone</Label>
              <Input
                value={newWaitlist.guestPhone}
                onChange={(e) => setNewWaitlist({ ...newWaitlist, guestPhone: e.target.value })}
                className="mt-1"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Party Size</Label>
              <Input
                type="number"
                min="1"
                value={newWaitlist.partySize}
                onChange={(e) => setNewWaitlist({ ...newWaitlist, partySize: parseInt(e.target.value) || 1 })}
                className="mt-1"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Notes</Label>
              <Input
                value={newWaitlist.notes}
                onChange={(e) => setNewWaitlist({ ...newWaitlist, notes: e.target.value })}
                className="mt-1"
              />
            </div>
            <Button
              onClick={() => createWaitlistMutation.mutate(newWaitlist)}
              disabled={!newWaitlist.guestName}
              className="w-full"
            >
              Add to Waitlist
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderOrdersModule = () => (
    <div data-testid="venue-ops-module-orders" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Active Orders</h3>
        <Button onClick={() => setShowCreateOrder(true)} className="vv-btn-outline">
          <Plus className="h-4 w-4 mr-2" /> Create Order
        </Button>
      </div>

      {ordersLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="vv-card p-12 text-center">
          <ShoppingCart className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No active orders</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order: VenueOrder) => {
            let items: { name: string; quantity: number }[] = [];
            try {
              items = JSON.parse(order.items);
            } catch {}
            return (
              <div key={order.id} className="vv-card p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <span className="font-medium" style={{ color: "var(--text-1)" }}>
                      Order #{order.id}
                    </span>
                    {order.tableId && (
                      <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                        Table {tables.find((t: VenueTable) => t.id === order.tableId)?.tableNumber || order.tableId}
                      </span>
                    )}
                    <Badge className={ORDER_STATUS_COLORS[order.status] || ""}>
                      {order.status}
                    </Badge>
                  </div>
                  <span className="font-medium" style={{ color: "var(--neon-cyan)" }}>
                    ${(order.total / 100).toFixed(2)}
                  </span>
                </div>
                <div className="text-sm mb-3" style={{ color: "var(--text-muted)" }}>
                  {items.map((item, i) => (
                    <span key={i}>
                      {item.quantity}x {item.name}
                      {i < items.length - 1 ? ", " : ""}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  {order.status === "pending" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateOrderMutation.mutate({ id: order.id, status: "preparing" })}
                    >
                      Start Preparing
                    </Button>
                  )}
                  {order.status === "preparing" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateOrderMutation.mutate({ id: order.id, status: "ready" })}
                    >
                      Mark Ready
                    </Button>
                  )}
                  {order.status === "ready" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateOrderMutation.mutate({ id: order.id, status: "served" })}
                    >
                      <Check className="h-4 w-4 mr-1" /> Mark Served
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={showCreateOrder} onOpenChange={setShowCreateOrder}>
        <DialogContent className="vv-card border-0" style={{ background: "var(--surface-1)" }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Create Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Items</Label>
              <Input
                value={newOrder.items}
                onChange={(e) => setNewOrder({ ...newOrder, items: e.target.value })}
                placeholder="e.g., 2x Burger, 1x Fries"
                className="mt-1"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Notes</Label>
              <Input
                value={newOrder.notes}
                onChange={(e) => setNewOrder({ ...newOrder, notes: e.target.value })}
                className="mt-1"
              />
            </div>
            <Button
              onClick={() => createOrderMutation.mutate(newOrder)}
              disabled={!newOrder.items}
              className="w-full"
            >
              Create Order
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderRequestsModule = () => (
    <div data-testid="venue-ops-module-requests" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Service Requests</h3>
      </div>

      {requestsLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <div className="vv-card p-12 text-center">
          <Bell className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No service requests</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req: ServiceRequest) => (
            <div key={req.id} className="vv-card p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center"
                  style={{ background: "rgba(255, 45, 170, 0.2)" }}
                >
                  <Bell className="h-5 w-5" style={{ color: "var(--neon-magenta)" }} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium capitalize" style={{ color: "var(--text-1)" }}>
                      {req.requestType.replace("_", " ")}
                    </span>
                    <Badge className={REQUEST_STATUS_COLORS[req.status] || ""}>
                      {req.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="text-sm" style={{ color: "var(--text-muted)" }}>
                    {req.tableId && `Table ${tables.find((t: VenueTable) => t.id === req.tableId)?.tableNumber || req.tableId}`}
                    {req.notes && ` • ${req.notes}`}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {req.status === "pending" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateRequestMutation.mutate({ id: req.id, status: "acknowledged" })}
                  >
                    <Check className="h-4 w-4 mr-1" /> Acknowledge
                  </Button>
                )}
                {(req.status === "acknowledged" || req.status === "in_progress") && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateRequestMutation.mutate({ id: req.id, status: "completed" })}
                  >
                    <Check className="h-4 w-4 mr-1" /> Close
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="pt-4">
        <h4 className="text-sm font-medium mb-3" style={{ color: "var(--text-muted)" }}>Quick Actions</h4>
        <div className="flex flex-wrap gap-2">
          {["waiter", "water", "check", "help"].map((type) => (
            <button
              key={type}
              className="px-4 py-2 rounded-full text-sm capitalize transition-all"
              style={{
                background: "var(--surface-1)",
                color: "var(--text-1)",
                border: "1px solid var(--border-soft)",
              }}
            >
              {type}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderSettingsModule = () => (
    <div data-testid="venue-ops-module-settings" className="space-y-6">
      <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Settings</h3>

      <div className="vv-card p-6">
        <h4 className="font-medium mb-4" style={{ color: "var(--text-1)" }}>Table Map Editor</h4>
        <div className="flex items-center justify-between mb-4">
          <span style={{ color: "var(--text-muted)" }}>
            {tables.length} tables configured
          </span>
          <Button onClick={() => setShowAddTable(true)} variant="outline" size="sm">
            <Plus className="h-4 w-4 mr-2" /> Add Table
          </Button>
        </div>
        <div className="space-y-2">
          {tables.map((table: VenueTable) => (
            <div
              key={table.id}
              className="flex items-center justify-between p-3 rounded-lg"
              style={{ background: "rgba(255, 255, 255, 0.05)" }}
            >
              <div className="flex items-center gap-3">
                <span style={{ color: "var(--text-1)" }}>{table.tableNumber}</span>
                <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                  {table.capacity} seats
                </span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => deleteTableMutation.mutate(table.id)}
              >
                <Trash2 className="h-4 w-4 text-rose-400" />
              </Button>
            </div>
          ))}
        </div>
      </div>

      <div className="vv-card p-6">
        <h4 className="font-medium mb-4" style={{ color: "var(--text-1)" }}>Reservation Rules</h4>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          Configure reservation time slots, party size limits, and advance booking windows.
        </p>
        <Button variant="outline" className="mt-4" disabled>
          <Edit3 className="h-4 w-4 mr-2" /> Edit Rules (Coming Soon)
        </Button>
      </div>

      {/* Team Management Panel - Only visible to owners/managers */}
      {canManageTeam && (
        <div className="vv-card p-6" data-testid="venue-ops-team-panel">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5" style={{ color: "var(--neon-cyan)" }} />
              <h4 className="font-medium" style={{ color: "var(--text-1)" }}>Team Members</h4>
            </div>
            <Button onClick={() => setShowTeamInvite(true)} variant="outline" size="sm">
              <UserPlus className="h-4 w-4 mr-2" /> Invite
            </Button>
          </div>

          {membersLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--neon-cyan)" }} />
            </div>
          ) : venueMembers.length === 0 ? (
            <div className="text-center py-8" style={{ color: "var(--text-muted)" }}>
              <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No team members yet</p>
              <p className="text-sm">Invite members to manage this venue</p>
            </div>
          ) : (
            <div className="space-y-2">
              {venueMembers.map((member) => (
                <div
                  key={member.id}
                  data-testid={`team-member-row-${member.id}`}
                  className="flex items-center justify-between p-3 rounded-lg"
                  style={{ background: "rgba(255, 255, 255, 0.05)" }}
                >
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={member.user?.profilePictureUrl || undefined} />
                      <AvatarFallback style={{ background: "var(--border-soft)", color: "var(--text-1)" }}>
                        {member.user?.displayName?.[0] || member.user?.username?.[0] || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium" style={{ color: "var(--text-1)" }}>
                        {member.user?.displayName || member.user?.username || 'Unknown'}
                      </div>
                      <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                        @{member.user?.username}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={`text-xs capitalize ${getTeamRoleBadgeColor(member.role)}`}>
                      {member.role}
                    </Badge>
                    <Badge className={`text-xs capitalize ${getTeamStatusBadgeColor(member.status)}`}>
                      {member.status}
                    </Badge>
                    {userVenueRole === 'owner' && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8"
                            data-testid={`team-member-actions-${member.id}`}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="vv-card border-0" style={{ background: "var(--surface-1)" }}>
                          <DropdownMenuItem
                            style={{ color: "var(--text-1)" }}
                            onClick={() => updateTeamMemberMutation.mutate({ 
                              memberId: member.id, 
                              data: { role: 'owner' } 
                            })}
                            disabled={member.role === 'owner'}
                          >
                            <Shield className="h-4 w-4 mr-2" />
                            Make Owner
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            style={{ color: "var(--text-1)" }}
                            onClick={() => updateTeamMemberMutation.mutate({ 
                              memberId: member.id, 
                              data: { role: 'manager' } 
                            })}
                            disabled={member.role === 'manager'}
                          >
                            <Edit3 className="h-4 w-4 mr-2" />
                            Make Manager
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            style={{ color: "var(--text-1)" }}
                            onClick={() => updateTeamMemberMutation.mutate({ 
                              memberId: member.id, 
                              data: { role: 'staff' } 
                            })}
                            disabled={member.role === 'staff'}
                          >
                            <Users className="h-4 w-4 mr-2" />
                            Make Staff
                          </DropdownMenuItem>
                          <DropdownMenuSeparator style={{ background: "var(--border-soft)" }} />
                          {member.status === 'active' ? (
                            <DropdownMenuItem
                              className="text-yellow-400"
                              onClick={() => updateTeamMemberMutation.mutate({ 
                                memberId: member.id, 
                                data: { status: 'disabled' } 
                              })}
                            >
                              <AlertCircle className="h-4 w-4 mr-2" />
                              Disable
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              className="text-green-400"
                              onClick={() => updateTeamMemberMutation.mutate({ 
                                memberId: member.id, 
                                data: { status: 'active' } 
                              })}
                            >
                              <Check className="h-4 w-4 mr-2" />
                              Enable
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator style={{ background: "var(--border-soft)" }} />
                          <DropdownMenuItem
                            className="text-rose-400"
                            onClick={() => deleteTeamMemberMutation.mutate(member.id)}
                          >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Remove
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {user?.isAdmin && (
            <Button
              variant="outline"
              className="w-full mt-4"
              onClick={() => setLocation(`/admin/venues?venueId=${venueId}`)}
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              Full Team Management (Admin)
            </Button>
          )}
        </div>
      )}

      <Dialog open={showTeamInvite} onOpenChange={setShowTeamInvite}>
        <DialogContent className="vv-card border-0" style={{ background: "var(--surface-1)" }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Invite Team Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Username</Label>
              <Input
                data-testid="venue-ops-invite-user-input"
                value={teamInviteUsername}
                onChange={(e) => setTeamInviteUsername(e.target.value)}
                placeholder="Enter username..."
                className="mt-1"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Role</Label>
              <Select 
                value={teamInviteRole} 
                onValueChange={setTeamInviteRole}
              >
                <SelectTrigger className="mt-1" data-testid="venue-ops-invite-role-select">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {userVenueRole === 'owner' && <SelectItem value="owner">Owner</SelectItem>}
                  {userVenueRole === 'owner' && <SelectItem value="manager">Manager</SelectItem>}
                  <SelectItem value="staff">Staff</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleTeamInvite}
              disabled={!teamInviteUsername || inviteTeamMemberMutation.isPending}
              className="w-full"
              data-testid="venue-ops-invite-submit"
            >
              {inviteTeamMemberMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4 mr-2" />
              )}
              Invite Member
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddTable} onOpenChange={setShowAddTable}>
        <DialogContent className="vv-card border-0" style={{ background: "var(--surface-1)" }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Add Table</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Table Number/Name</Label>
              <Input
                value={newTable.tableNumber}
                onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })}
                placeholder="e.g., T1, Bar-1, Patio-3"
                className="mt-1"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Capacity</Label>
              <Input
                type="number"
                min="1"
                value={newTable.capacity}
                onChange={(e) => setNewTable({ ...newTable, capacity: parseInt(e.target.value) || 1 })}
                className="mt-1"
              />
            </div>
            <Button
              onClick={() => createTableMutation.mutate(newTable)}
              disabled={!newTable.tableNumber}
              className="w-full"
            >
              Add Table
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderActiveModule = () => {
    switch (activeModule) {
      case "seating":
        return renderSeatingModule();
      case "reservations":
        return renderReservationsModule();
      case "waitlist":
        return renderWaitlistModule();
      case "orders":
        return renderOrdersModule();
      case "requests":
        return renderRequestsModule();
      case "settings":
        return renderSettingsModule();
      default:
        return null;
    }
  };

  return (
    <div
      data-testid="venue-ops-shell"
      className="min-h-screen"
      style={{ background: "var(--app-bg-solid)" }}
    >
      {venue && hasAccess && (
        <>
          <header
            className="sticky top-0 z-40 px-6 py-4 border-b"
            style={{
              background: "rgba(7, 10, 16, 0.95)",
              borderColor: "var(--border-soft)",
              backdropFilter: "blur(12px)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <h1 className="text-xl font-bold" style={{ color: "var(--text-1)" }}>
                  {venue.name}
                </h1>
                <div className="flex items-center gap-2">
                  <Badge
                    className="px-3 py-1"
                    style={{
                      background: "rgba(45, 226, 230, 0.15)",
                      color: "var(--neon-cyan)",
                      border: "1px solid rgba(45, 226, 230, 0.3)",
                    }}
                  >
                    <CircleDot className="h-3 w-3 mr-1" /> Open
                  </Badge>
                  <Badge
                    variant="outline"
                    className="px-3 py-1"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {tables.filter((t: VenueTable) => t.status === "occupied").length} / {tables.length} Tables Active
                  </Badge>
                  <Badge
                    variant="outline"
                    className="px-3 py-1"
                    style={{ color: "var(--text-muted)" }}
                  >
                    {activeWaitlist.length} in Queue
                  </Badge>
                </div>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowVenuePicker(true)}>
                Switch Venue
              </Button>
            </div>
          </header>

          <div className="flex">
            <nav
              className="w-64 min-h-[calc(100vh-72px)] p-4 border-r"
              style={{ borderColor: "var(--border-soft)" }}
            >
              <div className="space-y-1">
                {enabledModules.map((mod) => (
                  <button
                    key={mod.id}
                    onClick={() => setActiveModule(mod.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                      activeModule === mod.id
                        ? "text-[var(--neon-cyan)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-1)]"
                    }`}
                    style={{
                      background:
                        activeModule === mod.id
                          ? "rgba(45, 226, 230, 0.1)"
                          : "transparent",
                      border:
                        activeModule === mod.id
                          ? "1px solid rgba(45, 226, 230, 0.3)"
                          : "1px solid transparent",
                    }}
                  >
                    {mod.icon}
                    <span className="font-medium">{mod.label}</span>
                  </button>
                ))}
              </div>
            </nav>

            <main className="flex-1 p-6">{renderActiveModule()}</main>
          </div>
        </>
      )}

      <Dialog open={showVenuePicker || (!venueId && !venue)} onOpenChange={setShowVenuePicker}>
        <DialogContent
          className="vv-card border-0 max-w-lg"
          style={{ background: "var(--surface-1)" }}
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2" style={{ color: "var(--text-1)" }}>
              <Building2 className="h-5 w-5" /> Browse Venues
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4"
                style={{ color: "var(--text-muted)" }}
              />
              <Input
                placeholder="Search venues..."
                value={venueSearchQuery}
                onChange={(e) => setVenueSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="max-h-80 overflow-y-auto space-y-2">
              {filteredVenues
                .filter((v: Venue) => user?.isAdmin || v.ownerId === user?.id)
                .map((v: Venue) => (
                  <button
                    key={v.id}
                    onClick={() => {
                      setLocation(`/venue-ops?venueId=${v.id}`);
                      setShowVenuePicker(false);
                    }}
                    className="w-full flex items-center gap-4 p-4 rounded-xl transition-all hover:scale-[1.02]"
                    style={{
                      background: "rgba(255, 255, 255, 0.05)",
                      border: "1px solid var(--border-soft)",
                    }}
                  >
                    {v.imageUrl ? (
                      <img
                        src={v.imageUrl}
                        alt={v.name}
                        className="w-12 h-12 rounded-lg object-cover"
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-lg flex items-center justify-center"
                        style={{ background: "var(--border-soft)" }}
                      >
                        <Building2 className="h-6 w-6" style={{ color: "var(--text-muted)" }} />
                      </div>
                    )}
                    <div className="flex-1 text-left">
                      <p className="font-medium" style={{ color: "var(--text-1)" }}>
                        {v.name}
                      </p>
                      <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                        {v.location}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5" style={{ color: "var(--text-muted)" }} />
                  </button>
                ))}
              {filteredVenues.filter((v: Venue) => user?.isAdmin || v.ownerId === user?.id)
                .length === 0 && (
                <div className="text-center py-8" style={{ color: "var(--text-muted)" }}>
                  {venueSearchQuery
                    ? "No matching venues found"
                    : "You don't have access to any venues"}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
