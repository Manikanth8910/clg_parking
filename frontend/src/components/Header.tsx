// Import React Router hooks for navigation and location
import { Link, useLocation, useNavigate } from "react-router-dom";

// Import React hooks for state management
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import PwaManager from "./PwaManager";
import { ThemeToggle } from "./ThemeToggle";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { LogOut, User, Settings, Menu, X, Search, Shield, AlertTriangle, Activity, LayoutGrid, Smartphone } from "lucide-react";

// ...


import vnrLogo from "@/assets/vnr-logo.png";

// Import user type definition
import { User as UserType, authApi } from "@/lib/api";
import { STORAGE_KEYS } from "@/lib/constants";

import { APP_CONFIG } from "@/config";

// Header component for navigation and user authentication display
const Header = () => {
  // Hooks for routing and navigation
  const location = useLocation();
  const navigate = useNavigate();

  // Hook for toast notifications
  const { toast } = useToast();

  // State for current authenticated user
  const [user, setUser] = useState<UserType | null>(null);

  // State for mobile menu toggle
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // State for search query
  const [searchQuery, setSearchQuery] = useState("");

  // Effect to check authentication status on mount and route changes
  useEffect(() => {
    // Retrieve stored user data and token from localStorage
    const storedUser = localStorage.getItem(STORAGE_KEYS.USER_DATA);
    const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);

    if (storedUser && token) {
      setUser(JSON.parse(storedUser)); // Parse and set user data
    } else {
      setUser(null); // Clear user state if no valid data
    }
  }, [location]); // Re-run when location changes

  // Helper function to check if current path is active
  const isActive = (path: string) => location.pathname === path;

  // Handler for user logout
  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      /* clear local session even if API logout fails */
    }
    localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER_DATA);
    setUser(null); // Clear user state
    setIsMobileMenuOpen(false); // Close mobile menu

    // Show logout success toast
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out",
    });

    // Navigate to home page
    navigate("/");
  };

  // Handler for mobile menu toggle
  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  // Handler for mobile menu link click
  const handleMobileLinkClick = () => {
    setIsMobileMenuOpen(false);
  };

  // Handler for search
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      // Navigate to admin page with search query for admin users, otherwise to my-vehicles
      const user = JSON.parse(localStorage.getItem("user") || "{}");
      const searchPage = user.role === 'admin' ? '/admin' : '/my-vehicles';
      navigate(`${searchPage}?search=${encodeURIComponent(searchQuery.trim())}`);
      setIsMobileMenuOpen(false);
      setSearchQuery("");
    }
  };

  return (
    // Sticky header with glass effect, shadow and backdrop blur
    <header className="vnr-glass sticky top-0 z-50 border-b border-border/50 shadow-sm backdrop-blur-md">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Left side - Logo and Brand */}
          <div className="flex items-center space-x-4">
            {/* Brand name and subtitle */}
            <div className="flex flex-col">
              <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-vnr-blue to-vnr-blue-dark bg-clip-text text-transparent">
                {APP_CONFIG.ORG_NAME}
              </span>
              <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider mt-0.5">
                {APP_CONFIG.APP_NAME}
              </span>
            </div>
          </div>

          {/* Mobile menu button */}
          <button
            onClick={toggleMobileMenu}
            className="md:hidden p-2 rounded-lg bg-vnr-blue text-white hover:bg-vnr-blue-dark transition-colors"
            aria-label="Toggle mobile menu"
          >
            {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          {/* Desktop Navigation menu */}
          <nav className="hidden md:flex items-center space-x-2">
            <ThemeToggle />
            <PwaManager />
            <a href="/vnr-parking.apk" download>
              <Button variant="outline" size="sm" className="hidden sm:flex">
                <Smartphone className="mr-2 h-4 w-4" />
                Get APK
              </Button>
            </a>
            {/* Home navigation link */}
            <Link
              to="/"
              onClick={handleMobileLinkClick}
              className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${isActive("/")
                ? "bg-vnr-blue-dark text-white shadow-vnr"
                : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                }`}
            >
              Home
            </Link>

            {user ? (
              // Navigation for authenticated users
              <>
                {/* User's vehicles link - Dynamic based on role */}
                <Link
                  to={(user.role === 'admin' || user.role === 'superadmin' || user.role === 'security') ? "/admin" : "/my-vehicles"}
                  onClick={handleMobileLinkClick}
                  className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${isActive((user.role === 'admin' || user.role === 'superadmin' || user.role === 'security') ? "/admin" : "/my-vehicles")
                    ? "bg-vnr-blue-dark text-white shadow-vnr"
                    : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                    }`}
                >
                  {(user.role === 'admin' || user.role === 'superadmin' || user.role === 'security') ? "All Vehicles" : "My Vehicles"}
                </Link>
                {user.role === 'user' && (
                  <Link
                    to="/my-tickets"
                    onClick={handleMobileLinkClick}
                    className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${isActive("/my-tickets")
                      ? "bg-vnr-blue-dark text-white shadow-vnr"
                      : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                      }`}
                  >
                    My Tickets
                  </Link>
                )}
                {/* Vehicle registration link */}
                <Link
                  to="/register"
                  onClick={handleMobileLinkClick}
                  className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${isActive("/register")
                    ? "bg-vnr-blue-dark text-white shadow-vnr"
                    : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                    }`}
                >
                  Register Vehicle
                </Link>

                {/* User dropdown menu */}
                <div className="relative group">
                  {/* User button with icon and username */}
                  <Button
                    variant="ghost"
                    className="bg-vnr-blue text-white hover:bg-vnr-blue-dark flex items-center space-x-2 px-3 py-2"
                  >
                    <User className="h-4 w-4" />
                    <span className="hidden sm:inline">{user.username}</span>
                  </Button>

                  {/* Dropdown menu content */}
                  <div className="absolute right-0 mt-2 w-48 bg-background border border-border rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
                    <div className="p-2">
{/* User info section */}
                      <div className="px-3 py-2 text-sm text-muted-foreground border-b">
                        <p className="font-medium text-foreground">{user.username}</p>
                        <p className="text-xs truncate" title={user.email}>{user.email}</p>
                        {/* Role badge - differentiated for each role */}
                        <span className={`inline-block px-2 py-1 text-xs rounded-full mt-1 ${
                          user.role === 'superadmin' ? 'bg-purple-100 text-purple-800' :
                          user.role === 'admin' ? 'bg-red-100 text-red-800' :
                          user.role === 'security' ? 'bg-orange-100 text-orange-800' :
                          'bg-blue-100 text-blue-800'
                        }`}>
                          {user.role === 'superadmin' ? '⭐ Super Admin' :
                           user.role === 'admin' ? '🔴 Admin' :
                           user.role === 'security' ? '🛡️ Security' :
                           'User'}
                        </span>
                      </div>

                      {/* Super Admin panel link (only for superadmins) */}
                      {user.role === 'superadmin' && (
                        <Link
                          to="/super-admin"
                          onClick={handleMobileLinkClick}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                        >
                          <Activity className="h-4 w-4" />
                          <span>Super Admin</span>
                        </Link>
                      )}

                      {/* Admin panel link (only for admins) */}
                      {(user.role === 'admin' || user.role === 'superadmin') && (
                        <Link
                          to="/admin"
                          onClick={handleMobileLinkClick}
                          className="w-full text-left px-3 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                        >
                          <Settings className="h-4 w-4" />
                          <span>Admin Panel</span>
                        </Link>
                      )}

                      {(user.role === 'security' || user.role === 'admin' || user.role === 'superadmin') && (
                        <>
                          <Link
                            to="/security"
                            onClick={handleMobileLinkClick}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                          >
                            <Shield className="h-4 w-4" />
                            <span>Security Dashboard</span>
                          </Link>
                          <Link
                            to="/wrong-parking"
                            onClick={handleMobileLinkClick}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                          >
                            <AlertTriangle className="h-4 w-4" />
                            <span>Wrong Parking</span>
                          </Link>
                        </>
                      )}

                      {/* Profile link */}
                      <Link
                        to="/profile"
                        onClick={handleMobileLinkClick}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                      >
                        <User className="h-4 w-4" />
                        <span>My Profile</span>
                      </Link>

                      {/* Logout button */}
                      <button
                        onClick={handleLogout}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2 text-red-600"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Logout</span>
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              // Navigation for unauthenticated users
              <>
                {/* Login link */}
                <Link
                  to="/login"
                  onClick={handleMobileLinkClick}
                  className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${isActive("/login")
                    ? "bg-vnr-blue-dark text-white shadow-vnr"
                    : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                    }`}
                >
                  Login
                </Link>
              </>
            )}

            {/* Help link (always visible) */}
            <Link
              to="/help"
              onClick={handleMobileLinkClick}
              className={`px-4 py-2 rounded-lg font-medium transition-all duration-300 ${isActive("/help")
                ? "bg-vnr-blue-dark text-white shadow-vnr"
                : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                }`}
            >
              Help
            </Link>
          </nav>

          {/* Mobile Navigation Menu */}
          {isMobileMenuOpen && (
            <div className="md:hidden absolute top-full left-0 right-0 bg-background border-b border-border shadow-lg">
              {/* Search Bar - Only for admin users */}
              {user?.role === 'admin' && (
                <div className="container mx-auto px-4 py-4 border-b border-border">
                  <form onSubmit={handleSearch} className="flex space-x-2">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="text"
                        placeholder="Search vehicles..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 pr-4 py-2 w-full"
                      />
                    </div>
                    <Button type="submit" className="bg-vnr-blue hover:bg-vnr-blue-dark px-4">
                      Search
                    </Button>
                  </form>
                </div>
              )}

              <nav className="container mx-auto px-4 py-4 space-y-2">
                {/* Home navigation link */}
                <Link
                  to="/"
                  onClick={handleMobileLinkClick}
                  className={`block px-4 py-3 rounded-lg font-medium transition-all duration-300 ${isActive("/")
                    ? "bg-vnr-blue-dark text-white shadow-vnr"
                    : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                    }`}
                >
                  Home
                </Link>

                {user ? (
                  // Navigation for authenticated users
                  <>
                    <div className="px-4 py-2 border-b flex justify-between items-center">
                      <ThemeToggle />
                      <PwaManager />
                    </div>
                    <div className="px-4 py-2 border-b">
                      <a href="/vnr-parking.apk" download className="block mt-2">
                        <Button variant="outline" size="sm" className="w-full justify-start">
                          <Smartphone className="mr-2 h-4 w-4" />
                          Get APK
                        </Button>
                      </a>
                    </div>
                    {/* User's vehicles link - Dynamic based on role */}
                    <Link
                      to={(user.role === 'admin' || user.role === 'superadmin' || user.role === 'security') ? "/admin" : "/my-vehicles"}
                      onClick={handleMobileLinkClick}
                      className={`block px-4 py-3 rounded-lg font-medium transition-all duration-300 ${isActive((user.role === 'admin' || user.role === 'superadmin' || user.role === 'security') ? "/admin" : "/my-vehicles")
                        ? "bg-vnr-blue-dark text-white shadow-vnr"
                        : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                        }`}
                    >
                      {(user.role === 'admin' || user.role === 'superadmin' || user.role === 'security') ? "All Vehicles" : "My Vehicles"}
                    </Link>
                    {user.role === 'user' && (
                      <Link
                        to="/my-tickets"
                        onClick={handleMobileLinkClick}
                        className={`block px-4 py-3 rounded-lg font-medium transition-all duration-300 ${isActive("/my-tickets")
                          ? "bg-vnr-blue-dark text-white shadow-vnr"
                          : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                          }`}
                      >
                        My Tickets
                      </Link>
                    )}
                    {/* Vehicle registration link */}
                    <Link
                      to="/register"
                      onClick={handleMobileLinkClick}
                      className={`block px-4 py-3 rounded-lg font-medium transition-all duration-300 ${isActive("/register")
                        ? "bg-vnr-blue-dark text-white shadow-vnr"
                        : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                        }`}
                    >
                      Register Vehicle
                    </Link>

{/* User info section */}
                    <div className="px-4 py-3 border-t border-border">
                      <div className="flex items-center space-x-3 mb-3 p-3 border border-border rounded-lg bg-muted/50">
                        <User className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium text-foreground">{user.username}</p>
                          <p className="text-sm text-muted-foreground truncate max-w-[200px]" title={user.email}>{user.email}</p>
                          <span className={`inline-block px-2 py-1 text-xs rounded-full mt-1 ${
                            user.role === 'superadmin' ? 'bg-purple-100 text-purple-800' :
                            user.role === 'admin' ? 'bg-red-100 text-red-800' :
                            user.role === 'security' ? 'bg-orange-100 text-orange-800' :
                            'bg-blue-100 text-blue-800'
                          }`}>
                            {user.role === 'superadmin' ? '⭐ Super Admin' :
                             user.role === 'admin' ? '🔴 Admin' :
                             user.role === 'security' ? '🛡️ Security' :
                             'User'}
                          </span>
                        </div>
                      </div>

                      {/* Super Admin panel link (only for superadmins) */}
                      {user.role === 'superadmin' && (
                        <Link
                          to="/super-admin"
                          onClick={handleMobileLinkClick}
                          className="block px-4 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                        >
                          <Activity className="h-4 w-4" />
                          <span>Super Admin</span>
                        </Link>
                      )}

                      {(user.role === 'admin' || user.role === 'superadmin') && (
                        <Link
                          to="/admin"
                          onClick={handleMobileLinkClick}
                          className="block px-4 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                        >
                          <Settings className="h-4 w-4" />
                          <span>Admin Panel</span>
                        </Link>
                      )}

                      {/* Security links (visible to security, admin, and superadmin) */}
                      {(user.role === 'security' || user.role === 'admin' || user.role === 'superadmin') && (
                        <>
                          <Link
                            to="/security"
                            onClick={handleMobileLinkClick}
                            className="block px-4 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                          >
                            <Shield className="h-4 w-4" />
                            <span>Security Dashboard</span>
                          </Link>
                          <Link
                            to="/wrong-parking"
                            onClick={handleMobileLinkClick}
                            className="block px-4 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                          >
                            <AlertTriangle className="h-4 w-4" />
                            <span>Wrong Parking</span>
                          </Link>
                        </>
                      )}

                      {/* Profile link */}
                      <Link
                        to="/profile"
                        onClick={handleMobileLinkClick}
                        className="block px-4 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2"
                      >
                        <User className="h-4 w-4" />
                        <span>My Profile</span>
                      </Link>

                      {/* Logout button */}
                      <button
                        onClick={handleLogout}
                        className="w-full text-left px-4 py-2 text-sm hover:bg-muted rounded flex items-center space-x-2 text-red-600"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Logout</span>
                      </button>
                    </div>
                  </>
                ) : (
                  // Navigation for unauthenticated users
                  <>
                    {/* Login link */}
                    <Link
                      to="/login"
                      onClick={handleMobileLinkClick}
                      className={`block px-4 py-3 rounded-lg font-medium transition-all duration-300 ${isActive("/login")
                        ? "bg-vnr-blue-dark text-white shadow-vnr"
                        : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                        }`}
                    >
                      Login
                    </Link>
                  </>
                )}

                {/* Help link (always visible) */}
                <Link
                  to="/help"
                  onClick={handleMobileLinkClick}
                  className={`block px-4 py-3 rounded-lg font-medium transition-all duration-300 ${isActive("/help")
                    ? "bg-vnr-blue-dark text-white shadow-vnr"
                    : "bg-vnr-blue text-white hover:bg-vnr-blue-dark"
                    }`}
                >
                  Help
                </Link>
              </nav>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
