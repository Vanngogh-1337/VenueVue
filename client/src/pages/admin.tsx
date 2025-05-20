import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { getVenues, createVenue, deleteVenue } from "@/lib/api";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pencil, Trash } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { InsertVenue } from "@shared/schema";

export default function Admin() {
  const { toast } = useToast();
  const [newVenue, setNewVenue] = useState<InsertVenue>({
    name: '',
    location: '',
    description: '',
    imageUrl: ''
  });

  const { data: venues, isLoading } = useQuery({
    queryKey: ['/api/venues'],
    queryFn: getVenues,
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setNewVenue(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Add a default image URL if none is provided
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
    // In a real app, this would open a modal to edit the venue
    toast({
      title: "Edit Venue",
      description: "Edit functionality would be implemented here in a full app.",
      variant: "default",
    });
  };

  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <h2 className="text-2xl font-bold mb-6">Venue Management</h2>
      
      {/* Add venue form */}
      <div className="mb-8 p-6 border border-gray-200 rounded-lg">
        <h3 className="text-lg font-bold mb-4">Add New Venue</h3>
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
              rows={3}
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
          <div className="pt-2">
            <Button 
              type="submit" 
              className="bg-primary hover:bg-primary/90 text-white font-medium py-2 px-4 rounded-lg"
              disabled={createMutation.isPending}
            >
              {createMutation.isPending ? "Adding..." : "Add Venue"}
            </Button>
          </div>
        </form>
      </div>
      
      {/* Venue list */}
      <div>
        <h3 className="text-lg font-bold mb-4">Existing Venues</h3>
        
        {isLoading ? (
          <div className="text-center py-4">Loading venues...</div>
        ) : venues && venues.length > 0 ? (
          <div className="bg-gray-50 rounded-lg overflow-hidden">
            <Table>
              <TableHeader className="bg-gray-100">
                <TableRow>
                  <TableHead className="w-[300px]">Name</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Check-ins</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {venues.map((venue) => (
                  <TableRow key={venue.id}>
                    <TableCell className="font-medium">{venue.name}</TableCell>
                    <TableCell>{venue.location}</TableCell>
                    <TableCell>
                      <span className="bg-primary-100 text-primary-800 text-xs font-medium px-2 py-1 rounded-full">
                        {venue.activeUsers}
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
      </div>
    </div>
  );
}
