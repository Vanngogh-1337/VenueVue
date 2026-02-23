import { useState, useEffect, useRef } from "react";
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
  UserPlus,
  MoreVertical,
  Trash2,
  Edit,
  Shield,
  Upload,
  ImagePlus,
  RotateCcw,
  Crown,
  Mail,
  Ban,
  Power,
  PowerOff,
  LogOut,
  ArrowRightLeft,
  Camera,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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

interface VenueMemberUser {
  id: number;
  username: string;
  displayName: string | null;
  email: string | null;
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

interface VenueMediaItem {
  id: number;
  venueId: number;
  url: string;
  type: string;
  moderationStatus: string;
  deletedAt: string | null;
  deletedByUserId: number | null;
  createdAt: string;
}

interface VenueOwnerUser {
  id: number;
  username: string;
  displayName: string | null;
  email: string | null;
  profilePictureUrl: string | null;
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
  
  // Team tab state
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteUsername, setInviteUsername] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("staff");
  
  // Media tab state
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadType, setUploadType] = useState<string>("gallery");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  // God Mode state
  const [transferUsername, setTransferUsername] = useState("");
  const [editName, setEditName] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editLocation, setEditLocation] = useState("");

  const coverPhotoInputRef = useRef<HTMLInputElement>(null);

  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const capabilityToggles = [
    { field: "reservationsEnabled", label: "Reservations" },
    { field: "seatingEnabled", label: "Seating" },
    { field: "orderingEnabled", label: "In-App Ordering" },
    { field: "serviceRequestsEnabled", label: "Service Requests" },
    { field: "eventsEnabled", label: "Events" },
    { field: "deliveryEnabled", label: "Delivery" },
    { field: "rideshareIntegrationEnabled", label: "Rideshare Integration" },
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
    setEditName(venue.name || "");
    setEditCity(venue.city || "");
    setEditLocation(venue.location || "");
    setTransferUsername("");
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

  const uploadCoverPhotoMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!selectedVenue) return;
      const formData = new FormData();
      formData.append('photo', file);
      const res = await fetch(`/api/venues/${selectedVenue.id}/cover-image`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to upload');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venues'] });
      toast({ title: "Cover photo updated", description: "Venue cover image has been changed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update cover photo", variant: "destructive" });
    },
  });

  const { data: venueTogglesData } = useQuery<Record<string, boolean>>({
    queryKey: ['/api/venues', selectedVenue?.id, 'toggles'],
    queryFn: async () => {
      if (!selectedVenue) return {};
      const res = await fetch(`/api/venues/${selectedVenue.id}/settings/toggles`, { credentials: 'include' });
      if (!res.ok) return {};
      return res.json();
    },
    enabled: !!selectedVenue && drawerOpen,
  });

  const updateCapabilitiesMutation = useMutation({
    mutationFn: async (data: Record<string, boolean>) => {
      if (!selectedVenue) return;
      return apiRequest('PATCH', `/api/venues/${selectedVenue.id}/settings/toggles`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venues', selectedVenue?.id, 'toggles'] });
      toast({ title: "Capabilities updated", description: "Venue capabilities have been saved" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update capabilities", variant: "destructive" });
    },
  });

  const handleCapabilityToggle = (field: string, checked: boolean) => {
    if (!selectedVenue) return;
    updateCapabilitiesMutation.mutate({ [field]: checked });
  };

  // Team members query (admin endpoint)
  const { data: venueMembers = [], isLoading: isMembersLoading } = useQuery<VenueMemberWithUser[]>({
    queryKey: ['/api/admin/venues', selectedVenue?.id, 'staff'],
    queryFn: async () => {
      if (!selectedVenue) return [];
      const res = await fetch(`/api/admin/venues/${selectedVenue.id}/staff`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch staff');
      return res.json();
    },
    enabled: !!selectedVenue && drawerOpen,
  });

  // Venue invites query
  const { data: venueInvites = [], isLoading: isInvitesLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/venues', selectedVenue?.id, 'invites'],
    queryFn: async () => {
      if (!selectedVenue) return [];
      const res = await fetch(`/api/admin/venues/${selectedVenue.id}/invites`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch invites');
      return res.json();
    },
    enabled: !!selectedVenue && drawerOpen,
  });

  // Add member mutation (admin endpoint - direct add by userId)
  const addMemberMutation = useMutation({
    mutationFn: async (data: { userId: number; role: string }) => {
      if (!selectedVenue) return;
      return apiRequest('POST', `/api/admin/venues/${selectedVenue.id}/staff`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues', selectedVenue?.id, 'staff'] });
      toast({ title: "Member added", description: "Team member has been added" });
      setInviteModalOpen(false);
      setInviteUsername("");
      setInviteRole("staff");
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to add member", variant: "destructive" });
    },
  });

  // Invite member by email mutation
  const inviteMemberMutation = useMutation({
    mutationFn: async (data: { email: string; role: string }) => {
      if (!selectedVenue) return;
      return apiRequest('POST', `/api/admin/venues/${selectedVenue.id}/invites`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues', selectedVenue?.id, 'invites'] });
      toast({ title: "Invite sent", description: "Venue invite has been created" });
      setInviteModalOpen(false);
      setInviteUsername("");
      setInviteRole("staff");
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to create invite", variant: "destructive" });
    },
  });

  // Update member mutation (admin endpoint)
  const updateMemberMutation = useMutation({
    mutationFn: async ({ memberId, data }: { memberId: number; data: { role?: string; status?: string } }) => {
      if (!selectedVenue) return;
      return apiRequest('PUT', `/api/admin/venues/${selectedVenue.id}/staff/${memberId}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues', selectedVenue?.id, 'staff'] });
      toast({ title: "Member updated", description: "Team member has been updated" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update member", variant: "destructive" });
    },
  });

  // Delete member mutation (admin endpoint)
  const deleteMemberMutation = useMutation({
    mutationFn: async (memberId: number) => {
      if (!selectedVenue) return;
      return apiRequest('DELETE', `/api/admin/venues/${selectedVenue.id}/staff/${memberId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues', selectedVenue?.id, 'staff'] });
      toast({ title: "Member removed", description: "Team member has been removed" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to remove member", variant: "destructive" });
    },
  });

  // Revoke invite mutation
  const revokeInviteMutation = useMutation({
    mutationFn: async (inviteId: number) => {
      if (!selectedVenue) return;
      return apiRequest('DELETE', `/api/admin/venues/${selectedVenue.id}/invites/${inviteId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues', selectedVenue?.id, 'invites'] });
      toast({ title: "Invite revoked", description: "Venue invite has been revoked" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to revoke invite", variant: "destructive" });
    },
  });

  // Transfer ownership mutation
  const transferOwnershipMutation = useMutation({
    mutationFn: async (newOwnerUserId: number) => {
      if (!selectedVenue) return;
      return apiRequest('POST', `/api/admin/venues/${selectedVenue.id}/transfer-owner`, { newOwnerUserId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues', selectedVenue?.id, 'staff'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Ownership transferred", description: "Venue ownership has been transferred" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to transfer ownership", variant: "destructive" });
    },
  });

  // Venue owner query
  const { data: venueOwner } = useQuery<VenueOwnerUser | null>({
    queryKey: ['/api/users', selectedVenue?.ownerId],
    queryFn: async () => {
      if (!selectedVenue?.ownerId) return null;
      const res = await fetch(`/api/users/${selectedVenue.ownerId}`, { credentials: 'include' });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!selectedVenue?.ownerId && drawerOpen,
  });

  // Venue media query
  const { data: venueMedia = [], isLoading: isMediaLoading } = useQuery<VenueMediaItem[]>({
    queryKey: ['/api/admin/venues', selectedVenue?.id, 'media'],
    queryFn: async () => {
      if (!selectedVenue) return [];
      const res = await fetch(`/api/admin/venues/${selectedVenue.id}/media`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch media');
      return res.json();
    },
    enabled: !!selectedVenue && drawerOpen,
  });

  // Media action mutation
  const mediaActionMutation = useMutation({
    mutationFn: async ({ mediaId, action }: { mediaId: number; action: string }) => {
      if (!selectedVenue) return;
      return apiRequest('PATCH', `/api/admin/venues/${selectedVenue.id}/media/${mediaId}`, { action });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues', selectedVenue?.id, 'media'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      const actionLabels: Record<string, string> = {
        'delete': 'deleted',
        'restore': 'restored',
        'flag': 'flagged',
        'set-cover': 'set as cover'
      };
      toast({ title: "Success", description: `Media ${actionLabels[variables.action] || 'updated'}` });
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to update media", 
        variant: "destructive" 
      });
    },
  });

  // Media upload mutation
  const uploadMediaMutation = useMutation({
    mutationFn: async ({ file, type }: { file: File; type: string }) => {
      if (!selectedVenue) return;
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', type);
      const res = await fetch(`/api/venues/${selectedVenue.id}/media`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      if (!res.ok) throw new Error('Upload failed');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues', selectedVenue?.id, 'media'] });
      toast({ title: "Success", description: "Media uploaded successfully" });
      setUploadModalOpen(false);
      setUploadFile(null);
      setUploadType("gallery");
    },
    onError: (error: any) => {
      toast({ 
        title: "Error", 
        description: error.message || "Failed to upload media", 
        variant: "destructive" 
      });
    },
  });

  const handleUploadMedia = () => {
    if (!uploadFile) {
      toast({ title: "Error", description: "Please select a file", variant: "destructive" });
      return;
    }
    uploadMediaMutation.mutate({ file: uploadFile, type: uploadType });
  };

  // God Mode mutations
  const deleteVenueMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVenue) return;
      return apiRequest('DELETE', `/api/admin/venues/${selectedVenue.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Venue deleted", description: "Venue has been permanently deleted" });
      setDrawerOpen(false);
      setSelectedVenue(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete venue", variant: "destructive" });
    },
  });

  const disableVenueMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVenue) return;
      return apiRequest('POST', `/api/admin/venues/${selectedVenue.id}/disable`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Venue disabled", description: "Venue has been disabled" });
      if (selectedVenue) setSelectedVenue({ ...selectedVenue, isActive: false } as Venue);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to disable venue", variant: "destructive" });
    },
  });

  const enableVenueMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVenue) return;
      return apiRequest('POST', `/api/admin/venues/${selectedVenue.id}/enable`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Venue enabled", description: "Venue has been re-enabled" });
      if (selectedVenue) setSelectedVenue({ ...selectedVenue, isActive: true } as Venue);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to enable venue", variant: "destructive" });
    },
  });

  const verifyVenueMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVenue) throw new Error("No venue selected");
      return apiRequest('POST', `/api/admin/venues/${selectedVenue.id}/verify`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Venue verified", description: "Venue has been marked as verified" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to verify venue", variant: "destructive" });
    },
  });

  const unverifyVenueMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVenue) throw new Error("No venue selected");
      return apiRequest('POST', `/api/admin/venues/${selectedVenue.id}/unverify`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Venue unverified", description: "Verification removed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to unverify venue", variant: "destructive" });
    },
  });

  const forceCheckoutAllMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVenue) return;
      return apiRequest('POST', `/api/admin/venues/${selectedVenue.id}/force-checkout-all`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "All users checked out", description: "All users have been removed from this venue" });
      if (selectedVenue) setSelectedVenue({ ...selectedVenue, activeUsers: 0 } as Venue);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to force checkout all users", variant: "destructive" });
    },
  });

  const adminUpdateVenueMutation = useMutation({
    mutationFn: async (data: Record<string, any>) => {
      if (!selectedVenue) return;
      return apiRequest('PUT', `/api/admin/venues/${selectedVenue.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/venues'] });
      toast({ title: "Venue updated", description: "Venue details have been saved" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update venue", variant: "destructive" });
    },
  });

  // Organize members by role
  const organizedMembers = {
    owners: venueMembers.filter(m => m.role === 'owner'),
    managers: venueMembers.filter(m => m.role === 'manager'),
    staff: venueMembers.filter(m => m.role === 'staff'),
  };

  // Organize media by type
  const organizedMedia = {
    cover: venueMedia.filter(m => m.type === 'cover'),
    interior: venueMedia.filter(m => m.type === 'interior'),
    gallery: venueMedia.filter(m => m.type === 'gallery'),
    menu: venueMedia.filter(m => m.type === 'menu'),
  };

  const handleInviteMember = () => {
    if (!inviteUsername.trim()) {
      toast({ title: "Error", description: "Please enter an email or username", variant: "destructive" });
      return;
    }
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteUsername.trim());
    if (isEmail) {
      inviteMemberMutation.mutate({ email: inviteUsername.trim(), role: inviteRole });
    } else {
      const allUsers = queryClient.getQueryData<any>(['/api/admin/users']);
      const users = allUsers?.data || allUsers || [];
      const foundUser = Array.isArray(users) ? users.find((u: any) => u.username === inviteUsername.trim()) : null;
      if (foundUser) {
        addMemberMutation.mutate({ userId: foundUser.id, role: inviteRole });
      } else {
        fetch(`/api/users/search?q=${encodeURIComponent(inviteUsername.trim())}`, { credentials: 'include' })
          .then(r => r.json())
          .then(results => {
            const match = Array.isArray(results) ? results.find((u: any) => u.username === inviteUsername.trim()) : null;
            if (match) {
              addMemberMutation.mutate({ userId: match.id, role: inviteRole });
            } else {
              toast({ title: "Error", description: "User not found. Use an email address to send an invite instead.", variant: "destructive" });
            }
          })
          .catch(() => {
            toast({ title: "Error", description: "Failed to look up user", variant: "destructive" });
          });
      }
    }
  };

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'owner': return 'bg-[var(--neon-magenta)]/20 text-[var(--neon-magenta)]';
      case 'manager': return 'bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)]';
      case 'staff': return 'bg-[var(--neon-purple)]/20 text-[var(--neon-purple)]';
      default: return 'bg-[var(--border-soft)] text-[var(--text-muted)]';
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/20 text-green-400';
      case 'invited': return 'bg-yellow-500/20 text-yellow-400';
      case 'disabled': return 'bg-red-500/20 text-red-400';
      default: return 'bg-[var(--border-soft)] text-[var(--text-muted)]';
    }
  };

  return (
    <div className="flex gap-4 h-[calc(100vh-12rem)] vv-trim-frame">
      {/* Left Explorer Tree */}
      <div
        className="hidden lg:block w-56 shrink-0 vv-glass-v3 vv-glass-card rounded-xl p-3"
        data-testid="admin-venues-tree"
      >
        <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase mb-3 px-2">
          Saved Views
        </h3>
        <nav className="space-y-1">
          {savedViews.map((view) => (
            <button
              key={view.id}
              onClick={() => setSelectedView(view.id)}
              className={cn(
                "w-full flex items-center gap-2 px-2 py-2 rounded-lg text-sm transition-colors",
                "hover:bg-[var(--border-soft)] text-[var(--text-muted)] hover:text-[var(--text-1)]",
                selectedView === view.id && "bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)]"
              )}
            >
              {view.icon}
              <span>{view.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Center Table */}
      <div className="flex-1 vv-glass-v3 vv-glass-card rounded-xl overflow-hidden" data-testid="admin-venues-table">
        {/* Filterbar */}
        <div className="p-4 border-b border-[var(--border-soft)]" data-testid="admin-filterbar">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <Input
                placeholder="Search venues..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="vv-glass-pill vv-glass-input pl-10 bg-[var(--app-bg-solid)] border-[var(--border-soft)]"
              />
            </div>
            <Button variant="outline" size="sm" className="vv-neon-bubble">
              <Filter className="h-4 w-4 mr-2" />
              Filters
            </Button>
          </div>
        </div>

        {/* Table */}
        <ScrollArea className="h-[calc(100%-5rem)]">
          <Table>
            <TableHeader>
              <TableRow className="border-[var(--border-soft)] hover:bg-transparent">
                <TableHead className="text-[var(--text-muted)]">Venue</TableHead>
                <TableHead className="text-[var(--text-muted)]">Type</TableHead>
                <TableHead className="text-[var(--text-muted)]">City</TableHead>
                <TableHead className="text-[var(--text-muted)]">Active</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--text-muted)]">
                    Loading venues...
                  </TableCell>
                </TableRow>
              ) : venues.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--text-muted)]">
                    No venues found
                  </TableCell>
                </TableRow>
              ) : (
                venues.map((venue) => (
                  <TableRow
                    key={venue.id}
                    className="border-[var(--border-soft)] hover:bg-[var(--border-soft)]/30 cursor-pointer"
                    onClick={() => handleVenueClick(venue)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-[var(--border-soft)] overflow-hidden">
                          {venue.imageUrl && (
                            <img
                              src={venue.imageUrl}
                              alt={venue.name}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div>
                          <div className="font-medium text-[var(--text-1)]">
                            {venue.name}
                            {(venue as any).isVerified && (
                              <CheckCircle className="h-3.5 w-3.5 text-[var(--neon-cyan)] inline ml-1" />
                            )}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {venue.location}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="bg-[var(--border-soft)] text-[var(--text-muted)] border-[var(--border-soft)]"
                      >
                        {venue.venueType || "General"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[var(--text-muted)]">{venue.city || "-"}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/30"
                      >
                        {venue.activeUsers || 0}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="p-4 border-t border-[var(--border-soft)] flex items-center justify-between" data-testid="admin-pagination">
            <span className="text-sm text-[var(--text-muted)]">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="vv-neon-bubble"
                disabled={page === 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="vv-neon-bubble"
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
          className="w-full sm:w-[540px] bg-[var(--surface-1)] border-[var(--border-soft)] p-0"
          data-testid="admin-venue-drawer"
        >
          {selectedVenue && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--border-soft)]">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-xl bg-[var(--border-soft)] overflow-hidden">
                    {selectedVenue.imageUrl && (
                      <img
                        src={selectedVenue.imageUrl}
                        alt={selectedVenue.name}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div>
                    <SheetTitle className="text-[var(--text-1)] flex items-center gap-2">
                      {selectedVenue.name}
                      {(selectedVenue as any).isVerified && (
                        <CheckCircle className="h-4 w-4 text-[var(--neon-cyan)]" />
                      )}
                    </SheetTitle>
                    <p className="text-sm text-[var(--text-muted)]">{selectedVenue.location}</p>
                  </div>
                </div>
              </SheetHeader>

              <Tabs defaultValue="overview" className="flex-1">
                <TabsList className="w-full justify-start rounded-none border-b border-[var(--border-soft)] bg-transparent px-6">
                  <TabsTrigger value="overview" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]">
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="profile" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]">
                    Profile
                  </TabsTrigger>
                  <TabsTrigger value="media" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]">
                    Media
                  </TabsTrigger>
                  <TabsTrigger value="controls" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]">
                    Controls
                  </TabsTrigger>
                  <TabsTrigger 
                    value="team" 
                    className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]"
                    data-testid="venue-team-tab"
                  >
                    Team
                  </TabsTrigger>
                </TabsList>

                <ScrollArea className="h-[calc(100vh-14rem)]">
                  <TabsContent value="overview" className="p-6 space-y-4 mt-0">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">Venue ID</div>
                        <div className="text-[var(--text-1)] font-mono">{selectedVenue.id}</div>
                      </div>
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">Type</div>
                        <div className="text-[var(--text-1)]">{selectedVenue.venueType || "General"}</div>
                      </div>
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">City</div>
                        <div className="text-[var(--text-1)]">{selectedVenue.city || "Not set"}</div>
                      </div>
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">Active Users</div>
                        <div className="text-[var(--text-1)]">{selectedVenue.activeUsers || 0}</div>
                      </div>
                    </div>
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Description</div>
                      <div className="text-[var(--text-1)]">{selectedVenue.description || "No description"}</div>
                    </div>
                  </TabsContent>

                  <TabsContent value="profile" className="p-6 space-y-4 mt-0" data-testid="admin-venue-profile-tab">
                    <div className="flex flex-col items-center gap-2 mb-6">
                      <div 
                        className="relative w-full h-32 rounded-xl overflow-hidden bg-[var(--surface-1)] border border-[var(--border-soft)] cursor-pointer group"
                        onClick={() => coverPhotoInputRef.current?.click()}
                      >
                        {selectedVenue?.imageUrl ? (
                          <img src={selectedVenue.imageUrl} alt="Cover" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Building2 className="h-10 w-10 text-[var(--text-muted)]" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                          {uploadCoverPhotoMutation.isPending ? (
                            <Loader2 className="h-6 w-6 text-white animate-spin" />
                          ) : (
                            <>
                              <Camera className="h-5 w-5 text-white" />
                              <span className="text-white text-sm font-medium">Change Cover Photo</span>
                            </>
                          )}
                        </div>
                      </div>
                      <input
                        ref={coverPhotoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) uploadCoverPhotoMutation.mutate(file);
                          if (coverPhotoInputRef.current) coverPhotoInputRef.current.value = '';
                        }}
                      />
                      <span className="text-xs text-[var(--text-muted)]">Click to change cover photo</span>
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Venue Name</Label>
                        <Input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Venue name..."
                          className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Location</Label>
                        <Input
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          placeholder="Location..."
                          className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">City</Label>
                        <Input
                          value={editCity}
                          onChange={(e) => setEditCity(e.target.value)}
                          placeholder="City..."
                          className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Description</Label>
                        <Textarea
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          placeholder="Venue description..."
                          className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)] min-h-[100px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Venue Type</Label>
                        <Select value={editVenueType} onValueChange={setEditVenueType}>
                          <SelectTrigger className="bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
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
                        onClick={() => adminUpdateVenueMutation.mutate({ 
                          name: editName, 
                          description: editDescription, 
                          venueType: editVenueType,
                          city: editCity,
                          location: editLocation,
                        })}
                        disabled={adminUpdateVenueMutation.isPending}
                        className="w-full bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                      >
                        {adminUpdateVenueMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4 mr-2" />
                        )}
                        Save Changes
                      </Button>
                    </div>
                  </TabsContent>

                  <TabsContent value="media" className="p-6 space-y-4 mt-0" data-testid="admin-venue-media-tab">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Image className="h-5 w-5 text-[var(--neon-purple)]" />
                        <span className="font-medium text-[var(--text-1)]">Venue Media</span>
                      </div>
                      <Dialog open={uploadModalOpen} onOpenChange={setUploadModalOpen}>
                        <DialogTrigger asChild>
                          <Button 
                            size="sm" 
                            className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                            data-testid="admin-venue-media-upload"
                          >
                            <Upload className="h-4 w-4 mr-2" />
                            Upload Media
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                          <DialogHeader>
                            <DialogTitle className="text-[var(--text-1)]">Upload Media</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 pt-4">
                            <div className="space-y-2">
                              <Label className="text-[var(--text-muted)]">Media Type</Label>
                              <Select value={uploadType} onValueChange={setUploadType}>
                                <SelectTrigger className="bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                                  <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="cover">Cover Image</SelectItem>
                                  <SelectItem value="interior">Interior</SelectItem>
                                  <SelectItem value="gallery">Gallery</SelectItem>
                                  <SelectItem value="menu">Menu</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label className="text-[var(--text-muted)]">File</Label>
                              <Input
                                type="file"
                                accept="image/*"
                                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                                className="vv-glass-input bg-[var(--app-bg-solid)] border-[var(--border-soft)]"
                              />
                            </div>
                            <Button
                              className="w-full bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                              onClick={handleUploadMedia}
                              disabled={uploadMediaMutation.isPending || !uploadFile}
                            >
                              {uploadMediaMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <Upload className="h-4 w-4 mr-2" />
                              )}
                              Upload
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>

                    {isMediaLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-[var(--neon-cyan)]" />
                      </div>
                    ) : venueMedia.length === 0 ? (
                      <div className="text-center py-8 text-[var(--text-muted)]">
                        <Image className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p>No media uploaded yet</p>
                        <p className="text-sm">Upload images to showcase this venue</p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {(['cover', 'interior', 'gallery', 'menu'] as const).map((mediaType) => {
                          const items = organizedMedia[mediaType];
                          if (items.length === 0) return null;
                          return (
                            <div key={mediaType}>
                              <h4 className="text-sm font-medium text-[var(--text-muted)] uppercase mb-3 flex items-center gap-2">
                                {mediaType === 'cover' && <ImagePlus className="h-4 w-4" />}
                                {mediaType === 'interior' && <Building2 className="h-4 w-4" />}
                                {mediaType === 'gallery' && <Image className="h-4 w-4" />}
                                {mediaType === 'menu' && <Calendar className="h-4 w-4" />}
                                {mediaType.charAt(0).toUpperCase() + mediaType.slice(1)} ({items.length})
                              </h4>
                              <div className="grid grid-cols-2 gap-3">
                                {items.map((media) => (
                                  <div
                                    key={media.id}
                                    data-testid={`admin-venue-media-tile-${media.id}`}
                                    className={cn(
                                      "relative rounded-lg overflow-hidden border border-[var(--border-soft)] group",
                                      media.deletedAt && "opacity-60"
                                    )}
                                  >
                                    <div className="aspect-video bg-[var(--border-soft)]">
                                      <img
                                        src={media.url}
                                        alt={`${mediaType} media`}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    {media.deletedAt && (
                                      <div className="absolute inset-0 bg-red-500/50 flex items-center justify-center">
                                        <span className="text-white font-bold text-sm">DELETED</span>
                                      </div>
                                    )}
                                    <div className="absolute top-2 left-2 flex gap-1">
                                      <Badge className="text-[10px] bg-[var(--app-bg-solid)]/80 text-[var(--text-1)]">
                                        {media.type}
                                      </Badge>
                                      <Badge className={cn(
                                        "text-[10px]",
                                        media.moderationStatus === 'approved' && "bg-green-500/20 text-green-400",
                                        media.moderationStatus === 'pending' && "bg-yellow-500/20 text-yellow-400",
                                        media.moderationStatus === 'flagged' && "bg-red-500/20 text-red-400"
                                      )}>
                                        {media.moderationStatus}
                                      </Badge>
                                    </div>
                                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                          <Button variant="ghost" size="icon" className="h-7 w-7 bg-[var(--app-bg-solid)]/80">
                                            <MoreVertical className="h-4 w-4" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                                          {!media.deletedAt ? (
                                            <>
                                              <DropdownMenuItem
                                                data-testid={`admin-venue-media-delete-${media.id}`}
                                                className="text-red-400"
                                                onClick={() => mediaActionMutation.mutate({ mediaId: media.id, action: 'delete' })}
                                              >
                                                <Trash2 className="h-4 w-4 mr-2" />
                                                Delete
                                              </DropdownMenuItem>
                                              <DropdownMenuItem
                                                data-testid={`admin-venue-media-flag-${media.id}`}
                                                className="text-yellow-400"
                                                onClick={() => mediaActionMutation.mutate({ mediaId: media.id, action: 'flag' })}
                                              >
                                                <Flag className="h-4 w-4 mr-2" />
                                                Flag
                                              </DropdownMenuItem>
                                              <DropdownMenuSeparator className="bg-[var(--border-soft)]" />
                                              <DropdownMenuItem
                                                className="text-[var(--neon-cyan)]"
                                                onClick={() => mediaActionMutation.mutate({ mediaId: media.id, action: 'set-cover' })}
                                              >
                                                <ImagePlus className="h-4 w-4 mr-2" />
                                                Set as Cover
                                              </DropdownMenuItem>
                                            </>
                                          ) : (
                                            <DropdownMenuItem
                                              data-testid={`admin-venue-media-restore-${media.id}`}
                                              className="text-green-400"
                                              onClick={() => mediaActionMutation.mutate({ mediaId: media.id, action: 'restore' })}
                                            >
                                              <RotateCcw className="h-4 w-4 mr-2" />
                                              Restore
                                            </DropdownMenuItem>
                                          )}
                                        </DropdownMenuContent>
                                      </DropdownMenu>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg mt-4">
                      <div className="flex items-center gap-2 mb-3">
                        <QrCode className="h-4 w-4 text-[var(--neon-magenta)]" />
                        <span className="text-sm font-medium text-[var(--text-1)]">Check-in Code</span>
                      </div>
                      <div className="text-2xl font-mono font-bold text-[var(--neon-cyan)]">
                        {selectedVenue.checkInCode || "N/A"}
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1">6-character code for quick check-in</p>
                    </div>
                  </TabsContent>

                  <TabsContent value="controls" className="p-6 space-y-4 mt-0" data-testid="admin-venue-controls-tab">
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-4">
                        <Settings className="h-4 w-4 text-[var(--neon-cyan)]" />
                        <span className="text-sm font-medium text-[var(--text-1)]">Venue Capabilities</span>
                      </div>
                      <div className="space-y-4">
                        {capabilityToggles.map((toggle) => (
                          <div
                            key={toggle.field}
                            className="flex items-center justify-between py-2 border-b border-[var(--border-soft)] last:border-0"
                          >
                            <Label className="text-[var(--text-1)]">{toggle.label}</Label>
                            <Switch
                              data-testid={`venue-capabilities-toggle-${toggle.field}`}
                              checked={venueTogglesData?.[toggle.field] === true}
                              onCheckedChange={(checked) => handleCapabilityToggle(toggle.field, checked)}
                              disabled={updateCapabilitiesMutation.isPending}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <Button
                      className="w-full bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                      onClick={() => navigate(`/venue-ops?venueId=${selectedVenue.id}`)}
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Open Venue Ops
                    </Button>

                    {/* Force Checkout All */}
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-3 mb-3">
                        <LogOut className="h-5 w-5 text-yellow-400" />
                        <div>
                          <div className="text-sm font-medium text-[var(--text-1)]">Force Checkout All</div>
                          <div className="text-xs text-[var(--text-muted)]">Remove all checked-in users from this venue</div>
                        </div>
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full border-yellow-500/30 text-yellow-400 hover:bg-yellow-900/20"
                            disabled={forceCheckoutAllMutation.isPending}
                          >
                            {forceCheckoutAllMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <LogOut className="h-4 w-4 mr-2" />
                            )}
                            Force Checkout All ({selectedVenue.activeUsers || 0} users)
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-[var(--text-1)]">Force Checkout All Users</AlertDialogTitle>
                            <AlertDialogDescription className="text-[var(--text-muted)]">
                              This will remove all currently checked-in users from {selectedVenue.name}. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => forceCheckoutAllMutation.mutate()}
                              className="bg-yellow-600 hover:bg-yellow-700 text-white"
                            >
                              Confirm Checkout All
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>

                    {/* Transfer Ownership */}
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-3 mb-3">
                        <ArrowRightLeft className="h-5 w-5 text-[var(--neon-purple)]" />
                        <div>
                          <div className="text-sm font-medium text-[var(--text-1)]">Transfer Ownership</div>
                          <div className="text-xs text-[var(--text-muted)]">Transfer this venue to another user</div>
                        </div>
                      </div>
                      <div className="space-y-3">
                        <Input
                          placeholder="Enter new owner's user ID..."
                          value={transferUsername}
                          onChange={(e) => setTransferUsername(e.target.value)}
                          className="vv-glass-input bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                        />
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              className="w-full border-[var(--neon-purple)]/30 text-[var(--neon-purple)] hover:bg-[var(--neon-purple)]/10"
                              disabled={transferOwnershipMutation.isPending || !transferUsername.trim()}
                            >
                              {transferOwnershipMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <ArrowRightLeft className="h-4 w-4 mr-2" />
                              )}
                              Transfer Ownership
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                            <AlertDialogHeader>
                              <AlertDialogTitle className="text-[var(--text-1)]">Transfer Venue Ownership</AlertDialogTitle>
                              <AlertDialogDescription className="text-[var(--text-muted)]">
                                This will transfer ownership of {selectedVenue.name} to user ID {transferUsername}. The current owner will lose all owner privileges.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => transferOwnershipMutation.mutate(parseInt(transferUsername))}
                                className="bg-purple-600 hover:bg-purple-700 text-white"
                              >
                                Confirm Transfer
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>

                    {/* Verification Status */}
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <CheckCircle className="h-5 w-5 text-[var(--neon-cyan)]" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-1)]">Verification Status</div>
                            <div className="text-xs text-[var(--text-muted)]">
                              {(selectedVenue as any).isVerified ? "This venue is verified" : "This venue is not verified"}
                            </div>
                          </div>
                        </div>
                        <Switch
                          checked={(selectedVenue as any).isVerified ?? false}
                          onCheckedChange={(checked) => {
                            if (checked) verifyVenueMutation.mutate();
                            else unverifyVenueMutation.mutate();
                          }}
                          disabled={verifyVenueMutation.isPending || unverifyVenueMutation.isPending}
                        />
                      </div>
                    </div>

                    {/* Danger Zone */}
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg border-red-500/30">
                      <div className="flex items-center gap-3 mb-4">
                        <Ban className="h-5 w-5 text-red-400" />
                        <div>
                          <div className="text-sm font-medium text-red-400">Danger Zone</div>
                          <div className="text-xs text-[var(--text-muted)]">Irreversible actions</div>
                        </div>
                      </div>
                      <div className="space-y-3">
                        {/* Disable/Enable Toggle */}
                        {selectedVenue.isActive !== false ? (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="outline"
                                className="w-full border-red-500/30 text-red-400 hover:bg-red-900/20"
                                disabled={disableVenueMutation.isPending}
                              >
                                {disableVenueMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <PowerOff className="h-4 w-4 mr-2" />
                                )}
                                Disable Venue
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="text-[var(--text-1)]">Disable Venue</AlertDialogTitle>
                                <AlertDialogDescription className="text-[var(--text-muted)]">
                                  This will disable {selectedVenue.name}. The venue will no longer be visible to users and check-ins will be blocked.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => disableVenueMutation.mutate()}
                                  className="bg-red-600 hover:bg-red-700 text-white"
                                >
                                  Confirm Disable
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        ) : (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="outline"
                                className="w-full border-green-500/30 text-green-400 hover:bg-green-900/20"
                                disabled={enableVenueMutation.isPending}
                              >
                                {enableVenueMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <Power className="h-4 w-4 mr-2" />
                                )}
                                Enable Venue
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="text-[var(--text-1)]">Enable Venue</AlertDialogTitle>
                                <AlertDialogDescription className="text-[var(--text-muted)]">
                                  This will re-enable {selectedVenue.name}. The venue will become visible to users again.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => enableVenueMutation.mutate()}
                                  className="bg-green-600 hover:bg-green-700 text-white"
                                >
                                  Confirm Enable
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}

                        {/* Delete Venue */}
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="destructive"
                              className="w-full bg-red-900/50 hover:bg-red-900/70 border border-red-500/30"
                              disabled={deleteVenueMutation.isPending}
                            >
                              {deleteVenueMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4 mr-2" />
                              )}
                              Delete Venue
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                            <AlertDialogHeader>
                              <AlertDialogTitle className="text-[var(--text-1)]">Delete Venue</AlertDialogTitle>
                              <AlertDialogDescription className="text-[var(--text-muted)]">
                                Are you sure? This will permanently delete {selectedVenue.name} and all associated data. This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteVenueMutation.mutate()}
                                className="bg-red-600 hover:bg-red-700 text-white"
                              >
                                Permanently Delete
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="team" className="p-6 space-y-4 mt-0" data-testid="admin-venue-team-tab">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <Users className="h-5 w-5 text-[var(--neon-cyan)]" />
                        <span className="font-medium text-[var(--text-1)]">Owners & Team</span>
                      </div>
                      <Dialog open={inviteModalOpen} onOpenChange={setInviteModalOpen}>
                        <DialogTrigger asChild>
                          <Button 
                            size="sm" 
                            className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                            data-testid="venue-add-member-btn"
                          >
                            <UserPlus className="h-4 w-4 mr-2" />
                            Add Member
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                          <DialogHeader>
                            <DialogTitle className="text-[var(--text-1)]">Invite Team Member</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 pt-4">
                            <div className="space-y-2">
                              <Label className="text-[var(--text-muted)]">Email or Username</Label>
                              <Input
                                data-testid="invite-user-input"
                                placeholder="Enter email or username..."
                                value={inviteUsername}
                                onChange={(e) => setInviteUsername(e.target.value)}
                                className="vv-glass-input bg-[var(--app-bg-solid)] border-[var(--border-soft)]"
                              />
                            </div>
                            <div className="space-y-2">
                              <Label className="text-[var(--text-muted)]">Role</Label>
                              <Select 
                                value={inviteRole} 
                                onValueChange={setInviteRole}
                                data-testid="invite-role-select"
                              >
                                <SelectTrigger 
                                  className="bg-[var(--app-bg-solid)] border-[var(--border-soft)]"
                                  data-testid="invite-role-select"
                                >
                                  <SelectValue placeholder="Select role" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="owner">Owner</SelectItem>
                                  <SelectItem value="manager">Manager</SelectItem>
                                  <SelectItem value="staff">Staff</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <Button
                              data-testid="invite-submit"
                              className="w-full bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                              onClick={handleInviteMember}
                              disabled={inviteMemberMutation.isPending}
                            >
                              {inviteMemberMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <UserPlus className="h-4 w-4 mr-2" />
                              )}
                              Invite Member
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>

                    {/* Primary Owner Section */}
                    {venueOwner && (
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg border-2 border-[var(--neon-magenta)]/30 bg-[var(--neon-magenta)]/5">
                        <div className="flex items-center gap-2 mb-3">
                          <Crown className="h-4 w-4 text-[var(--neon-magenta)]" />
                          <span className="text-sm font-medium text-[var(--text-1)]">Primary Account Owner</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-12 w-12 border-2 border-[var(--neon-magenta)]">
                              <AvatarImage src={venueOwner.profilePictureUrl || undefined} />
                              <AvatarFallback className="bg-[var(--border-soft)] text-[var(--text-1)]">
                                {venueOwner.displayName?.[0] || venueOwner.username?.[0] || '?'}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <div className="font-medium text-[var(--text-1)]">
                                {venueOwner.displayName || venueOwner.username}
                              </div>
                              <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                                <Mail className="h-3 w-3" />
                                {venueOwner.email || 'No email'}
                              </div>
                            </div>
                          </div>
                          <Badge 
                            className="bg-[var(--neon-magenta)]/20 text-[var(--neon-magenta)] border-[var(--neon-magenta)]/30"
                            data-testid="venue-owner-badge"
                          >
                            Login Account Owner
                          </Badge>
                        </div>
                      </div>
                    )}

                    {isMembersLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-[var(--neon-cyan)]" />
                      </div>
                    ) : venueMembers.length === 0 && !venueOwner ? (
                      <div className="text-center py-8 text-[var(--text-muted)]">
                        <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        <p>No team members yet</p>
                        <p className="text-sm">Add members to manage this venue</p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        {/* Owners List */}
                        {organizedMembers.owners.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-[var(--text-muted)] uppercase mb-3 flex items-center gap-2">
                              <Shield className="h-4 w-4 text-[var(--neon-magenta)]" />
                              Owners ({organizedMembers.owners.length})
                            </h4>
                            <div className="space-y-2">
                              {organizedMembers.owners.map((member) => (
                                <div
                                  key={member.id}
                                  data-testid={`venue-member-row-${member.id}`}
                                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--app-bg-solid)] border border-[var(--border-soft)]"
                                >
                                  <div className="flex items-center gap-3">
                                    <Avatar className="h-10 w-10">
                                      <AvatarImage src={member.user?.profilePictureUrl || undefined} />
                                      <AvatarFallback className="bg-[var(--border-soft)] text-[var(--text-1)]">
                                        {member.user?.displayName?.[0] || member.user?.username?.[0] || '?'}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div>
                                      <div className="font-medium text-[var(--text-1)]">
                                        {member.user?.displayName || member.user?.username || 'Unknown'}
                                      </div>
                                      <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                                        <Mail className="h-3 w-3" />
                                        {member.user?.email || member.user?.username}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Badge className={cn("text-xs capitalize", getRoleBadgeColor(member.role))}>
                                      {member.role}
                                    </Badge>
                                    <Badge className={cn("text-xs capitalize", getStatusBadgeColor(member.status))}>
                                      {member.status}
                                    </Badge>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8">
                                          <MoreVertical className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end" className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                                        <DropdownMenuItem className="text-[var(--text-1)]" disabled={member.role === 'manager'} onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { role: 'manager' } })}>
                                          <Edit className="h-4 w-4 mr-2" /> Change to Manager
                                        </DropdownMenuItem>
                                        <DropdownMenuItem className="text-[var(--text-1)]" disabled={member.role === 'staff'} onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { role: 'staff' } })}>
                                          <Users className="h-4 w-4 mr-2" /> Change to Staff
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator className="bg-[var(--border-soft)]" />
                                        {member.status === 'active' ? (
                                          <DropdownMenuItem className="text-yellow-400" onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { status: 'disabled' } })}>
                                            <AlertCircle className="h-4 w-4 mr-2" /> Disable
                                          </DropdownMenuItem>
                                        ) : (
                                          <DropdownMenuItem className="text-green-400" onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { status: 'active' } })}>
                                            <CheckCircle className="h-4 w-4 mr-2" /> Enable
                                          </DropdownMenuItem>
                                        )}
                                        <DropdownMenuSeparator className="bg-[var(--border-soft)]" />
                                        <DropdownMenuItem className="text-red-400" onClick={() => deleteMemberMutation.mutate(member.id)}>
                                          <Trash2 className="h-4 w-4 mr-2" /> Remove
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Managers List */}
                        {organizedMembers.managers.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-[var(--text-muted)] uppercase mb-3 flex items-center gap-2">
                              <Edit className="h-4 w-4 text-[var(--neon-cyan)]" />
                              Managers ({organizedMembers.managers.length})
                            </h4>
                            <div className="space-y-2">
                              {organizedMembers.managers.map((member) => (
                                <div
                                  key={member.id}
                                  data-testid={`venue-member-row-${member.id}`}
                                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--app-bg-solid)] border border-[var(--border-soft)]"
                                >
                                  <div className="flex items-center gap-3">
                                    <Avatar className="h-10 w-10">
                                      <AvatarImage src={member.user?.profilePictureUrl || undefined} />
                                      <AvatarFallback className="bg-[var(--border-soft)] text-[var(--text-1)]">
                                        {member.user?.displayName?.[0] || member.user?.username?.[0] || '?'}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div>
                                      <div className="font-medium text-[var(--text-1)]">
                                        {member.user?.displayName || member.user?.username || 'Unknown'}
                                      </div>
                                      <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                                        <Mail className="h-3 w-3" />
                                        {member.user?.email || member.user?.username}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Badge className={cn("text-xs capitalize", getRoleBadgeColor(member.role))}>
                                      {member.role}
                                    </Badge>
                                    <Badge className={cn("text-xs capitalize", getStatusBadgeColor(member.status))}>
                                      {member.status}
                                    </Badge>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8">
                                          <MoreVertical className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end" className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                                        <DropdownMenuItem className="text-[var(--text-1)]" disabled={member.role === 'owner'} onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { role: 'owner' } })}>
                                          <Shield className="h-4 w-4 mr-2" /> Change to Owner
                                        </DropdownMenuItem>
                                        <DropdownMenuItem className="text-[var(--text-1)]" disabled={member.role === 'staff'} onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { role: 'staff' } })}>
                                          <Users className="h-4 w-4 mr-2" /> Change to Staff
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator className="bg-[var(--border-soft)]" />
                                        {member.status === 'active' ? (
                                          <DropdownMenuItem className="text-yellow-400" onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { status: 'disabled' } })}>
                                            <AlertCircle className="h-4 w-4 mr-2" /> Disable
                                          </DropdownMenuItem>
                                        ) : (
                                          <DropdownMenuItem className="text-green-400" onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { status: 'active' } })}>
                                            <CheckCircle className="h-4 w-4 mr-2" /> Enable
                                          </DropdownMenuItem>
                                        )}
                                        <DropdownMenuSeparator className="bg-[var(--border-soft)]" />
                                        <DropdownMenuItem className="text-red-400" onClick={() => deleteMemberMutation.mutate(member.id)}>
                                          <Trash2 className="h-4 w-4 mr-2" /> Remove
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Staff List */}
                        {organizedMembers.staff.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-[var(--text-muted)] uppercase mb-3 flex items-center gap-2">
                              <Users className="h-4 w-4 text-[var(--neon-purple)]" />
                              Staff ({organizedMembers.staff.length})
                            </h4>
                            <div className="space-y-2">
                              {organizedMembers.staff.map((member) => (
                                <div
                                  key={member.id}
                                  data-testid={`venue-member-row-${member.id}`}
                                  className="flex items-center justify-between p-3 rounded-lg bg-[var(--app-bg-solid)] border border-[var(--border-soft)]"
                                >
                                  <div className="flex items-center gap-3">
                                    <Avatar className="h-10 w-10">
                                      <AvatarImage src={member.user?.profilePictureUrl || undefined} />
                                      <AvatarFallback className="bg-[var(--border-soft)] text-[var(--text-1)]">
                                        {member.user?.displayName?.[0] || member.user?.username?.[0] || '?'}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div>
                                      <div className="font-medium text-[var(--text-1)]">
                                        {member.user?.displayName || member.user?.username || 'Unknown'}
                                      </div>
                                      <div className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                                        <Mail className="h-3 w-3" />
                                        {member.user?.email || member.user?.username}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Badge className={cn("text-xs capitalize", getRoleBadgeColor(member.role))}>
                                      {member.role}
                                    </Badge>
                                    <Badge className={cn("text-xs capitalize", getStatusBadgeColor(member.status))}>
                                      {member.status}
                                    </Badge>
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon" className="h-8 w-8">
                                          <MoreVertical className="h-4 w-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end" className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                                        <DropdownMenuItem className="text-[var(--text-1)]" disabled={member.role === 'owner'} onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { role: 'owner' } })}>
                                          <Shield className="h-4 w-4 mr-2" /> Change to Owner
                                        </DropdownMenuItem>
                                        <DropdownMenuItem className="text-[var(--text-1)]" disabled={member.role === 'manager'} onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { role: 'manager' } })}>
                                          <Edit className="h-4 w-4 mr-2" /> Change to Manager
                                        </DropdownMenuItem>
                                        <DropdownMenuSeparator className="bg-[var(--border-soft)]" />
                                        {member.status === 'active' ? (
                                          <DropdownMenuItem className="text-yellow-400" onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { status: 'disabled' } })}>
                                            <AlertCircle className="h-4 w-4 mr-2" /> Disable
                                          </DropdownMenuItem>
                                        ) : (
                                          <DropdownMenuItem className="text-green-400" onClick={() => updateMemberMutation.mutate({ memberId: member.id, data: { status: 'active' } })}>
                                            <CheckCircle className="h-4 w-4 mr-2" /> Enable
                                          </DropdownMenuItem>
                                        )}
                                        <DropdownMenuSeparator className="bg-[var(--border-soft)]" />
                                        <DropdownMenuItem className="text-red-400" onClick={() => deleteMemberMutation.mutate(member.id)}>
                                          <Trash2 className="h-4 w-4 mr-2" /> Remove
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Pending Invites Section */}
                    {venueInvites.filter((inv: any) => inv.status === 'pending').length > 0 && (
                      <div className="mt-6">
                        <h4 className="text-sm font-medium text-[var(--text-muted)] uppercase mb-3 flex items-center gap-2">
                          <Mail className="h-4 w-4 text-yellow-400" />
                          Pending Invites ({venueInvites.filter((inv: any) => inv.status === 'pending').length})
                        </h4>
                        <div className="space-y-2">
                          {venueInvites.filter((inv: any) => inv.status === 'pending').map((invite: any) => (
                            <div
                              key={invite.id}
                              data-testid={`venue-invite-row-${invite.id}`}
                              className="flex items-center justify-between p-3 rounded-lg bg-[var(--app-bg-solid)] border border-yellow-500/20"
                            >
                              <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-yellow-500/10 flex items-center justify-center">
                                  <Mail className="h-5 w-5 text-yellow-400" />
                                </div>
                                <div>
                                  <div className="font-medium text-[var(--text-1)]">{invite.email}</div>
                                  <div className="text-xs text-[var(--text-muted)]">
                                    Expires {new Date(invite.expiresAt).toLocaleDateString()}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge className={cn("text-xs capitalize", getRoleBadgeColor(invite.role))}>
                                  {invite.role}
                                </Badge>
                                <Badge className="bg-yellow-500/20 text-yellow-400 text-xs">
                                  Pending
                                </Badge>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-red-400 hover:text-red-300"
                                  onClick={() => revokeInviteMutation.mutate(invite.id)}
                                  data-testid={`revoke-invite-${invite.id}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Ownership Transfer */}
                    {venueMembers.filter(m => m.role !== 'owner' && m.status === 'active').length > 0 && (
                      <div className="mt-6 p-4 rounded-lg border border-[var(--border-soft)] bg-[var(--app-bg-solid)]">
                        <h4 className="text-sm font-medium text-[var(--text-1)] mb-3 flex items-center gap-2">
                          <Crown className="h-4 w-4 text-[var(--neon-magenta)]" />
                          Transfer Ownership
                        </h4>
                        <p className="text-xs text-[var(--text-muted)] mb-3">
                          Transfer venue ownership to another active team member. The current owner will be demoted to Manager.
                        </p>
                        <div className="flex gap-2">
                          <Select
                            onValueChange={(val) => {
                              if (confirm('Are you sure you want to transfer ownership? This action cannot be undone.')) {
                                transferOwnershipMutation.mutate(parseInt(val));
                              }
                            }}
                          >
                            <SelectTrigger className="flex-1 bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                              <SelectValue placeholder="Select new owner..." />
                            </SelectTrigger>
                            <SelectContent>
                              {venueMembers
                                .filter(m => m.role !== 'owner' && m.status === 'active')
                                .map(m => (
                                  <SelectItem key={m.userId} value={String(m.userId)}>
                                    {m.user?.displayName || m.user?.username || `User #${m.userId}`} ({m.role})
                                  </SelectItem>
                                ))
                              }
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    )}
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
