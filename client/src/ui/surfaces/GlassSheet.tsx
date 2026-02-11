import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface GlassSheetProps extends React.HTMLAttributes<HTMLDivElement> {
  strong?: boolean;
}

const GlassSheet = forwardRef<HTMLDivElement, GlassSheetProps>(
  ({ className, strong = false, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'vv-glass-v3 vv-glass-sheet',
        strong && 'vv-glass-strong',
        className
      )}
      data-glass="true"
      {...props}
    >
      {children}
    </div>
  )
);
GlassSheet.displayName = 'GlassSheet';
export { GlassSheet };
export type { GlassSheetProps };
