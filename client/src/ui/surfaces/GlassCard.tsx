import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  strength?: 'default' | 'strong';
  neonEdge?: boolean;
}

const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, strength = 'default', neonEdge = false, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'vv-glass-v3 vv-glass-card',
        strength === 'strong' && 'vv-glass-panel',
        neonEdge && 'vv-neon-edge',
        className
      )}
      data-glass="true"
      data-testid="glass-card"
      {...props}
    >
      {children}
    </div>
  )
);
GlassCard.displayName = 'GlassCard';
export { GlassCard };
export type { GlassCardProps };
