import { forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface GlassSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  strength?: 'default' | 'strong' | 'subtle';
  neonEdge?: boolean;
  trimFrame?: boolean;
  as?: 'div' | 'section' | 'aside' | 'main';
}

const GlassSurface = forwardRef<HTMLDivElement, GlassSurfaceProps>(
  ({ className, strength = 'default', neonEdge = false, trimFrame = false, children, as: Tag = 'div', ...props }, ref) => {
    const strengthClass = {
      default: 'vv-glass-v3',
      strong: 'vv-glass-v3 vv-glass-panel',
      subtle: 'vv-glass-subtle',
    }[strength];

    return (
      <Tag
        ref={ref as any}
        className={cn(
          strengthClass,
          neonEdge && 'vv-neon-edge',
          trimFrame && 'vv-trim-frame',
          className
        )}
        data-glass={strength !== 'subtle' ? 'true' : undefined}
        {...props}
      >
        {children}
      </Tag>
    );
  }
);
GlassSurface.displayName = 'GlassSurface';
export { GlassSurface };
export type { GlassSurfaceProps };
