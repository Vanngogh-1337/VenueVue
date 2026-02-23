import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Loader2, Coins, X } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';

interface GiftItem {
  id: number;
  giftId: string;
  label: string;
  costCredits: number;
  emoji: string | null;
  isRomance: boolean;
  modeAllowlist: string[] | null;
}

interface GiftSendModalProps {
  open: boolean;
  onClose: () => void;
  receiverId: number;
  receiverName: string;
  conversationId?: string | null;
}

type PriceTier = 'all' | 'budget' | 'standard' | 'premium';

const PRICE_TIERS = {
  budget: { label: '💰 Budget', min: 0, max: 20 },
  standard: { label: '⭐ Standard', min: 21, max: 50 },
  premium: { label: '💎 Premium', min: 51, max: Infinity },
};

export function GiftSendModal({ 
  open, 
  onClose, 
  receiverId, 
  receiverName, 
  conversationId 
}: GiftSendModalProps) {
  const { toast } = useToast();
  const [selectedGift, setSelectedGift] = useState<GiftItem | null>(null);
  const [activeFilter, setActiveFilter] = useState<PriceTier>('all');
  const [isAnimatingIn, setIsAnimatingIn] = useState(false);

  const { data: gifts = [], isLoading } = useQuery<GiftItem[]>({
    queryKey: ['/api/gifts/catalog'],
    enabled: open,
  });

  const sendMutation = useMutation({
    mutationFn: async (giftId: string) => {
      const body: Record<string, any> = { giftId, receiverId };
      if (conversationId) body.conversationId = conversationId;
      const res = await apiRequest('POST', '/api/gifts/send', body);
      return res.json();
    },
    onSuccess: () => {
      toast({ 
        title: 'Gift Sent!', 
        description: `Your gift was delivered to ${receiverName}` 
      });
      handleClose();
    },
    onError: (error: Error) => {
      toast({ 
        title: 'Could not send gift', 
        description: error.message, 
        variant: 'destructive' 
      });
    },
  });

  useEffect(() => {
    if (open) {
      setIsAnimatingIn(true);
    } else {
      setIsAnimatingIn(false);
    }
  }, [open]);

  const handleClose = () => {
    setSelectedGift(null);
    setActiveFilter('all');
    onClose();
  };

  const getFilteredGifts = () => {
    if (activeFilter === 'all') {
      return gifts;
    }

    const tier = PRICE_TIERS[activeFilter];
    return gifts.filter(
      gift => gift.costCredits >= tier.min && gift.costCredits <= tier.max
    );
  };

  const filteredGifts = getFilteredGifts();

  const handleConfirmSend = () => {
    if (!selectedGift) return;
    sendMutation.mutate(selectedGift.giftId);
  };

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className={`fixed inset-0 bg-black/40 backdrop-blur-sm z-40 transition-opacity duration-300 ${
            isAnimatingIn ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={handleClose}
          style={{ pointerEvents: isAnimatingIn ? 'auto' : 'none' }}
        />
      )}

      {/* Bottom Sheet */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-50 transition-transform duration-300 ease-out ${
          isAnimatingIn ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="bg-[#0a0a1a]/95 backdrop-blur-xl border-t border-white/10 rounded-t-2xl shadow-2xl max-h-[90vh] flex flex-col">
          {/* Drag Handle */}
          <div className="flex justify-center pt-3 pb-2">
            <div className="h-1 w-12 bg-white/20 rounded-full" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
            <h2 className="text-white font-semibold text-base">
              Send a Gift to {receiverName}
            </h2>
            <button
              onClick={handleClose}
              className="text-white/50 hover:text-white transition-colors p-1"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-[var(--neon-cyan)]" />
              </div>
            ) : gifts.length === 0 ? (
              <div className="text-center py-12 px-4 text-white/50">
                <p className="text-sm">No gifts available</p>
              </div>
            ) : (
              <div className="px-4 py-4 space-y-4">
                {/* Filter Tabs */}
                <div className="flex gap-2 overflow-x-auto pb-2">
                  <button
                    onClick={() => { setActiveFilter('all'); setSelectedGift(null); }}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                      activeFilter === 'all'
                        ? 'bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border border-[var(--neon-cyan)]/50'
                        : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10'
                    }`}
                  >
                    All
                  </button>
                  {(Object.keys(PRICE_TIERS) as PriceTier[]).map((tier) => {
                    const tierConfig = PRICE_TIERS[tier];
                    const count = gifts.filter(
                      g => g.costCredits >= tierConfig.min && g.costCredits <= tierConfig.max
                    ).length;
                    return (
                      <button
                        key={tier}
                        onClick={() => { setActiveFilter(tier); setSelectedGift(null); }}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                          activeFilter === tier
                            ? 'bg-[var(--neon-cyan)]/20 text-[var(--neon-cyan)] border border-[var(--neon-cyan)]/50'
                            : 'bg-white/5 text-white/60 border border-white/10 hover:bg-white/10'
                        }`}
                      >
                        {tierConfig.label} ({count})
                      </button>
                    );
                  })}
                </div>

                {/* Gifts Grid */}
                {filteredGifts.length === 0 ? (
                  <div className="text-center py-8 text-white/50">
                    <p className="text-sm">No gifts in this price tier</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-1.5">
                    {filteredGifts.map((gift) => (
                      <button
                        key={gift.giftId}
                        onClick={() => setSelectedGift(gift)}
                        className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-all ${
                          selectedGift?.giftId === gift.giftId
                            ? 'bg-[var(--neon-cyan)]/20 border-2 border-[var(--neon-cyan)]'
                            : 'bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20'
                        }`}
                        data-testid={`gift-option-${gift.giftId}`}
                      >
                        <span className="text-2xl leading-none">
                          {gift.emoji}
                        </span>
                        <span className="text-[9px] text-white leading-tight text-center line-clamp-2 font-medium px-0.5">
                          {gift.label}
                        </span>
                        <span className="text-[8px] text-[var(--neon-cyan)] flex items-center gap-0.5 leading-none">
                          <Coins className="h-2.5 w-2.5" />
                          {gift.costCredits}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Confirmation Bar */}
          {selectedGift && (
            <div className="border-t border-white/5 bg-white/2.5 px-4 py-3 space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-white/5 border border-white/10">
                <span className="text-2xl">{selectedGift.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-white truncate">
                    {selectedGift.label}
                  </p>
                  <p className="text-xs text-white/60">
                    {selectedGift.costCredits} coins
                  </p>
                </div>
                <div className="text-[var(--neon-cyan)] font-semibold text-sm">
                  <Coins className="h-4 w-4" />
                </div>
              </div>

              <Button
                onClick={handleConfirmSend}
                disabled={sendMutation.isPending}
                className="w-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white font-semibold h-10"
                data-testid="confirm-send-gift-btn"
              >
                {sendMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>Send {selectedGift.emoji} {selectedGift.label} - {selectedGift.costCredits} coins</>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
