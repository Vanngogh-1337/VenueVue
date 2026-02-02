import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getConversations, getNotifications, markNotificationRead, getUnreadMessageCount, getMessageRequests, acceptMessageRequest, declineMessageRequest, blockUser, type MessageRequestWithUser } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { 
  Inbox as InboxIcon, 
  MessageCircle, 
  Bell, 
  Heart, 
  Eye, 
  Zap, 
  Calendar, 
  ThumbsUp,
  User,
  Check,
  X,
  Ban,
  MessageSquare
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { Notification } from "@shared/schema";
import { useState } from "react";

interface Conversation {
  id: number;
  otherUserId: number;
  otherUsername: string;
  otherProfilePicture: string | null;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

const notificationIcons: Record<string, React.ReactNode> = {
  message: <MessageCircle className="h-5 w-5 text-blue-500" />,
  match: <Heart className="h-5 w-5 text-pink-500" />,
  profile_view: <Eye className="h-5 w-5 text-purple-500" />,
  boost_expiry: <Zap className="h-5 w-5 text-yellow-500" />,
  rsvp: <Calendar className="h-5 w-5 text-green-500" />,
  reaction: <ThumbsUp className="h-5 w-5 text-orange-500" />,
};

export default function InboxPage() {
  const { user } = useAuth();
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeMessageTab, setActiveMessageTab] = useState<"active" | "requests">("active");

  const { data: conversations, isLoading: loadingConversations } = useQuery<Conversation[]>({
    queryKey: ['/api/conversations'],
    queryFn: getConversations,
  });

  const { data: notifications, isLoading: loadingNotifications } = useQuery<Notification[]>({
    queryKey: ['/api/notifications'],
    queryFn: getNotifications,
  });

  const { data: unreadData } = useQuery({
    queryKey: ['/api/dm/unread-count'],
    queryFn: getUnreadMessageCount,
  });

  const { data: messageRequests, isLoading: loadingRequests } = useQuery<MessageRequestWithUser[]>({
    queryKey: ['/api/message-requests'],
    queryFn: getMessageRequests,
  });

  const markReadMutation = useMutation({
    mutationFn: (notificationId: number) => markNotificationRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/count'] });
    },
  });

  const acceptRequestMutation = useMutation({
    mutationFn: (requestId: number) => acceptMessageRequest(requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/message-requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
      toast({
        title: "Request accepted",
        description: "You can now message this user.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to accept request",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const declineRequestMutation = useMutation({
    mutationFn: (requestId: number) => declineMessageRequest(requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/message-requests'] });
      toast({
        title: "Request declined",
        description: "The message request has been declined.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to decline request",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const blockUserMutation = useMutation({
    mutationFn: async ({ requestId, userId }: { requestId: number; userId: number }) => {
      await declineMessageRequest(requestId);
      await blockUser(userId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/message-requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/blocked'] });
      toast({
        title: "User blocked",
        description: "This user has been blocked and their request declined.",
      });
    },
    onError: () => {
      toast({
        title: "Failed to block user",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.read) {
      markReadMutation.mutate(notification.id);
    }
  };

  const formatTime = (dateStr: string | Date | null | undefined) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return formatDistanceToNow(date, { addSuffix: true });
  };

  const unreadMessageCount = unreadData?.count || 0;
  const pendingRequestsCount = messageRequests?.length || 0;

  return (
    <div className="animate-fade-in bg-[hsl(225,14%,11%)] rounded-2xl p-6">
      <div className="flex items-center space-x-2 mb-6">
        <InboxIcon className="text-primary h-6 w-6" />
        <h2 className="text-headline text-[hsl(220,14%,92%)]">Inbox</h2>
      </div>

      <Tabs defaultValue="messages" className="w-full">
        <TabsList className="w-full mb-4 bg-transparent space-x-2 h-auto p-0">
          <TabsTrigger 
            value="messages" 
            className="flex-1 pixel-chip press-scale px-4 py-2 data-[state=active]:bg-[hsl(217,91%,55%)]/15 data-[state=active]:border-[hsl(217,91%,55%)]/50 data-[state=active]:text-[hsl(217,91%,60%)]"
          >
            <MessageCircle className="h-4 w-4 mr-2" />
            Messages
            {(unreadMessageCount > 0 || pendingRequestsCount > 0) && (
              <span className="ml-2 bg-red-500 text-white text-xs rounded-full h-5 min-w-5 flex items-center justify-center px-1">
                {(unreadMessageCount + pendingRequestsCount) > 99 ? '99+' : (unreadMessageCount + pendingRequestsCount)}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger 
            value="notifications" 
            className="flex-1 pixel-chip press-scale px-4 py-2 data-[state=active]:bg-[hsl(217,91%,55%)]/15 data-[state=active]:border-[hsl(217,91%,55%)]/50 data-[state=active]:text-[hsl(217,91%,60%)]"
          >
            <Bell className="h-4 w-4 mr-2" />
            Notifications
            {notifications && notifications.filter(n => !n.read).length > 0 && (
              <span className="ml-2 bg-red-500 text-white text-xs rounded-full h-5 min-w-5 flex items-center justify-center px-1">
                {notifications.filter(n => !n.read).length > 99 ? '99+' : notifications.filter(n => !n.read).length}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="messages">
          <div className="flex space-x-2 mb-4">
            <Button
              variant={activeMessageTab === "active" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveMessageTab("active")}
              data-testid="inbox-tab-active"
              className="flex-1"
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              Active
              {unreadMessageCount > 0 && (
                <span className="ml-2 bg-red-500 text-white text-xs rounded-full h-4 min-w-4 flex items-center justify-center px-1">
                  {unreadMessageCount > 99 ? '99+' : unreadMessageCount}
                </span>
              )}
            </Button>
            <Button
              variant={activeMessageTab === "requests" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveMessageTab("requests")}
              data-testid="inbox-tab-requests"
              className="flex-1"
            >
              <MessageCircle className="h-4 w-4 mr-2" />
              Requests
              {pendingRequestsCount > 0 && (
                <span className="ml-2 bg-yellow-500 text-black text-xs rounded-full h-4 min-w-4 flex items-center justify-center px-1">
                  {pendingRequestsCount > 99 ? '99+' : pendingRequestsCount}
                </span>
              )}
            </Button>
          </div>

          <ScrollArea className="h-[500px]">
            {activeMessageTab === "active" ? (
              loadingConversations ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center space-x-4 p-4 ps5-card">
                      <Skeleton className="w-12 h-12 rounded-full" />
                      <div className="flex-grow">
                        <Skeleton className="h-5 w-32 mb-2" />
                        <Skeleton className="h-4 w-48" />
                      </div>
                      <Skeleton className="h-4 w-16" />
                    </div>
                  ))}
                </div>
              ) : !conversations || conversations.length === 0 ? (
                <div className="text-center py-12">
                  <MessageCircle className="h-16 w-16 text-[hsl(225,14%,18%)] mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[hsl(220,14%,92%)] mb-2">No conversations yet</h3>
                  <p className="text-[hsl(220,10%,58%)]">
                    Start chatting with your matches!
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {conversations.map((conversation) => (
                    <div
                      key={conversation.id}
                      onClick={() => setLocation(`/chat/${conversation.otherUserId}`)}
                      className={`user-card hover-glow press-scale flex items-center space-x-4 p-4 cursor-pointer ${
                        conversation.unreadCount > 0 ? 'bg-[hsl(217,91%,55%)]/10 border-[hsl(217,91%,55%)]/30' : ''
                      }`}
                    >
                      <div className="w-12 h-12 rounded-full flex items-center justify-center overflow-hidden bg-primary/10 dark:bg-primary/20">
                        {conversation.otherProfilePicture ? (
                          <img 
                            src={conversation.otherProfilePicture} 
                            alt={conversation.otherUsername}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="h-6 w-6 text-primary" />
                        )}
                      </div>
                      <div className="flex-grow min-w-0">
                        <div className="flex items-center justify-between">
                          <h4 className={`font-semibold text-[hsl(220,14%,92%)] truncate ${
                            conversation.unreadCount > 0 ? 'font-bold' : ''
                          }`}>
                            {conversation.otherUsername || `User #${conversation.otherUserId}`}
                          </h4>
                          <span className="text-xs text-[hsl(220,10%,58%)] flex-shrink-0 ml-2">
                            {formatTime(conversation.lastMessageAt)}
                          </span>
                        </div>
                        <p className={`text-sm truncate ${
                          conversation.unreadCount > 0 
                            ? 'text-[hsl(220,14%,92%)] font-medium' 
                            : 'text-[hsl(220,10%,58%)]'
                        }`}>
                          {conversation.lastMessage}
                        </p>
                      </div>
                      {conversation.unreadCount > 0 && (
                        <span className="bg-primary text-white text-xs rounded-full h-5 min-w-5 flex items-center justify-center px-1.5 flex-shrink-0">
                          {conversation.unreadCount}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : (
              loadingRequests ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center space-x-4 p-4 ps5-card">
                      <Skeleton className="w-12 h-12 rounded-full" />
                      <div className="flex-grow">
                        <Skeleton className="h-5 w-32 mb-2" />
                        <Skeleton className="h-4 w-48" />
                      </div>
                      <Skeleton className="h-8 w-20" />
                    </div>
                  ))}
                </div>
              ) : !messageRequests || messageRequests.length === 0 ? (
                <div className="text-center py-12">
                  <MessageCircle className="h-16 w-16 text-[hsl(225,14%,18%)] mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-[hsl(220,14%,92%)] mb-2">No message requests</h3>
                  <p className="text-[hsl(220,10%,58%)]">
                    You're all caught up!
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {messageRequests.map((request) => (
                    <div
                      key={request.id}
                      data-testid={`message-request-${request.id}`}
                      className="user-card flex items-center space-x-4 p-4 bg-yellow-500/5 border-yellow-500/20"
                    >
                      <div className="w-12 h-12 rounded-full flex items-center justify-center overflow-hidden bg-primary/10 dark:bg-primary/20">
                        {request.fromProfilePicture ? (
                          <img 
                            src={request.fromProfilePicture} 
                            alt={request.fromUsername}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="h-6 w-6 text-primary" />
                        )}
                      </div>
                      <div className="flex-grow min-w-0">
                        <h4 className="font-semibold text-[hsl(220,14%,92%)] truncate">
                          {request.fromUsername}
                        </h4>
                        <p className="text-sm text-[hsl(220,10%,58%)]">
                          Wants to message you • {formatTime(request.createdAt)}
                        </p>
                      </div>
                      <div className="flex space-x-2 flex-shrink-0">
                        <Button
                          size="sm"
                          variant="default"
                          onClick={() => acceptRequestMutation.mutate(request.id)}
                          disabled={acceptRequestMutation.isPending}
                          data-testid="message-request-accept"
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => declineRequestMutation.mutate(request.id)}
                          disabled={declineRequestMutation.isPending}
                          data-testid="message-request-decline"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => blockUserMutation.mutate({ requestId: request.id, userId: request.fromUserId })}
                          disabled={blockUserMutation.isPending}
                          title="Block user"
                        >
                          <Ban className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}
          </ScrollArea>
        </TabsContent>

        <TabsContent value="notifications">
          <ScrollArea className="h-[500px]">
            {loadingNotifications ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-start space-x-4 p-4 ps5-card">
                    <Skeleton className="w-10 h-10 rounded-full" />
                    <div className="flex-grow">
                      <Skeleton className="h-5 w-40 mb-2" />
                      <Skeleton className="h-4 w-64 mb-1" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            ) : !notifications || notifications.length === 0 ? (
              <div className="text-center py-12">
                <Bell className="h-16 w-16 text-[hsl(225,14%,18%)] mx-auto mb-4" />
                <h3 className="text-lg font-medium text-[hsl(220,14%,92%)] mb-2">No notifications</h3>
                <p className="text-[hsl(220,10%,58%)]">
                  You're all caught up!
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    onClick={() => handleNotificationClick(notification)}
                    className={`ps5-card hover-glow press-scale flex items-start space-x-4 p-4 cursor-pointer ${
                      !notification.read 
                        ? 'bg-[hsl(217,91%,55%)]/10 border-[hsl(217,91%,55%)]/30' 
                        : ''
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                      !notification.read ? 'bg-[hsl(225,14%,15%)]' : 'bg-[hsl(225,14%,14%)]'
                    }`}>
                      {notificationIcons[notification.type] || <Bell className="h-5 w-5 text-[hsl(220,10%,58%)]" />}
                    </div>
                    <div className="flex-grow min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className={`text-[hsl(220,14%,92%)] truncate ${
                          !notification.read ? 'font-bold' : 'font-medium'
                        }`}>
                          {notification.title}
                        </h4>
                        {!notification.read && (
                          <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-sm text-[hsl(220,10%,68%)] line-clamp-2">
                        {notification.message}
                      </p>
                      <span className="text-xs text-[hsl(220,10%,58%)] mt-1 block">
                        {formatTime(notification.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
}
