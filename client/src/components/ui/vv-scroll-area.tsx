import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface VVScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  maxHeight?: string;
}

const VVScrollArea = forwardRef<HTMLDivElement, VVScrollAreaProps>(
  ({ className, maxHeight, style, children, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn('overflow-y-auto overflow-x-hidden', className)}
        style={{
          WebkitOverflowScrolling: 'touch',
          overscrollBehavior: 'contain',
          scrollbarGutter: 'stable',
          maxHeight: maxHeight || undefined,
          minHeight: 0,
          ...style,
        }}
        {...props}
      >
        {children}
      </div>
    );
  }
);
VVScrollArea.displayName = 'VVScrollArea';

export { VVScrollArea };
