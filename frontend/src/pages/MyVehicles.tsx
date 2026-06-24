import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2, Edit, Car, Bike, Zap, Clock, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { vehicleApi, parkingApi, Vehicle } from "@/lib/api";
import { QUERY_KEYS, STORAGE_KEYS } from "@/lib/constants";

const MyVehicles = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: vehicles, isLoading, error, refetch } = useQuery<Vehicle[]>({
    queryKey: ["my-vehicles"],
    queryFn: () => vehicleApi.getAll(),
  });

  const { data: activeSession } = useQuery({
    queryKey: [QUERY_KEYS.ACTIVE_SESSION],
    queryFn: parkingApi.getMyActiveSession,
    enabled: !!localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN),
    refetchInterval: 30000,
  });

  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    vehicleType: "",
    vehicleNumber: "",
    model: "",
    color: "",
    isEV: false,
    ownerName: "",
    phoneNumber: "",
    memberId: "",
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Vehicle> }) => vehicleApi.update(id, data),
    onSuccess: () => {
      toast({ title: "Success!", description: "Vehicle updated successfully!" });
      setIsEditDialogOpen(false);
      setEditingVehicle(null);
      refetch();
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.response?.data?.error || "Failed to update vehicle.",
        variant: "destructive",
      });
    },
  });

  const handleEdit = (vehicle: Vehicle) => {
    setEditingVehicle(vehicle);
    setEditFormData({
      vehicleType: vehicle.vehicle_type,
      vehicleNumber: vehicle.vehicle_number,
      model: vehicle.model || "",
      color: vehicle.color || "",
      isEV: vehicle.is_ev,
      ownerName: vehicle.owner_name,
      phoneNumber: vehicle.phone_number || "",
      memberId: vehicle.member_id || "",
    });
    setIsEditDialogOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVehicle) return;
    if (!editFormData.vehicleType || !editFormData.vehicleNumber || !editFormData.ownerName) {
      toast({ title: "Missing Information", description: "Please fill in all required fields.", variant: "destructive" });
      return;
    }
    updateMutation.mutate({
      id: editingVehicle.id!,
      data: {
        vehicle_type: editFormData.vehicleType as 'car' | 'bike',
        vehicle_number: editFormData.vehicleNumber,
        model: editFormData.model || undefined,
        color: editFormData.color || undefined,
        is_ev: editFormData.isEV,
        owner_name: editFormData.ownerName,
        phone_number: editFormData.phoneNumber || undefined,
        member_id: editFormData.memberId,
      },
    });
  };

  const handleEditInputChange = (field: string, value: string | boolean) => {
    setEditFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleDelete = async (id: number) => {
    if (window.confirm("Are you sure you want to delete this vehicle?")) {
      try {
        await vehicleApi.delete(id);
        toast({ title: "Deleted", description: "Vehicle removed successfully." });
        refetch();
      } catch {
        toast({ title: "Error", description: "Failed to delete vehicle.", variant: "destructive" });
      }
    }
  };

  const getVehicleIcon = (type: string, isEv: boolean) => {
    if (isEv) return <Zap className="w-5 h-5 text-green-500" />;
    return type === "bike" ? <Bike className="w-5 h-5 text-blue-500" /> : <Car className="w-5 h-5 text-blue-600" />;
  };

  const getVehicleTypeColor = (type: string) => {
    switch (type) {
      case "car": return "bg-blue-100 text-blue-800";
      case "bike": return "bg-green-100 text-green-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  if (isLoading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-background via-vnr-blue-muted/10 to-background py-8">
        <div className="container mx-auto px-4 text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-vnr-blue mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Loading your vehicles...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-background via-vnr-blue-muted/10 to-background py-8">
        <div className="container mx-auto px-4 text-center">
          <p className="text-red-500">Error loading vehicles. Please try again.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-background via-vnr-blue-muted/10 to-background py-6 md:py-8">
      <div className="container mx-auto px-4">
        <div className="text-center mb-6 md:mb-8 vnr-fade-in">
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-foreground mb-3 md:mb-4">My Vehicles</h1>
          <p className="text-base md:text-lg text-muted-foreground">View and manage your registered vehicles</p>
        </div>

        {/* Active Session Banner */}
        {activeSession && (
          <div className="max-w-7xl mx-auto mb-6">
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-green-100 rounded-full flex items-center justify-center">
                  <Clock className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="font-semibold text-green-800">Vehicle Currently Parked</p>
                  <p className="text-sm text-green-600">
                    {activeSession.vehicle_number} · Entry at {new Date(activeSession.entry_time).toLocaleTimeString()}
                  </p>
                </div>
              </div>
              <Badge className="bg-green-600 text-white">ACTIVE</Badge>
            </div>
          </div>
        )}

        {/* Vehicles Grid */}
        {vehicles && vehicles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 max-w-7xl mx-auto">
            {vehicles.map((vehicle) => {
              const isParked = activeSession?.vehicle_number === vehicle.vehicle_number;
              return (
                <Card key={vehicle.id} className={`vnr-card-gradient shadow-large hover:shadow-xl transition-all duration-300 vnr-hover-lift ${isParked ? 'border-green-400 border-2' : ''}`}>
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        {getVehicleIcon(vehicle.vehicle_type, vehicle.is_ev)}
                        <div>
                          <CardTitle className="text-lg">{vehicle.vehicle_number}</CardTitle>
                          <CardDescription>{vehicle.model}</CardDescription>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge className={getVehicleTypeColor(vehicle.vehicle_type)}>{vehicle.vehicle_type.toUpperCase()}</Badge>
                        {vehicle.is_ev && <Badge className="bg-green-100 text-green-700 text-xs"><Zap className="h-3 w-3 mr-1" />EV</Badge>}
                        {isParked && <Badge className="bg-green-600 text-white text-xs"><CheckCircle className="h-3 w-3 mr-1" />Parked</Badge>}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Owner:</span>
                        <span className="font-semibold">{vehicle.owner_name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Color:</span>
                        <span className="font-semibold">{vehicle.color || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Member ID:</span>
                        <span className="font-semibold">{vehicle.member_id || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Phone:</span>
                        <span className="font-semibold">{vehicle.phone_number || '—'}</span>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2 pt-2">
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => handleEdit(vehicle)}>
                        <Edit className="w-4 h-4 mr-2" /> Edit
                      </Button>
                      <Button variant="destructive" size="sm" className="flex-1" onClick={() => handleDelete(vehicle.id!)}>
                        <Trash2 className="w-4 h-4 mr-2" /> Delete
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="w-24 h-24 mx-auto bg-vnr-blue/10 rounded-full flex items-center justify-center mb-4 text-4xl">🚗</div>
            <h3 className="text-xl font-semibold text-foreground mb-2">No Vehicles Registered</h3>
            <p className="text-muted-foreground mb-6">You haven't registered any vehicles yet.</p>
            <Link to="/register" className="inline-flex items-center justify-center px-6 py-3 text-lg font-semibold text-white bg-vnr-blue hover:bg-vnr-blue-dark rounded-xl shadow-vnr hover:shadow-xl transition-all duration-300">
              Register Your First Vehicle
            </Link>
          </div>
        )}

        {/* Edit Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Vehicle</DialogTitle>
              <DialogDescription>Update your vehicle registration details.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Vehicle Type *</Label>
                <Select value={editFormData.vehicleType} onValueChange={(v) => handleEditInputChange("vehicleType", v)}>
                  <SelectTrigger className="h-12 border-2"><SelectValue placeholder="Select type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="car">Car</SelectItem>
                    <SelectItem value="bike">Bike</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Vehicle Number *</Label>
                <Input value={editFormData.vehicleNumber} onChange={(e) => handleEditInputChange("vehicleNumber", e.target.value.toUpperCase())} className="h-12 border-2 font-mono" placeholder="e.g. TS09EA1234" />
              </div>

              <div className="space-y-2">
                <Label>Model</Label>
                <Input value={editFormData.model} onChange={(e) => handleEditInputChange("model", e.target.value)} className="h-12 border-2" placeholder="e.g. Honda City" />
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <Input value={editFormData.color} onChange={(e) => handleEditInputChange("color", e.target.value)} className="h-12 border-2" placeholder="e.g. White" />
              </div>

              <div className="flex items-center justify-between p-4 bg-vnr-blue/5 rounded-lg border border-vnr-blue/20">
                <div>
                  <Label>Electric Vehicle (EV)</Label>
                  <p className="text-xs text-muted-foreground">Is this an electric or hybrid vehicle?</p>
                </div>
                <Switch checked={editFormData.isEV} onCheckedChange={(v) => handleEditInputChange("isEV", v)} />
              </div>

              <div className="space-y-2">
                <Label>Owner Name *</Label>
                <Input value={editFormData.ownerName} onChange={(e) => handleEditInputChange("ownerName", e.target.value)} className="h-12 border-2" placeholder="Full name" />
              </div>

              {/* Phone number is managed automatically through the user profile */}

              {/* Member ID is managed automatically through the user profile */}

              <Button type="submit" disabled={updateMutation.isPending} className="w-full h-12 text-lg font-semibold bg-vnr-blue hover:bg-vnr-blue-dark text-white rounded-lg">
                {updateMutation.isPending ? "Updating..." : "Update Vehicle"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
};

export default MyVehicles;
