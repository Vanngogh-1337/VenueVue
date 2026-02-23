import { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface GiftReceivedOverlayProps {
  gift: { emoji: string; label: string; senderName: string } | null;
  onDismiss: () => void;
}

export function GiftReceivedOverlay({ gift, onDismiss }: GiftReceivedOverlayProps) {
  useEffect(() => {
    if (!gift) return;
    const timer = setTimeout(onDismiss, 4000);
    return () => clearTimeout(timer);
  }, [gift, onDismiss]);

  if (!gift) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md"
      onClick={onDismiss}
      data-testid="gift-received-overlay"
    >
      <div className="flex flex-col items-center gap-4 animate-in zoom-in-75 duration-500">
        <div className="text-8xl animate-bounce drop-shadow-2xl" style={{ filter: 'drop-shadow(0 0 20px rgba(255, 200, 0, 0.6))' }}>
          {gift.emoji}
        </div>
        <h2 className="text-2xl font-bold text-amber-300 tracking-wide" style={{ textShadow: '0 0 20px rgba(255, 200, 0, 0.4)' }}>
          {gift.label}
        </h2>
        <p className="text-white/70 text-sm">From {gift.senderName}</p>
        <p className="text-white/40 text-xs mt-4">Tap anywhere to dismiss</p>
      </div>
    </div>,
    document.body
  );
}
