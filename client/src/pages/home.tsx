import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { MapPin, Users, Zap, LogIn, UserPlus, Building, ArrowLeft, Navigation, Loader2 } from "lucide-react";
import logoImage from "@assets/Gemini_Generated_Image_1umytx1umytx1umy-removebg-preview_(1)_1769879349191.png";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

type RegistrationType = 'selection' | 'user' | 'venue';

export default function Home() {
  const [_, setLocation] = useLocation();
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [registrationType, setRegistrationType] = useState<RegistrationType>('selection');
  const [registerForm, setRegisterForm] = useState({ 
    username: '', 
    email: '',
    password: '', 
    confirmPassword: '' 
  });
  const [registerErrors, setRegisterErrors] = useState<{username?: string; email?: string; password?: string}>({});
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
    confirmPassword: ''
  });
  const [venueRegisterErrors, setVenueRegisterErrors] = useState<{username?: string; email?: string; password?: string}>({});
  const [venueImageFile, setVenueImageFile] = useState<File | null>(null);
  const [venueImagePreview, setVenueImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRegisterLoading, setIsRegisterLoading] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [loginError, setLoginError] = useState(false);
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
        title: "Geolocation not supported",
        description: "Please enter your city manually",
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
            title: "Location detected",
            description: city ? `City: ${city}` : "Approximate address filled",
          });
        } catch (error) {
          console.error('Geocoding error:', error);
          toast({
            title: "Could not determine city",
            description: "Please enter your city manually",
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
          title: "Location access denied",
          description: "Please enter your city manually",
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
        title: "Missing Username",
        description: "Please enter your username",
        variant: "destructive",
      });
      return;
    }
    
    if (!loginForm.password) {
      setLoginError(true);
      setTimeout(() => setLoginError(false), 500);
      toast({
        title: "Missing Password",
        description: "Please enter your password",
        variant: "destructive",
      });
      return;
    }
    
    setIsLoading(true);
    setLoginError(false);
    try {
      const success = await login(sanitizedUsername, loginForm.password);
      if (!success) {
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
    const errors: {username?: string; email?: string; password?: string} = {};
    
    const sanitizedUsername = registerForm.username.trim();
    if (!sanitizedUsername) {
      errors.username = "Username is required";
    }
    
    // Validate email
    const sanitizedEmail = registerForm.email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!sanitizedEmail) {
      errors.email = "Email is required";
    } else if (!emailRegex.test(sanitizedEmail)) {
      errors.email = "Invalid email format";
    }
    
    // Validate password length (min 8 characters)
    if (!registerForm.password) {
      errors.password = "Password is required";
    } else if (registerForm.password.length < 8) {
      errors.password = "Password must be at least 8 characters";
    }
    
    // Validate password match
    if (registerForm.password !== registerForm.confirmPassword) {
      errors.password = "Passwords don't match";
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
          title: "Demo Account",
          description: `This is a demo account. Use password: 13qeadzc@#WESDXC`,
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
        })
      });
      
      // Check for errors
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.message || 'Failed to create account');
      }
      
      // Success! Show a message and reset the form
      toast({
        title: "Account Created",
        description: "Your account has been created successfully. You can now log in.",
        variant: "default",
      });
      
      // Auto login the user
      await login(sanitizedUsername, registerForm.password);
      // Reset the register form
      setRegisterForm({ username: '', email: '', password: '', confirmPassword: '' });
      
      // Switch to login tab - using a better method
      const loginTab = document.querySelector('[value="login"]');
      if (loginTab instanceof HTMLElement) {
        loginTab.click();
      }
      
    } catch (error) {
      console.error('Registration error:', error);
      toast({
        title: "Registration Failed",
        description: error instanceof Error ? error.message : "Failed to create account",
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
      errors.username = "Username is required";
    }
    
    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!sanitizedEmail) {
      errors.email = "Email is required";
    } else if (!emailRegex.test(sanitizedEmail)) {
      errors.email = "Invalid email format";
    }
    
    // Validate password length (min 8 characters)
    if (!venueRegisterForm.password) {
      errors.password = "Password is required";
    } else if (venueRegisterForm.password.length < 8) {
      errors.password = "Password must be at least 8 characters";
    }
    
    // Validate password match
    if (venueRegisterForm.password !== venueRegisterForm.confirmPassword) {
      errors.password = "Passwords don't match";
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
        title: "Missing Fields",
        description: "Please fill in all venue information",
        variant: "destructive",
      });
      return;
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
        title: "Venue Account Created",
        description: "Your venue account has been created successfully.",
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
        confirmPassword: ''
      });
      setVenueImageFile(null);
      setVenueImagePreview(null);
      setRegistrationType('selection');
      
    } catch (error) {
      console.error('Venue registration error:', error);
      toast({
        title: "Registration Failed",
        description: error instanceof Error ? error.message : "Failed to create venue account",
        variant: "destructive",
      });
    } finally {
      setIsRegisterLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[hsl(225,15%,8%)] via-[hsl(225,15%,10%)] to-[hsl(225,15%,8%)] flex items-center justify-center py-8 animate-fade-in">
      <div className="w-full max-w-md vv-trim-frame vv-trim-frame--cyan">
        <div 
          className="relative overflow-hidden rounded-[24px] vv-glass-v3 vv-glass-card" 
          style={{
            background: 'hsla(225, 20%, 10%, 0.54)',
            backdropFilter: 'blur(18px) saturate(1.4)',
            WebkitBackdropFilter: 'blur(18px) saturate(1.4)',
            border: '1px solid hsla(187, 92%, 49%, 0.15)',
          }}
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
              className="h-32 w-auto mx-auto mb-2 object-contain pointer-events-none"
            />
            <h2 className="text-display text-2xl font-semibold" style={{ color: 'var(--vv-text)' }}>Welcome to VenueVue</h2>
            <p className="text-caption mt-1" style={{ color: 'var(--vv-text-dim)' }}>Connect with people at real places</p>
          </div>
          <div className="px-6 pb-2 relative z-10">
          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 vv-glass-pill" style={{
              background: 'hsla(225, 20%, 12%, 0.6)',
              border: '1px solid hsla(187, 92%, 49%, 0.2)',
            }}>
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
            </TabsList>
            <TabsContent value="login">
              <form 
                ref={loginFormRef}
                onSubmit={handleLogin} 
                className={`space-y-4 mt-4 ${loginError ? 'auth-shake' : ''}`}
                data-testid="login-form"
              >
                <div className="space-y-2">
                  <Label htmlFor="username" style={{ color: 'var(--vv-text)' }}>Username</Label>
                  <div className="vv-glass-pill" style={{
                    background: 'hsla(225, 20%, 12%, 0.6)',
                    border: '1px solid hsla(187, 92%, 49%, 0.2)',
                    padding: '0',
                  }}>
                    <input
                      id="username"
                      name="username"
                      type="text"
                      placeholder="Enter your username (e.g., timmy)"
                      value={loginForm.username}
                      onChange={handleChange}
                      className={`ps5-input vv-glass-input ${loginError && !loginForm.username.trim() ? 'auth-input-error' : ''}`}
                      style={{ background: 'transparent', border: 'none' }}
                      data-testid="login-username-input"
                      autoComplete="username"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password" style={{ color: 'var(--vv-text)' }}>Password</Label>
                  <div className="vv-glass-pill" style={{
                    background: 'hsla(225, 20%, 12%, 0.6)',
                    border: '1px solid hsla(187, 92%, 49%, 0.2)',
                    padding: '0',
                  }}>
                    <input
                      id="password"
                      name="password"
                      type="password"
                      placeholder="Enter your password"
                      value={loginForm.password}
                      onChange={handleChange}
                      className={`ps5-input vv-glass-input ${loginError && !loginForm.password ? 'auth-input-error' : ''}`}
                      style={{ background: 'transparent', border: 'none' }}
                      data-testid="login-password-input"
                      autoComplete="current-password"
                    />
                  </div>
                </div>
                <button 
                  type="submit"
                  className={`ps5-btn-primary press-scale w-full vv-neon-bubble ${loginError ? 'auth-error-glow' : ''}`}
                  disabled={isLoading}
                  data-testid="login-submit"
                  style={{
                    background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-purple))',
                    border: '1px solid hsla(187, 92%, 49%, 0.4)',
                  }}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Logging in...
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4 mr-2" /> Log In
                    </>
                  )}
                </button>
                <div className="text-center mt-3">
                  <a href="/forgot-password" className="text-sm text-blue-600 dark:text-blue-400 hover:underline">
                    Forgot password?
                  </a>
                </div>
              </form>
              <div className="mt-4">
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                  <b>Demo Accounts:</b> Use "timmy" or "jimmy" with the password "13qeadzc@#WESDXC"
                </p>
              </div>
            </TabsContent>
            <TabsContent value="register">
              {registrationType === 'selection' && (
                <div className="space-y-4 mt-4">
                  <p className="text-center text-muted-foreground">Choose your account type</p>
                  <button 
                    className="ps5-btn-secondary press-scale w-full h-16"
                    onClick={() => setRegistrationType('user')}
                  >
                    <UserPlus className="h-5 w-5 mr-3" />
                    Register as User
                  </button>
                  <button 
                    className="ps5-btn-secondary press-scale w-full h-16"
                    onClick={() => setRegistrationType('venue')}
                  >
                    <Building className="h-5 w-5 mr-3" />
                    Register as Venue
                  </button>
                </div>
              )}

              {registrationType === 'user' && (
                <form onSubmit={handleRegister} className="space-y-4 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setRegistrationType('selection')}
                    className="ps5-btn-secondary press-scale mb-2 text-sm"
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" /> Back
                  </button>
                  <div className="space-y-2">
                    <Label htmlFor="register-username">Username</Label>
                    <input
                      id="register-username"
                      name="username"
                      type="text"
                      required
                      placeholder="Choose a username"
                      value={registerForm.username}
                      onChange={handleRegisterChange}
                      className="ps5-input vv-glass-input"
                      data-testid="register-username-input"
                    />
                    {registerErrors.username && (
                      <p className="text-sm text-red-500">{registerErrors.username}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-email">Email</Label>
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      required
                      placeholder="Enter your email"
                      value={registerForm.email}
                      onChange={handleRegisterChange}
                      className="ps5-input vv-glass-input"
                      data-testid="register-email-input"
                    />
                    {registerErrors.email && (
                      <p className="text-sm text-red-500">{registerErrors.email}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-password">Password</Label>
                    <input
                      id="register-password"
                      name="password"
                      type="password"
                      required
                      placeholder="Choose a password (min 8 characters)"
                      value={registerForm.password}
                      onChange={handleRegisterChange}
                      className="ps5-input vv-glass-input"
                      data-testid="register-password-input"
                    />
                    {registerErrors.password && (
                      <p className="text-sm text-red-500">{registerErrors.password}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm Password</Label>
                    <input
                      id="confirm-password"
                      name="confirmPassword"
                      type="password"
                      required
                      placeholder="Confirm your password"
                      value={registerForm.confirmPassword}
                      onChange={handleRegisterChange}
                      className="ps5-input vv-glass-input"
                    />
                  </div>
                  <button 
                    type="submit"
                    className="ps5-btn-primary press-scale w-full vv-neon-bubble"
                    disabled={isRegisterLoading}
                    data-testid="register-submit"
                    style={{
                      background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-purple))',
                      border: '1px solid hsla(187, 92%, 49%, 0.4)',
                    }}
                  >
                    {isRegisterLoading ? "Creating Account..." : "Create User Account"}
                  </button>
                </form>
              )}

              {registrationType === 'venue' && (
                <form onSubmit={handleVenueRegister} className="space-y-4 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setRegistrationType('selection')}
                    className="ps5-btn-secondary press-scale mb-2 text-sm"
                  >
                    <ArrowLeft className="h-4 w-4 mr-1" /> Back
                  </button>
                  
                  <div className="pb-3 mb-3" style={{ borderBottom: '1px solid hsla(187, 92%, 49%, 0.15)' }}>
                    <h3 className="font-semibold text-sm" style={{ color: 'var(--neon-cyan)' }}>Venue Information</h3>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-name">Venue Name</Label>
                    <input
                      id="venue-name"
                      name="venueName"
                      type="text"
                      required
                      placeholder="Enter your venue name"
                      value={venueRegisterForm.venueName}
                      onChange={handleVenueRegisterChange}
                      className="ps5-input vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-description">Description</Label>
                    <textarea
                      id="venue-description"
                      name="venueDescription"
                      required
                      placeholder="Describe your venue"
                      value={venueRegisterForm.venueDescription}
                      onChange={handleVenueRegisterChange}
                      rows={3}
                      className="ps5-input vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-type">Venue Type</Label>
                    <Select value={venueRegisterForm.venueType} onValueChange={handleVenueTypeChange}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select venue type" />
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
                    <Label htmlFor="venue-address">Address</Label>
                    <input
                      id="venue-address"
                      name="venueAddress"
                      type="text"
                      required
                      placeholder="Street address"
                      value={venueRegisterForm.venueAddress}
                      onChange={handleVenueRegisterChange}
                      className="ps5-input vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="venue-city">City</Label>
                      <button
                        type="button"
                        onClick={detectLocation}
                        disabled={isDetectingLocation}
                        className="ps5-btn-secondary press-scale text-xs h-7 px-2"
                      >
                        {isDetectingLocation ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Navigation className="h-3 w-3" />
                        )}
                        Detect Location
                      </button>
                    </div>
                    <input
                      id="venue-city"
                      name="venueCity"
                      type="text"
                      required
                      placeholder="City"
                      value={venueRegisterForm.venueCity}
                      onChange={handleVenueRegisterChange}
                      className="ps5-input vv-glass-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-image">Interior Photo (optional)</Label>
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
                        className="ps5-input vv-glass-input file:mr-3 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-sm file:bg-cyan-500/20 file:text-cyan-400 hover:file:bg-cyan-500/30"
                      />
                    </div>
                  </div>
                  
                  <div className="pb-3 mb-3 mt-6" style={{ borderBottom: '1px solid hsla(187, 92%, 49%, 0.15)' }}>
                    <h3 className="font-semibold text-sm" style={{ color: 'var(--neon-cyan)' }}>Account Credentials</h3>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-username">Username</Label>
                    <input
                      id="venue-username"
                      name="username"
                      type="text"
                      required
                      placeholder="Choose a username"
                      value={venueRegisterForm.username}
                      onChange={handleVenueRegisterChange}
                      className="ps5-input vv-glass-input"
                      data-testid="register-username-input"
                    />
                    {venueRegisterErrors.username && (
                      <p className="text-sm text-red-500">{venueRegisterErrors.username}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-email">Email</Label>
                    <input
                      id="venue-email"
                      name="email"
                      type="email"
                      required
                      placeholder="Enter your email"
                      value={venueRegisterForm.email}
                      onChange={handleVenueRegisterChange}
                      className="ps5-input vv-glass-input"
                      data-testid="register-email-input"
                    />
                    {venueRegisterErrors.email && (
                      <p className="text-sm text-red-500">{venueRegisterErrors.email}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-password">Password</Label>
                    <input
                      id="venue-password"
                      name="password"
                      type="password"
                      required
                      placeholder="Choose a password (min 8 characters)"
                      value={venueRegisterForm.password}
                      onChange={handleVenueRegisterChange}
                      className="ps5-input vv-glass-input"
                      data-testid="register-password-input"
                    />
                    {venueRegisterErrors.password && (
                      <p className="text-sm text-red-500">{venueRegisterErrors.password}</p>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-confirm-password">Confirm Password</Label>
                    <input
                      id="venue-confirm-password"
                      name="confirmPassword"
                      type="password"
                      required
                      placeholder="Confirm your password"
                      value={venueRegisterForm.confirmPassword}
                      onChange={handleVenueRegisterChange}
                      className="ps5-input vv-glass-input"
                    />
                  </div>
                  
                  <button 
                    type="submit"
                    className="ps5-btn-primary press-scale w-full vv-neon-bubble"
                    disabled={isRegisterLoading}
                    data-testid="register-submit"
                    style={{
                      background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-purple))',
                      border: '1px solid hsla(187, 92%, 49%, 0.4)',
                    }}
                  >
                    {isRegisterLoading ? "Creating Account..." : "Create Venue Account"}
                  </button>
                </form>
              )}
            </TabsContent>
          </Tabs>
          </div>
          <div className="px-6 pb-6 pt-2 relative z-10">
            <div className="space-y-2 w-full">
              <p className="text-sm text-center font-medium" style={{ color: 'var(--vv-text-dim)' }}>VenueView Features</p>
              <div className="grid grid-cols-1 gap-2 text-sm" style={{ color: 'var(--vv-text-dim)' }}>
                <div className="flex items-center">
                  <MapPin className="h-4 w-4 mr-2" style={{ color: 'var(--neon-cyan)' }} />
                  <span>Check in at venues and see who's there</span>
                </div>
                <div className="flex items-center">
                  <Users className="h-4 w-4 mr-2" style={{ color: 'var(--neon-cyan)' }} />
                  <span>Connect with others at the same location</span>
                </div>
                <div className="flex items-center">
                  <Zap className="h-4 w-4 mr-2" style={{ color: 'var(--neon-cyan)' }} />
                  <span>Boost your profile to stand out in the crowd</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
