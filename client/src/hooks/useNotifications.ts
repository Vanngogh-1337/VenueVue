import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import type { Notification } from "@shared/schema";
import { getCategoryForType, type NotificationCategory } from "@/lib/notifications";
import { useMemo } from "react";

export interface UseNotificationsOptions {
  filter?: NotificationCategory;
  limit?: number;
}

export function useNotifications(options: UseNotificationsOptions = {}) {
  const { isAuthenticated } = useAuth();
  const { filter = 'all', limit = 50 } = options;

  const { data: notifications = [], isLoading, refetch } = useQuery<Notification[]>({
    queryKey: ['/api/notifications'],
    enabled: isAuthenticated,
    refetchInterval: 10000,
  });

  const filteredNotifications = useMemo(() => {
    if (filter === 'all') return notifications.slice(0, limit);
    return notifications
      .filter(n => getCategoryForType(n.type) === filter)
      .slice(0, limit);
  }, [notifications, filter, limit]);

  const unreadCount = useMemo(() => {
    return notifications.filter(n => !n.read).length;
  }, [notifications]);

  const unreadByCategory = useMemo(() => {
    const counts: Partial<Record<NotificationCategory, number>> = {};
    for (const n of notifications) {
      if (n.read) continue;
      const cat = getCategoryForType(n.type);
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [notifications]);

  const latestUnread = useMemo(() => {
    return notifications.find(n => !n.read) || null;
  }, [notifications]);

  const markRead = useMutation({
    mutationFn: async (notificationId: number) => {
      await apiRequest('PUT', `/api/notifications/${notificationId}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/count'] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      await apiRequest('PUT', '/api/notifications/mark-all-read');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/count'] });
    },
  });

  return {
    notifications: filteredNotifications,
    allNotifications: notifications,
    isLoading,
    refetch,
    unreadCount,
    unreadByCategory,
    latestUnread,
    markRead,
    markAllRead,
  };
}
