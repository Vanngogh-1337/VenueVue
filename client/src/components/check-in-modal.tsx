import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { checkIn } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

interface CheckInModalProps {
  show: boolean;
  onClose: () => void;
  venueId: number;
  venueName: string;
  onSuccess: () => void;
}

export default function CheckInModal({ 
  show, 
  onClose, 
  venueId, 
  venueName, 
  onSuccess 
}: CheckInModalProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    status: '',
    tag: null as string | null,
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
    
    setIsSubmitting(true);
    try {
      await checkIn({
        status: formData.status || "Just hanging out",
        tag: formData.tag || null,
        venueId,
      });
      
      onSuccess();
      // Reset form
      setFormData({
        status: '',
        tag: null,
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Check in to {venueName}</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Display name removed - will use authenticated username instead */}
          
          <div>
            <Label htmlFor="status">Status Message</Label>
            <Input
              id="status"
              name="status"
              value={formData.status}
              onChange={handleChange}
              placeholder="What brings you here?"
              className="w-full mt-1"
            />
          </div>
          
          <div>
            <Label htmlFor="tag">Tag</Label>
            <Select 
              value={formData.tag || "none"} 
              onValueChange={handleTagChange}
            >
              <SelectTrigger id="tag" className="w-full mt-1">
                <SelectValue placeholder="Select a tag (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="Networking">Networking</SelectItem>
                <SelectItem value="Single">Single</SelectItem>
                <SelectItem value="New in Town">New in Town</SelectItem>
                <SelectItem value="Local">Local</SelectItem>
                <SelectItem value="Tourist">Tourist</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Button 
            type="submit" 
            className="w-full bg-primary hover:bg-primary/90 text-white font-medium py-3 px-4 rounded-lg"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Checking in..." : "Check In"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
