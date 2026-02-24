import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MapPin, Users, Zap, LogIn, UserPlus, Building, ArrowLeft, Navigation, Loader2, Shield } from "lucide-react";
import logoImage from "@assets/Gemini_Generated_Image_1umytx1umytx1umy-removebg-preview_(1)_1769879349191.png";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { tryAwardWelcomeBadge } from '@/badges/badgeService';
import { BRAND_APP_NAME } from '@/brand/brand';
import { featureFlags } from '@/lib/featureFlags';

type RegistrationType = 'selection' | 'user' | 'venue';

export default function Home() {
  const { t } = useTranslation();
  const [_, setLocation] = useLocation();
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [registrationType, setRegistrationType] = useState<RegistrationType>('selection');
  const [registerForm, setRegisterForm] = useState({ 
    username: '', 
    email: '',
    password: '', 
    confirmPassword: '',
    dob: ''
  });
  const [registerErrors, setRegisterErrors] = useState<{username?: string; email?: string; password?: string; dob?: string}>({});
  const [venueRegisterForm, setVenueRegisterForm] = useState({
    venueName: '',
    venueDescription: '',
    venueType: '',
    venueAddress: '',
    venueCity: '',
    venueImageUrl: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    dob: ''
  });
  const [venueRegisterErrors, setVenueRegisterErrors] = useState<{username?: string; email?: string; password?: string}>({});
  const [venueImageFile, setVenueImageFile] = useState<File | null>(null);
  const [venueImagePreview, setVenueImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRegisterLoading, setIsRegisterLoading] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [loginError, setLoginError] = useState(false);
  const [showEmailGuidance, setShowEmailGuidance] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const loginFormRef = useRef<HTMLFormElement>(null);
  
  const handleVenueImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setVenueImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setVenueImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };
  
  const uploadVenueImage = async (): Promise<string | null> => {
    if (!venueImageFile) return null;
    
    const formData = new FormData();
    formData.append('image', venueImageFile);
    
    try {
      const response = await fetch('/api/upload/image', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        throw new Error('Failed to upload image');
      }
      
      const data = await response.json();
      return data.url;
    } catch (error) {
      console.error('Image upload error:', error);
      return null;
    }
  };
  const { isAuthenticated, login } = useAuth();
  const { toast } = useToast();

  const detectLocation = async () => {
    if (!("geolocation" in navigator)) {
      toast({
        title: t('home.geoNotSupported'),
        description: t('home.enterCityManually'),
        variant: "destructive",
      });
      return;
    }
    
    setIsDetectingLocation(true);
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10`
          );
          const data = await response.json();
          
          const city = data.address?.city || data.address?.town || data.address?.village || data.address?.county || '';
          const road = data.address?.road || '';
          const houseNumber = data.address?.house_number || '';
          const suburb = data.address?.suburb || data.address?.neighbourhood || '';
          
          setVenueRegisterForm(prev => ({
            ...prev,
            venueCity: city,
            venueAddress: prev.venueAddress || [houseNumber, road, suburb].filter(Boolean).join(' ').trim(),
          }));
          
          toast({
            title: t('home.locationDetected'),
            description: city ? t('home.cityDetected', { city }) : t('home.approxAddressFilled'),
          });
        } catch (error) {
          console.error('Geocoding error:', error);
          toast({
            title: t('home.couldNotDetermineCity'),
            description: t('home.enterCityManually'),
            variant: "destructive",
          });
        } finally {
          setIsDetectingLocation(false);
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
        setIsDetectingLocation(false);
        toast({
          title: t('home.locationAccessDenied'),
          description: t('home.enterCityManually'),
          variant: "destructive",
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };
  
  // If already authenticated, redirect to venues page
  useEffect(() => {
    if (isAuthenticated) {
      setLocation('/venues');
    }
  }, [isAuthenticated, setLocation]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLoginForm(prev => ({ ...prev, [name]: value }));
  };
  
  const handleRegisterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setRegisterForm(prev => ({ ...prev, [name]: value }));
  };
  
  const handleVenueRegisterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setVenueRegisterForm(prev => ({ ...prev, [name]: value }));
  };
  
  const handleVenueTypeChange = (value: string) => {
    setVenueRegisterForm(prev => ({ ...prev, venueType: value }));
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    
    const sanitizedUsername = loginForm.username.trim();
    if (!sanitizedUsername) {
      setLoginError(true);
      setTimeout(() => setLoginError(false), 500);
      toast({
        title: t('home.missingUsername'),
        description: t('home.pleaseEnterUsername'),
        variant: "destructive",
      });
      return;
    }
    
    if (!loginForm.password) {
      setLoginError(true);
      setTimeout(() => setLoginError(false), 500);
      toast({
        title: t('home.missingPassword'),
        description: t('home.pleaseEnterPassword'),
        variant: "destructive",
      });
      return;
    }
    
    setIsLoading(true);
    setLoginError(false);
    try {
      const result = await login(sanitizedUsername, loginForm.password, requires2FA ? twoFactorCode : undefined);
      if (result === 'requires2FA') {
        setRequires2FA(true);
        setTwoFactorCode('');
      } else if (!result) {
        setLoginError(true);
        setTimeout(() => setLoginError(false), 500);
      }
    } catch {
      setLoginError(true);
      setTimeout(() => setLoginError(false), 500);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Clear previous errors
    setRegisterErrors({});
    const errors: {username?: string; email?: string; password?: string; dob?: string} = {};
    
    const sanitizedUsername = registerForm.username.trim();
    if (!sanitizedUsername) {
      errors.username = t('home.usernameRequired');
    }
    
    // Validate email
    const sanitizedEmail = registerForm.email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!sanitizedEmail) {
      errors.email = t('home.emailRequired');
    } else if (!emailRegex.test(sanitizedEmail)) {
      errors.email = t('home.invalidEmail');
    }
    
    // Validate password length (min 8 characters)
    if (!registerForm.password) {
      errors.password = t('home.passwordRequired');
    } else if (registerForm.password.length < 8) {
      errors.password = t('home.passwordMinLength8');
    }
    
    // Validate password match
    if (registerForm.password !== registerForm.confirmPassword) {
      errors.password = t('home.passwordsDontMatch');
    }
    
    // COPPA: Client-side age validation
    if (!registerForm.dob) {
      errors.dob = t('home.dateOfBirthRequired');
    } else {
      const dobDate = new Date(registerForm.dob);
      const today = new Date();
      let age = today.getFullYear() - dobDate.getFullYear();
      const m = today.getMonth() - dobDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) age--;
      if (age < 13) {
        errors.dob = t('home.mustBe13OrOlder');
      }
    }
    
    if (Object.keys(errors).length > 0) {
      setRegisterErrors(errors);
      return;
    }
    
    setIsRegisterLoading(true);
    try {
      // Create the demo users list to check against
      const demoUsers = [
        { username: 'timmy', password: '13qeadzc@#WESDXC' },
        { username: 'jimmy', password: '13qeadzc@#WESDXC' }
      ];
      
      // Check if trying to register a demo user
      const isDemoUser = demoUsers.find(user => user.username === sanitizedUsername);
      
      if (isDemoUser) {
        toast({
          title: t('home.demoAccount'),
          description: t('home.demoAccountDescription'),
          variant: "destructive",
        });
        setIsRegisterLoading(false);
        return;
      }
      
      // Create the user
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: sanitizedUsername,
          email: sanitizedEmail,
          password: registerForm.password,
          dob: registerForm.dob,
        })
      });
      
      if (!response.ok) {
        const data = await response.json();
        if (data.message === 'Email already registered') {
          if (featureFlags.emailUniquenessUXV1) {
            setShowEmailGuidance(true);
          }
          setIsRegisterLoading(false);
          return;
        }
        throw new Error(data.message || 'Failed to create account');
      }
      
      const data = await response.json();
      
      if (!data.token && !data.userId) {
        if (featureFlags.emailUniquenessUXV1) {
          setShowEmailGuidance(true);
        }
        setIsRegisterLoading(false);
        return;
      }
      
      toast({
        title: t('home.accountCreated'),
        description: t('home.accountCreatedDesc'),
        variant: "default",
      });
      
      if (registerForm.dob) {
        const dobDate = new Date(registerForm.dob);
        const today = new Date();
        let age = today.getFullYear() - dobDate.getFullYear();
        const m = today.getMonth() - dobDate.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) age--;
        if (age < 18) {
          toast({ title: t('home.accountCreated'), description: t('home.guardianApproval') });
        }
      }
      
      await login(sanitizedUsername, registerForm.password);
      tryAwardWelcomeBadge();
      setRegisterForm({ username: '', email: '', password: '', confirmPassword: '', dob: '' });
      
      const loginTab = document.querySelector('[value="login"]');
      if (loginTab instanceof HTMLElement) {
        loginTab.click();
      }
      
    } catch (error) {
      console.error('Registration error:', error);
      toast({
        title: t('home.registrationFailed'),
        description: error instanceof Error ? error.message : t('home.failedToCreateAccount'),
        variant: "destructive",
      });
    } finally {
      setIsRegisterLoading(false);
    }
  };

  const handleVenueRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Clear previous errors
    setVenueRegisterErrors({});
    const errors: {username?: string; email?: string; password?: string} = {};
    
    // Sanitize all form fields
    const sanitizedVenueName = venueRegisterForm.venueName.trim();
    const sanitizedVenueDescription = venueRegisterForm.venueDescription.trim();
    const sanitizedVenueAddress = venueRegisterForm.venueAddress.trim();
    const sanitizedVenueCity = venueRegisterForm.venueCity.trim();
    const sanitizedUsername = venueRegisterForm.username.trim();
    const sanitizedEmail = venueRegisterForm.email.trim();

    // Validate username
    if (!sanitizedUsername) {
      errors.username = t('home.usernameRequired');
    }
    
    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!sanitizedEmail) {
      errors.email = t('home.emailRequired');
    } else if (!emailRegex.test(sanitizedEmail)) {
      errors.email = t('home.invalidEmail');
    }
    
    // Validate password length (min 8 characters)
    if (!venueRegisterForm.password) {
      errors.password = t('home.passwordRequired');
    } else if (venueRegisterForm.password.length < 8) {
      errors.password = t('home.passwordMinLength8');
    }
    
    // Validate password match
    if (venueRegisterForm.password !== venueRegisterForm.confirmPassword) {
      errors.password = t('home.passwordsDontMatch');
    }
    
    if (Object.keys(errors).length > 0) {
      setVenueRegisterErrors(errors);
      return;
    }

    // Validate venue fields
    if (!sanitizedVenueName || !sanitizedVenueDescription || 
        !venueRegisterForm.venueType || !sanitizedVenueAddress || 
        !sanitizedVenueCity) {
      toast({
        title: t('home.missingFields'),
        description: t('home.fillAllVenueInfo'),
        variant: "destructive",
      });
      return;
    }
    
    // Validate DOB and COPPA age check
    if (!venueRegisterForm.dob) {
      toast({
        title: t('home.missingFields'),
        description: t('home.dateOfBirthRequired'),
        variant: "destructive",
      });
      return;
    } else {
      const dobDate = new Date(venueRegisterForm.dob);
      const today = new Date();
      let age = today.getFullYear() - dobDate.getFullYear();
      const m = today.getMonth() - dobDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < dobDate.getDate())) age--;
      if (age < 13) {
        toast({
          title: t('home.registrationFailed'),
          description: t('home.mustBe13OrOlder'),
          variant: "destructive",
        });
        return;
      }
    }
    
    setIsRegisterLoading(true);
    try {
      // Upload venue image if provided
      let venueImageUrl = venueRegisterForm.venueImageUrl?.trim() || null;
      if (venueImageFile) {
        const uploadedUrl = await uploadVenueImage();
        if (uploadedUrl) {
          venueImageUrl = uploadedUrl;
        }
      }
      
      // Create the venue user
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          username: sanitizedUsername,
          email: sanitizedEmail,
          password: venueRegisterForm.password,
          dob: venueRegisterForm.dob,
          userType: 'venue',
          venueName: sanitizedVenueName,
          venueDescription: sanitizedVenueDescription,
          venueType: venueRegisterForm.venueType,
          venueAddress: sanitizedVenueAddress,
          venueCity: sanitizedVenueCity,
          venueImageUrl: venueImageUrl,
        })
      });
      
      // Check for errors
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Failed to create venue account');
      }
      
      // Success! Show a message
      toast({
        title: t('home.venueAccountCreated'),
        description: t('home.venueAccountCreatedDesc'),
        variant: "default",
      });
      
      // Auto login the user
      await login(sanitizedUsername, venueRegisterForm.password);
      
      // Reset form
      setVenueRegisterForm({
        venueName: '',
        venueDescription: '',
        venueType: '',
        venueAddress: '',
        venueCity: '',
        venueImageUrl: '',
        username: '',
        email: '',
        password: '',
        confirmPassword: '',
        dob: ''
      });
      setVenueImageFile(null);
      setVenueImagePreview(null);
      setRegistrationType('selection');
      
    } catch (error) {
      console.error('Venue registration error:', error);
      toast({
        title: t('home.registrationFailed'),
        description: error instanceof Error ? error.message : t('home.failedToCreateVenueAccount'),
        variant: "destructive",
      });
    } finally {
      setIsRegisterLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#05070c] flex items-center justify-center py-8 animate-fade-in">
      <div className="w-full max-w-md">
        <div 
          className="relative overflow-hidden rounded-[24px] vv-glass vv-glass-v3 vv-glass-card" 
          data-glass="true"
          data-testid="login-card"
        >
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <img 
              src={logoImage} 
              alt="" 
              className="w-[800px] h-[800px] object-contain opacity-[0.06]"
            />
          </div>
          <div className="text-center relative z-10 pt-6 pb-2 px-6">
            <img 
              src={logoImage} 
              alt="VenueVue" 
              className="h-48 w-auto mx-auto mb-2 object-contain pointer-events-none"
            />
            <h2 className="text-display text-2xl font-semibold text-foreground">{t('home.welcomeTo')}</h2>
            <p className="text-caption mt-1 text-muted-foreground">{t('home.connectTagline')}</p>
          </div>
          <div className="px-6 pb-2 relative z-10">
          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 bg-muted border border-border rounded-full">
              <TabsTrigger value="login">{t('home.login')}</TabsTrigger>
              <TabsTrigger value="register">{t('home.register')}</TabsTrigger>
            </TabsList>
            <TabsContent value="login">
              <form 
                ref={loginFormRef}
                onSubmit={handleLogin} 
                className={`space-y-4 mt-4 ${loginError ? 'auth-shake' : ''}`}
                data-testid="login-form"
              >
                <div className="space-y-2">
                  <Label htmlFor="username" className="text-foreground">{t('home.username')}</Label>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    placeholder={t('home.enterUsername')}
                    value={loginForm.username}
                    onChange={handleChange}
                    className={`vv-glass-input ${loginError && !loginForm.username.trim() ? 'auth-input-error' : ''}`}
                    data-testid="login-username-input"
                    autoComplete="username"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-foreground">{t('home.password')}</Label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    placeholder={t('home.enterPassword')}
                    value={loginForm.password}
                    onChange={handleChange}
                    className={`vv-glass-input ${loginError && !loginForm.password ? 'auth-input-error' : ''}`}
                    data-testid="login-password-input"
                    autoComplete="current-password"
                  />
                </div>
                {requires2FA && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30">
                      <Shield className="h-4 w-4 text-cyan-400 flex-shrink-0" />
                      <p className="text-xs text-cyan-300">Two-factor authentication is enabled. Enter the code from your authenticator app or a backup code.</p>
                    </div>
                    <Label htmlFor="twoFactorCode" className="text-foreground">Authentication Code</Label>
                    <input
                      id="twoFactorCode"
                      name="twoFactorCode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="Enter 6-digit code"
                      value={twoFactorCode}
                      onChange={(e) => setTwoFactorCode(e.target.value.replace(/\s/g, ''))}
                      className="vv-glass-input text-center tracking-widest text-lg"
                      data-testid="login-2fa-input"
                      autoFocus
                      maxLength={8}
                    />
                  </div>
                )}
                <button 
                  type="submit"
                  className={`flex items-center justify-center bg-cyan-500 hover:bg-cyan-600 text-white w-full py-3 rounded-lg font-semibold press-scale ${loginError ? 'auth-error-glow' : ''}`}
                  disabled={isLoading || (requires2FA && twoFactorCode.length < 6)}
                  data-testid="login-submit"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t('home.loggingInShort')}
                    </>
                  ) : requires2FA ? (
                    <>
                      <Shield className="h-4 w-4 mr-2" /> Verify & Log In
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4 mr-2" /> {t('home.logIn')}
                    </>
                  )}
                </button>
                {requires2FA && (
                  <button
                    type="button"
                    className="text-sm text-muted-foreground hover:text-foreground w-full text-center"
                    onClick={() => { setRequires2FA(false); setTwoFactorCode(''); }}
                  >
                    ← Back to login
                  </button>
                )}
                <div className="text-center mt-3">
                  <a href="/forgot-password" className="text-sm text-blue-600 dark:text-blue-400 hover:underline">
                    {t('home.forgotPassword')}
                  </a>
                </div>
              </form>
            </TabsContent>
            <TabsContent value="register">
              {registrationType === 'selection' && (
                <div className="space-y-4 mt-4">
                  <p className="text-center text-muted-foreground">{t('home.chooseAccountType')}</p>
                  <button 
                    className="flex items-center justify-center vv-btn-outline press-scale w-full h-16"
                    onClick={() => setRegistrationType('user')}
                  >
                    <UserPlus className="h-5 w-5 mr-3" />
                    {t('home.registerAsUser')}
                  </button>
                  <button 
                    className="flex items-center justify-center vv-btn-outline press-scale w-full h-16"
                    onClick={() => setRegistrationType('venue')}
                  >
                    <Building className="h-5 w-5 mr-3" />
                    {t('home.registerAsVenue')}
                  </button>
                </div>
              )}

              {featureFlags.emailUniquenessUXV1 && registrationType === 'user' && showEmailGuidance && (
                <div className="space-y-4 mt-4 text-center">
                  <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                    <p className="text-sm text-foreground mb-4">
                      Check your email to finish signup — or sign in if you already have an account.
                    </p>
                    <div className="flex gap-3 justify-center">
                      <button
                        type="button"
                        className="bg-cyan-500 hover:bg-cyan-600 text-white px-4 py-2 rounded-lg font-semibold text-sm press-scale"
                        onClick={() => {
                          setShowEmailGuidance(false);
                          setRegistrationType('selection');
                          const loginTab = document.querySelector('[value="login"]') as HTMLElement;
                          loginTab?.click();
                        }}
                      >
                        <LogIn className="h-4 w-4 mr-1 inline-block" /> {t('home.logIn')}
                      </button>
                      <a
                        href="/forgot-password"
                        className="bg-transparent border border-cyan-500/50 text-cyan-400 hover:bg-cyan-500/10 px-4 py-2 rounded-lg font-semibold text-sm press-scale inline-block"
                      >
                        {t('home.forgotPassword')}
                      </a>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="text-sm text-muted-foreground hover:text-foreground"
                    onClick={() => setShowEmailGuidance(false)}
                  >
                    <ArrowLeft className="h-3 w-3 mr-1 inline-block" /> {t('home.back')}
                  </button>
                </div>
              )}

              {registrationType === 'user' && !showEmailGuidance && (
                <form onSubmit={handleRegister} className="space-y-4 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setRegistrationType('selection')}
                    className="flex items-center vv-btn-outline press-scale mb-2 text-sm"
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" /> {t('home.back')}
                  </button>
                  <div className="space-y-2">
                    <Label htmlFor="register-username">{t('home.username')}</Label>
                    <input
                      id="register-username"
                      name="username"
                      type="text"
                      required
                      placeholder={t('home.chooseUsername')}
                      value={registerForm.username}
                      onChange={handleRegisterChange}
                      className="vv-glass-input"
                      data-testid="register-username-input"
                    />
                    {registerErrors.username && (
                      <p className="text-sm text-red-500">{registerErrors.username}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-email">{t('home.email')}</Label>
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      required
                      placeholder={t('home.enterEmail')}
                      value={registerForm.email}
                      onChange={handleRegisterChange}
                      className="vv-glass-input"
                      data-testid="register-email-input"
                    />
                    {registerErrors.email && (
                      <p className="text-sm text-red-500">{registerErrors.email}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-password">{t('home.password')}</Label>
                    <input
                      id="register-password"
                      name="password"
                      type="password"
                      required
                      placeholder={t('home.choosePassword')}
                      value={registerForm.password}
                      onChange={handleRegisterChange}
                      className="vv-glass-input"
                      data-testid="register-password-input"
                    />
                    {registerErrors.password && (
                      <p className="text-sm text-red-500">{registerErrors.password}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">{t('home.confirmPassword')}</Label>
                    <input
                      id="confirm-password"
                      name="confirmPassword"
                      type="password"
                      required
                      placeholder={t('home.confirmYourPassword')}
                      value={registerForm.confirmPassword}
                      onChange={handleRegisterChange}
                      className="vv-glass-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="reg-dob" className="text-sm text-gray-300">{t('home.dateOfBirth')} *</Label>
                    <input
                      id="reg-dob"
                      type="date"
                      value={registerForm.dob}
                      onChange={(e) => setRegisterForm({...registerForm, dob: e.target.value})}
                      className="vv-glass-input"
                      max={new Date().toISOString().split('T')[0]}
                      required
                    />
                    {registerErrors.dob && (
                      <p className="text-sm text-red-500" data-testid="dob-error">{registerErrors.dob}</p>
                    )}
                  </div>
                  <button 
                    type="submit"
                    className="flex items-center justify-center bg-cyan-500 hover:bg-cyan-600 text-white w-full py-3 rounded-lg font-semibold press-scale"
                    disabled={isRegisterLoading}
                    data-testid="register-submit"
                  >
                    {isRegisterLoading ? t('home.creatingAccount') : t('home.createUserAccount')}
                  </button>
                </form>
              )}

              {registrationType === 'venue' && (
                <form onSubmit={handleVenueRegister} className="space-y-4 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setRegistrationType('selection')}
                    className="flex items-center vv-btn-outline press-scale mb-2 text-sm"
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" /> {t('home.back')}
                  </button>
                  
                  <div className="pb-3 mb-3 border-b border-border">
                    <h3 className="font-semibold text-sm text-cyan-400">{t('home.venueInformation')}</h3>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-name">{t('home.venueName')}</Label>
                    <input
                      id="venue-name"
                      name="venueName"
                      type="text"
                      required
                      placeholder={t('home.enterVenueName')}
                      value={venueRegisterForm.venueName}
                      onChange={handleVenueRegisterChange}
                      className="vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-description">{t('home.venueDescription')}</Label>
                    <textarea
                      id="venue-description"
                      name="venueDescription"
                      required
                      placeholder={t('home.describeVenue')}
                      value={venueRegisterForm.venueDescription}
                      onChange={handleVenueRegisterChange}
                      rows={3}
                      className="vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-type">{t('home.venueType')}</Label>
                    <Select value={venueRegisterForm.venueType} onValueChange={handleVenueTypeChange}>
                      <SelectTrigger>
                        <SelectValue placeholder={t('home.selectVenueType')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bar">Bar</SelectItem>
                        <SelectItem value="club">Club</SelectItem>
                        <SelectItem value="cafe">Cafe</SelectItem>
                        <SelectItem value="conference">Conference Center</SelectItem>
                        <SelectItem value="school">School</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-address">{t('home.venueAddress')}</Label>
                    <input
                      id="venue-address"
                      name="venueAddress"
                      type="text"
                      required
                      placeholder={t('home.streetAddress')}
                      value={venueRegisterForm.venueAddress}
                      onChange={handleVenueRegisterChange}
                      className="vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="venue-city">{t('home.venueCity')}</Label>
                      <button
                        type="button"
                        onClick={detectLocation}
                        disabled={isDetectingLocation}
                        className="vv-btn-outline press-scale text-xs h-7 px-2"
                      >
                        {isDetectingLocation ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Navigation className="h-3 w-3" />
                        )}
                        {t('home.detectLocation')}
                      </button>
                    </div>
                    <input
                      id="venue-city"
                      name="venueCity"
                      type="text"
                      required
                      placeholder={t('home.venueCity')}
                      value={venueRegisterForm.venueCity}
                      onChange={handleVenueRegisterChange}
                      className="vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-image">{t('home.interiorPhoto')}</Label>
                    <div className="space-y-3">
                      {venueImagePreview && (
                        <div className="relative w-full h-32 rounded-lg overflow-hidden">
                          <img 
                            src={venueImagePreview} 
                            alt="Venue preview" 
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setVenueImageFile(null);
                              setVenueImagePreview(null);
                            }}
                            className="absolute top-2 right-2 w-6 h-6 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center text-white text-sm"
                          >
                            ×
                          </button>
                        </div>
                      )}
                      <input
                        id="venue-image"
                        type="file"
                        accept="image/*"
                        onChange={handleVenueImageChange}
                        className="vv-glass-input file:mr-3 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-sm file:bg-cyan-500/20 file:text-cyan-400 hover:file:bg-cyan-500/30"
                      />
                    </div>
                  </div>
                  
                  <div className="pb-3 mb-3 mt-6 border-b border-border">
                    <h3 className="font-semibold text-sm text-cyan-400">{t('home.accountCredentials')}</h3>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-username">{t('home.username')}</Label>
                    <input
                      id="venue-username"
                      name="username"
                      type="text"
                      required
                      placeholder={t('home.chooseUsername')}
                      value={venueRegisterForm.username}
                      onChange={handleVenueRegisterChange}
                      className="vv-glass-input"
                      data-testid="register-username-input"
                    />
                    {venueRegisterErrors.username && (
                      <p className="text-sm text-red-500">{venueRegisterErrors.username}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-email">{t('home.email')}</Label>
                    <input
                      id="venue-email"
                      name="email"
                      type="email"
                      required
                      placeholder={t('home.enterEmail')}
                      value={venueRegisterForm.email}
                      onChange={handleVenueRegisterChange}
                      className="vv-glass-input"
                      data-testid="register-email-input"
                    />
                    {venueRegisterErrors.email && (
                      <p className="text-sm text-red-500">{venueRegisterErrors.email}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-password">{t('home.password')}</Label>
                    <input
                      id="venue-password"
                      name="password"
                      type="password"
                      required
                      placeholder={t('home.choosePassword')}
                      value={venueRegisterForm.password}
                      onChange={handleVenueRegisterChange}
                      className="vv-glass-input"
                      data-testid="register-password-input"
                    />
                    {venueRegisterErrors.password && (
                      <p className="text-sm text-red-500">{venueRegisterErrors.password}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-confirm-password">{t('home.confirmPassword')}</Label>
                    <input
                      id="venue-confirm-password"
                      name="confirmPassword"
                      type="password"
                      required
                      placeholder={t('home.confirmYourPassword')}
                      value={venueRegisterForm.confirmPassword}
                      onChange={handleVenueRegisterChange}
                      className="vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-reg-dob" className="text-sm text-gray-300">{t('home.dateOfBirth')} *</Label>
                    <input
                      id="venue-reg-dob"
                      type="date"
                      value={venueRegisterForm.dob}
                      onChange={(e) => setVenueRegisterForm({...venueRegisterForm, dob: e.target.value})}
                      className="vv-glass-input"
                      max={new Date().toISOString().split('T')[0]}
                      required
                    />
                  </div>
                  
                  <button 
                    type="submit"
                    className="flex items-center justify-center bg-cyan-500 hover:bg-cyan-600 text-white w-full py-3 rounded-lg font-semibold press-scale"
                    disabled={isRegisterLoading}
                    data-testid="register-submit"
                  >
                    {isRegisterLoading ? t('home.creatingAccount') : t('home.createVenueAccount')}
                  </button>
                </form>
              )}
            </TabsContent>
          </Tabs>
          </div>
          <div className="px-6 pb-6 pt-2 relative z-10">
            <div className="space-y-2 w-full">
              <p className="text-sm text-center font-medium text-muted-foreground">{t('home.venueViewFeatures')}</p>
              <div className="grid grid-cols-1 gap-2 text-sm text-muted-foreground">
                <div className="flex items-center">
                  <MapPin className="h-4 w-4 mr-2 text-cyan-400" />
                  <span>{t('home.featureCheckIn')}</span>
                </div>
                <div className="flex items-center">
                  <Users className="h-4 w-4 mr-2 text-cyan-400" />
                  <span>{t('home.featureConnect')}</span>
                </div>
                <div className="flex items-center">
                  <Zap className="h-4 w-4 mr-2 text-cyan-400" />
                  <span>{t('home.featureBoost')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-white/10 text-center">
          <p className="text-xs text-muted-foreground">
            Need help?{' '}
            <a href="mailto:support@venuevue.social" className="text-cyan-400 hover:underline">support@venuevue.social</a>
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            &copy; {new Date().getFullYear()} VenueVue. All rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}
