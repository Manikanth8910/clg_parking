import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { vehicleApi } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertCircle, Clock, MapPin, User, Phone, CheckCircle2, AlertTriangle, Eye, Shield, Activity, RefreshCcw, CheckSquare, XCircle } from "lucide-react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const ViolationsList = () => {
    const { toast } = useToast();
    const queryClient = useQueryClient();
    
    const { data: violations, isLoading, error, refetch } = useQuery({
        queryKey: ['violations-all'],
        queryFn: vehicleApi.getAllViolations,
        refetchInterval: 30000,
    });

    const statusMutation = useMutation({
        mutationFn: ({ id, status }: { id: number, status: 'OPENED' | 'ACKNOWLEDGED' | 'CLOSED' | 'VERIFIED' }) => 
            vehicleApi.updateViolationStatus(id, status),
        onSuccess: () => {
            toast({ title: "Status Updated", description: "Violation ticket status has been changed." });
            queryClient.invalidateQueries({ queryKey: ['violations-all'] });
        },
        onError: (error: any) => {
            toast({ 
                title: "Update Failed", 
                description: error.response?.data?._userMessage || "Could not update status",
                variant: "destructive"
            });
        }
    });

    if (isLoading) return (
        <div className="flex justify-center p-12">
            <RefreshCcw className="animate-spin h-8 w-8 text-vnr-blue" />
        </div>
    );

    if (error) return (
        <div className="text-center p-8 text-destructive">
            <AlertCircle className="mx-auto h-12 w-12 mb-2" />
            <p>Failed to load violation logs.</p>
        </div>
    );

    const getStatusIcon = (type: string) => {
        switch (type?.toUpperCase()) {
            case 'WRONG_PARKING': return <AlertTriangle className="h-4 w-4 text-red-500" />;
            case 'LIGHTS_ON': return <Shield className="h-4 w-4 text-amber-500" />;
            case 'WINDOW_OPEN': return <AlertCircle className="h-4 w-4 text-orange-500" />;
            case 'DOOR_AJAR': return <AlertCircle className="h-4 w-4 text-orange-600" />;
            default: return <AlertCircle className="h-4 w-4 text-vnr-blue" />;
        }
    };

    const getBadgeVariant = (status: string) => {
        switch (status) {
            case 'OPENED': return "destructive";
            case 'ACKNOWLEDGED': return "secondary";
            case 'CLOSED': return "outline";
            case 'VERIFIED': return "default";
            default: return "secondary";
        }
    };

    return (
        <Card className="vnr-glass border-vnr-blue/20">
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="text-xl flex items-center gap-2">
                        <Shield className="h-5 w-5 text-vnr-blue" />
                        Violation Loop Control
                    </CardTitle>
                    <CardDescription>Track and resolve security incidents across campus</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={() => refetch()} className="h-8">
                    <RefreshCcw className="h-3.5 w-3.5 mr-2" />
                    Live Sync
                </Button>
            </CardHeader>
            <CardContent>
                <ScrollArea className="h-[700px] pr-4">
                    <div className="space-y-4">
                        {violations?.map((log) => (
                            <div 
                                key={log.id} 
                                className={`group relative border p-5 rounded-2xl transition-all hover:shadow-lg animate-in fade-in slide-in-from-right-4 duration-300 ${log.ticket_status === 'VERIFIED' ? 'bg-green-50/30 dark:bg-green-900/10 border-green-200 dark:border-green-900/30 grayscale-[0.5]' : 'bg-card border-border'}`}
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2.5 rounded-xl ${log.ticket_status === 'VERIFIED' ? 'bg-green-100 dark:bg-green-900/30' : 'bg-muted'}`}>
                                            {getStatusIcon(log.issue_type)}
                                        </div>
                                        <div>
                                            <h4 className="font-bold uppercase tracking-tight text-foreground flex items-center gap-2">
                                                {log.issue_type?.replace('_', ' ')}
                                                {log.ticket_status === 'VERIFIED' && <CheckCircle2 className="h-4 w-4 text-green-600" />}
                                            </h4>
                                            <p className="text-sm font-mono text-vnr-blue font-semibold">{log.vehicle_number}</p>
                                        </div>
                                    </div>
                                    <Badge variant={getBadgeVariant(log.ticket_status)} className="px-3 py-1 rounded-full text-[10px] font-bold tracking-widest">
                                        {log.ticket_status}
                                    </Badge>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <MapPin className="h-3.5 w-3.5" />
                                            <span>Location: <span className="text-foreground font-medium">{log.location || "Campus"}</span></span>
                                        </div>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <User className="h-3.5 w-3.5" />
                                            <span>Owner: <span className="text-foreground font-medium">{log.owner_name}</span></span>
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <Clock className="h-3.5 w-3.5" />
                                            <span>{log.created_at ? format(new Date(log.created_at), "MMM d, h:mm a") : "N/A"}</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            <Shield className="h-3.5 w-3.5" />
                                            <span>By: <span className="font-medium">{log.reported_by || "Security Team"}</span></span>
                                        </div>
                                    </div>
                                </div>

                                {log.message_sent && (
                                    <div className="bg-muted/30 dark:bg-muted/10 p-3 rounded-lg mb-4 text-sm italic text-muted-foreground border-l-2 border-vnr-blue/20">
                                        "{log.message_sent}"
                                    </div>
                                )}

                                <div className="pt-4 border-t flex flex-wrap gap-3 items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        {log.image_url && (
                                            <Dialog>
                                                <DialogTrigger asChild>
                                                    <Button variant="outline" size="sm" className="h-8 gap-1.5 vnr-hover-lift">
                                                        <Eye className="h-3.5 w-3.5" /> Photo Evidence
                                                    </Button>
                                                </DialogTrigger>
                                                <DialogContent className="max-w-3xl">
                                                    <DialogHeader>
                                                        <DialogTitle>Violation Evidence: {log.vehicle_number}</DialogTitle>
                                                    </DialogHeader>
                                                    <div className="mt-2 rounded-xl overflow-hidden border shadow-inner">
                                                        <img 
                                                            src={log.image_url.startsWith('http') ? log.image_url : `${import.meta.env.VITE_API_BASE_URL || ''}${log.image_url}`} 
                                                            alt="Violation Evidence"
                                                            className="w-full h-auto object-contain max-h-[70vh]"
                                                        />
                                                    </div>
                                                </DialogContent>
                                            </Dialog>
                                        )}
                                        <Badge variant="outline" className="h-8 px-2 font-mono text-[10px] text-muted-foreground">
                                            {log.phone_number}
                                        </Badge>
                                    </div>
                                    
                                    <div className="flex gap-2">
                                        {log.ticket_status === 'OPENED' && (
                                            <Button 
                                                size="sm" 
                                                variant="secondary" 
                                                onClick={() => statusMutation.mutate({ id: log.id, status: 'ACKNOWLEDGED' })}
                                                disabled={statusMutation.isPending}
                                            >
                                                Acknowledge
                                            </Button>
                                        )}
                                        {log.ticket_status === 'ACKNOWLEDGED' && (
                                            <Button 
                                                size="sm" 
                                                className="bg-vnr-blue"
                                                onClick={() => statusMutation.mutate({ id: log.id, status: 'CLOSED' })}
                                                disabled={statusMutation.isPending}
                                            >
                                                Mark Fixed
                                            </Button>
                                        )}
                                        {(log.ticket_status === 'CLOSED' || log.ticket_status === 'ACKNOWLEDGED' || log.ticket_status === 'OPENED') && (
                                            <Button 
                                                size="sm" 
                                                className="bg-green-600 hover:bg-green-700"
                                                onClick={() => statusMutation.mutate({ id: log.id, status: 'VERIFIED' })}
                                                disabled={statusMutation.isPending}
                                            >
                                                <CheckSquare className="h-3.5 w-3.5 mr-1" />
                                                Verify Spot
                                            </Button>
                                        )}
                                        {log.ticket_status === 'VERIFIED' && (
                                            <div className="flex items-center gap-1.5 text-xs text-green-600 dark:text-green-400 font-bold bg-green-50 dark:bg-green-900/20 px-3 py-1.5 rounded-full border border-green-200 dark:border-green-900/30">
                                                <CheckCircle2 className="h-4 w-4" /> Loop Closed
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))}

                        {violations?.length === 0 && (
                            <div className="text-center py-20 bg-muted/20 rounded-2xl border border-dashed">
                                <Activity className="mx-auto h-12 w-12 text-muted-foreground opacity-20" />
                                <h3 className="mt-4 text-lg font-medium">No violations reported</h3>
                                <p className="text-muted-foreground">System is currently clear.</p>
                            </div>
                        )}
                    </div>
                </ScrollArea>
            </CardContent>
        </Card>
    );
};

export default ViolationsList;
