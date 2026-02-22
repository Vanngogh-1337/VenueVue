import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  getConversations, 
  getNotifications, 
  markNotificationRead, 
  getUnreadMessageCount, 
  getMessageRequests, 
  getSentMessageRequests,
  acceptMessageRequest, 
  declineMessageRequest, 
  blockUser, 
  getDirectMessages,
  sendDirectMessage,
  markMessagesAsRead,
  getUserById,
  followUser,
  unfollowUser,
  getFollowStatus,
  getMatchThreads,
  type MessageRequestWithUser,
  type SentMessageRequest
} from "@/lib/api";
import { featureFlags } from "@/lib/featureFlags";
import { queryClient } from "@/lib/queryClient";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  Search,
  ArrowLeft,
  Send,
  Paperclip,
  VolumeX,
  MoreHorizontal,
  UserPlus,
  UserCheck,
  Sparkles,
  Pin
} from "lucide-react";
import { formatDistanceToNow, format, isToday, isYesterday } from "date-fns";
import type { Notification, DirectMessage, User as UserType } from "@shared/schema";
import { useState, useRef, useEffect, useMemo } from "react";
import { tryAwardDMBadge } from '@/badges/badgeService';
import { useTranslation } from 'react-i18next';
import logoImage from "@assets/Gemini_Generated_Image_1umytx1umytx1umy-removebg-preview_(1)_1769879349191.png";
import TooltipCoachmarks from "@/components/onboarding/TooltipCoachmarks";

interface Conversation {
  id: number;
  otherUserId: number;
  otherUsername: string;
  otherProfilePicture: string | null;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
  isMuted?: boolean;
  isPinned?: boolean;
  isSystemThread?: boolean;
}

type FilterType = "all" | "unread" | "requests" | "sent" | "matchbox";

const notificationIcons: Record<string, React.ReactNode> = {
  message: <MessageCircle className="h-5 w-5 text-blue-500" />,
  match: <Heart className="h-5 w-5 text-pink-500" />,
  profile_view: <Eye className="h-5 w-5 text-purple-500" />,
  boost_expiry: <Zap className="h-5 w-5 text-yellow-500" />,
  rsvp: <Calendar className="h-5 w-5 text-green-500" />,
  reaction: <ThumbsUp className="h-5 w-5 text-orange-500" />,
};

export default function InboxPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeFilter, setActiveFilter] = useState<FilterType>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get('tab');
      if (tab && ['all', 'unread', 'requests', 'sent', 'matchbox'].includes(tab)) {
        return tab as FilterType;
      }
    }
    return 'all';
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [isMobileThreadView, setIsMobileThreadView] = useState(false);
  const [message, setMessage] = useState("");
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: conversations, isLoading: loadingConversations, isError: conversationsError, refetch: refetchConversations } = useQuery<Conversation[]>({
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

  const { data: sentRequests, isLoading: loadingSentRequests } = useQuery<SentMessageRequest[]>({
    queryKey: ['/api/message-requests/sent'],
    queryFn: getSentMessageRequests,
  });

  const { data: matchThreadsData, isLoading: loadingMatchThreads } = useQuery({
    queryKey: ['/api/match-threads'],
    queryFn: getMatchThreads,
    enabled: featureFlags.enableMatchEngineV1,
  });

  const { data: threadMessages, isLoading: loadingMessages } = useQuery<DirectMessage[]>({
    queryKey: ['/api/dm', selectedConversation?.otherUserId],
    queryFn: () => getDirectMessages(selectedConversation!.otherUserId),
    enabled: !!selectedConversation?.otherUserId,
    refetchInterval: 3000,
  });

  const { data: otherUser } = useQuery<UserType>({
    queryKey: ['/api/user', selectedConversation?.otherUserId],
    queryFn: () => getUserById(selectedConversation!.otherUserId),
    enabled: !!selectedConversation?.otherUserId,
  });

  const { data: followStatus } = useQuery({
    queryKey: ['/api/follow/status', selectedConversation?.otherUserId],
    queryFn: () => getFollowStatus(selectedConversation!.otherUserId),
    enabled: !!selectedConversation?.otherUserId,
  });

  const markReadMutation = useMutation({
    mutationFn: (notificationId: number) => markNotificationRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications'] });
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/count'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to mark notification as read", variant: "destructive" });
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

  const sendMutation = useMutation({
    mutationFn: (content: string) => sendDirectMessage(selectedConversation!.otherUserId, content),
    onSuccess: (data: { messageRequest?: boolean; message?: string }) => {
      setMessage("");
      tryAwardDMBadge();
      if (data.messageRequest) {
        toast({
          title: "Message request sent",
          description: "The user will need to accept your request before you can chat.",
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ['/api/dm', selectedConversation?.otherUserId] });
        queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
      }
    },
    onError: () => {
      toast({
        title: "Failed to send message",
        description: "Please try again.",
        variant: "destructive",
      });
    },
  });

  const followMutation = useMutation({
    mutationFn: (userId: number) => followUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', selectedConversation?.otherUserId] });
      toast({ title: "Following", description: "You are now following this user." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to follow user", variant: "destructive" });
    },
  });

  const unfollowMutation = useMutation({
    mutationFn: (userId: number) => unfollowUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', selectedConversation?.otherUserId] });
      toast({ title: "Unfollowed", description: "You have unfollowed this user." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to unfollow user", variant: "destructive" });
    },
  });

  useEffect(() => {
    if (selectedConversation?.otherUserId && user?.id) {
      markMessagesAsRead(selectedConversation.otherUserId).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['/api/dm/unread-count'] });
      queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
    }
  }, [selectedConversation?.otherUserId, user?.id, threadMessages]);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [threadMessages]);

  const handleNotificationClick = (notification: Notification) => {
    if (!notification.read) {
      markReadMutation.mutate(notification.id);
    }
    
    if (featureFlags.notificationRouteHintsV1) {
      const payload = notification.payload ? (() => { try { return JSON.parse(notification.payload); } catch { return {}; } })() : {};
      const routeHint = (notification as any).routeHint;
      
      if (routeHint && routeHint.startsWith('/')) {
        setLocation(routeHint);
        return;
      }
      
      switch (notification.type) {
        case 'follow_request':
        case 'follow_accepted':
          setLocation('/following?tab=people');
          break;
        case 'dm_message':
        case 'dm_request':
        case 'message':
          if (payload.threadId || payload.userId) {
            setLocation(`/chat/${payload.threadId || payload.userId}?returnTo=/inbox`);
          } else {
            setLocation('/inbox');
          }
          break;
        case 'match':
        case 'match_created':
          setLocation('/inbox?tab=matchbox');
          break;
        case 'trophy_unlocked':
          setLocation('/profile/achievements');
          break;
        case 'gift_received':
          setLocation('/store?tab=inventory');
          break;
        case 'reaction':
        case 'story_mention':
          setLocation('/stories');
          break;
        case 'profile_view':
          setLocation('/profile');
          break;
        case 'new_follower':
          setLocation('/following?tab=people');
          break;
        case 'badge_earned':
          setLocation('/profile/achievements');
          break;
        case 'read_receipt':
          if (payload.userId) {
            setLocation(`/chat/${payload.userId}?returnTo=/inbox`);
          } else {
            setLocation('/inbox');
          }
          break;
        case 'story_posted':
          setLocation('/stories');
          break;
        case 'RESERVATION_REQUEST':
        case 'RESERVATION_CONFIRMED':
        case 'RESERVATION_CANCELLED':
        case 'rsvp':
          setLocation('/venues');
          break;
        case 'boost_expiry':
          setLocation('/store');
          break;
        default:
          break;
      }
    }
  };

  const formatTime = (dateStr: string | Date | null | undefined) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return formatDistanceToNow(date, { addSuffix: true });
  };

  const formatMessageTime = (dateStr: string | Date | null | undefined) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    if (isToday(date)) {
      return format(date, "h:mm a");
    } else if (isYesterday(date)) {
      return `Yesterday ${format(date, "h:mm a")}`;
    } else {
      return format(date, "MMM d, h:mm a");
    }
  };

  const handleSend = () => {
    const trimmed = message.trim();
    if (!trimmed || !selectedConversation) return;
    sendMutation.mutate(trimmed);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleConversationSelect = (conversation: Conversation) => {
    setSelectedConversation(conversation);
    setIsMobileThreadView(true);
  };

  const handleBackToList = () => {
    setIsMobileThreadView(false);
    setSelectedConversation(null);
  };

  const handleFollowToggle = () => {
    if (!selectedConversation) return;
    if (followStatus?.isFollowing) {
      unfollowMutation.mutate(selectedConversation.otherUserId);
    } else {
      followMutation.mutate(selectedConversation.otherUserId);
    }
  };

  const unreadMessageCount = unreadData?.count || 0;
  const pendingRequestsCount = messageRequests?.length || 0;

  const filteredConversations = useMemo(() => {
    let result = conversations || [];
    
    if (searchQuery) {
      result = result.filter(c => 
        c.otherUsername?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.lastMessage?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (activeFilter === "unread") {
      result = result.filter(c => c.unreadCount > 0);
    }

    return result;
  }, [conversations, searchQuery, activeFilter]);

  const groupMessagesByDate = (messages: DirectMessage[]) => {
    const groups: { date: string; messages: DirectMessage[] }[] = [];
    let currentDate = "";
    
    messages?.forEach((msg) => {
      const msgDate = new Date(msg.createdAt || "");
      let dateLabel = "";
      
      if (isToday(msgDate)) {
        dateLabel = "Today";
      } else if (isYesterday(msgDate)) {
        dateLabel = "Yesterday";
      } else {
        dateLabel = format(msgDate, "MMMM d, yyyy");
      }
      
      if (dateLabel !== currentDate) {
        currentDate = dateLabel;
        groups.push({ date: dateLabel, messages: [msg] });
      } else {
        groups[groups.length - 1].messages.push(msg);
      }
    });
    
    return groups;
  };

  return (
    <div 
      data-testid="inbox-container"
      className="animate-fade-in h-[calc(100vh-180px)] md:h-[calc(100vh-200px)]"
    >
      <div 
        className="vv-glass vv-glass-v3 vv-glass-card h-full overflow-hidden" 
        data-testid="inbox-surface"
        data-glass="true"
      >
          <div className="flex h-full">
          {/* Left Column - Conversation List */}
          <div 
            className={`vv-glass-v3 vv-glass-card w-full md:w-[380px] lg:w-[420px] flex-shrink-0 border-r border-border flex flex-col transition-transform duration-300 ease-out ${
              isMobileThreadView ? '-translate-x-full md:translate-x-0 absolute md:relative' : 'translate-x-0'
            }`}
          >
            {/* Header */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-cyan-500 flex items-center justify-center">
                  <InboxIcon className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-foreground">{t('inbox.title')}</h1>
                  <p className="text-xs text-muted-foreground">
                    {unreadMessageCount > 0 ? `${unreadMessageCount} unread` : 'All caught up'}
                  </p>
                </div>
              </div>

              {/* Search Bar */}
              <div 
                className="relative mb-3 vv-glass vv-glass-v3 vv-glass-input border border-border rounded-full"
                data-testid="inbox-search-surface"
                data-glass="true"
              >
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-cyan-400" />
                <Input
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-transparent border-0 text-foreground placeholder:text-muted-foreground focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
                />
              </div>

              {/* Filter Pills */}
              <div className="flex gap-2">
                {[
                  { id: "all" as FilterType, label: t('inbox.all'), count: conversations?.length || 0, testId: "inbox-filter-chip-all" },
                  { id: "unread" as FilterType, label: t('inbox.unread'), count: unreadMessageCount, testId: "inbox-filter-chip-unread" },
                  { id: "requests" as FilterType, label: t('inbox.requests'), count: pendingRequestsCount, testId: "inbox-filter-chip-requests" },
                  { id: "sent" as FilterType, label: t('inbox.sent'), count: sentRequests?.filter(r => r.status === 'pending').length || 0, testId: "inbox-filter-chip-sent" },
                  ...(featureFlags.enableMatchEngineV1 ? [{ id: "matchbox" as FilterType, label: t('inbox.matchbox'), count: matchThreadsData?.threads?.length || 0, testId: "inbox-filter-chip-matchbox" }] : []),
                ].map((filter) => (
                  <button
                    key={filter.id}
                    onClick={() => setActiveFilter(filter.id)}
                    data-testid={filter.testId}
                    className={`vv-neon-bubble px-3 py-1.5 text-xs font-medium transition-all duration-200 flex items-center gap-1.5 ${
                      activeFilter === filter.id
                        ? 'text-cyan-400 border border-cyan-400/50 shadow-[0_0_16px_rgba(45,226,230,0.35)]'
                        : 'text-muted-foreground hover:text-foreground opacity-70 hover:opacity-100'
                    }`}
                  >
                    {filter.id === 'matchbox' && <Sparkles className="h-3 w-3" />}
                    {filter.label}
                    {filter.count > 0 && (
                      <span className={`px-1.5 py-0.5 text-[10px] rounded-full ${
                        activeFilter === filter.id 
                          ? 'bg-[var(--neon-cyan)]/30' 
                          : filter.id === "requests" ? 'bg-yellow-500/30 text-yellow-600 dark:text-yellow-300' : 'bg-muted'
                      }`}>
                        {filter.count > 99 ? '99+' : filter.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Conversation List */}
            <ScrollArea className="flex-1" data-testid="inbox-list">
              <div className="p-2">
                {activeFilter === "matchbox" ? (
                  loadingMatchThreads ? (
                    <div className="space-y-2 p-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="vv-glass-pill flex items-center gap-3 p-3">
                          <Skeleton className="w-12 h-12 rounded-full" />
                          <div className="flex-1">
                            <Skeleton className="h-4 w-24 mb-2" />
                            <Skeleton className="h-3 w-32" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : !matchThreadsData?.threads || matchThreadsData.threads.length === 0 ? (
                    <div className="text-center py-12 px-4">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                        <Sparkles className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-base font-medium text-foreground mb-1">No matches yet</h3>
                      <p className="text-sm text-muted-foreground">When you match with someone, they'll appear here</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {matchThreadsData.threads.map((thread) => {
                        const modeColors: Record<string, string> = {
                          dating: 'bg-pink-500/20 text-pink-400 border-pink-500/30',
                          business: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
                          social: 'bg-green-500/20 text-green-400 border-green-500/30',
                          academic: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
                        };
                        const modeClass = modeColors[thread.mode] || 'bg-muted text-muted-foreground';
                        return (
                          <div
                            key={thread.id}
                            data-testid={`matchbox-thread-${thread.id}`}
                            className="vv-glass-card vv-glass-v3 group p-3 border-pink-500/20 hover:border-pink-500/40 hover:shadow-[0_0_16px_rgba(236,72,153,0.15)] transition-all duration-200 rounded-xl"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-12 rounded-full overflow-hidden bg-muted flex-shrink-0 ring-2 ring-pink-500/30">
                                {thread.otherProfilePicture ? (
                                  <img
                                    src={thread.otherProfilePicture}
                                    alt={thread.otherUsername}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center">
                                    <User className="h-6 w-6 text-gray-400" />
                                  </div>
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <h4 className="font-semibold text-foreground truncate">
                                    {thread.otherUsername}
                                  </h4>
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium border ${modeClass}`}>
                                    {thread.mode}
                                  </span>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  Matched {formatDistanceToNow(new Date(thread.createdAt), { addSuffix: true })}
                                </p>
                              </div>
                              <Button
                                size="sm"
                                onClick={() => {
                                  handleConversationSelect({
                                    id: thread.matchId,
                                    otherUserId: thread.otherUserId,
                                    otherUsername: thread.otherUsername,
                                    otherProfilePicture: thread.otherProfilePicture,
                                    lastMessage: '',
                                    lastMessageAt: thread.lastMessageAt || thread.createdAt,
                                    unreadCount: 0,
                                  });
                                }}
                                className="bg-pink-500 hover:bg-pink-600 text-white text-xs"
                              >
                                <MessageCircle className="h-3.5 w-3.5 mr-1" /> Message
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : activeFilter === "sent" ? (
                  loadingSentRequests ? (
                    <div className="space-y-2 p-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="vv-glass-pill flex items-center gap-3 p-3">
                          <Skeleton className="w-12 h-12 rounded-full" />
                          <div className="flex-1">
                            <Skeleton className="h-4 w-24 mb-2" />
                            <Skeleton className="h-3 w-32" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : !sentRequests || sentRequests.length === 0 ? (
                    <div className="text-center py-12 px-4">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                        <Send className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-base font-medium text-foreground mb-1">No sent requests</h3>
                      <p className="text-sm text-muted-foreground">Message requests you send will appear here</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {sentRequests.map((request) => (
                        <div
                          key={request.id}
                          data-testid={`sent-request-${request.id}`}
                          className="vv-glass-pill group p-3 border-blue-500/30 hover:border-blue-500/50 hover:shadow-[0_0_16px_rgba(59,130,246,0.15)] transition-all duration-200 cursor-pointer"
                          onClick={() => setLocation(`/u/${request.toUserId}`)}
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full overflow-hidden bg-muted flex-shrink-0 ring-2 ring-blue-500/30">
                              {request.toProfilePicture ? (
                                <img 
                                  src={request.toProfilePicture} 
                                  alt={request.toUsername}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <User className="h-6 w-6 text-gray-400" />
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold text-foreground truncate">
                                {request.toUsername}
                              </h4>
                              <p className="text-xs text-muted-foreground">
                                Sent request • {formatTime(request.createdAt)}
                              </p>
                            </div>
                            <div className={`text-xs px-2 py-1 rounded-full font-medium ${
                              request.status === 'pending' 
                                ? 'bg-yellow-500/20 text-yellow-500' 
                                : request.status === 'accepted' 
                                  ? 'bg-green-500/20 text-green-500' 
                                  : 'bg-red-500/20 text-red-500'
                            }`}>
                              {request.status === 'pending' ? 'Pending' : request.status === 'accepted' ? 'Accepted' : 'Declined'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : activeFilter === "requests" ? (
                  loadingRequests ? (
                    <div className="space-y-2 p-2">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="vv-glass-pill flex items-center gap-3 p-3">
                          <Skeleton className="w-12 h-12 rounded-full" />
                          <div className="flex-1">
                            <Skeleton className="h-4 w-24 mb-2" />
                            <Skeleton className="h-3 w-32" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : !messageRequests || messageRequests.length === 0 ? (
                    <div className="text-center py-12 px-4">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                        <MessageCircle className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-base font-medium text-foreground mb-1">No message requests</h3>
                      <p className="text-sm text-muted-foreground">You're all caught up!</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {messageRequests.map((request) => (
                        <div
                          key={request.id}
                          data-testid={`message-request-${request.id}`}
                          className="vv-glass-pill group p-3 border-yellow-500/30 hover:border-yellow-500/50 hover:shadow-[0_0_16px_rgba(234,179,8,0.15)] transition-all duration-200"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-full overflow-hidden bg-muted flex-shrink-0 ring-2 ring-yellow-500/30">
                              {request.fromProfilePicture ? (
                                <img 
                                  src={request.fromProfilePicture} 
                                  alt={request.fromUsername}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <User className="h-6 w-6 text-gray-400" />
                                </div>
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold text-foreground truncate">
                                {request.fromUsername}
                              </h4>
                              <p className="text-xs text-muted-foreground">
                                Wants to message you • {formatTime(request.createdAt)}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2 mt-3">
                            <Button
                              size="sm"
                              onClick={() => acceptRequestMutation.mutate(request.id)}
                              disabled={acceptRequestMutation.isPending}
                              data-testid="message-request-accept"
                              className="flex-1 bg-green-600 hover:bg-green-700 text-white text-xs"
                            >
                              <Check className="h-3.5 w-3.5 mr-1" /> Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => declineRequestMutation.mutate(request.id)}
                              disabled={declineRequestMutation.isPending}
                              data-testid="message-request-decline"
                              className="flex-1 border-border text-muted-foreground hover:bg-muted text-xs"
                            >
                              <X className="h-3.5 w-3.5 mr-1" /> Decline
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => blockUserMutation.mutate({ requestId: request.id, userId: request.fromUserId })}
                              disabled={blockUserMutation.isPending}
                              title="Block user"
                              className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  loadingConversations ? (
                    <div className="space-y-2 p-2">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="vv-glass-pill flex items-center gap-3 p-3">
                          <Skeleton className="w-12 h-12 rounded-full" />
                          <div className="flex-1">
                            <Skeleton className="h-4 w-24 mb-2" />
                            <Skeleton className="h-3 w-40" />
                          </div>
                          <Skeleton className="h-3 w-12" />
                        </div>
                      ))}
                    </div>
                  ) : conversationsError ? (
                    <div className="flex flex-col items-center justify-center p-8 text-center">
                      <p className="text-muted-foreground mb-4">Something went wrong loading conversations.</p>
                      <Button variant="outline" onClick={() => refetchConversations()}>
                        Try Again
                      </Button>
                    </div>
                  ) : !filteredConversations || filteredConversations.length === 0 ? (
                    <div className="text-center py-12 px-4">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                        <MessageCircle className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <h3 className="text-base font-medium text-foreground mb-1">
                        {searchQuery ? 'No results found' : 'No conversations yet'}
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {searchQuery ? 'Try a different search term' : 'Start chatting with your connections!'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {filteredConversations.map((conversation) => (
                        <button
                          key={conversation.id}
                          onClick={() => handleConversationSelect(conversation)}
                          data-testid={`inbox-convo-row-${conversation.id}`}
                          className={`vv-glass-pill w-full px-3 py-3 flex items-center gap-3 transition-all duration-200 text-left group ${
                            selectedConversation?.id === conversation.id
                              ? 'border-[var(--neon-cyan)]/40 shadow-[0_0_20px_rgba(45,226,230,0.15)]'
                              : conversation.unreadCount > 0
                                ? 'hover:border-[var(--neon-cyan)]/20 hover:shadow-[0_0_12px_rgba(45,226,230,0.08)]'
                                : 'hover:shadow-[0_0_12px_rgba(45,226,230,0.06)]'
                          }`}
                        >
                          <div className="relative">
                            <div className={`w-12 h-12 rounded-full overflow-hidden flex-shrink-0 ${
                              conversation.unreadCount > 0 ? 'ring-2 ring-[var(--neon-cyan)]/50' : 'ring-1 ring-border'
                            }`}>
                              {conversation.isSystemThread ? (
                                <img src={logoImage} alt="VenueVue" className="w-full h-full object-contain bg-black/40 p-1" />
                              ) : conversation.otherProfilePicture ? (
                                <img 
                                  src={conversation.otherProfilePicture} 
                                  alt={conversation.otherUsername}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full bg-muted flex items-center justify-center">
                                  <User className="h-6 w-6 text-muted-foreground" />
                                </div>
                              )}
                            </div>
                            {conversation.isMuted && (
                              <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-muted border border-border flex items-center justify-center">
                                <VolumeX className="h-3 w-3 text-muted-foreground" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-0.5">
                              <h4 className={`text-sm truncate ${
                                conversation.unreadCount > 0 ? 'font-bold text-foreground' : 'font-medium text-foreground/80'
                              }`}>
                                {conversation.otherUsername || `User #${conversation.otherUserId}`}
                                {conversation.isPinned && <Pin className="h-3 w-3 text-amber-400 ml-1 flex-shrink-0" />}
                              </h4>
                              <span className="text-[10px] text-muted-foreground flex-shrink-0 ml-2">
                                {formatTime(conversation.lastMessageAt)}
                              </span>
                            </div>
                            <p className={`text-xs truncate ${
                              conversation.unreadCount > 0 ? 'text-foreground/70' : 'text-muted-foreground'
                            }`}>
                              {conversation.lastMessage}
                            </p>
                          </div>
                          {conversation.unreadCount > 0 && (
                            <span className="vv-neon-bubble flex-shrink-0 text-[10px] font-bold h-5 min-w-5 flex items-center justify-center px-1.5">
                              {conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )
                )}
              </div>
            </ScrollArea>
          </div>

          {/* Right Column - Thread View */}
          <div 
            data-testid="inbox-thread"
            data-testid-surface="inbox-thread-surface"
            className={`flex-1 flex flex-col transition-transform duration-300 ease-out ${
              isMobileThreadView ? 'translate-x-0' : 'translate-x-full md:translate-x-0 absolute md:relative inset-0 md:inset-auto'
            }`}
          >
            {selectedConversation ? (
              <>
                {/* Thread Header */}
                <div className="sticky top-0 z-10 p-4 border-b border-border vv-glass-v3 vv-glass-nav flex items-center justify-between" data-glass="true">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={handleBackToList}
                      className="md:hidden p-2 -ml-2 rounded-lg hover:bg-accent transition-colors"
                    >
                      <ArrowLeft className="h-5 w-5 text-foreground" />
                    </button>
                    <div 
                      className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
                      onClick={() => setLocation(`/u/${selectedConversation.otherUserId}`)}
                    >
                      <div className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-border">
                        {selectedConversation.isSystemThread ? (
                          <img src={logoImage} alt="VenueVue" className="w-full h-full object-contain bg-black/40 p-1" />
                        ) : selectedConversation.otherProfilePicture ? (
                          <img 
                            src={selectedConversation.otherProfilePicture} 
                            alt={selectedConversation.otherUsername}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-muted flex items-center justify-center">
                            <User className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div>
                        <h3 className="font-semibold text-foreground text-sm">
                          {selectedConversation.otherUsername || `User #${selectedConversation.otherUserId}`}
                        </h3>
                        <p className="text-xs text-muted-foreground">Tap to view profile</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleFollowToggle}
                      disabled={followMutation.isPending || unfollowMutation.isPending}
                      className={`text-xs border-border ${
                        followStatus?.isFollowing 
                          ? 'bg-accent text-foreground' 
                          : 'bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] border-[var(--neon-cyan)]/40'
                      }`}
                    >
                      {followStatus?.isFollowing ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5 mr-1" /> Following
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5 mr-1" /> Follow
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-foreground hover:bg-accent"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Messages Area */}
                <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
                  {loadingMessages ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center">
                        <div className="w-8 h-8 border-2 border-[var(--neon-cyan)] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                        <p className="text-sm text-muted-foreground">Loading messages...</p>
                      </div>
                    </div>
                  ) : !threadMessages || threadMessages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center">
                      <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
                        <MessageCircle className="h-10 w-10 text-muted-foreground" />
                      </div>
                      <h3 className="text-lg font-medium text-foreground mb-1">{t('inbox.noMessages')}</h3>
                      <p className="text-sm text-muted-foreground">Send the first message to start the conversation!</p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {groupMessagesByDate(threadMessages).map((group, groupIndex) => (
                        <div key={groupIndex}>
                          <div className="flex items-center justify-center mb-4">
                            <span className="vv-glass-pill px-3 py-1 text-[10px] text-muted-foreground">
                              {group.date}
                            </span>
                          </div>
                          <div className="space-y-3">
                            {group.messages.map((msg) => {
                              const isMe = msg.fromUserId === user?.id;
                              return (
                                <div
                                  key={msg.id}
                                  className={`flex items-end gap-2 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}
                                >
                                  {!isMe && (
                                    <div className="w-7 h-7 rounded-full overflow-hidden flex-shrink-0 ring-1 ring-border">
                                      {selectedConversation?.isSystemThread ? (
                                        <img src={logoImage} alt="VenueVue" className="w-full h-full object-contain bg-black/40 p-0.5" />
                                      ) : otherUser?.profilePictureUrl ? (
                                        <img
                                          src={otherUser.profilePictureUrl}
                                          alt={otherUser.username || "User"}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <div className="w-full h-full bg-muted flex items-center justify-center">
                                          <User className="h-3.5 w-3.5 text-muted-foreground" />
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[75%]`}>
                                    <div
                                      className={`rounded-2xl px-4 py-2.5 ${
                                        isMe
                                          ? 'bg-cyan-500 text-white rounded-br-md'
                                          : 'bg-muted border border-border text-foreground rounded-bl-md'
                                      }`}
                                    >
                                      <p className="text-sm leading-relaxed">{msg.content}</p>
                                    </div>
                                    <span className="text-[10px] text-muted-foreground mt-1 px-1">
                                      {formatMessageTime(msg.createdAt)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>

                {/* Composer Bar */}
                <div 
                  className="p-4 border-t border-border"
                  data-testid="inbox-composer-surface"
                >
                  <div className="flex items-center gap-2 rounded-full border border-border px-2 py-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled
                      className="text-muted-foreground hover:text-foreground hover:bg-accent h-8 w-8"
                      title="Attachments coming soon"
                    >
                      <Paperclip className="h-4 w-4" />
                    </Button>
                    <Input
                      ref={inputRef}
                      data-testid="inbox-send-input"
                      placeholder="Type a message..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      onKeyPress={handleKeyPress}
                      disabled={sendMutation.isPending}
                      className="flex-1 bg-transparent border-0 text-foreground placeholder:text-muted-foreground focus:ring-0 focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 h-8"
                    />
                    <button
                      data-testid="inbox-send-button"
                      onClick={handleSend}
                      disabled={!message.trim() || sendMutation.isPending}
                      className="bg-cyan-500 hover:bg-cyan-600 text-white h-8 w-8 rounded-full flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-all duration-200"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="hidden md:flex flex-1 items-center justify-center">
                <div className="text-center">
                  <div className="w-24 h-24 rounded-full bg-muted flex items-center justify-center mx-auto mb-6">
                    <MessageCircle className="h-12 w-12 text-muted-foreground" />
                  </div>
                  <h3 className="text-xl font-semibold text-foreground mb-2">Your Messages</h3>
                  <p className="text-muted-foreground max-w-xs mx-auto">
                    Select a conversation from the list to start messaging
                  </p>
                </div>
              </div>
            )}
          </div>
          </div>
        </div>
      <TooltipCoachmarks tabKey="messages" />
      </div>
  );
}
