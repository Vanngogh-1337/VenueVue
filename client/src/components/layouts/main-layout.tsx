import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getCurrentUser, checkOut } from "@/lib/api";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const [location] = useLocation();
  const { toast } = useToast();
  
  const { data: currentUser, refetch } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: () => getCurrentUser(),
  });

  const handleLogout = async () => {
    try {
      await checkOut();
      queryClient.invalidateQueries({ queryKey: ['/api/user/current'] });
      toast({
        title: "Logged Out",
        description: "You have been checked out",
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to check out",
        variant: "destructive",
      });
    }
  };

  // Only show navigation when the user has accessed the app (not on home page)
  const showNavigation = location !== '/';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <MapPin className="text-primary h-5 w-5" />
            <h1 className="font-bold text-2xl text-primary">VenueView</h1>
          </div>
          
          {currentUser && (
            <div className="flex items-center space-x-4">
              <span className="font-medium">{currentUser.displayName}</span>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleLogout}
                className="text-sm text-gray-600 hover:text-primary"
              >
                Log out
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* Navigation tabs */}
      {showNavigation && (
        <div className="bg-white shadow-sm mt-1">
          <div className="max-w-7xl mx-auto">
            <div className="flex overflow-x-auto">
              <Link href="/venues">
                <a className={`flex-1 py-4 px-4 text-center font-medium text-sm border-b-2 transition-colors duration-150 whitespace-nowrap ${location === '/venues' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                  <MapPin className="inline-block mr-2 h-4 w-4" /> Venues
                </a>
              </Link>
              
              <Link href={currentUser?.venueId ? `/venue/${currentUser.venueId}` : '/venues'}>
                <a className={`flex-1 py-4 px-4 text-center font-medium text-sm border-b-2 transition-colors duration-150 whitespace-nowrap ${location.startsWith('/venue/') ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                  <span className="inline-block mr-2">👥</span> People Here
                </a>
              </Link>
              
              <Link href="/profile">
                <a className={`flex-1 py-4 px-4 text-center font-medium text-sm border-b-2 transition-colors duration-150 whitespace-nowrap ${location === '/profile' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                  <span className="inline-block mr-2">👤</span> Profile
                </a>
              </Link>
              
              <Link href="/admin">
                <a className={`flex-1 py-4 px-4 text-center font-medium text-sm border-b-2 transition-colors duration-150 whitespace-nowrap ${location === '/admin' ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
                  <span className="inline-block mr-2">⚙️</span> Admin
                </a>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="flex-grow container mx-auto px-4 py-6 md:py-8">
        {children}
      </main>
    </div>
  );
}

import { queryClient } from "@/lib/queryClient";
