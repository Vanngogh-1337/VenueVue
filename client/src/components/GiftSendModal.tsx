import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Gift, Loader2, Coins, X } from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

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

export function GiftSendModal({ open, onClose, receiverId, receiverName, conversationId }: GiftSendModalProps) {
  const { toast } = useToast();
  const [selectedGift, setSelectedGift] = useState<GiftItem | null>(null);
  const [confirmStep, setConfirmStep] = useState(false);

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
      toast({ title: 'Gift Sent!', description: `Your gift was delivered to ${receiverName}` });
      handleClose();
    },
    onError: (error: Error) => {
      toast({ title: 'Could not send gift', description: error.message, variant: 'destructive' });
    },
  });

  const handleClose = () => {
    setSelectedGift(null);
    setConfirmStep(false);
    onClose();
  };

  const handleSelectGift = (gift: GiftItem) => {
    setSelectedGift(gift);
    setConfirmStep(true);
  };

  const handleConfirmSend = () => {
    if (!selectedGift) return;
    sendMutation.mutate(selectedGift.giftId);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="sm:max-w-md bg-[var(--surface-1)] border-[var(--border-soft)]">
        <DialogHeader>
          <DialogTitle className="text-[var(--text-1)] flex items-center gap-2">
            <Gift className="h-5 w-5 text-pink-400" />
            {confirmStep ? 'Confirm Gift' : `Send a Gift to ${receiverName}`}
          </DialogTitle>
        </DialogHeader>

        {!confirmStep ? (
          <div className="space-y-3">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-[var(--neon-cyan)]" />
              </div>
            ) : gifts.length === 0 ? (
              <div className="text-center py-8 text-[var(--text-muted)]">
                <Gift className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No gifts available</p>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {gifts.map((gift) => (
                  <button
                    key={gift.giftId}
                    onClick={() => handleSelectGift(gift)}
                    className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 hover:border-[var(--neon-cyan)]/30 transition-all"
                    data-testid={`gift-option-${gift.giftId}`}
                  >
                    <span className="text-3xl">{gift.emoji || '🎁'}</span>
                    <span className="text-[11px] text-[var(--text-1)] font-medium leading-tight text-center">{gift.label}</span>
                    <span className="text-[10px] text-[var(--neon-cyan)] flex items-center gap-0.5">
                      <Coins className="h-3 w-3" />
                      {gift.costCredits}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : selectedGift && (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="w-20 h-20 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
                <span className="text-5xl">{selectedGift.emoji || '🎁'}</span>
              </div>
              <div className="text-center">
                <p className="text-[var(--text-1)] font-semibold text-lg">{selectedGift.label}</p>
                <p className="text-[var(--text-muted)] text-sm mt-1">
                  Send to <span className="text-[var(--text-1)]">{receiverName}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-[var(--neon-cyan)]/10 text-[var(--neon-cyan)] px-3 py-1.5 rounded-full text-sm font-medium">
                <Coins className="h-4 w-4" />
                {selectedGift.costCredits} coins
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => { setConfirmStep(false); setSelectedGift(null); }}
                disabled={sendMutation.isPending}
              >
                Back
              </Button>
              <Button
                className="flex-1 bg-pink-500 hover:bg-pink-600 text-white"
                onClick={handleConfirmSend}
                disabled={sendMutation.isPending}
                data-testid="confirm-send-gift-btn"
              >
                {sendMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Gift className="h-4 w-4 mr-2" />
                )}
                Send Gift
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
