import { Button } from '@/components/ui/button';
import { UserPlus, UserCheck, Clock, Ban, Loader2 } from 'lucide-react';
import { useFollowStatus } from '@/hooks/useFollowStatus';

interface FollowActionButtonProps {
  targetUserId: number | null | undefined;
  size?: 'sm' | 'default' | 'lg' | 'icon';
  variant?: 'default' | 'outline' | 'ghost';
  compact?: boolean;
  className?: string;
}

export function FollowActionButton({
  targetUserId,
  size = 'sm',
  variant = 'outline',
  compact = false,
  className = '',
}: FollowActionButtonProps) {
  const {
    relationship,
    followId,
    isLoading,
    isPending,
    follow,
    unfollow,
    accept,
    decline,
    block,
  } = useFollowStatus(targetUserId);

  if (isLoading) {
    return (
      <Button size={size} variant={variant} disabled className={className}>
        <Loader2 className="h-3 w-3 animate-spin" />
      </Button>
    );
  }

  if (relationship === 'blocked') {
    return (
      <Button size={size} variant="outline" disabled className={`opacity-50 ${className}`}>
        <Ban className="h-3 w-3 mr-1" />
        {!compact && 'Blocked'}
      </Button>
    );
  }

  if (relationship === 'incoming_request' && followId) {
    return (
      <div className={`flex items-center gap-1 ${className}`}>
        <Button
          size={size}
          variant="default"
          onClick={() => accept(followId)}
          disabled={isPending}
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          <UserCheck className="h-3 w-3 mr-1" />
          {!compact && 'Accept'}
        </Button>
        <Button
          size={size}
          variant="ghost"
          onClick={() => decline(followId)}
          disabled={isPending}
          className="text-muted-foreground hover:text-destructive"
        >
          {compact ? '✕' : 'Decline'}
        </Button>
      </div>
    );
  }

  if (relationship === 'requested') {
    return (
      <Button
        size={size}
        variant="outline"
        disabled
        className={`text-amber-400 border-amber-400/30 ${className}`}
        title="Waiting for approval"
      >
        <Clock className="h-3 w-3 mr-1" />
        {!compact && 'Requested'}
      </Button>
    );
  }

  if (relationship === 'following') {
    return (
      <Button
        size={size}
        variant="outline"
        className={`text-cyan-400 border-cyan-400/30 ${className}`}
      >
        <UserCheck className="h-3 w-3 mr-1" />
        {!compact && 'Following'}
      </Button>
    );
  }

  return (
    <Button
      size={size}
      variant={variant}
      onClick={follow}
      disabled={isPending}
      className={`press-scale ${className}`}
    >
      {isPending ? (
        <Loader2 className="h-3 w-3 animate-spin mr-1" />
      ) : (
        <UserPlus className="h-3 w-3 mr-1" />
      )}
      {!compact && 'Follow'}
    </Button>
  );
}
