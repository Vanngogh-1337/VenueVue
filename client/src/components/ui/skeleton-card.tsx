function SkeletonCard({ lines = 3, showAvatar = false }: { lines?: number; showAvatar?: boolean }) {
  return (
    <div className="animate-pulse rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
      {showAvatar && (
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-full bg-white/10" />
          <div className="flex-1">
            <div className="h-4 w-24 rounded bg-white/10 mb-1" />
            <div className="h-3 w-16 rounded bg-white/10" />
          </div>
        </div>
      )}
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className={`h-3 rounded bg-white/10 mb-2 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

function SkeletonGrid({ count = 6, showAvatar = false }: { count?: number; showAvatar?: boolean }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} showAvatar={showAvatar} />
      ))}
    </div>
  );
}

export { SkeletonCard, SkeletonGrid };
