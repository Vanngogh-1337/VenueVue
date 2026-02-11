import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface GlassNavProps extends React.HTMLAttributes<HTMLElement> {
  capsule?: boolean;
}

const GlassNav = forwardRef<HTMLElement, GlassNavProps>(
  ({ className, capsule = false, children, ...props }, ref) => (
    <nav
      ref={ref}
      className={cn(
        'vv-glass-v3 vv-glass-nav',
        capsule && 'vv-nav-capsule',
        className
      )}
      data-glass="true"
      {...props}
    >
      {children}
    </nav>
  )
);
GlassNav.displayName = 'GlassNav';
export { GlassNav };
export type { GlassNavProps };
