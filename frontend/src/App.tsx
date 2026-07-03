// Import UI components for notifications and tooltips
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

// Import React Query for data fetching and caching
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Import React Router for client-side routing
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";

// Import Google OAuth provider
import { GoogleOAuthProvider } from '@react-oauth/google';

import { Suspense, lazy } from 'react';
import Header from "./components/Header";
import ErrorBoundary from "./components/ErrorBoundary";

// Lazy loaded page components
const Home = lazy(() => import("./pages/Home"));
const Register = lazy(() => import("./pages/Register"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const Admin = lazy(() => import("./pages/Admin"));
const MyVehicles = lazy(() => import("./pages/MyVehicles"));
const Help = lazy(() => import("./pages/Help"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Profile = lazy(() => import("./pages/Profile"));
const SecurityDashboard = lazy(() => import("./pages/SecurityDashboard"));
const SuperAdminDashboard = lazy(() => import("./pages/SuperAdminDashboard"));
const WrongParking = lazy(() => import("./pages/WrongParking"));
const RoleSelection = lazy(() => import("./pages/RoleSelection"));
const FacultyTickets = lazy(() => import("./pages/FacultyTickets"));


// Import private route component for authentication
import PrivateRoute from "./components/PrivateRoute";

// Create React Query client instance for data management
const queryClient = new QueryClient();

// Main App component that sets up the application structure
const App = () => (
  // Provide Google OAuth context to the entire app
  // Using environment variable for security - set VITE_GOOGLE_CLIENT_ID in .env
  <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || "your-google-client-id"}>
    {/* Provide React Query client to the entire app */}
    <QueryClientProvider client={queryClient}>
      {/* Provide tooltip context for UI components */}
      <TooltipProvider>
        {/* Toast notification components */}
        <Toaster />
        <Sonner />
        {/* Browser router for client-side navigation */}
        <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <ErrorBoundary>
          <div className="min-h-screen bg-background">
            {/* Application header */}
            <Header />
            <Suspense fallback={
              <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
              </div>
            }>
              <Routes>
                {/* Public routes */}
                <Route path="/" element={<Home />} />
                <Route path="/signup" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<Login />} />
                <Route path="/help" element={<Help />} />

                {/* Protected routes requiring authentication */}
                <Route
                  path="/register"
                  element={
                    <PrivateRoute>
                      <Register />
                    </PrivateRoute>
                  }
                />

                <Route
                  path="/admin"
                  element={
                    <PrivateRoute requiredRole={['admin', 'superadmin']}>
                      <Admin />
                    </PrivateRoute>
                  }
                />

                <Route
                  path="/my-vehicles"
                  element={
                    <PrivateRoute>
                      <MyVehicles />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/my-tickets"
                  element={
                    <PrivateRoute>
                      <FacultyTickets />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/profile"
                  element={
                    <PrivateRoute>
                      <Profile />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/security"
                  element={
                    <PrivateRoute requiredRole={['security', 'admin', 'superadmin']}>
                      <SecurityDashboard />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/wrong-parking"
                  element={
                    <PrivateRoute requiredRole={['admin', 'security']}>
                      <WrongParking />
                    </PrivateRoute>
                  }
                />
                <Route
                  path="/super-admin"
                  element={
                    <PrivateRoute requiredRole="superadmin">
                      <SuperAdminDashboard />
                    </PrivateRoute>
                  }
                />

                <Route
                  path="/select-role"
                  element={
                    <PrivateRoute>
                      <RoleSelection />
                    </PrivateRoute>
                  }
                />

                {/* Catch-all route for 404 pages - must be last */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </div>
          </ErrorBoundary>
        </HashRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </GoogleOAuthProvider >
);

export default App;
