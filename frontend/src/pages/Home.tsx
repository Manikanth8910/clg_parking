import vnrCampus from "@/assets/vnr-campus.jpg";
import { useEffect, useState } from "react";


import { User, parkingApi, vehicleApi } from "@/lib/api";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { STORAGE_KEYS, QUERY_KEYS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

const Home = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // Check authentication status
    const storedUser = localStorage.getItem(STORAGE_KEYS.USER_DATA);
    const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const { data: parkingStats } = useQuery({
    queryKey: [QUERY_KEYS.PARKING_STATS],
    queryFn: parkingApi.getStats,
    // refetchInterval: 10000
  });

  // Fetch my active parking session
  const { data: activeSession } = useQuery({
    queryKey: [QUERY_KEYS.ACTIVE_SESSION, 'my'],
    queryFn: parkingApi.getMyActiveSession,
    enabled: !!user,
    // refetchInterval: 5000 // Poll every 5 seconds to check for updates
  });



// Self Parking Mutation
  const selfParkingMutation = useMutation({
    mutationFn: async ({ action, vehicle_number }: { action: 'entry' | 'exit', vehicle_number: string }) => {
      if (action === 'entry') return parkingApi.selfEntry(vehicle_number);
      return parkingApi.selfExit(vehicle_number);
    },
    onSuccess: (_, variables) => {
      toast({
        title: variables.action === 'entry' ? "Checked In!" : "Checked Out!",
        description: variables.action === 'entry' ? "Your parking duration has started." : "Parking session completed.",
        className: "bg-green-600 text-white"
      });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ACTIVE_SESSION, 'my'] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.PARKING_STATS] });
    },
    onError: (error: any) => {
        toast({
          title: "Action Failed",
          description: error.response?.data?.error || "Something went wrong",
          variant: "destructive"
        });
    }
  });

  const handleSelfParking = async () => {
    // Get user's vehicles first
    try {
        const vehicles = await vehicleApi.getMyVehicles();
        if (vehicles.length === 0) {
            toast({ title: "No Vehicles Found", description: "Please register a vehicle first.", variant: "destructive" });
            return;
        }
        
        const action = (activeSession && activeSession.status === 'active') ? 'exit' : 'entry';
        const vehicleNumber = activeSession?.vehicle_number || vehicles[0].vehicle_number;
        
        selfParkingMutation.mutate({ action, vehicle_number: vehicleNumber });
    } catch (e) {
        console.error(e);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-background via-vnr-blue-muted/10 to-background">
      {/* Hero Section */}
      <section className="container mx-auto px-4 py-12 md:py-16">
        <div className="grid lg:grid-cols-2 gap-8 md:gap-12 items-center">
          {/* Left side - Description */}
          <div className="space-y-8 vnr-fade-in">
            <div className="space-y-4">
              {user && (
                <div className="animate-in fade-in slide-in-from-bottom-2">
                  <span className="inline-block px-3 py-1 rounded-full bg-vnr-blue/10 text-vnr-blue text-sm font-semibold mb-2 border border-vnr-blue/20">
                    👋 Welcome back, {user.username} • <span className="uppercase">{user.role}</span>
                  </span>
                </div>
              )}
              <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground leading-tight">
                VNRVJIET Smart Parking
                <span className="text-vnr-blue block">Managed Campus Transit</span>
              </h1>
              <p className="text-lg md:text-xl text-muted-foreground leading-relaxed">
                The official parking management system for VNRVJIET. Seamlessly manage vehicle entry and student/faculty parking.
              </p>
              

              <div className="flex gap-2 flex-wrap">
                <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">Student Parking</span>
                <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-xs font-semibold">Faculty Transit</span>
              </div>
            </div>

            {/* Active Parking Session Card */}
            {activeSession && activeSession.status === 'active' && (
              <div className="bg-green-50 border-l-4 border-green-500 p-6 rounded-lg shadow-md animate-in fade-in slide-in-from-top-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-green-800 uppercase tracking-wider">Current Parking</p>
                    <h3 className="text-3xl font-bold text-green-900 mt-1">
                      Parking Status: ACTIVE
                    </h3>
                    <p className="text-green-700 mt-2 text-sm">
                      Vehicle: <span className="font-semibold">{activeSession.vehicle_number || 'Yours'}</span>
                    </p>
                    <p className="text-green-600 text-xs mt-1">
                      Entry: {new Date(activeSession.entry_time).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="h-16 w-16 bg-green-200 rounded-full flex items-center justify-center text-3xl">
                    🅿️
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 md:gap-4">
              {user ? (
                // Show different options when logged in
                <>
                  <Link
                    to="/my-vehicles"
                    className="inline-flex items-center justify-center px-6 md:px-8 py-3 md:py-4 text-base md:text-lg font-semibold text-white bg-vnr-blue hover:bg-vnr-blue-dark rounded-xl shadow-vnr hover:shadow-xl transition-all duration-300 vnr-hover-lift"
                  >
                    My Vehicles
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center px-6 md:px-8 py-3 md:py-4 text-base md:text-lg font-semibold text-vnr-blue bg-vnr-blue-muted hover:bg-vnr-blue-muted/80 rounded-xl border border-vnr-blue/20 hover:border-vnr-blue/40 transition-all duration-300"
                  >
                    Register Vehicle
                  </Link>

                  {/* Show Generate QR for Users and Admins if enabled by Superadmin */}

                </>
              ) : (
                // Show login option when not logged in
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center px-6 md:px-8 py-3 md:py-4 text-base md:text-lg font-semibold text-white bg-vnr-blue hover:bg-vnr-blue-dark rounded-xl shadow-vnr hover:shadow-xl transition-all duration-300 vnr-hover-lift"
                  >
                    Login to Register
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center px-6 md:px-8 py-3 md:py-4 text-base md:text-lg font-semibold text-vnr-blue bg-vnr-blue-muted hover:bg-vnr-blue-muted/80 rounded-xl border border-vnr-blue/20 hover:border-vnr-blue/40 transition-all duration-300"
                  >
                    Register Vehicle
                  </Link>
                </>
              )}
              <Link
                to="/help"
                className="inline-flex items-center justify-center px-6 md:px-8 py-3 md:py-4 text-base md:text-lg font-semibold text-muted-foreground bg-background hover:bg-background/80 rounded-xl border border-border hover:border-border/40 transition-all duration-300"
              >
                Set Support
              </Link>


            </div>

            {/* Feature highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 pt-6 md:pt-8">
              <div className="text-center space-y-2">
                <div className="w-10 md:w-12 h-10 md:h-12 mx-auto bg-vnr-blue/10 rounded-lg flex items-center justify-center">
                  📝
                </div>
                <h3 className="font-semibold text-foreground text-sm md:text-base">Quick Register</h3>
                <p className="text-xs md:text-sm text-muted-foreground">Register vehicles in seconds</p>
              </div>
              <div className="text-center space-y-2">
                <div className="w-10 md:w-12 h-10 md:h-12 mx-auto bg-vnr-blue/10 rounded-lg flex items-center justify-center">
                  🚗
                </div>
                <h3 className="font-semibold text-foreground text-sm md:text-base">Real-time Tracking</h3>
                <p className="text-xs md:text-sm text-muted-foreground">Monitor campus vehicle occupancy ({parkingStats?.active_sessions || 0} active)</p>
              </div>
              <div className="text-center space-y-2">
                <div className="w-10 md:w-12 h-10 md:h-12 mx-auto bg-vnr-blue/10 rounded-lg flex items-center justify-center">
                  ⚡
                </div>
                <h3 className="font-semibold text-foreground text-sm md:text-base">EV Support</h3>
                <p className="text-xs md:text-sm text-muted-foreground">Special EV vehicle tracking</p>
              </div>
            </div>
          </div>

          {/* Right side - Campus Image */}
          <div className="vnr-slide-up">
            <div className="relative rounded-2xl overflow-hidden shadow-large">
              <img
                src={vnrCampus}
                alt="VNR VJIET Campus"
                className="w-full h-auto object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-vnr-blue/20 via-transparent to-transparent"></div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="bg-vnr-blue/5 py-12 md:py-16">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 text-center">
            <div className="space-y-2">
              <div className="text-2xl md:text-3xl font-bold text-vnr-blue">{parkingStats?.total_sessions || '0'}</div>
              <div className="text-sm md:text-base text-muted-foreground">Total Sessions</div>
            </div>
            <div className="space-y-2">
              <div className="text-2xl md:text-3xl font-bold text-vnr-blue">{parkingStats?.active_sessions || '0'}</div>
              <div className="text-sm md:text-base text-muted-foreground">Vehicles Currently Parked</div>
            </div>
            <div className="space-y-2">
              <div className="text-2xl md:text-3xl font-bold text-vnr-blue">24/7</div>
              <div className="text-sm md:text-base text-muted-foreground">System Availability</div>
            </div>
            <div className="space-y-2">
              <div className="text-2xl md:text-3xl font-bold text-vnr-blue">100%</div>
              <div className="text-sm md:text-base text-muted-foreground">Secure System</div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

export default Home;
