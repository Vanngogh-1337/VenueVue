import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { checkIn, updateUserProfile } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { CheckIn, User } from "@shared/schema";
import { X, Plus } from "lucide-react";

interface ProfileEditModalProps {
  show: boolean;
  onClose: () => void;
  currentUser: User | null;
  currentCheckIn?: CheckIn | null;
  onSuccess: () => void;
}

const INTEREST_OPTIONS = ['music', 'fitness', 'tech', 'art', 'travel', 'nightlife', 'food'];
const LOOKING_FOR_OPTIONS = ['Dating', 'Networking', 'Partying', 'Exploring', 'Studying'];

export default function ProfileEditModal({ 
  show, 
  onClose, 
  currentUser,
  currentCheckIn,
  onSuccess 
}: ProfileEditModalProps) {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [profileData, setProfileData] = useState({
    profilePictureUrl: '',
    bio: '',
    interests: [] as string[],
    lookingFor: [] as string[],
    occupation: '',
    company: '',
    age: '',
    city: '',
    photoGallery: [] as string[],
  });
  
  const [checkInData, setCheckInData] = useState({
    status: '',
    tag: null as string | null,
  });

  const [newPhotoUrl, setNewPhotoUrl] = useState('');

  useEffect(() => {
    if (currentUser) {
      setProfileData({
        profilePictureUrl: currentUser.profilePictureUrl || '',
        bio: currentUser.bio || '',
        interests: currentUser.interests || [],
        lookingFor: currentUser.lookingFor || [],
        occupation: currentUser.occupation || '',
        company: currentUser.company || '',
        age: currentUser.age?.toString() || '',
        city: currentUser.city || '',
        photoGallery: currentUser.photoGallery || [],
      });
    }
    if (currentCheckIn) {
      setCheckInData({
        status: currentCheckIn.status || '',
        tag: currentCheckIn.tag || null,
      });
    }
  }, [currentUser, currentCheckIn]);

  const toggleInterest = (interest: string) => {
    setProfileData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : [...prev.interests, interest]
    }));
  };

  const toggleLookingFor = (item: string) => {
    setProfileData(prev => ({
      ...prev,
      lookingFor: prev.lookingFor.includes(item)
        ? prev.lookingFor.filter(i => i !== item)
        : [...prev.lookingFor, item]
    }));
  };

  const addPhoto = () => {
    if (newPhotoUrl.trim() && profileData.photoGallery.length < 6) {
      setProfileData(prev => ({
        ...prev,
        photoGallery: [...prev.photoGallery, newPhotoUrl.trim()]
      }));
      setNewPhotoUrl('');
    }
  };

  const removePhoto = (index: number) => {
    setProfileData(prev => ({
      ...prev,
      photoGallery: prev.photoGallery.filter((_, i) => i !== index)
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await updateUserProfile({
        profilePictureUrl: profileData.profilePictureUrl || undefined,
        bio: profileData.bio || undefined,
        interests: profileData.interests.length > 0 ? profileData.interests : undefined,
        lookingFor: profileData.lookingFor.length > 0 ? profileData.lookingFor : undefined,
        occupation: profileData.occupation || undefined,
        company: profileData.company || undefined,
        age: profileData.age ? parseInt(profileData.age) : undefined,
        city: profileData.city || undefined,
        photoGallery: profileData.photoGallery.length > 0 ? profileData.photoGallery : undefined,
      });
      
      if (currentCheckIn && (checkInData.status !== currentCheckIn.status || checkInData.tag !== currentCheckIn.tag)) {
        await checkIn({
          status: checkInData.status || "Just hanging out",
          tag: checkInData.tag || null,
          venueId: currentCheckIn.venueId,
        });
      }
      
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
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Customize Your Profile</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Profile Picture */}
          <div>
            <Label htmlFor="profilePictureUrl">Profile Picture URL</Label>
            <Input
              id="profilePictureUrl"
              value={profileData.profilePictureUrl}
              onChange={(e) => setProfileData(prev => ({ ...prev, profilePictureUrl: e.target.value }))}
              placeholder="https://example.com/your-photo.jpg"
              className="w-full mt-1"
            />
            {profileData.profilePictureUrl && (
              <div className="mt-2 flex justify-center">
                <img
                  src={profileData.profilePictureUrl}
                  alt="Preview"
                  className="w-20 h-20 rounded-full object-cover border-2 border-gray-200"
                  onError={(e) => (e.currentTarget.style.display = 'none')}
                />
              </div>
            )}
          </div>

          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="age">Age</Label>
              <Input
                id="age"
                type="number"
                min="18"
                max="120"
                value={profileData.age}
                onChange={(e) => setProfileData(prev => ({ ...prev, age: e.target.value }))}
                placeholder="25"
                className="w-full mt-1"
              />
            </div>
            <div>
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                value={profileData.city}
                onChange={(e) => setProfileData(prev => ({ ...prev, city: e.target.value }))}
                placeholder="San Francisco"
                className="w-full mt-1"
              />
            </div>
          </div>

          {/* Bio */}
          <div>
            <Label htmlFor="bio">About Me</Label>
            <Textarea
              id="bio"
              value={profileData.bio}
              onChange={(e) => setProfileData(prev => ({ ...prev, bio: e.target.value }))}
              placeholder="Tell others about yourself..."
              className="w-full mt-1 resize-none"
              rows={3}
            />
          </div>

          {/* What I'm Here For */}
          <div>
            <Label>What I'm here for</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {LOOKING_FOR_OPTIONS.map((item) => (
                <Badge
                  key={item}
                  variant={profileData.lookingFor.includes(item) ? "default" : "outline"}
                  className={`cursor-pointer transition-colors ${
                    profileData.lookingFor.includes(item)
                      ? 'bg-primary hover:bg-primary/80'
                      : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                  onClick={() => toggleLookingFor(item)}
                >
                  {item}
                </Badge>
              ))}
            </div>
          </div>

          {/* Interests */}
          <div>
            <Label>Interests</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {INTEREST_OPTIONS.map((interest) => (
                <Badge
                  key={interest}
                  variant={profileData.interests.includes(interest) ? "default" : "outline"}
                  className={`cursor-pointer transition-colors capitalize ${
                    profileData.interests.includes(interest)
                      ? 'bg-primary hover:bg-primary/80'
                      : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                  onClick={() => toggleInterest(interest)}
                >
                  {interest}
                </Badge>
              ))}
            </div>
          </div>

          {/* Occupation */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="occupation">Occupation</Label>
              <Input
                id="occupation"
                value={profileData.occupation}
                onChange={(e) => setProfileData(prev => ({ ...prev, occupation: e.target.value }))}
                placeholder="Software Engineer"
                className="w-full mt-1"
              />
            </div>
            <div>
              <Label htmlFor="company">Company</Label>
              <Input
                id="company"
                value={profileData.company}
                onChange={(e) => setProfileData(prev => ({ ...prev, company: e.target.value }))}
                placeholder="Acme Inc"
                className="w-full mt-1"
              />
            </div>
          </div>

          {/* Photo Gallery */}
          <div>
            <Label>Photo Gallery (max 6)</Label>
            <div className="flex gap-2 mt-2">
              <Input
                value={newPhotoUrl}
                onChange={(e) => setNewPhotoUrl(e.target.value)}
                placeholder="https://example.com/photo.jpg"
                className="flex-1"
                disabled={profileData.photoGallery.length >= 6}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={addPhoto}
                disabled={!newPhotoUrl.trim() || profileData.photoGallery.length >= 6}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {profileData.photoGallery.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-3">
                {profileData.photoGallery.map((photo, index) => (
                  <div key={index} className="relative aspect-square">
                    <img
                      src={photo}
                      alt={`Gallery ${index + 1}`}
                      className="w-full h-full object-cover rounded-lg"
                      onError={(e) => (e.currentTarget.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23ddd" width="100" height="100"/><text fill="%23999" x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="12">Error</text></svg>')}
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Check-in Status (only if checked in) */}
          {currentCheckIn && (
            <div className="border-t pt-4 mt-4">
              <h4 className="font-medium mb-3">Check-in Status</h4>
              <div className="space-y-3">
                <div>
                  <Label htmlFor="status">Status Message</Label>
                  <Input
                    id="status"
                    value={checkInData.status}
                    onChange={(e) => setCheckInData(prev => ({ ...prev, status: e.target.value }))}
                    placeholder="What brings you here?"
                    className="w-full mt-1"
                  />
                </div>
                
                <div>
                  <Label htmlFor="tag">Tag</Label>
                  <Select 
                    value={checkInData.tag || "none"} 
                    onValueChange={(value) => setCheckInData(prev => ({ ...prev, tag: value === "none" ? null : value }))}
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
              </div>
            </div>
          )}
          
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
