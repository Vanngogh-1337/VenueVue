import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getMatches, getDatingCandidates, swipeDating, type DatingCandidate, type DatingLikeResponse } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { Heart, MessageCircle, Search, Users, Sparkles } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { DatingCard } from "@/components/dating-card";
import { MatchModal } from "@/components/match-modal";
import type { Match } from "@shared/schema";

export default function Matches() {
  const { user } = useAuth();
  const [_, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState("discover");
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [matchData, setMatchData] = useState<{
    matchedUser: { id: number; displayName: string; profilePictureUrl: string | null } | null;
    currentUser: { id: number; displayName: string; profilePictureUrl: string | null } | null;
  }>({ matchedUser: null, currentUser: null });

  const { data: matches, isLoading: matchesLoading } = useQuery<Match[]>({
    queryKey: ['/api/dating/matches'],
    queryFn: getMatches,
  });

  const { data: candidates, isLoading: candidatesLoading, refetch: refetchCandidates } = useQuery<DatingCandidate[]>({
    queryKey: ['/api/dating/candidates'],
    queryFn: () => getDatingCandidates(20),
  });

  const swipeMutation = useMutation({
    mutationFn: ({ targetUserId, type }: { targetUserId: number; type: 'like' | 'pass' | 'superlike' }) =>
      swipeDating(targetUserId, type),
    onSuccess: (data: DatingLikeResponse) => {
      if (data.isMatch && data.matchedUser && data.currentUser) {
        setMatchData({
          matchedUser: data.matchedUser,
          currentUser: data.currentUser
        });
        setShowMatchModal(true);
      }
      queryClient.invalidateQueries({ queryKey: ['/api/dating/matches'] });
    }
  });

  const confirmedMatches = matches?.filter(m => m.status === 'matched') || [];

  const getOtherUserId = (match: Match) => {
    return match.userId1 === user?.id ? match.userId2 : match.userId1;
  };

  const handleSwipe = (direction: "left" | "right" | "up") => {
    if (!candidates || currentCardIndex >= candidates.length) return;
    
    const candidate = candidates[currentCardIndex];
    const type = direction === "left" ? "pass" : direction === "right" ? "like" : "superlike";
    
    swipeMutation.mutate({ targetUserId: candidate.id, type });
    setCurrentCardIndex(prev => prev + 1);
    
    if (currentCardIndex >= candidates.length - 3) {
      refetchCandidates();
    }
  };

  const handleSendMessage = () => {
    if (matchData.matchedUser) {
      setShowMatchModal(false);
      setLocation(`/chat/${matchData.matchedUser.id}`);
    }
  };

  const handleKeepSwiping = () => {
    setShowMatchModal(false);
  };

  const remainingCandidates = candidates?.slice(currentCardIndex) || [];

  return (
    <div className="vv-page-root min-h-screen">
      <div className="container mx-auto px-4 py-6 max-w-lg">
        <div className="flex items-center justify-center gap-2 mb-6">
          <Heart className="h-7 w-7" style={{ color: "var(--neon-magenta)" }} />
          <h1 className="text-2xl font-bold bg-gradient-to-r from-[var(--neon-cyan)] to-[var(--neon-magenta)] bg-clip-text text-transparent">
            Dating
          </h1>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="vv-glass-v3 grid w-full grid-cols-2 mb-6" style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}>
            <TabsTrigger 
              value="discover" 
              className="flex items-center gap-2 data-[state=active]:text-[var(--neon-cyan)]"
            >
              <Search className="h-4 w-4" />
              Discover
            </TabsTrigger>
            <TabsTrigger 
              value="matches"
              className="flex items-center gap-2 data-[state=active]:text-[var(--neon-magenta)]"
            >
              <Users className="h-4 w-4" />
              Matches
              {confirmedMatches.length > 0 && (
                <span 
                  className="ml-1 px-1.5 py-0.5 text-xs rounded-full"
                  style={{ background: "var(--neon-magenta)", color: "white" }}
                >
                  {confirmedMatches.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="discover" className="mt-0">
            {candidatesLoading ? (
              <div className="flex flex-col items-center gap-6">
                <Skeleton className="w-full max-w-sm h-[500px] rounded-3xl" />
                <div className="flex gap-4">
                  <Skeleton className="h-16 w-16 rounded-full" />
                  <Skeleton className="h-14 w-14 rounded-full" />
                  <Skeleton className="h-16 w-16 rounded-full" />
                </div>
              </div>
            ) : remainingCandidates.length === 0 ? (
              <div 
                className="vv-glass-v3 vv-glass-card vv-trim-frame p-8 text-center rounded-2xl"
                style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}
              >
                <Sparkles 
                  className="h-16 w-16 mx-auto mb-4" 
                  style={{ color: "var(--neon-cyan)" }}
                />
                <h3 className="text-xl font-semibold mb-2">No more profiles</h3>
                <p className="text-muted-foreground mb-4">
                  Check back later for new people in your area!
                </p>
                <Button
                  variant="outline"
                  onClick={() => {
                    setCurrentCardIndex(0);
                    refetchCandidates();
                  }}
                  style={{ borderColor: "var(--neon-cyan)", color: "var(--neon-cyan)" }}
                >
                  Refresh
                </Button>
              </div>
            ) : (
              <div className="relative h-[600px] flex flex-col items-center">
                <div className="relative w-full max-w-sm h-[500px]">
                  <AnimatePresence>
                    {remainingCandidates.slice(0, 3).map((candidate, index) => (
                      <DatingCard
                        key={candidate.id}
                        candidate={candidate}
                        onSwipe={handleSwipe}
                        isTop={index === 0}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="matches" className="mt-0">
            <div 
              className="vv-glass-v3 vv-glass-card vv-trim-frame p-6 rounded-2xl"
              style={{ background: "hsla(225, 20%, 10%, 0.54)", backdropFilter: "blur(18px) saturate(1.4)", border: "1px solid hsla(187, 92%, 49%, 0.15)" }}
            >
              {matchesLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center space-x-4 p-4 rounded-lg" style={{ background: "var(--surface-1)" }}>
                      <Skeleton className="w-12 h-12 rounded-full" />
                      <div className="flex-grow">
                        <Skeleton className="h-5 w-32 mb-2" />
                        <Skeleton className="h-4 w-24" />
                      </div>
                      <Skeleton className="h-9 w-20" />
                    </div>
                  ))}
                </div>
              ) : confirmedMatches.length === 0 ? (
                <div className="text-center py-12">
                  <Heart 
                    className="h-16 w-16 mx-auto mb-4" 
                    style={{ color: "var(--text-muted)" }}
                  />
                  <h3 className="text-lg font-medium mb-2">No matches yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Keep swiping to find your matches!
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => setActiveTab("discover")}
                    style={{ borderColor: "var(--neon-cyan)", color: "var(--neon-cyan)" }}
                  >
                    Start Discovering
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {confirmedMatches.map((match) => {
                    const otherUserId = getOtherUserId(match);
                    return (
                      <div 
                        key={match.id} 
                        className="vv-glass-v3 flex items-center space-x-4 p-4 rounded-xl transition-all hover:scale-[1.02]"
                        style={{ 
                          background: "hsla(225, 20%, 12%, 0.6)",
                          border: "1px solid hsla(187, 92%, 49%, 0.1)",
                          backdropFilter: "blur(12px) saturate(1.2)"
                        }}
                      >
                        <div 
                          className="w-14 h-14 rounded-full flex items-center justify-center overflow-hidden"
                          style={{ 
                            background: "linear-gradient(135deg, var(--neon-magenta), var(--neon-purple))",
                            boxShadow: "var(--glow-magenta)"
                          }}
                        >
                          <span className="text-white font-bold text-lg">
                            U
                          </span>
                        </div>
                        <div className="flex-grow">
                          <h4 className="font-semibold">User #{otherUserId}</h4>
                          <span className="text-sm flex items-center gap-1" style={{ color: "var(--neon-magenta)" }}>
                            <Heart className="h-3 w-3 fill-current" /> Matched!
                          </span>
                        </div>
                        <Button 
                          variant="outline"
                          size="sm"
                          onClick={() => setLocation(`/chat/${otherUserId}`)}
                          style={{ 
                            borderColor: "var(--neon-cyan)",
                            color: "var(--neon-cyan)"
                          }}
                        >
                          <MessageCircle className="h-4 w-4 mr-1" /> Chat
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <MatchModal
        isOpen={showMatchModal}
        onClose={() => setShowMatchModal(false)}
        matchedUser={matchData.matchedUser}
        currentUser={matchData.currentUser}
        onSendMessage={handleSendMessage}
        onKeepSwiping={handleKeepSwiping}
      />
    </div>
  );
}
