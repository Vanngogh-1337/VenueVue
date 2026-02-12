import { Link, useLocation } from "wouter";
import { ArrowLeft, User, Shield, Bell, Lock, Palette, Database, Trophy } from "lucide-react";

interface SettingsLayoutProps {
  children: React.ReactNode;
}

const settingsNav = [
  { path: "/settings/account", label: "Account", icon: User },
  { path: "/settings/privacy", label: "Privacy & Safety", icon: Shield },
  { path: "/settings/notifications", label: "Notifications", icon: Bell },
  { path: "/settings/security", label: "Security", icon: Lock },
  { path: "/settings/appearance", label: "Appearance", icon: Palette },
  { path: "/settings/data", label: "Data & Storage", icon: Database },
  { path: "/settings/achievements", label: "Achievements", icon: Trophy },
];

export default function SettingsLayout({ children }: SettingsLayoutProps) {
  const [location, setLocation] = useLocation();

  return (
    <div className="animate-fade-in max-w-6xl mx-auto" data-testid="settings-layout">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => setLocation("/profile")}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
          aria-label="Go back"
        >
          <ArrowLeft className="h-5 w-5 text-white" />
        </button>
        <h1 className="text-display">Settings</h1>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Desktop Sidebar Navigation */}
        <nav className="hidden lg:block w-64 flex-shrink-0" data-testid="settings-nav">
          <div className="vv-glass rounded-2xl p-2 space-y-1 sticky top-24">
            {settingsNav.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.path;
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
                    isActive
                      ? "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] vv-neon-active"
                      : "text-[var(--text-2)] hover:bg-[var(--surface-3)] hover:text-[var(--text-1)]"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Mobile Tab Navigation */}
        <nav className="lg:hidden overflow-x-auto pb-2 -mx-4 px-4" data-testid="settings-nav-mobile" aria-label="Settings navigation">
          <div className="flex gap-2 min-w-max" data-testid="settings-nav">
            {settingsNav.map((item) => {
              const Icon = item.icon;
              const isActive = location === item.path;
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-full whitespace-nowrap transition-colors ${
                    isActive
                      ? "bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border border-[var(--neon-cyan)]/30"
                      : "bg-[var(--surface-2)] text-[var(--text-2)] border border-[var(--border-soft)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-sm font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Content Area */}
        <div className="flex-1 min-w-0">
          {children}
        </div>
      </div>
    </div>
  );
}
