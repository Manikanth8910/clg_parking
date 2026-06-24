import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Users, Briefcase, Car, Settings } from "lucide-react";
import { useEffect, useState } from "react";
import { User as UserType } from "@/lib/api";

const RoleSelection = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState<UserType | null>(null);

    useEffect(() => {
        const storedUser = localStorage.getItem("user");
        if (!storedUser) {
            navigate("/login");
            return;
        }
        setUser(JSON.parse(storedUser));
    }, [navigate]);

    const handleRoleSelect = (rolePath: string) => {
        navigate(rolePath);
    };

    if (!user) return null;

    return (
        <div className="min-h-[calc(100vh-64px)] bg-gradient-to-br from-vnr-blue/5 via-background to-vnr-blue-muted/10 flex items-center justify-center p-4">
            <div className="max-w-4xl w-full">
                <div className="text-center mb-10">
                    <h1 className="text-4xl font-bold text-vnr-blue mb-2">Welcome, {user.username}!</h1>
                    <p className="text-muted-foreground text-lg">Select your dashboard to continue</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* User Dashboard */}
                    <Card 
                        className="vnr-glass border-vnr-blue/20 hover:border-vnr-blue hover:shadow-xl transition-all cursor-pointer group"
                        onClick={() => handleRoleSelect("/")}
                    >
                        <CardHeader className="text-center">
                            <div className="h-16 w-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                                <Users className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                            </div>
                            <CardTitle>User Portal</CardTitle>
                            <CardDescription>Register and manage your personal vehicles</CardDescription>
                        </CardHeader>
                        <CardContent className="text-center pb-8 text-sm text-muted-foreground">
                            Standard access for faculty, staff, and students.
                        </CardContent>
                    </Card>

                    {/* Admin Dashboard */}
                    {(user.role === 'admin' || user.role === 'superadmin') && (
                        <Card 
                            className="vnr-glass border-vnr-blue/20 hover:border-vnr-blue hover:shadow-xl transition-all cursor-pointer group"
                            onClick={() => handleRoleSelect("/admin")}
                        >
                            <CardHeader className="text-center">
                                <div className="h-16 w-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                                    <Settings className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                                </div>
                                <CardTitle>Admin Panel</CardTitle>
                                <CardDescription>Monitor vehicles and export campus reports</CardDescription>
                            </CardHeader>
                            <CardContent className="text-center pb-8 text-sm text-muted-foreground">
                                Access for administrative staff and department heads.
                            </CardContent>
                        </Card>
                    )}

                    {/* Security Dashboard */}
                    {(user.role === 'security' || user.role === 'superadmin' || user.role === 'admin') && (
                        <Card 
                            className="vnr-glass border-amber-500/20 hover:border-amber-500 hover:shadow-xl transition-all cursor-pointer group"
                            onClick={() => handleRoleSelect("/security")}
                        >
                            <CardHeader className="text-center">
                                <div className="h-16 w-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                                    <Shield className="h-8 w-8 text-amber-600 dark:text-amber-400" />
                                </div>
                                <CardTitle>Security Hub</CardTitle>
                                <CardDescription>Monitor gates and report parking violations</CardDescription>
                            </CardHeader>
                            <CardContent className="text-center pb-8 text-sm text-muted-foreground">
                                Access for campus security and patrol personnel.
                            </CardContent>
                        </Card>
                    )}

                    {/* Super Admin Dashboard */}
                    {user.role === 'superadmin' && (
                        <Card 
                            className="vnr-glass border-purple-500/20 hover:border-purple-500 hover:shadow-xl transition-all cursor-pointer group"
                            onClick={() => handleRoleSelect("/super-admin")}
                        >
                            <CardHeader className="text-center">
                                <div className="h-16 w-16 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                                    <Briefcase className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                                </div>
                                <CardTitle>Control Center</CardTitle>
                                <CardDescription>Manage users, roles, and global system settings</CardDescription>
                            </CardHeader>
                            <CardContent className="text-center pb-8 text-sm text-muted-foreground">
                                Full administrative control over the entire platform.
                            </CardContent>
                        </Card>
                    )}
                </div>
                
                <div className="mt-12 text-center text-muted-foreground text-sm">
                    © 2026 {import.meta.env.VITE_ORG_NAME || 'VNRVJIET'} Parking Management System
                </div>
            </div>
        </div>
    );
};

export default RoleSelection;
