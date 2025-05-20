import { useEffect } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { MapPin, Users, Zap } from "lucide-react";

export default function Home() {
  const [_, setLocation] = useLocation();

  // Auto-redirect if the URL is incorrect
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.pathname === "/") {
      // We're good, we're on the home page
    } else {
      // We're on an incorrect URL, redirect to home
      setLocation('/');
    }
  }, [setLocation]);

  return (
    <div className="max-w-md mx-auto py-8">
      <div className="bg-white rounded-xl shadow-md overflow-hidden p-6 md:p-8">
        {/* Welcome header */}
        <div className="text-center mb-8">
          <MapPin className="text-primary h-12 w-12 mx-auto mb-4" />
          <h2 className="text-3xl font-bold text-gray-800">Welcome to VenueView</h2>
          <p className="text-gray-600 mt-2">Connect with people at real places</p>
        </div>

        {/* Features list */}
        <div className="space-y-4 mb-8">
          <div className="flex items-start">
            <div className="flex-shrink-0 h-6 w-6 text-primary">
              <MapPin className="h-5 w-5" />
            </div>
            <p className="ml-3 text-gray-700">Check in to venues and connect with others</p>
          </div>
          <div className="flex items-start">
            <div className="flex-shrink-0 h-6 w-6 text-primary">
              <Users className="h-5 w-5" />
            </div>
            <p className="ml-3 text-gray-700">See who's at the same location</p>
          </div>
          <div className="flex items-start">
            <div className="flex-shrink-0 h-6 w-6 text-primary">
              <Zap className="h-5 w-5" />
            </div>
            <p className="ml-3 text-gray-700">Boost your profile to stand out</p>
          </div>
        </div>

        {/* Get started button */}
        <Button 
          onClick={() => setLocation('/venues')} 
          className="w-full bg-primary hover:bg-primary/90 text-white font-medium py-3 px-4 rounded-lg"
        >
          <span>Get Started</span>
          <span className="ml-2">→</span>
        </Button>
      </div>
    </div>
  );
}
