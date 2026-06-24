import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { authApi, LoginRequest, GoogleRegisterRequest } from "@/lib/api";
import { STORAGE_KEYS } from "@/lib/constants";
import { LogIn, Mail, Lock, Eye, EyeOff, Shield, UserCheck, GraduationCap, Copy, Check } from "lucide-react";
import { useGoogleLogin } from '@react-oauth/google';
import Cookies from 'js-cookie';
import { APP_CONFIG } from "@/config";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState<LoginRequest>({
    email: "",
    password: "",
  });

  // Google Signup State
  const [showGoogleSignup, setShowGoogleSignup] = useState(false);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [googleData, setGoogleData] = useState<GoogleRegisterRequest>({
    username: "",
    memberId: "",
    phoneNumber: "",
    department: ""
  });

  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      // Store token in localStorage
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, data.token!);
      localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(data.user));

      toast({
        title: "Login Successful",
        description: `Welcome back, ${data.user?.username}!`,
      });

      // Redirect to role selection
      navigate("/select-role");
    },
    onError: (error: any) => {
      toast({
        title: "Login Failed",
        description: error.response?.data?.error || "Invalid credentials",
        variant: "destructive",
      });
    },
  });

  const googleLoginMutation = useMutation({
    mutationFn: authApi.googleLogin,
    onSuccess: (data) => {
      if (data.requiresSignup) {
        // New user - show signup dialog
        // IMPORTANT: We need the google token to complete registration.
        // But here 'data' is the response from backend.
        // We need the original google access token.
        // We set it in onSuccess of useGoogleLogin now.
        setShowGoogleSignup(true);
        return;
      }

      // Existing user
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, data.token!);
      localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(data.user));

      toast({
        title: "Login Successful",
        description: `Welcome, ${data.user?.username}!`,
      });

      // Redirect to role selection
      navigate("/select-role");
    },
    onError: (error: any) => {
      toast({
        title: "Google Login Failed",
        description: error.response?.data?.error || "Failed to login with Google",
        variant: "destructive",
      });
    },
  });

  const googleRegisterMutation = useMutation({
    mutationFn: (data: GoogleRegisterRequest) => authApi.googleRegister(googleToken!, data),
    onSuccess: (data) => {
      setShowGoogleSignup(false);
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, data.token!);
      localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(data.user));

      toast({
        title: "Registration Successful",
        description: `Welcome, ${data.user?.username}!`,
      });

      navigate("/select-role");
    },
    onError: (error: any) => {
      toast({
        title: "Registration Failed",
        description: error.response?.data?.error || "Failed to register",
        variant: "destructive",
      });
    }
  });

  const googleLogin = useGoogleLogin({
    onSuccess: (tokenResponse) => {
      setGoogleToken(tokenResponse.access_token);
      googleLoginMutation.mutate(tokenResponse.access_token);
    },
    onError: () => {
      toast({
        title: "Google Login Failed",
        description: "Failed to authenticate with Google",
        variant: "destructive",
      });
    },
    scope: 'email profile',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      toast({
        title: "Validation Error",
        description: "Please fill in all fields",
        variant: "destructive",
      });
      return;
    }
    loginMutation.mutate(formData);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleGoogleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleData.username || !googleData.memberId || !googleData.phoneNumber || !googleData.department) {
      toast({
        title: "Validation Error",
        description: "All fields are required",
        variant: "destructive"
      });
      return;
    }
    googleRegisterMutation.mutate(googleData);
  };



  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-vnr-blue/5 via-background to-vnr-blue-muted/10 p-4">
      <div className="w-full max-w-6xl mx-auto space-y-6">
        {/* Login Card */}
        <Card className="w-full max-w-md mx-auto vnr-glass border-vnr-blue/20">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-vnr-blue">
            <LogIn className="h-6 w-6 text-white" />
          </div>
          <CardTitle className="text-2xl font-bold text-vnr-blue">Welcome Back</CardTitle>
          <CardDescription>
            Sign in to your {APP_CONFIG.APP_NAME} account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className="pl-10"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleInputChange}
                  className="pl-10 pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full bg-vnr-blue hover:bg-vnr-blue-dark transition-all duration-300 shadow-md hover:shadow-lg active:scale-[0.98]"
              disabled={loginMutation.isPending}
            >
              {loginMutation.isPending ? "Signing In..." : "Sign In"}
            </Button>
          </form>

          <div className="mt-4 flex items-center">
            <div className="flex-1 border-t border-muted-foreground/20"></div>
            <span className="px-3 text-sm text-muted-foreground">or</span>
            <div className="flex-1 border-t border-muted-foreground/20"></div>
          </div>

          {!import.meta.env.VITE_DISABLE_GOOGLE_LOGIN && (
            <Button
              onClick={() => googleLogin()}
              variant="outline"
              className="w-full mt-4 h-11 border-2 border-slate-200 hover:border-vnr-blue hover:bg-vnr-blue/5 transition-all duration-300 font-semibold flex items-center justify-center gap-3 active:scale-[0.98]"
              disabled={googleLoginMutation.isPending}
            >
              {googleLoginMutation.isPending ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-vnr-blue border-t-transparent rounded-full animate-spin" />
                  <span>Redirecting...</span>
                </div>
              ) : (
                <>
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                    <path fill="none" d="M1 1h22v22H1z" />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </Button>
          )}

          <div className="mt-6 text-center space-y-2">
            <p className="text-sm text-muted-foreground">
              Don't have an account?{" "}
              <Link to="/signup" className="text-vnr-blue hover:underline font-medium">
                Sign up here
              </Link>
            </p>
            <p className="text-sm text-muted-foreground">
              For password issues, contact your security guard or admin.
            </p>
          </div>
        </CardContent>
      </Card>
      </div>

      {/* Google Signup Dialog */}
      <Dialog open={showGoogleSignup} onOpenChange={setShowGoogleSignup}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Complete Your Profile</DialogTitle>
            <DialogDescription>
              Please choose a username and enter your Member ID to finish registration.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleGoogleRegisterSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={googleData.username}
                onChange={(e) => setGoogleData({ ...googleData, username: e.target.value })}
                placeholder="Choose a username"
                required
                minLength={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="memberId">Member ID (Student/Roll No)</Label>
              <Input
                id="memberId"
                value={googleData.memberId}
                onChange={(e) => setGoogleData({ ...googleData, memberId: e.target.value })}
                placeholder="Enter ID"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="googleDepartment">Department</Label>
              <Select
                value={googleData.department}
                onValueChange={(value) => setGoogleData({ ...googleData, department: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CSE">CSE</SelectItem>
                  <SelectItem value="ECE">ECE</SelectItem>
                  <SelectItem value="EEE">EEE</SelectItem>
                  <SelectItem value="MECH">MECH</SelectItem>
                  <SelectItem value="CIVIL">CIVIL</SelectItem>
                  <SelectItem value="IT">IT</SelectItem>
                  <SelectItem value="AI&DS">AI&DS</SelectItem>
                  <SelectItem value="CSBS">CSBS</SelectItem>
                  <SelectItem value="IoT">IoT</SelectItem>
                  <SelectItem value="Automobile">Automobile</SelectItem>
                  <SelectItem value="EIE">EIE</SelectItem>
                  <SelectItem value="OTHER">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={googleData.phoneNumber}
                onChange={(e) => setGoogleData({ ...googleData, phoneNumber: e.target.value })}
                placeholder="Enter Phone Number"
                type="tel"
                required
                minLength={10}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={googleRegisterMutation.isPending}>
                {googleRegisterMutation.isPending ? "Creating Account..." : "Create Account"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Login;
