import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [wasOffline, setWasOffline] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (wasOffline) {
        queryClient.invalidateQueries();
        setTimeout(() => setWasOffline(false), 3000);
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      setWasOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [wasOffline, queryClient]);

  if (isOnline && !wasOffline) return null;

  return (
    <div className={`fixed top-0 left-0 right-0 z-50 px-4 py-2 text-center text-sm font-medium transition-all duration-300 ${
      isOnline 
        ? 'bg-emerald-500/90 text-white backdrop-blur-sm' 
        : 'bg-red-500/90 text-white backdrop-blur-sm'
    }`}>
      {isOnline ? 'Back online — refreshing data...' : 'You are offline — some features may not work'}
    </div>
  );
}

export { OfflineBanner };
