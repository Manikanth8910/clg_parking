import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import api from "@/lib/api";
import { Mail, Plus, Trash2, ShieldCheck, ShieldAlert, UserCheck } from "lucide-react";

interface WhitelistItem {
    id: number;
    email: string;
    role: string;
    created_at: string;
}

const WhitelistManager = () => {
    const { toast } = useToast();
    const queryClient = useQueryClient();
    const [newEmail, setNewEmail] = useState("");
    const [newRole, setNewRole] = useState("user");

    const { data: whitelist, isLoading } = useQuery<WhitelistItem[]>({
        queryKey: ['system-whitelist'],
        queryFn: async () => {
            const response = await api.get('/settings/whitelist');
            return response.data;
        }
    });

    const addMutation = useMutation({
        mutationFn: async (data: { email: string, role: string }) => {
            const response = await api.post('/settings/whitelist', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['system-whitelist'] });
            setNewEmail("");
            toast({ title: "Success", description: "Email added to whitelist" });
        },
        onError: (err: any) => {
            toast({ title: "Error", description: err.message, variant: "destructive" });
        }
    });

    const removeMutation = useMutation({
        mutationFn: async (id: number) => {
            const response = await api.delete(`/settings/whitelist/${id}`);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['system-whitelist'] });
            toast({ title: "Removed", description: "Email removed from whitelist" });
        }
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 p-4 border rounded-xl bg-muted/30">
                <div className="flex-1 space-y-2">
                    <label className="text-sm font-medium">Email Address</label>
                    <div className="relative">
                        <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input 
                            placeholder="user@example.com" 
                            className="pl-10"
                            value={newEmail}
                            onChange={(e) => setNewEmail(e.target.value)}
                        />
                    </div>
                </div>
                <div className="space-y-2 w-full sm:w-48">
                    <label className="text-sm font-medium">Assign Role</label>
                    <Select value={newRole} onValueChange={setNewRole}>
                        <SelectTrigger>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="user">User</SelectItem>
                            <SelectItem value="security">Security</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                            <SelectItem value="superadmin">Super Admin</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-end">
                    <Button 
                        className="w-full bg-vnr-blue hover:bg-vnr-blue-dark"
                        onClick={() => addMutation.mutate({ email: newEmail, role: newRole })}
                        disabled={!newEmail || addMutation.isPending}
                    >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Access
                    </Button>
                </div>
            </div>

            <div className="border rounded-xl overflow-hidden bg-card">
                <Table>
                    <TableHeader className="bg-muted/50">
                        <TableRow>
                            <TableHead>Email Address</TableHead>
                            <TableHead>Pre-assigned Role</TableHead>
                            <TableHead>Date Added</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {isLoading ? (
                            <TableRow><TableCell colSpan={4} className="text-center py-10">Loading access list...</TableCell></TableRow>
                        ) : whitelist?.length === 0 ? (
                            <TableRow><TableCell colSpan={4} className="text-center py-10 text-muted-foreground">No whitelisted emails yet.</TableCell></TableRow>
                        ) : (
                            whitelist?.map(item => (
                                <TableRow key={item.id}>
                                    <TableCell className="font-medium">{item.email}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            {item.role === 'superadmin' ? <ShieldAlert className="h-4 w-4 text-purple-600" /> : 
                                             item.role === 'security' ? <ShieldCheck className="h-4 w-4 text-amber-600" /> : 
                                             <UserCheck className="h-4 w-4 text-blue-600" />}
                                            <span className="capitalize">{item.role}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-sm text-muted-foreground">
                                        {new Date(item.created_at).toLocaleDateString()}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                            onClick={() => removeMutation.mutate(item.id)}
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
};

export default WhitelistManager;
