import { type ReactNode } from 'react';
import { useScrollHint } from '@/hooks/useScrollHint';
import { ChevronRight } from 'lucide-react';

interface ScrollHintWrapperProps {
  children: ReactNode;
  scrollRef: React.RefObject<HTMLElement | null>;
  className?: string;
  hintTestId?: string;
}

export function ScrollHintWrapper({ children, scrollRef, className = '', hintTestId }: ScrollHintWrapperProps) {
  const { canScrollLeft, canScrollRight } = useScrollHint(scrollRef);

  return (
    <div className={`relative ${className}`}>
      {children}

      {canScrollLeft && (
        <div
          className="absolute left-0 top-0 bottom-0 w-8 pointer-events-none z-10"
          style={{
            background: 'linear-gradient(to right, hsla(225, 20%, 8%, 0.8), transparent)',
          }}
        />
      )}

      {canScrollRight && (
        <div
          className="absolute right-0 top-0 bottom-0 w-8 pointer-events-none z-10 flex items-center justify-end"
          style={{
            background: 'linear-gradient(to left, hsla(225, 20%, 8%, 0.8), transparent)',
          }}
          {...(hintTestId ? { 'data-testid': hintTestId } : {})}
        >
          <ChevronRight className="h-4 w-4 text-white/40 mr-0.5 animate-pulse" />
        </div>
      )}
    </div>
  );
}
