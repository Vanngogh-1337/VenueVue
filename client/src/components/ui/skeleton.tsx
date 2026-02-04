import { cn } from "@/lib/utils"

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular';
  width?: number | string;
  height?: number | string;
}

function Skeleton({
  className,
  variant = 'rectangular',
  width,
  height,
  style,
  ...props
}: SkeletonProps) {
  const variantClasses = {
    text: 'rounded-md h-4',
    circular: 'rounded-full',
    rectangular: 'rounded-lg',
  };

  return (
    <div
      className={cn(
        "animate-pulse bg-gradient-to-r from-[hsl(225,14%,15%)] via-[hsl(225,14%,22%)] to-[hsl(225,14%,15%)] bg-[length:200%_100%]",
        variantClasses[variant],
        className
      )}
      style={{ width, height, ...style }}
      aria-busy="true"
      aria-label="Loading..."
      {...props}
    />
  )
}

const SkeletonPresets = {
  venueCard: () => (
    <div className="vv-glass--card p-0 overflow-hidden">
      <Skeleton variant="rectangular" height={180} className="rounded-t-[1.25rem] rounded-b-none w-full" />
      <div className="p-4 space-y-3">
        <Skeleton variant="text" width="60%" height={20} />
        <Skeleton variant="text" width="100%" height={14} />
        <Skeleton variant="text" width="40%" height={14} />
      </div>
    </div>
  ),
  
  eventCard: () => (
    <div className="vv-glass--card p-0 overflow-hidden">
      <Skeleton variant="rectangular" height={140} className="rounded-t-[1.25rem] rounded-b-none w-full" />
      <div className="p-4 space-y-2">
        <Skeleton variant="text" width="80%" height={18} />
        <Skeleton variant="text" width="50%" height={14} />
      </div>
    </div>
  ),
  
  profileCard: () => (
    <div className="vv-glass--card p-4 flex items-center gap-4">
      <Skeleton variant="circular" width={56} height={56} />
      <div className="flex-1 space-y-2">
        <Skeleton variant="text" width="60%" height={18} />
        <Skeleton variant="text" width="40%" height={14} />
      </div>
    </div>
  ),
  
  storyCircle: () => (
    <div className="flex flex-col items-center gap-2">
      <Skeleton variant="circular" width={68} height={68} />
      <Skeleton variant="text" width={48} height={12} />
    </div>
  ),
  
  listItem: () => (
    <div className="flex items-center gap-3 p-3">
      <Skeleton variant="rectangular" width={48} height={48} className="rounded-lg" />
      <div className="flex-1 space-y-2">
        <Skeleton variant="text" width="70%" height={16} />
        <Skeleton variant="text" width="50%" height={12} />
      </div>
    </div>
  ),
};

export { Skeleton, SkeletonPresets }
