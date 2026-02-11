import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Zap, Clock, MapPin, Target, CheckCircle, XCircle, Pause, Play, Eye } from "lucide-react";

interface VenueBoost {
  id: number;
  venueId: number;
  createdByUserId: number;
  status: string;
  startAt: string | null;
  endAt: string | null;
  durationMinutes: number;
  radiusKm: number;
  mode: string;
  promoType: string;
  promoTitle: string;
  promoDetails: string | null;
  impressionsCap: number;
  approvalsRequired: boolean;
  approvedByUserId: number | null;
  approvedAt: string | null;
  createdAt: string;
}

const statusColors: Record<string, string> = {
  DRAFT: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
  SCHEDULED: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  ACTIVE: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  PAUSED: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  ENDED: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
  CANCELED: 'bg-red-500/20 text-red-400 border-red-500/30',
};

export default function AdminVenueBoosts() {
  const { toast } = useToast();

  const { data: activeBoostsData, isLoading } = useQuery<{ success: boolean; boosts: VenueBoost[] }>({
    queryKey: ['/api/venue-boost/active'],
  });
  const activeBoosts = activeBoostsData?.boosts || [];

  const updateBoostMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest('PATCH', `/api/venue-boost/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venue-boost/active'] });
      toast({ title: "Boost Updated", description: "Boost status changed successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update boost.", variant: "destructive" });
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Zap className="w-6 h-6 text-amber-400" />
          Venue Boosts
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage active and scheduled venue promotion boosts
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => (
            <div key={i} className="vv-glass-card p-4 rounded-xl animate-pulse h-32" />
          ))}
        </div>
      ) : !activeBoosts?.length ? (
        <div className="vv-glass-card p-8 rounded-xl text-center">
          <Zap className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-30" />
          <p className="text-muted-foreground">No active boosts</p>
          <p className="text-xs text-muted-foreground mt-1">
            Venues can create boosts from the store
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeBoosts.map(boost => (
            <div key={boost.id} className="vv-glass-card p-4 rounded-xl border border-white/10">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{boost.promoTitle}</h3>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    Venue #{boost.venueId} · Created by User #{boost.createdByUserId}
                  </p>
                </div>
                <Badge className={`text-[9px] border ${statusColors[boost.status] || statusColors.DRAFT}`}>
                  {boost.status}
                </Badge>
              </div>

              {boost.promoDetails && (
                <p className="text-xs text-muted-foreground mb-2">{boost.promoDetails}</p>
              )}

              <div className="flex items-center gap-4 text-[10px] text-muted-foreground mb-3">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {boost.durationMinutes}min
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {boost.radiusKm}km
                </span>
                <span className="flex items-center gap-1">
                  <Target className="w-3 h-3" />
                  {boost.mode}
                </span>
                <span className="flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  {boost.impressionsCap} imp cap
                </span>
              </div>

              <div className="flex items-center gap-2">
                {boost.status === 'ACTIVE' && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs text-amber-400 border-amber-500/30"
                    onClick={() => updateBoostMutation.mutate({ id: boost.id, status: 'PAUSED' })}
                    disabled={updateBoostMutation.isPending}
                  >
                    <Pause className="w-3 h-3 mr-1" /> Pause
                  </Button>
                )}
                {boost.status === 'PAUSED' && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs text-emerald-400 border-emerald-500/30"
                    onClick={() => updateBoostMutation.mutate({ id: boost.id, status: 'ACTIVE' })}
                    disabled={updateBoostMutation.isPending}
                  >
                    <Play className="w-3 h-3 mr-1" /> Resume
                  </Button>
                )}
                {(boost.status === 'DRAFT' || boost.status === 'SCHEDULED') && (
                  <>
                    <Button
                      size="sm"
                      className="text-xs bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                      onClick={() => updateBoostMutation.mutate({ id: boost.id, status: 'ACTIVE' })}
                      disabled={updateBoostMutation.isPending}
                    >
                      <CheckCircle className="w-3 h-3 mr-1" /> Approve & Activate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs text-red-400 border-red-500/30"
                      onClick={() => updateBoostMutation.mutate({ id: boost.id, status: 'CANCELED' })}
                      disabled={updateBoostMutation.isPending}
                    >
                      <XCircle className="w-3 h-3 mr-1" /> Reject
                    </Button>
                  </>
                )}
                {boost.status === 'ACTIVE' && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs text-red-400 border-red-500/30"
                    onClick={() => updateBoostMutation.mutate({ id: boost.id, status: 'ENDED' })}
                    disabled={updateBoostMutation.isPending}
                  >
                    <XCircle className="w-3 h-3 mr-1" /> End
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
