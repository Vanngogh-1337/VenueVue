import { Zap, MapPin, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";

interface PromotedVenueCardProps {
  boost: {
    id: number;
    venueId: number;
    promoTitle: string;
    promoDetails: string | null;
    promoType: string;
    mode: string;
  };
  venue?: {
    id: number;
    name: string;
    location: string;
    imageUrl: string | null;
    activeUsers: number | null;
  };
}

const promoTypeEmojis: Record<string, string> = {
  EARLY_ENTRY: '🎟️',
  '2FOR1': '🍹',
  FREE_SOFT_DRINK: '🥤',
  VIP_WRISTBAND: '👑',
  FEATURED_TONIGHTS_LOOK: '✨',
  CUSTOM: '📣',
};

export default function PromotedVenueCard({ boost, venue }: PromotedVenueCardProps) {
  const [, setLocation] = useLocation();

  return (
    <div className="vv-glass-card rounded-xl overflow-hidden border border-amber-500/20 relative">
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500" />
      <div className="p-4">
        <div className="flex items-center justify-between mb-2">
          <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-[9px] flex items-center gap-1">
            <Zap className="w-2.5 h-2.5" />
            Promoted
          </Badge>
          <span className="text-lg">{promoTypeEmojis[boost.promoType] || '📣'}</span>
        </div>
        <h3 className="text-sm font-semibold text-white mb-1">{boost.promoTitle}</h3>
        {boost.promoDetails && (
          <p className="text-[10px] text-muted-foreground mb-2">{boost.promoDetails}</p>
        )}
        {venue && (
          <div className="flex items-center justify-between mt-3">
            <div className="flex items-center gap-2">
              {venue.imageUrl && (
                <img src={venue.imageUrl} alt={venue.name} className="w-8 h-8 rounded-lg object-cover" />
              )}
              <div>
                <p className="text-xs font-medium text-white">{venue.name}</p>
                <p className="text-[9px] text-muted-foreground flex items-center gap-0.5">
                  <MapPin className="w-2.5 h-2.5" />
                  {venue.location}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              className="text-xs bg-gradient-to-r from-amber-500/30 to-orange-500/30 border border-amber-500/40 hover:from-amber-500/40 hover:to-orange-500/40"
              onClick={() => setLocation(`/venue/${venue.id}`)}
            >
              Visit
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
