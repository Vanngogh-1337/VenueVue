import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AuthUser {
  id: number;
  username: string;
  isAdmin: boolean;
  datingMode: boolean;
  userType: string;
  profilePictureUrl?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export function useAuth(): AuthState & {
  login: (username: string, password: string) => Promise<boolean>;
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
    refetchOnWindowFocus: true
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async ({ username, password }: { username: string; password: string }) => {
      const res = await apiRequest('POST', '/api/auth/login', { username, password });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Login Successful",
          description: `Welcome, ${data.username}!`,
          variant: "default",
        });
        refetch();
        setLocation('/venues');
      } else {
        toast({
          title: "Login Failed",
          description: data.message || "Invalid username or password",
          variant: "destructive",
        });
      }
    },
    onError: () => {
      toast({
        title: "Login Error",
        description: "Could not connect to the server",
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
      toast({
        title: "Logged Out",
        description: "You have been logged out",
        variant: "default",
      });
      refetch();
      setLocation('/');
    }
  });

  const login = async (username: string, password: string): Promise<boolean> => {
    const result = await loginMutation.mutateAsync({ username, password });
    return result.success;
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