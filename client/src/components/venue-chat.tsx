import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getVenueMessages, sendVenueMessage, toggleMessageReaction, getPublicProfile, kickUserFromVenue } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, MessageCircle, X, UserMinus, MapPin, Briefcase, Globe, Award } from "lucide-react";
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

interface UserPopupData {
  id: number;
  username: string;
  displayName: string | null;
  profilePictureUrl: string | null;
  bio: string | null;
  interests: string[];
  occupation: string | null;
  company: string | null;
  city: string | null;
  age: number | null;
  photoGallery: string[] | null;
}

export default function VenueChat({ venueId, isCheckedInHere }: VenueChatProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [message, setMessage] = useState("");
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const { data: venueRolesData } = useQuery<{ roles: Array<{ venueId: number; role: string }> }>({
    queryKey: ['/api/user/venue-roles'],
    queryFn: async () => {
      const res = await fetch('/api/user/venue-roles', { credentials: 'include' });
      if (!res.ok) return { roles: [] };
      return res.json();
    },
    enabled: isCheckedInHere,
  });

  const isVenueStaff = user?.isAdmin || 
    venueRolesData?.roles?.some(r => r.venueId === venueId && ['owner', 'manager', 'staff'].includes(r.role));

  const { data: messages, isLoading } = useQuery<EnrichedMessage[]>({
    queryKey: ['/api/venue', venueId, 'messages'],
    queryFn: () => getVenueMessages(venueId),
    enabled: isCheckedInHere,
    refetchInterval: 5000,
  });

  const { data: popupProfile, isLoading: profileLoading, isError: profileError } = useQuery({
    queryKey: ['/api/users', selectedUserId, 'public-profile'],
    queryFn: () => getPublicProfile(selectedUserId!),
    enabled: !!selectedUserId && selectedUserId !== user?.id,
    retry: false,
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) => sendVenueMessage(venueId, content),
    onSuccess: () => {
      setMessage("");
      queryClient.invalidateQueries({ queryKey: ['/api/venue', venueId, 'messages'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send message", variant: "destructive" });
    },
  });

  const reactionMutation = useMutation({
    mutationFn: ({ messageId, emoji }: { messageId: number; emoji: string }) => 
      toggleMessageReaction(venueId, messageId, emoji),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venue', venueId, 'messages'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add reaction", variant: "destructive" });
    },
  });

  const kickMutation = useMutation({
    mutationFn: (userId: number) => kickUserFromVenue(venueId, userId),
    onSuccess: () => {
      toast({ title: "User Removed", description: "User has been kicked from the venue" });
      setSelectedUserId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/venue', venueId] });
    },
    onError: (err: any) => {
      const msg = err?.message?.includes('not checked in') 
        ? 'User is not currently checked in here' 
        : 'Failed to remove user';
      toast({ title: "Error", description: msg, variant: "destructive" });
    },
  });

  const parseReactions = (reactionsStr: string | null): MessageReactions => {
    if (!reactionsStr) return {};
    try { return JSON.parse(reactionsStr); } catch { return {}; }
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

  const handleAvatarClick = useCallback((senderId: number) => {
    if (senderId === user?.id) return;
    setSelectedUserId(senderId);
  }, [user?.id]);

  if (!isCheckedInHere) {
    return null;
  }

  const renderUserPopup = () => {
    if (!selectedUserId || selectedUserId === user?.id) return null;

    return (
      <div 
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        onClick={() => setSelectedUserId(null)}
        data-testid="venue-user-popup-overlay"
      >
        <div 
          className="vv-glass vv-glass-v3 vv-glass-card rounded-2xl w-[340px] max-h-[80vh] overflow-y-auto mx-4 relative"
          onClick={(e) => e.stopPropagation()}
          data-testid="venue-user-popup"
          data-glass="true"
        >
          <button
            onClick={() => setSelectedUserId(null)}
            className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-black/40 hover:bg-black/60 transition-colors"
            data-testid="venue-user-popup-close"
          >
            <X className="h-4 w-4 text-white" />
          </button>

          {profileLoading ? (
            <div className="flex items-center justify-center h-48">
              <div className="animate-spin h-8 w-8 border-2 border-cyan-400 border-t-transparent rounded-full" />
            </div>
          ) : profileError ? (
            <div className="p-6 text-center">
              <div className="w-16 h-16 rounded-full bg-muted mx-auto mb-3 flex items-center justify-center">
                <X className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">This user's profile is private</p>
              {isVenueStaff && selectedUserId && (
                <div className="mt-4">
                  <Button
                    onClick={() => kickMutation.mutate(selectedUserId)}
                    disabled={kickMutation.isPending}
                    variant="destructive"
                    size="sm"
                    data-testid="kick-user-btn-private"
                  >
                    <UserMinus className="h-4 w-4 mr-2" />
                    {kickMutation.isPending ? 'Removing...' : 'Remove from Venue'}
                  </Button>
                </div>
              )}
            </div>
          ) : popupProfile ? (
            <>
              <div className="relative">
                {popupProfile.photoGallery && popupProfile.photoGallery.length > 0 ? (
                  <img 
                    src={popupProfile.photoGallery[0] || popupProfile.profilePictureUrl || ''} 
                    alt="" 
                    className="w-full h-48 object-cover rounded-t-2xl"
                  />
                ) : popupProfile.profilePictureUrl ? (
                  <img 
                    src={popupProfile.profilePictureUrl} 
                    alt="" 
                    className="w-full h-48 object-cover rounded-t-2xl"
                  />
                ) : (
                  <div className="w-full h-48 bg-gradient-to-br from-cyan-500/20 to-purple-500/20 rounded-t-2xl flex items-center justify-center">
                    <span className="text-4xl font-bold text-cyan-400">
                      {(popupProfile.username || 'U').charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-3">
                  <h3 className="text-lg font-bold text-white">
                    {popupProfile.displayName || popupProfile.username}
                    {popupProfile.age && <span className="text-white/70 font-normal ml-1">{popupProfile.age}</span>}
                  </h3>
                </div>
              </div>

              {popupProfile.photoGallery && popupProfile.photoGallery.length > 1 && (
                <div className="flex gap-1 px-3 pt-3" data-testid="venue-popup-photo-strip">
                  {popupProfile.photoGallery.slice(1, 5).map((url, i) => (
                    <img key={i} src={url} alt="" className="w-16 h-16 rounded-lg object-cover flex-1" />
                  ))}
                </div>
              )}

              <div className="p-3 space-y-3">
                {popupProfile.city && (
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{popupProfile.city}</span>
                  </div>
                )}

                {(popupProfile.occupation || popupProfile.company) && (
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Briefcase className="h-3.5 w-3.5" />
                    <span>
                      {popupProfile.occupation}{popupProfile.company ? ` at ${popupProfile.company}` : ''}
                    </span>
                  </div>
                )}

                {popupProfile.bio && (
                  <p className="text-sm text-foreground">{popupProfile.bio}</p>
                )}

                {popupProfile.interests && popupProfile.interests.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Interests</p>
                    <div className="flex flex-wrap gap-1.5">
                      {popupProfile.interests.slice(0, 8).map((interest, i) => (
                        <span key={i} className="px-2 py-0.5 text-xs rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                          {interest}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {isVenueStaff && (
                  <div className="pt-2 border-t border-border">
                    <Button
                      onClick={() => kickMutation.mutate(selectedUserId)}
                      disabled={kickMutation.isPending}
                      variant="destructive"
                      className="w-full"
                      data-testid="kick-user-btn"
                    >
                      <UserMinus className="h-4 w-4 mr-2" />
                      {kickMutation.isPending ? 'Removing...' : 'Remove from Venue'}
                    </Button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="p-6 text-center">
              <p className="text-muted-foreground">This user's profile is private</p>
              {isVenueStaff && (
                <div className="mt-4">
                  <Button
                    onClick={() => kickMutation.mutate(selectedUserId)}
                    disabled={kickMutation.isPending}
                    variant="destructive"
                    size="sm"
                    data-testid="kick-user-btn"
                  >
                    <UserMinus className="h-4 w-4 mr-2" />
                    {kickMutation.isPending ? 'Removing...' : 'Remove from Venue'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="vv-glass vv-glass-v3 vv-glass-card mt-6" data-glass="true">
        <div className="px-4 py-3 flex items-center gap-2 border-b border-border">
          <MessageCircle className="h-5 w-5 text-cyan-400" />
          <span className="text-lg font-semibold text-foreground">Venue Chat</span>
        </div>

        <div className="px-4 py-4 flex flex-col flex-1">
          <ScrollArea className="h-64 pr-4" ref={scrollAreaRef}>
            {isLoading ? (
              <div className="flex items-center justify-center h-full text-muted-foreground">
                Loading messages...
              </div>
            ) : !messages || messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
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
                          onClick={() => handleAvatarClick(msg.senderId)}
                          className="focus:outline-none rounded-full"
                          data-testid={`chat-avatar-${msg.senderId}`}
                        >
                          <img 
                            src={msg.senderProfilePictureUrl} 
                            alt="" 
                            className={`w-10 h-10 rounded-full object-cover flex-shrink-0 mt-0.5 cursor-pointer ring-2 transition-all ${isOwnMessage ? 'ring-cyan-400' : 'ring-border'}`}
                          />
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleAvatarClick(msg.senderId)}
                          className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 cursor-pointer ring-2 transition-all bg-muted ${isOwnMessage ? 'ring-cyan-400' : 'ring-border'}`}
                          data-testid={`chat-avatar-${msg.senderId}`}
                        >
                          <span className="text-sm font-bold text-cyan-400">
                            {(msg.senderUsername || 'U').charAt(0).toUpperCase()}
                          </span>
                        </button>
                      )}
                      <div className="flex flex-col flex-1 min-w-0">
                        <div className="flex items-baseline space-x-2">
                          <button 
                            onClick={() => handleAvatarClick(msg.senderId)}
                            className={`font-semibold text-base truncate cursor-pointer transition-colors focus:outline-none hover:opacity-80 ${isOwnMessage ? 'text-cyan-400' : 'text-foreground'}`}
                          >
                            {msg.senderUsername || `User #${msg.senderId}`}
                          </button>
                          <span className="text-xs flex-shrink-0 text-muted-foreground">
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>
                        <div
                          className={`mt-1 rounded-2xl px-3 py-2 inline-block max-w-[85%] ${
                            isOwnMessage
                              ? 'bg-cyan-500 text-white rounded-br-md'
                              : 'bg-muted border border-border text-foreground rounded-bl-md'
                          }`}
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
                                  className={`px-1.5 py-0.5 text-xs rounded-full flex items-center gap-1 transition-colors border ${
                                    user?.id && users.includes(user.id)
                                      ? 'bg-cyan-500/20 border-cyan-400'
                                      : 'bg-muted border-border'
                                  }`}
                                  title={`${users.length} ${users.length === 1 ? 'reaction' : 'reactions'}`}
                                >
                                  <span>{emoji}</span>
                                  <span className="font-medium text-foreground">{users.length}</span>
                                </button>
                              ))}
                            </div>
                          )}
                          
                          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            {REACTION_EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                onClick={() => handleReaction(msg.id, emoji)}
                                className="p-1 text-sm rounded-full transition-all hover:scale-110 bg-muted hover:bg-accent"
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

          <div className="flex items-center gap-2 mt-4 rounded-2xl px-3 py-2 bg-muted border border-border">
            <Input
              placeholder="Type a message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={sendMutation.isPending}
              className="bg-transparent border-0 text-foreground placeholder:text-muted-foreground focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
            />
            <Button
              onClick={handleSend}
              disabled={!message.trim() || sendMutation.isPending}
              size="icon"
              className="vv-btn-outline rounded-full flex-shrink-0 bg-cyan-500 hover:bg-cyan-600 text-white border-0"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {renderUserPopup()}
    </div>
  );
}
