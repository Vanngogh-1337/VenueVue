import { useState } from "react";
import type { Notification } from "@shared/schema";
import { getEmojiForType, formatNotificationTime } from "@/lib/notifications";

interface NotificationTickerProps {
  notification: Notification | null;
  onClick: () => void;
}

export function NotificationTicker({ notification, onClick }: NotificationTickerProps) {
  const [isPaused, setIsPaused] = useState(false);

  if (!notification) return null;

  const emoji = getEmojiForType(notification.type);
  const timeAgo = formatNotificationTime(notification.createdAt);
  const summary = `${notification.message} · ${timeAgo}`;

  return (
    <button
      data-testid="hud-ticker"
      onClick={onClick}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="hidden md:flex flex-1 mx-4 items-center gap-2 overflow-hidden cursor-pointer group"
    >
      <div
        className={`flex items-center gap-2 whitespace-nowrap ${isPaused ? '' : 'animate-marquee'}`}
        style={isPaused ? { animationPlayState: 'paused' } : undefined}
      >
        <span className="text-sm">{emoji}</span>
        <span className="text-xs text-foreground/70 group-hover:text-foreground/90 transition-colors">
          {summary}
        </span>
      </div>
    </button>
  );
}
