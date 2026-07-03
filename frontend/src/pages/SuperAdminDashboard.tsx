import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import api from '@/lib/api';
import { analyticsApi, userApi, settingsApi, vehicleApi, AnalyticsOverview, GrowthStat, User, Vehicle } from '@/lib/api';
import { Loader2, Users, Car, IndianRupee, Activity, Search, User as UserIcon, Mail, Briefcase, Calendar, Settings, Shield, Download } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { SlotManagement } from "@/components/SlotManagement";
import WhitelistManager from "@/components/WhitelistManager";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";

import ReportsDownload from '@/components/ReportsDownload';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import ViolationsList from '@/components/ViolationsList';
import DigitalEvidenceVault from '@/components/DigitalEvidenceVault';

export default function SuperAdminDashboard() {
    const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
    const [growth, setGrowth] = useState<GrowthStat[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [vehicles, setVehicles] = useState<Vehicle[]>([]);
    const [settings, setSettings] = useState<Record<string, any>>({
        enable_parking_slots: true
    });
    
    const [loading, setLoading] = useState(true);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'admin' | 'security' | 'superadmin'>('all');
    const [searchQuery, setSearchQuery] = useState("");
    const [vehicleSearchQuery, setVehicleSearchQuery] = useState("");
    const [searchParams, setSearchParams] = useSearchParams();
    const defaultTab = searchParams.get('tab') || 'overview';
    const { toast } = useToast();

    useEffect(() => {
        async function fetchData() {
            try {
                const [overviewData, growthData, usersData, settingsData, vehiclesData] = await Promise.all([
                    analyticsApi.getOverview(),
                    analyticsApi.getGrowth(),
                    userApi.getAll(),
                    settingsApi.getAll(),
                    vehicleApi.getAll(100)
                ]);

                setOverview(overviewData);
                setGrowth(growthData);
                setUsers(usersData);
                setSettings(prev => ({ ...prev, ...settingsData }));
                setVehicles(vehiclesData);
                if (usersData.length > 0) {
                    setSelectedUser(usersData[0]);
                }
            } catch (error) {
                console.error(error);
                toast({
                    title: "Error",
                    description: "Failed to fetch dashboard data. Please try again.",
                    variant: "destructive"
                });
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, [toast]);

    const handleRoleUpdate = async (userId: number, newRole: 'user' | 'admin' | 'security' | 'superadmin') => {
        try {
            await userApi.updateRole(userId, newRole);
            const updatedUsers = users.map(u => u.id === userId ? { ...u, role: newRole } : u);
            setUsers(updatedUsers);
            if (selectedUser && selectedUser.id === userId) {
                setSelectedUser({ ...selectedUser, role: newRole });
            }
            toast({ title: "Success", description: `User role updated to ${newRole}` });
        } catch (error) {
            console.error(error);
            toast({ title: "Error", description: "Failed to update user role.", variant: "destructive" });
        }
    };

    const handleSettingUpdate = async (key: string, value: any) => {
        try {
            await settingsApi.update(key, value);
            setSettings(prev => ({ ...prev, [key]: value }));
            toast({ title: "Updated", description: "System setting updated successfully." });
        } catch (error) {
            console.error(error);
            toast({ title: "Error", description: "Failed to update setting.", variant: "destructive" });
        }
    };

    const handleDownloadReport = async () => {
        try {
            toast({ title: "Downloading", description: "Report export initiated." });
            const response = await api.get('/analytics/export', { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', 'parking-report.csv');
            document.body.appendChild(link);
            link.click();
            link.parentNode?.removeChild(link);
            window.URL.revokeObjectURL(url);
            toast({ title: "Success", description: "Report downloaded successfully." });
        } catch (error) {
            toast({ title: "Error", description: "Failed to download the report.", variant: "destructive" });
        }
    };

    const getRoleBadgeColor = (role: string) => {
        switch (role) {
            case 'superadmin': return 'bg-purple-100 text-purple-800 hover:bg-purple-200';
            case 'admin': return 'bg-red-100 text-red-800 hover:bg-red-200';
            case 'security': return 'bg-orange-100 text-orange-800 hover:bg-orange-200';
            default: return 'bg-blue-100 text-blue-800 hover:bg-blue-200';
        }
    };

    const filteredUsers = users.filter(user => {
        const matchesSearch = user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
            user.email.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesRole = roleFilter === 'all' || user.role === roleFilter;
        return matchesSearch && matchesRole;
    });

    if (loading) {
        return (
            <div className="flex justify-center items-center h-screen">
                <Loader2 className="mr-2 h-16 w-16 animate-spin" />
            </div>
        );
    }

    return (
        <div className="container mx-auto p-6 space-y-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <h1 className="text-3xl font-bold flex items-center gap-3">
                    <Briefcase className="h-8 w-8 text-vnr-blue" />
                    VNRVJIET Super Admin Panel
                </h1>
                <Button onClick={handleDownloadReport} variant="outline" className="flex items-center gap-2">
                    <Download className="h-4 w-4" />
                    Export Report
                </Button>
            </div>

            <Tabs defaultValue={defaultTab} className="space-y-4" onValueChange={(val) => setSearchParams({ tab: val })}>
                <TabsList className="bg-muted/50 p-1">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="users" className="flex items-center gap-2">
                        <Users className="h-4 w-4" /> Users
                    </TabsTrigger>
                    <TabsTrigger value="vehicles" className="flex items-center gap-2">
                        <Car className="h-4 w-4" /> Vehicles
                    </TabsTrigger>
                    <TabsTrigger value="violations" className="flex items-center gap-2">
                        <Shield className="h-4 w-4" /> Violations
                        <Badge variant="destructive" className="h-5 min-w-5 flex items-center justify-center p-0 px-1 text-[10px]">New</Badge>
                    </TabsTrigger>
                    <TabsTrigger value="vault" className="flex items-center gap-2">
                        <Shield className="h-4 w-4" /> Evidence Vault
                    </TabsTrigger>
                    <TabsTrigger value="access">Access Control</TabsTrigger>
                    <TabsTrigger value="settings">Settings</TabsTrigger>
                </TabsList>

                <TabsContent value="overview" className="space-y-4">
                    {/* Overview Stats */}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                                <Users className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{overview?.total_users || 0}</div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Active Sessions</CardTitle>
                                <Activity className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{overview?.active_sessions || 0}</div>
                                <p className="text-xs text-muted-foreground">Current Occupancy</p>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Vehicles</CardTitle>
                                <Car className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{overview?.total_vehicles || 0}</div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                                <IndianRupee className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">₹{overview?.total_revenue || 0}</div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Role Breakdown */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-sm font-medium">Users by Role</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                {(['user', 'admin', 'security', 'superadmin'] as const).map(role => (
                                    <div key={role} className="text-center p-3 rounded-lg bg-muted/40">
                                        <p className="text-2xl font-bold">{users.filter(u => u.role === role).length}</p>
                                        <Badge className={`mt-1 text-xs ${getRoleBadgeColor(role)}`}>{role}</Badge>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                        <Card className="col-span-2">
                            <CardHeader>
                                <CardTitle>User Growth (Last 12 Months)</CardTitle>
                            </CardHeader>
                            <CardContent className="pl-2">
                                <div className="h-[300px] w-full">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <BarChart data={growth}>
                                            <CartesianGrid strokeDasharray="3 3" />
                                            <XAxis dataKey="month" />
                                            <YAxis allowDecimals={false} />
                                            <Tooltip />
                                            <Bar dataKey="count" fill="#8884d8" name="New Users" />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </CardContent>
                        </Card>

                        <div className="col-span-1">
                            <ReportsDownload />
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="users">
                    <Card className="col-span-4">
                        <CardHeader>
                            <CardTitle>User Management</CardTitle>
                            <CardDescription>Search and manage user roles (Admin, Security, etc.)</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="mb-4 flex gap-2 flex-wrap">
                                {(['all', 'user', 'admin', 'security', 'superadmin'] as const).map(role => (
                                    <Button
                                        key={role}
                                        size="sm"
                                        variant={roleFilter === role ? 'default' : 'outline'}
                                        onClick={() => setRoleFilter(role)}
                                        className="capitalize"
                                    >
                                        {role === 'all' ? `All (${users.length})` : `${role} (${users.filter(u => u.role === role).length})`}
                                    </Button>
                                ))}
                            </div>
                            <div className="flex flex-col md:flex-row h-[600px] border rounded-md">
                                <div className="w-full md:w-1/3 border-r flex flex-col">
                                    <div className="p-4 border-b">
                                        <div className="relative">
                                            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                placeholder="Search users..."
                                                className="pl-8"
                                                value={searchQuery}
                                                onChange={(e) => setSearchQuery(e.target.value)}
                                            />
                                        </div>
                                    </div>
                                    <ScrollArea className="flex-1">
                                        <div className="flex flex-col">
                                            {filteredUsers.map((user) => (
                                                <button
                                                    key={user.id}
                                                    onClick={() => setSelectedUser(user)}
                                                    className={`flex items-center gap-3 p-4 text-left hover:bg-muted transition-colors border-b last:border-0 ${selectedUser?.id === user.id ? 'bg-muted' : ''}`}
                                                >
                                                    <Avatar>
                                                        <AvatarImage src={user.profile_picture} />
                                                        <AvatarFallback>{user.username.substring(0, 2).toUpperCase()}</AvatarFallback>
                                                    </Avatar>
                                                    <div className="flex-1 overflow-hidden">
                                                        <div className="font-medium truncate">{user.username}</div>
                                                        <div className="text-xs text-muted-foreground truncate">{user.email}</div>
                                                    </div>
                                                    <Badge className={`text-[10px] px-1 py-0 ${getRoleBadgeColor(user.role)}`}>
                                                        {user.role}
                                                    </Badge>
                                                </button>
                                            ))}
                                            {filteredUsers.length === 0 && (
                                                <div className="p-8 text-center text-muted-foreground">
                                                    No users found.
                                                </div>
                                            )}
                                        </div>
                                    </ScrollArea>
                                </div>

                                <div className="flex-1 p-6 overflow-y-auto">
                                    {selectedUser ? (
                                        <div className="space-y-6">
                                            <div className="flex items-start justify-between">
                                                <div className="flex items-center gap-4">
                                                    <Avatar className="h-20 w-20 border-2 border-border">
                                                        <AvatarImage src={selectedUser.profile_picture} />
                                                        <AvatarFallback className="text-xl">{selectedUser.username.substring(0, 2).toUpperCase()}</AvatarFallback>
                                                    </Avatar>
                                                    <div>
                                                        <h2 className="text-2xl font-bold">{selectedUser.username}</h2>
                                                        <div className="text-muted-foreground flex items-center gap-2 mt-1">
                                                            <Mail className="h-4 w-4" />
                                                            {selectedUser.email}
                                                        </div>
                                                    </div>
                                                </div>
                                                <Badge className={`text-sm px-3 py-1 uppercase ${getRoleBadgeColor(selectedUser.role)}`}>
                                                    {selectedUser.role}
                                                </Badge>
                                            </div>

                                            <Separator />

                                            <div className="grid gap-6 md:grid-cols-2">
                                                <div className="space-y-4">
                                                    <h3 className="font-semibold text-lg flex items-center gap-2">
                                                        <UserIcon className="h-5 w-5" />
                                                        User Details
                                                    </h3>
                                                    <div className="space-y-2 text-sm">
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <span className="text-muted-foreground">ID:</span>
                                                            <span className="col-span-2 font-mono">#{selectedUser.id}</span>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <span className="text-muted-foreground">Department:</span>
                                                            <span className="col-span-2">{selectedUser.department || 'N/A'}</span>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <span className="text-muted-foreground">Phone:</span>
                                                            <span className="col-span-2">{selectedUser.phone_number || 'N/A'}</span>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <span className="text-muted-foreground">User Type:</span>
                                                            <span className="col-span-2 capitalize">{selectedUser.user_type || 'Regular'}</span>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <span className="text-muted-foreground">Joined:</span>
                                                            <span className="col-span-2 flex items-center gap-1">
                                                                <Calendar className="h-3 w-3" />
                                                                {new Date(selectedUser.created_at).toLocaleDateString()}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="space-y-4">
                                                    <h3 className="font-semibold text-lg flex items-center gap-2">
                                                        <Briefcase className="h-5 w-5" />
                                                        Role Management
                                                    </h3>
                                                    <div className="bg-muted/30 p-4 rounded-lg border space-y-4">
                                                        <div>
                                                            <label className="text-sm font-medium mb-1.5 block">Update Role</label>
                                                            <Select
                                                                key={selectedUser.id}
                                                                defaultValue={selectedUser.role}
                                                                onValueChange={(value) => handleRoleUpdate(selectedUser.id, value as any)}
                                                            >
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Select Role" />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    <SelectItem value="user">User - Student/Faculty</SelectItem>
                                                                    <SelectItem value="security">Security - Gate Access</SelectItem>
                                                                    <SelectItem value="admin">Admin - Panel Access</SelectItem>
                                                                    <SelectItem value="superadmin">Super Admin - Full Control</SelectItem>
                                                                </SelectContent>
                                                            </Select>
                                                        </div>
                                                        <p className="text-xs text-muted-foreground">
                                                            Changing a user's role will immediately update their permissions for VNRVJIET.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="h-full flex items-center justify-center text-muted-foreground">
                                            Select a user to view details
                                        </div>
                                    )}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="slots">
                    <SlotManagement />
                </TabsContent>

                <TabsContent value="vehicles">
                    <Card>
                        <CardHeader>
                            <CardTitle>System-wide Vehicle Database</CardTitle>
                            <CardDescription>View and manage all {overview?.total_vehicles} registered vehicles across the university.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                <div className="flex gap-4">
                                    <div className="relative flex-1">
                                        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                        <Input 
                                            placeholder="Search by plate, owner or ID..." 
                                            className="pl-10 h-10"
                                            value={vehicleSearchQuery}
                                            onChange={(e) => setVehicleSearchQuery(e.target.value)}
                                        />
                                    </div>
                                    <Button variant="outline">
                                        Export List
                                    </Button>
                                </div>

                                <ScrollArea className="h-[500px] border rounded-lg">
                                    <div className="p-4 grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                                        {vehicles.filter(v => 
                                            v.vehicle_number.toLowerCase().includes(vehicleSearchQuery.toLowerCase()) ||
                                            v.owner_name.toLowerCase().includes(vehicleSearchQuery.toLowerCase()) ||
                                            v.member_id.toLowerCase().includes(vehicleSearchQuery.toLowerCase())
                                        ).map(v => (
                                            <Card key={v.id} className="vnr-glass border-l-4 border-l-vnr-blue">
                                                <CardContent className="p-4 flex items-center justify-between">
                                                    <div>
                                                        <h4 className="font-bold font-mono text-lg">{v.vehicle_number}</h4>
                                                        <p className="text-sm font-medium">{v.owner_name}</p>
                                                        <p className="text-xs text-muted-foreground">{v.member_id} • {v.vehicle_type}</p>
                                                    </div>
                                                    {v.is_ev && <Badge className="bg-green-500 text-white">EV</Badge>}
                                                </CardContent>
                                            </Card>
                                        ))}
                                        {vehicles.length === 0 && (
                                            <div className="col-span-full py-20 text-center">
                                                <Car className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-20" />
                                                <p className="text-muted-foreground">No vehicles registered yet.</p>
                                            </div>
                                        )}
                                    </div>
                                </ScrollArea>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="violations">
                    <ViolationsList />
                </TabsContent>

                <TabsContent value="vault">
                    <DigitalEvidenceVault />
                </TabsContent>

                <TabsContent value="access" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Shield className="h-5 w-5 text-vnr-blue" />
                                Whitelist Management
                            </CardTitle>
                            <CardDescription>Pre-approve emails and assign roles before they register.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <WhitelistManager />
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="settings">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Settings className="h-5 w-5" />
                                System Configuration
                            </CardTitle>
                            <CardDescription>Toggle system features and global settings</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/20">
                                <div className="space-y-0.5">
                                    <Label htmlFor="parking-slots-toggle" className="text-base font-semibold">
                                        Parking Slot Management
                                    </Label>
                                    <p className="text-sm text-muted-foreground">
                                        Enable or disable the dedicated faculty/staff parking slot system.
                                    </p>
                                </div>
                                <Switch
                                    id="parking-slots-toggle"
                                    checked={settings.enable_parking_slots}
                                    onCheckedChange={(checked) => handleSettingUpdate('enable_parking_slots', checked)}
                                />
                            </div>

                            <Separator />
                            
                            <div className="p-4 rounded-lg bg-vnr-blue/5 border border-vnr-blue/20">
                                <h4 className="font-semibold text-vnr-blue flex items-center gap-2 mb-2">
                                    <Activity className="h-4 w-4" />
                                    System Information
                                </h4>
                                <ul className="text-sm space-y-1 text-muted-foreground">
                                    <li>• System Version: 1.0.0-pilot</li>
                                    <li>• Database: SQLite (Local)</li>
                                    <li>• Notification Service: WhatsApp (Official API)</li>
                                </ul>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
