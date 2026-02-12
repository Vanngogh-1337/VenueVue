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
import { X, Plus, MapPin, Globe, Music, ThumbsDown, Sparkles, User as UserIcon, Camera, Briefcase, Heart, Zap } from "lucide-react";
import ImageUpload from "./image-upload";
import { featureFlags } from '@/lib/featureFlags';
import { tryAwardProfileBadge } from '@/badges/badgeService';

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
const ENERGY_TAG_OPTIONS = ['Chill', 'Hype', 'Curious', 'Flirty', 'Focused', 'Friendly', 'Adventurous', 'Low-key', 'Talkative', 'Introvert-friendly', 'Extrovert-friendly', 'Spontaneous', 'Planner'];
const GENDER_OPTIONS = ['Women', 'Men', 'Non-binary', 'Trans', 'Everyone', 'Prefer not to say'];
const ORIENTATION_OPTIONS = ['Straight', 'Gay', 'Lesbian', 'Bisexual', 'Pansexual', 'Queer', 'Asexual', 'Prefer not to say'];
const RELATIONSHIP_INTENT_OPTIONS = ['Open to anything', 'Casual dating', 'Serious relationship', 'Friends first', 'Just looking'];
const DATING_VIBE_OPTIONS = ['Chill', 'Adventurous', 'Romantic', 'Spontaneous', 'Intellectual', 'Playful', 'Laid-back'];
const DATING_ACTIVITY_OPTIONS = ['Coffee', 'Drinks', 'Dinner', 'Nightlife', 'Outdoors', 'Movies', 'Art', 'Music', 'Fitness', 'Travel'];
const BUSINESS_SEEKING_OPTIONS = ['Clients', 'Partners', 'Jobs', 'Investors', 'Mentors', 'Collaborators'];
const ACADEMIC_STYLE_OPTIONS = ['Accountability', 'Study groups', 'Projects', 'Tutoring', 'Research', 'Hackathons'];
const SOCIAL_STYLE_OPTIONS = ['Late night', 'Daytime', 'Weekends', 'Any time'];
const SOCIAL_ACTIVITY_OPTIONS = ['Live music', 'Gym', 'Food', 'Sports', 'Gaming', 'Hiking', 'Beach', 'Clubbing'];
const SOCIAL_GROUP_OPTIONS = ['1-on-1', 'Small group', 'Big group', 'Any size'];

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
    energyTags: [] as string[],
    genderPref: [] as string[],
    orientationPref: [] as string[],
    modeProfilePacks: '' as string,
    datingAgeMin: '',
    datingAgeMax: '',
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
        energyTags: (currentUser as any).energyTags || [],
        genderPref: (currentUser as any).genderPref || [],
        orientationPref: (currentUser as any).orientationPref || [],
        modeProfilePacks: (currentUser as any).modeProfilePacks || '',
        datingAgeMin: (currentUser as any).datingAgeMin?.toString() || '',
        datingAgeMax: (currentUser as any).datingAgeMax?.toString() || '',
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

  const toggleEnergyTag = (tag: string) => {
    setProfileData(prev => ({
      ...prev,
      energyTags: prev.energyTags.includes(tag)
        ? prev.energyTags.filter(t => t !== tag)
        : [...prev.energyTags, tag]
    }));
  };

  const toggleGenderPref = (pref: string) => {
    setProfileData(prev => ({
      ...prev,
      genderPref: prev.genderPref.includes(pref)
        ? prev.genderPref.filter(p => p !== pref)
        : [...prev.genderPref, pref]
    }));
  };

  const toggleOrientationPref = (pref: string) => {
    setProfileData(prev => ({
      ...prev,
      orientationPref: prev.orientationPref.includes(pref)
        ? prev.orientationPref.filter(p => p !== pref)
        : [...prev.orientationPref, pref]
    }));
  };

  const getModePackData = (): Record<string, any> => {
    try {
      return profileData.modeProfilePacks ? JSON.parse(profileData.modeProfilePacks) : {};
    } catch { return {}; }
  };

  const updateModePack = (mode: string, field: string, value: any) => {
    const packs = getModePackData();
    packs[mode] = { ...(packs[mode] || {}), [field]: value };
    setProfileData(prev => ({ ...prev, modeProfilePacks: JSON.stringify(packs) }));
  };

  const toggleModePackChip = (mode: string, field: string, chip: string) => {
    const packs = getModePackData();
    const current: string[] = packs[mode]?.[field] || [];
    const updated = current.includes(chip) ? current.filter(c => c !== chip) : [...current, chip];
    updateModePack(mode, field, updated);
  };

  const getModePackField = (mode: string, field: string, defaultVal: any = []) => {
    const packs = getModePackData();
    return packs[mode]?.[field] || defaultVal;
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
        energyTags: profileData.energyTags.length > 0 ? profileData.energyTags : undefined,
        genderPref: profileData.genderPref.length > 0 ? profileData.genderPref : undefined,
        orientationPref: profileData.orientationPref.length > 0 ? profileData.orientationPref : undefined,
        modeProfilePacks: profileData.modeProfilePacks || undefined,
        datingAgeMin: profileData.datingAgeMin ? parseInt(profileData.datingAgeMin) : undefined,
        datingAgeMax: profileData.datingAgeMax ? parseInt(profileData.datingAgeMax) : undefined,
      });
      
      if (currentCheckIn && (checkInData.status !== currentCheckIn.status || checkInData.tag !== currentCheckIn.tag)) {
        await checkIn({
          status: checkInData.status || "Just hanging out",
          tag: checkInData.tag || null,
          venueId: currentCheckIn.venueId,
        });
      }
      
      tryAwardProfileBadge();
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
      <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col p-0">
        <div className="px-6 pt-6 pb-2">
          <DialogHeader>
            <DialogTitle>Customize Your Profile</DialogTitle>
          </DialogHeader>
        </div>
        
        <div className="flex-1 overflow-y-auto px-6 pb-6 min-h-0">
        <form onSubmit={handleSubmit}>
          <Tabs defaultValue="basic" className="w-full">
            <TabsList className={`grid w-full ${featureFlags.enableProfileV2 ? 'grid-cols-5' : 'grid-cols-3'} mb-4`}>
              <TabsTrigger value="basic" className="text-xs sm:text-sm">
                <UserIcon className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                Basic
              </TabsTrigger>
              <TabsTrigger value="about" className="text-xs sm:text-sm">
                <Sparkles className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                About
              </TabsTrigger>
              {featureFlags.enableProfileV2 && (
                <TabsTrigger value="dating" className="text-xs sm:text-sm">
                  <Heart className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                  Dating
                </TabsTrigger>
              )}
              {featureFlags.enableProfileV2 && (
                <TabsTrigger value="modes" className="text-xs sm:text-sm">
                  <Briefcase className="h-3 w-3 sm:h-4 sm:w-4 mr-1" />
                  Modes
                </TabsTrigger>
              )}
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

              {/* Gender Preference */}
              <div>
                <Label className="flex items-center mb-2">
                  <Heart className="h-4 w-4 mr-2 text-pink-500" />
                  Gender
                </Label>
                <div className="flex flex-wrap gap-2">
                  {GENDER_OPTIONS.map((g) => (
                    <Badge
                      key={g}
                      variant={profileData.genderPref.includes(g) ? "default" : "outline"}
                      className={`cursor-pointer transition-colors ${
                        profileData.genderPref.includes(g)
                          ? 'bg-pink-500 hover:bg-pink-600 text-white border-0'
                          : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                      onClick={() => toggleGenderPref(g)}
                    >
                      {g}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Orientation */}
              <div>
                <Label className="flex items-center mb-2">Orientation</Label>
                <div className="flex flex-wrap gap-2">
                  {ORIENTATION_OPTIONS.map((o) => (
                    <Badge
                      key={o}
                      variant={profileData.orientationPref.includes(o) ? "default" : "outline"}
                      className={`cursor-pointer transition-colors ${
                        profileData.orientationPref.includes(o)
                          ? 'bg-purple-500 hover:bg-purple-600 text-white border-0'
                          : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                      onClick={() => toggleOrientationPref(o)}
                    >
                      {o}
                    </Badge>
                  ))}
                </div>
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

            {featureFlags.enableProfileV2 && (
              <TabsContent value="dating" className="space-y-5">
                <div>
                  <Label className="flex items-center mb-2">
                    <Heart className="h-4 w-4 mr-2 text-pink-500" />
                    Age Preference
                  </Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="ageMin" className="text-xs text-gray-500">Min Age</Label>
                      <Input
                        id="ageMin"
                        type="number"
                        min="18"
                        max="99"
                        value={profileData.datingAgeMin}
                        onChange={(e) => setProfileData(prev => ({ ...prev, datingAgeMin: e.target.value }))}
                        placeholder="18"
                        className="w-full mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ageMax" className="text-xs text-gray-500">Max Age</Label>
                      <Input
                        id="ageMax"
                        type="number"
                        min="18"
                        max="99"
                        value={profileData.datingAgeMax}
                        onChange={(e) => setProfileData(prev => ({ ...prev, datingAgeMax: e.target.value }))}
                        placeholder="99"
                        className="w-full mt-1"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <Label className="flex items-center mb-2">
                    <Zap className="h-4 w-4 mr-2 text-yellow-500" />
                    Energy / Mood
                  </Label>
                  <p className="text-xs text-gray-500 mb-2">How are you feeling? Select your vibe.</p>
                  <div className="flex flex-wrap gap-2">
                    {ENERGY_TAG_OPTIONS.map((tag) => (
                      <Badge
                        key={tag}
                        variant={profileData.energyTags.includes(tag) ? "default" : "outline"}
                        className={`cursor-pointer transition-colors ${
                          profileData.energyTags.includes(tag)
                            ? 'bg-yellow-500 hover:bg-yellow-600 text-black border-0'
                            : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                        onClick={() => toggleEnergyTag(tag)}
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="flex items-center mb-2">Relationship Intent</Label>
                  <div className="flex flex-wrap gap-2">
                    {RELATIONSHIP_INTENT_OPTIONS.map((intent) => (
                      <Badge
                        key={intent}
                        variant={getModePackField('dating', 'relationship_intent', '') === intent ? "default" : "outline"}
                        className={`cursor-pointer transition-colors ${
                          getModePackField('dating', 'relationship_intent', '') === intent
                            ? 'bg-pink-500 hover:bg-pink-600 text-white border-0'
                            : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                        onClick={() => updateModePack('dating', 'relationship_intent', intent)}
                      >
                        {intent}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="flex items-center mb-2">Vibe Tags</Label>
                  <div className="flex flex-wrap gap-2">
                    {DATING_VIBE_OPTIONS.map((vibe) => (
                      <Badge
                        key={vibe}
                        variant={(getModePackField('dating', 'vibe_tags') as string[]).includes(vibe) ? "default" : "outline"}
                        className={`cursor-pointer transition-colors ${
                          (getModePackField('dating', 'vibe_tags') as string[]).includes(vibe)
                            ? 'bg-rose-400 hover:bg-rose-500 text-white border-0'
                            : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                        onClick={() => toggleModePackChip('dating', 'vibe_tags', vibe)}
                      >
                        {vibe}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="flex items-center mb-2">Date Activities</Label>
                  <div className="flex flex-wrap gap-2">
                    {DATING_ACTIVITY_OPTIONS.map((act) => (
                      <Badge
                        key={act}
                        variant={(getModePackField('dating', 'activities') as string[]).includes(act) ? "default" : "outline"}
                        className={`cursor-pointer transition-colors ${
                          (getModePackField('dating', 'activities') as string[]).includes(act)
                            ? 'bg-orange-400 hover:bg-orange-500 text-white border-0'
                            : 'hover:bg-gray-100 dark:hover:bg-gray-700'
                        }`}
                        onClick={() => toggleModePackChip('dating', 'activities', act)}
                      >
                        {act}
                      </Badge>
                    ))}
                  </div>
                </div>
              </TabsContent>
            )}

            {featureFlags.enableProfileV2 && (
              <TabsContent value="modes" className="space-y-5">
                <div className="border rounded-lg p-4 space-y-3">
                  <Label className="flex items-center text-blue-400 font-semibold">
                    <Briefcase className="h-4 w-4 mr-2" />
                    Business Profile
                  </Label>
                  <div>
                    <Label htmlFor="profession" className="text-xs text-gray-500">Profession</Label>
                    <Input
                      id="profession"
                      value={getModePackField('business', 'profession', '')}
                      onChange={(e) => updateModePack('business', 'profession', e.target.value)}
                      placeholder="e.g., Software Engineer"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500 mb-1">Skills</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {['JavaScript', 'Python', 'Design', 'Marketing', 'Sales', 'Finance', 'Management', 'Data', 'AI/ML', 'DevOps'].map((skill) => (
                        <Badge
                          key={skill}
                          variant={(getModePackField('business', 'skills') as string[]).includes(skill) ? "default" : "outline"}
                          className={`cursor-pointer text-xs ${
                            (getModePackField('business', 'skills') as string[]).includes(skill)
                              ? 'bg-blue-500 text-white border-0'
                              : ''
                          }`}
                          onClick={() => toggleModePackChip('business', 'skills', skill)}
                        >
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500 mb-1">Seeking</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {BUSINESS_SEEKING_OPTIONS.map((s) => (
                        <Badge
                          key={s}
                          variant={(getModePackField('business', 'seeking') as string[]).includes(s) ? "default" : "outline"}
                          className={`cursor-pointer text-xs ${
                            (getModePackField('business', 'seeking') as string[]).includes(s)
                              ? 'bg-blue-500 text-white border-0'
                              : ''
                          }`}
                          onClick={() => toggleModePackChip('business', 'seeking', s)}
                        >
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="border rounded-lg p-4 space-y-3">
                  <Label className="flex items-center text-purple-400 font-semibold">
                    <span className="mr-2">🎓</span>
                    Academic Profile
                  </Label>
                  <div>
                    <Label htmlFor="field" className="text-xs text-gray-500">Field of Study</Label>
                    <Input
                      id="field"
                      value={getModePackField('academic', 'field', '')}
                      onChange={(e) => updateModePack('academic', 'field', e.target.value)}
                      placeholder="e.g., Computer Science"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="currentGoal" className="text-xs text-gray-500">Current Goal</Label>
                    <Input
                      id="currentGoal"
                      value={getModePackField('academic', 'current_goal', '')}
                      onChange={(e) => updateModePack('academic', 'current_goal', e.target.value)}
                      placeholder="e.g., Learn Spanish, Finish thesis"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500 mb-1">Study Style</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {ACADEMIC_STYLE_OPTIONS.map((s) => (
                        <Badge
                          key={s}
                          variant={(getModePackField('academic', 'study_style') as string[]).includes(s) ? "default" : "outline"}
                          className={`cursor-pointer text-xs ${
                            (getModePackField('academic', 'study_style') as string[]).includes(s)
                              ? 'bg-purple-500 text-white border-0'
                              : ''
                          }`}
                          onClick={() => toggleModePackChip('academic', 'study_style', s)}
                        >
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="border rounded-lg p-4 space-y-3">
                  <Label className="flex items-center text-green-400 font-semibold">
                    <span className="mr-2">🎉</span>
                    Social Profile
                  </Label>
                  <div>
                    <Label className="text-xs text-gray-500 mb-1">Going Out Style</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {SOCIAL_STYLE_OPTIONS.map((s) => (
                        <Badge
                          key={s}
                          variant={(getModePackField('social', 'going_out_style') as string[]).includes(s) ? "default" : "outline"}
                          className={`cursor-pointer text-xs ${
                            (getModePackField('social', 'going_out_style') as string[]).includes(s)
                              ? 'bg-green-500 text-white border-0'
                              : ''
                          }`}
                          onClick={() => toggleModePackChip('social', 'going_out_style', s)}
                        >
                          {s}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500 mb-1">Activities</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {SOCIAL_ACTIVITY_OPTIONS.map((a) => (
                        <Badge
                          key={a}
                          variant={(getModePackField('social', 'activities') as string[]).includes(a) ? "default" : "outline"}
                          className={`cursor-pointer text-xs ${
                            (getModePackField('social', 'activities') as string[]).includes(a)
                              ? 'bg-green-500 text-white border-0'
                              : ''
                          }`}
                          onClick={() => toggleModePackChip('social', 'activities', a)}
                        >
                          {a}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500 mb-1">Group Size Preference</Label>
                    <div className="flex flex-wrap gap-1.5">
                      {SOCIAL_GROUP_OPTIONS.map((g) => (
                        <Badge
                          key={g}
                          variant={(getModePackField('social', 'group_size') as string[]).includes(g) ? "default" : "outline"}
                          className={`cursor-pointer text-xs ${
                            (getModePackField('social', 'group_size') as string[]).includes(g)
                              ? 'bg-green-500 text-white border-0'
                              : ''
                          }`}
                          onClick={() => toggleModePackChip('social', 'group_size', g)}
                        >
                          {g}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </TabsContent>
            )}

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
        </div>
      </DialogContent>
    </Dialog>
  );
}
