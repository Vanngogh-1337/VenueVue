import { useQuery } from "@tanstack/react-query";
import { Gift, ArrowLeft } from "lucide-react";
import { Link } from "wouter";

interface ReceivedGift {
  id: number;
  senderId: number;
  giftId: string;
  costCredits: number;
  createdAt: string;
  conversationId: string | null;
  senderUsername: string;
  senderDisplayName: string | null;
  senderAvatar: string | null;
  giftLabel: string;
  giftEmoji: string;
}

export default function GiftBox() {
  const { data: gifts, isLoading } = useQuery<ReceivedGift[]>({
    queryKey: ['/api/gifts/received'],
  });

  return (
    <div className="min-h-screen pb-20">
      <div className="sticky top-0 z-40 bg-gradient-to-b from-black/90 to-black/70 backdrop-blur-md border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/profile">
            <button className="p-2 rounded-full hover:bg-white/10 transition-colors">
              <ArrowLeft className="w-5 h-5 text-white" />
            </button>
          </Link>
          <Gift className="w-5 h-5 text-amber-400" />
          <h1 className="text-lg font-semibold text-white">Gift Box</h1>
          {gifts && <span className="text-xs text-gray-400 ml-auto">{gifts.length} gifts</span>}
        </div>
      </div>

      <div className="px-4 py-4 space-y-3">
        {isLoading && (
          <div className="space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="h-20 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        )}

        {!isLoading && (!gifts || gifts.length === 0) && (
          <div className="text-center py-16">
            <Gift className="w-12 h-12 text-gray-600 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">No gifts yet</p>
            <p className="text-gray-500 text-xs mt-1">Gifts you receive will appear here</p>
          </div>
        )}

        {gifts?.map((gift) => (
          <div
            key={gift.id}
            className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/8 transition-colors"
          >
            <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-amber-500/20 to-orange-500/20 flex items-center justify-center text-2xl">
              {gift.giftEmoji || '🎁'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-white truncate">
                  {gift.giftLabel || gift.giftId}
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                From{' '}
                <Link href={`/user/${gift.senderId}`}>
                  <span className="text-primary hover:underline cursor-pointer">
                    {gift.senderDisplayName || gift.senderUsername}
                  </span>
                </Link>
              </p>
              <p className="text-[10px] text-gray-500 mt-0.5">
                {new Date(gift.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div className="text-xs text-amber-400/60">{gift.costCredits} ✨</div>
          </div>
        ))}
      </div>
    </div>
  );
}
