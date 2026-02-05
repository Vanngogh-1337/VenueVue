import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getVenueMessages, sendVenueMessage, toggleMessageReaction } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, MessageCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { Message, MessageReactions } from "@shared/schema";

interface EnrichedMessage extends Message {
  senderUsername?: string;
  senderProfilePictureUrl?: string | null;
}

const REACTION_EMOJIS = ['❤️', '🔥', '😂', '👍', '😮'] as const;

interface VenueChatProps {
  venueId: number;
  isCheckedInHere: boolean;
}

export default function VenueChat({ venueId, isCheckedInHere }: VenueChatProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [message, setMessage] = useState("");
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading } = useQuery<EnrichedMessage[]>({
    queryKey: ['/api/venue', venueId, 'messages'],
    queryFn: () => getVenueMessages(venueId),
    enabled: isCheckedInHere,
    refetchInterval: 5000,
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) => sendVenueMessage(venueId, content),
    onSuccess: () => {
      setMessage("");
      queryClient.invalidateQueries({ queryKey: ['/api/venue', venueId, 'messages'] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    },
  });

  const reactionMutation = useMutation({
    mutationFn: ({ messageId, emoji }: { messageId: number; emoji: string }) => 
      toggleMessageReaction(venueId, messageId, emoji),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venue', venueId, 'messages'] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add reaction",
        variant: "destructive",
      });
    },
  });

  const parseReactions = (reactionsStr: string | null): MessageReactions => {
    if (!reactionsStr) return {};
    try {
      return JSON.parse(reactionsStr);
    } catch {
      return {};
    }
  };

  const handleReaction = (messageId: number, emoji: string) => {
    reactionMutation.mutate({ messageId, emoji });
  };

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

  const formatTime = (dateStr: string | Date | null | undefined) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  if (!isCheckedInHere) {
    return null;
  }

  return (
    <div className="vv-glass-pill mt-6">
      <div className="vv-glass-pill pb-3 flex items-center">
        <MessageCircle className="h-5 w-5 mr-2" />
        <span className="text-lg font-semibold">Venue Chat</span>
      </div>
      <div className="px-4 py-4">
        <ScrollArea className="h-64 pr-4" ref={scrollAreaRef}>
          {isLoading ? (
            <div className="flex items-center justify-center h-full text-gray-500">
              Loading messages...
            </div>
          ) : !messages || messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <MessageCircle className="h-8 w-8 mb-2 opacity-30" />
              <p>No messages yet</p>
              <p className="text-sm">Start the conversation!</p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg) => {
                const reactions = parseReactions(msg.reactions || null);
                const hasReactions = Object.keys(reactions).length > 0;
                
                return (
                  <div key={msg.id} className="group flex items-start gap-3">
                    {msg.senderProfilePictureUrl ? (
                      <button 
                        onClick={() => setLocation(`/u/${msg.senderId}`)}
                        className="focus:outline-none focus:ring-2 focus:ring-cyan-400 rounded-full"
                      >
                        <img 
                          src={msg.senderProfilePictureUrl} 
                          alt="" 
                          className="w-10 h-10 rounded-full object-cover flex-shrink-0 mt-0.5 cursor-pointer hover:ring-2 hover:ring-cyan-400 transition-all"
                        />
                      </button>
                    ) : (
                      <button 
                        onClick={() => setLocation(`/u/${msg.senderId}`)}
                        className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5 cursor-pointer hover:ring-2 hover:ring-cyan-400 transition-all focus:outline-none focus:ring-2 focus:ring-cyan-400"
                      >
                        <span className="text-sm font-bold text-primary">
                          {(msg.senderUsername || 'U').charAt(0).toUpperCase()}
                        </span>
                      </button>
                    )}
                    <div className="flex flex-col flex-1 min-w-0">
                      <div className="flex items-baseline space-x-2">
                        <button 
                          onClick={() => setLocation(`/u/${msg.senderId}`)}
                          className="font-semibold text-base text-primary truncate hover:text-cyan-400 cursor-pointer transition-colors focus:outline-none"
                        >
                          {msg.senderUsername || `User #${msg.senderId}`}
                        </button>
                        <span className="text-xs text-gray-400 flex-shrink-0">
                          {formatTime(msg.createdAt)}
                        </span>
                      </div>
                      <p className="text-base text-gray-700 dark:text-gray-300 mt-1">{msg.content}</p>
                      
                      {/* Reactions display and buttons */}
                      <div className="flex items-center gap-1 mt-1">
                        {/* Existing reactions */}
                        {hasReactions && (
                          <div className="flex gap-1 mr-1">
                            {Object.entries(reactions).map(([emoji, users]) => (
                              <button
                                key={emoji}
                                onClick={() => handleReaction(msg.id, emoji)}
                                className={`vv-neon-bubble px-1.5 py-0.5 text-xs flex items-center gap-1 transition-colors ${
                                  user?.id && users.includes(user.id)
                                    ? 'border-cyan-400 dark:border-cyan-400'
                                    : ''
                                }`}
                                title={`${users.length} ${users.length === 1 ? 'reaction' : 'reactions'}`}
                              >
                                <span>{emoji}</span>
                                <span className="font-medium text-white dark:text-white">{users.length}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        
                        {/* Add reaction buttons (show on hover) */}
                        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          {REACTION_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              onClick={() => handleReaction(msg.id, emoji)}
                              className="vv-neon-bubble p-1 text-sm transition-colors"
                              disabled={reactionMutation.isPending}
                              title={`React with ${emoji}`}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>

        <div className="vv-glass-pill flex items-center space-x-2 mt-4">
          <Input
            placeholder="Type a message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={sendMutation.isPending}
            className="bg-transparent border-0 text-white placeholder-gray-400"
          />
          <Button
            onClick={handleSend}
            disabled={!message.trim() || sendMutation.isPending}
            size="icon"
            className="bg-cyan-500 hover:bg-cyan-600 text-white"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
