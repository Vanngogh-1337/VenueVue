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
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user?.isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
              <ShieldX className="h-8 w-8 text-red-600" />
            </div>
            <CardTitle className="text-2xl text-red-600">Access Denied</CardTitle>
            <CardDescription>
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
        return <Badge className="bg-green-100 text-green-800">Confirmed</Badge>;
      case 'cancelled':
        return <Badge className="bg-red-100 text-red-800">Cancelled</Badge>;
      case 'pending':
      default:
        return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Venues</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{venues?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Check-ins</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{checkIns?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Active Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {venues?.reduce((sum, v) => sum + (v.activeUsers ?? 0), 0) ?? 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5" />
              Create Announcement
            </CardTitle>
            <CardDescription>
              Send announcements to all users or a specific venue
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateAnnouncement} className="space-y-4">
              <div>
                <Label htmlFor="venue-select">Target</Label>
                <Select value={selectedVenueForAnnouncement} onValueChange={setSelectedVenueForAnnouncement}>
                  <SelectTrigger className="w-full mt-1">
                    <SelectValue placeholder="Select target" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="global">Global (All Venues)</SelectItem>
                    {venues?.map(venue => (
                      <SelectItem key={venue.id} value={venue.id.toString()}>
                        {venue.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="announcement-content">Message</Label>
                <Textarea
                  id="announcement-content"
                  value={announcementContent}
                  onChange={(e) => setAnnouncementContent(e.target.value)}
                  placeholder="Enter your announcement..."
                  rows={3}
                  className="mt-1"
                />
              </div>
              <Button 
                type="submit" 
                disabled={announcementMutation.isPending || !announcementContent.trim()}
              >
                {announcementMutation.isPending ? "Sending..." : "Send Announcement"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Add New Venue</CardTitle>
            <CardDescription>Create a new venue for users to check in</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Venue Name</Label>
                <Input
                  id="name"
                  name="name"
                  value={newVenue.name}
                  onChange={handleChange}
                  required
                  className="w-full mt-1"
                />
              </div>
              <div>
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  name="location"
                  value={newVenue.location}
                  onChange={handleChange}
                  required
                  className="w-full mt-1"
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  name="description"
                  value={newVenue.description}
                  onChange={handleChange}
                  required
                  rows={2}
                  className="w-full mt-1"
                />
              </div>
              <div>
                <Label htmlFor="imageUrl">Image URL</Label>
                <Input
                  id="imageUrl"
                  name="imageUrl"
                  value={newVenue.imageUrl}
                  onChange={handleChange}
                  placeholder="Leave empty for default image"
                  className="w-full mt-1"
                />
              </div>
              <Button 
                type="submit" 
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? "Adding..." : "Add Venue"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Venues & Statistics</CardTitle>
          <CardDescription>Manage venues and view check-in statistics</CardDescription>
        </CardHeader>
        <CardContent>
          {venuesLoading ? (
            <div className="text-center py-4">Loading venues...</div>
          ) : venues && venues.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[200px]">Name</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead className="text-center">Active Users</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {venues.map((venue) => (
                    <TableRow key={venue.id}>
                      <TableCell className="font-medium">{venue.name}</TableCell>
                      <TableCell>{venue.location}</TableCell>
                      <TableCell className="text-center">
                        <span className="bg-primary/10 text-primary text-xs font-medium px-2 py-1 rounded-full">
                          {venue.activeUsers ?? 0}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEdit(venue.id)}
                          className="text-primary hover:text-primary/90"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDelete(venue.id, venue.name)}
                          className="text-red-600 hover:text-red-900 ml-2"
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
            <div className="text-center py-8 text-gray-500">
              No venues have been added yet.
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Currently Checked-in Users
          </CardTitle>
          <CardDescription>Manage users who are currently checked in at venues</CardDescription>
        </CardHeader>
        <CardContent>
          {checkInsLoading ? (
            <div className="text-center py-4">Loading check-ins...</div>
          ) : checkIns && checkIns.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Display Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tag</TableHead>
                    <TableHead>Venue ID</TableHead>
                    <TableHead>Boosted</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {checkIns.map((checkIn) => (
                    <TableRow key={checkIn.id}>
                      <TableCell className="font-medium">{checkIn.displayName}</TableCell>
                      <TableCell>{checkIn.status}</TableCell>
                      <TableCell>{checkIn.tag || '-'}</TableCell>
                      <TableCell>
                        {venues?.find(v => v.id === checkIn.venueId)?.name ?? checkIn.venueId}
                      </TableCell>
                      <TableCell>
                        {checkIn.boosted ? (
                          <span className="text-green-600 font-medium">Yes</span>
                        ) : (
                          <span className="text-gray-500">No</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleBanUser(checkIn)}
                          className="text-red-600 hover:text-red-900"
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
            <div className="text-center py-8 text-gray-500">
              No users are currently checked in.
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            All Registered Users
          </CardTitle>
          <CardDescription>Manage all registered users, edit profiles, and control admin status</CardDescription>
        </CardHeader>
        <CardContent>
          {usersLoading ? (
            <div className="text-center py-4">Loading users...</div>
          ) : allUsers && allUsers.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Username</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Admin</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allUsers.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={u.profilePictureUrl || undefined} alt={u.username} />
                            <AvatarFallback>{u.username.charAt(0).toUpperCase()}</AvatarFallback>
                          </Avatar>
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{u.username}</TableCell>
                      <TableCell>
                        <Badge variant={u.userType === 'venue' ? 'secondary' : 'outline'}>
                          {u.userType || 'user'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {u.isAdmin ? (
                          <Badge className="bg-green-100 text-green-800">
                            <ShieldCheck className="h-3 w-3 mr-1" />
                            Admin
                          </Badge>
                        ) : (
                          <Badge variant="outline">User</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditUser(u)}
                          className="text-primary hover:text-primary/90"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleAdmin(u)}
                          className={u.isAdmin ? "text-orange-600 hover:text-orange-700 ml-2" : "text-green-600 hover:text-green-700 ml-2"}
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
            <div className="text-center py-8 text-gray-500">
              No users registered yet.
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            All Reservations
          </CardTitle>
          <CardDescription>View and manage all venue reservations</CardDescription>
        </CardHeader>
        <CardContent>
          {reservationsLoading ? (
            <div className="text-center py-4">Loading reservations...</div>
          ) : reservations && reservations.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Party Size</TableHead>
                    <TableHead>Venue</TableHead>
                    <TableHead>Booked By</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reservations.map((reservation) => (
                    <TableRow key={reservation.id}>
                      <TableCell>
                        {reservation.date ? new Date(reservation.date).toLocaleDateString() : '-'}
                      </TableCell>
                      <TableCell>{reservation.time}</TableCell>
                      <TableCell>{reservation.partySize}</TableCell>
                      <TableCell className="font-medium">
                        {reservation.venue?.name ?? `Venue #${reservation.venueId}`}
                      </TableCell>
                      <TableCell>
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
                              className="text-green-600 hover:text-green-700"
                              disabled={updateReservationMutation.isPending}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Confirm
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCancelReservation(reservation.id)}
                              className="text-red-600 hover:text-red-700 ml-2"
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
                            className="text-red-600 hover:text-red-700"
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
            <div className="text-center py-8 text-gray-500">
              No reservations yet.
            </div>
          )}
        </CardContent>
      </Card>
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Message Moderation
          </CardTitle>
          <CardDescription>Review and moderate recent venue chat messages</CardDescription>
        </CardHeader>
        <CardContent>
          {messagesLoading ? (
            <div className="text-center py-4">Loading messages...</div>
          ) : messages && messages.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Sender</TableHead>
                    <TableHead>Venue</TableHead>
                    <TableHead className="w-[400px]">Message</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {messages.map((message) => (
                    <TableRow key={message.id}>
                      <TableCell className="font-medium">
                        {message.sender?.username ?? `User #${message.senderId}`}
                      </TableCell>
                      <TableCell>
                        {message.venue?.name ?? `Venue #${message.venueId}`}
                      </TableCell>
                      <TableCell className="max-w-[400px] truncate">
                        {message.content}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {message.createdAt ? new Date(message.createdAt).toLocaleString() : '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteMessage(message.id)}
                          className="text-red-600 hover:text-red-700"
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
            <div className="text-center py-8 text-gray-500">
              No messages to moderate.
            </div>
          )}
        </CardContent>
      </Card>
      
      <Dialog open={editUserModalOpen} onOpenChange={setEditUserModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit User Profile</DialogTitle>
            <DialogDescription>
              Update the profile information for {editingUser?.username}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="edit-profile-picture">Profile Picture URL</Label>
              <Input
                id="edit-profile-picture"
                value={editUserForm.profilePictureUrl}
                onChange={(e) => setEditUserForm(prev => ({ ...prev, profilePictureUrl: e.target.value }))}
                placeholder="https://example.com/avatar.jpg"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="edit-bio">Bio</Label>
              <Textarea
                id="edit-bio"
                value={editUserForm.bio}
                onChange={(e) => setEditUserForm(prev => ({ ...prev, bio: e.target.value }))}
                placeholder="User bio..."
                rows={3}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditUserModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveUser} disabled={updateUserMutation.isPending}>
              {updateUserMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
