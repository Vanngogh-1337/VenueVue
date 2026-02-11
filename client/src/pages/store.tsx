import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { getDebugParams, useFeatureFlag } from "@/lib/featureFlags";
import { Coins, Zap, Camera, ShoppingBag, History, AlertTriangle, CreditCard, ChevronDown, ChevronUp, Heart, Gift, Sparkles, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { CREDIT_PACKS } from "@shared/schema";

interface Wallet {
  id: number;
  userId: number;
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
}

interface StoreProduct {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  category: string;
  coinPrice: number | null;
  stripePriceId: string | null;
  metadata: string | null;
  active: boolean;
  sortOrder: number;
  purchaser: string;
  usdPrice: number | null;
}

interface LedgerEntry {
  id: number;
  userId: number;
  type: string;
  amount: number;
  reason: string;
  itemType: string | null;
  referenceId: string | null;
  balanceAfter: number;
  provider: string;
  createdAt: string;
}

interface PaymentStatus {
  providers: { name: string; available: boolean; reason?: string }[];
}

const categoryIcons: Record<string, any> = {
  boost: Zap,
  story_pack: Camera,
  coin_pack: Coins,
  venue_sub: ShoppingBag,
  romance: Heart,
  gift: Gift,
  cosmetic: Sparkles,
  venue_incentive: Building2,
};

const categoryLabels: Record<string, string> = {
  boost: 'Boosts',
  story_pack: 'Story Packs',
  coin_pack: 'Coin Packs',
  venue_sub: 'Subscriptions',
  romance: 'Romance',
  gift: 'Gifts',
  cosmetic: 'Cosmetics',
  venue_incentive: 'Venue Incentives',
};

const categoryColors: Record<string, string> = {
  boost: 'from-amber-500 to-orange-600',
  story_pack: 'from-purple-500 to-pink-600',
  coin_pack: 'from-emerald-500 to-teal-600',
  venue_sub: 'from-blue-500 to-indigo-600',
  romance: 'from-pink-500 to-rose-600',
  gift: 'from-orange-500 to-red-600',
  cosmetic: 'from-violet-500 to-purple-600',
  venue_incentive: 'from-cyan-500 to-blue-600',
};

export default function StorePage() {
  const { toast } = useToast();
  const { isAuthenticated } = useAuth();
  const { uiAudit } = getDebugParams();
  const storeVenuesTabEnabled = useFeatureFlag('enableStoreVenuesTabV1');
  const [showHistory, setShowHistory] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [storeTab, setStoreTab] = useState<'users' | 'venues'>('users');

  const { data: wallet, isLoading: walletLoading } = useQuery<Wallet>({
    queryKey: ['/api/wallet'],
    enabled: isAuthenticated,
  });

  const { data: products, isLoading: productsLoading } = useQuery<StoreProduct[]>({
    queryKey: ['/api/store/items'],
    enabled: isAuthenticated,
  });

  const { data: history } = useQuery<LedgerEntry[]>({
    queryKey: ['/api/wallet/history'],
    enabled: isAuthenticated && showHistory,
  });

  const { data: paymentStatus } = useQuery<PaymentStatus>({
    queryKey: ['/api/payments/status'],
    enabled: isAuthenticated,
  });

  const { data: giftsCatalog } = useQuery<any[]>({
    queryKey: ['/api/gifts/catalog'],
    enabled: isAuthenticated,
  });

  const { data: boostPackagesData, isLoading: packagesLoading } = useQuery<{ success: boolean; packages: any[] }>({
    queryKey: ['/api/venue-boost/packages'],
    enabled: isAuthenticated && storeTab === 'venues',
  });
  const boostPackages = boostPackagesData?.packages || [];

  const purchaseMutation = useMutation({
    mutationFn: async (productSlug: string) => {
      const res = await apiRequest('POST', '/api/store/purchase', { productSlug });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/history'] });
      toast({ title: "Purchase Successful!", description: `New balance: ${data.newBalance} coins` });
    },
    onError: (err: any) => {
      const msg = typeof err === 'object' && err?.message ? err.message : 'Purchase failed. Check your balance.';
      toast({ title: "Purchase Failed", description: msg, variant: "destructive" });
    },
  });

  const devCreditMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/wallet/dev-credit', { amount: 100 });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/history'] });
      toast({ title: "Dev Credit Added", description: `+100 coins. Balance: ${data.newBalance}` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add dev credits", variant: "destructive" });
    },
  });

  const userProducts = (products || []).filter(p => p.purchaser !== 'venue');
  const categories = Array.from(new Set(userProducts.map(p => p.category)));
  const filteredProducts = activeCategory 
    ? userProducts.filter(p => p.category === activeCategory)
    : userProducts;

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      {/* Payment status banner */}
      {paymentStatus && (
        <div className="vv-glass-card p-3 border border-yellow-500/30 rounded-xl">
          <div className="flex items-center gap-2 text-xs text-yellow-400 mb-2">
            <AlertTriangle className="w-4 h-4" />
            <span className="font-semibold">
              {paymentStatus.providers.some(p => p.name === 'stripe' && p.available)
                ? 'Payments Active (Stripe)'
                : 'Payments: DevStub Mode (Stripe not configured)'}
            </span>
          </div>
          {uiAudit && (
            <div className="space-y-1">
              {paymentStatus.providers.map(p => (
                <div key={p.name} className="flex items-center gap-2 text-xs">
                  <div className={`w-2 h-2 rounded-full ${p.available ? 'bg-green-400' : 'bg-red-400'}`} />
                  <span className="text-muted-foreground">{p.name}: {p.reason}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="vv-glass-card p-6 rounded-2xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Your Balance</p>
            <div className="flex items-center gap-2 mt-1">
              <Coins className="w-8 h-8 text-amber-400" />
              <span className="text-4xl font-bold text-white">
                {walletLoading ? '...' : (wallet?.balance ?? 0)}
              </span>
              <span className="text-lg text-muted-foreground">coins</span>
            </div>
          </div>
          <div className="text-right text-xs text-muted-foreground space-y-1">
            <p>Earned: {wallet?.lifetimeEarned ?? 0}</p>
            <p>Spent: {wallet?.lifetimeSpent ?? 0}</p>
          </div>
        </div>
        <div className="flex gap-2 mt-4">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setShowHistory(!showHistory)}
            className="text-xs"
          >
            {showHistory ? <ChevronUp className="w-3 h-3 mr-1" /> : <ChevronDown className="w-3 h-3 mr-1" />}
            <History className="w-3 h-3 mr-1" /> History
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => devCreditMutation.mutate()}
            disabled={devCreditMutation.isPending}
            className="text-xs border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10"
          >
            <CreditCard className="w-3 h-3 mr-1" /> +100 Dev Coins
          </Button>
        </div>
      </div>

      {showHistory && (
        <div className="vv-glass-card p-4 rounded-xl space-y-2">
          <h3 className="text-sm font-semibold text-white mb-3">Recent Transactions</h3>
          {!history?.length ? (
            <p className="text-xs text-muted-foreground text-center py-4">No transactions yet</p>
          ) : (
            history.slice(0, 10).map(entry => (
              <div key={entry.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                <div>
                  <p className="text-xs text-white">{entry.reason}{entry.itemType ? ` (${entry.itemType})` : ''}</p>
                  <p className="text-[10px] text-muted-foreground">{new Date(entry.createdAt).toLocaleString()}</p>
                </div>
                <div className="text-right">
                  <span className={`text-sm font-semibold ${entry.type === 'credit' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {entry.type === 'credit' ? '+' : '-'}{entry.amount}
                  </span>
                  <p className="text-[10px] text-muted-foreground">bal: {entry.balanceAfter}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {storeVenuesTabEnabled && (
        <div className="flex gap-1 p-1 bg-white/5 rounded-xl">
          <button
            onClick={() => setStoreTab('users')}
            className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
              storeTab === 'users'
                ? 'bg-gradient-to-r from-teal-500/30 to-cyan-500/30 text-white border border-teal-500/40'
                : 'text-muted-foreground hover:text-white hover:bg-white/5'
            }`}
          >
            For You
          </button>
          <button
            onClick={() => setStoreTab('venues')}
            className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
              storeTab === 'venues'
                ? 'bg-gradient-to-r from-cyan-500/30 to-blue-500/30 text-white border border-cyan-500/40'
                : 'text-muted-foreground hover:text-white hover:bg-white/5'
            }`}
          >
            For Venues
          </button>
        </div>
      )}

      {storeTab === 'users' && (
        <>
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            <Button
              variant={activeCategory === null ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveCategory(null)}
              className="text-xs whitespace-nowrap rounded-full"
            >
              All
            </Button>
            {categories.map(cat => {
              const Icon = categoryIcons[cat] || ShoppingBag;
              return (
                <Button
                  key={cat}
                  variant={activeCategory === cat ? "default" : "outline"}
                  size="sm"
                  onClick={() => setActiveCategory(cat)}
                  className="text-xs whitespace-nowrap rounded-full"
                >
                  <Icon className="w-3 h-3 mr-1" />
                  {categoryLabels[cat] || cat}
                </Button>
              );
            })}
          </div>

          {productsLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[1,2,3,4].map(i => (
                <div key={i} className="vv-glass-card p-4 rounded-xl animate-pulse h-40" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredProducts.map(product => {
                const Icon = categoryIcons[product.category] || ShoppingBag;
                const gradient = categoryColors[product.category] || 'from-gray-500 to-gray-600';
                const meta = product.metadata ? JSON.parse(product.metadata) : {};
                const isCoinPack = product.category === 'coin_pack';
                const canBuy = product.coinPrice !== null && (wallet?.balance ?? 0) >= product.coinPrice;
                
                return (
                  <div key={product.id} className="vv-glass-card p-4 rounded-xl flex flex-col">
                    <div className="flex items-start justify-between mb-3">
                      <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                        {meta.emoji ? (
                          <span className="text-xl">{meta.emoji}</span>
                        ) : (
                          <Icon className="w-5 h-5 text-white" />
                        )}
                      </div>
                    </div>
                    <h4 className="text-sm font-semibold text-white">{product.name}</h4>
                    <p className="text-[10px] text-muted-foreground mt-1 flex-1">{product.description}</p>
                    {meta.quantity && (
                      <Badge variant="outline" className="text-[9px] w-fit mt-1">x{meta.quantity}{meta.unit ? ` ${meta.unit}` : ''}</Badge>
                    )}
                    {meta.duration_minutes && (
                      <Badge variant="outline" className="text-[9px] w-fit mt-1">{meta.duration_minutes} min</Badge>
                    )}
                    {meta.story_count && (
                      <Badge variant="outline" className="text-[9px] w-fit mt-1">{meta.story_count} stories</Badge>
                    )}
                    <div className="mt-3">
                      {product.coinPrice !== null ? (
                        <Button
                          size="sm"
                          className="w-full text-xs"
                          disabled={!canBuy || purchaseMutation.isPending}
                          onClick={() => purchaseMutation.mutate(product.slug)}
                        >
                          <Coins className="w-3 h-3 mr-1 text-amber-400" />
                          {product.coinPrice} coins
                        </Button>
                      ) : isCoinPack ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full text-xs opacity-60"
                          disabled={!paymentStatus?.providers.some(p => p.name === 'stripe' && p.available)}
                        >
                          {paymentStatus?.providers.some(p => p.name === 'stripe' && p.available) 
                            ? 'Buy with Card' 
                            : 'Requires Stripe Setup'}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full text-xs opacity-60"
                          disabled
                        >
                          Requires payment setup
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="vv-glass-card p-4 rounded-xl">
            <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" />
              VV Credits
            </h3>
            <div className="space-y-2">
              {CREDIT_PACKS.map((pack) => (
                <div key={pack.id} className="flex items-center justify-between p-2 rounded-lg bg-white/5 border border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-amber-400">{pack.credits}</span>
                    <span className="text-xs text-muted-foreground">credits</span>
                    {(pack as any).bestValue && (
                      <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-[9px]">Best Value</Badge>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs"
                    disabled={!paymentStatus?.providers.some(p => p.name === 'stripe' && p.available)}
                  >
                    €{pack.priceEur.toFixed(2)}
                  </Button>
                </div>
              ))}
            </div>
          </div>

          <div className="vv-glass-card p-4 rounded-xl">
            <h3 className="text-sm font-semibold text-white mb-3">🎁 Digital Gifts</h3>
            <div className="grid grid-cols-3 gap-2">
              {giftsCatalog?.map((gift: any) => (
                <div key={gift.giftId} className="text-center p-2 rounded-lg bg-white/5 border border-white/10">
                  <span className="text-2xl">{gift.emoji}</span>
                  <p className="text-[10px] text-white mt-1">{gift.label}</p>
                  <p className="text-[9px] text-amber-400">{gift.costCredits} credits</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {storeTab === 'venues' && (
        <div className="space-y-4">
          <div className="vv-glass-card p-4 rounded-xl">
            <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              Slow-Hour Boost Packs
            </h3>
            <p className="text-[10px] text-muted-foreground mb-4">
              Promote your venue during quiet hours. Boost credits let you create targeted promotions visible to nearby users.
            </p>
            {packagesLoading ? (
              <div className="space-y-3">
                {[1,2,3].map(i => (
                  <div key={i} className="vv-glass-card p-4 rounded-xl animate-pulse h-28" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {(boostPackages || []).map((pkg: any) => (
                  <div key={pkg.id} className="vv-glass-card p-4 rounded-xl border border-white/10">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h4 className="text-sm font-semibold text-white">{pkg.name}</h4>
                        <p className="text-[10px] text-muted-foreground mt-0.5">{pkg.description}</p>
                      </div>
                      <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">
                        {pkg.boostCredits} credits
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
                      <span>Up to {pkg.maxDurationMinutes}min</span>
                      <span>{pkg.maxRadiusKm}km radius</span>
                      <span>{(pkg.maxImpressions / 1000).toFixed(0)}k impressions</span>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-lg font-bold text-white">${(pkg.priceCents / 100).toFixed(2)}</span>
                      <Button size="sm" className="text-xs bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400">
                        Purchase
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {products && products.filter(p => p.purchaser === 'venue').length > 0 && (
            <div className="vv-glass-card p-4 rounded-xl">
              <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-cyan-400" />
                Venue Incentive Items
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {products.filter(p => p.purchaser === 'venue').map(product => {
                  const Icon = categoryIcons[product.category] || ShoppingBag;
                  const gradient = categoryColors[product.category] || 'from-gray-500 to-gray-600';
                  const meta = product.metadata ? JSON.parse(product.metadata) : {};
                  return (
                    <div key={product.id} className="vv-glass-card p-4 rounded-xl flex flex-col">
                      <div className="flex items-start justify-between mb-3">
                        <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                          {meta.emoji ? <span className="text-xl">{meta.emoji}</span> : <Icon className="w-5 h-5 text-white" />}
                        </div>
                      </div>
                      <h4 className="text-sm font-semibold text-white">{product.name}</h4>
                      <p className="text-[10px] text-muted-foreground mt-1 flex-1">{product.description}</p>
                      <div className="mt-3">
                        {product.usdPrice != null ? (
                          <Button
                            size="sm"
                            className="w-full text-xs"
                            disabled={purchaseMutation.isPending}
                            onClick={() => purchaseMutation.mutate(product.slug)}
                          >
                            ${(product.usdPrice / 100).toFixed(2)}
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" className="w-full text-xs opacity-60" disabled>
                            Contact Sales
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
