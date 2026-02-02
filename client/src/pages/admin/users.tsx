import { useState, useEffect } from "react";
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
} from "lucide-react";
import { User } from "@shared/schema";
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
  filter?: Record<string, string>;
}

const savedViews: SavedView[] = [
  { id: "all", label: "All Users", icon: <Users className="h-4 w-4" /> },
  { id: "new", label: "New Today", icon: <UserPlus className="h-4 w-4" /> },
  { id: "flagged", label: "Flagged", icon: <Flag className="h-4 w-4" /> },
  { id: "banned", label: "Banned", icon: <Ban className="h-4 w-4" /> },
  { id: "vip", label: "VIP", icon: <Star className="h-4 w-4" /> },
  { id: "support", label: "Support Cases", icon: <MessageSquare className="h-4 w-4" /> },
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
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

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
    setDrawerOpen(true);
  };

  const updateProfileMutation = useMutation({
    mutationFn: async (data: { bio: string; profileVisibility: string }) => {
      if (!selectedUser) return;
      return apiRequest('PUT', `/api/admin/users/${selectedUser.id}`, {
        bio: data.bio,
      });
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
    mutationFn: async () => {
      if (!selectedUser) return;
      return apiRequest('POST', `/api/admin/users/${selectedUser.id}/ban`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "User banned", description: "User has been removed from venues" });
      setDrawerOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to ban user", variant: "destructive" });
    },
  });

  return (
    <div className="flex gap-4 h-[calc(100vh-12rem)]">
      {/* Left Explorer Tree */}
      <div
        className="hidden lg:block w-56 shrink-0 vv-card rounded-xl p-3"
        data-testid="admin-users-tree"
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
      <div className="flex-1 vv-card rounded-xl overflow-hidden" data-testid="admin-users-table">
        {/* Filterbar */}
        <div className="p-4 border-b border-[var(--vv-stroke)]" data-testid="admin-filterbar">
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--vv-muted)]" />
              <Input
                placeholder="Search users..."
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
                <TableHead className="text-[var(--vv-muted)]">User</TableHead>
                <TableHead className="text-[var(--vv-muted)]">Role</TableHead>
                <TableHead className="text-[var(--vv-muted)]">City</TableHead>
                <TableHead className="text-[var(--vv-muted)]">Status</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--vv-muted)]">
                    Loading users...
                  </TableCell>
                </TableRow>
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--vv-muted)]">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow
                    key={user.id}
                    className="border-[var(--vv-stroke)] hover:bg-[var(--vv-stroke)]/30 cursor-pointer"
                    onClick={() => handleUserClick(user)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={user.profilePictureUrl || undefined} />
                          <AvatarFallback className="bg-[var(--vv-stroke)] text-[var(--vv-text)]">
                            {user.username.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium text-[var(--vv-text)]">{user.displayName || user.username}</div>
                          <div className="text-xs text-[var(--vv-muted)]">@{user.username}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          user.isAdmin
                            ? "bg-[var(--vv-neon-cyan)]/10 text-[var(--vv-neon-cyan)] border-[var(--vv-neon-cyan)]/30"
                            : "bg-[var(--vv-stroke)] text-[var(--vv-muted)] border-[var(--vv-stroke)]"
                        }
                      >
                        {user.isAdmin ? "Admin" : "User"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[var(--vv-muted)]">{user.city || "-"}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="bg-green-900/20 text-green-400 border-green-500/30"
                      >
                        Active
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
          data-testid="admin-user-drawer"
        >
          {selectedUser && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--vv-stroke)]">
                <div className="flex items-center gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarImage src={selectedUser.profilePictureUrl || undefined} />
                    <AvatarFallback className="bg-[var(--vv-stroke)] text-[var(--vv-text)] text-xl">
                      {selectedUser.username.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <SheetTitle className="text-[var(--vv-text)]">
                      {selectedUser.displayName || selectedUser.username}
                    </SheetTitle>
                    <p className="text-sm text-[var(--vv-muted)]">@{selectedUser.username}</p>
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
                  <TabsTrigger value="content" className="data-[state=active]:bg-[var(--vv-neon-cyan)]/10 data-[state=active]:text-[var(--vv-neon-cyan)]">
                    Content
                  </TabsTrigger>
                  <TabsTrigger value="moderation" className="data-[state=active]:bg-[var(--vv-neon-cyan)]/10 data-[state=active]:text-[var(--vv-neon-cyan)]">
                    Moderation
                  </TabsTrigger>
                </TabsList>

                <ScrollArea className="h-[calc(100vh-14rem)]">
                  <TabsContent value="overview" className="p-6 space-y-4 mt-0">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="vv-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--vv-muted)] mb-1">User ID</div>
                        <div className="text-[var(--vv-text)] font-mono">{selectedUser.id}</div>
                      </div>
                      <div className="vv-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--vv-muted)] mb-1">Role</div>
                        <div className="text-[var(--vv-text)]">{selectedUser.isAdmin ? "Admin" : "User"}</div>
                      </div>
                      <div className="vv-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--vv-muted)] mb-1">City</div>
                        <div className="text-[var(--vv-text)]">{selectedUser.city || "Not set"}</div>
                      </div>
                      <div className="vv-card p-4 rounded-lg">
                        <div className="text-xs text-[var(--vv-muted)] mb-1">Visibility</div>
                        <div className="text-[var(--vv-text)]">{selectedUser.profileVisibility || "public"}</div>
                      </div>
                    </div>
                    <div className="vv-card p-4 rounded-lg">
                      <div className="text-xs text-[var(--vv-muted)] mb-1">Bio</div>
                      <div className="text-[var(--vv-text)]">{selectedUser.bio || "No bio set"}</div>
                    </div>
                  </TabsContent>

                  <TabsContent value="profile" className="p-6 space-y-4 mt-0" data-testid="admin-user-profile-tab">
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label className="text-[var(--vv-muted)]">Bio</Label>
                        <Textarea
                          value={editBio}
                          onChange={(e) => setEditBio(e.target.value)}
                          placeholder="User bio..."
                          className="bg-[var(--vv-bg)] border-[var(--vv-stroke)] text-[var(--vv-text)] min-h-[100px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-[var(--vv-muted)]">Profile Visibility</Label>
                        <Select value={editVisibility} onValueChange={setEditVisibility}>
                          <SelectTrigger className="bg-[var(--vv-bg)] border-[var(--vv-stroke)]">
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
                        onClick={() => updateProfileMutation.mutate({ bio: editBio, profileVisibility: editVisibility })}
                        disabled={updateProfileMutation.isPending}
                        className="w-full bg-[var(--vv-neon-cyan)] text-black hover:bg-[var(--vv-neon-cyan)]/80"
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

                  <TabsContent value="content" className="p-6 space-y-4 mt-0" data-testid="admin-user-content-tab">
                    <div className="vv-card p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-3">
                        <Image className="h-4 w-4 text-[var(--vv-neon-violet)]" />
                        <span className="text-sm font-medium text-[var(--vv-text)]">User Content</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="vv-card p-3 rounded-lg">
                          <div className="text-2xl font-bold text-[var(--vv-text)]">
                            {selectedUser.galleryPhotos?.length || 0}
                          </div>
                          <div className="text-xs text-[var(--vv-muted)]">Gallery Photos</div>
                        </div>
                        <div className="vv-card p-3 rounded-lg">
                          <div className="text-2xl font-bold text-[var(--vv-text)]">
                            {selectedUser.interests?.length || 0}
                          </div>
                          <div className="text-xs text-[var(--vv-muted)]">Interests</div>
                        </div>
                      </div>
                    </div>
                    <div className="vv-card p-4 rounded-lg">
                      <div className="flex items-center gap-2 mb-3">
                        <MapPin className="h-4 w-4 text-[var(--vv-neon-pink)]" />
                        <span className="text-sm font-medium text-[var(--vv-text)]">Location Info</span>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-[var(--vv-muted)]">City</span>
                          <span className="text-[var(--vv-text)]">{selectedUser.city || "Not set"}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--vv-muted)]">Occupation</span>
                          <span className="text-[var(--vv-text)]">{selectedUser.occupation || "Not set"}</span>
                        </div>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="moderation" className="p-6 space-y-4 mt-0" data-testid="admin-user-moderation-tab">
                    <div className="vv-card p-4 rounded-lg">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <ShieldCheck className="h-5 w-5 text-[var(--vv-neon-cyan)]" />
                          <div>
                            <div className="text-sm font-medium text-[var(--vv-text)]">Admin Status</div>
                            <div className="text-xs text-[var(--vv-muted)]">Grant or revoke admin privileges</div>
                          </div>
                        </div>
                        <Switch
                          checked={selectedUser.isAdmin ?? false}
                          onCheckedChange={(checked) => toggleAdminMutation.mutate(checked)}
                          disabled={toggleAdminMutation.isPending}
                        />
                      </div>
                    </div>

                    <div className="vv-card p-4 rounded-lg">
                      <div className="flex items-center gap-3 mb-4">
                        <Eye className="h-5 w-5 text-[var(--vv-muted)]" />
                        <div>
                          <div className="text-sm font-medium text-[var(--vv-text)]">Privacy Settings</div>
                          <div className="text-xs text-[var(--vv-muted)]">Current: {selectedUser.profileVisibility || "public"}</div>
                        </div>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-[var(--vv-muted)]">Ghost Mode</span>
                          <Badge variant="outline" className={selectedUser.ghostMode ? "text-green-400 border-green-500/30" : "text-[var(--vv-muted)]"}>
                            {selectedUser.ghostMode ? "Enabled" : "Disabled"}
                          </Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[var(--vv-muted)]">Dating Mode</span>
                          <Badge variant="outline" className={selectedUser.datingMode ? "text-pink-400 border-pink-500/30" : "text-[var(--vv-muted)]"}>
                            {selectedUser.datingMode ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="vv-card p-4 rounded-lg border-red-500/30">
                      <div className="flex items-center gap-3 mb-4">
                        <Ban className="h-5 w-5 text-red-400" />
                        <div>
                          <div className="text-sm font-medium text-red-400">Danger Zone</div>
                          <div className="text-xs text-[var(--vv-muted)]">Irreversible actions</div>
                        </div>
                      </div>
                      <Button
                        variant="destructive"
                        className="w-full"
                        onClick={() => banUserMutation.mutate()}
                        disabled={banUserMutation.isPending}
                      >
                        {banUserMutation.isPending ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Ban className="h-4 w-4 mr-2" />
                        )}
                        Ban User & Remove from Venues
                      </Button>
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
