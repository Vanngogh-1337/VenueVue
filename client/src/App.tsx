import { useEffect, useLayoutEffect, useState, useCallback, useRef } from "react";
import { Switch, Route, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { UIAuditOverlay } from "@/components/ui-audit-overlay";
import { VVThemeProvider } from "@/theme/VVThemeProvider";
import { UIAuditOverlay as VVUIAuditOverlay } from "@/theme/UIAuditOverlay";
import PlaceBeaconBridge from "@/components/PlaceBeaconBridge";
import { AppBackground } from "@/components/app-background";
import { useRemoteFlagsStore } from "@/lib/remoteFlags";
import { initGraphicsQuality } from "@/lib/graphicsQuality";
import NotFound from "@/pages/not-found";
import MainLayout from "@/components/layouts/main-layout";
import Home from "@/pages/home";
import Venues from "@/pages/venues";
import MapPage from "@/pages/map";
import Stories from "@/pages/stories";
import CheckIn from "@/pages/check-in";
import Profile from "@/pages/profile";
import Admin from "@/pages/admin";
import Matches from "@/pages/matches";
import Chat from "@/pages/chat";
import Inbox from "@/pages/inbox";
import RecentlyMet from "@/pages/recently-met";
import UserProfile from "@/pages/user-profile";
import VenueDashboard from "@/pages/venue-dashboard";
import VenueOps from "@/pages/venue-ops";
import Settings from "@/pages/settings";
import AccountSettings from "@/pages/settings/account";
import PrivacySettings from "@/pages/settings/privacy";
import NotificationSettings from "@/pages/settings/notifications";
import SecuritySettings from "@/pages/settings/security";
import AppearanceSettings from "@/pages/settings/appearance";
import DataSettings from "@/pages/settings/data";
import AchievementsSettings from "@/pages/settings/achievements";
import Following from "@/pages/following";
import ForgotPassword from "@/pages/forgot-password";
import ResetPassword from "@/pages/reset-password";
import ProtectedRoute from "@/components/protected-route";
import AdminLayout from "@/components/admin/admin-layout";
import AdminOverview from "@/pages/admin/overview";
import AdminUsers from "@/pages/admin/users";
import AdminVenues from "@/pages/admin/venues";
import AdminContent from "@/pages/admin/content";
import AdminReports from "@/pages/admin/reports";
import AdminAudit from "@/pages/admin/audit";
import AdminSystem from "@/pages/admin/system";
import AdminValidator from "@/pages/admin/validator";
import AdminSettings from "@/pages/admin/settings";
import AdminModeration from "@/pages/admin/moderation";
import AdminVenueBoosts from "@/pages/admin/venue-boosts";
import AdminBadges from "@/pages/admin/badges";
import AdminSupport from "@/pages/admin/support";
import AdminPresenceHealth from "@/pages/admin/presence-health";
import AdminObservability from "@/pages/admin/observability";
import SearchPage from "@/pages/search";
import StorePage from "@/pages/store";
import GiftBox from "@/pages/gift-box";
import CheckoutSuccess from "@/pages/checkout-success";
import CheckoutCancel from "@/pages/checkout-cancel";
import { ActorProvider } from "@/contexts/ActorContext";
import { I18nDebugOverlay } from "@/components/i18n-debug-overlay";
import DevUIAuditOverlay from "@/components/dev/UIAuditOverlay";
import RenderAuditOverlay from "@/components/dev/RenderAuditOverlay";
import { useViewportVars } from "@/lib/useViewportVars";
import { GiftReceivedOverlay } from "@/components/GiftReceivedOverlay";
import { MatchCelebrationOverlay } from "@/components/MatchCelebrationOverlay";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { OfflineBanner } from "@/components/ui/offline-banner";

function OverlayManager() {
  const [giftOverlay, setGiftOverlay] = useState<{ emoji: string; label: string; senderName: string } | null>(null);
  const [matchOverlay, setMatchOverlay] = useState<{ userName: string; userPhoto?: string | null; mode: string } | null>(null);
  const lastProcessedRef = useRef<number>(0);

  const checkForOverlayNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { credentials: 'include' });
      if (!res.ok) return;
      const notifications = await res.json();
      
      for (const notif of notifications) {
        if (notif.read) continue;
        if (notif.id <= lastProcessedRef.current) continue;
        
        if (notif.type === 'gift_received' && notif.payload) {
          try {
            const data = JSON.parse(notif.payload);
            setGiftOverlay({
              emoji: data.giftEmoji || '🎁',
              label: data.giftLabel || 'Gift',
              senderName: notif.message?.match(/^(.+?) sent you/)?.[1] || 'Someone',
            });
            lastProcessedRef.current = notif.id;
            return;
          } catch {}
        }
        
        if (notif.type === 'match' && notif.payload) {
          try {
            const data = JSON.parse(notif.payload);
            setMatchOverlay({
              userName: notif.message?.match(/with (.+?)!/)?.[1] || 'Someone',
              userPhoto: null,
              mode: data.mode || 'social',
            });
            lastProcessedRef.current = notif.id;
            return;
          } catch {}
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    const interval = setInterval(checkForOverlayNotifications, 10000);
    return () => clearInterval(interval);
  }, [checkForOverlayNotifications]);

  return (
    <>
      <ErrorBoundary>
        <GiftReceivedOverlay gift={giftOverlay} onDismiss={() => setGiftOverlay(null)} />
      </ErrorBoundary>
      <ErrorBoundary>
        <MatchCelebrationOverlay match={matchOverlay} onDismiss={() => setMatchOverlay(null)} />
      </ErrorBoundary>
    </>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      
      {/* Protected Routes */}
      <Route path="/venues">
        <ProtectedRoute>
          <Venues />
        </ProtectedRoute>
      </Route>

      <Route path="/explore">
        <ProtectedRoute>
          <Venues />
        </ProtectedRoute>
      </Route>

      <Route path="/search">
        <ProtectedRoute>
          <SearchPage />
        </ProtectedRoute>
      </Route>

      <Route path="/map">
        <ProtectedRoute>
          <MapPage />
        </ProtectedRoute>
      </Route>

      <Route path="/stories">
        <ProtectedRoute>
          <Stories />
        </ProtectedRoute>
      </Route>
      
      <Route path="/venue/:id">
        {(params) => (
          <ProtectedRoute>
            <CheckIn />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/profile">
        <ProtectedRoute>
          <Profile />
        </ProtectedRoute>
      </Route>

      <Route path="/settings">
        <ProtectedRoute>
          <Settings />
        </ProtectedRoute>
      </Route>

      <Route path="/settings/account">
        <ProtectedRoute>
          <AccountSettings />
        </ProtectedRoute>
      </Route>

      <Route path="/settings/privacy">
        <ProtectedRoute>
          <PrivacySettings />
        </ProtectedRoute>
      </Route>

      <Route path="/settings/notifications">
        <ProtectedRoute>
          <NotificationSettings />
        </ProtectedRoute>
      </Route>

      <Route path="/settings/security">
        <ProtectedRoute>
          <SecuritySettings />
        </ProtectedRoute>
      </Route>

      <Route path="/settings/appearance">
        <ProtectedRoute>
          <AppearanceSettings />
        </ProtectedRoute>
      </Route>

      <Route path="/settings/data">
        <ProtectedRoute>
          <DataSettings />
        </ProtectedRoute>
      </Route>

      <Route path="/settings/achievements">
        <ProtectedRoute>
          <AchievementsSettings />
        </ProtectedRoute>
      </Route>

      <Route path="/following">
        <ProtectedRoute>
          <Following />
        </ProtectedRoute>
      </Route>

      <Route path="/store">
        <ProtectedRoute>
          <StorePage />
        </ProtectedRoute>
      </Route>

      <Route path="/gift-box">
        <ProtectedRoute>
          <GiftBox />
        </ProtectedRoute>
      </Route>

      <Route path="/recently-met">
        <ProtectedRoute>
          <RecentlyMet />
        </ProtectedRoute>
      </Route>

      <Route path="/user/:id">
        {(params) => (
          <ProtectedRoute>
            <UserProfile />
          </ProtectedRoute>
        )}
      </Route>

      <Route path="/u/:id">
        {(params) => (
          <ProtectedRoute>
            <UserProfile />
          </ProtectedRoute>
        )}
      </Route>
      
      {/* Legacy Admin Route - redirects to new admin */}
      <Route path="/admin">
        <AdminLayout>
          <AdminOverview />
        </AdminLayout>
      </Route>

      <Route path="/admin/users">
        <AdminLayout>
          <AdminUsers />
        </AdminLayout>
      </Route>

      <Route path="/admin/venues">
        <AdminLayout>
          <AdminVenues />
        </AdminLayout>
      </Route>

      <Route path="/admin/content">
        <AdminLayout>
          <AdminContent />
        </AdminLayout>
      </Route>

      <Route path="/admin/reports">
        <AdminLayout>
          <AdminReports />
        </AdminLayout>
      </Route>

      <Route path="/admin/audit">
        <AdminLayout>
          <AdminAudit />
        </AdminLayout>
      </Route>

      <Route path="/admin/system">
        <AdminLayout>
          <AdminSystem />
        </AdminLayout>
      </Route>

      <Route path="/admin/validator">
        <AdminLayout>
          <AdminValidator />
        </AdminLayout>
      </Route>

      <Route path="/admin/settings">
        <AdminLayout>
          <AdminSettings />
        </AdminLayout>
      </Route>

      <Route path="/admin/moderation">
        <AdminLayout>
          <AdminModeration />
        </AdminLayout>
      </Route>

      <Route path="/admin/venue-boosts">
        <AdminLayout>
          <AdminVenueBoosts />
        </AdminLayout>
      </Route>

      <Route path="/admin/badges">
        <AdminLayout>
          <AdminBadges />
        </AdminLayout>
      </Route>

      <Route path="/admin/support">
        <AdminLayout>
          <AdminSupport />
        </AdminLayout>
      </Route>

      <Route path="/admin/presence-health">
        <AdminLayout>
          <AdminPresenceHealth />
        </AdminLayout>
      </Route>

      <Route path="/admin/observability">
        <AdminLayout>
          <AdminObservability />
        </AdminLayout>
      </Route>

      <Route path="/admin/legacy">
        <ProtectedRoute>
          <Admin />
        </ProtectedRoute>
      </Route>

      <Route path="/venue/dashboard">
        <ProtectedRoute>
          <VenueDashboard />
        </ProtectedRoute>
      </Route>

      <Route path="/venue-ops">
        <ProtectedRoute>
          <VenueOps />
        </ProtectedRoute>
      </Route>
      
      <Route path="/matches">
        <ProtectedRoute>
          <Matches />
        </ProtectedRoute>
      </Route>
      
      <Route path="/chat/:userId">
        {(params) => (
          <ProtectedRoute>
            <Chat />
          </ProtectedRoute>
        )}
      </Route>
      
      <Route path="/inbox">
        <ProtectedRoute>
          <Inbox />
        </ProtectedRoute>
      </Route>

      <Route path="/checkout/success" component={CheckoutSuccess} />
      <Route path="/checkout/cancel" component={CheckoutCancel} />
      
      <Route component={NotFound} />
    </Switch>
  );
}

function ScrollToTop() {
  const [location] = useLocation();
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const main = document.querySelector('.app-shell-content');
    if (main) main.scrollTop = 0;
    const root = document.querySelector('.vv-page-root');
    if (root) root.scrollTop = 0;
  }, [location]);
  return null;
}

function App() {
  useViewportVars();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('freezeAnimations') === '1') {
      document.documentElement.classList.add('freeze-animations');
    }
    return () => document.documentElement.classList.remove('freeze-animations');
  }, []);

  useEffect(() => {
    initGraphicsQuality();
  }, []);

  useEffect(() => {
    const fetchFlags = useRemoteFlagsStore.getState().fetchFlags;
    fetchFlags();
    const interval = setInterval(fetchFlags, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <VVThemeProvider>
          <TooltipProvider>
            <ActorProvider>
              <OfflineBanner />
              <ScrollToTop />
              <AppBackground />
              <ErrorBoundary
                fallback={
                  <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-8 text-center">
                    <h2 className="text-xl font-semibold text-foreground">Something went wrong</h2>
                    <p className="text-muted-foreground text-sm max-w-sm">
                      The page crashed. Your data is safe.
                    </p>
                    <button
                      onClick={() => window.location.reload()}
                      className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium"
                    >
                      Reload App
                    </button>
                  </div>
                }
              >
                <MainLayout>
                  <Router />
                </MainLayout>
              </ErrorBoundary>
              <Toaster />
              <PlaceBeaconBridge />
              <UIAuditOverlay />
              <VVUIAuditOverlay />
              <I18nDebugOverlay />
              <DevUIAuditOverlay />
              <RenderAuditOverlay />
              <OverlayManager />
            </ActorProvider>
          </TooltipProvider>
        </VVThemeProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
