import { useState, useRef, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getDirectMessages, sendDirectMessage, markMessagesAsRead, blockUser, getUserById } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowLeft, Send, MessageCircle, Smile, Ban, VolumeX } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import EmojiPicker, { EmojiClickData } from "emoji-picker-react";
import { format, isToday, isYesterday, formatDistanceToNow } from "date-fns";
import type { DirectMessage, User } from "@shared/schema";

export default function Chat() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [match, params] = useRoute("/chat/:userId");
  const [_, setLocation] = useLocation();
  const [message, setMessage] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const userId = params?.userId ? parseInt(params.userId) : 0;

  const { data: otherUser } = useQuery<User>({
    queryKey: ['/api/user', userId],
    queryFn: () => getUserById(userId),
    enabled: !!userId,
  });

  const { data: messages, isLoading } = useQuery<DirectMessage[]>({
    queryKey: ['/api/dm', userId],
    queryFn: () => getDirectMessages(userId),
    enabled: !!userId,
    refetchInterval: 3000,
  });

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
      toast({
        title: "User Blocked",
        description: "You have blocked this user",
      });
      setLocation("/matches");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to block user",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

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
    
    if (isToday(date)) {
      return format(date, "h:mm a");
    } else if (isYesterday(date)) {
      return `Yesterday ${format(date, "h:mm a")}`;
    } else {
      return format(date, "MMM d, h:mm a");
    }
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

  if (!match) {
    setLocation("/matches");
    return null;
  }

  return (
    <div className="animate-fade-in h-[calc(100vh-180px)] md:h-[calc(100vh-200px)]">
      <div className="vv-trim-frame vv-trim-frame--cyan h-full">
        <div
          className="vv-glass-v3 vv-glass-card h-full overflow-hidden flex flex-col"
          data-glass="true"
          style={{
            background: 'hsla(225, 20%, 10%, 0.54)',
            backdropFilter: 'blur(18px) saturate(1.4)',
            WebkitBackdropFilter: 'blur(18px) saturate(1.4)',
          }}
        >
          {/* Header */}
          <div
            className="sticky top-0 z-10 p-4 border-b vv-glass-v3 vv-glass-nav flex items-center justify-between"
            data-glass="true"
            style={{ borderColor: 'hsla(187, 92%, 49%, 0.15)' }}
          >
            <div className="flex items-center space-x-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLocation("/matches")}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <div className="flex items-center text-lg font-semibold">
                <MessageCircle className="h-5 w-5 mr-2" />
                Chat with {otherUser?.username || `User #${userId}`}
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMute}
                className="vv-neon-bubble text-xs px-3 py-1.5 text-muted-foreground hover:text-foreground"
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

          {/* Messages Container */}
          <div className="flex-1 flex flex-col">
            <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
              {isLoading ? (
                <div className="flex items-center justify-center h-full text-gray-500">
                  Loading messages...
                </div>
              ) : !messages || messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-gray-500">
                  <MessageCircle className="h-12 w-12 mb-3 opacity-30" />
                  <p className="text-lg">No messages yet</p>
                  <p className="text-sm">Send the first message!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg) => {
                    const isMe = msg.fromUserId === user?.id;
                    const senderAvatar = isMe ? user?.profilePictureUrl : otherUser?.profilePictureUrl;
                    const senderName = isMe ? user?.username : otherUser?.username;
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 ${isMe ? "flex-row-reverse" : "flex-row"}`}
                      >
                        <div className="flex-shrink-0 w-8 h-8 rounded-full overflow-hidden ring-2 ring-[var(--neon-cyan)]/30">
                          {senderAvatar ? (
                            <img
                              src={senderAvatar}
                              alt={senderName || "User"}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-xs font-medium bg-gray-700 text-gray-200">
                              {senderName?.charAt(0).toUpperCase() || "?"}
                            </div>
                          )}
                        </div>
                        <div className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                          <div
                            className={`max-w-[75%] px-4 py-2.5 ${
                              isMe
                                ? "rounded-2xl rounded-br-md bg-gradient-to-r from-[var(--neon-cyan)] to-[var(--neon-purple)] text-white"
                                : "rounded-2xl rounded-bl-md vv-glass-pill"
                            }`}
                            style={
                              !isMe
                                ? {
                                    background: 'hsla(225, 20%, 10%, 0.54)',
                                    backdropFilter: 'blur(18px) saturate(1.4)',
                                    WebkitBackdropFilter: 'blur(18px) saturate(1.4)',
                                  }
                                : undefined
                            }
                          >
                            <p className="text-sm">{msg.content}</p>
                          </div>
                          <span className="text-xs text-gray-400 mt-1">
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

          {/* Composer Footer */}
          <div
            className="p-4 border-t"
            style={{
              borderColor: 'hsla(187, 92%, 49%, 0.15)',
              background: 'hsla(225, 20%, 10%, 0.54)',
              backdropFilter: 'blur(18px) saturate(1.4)',
              WebkitBackdropFilter: 'blur(18px) saturate(1.4)',
            }}
          >
            <div
              className="flex items-center gap-2 vv-glass-pill"
              style={{
                background: 'hsla(225, 20%, 12%, 0.6)',
                border: '1px solid hsla(187, 92%, 49%, 0.2)',
                padding: '6px 8px',
              }}
            >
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
              <Input
                ref={inputRef}
                placeholder="Type a message..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyPress={handleKeyPress}
                disabled={sendMutation.isPending}
                className="flex-1 bg-transparent border-0 focus:ring-0 placeholder:text-gray-500"
              />
              <Button
                onClick={handleSend}
                disabled={!message.trim() || sendMutation.isPending}
                size="sm"
                className="vv-neon-bubble bg-gradient-to-r from-[var(--neon-cyan)] to-[var(--neon-purple)] text-white h-8 w-8 p-0"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
