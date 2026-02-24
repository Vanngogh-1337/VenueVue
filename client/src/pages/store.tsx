import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { getDebugParams, useFeatureFlag } from "@/lib/featureFlags";
import { formatCurrency, formatLocalPrice, getLocalCurrency, convertFromUsd } from "@/i18n/intl";
import { Coins, Zap, Camera, ShoppingBag, History, AlertTriangle, CreditCard, ChevronDown, ChevronUp, Heart, Gift, Sparkles, Building2, Upload, Shield, Trash2, Eye, EyeOff, ImageIcon, Award, Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useTranslation } from 'react-i18next';
import { CREDIT_PACKS } from "@shared/schema";
import TooltipCoachmarks from "@/components/onboarding/TooltipCoachmarks";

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
  professional: Briefcase,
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
  professional: 'Professional',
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
  professional: 'from-blue-500 to-indigo-600',
};

export default function StorePage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user, isAuthenticated } = useAuth();
  const { uiAudit } = getDebugParams();
  const storeVenuesTabEnabled = useFeatureFlag('enableStoreVenuesTabV1');
  const venueBadgesEnabled = useFeatureFlag('venueBadgesV1');
  const [showHistory, setShowHistory] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [storeTab, setStoreTab] = useState<'users' | 'venues'>('users');
  const [showCreateBadge, setShowCreateBadge] = useState(false);
  const [badgeTitle, setBadgeTitle] = useState('');
  const [badgeDescription, setBadgeDescription] = useState('');
  const [badgeImagePreview, setBadgeImagePreview] = useState<string | null>(null);
  const [badgeImageFile, setBadgeImageFile] = useState<File | null>(null);
  const [imageConsent, setImageConsent] = useState(false);
  const [showProBadgeUpload, setShowProBadgeUpload] = useState(false);
  const [uploadTargetBadge, setUploadTargetBadge] = useState<any>(null);
  const [proBadgeImageFile, setProBadgeImageFile] = useState<File | null>(null);
  const [proBadgeImagePreview, setProBadgeImagePreview] = useState<string | null>(null);
  const [proBadgeCredentialUrl, setProBadgeCredentialUrl] = useState('');
  const [proBadgeRightsChecked, setProBadgeRightsChecked] = useState(false);
  const proBadgesEnabled = useFeatureFlag('professionalBadgesV1');

  const { data: wallet, isLoading: walletLoading, isError: walletError, refetch: refetchWallet } = useQuery<Wallet>({
    queryKey: ['/api/wallet'],
    enabled: isAuthenticated,
  });

  const { data: products, isLoading: productsLoading, isError: productsError, refetch: refetchProducts } = useQuery<StoreProduct[]>({
    queryKey: ['/api/store/items'],
    enabled: isAuthenticated,
    staleTime: 5 * 60_000,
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

  const { data: venueBadgeListings, isLoading: venueBadgesLoading } = useQuery<any[]>({
    queryKey: ['/api/venue-badges'],
    enabled: isAuthenticated && venueBadgesEnabled,
  });

  const { data: myVenueBadgeListings } = useQuery<any[]>({
    queryKey: ['/api/venue-badges/my-listings'],
    enabled: isAuthenticated && venueBadgesEnabled && user?.userType === 'venue',
  });

  const { data: ownedVenueBadges } = useQuery<any[]>({
    queryKey: ['/api/venue-badges/owned'],
    enabled: isAuthenticated && venueBadgesEnabled,
  });

  const { data: badgeCatalog, isLoading: badgeCatalogLoading } = useQuery<any[]>({
    queryKey: ['/api/pro-badges/catalog'],
    enabled: isAuthenticated && proBadgesEnabled,
  });

  const { data: myProBadges } = useQuery<any[]>({
    queryKey: ['/api/pro-badges/mine'],
    enabled: isAuthenticated && proBadgesEnabled,
  });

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

  const stripeCheckoutMutation = useMutation({
    mutationFn: async ({ priceId, productType }: { priceId: string; productType: string }) => {
      const res = await apiRequest('POST', '/api/stripe/checkout', { priceId, productType });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast({ title: "Checkout Error", description: "No checkout URL received. Please try again.", variant: "destructive" });
      }
    },
    onError: (err: any) => {
      const msg = typeof err === 'object' && err?.message ? err.message : 'Failed to start checkout';
      toast({ title: "Checkout Error", description: msg, variant: "destructive" });
    },
  });

  const createVenueBadgeMutation = useMutation({
    mutationFn: async (data: { title: string; description: string; imageUrl: string }) => {
      const res = await apiRequest('POST', '/api/venue-badges', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venue-badges'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venue-badges/my-listings'] });
      setShowCreateBadge(false);
      setBadgeTitle('');
      setBadgeDescription('');
      setBadgeImagePreview(null);
      setBadgeImageFile(null);
      setImageConsent(false);
      toast({ title: "Badge Created!", description: "Your venue badge is now listed in the store." });
    },
    onError: (err: any) => {
      toast({ title: "Failed", description: err?.message || "Could not create badge listing", variant: "destructive" });
    },
  });

  const purchaseVenueBadgeMutation = useMutation({
    mutationFn: async (listingId: number) => {
      const res = await apiRequest('POST', `/api/venue-badges/${listingId}/purchase`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venue-badges/owned'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet'] });
      queryClient.invalidateQueries({ queryKey: ['/api/badges'] });
      toast({ title: "Badge Purchased!", description: "The badge has been added to your Badge Case." });
    },
    onError: (err: any) => {
      toast({ title: "Purchase Failed", description: err?.message || "Could not purchase badge", variant: "destructive" });
    },
  });

  const toggleVenueBadgeMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const res = await apiRequest('PATCH', `/api/venue-badges/${id}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venue-badges'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venue-badges/my-listings'] });
      toast({ title: "Updated", description: "Badge listing status updated." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to update badge", variant: "destructive" });
    },
  });

  const deleteVenueBadgeMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('DELETE', `/api/venue-badges/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venue-badges'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venue-badges/my-listings'] });
      toast({ title: "Deleted", description: "Badge listing removed." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to delete badge", variant: "destructive" });
    },
  });

  const proBadgePurchaseMutation = useMutation({
    mutationFn: async ({ badgeSlug, evidenceUrl, credentialId }: { badgeSlug: string; evidenceUrl?: string; credentialId?: string }) => {
      const res = await apiRequest('POST', '/api/pro-badges/purchase', { badgeSlug, evidenceUrl, credentialId });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/history'] });
      queryClient.invalidateQueries({ queryKey: ['/api/pro-badges/mine'] });
      toast({ title: "Badge Imported!", description: `New balance: ${data.newBalance} coins` });
    },
    onError: (err: any) => {
      const msg = err?.message || 'Purchase failed. Check your balance.';
      toast({ title: "Purchase Failed", description: msg, variant: "destructive" });
    },
  });

  const proBadgeUploadMutation = useMutation({
    mutationFn: async ({ badgeId, file, credentialUrl, attestedRights }: { badgeId: number; file: File; credentialUrl?: string; attestedRights: boolean }) => {
      const formData = new FormData();
      formData.append('image', file);
      formData.append('attestedRights', attestedRights ? 'true' : 'false');
      if (credentialUrl) formData.append('credentialId', credentialUrl);
      const res = await fetch(`/api/pro-badges/${badgeId}/upload-image`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || 'Upload failed');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pro-badges/mine'] });
      setShowProBadgeUpload(false);
      setUploadTargetBadge(null);
      setProBadgeImageFile(null);
      setProBadgeImagePreview(null);
      setProBadgeCredentialUrl('');
      setProBadgeRightsChecked(false);
      toast({ title: "Badge Image Uploaded", description: "Your badge image has been submitted for review." });
    },
    onError: (err: any) => {
      toast({ title: "Upload Failed", description: err?.message || 'Failed to upload badge image', variant: "destructive" });
    },
  });

  const handleProBadgeImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast({ title: "Invalid File", description: "Please upload a PNG, JPG, or WebP image.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File Too Large", description: "Maximum file size is 5MB.", variant: "destructive" });
      return;
    }
    setProBadgeImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setProBadgeImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleBadgeImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: "Invalid File", description: "Please upload a PNG, JPG, or WebP image.", variant: "destructive" });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "File Too Large", description: "Maximum file size is 2MB.", variant: "destructive" });
      return;
    }
    setBadgeImageFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setBadgeImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleCreateBadgeSubmit = async () => {
    if (!badgeTitle.trim() || !badgeImageFile) return;
    
    const formData = new FormData();
    formData.append('file', badgeImageFile);
    formData.append('type', 'venue-badge');
    try {
      const uploadRes = await fetch('/api/media/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!uploadRes.ok) throw new Error('Upload failed');
      const uploadData = await uploadRes.json();
      const imageUrl = uploadData.url || uploadData.publicUrl;
      if (!imageUrl) throw new Error('No URL returned');
      
      createVenueBadgeMutation.mutate({
        title: badgeTitle.trim(),
        description: badgeDescription.trim(),
        imageUrl,
      });
    } catch (err: any) {
      toast({ title: "Upload Failed", description: err?.message || "Could not upload image", variant: "destructive" });
    }
  };

  const giftDescriptions: Record<string, string> = {
    sticker: 'Fun sticker to brighten their day',
    coffee: 'A virtual coffee — great for networking',
    rose: 'A classic romantic rose',
    drink: 'Buy them a virtual cocktail',
    golden_rose: 'The ultimate rare & legendary gift',
  };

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
            <p className="text-sm text-muted-foreground">{t('store.balance')}</p>
            <div className="flex items-center gap-2 mt-1">
              <Coins className="w-8 h-8 text-amber-400" />
              <span className="text-4xl font-bold text-foreground">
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
          <h3 className="text-sm font-semibold text-foreground mb-3">Recent Transactions</h3>
          {!history?.length ? (
            <p className="text-xs text-muted-foreground text-center py-4">No transactions yet</p>
          ) : (
            history.slice(0, 10).map(entry => (
              <div key={entry.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
                <div>
                  <p className="text-xs text-foreground">{entry.reason}{entry.itemType ? ` (${entry.itemType})` : ''}</p>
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
        <div className="flex gap-1 p-1 bg-foreground/5 rounded-xl">
          <button
            onClick={() => setStoreTab('users')}
            className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
              storeTab === 'users'
                ? 'bg-gradient-to-r from-teal-500/30 to-cyan-500/30 text-foreground border border-teal-500/40'
                : 'text-muted-foreground hover:text-foreground hover:bg-foreground/5'
            }`}
          >
            {t('store.forYou')}
          </button>
          <button
            onClick={() => setStoreTab('venues')}
            className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-medium transition-all ${
              storeTab === 'venues'
                ? 'bg-gradient-to-r from-cyan-500/30 to-blue-500/30 text-foreground border border-cyan-500/40'
                : 'text-muted-foreground hover:text-foreground hover:bg-foreground/5'
            }`}
          >
            {t('store.forVenues')}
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
          ) : productsError ? (
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <p className="text-muted-foreground mb-4">Something went wrong loading products.</p>
              <Button variant="outline" onClick={() => refetchProducts()}>
                Try Again
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredProducts.map(product => {
                const Icon = categoryIcons[product.category] || ShoppingBag;
                const gradient = categoryColors[product.category] || 'from-gray-500 to-gray-600';
                let meta: Record<string, any> = {};
                try { meta = product.metadata ? JSON.parse(product.metadata) : {}; } catch { meta = {}; }
                const isCoinPack = product.category === 'coin_pack';
                const canBuy = product.coinPrice !== null && (wallet?.balance ?? 0) >= product.coinPrice;
                
                return (
                  <div key={product.id}
                    data-boost-tier={product.category === 'boost' ? meta.tier : undefined}
                    className={`vv-glass-card p-4 rounded-xl flex flex-col ${
                    product.category === 'boost' && meta.tier === 'super' ? 'ring-1 ring-amber-500/30' :
                    product.category === 'boost' && meta.tier === 'plus' ? 'ring-1 ring-purple-500/20' :
                    ''
                  }`}>
                    <div className="flex items-start justify-between mb-3">
                      <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                        {meta.emoji ? (
                          <span className="text-xl">{meta.emoji}</span>
                        ) : (
                          <Icon className="w-5 h-5 text-white" />
                        )}
                      </div>
                    </div>
                    <h4 className="text-sm font-semibold text-foreground">{product.name || 'Unnamed Product'}</h4>
                    <p className="text-[10px] text-muted-foreground mt-1 flex-1">{product.description || ''}</p>
                    {meta.quantity && (
                      <Badge variant="outline" className="text-[9px] w-fit mt-1">x{meta.quantity}{meta.unit ? ` ${meta.unit}` : ''}</Badge>
                    )}
                    {meta.duration_minutes && (
                      <Badge variant="outline" className="text-[9px] w-fit mt-1">{meta.duration_minutes} min</Badge>
                    )}
                    {meta.tier && (
                      <Badge 
                        variant="outline" 
                        className={`text-[9px] w-fit mt-1 ${
                          meta.tier === 'super' ? 'border-amber-500/50 text-amber-400' :
                          meta.tier === 'plus' ? 'border-purple-500/50 text-purple-400' :
                          'border-cyan-500/50 text-cyan-400'
                        }`}
                      >
                        {meta.tier.toUpperCase()} TIER
                      </Badge>
                    )}
                    {meta.story_count && (
                      <Badge variant="outline" className="text-[9px] w-fit mt-1">{meta.story_count} stories</Badge>
                    )}
                    <div className="mt-3 space-y-1.5">
                      {product.coinPrice !== null && (
                        <>
                          <Button
                            size="sm"
                            className="w-full text-xs"
                            disabled={!canBuy || purchaseMutation.isPending}
                            onClick={() => purchaseMutation.mutate(product.slug)}
                          >
                            <Coins className="w-3 h-3 mr-1 text-amber-400" />
                            {purchaseMutation.isPending ? 'Purchasing...' : `${product.coinPrice} coins`}
                          </Button>
                          {!canBuy && product.coinPrice !== null && !product.usdPrice && (
                            <p className="text-[9px] text-red-400 mt-1 text-center">Insufficient balance</p>
                          )}
                        </>
                      )}
                      {product.usdPrice ? (
                        <Button
                          size="sm"
                          variant={product.coinPrice !== null ? "outline" : "default"}
                          className="w-full text-xs"
                          disabled={!product.stripePriceId || stripeCheckoutMutation.isPending}
                          onClick={() => {
                            if (product.stripePriceId) {
                              stripeCheckoutMutation.mutate({ priceId: product.stripePriceId, productType: product.category });
                            }
                          }}
                        >
                          <CreditCard className="w-3 h-3 mr-1" />
                          {stripeCheckoutMutation.isPending
                            ? 'Redirecting...'
                            : product.coinPrice !== null
                              ? `or ${formatLocalPrice(product.usdPrice)}`
                              : formatLocalPrice(product.usdPrice)}
                        </Button>
                      ) : null}
                      {product.coinPrice === null && !product.usdPrice && (
                        <Button size="sm" variant="outline" className="w-full text-xs opacity-60" disabled>
                          Price TBD
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="vv-glass-card p-4 rounded-xl">
            <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400" />
              {t('store.credits')}
            </h3>
            <div className="space-y-2">
              {CREDIT_PACKS.map((pack) => {
                const slug = `credit_pack_${pack.credits}`;
                const storeProduct = products?.find(p => p.slug === slug);
                const stripePriceId = storeProduct?.stripePriceId;
                const stripeAvailable = paymentStatus?.providers.some(p => p.name === 'stripe' && p.available);
                return (
                  <div key={pack.id} className="flex items-center justify-between p-2 rounded-lg bg-foreground/5 border border-border">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-amber-400">{pack.credits}</span>
                      <span className="text-xs text-muted-foreground">{t('store.credits').toLowerCase()}</span>
                      {(pack as any).bestValue && (
                        <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-[9px]">Best Value</Badge>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs"
                      disabled={!stripeAvailable || !stripePriceId || stripeCheckoutMutation.isPending}
                      onClick={() => {
                        if (stripePriceId) {
                          stripeCheckoutMutation.mutate({ priceId: stripePriceId, productType: 'coin_pack' });
                        }
                      }}
                    >
                      {stripeCheckoutMutation.isPending ? '...' : (() => {
                        const localCur = getLocalCurrency();
                        if (localCur === 'EUR') return formatCurrency(pack.priceEur, 'EUR');
                        const usdEquiv = pack.priceEur / 0.92;
                        return formatCurrency(convertFromUsd(usdEquiv, localCur), localCur);
                      })()}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="vv-glass-card p-4 rounded-xl">
            <h3 className="text-sm font-semibold text-foreground mb-3">🎁 Digital Gifts</h3>
            <div className="grid grid-cols-2 gap-2">
              {giftsCatalog?.map((gift: any) => (
                <div key={gift.giftId} className="text-center p-2 rounded-lg bg-foreground/5 border border-border">
                  <span className="text-2xl">{gift.emoji}</span>
                  <p className="text-[10px] text-foreground mt-1">{gift.label}</p>
                  <p className="text-[8px] text-muted-foreground mt-0.5 line-clamp-2">{giftDescriptions[gift.giftId] || 'A special gift'}</p>
                  <p className="text-[9px] text-amber-400">{gift.costCredits} credits</p>
                </div>
              ))}
            </div>
          </div>

          {proBadgesEnabled && (
            <div className="vv-glass-card p-4 rounded-xl">
              <h3 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-blue-400" />
                Professional Badges
              </h3>
              <p className="text-[10px] text-muted-foreground mb-4">
                Import career certifications to showcase on your Business profile. {formatCurrency(convertFromUsd(1.99), getLocalCurrency())} / 199 coins each.
              </p>
              <p className="text-[8px] text-muted-foreground/60 mb-3 italic">
                Imported badge. Not verified unless marked Verified by admin.
              </p>
              
              {badgeCatalogLoading ? (
                <div className="grid grid-cols-2 gap-2">
                  {[1,2,3,4].map(i => <div key={i} className="vv-glass-card p-3 rounded-xl animate-pulse h-20" />)}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {(badgeCatalog || []).map((badge: any) => {
                    const ownedBadge = myProBadges?.find((b: any) => b.badgeId === badge.id);
                    const canAfford = (wallet?.balance ?? 0) >= 199;
                    const hasImage = ownedBadge?.evidenceUrl;
                    return (
                      <div key={badge.id} className="vv-glass-card p-3 rounded-xl flex flex-col items-center text-center">
                        <div className="w-10 h-10 rounded-full bg-blue-500/20 border border-blue-400/30 flex items-center justify-center mb-1.5 overflow-hidden">
                          {hasImage ? (
                            <img src={ownedBadge.evidenceUrl} alt={badge.shortName} className="w-full h-full object-cover" />
                          ) : (
                            <Shield className="w-5 h-5 text-blue-300" />
                          )}
                        </div>
                        <p className="text-[11px] font-semibold text-foreground leading-tight">{badge.shortName}</p>
                        <p className="text-[9px] text-muted-foreground mt-0.5">{badge.displayName}</p>
                        <p className="text-[8px] text-muted-foreground/70">{badge.vendor}</p>
                        <div className="mt-2 w-full">
                          {ownedBadge ? (
                            hasImage ? (
                              <Badge className="w-full justify-center bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-[9px]">
                                {ownedBadge.status === 'verified' ? '✓ Verified' : 'Submitted'}
                              </Badge>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="w-full text-[10px] h-7 border-blue-400/30 text-blue-300"
                                onClick={() => {
                                  setUploadTargetBadge({ ...badge, userBadgeId: ownedBadge.id });
                                  setShowProBadgeUpload(true);
                                }}
                              >
                                <Upload className="w-3 h-3 mr-1" /> Upload Badge
                              </Button>
                            )
                          ) : (
                            <Button
                              size="sm"
                              className="w-full text-[10px] h-7"
                              onClick={() => proBadgePurchaseMutation.mutate({ badgeSlug: badge.slug })}
                              disabled={proBadgePurchaseMutation.isPending || !canAfford}
                            >
                              <Coins className="w-3 h-3 mr-1 text-amber-400" /> Import 199
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <Dialog open={showProBadgeUpload} onOpenChange={(open) => {
                setShowProBadgeUpload(open);
                if (!open) {
                  setUploadTargetBadge(null);
                  setProBadgeImageFile(null);
                  setProBadgeImagePreview(null);
                  setProBadgeCredentialUrl('');
                  setProBadgeRightsChecked(false);
                }
              }}>
                <DialogContent className="vv-glass-card border-border max-w-sm">
                  <DialogHeader>
                    <DialogTitle className="text-foreground">Upload Badge Image — {uploadTargetBadge?.shortName}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4 mt-2">
                    <div>
                      <Label className="text-xs text-muted-foreground">Badge Image</Label>
                      <div className="mt-1 flex items-center gap-3">
                        <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-dashed border-border bg-foreground/5 flex items-center justify-center shrink-0">
                          {proBadgeImagePreview ? (
                            <img src={proBadgeImagePreview} alt="Preview" className="w-full h-full object-cover" />
                          ) : (
                            <ImageIcon className="w-6 h-6 text-muted-foreground/40" />
                          )}
                        </div>
                        <div>
                          <label htmlFor="pro-badge-image-upload" className="cursor-pointer">
                            <Button size="sm" variant="outline" className="text-xs cursor-pointer" tabIndex={-1}>
                              <Upload className="w-3 h-3 mr-1" /> Choose Image
                            </Button>
                          </label>
                          <input id="pro-badge-image-upload" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleProBadgeImageSelect} />
                          <p className="text-[9px] text-muted-foreground mt-1">PNG, JPG, or WebP. Max 5MB.</p>
                        </div>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Credential URL (optional)</Label>
                      <Input
                        value={proBadgeCredentialUrl}
                        onChange={(e) => setProBadgeCredentialUrl(e.target.value)}
                        placeholder="https://credly.com/badges/..."
                        className="mt-1 bg-foreground/5 border-border text-foreground text-sm"
                      />
                    </div>
                    <div className="p-2 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                      <label className="flex items-start gap-2 cursor-pointer">
                        <input type="checkbox" checked={proBadgeRightsChecked} onChange={(e) => setProBadgeRightsChecked(e.target.checked)} className="mt-0.5" />
                        <span className="text-[10px] text-yellow-400/90">
                          I have the rights to upload and display this badge.
                        </span>
                      </label>
                    </div>
                    <div className="flex justify-end pt-2 border-t border-border">
                      <Button
                        onClick={() => {
                          if (uploadTargetBadge && proBadgeImageFile) {
                            proBadgeUploadMutation.mutate({
                              badgeId: uploadTargetBadge.userBadgeId,
                              file: proBadgeImageFile,
                              credentialUrl: proBadgeCredentialUrl || undefined,
                              attestedRights: proBadgeRightsChecked,
                            });
                          }
                        }}
                        disabled={!proBadgeImageFile || !proBadgeRightsChecked || proBadgeUploadMutation.isPending}
                        className="text-xs"
                      >
                        {proBadgeUploadMutation.isPending ? 'Uploading...' : 'Submit Badge'}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          )}
        </>
      )}

      {storeTab === 'venues' && (
        <div className="space-y-4">
          <div className="vv-glass-card p-4 rounded-xl">
            <h3 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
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
                  <div key={pkg.id} className="vv-glass-card p-4 rounded-xl border border-border">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <h4 className="text-sm font-semibold text-foreground">{pkg.name}</h4>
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
                      <span className="text-lg font-bold text-foreground">{formatLocalPrice(pkg.priceCents)}</span>
                      <Button
                        size="sm"
                        className="text-xs bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400"
                        onClick={() => {
                          if (!paymentStatus?.providers.some(p => p.name === 'stripe' && p.available)) {
                            toast({ title: "Payment Not Available", description: "Stripe is not configured. Boost purchases require payment setup.", variant: "destructive" });
                          } else {
                            toast({ title: "Coming Soon", description: "Venue boost purchases will be available shortly." });
                          }
                        }}
                      >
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
              <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-cyan-400" />
                Venue Incentive Items
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {products.filter(p => p.purchaser === 'venue').map(product => {
                  const Icon = categoryIcons[product.category] || ShoppingBag;
                  const gradient = categoryColors[product.category] || 'from-gray-500 to-gray-600';
                  let meta: Record<string, any> = {};
                  try { meta = product.metadata ? JSON.parse(product.metadata) : {}; } catch { meta = {}; }
                  return (
                    <div key={product.id} className="vv-glass-card p-4 rounded-xl flex flex-col">
                      <div className="flex items-start justify-between mb-3">
                        <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                          {meta.emoji ? <span className="text-xl">{meta.emoji}</span> : <Icon className="w-5 h-5 text-white" />}
                        </div>
                      </div>
                      <h4 className="text-sm font-semibold text-foreground">{product.name}</h4>
                      <p className="text-[10px] text-muted-foreground mt-1 flex-1">{product.description}</p>
                      <div className="mt-3">
                        {product.usdPrice != null ? (
                          <Button
                            size="sm"
                            className="w-full text-xs"
                            disabled={purchaseMutation.isPending}
                            onClick={() => purchaseMutation.mutate(product.slug)}
                          >
                            {formatLocalPrice(product.usdPrice)}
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

          {venueBadgesEnabled && (
            <>
              <div className="vv-glass-card p-4 rounded-xl" data-testid="store-venue-badges">
                <h3 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                  <Award className="w-4 h-4 text-purple-400" />
                  Collectible Venue Badges
                </h3>
                <p className="text-[10px] text-muted-foreground mb-4">
                  Collect unique badges from your favorite venues. Each badge costs {formatCurrency(convertFromUsd(9.99), getLocalCurrency())} and appears in your Badge Case.
                </p>
                
                {venueBadgesLoading ? (
                  <div className="grid grid-cols-2 gap-3">
                    {[1,2].map(i => <div key={i} className="vv-glass-card p-4 rounded-xl animate-pulse h-32" />)}
                  </div>
                ) : !venueBadgeListings?.length ? (
                  <p className="text-xs text-muted-foreground text-center py-4">No venue badges available yet.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {venueBadgeListings.map((listing: any) => {
                      const alreadyOwned = ownedVenueBadges?.some((b: any) => b.venueBadgeId === listing.id);
                      return (
                        <div key={listing.id} className="vv-glass-card p-3 rounded-xl flex flex-col items-center text-center" data-testid={`venue-badge-list-item-${listing.id}`}>
                          <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-purple-500/30 mb-2 bg-foreground/5 flex items-center justify-center">
                            {listing.imageUrl ? (
                              <img src={listing.imageUrl} alt={listing.title} className="w-full h-full object-cover" />
                            ) : (
                              <Award className="w-8 h-8 text-purple-400/40" />
                            )}
                          </div>
                          <h4 className="text-xs font-semibold text-foreground">{listing.title}</h4>
                          <p className="text-[9px] text-muted-foreground mt-0.5">{listing.venueName}</p>
                          {listing.description && <p className="text-[9px] text-muted-foreground mt-1 line-clamp-2">{listing.description}</p>}
                          <div className="mt-2 w-full">
                            {alreadyOwned ? (
                              <Badge className="w-full justify-center bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-[9px]">Owned</Badge>
                            ) : (
                              <Button
                                size="sm"
                                className="w-full text-[10px] h-7"
                                onClick={() => purchaseVenueBadgeMutation.mutate(listing.id)}
                                disabled={purchaseVenueBadgeMutation.isPending || (wallet?.balance ?? 0) < 10}
                              >
                                <Coins className="w-3 h-3 mr-1 text-amber-400" /> 10 coins
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="vv-glass-card p-4 rounded-xl" data-testid="store-venue-tools">
                <h3 className="text-sm font-semibold text-foreground mb-1 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-cyan-400" />
                  Venue Badge Tools
                </h3>
                {user?.userType !== 'venue' ? (
                  <div className="text-center py-6 border border-dashed border-border rounded-lg mt-2">
                    <Shield className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground">Venue-only tools. Claim your venue to create badges and promotions.</p>
                  </div>
                ) : (
                  <div className="space-y-3 mt-2">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] text-muted-foreground">Create a collectible badge for your venue. Fixed price: {formatCurrency(convertFromUsd(9.99), getLocalCurrency())}</p>
                      <Dialog open={showCreateBadge} onOpenChange={setShowCreateBadge}>
                        <DialogTrigger asChild>
                          <Button size="sm" className="text-xs" data-testid="venue-badge-create">
                            <Upload className="w-3 h-3 mr-1" /> Create Badge
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="vv-glass-card border-border max-w-sm">
                          <DialogHeader>
                            <DialogTitle className="text-foreground">Create Venue Badge</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-4 mt-2">
                            <div>
                              <Label className="text-xs text-muted-foreground">Badge Image</Label>
                              <div className="mt-1 flex items-center gap-3">
                                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-dashed border-border bg-foreground/5 flex items-center justify-center shrink-0">
                                  {badgeImagePreview ? (
                                    <img src={badgeImagePreview} alt="Preview" className="w-full h-full object-cover" />
                                  ) : (
                                    <ImageIcon className="w-6 h-6 text-muted-foreground/40" />
                                  )}
                                </div>
                                <div>
                                  <label htmlFor="badge-image-upload" className="cursor-pointer">
                                    <Button size="sm" variant="outline" className="text-xs cursor-pointer" data-testid="venue-badge-upload" tabIndex={-1}>
                                      <Upload className="w-3 h-3 mr-1" /> Upload Image
                                    </Button>
                                  </label>
                                  <input id="badge-image-upload" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleBadgeImageUpload} />
                                  <p className="text-[9px] text-muted-foreground mt-1">PNG, JPG, WebP. Max 2MB. Square recommended.</p>
                                </div>
                              </div>
                            </div>
                            <div>
                              <Label className="text-xs text-muted-foreground">Title</Label>
                              <Input
                                value={badgeTitle}
                                onChange={(e) => setBadgeTitle(e.target.value.slice(0, 32))}
                                placeholder="e.g., Cafe Milano Badge"
                                className="mt-1 bg-foreground/5 border-border text-foreground text-sm"
                                maxLength={32}
                              />
                              <p className="text-[9px] text-muted-foreground mt-1">{badgeTitle.length}/32</p>
                            </div>
                            <div>
                              <Label className="text-xs text-muted-foreground">Description</Label>
                              <Textarea
                                value={badgeDescription}
                                onChange={(e) => setBadgeDescription(e.target.value.slice(0, 120))}
                                placeholder="A short description of your badge"
                                className="mt-1 bg-foreground/5 border-border text-foreground text-sm min-h-[60px]"
                                maxLength={120}
                              />
                              <p className="text-[9px] text-muted-foreground mt-1">{badgeDescription.length}/120</p>
                            </div>
                            <div className="p-2 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                              <label className="flex items-start gap-2 cursor-pointer">
                                <input type="checkbox" checked={imageConsent} onChange={(e) => setImageConsent(e.target.checked)} className="mt-0.5" />
                                <span className="text-[10px] text-yellow-400/90">
                                  I confirm this image contains no nudity, hate symbols, or illegal content. I own the rights to this image.
                                </span>
                              </label>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-border">
                              <span className="text-sm font-semibold text-foreground">Price: {formatCurrency(convertFromUsd(9.99), getLocalCurrency())}</span>
                              <Button
                                onClick={handleCreateBadgeSubmit}
                                disabled={!badgeTitle.trim() || !badgeImageFile || !imageConsent || createVenueBadgeMutation.isPending}
                                className="text-xs"
                                data-testid="venue-badge-submit"
                              >
                                {createVenueBadgeMutation.isPending ? 'Creating...' : 'Create Listing'}
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>

                    {myVenueBadgeListings && myVenueBadgeListings.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Your Badge Listings</span>
                        {myVenueBadgeListings.map((listing: any) => (
                          <div key={listing.id} className="flex items-center gap-3 p-2 rounded-lg bg-foreground/5 border border-border">
                            <div className="w-10 h-10 rounded-full overflow-hidden border border-purple-500/30 bg-foreground/5 shrink-0">
                              {listing.imageUrl ? (
                                <img src={listing.imageUrl} alt={listing.title} className="w-full h-full object-cover" />
                              ) : (
                                <Award className="w-5 h-5 text-purple-400/40 m-auto mt-2" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium text-foreground truncate">{listing.title}</p>
                              <p className="text-[9px] text-muted-foreground">
                                Status: <span className={listing.status === 'active' ? 'text-emerald-400' : listing.status === 'disabled' ? 'text-yellow-400' : 'text-red-400'}>{listing.status}</span>
                              </p>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              {listing.status === 'active' ? (
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => toggleVenueBadgeMutation.mutate({ id: listing.id, status: 'disabled' })}>
                                  <EyeOff className="w-3 h-3 text-yellow-400" />
                                </Button>
                              ) : listing.status === 'disabled' ? (
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => toggleVenueBadgeMutation.mutate({ id: listing.id, status: 'active' })}>
                                  <Eye className="w-3 h-3 text-emerald-400" />
                                </Button>
                              ) : null}
                              {listing.status !== 'deleted' && (
                                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => deleteVenueBadgeMutation.mutate(listing.id)}>
                                  <Trash2 className="w-3 h-3 text-red-400" />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
      <TooltipCoachmarks tabKey="store" />
    </div>
  );
}
