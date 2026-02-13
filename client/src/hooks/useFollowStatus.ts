import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { getFollowStatus, followUser, unfollowUser, acceptFollowRequest, declineFollowRequest, blockFollowUser, reportUser } from '@/lib/api';
import type { FollowRelationship } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';

export function useFollowStatus(targetUserId: number | null | undefined) {
  const { user } = useAuth();
  const { toast } = useToast();

  const enabled = !!targetUserId && !!user && user.id !== targetUserId;

  const { data, isLoading } = useQuery<FollowRelationship>({
    queryKey: ['/api/follow/status', targetUserId],
    queryFn: () => getFollowStatus(targetUserId!),
    enabled,
    staleTime: 10000,
  });

  const followMutation = useMutation({
    mutationFn: () => followUser(targetUserId!),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', targetUserId] });
      queryClient.invalidateQueries({ queryKey: ['/api/follow/counts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      toast({ title: res.status === 'pending' ? 'Request Sent' : 'Following!' });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to follow', variant: 'destructive' }),
  });

  const unfollowMutation = useMutation({
    mutationFn: () => unfollowUser(targetUserId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', targetUserId] });
      queryClient.invalidateQueries({ queryKey: ['/api/follow/counts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/followers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/following'] });
      toast({ title: 'Unfollowed' });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to unfollow', variant: 'destructive' }),
  });

  const acceptMutation = useMutation({
    mutationFn: (followId: number) => acceptFollowRequest(followId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', targetUserId] });
      queryClient.invalidateQueries({ queryKey: ['/api/follow/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/follow/counts'] });
      toast({ title: 'Accepted!' });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to accept', variant: 'destructive' }),
  });

  const declineMutation = useMutation({
    mutationFn: (followId: number) => declineFollowRequest(followId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', targetUserId] });
      queryClient.invalidateQueries({ queryKey: ['/api/follow/requests'] });
      toast({ title: 'Declined' });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to decline', variant: 'destructive' }),
  });

  const blockMutation = useMutation({
    mutationFn: () => blockFollowUser(targetUserId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/follow/status', targetUserId] });
      toast({ title: 'User Blocked' });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to block', variant: 'destructive' }),
  });

  const reportMutation = useMutation({
    mutationFn: (reason: string) => reportUser(targetUserId!, reason),
    onSuccess: () => {
      toast({ title: 'Report Submitted', description: 'Thank you for helping keep VenueVue safe.' });
    },
    onError: () => toast({ title: 'Error', description: 'Failed to submit report', variant: 'destructive' }),
  });

  return {
    relationship: data?.relationship ?? 'none',
    followId: data?.followId,
    contactAccepted: data?.contactAccepted ?? false,
    isMutual: data?.isMutual ?? false,
    followerCount: data?.followerCount ?? 0,
    followingCount: data?.followingCount ?? 0,
    isLoading,
    isPending: followMutation.isPending || unfollowMutation.isPending || acceptMutation.isPending || declineMutation.isPending || blockMutation.isPending,
    follow: () => followMutation.mutate(),
    unfollow: () => unfollowMutation.mutate(),
    accept: (followId: number) => acceptMutation.mutate(followId),
    decline: (followId: number) => declineMutation.mutate(followId),
    block: () => blockMutation.mutate(),
    report: (reason: string) => reportMutation.mutate(reason),
  };
}
