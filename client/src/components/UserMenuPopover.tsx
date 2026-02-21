import { useState, useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { useTheme } from "@/components/theme-provider";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { checkOut } from "@/lib/api";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useBeaconStore, type BeaconMode } from "@/lib/beaconStore";
import {
  User,
  Settings,
  Shield,
  ShieldCheck,
  HelpCircle,
  LogOut,
  Sun,
  Moon,
  Radio,
  ChevronRight,
  Building2,
  X,
  Coins
} from "lucide-react";
import type { Venue } from "@shared/schema";

interface UserMenuPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement>;
}

export function UserMenuPopover({ isOpen, onClose, triggerRef }: UserMenuPopoverProps) {
  const { t } = useTranslation();
  const [, setLocation] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const menuRef = useRef<HTMLDivElement>(null);
  const { enabled: beaconing, setEnabled: setBeaconing, mode: beaconMode, setMode: setBeaconMode } = useBeaconStore();

  const { data: userVenues = [] } = useQuery<Venue[]>({
    queryKey: ['/api/user/managed-venues'],
    enabled: !!user && (user.userType === 'venue' || user.isAdmin),
  });

  const { data: wallet } = useQuery<{ balance: number }>({
    queryKey: ['/api/wallet'],
    enabled: isOpen,
  });

  const [activeVenue, setActiveVenue] = useState<Venue | null>(null);
  const [showVenueSelector, setShowVenueSelector] = useState(false);

  useEffect(() => {
    if (userVenues.length > 0 && !activeVenue) {
      setActiveVenue(userVenues[0]);
    }
  }, [userVenues, activeVenue]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen, onClose, triggerRef]);

  const handleLogout = async () => {
    try {
      await checkOut();
      await logout();
      toast({
        title: t('userMenu.signedOut'),
        description: t('userMenu.signedOutDesc'),
      });
      onClose();
    } catch (error) {
      toast({
        title: t('common.error'),
        description: t('userMenu.signOutError'),
        variant: "destructive",
      });
    }
  };

  const handleNavigation = (path: string) => {
    setLocation(path);
    onClose();
  };

  const getRoleBadge = () => {
    if (user?.isAdmin) return { label: t('userMenu.admin'), className: "bg-red-500/20 text-red-400 border-red-500/30" };
    if (user?.userType === "venue") return { label: t('userMenu.venueOwner'), className: "bg-purple-500/20 text-purple-400 border-purple-500/30" };
    return { label: t('userMenu.user'), className: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30" };
  };

  const roleBadge = getRoleBadge();

  if (!isOpen) return null;

  return (
    <>
    <div className="fixed inset-0 z-40 bg-black/60 sm:bg-black/40" onClick={onClose} aria-hidden="true" />
    <div
      ref={menuRef}
      className="fixed right-2 sm:right-4 top-[calc(var(--vv-topbar-h,56px)+8px)] w-[calc(100vw-16px)] sm:w-80 rounded-[20px] shadow-2xl z-50 overflow-hidden flex flex-col animate-in fade-in slide-in-from-top-2 duration-200 vv-glass-menu"
      style={{
        maxHeight: 'calc(var(--vv-vvh, 100dvh) - var(--vv-topbar-h, 56px) - var(--vv-safe-bottom, 0px) - 16px)',
      }}
      data-testid="user-settings-dropdown"
      data-golden="true"
      role="menu"
      aria-label="User menu"
    >
      {/* Header - Account Summary (sticky top) */}
      <div className="p-4 border-b border-[var(--border-soft)] bg-gradient-to-r from-[var(--neon-cyan)]/5 to-[var(--neon-magenta)]/5 flex-shrink-0">
        <div className="flex items-start gap-3">
          <Avatar className="h-12 w-12 border-2 border-[var(--neon-cyan)]/30">
            <AvatarImage src={user?.profilePictureUrl || undefined} alt={user?.username || "User"} />
            <AvatarFallback className="bg-gradient-to-br from-[var(--neon-cyan)] to-[var(--neon-magenta)] text-white font-bold">
              {(user?.username || "U").charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-[var(--text-1)] truncate">
              {(user as any)?.displayName || user?.username || "User"}
            </p>
            <p className="text-sm text-[var(--text-muted)] truncate">
              @{user?.username || "user"}
            </p>
            <Badge variant="outline" className={`mt-1.5 text-xs ${roleBadge.className}`}>
              {roleBadge.label}
            </Badge>
          </div>
        </div>
      </div>

      {/* Scrollable content area */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden" style={{ WebkitOverflowScrolling: 'touch', overscrollBehavior: 'contain' }}>
      {/* Wallet */}
      {wallet && (
        <div className="px-2 pt-2">
          <Link href="/store" onClick={onClose}>
            <div className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-400" />
                <span className="text-sm text-white">{t('userMenu.wallet')}</span>
              </div>
              <span className="text-sm font-semibold text-amber-400">{wallet.balance}</span>
            </div>
          </Link>
        </div>
      )}

      {/* Navigation Items */}
      <div className="p-2">
        <button
          onClick={() => handleNavigation("/profile")}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[var(--text-1)] hover:bg-[var(--surface-3)] transition-colors text-left"
          role="menuitem"
        >
          <User className="h-5 w-5 text-[var(--neon-cyan)]" />
          <span className="flex-1">{t('userMenu.profile')}</span>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>

        <button
          onClick={() => handleNavigation("/settings/account")}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[var(--text-1)] hover:bg-[var(--surface-3)] transition-colors text-left"
          role="menuitem"
          data-testid="settings-nav"
        >
          <Settings className="h-5 w-5 text-[var(--neon-cyan)]" />
          <span className="flex-1">{t('userMenu.settings')}</span>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>

        <button
          onClick={() => handleNavigation("/settings/privacy")}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[var(--text-1)] hover:bg-[var(--surface-3)] transition-colors text-left"
          role="menuitem"
        >
          <Shield className="h-5 w-5 text-[var(--neon-cyan)]" />
          <span className="flex-1">{t('userMenu.privacySafety')}</span>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>

        {user?.isAdmin && (
          <button
            onClick={() => handleNavigation("/admin")}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[var(--text-1)] hover:bg-red-500/10 transition-colors text-left"
            role="menuitem"
            data-testid="admin-panel-nav"
          >
            <ShieldCheck className="h-5 w-5 text-red-400" />
            <span className="flex-1">{t('userMenu.admin')} Panel</span>
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          </button>
        )}

        <button
          onClick={() => handleNavigation("/about")}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[var(--text-1)] hover:bg-[var(--surface-3)] transition-colors text-left"
          role="menuitem"
        >
          <HelpCircle className="h-5 w-5 text-[var(--neon-cyan)]" />
          <span className="flex-1">{t('userMenu.helpAbout')}</span>
          <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
        </button>
      </div>

      {/* Divider */}
      <div className="h-px bg-[var(--border-soft)] mx-4" />

      {/* Quick Toggles */}
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {theme === "dark" ? (
              <Moon className="h-5 w-5 text-[var(--neon-cyan)]" />
            ) : (
              <Sun className="h-5 w-5 text-amber-400" />
            )}
            <span className="text-sm text-[var(--text-1)]">{t('userMenu.darkMode')}</span>
          </div>
          <Switch
            checked={theme === "dark"}
            onCheckedChange={toggleTheme}
            aria-label="Toggle dark mode"
          />
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Radio className={`h-5 w-5 ${beaconing ? "text-green-400" : "text-[var(--text-muted)]"}`} />
            <span className="text-sm text-[var(--text-1)]">{t('userMenu.beaconing')}</span>
          </div>
          <Switch
            checked={beaconing}
            onCheckedChange={setBeaconing}
            aria-label="Toggle beaconing"
            data-testid="beacon-toggle-settings"
          />
        </div>

        {/* Mode chips */}
        <div className="flex flex-wrap gap-2">
          {(["social", "dating", "business", "academic"] as BeaconMode[]).map((mode) => (
            <button
              key={mode}
              data-testid={`beacon-mode-chip-${mode}`}
              onClick={() => setBeaconMode(mode)}
              className={`px-3 py-1 text-xs rounded-full border transition-colors ${
                beaconMode === mode
                  ? "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/30"
                  : "bg-[var(--surface-3)] text-[var(--text-muted)] border-[var(--border-soft)] hover:border-[var(--neon-cyan)]/30"
              }`}
            >
              {t(`mode.${mode}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Energy / Intent Tags */}
      <div className="px-3 py-2">
        <p className="text-xs text-muted-foreground mb-2">{t('userMenu.energyIntent')}</p>
        <div className="flex flex-wrap gap-1">
          {['Chill', 'Hype', 'Curious', 'Focused', 'Friendly', 'Adventurous', 'Networking', 'Creative'].map(tag => {
            const selected = ((user as any)?.energyTags || []).includes(tag);
            return (
              <button
                key={tag}
                onClick={() => {
                  const current = (user as any)?.energyTags || [];
                  const updated = selected ? current.filter((t: string) => t !== tag) : [...current, tag];
                  apiRequest('PUT', '/api/user/profile', { energyTags: updated.slice(0, 5) })
                    .then(() => queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] }));
                }}
                className={`px-2 py-0.5 rounded-full text-[10px] border transition-colors ${
                  selected
                    ? 'bg-cyan-500/20 text-cyan-400 border-cyan-400/40'
                    : 'bg-white/5 text-muted-foreground border-white/10 hover:bg-white/10'
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
        <p className="text-[9px] text-muted-foreground mt-1">{t('userMenu.energyTagsHint')}</p>
      </div>

      {/* Venue Context (for venue owners) */}
      {(user?.userType === "venue" || user?.isAdmin) && userVenues.length > 0 && (
        <>
          <div className="h-px bg-[var(--border-soft)] mx-4" />
          <div className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[var(--neon-magenta)]" />
                <span className="text-xs text-[var(--text-muted)]">{t('userMenu.activeVenue')}</span>
              </div>
              <button
                onClick={() => setShowVenueSelector(!showVenueSelector)}
                className="text-xs text-[var(--neon-cyan)] hover:underline"
              >
                {t('userMenu.change')}
              </button>
            </div>
            <p className="text-sm font-medium text-[var(--text-1)] mt-1 truncate">
              {activeVenue?.name || t('userMenu.selectVenue')}
            </p>

            {showVenueSelector && (
              <div className="mt-2 space-y-1 max-h-32 overflow-y-auto">
                {userVenues.map((venue) => (
                  <button
                    key={venue.id}
                    onClick={() => {
                      setActiveVenue(venue);
                      setShowVenueSelector(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${
                      activeVenue?.id === venue.id
                        ? "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)]"
                        : "hover:bg-[var(--surface-3)] text-[var(--text-2)]"
                    }`}
                  >
                    {venue.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      </div>{/* end scrollable content */}

      {/* Sign Out (sticky bottom) */}
      <div className="p-2 border-t border-[var(--border-soft)] flex-shrink-0">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors text-left"
          role="menuitem"
        >
          <LogOut className="h-5 w-5" />
          <span className="flex-1">{t('userMenu.signOut')}</span>
        </button>
      </div>
    </div>
    </>
  );
}
