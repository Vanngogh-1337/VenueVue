import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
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
  Users,
  UserPlus,
  Flag,
  Ban,
  Star,
  MessageSquare,
  ChevronRight,
} from "lucide-react";
import { User } from "@shared/schema";
import { cn } from "@/lib/utils";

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
  const [selectedView, setSelectedView] = useState("all");
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ['/api/admin/users'],
  });

  const filteredUsers = users?.filter((user) =>
    user.username.toLowerCase().includes(search.toLowerCase()) ||
    user.displayName?.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  const handleUserClick = (user: User) => {
    setSelectedUser(user);
    setDrawerOpen(true);
  };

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
              ) : filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-[var(--vv-muted)]">
                    No users found
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => (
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

                  <TabsContent value="profile" className="p-6 mt-0">
                    <p className="text-[var(--vv-muted)]">Profile editing coming in Phase 3...</p>
                  </TabsContent>

                  <TabsContent value="content" className="p-6 mt-0">
                    <p className="text-[var(--vv-muted)]">Content management coming in Phase 3...</p>
                  </TabsContent>

                  <TabsContent value="moderation" className="p-6 mt-0">
                    <p className="text-[var(--vv-muted)]">Moderation tools coming in Phase 3...</p>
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
