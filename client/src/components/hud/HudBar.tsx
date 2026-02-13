import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Bell } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import { NotificationTicker } from "./NotificationTicker";
import { NotificationDropdown } from "./NotificationDropdown";

export function HudBar() {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const { latestUnread, unreadCount } = useNotifications();
  const anchorRef = useRef<HTMLDivElement>(null);
  const [anchorRect, setAnchorRect] = useState<{ top: number; left: number } | null>(null);

  const updatePosition = useCallback(() => {
    if (anchorRef.current) {
      const rect = anchorRef.current.getBoundingClientRect();
      setAnchorRect({ top: rect.top, left: rect.left });
    }
  }, []);

  useEffect(() => {
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('orientationchange', updatePosition);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('orientationchange', updatePosition);
    };
  }, [updatePosition]);

  useEffect(() => {
    updatePosition();
  }, [isDropdownOpen, unreadCount, updatePosition]);

  return (
    <div data-testid="hud-root" className="contents">
      <NotificationTicker
        notification={latestUnread}
        onClick={() => setIsDropdownOpen(true)}
      />

      <div ref={anchorRef} className="w-9 h-9" aria-hidden="true" />

      {anchorRect && createPortal(
        <button
          data-testid="hud-open"
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          className="fixed w-9 h-9 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
          style={{ top: anchorRect.top, left: anchorRect.left, zIndex: 9999 }}
          aria-label="Open notifications"
        >
          <Bell className="h-5 w-5 text-white/80" />
          {unreadCount > 0 && (
            <span
              data-testid="hud-unread-dot"
              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-cyan-400 text-[9px] font-bold text-black flex items-center justify-center shadow-[0_0_8px_rgba(45,226,230,0.6)]"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>,
        document.body
      )}

      <NotificationDropdown
        isOpen={isDropdownOpen}
        onClose={() => setIsDropdownOpen(false)}
      />
    </div>
  );
}
