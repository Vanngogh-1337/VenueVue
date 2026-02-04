import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface RGBHaloProps {
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  duration?: number;
  className?: string;
  glowClassName?: string;
}

export function RGBHalo({ 
  children, 
  size = 'md',
  duration = 12,
  className,
  glowClassName
}: RGBHaloProps) {
  const sizeClasses = {
    sm: 'halo-glow--sm',
    md: '',
    lg: 'halo-glow--lg'
  };

  return (
    <div 
      className={cn('halo-container', className)} 
      style={{ '--halo-duration': `${duration}s` } as React.CSSProperties}
    >
      <div 
        className={cn('halo-glow', sizeClasses[size], glowClassName)} 
        aria-hidden="true" 
      />
      <div className="halo-content">{children}</div>
    </div>
  );
}

export default RGBHalo;
