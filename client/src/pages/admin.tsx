import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getVenues, createVenue, deleteVenue, getVenueStats, createAnnouncement, banUser, getAllCheckIns, getAllUsers, adminUpdateUser, toggleAdminStatus, getAllReservations, updateReservationStatus, getAllMessages, deleteMessage } from "@/lib/api";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pencil, Trash, Ban, Megaphone, Users, BarChart3, ShieldX, Shield, ShieldCheck, Calendar, MessageSquare, Check, X } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { InsertVenue, Venue, CheckIn, User, Reservation, Message } from "@shared/schema";

interface VenueStats {
  totalCheckIns: number;
  currentUsers: number;
  totalReactions: number;
}

interface VenueWithStats extends Venue {
  stats?: VenueStats;
}

interface EnrichedReservation extends Reservation {
  user: { id: number; username: string } | null;
  venue: { id: number; name: string } | null;
}

interface EnrichedMessage extends Message {
  sender: { id: number; username: string } | null;
  venue: { id: number; name: string } | null;
}

export default function Admin() {
  const { toast } = useToast();
  const { user, isLoading: authLoading } = useAuth();
  const [_, setLocation] = useLocation();
  const [newVenue, setNewVenue] = useState<InsertVenue>({
    name: '',
    location: '',
    description: '',
    imageUrl: ''
  });
  const [announcementContent, setAnnouncementContent] = useState('');
  const [selectedVenueForAnnouncement, setSelectedVenueForAnnouncement] = useState<string>('global');
  
  const [editUserModalOpen, setEditUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserForm, setEditUserForm] = useState({ profilePictureUrl: '', bio: '' });

  const { data: venues, isLoading: venuesLoading } = useQuery({
    queryKey: ['/api/venues'],
    queryFn: getVenues,
  });

  const { data: checkIns, isLoading: checkInsLoading } = useQuery<CheckIn[]>({
    queryKey: ['/api/admin/checkins'],
    queryFn: getAllCheckIns,
  });
  
  const { data: allUsers, isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ['/api/admin/users'],
    queryFn: getAllUsers,
  });
  
  const { data: reservations, isLoading: reservationsLoading } = useQuery<EnrichedReservation[]>({
    queryKey: ['/api/admin/reservations'],
    queryFn: getAllReservations,
  });
  
  const { data: messages, isLoading: messagesLoading } = useQuery<EnrichedMessage[]>({
    queryKey: ['/api/admin/messages'],
    queryFn: () => getAllMessages(50),
  });

  const createMutation = useMutation({
    mutationFn: createVenue,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues'] });
      setNewVenue({
        name: '',
        location: '',
        description: '',
        imageUrl: ''
      });
      toast({
        title: "Venue Added",
        description: `${newVenue.name} has been added successfully`,
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add venue. Please try again.",
        variant: "destructive",
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: deleteVenue,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/venues'] });
      toast({
        title: "Venue Deleted",
        description: "The venue has been removed",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete venue",
        variant: "destructive",
      });
    }
  });

  const announcementMutation = useMutation({
    mutationFn: ({ venueId, content }: { venueId: number | null; content: string }) => 
      createAnnouncement(venueId, content),
    onSuccess: () => {
      setAnnouncementContent('');
      setSelectedVenueForAnnouncement('global');
      toast({
        title: "Announcement Created",
        description: "Your announcement has been published",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create announcement",
        variant: "destructive",
      });
    }
  });

  const banMutation = useMutation({
    mutationFn: banUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/checkins'] });
      queryClient.invalidateQueries({ queryKey: ['/api/venues'] });
      toast({
        title: "User Banned",
        description: "The user has been removed from the venue",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to ban user",
        variant: "destructive",
      });
    }
  });
  
  const updateUserMutation = useMutation({
    mutationFn: ({ userId, updates }: { userId: number; updates: { profilePictureUrl?: string; bio?: string } }) => 
      adminUpdateUser(userId, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      setEditUserModalOpen(false);
      setEditingUser(null);
      toast({
        title: "User Updated",
        description: "User profile has been updated successfully",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update user",
        variant: "destructive",
      });
    }
  });
  
  const toggleAdminMutation = useMutation({
    mutationFn: ({ userId, isAdmin }: { userId: number; isAdmin: boolean }) => 
      toggleAdminStatus(userId, isAdmin),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({
        title: "Admin Status Updated",
        description: "User admin status has been changed",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to toggle admin status",
        variant: "destructive",
      });
    }
  });
  
  const updateReservationMutation = useMutation({
    mutationFn: ({ reservationId, status }: { reservationId: number; status: 'pending' | 'confirmed' | 'cancelled' }) => 
      updateReservationStatus(reservationId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/reservations'] });
      toast({
        title: "Reservation Updated",
        description: "Reservation status has been updated",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update reservation",
        variant: "destructive",
      });
    }
  });
  
  const deleteMessageMutation = useMutation({
    mutationFn: deleteMessage,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/messages'] });
      toast({
        title: "Message Deleted",
        description: "The message has been removed",
        variant: "default",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete message",
        variant: "destructive",
      });
    }
  });

  useEffect(() => {
    if (!authLoading && user && !user.isAdmin) {
      setLocation('/venues');
    }
  }, [user, authLoading, setLocation]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px] pt-16" data-glass="true">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--neon-cyan)] mx-auto mb-4"></div>
          <p className="text-[hsl(220,10%,58%)]">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[400px] pt-16" data-glass="true">
        <Card className="vv-glass vv-glass-v3 vv-glass-card w-full max-w-md ps5-card-elevated" data-glass="true">
          <CardHeader className="text-center bg-transparent">
            <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-red-900/30 flex items-center justify-center vv-neon-border--magenta">
              <ShieldX className="h-8 w-8 text-red-400" />
            </div>
            <CardTitle className="text-2xl text-red-400">Access Denied</CardTitle>
            <CardDescription className="text-caption text-[hsl(220,10%,58%)]">
              You do not have permission to access this page. Admin privileges are required.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setNewVenue(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVenue.imageUrl) {
      newVenue.imageUrl = "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?ixlib=rb-4.0.3&auto=format&fit=crop&w=1200&q=80";
    }
    createMutation.mutate(newVenue);
  };

  const handleDelete = (id: number, name: string) => {
    if (window.confirm(`Are you sure you want to delete ${name}?`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleEdit = (id: number) => {
    toast({
      title: "Edit Venue",
      description: "Edit functionality would be implemented here in a full app.",
      variant: "default",
    });
  };

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementContent.trim()) return;
    
    const venueId = selectedVenueForAnnouncement === 'global' ? null : parseInt(selectedVenueForAnnouncement);
    announcementMutation.mutate({ venueId, content: announcementContent });
  };

  const handleBanUser = (checkIn: CheckIn) => {
    const userId = parseInt(checkIn.sessionId);
    if (window.confirm(`Are you sure you want to ban ${checkIn.displayName}?`)) {
      banMutation.mutate(userId);
    }
  };
  
  const handleEditUser = (user: User) => {
    setEditingUser(user);
    setEditUserForm({
      profilePictureUrl: user.profilePictureUrl || '',
      bio: user.bio || ''
    });
    setEditUserModalOpen(true);
  };
  
  const handleSaveUser = () => {
    if (editingUser) {
      updateUserMutation.mutate({
        userId: editingUser.id,
        updates: editUserForm
      });
    }
  };
  
  const handleToggleAdmin = (user: User) => {
    const action = user.isAdmin ? 'remove admin privileges from' : 'grant admin privileges to';
    if (window.confirm(`Are you sure you want to ${action} ${user.username}?`)) {
      toggleAdminMutation.mutate({ userId: user.id, isAdmin: !user.isAdmin });
    }
  };
  
  const handleConfirmReservation = (reservationId: number) => {
    updateReservationMutation.mutate({ reservationId, status: 'confirmed' });
  };
  
  const handleCancelReservation = (reservationId: number) => {
    if (window.confirm('Are you sure you want to cancel this reservation?')) {
      updateReservationMutation.mutate({ reservationId, status: 'cancelled' });
    }
  };
  
  const handleDeleteMessage = (messageId: number) => {
    if (window.confirm('Are you sure you want to delete this message?')) {
      deleteMessageMutation.mutate(messageId);
    }
  };
  
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'confirmed':
        return <Badge className="bg-green-900/40 text-green-400 border-green-500/30">Confirmed</Badge>;
      case 'cancelled':
        return <Badge className="bg-red-900/40 text-red-400 border-red-500/30">Cancelled</Badge>;
      case 'pending':
      default:
        return <Badge className="bg-yellow-900/40 text-yellow-400 border-yellow-500/30">Pending</Badge>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in pt-16" data-glass="true">
      <div className="mb-6">
        <h1 className="text-headline text-[hsl(220,14%,92%)] vv-neon-text">Admin Dashboard</h1>
        <p className="text-caption text-[hsl(220,10%,58%)] mt-1">Manage venues, users, and platform settings</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" data-glass="true">
        <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card-elevated border-[hsl(225,10%,18%)]" data-glass="true">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-transparent">
            <CardTitle className="text-sm font-medium text-[hsl(220,14%,92%)]">Total Venues</CardTitle>
            <BarChart3 className="h-4 w-4 vv-neon-text" />
          </CardHeader>
          <CardContent className="bg-transparent">
            <div className="text-2xl font-bold text-[hsl(220,14%,92%)]">{venues?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card-elevated border-[hsl(225,10%,18%)]" data-glass="true">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-transparent">
            <CardTitle className="text-sm font-medium text-[hsl(220,14%,92%)]">Active Check-ins</CardTitle>
            <Users className="h-4 w-4 vv-neon-text" />
          </CardHeader>
          <CardContent className="bg-transparent">
            <div className="text-2xl font-bold text-[hsl(220,14%,92%)]">{checkIns?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card-elevated border-[hsl(225,10%,18%)]" data-glass="true">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 bg-transparent">
            <CardTitle className="text-sm font-medium text-[hsl(220,14%,92%)]">Total Active Users</CardTitle>
            <Users className="h-4 w-4 vv-neon-text" />
          </CardHeader>
          <CardContent className="bg-transparent">
            <div className="text-2xl font-bold text-[hsl(220,14%,92%)]">
              {venues?.reduce((sum, v) => sum + (v.activeUsers ?? 0), 0) ?? 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" data-glass="true">
        <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card border-[hsl(225,10%,18%)]" data-glass="true">
          <CardHeader className="bg-transparent">
            <CardTitle className="flex items-center gap-2 text-[hsl(220,14%,92%)]">
              <Megaphone className="h-5 w-5 vv-neon-text--magenta" />
              Create Announcement
            </CardTitle>
            <CardDescription className="text-caption text-[hsl(220,10%,58%)]">
              Send announcements to all users or a specific venue
            </CardDescription>
          </CardHeader>
          <CardContent className="bg-transparent">
            <form onSubmit={handleCreateAnnouncement} className="space-y-4">
              <div>
                <Label htmlFor="venue-select" className="text-[hsl(220,14%,92%)]">Target</Label>
                <Select value={selectedVenueForAnnouncement} onValueChange={setSelectedVenueForAnnouncement}>
                  <SelectTrigger className="w-full mt-1 vv-glass-input bg-[hsl(225,15%,8%)] border-[hsl(225,10%,18%)] text-[hsl(220,14%,92%)]">
                    <SelectValue placeholder="Select target" />
                  </SelectTrigger>
                  <SelectContent className="vv-glass-dropdown bg-[hsl(225,14%,11%)] border-[hsl(225,10%,18%)]">
                    <SelectItem value="global" className="text-[hsl(220,14%,92%)]">Global (All Venues)</SelectItem>
                    {venues?.map(venue => (
                      <SelectItem key={venue.id} value={venue.id.toString()} className="text-[hsl(220,14%,92%)]">
                        {venue.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="announcement-content" className="text-[hsl(220,14%,92%)]">Message</Label>
                <Textarea
                  id="announcement-content"
                  value={announcementContent}
                  onChange={(e) => setAnnouncementContent(e.target.value)}
                  placeholder="Enter your announcement..."
                  rows={3}
                  className="mt-1 vv-glass-input bg-[hsl(225,15%,8%)] border-[hsl(225,10%,18%)] text-[hsl(220,14%,92%)] placeholder:text-[hsl(220,10%,58%)]"
                />
              </div>
              <Button 
                type="submit" 
                disabled={announcementMutation.isPending || !announcementContent.trim()}
                className="ps5-btn-primary press-scale vv-neon-glow"
              >
                {announcementMutation.isPending ? "Sending..." : "Send Announcement"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card border-[hsl(225,10%,18%)]" data-glass="true">
          <CardHeader className="bg-transparent">
            <CardTitle className="text-[hsl(220,14%,92%)]">Add New Venue</CardTitle>
            <CardDescription className="text-caption text-[hsl(220,10%,58%)]">Create a new venue for users to check in</CardDescription>
          </CardHeader>
          <CardContent className="bg-transparent">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name" className="text-[hsl(220,14%,92%)]">Venue Name</Label>
                <Input
                  id="name"
                  name="name"
                  value={newVenue.name}
                  onChange={handleChange}
                  required
                  className="w-full mt-1 vv-glass-input bg-[hsl(225,15%,8%)] border-[hsl(225,10%,18%)] text-[hsl(220,14%,92%)] placeholder:text-[hsl(220,10%,58%)]"
                />
              </div>
              <div>
                <Label htmlFor="location" className="text-[hsl(220,14%,92%)]">Location</Label>
                <Input
                  id="location"
                  name="location"
                  value={newVenue.location}
                  onChange={handleChange}
                  required
                  className="w-full mt-1 vv-glass-input bg-[hsl(225,15%,8%)] border-[hsl(225,10%,18%)] text-[hsl(220,14%,92%)] placeholder:text-[hsl(220,10%,58%)]"
                />
              </div>
              <div>
                <Label htmlFor="description" className="text-[hsl(220,14%,92%)]">Description</Label>
                <Textarea
                  id="description"
                  name="description"
                  value={newVenue.description}
                  onChange={handleChange}
                  required
                  rows={2}
                  className="w-full mt-1 vv-glass-input bg-[hsl(225,15%,8%)] border-[hsl(225,10%,18%)] text-[hsl(220,14%,92%)] placeholder:text-[hsl(220,10%,58%)]"
                />
              </div>
              <div>
                <Label htmlFor="imageUrl" className="text-[hsl(220,14%,92%)]">Image URL</Label>
                <Input
                  id="imageUrl"
                  name="imageUrl"
                  value={newVenue.imageUrl}
                  onChange={handleChange}
                  placeholder="Leave empty for default image"
                  className="w-full mt-1 vv-glass-input bg-[hsl(225,15%,8%)] border-[hsl(225,10%,18%)] text-[hsl(220,14%,92%)] placeholder:text-[hsl(220,10%,58%)]"
                />
              </div>
              <Button 
                type="submit" 
                disabled={createMutation.isPending}
                className="ps5-btn-primary press-scale vv-neon-glow"
              >
                {createMutation.isPending ? "Adding..." : "Add Venue"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card border-[hsl(225,10%,18%)]" data-glass="true">
        <CardHeader className="bg-transparent">
          <CardTitle className="text-[hsl(220,14%,92%)]">Venues & Statistics</CardTitle>
          <CardDescription className="text-caption text-[hsl(220,10%,58%)]">Manage venues and view check-in statistics</CardDescription>
        </CardHeader>
        <CardContent className="bg-transparent">
          {venuesLoading ? (
            <div className="text-center py-4 text-[hsl(220,10%,58%)]">Loading venues...</div>
          ) : venues && venues.length > 0 ? (
            <div className="overflow-x-auto vv-glass-subtle rounded-xl" data-glass="true">
              <Table>
                <TableHeader>
                  <TableRow className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                    <TableHead className="w-[200px] text-[hsl(220,10%,58%)]">Name</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Location</TableHead>
                    <TableHead className="text-center text-[hsl(220,10%,58%)]">Active Users</TableHead>
                    <TableHead className="text-right text-[hsl(220,10%,58%)]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {venues.map((venue) => (
                    <TableRow key={venue.id} className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                      <TableCell className="font-medium text-[hsl(220,14%,92%)]">{venue.name}</TableCell>
                      <TableCell className="text-[hsl(220,10%,58%)]">{venue.location}</TableCell>
                      <TableCell className="text-center">
                        <span className="bg-[hsl(217,91%,60%)]/10 text-[hsl(217,91%,60%)] text-xs font-medium px-2 py-1 rounded-full">
                          {venue.activeUsers ?? 0}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(venue.id)}
                          className="text-[hsl(217,91%,60%)] hover:text-[hsl(217,91%,70%)] hover:bg-[hsl(217,91%,60%)]/10 press-scale"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(venue.id, venue.name)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10 ml-2 press-scale"
                          disabled={deleteMutation.isPending}
                        >
                          <Trash className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-[hsl(220,10%,58%)]">
              No venues have been added yet.
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card border-[hsl(225,10%,18%)]" data-glass="true">
        <CardHeader className="bg-transparent">
          <CardTitle className="flex items-center gap-2 text-[hsl(220,14%,92%)]">
            <Users className="h-5 w-5 vv-neon-text" />
            Currently Checked-in Users
          </CardTitle>
          <CardDescription className="text-caption text-[hsl(220,10%,58%)]">Manage users who are currently checked in at venues</CardDescription>
        </CardHeader>
        <CardContent className="bg-transparent">
          {checkInsLoading ? (
            <div className="text-center py-4 text-[hsl(220,10%,58%)]">Loading check-ins...</div>
          ) : checkIns && checkIns.length > 0 ? (
            <div className="overflow-x-auto vv-glass-subtle rounded-xl" data-glass="true">
              <Table>
                <TableHeader>
                  <TableRow className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                    <TableHead className="text-[hsl(220,10%,58%)]">Display Name</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Status</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Tag</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Venue ID</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Boosted</TableHead>
                    <TableHead className="text-right text-[hsl(220,10%,58%)]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {checkIns.map((checkIn) => (
                    <TableRow key={checkIn.id} className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                      <TableCell className="font-medium text-[hsl(220,14%,92%)]">{checkIn.displayName}</TableCell>
                      <TableCell className="text-[hsl(220,10%,58%)]">{checkIn.status}</TableCell>
                      <TableCell className="text-[hsl(220,10%,58%)]">{checkIn.tag || '-'}</TableCell>
                      <TableCell className="text-[hsl(220,10%,58%)]">
                        {venues?.find(v => v.id === checkIn.venueId)?.name ?? checkIn.venueId}
                      </TableCell>
                      <TableCell>
                        {checkIn.boosted ? (
                          <span className="text-green-400 font-medium">Yes</span>
                        ) : (
                          <span className="text-[hsl(220,10%,58%)]">No</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleBanUser(checkIn)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10 press-scale"
                          disabled={banMutation.isPending}
                        >
                          <Ban className="h-4 w-4 mr-1" />
                          Ban
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-[hsl(220,10%,58%)]">
              No users are currently checked in.
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card border-[hsl(225,10%,18%)]" data-glass="true">
        <CardHeader className="bg-transparent">
          <CardTitle className="flex items-center gap-2 text-[hsl(220,14%,92%)]">
            <Shield className="h-5 w-5 vv-neon-text--magenta" />
            All Registered Users
          </CardTitle>
          <CardDescription className="text-caption text-[hsl(220,10%,58%)]">Manage all registered users, edit profiles, and control admin status</CardDescription>
        </CardHeader>
        <CardContent className="bg-transparent">
          {usersLoading ? (
            <div className="text-center py-4 text-[hsl(220,10%,58%)]">Loading users...</div>
          ) : allUsers && allUsers.length > 0 ? (
            <div className="overflow-x-auto vv-glass-subtle rounded-xl" data-glass="true">
              <Table>
                <TableHeader>
                  <TableRow className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                    <TableHead className="text-[hsl(220,10%,58%)]">User</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Username</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Type</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Admin</TableHead>
                    <TableHead className="text-right text-[hsl(220,10%,58%)]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allUsers.map((u) => (
                    <TableRow key={u.id} className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8 ring-1 ring-[hsl(225,10%,18%)]">
                            <AvatarImage src={u.profilePictureUrl || undefined} alt={u.username} />
                            <AvatarFallback className="bg-[hsl(225,12%,15%)] text-[hsl(220,14%,92%)]">{u.username.charAt(0).toUpperCase()}</AvatarFallback>
                          </Avatar>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium text-[hsl(220,14%,92%)]">{u.username}</TableCell>
                      <TableCell>
                        <Badge variant={u.userType === 'venue' ? 'secondary' : 'outline'} className="bg-[hsl(225,12%,15%)] text-[hsl(220,10%,58%)] border-[hsl(225,10%,18%)]">
                          {u.userType || 'user'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {u.isAdmin ? (
                          <Badge className="bg-green-900/40 text-green-400 border-green-500/30">
                            <ShieldCheck className="h-3 w-3 mr-1" />
                            Admin
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-[hsl(225,10%,18%)] text-[hsl(220,10%,58%)]">User</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditUser(u)}
                          className="text-[hsl(217,91%,60%)] hover:text-[hsl(217,91%,70%)] hover:bg-[hsl(217,91%,60%)]/10 press-scale"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleAdmin(u)}
                          className={u.isAdmin ? "text-orange-400 hover:text-orange-300 hover:bg-orange-500/10 ml-2 press-scale" : "text-green-400 hover:text-green-300 hover:bg-green-500/10 ml-2 press-scale"}
                          disabled={toggleAdminMutation.isPending || u.id === user?.id}
                        >
                          {u.isAdmin ? (
                            <>
                              <ShieldX className="h-4 w-4 mr-1" />
                              Revoke
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-4 w-4 mr-1" />
                              Grant
                            </>
                          )}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-[hsl(220,10%,58%)]">
              No users registered yet.
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card border-[hsl(225,10%,18%)]" data-glass="true">
        <CardHeader className="bg-transparent">
          <CardTitle className="flex items-center gap-2 text-[hsl(220,14%,92%)]">
            <Calendar className="h-5 w-5 vv-neon-text" />
            All Reservations
          </CardTitle>
          <CardDescription className="text-caption text-[hsl(220,10%,58%)]">View and manage all venue reservations</CardDescription>
        </CardHeader>
        <CardContent className="bg-transparent">
          {reservationsLoading ? (
            <div className="text-center py-4 text-[hsl(220,10%,58%)]">Loading reservations...</div>
          ) : reservations && reservations.length > 0 ? (
            <div className="overflow-x-auto vv-glass-subtle rounded-xl" data-glass="true">
              <Table>
                <TableHeader>
                  <TableRow className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                    <TableHead className="text-[hsl(220,10%,58%)]">Date</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Time</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Party Size</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Venue</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Booked By</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Status</TableHead>
                    <TableHead className="text-right text-[hsl(220,10%,58%)]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reservations.map((reservation) => (
                    <TableRow key={reservation.id} className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                      <TableCell className="text-[hsl(220,14%,92%)]">
                        {reservation.date ? new Date(reservation.date).toLocaleDateString() : '-'}
                      </TableCell>
                      <TableCell className="text-[hsl(220,14%,92%)]">{reservation.time}</TableCell>
                      <TableCell className="text-[hsl(220,14%,92%)]">{reservation.partySize}</TableCell>
                      <TableCell className="font-medium text-[hsl(220,14%,92%)]">
                        {reservation.venue?.name ?? `Venue #${reservation.venueId}`}
                      </TableCell>
                      <TableCell className="text-[hsl(220,10%,58%)]">
                        {reservation.user?.username ?? `User #${reservation.userId}`}
                      </TableCell>
                      <TableCell>{getStatusBadge(reservation.status)}</TableCell>
                      <TableCell className="text-right">
                        {reservation.status === 'pending' && (
                          <>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleConfirmReservation(reservation.id)}
                              className="text-green-400 hover:text-green-300 hover:bg-green-500/10 press-scale"
                              disabled={updateReservationMutation.isPending}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Confirm
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCancelReservation(reservation.id)}
                              className="text-red-400 hover:text-red-300 hover:bg-red-500/10 ml-2 press-scale"
                              disabled={updateReservationMutation.isPending}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Cancel
                            </Button>
                          </>
                        )}
                        {reservation.status === 'confirmed' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCancelReservation(reservation.id)}
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/10 press-scale"
                            disabled={updateReservationMutation.isPending}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Cancel
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-[hsl(220,10%,58%)]">
              No reservations yet.
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card className="vv-glass vv-glass-v3 vv-glass-card ps5-card border-[hsl(225,10%,18%)]" data-glass="true">
        <CardHeader className="bg-transparent">
          <CardTitle className="flex items-center gap-2 text-[hsl(220,14%,92%)]">
            <MessageSquare className="h-5 w-5 vv-neon-text" />
            Message Moderation
          </CardTitle>
          <CardDescription className="text-caption text-[hsl(220,10%,58%)]">Review and moderate recent venue chat messages</CardDescription>
        </CardHeader>
        <CardContent className="bg-transparent">
          {messagesLoading ? (
            <div className="text-center py-4 text-[hsl(220,10%,58%)]">Loading messages...</div>
          ) : messages && messages.length > 0 ? (
            <div className="overflow-x-auto vv-glass-subtle rounded-xl" data-glass="true">
              <Table>
                <TableHeader>
                  <TableRow className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                    <TableHead className="text-[hsl(220,10%,58%)]">Sender</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Venue</TableHead>
                    <TableHead className="w-[400px] text-[hsl(220,10%,58%)]">Message</TableHead>
                    <TableHead className="text-[hsl(220,10%,58%)]">Time</TableHead>
                    <TableHead className="text-right text-[hsl(220,10%,58%)]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {messages.map((message) => (
                    <TableRow key={message.id} className="border-[hsl(225,10%,18%)] hover:bg-[hsl(225,12%,15%)]">
                      <TableCell className="font-medium text-[hsl(220,14%,92%)]">
                        {message.sender?.username ?? `User #${message.senderId}`}
                      </TableCell>
                      <TableCell className="text-[hsl(220,10%,58%)]">
                        {message.venue?.name ?? `Venue #${message.venueId}`}
                      </TableCell>
                      <TableCell className="max-w-[400px] truncate text-[hsl(220,14%,92%)]">
                        {message.content}
                      </TableCell>
                      <TableCell className="text-sm text-[hsl(220,10%,58%)]">
                        {message.createdAt ? new Date(message.createdAt).toLocaleString() : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteMessage(message.id)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-500/10 press-scale"
                          disabled={deleteMessageMutation.isPending}
                        >
                          <Trash className="h-4 w-4 mr-1" />
                          Delete
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-8 text-[hsl(220,10%,58%)]">
              No messages to moderate.
            </div>
          )}
        </CardContent>
      </Card>
      
      <Dialog open={editUserModalOpen} onOpenChange={setEditUserModalOpen}>
        <DialogContent className="vv-glass vv-glass-v3 vv-glass-sheet bg-[hsl(225,14%,11%)] border-[hsl(225,10%,18%)]" data-glass="true">
          <DialogHeader>
            <DialogTitle className="text-[hsl(220,14%,92%)] vv-neon-text">Edit User Profile</DialogTitle>
            <DialogDescription className="text-caption text-[hsl(220,10%,58%)]">
              Update the profile information for {editingUser?.username}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="edit-profile-picture" className="text-[hsl(220,14%,92%)]">Profile Picture URL</Label>
              <Input
                id="edit-profile-picture"
                value={editUserForm.profilePictureUrl}
                onChange={(e) => setEditUserForm(prev => ({ ...prev, profilePictureUrl: e.target.value }))}
                placeholder="https://example.com/avatar.jpg"
                className="mt-1 vv-glass-input bg-[hsl(225,15%,8%)] border-[hsl(225,10%,18%)] text-[hsl(220,14%,92%)] placeholder:text-[hsl(220,10%,58%)]"
              />
            </div>
            <div>
              <Label htmlFor="edit-bio" className="text-[hsl(220,14%,92%)]">Bio</Label>
              <Textarea
                id="edit-bio"
                value={editUserForm.bio}
                onChange={(e) => setEditUserForm(prev => ({ ...prev, bio: e.target.value }))}
                placeholder="User bio..."
                rows={3}
                className="mt-1 vv-glass-input bg-[hsl(225,15%,8%)] border-[hsl(225,10%,18%)] text-[hsl(220,14%,92%)] placeholder:text-[hsl(220,10%,58%)]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUserModalOpen(false)} className="ps5-btn-secondary press-scale">
              Cancel
            </Button>
            <Button onClick={handleSaveUser} disabled={updateUserMutation.isPending} className="ps5-btn-primary press-scale vv-neon-glow">
              {updateUserMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
