import { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { X, CheckCheck } from "lucide-react";
import { useNotifications } from "@/hooks/useNotifications";
import { NOTIFICATION_CATEGORIES, type NotificationCategory } from "@/lib/notifications";
import { NotificationItemRow } from "./NotificationItemRow";
import { useAuth } from "@/hooks/useAuth";
import { useSwipeToClose } from "@/hooks/useSwipeToClose";

interface NotificationDropdownProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NotificationDropdown({ isOpen, onClose }: NotificationDropdownProps) {
  const [activeFilter, setActiveFilter] = useState<NotificationCategory>('all');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const grabHandleRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  useSwipeToClose(grabHandleRef, onClose);

  const { notifications, markRead, markAllRead, unreadCount, unreadByCategory } = useNotifications({
    filter: activeFilter,
    limit: 100,
  });

  const visibleCategories = NOTIFICATION_CATEGORIES.filter(
    c => c.key !== 'admin' || user?.isAdmin
  );

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen, handleKeyDown]);

  useEffect(() => {
    if (isOpen && dropdownRef.current) {
      const firstFocusable = dropdownRef.current.querySelector('button, [tabindex]') as HTMLElement;
      firstFocusable?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const safety = setTimeout(onClose, 30_000);
    return () => clearTimeout(safety);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const dropdown = (
    <div className="fixed inset-0 z-[9998]" data-testid="hud-backdrop">
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        data-testid="hud-dropdown"
        ref={dropdownRef}
        role="dialog"
        aria-label="Notifications"
        aria-modal="true"
        className={`relative z-[1] ${
          prefersReducedMotion ? '' : 'animate-in slide-in-from-top duration-300'
        }`}
        style={{ maxHeight: 'min(70vh, 640px)' }}
      >
        <div className="vv-glass-v3 bg-[hsla(225,20%,8%,0.92)] backdrop-blur-xl border-b border-cyan-400/20 shadow-[0_8px_32px_rgba(0,0,0,0.6),0_0_60px_rgba(45,226,230,0.08)] flex flex-col"
             style={{ maxHeight: 'min(70vh, 640px)' }}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 sticky top-0 z-10">
          <h2 className="text-base font-semibold text-foreground">Notifications</h2>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                data-testid="notif-mark-all-read"
                onClick={() => markAllRead.mutate()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs text-cyan-400 hover:bg-cyan-400/10 transition-colors"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
              aria-label="Close notifications"
            >
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 px-3 py-2 border-b border-white/5 overflow-x-auto scrollbar-hide sticky top-[52px] z-10 bg-[hsla(225,20%,8%,0.95)]">
          {visibleCategories.map((cat) => {
            const catUnread = cat.key === 'all' ? unreadCount : (unreadByCategory[cat.key] || 0);
            return (
              <button
                key={cat.key}
                onClick={() => setActiveFilter(cat.key)}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  activeFilter === cat.key
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                    : 'text-muted-foreground hover:text-foreground hover:bg-white/5'
                }`}
              >
                {cat.label}
                {catUnread > 0 && (
                  <span className="ml-1 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-cyan-500/30 text-[10px] text-cyan-300 px-1">
                    {catUnread > 99 ? '99+' : catUnread}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div data-testid="notif-scroll" className="flex-1 min-h-0 overflow-y-auto" style={{ maxHeight: 'calc(min(70vh, 640px) - 100px)', overscrollBehavior: 'contain' }}>
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4">
              <span className="text-3xl mb-2 opacity-40">🔔</span>
              <p className="text-sm text-muted-foreground">
                {activeFilter === 'all' ? 'No notifications yet' : `No ${activeFilter} notifications`}
              </p>
            </div>
          ) : (
            <div>
              {notifications.map((notif) => (
                <NotificationItemRow
                  key={notif.id}
                  notification={notif}
                  onMarkRead={(id) => markRead.mutate(id)}
                  onClose={onClose}
                />
              ))}
            </div>
          )}
        </div>

        <div
          ref={grabHandleRef}
          data-testid="notif-grab-handle"
          className="flex justify-center py-2 cursor-grab active:cursor-grabbing"
        >
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>
      </div>
      </div>
    </div>
  );

  return createPortal(dropdown, document.body);
}
