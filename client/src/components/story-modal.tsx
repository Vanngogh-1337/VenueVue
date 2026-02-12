import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Camera, Upload, X, Sparkles, ImagePlus, Pencil, Film, Loader2 } from "lucide-react";
import { createStory } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { featureFlags } from '@/lib/featureFlags';
import { validateMedia, isVideoFile, formatDuration, formatFileSize } from '@/lib/mediaUtils';
import { uploadMedia } from '@/lib/mediaService';
import PhotoEditor from '@/components/photo-editor';

interface StoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  venueId: number;
}

export default function StoryModal({ isOpen, onClose, venueId }: StoryModalProps) {
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [isVideo, setIsVideo] = useState(false);
  const [videoDuration, setVideoDuration] = useState<number | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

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
          setVideoDuration(result.duration || null);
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
        title: "No Image Selected",
        description: "Please select an image for your story",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    try {
      if (featureFlags.enableMediaStackV1) {
        try {
          const mediaResult = await uploadMedia({
            file: selectedImage,
            context: 'story',
            caption: caption || undefined,
            venueId,
          });

          if (mediaResult.success && mediaResult.media) {
            await createStory(mediaResult.media.publicUrl, caption || undefined, venueId);

            toast({
              title: "Story Posted! ✨",
              description: "Your Tonight's Look is now live for 24 hours",
              variant: "default",
            });

            queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
            
            setSelectedImage(null);
            setImagePreview(null);
            setIsVideo(false);
            setVideoDuration(null);
            setCaption("");
            onClose();
            return;
          }
        } catch (mediaError) {
          console.warn("[StoryModal] Media stack upload failed, falling back to legacy upload:", mediaError);
        }
      }

      const formData = new FormData();
      formData.append("image", selectedImage);

      const uploadRes = await fetch("/api/upload/image", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!uploadRes.ok) {
        throw new Error("Failed to upload image");
      }

      const uploadData = await uploadRes.json();
      
      if (!uploadData.success || !uploadData.url) {
        throw new Error(uploadData.message || "Upload failed");
      }

      await createStory(uploadData.url, caption || undefined, venueId);

      toast({
        title: "Story Posted! ✨",
        description: "Your Tonight's Look is now live for 24 hours",
        variant: "default",
      });

      queryClient.invalidateQueries({ queryKey: ['/api/stories'] });
      
      setSelectedImage(null);
      setImagePreview(null);
      setIsVideo(false);
      setVideoDuration(null);
      setCaption("");
      onClose();
    } catch (error) {
      console.error("Error posting story:", error);
      toast({
        title: "Error",
        description: "Failed to post your story. Please try again.",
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
                <video
                  src={imagePreview}
                  className="w-full h-64 object-cover rounded-xl"
                  muted
                  playsInline
                  autoPlay
                  loop
                />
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
