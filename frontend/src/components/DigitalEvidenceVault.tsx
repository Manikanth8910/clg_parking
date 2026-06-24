import { useQuery } from "@tanstack/react-query";
import { vehicleApi, ViolationLog } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Camera, Eye, MapPin, Calendar, User, Search, Loader2 } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { Label } from "@/components/ui/label";
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from "@/components/ui/select";
import { Download } from "lucide-react";
import { exportApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

const DigitalEvidenceVault = () => {
    const [searchTerm, setSearchTerm] = useState("");
    const [issueFilter, setIssueFilter] = useState("all");
    const [vehicleFilter, setVehicleFilter] = useState<"all" | "wrong_parking">("all");
    const [isDownloading, setIsDownloading] = useState(false);
    const { toast } = useToast();
    
// Get current user to check roles - download allowed for superadmin, admin, security
    const userStr = localStorage.getItem("user");
    const currentUser = userStr ? JSON.parse(userStr) : null;
    const canDownload = currentUser?.role === 'superadmin' || currentUser?.role === 'admin' || currentUser?.role === 'security';
    const userRole = currentUser?.role || 'user';
    
    const { data: violations, isLoading, error } = useQuery({
        queryKey: ['violations-all'],
        queryFn: vehicleApi.getAllViolations,
    });

    // Filter by vehicle type: all vehicles or wrong parking only
    const evidenceList = violations?.filter(v => {
        if (vehicleFilter === "wrong_parking") {
            return v.issue_type === "WRONG_PARKING" && v.image_url;
        }
        return !!v.image_url;
    }) || [];
    
    const filteredEvidence = evidenceList.filter(v => {
        const matchesSearch = v.vehicle_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
            v.owner_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            v.issue_type.toLowerCase().includes(searchTerm.toLowerCase());
            
        const matchesFilter = issueFilter === "all" || v.issue_type === issueFilter;
        
        return matchesSearch && matchesFilter;
    });

    const handleDownload = async () => {
        try {
            setIsDownloading(true);
            await exportApi.exportWrongParking();
            toast({
                title: "Download Started",
                description: "Wrong parking details are being exported to CSV.",
            });
        } catch (error) {
            console.error("Download error:", error);
            toast({
                title: "Download Failed",
                description: "Failed to export wrong parking details.",
                variant: "destructive"
            });
        } finally {
            setIsDownloading(false);
        }
    };

    if (isLoading) return (
        <div className="flex justify-center p-20">
            <Loader2 className="animate-spin h-10 w-10 text-vnr-blue" />
        </div>
    );

    return (
        <Card className="vnr-glass border-vnr-blue/20">
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="text-xl flex items-center gap-2">
                        <Camera className="h-5 w-5 text-vnr-blue" />
                        Digital Evidence Vault
                    </CardTitle>
                    <CardDescription>Secure photographic repository of all infrastructure & security violations</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-vnr-blue/5 text-vnr-blue border-vnr-blue/20 px-3">
                        Total Evidence: {evidenceList.length}
                    </Badge>
                </div>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="flex flex-col md:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="Search by plate number, owner, or violation type..." 
                            className="pl-10"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
<div className="flex items-center gap-2">
                        {/* Vehicle Filter: Wrong Parking vs All Vehicles */}
                        <Select value={vehicleFilter} onValueChange={(value: "all" | "wrong_parking") => setVehicleFilter(value)}>
                            <SelectTrigger className="w-[160px]">
                                <SelectValue placeholder="Filter by Type" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Vehicles</SelectItem>
                                <SelectItem value="wrong_parking">Wrong Parking</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={issueFilter} onValueChange={setIssueFilter}>
                            <SelectTrigger className="w-[180px]">
                                <SelectValue placeholder="Filter by Issue" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Violations</SelectItem>
                                <SelectItem value="WRONG_PARKING">Wrong Parking</SelectItem>
                                <SelectItem value="NO_PARKING">No Parking Zone</SelectItem>
                                <SelectItem value="OVERSTAY">Overstay</SelectItem>
                                <SelectItem value="BLOCKING">Blocking Traffic</SelectItem>
                            </SelectContent>
                        </Select>

{canDownload && (
                            <Button 
                                variant="outline" 
                                className="gap-2 border-vnr-blue/20 text-vnr-blue hover:bg-vnr-blue/5"
                                onClick={handleDownload}
                                disabled={isDownloading}
                            >
                                {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                                Export CSV ({userRole === 'superadmin' ? 'Super Admin' : userRole === 'admin' ? 'Admin' : 'Security'})
                            </Button>
                        )}
                    </div>
                </div>

                <ScrollArea className="h-[600px] border rounded-xl bg-muted/20 p-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {filteredEvidence.map((log) => (
                            <Dialog key={log.id}>
                                <DialogTrigger asChild>
                                    <div className="group relative bg-card border border-border rounded-xl  overflow-hidden cursor-pointer hover:shadow-xl transition-all duration-300 hover:border-vnr-blue/40">
                                        <div className="aspect-[4/3] bg-muted relative overflow-hidden">
                                            <img 
                                                src={log.image_url?.startsWith('http') ? log.image_url : `${import.meta.env.VITE_API_BASE_URL || ''}${log.image_url}`} 
                                                alt="Violation" 
                                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                            />
                                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                <Button variant="secondary" size="sm" className="gap-2">
                                                    <Eye className="h-4 w-4" /> View Evidence
                                                </Button>
                                            </div>
                                            <Badge className="absolute top-2 right-2 bg-black/60 backdrop-blur-md text-[10px] font-mono border-none">
                                                #{log.id}
                                            </Badge>
                                        </div>
                                        <div className="p-3 space-y-2">
                                            <div className="flex justify-between items-center">
                                                <span className="text-sm font-bold font-mono text-vnr-blue uppercase">{log.vehicle_number}</span>
                                                <Badge variant="outline" className="text-[9px] uppercase tracking-tighter shrink-0">
                                                    {log.issue_type.replace('_', ' ')}
                                                </Badge>
                                            </div>
                                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                                                <Calendar className="h-3 w-3" />
                                                <span>{format(new Date(log.created_at), "MMM d, h:mm a")}</span>
                                            </div>
                                        </div>
                                    </div>
                                </DialogTrigger>
                                <DialogContent className="max-w-4xl p-0 overflow-hidden bg-card border-none shadow-2xl">
                                    <div className="flex flex-col md:flex-row">
                                        <div className="md:w-3/5 bg-black flex items-center justify-center min-h-[400px]">
                                            <img 
                                                src={log.image_url?.startsWith('http') ? log.image_url : `${import.meta.env.VITE_API_BASE_URL || ''}${log.image_url}`} 
                                                alt="Full Evidence" 
                                                className="max-w-full max-h-[80vh] object-contain"
                                            />
                                        </div>
                                        <div className="md:w-2/5 p-6 space-y-6">
                                            <DialogHeader className="text-left">
                                                <DialogTitle className="text-2xl font-bold flex items-center gap-2">
                                                    <Camera className="h-6 w-6 text-vnr-blue" />
                                                    Evidence Details
                                                </DialogTitle>
                                            </DialogHeader>
                                            
                                            <div className="space-y-4">
                                                <div className="p-4 rounded-xl bg-muted/30 border space-y-2">
                                                    <Label className="text-xs text-muted-foreground uppercase font-bold">Violation Information</Label>
                                                    <div className="flex items-center justify-between">
                                                        <span className="font-mono text-lg font-black text-vnr-blue">{log.vehicle_number}</span>
                                                        <Badge variant="destructive">{log.issue_type}</Badge>
                                                    </div>
                                                </div>

                                                <div className="space-y-3">
                                                    <div className="flex items-center gap-3 text-sm">
                                                        <User className="h-4 w-4 text-vnr-blue" />
                                                        <div>
                                                            <p className="text-xs text-muted-foreground">Registered Owner</p>
                                                            <p className="font-semibold">{log.owner_name}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3 text-sm">
                                                        <MapPin className="h-4 w-4 text-vnr-blue" />
                                                        <div>
                                                            <p className="text-xs text-muted-foreground">Location Detected</p>
                                                            <p className="font-semibold">{log.location || "Main Campus Area"}</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3 text-sm">
                                                        <Calendar className="h-4 w-4 text-vnr-blue" />
                                                        <div>
                                                            <p className="text-xs text-muted-foreground">Timestamp</p>
                                                            <p className="font-semibold">{format(new Date(log.created_at), "PPPP 'at' p")}</p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="pt-4 border-t">
                                                    <p className="text-xs text-muted-foreground">Reported By Security ID: #{log.security_user_id}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </DialogContent>
                            </Dialog>
                        ))}
                    </div>

                    {filteredEvidence.length === 0 && (
                        <div className="text-center py-20 bg-muted/40 rounded-xl border border-dashed">
                            <Camera className="mx-auto h-12 w-12 text-muted-foreground opacity-20" />
                            <h3 className="mt-4 text-lg font-medium">No Evidence Logged</h3>
                            <p className="text-muted-foreground">Photographic evidence will appear here once reported by security members.</p>
                        </div>
                    )}
                </ScrollArea>
            </CardContent>
        </Card>
    );
};

export default DigitalEvidenceVault;
