import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getVenues, getVenueStats, getVenueUsers, getVenueEvents, getVenueReservations, getVenueQRCode, createAnnouncement, createVenueEvent } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Users, 
  TrendingUp, 
  Calendar, 
  QrCode, 
  Megaphone, 
  BarChart3, 
  Clock, 
  Activity,
  Wine,
  Utensils,
  Coffee,
  Dumbbell,
  Palette,
  Settings,
  Plus,
  ShieldX
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import QRCodeModal from "@/components/qr-code-modal";
import type { Venue, CheckIn, Reservation } from "@shared/schema";

interface VenueStats {
  totalCheckIns: number;
  currentUsers: number;
  totalReactions: number;
}

const venueTypeIcons: Record<string, React.ReactNode> = {
  bar: <Wine className="h-4 w-4" />,
  club: <Wine className="h-4 w-4" />,
  restaurant: <Utensils className="h-4 w-4" />,
  cafe: <Coffee className="h-4 w-4" />,
  gym: <Dumbbell className="h-4 w-4" />,
  gallery: <Palette className="h-4 w-4" />,
};

const venueTypeColors: Record<string, string> = {
  bar: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  club: "bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200",
  restaurant: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  cafe: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  gym: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  gallery: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
};

function generateMockAnalytics(venueType: string) {
  const baseHourlyData = [
    { hour: "6am", checkIns: Math.floor(Math.random() * 5) },
    { hour: "9am", checkIns: Math.floor(Math.random() * 15) + 5 },
    { hour: "12pm", checkIns: Math.floor(Math.random() * 25) + 10 },
    { hour: "3pm", checkIns: Math.floor(Math.random() * 20) + 8 },
    { hour: "6pm", checkIns: Math.floor(Math.random() * 30) + 15 },
    { hour: "9pm", checkIns: Math.floor(Math.random() * 40) + 20 },
    { hour: "12am", checkIns: Math.floor(Math.random() * 20) + 5 },
  ];

  const weeklyData = [
    { day: "Mon", checkIns: Math.floor(Math.random() * 50) + 20 },
    { day: "Tue", checkIns: Math.floor(Math.random() * 45) + 15 },
    { day: "Wed", checkIns: Math.floor(Math.random() * 55) + 25 },
    { day: "Thu", checkIns: Math.floor(Math.random() * 60) + 30 },
    { day: "Fri", checkIns: Math.floor(Math.random() * 80) + 50 },
    { day: "Sat", checkIns: Math.floor(Math.random() * 100) + 60 },
    { day: "Sun", checkIns: Math.floor(Math.random() * 70) + 40 },
  ];

  return {
    hourlyData: baseHourlyData,
    weeklyData,
    peakHour: venueType === "bar" || venueType === "club" ? "9pm - 11pm" : "12pm - 2pm",
    avgSessionDuration: venueType === "cafe" ? "2.5 hours" : "1.5 hours",
    returnVisitors: Math.floor(Math.random() * 30) + 20,
  };
}

export default function VenueDashboard() {
  const { user, isLoading: authLoading } = useAuth();
  const [_, setLocation] = useLocation();
  const { toast } = useToast();
  const [showQRModal, setShowQRModal] = useState(false);
  const [announcementContent, setAnnouncementContent] = useState("");
  const [showAnnouncementDialog, setShowAnnouncementDialog] = useState(false);
  const [showEventDialog, setShowEventDialog] = useState(false);
  const [newEvent, setNewEvent] = useState({ title: "", description: "", eventDate: "" });

  const { data: venues, isLoading: venuesLoading } = useQuery({
    queryKey: ['/api/venues'],
    queryFn: getVenues,
  });

  const { data: venueRolesData } = useQuery<{ memberships: Array<{ venueId: number; role: string }> }>({
    queryKey: ['/api/user/venue-roles'],
    queryFn: async () => {
      const res = await fetch('/api/user/venue-roles', { credentials: 'include' });
      if (!res.ok) return { memberships: [] };
      return res.json();
    },
    enabled: !!user,
  });

  const memberVenueIds = new Set((venueRolesData?.memberships || []).map(m => m.venueId));
  const ownedVenue = venues?.find((v: Venue) => v.ownerId === user?.id || memberVenueIds.has(v.id));

  const { data: stats, isLoading: statsLoading } = useQuery<VenueStats>({
    queryKey: ['/api/admin/venues', ownedVenue?.id, 'stats'],
    queryFn: () => getVenueStats(ownedVenue!.id),
    enabled: !!ownedVenue?.id,
  });

  const { data: activeUsers, isLoading: usersLoading } = useQuery<CheckIn[]>({
    queryKey: ['/api/venue', ownedVenue?.id, 'users'],
    queryFn: () => getVenueUsers(ownedVenue!.id),
    enabled: !!ownedVenue?.id,
  });

  const { data: events } = useQuery({
    queryKey: ['/api/venue', ownedVenue?.id, 'events'],
    queryFn: () => getVenueEvents(ownedVenue!.id),
    enabled: !!ownedVenue?.id,
  });

  const { data: reservations } = useQuery<Reservation[]>({
    queryKey: ['/api/venue', ownedVenue?.id, 'reservations'],
    queryFn: () => getVenueReservations(ownedVenue!.id),
    enabled: !!ownedVenue?.id,
  });

  const { data: qrData } = useQuery({
    queryKey: ['/api/venue', ownedVenue?.id, 'qr'],
    queryFn: () => getVenueQRCode(ownedVenue!.id),
    enabled: !!ownedVenue?.id,
  });

  const announcementMutation = useMutation({
    mutationFn: ({ venueId, content }: { venueId: number; content: string }) =>
      createAnnouncement(venueId, content),
    onSuccess: () => {
      setAnnouncementContent("");
      setShowAnnouncementDialog(false);
      toast({
        title: "Announcement Posted",
        description: "Your announcement has been sent to all visitors",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to post announcement",
        variant: "destructive",
      });
    },
  });

  const eventMutation = useMutation({
    mutationFn: () => createVenueEvent(ownedVenue!.id, {
      title: newEvent.title,
      description: newEvent.description,
      eventDate: newEvent.eventDate,
    }),
    onSuccess: () => {
      setNewEvent({ title: "", description: "", eventDate: "" });
      setShowEventDialog(false);
      queryClient.invalidateQueries({ queryKey: ['/api/venue', ownedVenue?.id, 'events'] });
      toast({
        title: "Event Created",
        description: "Your event has been published",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create event",
        variant: "destructive",
      });
    },
  });

  if (authLoading || venuesLoading) {
    return (
      <div className="space-y-6 p-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      </div>
    );
  }

  const hasVenueRole = venueRolesData?.memberships && venueRolesData.memberships.length > 0;
  if (!user || (user.userType !== 'venue' && !hasVenueRole)) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
              <ShieldX className="h-8 w-8 text-red-600" />
            </div>
            <CardTitle className="text-2xl text-red-600">Access Denied</CardTitle>
            <CardDescription>
              This dashboard is only accessible to venue owners. Please log in with a venue account.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (!ownedVenue) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">No Venue Found</CardTitle>
            <CardDescription>
              You don't have any venues associated with your account yet. Contact support to set up your venue.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const venueType = ownedVenue.venueType || "bar";
  const analytics = generateMockAnalytics(venueType);

  const renderVenueSpecificFeatures = () => {
    switch (venueType) {
      case "bar":
      case "club":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Busiest Hours
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Peak Time</span>
                  <Badge variant="secondary">{analytics.peakHour}</Badge>
                </div>
                <div className="space-y-2">
                  {analytics.hourlyData.map((item) => (
                    <div key={item.hour} className="flex items-center gap-2">
                      <span className="text-xs w-12">{item.hour}</span>
                      <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div 
                          className="bg-purple-500 h-2 rounded-full" 
                          style={{ width: `${Math.min(100, item.checkIns * 2.5)}%` }}
                        />
                      </div>
                      <span className="text-xs w-8">{item.checkIns}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-2">Drink Specials</h4>
                  <p className="text-sm text-muted-foreground">
                    Create promotions visible to checked-in users
                  </p>
                  <Button variant="outline" size="sm" className="mt-2">
                    <Plus className="h-4 w-4 mr-1" /> Add Special
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );

      case "restaurant":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Utensils className="h-5 w-5" />
                Reservations
              </CardTitle>
              <CardDescription>Today's bookings</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {reservations && reservations.length > 0 ? (
                  reservations.slice(0, 5).map((res: Reservation) => (
                    <div key={res.id} className="flex justify-between items-center p-2 bg-gray-50 dark:bg-gray-800 rounded">
                      <div>
                        <span className="font-medium">{res.time}</span>
                        <span className="text-sm text-muted-foreground ml-2">
                          Party of {res.partySize}
                        </span>
                      </div>
                      <Badge variant={res.status === "confirmed" ? "default" : "secondary"}>
                        {res.status}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No reservations today</p>
                )}
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-2">Table Status</h4>
                  <div className="grid grid-cols-4 gap-2">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((table) => (
                      <div 
                        key={table}
                        className={`p-2 text-center rounded text-xs ${
                          Math.random() > 0.5 
                            ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" 
                            : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                        }`}
                      >
                        T{table}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );

      case "cafe":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Coffee className="h-5 w-5" />
                Cafe Analytics
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Avg Session Duration</span>
                  <Badge variant="secondary">{analytics.avgSessionDuration}</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Quiet Hours</span>
                  <Badge variant="outline">2pm - 4pm</Badge>
                </div>
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-2">Study Groups</h4>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-amber-500" />
                    <span>{Math.floor(Math.random() * 5) + 2} active study groups</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );

      case "gym":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Dumbbell className="h-5 w-5" />
                Gym Dashboard
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Member Check-ins Today</span>
                  <Badge variant="secondary">{stats?.totalCheckIns || 0}</Badge>
                </div>
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-2">Class Schedule</h4>
                  <div className="space-y-2">
                    {["Yoga - 9am", "HIIT - 12pm", "Spin - 5pm", "Boxing - 7pm"].map((cls) => (
                      <div key={cls} className="flex items-center gap-2 text-sm">
                        <Calendar className="h-3 w-3" />
                        {cls}
                      </div>
                    ))}
                  </div>
                  <Button variant="outline" size="sm" className="mt-3">
                    <Plus className="h-4 w-4 mr-1" /> Add Class
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );

      case "gallery":
        return (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Palette className="h-5 w-5" />
                Gallery Features
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Current Exhibition</h4>
                  <p className="text-sm text-muted-foreground">
                    Featured Artists section coming soon
                  </p>
                </div>
                <div className="pt-4 border-t">
                  <h4 className="font-medium mb-2">Upcoming Events</h4>
                  {events && events.length > 0 ? (
                    events.slice(0, 3).map((event: any) => (
                      <div key={event.id} className="text-sm py-1">
                        {event.title}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">No upcoming events</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );

      default:
        return null;
    }
  };

  return (
    <div className="vv-glass vv-glass-v3 vv-glass-card space-y-6 p-1 overflow-y-auto" data-glass="true">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground">
              {ownedVenue.name}
            </h1>
            <Badge className={venueTypeColors[venueType] || "bg-gray-100"}>
              {venueTypeIcons[venueType]}
              <span className="ml-1 capitalize">{venueType}</span>
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">{ownedVenue.location}</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <Button variant="outline" size="sm" className="vv-btn-outline" onClick={() => setShowQRModal(true)}>
            <QrCode className="h-4 w-4 mr-1" /> QR Code
          </Button>
          <Button variant="outline" size="sm" className="vv-btn-outline" onClick={() => setLocation(`/venue/${ownedVenue.id}`)}>
            <Settings className="h-4 w-4 mr-1" /> View Venue
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Now</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{activeUsers?.length || 0}</div>
            <p className="text-xs text-muted-foreground">Currently checked in</p>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Check-ins</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalCheckIns || 0}</div>
            <p className="text-xs text-muted-foreground">+{analytics.returnVisitors}% return visitors</p>
          </CardContent>
        </Card>
        <Card className="vv-glass-v3 vv-glass-card" data-glass="true">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Reactions Received</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalReactions || 0}</div>
            <p className="text-xs text-muted-foreground">Waves, likes & messages</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex gap-2 flex-shrink-0 flex-wrap">
        <Dialog open={showAnnouncementDialog} onOpenChange={setShowAnnouncementDialog}>
          <DialogTrigger asChild>
            <Button className="bg-cyan-500 hover:bg-cyan-600 text-white">
              <Megaphone className="h-4 w-4 mr-2" />
              Post Announcement
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Post Announcement</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Message</Label>
                <Textarea
                  value={announcementContent}
                  onChange={(e) => setAnnouncementContent(e.target.value)}
                  placeholder="Share updates with your visitors..."
                  rows={4}
                  className="mt-1"
                />
              </div>
              <Button
                onClick={() => announcementMutation.mutate({ venueId: ownedVenue.id, content: announcementContent })}
                disabled={announcementMutation.isPending || !announcementContent.trim()}
                className="w-full bg-cyan-500 hover:bg-cyan-600 text-white"
              >
                {announcementMutation.isPending ? "Posting..." : "Post"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={showEventDialog} onOpenChange={setShowEventDialog}>
          <DialogTrigger asChild>
            <Button variant="outline" className="vv-btn-outline">
              <Calendar className="h-4 w-4 mr-2" />
              Create Event
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Event</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Event Title</Label>
                <Input
                  value={newEvent.title}
                  onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                  placeholder="Event name"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea
                  value={newEvent.description}
                  onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                  placeholder="Event details"
                  rows={3}
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Date & Time</Label>
                <Input
                  type="datetime-local"
                  value={newEvent.eventDate}
                  onChange={(e) => setNewEvent({ ...newEvent, eventDate: e.target.value })}
                  className="mt-1"
                />
              </div>
              <Button
                onClick={() => eventMutation.mutate()}
                disabled={eventMutation.isPending || !newEvent.title.trim()}
                className="w-full bg-cyan-500 hover:bg-cyan-600 text-white"
              >
                {eventMutation.isPending ? "Creating..." : "Create Event"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Tabs defaultValue="analytics" className="w-full">
        <TabsList>
          <TabsTrigger value="analytics">
            <BarChart3 className="h-4 w-4 mr-1" /> Analytics
          </TabsTrigger>
          <TabsTrigger value="activity">
            <Activity className="h-4 w-4 mr-1" /> Activity
          </TabsTrigger>
          <TabsTrigger value="features">
            <Settings className="h-4 w-4 mr-1" /> Features
          </TabsTrigger>
        </TabsList>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Weekly Check-ins</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {analytics.weeklyData.map((item) => (
                    <div key={item.day} className="flex items-center gap-2">
                      <span className="text-sm w-10">{item.day}</span>
                      <div className="flex-1 bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                        <div 
                          className="bg-primary h-3 rounded-full" 
                          style={{ width: `${Math.min(100, item.checkIns)}%` }}
                        />
                      </div>
                      <span className="text-sm w-8 text-right">{item.checkIns}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {renderVenueSpecificFeatures()}
          </div>
        </TabsContent>

        <TabsContent value="activity" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>Live feed of venue activity</CardDescription>
            </CardHeader>
            <CardContent>
              {activeUsers && activeUsers.length > 0 ? (
                <div className="space-y-3">
                  {activeUsers.slice(0, 10).map((user: CheckIn) => (
                    <div key={user.id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                          <span className="text-sm font-medium">{user.displayName.charAt(0)}</span>
                        </div>
                        <div>
                          <p className="font-medium text-sm">{user.displayName}</p>
                          <p className="text-xs text-muted-foreground">{user.status}</p>
                        </div>
                      </div>
                      {user.tag && (
                        <Badge variant="secondary" className="text-xs">{user.tag}</Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No active users at the moment
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="features" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {renderVenueSpecificFeatures()}
            
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Venue Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button variant="outline" className="w-full justify-start" onClick={() => setShowQRModal(true)}>
                  <QrCode className="h-4 w-4 mr-2" />
                  View & Download QR Code
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={() => setLocation(`/venue/${ownedVenue.id}`)}>
                  <Settings className="h-4 w-4 mr-2" />
                  Edit Venue Information
                </Button>
                <Button variant="outline" className="w-full justify-start" onClick={() => setShowAnnouncementDialog(true)}>
                  <Megaphone className="h-4 w-4 mr-2" />
                  Manage Announcements
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {qrData && (
        <QRCodeModal
          isOpen={showQRModal}
          onClose={() => setShowQRModal(false)}
          venueName={ownedVenue.name}
          qrCode={qrData.qrCode}
          checkInCode={qrData.checkInCode}
        />
      )}
    </div>
  );
}
