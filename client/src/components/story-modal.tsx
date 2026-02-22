import { useState, useRef, useCallback, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Camera, Upload, X, Sparkles, ImagePlus, Pencil, Film, Loader2, Volume2, Play, Pause } from "lucide-react";
import { createStory } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { featureFlags } from '@/lib/featureFlags';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useActor } from '@/contexts/ActorContext';
import { validateMedia, isVideoFile, formatDuration, formatFileSize } from '@/lib/mediaUtils';
import { uploadMedia } from '@/lib/mediaService';
import PhotoEditor from '@/components/photo-editor';
import { ScrollHintWrapper } from '@/components/ui/ScrollHintWrapper';

interface StoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  venueId: number;
}

export default function StoryModal({ isOpen, onClose, venueId }: StoryModalProps) {
  const { actor, availableVenues, setActor } = useActor();
  const [postAs, setPostAs] = useState<'user' | 'venue'>('user');
  const [postAsVenueId, setPostAsVenueId] = useState<number | undefined>(undefined);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isVideo, setIsVideo] = useState(false);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [audioMode, setAudioMode] = useState<'original' | 'muted' | 'song'>('original');
  const [audioVolume, setAudioVolume] = useState(100);
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [privacy, setPrivacy] = useState<'public' | 'followers' | 'private'>('public');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const privacyScrollRef = useRef<HTMLDivElement>(null);
  const audioScrollRef = useRef<HTMLDivElement>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [showPlayPauseIcon, setShowPlayPauseIcon] = useState(false);
  const { toast } = useToast();

  const handleVideoToggle = useCallback(() => {
    if (!featureFlags.storyEditorActionScrollV1) return;
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play();
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
    setShowPlayPauseIcon(true);
  }, []);

  useEffect(() => {
    if (!showPlayPauseIcon) return;
    const t = setTimeout(() => setShowPlayPauseIcon(false), 600);
    return () => clearTimeout(t);
  }, [showPlayPauseIcon]);

  useEffect(() => {
    if (actor.type === 'venue' && actor.venueId && availableVenues.some(v => v.venueId === actor.venueId)) {
      setPostAs('venue');
      setPostAsVenueId(actor.venueId);
    } else if (venueId && availableVenues.some(v => v.venueId === venueId)) {
      setPostAs('venue');
      setPostAsVenueId(venueId);
    } else {
      setPostAs('user');
      setPostAsVenueId(undefined);
    }
  }, [venueId, availableVenues, actor]);

  const validateStoryMedia = (file: File): Promise<boolean> => {
    return new Promise((resolve) => {
      if (file.type.startsWith('video/')) {
        const video = document.createElement('video');
        video.preload = 'metadata';
        video.onloadedmetadata = () => {
          URL.revokeObjectURL(video.src);
          if (video.duration > 60) {
            toast({ title: 'Video too long', description: `Stories max is 60s. Your video is ${Math.ceil(video.duration)}s.`, variant: 'destructive' });
            resolve(false);
          } else {
            resolve(true);
          }
        };
        video.onerror = () => {
          URL.revokeObjectURL(video.src);
          toast({ title: 'Invalid video', description: 'Could not read video file.', variant: 'destructive' });
          resolve(false);
        };
        video.src = URL.createObjectURL(file);
      } else {
        resolve(true);
      }
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type.startsWith('video/')) {
        if (featureFlags.enableMediaStackV1) {
          const result = await validateMedia(file, 'story');
          if (!result.valid) {
            toast({
              title: "Invalid File",
              description: result.error || "File validation failed",
              variant: "destructive",
            });
            return;
          }
          if (result.warning) {
            toast({
              title: "Heads up",
              description: result.warning,
              variant: "default",
            });
          }
          setVideoDuration(result.duration ?? null);
        } else {
          const valid = await validateStoryMedia(file);
          if (!valid) return;
          const video = document.createElement('video');
          video.preload = 'metadata';
          video.onloadedmetadata = () => {
            setVideoDuration(video.duration);
            URL.revokeObjectURL(video.src);
          };
          video.src = URL.createObjectURL(file);
        }
        setIsVideo(true);
        setSelectedImage(file);
        const url = URL.createObjectURL(file);
        setImagePreview(url);
        return;
      }

      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid File",
          description: "Please select an image or video file",
          variant: "destructive",
        });
        return;
      }
      
      setIsVideo(false);
      setVideoDuration(null);
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onload = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleClearImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setIsVideo(false);
    setVideoDuration(null);
    setAudioMode('original');
    setAudioVolume(100);
    setSelectedSongId(null);
    setPrivacy('public');
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleEditorSave = (editedBlob: Blob) => {
    const editedFile = new File([editedBlob], selectedImage?.name || 'edited.jpg', {
      type: editedBlob.type || 'image/jpeg',
    });
    setSelectedImage(editedFile);
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(editedFile);
    setShowEditor(false);
  };

  const handleSubmit = async () => {
    if (!selectedImage) {
      toast({
        title: "No Media Selected",
        description: "Please select a photo or video for your story",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("media", selectedImage);
      if (caption) formData.append("caption", caption);
      formData.append("venueId", String(venueId));
      formData.append("mediaType", isVideo ? "video" : "image");
      formData.append("authorType", postAs);
      if (postAs === 'venue' && postAsVenueId) {
        formData.append("authorVenueId", String(postAsVenueId));
      }
      if (isVideo && videoDuration !== null) {
        formData.append("videoDuration", String(Math.ceil(videoDuration)));
      }
      formData.append("privacy", privacy);
      formData.append("audioMode", audioMode);
      formData.append("audioVolume", String(audioVolume));
      if (selectedSongId) formData.append("songId", selectedSongId);

      const uploadRes = await fetch("/api/stories", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!uploadRes.ok) {
        const errData = await uploadRes.json().catch(() => ({}));
        throw new Error(errData.message || `Upload failed (${uploadRes.status})`);
      }

      const result = await uploadRes.json();
      if (!result.success) {
        throw new Error(result.message || "Story creation failed");
      }

      toast({
        title: isVideo ? "Story Uploading" : "Story Posted!",
        description: isVideo ? "Your video story is being processed. It will appear shortly." : "Your Tonight's Look is now live for 24 hours",
        variant: "default",
      });

      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      
      setSelectedImage(null);
      setImagePreview(null);
      setIsVideo(false);
      setVideoDuration(null);
      setCaption("");
      onClose();
    } catch (error: any) {
      console.error("Error posting story:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to post your story. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (!isUploading) {
      setSelectedImage(null);
      setImagePreview(null);
      setIsVideo(false);
      setVideoDuration(null);
      setCaption("");
      setAudioMode('original');
      setAudioVolume(100);
      setSelectedSongId(null);
      setPrivacy('public');
      onClose();
    }
  };

  if (showEditor && selectedImage && !isVideo) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-auto">
          <PhotoEditor
            imageFile={selectedImage}
            onSave={handleEditorSave}
            onCancel={() => setShowEditor(false)}
          />
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Tonight's Look
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept="image/*,video/*"
            className="hidden"
          />
          <input
            type="file"
            ref={cameraInputRef}
            onChange={handleFileSelect}
            accept="image/*"
            capture="environment"
            className="hidden"
          />

          {imagePreview ? (
            <div className="relative">
              {isVideo ? (
                <>
                  <video
                    ref={featureFlags.storyEditorActionScrollV1 ? videoRef : undefined}
                    src={imagePreview}
                    className="w-full h-64 object-cover rounded-xl"
                    muted
                    playsInline
                    autoPlay
                    loop
                    {...(featureFlags.storyEditorActionScrollV1 ? {
                      'data-testid': 'story-editor-preview-toggle',
                      onClick: handleVideoToggle,
                      style: { cursor: 'pointer' },
                    } : {})}
                  />
                  {featureFlags.storyEditorActionScrollV1 && showPlayPauseIcon && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                      <div className="bg-black/50 rounded-full p-3 animate-fade-out">
                        {isPlaying ? <Play className="h-8 w-8 text-white" /> : <Pause className="h-8 w-8 text-white" />}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full h-64 object-cover rounded-xl"
                />
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearImage}
                className="absolute top-2 right-2 bg-black/50 hover:bg-black/70 text-white rounded-full h-8 w-8 p-0"
              >
                <X className="h-4 w-4" />
              </Button>
              {isVideo && videoDuration !== null && (
                <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1">
                  <Film className="h-3 w-3" />
                  {formatDuration(Math.ceil(videoDuration))}
                </div>
              )}
              {isVideo && selectedImage && (
                <div className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-1 rounded-full">
                  {formatFileSize(selectedImage.size)}
                </div>
              )}
              {!isVideo && featureFlags.enableMediaStackV1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowEditor(true)}
                  className="absolute top-2 left-2 bg-black/50 hover:bg-black/70 text-white rounded-full h-8 w-8 p-0"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
            </div>
          ) : (
            <div className="w-full h-64 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl flex flex-col items-center justify-center gap-4">
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary/20 to-teal-500/20 flex items-center justify-center">
                <Camera className="h-8 w-8 text-primary" />
              </div>
              <div className="text-center">
                <p className="font-medium text-gray-700 dark:text-gray-300">Upload Your Look</p>
                <p className="text-sm text-gray-500 mb-3">Share what you're wearing tonight</p>
              </div>
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => cameraInputRef.current?.click()}
                  className="gap-2"
                >
                  <Camera className="h-4 w-4" />
                  Take Photo
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-2"
                >
                  <ImagePlus className="h-4 w-4" />
                  {featureFlags.enableMediaStackV1 ? "Choose Media" : "Choose Photo"}
                </Button>
              </div>
            </div>
          )}

          {/* Privacy & Venue Tag Controls */}
          {featureFlags.storyEditorActionScrollV1 ? (
            <ScrollHintWrapper scrollRef={privacyScrollRef as React.RefObject<HTMLElement>} hintTestId="story-editor-action-scrollhint">
              <div
                data-testid="story-editor-action-row"
                className="space-y-3 p-3 rounded-xl bg-muted/30"
                style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground flex-shrink-0">Privacy</span>
                  <div
                    ref={privacyScrollRef}
                    className="flex gap-1 overflow-x-auto overflow-y-hidden scrollbar-hide"
                    style={{ WebkitOverflowScrolling: 'touch', flexWrap: 'nowrap' }}
                  >
                    {(['public', 'followers', 'private'] as const).map(p => (
                      <button
                        key={p}
                        onClick={() => setPrivacy(p)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap flex-shrink-0 ${
                          privacy === p ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                        }`}
                      >
                        {p === 'public' ? '🌍 Public' : p === 'followers' ? '👥 Followers' : '🔒 Private'}
                      </button>
                    ))}
                  </div>
                </div>

                {venueId > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">Tagged Venue</span>
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
                      Venue #{venueId}
                    </span>
                  </div>
                )}
              </div>
            </ScrollHintWrapper>
          ) : (
            <div className="space-y-3 p-3 rounded-xl bg-muted/30">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Privacy</span>
                <div className="flex gap-1">
                  {(['public', 'followers', 'private'] as const).map(p => (
                    <button
                      key={p}
                      onClick={() => setPrivacy(p)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        privacy === p ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      {p === 'public' ? '🌍 Public' : p === 'followers' ? '👥 Followers' : '🔒 Private'}
                    </button>
                  ))}
                </div>
              </div>

              {venueId > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">Tagged Venue</span>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
                    Venue #{venueId}
                  </span>
                </div>
              )}
            </div>
          )}

          {isVideo && imagePreview && featureFlags.storyEditorActionScrollV1 && (
            <ScrollHintWrapper scrollRef={audioScrollRef as React.RefObject<HTMLElement>}>
              <div className="space-y-3 p-3 rounded-xl bg-muted/30">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground flex-shrink-0">Audio</span>
                  <div
                    ref={audioScrollRef}
                    className="flex gap-1 overflow-x-auto overflow-y-hidden scrollbar-hide"
                    style={{ WebkitOverflowScrolling: 'touch', flexWrap: 'nowrap' }}
                  >
                    {(['original', 'muted'] as const).map(mode => (
                      <button
                        key={mode}
                        onClick={() => setAudioMode(mode)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap flex-shrink-0 ${
                          audioMode === mode ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                        }`}
                      >
                        {mode === 'original' ? 'Original' : 'Muted'}
                      </button>
                    ))}
                  </div>
                </div>
                {audioMode === 'original' && (
                  <div className="flex items-center gap-3">
                    <Volume2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={audioVolume}
                      onChange={(e) => setAudioVolume(parseInt(e.target.value))}
                      className="flex-1 h-1 accent-primary cursor-pointer"
                    />
                    <span className="text-xs text-muted-foreground w-8 text-right">{audioVolume}%</span>
                  </div>
                )}
              </div>
            </ScrollHintWrapper>
          )}

          {isVideo && imagePreview && !featureFlags.storyEditorActionScrollV1 && (
            <div className="space-y-3 p-3 rounded-xl bg-muted/30">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-foreground">Audio</span>
                <div className="flex gap-1">
                  {(['original', 'muted'] as const).map(mode => (
                    <button
                      key={mode}
                      onClick={() => setAudioMode(mode)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        audioMode === mode ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      {mode === 'original' ? 'Original' : 'Muted'}
                    </button>
                  ))}
                </div>
              </div>
              {audioMode === 'original' && (
                <div className="flex items-center gap-3">
                  <Volume2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={audioVolume}
                    onChange={(e) => setAudioVolume(parseInt(e.target.value))}
                    className="flex-1 h-1 accent-primary cursor-pointer"
                  />
                  <span className="text-xs text-muted-foreground w-8 text-right">{audioVolume}%</span>
                </div>
              )}
            </div>
          )}

          {featureFlags.venueActorV1 && availableVenues.length > 0 && (
            <div className="flex items-center gap-2 px-1">
              <span className="text-xs text-white/60 whitespace-nowrap">Post as:</span>
              <Select
                value={postAs === 'venue' && postAsVenueId ? `venue_${postAsVenueId}` : 'user'}
                onValueChange={(val) => {
                  if (val === 'user') {
                    setPostAs('user');
                    setPostAsVenueId(undefined);
                    setActor({ type: 'user' });
                  } else {
                    const vid = parseInt(val.replace('venue_', ''));
                    const venue = availableVenues.find(v => v.venueId === vid);
                    setPostAs('venue');
                    setPostAsVenueId(vid);
                    setActor({ type: 'venue', venueId: vid, venueName: venue?.venueName });
                  }
                }}
              >
                <SelectTrigger className="h-8 bg-white/5 border-white/10 text-white text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-black/90 border-white/10">
                  <SelectItem value="user" className="text-white text-xs">Me (Personal)</SelectItem>
                  {availableVenues.map(v => (
                    <SelectItem key={v.venueId} value={`venue_${v.venueId}`} className="text-white text-xs">
                      {v.venueName} ({v.role})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Textarea
              placeholder="Add a caption (optional)..."
              value={caption}
              onChange={(e) => setCaption(e.target.value.slice(0, 200))}
              className="resize-none"
              rows={2}
            />
            <p className="text-xs text-gray-500 text-right">{caption.length}/200</p>
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={isUploading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!selectedImage || isUploading}
              className="flex-1 bg-gradient-to-r from-primary to-teal-500 hover:from-primary/90 hover:to-teal-500/90"
            >
              {isUploading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Uploading...
                </span>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Post Story
                </>
              )}
            </Button>
          </div>

          <p className="text-xs text-center text-gray-500">
            Stories expire after 24 hours
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
