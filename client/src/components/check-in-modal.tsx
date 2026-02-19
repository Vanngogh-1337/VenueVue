import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { checkIn } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useBeaconStore } from "@/lib/beaconStore";

const modeOptions = [
  { value: 'party', label: 'Party', emoji: '🎉', color: 'bg-pink-500' },
  { value: 'chill', label: 'Chill', emoji: '😎', color: 'bg-blue-500' },
  { value: 'network', label: 'Network', emoji: '💼', color: 'bg-purple-500' },
  { value: 'study', label: 'Study', emoji: '📚', color: 'bg-green-500' },
  { value: 'explore', label: 'Explore', emoji: '🧭', color: 'bg-orange-500' },
];

interface CheckInModalProps {
  show: boolean;
  onClose: () => void;
  venueId: number;
  venueName: string;
  placeId?: string | null;
  onSuccess: () => void;
}

export default function CheckInModal({ 
  show, 
  onClose, 
  venueId, 
  venueName, 
  placeId,
  onSuccess 
}: CheckInModalProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    status: '',
    tag: null as string | null,
    mode: 'chill',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleTagChange = (value: string) => {
    // Use null for "none" value, otherwise use the selected tag
    setFormData(prev => ({ ...prev, tag: value === "none" ? null : value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const sanitizedStatus = formData.status.trim();
    
    setIsSubmitting(true);
    try {
      await checkIn({
        status: sanitizedStatus || "Just hanging out",
        tag: formData.tag || null,
        mode: formData.mode,
        venueId,
      });

      const beaconState = useBeaconStore.getState();
      beaconState.setVenueId(venueId);
      if (placeId) {
        beaconState.setPlaceId(placeId);
      }
      
      onSuccess();
      // Reset form
      setFormData({
        status: '',
        tag: null,
        mode: 'chill',
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to check in. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={show} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md rounded-2xl border border-border/50 shadow-2xl animate-scale-in bg-background">
        <DialogHeader className="text-center pb-2">
          <DialogTitle className="text-xl font-bold">
            <span className="mr-2">📍</span>
            Check in to {venueName}
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">What's your vibe?</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {modeOptions.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, mode: mode.value }))}
                  className={`pixel-chip press-scale ${formData.mode === mode.value ? 'active' : ''}`}
                  data-mode={mode.value}
                >
                  <span>{mode.emoji}</span>
                  <span>{mode.label}</span>
                </button>
              ))}
            </div>
          </div>
          
          <div>
            <Label htmlFor="status" className="text-sm font-medium text-gray-700 dark:text-gray-300">Status Message</Label>
            <Input
              id="status"
              name="status"
              value={formData.status}
              onChange={handleChange}
              placeholder="What brings you here?"
              className="w-full mt-2 rounded-xl border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
          
          <div>
            <Label htmlFor="tag" className="text-sm font-medium text-gray-700 dark:text-gray-300">Social Tag</Label>
            <Select 
              value={formData.tag || "none"} 
              onValueChange={handleTagChange}
            >
              <SelectTrigger id="tag" className="w-full mt-2 rounded-xl border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-primary/20">
                <SelectValue placeholder="Select a tag (optional)" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="Networking">💼 Networking</SelectItem>
                <SelectItem value="Single">💕 Single</SelectItem>
                <SelectItem value="New in Town">🆕 New in Town</SelectItem>
                <SelectItem value="Local">🏠 Local</SelectItem>
                <SelectItem value="Tourist">✈️ Tourist</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Button 
            type="submit" 
            className="w-full vv-btn-glass-rgb text-white font-medium py-6 rounded-full shadow-lg press-scale"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Checking in..." : "Check In"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
