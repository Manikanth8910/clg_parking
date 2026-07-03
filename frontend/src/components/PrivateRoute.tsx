import React, { useState, useEffect } from "react";
import { STORAGE_KEYS } from "@/lib/constants";
import { isTokenExpired } from "@/lib/api";
import { Navigate } from "react-router-dom";

// Interface for PrivateRoute component props
interface PrivateRouteProps {
  children: React.ReactElement; // Child component to render if authenticated
  requiredRole?: string | string[]; // Optional role requirement for access (single role or array of roles)
}

// Simple JWT token decoder function
const decodeJWT = (token: string) => {
  try {
    // Extract payload from JWT token
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');

    // Decode base64 and parse JSON payload
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
      return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
  } catch (error) {
    return null; // Return null if decoding fails
  }
};

// PrivateRoute component for protecting routes that require authentication
const PrivateRoute: React.FC<PrivateRouteProps> = ({ children, requiredRole }) => {
  // State for loading status during authentication check
  const [isLoading, setIsLoading] = useState(true);

  // State for authentication status
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // State for role-based access control
  const [hasRequiredRole, setHasRequiredRole] = useState(false);

  // Effect to check authentication on component mount or role change
  useEffect(() => {
    const checkAuth = () => {
      // Retrieve JWT token from localStorage
      const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);

      if (!token || isTokenExpired(token)) {
        if (token) {
          localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
          localStorage.removeItem(STORAGE_KEYS.USER_DATA);
        }
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      // Decode JWT token to get payload
      const decoded = decodeJWT(token);
      if (!decoded) {
        setIsAuthenticated(false);
        setIsLoading(false);
        return;
      }

      // Set authentication status
      setIsAuthenticated(true);

      // Check role requirements if specified
      if (requiredRole) {
        const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
        // Check if user's role matches any of the required roles
        // We check against 'role' (admin/user) and 'user_type' (regular/staff)
        // Adjust this logic based on how your backend authorizes roles
        // Based on backend 'authorizeRole', we check if decoded.role OR decoded.user_type is in the allowed list

        const userRole = decoded.role;

        // Super Admin access override - always allow
        if (userRole === 'superadmin') {
          setHasRequiredRole(true);
        }
        // Normal role check
        else {
          let allowed = false;
          // Check role
          if (roles.includes(userRole)) {
            allowed = true;
          }
          // Check user_type
          if (!allowed && decoded.user_type && roles.includes(decoded.user_type)) {
            allowed = true;
          }

          setHasRequiredRole(allowed);
        }
      } else {
        setHasRequiredRole(true); // No role requirement, allow access
      }

      setIsLoading(false);
    };

    checkAuth();
  }, [requiredRole]); // Re-run when requiredRole changes

  // Show loading spinner while checking authentication
  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Redirect to home if authenticated but lacks required role
  if (requiredRole && !hasRequiredRole) {
    return <Navigate to="/" replace />;
  }

  // Render protected content if all checks pass
  return children;
};

export default PrivateRoute;
