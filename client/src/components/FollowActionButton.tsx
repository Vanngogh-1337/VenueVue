import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { UserPlus, UserCheck, Clock, Ban, MoreHorizontal, Flag, UserMinus, Loader2 } from 'lucide-react';
import { useFollowStatus } from '@/hooks/useFollowStatus';

interface FollowActionButtonProps {
  targetUserId: number | null | undefined;
  size?: 'sm' | 'default' | 'lg' | 'icon';
  variant?: 'default' | 'outline' | 'ghost';
  compact?: boolean;
  showMenu?: boolean;
  className?: string;
}

export function FollowActionButton({
  targetUserId,
  size = 'sm',
  variant = 'outline',
  compact = false,
  showMenu = true,
  className = '',
}: FollowActionButtonProps) {
  const {
    relationship,
    followId,
    contactAccepted,
    isLoading,
    isPending,
    follow,
    unfollow,
    accept,
    decline,
    block,
    report,
  } = useFollowStatus(targetUserId);

  const [reportReason, setReportReason] = useState('');
  const [showReportDialog, setShowReportDialog] = useState(false);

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
      <div className={`flex items-center gap-1 ${className}`}>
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
        {showMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7">
                <MoreHorizontal className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="vv-glass border-white/10 z-50" sideOffset={4}>
              <DropdownMenuItem onClick={unfollow} className="text-destructive cursor-pointer">
                <UserMinus className="h-3 w-3 mr-2" /> Cancel Request
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    );
  }

  if (relationship === 'following') {
    return (
      <div className={`flex items-center gap-1 ${className}`}>
        <Button
          size={size}
          variant="outline"
          className={`text-cyan-400 border-cyan-400/30 ${className}`}
        >
          <UserCheck className="h-3 w-3 mr-1" />
          {!compact && 'Following'}
        </Button>
        {showMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon" variant="ghost" className="h-7 w-7">
                <MoreHorizontal className="h-3 w-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="vv-glass border-white/10 z-50" sideOffset={4}>
              <DropdownMenuItem onClick={unfollow} className="cursor-pointer">
                <UserMinus className="h-3 w-3 mr-2" /> Unfollow
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={block} className="text-destructive cursor-pointer">
                <Ban className="h-3 w-3 mr-2" /> Block
              </DropdownMenuItem>
              {contactAccepted && (
                <DropdownMenuItem
                  onClick={() => report('inappropriate')}
                  className="text-destructive cursor-pointer"
                >
                  <Flag className="h-3 w-3 mr-2" /> Report
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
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
