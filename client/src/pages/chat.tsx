import { useState, useRef, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getDirectMessages, sendDirectMessage, markMessagesAsRead, blockUser, getUserById } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLocation("/matches")}
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <CardTitle className="flex items-center">
                <MessageCircle className="h-5 w-5 mr-2" />
                Chat with {otherUser?.username || `User #${userId}`}
              </CardTitle>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleMute}
                className={isMuted ? "bg-yellow-100 dark:bg-yellow-900" : ""}
              >
                <VolumeX className="h-4 w-4 mr-1" />
                {isMuted ? "Unmute" : "Mute"}
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleBlock}
                disabled={blockMutation.isPending}
              >
                <Ban className="h-4 w-4 mr-1" />
                Block
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-96 pr-4" ref={scrollAreaRef}>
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
                      <div className="flex-shrink-0 w-8 h-8 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700">
                        {senderAvatar ? (
                          <img
                            src={senderAvatar}
                            alt={senderName || "User"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs font-medium text-gray-500 dark:text-gray-400">
                            {senderName?.charAt(0).toUpperCase() || "?"}
                          </div>
                        )}
                      </div>
                      <div className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                        <div
                          className={`max-w-[75%] rounded-lg px-4 py-2 ${
                            isMe
                              ? "bg-primary text-primary-foreground"
                              : "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100"
                          }`}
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

          <div className="flex items-center space-x-2 mt-4">
            <Popover open={showEmojiPicker} onOpenChange={setShowEmojiPicker}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" type="button">
                  <Smile className="h-5 w-5 text-gray-500" />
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
              className="flex-1"
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim() || sendMutation.isPending}
              size="icon"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
