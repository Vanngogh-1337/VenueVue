import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getCurrentUser, checkOut } from "@/lib/api";
import { MapPin, LogOut, Heart, User, Users, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const [location] = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated, logout } = useAuth();
  
  const { data: currentUser, refetch } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: () => getCurrentUser(),
    enabled: isAuthenticated
  });

  const handleLogout = async () => {
    try {
      if (currentUser) {
        await checkOut();
      }
      await logout();
      
      toast({
        title: "Logged Out",
        description: "You have been logged out successfully",
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to log out",
        variant: "destructive",
      });
    }
  };

  const showNavigation = isAuthenticated && location !== '/';

  const navItems = [
    { href: '/venues', icon: MapPin, label: 'Venues' },
    { href: currentUser?.venueId ? `/venue/${currentUser.venueId}` : '/venues', icon: Users, label: 'People', matchPrefix: '/venue/' },
    { href: '/matches', icon: Heart, label: 'Matches' },
    { href: '/profile', icon: User, label: 'Profile' },
    ...(user?.isAdmin ? [{ href: '/admin', icon: Settings, label: 'Admin' }] : []),
  ];

  const isActiveRoute = (item: typeof navItems[0]) => {
    if (item.matchPrefix) {
      return location.startsWith(item.matchPrefix);
    }
    return location === item.href;
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Gradient Header */}
      <header className="gradient-header shadow-lg safe-area-top">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link href="/venues" className="flex items-center space-x-2">
            <div className="bg-white/20 backdrop-blur-sm rounded-lg p-1.5">
              <MapPin className="text-white h-5 w-5" />
            </div>
            <h1 className="font-bold text-2xl text-white">VenueView</h1>
          </Link>
          
          {isAuthenticated && (
            <div className="flex items-center space-x-3">
              {/* Desktop user info */}
              <span className="hidden md:inline-block text-white/90 font-medium">
                {user?.username || (currentUser && currentUser.displayName)}
              </span>
              
              {/* Profile icon for mobile */}
              <Link href="/profile">
                <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white border-2 border-white/30 transition-transform hover:scale-105">
                  {currentUser?.displayName ? (
                    <span className="font-bold text-sm uppercase">
                      {currentUser.displayName.charAt(0)}
                    </span>
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                </div>
              </Link>
              
              {/* Logout button - desktop only */}
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleLogout}
                className="hidden md:flex text-white/90 hover:text-white hover:bg-white/20"
              >
                <LogOut className="h-4 w-4 mr-1" /> Log out
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* Desktop Navigation tabs */}
      {showNavigation && (
        <nav className="hidden md:block bg-white shadow-sm">
          <div className="max-w-7xl mx-auto">
            <div className="flex">
              {navItems.map((item) => {
                const isActive = isActiveRoute(item);
                const Icon = item.icon;
                return (
                  <Link 
                    key={item.href}
                    href={item.href} 
                    className={`flex-1 py-4 px-4 text-center font-medium text-sm border-b-2 transition-all duration-200 ${
                      isActive 
                        ? 'border-primary text-primary bg-primary/5' 
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className="inline-block mr-2 h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      {/* Main content */}
      <main className={`flex-grow container mx-auto px-4 py-6 md:py-8 ${showNavigation ? 'pb-24 md:pb-8' : ''}`}>
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      {showNavigation && (
        <nav className="md:hidden bottom-nav z-50">
          <div className="flex justify-around items-center py-1">
            {navItems.map((item) => {
              const isActive = isActiveRoute(item);
              const Icon = item.icon;
              return (
                <Link 
                  key={item.href}
                  href={item.href}
                  className={`bottom-nav-item ${isActive ? 'active' : ''}`}
                >
                  <Icon className={`h-6 w-6 transition-transform ${isActive ? 'scale-110' : ''}`} />
                  <span className="text-xs mt-1 font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
