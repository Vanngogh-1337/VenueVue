import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { EmptyState } from "@/components/ui/empty-state";
import SettingsLayout from "@/components/layouts/settings-layout";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Database,
  HardDrive,
  Trash2,
  Download,
  Image,
  Loader2,
  FileJson,
} from "lucide-react";
import type { User as UserType, Story, UserMedia } from "@shared/schema";

interface UserStory {
  id: number;
  imageUrl: string;
  caption?: string;
  createdAt: string;
  mediaType?: string;
}

export default function DataSettings() {
  const { toast } = useToast();
  const [deleteStoryId, setDeleteStoryId] = useState<number | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const { data: authData, isLoading: isLoadingUser } = useQuery<{ success: boolean; user: UserType }>({
    queryKey: ['/api/auth/user'],
  });

  const userProfile = authData?.user;

  const { data: storiesData, isLoading: isLoadingStories } = useQuery<UserStory[]>({
    queryKey: ['/api/stories', { userId: userProfile?.id }],
    queryFn: async () => {
      if (!userProfile?.id) return [];
      const res = await fetch(`/api/stories?userId=${userProfile.id}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!userProfile?.id,
  });

  const { data: userMediaData } = useQuery<{ success: boolean; media: UserMedia[] }>({
    queryKey: ['/api/users/me/media'],
    enabled: !!userProfile?.id,
  });

  const userStories = storiesData || [];
  const userGallery = userMediaData?.media || [];
  const legacyGallery = userProfile?.photoGallery || [];
  const allMedia = [
    ...userGallery.map((m) => ({ id: `media-${m.id}`, type: m.type || 'image', imageUrl: m.url, mediaId: m.id })),
    ...legacyGallery
      .filter(url => !userGallery.some(m => m.url === url))
      .map((url, i) => ({ id: `gallery-${i}`, type: 'gallery', imageUrl: url })),
    ...userStories.map(s => ({ id: `story-${s.id}`, type: s.mediaType === 'video' ? 'video' : 'story', imageUrl: s.imageUrl, storyId: s.id })),
  ];

  const mockStorageUsed = 24.5;
  const mockStorageLimit = 100;
  const storagePercentage = (mockStorageUsed / mockStorageLimit) * 100;

  const mockCacheSize = 12.3;

  const deleteStoryMutation = useMutation({
    mutationFn: async (storyId: number) => {
      const res = await apiRequest('DELETE', `/api/stories/${storyId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      toast({
        title: "Media Deleted",
        description: "The media has been removed successfully.",
      });
      setDeleteStoryId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete media. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleClearCache = async () => {
    setIsClearing(true);
    try {
      if ('caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }
      localStorage.removeItem('vv-cache');
      sessionStorage.clear();
      
      await new Promise(resolve => setTimeout(resolve, 500));
      
      toast({
        title: "Cache Cleared",
        description: "All cached data has been removed successfully.",
      });
    } catch (error) {
      toast({
        title: "Clear Failed",
        description: "Failed to clear cache. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsClearing(false);
    }
  };

  const handleExportData = async () => {
    if (!userProfile) {
      toast({
        title: "Export Failed",
        description: "Unable to export data. Please try again.",
        variant: "destructive",
      });
      return;
    }

    setIsExporting(true);
    try {
      const exportData = {
        exportedAt: new Date().toISOString(),
        user: {
          id: userProfile.id,
          username: userProfile.username,
          displayName: userProfile.displayName,
          email: userProfile.email,
          bio: userProfile.bio,
          city: userProfile.city,
          occupation: userProfile.occupation,
          company: userProfile.company,
          education: userProfile.education,
          age: userProfile.age,
          interests: userProfile.interests,
          lookingFor: userProfile.lookingFor,
          profileModes: userProfile.profileModes,
          languages: userProfile.languages,
          citiesTraveled: userProfile.citiesTraveled,
          favoriteMusic: userProfile.favoriteMusic,
          funFact: userProfile.funFact,
          relationshipStatus: userProfile.relationshipStatus,
          profilePictureUrl: userProfile.profilePictureUrl,
          photoGallery: userProfile.photoGallery,
        },
        stories: userStories,
        settings: {
          profileVisibility: userProfile.profileVisibility,
          ghostMode: userProfile.ghostMode,
          followerApprovalRequired: userProfile.followerApprovalRequired,
          datingMode: userProfile.datingMode,
        },
      };

      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `venuevue-data-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: "Export Complete",
        description: "Your data has been downloaded successfully.",
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Failed to export your data. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteMedia = (item: typeof allMedia[0]) => {
    if (item.type === 'story' && 'storyId' in item) {
      setDeleteStoryId(item.storyId as number);
    } else {
      toast({
        title: "Cannot Delete",
        description: "Gallery photos can be removed from your profile settings.",
        variant: "destructive",
      });
    }
  };

  if (isLoadingUser) {
    return (
      <SettingsLayout>
        <div className="space-y-6">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </SettingsLayout>
    );
  }

  return (
    <SettingsLayout>
      <div className="space-y-6">
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <HardDrive className="h-5 w-5 text-[var(--neon-cyan)]" />
            Storage Usage
          </h2>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-white">Media Storage</p>
                <p className="text-xs text-[var(--text-3)]">
                  {mockStorageUsed.toFixed(1)} MB of {mockStorageLimit} MB used
                </p>
              </div>
              <span className="text-sm font-medium text-[var(--neon-cyan)]">
                {storagePercentage.toFixed(0)}%
              </span>
            </div>
            
            <Progress 
              value={storagePercentage} 
              className="h-3 bg-[var(--surface-3)]"
            />
            
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-4 text-xs text-[var(--text-3)]">
                <span className="flex items-center gap-1">
                  <Image className="h-3 w-3" />
                  Photos: {userGallery.length}
                </span>
                <span className="flex items-center gap-1">
                  <Database className="h-3 w-3" />
                  Stories: {userStories.length}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Database className="h-5 w-5 text-[var(--neon-cyan)]" />
            Cache Management
          </h2>
          
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Cached Data</p>
              <p className="text-xs text-[var(--text-3)]">
                Estimated size: ~{mockCacheSize.toFixed(1)} MB
              </p>
            </div>
            <Button
              onClick={handleClearCache}
              disabled={isClearing}
              variant="outline"
              className="border-[var(--neon-cyan)]/30 text-[var(--neon-cyan)] hover:bg-[var(--neon-cyan)]/10"
            >
              {isClearing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Clearing...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Clear Cache
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Download className="h-5 w-5 text-[var(--neon-cyan)]" />
            Export Data
          </h2>
          
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-white">Download Your Data</p>
              <p className="text-xs text-[var(--text-3)]">
                Export all your profile data, stories, and settings as JSON
              </p>
            </div>
            <Button
              onClick={handleExportData}
              disabled={isExporting}
              className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/90"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <FileJson className="h-4 w-4 mr-2" />
                  Export My Data
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <Image className="h-5 w-5 text-[var(--neon-cyan)]" />
            Manage Uploaded Media
          </h2>
          
          {isLoadingStories ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="aspect-square rounded-lg" />
              ))}
            </div>
          ) : allMedia.length === 0 ? (
            <EmptyState
              icon={<Image className="h-12 w-12" />}
              title="No media uploaded"
              description="Your photos and stories will appear here once you upload them."
              size="sm"
            />
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {allMedia.map((item) => (
                <div 
                  key={item.id}
                  className="relative aspect-square rounded-lg overflow-hidden group"
                >
                  {item.type === 'video' || item.imageUrl?.match(/\.(mp4|webm|mov)$/i) ? (
                    <video
                      src={item.imageUrl}
                      className="w-full h-full object-cover"
                      muted
                      playsInline
                      preload="metadata"
                      onLoadedData={(e) => { e.currentTarget.currentTime = 0.5; }}
                    />
                  ) : (
                    <img
                      src={item.imageUrl}
                      alt="Uploaded media"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const target = e.currentTarget;
                        target.onerror = null;
                        target.src = `https://api.dicebear.com/7.x/shapes/svg?seed=${item.id}`;
                      }}
                    />
                  )}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <Button
                      size="sm"
                      variant="destructive"
                      className="bg-red-600 hover:bg-red-700"
                      onClick={() => handleDeleteMedia(item)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {(item.type === 'story' || item.type === 'video') && (
                    <div className="absolute top-1 left-1 px-1.5 py-0.5 bg-black/50 rounded text-[10px] text-white">
                      {item.type === 'video' ? 'Video' : 'Story'}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={deleteStoryId !== null} onOpenChange={(open) => !open && setDeleteStoryId(null)}>
        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Delete Media?</AlertDialogTitle>
            <AlertDialogDescription className="text-[var(--text-2)]">
              Are you sure you want to delete this media? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-2)]">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteStoryId && deleteStoryMutation.mutate(deleteStoryId)}
              className="bg-red-600 text-white hover:bg-red-700"
              disabled={deleteStoryMutation.isPending}
            >
              {deleteStoryMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsLayout>
  );
}
