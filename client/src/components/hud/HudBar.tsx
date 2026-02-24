import { useState } from "react";
import { Bell } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import { NotificationTicker } from "./NotificationTicker";
import { NotificationDropdown } from "./NotificationDropdown";

export function HudBar() {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const { latestUnread, unreadCount } = useNotifications();

  return (
    <div data-testid="hud-root" className="contents">
      <NotificationTicker
        notification={latestUnread}
        onClick={() => setIsDropdownOpen(true)}
      />

      <button
        data-testid="hud-open"
        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
        className="relative w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors flex-shrink-0"
        style={{ zIndex: 10 }}
        aria-label="Open notifications"
      >
        <Bell className="h-5 w-5 text-foreground/80" />
        {unreadCount > 0 && (
          <span
            data-testid="hud-unread-dot"
            className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-cyan-400 text-[9px] font-bold text-black flex items-center justify-center shadow-[0_0_8px_rgba(45,226,230,0.6)]"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      <NotificationDropdown
        isOpen={isDropdownOpen}
        onClose={() => setIsDropdownOpen(false)}
      />
    </div>
  );
}
