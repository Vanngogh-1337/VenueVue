import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import {
  Image,
  Trash2,
  Eye,
  Clock,
  User,
  MapPin,
  Loader2,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface Story {
  id: number;
  userId: number;
  venueId: number | null;
  imageUrl: string;
  caption: string | null;
  expiresAt: string;
  createdAt: string;
  username?: string;
  venueName?: string;
  authorDisplayName?: string;
  authorUsername?: string;
  user?: {
    id: number;
    username: string;
    displayName?: string;
    profilePictureUrl?: string | null;
    userType?: string;
  };
}

export default function AdminContent() {
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: stories = [], isLoading } = useQuery<Story[]>({
    queryKey: ["/api/stories"],
  });

  const deleteStoryMutation = useMutation({
    mutationFn: async (storyId: number) => {
      return apiRequest("DELETE", `/api/stories/${storyId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stories"] });
      toast({ title: "Story deleted", description: "Story has been removed" });
      setDrawerOpen(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete story", variant: "destructive" });
    },
  });

  const activeStories = stories.filter((s) => new Date(s.expiresAt) > new Date());
  const expiredStories = stories.filter((s) => new Date(s.expiresAt) <= new Date());

  return (
    <div className="space-y-6 vv-trim-frame" data-testid="admin-content-page">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Image className="h-5 w-5 text-[var(--neon-cyan)]" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="total-stories-count">{stories.length}</div>
            <div className="text-xs text-[var(--text-muted)]">Total Stories</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="h-5 w-5 text-green-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="active-stories-count">{activeStories.length}</div>
            <div className="text-xs text-[var(--text-muted)]">Active Stories</div>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Trash2 className="h-5 w-5 text-gray-400" />
            </div>
            <div className="text-2xl font-bold text-[var(--text-1)]" data-testid="expired-stories-count">{expiredStories.length}</div>
            <div className="text-xs text-[var(--text-muted)]">Expired</div>
          </CardContent>
        </Card>
      </div>

      <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
        <CardHeader>
          <CardTitle className="text-[var(--text-1)]">Story Management</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <Loader2 className="h-8 w-8 mx-auto mb-4 animate-spin" />
              <p>Loading stories...</p>
            </div>
          ) : stories.length === 0 ? (
            <div className="text-center py-12 text-[var(--text-muted)]">
              <Image className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>No stories found</p>
              <p className="text-sm mt-2">User stories will appear here</p>
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <Table data-testid="stories-table">
                <TableHeader>
                  <TableRow className="border-[var(--border-soft)]">
                    <TableHead className="text-[var(--text-muted)]">Preview</TableHead>
                    <TableHead className="text-[var(--text-muted)]">User</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Caption</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Status</TableHead>
                    <TableHead className="text-[var(--text-muted)]">Expires</TableHead>
                    <TableHead className="w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stories.map((story) => {
                    const isActive = new Date(story.expiresAt) > new Date();
                    return (
                      <TableRow
                        key={story.id}
                        className="border-[var(--border-soft)] hover:bg-[var(--border-soft)]/30"
                      >
                        <TableCell>
                          <div className="h-12 w-12 rounded-lg bg-[var(--border-soft)] overflow-hidden">
                            {story.imageUrl && (
                              <img
                                src={story.imageUrl}
                                alt="Story"
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <User className="h-4 w-4 text-[var(--text-muted)]" />
                            <span className="text-[var(--text-1)]">{story.authorDisplayName || story.authorUsername || `User #${story.userId}`}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-[var(--text-muted)] max-w-[200px] truncate">
                          {story.caption || "-"}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={isActive 
                              ? "bg-green-900/20 text-green-400 border-green-500/30" 
                              : "bg-gray-900/20 text-gray-400 border-gray-500/30"}
                          >
                            {isActive ? "Active" : "Expired"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-[var(--text-muted)]">
                          {new Date(story.expiresAt).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedStory(story);
                                setDrawerOpen(true);
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-400 hover:text-red-300"
                              onClick={() => deleteStoryMutation.mutate(story.id)}
                              disabled={deleteStoryMutation.isPending}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          className="w-full sm:w-[540px] bg-[var(--surface-1)] border-[var(--border-soft)] p-0"
          data-testid="admin-story-drawer"
        >
          {selectedStory && (
            <>
              <SheetHeader className="p-6 border-b border-[var(--border-soft)]">
                <SheetTitle className="text-[var(--text-1)]">Story Details</SheetTitle>
              </SheetHeader>

              <ScrollArea className="h-[calc(100vh-10rem)]">
                <div className="p-6 space-y-4">
                  {selectedStory.imageUrl && (
                    <div className="aspect-[9/16] max-h-[400px] rounded-xl overflow-hidden bg-[var(--border-soft)]">
                      <img
                        src={selectedStory.imageUrl}
                        alt="Story"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-4">
                    <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                      <div className="text-xs text-[var(--text-muted)] mb-1">Story ID</div>
                      <div className="text-[var(--text-1)] font-mono">{selectedStory.id}</div>
                    </div>
                    <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                      <div className="text-xs text-[var(--text-muted)] mb-1">User</div>
                      <div className="text-[var(--text-1)]">{selectedStory.authorDisplayName || selectedStory.authorUsername || `User #${selectedStory.userId}`}</div>
                    </div>
                  </div>

                  <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                    <div className="text-xs text-[var(--text-muted)] mb-1">Caption</div>
                    <div className="text-[var(--text-1)]">{selectedStory.caption || "No caption"}</div>
                  </div>

                  <div className="vv-glass-v3 vv-glass-card p-4" data-glass="true">
                    <div className="text-xs text-[var(--text-muted)] mb-1">Expires At</div>
                    <div className="text-[var(--text-1)]">{new Date(selectedStory.expiresAt).toLocaleString()}</div>
                  </div>

                  <Button
                    variant="destructive"
                    className="w-full"
                    onClick={() => deleteStoryMutation.mutate(selectedStory.id)}
                    disabled={deleteStoryMutation.isPending}
                  >
                    {deleteStoryMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4 mr-2" />
                    )}
                    Delete Story
                  </Button>
                </div>
              </ScrollArea>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
