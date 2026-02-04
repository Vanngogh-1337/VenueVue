import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface EmptyStateAction {
  label: string;
  onClick: () => void;
  variant?: 'default' | 'secondary' | 'outline' | 'ghost';
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
  className,
  size = 'md',
}: EmptyStateProps) {
  const sizeClasses = {
    sm: {
      container: 'py-8 px-4',
      icon: 'text-3xl mb-3',
      title: 'text-base',
      description: 'text-sm',
    },
    md: {
      container: 'py-12 px-6',
      icon: 'text-5xl mb-4',
      title: 'text-lg',
      description: 'text-sm',
    },
    lg: {
      container: 'py-16 px-8',
      icon: 'text-6xl mb-5',
      title: 'text-xl',
      description: 'text-base',
    },
  };

  const sizes = sizeClasses[size];

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        sizes.container,
        className
      )}
      role="status"
    >
      {icon && (
        <div className={cn('text-muted-foreground opacity-60', sizes.icon)}>
          {icon}
        </div>
      )}
      <h3 className={cn('font-semibold text-foreground mb-1', sizes.title)}>
        {title}
      </h3>
      {description && (
        <p className={cn('text-muted-foreground max-w-sm mb-4', sizes.description)}>
          {description}
        </p>
      )}
      {(action || secondaryAction) && (
        <div className="flex items-center gap-3 mt-2">
          {action && (
            <Button
              onClick={action.onClick}
              variant={action.variant || 'default'}
              size={size === 'sm' ? 'sm' : 'default'}
            >
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              onClick={secondaryAction.onClick}
              variant={secondaryAction.variant || 'outline'}
              size={size === 'sm' ? 'sm' : 'default'}
            >
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export const EmptyStatePresets = {
  noVenues: (onAction?: () => void) => (
    <EmptyState
      icon="🏢"
      title="No venues found"
      description="We couldn't find any venues matching your criteria. Try adjusting your filters or explore nearby areas."
      action={onAction ? { label: "Explore All Venues", onClick: onAction } : undefined}
    />
  ),

  noEvents: (onAction?: () => void) => (
    <EmptyState
      icon="🎉"
      title="No events yet"
      description="There are no upcoming events at this venue. Check back later or follow the venue for updates."
      action={onAction ? { label: "Browse Events", onClick: onAction } : undefined}
    />
  ),

  noMessages: () => (
    <EmptyState
      icon="💬"
      title="No messages yet"
      description="Start a conversation by waving at someone or sending a message."
    />
  ),

  noResults: (query?: string) => (
    <EmptyState
      icon="🔍"
      title="No results found"
      description={query ? `We couldn't find anything matching "${query}".` : "Try a different search term."}
    />
  ),

  error: (onRetry?: () => void) => (
    <EmptyState
      icon="⚠️"
      title="Something went wrong"
      description="We encountered an error loading this content. Please try again."
      action={onRetry ? { label: "Retry", onClick: onRetry } : undefined}
    />
  ),

  offline: (onRetry?: () => void) => (
    <EmptyState
      icon="📡"
      title="You're offline"
      description="Check your internet connection and try again."
      action={onRetry ? { label: "Retry", onClick: onRetry } : undefined}
    />
  ),
};

export default EmptyState;
