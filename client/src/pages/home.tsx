import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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
    password: '', 
    confirmPassword: '' 
  });
  const [venueRegisterForm, setVenueRegisterForm] = useState({
    venueName: '',
    venueDescription: '',
    venueType: '',
    venueAddress: '',
    venueCity: '',
    venueImageUrl: '',
    username: '',
    password: '',
    confirmPassword: ''
  });
  const [venueImageFile, setVenueImageFile] = useState<File | null>(null);
  const [venueImagePreview, setVenueImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRegisterLoading, setIsRegisterLoading] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  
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
    const sanitizedUsername = loginForm.username.trim();
    if (!sanitizedUsername) {
      toast({
        title: "Invalid Username",
        description: "Please enter a valid username",
        variant: "destructive",
      });
      return;
    }
    setIsLoading(true);
    try {
      await login(sanitizedUsername, loginForm.password);
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const sanitizedUsername = registerForm.username.trim();
    if (!sanitizedUsername) {
      toast({
        title: "Invalid Username",
        description: "Please enter a valid username",
        variant: "destructive",
      });
      return;
    }
    
    // Validate password match
    if (registerForm.password !== registerForm.confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please make sure your passwords match",
        variant: "destructive",
      });
      return;
    }
    
    // Validate password length
    if (registerForm.password.length < 6) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 6 characters long",
        variant: "destructive",
      });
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
      setRegisterForm({ username: '', password: '', confirmPassword: '' });
      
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
    
    // Validate password match
    if (venueRegisterForm.password !== venueRegisterForm.confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "Please make sure your passwords match",
        variant: "destructive",
      });
      return;
    }
    
    // Validate password length
    if (venueRegisterForm.password.length < 6) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 6 characters long",
        variant: "destructive",
      });
      return;
    }

    // Sanitize all form fields
    const sanitizedVenueName = venueRegisterForm.venueName.trim();
    const sanitizedVenueDescription = venueRegisterForm.venueDescription.trim();
    const sanitizedVenueAddress = venueRegisterForm.venueAddress.trim();
    const sanitizedVenueCity = venueRegisterForm.venueCity.trim();
    const sanitizedUsername = venueRegisterForm.username.trim();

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

    if (!sanitizedUsername) {
      toast({
        title: "Invalid Username",
        description: "Please enter a valid username",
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
      <div className="ps5-card-glass w-full max-w-md relative overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <img 
            src={logoImage} 
            alt="" 
            className="w-[1536px] h-[1536px] object-contain opacity-[0.08]"
          />
        </div>
        <CardHeader className="text-center relative z-10">
          <img 
            src={logoImage} 
            alt="VenueVue" 
            className="h-[600px] w-auto mx-auto -mb-[200px] object-contain pointer-events-none"
          />
          <CardTitle className="text-display">Welcome to VenueVue</CardTitle>
          <CardDescription className="text-caption mt-2">Connect with people at real places</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
            </TabsList>
            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <input
                    id="username"
                    name="username"
                    type="text"
                    required
                    placeholder="Enter your username (e.g., timmy)"
                    value={loginForm.username}
                    onChange={handleChange}
                    className="ps5-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={loginForm.password}
                    onChange={handleChange}
                    className="ps5-input"
                  />
                </div>
                <button 
                  type="submit"
                  className="ps5-btn-primary press-scale w-full"
                  disabled={isLoading}
                >
                  {isLoading ? "Logging in..." : (
                    <>
                      <LogIn className="h-4 w-4 mr-2" /> Log In
                    </>
                  )}
                </button>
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
                      className="ps5-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-password">Password</Label>
                    <input
                      id="register-password"
                      name="password"
                      type="password"
                      required
                      placeholder="Choose a password"
                      value={registerForm.password}
                      onChange={handleRegisterChange}
                      className="ps5-input"
                    />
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
                      className="ps5-input"
                    />
                  </div>
                  <button 
                    type="submit"
                    className="ps5-btn-primary press-scale w-full"
                    disabled={isRegisterLoading}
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
                  
                  <div className="border-b pb-3 mb-3">
                    <h3 className="font-semibold text-sm">Venue Information</h3>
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
                      className="ps5-input"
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
                      className="ps5-input"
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
                      className="ps5-input"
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
                      className="ps5-input"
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
                        className="ps5-input file:mr-3 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-sm file:bg-cyan-500/20 file:text-cyan-400 hover:file:bg-cyan-500/30"
                      />
                    </div>
                  </div>
                  
                  <div className="border-b pb-3 mb-3 mt-6">
                    <h3 className="font-semibold text-sm">Account Credentials</h3>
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
                      className="ps5-input"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="venue-password">Password</Label>
                    <input
                      id="venue-password"
                      name="password"
                      type="password"
                      required
                      placeholder="Choose a password"
                      value={venueRegisterForm.password}
                      onChange={handleVenueRegisterChange}
                      className="ps5-input"
                    />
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
                      className="ps5-input"
                    />
                  </div>
                  
                  <button 
                    type="submit"
                    className="ps5-btn-primary press-scale w-full"
                    disabled={isRegisterLoading}
                  >
                    {isRegisterLoading ? "Creating Account..." : "Create Venue Account"}
                  </button>
                </form>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          <div className="space-y-2 w-full">
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center font-medium">VenueView Features</p>
            <div className="grid grid-cols-1 gap-2 text-sm text-gray-700 dark:text-gray-300">
              <div className="flex items-center">
                <MapPin className="h-4 w-4 text-primary mr-2" />
                <span>Check in at venues and see who's there</span>
              </div>
              <div className="flex items-center">
                <Users className="h-4 w-4 text-primary mr-2" />
                <span>Connect with others at the same location</span>
              </div>
              <div className="flex items-center">
                <Zap className="h-4 w-4 text-primary mr-2" />
                <span>Boost your profile to stand out in the crowd</span>
              </div>
            </div>
          </div>
        </CardFooter>
      </div>
    </div>
  );
}
