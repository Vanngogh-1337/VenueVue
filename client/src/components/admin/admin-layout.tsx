/*
=====================================================================
VENUEVUE ADMIN SYSTEM MAP
=====================================================================
Framework: React 18 + TypeScript
Router: Wouter (client-side routing)
Styling: Tailwind CSS + shadcn/ui + VenueVue Design Tokens (PS5/Pixel OS)
State: TanStack Query v5 (server state) + React useState (local)
Auth: Session-based via express-session
Database: PostgreSQL + Drizzle ORM
Storage: Local filesystem (/uploads) + Drizzle storage layer

MODELS (shared/schema.ts):
- users: id, username, password, displayName, role (RBAC), isAdmin (legacy), profileFields...
- venues: id, name, location, ownerId, venueType, city...
- checkIns: id, displayName, venueId, userId, mode, boosted...
- stories: id, userId, imageUrl, caption, expiresAt...
- messages: id, senderId, recipientId, content...
- notifications: id, userId, type, content...
- reports: id, reporterId, targetId, targetType, reason, status...
- auditLogs: id, actorId, action, targetType, targetId, details, createdAt...

RBAC ROLES:
- SUPER_ADMIN: Full system access (all permissions)
- ORG_ADMIN: Manages venues they own only
- MODERATOR: Reports/content enforcement, warn/ban users
- SUPPORT: Profile repairs, read-only system metrics
- USER: No admin access

ADMIN ROUTES:
- /admin              (Overview dashboard)
- /admin/users        (User directory + drawer)
- /admin/venues       (Venue directory + drawer)
- /admin/content      (Stories/Photos moderation)
- /admin/reports      (Report queue)
- /admin/audit        (Audit logs)
- /admin/system       (Health/errors/storage/flags)
- /admin/validator    (Run validation tests)
- /admin/settings     (Admin configuration)

LAYOUT STRUCTURE:
- Desktop: Left rail nav (collapsible) + Split-view (explorer tree | table | drawer)
- Mobile: Bottom nav + full-screen drawers
=====================================================================
*/

import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { isAdminRole, AdminRole, AdminRoleType } from "@shared/schema";
import {
  LayoutDashboard,
  Users,
  Building2,
  Image,
  Flag,
  FileText,
  Activity,
  CheckSquare,
  Settings,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Menu,
  X,
  ShieldCheck,
  ShieldX,
  Zap,
  Award,
  Headphones,
  HeartPulse,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import "@/styles/admin-responsive.css";

interface AdminLayoutProps {
  children: React.ReactNode;
}

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  testId: string;
}

const navItems: NavItem[] = [
  { path: "/admin", label: "Overview", icon: <LayoutDashboard className="h-5 w-5" />, testId: "admin-nav-overview" },
  { path: "/admin/users", label: "Users", icon: <Users className="h-5 w-5" />, testId: "admin-nav-users" },
  { path: "/admin/venues", label: "Venues", icon: <Building2 className="h-5 w-5" />, testId: "admin-nav-venues" },
  { path: "/admin/moderation", label: "Moderation", icon: <ShieldCheck className="h-5 w-5" />, testId: "admin-nav-moderation" },
  { path: "/admin/venue-boosts", label: "Venue Boosts", icon: <Zap className="h-5 w-5" />, testId: "admin-nav-venue-boosts" },
  { path: "/admin/content", label: "Content", icon: <Image className="h-5 w-5" />, testId: "admin-nav-content" },
  { path: "/admin/reports", label: "Reports", icon: <Flag className="h-5 w-5" />, testId: "admin-nav-reports" },
  { path: "/admin/audit", label: "Audit", icon: <FileText className="h-5 w-5" />, testId: "admin-nav-audit" },
  { path: "/admin/system", label: "System", icon: <Activity className="h-5 w-5" />, testId: "admin-nav-system" },
  { path: "/admin/presence-health", label: "Presence", icon: <HeartPulse className="h-5 w-5" />, testId: "admin-nav-presence-health" },
  { path: "/admin/validator", label: "Validator", icon: <CheckSquare className="h-5 w-5" />, testId: "admin-nav-validator" },
  { path: "/admin/badges", label: "Badges", icon: <Award className="h-5 w-5" />, testId: "admin-nav-badges" },
  { path: "/admin/support", label: "Support", icon: <Headphones className="h-5 w-5" />, testId: "admin-nav-support" },
  { path: "/admin/settings", label: "Settings", icon: <Settings className="h-5 w-5" />, testId: "admin-nav-settings" },
];

function getNavItemKey(item: NavItem): string {
  const seg = item.path.replace("/admin", "").replace("/", "");
  return seg || "overview";
}

function getUserRole(user: { isAdmin?: boolean; role?: string } | null): AdminRoleType {
  if (!user) return AdminRole.USER;
  if (user.role && user.role !== 'user') return user.role as AdminRoleType;
  if (user.isAdmin) return AdminRole.SUPER_ADMIN;
  return AdminRole.USER;
}

function useSwipeLeftToClose(
  ref: React.RefObject<HTMLElement | null>,
  onClose: () => void
) {
  const startX = useRef(0);
  const startY = useRef(0);
  const tracking = useRef(false);

  const onPointerDown = useCallback((e: PointerEvent) => {
    startX.current = e.clientX;
    startY.current = e.clientY;
    tracking.current = true;
  }, []);

  const onPointerUp = useCallback((e: PointerEvent) => {
    if (!tracking.current) return;
    tracking.current = false;
    const dx = e.clientX - startX.current;
    const dy = Math.abs(e.clientY - startY.current);
    if (dx < -60 && dy < 30) {
      onClose();
    }
  }, [onClose]);

  const onPointerCancel = useCallback(() => {
    tracking.current = false;
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerCancel);
    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [ref, onPointerDown, onPointerUp, onPointerCancel]);
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { user, isLoading } = useAuth();
  const [location, setLocation] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sectionDropdownOpen, setSectionDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  useSwipeLeftToClose(drawerRef, () => setMobileMenuOpen(false));

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!sectionDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setSectionDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [sectionDropdownOpen]);

  const userRole = getUserRole(user);
  const hasAccess = isAdminRole(userRole);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen relative" data-testid="admin-loading">
        <div className="vv-app-bg" aria-hidden="true" />
        <div className="text-center relative z-10">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--neon-cyan)] mx-auto mb-4" />
          <p className="text-[var(--text-muted)]">Loading admin console...</p>
        </div>
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="flex items-center justify-center min-h-screen relative" data-testid="admin-access-denied">
        <div className="vv-app-bg" aria-hidden="true" />
        <div className="vv-glass-v3 vv-glass-card p-8 max-w-md text-center" data-glass="true">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-red-900/30 flex items-center justify-center">
            <ShieldX className="h-8 w-8 text-red-400" />
          </div>
          <h1 className="text-xl font-bold text-[var(--text-1)] mb-2">Access Denied</h1>
          <p className="text-[var(--text-muted)] mb-4">
            You do not have permission to access the admin console.
          </p>
          <Link href="/">
            <Button className="vv-btn-outline">Return to Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  const currentPath = location;
  const isActive = (path: string) => {
    if (path === "/admin") return currentPath === "/admin";
    return currentPath.startsWith(path);
  };

  const pageTitle = navItems.find((item) => isActive(item.path))?.label || "Admin";

  return (
    <div className="h-screen min-h-screen flex relative overflow-hidden" data-testid="admin-shell" data-admin-page="true">
      <div className="vv-app-bg" aria-hidden="true" />
      <div className="vv-noise" aria-hidden="true" />

      {/* Desktop Left Rail */}
      <aside
        className={cn(
          "vv-panel-glass-rgb rounded-2xl hidden lg:flex flex-col border-r border-[var(--vv-border)] transition-colors duration-300 relative z-10",
          collapsed ? "w-16" : "w-56"
        )}
        data-testid="admin-sidebar"
      >
        <div className="p-4 border-b border-[var(--vv-border)] flex items-center justify-between relative z-10">
          {!collapsed && (
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--neon-cyan)]" />
              <span className="font-semibold text-white">Admin</span>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(!collapsed)}
            className="h-8 w-8 text-[var(--vv-text-dim)] hover:text-white"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>

        <nav className="flex-1 p-2 space-y-1 relative z-10">
          {navItems.map((item) => (
            <Link key={item.path} href={item.path}>
              <button
                data-testid={item.testId}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors",
                  "hover:bg-white/5 text-[var(--vv-text-dim)] hover:text-white",
                  isActive(item.path) && "vv-badge-neon bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] border border-[var(--neon-cyan)]/30",
                  collapsed && "justify-center"
                )}
              >
                {item.icon}
                {!collapsed && <span className="text-sm">{item.label}</span>}
              </button>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-[var(--vv-border)] relative z-10">
          <div
            className={cn(
              "flex items-center gap-2 px-2 py-1 rounded-lg bg-white/5",
              collapsed && "justify-center"
            )}
          >
            <div className="h-2 w-2 rounded-full bg-[var(--neon-cyan)]" />
            {!collapsed && (
              <span className="text-xs text-[var(--vv-text-dim)] uppercase">{userRole.replace("_", " ")}</span>
            )}
          </div>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 vv-panel-glass-rgb rounded-none px-4 py-3 flex items-center justify-between" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
        <div className="flex items-center gap-2 relative z-10">
          <ShieldCheck className="h-5 w-5 text-[var(--neon-cyan)]" />
          <span className="font-semibold text-white">Admin</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="text-[var(--vv-text-dim)] relative z-10"
          data-testid="admin-mobile-trigger"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile Drawer Backdrop */}
      <div
        className={cn(
          "lg:hidden fixed inset-0 z-[60] bg-black/50 transition-opacity duration-300",
          mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setMobileMenuOpen(false)}
        data-testid="admin-mobile-backdrop"
      />

      {/* Mobile Drawer */}
      <div
        ref={drawerRef}
        className={cn(
          "lg:hidden fixed top-0 left-0 bottom-0 z-[70] w-[280px] vv-panel-glass-rgb flex flex-col transition-transform duration-300 ease-in-out touch-pan-y",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        )}
        data-testid="admin-mobile-drawer"
      >
        <div className="p-4 border-b border-[var(--vv-border)] flex items-center justify-between relative z-10">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--neon-cyan)]" />
            <span className="font-semibold text-white">Admin</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMobileMenuOpen(false)}
            className="h-8 w-8 text-[var(--vv-text-dim)] hover:text-white"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto relative z-10">
          {navItems.map((item) => (
            <Link key={item.path} href={item.path}>
              <button
                data-testid={`admin-mobile-nav-item-${getNavItemKey(item)}`}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors",
                  "hover:bg-white/5 text-[var(--vv-text-dim)] hover:text-white",
                  isActive(item.path) && "vv-badge-neon bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)]"
                )}
              >
                {item.icon}
                <span className="text-sm">{item.label}</span>
              </button>
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-[var(--vv-border)] relative z-10">
          <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-white/5">
            <div className="h-2 w-2 rounded-full bg-[var(--neon-cyan)]" />
            <span className="text-xs text-[var(--vv-text-dim)] uppercase">{userRole.replace("_", " ")}</span>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col lg:pt-0 pt-14 min-h-0 relative z-10" data-testid="admin-main-panel">
        <header className="rounded-none px-6 py-4 border-b border-[var(--vv-border)]">
          {/* Desktop: static title */}
          <h1 className="hidden lg:block text-xl font-bold text-white relative z-10" data-testid="admin-page-title">
            {pageTitle}
          </h1>
          {/* Mobile: dropdown section selector */}
          <div className="lg:hidden relative" ref={dropdownRef}>
            <button
              onClick={() => setSectionDropdownOpen(!sectionDropdownOpen)}
              className="flex items-center gap-2 text-xl font-bold text-white relative z-10 w-full"
              data-testid="admin-section-dropdown-trigger"
            >
              {navItems.find((item) => isActive(item.path))?.icon}
              <span>{pageTitle}</span>
              <ChevronDown className={cn("h-5 w-5 text-[var(--neon-cyan)] transition-transform", sectionDropdownOpen && "rotate-180")} />
            </button>
            {sectionDropdownOpen && (
              <div className="absolute top-full left-0 right-0 mt-2 vv-panel-glass-rgb rounded-xl border border-[var(--vv-border)] shadow-2xl overflow-hidden z-[80] max-h-[60vh] overflow-y-auto" data-testid="admin-section-dropdown-menu">
                {navItems.map((item) => (
                  <button
                    key={item.path}
                    data-testid={`admin-section-item-${getNavItemKey(item)}`}
                    onClick={() => {
                      setLocation(item.path);
                      setSectionDropdownOpen(false);
                    }}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3 transition-colors text-left",
                      "hover:bg-white/10 text-[var(--vv-text-dim)] hover:text-white",
                      isActive(item.path) && "bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] border-l-2 border-[var(--neon-cyan)]"
                    )}
                  >
                    {item.icon}
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-6" data-testid="admin-main-scroll">{children}</div>
      </main>
    </div>
  );
}
