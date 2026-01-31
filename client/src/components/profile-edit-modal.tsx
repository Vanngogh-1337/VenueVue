import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { checkIn, updateUserProfile } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import type { CheckIn, User } from "@shared/schema";
import { X, Plus, MapPin, Globe, Music, ThumbsDown, Sparkles, User as UserIcon, Camera, Briefcase } from "lucide-react";
import ImageUpload from "./image-upload";

interface ProfileEditModalProps {
  show: boolean;
  onClose: () => void;
  currentUser: User | null;
  currentCheckIn?: CheckIn | null;
  onSuccess: () => void;
}

const INTEREST_OPTIONS = ['music', 'fitness', 'tech', 'art', 'travel', 'nightlife', 'food'];
const LOOKING_FOR_OPTIONS = ['Dating', 'Networking', 'Partying', 'Exploring', 'Studying'];
const PROFILE_MODE_OPTIONS = [
  { id: 'Dating', emoji: '💕' },
  { id: 'Academic', emoji: '📚' },
  { id: 'Business', emoji: '💼' },
  { id: 'Social', emoji: '🎉' },
];
const COMMON_LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Chinese', 'Japanese', 'Korean', 'Portuguese', 'Italian', 'Arabic', 'Hindi', 'Russian'];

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
    profileModes: [] as string[],
    citiesTraveled: [] as string[],
    languages: [] as string[],
    favoriteMusic: '',
    dislikes: '',
    funFact: '',
  });
  
  const [checkInData, setCheckInData] = useState({
    status: '',
    tag: null as string | null,
  });

  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newLanguage, setNewLanguage] = useState('');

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
        profileModes: currentUser.profileModes || [],
        citiesTraveled: currentUser.citiesTraveled || [],
        languages: currentUser.languages || [],
        favoriteMusic: currentUser.favoriteMusic || '',
        dislikes: currentUser.dislikes || '',
        funFact: currentUser.funFact || '',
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

  const toggleProfileMode = (mode: string) => {
    setProfileData(prev => ({
      ...prev,
      profileModes: prev.profileModes.includes(mode)
        ? prev.profileModes.filter(m => m !== mode)
        : [...prev.profileModes, mode]
    }));
  };

  const toggleLanguage = (language: string) => {
    setProfileData(prev => ({
      ...prev,
      languages: prev.languages.includes(language)
        ? prev.languages.filter(l => l !== language)
        : [...prev.languages, language]
    }));
  };

  const addPhoto = () => {
    if (newPhotoUrl.trim() && profileData.photoGallery.length < 9) {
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

  const addCity = () => {
    if (newCity.trim() && !profileData.citiesTraveled.includes(newCity.trim())) {
      setProfileData(prev => ({
        ...prev,
        citiesTraveled: [...prev.citiesTraveled, newCity.trim()]
      }));
      setNewCity('');
    }
  };

  const removeCity = (city: string) => {
    setProfileData(prev => ({
      ...prev,
      citiesTraveled: prev.citiesTraveled.filter(c => c !== city)
    }));
  };

  const addCustomLanguage = () => {
    if (newLanguage.trim() && !profileData.languages.includes(newLanguage.trim())) {
      setProfileData(prev => ({
        ...prev,
        languages: [...prev.languages, newLanguage.trim()]
      }));
      setNewLanguage('');
    }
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
        profileModes: profileData.profileModes.length > 0 ? profileData.profileModes : undefined,
        citiesTraveled: profileData.citiesTraveled.length > 0 ? profileData.citiesTraveled : undefined,
        languages: profileData.languages.length > 0 ? profileData.languages : undefined,
        favoriteMusic: profileData.favoriteMusic || undefined,
        dislikes: profileData.dislikes || undefined,
        funFact: profileData.funFact || undefined,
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
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Customize Your Profile</DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit}>
          <Tabs defaultValue="basic" className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="basic" className="text-xs sm:text-sm">
                <UserIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                Basic
              </TabsTrigger>
              <TabsTrigger value="about" className="text-xs sm:text-sm">
                <Sparkles className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                About
              </TabsTrigger>
              <TabsTrigger value="photos" className="text-xs sm:text-sm">
                <Camera className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                Photos
              </TabsTrigger>
            </TabsList>

            {/* Basic Tab */}
            <TabsContent value="basic" className="space-y-5">
              {/* Profile Picture */}
              <div>
                <Label>Profile Picture</Label>
                <ImageUpload
                  currentImage={profileData.profilePictureUrl}
                  onImageUploaded={(url) => setProfileData(prev => ({ ...prev, profilePictureUrl: url }))}
                  className="mt-2"
                />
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
                  <Label htmlFor="city">Current City</Label>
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

              {/* Profile Modes */}
              <div>
                <Label className="flex items-center mb-2">
                  Profile Modes
                  <span className="text-xs text-gray-500 ml-2">(What are you here for?)</span>
                </Label>
                <div className="flex flex-wrap gap-2">
                  {PROFILE_MODE_OPTIONS.map((mode) => (
                    <Badge
                      key={mode.id}
                      variant={profileData.profileModes.includes(mode.id) ? "default" : "outline"}
                      className={`cursor-pointer transition-all text-sm py-1.5 px-3 ${
                        profileData.profileModes.includes(mode.id)
                          ? 'bg-gradient-to-r from-pink-500 to-orange-500 text-white border-0 hover:opacity-90'
                          : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                      onClick={() => toggleProfileMode(mode.id)}
                    >
                      {mode.emoji} {mode.id}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* What I'm Here For */}
              <div>
                <Label>What I'm looking for</Label>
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
            </TabsContent>

            {/* About Tab */}
            <TabsContent value="about" className="space-y-5">
              {/* Languages */}
              <div>
                <Label className="flex items-center">
                  <span className="mr-2">🗣️</span>
                  Languages I Speak
                </Label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {COMMON_LANGUAGES.map((language) => (
                    <Badge
                      key={language}
                      variant={profileData.languages.includes(language) ? "default" : "outline"}
                      className={`cursor-pointer transition-colors ${
                        profileData.languages.includes(language)
                          ? 'bg-blue-500 hover:bg-blue-600 text-white'
                          : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                      onClick={() => toggleLanguage(language)}
                    >
                      {language}
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2 mt-2">
                  <Input
                    value={newLanguage}
                    onChange={(e) => setNewLanguage(e.target.value)}
                    placeholder="Add custom language"
                    className="flex-1"
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomLanguage())}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={addCustomLanguage}
                    disabled={!newLanguage.trim()}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Cities Traveled */}
              <div>
                <Label className="flex items-center">
                  <Globe className="h-4 w-4 mr-2 text-emerald-500" />
                  Cities I've Traveled To
                </Label>
                {profileData.citiesTraveled.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {profileData.citiesTraveled.map((city) => (
                      <Badge 
                        key={city} 
                        className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300 pr-1"
                      >
                        <MapPin className="h-3 w-3 mr-1" />
                        {city}
                        <button
                          type="button"
                          onClick={() => removeCity(city)}
                          className="ml-1 hover:text-red-500"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 mt-2">
                  <Input
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    placeholder="Add a city (e.g., Paris, Tokyo)"
                    className="flex-1"
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCity())}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={addCity}
                    disabled={!newCity.trim()}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Favorite Music */}
              <div>
                <Label htmlFor="favoriteMusic" className="flex items-center">
                  <Music className="h-4 w-4 mr-2 text-violet-500" />
                  Favorite Music
                </Label>
                <Textarea
                  id="favoriteMusic"
                  value={profileData.favoriteMusic}
                  onChange={(e) => setProfileData(prev => ({ ...prev, favoriteMusic: e.target.value }))}
                  placeholder="What genres or artists do you love? (e.g., Jazz, The Beatles, Lo-fi beats)"
                  className="w-full mt-1 resize-none"
                  rows={2}
                />
              </div>

              {/* What I Dislike */}
              <div>
                <Label htmlFor="dislikes" className="flex items-center">
                  <ThumbsDown className="h-4 w-4 mr-2 text-red-500" />
                  What I Dislike
                </Label>
                <Textarea
                  id="dislikes"
                  value={profileData.dislikes}
                  onChange={(e) => setProfileData(prev => ({ ...prev, dislikes: e.target.value }))}
                  placeholder="Pet peeves or things you're not into (e.g., Loud chewing, bad WiFi)"
                  className="w-full mt-1 resize-none"
                  rows={2}
                />
              </div>

              {/* Fun Fact */}
              <div>
                <Label htmlFor="funFact" className="flex items-center">
                  <Sparkles className="h-4 w-4 mr-2 text-purple-500" />
                  Fun Fact About Me
                </Label>
                <Textarea
                  id="funFact"
                  value={profileData.funFact}
                  onChange={(e) => setProfileData(prev => ({ ...prev, funFact: e.target.value }))}
                  placeholder="Share something unique about yourself! (e.g., I can solve a Rubik's cube in under 2 minutes)"
                  className="w-full mt-1 resize-none"
                  rows={2}
                />
              </div>
            </TabsContent>

            {/* Photos Tab */}
            <TabsContent value="photos" className="space-y-5">
              {/* Photo Gallery */}
              <div>
                <Label className="flex items-center justify-between">
                  <span>Photo Gallery</span>
                  <span className="text-xs text-gray-500">{profileData.photoGallery.length}/9 photos</span>
                </Label>
                <p className="text-xs text-gray-500 mt-1 mb-3">Add up to 9 photos to your profile grid</p>
                
                {profileData.photoGallery.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mb-4">
                    {profileData.photoGallery.map((photo, index) => (
                      <div key={index} className="relative aspect-square group">
                        <img
                          src={photo}
                          alt={`Gallery ${index + 1}`}
                          className="w-full h-full object-cover rounded-lg"
                          onError={(e) => (e.currentTarget.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect fill="%23374151" width="100" height="100"/><text fill="%239CA3AF" x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-size="10">Error</text></svg>')}
                        />
                        <button
                          type="button"
                          onClick={() => removePhoto(index)}
                          className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                
                <div className="flex gap-2">
                  <Input
                    value={newPhotoUrl}
                    onChange={(e) => setNewPhotoUrl(e.target.value)}
                    placeholder="Paste image URL here"
                    className="flex-1"
                    disabled={profileData.photoGallery.length >= 9}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={addPhoto}
                    disabled={!newPhotoUrl.trim() || profileData.photoGallery.length >= 9}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Photo Upload Hint */}
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4 text-center">
                <Camera className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Tip: Use direct image URLs from image hosting services
                </p>
              </div>
            </TabsContent>
          </Tabs>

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
            className="w-full mt-6 bg-gradient-to-r from-pink-500 to-orange-500 hover:from-pink-600 hover:to-orange-600 text-white font-medium py-3 px-4 rounded-lg border-0"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
