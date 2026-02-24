import { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface GiftReceivedOverlayProps {
  gift: { emoji: string; label: string; senderName: string } | null;
  onDismiss: () => void;
}

export function GiftReceivedOverlay({ gift, onDismiss }: GiftReceivedOverlayProps) {
  useEffect(() => {
    if (!gift) return;
    const soft = setTimeout(onDismiss, 4000);
    const hard = setTimeout(() => {
      try { onDismiss(); } catch (e) { console.error('[GiftOverlay] dismiss failed', e); }
    }, 6500);
    return () => { clearTimeout(soft); clearTimeout(hard); };
  }, [gift, onDismiss]);

  if (!gift) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md"
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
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
        <button
          onClick={onDismiss}
          className="mt-4 text-white/40 text-xs underline underline-offset-2 hover:text-white/60 transition-colors"
          aria-label="Dismiss gift notification"
        >
          Dismiss
        </button>
      </div>
    </div>,
    document.body
  );
}
