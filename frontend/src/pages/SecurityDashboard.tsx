import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api, { vehicleApi, parkingApi, notificationApi, userApi, Vehicle } from "@/lib/api";
import { getSocket } from "@/lib/socket";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { QUERY_KEYS } from "@/lib/constants";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Search, LogIn, LogOut, AlertCircle, Shield, MessageSquare, Users, Car, Activity, MapPin, AlertTriangle, Camera, Send, Zap, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const ViolationTypes = [
    { value: 'WRONG_PARKING', label: '🛑 Wrong Parking', template: 'Your vehicle {{VEHICLE}} is incorrectly parked at {{LOCATION}}. Please move it immediately to avoid a fine.' },
    { value: 'LIGHTS_ON', label: '💡 Lights On', template: 'The lights of your vehicle {{VEHICLE}} are left on at {{LOCATION}}. Please check to prevent battery drain.' },
    { value: 'WINDOW_OPEN', label: '🪟 Window Open', template: 'A window of your vehicle {{VEHICLE}} is left open at {{LOCATION}}. Please secure your vehicle.' },
    { value: 'DOOR_AJAR', label: '🚪 Door Ajar', template: 'A door of your vehicle {{VEHICLE}} is not properly closed at {{LOCATION}}. Please check it.' },
];

const SecurityDashboard = () => {
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const [vehicleTypeFilter, setVehicleTypeFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");

    const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
    const [violationModalOpen, setViolationModalOpen] = useState(false);
    
    // Violation Form State
    const [issueType, setIssueType] = useState('WRONG_PARKING');
    const [location, setLocation] = useState('Main Campus Parking');
    const [customMessage, setCustomMessage] = useState('');
    const [selectedImage, setSelectedImage] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);

    const { toast } = useToast();
    const queryClient = useQueryClient();

    useEffect(() => {
        const socket = getSocket();
        
        const handleTicketUpdate = () => {
            queryClient.invalidateQueries({ queryKey: ['active-violations'] });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PARKING_STATS] });
        };

        socket.on('new_ticket', handleTicketUpdate);
        socket.on('ticket_updated', handleTicketUpdate);

        return () => {
            socket.off('new_ticket', handleTicketUpdate);
            socket.off('ticket_updated', handleTicketUpdate);
        };
    }, [queryClient]);
    
    useEffect(() => {
        const timer = setTimeout(() => setDebouncedQuery(searchQuery), 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setSearchQuery(e.target.value);
    };

    const allVehicles = useQuery({
        queryKey: [QUERY_KEYS.VEHICLES, 'all'],
        queryFn: () => vehicleApi.getAll(100),
    });

    const searchVehicles = useQuery({
        queryKey: [QUERY_KEYS.VEHICLES, debouncedQuery],
        queryFn: () => vehicleApi.search(debouncedQuery),
        enabled: debouncedQuery.length > 2,
    });

    const displayedVehicles = debouncedQuery.length > 2
        ? (searchVehicles.data ?? [])
        : (allVehicles.data ?? []);

    const entryMutation = useMutation({
        mutationFn: (vehicle_number: string) => parkingApi.entry(vehicle_number),
        onSuccess: () => {
            toast({ title: "Entry Recorded", description: "Vehicle entry logged successfully." });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PARKING_STATS] });
            searchVehicles.refetch();
        },
        onError: (error: any) => {
            toast({
                title: "Entry Failed",
                description: error.response?.data?._userMessage || "Failed to record entry",
                variant: "destructive"
            });
        }
    });

    const exitMutation = useMutation({
        mutationFn: (vehicle_number: string) => parkingApi.exit(vehicle_number),
        onSuccess: (data) => {
            toast({ title: "Exit Recorded", description: `Exit logged. Fee: \u20b9${data.fee}` });
            queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PARKING_STATS] });
            searchVehicles.refetch();
        },
        onError: (error: any) => {
            toast({
                title: "Exit Failed",
                description: error.response?.data?._userMessage || "Failed to record exit",
                variant: "destructive"
            });
        }
    });

    const securityMembers = useQuery({
        queryKey: [QUERY_KEYS.SECURITY_MEMBERS],
        queryFn: () => userApi.getSecurityMembers(),
    });

    const parkingStats = useQuery({
        queryKey: [QUERY_KEYS.PARKING_STATS],
        queryFn: () => parkingApi.getStats(),
        refetchInterval: 30000,
    });

    const activeViolations = useQuery({
        queryKey: ['active-violations'],
        queryFn: async () => {
            const response = await api.get('/vehicles/violations/active');
            return response.data;
        },
        refetchInterval: 10000,
    });

    // Enhanced Notification Mutation
    const notifyMutation = useMutation({
        mutationFn: async (formData: FormData) => {
            return vehicleApi.notifyOwner(formData);
        },
        onSuccess: () => {
            toast({
                title: "Alert Sent",
                description: "Alert delivered via WhatsApp and Email.",
                className: "bg-green-600 text-white"
            });
            setViolationModalOpen(false);
            setCustomMessage('');
            setSelectedImage(null);
            setImagePreview(null);
            activeViolations.refetch();
        },
        onError: (error: any) => {
            toast({
                title: "Failed to Send",
                description: error.response?.data?._userMessage || "Could not deliver notification.",
                variant: "destructive"
            });
        }
    });

    const handleIssueTypeChange = (val: string) => {
        setIssueType(val);
        const template = ViolationTypes.find(t => t.value === val)?.template || '';
        if (selectedVehicle) {
            setCustomMessage(template.replace('{{VEHICLE}}', selectedVehicle.vehicle_number).replace('{{LOCATION}}', location));
        }
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setSelectedImage(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const openViolationModal = (vehicle: Vehicle) => {
        setSelectedVehicle(vehicle);
        const template = ViolationTypes.find(t => t.value === issueType)?.template || '';
        setCustomMessage(template.replace('{{VEHICLE}}', vehicle.vehicle_number).replace('{{LOCATION}}', location));
        setViolationModalOpen(true);
    };

    const submitViolation = () => {
        if (!selectedVehicle) return;

        const formData = new FormData();
        formData.append('vehicle_number', selectedVehicle.vehicle_number);
        formData.append('issue_type', issueType);
        formData.append('location', location);
        formData.append('message_text', customMessage);
        if (selectedImage) {
            formData.append('image', selectedImage);
        }

        notifyMutation.mutate(formData);
    };

    return (
        <div className="container mx-auto p-4 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold flex items-center gap-2">
                        <Shield className="h-8 w-8 text-vnr-blue" />
                        Security Management
                    </h1>
                    <p className="text-muted-foreground">Campus vehicle tracking and compliance dashboard</p>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
                <Card className="vnr-glass border-green-500/20">
                    <CardContent className="flex items-center gap-4 p-6">
                        <Activity className="h-8 w-8 text-green-500" />
                        <div>
                            <p className="text-sm text-muted-foreground">Active Inside</p>
                            <p className="text-3xl font-bold">{parkingStats.data?.active_sessions ?? "\u2014"}</p>
                        </div>
                    </CardContent>
                </Card>
                <Card className="vnr-glass border-blue-500/20">
                    <CardContent className="flex items-center gap-4 p-6">
                        <Car className="h-8 w-8 text-blue-500" />
                        <div>
                            <p className="text-sm text-muted-foreground">Total Logs Today</p>
                            <p className="text-3xl font-bold">{parkingStats.data?.total_sessions ?? "\u2014"}</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Tabs defaultValue="verify">
                <TabsList className="bg-muted/50 p-1">
                    <TabsTrigger value="verify">Vehicle Verification</TabsTrigger>
                    <TabsTrigger value="violations" className="flex items-center gap-2">
                        Active Violations
                        <Badge variant="destructive" className="h-5 min-w-5 flex items-center justify-center p-0 px-1 text-[10px]">LIVE</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="members">Security Team</TabsTrigger>
                </TabsList>

                <TabsContent value="verify" className="space-y-4 mt-4">
                    <Card className="border-vnr-blue/20">
                        <CardHeader className="pb-4">
                            <CardTitle>Plate Recognition Search</CardTitle>
                            <CardDescription>Enter license plate number to check registration and status</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex flex-col md:flex-row gap-4">
                                <div className="relative flex-1">
                                    <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="SEARCH BY PLATE NUMBER..."
                                        value={searchQuery}
                                        onChange={handleSearchChange}
                                        className="pl-10 h-12 text-lg uppercase font-mono tracking-widest border-2 focus:border-vnr-blue shadow-sm"
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <Select value={vehicleTypeFilter} onValueChange={setVehicleTypeFilter}>
                                        <SelectTrigger className="w-24 md:w-32 h-12 border-2">
                                            <SelectValue placeholder="Type" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Types</SelectItem>
                                            <SelectItem value="car">Cars</SelectItem>
                                            <SelectItem value="bike">Bikes</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                                        <SelectTrigger className="w-32 md:w-40 h-12 border-2">
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">Any Status</SelectItem>
                                            <SelectItem value="inside">Inside Campus</SelectItem>
                                            <SelectItem value="outside">Outside</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    <Button className="vnr-hover-lift h-12 px-6 bg-vnr-blue" onClick={() => searchVehicles.refetch()}>
                                        Search
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Vehicle Results - always visible */}
                        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                            {(debouncedQuery.length > 2 ? searchVehicles.isLoading : allVehicles.isLoading) ? (
                                <p className="col-span-full text-center py-10">
                                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-vnr-blue mb-2" />
                                    Loading vehicles...
                                </p>
                            ) : displayedVehicles.filter(v => {
                                let match = true;
                                if (vehicleTypeFilter !== 'all' && v.vehicle_type !== vehicleTypeFilter) match = false;
                                if (statusFilter === 'inside' && v.parking_status !== 'active') match = false;
                                if (statusFilter === 'outside' && v.parking_status === 'active') match = false;

                                return match;
                            }).length === 0 ? (
                                <Card className="col-span-full border-destructive/50 bg-destructive/5">
                                    <CardContent className="flex flex-col items-center justify-center p-8 text-center">
                                        <AlertCircle className="h-12 w-12 text-destructive mb-4" />
                                        <h3 className="text-xl font-bold text-destructive">No Vehicles Found</h3>
                                        <p className="text-muted-foreground">No vehicles match your search or filters.</p>
                                    </CardContent>
                                </Card>
                            ) : (
                                displayedVehicles.filter(v => {
                                    let match = true;
                                    if (vehicleTypeFilter !== 'all' && v.vehicle_type !== vehicleTypeFilter) match = false;
                                    if (statusFilter === 'inside' && v.parking_status !== 'active') match = false;
                                    if (statusFilter === 'outside' && v.parking_status === 'active') match = false;
    
                                    return match;
                                }).map((vehicle) => (
                                    <Card key={vehicle.id} className={`vnr-glass border-l-4 transition-all ${vehicle.parking_status === 'active' ? 'border-l-blue-500 shadow-md scale-[1.02]' : 'border-l-slate-300 opacity-90'}`}>
                                        <CardHeader className="pb-2">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <CardTitle className="text-2xl font-mono flex items-center gap-2">
                                                        {vehicle.vehicle_number}
                                                        {vehicle.parking_status === 'active' && <Badge className="bg-blue-600 animate-pulse">INSIDE</Badge>}
                                                    </CardTitle>
                                                    <div className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                                                        <Badge variant="outline" className="text-[10px] capitalize">{vehicle.vehicle_type}</Badge>
                                                        <span>• {vehicle.model}</span>
                                                    </div>
                                                </div>
                                                {vehicle.is_ev && <Badge variant="secondary" className="bg-green-100 text-green-700">EV</Badge>}
                                            </div>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <div className="space-y-1.5 p-3 rounded-lg bg-muted/40 text-sm">
                                                <div className="flex justify-between">
                                                    <span className="text-muted-foreground">Owner:</span>
                                                    <span className="font-semibold">{vehicle.owner_name}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-muted-foreground">ID/Roll:</span>
                                                    <span className="font-mono">{vehicle.member_id}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-muted-foreground">Phone:</span>
                                                    <span className="font-mono">{vehicle.phone_number || "None"}</span>
                                                </div>
                                            </div>



                                            <Button
                                                variant="secondary"
                                                className="w-full bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200"
                                                onClick={() => openViolationModal(vehicle)}
                                            >
                                                <AlertTriangle className="w-4 h-4 mr-2" /> Report Violation
                                            </Button>
                                        </CardContent>
                                    </Card>
                                ))
                            )}
                        </div>
                </TabsContent>

                <TabsContent value="violations" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Currently Reported Violations</CardTitle>
                            <CardDescription>Verify and clear violations once owner takes action</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {activeViolations.isLoading ? (
                                    <p className="text-center py-6 text-muted-foreground">Loading violations...</p>
                                ) : (activeViolations.data ?? []).length === 0 ? (
                                    <div className="text-center py-10 bg-green-50 rounded-xl border border-green-100">
                                        <Shield className="h-10 w-10 text-green-500 mx-auto mb-2" />
                                        <p className="text-green-700 font-semibold">No active violations on campus!</p>
                                    </div>
                                ) : (
                                    activeViolations.data?.map((v: any) => (
                                        <div key={v.id} className="p-4 border rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-card shadow-sm border-l-4 border-l-amber-500">
                                            <div className="space-y-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-lg font-bold font-mono">{v.vehicle_number}</span>
                                                    <Badge variant="outline" className="bg-amber-50">{v.issue_type}</Badge>
                                                </div>
                                                <div className="text-sm text-muted-foreground flex items-center gap-4">
                                                    <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {v.location}</span>
                                                    <span className="flex items-center gap-1"><Users className="h-3 w-3" /> {v.owner_name}</span>
                                                </div>
                                                <p className="text-sm italic text-muted-foreground">"{v.message_sent}"</p>
                                            </div>
                                            <div className="flex gap-2 w-full md:w-auto">
                                                <Button 
                                                    size="sm" 
                                                    variant="default" 
                                                    className="bg-green-600 hover:bg-green-700 flex-1 md:flex-none"
                                                    disabled={v.ticket_status !== 'ACKNOWLEDGED'}
                                                    title={v.ticket_status !== 'ACKNOWLEDGED' ? "Cannot verify until the owner acknowledges the issue" : ""}
                                                    onClick={async () => {
                                                        try {
                                                            await vehicleApi.updateViolationStatus(v.id, 'VERIFIED');
                                                            toast({ title: "Violation Cleared", description: "The issue has been verified as fixed." });
                                                            activeViolations.refetch();
                                                        } catch (err: any) {
                                                            toast({ title: "Error", description: err.response?.data?._userMessage || "Failed to clear violation", variant: "destructive" });
                                                        }
                                                    }}
                                                >
                                                    {v.ticket_status !== 'ACKNOWLEDGED' ? 'Waiting for Owner' : 'Verify & Clear'}
                                                </Button>
                                                {v.phone_number && (
                                                    <Button size="icon" variant="outline" className="text-green-600 border-green-200" onClick={() => window.open(`https://wa.me/${v.phone_number.replace(/\D/g, '')}`, '_blank')}>
                                                        <MessageSquare className="h-4 w-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="members">
                    <Card className="vnr-glass">
                        <CardHeader>
                            <CardTitle>Active Security Personnel</CardTitle>
                            <CardDescription>On-duty staff and patrol members</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                {securityMembers.data?.map(member => (
                                    <div key={member.id} className="flex items-center gap-4 p-4 rounded-xl border bg-card/50">
                                        <div className="h-12 w-12 rounded-full bg-vnr-blue/10 flex items-center justify-center">
                                            <Shield className="h-6 w-6 text-vnr-blue" />
                                        </div>
                                        <div>
                                            <p className="font-bold">{member.username}</p>
                                            <p className="text-xs text-muted-foreground">{member.department || 'Patrol Unit'}</p>
                                            <Badge variant="secondary" className="mt-1 h-5 text-[10px] bg-green-50 text-green-700">Online</Badge>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Enhanced Violation Dialog */}
            <Dialog open={violationModalOpen} onOpenChange={setViolationModalOpen}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-amber-600">
                            <AlertTriangle className="h-5 w-5" />
                            Report Vehicle Violation
                        </DialogTitle>
                        <DialogDescription>
                            Submit a violation report for <strong>{selectedVehicle?.vehicle_number}</strong>. This will notify the owner instantly.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="issueType">Violation Type</Label>
                            <Select value={issueType} onValueChange={handleIssueTypeChange}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select issue type" />
                                </SelectTrigger>
                                <SelectContent>
                                    {ViolationTypes.map(type => (
                                        <SelectItem key={type.value} value={type.value}>
                                            {type.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="location">Violation Location</Label>
                            <Input 
                                id="location" 
                                value={location} 
                                onChange={(e) => setLocation(e.target.value)} 
                                placeholder="e.g. Near Library, Block A"
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="message">Owner Notification Message</Label>
                            <Textarea 
                                id="message" 
                                value={customMessage} 
                                onChange={(e) => setCustomMessage(e.target.value)}
                                className="min-h-[100px]"
                            />
                            <p className="text-[10px] text-muted-foreground italic">
                                * Message will be sent via WhatsApp and Email.
                            </p>
                        </div>

                        <div className="grid gap-2">
                            <Label>Photo Evidence (Optional)</Label>
                            <div className="flex items-center gap-4">
                                <Button 
                                    variant="outline" 
                                    type="button" 
                                    onClick={() => document.getElementById('camera-input')?.click()}
                                    className="w-full gap-2 border-dashed border-2 h-20"
                                >
                                    <Camera className="h-5 w-5" />
                                    {selectedImage ? "Take New Photo" : "Upload/Take Photo"}
                                </Button>
                                <input 
                                    id="camera-input" 
                                    type="file" 
                                    accept="image/*" 
                                    capture="environment" 
                                    className="hidden" 
                                    onChange={handleImageChange}
                                />
                                {imagePreview && (
                                    <div className="relative h-20 w-20 rounded-md overflow-hidden border shadow-sm">
                                        <img src={imagePreview} alt="Evidence" className="h-full w-full object-cover" />
                                        <button 
                                            onClick={() => {setSelectedImage(null); setImagePreview(null);}} 
                                            className="absolute top-0 right-0 bg-red-500 text-white p-0.5"
                                        >
                                            <Shield className="h-3 w-3 rotate-45" />
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="ghost" onClick={() => setViolationModalOpen(false)}>Cancel</Button>
                        <Button 
                            className="bg-amber-600 hover:bg-amber-700" 
                            disabled={notifyMutation.isPending}
                            onClick={submitViolation}
                        >
                            {notifyMutation.isPending ? "Delivering..." : <><Send className="h-4 w-4 mr-2" /> Send Alerts</>}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default SecurityDashboard;
