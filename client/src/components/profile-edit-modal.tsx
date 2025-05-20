import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { checkIn } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { CheckIn } from "@shared/schema";

interface ProfileEditModalProps {
  show: boolean;
  onClose: () => void;
  currentUser: CheckIn;
  onSuccess: () => void;
}

export default function ProfileEditModal({ 
  show, 
  onClose, 
  currentUser, 
  onSuccess 
}: ProfileEditModalProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    displayName: currentUser.displayName,
    status: currentUser.status,
    tag: currentUser.tag as string | null,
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
    
    if (!formData.displayName) {
      toast({
        title: "Error",
        description: "Display name is required",
        variant: "destructive",
      });
      return;
    }
    
    setIsSubmitting(true);
    try {
      // Use the same check-in API but with updated values
      await checkIn({
        displayName: formData.displayName,
        status: formData.status || "Just hanging out",
        tag: formData.tag || null,
        venueId: currentUser.venueId,
      });
      
      toast({
        title: "Success",
        description: "Your profile has been updated successfully",
        variant: "default",
      });
      
      onSuccess();
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update profile. Please try again.",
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
          <DialogTitle>Edit Your Profile</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="displayName">Display Name</Label>
            <Input
              id="displayName"
              name="displayName"
              value={formData.displayName}
              onChange={handleChange}
              required
              className="w-full mt-1"
            />
          </div>
          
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
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
