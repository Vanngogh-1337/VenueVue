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

import { useState } from "react";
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
  Menu,
  X,
  ShieldCheck,
  ShieldX,
  Zap,
  Award,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
  { path: "/admin/validator", label: "Validator", icon: <CheckSquare className="h-5 w-5" />, testId: "admin-nav-validator" },
  { path: "/admin/badges", label: "Badges", icon: <Award className="h-5 w-5" />, testId: "admin-nav-badges" },
  { path: "/admin/settings", label: "Settings", icon: <Settings className="h-5 w-5" />, testId: "admin-nav-settings" },
];

function getUserRole(user: { isAdmin?: boolean; role?: string } | null): AdminRoleType {
  if (!user) return AdminRole.USER;
  if (user.role && user.role !== 'user') return user.role as AdminRoleType;
  if (user.isAdmin) return AdminRole.SUPER_ADMIN;
  return AdminRole.USER;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { user, isLoading } = useAuth();
  const [location] = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    <div className="min-h-screen flex relative" data-testid="admin-shell" data-admin-page="true">
      {/* Admin gets the same rich gradient background as the main app */}
      <div className="vv-app-bg" aria-hidden="true" />
      <div className="vv-noise" aria-hidden="true" />

      {/* Desktop Left Rail */}
      <aside
        className={cn(
          "vv-panel-glass-rgb rounded-2xl hidden lg:flex flex-col border-r border-[var(--vv-border)] transition-all duration-300 relative z-10",
          collapsed ? "w-16" : "w-56"
        )}
        data-testid="admin-nav"
      >
        {/* Header */}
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

        {/* Navigation */}
        <nav className="flex-1 p-2 space-y-1 relative z-10">
          {navItems.map((item) => (
            <Link key={item.path} href={item.path}>
              <button
                data-testid={item.testId}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all",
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

        {/* Role Badge */}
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
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 vv-panel-glass-rgb rounded-none px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 relative z-10">
          <ShieldCheck className="h-5 w-5 text-[var(--neon-cyan)]" />
          <span className="font-semibold text-white">Admin</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="text-[var(--vv-text-dim)] relative z-10"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="vv-panel-glass-rgb absolute top-14 left-0 right-0 rounded-t-none p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <nav className="space-y-1 relative z-10">
              {navItems.map((item) => (
                <Link key={item.path} href={item.path}>
                  <button
                    data-testid={`${item.testId}-mobile`}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all",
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
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pt-0 pt-14 overflow-auto relative z-10" data-testid="admin-canvas">
        {/* Page Header */}
        <header className="rounded-none px-6 py-4 border-b border-[var(--vv-border)]">
          <h1 className="text-xl font-bold text-white relative z-10" data-testid="admin-page-title">
            {pageTitle}
          </h1>
        </header>

        {/* Page Content */}
        <div className="p-6" data-testid="admin-grid">{children}</div>
      </main>
    </div>
  );
}
