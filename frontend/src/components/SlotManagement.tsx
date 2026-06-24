import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { slotApi, vehicleApi, ParkingSlot, Vehicle } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Check, X, User, Car, Settings2, ShieldCheck, MapPinned } from "lucide-react";

export const SlotManagement = () => {
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [selectedSlot, setSelectedSlot] = useState<ParkingSlot | null>(null);
    const [assignmentVehicleId, setAssignmentVehicleId] = useState<string>("");

    const { data: slots, isLoading: slotsLoading } = useQuery({
        queryKey: ['parking-slots'],
        queryFn: slotApi.getAll
    });

    const { data: vehicles } = useQuery({
        queryKey: ['all-vehicles'],
        queryFn: () => vehicleApi.getAll(500, 0)
    });

    const assignMutation = useMutation({
        mutationFn: ({ slotId, vehicleId }: { slotId: number, vehicleId: number | null }) => 
            slotApi.assign(slotId, vehicleId),
        onSuccess: () => {
            toast({ title: "Slot Updated", description: "Parking assignment successful." });
            queryClient.invalidateQueries({ queryKey: ['parking-slots'] });
            setSelectedSlot(null);
        },
        onError: (error: any) => {
            toast({ title: "Failed", description: error.response?.data?._userMessage || "Assignment failed", variant: "destructive" });
        }
    });

    if (slotsLoading) return <div>Loading parking zones...</div>;

    const zones = Array.from(new Set(slots?.map(s => s.zone))).filter(Boolean);

    return (
        <div className="space-y-6">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {slots?.map((slot) => (
                    <Card key={slot.id} className={`vnr-glass border-l-4 transition-all ${slot.is_occupied ? 'border-l-vnr-blue shadow-md' : 'border-l-green-500'}`}>
                        <CardHeader className="pb-2">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h3 className="text-xl font-bold font-mono">{slot.slot_number}</h3>
                                    <Badge variant="outline" className="text-[10px] mt-1">{slot.zone || 'Unzoned'}</Badge>
                                </div>
                                <Badge className={slot.is_occupied ? 'bg-vnr-blue' : 'bg-green-600'}>
                                    {slot.is_occupied ? 'ASSIGNED' : 'VACANT'}
                                </Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {slot.is_occupied ? (
                                <div className="space-y-2 p-3 rounded-lg bg-muted/40 text-sm">
                                    <div className="flex items-center gap-2">
                                        <Car className="h-3.5 w-3.5 text-vnr-blue" />
                                        <span className="font-mono font-bold">{slot.vehicle_number}</span>
                                    </div>
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <User className="h-3.5 w-3.5" />
                                        <span>{slot.owner_name}</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="p-3 rounded-lg bg-green-50 text-green-700 text-sm flex items-center gap-2 h-[72px]">
                                    <ShieldCheck className="h-4 w-4" />
                                    This slot is available for permanent assignment.
                                </div>
                            )}

                            <div className="flex gap-2">
                                <Dialog open={selectedSlot?.id === slot.id} onOpenChange={(open) => !open && setSelectedSlot(null)}>
                                    <DialogTrigger asChild>
                                        <Button variant="outline" size="sm" className="w-full" onClick={() => setSelectedSlot(slot)}>
                                            <Settings2 className="h-3.5 w-3.5 mr-2" />
                                            {slot.is_occupied ? 'Reassign' : 'Assign'}
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent>
                                        <DialogHeader>
                                            <DialogTitle>Parking Assignment: {slot.slot_number}</DialogTitle>
                                        </DialogHeader>
                                        <div className="space-y-4 py-4">
                                            <div className="space-y-2">
                                                <Label>Select Vehicle</Label>
                                                <Select value={assignmentVehicleId} onValueChange={setAssignmentVehicleId}>
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Choose a registered vehicle" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {vehicles?.map(v => (
                                                            <SelectItem key={v.id} value={v.id!.toString()}>
                                                                {v.vehicle_number} - {v.owner_name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                        <DialogFooter>
                                            <Button variant="ghost" onClick={() => setSelectedSlot(null)}>Cancel</Button>
                                            <Button 
                                                className="bg-vnr-blue"
                                                onClick={() => assignMutation.mutate({ slotId: slot.id, vehicleId: parseInt(assignmentVehicleId) })}
                                                disabled={!assignmentVehicleId || assignMutation.isPending}
                                            >
                                                Complete Assignment
                                            </Button>
                                        </DialogFooter>
                                    </DialogContent>
                                </Dialog>
                                
                                {slot.is_occupied && (
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="text-destructive hover:bg-destructive/5"
                                        onClick={() => assignMutation.mutate({ slotId: slot.id, vehicleId: null })}
                                        disabled={assignMutation.isPending}
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
};
