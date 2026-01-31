import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getCurrentUser, checkOut, getUnreadMessageCount, getUnreadNotificationCount } from "@/lib/api";
import { LogOut, Heart, User, Users, Settings, Sun, Moon, MessageCircle, Inbox, Map, Camera, LayoutDashboard, MapPin } from "lucide-react";
import logoImage from "@assets/Gemini_Generated_Image_1umytx1umytx1umy-removebg-preview_(1)_1769879349191.png";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/components/theme-provider";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const [location] = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  
  const { data: currentUser, refetch } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: () => getCurrentUser(),
    enabled: isAuthenticated
  });

  const { data: unreadData } = useQuery({
    queryKey: ['/api/dm/unread-count'],
    queryFn: () => getUnreadMessageCount(),
    enabled: isAuthenticated && user?.datingMode,
    refetchInterval: 10000,
  });

  const { data: notificationCountData } = useQuery({
    queryKey: ['/api/notifications/count'],
    queryFn: () => getUnreadNotificationCount(),
    enabled: isAuthenticated,
    refetchInterval: 10000,
  });

  const unreadCount = unreadData?.count || 0;
  const unreadNotificationCount = notificationCountData?.count || 0;
  const totalInboxBadge = unreadCount + unreadNotificationCount;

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

  const desktopNavItems = [
    { id: 'venues', href: '/venues', icon: MapPin, label: 'Venues' },
    { id: 'map', href: '/map', icon: Map, label: 'Map' },
    { id: 'stories', href: '/stories', icon: Camera, label: 'Stories' },
    { id: 'people', href: currentUser?.venueId ? `/venue/${currentUser.venueId}` : '/venues', icon: Users, label: 'People', matchPrefix: '/venue/' },
    ...(user?.datingMode ? [{ id: 'matches', href: '/matches', icon: Heart, label: 'Matches' }] : []),
    { id: 'inbox', href: '/inbox', icon: Inbox, label: 'Inbox', badge: totalInboxBadge },
    { id: 'profile', href: '/profile', icon: User, label: 'Profile' },
    ...(user?.userType === 'venue' ? [{ id: 'dashboard', href: '/venue/dashboard', icon: LayoutDashboard, label: 'Dashboard' }] : []),
    ...(user?.isAdmin ? [{ id: 'admin', href: '/admin', icon: Settings, label: 'Admin' }] : []),
  ];

  const mobileNavItems = [
    { id: 'venues', href: '/venues', icon: MapPin, label: 'Venues' },
    { id: 'map', href: '/map', icon: Map, label: 'Map' },
    { id: 'stories', href: '/stories', icon: Camera, label: 'Stories' },
    ...(user?.datingMode ? [{ id: 'matches', href: '/matches', icon: Heart, label: 'Matches' }] : []),
    { id: 'inbox', href: '/inbox', icon: Inbox, label: 'Inbox', badge: totalInboxBadge },
    { id: 'profile', href: '/profile', icon: User, label: 'Profile' },
  ];

  const isActiveRoute = (item: { href: string; matchPrefix?: string }) => {
    if (item.matchPrefix) {
      return location.startsWith(item.matchPrefix);
    }
    return location === item.href;
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-900">
      {/* Sticky Gradient Header */}
      <header className="sticky-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link href="/venues" className="flex items-center space-x-2">
            <img 
              src={logoImage} 
              alt="VenueVue" 
              className="h-10 w-auto object-contain"
            />
          </Link>
          
          {isAuthenticated && (
            <div className="flex items-center space-x-3">
              {/* Theme toggle button */}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm text-white border-2 border-white/30 transition-transform hover:scale-105 hover:bg-white/30"
              >
                {theme === "dark" ? (
                  <Sun className="h-5 w-5" />
                ) : (
                  <Moon className="h-5 w-5" />
                )}
              </Button>
              
              {/* Desktop user info */}
              <span className="hidden md:inline-block text-white/90 font-medium">
                {user?.username || (currentUser && currentUser.displayName)}
              </span>
              
              {/* Profile avatar */}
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

      {/* Header spacer to push content below fixed header */}
      <div className={`header-spacer ${showNavigation ? 'md:with-nav' : ''}`} />

      {/* Desktop Navigation tabs - sticky below header */}
      {showNavigation && (
        <nav className="desktop-nav hidden md:block">
          <div className="max-w-7xl mx-auto">
            <div className="flex">
              {desktopNavItems.map((item) => {
                const isActive = isActiveRoute(item);
                const Icon = item.icon;
                const badge = 'badge' in item ? (item.badge as number) : 0;
                return (
                  <Link 
                    key={item.id}
                    href={item.href} 
                    className={`flex-1 py-4 px-4 text-center font-medium text-sm border-b-2 transition-all duration-200 relative ${
                      isActive 
                        ? 'border-primary text-primary bg-primary/5 dark:bg-primary/10' 
                        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
                    }`}
                  >
                    <span className="relative inline-flex items-center">
                      <Icon className="inline-block mr-2 h-4 w-4" />
                      {item.label}
                      {badge > 0 && (
                        <span className="absolute -top-2 -right-4 bg-red-500 text-white text-xs rounded-full h-5 min-w-5 flex items-center justify-center px-1">
                          {badge > 99 ? '99+' : badge}
                        </span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      {/* Main content with proper spacing for sticky header and bottom nav */}
      <main className={`flex-grow container mx-auto px-4 pt-6 md:pt-8 ${showNavigation ? 'pb-24 md:pb-8' : 'pb-6 md:pb-8'}`}>
        {children}
      </main>

      {/* Mobile Bottom Navigation - excludes admin */}
      {showNavigation && (
        <nav className="md:hidden bottom-nav">
          <div className="flex justify-around items-center py-1">
            {mobileNavItems.map((item) => {
              const isActive = isActiveRoute(item);
              const Icon = item.icon;
              const badge = 'badge' in item ? (item.badge as number) : 0;
              return (
                <Link 
                  key={item.id}
                  href={item.href}
                  className={`bottom-nav-item ${isActive ? 'active' : ''} relative`}
                >
                  <div className="relative">
                    <Icon className={`h-6 w-6 transition-transform ${isActive ? 'scale-110' : ''}`} />
                    {badge > 0 && (
                      <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 min-w-4 flex items-center justify-center px-0.5 text-[10px]">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    )}
                  </div>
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
