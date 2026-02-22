import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Zap, ChevronDown, Clock, Coins, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface BoostPackage {
  slug: string;
  name: string;
  description: string;
  coinPrice: number | null;
  usdPriceCents: number | null;
  durationMinutes: number;
  tier: string;
  visibilityPriority: number;
  ringStyle: string;
  haloIntensity: number;
}

interface BoostStatus {
  active: boolean;
  expiresAt?: string;
  type?: string;
}

function generateClientRequestId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    try {
      return crypto.randomUUID();
    } catch {
      // Fall through to Math.random() fallback
    }
  }
  // Fallback: generate a UUID-like string using Math.random()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const tierColors: Record<string, string> = {
  basic: 'text-cyan-400 border-cyan-500/40',
  plus: 'text-purple-400 border-purple-500/40',
  super: 'text-amber-400 border-amber-500/40',
};

const tierGradients: Record<string, string> = {
  basic: 'from-cyan-500/20 to-teal-500/20',
  plus: 'from-purple-500/20 to-pink-500/20',
  super: 'from-amber-500/20 to-orange-500/20',
};

export function BoostActivator({ compact = false }: { compact?: boolean }) {
  const { toast } = useToast();
  const [showDropdown, setShowDropdown] = useState(false);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const { data: packagesData } = useQuery<{ success: boolean; packages: BoostPackage[] }>({
    queryKey: ['/api/boost/packages'],
  });

  const { data: boostStatus } = useQuery<BoostStatus>({
    queryKey: ['/api/user/boost-status'],
    refetchInterval: 10000,
  });

  const { data: wallet } = useQuery<{ balance: number }>({
    queryKey: ['/api/wallet'],
  });

  const boostMutation = useMutation({
    mutationFn: async (skuSlug: string) => {
      const clientRequestId = generateClientRequestId();
      const res = await apiRequest('POST', '/api/boost', { skuSlug, clientRequestId });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user/boost-status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/history'] });
      toast({
        title: `${data.tier?.toUpperCase() || ''} Boost Activated!`,
        description: `${data.durationMinutes}min boost active. Balance: ${data.walletBalance} coins`,
      });
      setShowDropdown(false);
    },
    onError: (err: any) => {
      toast({
        title: "Boost Failed",
        description: err?.message || "Could not activate boost",
        variant: "destructive",
      });
    },
  });

  const packages = packagesData?.packages || [];
  const selected = packages.find(p => p.slug === selectedSlug) || packages[0];
  const isActive = boostStatus?.active;

  if (compact && isActive) return null;

  return (
    <div className="relative" data-testid="boost-activator">
      <div className="vv-glass-card p-3 rounded-xl">
        <div className="flex items-center gap-2 mb-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <span className="text-sm font-semibold text-foreground">
            {isActive ? 'Boost Active' : 'Boost Your Profile'}
          </span>
        </div>

        {isActive && boostStatus?.expiresAt && (
          <BoostCountdown expiresAt={boostStatus.expiresAt} />
        )}

        {!isActive && packages.length > 0 && (
          <>
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              className="w-full flex items-center justify-between p-2 rounded-lg bg-foreground/5 hover:bg-foreground/10 transition-colors"
              data-testid="boost-package-selector"
            >
              <div className="flex items-center gap-2">
                <Badge variant="outline" className={`text-[9px] ${tierColors[selected?.tier || 'basic']}`}>
                  {selected?.tier?.toUpperCase()}
                </Badge>
                <span className="text-xs text-foreground">{selected?.name}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-xs text-muted-foreground">
                  {selected?.durationMinutes}min
                </span>
                <ChevronDown className={`w-3 h-3 text-muted-foreground transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {showDropdown && (
              <div className="mt-2 space-y-1" data-testid="boost-package-list">
                {packages.map(pkg => (
                  <button
                    key={pkg.slug}
                    onClick={() => {
                      setSelectedSlug(pkg.slug);
                      setShowDropdown(false);
                    }}
                    className={`w-full flex items-center justify-between p-2 rounded-lg transition-colors ${
                      selected?.slug === pkg.slug
                        ? `bg-gradient-to-r ${tierGradients[pkg.tier]} border border-foreground/10`
                        : 'hover:bg-foreground/5'
                    }`}
                    data-testid={`boost-option-${pkg.tier}`}
                  >
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={`text-[9px] ${tierColors[pkg.tier]}`}>
                        {pkg.tier.toUpperCase()}
                      </Badge>
                      <div className="text-left">
                        <p className="text-xs text-foreground">{pkg.name}</p>
                        <p className="text-[10px] text-muted-foreground">{pkg.description}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-muted-foreground" />
                        <span className="text-[10px] text-muted-foreground">
                          {pkg.durationMinutes >= 60
                            ? `${Math.floor(pkg.durationMinutes / 60)}h${pkg.durationMinutes % 60 > 0 ? ` ${pkg.durationMinutes % 60}m` : ''}`
                            : `${pkg.durationMinutes}m`
                          }
                        </span>
                      </div>
                      {pkg.coinPrice && (
                        <span className="text-[10px] text-amber-400">{pkg.coinPrice} coins</span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className="mt-2 flex gap-2">
              <Button
                size="sm"
                className="flex-1 text-xs"
                disabled={!selected || boostMutation.isPending || ((wallet?.balance ?? 0) < (selected?.coinPrice ?? 999))}
                onClick={() => selected && boostMutation.mutate(selected.slug)}
                data-testid="boost-now-btn"
              >
                <Zap className="w-3 h-3 mr-1" />
                {boostMutation.isPending ? 'Boosting...' : 'Boost Now'}
                {selected?.coinPrice && (
                  <span className="ml-1 opacity-70">({selected.coinPrice} <Coins className="w-2.5 h-2.5 inline" />)</span>
                )}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function BoostCountdown({ expiresAt }: { expiresAt: string }) {
  const [remaining, setRemaining] = useState('');

  useEffect(() => {
    const update = () => {
      const diff = new Date(expiresAt).getTime() - Date.now();
      if (diff <= 0) {
        setRemaining('Expired');
        queryClient.invalidateQueries({ queryKey: ['/api/user/boost-status'] });
        return;
      }
      const hours = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setRemaining(hours > 0 ? `${hours}h ${mins}m` : `${mins}m ${secs}s`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  return (
    <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 mb-2" data-testid="boost-countdown">
      <Clock className="w-4 h-4 text-amber-400 animate-pulse" />
      <span className="text-xs text-amber-300 font-medium">{remaining} remaining</span>
    </div>
  );
}

export function BoostHudBubble() {
  const { data: boostStatus } = useQuery<BoostStatus>({
    queryKey: ['/api/user/boost-status'],
    refetchInterval: 10000,
  });

  const [remaining, setRemaining] = useState('');
  const [showPanel, setShowPanel] = useState(false);

  useEffect(() => {
    if (!boostStatus?.active || !boostStatus?.expiresAt) return;
    const update = () => {
      const diff = new Date(boostStatus.expiresAt!).getTime() - Date.now();
      if (diff <= 0) {
        setRemaining('');
        queryClient.invalidateQueries({ queryKey: ['/api/user/boost-status'] });
        return;
      }
      const hours = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setRemaining(hours > 0 ? `${hours}h ${mins}m` : `${mins}:${secs.toString().padStart(2, '0')}`);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [boostStatus?.active, boostStatus?.expiresAt]);

  if (!boostStatus?.active || !remaining) return null;

  return (
    <div className="relative" data-testid="boost-hud-bubble">
      <button
        onClick={() => setShowPanel(!showPanel)}
        className="flex items-center gap-1 px-2 py-1 rounded-full bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 hover:border-amber-500/50 transition-colors"
      >
        <Zap className="w-3 h-3 text-amber-400" />
        <span className="text-[10px] font-medium text-amber-300">{remaining}</span>
      </button>

      {showPanel && (
        <div className="absolute top-full mt-2 right-0 w-64 vv-glass-card p-3 rounded-xl border border-amber-500/20 z-50">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-semibold text-foreground">Boost Active</span>
          </div>
          <BoostCountdown expiresAt={boostStatus.expiresAt!} />
          <p className="text-[10px] text-muted-foreground">Your profile is getting extra visibility in discovery</p>
        </div>
      )}
    </div>
  );
}
