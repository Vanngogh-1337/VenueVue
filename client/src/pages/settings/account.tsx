import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { updateUserProfile, deleteAccount } from "@/lib/api";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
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
  User,
  AtSign,
  MapPin,
  Globe,
  Mail,
  Phone,
  Building2,
  Trash2,
  AlertTriangle,
  Check,
  X,
  Loader2,
  Save,
  ExternalLink,
  Power,
} from "lucide-react";
import type { User as UserType, Venue } from "@shared/schema";

const AVAILABLE_LANGUAGES = [
  "English", "Spanish", "French", "German", "Italian", "Portuguese",
  "Chinese", "Japanese", "Korean", "Arabic", "Hindi", "Russian",
  "Dutch", "Swedish", "Norwegian", "Danish", "Finnish", "Polish",
  "Turkish", "Greek", "Hebrew", "Thai", "Vietnamese", "Indonesian"
];

interface FormData {
  displayName: string;
  username: string;
  email: string;
  bio: string;
  city: string;
  languages: string[];
}

export default function AccountSettings() {
  const [, setLocation] = useLocation();
  const { logout } = useAuth();
  const { toast } = useToast();
  
  const [formData, setFormData] = useState<FormData>({
    displayName: "",
    username: "",
    email: "",
    bio: "",
    city: "",
    languages: [],
  });
  
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showDeactivateDialog, setShowDeactivateDialog] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [emailStatus, setEmailStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');

  const { data: authData, isLoading } = useQuery<{ success: boolean; user: UserType }>({
    queryKey: ['/api/auth/user'],
  });

  const userProfile = authData?.user;

  const { data: managedVenuesData } = useQuery<{ venues: Venue[] }>({
    queryKey: ['/api/user/managed-venues'],
    enabled: !!userProfile,
  });

  const managedVenues = managedVenuesData?.venues || [];

  useEffect(() => {
    if (userProfile) {
      setFormData({
        displayName: userProfile.displayName || "",
        username: userProfile.username || "",
        email: userProfile.email || "",
        bio: userProfile.bio || "",
        city: userProfile.city || "",
        languages: userProfile.languages || [],
      });
    }
  }, [userProfile]);

  const emailChanged = useMemo(() => {
    if (!userProfile) return false;
    return formData.email !== (userProfile.email || "");
  }, [formData.email, userProfile]);

  const hasChanges = useMemo(() => {
    if (!userProfile) return false;
    return (
      formData.displayName !== (userProfile.displayName || "") ||
      formData.username !== (userProfile.username || "") ||
      formData.bio !== (userProfile.bio || "") ||
      formData.city !== (userProfile.city || "") ||
      JSON.stringify(formData.languages) !== JSON.stringify(userProfile.languages || []) ||
      emailChanged
    );
  }, [formData, userProfile, emailChanged]);

  useEffect(() => {
    if (!userProfile) return;
    if (formData.username === userProfile.username) {
      setUsernameStatus('idle');
      return;
    }
    
    if (formData.username.length < 3) {
      setUsernameStatus('invalid');
      return;
    }
    
    if (!/^[a-zA-Z0-9_]+$/.test(formData.username)) {
      setUsernameStatus('invalid');
      return;
    }

    const timeoutId = setTimeout(async () => {
      setUsernameStatus('checking');
      try {
        const res = await fetch(`/api/user/check-username?username=${encodeURIComponent(formData.username)}`, {
          credentials: 'include'
        });
        const data = await res.json();
        setUsernameStatus(data.available ? 'available' : 'taken');
      } catch {
        setUsernameStatus('idle');
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [formData.username, userProfile]);

  useEffect(() => {
    if (!userProfile) return;
    if (formData.email === (userProfile.email || "")) {
      setEmailStatus('idle');
      return;
    }

    if (!formData.email) {
      setEmailStatus('invalid');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setEmailStatus('invalid');
      return;
    }

    setEmailStatus('available');
  }, [formData.email, userProfile]);

  const invalidateAllUserQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
    queryClient.invalidateQueries({ queryKey: ['/api/user/managed-venues'] });
    queryClient.invalidateQueries({ queryKey: ['/api/user/venue-roles'] });
    queryClient.invalidateQueries({ queryKey: ['/api/user/boost-status'] });
  };

  const updateProfileMutation = useMutation({
    mutationFn: (data: Partial<FormData>) => updateUserProfile(data),
    onSuccess: () => {
      invalidateAllUserQueries();
      toast({
        title: "Profile Updated",
        description: "Your account settings have been saved.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateEmailMutation = useMutation({
    mutationFn: async (email: string) => {
      const res = await apiRequest('PUT', '/api/user/email', { email });
      return res.json();
    },
    onSuccess: () => {
      invalidateAllUserQueries();
      setEmailStatus('idle');
      toast({
        title: "Email Updated",
        description: "Your email address has been changed across all services.",
      });
    },
    onError: (error: Error) => {
      if (error.message?.toLowerCase().includes('already in use')) {
        setEmailStatus('taken');
      }
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update email.",
        variant: "destructive",
      });
    },
  });

  const deactivateAccountMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/user/deactivate', {});
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Account Deactivated",
        description: "Your account has been deactivated. You can reactivate it by logging in again.",
      });
      logout();
      setLocation('/');
    },
    onError: (error: Error) => {
      toast({
        title: "Deactivation Failed",
        description: error.message || "Failed to deactivate account.",
        variant: "destructive",
      });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: (password: string) => deleteAccount(password),
    onSuccess: () => {
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted.",
      });
      logout();
      setLocation('/');
    },
    onError: (error: Error) => {
      toast({
        title: "Deletion Failed",
        description: error.message || "Failed to delete account. Please check your password.",
        variant: "destructive",
      });
    },
  });

  const handleSave = async () => {
    if (usernameStatus === 'taken' || usernameStatus === 'invalid') {
      toast({
        title: "Invalid Username",
        description: "Please choose a valid, available username.",
        variant: "destructive",
      });
      return;
    }
    if (emailStatus === 'taken' || emailStatus === 'invalid') {
      toast({
        title: "Invalid Email",
        description: emailStatus === 'taken' ? "This email is already in use." : "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }

    const { email, ...profileFields } = formData;

    const profileChanged =
      profileFields.displayName !== (userProfile?.displayName || "") ||
      profileFields.username !== (userProfile?.username || "") ||
      profileFields.bio !== (userProfile?.bio || "") ||
      profileFields.city !== (userProfile?.city || "") ||
      JSON.stringify(profileFields.languages) !== JSON.stringify(userProfile?.languages || []);

    try {
      if (emailChanged) {
        await new Promise<void>((resolve, reject) => {
          updateEmailMutation.mutate(email, {
            onSuccess: () => resolve(),
            onError: (err) => reject(err),
          });
        });
      }

      if (profileChanged) {
        updateProfileMutation.mutate(profileFields);
      } else if (emailChanged) {
        invalidateAllUserQueries();
      }
    } catch {
    }
  };

  const handleLanguageToggle = (language: string) => {
    setFormData(prev => ({
      ...prev,
      languages: prev.languages.includes(language)
        ? prev.languages.filter(l => l !== language)
        : [...prev.languages, language]
    }));
  };

  const handleDeleteAccount = () => {
    if (!deletePassword) {
      toast({
        title: "Password Required",
        description: "Please enter your password to confirm deletion.",
        variant: "destructive",
      });
      return;
    }
    deleteAccountMutation.mutate(deletePassword);
  };

  if (isLoading) {
    return (
      <SettingsLayout>
        <div className="space-y-6">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      </SettingsLayout>
    );
  }

  return (
    <SettingsLayout>
      <div className="space-y-6">
        {/* Profile Basics Section */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
            <User className="h-5 w-5 text-[var(--neon-cyan)]" />
            Profile Basics
          </h2>
          
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="displayName" className="text-[var(--text-2)]">Display Name</Label>
              <Input
                id="displayName"
                value={formData.displayName}
                onChange={(e) => setFormData(prev => ({ ...prev, displayName: e.target.value }))}
                placeholder="Your display name"
                className="bg-[var(--surface-2)] border-[var(--border-soft)] text-white"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="username" className="text-[var(--text-2)]">Username</Label>
              <div className="relative">
                <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-3)]" />
                <Input
                  id="username"
                  value={formData.username}
                  onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') }))}
                  placeholder="username"
                  className="pl-9 bg-[var(--surface-2)] border-[var(--border-soft)] text-white pr-10"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {usernameStatus === 'checking' && (
                    <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
                  )}
                  {usernameStatus === 'available' && (
                    <Check className="h-4 w-4 text-green-500" />
                  )}
                  {usernameStatus === 'taken' && (
                    <X className="h-4 w-4 text-red-500" />
                  )}
                  {usernameStatus === 'invalid' && (
                    <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  )}
                </div>
              </div>
              {usernameStatus === 'taken' && (
                <p className="text-xs text-red-400">This username is already taken</p>
              )}
              {usernameStatus === 'invalid' && (
                <p className="text-xs text-yellow-400">Username must be 3+ characters, letters, numbers, and underscores only</p>
              )}
              {usernameStatus === 'available' && (
                <p className="text-xs text-green-400">Username is available</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio" className="text-[var(--text-2)]">Bio</Label>
              <Textarea
                id="bio"
                value={formData.bio}
                onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                placeholder="Tell others about yourself..."
                className="bg-[var(--surface-2)] border-[var(--border-soft)] text-white min-h-[100px] resize-none"
                maxLength={500}
              />
              <p className="text-xs text-[var(--text-3)] text-right">{formData.bio.length}/500</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="city" className="text-[var(--text-2)]">Location / City</Label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-3)]" />
                <Input
                  id="city"
                  value={formData.city}
                  onChange={(e) => setFormData(prev => ({ ...prev, city: e.target.value }))}
                  placeholder="Your city"
                  className="pl-9 bg-[var(--surface-2)] border-[var(--border-soft)] text-white"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label className="text-[var(--text-2)] flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Languages
              </Label>
              <div className="flex flex-wrap gap-2">
                {AVAILABLE_LANGUAGES.map((lang) => (
                  <Badge
                    key={lang}
                    variant={formData.languages.includes(lang) ? "default" : "outline"}
                    className={`cursor-pointer transition-all ${
                      formData.languages.includes(lang)
                        ? "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/50 hover:bg-[var(--neon-cyan)]/30"
                        : "bg-transparent text-[var(--text-2)] border-[var(--border-soft)] hover:border-[var(--neon-cyan)]/50"
                    }`}
                    onClick={() => handleLanguageToggle(lang)}
                  >
                    {lang}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Email & Contact Section */}
        <div className="vv-glass p-6 rounded-2xl" data-glass="true">
          <h2 className="text-lg font-semibold text-[var(--text-1)] flex items-center gap-2 mb-5">
            <Mail className="h-5 w-5 text-[var(--neon-cyan)]" />
            Email Address
          </h2>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-[var(--text-2)]">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-3)]" />
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value.trim() }))}
                  placeholder="your@email.com"
                  className="pl-9 bg-[var(--surface-2)] border-[var(--border-soft)] text-[var(--text-1)] pr-10"
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                  {emailStatus === 'checking' && (
                    <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
                  )}
                  {emailStatus === 'available' && (
                    <Check className="h-4 w-4 text-green-500" />
                  )}
                  {emailStatus === 'taken' && (
                    <X className="h-4 w-4 text-red-500" />
                  )}
                  {emailStatus === 'invalid' && (
                    <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  )}
                </div>
              </div>
              {emailStatus === 'taken' && (
                <p className="text-xs text-red-400">This email is already in use by another account</p>
              )}
              {emailStatus === 'invalid' && (
                <p className="text-xs text-yellow-400">Please enter a valid email address</p>
              )}
              {emailStatus === 'available' && emailChanged && (
                <p className="text-xs text-green-400">New email will be saved when you click Save Changes</p>
              )}
              {emailStatus === 'idle' && !emailChanged && formData.email && (
                <p className="text-xs text-[var(--text-3)]">Your current email address</p>
              )}
            </div>

            <div className="flex items-center justify-between p-3 bg-[var(--surface-2)] rounded-xl">
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 text-[var(--text-3)]" />
                <div>
                  <p className="text-sm font-medium text-[var(--text-1)]">Phone</p>
                  <p className="text-xs text-[var(--text-3)]">Not connected</p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled
                className="border-[var(--border-soft)] text-[var(--text-2)]"
              >
                Add
              </Button>
            </div>
          </div>
        </div>

        {/* Connected Roles Section */}
        {managedVenues.length > 0 && (
          <div className="vv-glass p-6 rounded-2xl" data-glass="true">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2 mb-5">
              <Building2 className="h-5 w-5 text-[var(--neon-cyan)]" />
              Venues You Manage
            </h2>
            
            <div className="space-y-3">
              {managedVenues.map((venue) => (
                <Link
                  key={venue.id}
                  href={`/venue-ops?venueId=${venue.id}`}
                  className="flex items-center justify-between p-3 bg-[var(--surface-2)] rounded-xl hover:bg-[var(--surface-3)] transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    {venue.imageUrl ? (
                      <img
                        src={venue.imageUrl}
                        alt={venue.name}
                        className="w-10 h-10 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[var(--surface-3)] flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-[var(--text-3)]" />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-medium text-white">{venue.name}</p>
                      <p className="text-xs text-[var(--text-3)]">{venue.location}</p>
                    </div>
                  </div>
                  <ExternalLink className="h-4 w-4 text-[var(--text-3)] group-hover:text-[var(--neon-cyan)] transition-colors" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Save Button */}
        <div className="flex justify-end">
          <Button
            onClick={handleSave}
            disabled={!hasChanges || updateProfileMutation.isPending || updateEmailMutation.isPending || usernameStatus === 'taken' || usernameStatus === 'invalid' || usernameStatus === 'checking' || emailStatus === 'taken' || emailStatus === 'invalid' || emailStatus === 'checking'}
            className="bg-[var(--neon-cyan)] text-black hover:bg-[var(--neon-cyan)]/90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {(updateProfileMutation.isPending || updateEmailMutation.isPending) ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </div>

        {/* Account Actions Section */}
        <div className="vv-glass-v3 vv-glass-card p-6 border border-red-500/30 rounded-2xl" data-glass="true" data-testid="account-actions-section">
          <h2 className="text-lg font-semibold text-red-500 flex items-center gap-2 mb-5">
            <AlertTriangle className="h-5 w-5" />
            Account Actions
          </h2>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-[var(--surface-2)] rounded-xl">
              <div>
                <p className="text-sm font-medium text-white">Deactivate Account</p>
                <p className="text-xs text-[var(--text-3)]">Temporarily disable your account. You can reactivate anytime.</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDeactivateDialog(true)}
                className="border-yellow-500/50 text-yellow-500 hover:bg-yellow-500/10"
              >
                <Power className="h-4 w-4 mr-2" />
                Deactivate
              </Button>
            </div>

            <div className="flex items-center justify-between p-3 bg-[var(--surface-2)] rounded-xl">
              <div>
                <p className="text-sm font-medium text-white">Delete Account</p>
                <p className="text-xs text-[var(--text-3)]">Permanently delete your account and all data. This cannot be undone.</p>
              </div>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowDeleteDialog(true)}
                className="bg-red-600 hover:bg-red-700"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Deactivate Dialog */}
      <AlertDialog open={showDeactivateDialog} onOpenChange={setShowDeactivateDialog}>
        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white">Deactivate Account?</AlertDialogTitle>
            <AlertDialogDescription className="text-[var(--text-2)]">
              Your account will be temporarily disabled. Your profile won't be visible to others, but you can reactivate it anytime by logging in again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[var(--border-soft)] text-[var(--text-2)]">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deactivateAccountMutation.mutate()}
              className="bg-yellow-600 text-white hover:bg-yellow-700"
            >
              {deactivateAccountMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Deactivate"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Account Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent className="bg-[var(--surface-1)] border-[var(--border-soft)]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              Delete Account Permanently?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[var(--text-2)]">
              This action cannot be undone. All your data, messages, and connections will be permanently deleted. Please enter your password to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-4">
            <Label htmlFor="deletePassword" className="text-[var(--text-2)]">Password</Label>
            <Input
              id="deletePassword"
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-2 bg-[var(--surface-2)] border-[var(--border-soft)] text-white"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setDeletePassword("");
              }}
              className="border-[var(--border-soft)] text-[var(--text-2)]"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={!deletePassword || deleteAccountMutation.isPending}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleteAccountMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Delete Forever"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </SettingsLayout>
  );
}
