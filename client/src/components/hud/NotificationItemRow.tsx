import { useLocation } from "wouter";
import { Check } from "lucide-react";
import type { Notification } from "@shared/schema";
import { getEmojiForType, formatNotificationTime, getRouteForNotification } from "@/lib/notifications";

interface NotificationItemRowProps {
  notification: Notification;
  onMarkRead: (id: number) => void;
  onClose: () => void;
}

export function NotificationItemRow({ notification, onMarkRead, onClose }: NotificationItemRowProps) {
  const [, setLocation] = useLocation();
  const emoji = getEmojiForType(notification.type);
  const timeAgo = formatNotificationTime(notification.createdAt);

  const handleClick = () => {
    if (!notification.read) {
      onMarkRead(notification.id);
    }
    const route = getRouteForNotification(notification);
    if (route) {
      setLocation(route);
      onClose();
    }
  };

  return (
    <button
      data-testid={`notif-row-${notification.id}`}
      onClick={handleClick}
      className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-all duration-150 hover:bg-white/5 border-b border-white/5 last:border-b-0 ${
        !notification.read
          ? 'bg-cyan-500/5'
          : ''
      }`}
    >
      <span className={`flex-shrink-0 text-lg mt-0.5 ${!notification.read ? 'drop-shadow-[0_0_6px_rgba(45,226,230,0.4)]' : 'opacity-60'}`}>
        {emoji}
      </span>
      <div className="flex-1 min-w-0">
        <p className={`text-sm leading-snug ${!notification.read ? 'text-foreground font-medium' : 'text-foreground/70'}`}>
          {notification.title && notification.title !== notification.message && (
            <span className="font-semibold">{notification.title} · </span>
          )}
          {notification.message}
        </p>
        <p className="text-[10px] text-muted-foreground mt-0.5">{timeAgo}</p>
      </div>
      {!notification.read && (
        <button
          data-testid={`notif-mark-read-${notification.id}`}
          onClick={(e) => {
            e.stopPropagation();
            onMarkRead(notification.id);
          }}
          className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors mt-0.5"
          aria-label="Mark as read"
        >
          <Check className="h-3.5 w-3.5 text-cyan-400" />
        </button>
      )}
      {!notification.read && (
        <div className="flex-shrink-0 w-2 h-2 rounded-full bg-cyan-400 mt-2 shadow-[0_0_6px_rgba(45,226,230,0.6)]" />
      )}
    </button>
  );
}
