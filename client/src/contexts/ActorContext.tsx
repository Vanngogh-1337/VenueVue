import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/useAuth';

export interface Actor {
  type: 'user' | 'venue';
  venueId?: number;
  venueName?: string;
}

interface ActorContextType {
  actor: Actor;
  setActor: (actor: Actor) => void;
  resetToUser: () => void;
  availableVenues: Array<{ venueId: number; venueName: string; role: string }>;
  isVenueActor: boolean;
}

const ActorContext = createContext<ActorContextType>({
  actor: { type: 'user' },
  setActor: () => {},
  resetToUser: () => {},
  availableVenues: [],
  isVenueActor: false,
});

export function ActorProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();
  const [actor, setActorState] = useState<Actor>(() => {
    try {
      const stored = localStorage.getItem('vv_acting_as');
      if (stored) return JSON.parse(stored);
    } catch {}
    return { type: 'user' };
  });

  const { data: venueRolesData } = useQuery<{ 
    hasVenueAccess: boolean; 
    memberships?: Array<{ role: string; venueId: number; venueName?: string }> 
  }>({
    queryKey: ['/api/user/venue-roles'],
    queryFn: async () => {
      const res = await fetch('/api/user/venue-roles', { credentials: 'include' });
      if (!res.ok) return { hasVenueAccess: false, memberships: [] };
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const availableVenues = (venueRolesData?.memberships || [])
    .filter(m => m.role === 'owner' || m.role === 'manager' || m.role === 'staff')
    .map(m => ({ venueId: m.venueId, venueName: m.venueName || `Venue #${m.venueId}`, role: m.role }));

  const setActor = useCallback((newActor: Actor) => {
    setActorState(newActor);
    localStorage.setItem('vv_acting_as', JSON.stringify(newActor));
  }, []);

  const resetToUser = useCallback(() => {
    setActor({ type: 'user' });
  }, [setActor]);

  useEffect(() => {
    if (!isAuthenticated) {
      resetToUser();
    }
  }, [isAuthenticated, resetToUser]);

  useEffect(() => {
    if (actor.type === 'venue' && actor.venueId && availableVenues.length > 0) {
      const stillValid = availableVenues.some(v => v.venueId === actor.venueId);
      if (!stillValid) {
        resetToUser();
      }
    }
  }, [actor, availableVenues, resetToUser]);

  return (
    <ActorContext.Provider value={{
      actor,
      setActor,
      resetToUser,
      availableVenues,
      isVenueActor: actor.type === 'venue',
    }}>
      {children}
    </ActorContext.Provider>
  );
}

export function useActor() {
  return useContext(ActorContext);
}
