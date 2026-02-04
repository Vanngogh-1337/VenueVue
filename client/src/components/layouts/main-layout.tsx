import { useState, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getCurrentUser, checkOut, getUnreadMessageCount, getUnreadNotificationCount } from "@/lib/api";
import { LogOut, Heart, User, UserCheck, Settings, Sun, Moon, Inbox, Map, Camera, LayoutDashboard, MapPin, Compass } from "lucide-react";
import logoImage from "@assets/Gemini_Generated_Image_1umytx1umytx1umy-removebg-preview_(1)_1769879349191.png";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/components/theme-provider";
import { UserMenuPopover } from "@/components/UserMenuPopover";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const [location] = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userAvatarRef = useRef<HTMLButtonElement>(null);
  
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

  const primaryNavItems = [
    { id: 'explore', href: '/venues', icon: Compass, label: 'Explore' },
    { id: 'map', href: '/map', icon: Map, label: 'Map' },
    { id: 'stories', href: '/stories', icon: Camera, label: 'Stories' },
    { id: 'following', href: '/following', icon: UserCheck, label: 'Following' },
    { id: 'messages', href: '/inbox', icon: Inbox, label: 'Messages', badge: totalInboxBadge },
    { id: 'profile', href: '/profile', icon: User, label: 'Profile' },
  ];

  const conditionalNavItems = [
    ...(user?.datingMode ? [{ id: 'matches', href: '/matches', icon: Heart, label: 'Matches' }] : []),
    ...(user?.userType === 'venue' ? [{ id: 'dashboard', href: '/venue/dashboard', icon: LayoutDashboard, label: 'Venue Ops' }] : []),
    ...(user?.isAdmin === true ? [{ id: 'admin', href: '/admin', icon: Settings, label: 'Admin' }] : []),
  ];

  const desktopNavItems = [...primaryNavItems, ...conditionalNavItems];

  const mobileNavItems = [
    { id: 'explore', href: '/venues', icon: Compass, label: 'Explore' },
    { id: 'map', href: '/map', icon: Map, label: 'Map' },
    { id: 'stories', href: '/stories', icon: Camera, label: 'Stories' },
    { id: 'messages', href: '/inbox', icon: Inbox, label: 'Messages', badge: totalInboxBadge },
    { id: 'profile', href: '/profile', icon: User, label: 'Profile' },
  ];

  const isActiveRoute = (item: { href: string; matchPrefix?: string }) => {
    if (item.matchPrefix) {
      return location.startsWith(item.matchPrefix);
    }
    return location === item.href;
  };

  return (
    <div className="ps5-background min-h-screen flex flex-col">
      {/* PS5 Header */}
      <header className="ps5-header">
        <div className="ps5-header-content">
          <Link href="/venues" className="flex items-center space-x-2">
            <img 
              src={logoImage} 
              alt="VenueVue" 
              className="h-12 md:h-14 w-auto object-contain"
            />
          </Link>
          
          {isAuthenticated && (
            <div className="flex items-center space-x-3">
              {/* Theme toggle button */}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                data-testid="theme-toggle"
                className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm text-white border-2 border-white/30 transition-transform hover:scale-105 hover:bg-white/30 press-scale"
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
              
              {/* Profile avatar - User Menu Trigger */}
              <div className="relative">
                <button
                  ref={userAvatarRef}
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  data-testid="user-menu-trigger"
                  aria-label="Open user menu"
                  aria-expanded={showUserMenu}
                  aria-haspopup="true"
                  className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white border-2 border-white/30 transition-transform hover:scale-105 press-scale overflow-hidden focus:outline-none focus:ring-2 focus:ring-[var(--neon-cyan)] focus:ring-offset-2 focus:ring-offset-transparent"
                >
                  {user?.profilePictureUrl ? (
                    <img 
                      src={user.profilePictureUrl} 
                      alt={user.username || 'Profile'} 
                      className="w-full h-full object-cover"
                    />
                  ) : user?.username ? (
                    <span className="font-bold text-sm uppercase">
                      {user.username.charAt(0)}
                    </span>
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                </button>
                <UserMenuPopover 
                  isOpen={showUserMenu} 
                  onClose={() => setShowUserMenu(false)}
                  triggerRef={userAvatarRef}
                />
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Header spacer to push content below fixed header */}
      <div className={`header-spacer ${showNavigation ? 'md:with-nav' : ''}`} />

      {/* Desktop Navigation tabs - PS5 style */}
      {showNavigation && (
        <nav className="ps5-desktop-nav vv-glass-v3 vv-glass-nav" data-glass="true">
          <div className="app-shell-nav-container">
            <div className="flex justify-center">
              {desktopNavItems.map((item) => {
                const isActive = isActiveRoute(item);
                const Icon = item.icon;
                const badge = 'badge' in item ? (item.badge as number) : 0;
                return (
                  <Link 
                    key={item.id}
                    href={item.href} 
                    className={`ps5-desktop-nav-item ${isActive ? 'active' : ''}`}
                    data-nav-item={item.id}
                  >
                    <span className="ps5-nav-item-content">
                      <Icon className="ps5-nav-item-icon" />
                      <span className="ps5-nav-item-label">{item.label}</span>
                      {badge > 0 && (
                        <span className="ps5-nav-badge">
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
      <main className={`flex-grow ${showNavigation ? 'pb-24 md:pb-8' : 'pb-6 md:pb-8'}`}>
        <div className="app-shell-content">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation - PS5 style, icon-only */}
      {showNavigation && (
        <nav className="md:hidden ps5-bottom-nav vv-glass-v3 vv-glass-nav" data-glass="true">
          <div className="ps5-nav-container">
            {mobileNavItems.map((item) => {
              const isActive = isActiveRoute(item);
              const Icon = item.icon;
              const badge = 'badge' in item ? (item.badge as number) : 0;
              return (
                <Link 
                  key={item.id}
                  href={item.href}
                  className={`ps5-nav-item ${isActive ? 'active' : ''}`}
                  data-nav-item={item.id}
                >
                  <Icon className="ps5-nav-icon" />
                  {badge > 0 && (
                    <span className="ps5-nav-badge">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
