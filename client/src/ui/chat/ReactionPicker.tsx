import { useRef, useEffect } from 'react';
import { SAFE_REACTION_EMOJIS } from '@shared/schema';

interface ReactionPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  position: 'above' | 'below';
  align: 'left' | 'right';
}

export function ReactionPicker({ onSelect, onClose, position, align }: ReactionPickerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('touchstart', handler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('touchstart', handler);
    };
  }, [onClose]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  return (
    <div
      ref={ref}
      data-testid="reaction-picker"
      className={`absolute z-50 ${position === 'above' ? 'bottom-full mb-2' : 'top-full mt-2'} ${align === 'right' ? 'right-0' : 'left-0'}`}
      style={{
        animation: prefersReduced ? 'none' : 'reactionPickerIn 0.15s ease-out',
      }}
    >
      <div
        className="flex items-center gap-1 px-2 py-1.5 rounded-full"
        style={{
          background: 'rgba(15, 20, 30, 0.92)',
          backdropFilter: 'blur(18px)',
          border: '1px solid rgba(45, 226, 230, 0.25)',
          boxShadow: '0 4px 24px rgba(0, 0, 0, 0.5), 0 0 12px rgba(45, 226, 230, 0.1)',
        }}
      >
        {SAFE_REACTION_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            data-testid={`react-pick-${emoji}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(emoji);
            }}
            className="text-xl p-1.5 rounded-full transition-transform hover:scale-125 active:scale-95 hover:bg-white/10 focus:outline-none"
            style={{
              transition: prefersReduced ? 'none' : 'transform 0.12s ease',
            }}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
