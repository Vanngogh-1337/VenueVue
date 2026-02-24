import { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface MatchCelebrationOverlayProps {
  match: { userName: string; userPhoto?: string | null; mode: string } | null;
  onDismiss: () => void;
}

export function MatchCelebrationOverlay({ match, onDismiss }: MatchCelebrationOverlayProps) {
  useEffect(() => {
    if (!match) return;
    const soft = setTimeout(onDismiss, 5000);
    const hard = setTimeout(() => {
      try { onDismiss(); } catch (e) { console.error('[MatchOverlay] dismiss failed', e); }
    }, 7000);
    return () => { clearTimeout(soft); clearTimeout(hard); };
  }, [match, onDismiss]);

  if (!match) return null;

  const isDating = match.mode === 'dating';
  const title = isDating ? "It's a Match! 💕" : "New Connection! 🤝";
  const subtitle = isDating 
    ? `You and ${match.userName} liked each other!`
    : `You connected with ${match.userName}!`;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md"
      onClick={onDismiss}
      role="dialog"
      aria-modal="true"
      data-testid="match-celebration-overlay"
    >
      <div className="flex flex-col items-center gap-6 animate-in zoom-in-75 duration-500 px-8">
        <div className="text-6xl" style={{ filter: 'drop-shadow(0 0 30px rgba(236, 72, 153, 0.6))' }}>
          {isDating ? '💕' : '🤝'}
        </div>
        {match.userPhoto && (
          <div className="w-24 h-24 rounded-full border-4 border-pink-400 overflow-hidden shadow-lg shadow-pink-500/30">
            <img src={match.userPhoto} alt={match.userName} className="w-full h-full object-cover" />
          </div>
        )}
        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-rose-400">
          {title}
        </h2>
        <p className="text-white/80 text-center">{subtitle}</p>
        <button
          onClick={onDismiss}
          className="mt-4 text-white/40 text-xs underline underline-offset-2 hover:text-white/60 transition-colors"
          aria-label="Dismiss match notification"
        >
          Dismiss
        </button>
      </div>
    </div>,
    document.body
  );
}
