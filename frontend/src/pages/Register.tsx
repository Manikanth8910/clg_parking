import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { vehicleApi, Vehicle } from "@/lib/api";
import { APP_CONFIG } from "@/config";

const Register = () => {
  const { toast } = useToast();
  const [userEmail, setUserEmail] = useState<string>("");
  const [userPhone, setUserPhone] = useState<string>("");
  const [userMemberId, setUserMemberId] = useState<string>("");
  const [userType, setUserType] = useState<string>("");
  const [formData, setFormData] = useState<any>({ // Use dynamic type for flexible fields
    vehicleType: "",
    vehicleNumber: "",
    model: "",
    color: "",
    isEV: false,
    ownerName: "",
    // Dynamic fields will be added here
  });

  // Fetch user email from localStorage on component mount
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setUserEmail(user.email || "");
        setUserPhone(user.phone_number || "");
        setUserMemberId(user.member_id || "");
        setUserType(user.user_type || "");
      } catch (error) {
        console.error('Failed to parse user data:', error);
      }
    }
  }, []);

  // Mutation for registering vehicle
  const registerMutation = useMutation({
    mutationFn: vehicleApi.register,
    onSuccess: (data) => {
      toast({
        title: "Success!",
        description: `Vehicle ${data.vehicle_number} registered successfully!`,
      });

      // Reset form
      setFormData({
        vehicleType: "",
        vehicleNumber: "",
        model: "",
        color: "",
        isEV: false,
        ownerName: "",
      });
    },
    onError: (error: any) => {
      // Use the user-friendly message from the enhanced error handler
      const errorMessage = error.response?.data?._userMessage ||
        error.response?.data?.error ||
        error.message ||
        "Failed to register vehicle. Please try again.";

      toast({
        title: "Registration Failed",
        description: errorMessage,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required fields
    const requiredFields = [
      { field: formData.vehicleType, name: "Vehicle Type" },
      { field: formData.vehicleNumber, name: "Vehicle Number" },
      { field: formData.ownerName, name: "Owner Name" },
      { field: userPhone, name: "Phone Number" },
      { field: userMemberId, name: APP_CONFIG.ID_LABEL },
    ];



    const missingFields = requiredFields.filter(item => !item.field || (typeof item.field === 'string' && item.field.trim() === ""));

    if (missingFields.length > 0) {
      toast({
        title: "Missing Information",
        description: `Please fill in all required fields: ${missingFields.map(item => item.name).join(", ")}`,
        variant: "destructive",
      });
      return;
    }

    // Validate phone number format (basic validation)
    const phoneRegex = /^[+]?[\d\s\-\(\)]{10,}$/;
    if (!phoneRegex.test(userPhone.replace(/\s/g, ''))) {
      toast({
        title: "Invalid Phone Number",
        description: "Your account phone number is invalid.",
        variant: "destructive",
      });
      return;
    }

    // Prepare data for API (email will be set by backend from auth token)
    const vehicleData: any = {
      vehicle_type: formData.vehicleType,
      vehicle_number: formData.vehicleNumber,
      model: formData.model || undefined,
      color: formData.color || undefined,
      is_ev: formData.isEV,
      owner_name: formData.ownerName,
      email: userEmail, // Use email from logged-in user
      phone_number: userPhone,
      employee_student_id: userMemberId, // Using generic field name for API compatibility
      member_id: userMemberId, // Alias for backend compatibility
      user_type: userType || undefined,

    };

    registerMutation.mutate(vehicleData);
  };

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-background via-vnr-blue-muted/10 to-background py-6 md:py-8">
      <div className="container mx-auto px-4">
        <div className="max-w-2xl mx-auto">
          {/* Header */}
          <div className="text-center mb-6 md:mb-8 vnr-fade-in">
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold text-foreground mb-3 md:mb-4">
              Register Your Vehicle
            </h1>
            <p className="text-base md:text-lg text-muted-foreground">
              Fill in the details below to register your vehicle in the {APP_CONFIG.APP_NAME || "Parking System"}
            </p>
          </div>

          {/* Registration Form */}
          <div className="vnr-card-gradient rounded-2xl shadow-large p-6 md:p-8 vnr-slide-up">
            <form onSubmit={handleSubmit} className="space-y-4 md:space-y-6">
              {/* Vehicle Type */}
              <div className="space-y-2">
                <Label htmlFor="vehicleType" className="text-sm font-semibold text-foreground">
                  Vehicle Type *
                </Label>
                <Select
                  value={formData.vehicleType}
                  onValueChange={(value) => handleInputChange("vehicleType", value)}
                >
                  <SelectTrigger className="h-12 rounded-lg border-2 border-input focus:border-vnr-blue">
                    <SelectValue placeholder="Select vehicle type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="car">Car</SelectItem>
                    <SelectItem value="bike">Bike</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Vehicle Number */}
              <div className="space-y-2">
                <Label htmlFor="vehicleNumber" className="text-sm font-semibold text-foreground">
                  Vehicle Number *
                </Label>
                <Input
                  id="vehicleNumber"
                  type="text"
                  placeholder="Enter vehicle number (e.g., TS09EA1234)"
                  value={formData.vehicleNumber}
                  onChange={(e) => handleInputChange("vehicleNumber", e.target.value.toUpperCase())}
                  className="h-12 rounded-lg border-2 border-input focus:border-vnr-blue"
                />
              </div>

              {/* Model */}
              <div className="space-y-2">
                <Label htmlFor="model" className="text-sm font-semibold text-foreground">
                  Model
                </Label>
                <Input
                  id="model"
                  type="text"
                  placeholder="Enter vehicle model (e.g., Honda City, Bajaj Pulsar)"
                  value={formData.model}
                  onChange={(e) => handleInputChange("model", e.target.value)}
                  className="h-12 rounded-lg border-2 border-input focus:border-vnr-blue"
                />
              </div>

              {/* Color */}
              <div className="space-y-2">
                <Label htmlFor="color" className="text-sm font-semibold text-foreground">
                  Color
                </Label>
                <Input
                  id="color"
                  type="text"
                  placeholder="Enter vehicle color (e.g., White, Red, Blue)"
                  value={formData.color}
                  onChange={(e) => handleInputChange("color", e.target.value)}
                  className="h-12 rounded-lg border-2 border-input focus:border-vnr-blue"
                />
              </div>

              {/* EV Status */}
              <div className="flex items-center justify-between p-4 bg-vnr-blue/5 rounded-lg border border-vnr-blue/20">
                <div className="space-y-1">
                  <Label htmlFor="evStatus" className="text-sm font-semibold text-foreground">
                    Electric Vehicle (EV)
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Is this an electric or hybrid vehicle?
                  </p>
                </div>
                <Switch
                  id="evStatus"
                  checked={formData.isEV}
                  onCheckedChange={(checked) => handleInputChange("isEV", checked)}
                />
              </div>

              {/* Owner Name */}
              <div className="space-y-2">
                <Label htmlFor="ownerName" className="text-sm font-semibold text-foreground">
                  Owner Name *
                </Label>
                <Input
                  id="ownerName"
                  type="text"
                  placeholder="Enter full name"
                  value={formData.ownerName}
                  onChange={(e) => handleInputChange("ownerName", e.target.value)}
                  className="h-12 rounded-lg border-2 border-input focus:border-vnr-blue"
                />
              </div>

              {/* Email and Phone Number are auto-filled and hidden from the UI */}

              {/* Employee/Student ID is auto-filled and hidden */}

              {/* User Type is auto-filled and hidden */}



              {/* Submit Button */}
              <Button
                type="submit"
                disabled={registerMutation.isPending}
                className="w-full h-12 text-lg font-semibold bg-vnr-blue hover:bg-vnr-blue-dark text-white rounded-lg shadow-vnr hover:shadow-xl transition-all duration-300 vnr-hover-lift disabled:opacity-50"
              >
                {registerMutation.isPending ? "Registering..." : "Register Vehicle"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
};

export default Register;
