import { useState, useMemo, useEffect, useRef } from "react";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  LayoutDashboard,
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
  ChevronLeft,
  ChevronDown,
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
  Loader2,
  CalendarDays,
  Image,
  Upload,
  Repeat,
  RefreshCw,
  BarChart3,
  TrendingUp,
  UserCheck,
  MapPin,
  Eye,
  EyeOff,
  Radio,
  Megaphone,
  UtensilsCrossed,
  Camera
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
import type { Venue, VenueTable, VenueOpsReservation, WaitlistEntry, VenueOrder, ServiceRequest, VenueEvent, VenueTableAssignment, CheckIn } from "@shared/schema";
import { useBeaconStore, type BeaconMode } from "@/lib/beaconStore";

type ModuleType = "overview" | "reservations" | "seating" | "orders" | "requests" | "events" | "team" | "settings" | "media" | "bulletins" | "menu";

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

interface VenueToggles {
  reservationsEnabled: boolean;
  seatingEnabled: boolean;
  orderingEnabled: boolean;
  serviceRequestsEnabled: boolean;
  eventsEnabled: boolean;
  beaconingInVenueEnabled: boolean;
  modeToggleInVenueEnabled: boolean;
}

const MODULES: VenueOpsModule[] = [
  { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-5 w-5" /> },
  { id: "reservations", label: "Reservations", icon: <Calendar className="h-5 w-5" />, capability: "reservationsEnabled" },
  { id: "seating", label: "Seating", icon: <LayoutGrid className="h-5 w-5" />, capability: "tableSeatingEnabled" },
  { id: "orders", label: "Orders", icon: <ShoppingCart className="h-5 w-5" />, capability: "orderingEnabled" },
  { id: "requests", label: "Requests", icon: <Bell className="h-5 w-5" />, capability: "serviceRequestsEnabled" },
  { id: "events", label: "Events", icon: <CalendarDays className="h-5 w-5" />, capability: "eventsEnabled" },
  { id: "team", label: "Team", icon: <Users className="h-5 w-5" /> },
  { id: "settings", label: "Settings", icon: <Settings className="h-5 w-5" />, adminOnly: true },
  { id: "media", label: "Media", icon: <Image className="h-5 w-5" /> },
  { id: "bulletins", label: "Bulletins", icon: <Megaphone className="h-5 w-5" /> },
  { id: "menu", label: "Menu", icon: <UtensilsCrossed className="h-5 w-5" /> },
];

const TABLE_STATUS_COLORS: Record<string, string> = {
  available: "bg-emerald-500/20 border-emerald-500/50 text-emerald-400",
  occupied: "bg-rose-500/20 border-rose-500/50 text-rose-400",
  reserved: "bg-amber-500/20 border-amber-500/50 text-amber-400",
  cleaning: "bg-sky-500/20 border-sky-500/50 text-sky-400",
  dirty: "bg-orange-500/20 border-orange-500/50 text-orange-400",
  out_of_service: "bg-gray-500/20 border-gray-500/50 text-gray-400",
};

const RESERVATION_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-500/20 text-amber-400",
  confirmed: "bg-emerald-500/20 text-emerald-400",
  seated: "bg-sky-500/20 text-sky-400",
  completed: "bg-gray-500/20 text-gray-400",
  cancelled: "bg-rose-500/20 text-rose-400",
  no_show: "bg-red-500/20 text-red-400",
};

const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-500/20 text-amber-400",
  accepted: "bg-sky-500/20 text-sky-400",
  preparing: "bg-violet-500/20 text-violet-400",
  ready: "bg-emerald-500/20 text-emerald-400",
  served: "bg-gray-500/20 text-gray-400",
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

const STORAGE_KEY = "venueops_selected_venue";

export default function VenueOps() {
  const { user, isLoading: authLoading } = useAuth();
  const [_, setLocation] = useLocation();
  const search = useSearch();
  const { toast } = useToast();

  const params = new URLSearchParams(search);
  const venueIdParam = params.get("venueId");

  const [selectedVenueId, setSelectedVenueId] = useState<number | null>(() => {
    if (venueIdParam) return parseInt(venueIdParam);
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? parseInt(stored) : null;
  });

  const [activeModule, setActiveModule] = useState<ModuleType>("overview");
  const [showVenuePicker, setShowVenuePicker] = useState(false);
  const [venueSearchQuery, setVenueSearchQuery] = useState("");
  const [selectedTable, setSelectedTable] = useState<VenueTable | null>(null);
  const [showTableDetail, setShowTableDetail] = useState(false);
  const [showCreateReservation, setShowCreateReservation] = useState(false);
  const [showCreateOrder, setShowCreateOrder] = useState(false);
  const [showAddTable, setShowAddTable] = useState(false);
  const [showCreateEvent, setShowCreateEvent] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState<VenueOpsReservation | null>(null);
  const [reservationFilter, setReservationFilter] = useState<"today" | "week" | "all">("today");
  const [reservationStatusFilter, setReservationStatusFilter] = useState<string>("all");
  const [showCreateBulletin, setShowCreateBulletin] = useState(false);
  const [newBulletin, setNewBulletin] = useState({ title: '', body: '', type: 'news' as string });
  const [showImportMenu, setShowImportMenu] = useState(false);
  const [importingMenu, setImportingMenu] = useState(false);
  const menuFileInputRef = useRef<HTMLInputElement>(null);
  const [editingItem, setEditingItem] = useState<{ id: number; name: string; description: string; priceCents: number; tags: string } | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<Date | null>(null);

  const [newReservation, setNewReservation] = useState({
    guestName: "",
    guestPhone: "",
    partySize: 2,
    reservationDate: "",
    reservationTime: "",
    notes: "",
  });

  const [newOrder, setNewOrder] = useState({
    tableId: null as number | null,
    guestName: "",
    items: "",
    notes: "",
  });

  const [newTable, setNewTable] = useState({
    tableNumber: "",
    capacity: 4,
  });

  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    startTime: "",
    durationMinutes: 120,
    isRecurring: false,
    recurrenceRule: "",
    coverImageUrl: "",
  });

  const [showTeamInvite, setShowTeamInvite] = useState(false);
  const [teamInviteUsername, setTeamInviteUsername] = useState("");
  const [teamInviteRole, setTeamInviteRole] = useState<string>("staff");

  const { enabled: beaconEnabled, setEnabled: setBeaconEnabled, mode: beaconMode, setMode: setBeaconMode } = useBeaconStore();

  const { data: venues, isLoading: venuesLoading } = useQuery({
    queryKey: ["/api/venues"],
    queryFn: getVenues,
  });

  const { data: venueRolesData } = useQuery<{ memberships: Array<{ venueId: number; role: string }> }>({
    queryKey: ['/api/user/venue-roles'],
    queryFn: async () => {
      const res = await fetch('/api/user/venue-roles', { credentials: 'include' });
      if (!res.ok) return { memberships: [] };
      return res.json();
    },
    enabled: !!user,
  });

  const { data: managedVenuesData, isLoading: managedVenuesLoading } = useQuery<{ venues: Venue[] }>({
    queryKey: ['/api/user/managed-venues'],
    queryFn: async () => {
      const res = await fetch('/api/user/managed-venues', { credentials: 'include' });
      if (!res.ok) return { venues: [] };
      return res.json();
    },
    enabled: !!user,
  });

  const userVenues = useMemo(() => {
    if (!user) return [];
    const managedVenues = managedVenuesData?.venues || [];
    const allVenuesList = venues || [];
    const memberVenueIds = new Set((venueRolesData?.memberships || []).map(m => m.venueId));

    const fromRoles = allVenuesList.filter((v: any) => v.ownerId === user.id || user.isAdmin || memberVenueIds.has(v.id));
    const combined = new Map<number, any>();
    for (const v of managedVenues) combined.set(v.id, v);
    for (const v of fromRoles) combined.set(v.id, v);
    return Array.from(combined.values());
  }, [venues, user, venueRolesData, managedVenuesData]);

  useEffect(() => {
    if (!selectedVenueId && userVenues.length > 0) {
      const firstVenue = userVenues[0];
      setSelectedVenueId(firstVenue.id);
      localStorage.setItem(STORAGE_KEY, String(firstVenue.id));
    }
    if (selectedVenueId && userVenues.length === 0 && !authLoading && !venuesLoading && !managedVenuesLoading) {
      setShowVenuePicker(true);
    }
  }, [selectedVenueId, userVenues, authLoading, venuesLoading, managedVenuesLoading]);

  useEffect(() => {
    if (selectedVenueId) {
      localStorage.setItem(STORAGE_KEY, String(selectedVenueId));
    }
  }, [selectedVenueId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('gcal') === 'connected') {
      refetchGcalStatus();
      toast({ title: "Google Calendar Connected", description: "Your calendar is now linked." });
      window.history.replaceState({}, '', window.location.pathname);
    } else if (params.get('gcal') === 'error') {
      toast({ title: "Connection Failed", description: "Could not connect to Google Calendar.", variant: "destructive" });
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const venue = useMemo(() => {
    if (!selectedVenueId || !venues) return null;
    return venues.find((v: Venue) => v.id === selectedVenueId) || null;
  }, [selectedVenueId, venues]);

  const hasAccess = useMemo(() => {
    if (!user || !venue) return false;
    if (user.isAdmin) return true;
    return venue.ownerId === user.id;
  }, [user, venue]);

  const { data: tables = [], isLoading: tablesLoading } = useQuery({
    queryKey: ["/api/venue-ops", selectedVenueId, "tables"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${selectedVenueId}/tables`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch tables");
      return res.json() as Promise<VenueTable[]>;
    },
    enabled: !!selectedVenueId && hasAccess,
  });

  const { data: reservations = [], isLoading: reservationsLoading } = useQuery({
    queryKey: ["/api/venue-ops", selectedVenueId, "reservations"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${selectedVenueId}/reservations`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch reservations");
      return res.json() as Promise<VenueOpsReservation[]>;
    },
    enabled: !!selectedVenueId && hasAccess,
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["/api/venue-ops", selectedVenueId, "orders"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${selectedVenueId}/orders`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch orders");
      return res.json() as Promise<VenueOrder[]>;
    },
    enabled: !!selectedVenueId && hasAccess,
  });

  const { data: requests = [], isLoading: requestsLoading } = useQuery({
    queryKey: ["/api/venue-ops", selectedVenueId, "requests"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${selectedVenueId}/requests`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch requests");
      return res.json() as Promise<ServiceRequest[]>;
    },
    enabled: !!selectedVenueId && hasAccess,
  });

  const { data: venueEvents = [], isLoading: eventsLoading } = useQuery({
    queryKey: ["/api/venue-ops", selectedVenueId, "events"],
    queryFn: async () => {
      const res = await fetch(`/api/venues/${selectedVenueId}/events`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json() as Promise<VenueEvent[]>;
    },
    enabled: !!selectedVenueId && hasAccess,
  });

  const { data: gcalStatus, refetch: refetchGcalStatus } = useQuery({
    queryKey: ["/api/auth/google-calendar/status"],
    queryFn: async () => {
      const res = await fetch("/api/auth/google-calendar/status", { credentials: "include" });
      if (!res.ok) return { connected: false, calendarId: null };
      return res.json() as Promise<{ connected: boolean; calendarId: string | null }>;
    },
    enabled: !!user,
  });

  const { data: venueMembers = [], isLoading: membersLoading } = useQuery<VenueMemberWithUser[]>({
    queryKey: ['/api/venues', selectedVenueId, 'members'],
    queryFn: async () => {
      if (!selectedVenueId) return [];
      const res = await fetch(`/api/venues/${selectedVenueId}/members`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch members');
      return res.json();
    },
    enabled: !!selectedVenueId && hasAccess,
  });

  const { data: venueCheckIns = [] } = useQuery({
    queryKey: ["/api/venue-ops", selectedVenueId, "checkins"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${selectedVenueId}/checkins`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch check-ins");
      return res.json() as Promise<CheckIn[]>;
    },
    enabled: !!selectedVenueId && hasAccess,
    refetchInterval: 15000,
  });

  const { data: tableAssignments = [] } = useQuery({
    queryKey: ["/api/venue-ops", selectedVenueId, "table-assignments"],
    queryFn: async () => {
      const res = await fetch(`/api/venue-ops/${selectedVenueId}/table-assignments`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch table assignments");
      return res.json() as Promise<VenueTableAssignment[]>;
    },
    enabled: !!selectedVenueId && hasAccess,
  });

  const { data: venueBulletins = [], isLoading: bulletinsLoading, refetch: refetchBulletins } = useQuery<any[]>({
    queryKey: ['/api/venues', selectedVenueId, 'bulletins'],
    queryFn: async () => {
      const res = await fetch(`/api/venues/${selectedVenueId}/bulletins`, { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return data.bulletins || [];
    },
    enabled: !!selectedVenueId,
  });

  const { data: menuVersions = [], isLoading: menuVersionsLoading, refetch: refetchMenuVersions } = useQuery<any[]>({
    queryKey: ['/api/venues', selectedVenueId, 'menu-versions'],
    queryFn: () => fetch(`/api/venues/${selectedVenueId}/menu-versions`, { credentials: 'include' }).then(r => r.json()),
    enabled: !!selectedVenueId,
  });

  const [activeMenuVersionId, setActiveMenuVersionId] = useState<number | null>(null);
  const [showAddSection, setShowAddSection] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [showAddItem, setShowAddItem] = useState<number | null>(null);
  const [newItem, setNewItem] = useState({ name: '', description: '', priceCents: 0, tags: '' });

  const { data: menuSections = [], refetch: refetchMenuSections } = useQuery<any[]>({
    queryKey: ['/api/menu-versions', activeMenuVersionId, 'sections'],
    queryFn: () => fetch(`/api/menu-versions/${activeMenuVersionId}/sections`).then(r => r.json()),
    enabled: !!activeMenuVersionId,
  });

  const { data: menuItemsByVersion = [], refetch: refetchMenuItems } = useQuery<any[]>({
    queryKey: ['/api/menu-versions', activeMenuVersionId, 'items'],
    queryFn: async () => {
      if (!activeMenuVersionId) return [];
      const sections = await fetch(`/api/menu-versions/${activeMenuVersionId}/sections`).then(r => r.json());
      const allItems: any[] = [];
      for (const section of sections) {
        const items = await fetch(`/api/menu-sections/${section.id}/items`).then(r => r.json());
        allItems.push(...items);
      }
      return allItems;
    },
    enabled: !!activeMenuVersionId,
  });

  const { data: venueToggles, isLoading: togglesLoading } = useQuery<VenueToggles>({
    queryKey: ['/api/venues', selectedVenueId, 'toggles'],
    queryFn: async () => {
      if (!selectedVenueId) return null;
      const res = await fetch(`/api/venues/${selectedVenueId}/settings/toggles`, { credentials: 'include' });
      if (!res.ok) {
        return {
          reservationsEnabled: venue?.reservationsEnabled ?? true,
          seatingEnabled: venue?.tableSeatingEnabled ?? true,
          orderingEnabled: venue?.orderingEnabled ?? true,
          serviceRequestsEnabled: venue?.serviceRequestsEnabled ?? true,
          eventsEnabled: venue?.eventsEnabled ?? true,
          beaconingInVenueEnabled: true,
          modeToggleInVenueEnabled: true,
        };
      }
      return res.json();
    },
    enabled: !!selectedVenueId && hasAccess,
  });

  const userVenueRole = useMemo(() => {
    if (!user || !venue) return null;
    if (user.isAdmin) return 'owner';
    if (venue.ownerId === user.id) return 'owner';
    const member = venueMembers.find(m => m.userId === user.id);
    return member?.role || null;
  }, [user, venue, venueMembers]);

  const canManageTeam = userVenueRole === 'owner' || userVenueRole === 'manager';

  const updateTableMutation = useMutation({
    mutationFn: async ({ tableId, status }: { tableId: number; status: string }) => {
      const res = await apiRequest("PUT", `/api/venue-ops/${selectedVenueId}/tables/${tableId}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "tables"] });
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
      const res = await apiRequest("POST", `/api/venue-ops/${selectedVenueId}/tables`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "tables"] });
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
      await apiRequest("DELETE", `/api/venue-ops/${selectedVenueId}/tables/${tableId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "tables"] });
      toast({ title: "Table Removed", description: "Table has been removed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove table", variant: "destructive" });
    },
  });

  const createReservationMutation = useMutation({
    mutationFn: async (data: typeof newReservation) => {
      const res = await apiRequest("POST", `/api/venue-ops/${selectedVenueId}/reservations`, {
        ...data,
        venueId: selectedVenueId,
        reservationDate: new Date(data.reservationDate).toISOString(),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "reservations"] });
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
      const res = await apiRequest("PUT", `/api/venue-ops/${selectedVenueId}/reservations/${id}`, { status, tableId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "reservations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "tables"] });
      setSelectedReservation(null);
      toast({ title: "Reservation Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update reservation", variant: "destructive" });
    },
  });

  const createOrderMutation = useMutation({
    mutationFn: async (data: typeof newOrder) => {
      const res = await apiRequest("POST", `/api/venue-ops/${selectedVenueId}/orders`, {
        ...data,
        venueId: selectedVenueId,
        items: JSON.stringify([{ name: data.items, quantity: 1, price: 0 }]),
        subtotal: 0,
        tax: 0,
        total: 0,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "orders"] });
      setShowCreateOrder(false);
      setNewOrder({ tableId: null, guestName: "", items: "", notes: "" });
      toast({ title: "Order Created" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create order", variant: "destructive" });
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest("PUT", `/api/venue-ops/${selectedVenueId}/orders/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "orders"] });
      toast({ title: "Order Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update order", variant: "destructive" });
    },
  });

  const updateRequestMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest("PUT", `/api/venue-ops/${selectedVenueId}/requests/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "requests"] });
      toast({ title: "Request Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update request", variant: "destructive" });
    },
  });

  const assignToTableMutation = useMutation({
    mutationFn: async ({ tableId, checkInId, guestName }: { tableId: number; checkInId: number; guestName: string }) => {
      const res = await apiRequest("POST", `/api/venue-ops/${selectedVenueId}/table-assignments`, { tableId, checkInId, guestName });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "table-assignments"] });
      toast({ title: "Guest assigned to table" });
    },
    onError: (err: any) => {
      toast({ title: "Failed to assign", description: err.message, variant: "destructive" });
    },
  });

  const unassignFromTableMutation = useMutation({
    mutationFn: async (assignmentId: number) => {
      await apiRequest("DELETE", `/api/venue-ops/${selectedVenueId}/table-assignments/${assignmentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "table-assignments"] });
      toast({ title: "Guest unassigned from table" });
    },
  });

  const createEventMutation = useMutation({
    mutationFn: async (data: typeof newEvent) => {
      const res = await apiRequest("POST", `/api/venues/${selectedVenueId}/venue-events`, {
        venueId: selectedVenueId,
        title: data.title,
        description: data.description,
        startTime: new Date(data.startTime).toISOString(),
        durationMinutes: data.durationMinutes,
        recurrenceRule: data.isRecurring ? (data.recurrenceRule || "FREQ=WEEKLY") : null,
        coverImageUrl: data.coverImageUrl || null,
        isActive: true,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "events"] });
      setShowCreateEvent(false);
      setNewEvent({ title: "", description: "", startTime: "", durationMinutes: 120, isRecurring: false, recurrenceRule: "", coverImageUrl: "" });
      toast({ title: "Event Created" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create event", variant: "destructive" });
    },
  });

  const syncEventToGcalMutation = useMutation({
    mutationFn: async (event: VenueEvent) => {
      const res = await apiRequest("POST", "/api/auth/google-calendar/sync-event", {
        title: event.title,
        description: event.description,
        startTime: event.startTime,
        durationMinutes: event.durationMinutes,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Event synced to Google Calendar" });
    },
    onError: (err: any) => {
      if (err.message?.includes('expired') || err.message?.includes('not connected')) {
        refetchGcalStatus();
      }
      toast({ title: "Sync failed", description: err.message, variant: "destructive" });
    },
  });

  const syncAllToGcalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/auth/google-calendar/sync-all/${selectedVenueId}`);
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({ title: "Events synced", description: `${data.synced} events synced to Google Calendar` });
    },
    onError: (err: any) => {
      if (err.message?.includes('expired') || err.message?.includes('not connected')) {
        refetchGcalStatus();
      }
      toast({ title: "Sync failed", description: err.message, variant: "destructive" });
    },
  });

  const disconnectGcalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/auth/google-calendar");
      return res.json();
    },
    onSuccess: () => {
      refetchGcalStatus();
      toast({ title: "Google Calendar disconnected" });
    },
  });

  const inviteTeamMemberMutation = useMutation({
    mutationFn: async (data: { emailOrUsername: string; role: string }) => {
      if (!selectedVenueId) return;
      return apiRequest('POST', `/api/venues/${selectedVenueId}/members/invite`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', selectedVenueId, 'members'] });
      toast({ title: "Member Invited", description: "Team member has been added" });
      setShowTeamInvite(false);
      setTeamInviteUsername("");
      setTeamInviteRole("staff");
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to invite member", variant: "destructive" });
    },
  });

  const updateTeamMemberMutation = useMutation({
    mutationFn: async ({ memberId, data }: { memberId: number; data: { role?: string; status?: string } }) => {
      if (!selectedVenueId) return;
      return apiRequest('PATCH', `/api/venues/${selectedVenueId}/members/${memberId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', selectedVenueId, 'members'] });
      toast({ title: "Member Updated", description: "Team member has been updated" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to update member", variant: "destructive" });
    },
  });

  const deleteTeamMemberMutation = useMutation({
    mutationFn: async (memberId: number) => {
      if (!selectedVenueId) return;
      return apiRequest('DELETE', `/api/venues/${selectedVenueId}/members/${memberId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', selectedVenueId, 'members'] });
      toast({ title: "Member Removed", description: "Team member has been removed" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to remove member", variant: "destructive" });
    },
  });

  const createBulletinMutation = useMutation({
    mutationFn: async (data: { title: string; body: string; type: string }) => {
      const res = await fetch(`/api/venues/${selectedVenueId}/bulletins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('Failed to create bulletin');
      return res.json();
    },
    onSuccess: () => {
      refetchBulletins();
      setShowCreateBulletin(false);
      setNewBulletin({ title: '', body: '', type: 'news' });
      toast({ title: 'Bulletin posted', description: 'Your bulletin is now visible to users in your region.' });
    },
  });

  const deleteBulletinMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/bulletins/${id}`, { method: 'DELETE', credentials: 'include' });
      if (!res.ok) throw new Error('Failed to delete bulletin');
      return res.json();
    },
    onSuccess: () => {
      refetchBulletins();
      toast({ title: 'Bulletin deleted' });
    },
  });

  const toggleBulletinMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      const res = await fetch(`/api/bulletins/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) throw new Error('Failed to update bulletin');
      return res.json();
    },
    onSuccess: () => {
      refetchBulletins();
    },
  });

  const createMenuVersionMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/venues/${selectedVenueId}/menu-versions`, { name: 'Main Menu' });
      return res.json();
    },
    onSuccess: () => { refetchMenuVersions(); },
  });

  const publishMenuMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('POST', `/api/menu-versions/${id}/publish`);
      return res.json();
    },
    onSuccess: () => { refetchMenuVersions(); },
  });

  const unpublishMenuMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('POST', `/api/menu-versions/${id}/unpublish`);
      return res.json();
    },
    onSuccess: () => { refetchMenuVersions(); },
  });

  const deleteMenuVersionMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('DELETE', `/api/menu-versions/${id}`);
      return res.json();
    },
    onSuccess: () => { refetchMenuVersions(); setActiveMenuVersionId(null); },
  });

  const addSectionMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', `/api/menu-versions/${activeMenuVersionId}/sections`, { name: newSectionName, sortOrder: menuSections.length });
      return res.json();
    },
    onSuccess: () => { refetchMenuSections(); refetchMenuItems(); setNewSectionName(''); setShowAddSection(false); },
  });

  const deleteSectionMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('DELETE', `/api/menu-sections/${id}`);
      return res.json();
    },
    onSuccess: () => { refetchMenuSections(); refetchMenuItems(); },
  });

  const addItemMutation = useMutation({
    mutationFn: async (sectionId: number) => {
      const tagsArr = newItem.tags ? newItem.tags.split(',').map(t => t.trim()).filter(Boolean) : null;
      const res = await apiRequest('POST', `/api/menu-sections/${sectionId}/items`, {
        name: newItem.name,
        description: newItem.description || null,
        priceCents: Math.round(newItem.priceCents * 100),
        tags: tagsArr,
        sortOrder: 0,
      });
      return res.json();
    },
    onSuccess: () => { refetchMenuItems(); setNewItem({ name: '', description: '', priceCents: 0, tags: '' }); setShowAddItem(null); },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('DELETE', `/api/menu-items/${id}`);
      return res.json();
    },
    onSuccess: () => { refetchMenuItems(); },
  });

  const toggleItemAvailabilityMutation = useMutation({
    mutationFn: async ({ id, isAvailable }: { id: number; isAvailable: boolean }) => {
      const res = await apiRequest('PATCH', `/api/menu-items/${id}`, { isAvailable });
      return res.json();
    },
    onSuccess: () => { refetchMenuItems(); },
  });

  const importMenuMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!activeMenuVersionId) {
        const createRes = await apiRequest('POST', `/api/venues/${selectedVenueId}/menu-versions`, { name: 'Imported Menu' });
        const newVersion = await createRes.json();
        const formData = new FormData();
        formData.append('menuFile', file);
        const res = await fetch(`/api/menu-versions/${newVersion.id}/import`, {
          method: 'POST',
          credentials: 'include',
          body: formData,
        });
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Import failed');
        }
        return res.json();
      }
      const formData = new FormData();
      formData.append('menuFile', file);
      const res = await fetch(`/api/menu-versions/${activeMenuVersionId}/import`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Import failed');
      }
      return res.json();
    },
    onSuccess: (data) => {
      refetchMenuVersions();
      refetchMenuSections();
      refetchMenuItems();
      toast({ title: 'Menu Imported', description: `${data.sectionsCreated} sections and ${data.itemsCreated} items imported.` });
    },
    onError: (err: any) => {
      toast({ title: 'Import Failed', description: err.message, variant: 'destructive' });
    },
  });

  const updateItemMutation = useMutation({
    mutationFn: async (data: { id: number; name: string; description: string | null; priceCents: number; tags: string[] | null }) => {
      const res = await apiRequest('PATCH', `/api/menu-items/${data.id}`, {
        name: data.name,
        description: data.description,
        priceCents: data.priceCents,
        tags: data.tags,
      });
      return res.json();
    },
    onSuccess: () => {
      refetchMenuItems();
      setEditingItem(null);
      toast({ title: 'Item Updated' });
    },
  });

  const updateTogglesMutation = useMutation({
    mutationFn: async (toggles: Partial<VenueToggles>) => {
      if (!selectedVenueId) return;
      return apiRequest('PATCH', `/api/venues/${selectedVenueId}/settings/toggles`, toggles);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', selectedVenueId, 'toggles'] });
      toast({ title: "Settings Updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update settings", variant: "destructive" });
    },
  });

  const venueMediaInputRef = useRef<HTMLInputElement>(null);
  const venueCoverInputRef = useRef<HTMLInputElement>(null);

  const { data: venueMediaData, isLoading: venueMediaLoading } = useQuery<any[]>({
    queryKey: ['/api/venues', selectedVenueId, 'media'],
    queryFn: async () => {
      if (!selectedVenueId) return [];
      const res = await fetch(`/api/venues/${selectedVenueId}/media`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedVenueId,
  });

  const venueMediaList = venueMediaData || [];

  const uploadVenueMediaMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', 'gallery');
      const res = await fetch(`/api/venues/${selectedVenueId}/media`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Upload failed');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', selectedVenueId, 'media'] });
      toast({ title: "Media uploaded successfully" });
    },
    onError: () => {
      toast({ title: "Upload failed", variant: "destructive" });
    },
  });

  const uploadVenueCoverMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('photo', file);
      const res = await fetch(`/api/venues/${venue?.id}/cover-image`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to upload');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venue-ops'] });
      toast({ title: "Cover photo updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update cover photo", variant: "destructive" });
    },
  });

  const deleteVenueMediaMutation = useMutation({
    mutationFn: async (mediaId: number) => {
      const res = await fetch(`/api/venues/${selectedVenueId}/media/${mediaId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Delete failed');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues', selectedVenueId, 'media'] });
      toast({ title: "Media deleted" });
    },
    onError: () => {
      toast({ title: "Delete failed", variant: "destructive" });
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
    if (!venue) return MODULES;
    return MODULES.filter((m) => {
      if (m.adminOnly) return user?.isAdmin || venue.ownerId === user?.id;
      // Show all modules by default - toggles are managed in settings, not upfront filters
      return true;
    });
  }, [venue, user]);

  const availableTables = useMemo(() => {
    return tables.filter((t: VenueTable) => t.status === "available");
  }, [tables]);

  const filteredReservations = useMemo(() => {
    let result = [...reservations];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const weekFromNow = new Date(today);
    weekFromNow.setDate(weekFromNow.getDate() + 7);

    if (reservationFilter === "today") {
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      result = result.filter((r) => {
        const d = new Date(r.reservationDate);
        return d >= today && d < tomorrow;
      });
    } else if (reservationFilter === "week") {
      result = result.filter((r) => {
        const d = new Date(r.reservationDate);
        return d >= today && d < weekFromNow;
      });
    }

    if (reservationStatusFilter !== "all") {
      result = result.filter((r) => r.status === reservationStatusFilter);
    }

    return result.sort((a, b) => new Date(a.reservationDate).getTime() - new Date(b.reservationDate).getTime());
  }, [reservations, reservationFilter, reservationStatusFilter]);

  const stats = useMemo(() => {
    const todayReservations = reservations.filter(r => {
      const d = new Date(r.reservationDate);
      const today = new Date();
      return d.toDateString() === today.toDateString();
    });
    const pendingRequests = requests.filter(r => r.status === "pending" || r.status === "acknowledged");
    const activeOrders = orders.filter(o => o.status !== "served" && o.status !== "paid" && o.status !== "cancelled");
    const occupiedTables = tables.filter(t => t.status === "occupied");

    return {
      todayReservations: todayReservations.length,
      pendingRequests: pendingRequests.length,
      activeOrders: activeOrders.length,
      occupiedTables: occupiedTables.length,
      totalTables: tables.length,
      upcomingEvents: venueEvents.filter(e => new Date(e.startTime) > new Date()).length,
      teamMembers: venueMembers.length,
    };
  }, [reservations, requests, orders, tables, venueEvents, venueMembers]);

  const seatReservation = (reservation: VenueOpsReservation) => {
    if (availableTables.length === 0) {
      toast({ title: "No Available Tables", description: "There are no open tables to seat this party", variant: "destructive" });
      return;
    }
    const table = availableTables[0];
    updateReservationMutation.mutate({ id: reservation.id, status: "seated", tableId: table.id });
    updateTableMutation.mutate({ tableId: table.id, status: "occupied" });
  };

  const handleVenueSelect = (venueId: number) => {
    setSelectedVenueId(venueId);
    localStorage.setItem(STORAGE_KEY, String(venueId));
    setShowVenuePicker(false);
  };

  if (authLoading || venuesLoading || managedVenuesLoading) {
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
        <div className="vv-glass-v3 vv-glass-card p-8 text-center max-w-md" data-testid="venue-ops-auth-required" data-glass="true">
          <ShieldX className="h-16 w-16 mx-auto mb-4 text-rose-400" />
          <h2 className="text-xl font-semibold mb-2" style={{ color: "var(--text-1)" }}>
            Authentication Required
          </h2>
          <p style={{ color: "var(--text-muted)" }}>Please log in to access Venue Ops</p>
          <Button className="mt-4" onClick={() => setLocation("/")}>
            Go to Login
          </Button>
        </div>
      </div>
    );
  }

  if (userVenues.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--app-bg-solid)" }}>
        <div className="vv-glass-v3 vv-glass-card p-8 text-center max-w-md" data-testid="venue-ops-no-venues" data-glass="true">
          <Building2 className="h-16 w-16 mx-auto mb-4" style={{ color: "var(--neon-cyan)" }} />
          <h2 className="text-xl font-semibold mb-2" style={{ color: "var(--text-1)" }}>
            No Venues Found
          </h2>
          <p style={{ color: "var(--text-muted)" }} className="mb-4">
            You don't have any venues to manage. Create a venue to get started with Venue Ops.
          </p>
          <Button onClick={() => setLocation("/venues")}>
            <Plus className="h-4 w-4 mr-2" /> Browse Venues
          </Button>
        </div>
      </div>
    );
  }

  if (selectedVenueId && venue && !hasAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--app-bg-solid)" }}>
        <div className="vv-glass-v3 vv-glass-card p-8 text-center max-w-md" data-testid="venue-ops-access-denied" data-glass="true">
          <ShieldX className="h-16 w-16 mx-auto mb-4 text-rose-400" />
          <h2 className="text-xl font-semibold mb-2" style={{ color: "var(--text-1)" }}>
            Access Denied
          </h2>
          <p style={{ color: "var(--text-muted)" }}>Only venue owners or admins can access Venue Ops</p>
        </div>
      </div>
    );
  }

  const renderOverviewModule = () => (
    <div data-testid="venue-ops-module-overview" className="space-y-6">
      {/* Broadcast / Beacon Panel */}
      <div 
        className="vv-glass-v3 vv-glass-pill p-4"
        data-glass="true"
        data-testid="beacon-panel-mvu"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div 
              className="p-2 rounded-lg"
              style={{ background: beaconEnabled ? "rgba(52, 211, 153, 0.2)" : "rgba(255, 255, 255, 0.05)" }}
            >
              <Radio 
                className={`h-5 w-5 ${beaconEnabled ? "text-green-400" : "text-[var(--text-muted)]"}`}
              />
            </div>
            <div>
              <h3 className="font-semibold" style={{ color: "var(--text-1)" }}>Broadcast</h3>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {beaconEnabled 
                  ? "Broadcasting your presence at this venue"
                  : "Enable to broadcast at this venue"
                }
              </p>
            </div>
          </div>
          <Switch
            checked={beaconEnabled}
            onCheckedChange={setBeaconEnabled}
            aria-label="Toggle beaconing"
            data-testid="beacon-toggle-mvu"
          />
        </div>
        
        <div className="flex flex-wrap gap-2">
          {(["social", "dating", "business", "academic"] as BeaconMode[]).map((mode) => (
            <button
              key={mode}
              data-testid={`beacon-mode-chip-${mode}`}
              onClick={() => setBeaconMode(mode)}
              className={`vv-neon-bubble px-3 py-1.5 text-xs rounded-full border transition-all capitalize ${
                beaconMode === mode
                  ? "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/40 shadow-[0_0_8px_rgba(24,241,255,0.3)]"
                  : "bg-[var(--surface-3)] text-[var(--text-muted)] border-[var(--border-soft)] hover:border-[var(--neon-cyan)]/30 hover:text-[var(--text-1)]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
        
        {!beaconEnabled && (
          <p className="mt-3 text-xs italic" style={{ color: "var(--neon-magenta)" }}>
            Tip: Enable beaconing to let others see you're here
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="vv-glass-v3 vv-glass-card p-4" data-testid="stat-today-reservations" data-glass="true">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg" style={{ background: "rgba(45, 226, 230, 0.15)" }}>
              <Calendar className="h-5 w-5" style={{ color: "var(--neon-cyan)" }} />
            </div>
            <span className="text-sm" style={{ color: "var(--text-muted)" }}>Today's Reservations</span>
          </div>
          <div className="text-3xl font-bold" style={{ color: "var(--text-1)" }}>{stats.todayReservations}</div>
        </div>

        <div className="vv-glass-v3 vv-glass-card p-4" data-testid="stat-active-orders" data-glass="true">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg" style={{ background: "rgba(122, 92, 255, 0.15)" }}>
              <ShoppingCart className="h-5 w-5" style={{ color: "var(--neon-purple)" }} />
            </div>
            <span className="text-sm" style={{ color: "var(--text-muted)" }}>Active Orders</span>
          </div>
          <div className="text-3xl font-bold" style={{ color: "var(--text-1)" }}>{stats.activeOrders}</div>
        </div>

        <div className="vv-glass-v3 vv-glass-card p-4" data-testid="stat-pending-requests" data-glass="true">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg" style={{ background: "rgba(255, 45, 170, 0.15)" }}>
              <Bell className="h-5 w-5" style={{ color: "var(--neon-magenta)" }} />
            </div>
            <span className="text-sm" style={{ color: "var(--text-muted)" }}>Pending Requests</span>
          </div>
          <div className="text-3xl font-bold" style={{ color: "var(--text-1)" }}>{stats.pendingRequests}</div>
        </div>

        <div className="vv-glass-v3 vv-glass-card p-4" data-testid="stat-tables" data-glass="true">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-lg" style={{ background: "rgba(52, 211, 153, 0.15)" }}>
              <LayoutGrid className="h-5 w-5 text-emerald-400" />
            </div>
            <span className="text-sm" style={{ color: "var(--text-muted)" }}>Tables</span>
          </div>
          <div className="text-3xl font-bold" style={{ color: "var(--text-1)" }}>
            {stats.occupiedTables}/{stats.totalTables}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="vv-glass-v3 vv-glass-card p-6" data-glass="true">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2" style={{ color: "var(--text-1)" }}>
            <TrendingUp className="h-5 w-5" style={{ color: "var(--neon-cyan)" }} />
            Quick Stats
          </h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-muted)" }}>Team Members</span>
              <span className="font-medium" style={{ color: "var(--text-1)" }}>{stats.teamMembers}</span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-muted)" }}>Upcoming Events</span>
              <span className="font-medium" style={{ color: "var(--text-1)" }}>{stats.upcomingEvents}</span>
            </div>
            <div className="flex items-center justify-between">
              <span style={{ color: "var(--text-muted)" }}>Available Tables</span>
              <span className="font-medium" style={{ color: "var(--text-1)" }}>{availableTables.length}</span>
            </div>
          </div>
        </div>

        <div className="vv-glass-v3 vv-glass-card p-6" data-glass="true">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2" style={{ color: "var(--text-1)" }}>
            <AlertCircle className="h-5 w-5" style={{ color: "var(--neon-magenta)" }} />
            Attention Needed
          </h3>
          <div className="space-y-3">
            {requests.filter(r => r.status === "pending").slice(0, 3).map((req) => (
              <div key={req.id} className="flex items-center justify-between p-2 rounded-lg" style={{ background: "rgba(255, 255, 255, 0.03)" }}>
                <span className="text-sm capitalize" style={{ color: "var(--text-1)" }}>{req.requestType.replace("_", " ")}</span>
                <Button size="sm" variant="ghost" onClick={() => updateRequestMutation.mutate({ id: req.id, status: "acknowledged" })}>
                  <Check className="h-4 w-4" />
                </Button>
              </div>
            ))}
            {requests.filter(r => r.status === "pending").length === 0 && (
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>No pending requests</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderReservationsModule = () => (
    <div data-testid="venue-ops-module-reservations" className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Reservations</h3>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            {(["today", "week", "all"] as const).map((filter) => (
              <button
                key={filter}
                data-testid={`reservation-filter-${filter}`}
                onClick={() => setReservationFilter(filter)}
                className={`px-3 py-1.5 text-sm rounded-full transition-all ${
                  reservationFilter === filter
                    ? "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-1)]"
                }`}
                style={{ border: reservationFilter === filter ? "1px solid var(--neon-cyan)" : "1px solid var(--border-soft)" }}
              >
                {filter === "today" ? "Today" : filter === "week" ? "This Week" : "All"}
              </button>
            ))}
          </div>
          <Select value={reservationStatusFilter} onValueChange={setReservationStatusFilter}>
            <SelectTrigger className="w-[140px] vv-glass-input" data-testid="reservation-status-filter" data-glass="true">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="seated">Seated</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="no_show">No Show</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={() => setShowCreateReservation(true)} className="vv-btn-outline" data-testid="create-reservation-btn">
            <Plus className="h-4 w-4 mr-2" /> New Reservation
          </Button>
        </div>
      </div>

      <div className="flex gap-6">
        <div className="flex-1 space-y-3">
          {reservationsLoading ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)
          ) : filteredReservations.length === 0 ? (
            <div className="vv-glass-v3 vv-glass-card p-12 text-center" data-glass="true">
              <Calendar className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
              <p style={{ color: "var(--text-muted)" }}>No reservations found</p>
            </div>
          ) : (
            filteredReservations.map((res) => (
              <div
                key={res.id}
                data-testid={`reservation-row-${res.id}`}
                className={`vv-glass-v3 vv-glass-card p-4 cursor-pointer transition-all ${
                  selectedReservation?.id === res.id ? "ring-2 ring-[var(--neon-cyan)]" : ""
                }`}
                onClick={() => setSelectedReservation(res)}
                data-glass="true"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-3">
                    <span className="font-medium" style={{ color: "var(--text-1)" }}>{res.guestName}</span>
                    <Badge className={RESERVATION_STATUS_COLORS[res.status] || ""}>{res.status}</Badge>
                  </div>
                  <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                    {new Date(res.reservationDate).toLocaleDateString()} @ {res.reservationTime}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-sm" style={{ color: "var(--text-muted)" }}>
                  <span className="flex items-center gap-1">
                    <Users className="h-4 w-4" /> {res.partySize} guests
                  </span>
                  {res.guestPhone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-4 w-4" /> {res.guestPhone}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {selectedReservation && (
          <div className="w-80 vv-glass-v3 vv-glass-card p-6 h-fit sticky top-24" data-testid="reservation-detail-panel" data-glass="true">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-semibold" style={{ color: "var(--text-1)" }}>Reservation Details</h4>
              <Button variant="ghost" size="icon" onClick={() => setSelectedReservation(null)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-4">
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Guest</Label>
                <p className="font-medium" style={{ color: "var(--text-1)" }}>{selectedReservation.guestName}</p>
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Date & Time</Label>
                <p style={{ color: "var(--text-1)" }}>
                  {new Date(selectedReservation.reservationDate).toLocaleDateString()} @ {selectedReservation.reservationTime}
                </p>
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Party Size</Label>
                <p style={{ color: "var(--text-1)" }}>{selectedReservation.partySize} guests</p>
              </div>
              {selectedReservation.notes && (
                <div>
                  <Label style={{ color: "var(--text-muted)" }}>Notes</Label>
                  <p className="text-sm" style={{ color: "var(--text-1)" }}>{selectedReservation.notes}</p>
                </div>
              )}
              <div className="pt-4 space-y-2">
                {selectedReservation.status === "pending" && (
                  <Button
                    className="w-full"
                    onClick={() => updateReservationMutation.mutate({ id: selectedReservation.id, status: "confirmed" })}
                    data-testid="confirm-reservation-btn"
                  >
                    <Check className="h-4 w-4 mr-2" /> Confirm
                  </Button>
                )}
                {(selectedReservation.status === "pending" || selectedReservation.status === "confirmed") && (
                  <Button
                    className="w-full"
                    variant="outline"
                    onClick={() => seatReservation(selectedReservation)}
                    disabled={availableTables.length === 0}
                    data-testid="seat-reservation-btn"
                  >
                    <LayoutGrid className="h-4 w-4 mr-2" /> Seat Guest
                  </Button>
                )}
                {selectedReservation.status === "seated" && (
                  <Button
                    className="w-full"
                    onClick={() => updateReservationMutation.mutate({ id: selectedReservation.id, status: "completed" })}
                    data-testid="complete-reservation-btn"
                  >
                    <Check className="h-4 w-4 mr-2" /> Complete
                  </Button>
                )}
                {selectedReservation.status !== "cancelled" && selectedReservation.status !== "completed" && (
                  <>
                    <Button
                      className="w-full"
                      variant="outline"
                      onClick={() => updateReservationMutation.mutate({ id: selectedReservation.id, status: "no_show" })}
                      data-testid="noshow-reservation-btn"
                    >
                      No Show
                    </Button>
                    <Button
                      className="w-full text-rose-400"
                      variant="ghost"
                      onClick={() => updateReservationMutation.mutate({ id: selectedReservation.id, status: "cancelled" })}
                      data-testid="cancel-reservation-btn"
                    >
                      Cancel
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <Dialog open={showCreateReservation} onOpenChange={setShowCreateReservation}>
        <DialogContent className="vv-glass-v3 vv-glass-card border-0" style={{ background: "var(--surface-1)" }} data-glass="true">
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>New Reservation</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Guest Name *</Label>
              <Input
                data-testid="reservation-guest-name"
                value={newReservation.guestName}
                onChange={(e) => setNewReservation({ ...newReservation, guestName: e.target.value })}
                placeholder="Guest name"
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Phone</Label>
              <Input
                data-testid="reservation-guest-phone"
                value={newReservation.guestPhone}
                onChange={(e) => setNewReservation({ ...newReservation, guestPhone: e.target.value })}
                placeholder="Phone number"
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Date *</Label>
                <Input
                  data-testid="reservation-date"
                  type="date"
                  value={newReservation.reservationDate}
                  onChange={(e) => setNewReservation({ ...newReservation, reservationDate: e.target.value })}
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Time *</Label>
                <Input
                  data-testid="reservation-time"
                  type="time"
                  value={newReservation.reservationTime}
                  onChange={(e) => setNewReservation({ ...newReservation, reservationTime: e.target.value })}
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Party Size</Label>
              <Input
                data-testid="reservation-party-size"
                type="number"
                min="1"
                value={newReservation.partySize}
                onChange={(e) => setNewReservation({ ...newReservation, partySize: parseInt(e.target.value) || 1 })}
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Notes</Label>
              <Textarea
                data-testid="reservation-notes"
                value={newReservation.notes}
                onChange={(e) => setNewReservation({ ...newReservation, notes: e.target.value })}
                placeholder="Any special requests..."
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <Button
              data-testid="submit-reservation-btn"
              onClick={() => createReservationMutation.mutate(newReservation)}
              disabled={!newReservation.guestName || !newReservation.reservationDate || !newReservation.reservationTime || createReservationMutation.isPending}
              className="w-full"
            >
              {createReservationMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
              Create Reservation
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderSeatingModule = () => (
    <div data-testid="venue-ops-module-seating" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Tables</h3>
        <Button onClick={() => setShowAddTable(true)} className="vv-btn-outline" data-testid="add-table-btn">
          <Plus className="h-4 w-4 mr-2" /> Add Table
        </Button>
      </div>

      {tablesLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
      ) : tables.length === 0 ? (
        <div className="vv-glass-v3 vv-glass-card p-12 text-center" data-glass="true">
          <LayoutGrid className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No tables configured</p>
          <Button onClick={() => setShowAddTable(true)} className="mt-4">
            <Plus className="h-4 w-4 mr-2" /> Add First Table
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {tables.map((table: VenueTable) => (
            <div
              key={table.id}
              data-testid={`table-card-${table.id}`}
              className={`vv-glass-v3 vv-glass-card p-4 cursor-pointer transition-all hover:scale-105 ${
                TABLE_STATUS_COLORS[table.status] || ""
              }`}
              data-glass="true"
              onClick={() => {
                setSelectedTable(table);
                setShowTableDetail(true);
              }}
            >
              <div className="text-center">
                <div className="text-2xl font-bold mb-1" style={{ color: "var(--text-1)" }}>{table.tableNumber}</div>
                <div className="text-sm mb-2" style={{ color: "var(--text-muted)" }}>{table.capacity} seats</div>
                <Badge className={TABLE_STATUS_COLORS[table.status] || ""}>{table.status}</Badge>
                {(() => {
                  const assignCount = tableAssignments.filter((a: VenueTableAssignment) => a.tableId === table.id).length;
                  return assignCount > 0 ? (
                    <div className="mt-2 text-xs flex items-center justify-center gap-1" style={{ color: "var(--accent-1)" }}>
                      <UserCheck className="h-3 w-3" /> {assignCount} guest{assignCount !== 1 ? 's' : ''}
                    </div>
                  ) : null;
                })()}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showTableDetail} onOpenChange={setShowTableDetail}>
        <DialogContent className="vv-glass-v3 vv-glass-card border-0" style={{ background: "var(--surface-1)" }} data-glass="true">
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Table {selectedTable?.tableNumber}</DialogTitle>
          </DialogHeader>
          {selectedTable && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--text-muted)" }}>Capacity</span>
                <span style={{ color: "var(--text-1)" }}>{selectedTable.capacity} seats</span>
              </div>
              <div className="flex items-center justify-between">
                <span style={{ color: "var(--text-muted)" }}>Status</span>
                <Badge className={TABLE_STATUS_COLORS[selectedTable.status] || ""}>{selectedTable.status}</Badge>
              </div>
              <div className="pt-4 space-y-2">
                <Label style={{ color: "var(--text-muted)" }}>Change Status</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    onClick={() => updateTableMutation.mutate({ tableId: selectedTable.id, status: "available" })}
                    disabled={selectedTable.status === "available"}
                    data-testid="table-status-available"
                  >
                    Available
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => updateTableMutation.mutate({ tableId: selectedTable.id, status: "occupied" })}
                    disabled={selectedTable.status === "occupied"}
                    data-testid="table-status-occupied"
                  >
                    Occupied
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => updateTableMutation.mutate({ tableId: selectedTable.id, status: "dirty" })}
                    disabled={selectedTable.status === "dirty"}
                    data-testid="table-status-dirty"
                  >
                    Dirty
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => updateTableMutation.mutate({ tableId: selectedTable.id, status: "out_of_service" })}
                    disabled={selectedTable.status === "out_of_service"}
                    data-testid="table-status-out-of-service"
                  >
                    Out of Service
                  </Button>
                </div>
              </div>
              {reservations.filter(r => r.status === "confirmed").length > 0 && selectedTable.status === "available" && (
                <div className="pt-4">
                  <Label style={{ color: "var(--text-muted)" }}>Assign Reservation</Label>
                  <Select
                    onValueChange={(value) => {
                      const resId = parseInt(value);
                      updateReservationMutation.mutate({ id: resId, status: "seated", tableId: selectedTable.id });
                      updateTableMutation.mutate({ tableId: selectedTable.id, status: "occupied" });
                    }}
                  >
                    <SelectTrigger className="mt-2 vv-glass-input" data-testid="assign-reservation-select" data-glass="true">
                      <SelectValue placeholder="Select reservation" />
                    </SelectTrigger>
                    <SelectContent>
                      {reservations.filter(r => r.status === "confirmed").map((res) => (
                        <SelectItem key={res.id} value={String(res.id)}>
                          {res.guestName} ({res.partySize} guests)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Assigned Guests Section */}
              <div className="pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Label style={{ color: "var(--text-muted)" }}>Assigned Guests</Label>
                </div>
                {(() => {
                  const tableAssigns = tableAssignments.filter((a: VenueTableAssignment) => a.tableId === selectedTable.id);
                  if (tableAssigns.length === 0) {
                    return <p className="text-sm" style={{ color: "var(--text-muted)" }}>No guests assigned to this table</p>;
                  }
                  return (
                    <div className="space-y-2">
                      {tableAssigns.map((a: VenueTableAssignment) => (
                        <div key={a.id} className="flex items-center justify-between p-2 rounded-lg" style={{ background: "rgba(255,255,255,0.03)" }}>
                          <div className="flex items-center gap-2">
                            <UserCheck className="h-4 w-4" style={{ color: "var(--accent-1)" }} />
                            <span className="text-sm" style={{ color: "var(--text-1)" }}>{a.guestName}</span>
                          </div>
                          <Button size="sm" variant="ghost" onClick={() => unassignFromTableMutation.mutate(a.id)} data-testid={`unassign-${a.id}`}>
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {(() => {
                  const assignedCheckInIds = new Set(tableAssignments.filter((a: VenueTableAssignment) => a.status === 'active').map((a: VenueTableAssignment) => a.checkInId));
                  const unassignedCheckIns = venueCheckIns.filter((c: CheckIn) => !assignedCheckInIds.has(c.id));
                  if (unassignedCheckIns.length === 0) return null;
                  return (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="w-full mt-2" data-testid="assign-checkin-btn">
                          <Plus className="h-4 w-4 mr-2" /> Assign Guest
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="w-64 max-h-60 overflow-y-auto">
                        {unassignedCheckIns.map((c: CheckIn) => (
                          <DropdownMenuItem
                            key={c.id}
                            onClick={() => {
                              if (selectedTable) {
                                assignToTableMutation.mutate({ tableId: selectedTable.id, checkInId: c.id, guestName: c.displayName || `Guest #${c.id}` });
                              }
                            }}
                            data-testid={`assign-guest-${c.id}`}
                          >
                            <UserPlus className="h-4 w-4 mr-2" />
                            <span>{c.displayName || `Guest #${c.id}`}</span>
                            {c.tag && <span className="ml-auto text-xs opacity-60">({c.tag})</span>}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  );
                })()}
              </div>

              <Button
                variant="destructive"
                className="w-full mt-4"
                onClick={() => {
                  deleteTableMutation.mutate(selectedTable.id);
                  setShowTableDetail(false);
                }}
                data-testid="delete-table-btn"
              >
                <Trash2 className="h-4 w-4 mr-2" /> Remove Table
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showAddTable} onOpenChange={setShowAddTable}>
        <DialogContent className="vv-glass-v3 vv-glass-card border-0" style={{ background: "var(--surface-1)" }} data-glass="true">
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Add Table</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Table Number/Name</Label>
              <Input
                data-testid="new-table-number"
                value={newTable.tableNumber}
                onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })}
                placeholder="e.g., T1, Bar-1, Patio-3"
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Capacity</Label>
              <Input
                data-testid="new-table-capacity"
                type="number"
                min="1"
                value={newTable.capacity}
                onChange={(e) => setNewTable({ ...newTable, capacity: parseInt(e.target.value) || 1 })}
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <Button
              data-testid="submit-table-btn"
              onClick={() => createTableMutation.mutate(newTable)}
              disabled={!newTable.tableNumber || createTableMutation.isPending}
              className="w-full"
            >
              {createTableMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
              Add Table
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderOrdersModule = () => {
    const ordersByStatus = {
      pending: orders.filter((o: VenueOrder) => o.status === "pending"),
      accepted: orders.filter((o: VenueOrder) => o.status === "accepted"),
      preparing: orders.filter((o: VenueOrder) => o.status === "preparing"),
      ready: orders.filter((o: VenueOrder) => o.status === "ready"),
    };

    return (
      <div data-testid="venue-ops-module-orders" className="space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Order Queue</h3>
          <div className="flex items-center gap-2">
            <input
              ref={menuFileInputRef}
              type="file"
              accept=".pdf,.txt,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) importMenuMutation.mutate(file);
                e.target.value = '';
              }}
            />
            <Button
              variant="outline"
              onClick={() => menuFileInputRef.current?.click()}
              disabled={importMenuMutation.isPending}
              data-testid="import-menu-btn"
            >
              {importMenuMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
              Import Menu
            </Button>
            <Button onClick={() => setShowCreateOrder(true)} className="vv-btn-outline" data-testid="create-order-btn">
              <Plus className="h-4 w-4 mr-2" /> New Order
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {(["pending", "accepted", "preparing", "ready"] as const).map((status) => (
            <div key={status} className="vv-glass-v3 vv-glass-card p-4" data-testid={`order-column-${status}`} data-glass="true">
              <h4 className="font-medium mb-4 flex items-center justify-between" style={{ color: "var(--text-1)" }}>
                <span className="capitalize">{status}</span>
                <Badge className={ORDER_STATUS_COLORS[status]}>{ordersByStatus[status].length}</Badge>
              </h4>
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {ordersByStatus[status].length === 0 ? (
                  <p className="text-sm text-center py-4" style={{ color: "var(--text-muted)" }}>No orders</p>
                ) : (
                  ordersByStatus[status].map((order: VenueOrder) => {
                    let items: { name: string; quantity: number }[] = [];
                    try { items = JSON.parse(order.items); } catch {}
                    return (
                      <div key={order.id} className="p-3 rounded-lg" style={{ background: "rgba(255, 255, 255, 0.03)" }} data-testid={`order-card-${order.id}`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium" style={{ color: "var(--text-1)" }}>#{order.id}</span>
                          <div className="flex items-center gap-2">
                            {order.guestName && (
                              <span className="text-xs" style={{ color: "var(--accent-1)" }}>
                                {order.guestName}
                              </span>
                            )}
                            {order.tableId && (
                              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                                Table {tables.find((t: VenueTable) => t.id === order.tableId)?.tableNumber || order.tableId}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-sm mb-3" style={{ color: "var(--text-muted)" }}>
                          {items.map((item, i) => (
                            <span key={i}>{item.quantity}x {item.name}{i < items.length - 1 ? ", " : ""}</span>
                          ))}
                        </div>
                        {status === "pending" && (
                          <Button size="sm" className="w-full" onClick={() => updateOrderMutation.mutate({ id: order.id, status: "accepted" })} data-testid={`accept-order-${order.id}`}>
                            Accept
                          </Button>
                        )}
                        {status === "accepted" && (
                          <Button size="sm" className="w-full" onClick={() => updateOrderMutation.mutate({ id: order.id, status: "preparing" })} data-testid={`prepare-order-${order.id}`}>
                            Start Preparing
                          </Button>
                        )}
                        {status === "preparing" && (
                          <Button size="sm" className="w-full" onClick={() => updateOrderMutation.mutate({ id: order.id, status: "ready" })} data-testid={`ready-order-${order.id}`}>
                            Mark Ready
                          </Button>
                        )}
                        {status === "ready" && (
                          <Button size="sm" className="w-full" onClick={() => updateOrderMutation.mutate({ id: order.id, status: "served" })} data-testid={`serve-order-${order.id}`}>
                            <Check className="h-4 w-4 mr-1" /> Served
                          </Button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>

        <Dialog open={showCreateOrder} onOpenChange={setShowCreateOrder}>
          <DialogContent className="vv-glass-v3 vv-glass-card border-0" style={{ background: "var(--surface-1)" }} data-glass="true">
            <DialogHeader>
              <DialogTitle style={{ color: "var(--text-1)" }}>Create Order</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Table (Optional)</Label>
                <Select value={newOrder.tableId?.toString() || ""} onValueChange={(v) => setNewOrder({ ...newOrder, tableId: v ? parseInt(v) : null })}>
                  <SelectTrigger className="mt-1 vv-glass-input" data-testid="order-table-select" data-glass="true">
                    <SelectValue placeholder="Select table" />
                  </SelectTrigger>
                  <SelectContent>
                    {tables.filter((t: VenueTable) => t.status === "occupied").map((table: VenueTable) => (
                      <SelectItem key={table.id} value={String(table.id)}>{table.tableNumber}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Guest Name (Optional)</Label>
                <Input
                  data-testid="order-guest-name"
                  value={newOrder.guestName}
                  onChange={(e) => setNewOrder({ ...newOrder, guestName: e.target.value })}
                  placeholder="Guest name"
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Items</Label>
                <Input
                  data-testid="order-items"
                  value={newOrder.items}
                  onChange={(e) => setNewOrder({ ...newOrder, items: e.target.value })}
                  placeholder="e.g., 2x Burger, 1x Fries"
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Notes</Label>
                <Textarea
                  data-testid="order-notes"
                  value={newOrder.notes}
                  onChange={(e) => setNewOrder({ ...newOrder, notes: e.target.value })}
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
              <Button
                data-testid="submit-order-btn"
                onClick={() => createOrderMutation.mutate(newOrder)}
                disabled={!newOrder.items || createOrderMutation.isPending}
                className="w-full"
              >
                {createOrderMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                Create Order
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  };

  const renderRequestsModule = () => (
    <div data-testid="venue-ops-module-requests" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Service Requests</h3>
        <Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/venue-ops", selectedVenueId, "requests"] })} data-testid="refresh-requests-btn">
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      {requestsLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : requests.length === 0 ? (
        <div className="vv-glass-v3 vv-glass-card p-12 text-center" data-glass="true">
          <Bell className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No service requests</p>
        </div>
      ) : (
        <div className="space-y-3">
          {requests.map((req: ServiceRequest) => (
            <div key={req.id} className="vv-glass-v3 vv-glass-card p-4" data-testid={`request-row-${req.id}`} data-glass="true">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-3 h-3 rounded-full ${
                      req.status === "pending" ? "bg-amber-400 animate-pulse" :
                      req.status === "acknowledged" ? "bg-sky-400" :
                      req.status === "in_progress" ? "bg-violet-400" :
                      "bg-emerald-400"
                    }`}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium capitalize" style={{ color: "var(--text-1)" }}>
                        {req.requestType.replace("_", " ")}
                      </span>
                      <Badge className={REQUEST_STATUS_COLORS[req.status] || ""}>{req.status.replace("_", " ")}</Badge>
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
                      onClick={() => updateRequestMutation.mutate({ id: req.id, status: "acknowledged" })}
                      data-testid={`ack-request-${req.id}`}
                    >
                      <Check className="h-4 w-4 mr-1" /> ACK
                    </Button>
                  )}
                  {(req.status === "acknowledged" || req.status === "in_progress") && (
                    <Button
                      size="sm"
                      onClick={() => updateRequestMutation.mutate({ id: req.id, status: "completed" })}
                      data-testid={`resolve-request-${req.id}`}
                    >
                      <Check className="h-4 w-4 mr-1" /> Resolve
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderEventsModule = () => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDow = firstDay.getDay();
    const daysInMonth = lastDay.getDate();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const getEventOccurrences = (event: VenueEvent, monthStart: Date, monthEnd: Date): Date[] => {
      const dates: Date[] = [];
      const start = new Date(event.startTime);
      if (!event.recurrenceRule) {
        if (start >= monthStart && start <= monthEnd) dates.push(start);
        return dates;
      }
      const rule = event.recurrenceRule.toUpperCase();
      let intervalDays = 7;
      if (rule.includes('FREQ=DAILY')) intervalDays = 1;
      else if (rule.includes('FREQ=WEEKLY')) intervalDays = 7;
      else if (rule.includes('FREQ=BIWEEKLY') || rule.includes('INTERVAL=2')) intervalDays = 14;
      else if (rule.includes('FREQ=MONTHLY')) {
        let current = new Date(start);
        while (current <= monthEnd) {
          if (current >= monthStart) dates.push(new Date(current));
          current = new Date(current.getFullYear(), current.getMonth() + 1, current.getDate(), current.getHours(), current.getMinutes());
        }
        return dates;
      }
      let current = new Date(start);
      if (current > monthEnd) return dates;
      while (current < monthStart) {
        current = new Date(current.getTime() + intervalDays * 86400000);
      }
      while (current <= monthEnd) {
        dates.push(new Date(current));
        current = new Date(current.getTime() + intervalDays * 86400000);
      }
      return dates;
    };

    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0, 23, 59, 59);
    const eventsByDate = new Map<string, VenueEvent[]>();
    venueEvents.forEach((event: VenueEvent) => {
      const occurrences = getEventOccurrences(event, monthStart, monthEnd);
      occurrences.forEach((d) => {
        const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
        if (!eventsByDate.has(key)) eventsByDate.set(key, []);
        eventsByDate.get(key)!.push(event);
      });
    });

    const filteredEvents = selectedCalendarDate
      ? venueEvents.filter((e: VenueEvent) => {
          const occurrences = getEventOccurrences(e, 
            new Date(selectedCalendarDate.getFullYear(), selectedCalendarDate.getMonth(), selectedCalendarDate.getDate()),
            new Date(selectedCalendarDate.getFullYear(), selectedCalendarDate.getMonth(), selectedCalendarDate.getDate(), 23, 59, 59)
          );
          return occurrences.length > 0;
        })
      : venueEvents;

    const buildGoogleCalendarUrl = (event: VenueEvent) => {
      const start = new Date(event.startTime);
      const end = new Date(start.getTime() + (event.durationMinutes || 120) * 60000);
      const pad = (n: number) => String(n).padStart(2, '0');
      const fmt = (d: Date) => `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
      const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: event.title,
        dates: `${fmt(start)}/${fmt(end)}`,
        details: event.description || '',
      });
      return `https://calendar.google.com/calendar/render?${params.toString()}`;
    };

    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    return (
    <div data-testid="venue-ops-module-events" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Events</h3>
        <div className="flex items-center gap-2">
          {gcalStatus?.connected ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => syncAllToGcalMutation.mutate()}
                disabled={syncAllToGcalMutation.isPending || venueEvents.length === 0}
                data-testid="sync-all-gcal-btn"
              >
                {syncAllToGcalMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                Sync All
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="text-green-400 border-green-400/30" data-testid="gcal-connected-btn">
                    <Check className="h-4 w-4 mr-2" /> Calendar Connected
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem className="text-rose-400" onClick={() => disconnectGcalMutation.mutate()}>
                    <X className="h-4 w-4 mr-2" /> Disconnect Google Calendar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                const res = await fetch("/api/auth/google-calendar", { credentials: "include" });
                const data = await res.json();
                if (data.authUrl) window.location.href = data.authUrl;
              }}
              data-testid="connect-gcal-btn"
            >
              <Calendar className="h-4 w-4 mr-2" /> Connect Google Calendar
            </Button>
          )}
          <Button onClick={() => setShowCreateEvent(true)} className="vv-btn-outline" data-testid="create-event-btn">
            <Plus className="h-4 w-4 mr-2" /> Add Event
          </Button>
        </div>
      </div>

      {/* Monthly Calendar */}
      <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" size="icon" onClick={() => { setCalendarMonth(new Date(year, month - 1, 1)); setSelectedCalendarDate(null); }} data-testid="cal-prev-month">
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <h4 className="text-base font-semibold" style={{ color: "var(--text-1)" }} data-testid="cal-month-label">
            {monthNames[month]} {year}
          </h4>
          <Button variant="ghost" size="icon" onClick={() => { setCalendarMonth(new Date(year, month + 1, 1)); setSelectedCalendarDate(null); }} data-testid="cal-next-month">
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        <div className="grid grid-cols-7 gap-1 mb-1">
          {dayNames.map((d) => (
            <div key={d} className="text-center text-xs font-medium py-1" style={{ color: "var(--text-muted)" }}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: startDow }).map((_, i) => (
            <div key={`empty-${i}`} className="h-10" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateKey = `${year}-${month}-${day}`;
            const hasEvents = eventsByDate.has(dateKey);
            const eventsOnDay = eventsByDate.get(dateKey) || [];
            const isToday = today.getFullYear() === year && today.getMonth() === month && today.getDate() === day;
            const isSelected = selectedCalendarDate &&
              selectedCalendarDate.getFullYear() === year &&
              selectedCalendarDate.getMonth() === month &&
              selectedCalendarDate.getDate() === day;

            return (
              <button
                key={day}
                onClick={() => {
                  const clickedDate = new Date(year, month, day);
                  if (isSelected) {
                    setSelectedCalendarDate(null);
                  } else {
                    setSelectedCalendarDate(clickedDate);
                  }
                }}
                className={`h-10 rounded-lg flex flex-col items-center justify-center relative transition-all text-sm ${
                  isSelected
                    ? 'ring-2 ring-[var(--neon-cyan)] bg-[var(--neon-cyan)]/20'
                    : isToday
                    ? 'bg-white/10 font-bold'
                    : 'hover:bg-white/5'
                }`}
                style={{ color: isSelected ? "var(--neon-cyan)" : "var(--text-1)" }}
                data-testid={`cal-day-${day}`}
              >
                {day}
                {hasEvents && (
                  <div className="flex gap-0.5 mt-0.5">
                    {eventsOnDay.slice(0, 3).map((_, idx) => (
                      <div key={idx} className="w-1 h-1 rounded-full" style={{ background: "var(--neon-cyan)" }} />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {selectedCalendarDate && (
          <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between">
            <span className="text-sm" style={{ color: "var(--text-muted)" }}>
              Showing events for {selectedCalendarDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </span>
            <Button variant="ghost" size="sm" onClick={() => setSelectedCalendarDate(null)} className="text-xs">
              Show All
            </Button>
          </div>
        )}
      </div>

      {/* Event Cards */}
      {eventsLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="vv-glass-v3 vv-glass-card p-12 text-center" data-glass="true">
          <CalendarDays className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>
            {selectedCalendarDate ? 'No events on this date' : 'No events scheduled'}
          </p>
          <Button onClick={() => setShowCreateEvent(true)} className="mt-4">
            <Plus className="h-4 w-4 mr-2" /> Create First Event
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEvents.map((event: VenueEvent) => (
            <div key={event.id} className="vv-glass-v3 vv-glass-card p-4" data-testid={`event-card-${event.id}`} data-glass="true">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-4">
                  {event.coverImageUrl ? (
                    <img src={event.coverImageUrl} alt="" className="w-16 h-16 rounded-lg object-cover" />
                  ) : (
                    <div className="w-16 h-16 rounded-lg flex items-center justify-center" style={{ background: "var(--surface-1)" }}>
                      <CalendarDays className="h-6 w-6" style={{ color: "var(--neon-cyan)" }} />
                    </div>
                  )}
                  <div>
                    <h4 className="font-medium" style={{ color: "var(--text-1)" }}>{event.title}</h4>
                    <p className="text-sm" style={{ color: "var(--text-muted)" }}>{event.description}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <Clock className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
                      <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                        {new Date(event.startTime).toLocaleString()}
                      </span>
                      {event.recurrenceRule && (
                        <Badge className="bg-[var(--neon-purple)]/20 text-[var(--neon-purple)]">
                          <Repeat className="h-3 w-3 mr-1" /> Recurring
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" data-testid={`event-actions-${event.id}`}>
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {gcalStatus?.connected ? (
                      <DropdownMenuItem 
                        onClick={() => syncEventToGcalMutation.mutate(event)}
                        disabled={syncEventToGcalMutation.isPending}
                        data-testid={`gcal-sync-${event.id}`}
                      >
                        <Calendar className="h-4 w-4 mr-2" /> Sync to Google Calendar
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem asChild>
                        <a href={buildGoogleCalendarUrl(event)} target="_blank" rel="noopener noreferrer" className="flex items-center" data-testid={`gcal-link-${event.id}`}>
                          <Calendar className="h-4 w-4 mr-2" /> Add to Google Calendar
                        </a>
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem><Edit3 className="h-4 w-4 mr-2" /> Edit</DropdownMenuItem>
                    <DropdownMenuItem className="text-rose-400"><Trash2 className="h-4 w-4 mr-2" /> Delete</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showCreateEvent} onOpenChange={setShowCreateEvent}>
        <DialogContent className="vv-glass-v3 vv-glass-card border-0" style={{ background: "var(--surface-1)" }} data-glass="true">
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Add Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Title *</Label>
              <Input
                data-testid="event-title"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                placeholder="Event title"
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Description</Label>
              <Textarea
                data-testid="event-description"
                value={newEvent.description}
                onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                placeholder="Event description"
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Start Date & Time *</Label>
              <Input
                data-testid="event-start-time"
                type="datetime-local"
                value={newEvent.startTime}
                onChange={(e) => setNewEvent({ ...newEvent, startTime: e.target.value })}
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Duration (minutes)</Label>
              <Input
                data-testid="event-duration"
                type="number"
                value={newEvent.durationMinutes}
                onChange={(e) => setNewEvent({ ...newEvent, durationMinutes: parseInt(e.target.value) || 60 })}
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div className="flex items-center justify-between">
              <Label style={{ color: "var(--text-muted)" }}>Weekly Recurring</Label>
              <Switch
                data-testid="event-recurring-toggle"
                checked={newEvent.isRecurring}
                onCheckedChange={(checked) => setNewEvent({ ...newEvent, isRecurring: checked })}
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Cover Image URL</Label>
              <Input
                data-testid="event-cover-image"
                value={newEvent.coverImageUrl}
                onChange={(e) => setNewEvent({ ...newEvent, coverImageUrl: e.target.value })}
                placeholder="https://..."
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <Button
              data-testid="submit-event-btn"
              onClick={() => createEventMutation.mutate(newEvent)}
              disabled={!newEvent.title || !newEvent.startTime || createEventMutation.isPending}
              className="w-full"
            >
              {createEventMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
              Create Event
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    );
  };

  const renderTeamModule = () => (
    <div data-testid="venue-ops-module-team" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Team Members</h3>
        {canManageTeam && (
          <Button onClick={() => setShowTeamInvite(true)} className="vv-btn-outline" data-testid="invite-team-btn">
            <UserPlus className="h-4 w-4 mr-2" /> Invite Member
          </Button>
        )}
      </div>

      {membersLoading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
        </div>
      ) : venueMembers.length === 0 ? (
        <div className="vv-glass-v3 vv-glass-card p-12 text-center" data-glass="true">
          <Users className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No team members yet</p>
          {canManageTeam && (
            <Button onClick={() => setShowTeamInvite(true)} className="mt-4">
              <UserPlus className="h-4 w-4 mr-2" /> Invite First Member
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {venueMembers.map((member) => (
            <div key={member.id} className="vv-glass-v3 vv-glass-card p-4" data-testid={`team-member-${member.id}`} data-glass="true">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={member.user?.profilePictureUrl || undefined} />
                    <AvatarFallback style={{ background: "var(--border-soft)", color: "var(--text-1)" }}>
                      {member.user?.displayName?.[0] || member.user?.username?.[0] || '?'}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium" style={{ color: "var(--text-1)" }}>
                      {member.user?.displayName || member.user?.username || 'Unknown'}
                    </div>
                    <div className="text-sm" style={{ color: "var(--text-muted)" }}>@{member.user?.username}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge className={getTeamRoleBadgeColor(member.role)}>{member.role}</Badge>
                  <Badge className={getTeamStatusBadgeColor(member.status)}>{member.status}</Badge>
                  {canManageTeam && userVenueRole === 'owner' && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" data-testid={`team-member-actions-${member.id}`}>
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="vv-glass-v3 vv-glass-card border-0" style={{ background: "var(--surface-1)" }} data-glass="true">
                        <DropdownMenuItem onClick={() => updateTeamMemberMutation.mutate({ memberId: member.id, data: { role: 'owner' } })} disabled={member.role === 'owner'}>
                          <Shield className="h-4 w-4 mr-2" /> Make Owner
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => updateTeamMemberMutation.mutate({ memberId: member.id, data: { role: 'manager' } })} disabled={member.role === 'manager'}>
                          <Edit3 className="h-4 w-4 mr-2" /> Make Manager
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => updateTeamMemberMutation.mutate({ memberId: member.id, data: { role: 'staff' } })} disabled={member.role === 'staff'}>
                          <Users className="h-4 w-4 mr-2" /> Make Staff
                        </DropdownMenuItem>
                        <DropdownMenuSeparator style={{ background: "var(--border-soft)" }} />
                        {member.status === 'active' ? (
                          <DropdownMenuItem className="text-yellow-400" onClick={() => updateTeamMemberMutation.mutate({ memberId: member.id, data: { status: 'disabled' } })}>
                            <AlertCircle className="h-4 w-4 mr-2" /> Disable
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem className="text-green-400" onClick={() => updateTeamMemberMutation.mutate({ memberId: member.id, data: { status: 'active' } })}>
                            <Check className="h-4 w-4 mr-2" /> Enable
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator style={{ background: "var(--border-soft)" }} />
                        <DropdownMenuItem className="text-rose-400" onClick={() => deleteTeamMemberMutation.mutate(member.id)}>
                          <Trash2 className="h-4 w-4 mr-2" /> Remove
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={showTeamInvite} onOpenChange={setShowTeamInvite}>
        <DialogContent className="vv-glass-v3 vv-glass-card border-0" style={{ background: "var(--surface-1)" }} data-glass="true">
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-1)" }}>Invite Team Member</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Username</Label>
              <Input
                data-testid="invite-username"
                value={teamInviteUsername}
                onChange={(e) => setTeamInviteUsername(e.target.value)}
                placeholder="Enter username..."
                className="mt-1 vv-glass-input"
                data-glass="true"
              />
            </div>
            <div>
              <Label style={{ color: "var(--text-muted)" }}>Role</Label>
              <Select value={teamInviteRole} onValueChange={setTeamInviteRole}>
                <SelectTrigger className="mt-1 vv-glass-input" data-testid="invite-role-select" data-glass="true">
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
              data-testid="submit-invite-btn"
              onClick={handleTeamInvite}
              disabled={!teamInviteUsername || inviteTeamMemberMutation.isPending}
              className="w-full"
            >
              {inviteTeamMemberMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UserPlus className="h-4 w-4 mr-2" />}
              Invite Member
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );

  const renderSettingsModule = () => (
    <div data-testid="venue-ops-module-settings" className="space-y-6">
      <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Settings</h3>

      <div className="vv-glass-v3 vv-glass-card p-6" data-glass="true">
        <h4 className="font-medium mb-6" style={{ color: "var(--text-1)" }}>Feature Toggles</h4>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label style={{ color: "var(--text-1)" }}>Reservations</Label>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>Enable reservation system</p>
            </div>
            <Switch
              data-testid="toggle-reservations"
              checked={venueToggles?.reservationsEnabled ?? true}
              onCheckedChange={(checked) => updateTogglesMutation.mutate({ reservationsEnabled: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label style={{ color: "var(--text-1)" }}>Table Seating</Label>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>Enable table management</p>
            </div>
            <Switch
              data-testid="toggle-seating"
              checked={venueToggles?.seatingEnabled ?? true}
              onCheckedChange={(checked) => updateTogglesMutation.mutate({ seatingEnabled: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label style={{ color: "var(--text-1)" }}>Ordering</Label>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>Enable order management</p>
            </div>
            <Switch
              data-testid="toggle-ordering"
              checked={venueToggles?.orderingEnabled ?? true}
              onCheckedChange={(checked) => updateTogglesMutation.mutate({ orderingEnabled: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label style={{ color: "var(--text-1)" }}>Service Requests</Label>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>Enable guest service buttons</p>
            </div>
            <Switch
              data-testid="toggle-requests"
              checked={venueToggles?.serviceRequestsEnabled ?? true}
              onCheckedChange={(checked) => updateTogglesMutation.mutate({ serviceRequestsEnabled: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label style={{ color: "var(--text-1)" }}>Events</Label>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>Enable event management</p>
            </div>
            <Switch
              data-testid="toggle-events"
              checked={venueToggles?.eventsEnabled ?? true}
              onCheckedChange={(checked) => updateTogglesMutation.mutate({ eventsEnabled: checked })}
            />
          </div>
        </div>
      </div>

      <div className="vv-glass-v3 vv-glass-card p-6" data-glass="true">
        <h4 className="font-medium mb-6" style={{ color: "var(--text-1)" }}>Beaconing & Mode Settings</h4>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label style={{ color: "var(--text-1)" }}>In-Venue Beaconing</Label>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>Allow users to see others at venue</p>
            </div>
            <Switch
              data-testid="toggle-beaconing"
              checked={venueToggles?.beaconingInVenueEnabled ?? true}
              onCheckedChange={(checked) => updateTogglesMutation.mutate({ beaconingInVenueEnabled: checked })}
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label style={{ color: "var(--text-1)" }}>Mode Toggle</Label>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>Allow users to set their mode</p>
            </div>
            <Switch
              data-testid="toggle-mode"
              checked={venueToggles?.modeToggleInVenueEnabled ?? true}
              onCheckedChange={(checked) => updateTogglesMutation.mutate({ modeToggleInVenueEnabled: checked })}
            />
          </div>
        </div>
      </div>

      <div className="vv-glass-v3 vv-glass-card p-6" data-glass="true">
        <h4 className="font-medium mb-4" style={{ color: "var(--text-1)" }}>Table Configuration</h4>
        <div className="flex items-center justify-between mb-4">
          <span style={{ color: "var(--text-muted)" }}>{tables.length} tables configured</span>
          <Button onClick={() => setShowAddTable(true)} variant="outline" size="sm" data-testid="settings-add-table-btn">
            <Plus className="h-4 w-4 mr-2" /> Add Table
          </Button>
        </div>
        <div className="space-y-2">
          {tables.map((table: VenueTable) => (
            <div key={table.id} className="flex items-center justify-between p-3 rounded-lg" style={{ background: "rgba(255, 255, 255, 0.03)" }}>
              <div className="flex items-center gap-3">
                <span style={{ color: "var(--text-1)" }}>{table.tableNumber}</span>
                <span className="text-sm" style={{ color: "var(--text-muted)" }}>{table.capacity} seats</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => deleteTableMutation.mutate(table.id)} data-testid={`settings-delete-table-${table.id}`}>
                <Trash2 className="h-4 w-4 text-rose-400" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const handleVenueMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadVenueMediaMutation.mutate(file);
    if (venueMediaInputRef.current) venueMediaInputRef.current.value = '';
  };

  const renderMediaModule = () => (
    <div data-testid="venue-ops-module-media" className="space-y-6">
      <input
        ref={venueMediaInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleVenueMediaUpload}
        className="hidden"
      />
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold" style={{ color: "var(--text-1)" }}>Media Gallery</h3>
        <Button 
          className="vv-btn-outline" 
          data-testid="upload-media-btn"
          onClick={() => venueMediaInputRef.current?.click()}
          disabled={uploadVenueMediaMutation.isPending}
        >
          <Upload className="h-4 w-4 mr-2" /> {uploadVenueMediaMutation.isPending ? 'Uploading...' : 'Upload'}
        </Button>
      </div>

      {venueMediaLoading ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-lg" />
          ))}
        </div>
      ) : venueMediaList.length === 0 ? (
        <div className="vv-glass-v3 vv-glass-card p-12 text-center" data-glass="true">
          <Image className="h-12 w-12 mx-auto mb-4" style={{ color: "var(--text-muted)" }} />
          <p style={{ color: "var(--text-muted)" }}>No media uploaded yet</p>
          <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>Upload photos and videos of your venue</p>
          <Button className="mt-4" data-testid="upload-first-media-btn" onClick={() => venueMediaInputRef.current?.click()}>
            <Upload className="h-4 w-4 mr-2" /> Upload First Photo
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {venueMediaList.map((media: any) => (
            <div key={media.id} className="relative aspect-square rounded-lg overflow-hidden group">
              {media.url?.match(/\.(mp4|webm|mov)$/i) ? (
                <video src={media.url} className="w-full h-full object-cover" muted playsInline preload="metadata" onLoadedData={(e) => { e.currentTarget.currentTime = 0.5; }} />
              ) : (
                <img src={media.url} alt="Venue media" className="w-full h-full object-cover" />
              )}
              <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <Button
                  size="sm"
                  variant="destructive"
                  className="bg-red-600 hover:bg-red-700"
                  onClick={() => deleteVenueMediaMutation.mutate(media.id)}
                  disabled={deleteVenueMediaMutation.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderMenuModule = () => (
    <div data-testid="venue-ops-module-menu" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-foreground">Menu Management</h3>
        <Button
          onClick={() => createMenuVersionMutation.mutate()}
          className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white"
          size="sm"
          disabled={createMenuVersionMutation.isPending}
        >
          <Plus className="h-4 w-4 mr-2" />
          New Menu Version
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Create and manage your venue's food & drink menu. Publish to make it visible to guests.
      </p>

      {menuVersionsLoading ? (
        <div className="space-y-3">
          {[...Array(2)].map((_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : menuVersions.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <UtensilsCrossed className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm">No menus created yet</p>
          <p className="text-xs mt-1">Create a menu version to get started</p>
        </div>
      ) : (
        <div className="space-y-3">
          {menuVersions.map((version: any) => (
            <div key={version.id} className={`vv-glass vv-glass-v3 rounded-xl p-4 cursor-pointer transition-all ${activeMenuVersionId === version.id ? 'ring-2 ring-cyan-400' : ''}`} data-glass="true" onClick={() => setActiveMenuVersionId(activeMenuVersionId === version.id ? null : version.id)}>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-foreground">{version.name}</h4>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${version.isPublished ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                      {version.isPublished ? 'Published' : 'Draft'}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(version.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  {version.isPublished ? (
                    <Button variant="ghost" size="sm" className="text-amber-400 hover:text-amber-300" onClick={() => unpublishMenuMutation.mutate(version.id)}>
                      <EyeOff className="h-4 w-4" />
                    </Button>
                  ) : (
                    <Button variant="ghost" size="sm" className="text-emerald-400 hover:text-emerald-300" onClick={() => publishMenuMutation.mutate(version.id)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                  )}
                  <Button variant="ghost" size="sm" className="text-rose-400 hover:text-rose-300" onClick={() => deleteMenuVersionMutation.mutate(version.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeMenuVersionId && (
        <div className="space-y-4 mt-6">
          <div className="flex items-center justify-between">
            <h4 className="text-lg font-bold text-foreground">Sections & Items</h4>
            <Button size="sm" variant="outline" onClick={() => setShowAddSection(true)}>
              <Plus className="h-4 w-4 mr-1" /> Add Section
            </Button>
          </div>

          {showAddSection && (
            <div className="vv-glass vv-glass-v3 rounded-xl p-4 space-y-3" data-glass="true">
              <Input
                placeholder="Section name (e.g., Appetizers, Mains, Desserts)"
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                className="bg-white/5 border-white/10"
              />
              <div className="flex gap-2 justify-end">
                <Button variant="outline" size="sm" onClick={() => { setShowAddSection(false); setNewSectionName(''); }}>Cancel</Button>
                <Button size="sm" className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white" onClick={() => addSectionMutation.mutate()} disabled={!newSectionName.trim()}>Add</Button>
              </div>
            </div>
          )}

          {menuSections.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-sm">No sections yet. Add a section to start building your menu.</p>
            </div>
          ) : (
            menuSections.map((section: any) => (
              <div key={section.id} className="vv-glass vv-glass-v3 rounded-xl p-4" data-glass="true">
                <div className="flex items-center justify-between mb-3">
                  <h5 className="font-semibold text-foreground text-lg">{section.name}</h5>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setShowAddItem(showAddItem === section.id ? null : section.id)}>
                      <Plus className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" className="text-rose-400" onClick={() => deleteSectionMutation.mutate(section.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {showAddItem === section.id && (
                  <div className="mb-3 p-3 rounded-lg bg-white/5 border border-white/10 space-y-2">
                    <Input placeholder="Item name" value={newItem.name} onChange={(e) => setNewItem(prev => ({...prev, name: e.target.value}))} className="bg-white/5 border-white/10" />
                    <Input placeholder="Description (optional)" value={newItem.description} onChange={(e) => setNewItem(prev => ({...prev, description: e.target.value}))} className="bg-white/5 border-white/10" />
                    <Input type="number" step="0.01" placeholder="Price (EUR)" value={newItem.priceCents || ''} onChange={(e) => setNewItem(prev => ({...prev, priceCents: parseFloat(e.target.value) || 0}))} className="bg-white/5 border-white/10" />
                    <Input placeholder="Tags (comma-separated, e.g. Vegetarian, Vegan)" value={newItem.tags} onChange={(e) => setNewItem(prev => ({...prev, tags: e.target.value}))} className="bg-white/5 border-white/10" />
                    <div className="flex gap-2 justify-end">
                      <Button variant="outline" size="sm" onClick={() => setShowAddItem(null)}>Cancel</Button>
                      <Button size="sm" className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white" onClick={() => addItemMutation.mutate(section.id)} disabled={!newItem.name.trim()}>Add Item</Button>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  {menuItemsByVersion
                    .filter((item: any) => item.menuSectionId === section.id)
                    .sort((a: any, b: any) => a.sortOrder - b.sortOrder)
                    .map((item: any) => (
                      <div key={item.id} className={`flex items-center justify-between p-3 rounded-lg bg-white/5 ${!item.isAvailable ? 'opacity-50' : ''}`}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground text-sm">{item.name}</span>
                            {item.tags && Array.isArray(item.tags) && item.tags.map((tag: string, i: number) => (
                              <span key={i} className="text-[10px] px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400">{tag}</span>
                            ))}
                          </div>
                          {item.description && <p className="text-xs text-muted-foreground mt-0.5 truncate">{item.description}</p>}
                        </div>
                        <div className="flex items-center gap-2 ml-3">
                          <span className="text-sm font-bold text-foreground whitespace-nowrap">€{(item.priceCents / 100).toFixed(2)}</span>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-7 w-7 p-0" data-testid={`menu-item-actions-${item.id}`}>
                                <MoreVertical className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setEditingItem({
                                id: item.id,
                                name: item.name,
                                description: item.description || '',
                                priceCents: item.priceCents / 100,
                                tags: Array.isArray(item.tags) ? item.tags.join(', ') : '',
                              })}>
                                <Edit3 className="h-3.5 w-3.5 mr-2" /> Edit Item
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => toggleItemAvailabilityMutation.mutate({ id: item.id, isAvailable: !item.isAvailable })}>
                                {item.isAvailable ? <EyeOff className="h-3.5 w-3.5 mr-2" /> : <Eye className="h-3.5 w-3.5 mr-2" />}
                                {item.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-rose-400" onClick={() => deleteItemMutation.mutate(item.id)}>
                                <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete Item
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
      {editingItem && (
        <Dialog open={!!editingItem} onOpenChange={(open) => { if (!open) setEditingItem(null); }}>
          <DialogContent className="vv-glass-v3 vv-glass-card border-0" style={{ background: "var(--surface-1)" }} data-glass="true">
            <DialogHeader>
              <DialogTitle style={{ color: "var(--text-1)" }}>Edit Menu Item</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Item Name</Label>
                <Input
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Description</Label>
                <Textarea
                  value={editingItem.description}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Price (EUR)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={editingItem.priceCents}
                  onChange={(e) => setEditingItem({ ...editingItem, priceCents: parseFloat(e.target.value) || 0 })}
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
              <div>
                <Label style={{ color: "var(--text-muted)" }}>Tags (comma-separated)</Label>
                <Input
                  value={editingItem.tags}
                  onChange={(e) => setEditingItem({ ...editingItem, tags: e.target.value })}
                  placeholder="e.g., Vegetarian, Gluten-Free"
                  className="mt-1 vv-glass-input"
                  data-glass="true"
                />
              </div>
              <Button
                className="w-full"
                onClick={() => {
                  const tagsArr = editingItem.tags ? editingItem.tags.split(',').map(t => t.trim()).filter(Boolean) : null;
                  updateItemMutation.mutate({
                    id: editingItem.id,
                    name: editingItem.name,
                    description: editingItem.description || null,
                    priceCents: Math.round(editingItem.priceCents * 100),
                    tags: tagsArr,
                  });
                }}
                disabled={!editingItem.name.trim() || updateItemMutation.isPending}
              >
                {updateItemMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Check className="h-4 w-4 mr-2" />}
                Save Changes
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );

  const renderBulletinsModule = () => (
    <div data-testid="venue-ops-module-bulletins" className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-bold text-foreground">Regional Bulletins</h3>
        <Button
          onClick={() => setShowCreateBulletin(true)}
          className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white"
          size="sm"
        >
          <Megaphone className="h-4 w-4 mr-2" />
          Post Bulletin
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Post deals, promos, and news visible to all users in your venue's region ({venue?.city || 'Unknown'}).
      </p>

      {showCreateBulletin && (
        <div className="vv-glass vv-glass-v3 rounded-xl p-4 space-y-4" data-glass="true">
          <h4 className="font-semibold text-foreground">New Bulletin</h4>
          <Input
            placeholder="Bulletin title"
            value={newBulletin.title}
            onChange={(e) => setNewBulletin(prev => ({ ...prev, title: e.target.value }))}
            className="bg-white/5 border-white/10"
          />
          <textarea
            placeholder="Bulletin details..."
            value={newBulletin.body}
            onChange={(e) => setNewBulletin(prev => ({ ...prev, body: e.target.value }))}
            className="w-full min-h-[80px] rounded-lg bg-white/5 border border-white/10 p-3 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />
          <select
            value={newBulletin.type}
            onChange={(e) => setNewBulletin(prev => ({ ...prev, type: e.target.value }))}
            className="w-full rounded-lg bg-white/5 border border-white/10 p-2 text-sm text-foreground"
          >
            <option value="news">News</option>
            <option value="deal">Deal</option>
            <option value="promo">Promo</option>
            <option value="discount">Discount</option>
            <option value="special">Special</option>
            <option value="reservation">Reservation</option>
          </select>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={() => setShowCreateBulletin(false)}>Cancel</Button>
            <Button
              size="sm"
              className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white"
              onClick={() => createBulletinMutation.mutate(newBulletin)}
              disabled={!newBulletin.title.trim() || createBulletinMutation.isPending}
            >
              {createBulletinMutation.isPending ? 'Posting...' : 'Post'}
            </Button>
          </div>
        </div>
      )}

      {bulletinsLoading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : venueBulletins.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Megaphone className="h-12 w-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm">No bulletins posted yet</p>
          <p className="text-xs mt-1">Post deals, promos, and news for your region</p>
        </div>
      ) : (
        <div className="space-y-3">
          {venueBulletins.map((bulletin: any) => (
            <div key={bulletin.id} className={`vv-glass vv-glass-v3 rounded-xl p-4 ${!bulletin.isActive ? 'opacity-50' : ''}`} data-glass="true">
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      bulletin.type === 'deal' ? 'bg-emerald-500/20 text-emerald-400' :
                      bulletin.type === 'promo' ? 'bg-purple-500/20 text-purple-400' :
                      bulletin.type === 'discount' ? 'bg-amber-500/20 text-amber-400' :
                      bulletin.type === 'special' ? 'bg-rose-500/20 text-rose-400' :
                      bulletin.type === 'reservation' ? 'bg-sky-500/20 text-sky-400' :
                      'bg-gray-500/20 text-gray-400'
                    }`}>
                      {bulletin.type}
                    </span>
                    {!bulletin.isActive && (
                      <span className="text-xs text-muted-foreground">(inactive)</span>
                    )}
                  </div>
                  <h4 className="font-semibold text-foreground truncate">{bulletin.title}</h4>
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{bulletin.body}</p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {new Date(bulletin.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-1 ml-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() => toggleBulletinMutation.mutate({ id: bulletin.id, isActive: !bulletin.isActive })}
                    title={bulletin.isActive ? 'Deactivate' : 'Activate'}
                  >
                    {bulletin.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 text-rose-400 hover:text-rose-300"
                    onClick={() => deleteBulletinMutation.mutate(bulletin.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  const renderActiveModule = () => {
    switch (activeModule) {
      case "overview": return renderOverviewModule();
      case "reservations": return renderReservationsModule();
      case "seating": return renderSeatingModule();
      case "orders": return renderOrdersModule();
      case "requests": return renderRequestsModule();
      case "events": return renderEventsModule();
      case "team": return renderTeamModule();
      case "settings": return renderSettingsModule();
      case "media": return renderMediaModule();
      case "bulletins": return renderBulletinsModule();
      case "menu": return renderMenuModule();
      default: return null;
    }
  };

  return (
    <div data-testid="venue-ops-shell" className="min-h-screen flex flex-col" style={{ background: "var(--app-bg-solid)" }}>
      {venue && hasAccess && (
        <>
          <header
            className="sticky top-0 z-40 px-4 sm:px-6 py-4 border-b flex-shrink-0"
            style={{
              background: "rgba(7, 10, 16, 0.95)",
              borderColor: "var(--border-soft)",
              backdropFilter: "blur(12px)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setShowVenuePicker(true)}
                  className="flex items-center gap-3 hover:opacity-80 transition-opacity"
                  data-testid="venue-selector-btn"
                >
                  <div className="w-10 h-10 rounded-lg overflow-hidden" style={{ background: "var(--surface-1)" }}>
                    {venue.imageUrl ? (
                      <img src={venue.imageUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Building2 className="h-5 w-5" style={{ color: "var(--text-muted)" }} />
                      </div>
                    )}
                  </div>
                  <div>
                    <h1 className="text-lg font-bold flex items-center gap-2" style={{ color: "var(--text-1)" }}>
                      {venue.name}
                      {userVenues.length > 1 && <ChevronDown className="h-4 w-4" />}
                    </h1>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>{venue.city || venue.location}</p>
                  </div>
                </button>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <Badge className="bg-emerald-500/20 text-emerald-400" data-testid="venue-status-badge">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 mr-2 animate-pulse" />
                  Live
                </Badge>
                <Button variant="outline" size="sm" className="hidden sm:flex" onClick={() => setLocation(`/venue/${venue.id}`)} data-testid="view-venue-btn">
                  <ExternalLink className="h-4 w-4 mr-2" /> View Venue
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="hidden sm:flex"
                  onClick={() => venueCoverInputRef.current?.click()}
                  disabled={uploadVenueCoverMutation.isPending}
                  data-testid="change-cover-photo-btn"
                >
                  {uploadVenueCoverMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Camera className="h-4 w-4 mr-2" />
                  )}
                  Change Photo
                </Button>
                <input
                  ref={venueCoverInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadVenueCoverMutation.mutate(file);
                    if (venueCoverInputRef.current) venueCoverInputRef.current.value = '';
                  }}
                />
              </div>
            </div>
          </header>

          <div className="flex flex-1 min-h-0 overflow-hidden">
            <aside
              className="w-64 min-h-[calc(100vh-73px)] p-4 border-r hidden md:block vv-glass-v3"
              style={{ background: "rgba(7, 10, 16, 0.5)", borderColor: "var(--border-soft)" }}
              data-glass="true"
            >
              <nav className="space-y-1">
                {enabledModules.map((module) => (
                  <button
                    key={module.id}
                    data-testid={`nav-${module.id}`}
                    onClick={() => setActiveModule(module.id)}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                      activeModule === module.id
                        ? "bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)]"
                        : "text-[var(--text-muted)] hover:text-[var(--text-1)] hover:bg-white/5"
                    }`}
                  >
                    {module.icon}
                    <span className="font-medium">{module.label}</span>
                    {module.id === "requests" && stats.pendingRequests > 0 && (
                      <Badge className="ml-auto bg-rose-500/20 text-rose-400">{stats.pendingRequests}</Badge>
                    )}
                    {module.id === "orders" && stats.activeOrders > 0 && (
                      <Badge className="ml-auto bg-violet-500/20 text-violet-400">{stats.activeOrders}</Badge>
                    )}
                  </button>
                ))}
              </nav>
            </aside>

            <main className="flex-1 p-3 sm:p-6 overflow-y-auto min-h-0">
              <div className="md:hidden mb-4 overflow-x-auto flex-shrink-0">
                <div className="flex gap-2 pb-2">
                  {enabledModules.map((module) => (
                    <button
                      key={module.id}
                      data-testid={`nav-mobile-${module.id}`}
                      onClick={() => setActiveModule(module.id)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-full whitespace-nowrap transition-all ${
                        activeModule === module.id
                          ? "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)]"
                          : "text-[var(--text-muted)] bg-white/5"
                      }`}
                    >
                      {module.icon}
                      <span className="text-sm font-medium">{module.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {renderActiveModule()}
            </main>
          </div>

          <Dialog open={showVenuePicker} onOpenChange={setShowVenuePicker}>
            <DialogContent className="vv-glass-v3 vv-glass-card border-0 max-w-md" style={{ background: "var(--surface-1)" }} data-glass="true">
              <DialogHeader>
                <DialogTitle style={{ color: "var(--text-1)" }}>Select Venue</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: "var(--text-muted)" }} />
                  <Input
                    data-testid="venue-search-input"
                    value={venueSearchQuery}
                    onChange={(e) => setVenueSearchQuery(e.target.value)}
                    placeholder="Search venues..."
                    className="pl-10 vv-glass-input"
                    data-glass="true"
                  />
                </div>
                <div className="max-h-[300px] overflow-y-auto space-y-2">
                  {userVenues.map((v: Venue) => (
                    <button
                      key={v.id}
                      data-testid={`venue-option-${v.id}`}
                      onClick={() => handleVenueSelect(v.id)}
                      className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${
                        selectedVenueId === v.id
                          ? "bg-[var(--neon-cyan)]/10 ring-1 ring-[var(--neon-cyan)]"
                          : "hover:bg-white/5"
                      }`}
                    >
                      <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0" style={{ background: "var(--surface-1)" }}>
                        {v.imageUrl ? (
                          <img src={v.imageUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Building2 className="h-5 w-5" style={{ color: "var(--text-muted)" }} />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 text-left">
                        <div className="font-medium" style={{ color: "var(--text-1)" }}>{v.name}</div>
                        <div className="text-sm" style={{ color: "var(--text-muted)" }}>{v.city || v.location}</div>
                      </div>
                      {selectedVenueId === v.id && <Check className="h-5 w-5" style={{ color: "var(--neon-cyan)" }} />}
                    </button>
                  ))}
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
