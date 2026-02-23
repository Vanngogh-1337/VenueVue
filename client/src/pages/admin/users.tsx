import React, { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Filter,
  Users,
  UserPlus,
  Flag,
  Ban,
  Star,
  MessageSquare,
  ChevronRight,
  ChevronLeft,
  Shield,
  ShieldCheck,
  Image,
  MapPin,
  Calendar,
  Eye,
  Save,
  Loader2,
  Upload,
  MoreVertical,
  ExternalLink,
  Building,
  Trash2,
  RotateCcw,
  ImageIcon,
  LogOut,
  UserX,
  ShieldAlert,
  KeyRound,
  Power,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocation } from "wouter";
import { User } from "@shared/schema";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { featureFlags } from "@/lib/featureFlags";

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
  filter?: Record<string, string>;
}

interface UserMedia {
  id: number;
  userId: number;
  url: string;
  type: string;
  isProfilePhoto: boolean;
  isFeatured: boolean;
  createdAt: string;
  deletedAt: string | null;
  moderationStatus: 'clean' | 'flagged' | 'removed';
}

interface LinkedVenue {
  id: number;
  name: string;
  imageUrl: string;
  venueType: string;
  city: string;
  role: string;
  status: string;
}

interface UserVenuesResponse {
  owned: LinkedVenue[];
  managed: LinkedVenue[];
}

const savedViews: SavedView[] = [
  { id: "all", label: "All Users", icon: <Users className="h-4 w-4" /> },
  { id: "new", label: "New Today", icon: <UserPlus className="h-4 w-4" /> },
  { id: "flagged", label: "Flagged", icon: <Flag className="h-4 w-4" /> },
  { id: "banned", label: "Banned", icon: <Ban className="h-4 w-4" /> },
  { id: "vip", label: "VIP", icon: <Star className="h-4 w-4" /> },
  { id: "support", label: "Support Cases", icon: <MessageSquare className="h-4 w-4" /> },
];

const ouViews: SavedView[] = [
  { id: "admins", label: "Admins", icon: <Shield className="h-4 w-4" /> },
  { id: "venue_owners", label: "Venue Owners", icon: <Building className="h-4 w-4" /> },
  ...(featureFlags.ageRestrictedOUV1 ? [{ id: "age_restricted", label: "Age Restricted", icon: <ShieldAlert className="h-4 w-4" /> }] : []),
];

export default function AdminUsers() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedView, setSelectedView] = useState("all");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("id");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const limit = 50;

  const [editBio, setEditBio] = useState("");
  const [editVisibility, setEditVisibility] = useState("public");
  const [banReason, setBanReason] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editOccupation, setEditOccupation] = useState("");
  const [editAge, setEditAge] = useState("");
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const { data, isLoading } = useQuery<PaginatedResponse<User>>({
    queryKey: ['/api/admin/users', page, debouncedSearch, selectedView, sortBy, sortOrder],
    queryFn: async () => {
      const res = await fetch(`/api/admin/users?${queryParams}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
    enabled: selectedView !== 'age_restricted',
  });

  const users = data?.data ?? [];
  const pagination = data?.pagination;

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('asc');
    }
  };

  const handleUserClick = (user: User) => {
    setSelectedUser(user);
    setEditBio(user.bio || "");
    setEditVisibility(user.profileVisibility || "public");
    setEditRole((user as any).role || "user");
    setBanReason("");
    setEditDisplayName(user.displayName || "");
    setEditEmail(user.email || "");
    setEditCity(user.city || "");
    setEditOccupation(user.occupation || "");
    setEditAge(user.age?.toString() || "");
    setTempPassword(null);
    setDrawerOpen(true);
  };

  const updateProfileMutation = useMutation({
    mutationFn: async (data: Record<string, any>) => {
      if (!selectedUser) return;
      return apiRequest('PUT', `/api/admin/users/${selectedUser.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "Profile updated", description: "User profile has been saved" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update profile", variant: "destructive" });
    },
  });

  const toggleAdminMutation = useMutation({
    mutationFn: async (isAdmin: boolean) => {
      if (!selectedUser) return;
      return apiRequest('PUT', `/api/admin/users/${selectedUser.id}/admin`, { isAdmin });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "Role updated", description: "User admin status has been changed" });
      setDrawerOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update role", variant: "destructive" });
    },
  });

  const banUserMutation = useMutation({
    mutationFn: async (reason?: string) => {
      if (!selectedUser) return;
      return apiRequest('POST', `/api/admin/users/${selectedUser.id}/ban`, { reason: reason || 'Banned by admin' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "User banned", description: "User has been removed from venues" });
      setBanReason("");
      setDrawerOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to ban user", variant: "destructive" });
    },
  });

  const unbanUserMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) return;
      return apiRequest('POST', `/api/admin/users/${selectedUser.id}/unban`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "User unbanned", description: "User has been restored" });
      setDrawerOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to unban user", variant: "destructive" });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) return;
      return apiRequest('DELETE', `/api/admin/users/${selectedUser.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "User deleted", description: "User has been permanently removed" });
      setDrawerOpen(false);
      setSelectedUser(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete user", variant: "destructive" });
    },
  });

  const changeRoleMutation = useMutation({
    mutationFn: async (role: string) => {
      if (!selectedUser) return;
      return apiRequest('POST', `/api/admin/users/${selectedUser.id}/role`, { role });
    },
    onSuccess: (_, role) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "Role updated", description: `User role changed to ${role}` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to change user role", variant: "destructive" });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) throw new Error("No user");
      const res = await apiRequest('POST', `/api/admin/users/${selectedUser.id}/reset-password`);
      return res.json();
    },
    onSuccess: (data: any) => {
      setTempPassword(data.tempPassword);
      toast({ title: "Password Reset", description: "Temporary password generated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to reset password", variant: "destructive" });
    },
  });

  const disableUserMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) throw new Error("No user");
      return apiRequest('POST', `/api/admin/users/${selectedUser.id}/disable`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "Account Disabled", description: "User account has been disabled" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to disable account", variant: "destructive" });
    },
  });

  const enableUserMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) throw new Error("No user");
      return apiRequest('POST', `/api/admin/users/${selectedUser.id}/enable`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "Account Enabled", description: "User account has been re-enabled" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to enable account", variant: "destructive" });
    },
  });

  const impersonateUserMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) throw new Error("No user");
      return apiRequest('POST', `/api/admin/users/${selectedUser.id}/impersonate`);
    },
    onSuccess: () => {
      toast({ title: "Impersonating", description: `Now viewing as ${selectedUser?.username}` });
      window.location.href = '/';
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to impersonate user", variant: "destructive" });
    },
  });

  const forceCheckoutMutation = useMutation({
    mutationFn: async () => {
      if (!selectedUser) return;
      return apiRequest('POST', `/api/admin/users/${selectedUser.id}/force-checkout`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "Force checkout complete", description: "User has been checked out of all venues" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to force checkout", variant: "destructive" });
    },
  });

  const isAgeRestricted = selectedView === 'age_restricted';

  const { data: ageData, isLoading: ageLoading } = useQuery<{ users: User[], total: number }>({
    queryKey: ['/api/admin/age-restricted-users', page],
    queryFn: async () => {
      const res = await fetch(`/api/admin/age-restricted-users?limit=${limit}&offset=${(page - 1) * limit}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
    enabled: isAgeRestricted,
  });

  const updateMinorStatusMutation = useMutation({
    mutationFn: async ({ userId, status }: { userId: number; status: string }) => {
      return apiRequest('PATCH', `/api/admin/users/${userId}/minor-status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/age-restricted-users'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "Status updated", description: "Minor status has been changed" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update minor status", variant: "destructive" });
    },
  });

  const { data: userMedia, isLoading: mediaLoading } = useQuery<UserMedia[]>({
    queryKey: ['/api/admin/users', selectedUser?.id, 'media'],
    queryFn: async () => {
      if (!selectedUser) return [];
      const res = await fetch(`/api/admin/users/${selectedUser.id}/media`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch media');
      return res.json();
    },
    enabled: !!selectedUser && drawerOpen,
  });

  const { data: userVenues, isLoading: venuesLoading } = useQuery<UserVenuesResponse>({
    queryKey: ['/api/admin/users', selectedUser?.id, 'venues'],
    queryFn: async () => {
      if (!selectedUser) return { owned: [], managed: [] };
      const res = await fetch(`/api/admin/users/${selectedUser.id}/venues`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch venues');
      return res.json();
    },
    enabled: !!selectedUser && drawerOpen,
  });

  const mediaActionMutation = useMutation({
    mutationFn: async ({ mediaId, action }: { mediaId: number; action: string }) => {
      if (!selectedUser) return;
      return apiRequest('PATCH', `/api/admin/users/${selectedUser.id}/media/${mediaId}`, { action });
    },
    onSuccess: (_, { action }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users', selectedUser?.id, 'media'] });
      const actionLabels: Record<string, string> = {
        delete: 'Media deleted',
        restore: 'Media restored',
        flag: 'Media flagged',
        'set-profile': 'Profile photo updated',
      };
      toast({ title: actionLabels[action] || 'Action completed', description: 'Media has been updated' });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update media", variant: "destructive" });
    },
  });

  const uploadMediaMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!selectedUser) return;
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`/api/admin/users/${selectedUser.id}/media`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to upload');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users', selectedUser?.id, 'media'] });
      toast({ title: "Media uploaded", description: "New media has been added" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to upload media", variant: "destructive" });
    },
  });

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadMediaMutation.mutate(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleVenueClick = (venueId: number) => {
    setDrawerOpen(false);
    setLocation(`/admin/venues?venue=${venueId}`);
  };

  const getModerationBadgeClass = (status: string) => {
    switch (status) {
      case 'clean':
        return 'bg-green-900/20 text-green-400 border-green-500/30';
      case 'flagged':
        return 'bg-yellow-900/20 text-yellow-400 border-yellow-500/30';
      case 'removed':
        return 'bg-red-900/20 text-red-400 border-red-500/30';
      default:
        return 'bg-[var(--border-soft)] text-[var(--text-muted)]';
    }
  };

  return (
    <div className="flex gap-4 h-[calc(100vh-12rem)] vv-trim-frame">
      {/* Left Explorer Tree */}
      <div
        className="hidden lg:block w-56 shrink-0 vv-glass-v3 vv-glass-card rounded-xl p-3"
        data-testid="admin-users-tree"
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
        {ouViews.length > 0 && (
          <>
            <div className="border-t border-[var(--border-soft)] my-3" />
            <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase mb-3 px-2">
              User Groups
            </h3>
            <nav className="space-y-1">
              {ouViews.map((view) => (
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
          </>
        )}
      </div>

      {/* Center Table */}
      <div className="flex-1 vv-glass-v3 vv-glass-card rounded-xl overflow-hidden" data-testid="admin-users-table">
        {/* Filterbar */}
        <div className="p-4 border-b border-[var(--border-soft)]" data-testid="admin-filterbar">
          <div className="flex items-center gap-3">
            {!isAgeRestricted && (
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]" />
              <Input
                placeholder="Search users..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="vv-glass-pill vv-glass-input pl-10 bg-[var(--app-bg-solid)] border-[var(--border-soft)]"
              />
            </div>
            )}
            <Button variant="outline" size="sm" className="vv-neon-bubble">
              <Filter className="h-4 w-4 mr-2" />
              Filters
            </Button>
          </div>
        </div>

        {/* Table */}
        <ScrollArea className="h-[calc(100%-5rem)]">
          {isAgeRestricted ? (
            <Table>
              <TableHeader>
                <TableRow className="border-[var(--border-soft)] hover:bg-transparent">
                  <TableHead className="text-[var(--text-muted)]">User</TableHead>
                  <TableHead className="text-[var(--text-muted)]">Age</TableHead>
                  <TableHead className="text-[var(--text-muted)]">Minor Status</TableHead>
                  <TableHead className="text-[var(--text-muted)]">Guardian Email</TableHead>
                  <TableHead className="text-[var(--text-muted)]">Consent</TableHead>
                  <TableHead className="text-[var(--text-muted)]">Dating</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ageLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-[var(--text-muted)]">
                      Loading age-restricted users...
                    </TableCell>
                  </TableRow>
                ) : (ageData?.users ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-[var(--text-muted)]">
                      No age-restricted users found
                    </TableCell>
                  </TableRow>
                ) : (
                  (ageData?.users ?? []).map((user) => (
                    <TableRow
                      key={user.id}
                      className="border-[var(--border-soft)] hover:bg-[var(--border-soft)]/30 cursor-pointer"
                      onClick={() => handleUserClick(user)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={user.profilePictureUrl || undefined} />
                            <AvatarFallback className="bg-[var(--border-soft)] text-[var(--text-1)]">
                              {user.username.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="font-medium text-[var(--text-1)]">{user.displayName || user.username}</div>
                            <div className="text-xs text-[var(--text-muted)]">@{user.username}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-[var(--text-1)]">{user.age ?? "-"}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            (user as any).minorOuStatus === 'age_restricted' && "bg-yellow-900/20 text-yellow-400 border-yellow-500/30",
                            (user as any).minorOuStatus === 'pending_18_verification' && "bg-blue-900/20 text-blue-400 border-blue-500/30",
                            (user as any).minorOuStatus === 'adult_verified' && "bg-green-900/20 text-green-400 border-green-500/30",
                            (!(user as any).minorOuStatus || (user as any).minorOuStatus === 'none') && "bg-[var(--border-soft)] text-[var(--text-muted)]"
                          )}
                        >
                          {((user as any).minorOuStatus || 'none').replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[var(--text-muted)] text-sm">{(user as any).guardianEmail || "-"}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="bg-[var(--border-soft)] text-[var(--text-muted)]"
                        >
                          {((user as any).minorStatus || 'adult').replace(/_/g, ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            (user as any).datingEnabled
                              ? "bg-green-900/20 text-green-400 border-green-500/30"
                              : "bg-red-900/20 text-red-400 border-red-500/30"
                          )}
                        >
                          {(user as any).datingEnabled ? "Yes" : "No"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={(e) => e.stopPropagation()}>
                              <MoreVertical className="h-4 w-4 text-[var(--text-muted)]" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                            {(user.age ?? 0) >= 18 && (
                              <DropdownMenuItem
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateMinorStatusMutation.mutate({ userId: user.id, status: 'pending_18_verification' });
                                }}
                                className="text-[var(--text-1)] hover:bg-[var(--border-soft)]"
                              >
                                <ShieldCheck className="h-4 w-4 mr-2" />
                                Force 18 Verification
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                updateMinorStatusMutation.mutate({ userId: user.id, status: 'adult_verified' });
                              }}
                              className="text-[var(--text-1)] hover:bg-[var(--border-soft)]"
                            >
                              <Shield className="h-4 w-4 mr-2" />
                              Verify as Adult
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedUser(user);
                                banUserMutation.mutate('Age restriction violation');
                              }}
                              className="text-red-400 hover:bg-[var(--border-soft)]"
                            >
                              <Ban className="h-4 w-4 mr-2" />
                              Suspend Account
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUserClick(user);
                              }}
                              className="text-[var(--text-1)] hover:bg-[var(--border-soft)]"
                            >
                              <Eye className="h-4 w-4 mr-2" />
                              View Profile
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : (
          <Table>
            <TableHeader>
              <TableRow className="border-[var(--border-soft)] hover:bg-transparent">
                <TableHead className="text-[var(--text-muted)]">User</TableHead>
                <TableHead className="text-[var(--text-muted)]">Role</TableHead>
                <TableHead className="text-[var(--text-muted)]">City</TableHead>
                <TableHead className="text-[var(--text-muted)]">Status</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--text-muted)]">
                    Loading users...
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--text-muted)]">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow
                    key={user.id}
                    className="border-[var(--border-soft)] hover:bg-[var(--border-soft)]/30 cursor-pointer"
                    onClick={() => handleUserClick(user)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={user.profilePictureUrl || undefined} />
                          <AvatarFallback className="bg-[var(--border-soft)] text-[var(--text-1)]">
                            {user.username.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium text-[var(--text-1)]">{user.displayName || user.username}</div>
                          <div className="text-xs text-[var(--text-muted)]">@{user.username}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          user.isAdmin
                            ? "bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/30"
                            : "bg-[var(--border-soft)] text-[var(--text-muted)] border-[var(--border-soft)]"
                        }
                      >
                        {user.isAdmin ? "Admin" : "User"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[var(--text-muted)]">{user.city || "-"}</TableCell>
                    <TableCell>
                      {(user as any).isBanned ? (
                        <Badge
                          variant="outline"
                          className="bg-red-900/20 text-red-400 border-red-500/30"
                        >
                          Banned
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="bg-green-900/20 text-green-400 border-green-500/30"
                        >
                          Active
                        </Badge>
                      )}
                      {(user as any).isActive === false && (
                        <Badge variant="outline" className="bg-yellow-900/20 text-yellow-400 border-yellow-500/30 text-[10px]">
                          Disabled
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          )}
        </ScrollArea>

        {/* Pagination */}
        {isAgeRestricted ? (
          ageData && ageData.total > limit && (
            <div className="p-4 border-t border-[var(--border-soft)] flex items-center justify-between" data-testid="admin-pagination">
              <span className="text-sm text-[var(--text-muted)]">
                Page {page} of {Math.ceil(ageData.total / limit)} ({ageData.total} total)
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
                  disabled={page >= Math.ceil(ageData.total / limit)}
                  onClick={() => setPage(p => p + 1)}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )
        ) : (
          pagination && pagination.totalPages > 1 && (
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
          )
        )}
      </div>

      {/* Right Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          className="w-full sm:w-[540px] bg-[var(--surface-1)] border-[var(--border-soft)] p-0"
          data-testid="admin-user-drawer"
        >
          {selectedUser && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--border-soft)]">
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarImage src={selectedUser.profilePictureUrl || undefined} />
                    <AvatarFallback className="bg-[var(--border-soft)] text-[var(--text-1)] text-xl">
                      {selectedUser.username.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="flex items-center gap-2">
                      <SheetTitle className="text-[var(--text-1)]">
                        {selectedUser.displayName || selectedUser.username}
                      </SheetTitle>
                      {(selectedUser as any).isBanned && (
                        <Badge variant="outline" className="bg-red-900/20 text-red-400 border-red-500/30">
                          Banned
                        </Badge>
                      )}
                      {(selectedUser as any).isActive === false && (
                        <Badge variant="outline" className="bg-yellow-900/20 text-yellow-400 border-yellow-500/30">
                          Disabled
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-[var(--text-muted)]">@{selectedUser.username}</p>
                  </div>
                </div>
              </SheetHeader>

              <Tabs defaultValue="overview" className="flex-1">
                <TabsList className="w-full justify-start rounded-none border-b border-[var(--border-soft)] bg-transparent px-6 flex-wrap relative z-10 h-auto">
                  <TabsTrigger value="overview" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]">
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="profile" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]">
                    Profile
                  </TabsTrigger>
                  <TabsTrigger value="media" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]" data-testid="admin-user-media-tab">
                    Media
                  </TabsTrigger>
                  <TabsTrigger value="venues" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]" data-testid="admin-user-venues-tab">
                    Linked Venues
                  </TabsTrigger>
                  <TabsTrigger value="moderation" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]">
                    Moderation
                  </TabsTrigger>
                  <TabsTrigger value="actions" className="data-[state=active]:bg-[var(--neon-cyan)]/10 data-[state=active]:text-[var(--neon-cyan)]" data-testid="admin-user-actions-tab">
                    Actions
                  </TabsTrigger>
                </TabsList>

                <ScrollArea className="h-[calc(100vh-14rem)]">
                  <TabsContent value="overview" className="p-6 space-y-4 mt-0">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">User ID</div>
                        <div className="text-[var(--text-1)] font-mono">{selectedUser.id}</div>
                      </div>
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">Role</div>
                        <div className="text-[var(--text-1)]">{selectedUser.isAdmin ? "Admin" : "User"}</div>
                      </div>
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">City</div>
                        <div className="text-[var(--text-1)]">{selectedUser.city || "Not set"}</div>
                      </div>
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-1">Visibility</div>
                        <div className="text-[var(--text-1)]">{selectedUser.profileVisibility || "public"}</div>
                      </div>
                    </div>
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Bio</div>
                      <div className="text-[var(--text-1)]">{selectedUser.bio || "No bio set"}</div>
                    </div>
                  </TabsContent>

                  <TabsContent value="profile" className="p-6 space-y-4 mt-0" data-testid="admin-user-profile-tab">
                    <div className="flex flex-col items-center gap-3 mb-6">
                      <div className="relative group">
                        <Avatar className="h-24 w-24 border-2 border-[var(--border-soft)]">
                          <AvatarImage src={selectedUser.profilePictureUrl || undefined} />
                          <AvatarFallback className="text-2xl bg-[var(--surface-1)] text-[var(--text-muted)]">
                            {(selectedUser.displayName || selectedUser.username || '?').charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <label className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 cursor-pointer transition-opacity">
                          <Upload className="h-6 w-6 text-white" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file || !selectedUser) return;
                              const formData = new FormData();
                              formData.append('photo', file);
                              try {
                                const res = await fetch(`/api/admin/users/${selectedUser.id}/profile-picture`, {
                                  method: 'POST',
                                  body: formData,
                                  credentials: 'include',
                                });
                                if (!res.ok) throw new Error('Upload failed');
                                const data = await res.json();
                                if (data.imageUrl) {
                                  setSelectedUser({ ...selectedUser, profilePictureUrl: data.imageUrl });
                                }
                                queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
                                toast({ title: 'Profile picture updated' });
                              } catch (err) {
                                toast({ title: 'Failed to update picture', variant: 'destructive' });
                              }
                            }}
                          />
                        </label>
                      </div>
                      <span className="text-xs text-[var(--text-muted)]">Hover to change photo</span>
                    </div>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Display Name</Label>
                        <Input
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          placeholder="Display name..."
                          className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Email</Label>
                        <Input
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          placeholder="Email..."
                          className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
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
                          <Label className="text-[var(--text-muted)]">Occupation</Label>
                          <Input
                            value={editOccupation}
                            onChange={(e) => setEditOccupation(e.target.value)}
                            placeholder="Occupation..."
                            className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Age</Label>
                        <Input
                          type="number"
                          value={editAge}
                          onChange={(e) => setEditAge(e.target.value)}
                          placeholder="Age..."
                          className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Bio</Label>
                        <Textarea
                          value={editBio}
                          onChange={(e) => setEditBio(e.target.value)}
                          placeholder="User bio..."
                          className="bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)] min-h-[100px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--text-muted)]">Profile Visibility</Label>
                        <Select value={editVisibility} onValueChange={setEditVisibility}>
                          <SelectTrigger className="bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="public">Public</SelectItem>
                            <SelectItem value="private">Private</SelectItem>
                            <SelectItem value="hidden">Hidden</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        onClick={() => updateProfileMutation.mutate({ 
                          displayName: editDisplayName,
                          email: editEmail,
                          bio: editBio, 
                          city: editCity,
                          occupation: editOccupation,
                          age: editAge ? parseInt(editAge) : undefined,
                          profileVisibility: editVisibility,
                        })}
                        disabled={updateProfileMutation.isPending}
                        className="w-full bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                      >
                        {updateProfileMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4 mr-2" />
                        )}
                        Save Changes
                      </Button>
                    </div>
                  </TabsContent>

                  <TabsContent value="media" className="p-6 space-y-4 mt-0" data-testid="admin-user-media-content">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    
                    {selectedUser.profilePictureUrl && (
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--text-muted)] mb-2">Current Profile Photo</div>
                        <div className="flex justify-center">
                          <img
                            src={selectedUser.profilePictureUrl}
                            alt="Profile"
                            className="h-24 w-24 rounded-full object-cover border-2 border-[var(--neon-cyan)]"
                          />
                        </div>
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-medium text-[var(--text-1)]">Gallery Photos</h4>
                      <Button
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadMediaMutation.isPending}
                        className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/80"
                        data-testid="admin-user-media-upload"
                      >
                        {uploadMediaMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4 mr-2" />
                        )}
                        Upload
                      </Button>
                    </div>
                    
                    {mediaLoading ? (
                      <div className="text-center py-8 text-[var(--text-muted)]">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                        Loading media...
                      </div>
                    ) : !userMedia || userMedia.length === 0 ? (
                      <div className="text-center py-8 text-[var(--text-muted)]">
                        <ImageIcon className="h-8 w-8 mx-auto mb-2 opacity-50" />
                        No media found
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-3">
                        {userMedia.map((media) => (
                          <div
                            key={media.id}
                            className="relative group"
                            data-testid={`admin-user-media-tile-${media.id}`}
                          >
                            <div className={cn(
                              "aspect-square rounded-lg overflow-hidden border border-[var(--border-soft)]",
                              media.deletedAt && "opacity-50"
                            )}>
                              <img
                                src={media.url}
                                alt="User media"
                                className="w-full h-full object-cover"
                              />
                              {media.deletedAt && (
                                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                  <span className="text-white text-xs font-medium">Deleted</span>
                                </div>
                              )}
                            </div>
                            
                            <Badge
                              variant="outline"
                              className={cn(
                                "absolute top-2 left-2 text-[10px]",
                                getModerationBadgeClass(media.moderationStatus)
                              )}
                            >
                              {media.moderationStatus}
                            </Badge>
                            
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="absolute top-2 right-2 h-7 w-7 p-0 bg-black/50 hover:bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                  <MoreVertical className="h-4 w-4 text-white" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {media.deletedAt ? (
                                  <DropdownMenuItem
                                    onClick={() => mediaActionMutation.mutate({ mediaId: media.id, action: 'restore' })}
                                    data-testid={`admin-user-media-restore-${media.id}`}
                                  >
                                    <RotateCcw className="h-4 w-4 mr-2" />
                                    Restore
                                  </DropdownMenuItem>
                                ) : (
                                  <>
                                    <DropdownMenuItem
                                      onClick={() => mediaActionMutation.mutate({ mediaId: media.id, action: 'delete' })}
                                      data-testid={`admin-user-media-delete-${media.id}`}
                                    >
                                      <Trash2 className="h-4 w-4 mr-2" />
                                      Delete
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => mediaActionMutation.mutate({ mediaId: media.id, action: 'flag' })}
                                      data-testid={`admin-user-media-flag-${media.id}`}
                                    >
                                      <Flag className="h-4 w-4 mr-2" />
                                      Flag
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => mediaActionMutation.mutate({ mediaId: media.id, action: 'set-profile' })}
                                    >
                                      <ImageIcon className="h-4 w-4 mr-2" />
                                      Set as Profile Photo
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="venues" className="p-6 space-y-4 mt-0" data-testid="admin-user-venues-content">
                    {venuesLoading ? (
                      <div className="text-center py-8 text-[var(--text-muted)]">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                        Loading venues...
                      </div>
                    ) : (
                      <>
                        <div className="space-y-3">
                          <h4 className="text-sm font-medium text-[var(--text-1)] flex items-center gap-2">
                            <Star className="h-4 w-4 text-yellow-400" />
                            Owned Venues
                          </h4>
                          {!userVenues?.owned || userVenues.owned.length === 0 ? (
                            <div className="text-sm text-[var(--text-muted)] py-2">No owned venues</div>
                          ) : (
                            <div className="space-y-2">
                              {userVenues.owned.map((venue) => (
                                <div
                                  key={venue.id}
                                  className="vv-glass-v3 vv-glass-card p-3 rounded-lg flex items-center gap-3 cursor-pointer hover:bg-[var(--border-soft)]/30 transition-colors"
                                  onClick={() => handleVenueClick(venue.id)}
                                  data-testid={`admin-user-venue-row-${venue.id}`}
                                >
                                  <Avatar className="h-10 w-10">
                                    <AvatarImage src={venue.imageUrl || undefined} />
                                    <AvatarFallback className="bg-[var(--border-soft)]">
                                      <Building className="h-5 w-5 text-[var(--text-muted)]" />
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-[var(--text-1)] truncate">{venue.name}</div>
                                    <div className="text-xs text-[var(--text-muted)]">{venue.city || venue.venueType}</div>
                                  </div>
                                  <Badge variant="outline" className="bg-yellow-900/20 text-yellow-400 border-yellow-500/30">
                                    Owner
                                  </Badge>
                                  <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="space-y-3 pt-4 border-t border-[var(--border-soft)]">
                          <h4 className="text-sm font-medium text-[var(--text-1)] flex items-center gap-2">
                            <Users className="h-4 w-4 text-[var(--neon-cyan)]" />
                            Managed Venues
                          </h4>
                          {!userVenues?.managed || userVenues.managed.length === 0 ? (
                            <div className="text-sm text-[var(--text-muted)] py-2">No managed venues</div>
                          ) : (
                            <div className="space-y-2">
                              {userVenues.managed.map((venue) => (
                                <div
                                  key={venue.id}
                                  className="vv-glass-v3 vv-glass-card p-3 rounded-lg flex items-center gap-3 cursor-pointer hover:bg-[var(--border-soft)]/30 transition-colors"
                                  onClick={() => handleVenueClick(venue.id)}
                                  data-testid={`admin-user-venue-row-${venue.id}`}
                                >
                                  <Avatar className="h-10 w-10">
                                    <AvatarImage src={venue.imageUrl || undefined} />
                                    <AvatarFallback className="bg-[var(--border-soft)]">
                                      <Building className="h-5 w-5 text-[var(--text-muted)]" />
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1 min-w-0">
                                    <div className="font-medium text-[var(--text-1)] truncate">{venue.name}</div>
                                    <div className="text-xs text-[var(--text-muted)]">{venue.city || venue.venueType}</div>
                                  </div>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      venue.role === 'manager'
                                        ? "bg-blue-900/20 text-blue-400 border-blue-500/30"
                                        : "bg-[var(--border-soft)] text-[var(--text-muted)]"
                                    )}
                                  >
                                    {venue.role.charAt(0).toUpperCase() + venue.role.slice(1)}
                                  </Badge>
                                  <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </TabsContent>

                  <TabsContent value="content" className="p-6 space-y-4 mt-0" data-testid="admin-user-content-tab">
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-3">
                        <Image className="h-4 w-4 text-[var(--neon-purple)]" />
                        <span className="text-sm font-medium text-[var(--text-1)]">User Content</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="vv-glass-v3 vv-glass-card p-3 rounded-lg">
                          <div className="text-2xl font-bold text-[var(--text-1)]">
                            {selectedUser.photoGallery?.length || 0}
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">Gallery Photos</div>
                        </div>
                        <div className="vv-glass-v3 vv-glass-card p-3 rounded-lg">
                          <div className="text-2xl font-bold text-[var(--text-1)]">
                            {selectedUser.interests?.length || 0}
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">Interests</div>
                        </div>
                      </div>
                    </div>
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-3">
                        <MapPin className="h-4 w-4 text-[var(--neon-magenta)]" />
                        <span className="text-sm font-medium text-[var(--text-1)]">Location Info</span>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-[var(--text-muted)]">City</span>
                          <span className="text-[var(--text-1)]">{selectedUser.city || "Not set"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--text-muted)]">Occupation</span>
                          <span className="text-[var(--text-1)]">{selectedUser.occupation || "Not set"}</span>
                        </div>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="moderation" className="p-6 space-y-4 mt-0" data-testid="admin-user-moderation-tab">
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <ShieldCheck className="h-5 w-5 text-[var(--neon-cyan)]" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-1)]">Admin Status</div>
                            <div className="text-xs text-[var(--text-muted)]">Grant or revoke admin privileges</div>
                          </div>
                        </div>
                        <Switch
                          checked={selectedUser.isAdmin ?? false}
                          onCheckedChange={(checked) => toggleAdminMutation.mutate(checked)}
                          disabled={toggleAdminMutation.isPending}
                        />
                      </div>
                    </div>

                    {featureFlags.enableAdminHardeningV1 && (
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="flex items-center gap-3 mb-4">
                          <ShieldAlert className="h-5 w-5 text-[var(--neon-purple)]" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-1)]">User Role</div>
                            <div className="text-xs text-[var(--text-muted)]">Change the user's system role</div>
                          </div>
                        </div>
                        <Select
                          value={editRole}
                          onValueChange={(value) => {
                            setEditRole(value);
                            changeRoleMutation.mutate(value);
                          }}
                          disabled={changeRoleMutation.isPending}
                        >
                          <SelectTrigger className="bg-[var(--app-bg-solid)] border-[var(--border-soft)]">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="user">User</SelectItem>
                            <SelectItem value="support">Support</SelectItem>
                            <SelectItem value="moderator">Moderator</SelectItem>
                            <SelectItem value="org_admin">Org Admin</SelectItem>
                            <SelectItem value="super_admin">Super Admin</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-3 mb-4">
                        <Eye className="h-5 w-5 text-[var(--text-muted)]" />
                        <div>
                          <div className="text-sm font-medium text-[var(--text-1)]">Privacy Settings</div>
                          <div className="text-xs text-[var(--text-muted)]">Current: {selectedUser.profileVisibility || "public"}</div>
                        </div>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-[var(--text-muted)]">Ghost Mode</span>
                          <Badge variant="outline" className={selectedUser.ghostMode ? "text-green-400 border-green-500/30" : "text-[var(--text-muted)]"}>
                            {selectedUser.ghostMode ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--text-muted)]">Dating Mode</span>
                          <Badge variant="outline" className={selectedUser.datingMode ? "text-pink-400 border-pink-500/30" : "text-[var(--text-muted)]"}>
                            {selectedUser.datingMode ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {featureFlags.enableAdminHardeningV1 && (
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="flex items-center gap-3 mb-3">
                          <LogOut className="h-5 w-5 text-yellow-400" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-1)]">Force Checkout</div>
                            <div className="text-xs text-[var(--text-muted)]">Remove user from all active venue check-ins</div>
                          </div>
                        </div>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              className="w-full border-yellow-500/30 text-yellow-400 hover:bg-yellow-900/20"
                              disabled={forceCheckoutMutation.isPending}
                            >
                              {forceCheckoutMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <LogOut className="h-4 w-4 mr-2" />
                              )}
                              Force Checkout
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                            <AlertDialogHeader>
                              <AlertDialogTitle className="text-[var(--text-1)]">Force Checkout</AlertDialogTitle>
                              <AlertDialogDescription className="text-[var(--text-muted)]">
                                This will remove {selectedUser.displayName || selectedUser.username} from all active venue check-ins. Are you sure?
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => forceCheckoutMutation.mutate()}
                                className="bg-yellow-600 hover:bg-yellow-700 text-white"
                              >
                                Confirm Checkout
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    )}

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Power className="h-5 w-5 text-[var(--neon-cyan)]" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-1)]">Account Status</div>
                            <div className="text-xs text-[var(--text-muted)]">
                              {(selectedUser as any).isActive === false ? "Account is disabled" : "Account is active"}
                            </div>
                          </div>
                        </div>
                        <Switch
                          checked={(selectedUser as any).isActive !== false}
                          onCheckedChange={(checked) => {
                            if (checked) enableUserMutation.mutate();
                            else disableUserMutation.mutate();
                          }}
                          disabled={disableUserMutation.isPending || enableUserMutation.isPending}
                        />
                      </div>
                    </div>

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-3 mb-3">
                        <KeyRound className="h-5 w-5 text-[var(--neon-purple)]" />
                        <div>
                          <div className="text-sm font-medium text-[var(--text-1)]">Password Reset</div>
                          <div className="text-xs text-[var(--text-muted)]">Generate a temporary password for this user</div>
                        </div>
                      </div>
                      {tempPassword && (
                        <div className="mb-3 p-3 bg-green-900/20 border border-green-500/30 rounded-lg">
                          <div className="text-xs text-green-400 mb-1">Temporary Password:</div>
                          <div className="font-mono text-sm text-green-300 select-all">{tempPassword}</div>
                          <div className="text-xs text-[var(--text-muted)] mt-2">
                            <div>Share this with the user. They should change it after logging in.</div>
                            <div className="mt-1 text-yellow-600">⚠️ This password is shown only once and cannot be retrieved again. Save it securely.</div>
                          </div>
                        </div>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full border-[var(--neon-purple)]/30 text-[var(--neon-purple)] hover:bg-[var(--neon-purple)]/10"
                            disabled={resetPasswordMutation.isPending}
                          >
                            {resetPasswordMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <KeyRound className="h-4 w-4 mr-2" />
                            )}
                            Reset Password
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-[var(--text-1)]">Reset Password</AlertDialogTitle>
                            <AlertDialogDescription className="text-[var(--text-muted)]">
                              This will generate a new temporary password for {selectedUser.displayName || selectedUser.username}. Their current password will no longer work.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => resetPasswordMutation.mutate()}
                              className="bg-[var(--neon-purple)] hover:bg-[var(--neon-purple)]/80 text-white"
                            >
                              Reset Password
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-3 mb-3">
                        <Eye className="h-5 w-5 text-[var(--neon-magenta)]" />
                        <div>
                          <div className="text-sm font-medium text-[var(--text-1)]">View As User</div>
                          <div className="text-xs text-[var(--text-muted)]">Log in as this user to see their experience</div>
                        </div>
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full border-[var(--neon-magenta)]/30 text-[var(--neon-magenta)] hover:bg-[var(--neon-magenta)]/10"
                            disabled={impersonateUserMutation.isPending}
                          >
                            {impersonateUserMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Eye className="h-4 w-4 mr-2" />
                            )}
                            Impersonate User
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-[var(--text-1)]">Impersonate User</AlertDialogTitle>
                            <AlertDialogDescription className="text-[var(--text-muted)]">
                              You will be logged in as {selectedUser.displayName || selectedUser.username}. You can return to your admin account from the profile page.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => impersonateUserMutation.mutate()}
                              className="bg-[var(--neon-magenta)] hover:bg-[var(--neon-magenta)]/80 text-white"
                            >
                              Start Impersonation
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg border-red-500/30">
                      <div className="flex items-center gap-3 mb-4">
                        <Ban className="h-5 w-5 text-red-400" />
                        <div>
                          <div className="text-sm font-medium text-red-400">Danger Zone</div>
                          <div className="text-xs text-[var(--text-muted)]">Irreversible actions</div>
                        </div>
                      </div>
                      <div className="space-y-3">
                        {featureFlags.enableAdminHardeningV1 ? (
                          <>
                            {(selectedUser as any).isBanned ? (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="outline"
                                    className="w-full border-green-500/30 text-green-400 hover:bg-green-900/20"
                                    disabled={unbanUserMutation.isPending}
                                  >
                                    {unbanUserMutation.isPending ? (
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    ) : (
                                      <ShieldCheck className="h-4 w-4 mr-2" />
                                    )}
                                    Unban User
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                                  <AlertDialogHeader>
                                    <AlertDialogTitle className="text-[var(--text-1)]">Unban User</AlertDialogTitle>
                                    <AlertDialogDescription className="text-[var(--text-muted)]">
                                      This will restore {selectedUser.displayName || selectedUser.username}'s account and allow them to use the platform again.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => unbanUserMutation.mutate()}
                                      className="bg-green-600 hover:bg-green-700 text-white"
                                    >
                                      Confirm Unban
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            ) : (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="destructive"
                                    className="w-full"
                                    disabled={banUserMutation.isPending}
                                  >
                                    {banUserMutation.isPending ? (
                                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                    ) : (
                                      <Ban className="h-4 w-4 mr-2" />
                                    )}
                                    Ban User
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                                  <AlertDialogHeader>
                                    <AlertDialogTitle className="text-[var(--text-1)]">Ban User</AlertDialogTitle>
                                    <AlertDialogDescription className="text-[var(--text-muted)]">
                                      This will ban {selectedUser.displayName || selectedUser.username} and remove them from all venues.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <div className="py-2">
                                    <Label className="text-[var(--text-muted)] text-sm">Reason (optional)</Label>
                                    <Textarea
                                      value={banReason}
                                      onChange={(e) => setBanReason(e.target.value)}
                                      placeholder="Reason for banning..."
                                      className="mt-2 bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                                    />
                                  </div>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => banUserMutation.mutate(banReason || undefined)}
                                      className="bg-red-600 hover:bg-red-700 text-white"
                                    >
                                      Confirm Ban
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}

                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="destructive"
                                  className="w-full bg-red-900/50 hover:bg-red-900/70 border border-red-500/30"
                                  disabled={deleteUserMutation.isPending}
                                >
                                  {deleteUserMutation.isPending ? (
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                  ) : (
                                    <UserX className="h-4 w-4 mr-2" />
                                  )}
                                  Delete User
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                                <AlertDialogHeader>
                                  <AlertDialogTitle className="text-[var(--text-1)]">Delete User</AlertDialogTitle>
                                  <AlertDialogDescription className="text-[var(--text-muted)]">
                                    Are you sure? This action cannot be undone. This will permanently delete {selectedUser.displayName || selectedUser.username}'s account and all associated data.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteUserMutation.mutate()}
                                    className="bg-red-600 hover:bg-red-700 text-white"
                                  >
                                    Permanently Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </>
                        ) : (
                          <Button
                            variant="destructive"
                            className="w-full"
                            onClick={() => banUserMutation.mutate('Banned by admin')}
                            disabled={banUserMutation.isPending}
                          >
                            {banUserMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Ban className="h-4 w-4 mr-2" />
                            )}
                            Ban User & Remove from Venues
                          </Button>
                        )}
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="actions" className="p-6 space-y-4 mt-0" data-testid="admin-user-actions-tab-content">
                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Power className="h-5 w-5 text-[var(--neon-cyan)]" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-1)]">Account Status</div>
                            <div className="text-xs text-[var(--text-muted)]">
                              {(selectedUser as any).isActive === false ? "Account is disabled" : "Account is active"}
                            </div>
                          </div>
                        </div>
                        <Switch
                          checked={(selectedUser as any).isActive !== false}
                          onCheckedChange={(checked) => {
                            if (checked) enableUserMutation.mutate();
                            else disableUserMutation.mutate();
                          }}
                          disabled={disableUserMutation.isPending || enableUserMutation.isPending}
                        />
                      </div>
                    </div>

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-3 mb-3">
                        <KeyRound className="h-5 w-5 text-[var(--neon-purple)]" />
                        <div>
                          <div className="text-sm font-medium text-[var(--text-1)]">Password Reset</div>
                          <div className="text-xs text-[var(--text-muted)]">Generate a temporary password for this user</div>
                        </div>
                      </div>
                      {tempPassword && (
                        <div className="mb-3 p-3 bg-green-900/20 border border-green-500/30 rounded-lg">
                          <div className="text-xs text-green-400 mb-1">Temporary Password:</div>
                          <div className="font-mono text-sm text-green-300 select-all">{tempPassword}</div>
                          <div className="text-xs text-[var(--text-muted)] mt-2">
                            <div>Share this with the user. They should change it after logging in.</div>
                            <div className="mt-1 text-yellow-600">This password is shown only once and cannot be retrieved again. Save it securely.</div>
                          </div>
                        </div>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full border-[var(--neon-purple)]/30 text-[var(--neon-purple)] hover:bg-[var(--neon-purple)]/10"
                            disabled={resetPasswordMutation.isPending}
                          >
                            {resetPasswordMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <KeyRound className="h-4 w-4 mr-2" />
                            )}
                            Reset Password
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-[var(--text-1)]">Reset Password</AlertDialogTitle>
                            <AlertDialogDescription className="text-[var(--text-muted)]">
                              This will generate a new temporary password for {selectedUser.displayName || selectedUser.username}. Their current password will no longer work.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => resetPasswordMutation.mutate()}
                              className="bg-[var(--neon-purple)] hover:bg-[var(--neon-purple)]/80 text-white"
                            >
                              Reset Password
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                      <div className="flex items-center gap-3 mb-3">
                        <Eye className="h-5 w-5 text-[var(--neon-magenta)]" />
                        <div>
                          <div className="text-sm font-medium text-[var(--text-1)]">View As User</div>
                          <div className="text-xs text-[var(--text-muted)]">Log in as this user to see their experience</div>
                        </div>
                      </div>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full border-[var(--neon-magenta)]/30 text-[var(--neon-magenta)] hover:bg-[var(--neon-magenta)]/10"
                            disabled={impersonateUserMutation.isPending}
                          >
                            {impersonateUserMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Eye className="h-4 w-4 mr-2" />
                            )}
                            Impersonate User
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                          <AlertDialogHeader>
                            <AlertDialogTitle className="text-[var(--text-1)]">Impersonate User</AlertDialogTitle>
                            <AlertDialogDescription className="text-[var(--text-muted)]">
                              You will be logged in as {selectedUser.displayName || selectedUser.username}. You can return to your admin account from the profile page.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => impersonateUserMutation.mutate()}
                              className="bg-[var(--neon-magenta)] hover:bg-[var(--neon-magenta)]/80 text-white"
                            >
                              Start Impersonation
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>

                    {featureFlags.enableAdminHardeningV1 && (
                      <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg">
                        <div className="flex items-center gap-3 mb-3">
                          <LogOut className="h-5 w-5 text-yellow-400" />
                          <div>
                            <div className="text-sm font-medium text-[var(--text-1)]">Force Checkout</div>
                            <div className="text-xs text-[var(--text-muted)]">Remove user from all active venue check-ins</div>
                          </div>
                        </div>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="outline"
                              className="w-full border-yellow-500/30 text-yellow-400 hover:bg-yellow-900/20"
                              disabled={forceCheckoutMutation.isPending}
                            >
                              {forceCheckoutMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <LogOut className="h-4 w-4 mr-2" />
                              )}
                              Force Checkout
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                            <AlertDialogHeader>
                              <AlertDialogTitle className="text-[var(--text-1)]">Force Checkout</AlertDialogTitle>
                              <AlertDialogDescription className="text-[var(--text-muted)]">
                                This will remove {selectedUser.displayName || selectedUser.username} from all active venue check-ins. Are you sure?
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => forceCheckoutMutation.mutate()}
                                className="bg-yellow-600 hover:bg-yellow-700 text-white"
                              >
                                Confirm Checkout
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    )}

                    <div className="vv-glass-v3 vv-glass-card p-4 rounded-lg border-red-500/30">
                      <div className="flex items-center gap-3 mb-4">
                        <Ban className="h-5 w-5 text-red-400" />
                        <div>
                          <div className="text-sm font-medium text-red-400">Danger Zone</div>
                          <div className="text-xs text-[var(--text-muted)]">Irreversible actions</div>
                        </div>
                      </div>
                      <div className="space-y-3">
                        {(selectedUser as any).isBanned ? (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="outline"
                                className="w-full border-green-500/30 text-green-400 hover:bg-green-900/20"
                                disabled={unbanUserMutation.isPending}
                              >
                                {unbanUserMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <ShieldCheck className="h-4 w-4 mr-2" />
                                )}
                                Unban User
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="text-[var(--text-1)]">Unban User</AlertDialogTitle>
                                <AlertDialogDescription className="text-[var(--text-muted)]">
                                  This will restore {selectedUser.displayName || selectedUser.username}'s account and allow them to use the platform again.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => unbanUserMutation.mutate()}
                                  className="bg-green-600 hover:bg-green-700 text-white"
                                >
                                  Confirm Unban
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        ) : (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="destructive"
                                className="w-full"
                                disabled={banUserMutation.isPending}
                              >
                                {banUserMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <Ban className="h-4 w-4 mr-2" />
                                )}
                                Ban User
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                              <AlertDialogHeader>
                                <AlertDialogTitle className="text-[var(--text-1)]">Ban User</AlertDialogTitle>
                                <AlertDialogDescription className="text-[var(--text-muted)]">
                                  This will ban {selectedUser.displayName || selectedUser.username} and remove them from all venues.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <div className="py-2">
                                <Label className="text-[var(--text-muted)] text-sm">Reason (optional)</Label>
                                <Textarea
                                  value={banReason}
                                  onChange={(e) => setBanReason(e.target.value)}
                                  placeholder="Reason for banning..."
                                  className="mt-2 bg-[var(--app-bg-solid)] border-[var(--border-soft)] text-[var(--text-1)]"
                                />
                              </div>
                              <AlertDialogFooter>
                                <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => banUserMutation.mutate(banReason || undefined)}
                                  className="bg-red-600 hover:bg-red-700 text-white"
                                >
                                  Confirm Ban
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}

                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button
                              variant="destructive"
                              className="w-full bg-red-900/50 hover:bg-red-900/70 border border-red-500/30"
                              disabled={deleteUserMutation.isPending}
                            >
                              {deleteUserMutation.isPending ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <UserX className="h-4 w-4 mr-2" />
                              )}
                              Delete User
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
                            <AlertDialogHeader>
                              <AlertDialogTitle className="text-[var(--text-1)]">Delete User</AlertDialogTitle>
                              <AlertDialogDescription className="text-[var(--text-muted)]">
                                Are you sure? This action cannot be undone. This will permanently delete {selectedUser.displayName || selectedUser.username}'s account and all associated data.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-muted)]">Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => deleteUserMutation.mutate()}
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
                </ScrollArea>
              </Tabs>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
