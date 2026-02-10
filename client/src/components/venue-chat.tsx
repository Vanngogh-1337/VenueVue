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
    <div className="vv-trim-frame vv-trim-frame--cyan mt-6">
      <div
        className="vv-glass-v3 vv-glass-card overflow-hidden flex flex-col"
        data-glass="true"
        style={{
          background: 'hsla(225, 20%, 10%, 0.54)',
          backdropFilter: 'blur(18px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(18px) saturate(1.4)',
          border: '1px solid hsla(187, 92%, 49%, 0.15)',
        }}
      >
        <div
          className="px-4 py-3 flex items-center gap-2 border-b"
          style={{ borderColor: 'hsla(187, 92%, 49%, 0.15)' }}
        >
          <MessageCircle className="h-5 w-5" style={{ color: 'var(--neon-cyan)' }} />
          <span className="text-lg font-semibold text-white">Venue Chat</span>
        </div>

        <div className="px-4 py-4 flex flex-col flex-1">
          <ScrollArea className="h-64 pr-4" ref={scrollAreaRef}>
            {isLoading ? (
              <div className="flex items-center justify-center h-full" style={{ color: 'var(--vv-text-dim, #888)' }}>
                Loading messages...
              </div>
            ) : !messages || messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full" style={{ color: 'var(--vv-text-dim, #888)' }}>
                <MessageCircle className="h-8 w-8 mb-2 opacity-30" />
                <p>No messages yet</p>
                <p className="text-sm">Start the conversation!</p>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg) => {
                  const reactions = parseReactions(msg.reactions || null);
                  const hasReactions = Object.keys(reactions).length > 0;
                  const isOwnMessage = user?.id === msg.senderId;
                  
                  return (
                    <div key={msg.id} className="group flex items-start gap-3">
                      {msg.senderProfilePictureUrl ? (
                        <button 
                          onClick={() => setLocation(`/u/${msg.senderId}`)}
                          className="focus:outline-none rounded-full"
                        >
                          <img 
                            src={msg.senderProfilePictureUrl} 
                            alt="" 
                            className="w-10 h-10 rounded-full object-cover flex-shrink-0 mt-0.5 cursor-pointer ring-2 transition-all"
                            style={{ ringColor: isOwnMessage ? 'var(--neon-cyan)' : 'hsla(187, 92%, 49%, 0.3)' }}
                          />
                        </button>
                      ) : (
                        <button 
                          onClick={() => setLocation(`/u/${msg.senderId}`)}
                          className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 cursor-pointer ring-2 transition-all"
                          style={{
                            background: 'hsla(225, 20%, 15%, 0.6)',
                            ringColor: isOwnMessage ? 'var(--neon-cyan)' : 'hsla(187, 92%, 49%, 0.3)',
                          }}
                        >
                          <span className="text-sm font-bold" style={{ color: 'var(--neon-cyan)' }}>
                            {(msg.senderUsername || 'U').charAt(0).toUpperCase()}
                          </span>
                        </button>
                      )}
                      <div className="flex flex-col flex-1 min-w-0">
                        <div className="flex items-baseline space-x-2">
                          <button 
                            onClick={() => setLocation(`/u/${msg.senderId}`)}
                            className="font-semibold text-base truncate cursor-pointer transition-colors focus:outline-none hover:opacity-80"
                            style={{ color: isOwnMessage ? 'var(--neon-cyan)' : 'var(--vv-text, #e0e0e0)' }}
                          >
                            {msg.senderUsername || `User #${msg.senderId}`}
                          </button>
                          <span className="text-xs flex-shrink-0" style={{ color: 'var(--vv-text-dim, #888)' }}>
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>
                        <div
                          className="mt-1 rounded-2xl px-3 py-2 inline-block max-w-[85%]"
                          style={isOwnMessage ? {
                            background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-purple))',
                            color: '#fff',
                          } : {
                            background: 'hsla(225, 20%, 14%, 0.6)',
                            border: '1px solid hsla(187, 92%, 49%, 0.1)',
                            color: 'var(--vv-text, #e0e0e0)',
                          }}
                        >
                          <p className="text-base">{msg.content}</p>
                        </div>
                        
                        <div className="flex items-center gap-1 mt-1">
                          {hasReactions && (
                            <div className="flex gap-1 mr-1">
                              {Object.entries(reactions).map(([emoji, users]) => (
                                <button
                                  key={emoji}
                                  onClick={() => handleReaction(msg.id, emoji)}
                                  className="vv-neon-bubble px-1.5 py-0.5 text-xs flex items-center gap-1 transition-colors"
                                  style={{
                                    background: user?.id && users.includes(user.id)
                                      ? 'hsla(187, 92%, 49%, 0.2)'
                                      : 'hsla(225, 20%, 14%, 0.5)',
                                    border: user?.id && users.includes(user.id)
                                      ? '1px solid var(--neon-cyan)'
                                      : '1px solid hsla(187, 92%, 49%, 0.15)',
                                  }}
                                  title={`${users.length} ${users.length === 1 ? 'reaction' : 'reactions'}`}
                                >
                                  <span>{emoji}</span>
                                  <span className="font-medium text-white">{users.length}</span>
                                </button>
                              ))}
                            </div>
                          )}
                          
                          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            {REACTION_EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                onClick={() => handleReaction(msg.id, emoji)}
                                className="p-1 text-sm rounded-full transition-all hover:scale-110"
                                style={{
                                  background: 'hsla(225, 20%, 14%, 0.4)',
                                }}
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

          <div
            className="flex items-center gap-2 mt-4 rounded-2xl px-3 py-2"
            style={{
              background: 'hsla(225, 20%, 12%, 0.6)',
              border: '1px solid hsla(187, 92%, 49%, 0.2)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <Input
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={sendMutation.isPending}
              className="bg-transparent border-0 text-white placeholder-gray-400 focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim() || sendMutation.isPending}
              size="icon"
              className="vv-neon-bubble rounded-full flex-shrink-0"
              style={{
                background: 'linear-gradient(135deg, var(--neon-cyan), var(--neon-purple))',
                border: '1px solid hsla(187, 92%, 49%, 0.4)',
              }}
            >
              <Send className="h-4 w-4 text-white" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
