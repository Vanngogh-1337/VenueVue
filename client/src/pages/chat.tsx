import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getDirectMessages, sendDirectMessage, markMessagesAsRead, blockUser, getUserById } from "@/lib/api";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowLeft, Send, MessageCircle, Smile, Ban, VolumeX, Gift } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import EmojiPicker, { EmojiClickData } from "emoji-picker-react";
import { format, isToday, isYesterday } from "date-fns";
import type { DirectMessage, User } from "@shared/schema";
import { SAFE_REACTION_EMOJIS } from "@shared/schema";
import { tryAwardDMBadge } from '@/badges/badgeService';
import { featureFlags } from '@/lib/featureFlags';
import { ReactionPicker } from '@/ui/chat/ReactionPicker';
import { ReactionRow } from '@/ui/chat/ReactionRow';
import { useTranslation } from 'react-i18next';
import logoImage from "@assets/Gemini_Generated_Image_1umytx1umytx1umy-removebg-preview_(1)_1769879349191.png";
import { GiftSendModal } from '@/components/GiftSendModal';

const VENUEVUE_SYSTEM_USER_ID = 20;

interface AggregatedReaction {
  messageId: number;
  emoji: string;
  count: number;
  userIds: number[];
}

const REACTION_RATE_LIMIT = { maxPerMsg: 2, windowMs: 5000, maxPerThread: 20, threadWindowMs: 60000 };

export default function Chat() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [match, params] = useRoute("/chat/:userId");
  const [_, setLocation] = useLocation();

  const returnTo = useMemo(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const rt = params.get('returnTo');
      if (rt && rt.startsWith('/')) return rt;
    }
    return '/inbox';
  }, []);
  const [message, setMessage] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [activePickerMsgId, setActivePickerMsgId] = useState<number | null>(null);
  const [longPressTimer, setLongPressTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [optimisticReactions, setOptimisticReactions] = useState<Map<string, boolean>>(new Map());
  const [reactionLog, setReactionLog] = useState<{ msgId: number; ts: number }[]>([]);
  const [promptCooldown, setPromptCooldown] = useState(0);
  const [hasShownFirstReactPrompt, setHasShownFirstReactPrompt] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const userId = params?.userId ? parseInt(params.userId) : 0;
  const reactionsEnabled = featureFlags.chatReactionsV1;

  const { data: otherUser } = useQuery<User>({
    queryKey: ['/api/user', userId],
    queryFn: () => getUserById(userId),
    enabled: !!userId,
  });

  const { data: messages, isLoading, isError: messagesError, refetch: refetchMessages } = useQuery<DirectMessage[]>({
    queryKey: ['/api/dm', userId],
    queryFn: () => getDirectMessages(userId),
    enabled: !!userId,
    refetchInterval: 3000,
  });

  const messageIds = useMemo(() => messages?.map(m => m.id) || [], [messages]);

  const { data: reactionsData } = useQuery<{ success: boolean; reactions: AggregatedReaction[] }>({
    queryKey: ['/api/dm/reactions', userId, messageIds.join(',')],
    queryFn: async () => {
      if (messageIds.length === 0) return { success: true, reactions: [] };
      const res = await fetch('/api/dm/reactions/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ messageIds }),
      });
      return res.json();
    },
    enabled: !!userId && reactionsEnabled && messageIds.length > 0,
    refetchInterval: 5000,
  });

  const reactionsByMessage = useMemo(() => {
    const map = new Map<number, AggregatedReaction[]>();
    if (!reactionsData?.reactions) return map;
    for (const r of reactionsData.reactions) {
      if (!map.has(r.messageId)) map.set(r.messageId, []);
      map.get(r.messageId)!.push(r);
    }
    return map;
  }, [reactionsData]);

  useEffect(() => {
    if (userId && user?.id) {
      markMessagesAsRead(userId).catch(() => {});
      queryClient.invalidateQueries({ queryKey: ['/api/dm/unread-count'] });
    }
  }, [userId, user?.id, messages]);

  const sendMutation = useMutation({
    mutationFn: (content: string) => sendDirectMessage(userId, content),
    onSuccess: (data: { messageRequest?: boolean; message?: string }) => {
      setMessage("");
      tryAwardDMBadge();
      if (data.messageRequest) {
        toast({
          title: "Message request sent",
          description: "The user will need to accept your request before you can chat.",
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ['/api/dm', userId] });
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

  const blockMutation = useMutation({
    mutationFn: () => blockUser(userId),
    onSuccess: () => {
      toast({ title: "User Blocked", description: "You have blocked this user" });
      setLocation(returnTo);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to block user", variant: "destructive" });
    },
  });

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const checkRateLimit = useCallback((messageId: number): boolean => {
    const now = Date.now();
    
    // Check per-message rate limit: max 2 reactions per message within 5 seconds
    const recentForMsg = reactionLog.filter(
      entry => entry.msgId === messageId && now - entry.ts < REACTION_RATE_LIMIT.windowMs
    );
    if (recentForMsg.length >= REACTION_RATE_LIMIT.maxPerMsg) {
      toast({ title: "Slow down", description: "You're reacting too fast on this message." });
      return false;
    }
    
    // Check per-thread rate limit: max 20 reactions per thread within 60 seconds
    const recentInThread = reactionLog.filter(t => now - t.ts < REACTION_RATE_LIMIT.threadWindowMs);
    if (recentInThread.length >= REACTION_RATE_LIMIT.maxPerThread) {
      toast({ title: "Slow down", description: "Keep it friendly." });
      return false;
    }
    
    return true;
  }, [reactionLog, toast]);

  const toggleReaction = useCallback(async (messageId: number, emoji: string) => {
    if (!user?.id || !checkRateLimit(messageId)) return;

    const key = `${messageId}-${emoji}`;
    setOptimisticReactions(prev => {
      const next = new Map(prev);
      next.set(key, !prev.get(key));
      return next;
    });
    setReactionLog(prev => [...prev, { msgId: messageId, ts: Date.now() }]);

    if (!hasShownFirstReactPrompt && promptCooldown === 0) {
      setHasShownFirstReactPrompt(true);
      setPromptCooldown(Date.now());
      toast({ title: "Nice", description: "Reactions help keep the convo flowing" });
    }

    try {
      await apiRequest('POST', '/api/dm/reactions/toggle', { messageId, emoji });
      queryClient.invalidateQueries({ queryKey: ['/api/dm/reactions', userId] });
    } catch {
      setOptimisticReactions(prev => {
        const next = new Map(prev);
        next.delete(key);
        return next;
      });
      toast({ title: "Error", description: "Failed to react. Try again.", variant: "destructive" });
    }
    setActivePickerMsgId(null);
  }, [user?.id, checkRateLimit, hasShownFirstReactPrompt, promptCooldown, toast, userId]);

  const handleSend = () => {
    const trimmed = message.trim();
    if (!trimmed) return;
    sendMutation.mutate(trimmed);
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleEmojiClick = (emojiData: EmojiClickData) => {
    const input = inputRef.current;
    if (input) {
      const start = input.selectionStart || 0;
      const end = input.selectionEnd || 0;
      const newValue = message.slice(0, start) + emojiData.emoji + message.slice(end);
      setMessage(newValue);
      setTimeout(() => {
        input.focus();
        input.setSelectionRange(start + emojiData.emoji.length, start + emojiData.emoji.length);
      }, 0);
    } else {
      setMessage(prev => prev + emojiData.emoji);
    }
    setShowEmojiPicker(false);
  };

  const formatMessageTime = (dateStr: string | Date | null | undefined) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    if (isToday(date)) return format(date, "h:mm a");
    if (isYesterday(date)) return `Yesterday ${format(date, "h:mm a")}`;
    return format(date, "MMM d, h:mm a");
  };

  const handleBlock = () => {
    if (confirm("Are you sure you want to block this user? You will no longer be able to message each other.")) {
      blockMutation.mutate();
    }
  };

  const handleMute = () => {
    setIsMuted(!isMuted);
    toast({
      title: isMuted ? "Unmuted" : "Muted",
      description: isMuted ? "You will receive notifications from this user" : "You will not receive notifications from this user",
    });
  };

  const startLongPress = (msgId: number) => {
    if (!reactionsEnabled) return;
    const timer = setTimeout(() => {
      setActivePickerMsgId(msgId);
    }, 500);
    setLongPressTimer(timer);
  };

  const cancelLongPress = () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      setLongPressTimer(null);
    }
  };

  const getReactionsForMessage = (msgId: number) => {
    const serverReactions = reactionsByMessage.get(msgId) || [];
    return SAFE_REACTION_EMOJIS.map(emoji => {
      const server = serverReactions.find(r => r.emoji === emoji);
      const optKey = `${msgId}-${emoji}`;
      const hasOptimistic = optimisticReactions.has(optKey);
      const serverIReacted = server?.userIds.includes(user?.id || 0) || false;
      const iReacted = hasOptimistic ? optimisticReactions.get(optKey)! : serverIReacted;
      const baseCount = server?.count || 0;
      let count = baseCount;
      if (hasOptimistic) {
        if (optimisticReactions.get(optKey) && !serverIReacted) count = baseCount + 1;
        else if (!optimisticReactions.get(optKey) && serverIReacted) count = Math.max(0, baseCount - 1);
      }
      return { emoji, count, iReacted };
    }).filter(r => r.count > 0 || r.iReacted);
  };

  if (!match) {
    setLocation(returnTo);
    return null;
  }

  return (
    <div className="animate-fade-in h-[calc(100vh-180px)] md:h-[calc(100vh-200px)]">
      <div
        className="vv-glass vv-glass-v3 vv-glass-card h-full overflow-hidden flex flex-col"
        data-glass="true"
      >
        <div
          className="sticky top-0 z-10 p-4 border-b border-border vv-glass-v3 vv-glass-nav flex items-center justify-between"
          data-glass="true"
        >
          <div className="flex items-center space-x-3">
            <Button variant="ghost" size="icon" onClick={() => setLocation(returnTo)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex items-center text-lg font-semibold text-foreground">
              <MessageCircle className="h-5 w-5 mr-2 text-cyan-400" />
              Chat with {otherUser?.username || `User #${userId}`}
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleMute}
              className="vv-btn-outline text-xs px-3 py-1.5 text-muted-foreground hover:text-foreground"
            >
              <VolumeX className="h-4 w-4 mr-1" />
              {isMuted ? "Unmute" : "Mute"}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleBlock}
              disabled={blockMutation.isPending}
              className="text-xs"
            >
              <Ban className="h-4 w-4 mr-1" />
              Block
            </Button>
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                    <div className="animate-pulse rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-md max-w-[70%]">
                      <div className="h-3 rounded bg-white/10 mb-2 w-32" />
                      <div className="h-3 rounded bg-white/10 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            ) : messagesError ? (
              <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                <p className="text-muted-foreground mb-4">Something went wrong loading messages.</p>
                <Button variant="outline" onClick={() => refetchMessages()}>Try Again</Button>
              </div>
            ) : !messages || messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <MessageCircle className="h-12 w-12 mb-3 opacity-30" />
                <p className="text-lg">{t('inbox.noMessages')}</p>
                <p className="text-sm">Send the first message!</p>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg) => {
                  const isMe = msg.fromUserId === user?.id;
                  const senderAvatar = isMe ? user?.profilePictureUrl : otherUser?.profilePictureUrl;
                  const senderName = isMe ? user?.username : otherUser?.username;
                  const msgReactions = reactionsEnabled ? getReactionsForMessage(msg.id) : [];
                  return (
                    <div
                      key={msg.id}
                      data-testid={`msg-bubble-${msg.id}`}
                      className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}
                    >
                      <div className="flex-shrink-0 w-8 h-8 rounded-full overflow-hidden ring-2 ring-cyan-400/30">
                        {!isMe && userId === VENUEVUE_SYSTEM_USER_ID ? (
                          <img src={logoImage} alt="VenueVue" className="w-full h-full object-contain bg-black/40 p-0.5" />
                        ) : senderAvatar ? (
                          <img src={senderAvatar} alt={senderName || "User"} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-medium bg-muted text-muted-foreground">
                            {senderName?.charAt(0).toUpperCase() || "?"}
                          </div>
                        )}
                      </div>
                      <div className={`flex flex-col ${isMe ? "items-end" : "items-start"} relative max-w-[75%]`}>
                        <div
                          className={`px-4 py-2.5 select-none break-words whitespace-pre-wrap max-w-full ${
                            isMe
                              ? "rounded-2xl rounded-br-md vv-glass-v3 bg-[hsla(187,40%,15%,0.6)] text-white border border-cyan-400/15 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                              : "rounded-2xl rounded-bl-md vv-glass-v3 bg-[hsla(225,20%,10%,0.54)] border border-[hsla(187,92%,49%,0.15)] text-foreground backdrop-blur-sm"
                          }`}
                          style={{ overflowWrap: 'anywhere', wordBreak: 'break-word' }}
                          data-bubble={isMe ? "own" : "other"}
                          onMouseDown={() => startLongPress(msg.id)}
                          onMouseUp={cancelLongPress}
                          onMouseLeave={cancelLongPress}
                          onTouchStart={() => startLongPress(msg.id)}
                          onTouchEnd={cancelLongPress}
                          onContextMenu={(e) => {
                            if (reactionsEnabled) {
                              e.preventDefault();
                              setActivePickerMsgId(msg.id);
                            }
                          }}
                        >
                          <p className="text-sm break-words" style={{ overflowWrap: 'anywhere' }}>{msg.content}</p>
                        </div>
                        {reactionsEnabled && activePickerMsgId === msg.id && (
                          <ReactionPicker
                            onSelect={(emoji) => toggleReaction(msg.id, emoji)}
                            onClose={() => setActivePickerMsgId(null)}
                            position="above"
                            align={isMe ? 'right' : 'left'}
                          />
                        )}
                        {reactionsEnabled && msgReactions.length > 0 && (
                          <ReactionRow
                            reactions={msgReactions}
                            onToggle={(emoji) => toggleReaction(msg.id, emoji)}
                            align={isMe ? 'right' : 'left'}
                            messageId={msg.id}
                          />
                        )}
                        <span className="text-xs text-muted-foreground mt-1">
                          {formatMessageTime(msg.createdAt)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>
        </div>

        <div className="p-4 border-t border-border vv-glass-v3 vv-glass-nav" data-glass="true">
          <div className="flex items-center gap-2 rounded-full bg-[hsla(225,20%,12%,0.5)] border border-[hsla(187,92%,49%,0.15)] px-2 py-1.5">
            <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm" type="button" className="h-8 w-8 p-0">
                  <Smile className="h-5 w-5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <EmojiPicker onEmojiClick={handleEmojiClick} />
              </PopoverContent>
            </Popover>
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className="h-8 w-8 p-0"
              onClick={() => setShowGiftModal(true)}
              data-testid="chat-send-gift-btn"
            >
              <Gift className="h-5 w-5 text-pink-400" />
            </Button>
            <Input
              ref={inputRef}
              placeholder={t('chat.typeMessage')}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={sendMutation.isPending}
              className="flex-1 bg-transparent border-0 focus:ring-0 placeholder:text-muted-foreground"
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim() || sendMutation.isPending}
              size="sm"
              className="bg-cyan-500 hover:bg-cyan-600 text-white h-8 w-8 p-0 rounded-full shadow-[0_0_12px_rgba(45,226,230,0.3)]"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <ErrorBoundary>
          <GiftSendModal
            open={showGiftModal}
            onClose={() => setShowGiftModal(false)}
            receiverId={userId}
            receiverName={otherUser?.displayName || otherUser?.username || 'User'}
            conversationId={String(userId)}
          />
        </ErrorBoundary>
      </div>
    </div>
  );
}
