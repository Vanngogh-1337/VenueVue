import { useState, useRef, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getCurrentUser, checkOut, getUnreadMessageCount, getUnreadNotificationCount } from "@/lib/api";
import { LogOut, Heart, User, UserCheck, Settings, Sun, Moon, Inbox, Map, Camera, LayoutDashboard, MapPin, Compass, ShoppingBag, Rocket, MoreHorizontal } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { HudBar } from "@/components/hud/HudBar";
import { BoostHudBubble } from "@/components/BoostActivator";
import logoImage from "@assets/Gemini_Generated_Image_1umytx1umytx1umy-removebg-preview_(1)_1769879349191.png";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/components/theme-provider";
import { useFeatureFlag } from "@/lib/featureFlags";
import { useVVTheme } from "@/theme/VVThemeProvider";
import { TINT_HUE_MAP, DEFAULT_THEME } from "@/theme/themes";
import type { ThemeConfig } from "@/theme/themes";
import { saveTheme } from "@/theme/themeStore";
import { UserMenuPopover } from "@/components/UserMenuPopover";
import { registerBadgeToast } from "@/badges/badgeService";

interface MainLayoutProps {
  children: React.ReactNode;
}

export default function MainLayout({ children }: MainLayoutProps) {
  const { t } = useTranslation();
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    registerBadgeToast(toast);
  }, [toast]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location]);
  const { theme, toggleTheme } = useTheme();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const userAvatarRef = useRef<HTMLButtonElement>(null);
  const mobileNavRef = useRef<HTMLDivElement>(null);
  const glassTabletV3Enabled = useFeatureFlag('enableGlassTabletV3');
  const glassTabletUIEnabled = glassTabletV3Enabled || useFeatureFlag('enableGlassTabletUI');
  const { setPartial: setThemePartial } = useVVTheme();

  const { data: venueRolesData } = useQuery<{ hasVenueAccess: boolean; memberships?: Array<{ role: string; venueId: number }> }>({
    queryKey: ['/api/user/venue-roles'],
    queryFn: async () => {
      const res = await fetch('/api/user/venue-roles', { credentials: 'include' });
      if (!res.ok) return { hasVenueAccess: false };
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const { data: currentUser, refetch } = useQuery({
    queryKey: ['/api/user/current'],
    queryFn: () => getCurrentUser(),
    enabled: isAuthenticated
  });

  useEffect(() => {
    if (!user) return;

    if (user.uiTheme) {
      try {
        const parsed = JSON.parse(user.uiTheme);
        const patch: Partial<ThemeConfig> = {};

        if (parsed.accentHue != null) patch.accentHue = parsed.accentHue;
        if (parsed.glassTint) {
          patch.tint = parsed.glassTint;
          const hue = TINT_HUE_MAP[parsed.glassTint];
          if (hue != null) patch.glassTintHue = hue;
        }
        if (parsed.haloIntensity) patch.haloIntensity = parsed.haloIntensity;
        if (parsed.bubbleSpeed) patch.rgbSpeed = parsed.bubbleSpeed;
        if (parsed.bloomStyle) patch.bloomStyle = parsed.bloomStyle;

        if (Object.keys(patch).length > 0) {
          const fullConfig: ThemeConfig = { ...DEFAULT_THEME, ...patch };
          setThemePartial(fullConfig);
          saveTheme(fullConfig);
        }
      } catch {}
    } else {
      setThemePartial({ ...DEFAULT_THEME });
      saveTheme(DEFAULT_THEME);
    }
  }, [user?.id]);

  const { data: unreadData } = useQuery({
    queryKey: ['/api/dm/unread-count'],
    queryFn: () => getUnreadMessageCount(),
    enabled: isAuthenticated,
    refetchInterval: 10000,
  });

  const { data: notificationCountData } = useQuery({
    queryKey: ['/api/notifications/count'],
    queryFn: () => getUnreadNotificationCount(),
    enabled: isAuthenticated,
    refetchInterval: 10000,
  });

  const { data: messageRequestsData } = useQuery<{ length: number }>({
    queryKey: ['/api/message-requests'],
    enabled: isAuthenticated,
    refetchInterval: 10000,
  });

  const { data: boostStatus } = useQuery<{ active: boolean; expiresAt?: string; type?: string }>({
    queryKey: ['/api/user/boost-status'],
    enabled: isAuthenticated,
    refetchInterval: 15000,
  });

  const { data: matchCountData } = useQuery<{ count: number }>({
    queryKey: ['/api/dating/matches/count'],
    enabled: isAuthenticated && !!user?.datingMode,
    refetchInterval: 15000,
  });

  const [boostTimeLeft, setBoostTimeLeft] = useState('');

  useEffect(() => {
    if (!boostStatus?.active || !boostStatus?.expiresAt) {
      setBoostTimeLeft('');
      return;
    }
    const update = () => {
      const now = Date.now();
      const expires = new Date(boostStatus.expiresAt!).getTime();
      const diff = expires - now;
      if (diff <= 0) {
        setBoostTimeLeft('');
        return;
      }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setBoostTimeLeft(`${mins}:${secs.toString().padStart(2, '0')}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [boostStatus]);

  const [checkinTimeLeft, setCheckinTimeLeft] = useState('');

  useEffect(() => {
    if (!currentUser?.venueId || !currentUser?.createdAt) {
      setCheckinTimeLeft('');
      return;
    }
    const update = () => {
      const createdAt = new Date(currentUser.createdAt!).getTime();
      const expiresAt = createdAt + 2 * 60 * 60 * 1000;
      const diff = expiresAt - Date.now();
      if (diff <= 0) {
        setCheckinTimeLeft('');
        return;
      }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      setCheckinTimeLeft(h > 0 ? `${h}h ${m}m` : `${m}m`);
    };
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [currentUser?.venueId, currentUser?.createdAt]);

  const unreadCount = unreadData?.count || 0;
  const unreadNotificationCount = notificationCountData?.count || 0;
  const pendingRequestsCount = Array.isArray(messageRequestsData) ? messageRequestsData.length : 0;
  const totalInboxBadge = unreadCount + unreadNotificationCount + pendingRequestsCount;
  const matchboxCount = matchCountData?.count || 0;

  const handleLogout = async () => {
    try {
      if (currentUser) {
        await checkOut();
      }
      await logout();
      
      toast({
        title: t('userMenu.loggedOut'),
        description: t('userMenu.loggedOutDesc'),
        variant: "default",
      });
    } catch (error) {
      toast({
        title: t('common.error'),
        description: t('userMenu.logoutError'),
        variant: "destructive",
      });
    }
  };

  const showNavigation = isAuthenticated && location !== '/';

  const primaryNavItems = [
    { id: 'explore', href: '/venues', icon: Compass, label: t('nav.explore') },
    { id: 'map', href: '/map', icon: Map, label: t('nav.map') },
    { id: 'stories', href: '/stories', icon: Camera, label: t('nav.stories') },
    { id: 'following', href: '/following', icon: UserCheck, label: t('nav.following') },
    { id: 'messages', href: '/inbox', icon: Inbox, label: t('nav.inbox'), badge: totalInboxBadge },
    { id: 'profile', href: '/profile', icon: User, label: t('nav.profile') },
  ];

  const conditionalNavItems = [
    { id: 'store', href: '/store', icon: ShoppingBag, label: t('nav.store') },
    ...(user?.datingMode ? [{ id: 'matches', href: '/matches', icon: Heart, label: t('nav.matchbox') || 'Matchbox', badge: matchboxCount }] : []),
    ...((user?.userType === 'venue' || venueRolesData?.hasVenueAccess || (venueRolesData?.memberships && venueRolesData.memberships.length > 0)) ? [{ id: 'dashboard', href: '/venue-ops', icon: LayoutDashboard, label: t('nav.venueOps') }] : []),
    ...((user?.isAdmin === true || venueRolesData?.hasVenueAccess) ? [{ id: 'admin', href: '/admin', icon: Settings, label: t('nav.admin') }] : []),
  ];

  const desktopNavItems = [...primaryNavItems, ...conditionalNavItems];

  const mobilePrimaryItems = [
    { id: 'explore', href: '/venues', icon: Compass, label: t('nav.explore') },
    { id: 'map', href: '/map', icon: Map, label: t('nav.map') },
    { id: 'stories', href: '/stories', icon: Camera, label: t('nav.stories') },
    { id: 'following', href: '/following', icon: UserCheck, label: t('nav.following') },
    { id: 'messages', href: '/inbox', icon: Inbox, label: t('nav.inbox'), badge: totalInboxBadge },
    { id: 'store', href: '/store', icon: ShoppingBag, label: t('nav.store') },
    { id: 'profile', href: '/profile', icon: User, label: t('nav.profile') },
  ];

  const mobileOverflowItems = [
    { id: 'settings', href: '/settings', icon: Settings, label: t('nav.settings') || 'Settings' },
    ...(user?.datingMode ? [{ id: 'matchbox', href: '/inbox?tab=matchbox', icon: Heart, label: t('nav.matchbox') || 'Matchbox', badge: matchboxCount }] : []),
    ...((user?.userType === 'venue' || venueRolesData?.hasVenueAccess || (venueRolesData?.memberships && venueRolesData.memberships.length > 0)) ? [{ id: 'dashboard', href: '/venue-ops', icon: LayoutDashboard, label: t('nav.venueOps') }] : []),
    ...((user?.isAdmin === true || venueRolesData?.hasVenueAccess) ? [{ id: 'admin', href: '/admin', icon: Settings, label: t('nav.admin') }] : []),
  ];

  const isActiveRoute = (item: { href: string; matchPrefix?: string }) => {
    if (item.matchPrefix) {
      return location.startsWith(item.matchPrefix);
    }
    return location === item.href;
  };

  const hasOverflowBadge = mobileOverflowItems.some(item => 'badge' in item && (item.badge as number) > 0);
  const isOverflowActive = mobileOverflowItems.some(item => isActiveRoute(item));

  useEffect(() => {
    if (mobileNavRef.current) {
      const activeItem = mobileNavRef.current.querySelector('[data-nav-item].vv-neon-bubble') as HTMLElement;
      if (activeItem) {
        activeItem.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      }
    }
  }, [location]);

  return (
    <div className={`vv-page-root ps5-background flex flex-col ${glassTabletUIEnabled ? `glass-tablet-ui${glassTabletV3Enabled ? ' glass-tablet-v3' : ''}` : ''}`} style={{ minHeight: '100dvh' }}>
      {/* PS5 Header */}
      <header className="ps5-header">
        <div className="ps5-header-content">
          <div className="flex items-center gap-1 flex-shrink-0">
            <Link href="/venues" className="flex items-center space-x-2">
              <img 
                src={logoImage} 
                alt="VenueVue" 
                className="h-14 md:h-16 w-auto object-contain brand-ltr"
                dir="ltr"
              />
            </Link>
            {isAuthenticated && <BoostHudBubble />}
          </div>

          {isAuthenticated && (
            <div className="absolute left-1/2 -translate-x-1/2">
              <HudBar />
            </div>
          )}
          
          {isAuthenticated && (
            <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink min-w-0">

              {boostStatus?.active && boostTimeLeft && (
                <div
                  data-testid="boost-hud-pill"
                  className="flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-full bg-amber-500/20 backdrop-blur-sm border border-amber-400/40 text-amber-300 text-sm font-medium whitespace-nowrap flex-shrink-0"
                >
                  <Rocket className="h-3.5 w-3.5 text-amber-400 animate-pulse" />
                  <span className="font-mono tabular-nums text-xs">{boostTimeLeft}</span>
                </div>
              )}

              {currentUser && currentUser.venueId && checkinTimeLeft && (
                <div
                  data-testid="checkin-timer-bubble"
                  className="hidden sm:flex items-center gap-1 px-2 py-1 sm:px-2.5 sm:py-1.5 rounded-full bg-emerald-500/20 backdrop-blur-sm border border-emerald-400/40 text-emerald-300 text-sm font-medium whitespace-nowrap flex-shrink-0"
                >
                  <span className="text-xs">⏳</span>
                  <span className="font-mono tabular-nums text-xs">{checkinTimeLeft}</span>
                </div>
              )}

              {currentUser && currentUser.venueId && (
                <Link
                  href={`/venue/${currentUser.venueId}`}
                  data-testid="checked-in-bubble"
                  className="flex items-center gap-1 px-2 py-1 sm:px-3 sm:py-1.5 rounded-full bg-cyan-500/20 backdrop-blur-sm border border-cyan-400/40 text-cyan-300 text-sm font-medium transition-[color,background-color,border-color,transform] hover:bg-cyan-500/30 hover:scale-105 press-scale whitespace-nowrap flex-shrink-0"
                >
                  <MapPin className="h-3.5 w-3.5 text-cyan-400 animate-pulse" />
                  <span className="hidden sm:inline">{t('userMenu.checkedIn')}</span>
                  <span className="sm:hidden">📍</span>
                </Link>
              )}
              
              {/* Desktop user info */}
              <span className="hidden md:inline-block text-white/90 font-medium">
                {user?.username || (currentUser && currentUser.displayName)}
              </span>
              
              {/* Profile avatar - User Menu Trigger - Fixed position top right */}
              <div className="relative">
                <button
                  ref={userAvatarRef}
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  data-testid="user-settings-bubble"
                  aria-label="Open user menu"
                  aria-expanded={showUserMenu}
                  aria-haspopup="true"
                  className="w-12 h-12 rounded-full bg-white/15 backdrop-blur-sm flex items-center justify-center text-white border-2 border-white/25 transition-transform hover:scale-105 press-scale overflow-hidden focus:outline-none focus:ring-2 focus:ring-[var(--neon-cyan)] focus:ring-offset-2 focus:ring-offset-transparent"
                >
                  {user?.profilePictureUrl ? (
                    <img 
                      src={user.profilePictureUrl} 
                      alt={user.username || 'Profile'} 
                      className="w-full h-full object-cover"
                    />
                  ) : user?.username ? (
                    <span className="font-bold text-base uppercase">
                      {user.username.charAt(0)}
                    </span>
                  ) : (
                    <User className="h-6 w-6" />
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

      {/* Desktop Navigation tabs - Glass Tablet OS Style */}
      {showNavigation && (
        <nav className="ps5-desktop-nav" data-testid="top-nav-tabs" style={{ overflow: 'visible' }}>
          <div className="app-shell-nav-container" style={{ overflow: 'visible' }}>
            <div className="flex justify-center" style={{ overflow: 'visible' }}>
              {desktopNavItems.map((item) => {
                const isActive = isActiveRoute(item);
                const Icon = item.icon;
                const badge = 'badge' in item ? (item.badge as number) : 0;
                return (
                  <Link 
                    key={item.id}
                    href={item.href} 
                    className={`ps5-desktop-nav-item ${isActive ? 'active vv-neon-bubble' : ''}`}
                    data-nav-item={item.id}
                    onClick={() => { window.scrollTo({ top: 0 }); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; const c = document.querySelector('.app-shell-content'); if (c) c.scrollTop = 0; const r = document.querySelector('.vv-page-root'); if (r) r.scrollTop = 0; }}
                  >
                    <span className="ps5-nav-item-content">
                      <Icon className="ps5-nav-item-icon" />
                      <span className="ps5-nav-item-label">{item.label}</span>
                      {badge > 0 && (
                        <span className="ps5-nav-badge vv-badge-neon">
                          <span>{badge > 99 ? '99+' : badge}</span>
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
      <main className={`flex-grow ${showNavigation ? 'pb-28 md:pb-8' : 'pb-6 md:pb-8'}`}>
        <div className="vv-page-content app-shell-content">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation - Fixed 7-tab grid with More overflow */}
      {showNavigation && (
        <nav className="md:hidden ps5-bottom-nav" style={{ overflow: 'visible' }}>
          <div ref={mobileNavRef} className="ps5-nav-container vv-nav-capsule" style={{ overflow: 'hidden', display: 'flex', justifyContent: 'space-around' }}>
            {mobilePrimaryItems.map((item) => {
              const isActive = isActiveRoute(item);
              const Icon = item.icon;
              const badge = 'badge' in item ? (item.badge as number) : 0;
              return (
                <Link 
                  key={item.id}
                  href={item.href}
                  className={`ps5-nav-item ${isActive ? 'vv-neon-bubble' : ''}`}
                  data-nav-item={item.id}
                  style={{ flex: '1 1 0', minWidth: 0 }}
                  onClick={() => { window.scrollTo({ top: 0 }); }}
                >
                  <Icon className="ps5-nav-icon" />
                  <span className="ps5-nav-label" style={{ fontSize: '0.6rem' }}>{item.label}</span>
                  {badge > 0 && (
                    <span className="ps5-nav-badge vv-badge-neon">
                      <span>{badge > 99 ? '99+' : badge}</span>
                    </span>
                  )}
                </Link>
              );
            })}
            {mobileOverflowItems.length > 0 && (
              <button
                onClick={() => setShowMoreSheet(true)}
                className={`ps5-nav-item ${isOverflowActive ? 'vv-neon-bubble' : ''}`}
                data-nav-item="more"
                style={{ flex: '1 1 0', minWidth: 0, background: 'none', border: 'none', cursor: 'pointer' }}
              >
                <MoreHorizontal className="ps5-nav-icon" />
                <span className="ps5-nav-label" style={{ fontSize: '0.6rem' }}>More</span>
                {hasOverflowBadge && (
                  <span className="ps5-nav-badge vv-badge-neon">
                    <span>•</span>
                  </span>
                )}
              </button>
            )}
          </div>
        </nav>
      )}

      {/* More Sheet for overflow nav items */}
      <Sheet open={showMoreSheet} onOpenChange={setShowMoreSheet}>
        <SheetContent side="bottom" className="bg-black/90 backdrop-blur-xl border-t border-white/10 rounded-t-2xl">
          <SheetHeader>
            <SheetTitle className="text-white">More</SheetTitle>
          </SheetHeader>
          <div className="py-4 space-y-2" style={{ maxHeight: 'calc(100dvh - env(safe-area-inset-bottom) - 120px)', overflowY: 'auto', paddingBottom: 'env(safe-area-inset-bottom)', WebkitOverflowScrolling: 'touch' }}>
            {mobileOverflowItems.map((item) => {
              const Icon = item.icon;
              const badge = 'badge' in item ? (item.badge as number) : 0;
              const isActive = isActiveRoute(item);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={() => setShowMoreSheet(false)}
                >
                  <div className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${isActive ? 'bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)]' : 'text-white/80 hover:bg-white/5'}`}>
                    <Icon className="h-5 w-5" />
                    <span className="font-medium">{item.label}</span>
                    {badge > 0 && (
                      <span className="ml-auto px-2 py-0.5 rounded-full bg-red-500 text-white text-xs font-bold">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
