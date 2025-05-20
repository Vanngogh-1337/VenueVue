import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MapPin, Users, Zap, LogIn } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function Home() {
  const [_, setLocation] = useLocation();
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [isLoading, setIsLoading] = useState(false);
  const { isAuthenticated, login } = useAuth();
  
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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login(loginForm.username, loginForm.password);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-8">
      <Card className="w-full">
        <CardHeader className="text-center">
          <MapPin className="text-primary h-12 w-12 mx-auto mb-4" />
          <CardTitle className="text-3xl">Welcome to VenueView</CardTitle>
          <CardDescription>Connect with people at real places</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-1">
              <TabsTrigger value="login">Login</TabsTrigger>
            </TabsList>
            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="username">Username</Label>
                  <Input
                    id="username"
                    name="username"
                    type="text"
                    required
                    placeholder="Enter your username (e.g., timmy)"
                    value={loginForm.username}
                    onChange={handleChange}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={loginForm.password}
                    onChange={handleChange}
                  />
                </div>
                <Button 
                  type="submit"
                  className="w-full"
                  disabled={isLoading}
                >
                  {isLoading ? "Logging in..." : (
                    <>
                      <LogIn className="h-4 w-4 mr-2" /> Log In
                    </>
                  )}
                </Button>
              </form>
              <div className="mt-4">
                <p className="text-sm text-gray-500 text-center">
                  <b>Demo Accounts:</b> Use "timmy" or "jimmy" with the password "13qeadzc@#WESDXC"
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          <div className="space-y-2 w-full">
            <p className="text-sm text-gray-500 text-center font-medium">VenueView Features</p>
            <div className="grid grid-cols-1 gap-2 text-sm">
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
      </Card>
    </div>
  );
}
