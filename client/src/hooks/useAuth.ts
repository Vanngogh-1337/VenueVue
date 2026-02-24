import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useEffect } from "react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useBeaconStore } from "@/lib/beaconStore";
import { stopHeartbeat, stopLocationWatch } from "@/lib/presenceService";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  AUTH_INVALID: "Incorrect email or password.",
  AUTH_MISSING_FIELDS: "Please enter both username and password.",
  AUTH_UNVERIFIED: "Please verify your email address first.",
  AUTH_LOCKED: "Account temporarily locked. Please try again later.",
  AUTH_RATE_LIMIT: "Too many login attempts. Please wait and try again.",
  AUTH_GENERIC: "We couldn't log you in. Please try again.",
  NETWORK_ERROR: "We couldn't log you in. Please try again."
};

function getAuthErrorMessage(code?: string): string {
  return AUTH_ERROR_MESSAGES[code || 'AUTH_GENERIC'] || AUTH_ERROR_MESSAGES.AUTH_GENERIC;
}

interface AuthUser {
  id: number;
  username: string;
  isAdmin: boolean;
  datingMode: boolean;
  userType: string;
  profilePictureUrl?: string | null;
  beaconEnabled?: boolean | null;
  beaconMode?: string | null;
  uiTheme?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export function useAuth(): AuthState & {
  login: (username: string, password: string, twoFactorCode?: string) => Promise<boolean | 'requires2FA'>;
  logout: () => Promise<void>;
  refetchUser: () => void;
} {
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  // Get current authenticated user
  const { 
    data, 
    isLoading,
    refetch
  } = useQuery({
    queryKey: ['/api/auth/user'],
    queryFn: async () => {
      try {
        console.log('Fetching user auth state...');
        const res = await fetch('/api/auth/user', { credentials: 'include' });
        if (!res.ok) {
          if (res.status === 401) {
            console.log('User not authenticated');
            return { success: false, user: null };
          }
          throw new Error('Failed to get current user');
        }
        const data = await res.json();
        console.log('Current authenticated user:', data);
        return data;
      } catch (error) {
        console.error("Auth error:", error);
        return { success: false, user: null };
      }
    },
    retry: false,
    staleTime: 60_000,
    refetchOnWindowFocus: true
  });

  // Initialize beacon state from user data
  useEffect(() => {
    if (data?.success && data?.user) {
      useBeaconStore.getState().initFromUser(data.user.beaconEnabled, data.user.beaconMode, data.user.id);
    }
  }, [data?.success, data?.user?.beaconEnabled, data?.user?.beaconMode, data?.user?.id]);

  // Login mutation - uses fetch directly to handle 401 responses without throwing
  const loginMutation = useMutation({
    mutationFn: async ({ username, password, twoFactorCode }: { username: string; password: string; twoFactorCode?: string }) => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, twoFactorCode }),
          credentials: 'include',
        });
        const data = await res.json();
        return data;
      } catch (error) {
        return { ok: false, code: 'NETWORK_ERROR' };
      }
    },
    onSuccess: (data) => {
      if (data.requires2FA) {
        return;
      }
      if (data.ok || data.success) {
        toast({
          title: "Welcome back!",
          description: `Logged in as ${data.username}`,
          variant: "default",
        });
        refetch();
        setLocation('/venues');
      } else {
        toast({
          title: "Login Failed",
          description: getAuthErrorMessage(data.code),
          variant: "destructive",
        });
      }
    },
    onError: () => {
      toast({
        title: "Login Failed",
        description: getAuthErrorMessage('NETWORK_ERROR'),
        variant: "destructive",
      });
    }
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      await fetch('/api/auth/logout', { credentials: 'include' });
    },
    onSuccess: () => {
      stopHeartbeat();
      stopLocationWatch();
      toast({
        title: "Logged Out",
        description: "You have been logged out",
        variant: "default",
      });
      refetch();
      setLocation('/');
    }
  });

  const login = async (username: string, password: string, twoFactorCode?: string): Promise<boolean | 'requires2FA'> => {
    const result = await loginMutation.mutateAsync({ username, password, twoFactorCode });
    if (result.requires2FA) return 'requires2FA';
    return !!(result.ok || result.success);
  };

  const logout = async (): Promise<void> => {
    await logoutMutation.mutateAsync();
  };

  return {
    user: data?.success ? data.user : null,
    isLoading,
    isAuthenticated: !!(data?.success && data?.user),
    login,
    logout,
    refetchUser: refetch
  };
}