import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { MapPin, Plus, Building2, Check, X, Edit2, Archive } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface Location {
  id: string;
  name: string;
  address: string | null;
  is_active: boolean;
  created_at: string;
}

export function LocationManager() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newLocation, setNewLocation] = useState({ name: "", address: "" });
  const [editForm, setEditForm] = useState({ name: "", address: "", is_active: true });
  const { toast } = useToast();
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  const fetchLocations = useCallback(async () => {
    try {
      const response = await authFetch(`${API_URL}/locations`);
      if (!response.ok) throw new Error("Failed to fetch locations");
      const data = await response.json();
      setLocations(data.locations || []);
    } catch {
      toast({ title: "Error", description: "Failed to load locations", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [API_URL, toast, authFetch]);

  useEffect(() => {
    fetchLocations();
  }, [fetchLocations]);

  const handleCreate = async () => {
    if (!newLocation.name.trim()) {
      toast({ title: "Error", description: "Location name is required", variant: "destructive" });
      return;
    }

    try {
      const response = await authFetch(`${API_URL}/locations`, {
        method: "POST",
        body: JSON.stringify(newLocation),
      });

      if (!response.ok) throw new Error("Failed to create location");

      toast({ title: "Success", description: "Location created successfully" });
      setNewLocation({ name: "", address: "" });
      setIsCreating(false);
      fetchLocations();
    } catch {
      toast({ title: "Error", description: "Failed to create location", variant: "destructive" });
    }
  };

  const handleUpdate = async (id: string) => {
    try {
      const response = await authFetch(`${API_URL}/locations/${id}`, {
        method: "PUT",
        body: JSON.stringify(editForm),
      });

      if (!response.ok) throw new Error("Failed to update location");

      toast({ title: "Success", description: "Location updated successfully" });
      setEditingId(null);
      fetchLocations();
    } catch {
      toast({ title: "Error", description: "Failed to update location", variant: "destructive" });
    }
  };

  const startEdit = (location: Location) => {
    setEditingId(location.id);
    setEditForm({
      name: location.name,
      address: location.address || "",
      is_active: location.is_active,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5" />
          <h3 className="text-lg font-medium">Locations & Warehouses</h3>
        </div>
        <Button onClick={() => setIsCreating(true)} size="sm" className="gap-2">
          <Plus className="h-4 w-4" />
          Add Location
        </Button>
      </div>

      <AnimatePresence>
        {isCreating && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card>
              <CardHeader>
                <CardTitle className="text-base">New Location</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="loc-name">Location Name *</Label>
                  <Input
                    id="loc-name"
                    placeholder="e.g., Main Warehouse"
                    value={newLocation.name}
                    onChange={(e) => setNewLocation({ ...newLocation, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="loc-address">Address</Label>
                  <Input
                    id="loc-address"
                    placeholder="e.g., 123 Business St, City"
                    value={newLocation.address}
                    onChange={(e) => setNewLocation({ ...newLocation, address: e.target.value })}
                  />
                </div>
                <div className="flex gap-2">
                  <Button onClick={handleCreate} className="gap-2">
                    <Check className="h-4 w-4" />
                    Create
                  </Button>
                  <Button variant="outline" onClick={() => setIsCreating(false)} className="gap-2">
                    <X className="h-4 w-4" />
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence>
          {locations.map((location) => (
            <motion.div
              key={location.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              layout
            >
              <Card className={!location.is_active ? "opacity-60" : ""}>
                <CardContent className="p-4">
                  {editingId === location.id ? (
                    <div className="space-y-3">
                      <Input
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        placeholder="Location name"
                      />
                      <Input
                        value={editForm.address}
                        onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                        placeholder="Address"
                      />
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          id={`active-${location.id}`}
                          checked={editForm.is_active}
                          onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                          className="rounded border-gray-300"
                        />
                        <Label htmlFor={`active-${location.id}`} className="text-sm cursor-pointer">
                          Active
                        </Label>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleUpdate(location.id)} className="gap-1">
                          <Check className="h-3 w-3" /> Save
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium">{location.name}</span>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => startEdit(location)}
                          >
                            <Edit2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      {location.address && (
                        <p className="text-sm text-muted-foreground pl-6">{location.address}</p>
                      )}
                      <div className="flex items-center gap-2 pl-6">
                        <Badge variant={location.is_active ? "default" : "secondary"} className="text-xs">
                          {location.is_active ? "Active" : "Archived"}
                        </Badge>
                        {!location.is_active && <Archive className="h-3 w-3 text-muted-foreground" />}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {locations.length === 0 && !isCreating && (
        <div className="text-center py-12 border-2 border-dashed rounded-lg">
          <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
          <p className="text-muted-foreground">No locations configured yet</p>
          <Button variant="outline" onClick={() => setIsCreating(true)} className="mt-3">
            Create your first location
          </Button>
        </div>
      )}
    </div>
  );
}
