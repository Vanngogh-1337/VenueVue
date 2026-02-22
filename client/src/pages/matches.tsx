import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getMatches, getDatingCandidates, swipeDating, type DatingCandidate, type DatingLikeResponse } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Heart, MessageCircle, Search, Users, Sparkles } from "lucide-react";
import { AnimatePresence } from "framer-motion";
import { DatingCard } from "@/components/dating-card";
import { MatchModal } from "@/components/match-modal";
import type { Match } from "@shared/schema";
import { tryAwardMatchBadge, tryAwardLikeBadge } from '@/badges/badgeService';
import { useTranslation } from 'react-i18next';

interface EnrichedMatch extends Match {
  otherUser?: {
    id: number;
    username: string;
    displayName: string;
    profilePictureUrl: string | null;
    bio: string | null;
    age: number | null;
    city: string | null;
  } | null;
}

export default function Matches() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [_, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState("discover");
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [matchData, setMatchData] = useState<{
    matchedUser: { id: number; displayName: string; profilePictureUrl: string | null } | null;
    currentUser: { id: number; displayName: string; profilePictureUrl: string | null } | null;
  }>({ matchedUser: null, currentUser: null });

  const { data: matches, isLoading: matchesLoading, isError: matchesError, refetch: refetchMatches } = useQuery<EnrichedMatch[]>({
    queryKey: ['/api/dating/matches'],
    queryFn: getMatches,
  });

  const { data: candidates, isLoading: candidatesLoading, isError: candidatesError, refetch: refetchCandidates } = useQuery<DatingCandidate[]>({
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
        tryAwardMatchBadge();
      }
      tryAwardLikeBadge();
      queryClient.invalidateQueries({ queryKey: ['/api/dating/matches'] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to process swipe", variant: "destructive" });
    },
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
      setLocation(`/chat/${matchData.matchedUser.id}?returnTo=/matches`);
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
          <Heart className="h-7 w-7 text-pink-500" />
          <h1 className="text-2xl font-bold bg-gradient-to-r from-[var(--neon-cyan)] to-[var(--neon-magenta)] bg-clip-text text-transparent">
            Dating
          </h1>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="vv-glass vv-glass-v3 vv-glass-card grid w-full grid-cols-2 mb-6" data-glass="true">
            <TabsTrigger 
              value="discover" 
              className="flex items-center gap-2 data-[state=active]:text-cyan-400"
            >
              <Search className="h-4 w-4" />
              Discover
            </TabsTrigger>
            <TabsTrigger 
              value="matches"
              className="flex items-center gap-2 data-[state=active]:text-pink-400"
            >
              <Users className="h-4 w-4" />
              {t('nav.matches')}
              {confirmedMatches.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 text-xs rounded-full bg-pink-500 text-white">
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
            ) : candidatesError ? (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <p className="text-muted-foreground mb-4">Something went wrong loading candidates.</p>
                <Button variant="outline" onClick={() => refetchCandidates()}>
                  Try Again
                </Button>
              </div>
            ) : remainingCandidates.length === 0 ? (
              <div 
                className="vv-glass vv-glass-v3 vv-glass-card p-8 text-center rounded-2xl"
                data-glass="true"
              >
                <Sparkles className="h-16 w-16 mx-auto mb-4 text-cyan-400" />
                <h3 className="text-xl font-semibold text-foreground mb-2">No more profiles</h3>
                <p className="text-muted-foreground mb-4">
                  Check back later for new people in your area!
                </p>
                <button
                  onClick={() => {
                    setCurrentCardIndex(0);
                    refetchCandidates();
                  }}
                  className="vv-btn-outline"
                >
                  Refresh
                </button>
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
              className="vv-glass vv-glass-v3 vv-glass-card p-6 rounded-2xl"
              data-glass="true"
            >
              {matchesLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center space-x-4 p-4 rounded-lg bg-muted">
                      <Skeleton className="w-12 h-12 rounded-full" />
                      <div className="flex-grow">
                        <Skeleton className="h-5 w-32 mb-2" />
                        <Skeleton className="h-4 w-24" />
                      </div>
                      <Skeleton className="h-9 w-20" />
                    </div>
                  ))}
                </div>
              ) : matchesError ? (
                <div className="flex flex-col items-center justify-center p-8 text-center">
                  <p className="text-muted-foreground mb-4">Something went wrong loading matches.</p>
                  <Button variant="outline" onClick={() => refetchMatches()}>
                    Try Again
                  </Button>
                </div>
              ) : confirmedMatches.length === 0 ? (
                <div className="text-center py-12">
                  <Heart className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-medium text-foreground mb-2">No matches yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Keep swiping to find your matches!
                  </p>
                  <button
                    onClick={() => setActiveTab("discover")}
                    className="vv-btn-outline"
                  >
                    Start Discovering
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {confirmedMatches.map((match) => {
                    const otherUserId = getOtherUserId(match);
                    const otherUserInfo = match.otherUser;
                    const displayName = otherUserInfo?.displayName || `User #${otherUserId}`;
                    const profilePictureUrl = otherUserInfo?.profilePictureUrl;
                    const fallbackAvatarUrl = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(displayName)}`;
                    
                    return (
                      <div 
                        key={match.id} 
                        className="vv-glass vv-glass-v3 vv-glass-card flex items-center space-x-4 p-4 rounded-xl transition-all hover:scale-[1.02]"
                        data-glass="true"
                      >
                        <img 
                          src={profilePictureUrl || fallbackAvatarUrl}
                          alt={displayName}
                          className="w-14 h-14 rounded-full object-cover flex-shrink-0"
                        />
                        <div className="flex-grow">
                          <h4 className="font-semibold text-foreground">{displayName}</h4>
                          <span className="text-sm flex items-center gap-1 text-pink-400">
                            <Heart className="h-3 w-3 fill-current" /> Matched!
                          </span>
                        </div>
                        <button 
                          onClick={() => setLocation(`/chat/${otherUserId}?returnTo=/matches`)}
                          className="vv-btn-outline text-sm flex items-center gap-1"
                        >
                          <MessageCircle className="h-4 w-4" /> Chat
                        </button>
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
