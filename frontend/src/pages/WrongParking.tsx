import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Send, Search, Car, Camera, X, MessageSquare } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { vehicleApi, Vehicle } from "@/lib/api";
import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

const WrongParking = () => {
    const { toast } = useToast();
    const [searchParams] = useSearchParams();
    const [vehicleNumber, setVehicleNumber] = useState("");
    const [searchResults, setSearchResults] = useState<Vehicle[]>([]);

    // Restored state
    const [fetchedVehicle, setFetchedVehicle] = useState<Vehicle | null>(null);
    const [issueType, setIssueType] = useState("wrong_parking");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [location, setLocation] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [showCamera, setShowCamera] = useState(false);
    const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);

    // Location options for dropdown
    const locationOptions = [
        "PEB Block Student Parking",
        "Faculty Parking - Coca Cola",
        "E-Block Parking",
        "Main Gate",
        "Library",
        "Cafeteria",
        "Sports Complex",
        "Other"
    ];

    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            setCameraStream(stream);
            setShowCamera(true);
        } catch (error) {
            console.error("Error accessing camera:", error);
            toast({
                title: "Camera Error",
                description: "Could not access standard camera. Please check permissions.",
                variant: "destructive"
            });
        }
    };

    const stopCamera = () => {
        if (cameraStream) {
            cameraStream.getTracks().forEach(track => track.stop());
            setCameraStream(null);
        }
        setShowCamera(false);
    };

    const capturePhoto = () => {
        const video = document.querySelector('video');
        if (video) {
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const context = canvas.getContext('2d');
            context?.drawImage(video, 0, 0, canvas.width, canvas.height);

            canvas.toBlob((blob) => {
                if (blob) {
                    const file = new File([blob], "violation_capture.jpg", { type: "image/jpeg" });
                    setSelectedFile(file);
                    stopCamera();
                    toast({
                        title: "Photo Captured",
                        description: "Image has been attached successfully.",
                    });
                }
            }, 'image/jpeg');
        }
    };

    // Message Templates
    const templates = {
        wrong_parking: `This is to inform you that your vehicle has been parked in an incorrect / unauthorized parking slot.\n\nKindly relocate your vehicle to the designated parking area at the earliest to avoid inconvenience to others and further action.\n\nThank you for your cooperation.`,
        window_open: `This is to notify you that one or more windows of your parked vehicle appear to be left open.\n\nFor security and safety reasons, you are requested to check and close the windows at the earliest.\n\nThe management is not responsible for any loss or damage.`,
        other: ""
    };

    const [customMessage, setCustomMessage] = useState(templates.wrong_parking);

    const handleIssueChange = (value: string) => {
        setIssueType(value);
        // @ts-ignore
        setCustomMessage(templates[value] || "");
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setSelectedFile(e.target.files[0]);
        }
    };

    // Function to handle notification sending
    const handleSendNotification = async () => {
        if (!fetchedVehicle) return;

        setIsSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('vehicle_number', fetchedVehicle.vehicle_number);
            formData.append('issue_type', issueType);
            formData.append('message_text', customMessage);
            if (selectedFile) {
                formData.append('image', selectedFile);
            }
            if (location) {
                formData.append('location', location);
            }

            await vehicleApi.notifyOwner(formData);

            toast({
                title: "✅ Message Sent",
                description: "Notification sent via WhatsApp, Email & SMS (if available).",
                variant: "default",
                className: "bg-green-50 border-green-200 text-green-900"
            });

        } catch (error: any) {
            toast({
                title: "❌ Message Failed",
                description: error.response?.data?.error || "Failed to send notification. Please try again.",
                variant: "destructive",
            });
        } finally {
            setIsSubmitting(false);
        }
    };

    // Use search instead of exact match for better UX
    const searchVehicleMutation = useMutation({
        mutationFn: vehicleApi.search,
        onSuccess: (data) => {
            if (data.length === 0) {
                setFetchedVehicle(null);
                setSearchResults([]);
                toast({
                    title: "Vehicle Not Found",
                    description: "Could not find any vehicle matching that number.",
                    variant: "destructive",
                });
            } else if (data.length === 1) {
                setFetchedVehicle(data[0]);
                setSearchResults([]);
                toast({
                    title: "Vehicle Found",
                    description: `Owner: ${data[0].owner_name}`,
                });
            } else {
                // Multiple results
                setFetchedVehicle(null);
                setSearchResults(data);
                toast({
                    title: "Multiple Vehicles Found",
                    description: `Found ${data.length} matches. Please select the correct one.`,
                });
            }
        },
        onError: (error: any) => {
            setFetchedVehicle(null);
            setSearchResults([]);
            toast({
                title: "Search Error",
                description: error.response?.data?.error || "Failed to search for vehicle",
                variant: "destructive",
            });
        },
    });

    // Auto-search if query param exists
    useEffect(() => {
        const queryVehicle = searchParams.get("vehicle_number");
        if (queryVehicle) {
            setVehicleNumber(queryVehicle);
            searchVehicleMutation.mutate(queryVehicle);
        }
    }, [searchParams]);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        if (!vehicleNumber.trim()) {
            toast({
                title: "Validation Error",
                description: "Please enter a vehicle number",
                variant: "destructive",
            });
            return;
        }
        searchVehicleMutation.mutate(vehicleNumber);
    };

    const selectVehicle = (vehicle: Vehicle) => {
        setFetchedVehicle(vehicle);
        setSearchResults([]);
    };

    return (
        <div className="container mx-auto p-6 max-w-2xl space-y-6">
            <div className="flex flex-col space-y-2">
                <h1 className="text-3xl font-bold tracking-tight text-vnr-blue">Wrong Parking Notification</h1>
                <p className="text-muted-foreground">
                    Send official violation alerts via WhatsApp.
                </p>
            </div>

            <Card className="vnr-glass border-vnr-blue/20">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Search className="h-5 w-5 text-vnr-blue" />
                        Find Vehicle
                    </CardTitle>
                    <CardDescription>
                        Enter the vehicle registration number (full or partial) to fetch owner details.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSearch} className="flex gap-4">
                        <div className="flex-1">
                            <Label htmlFor="vehicleNumber" className="sr-only">Vehicle Number</Label>
                            <Input
                                id="vehicleNumber"
                                placeholder="Ex: TS09AB1234 or 1234"
                                value={vehicleNumber}
                                onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                                className="uppercase font-mono"
                            />
                        </div>
                        <Button
                            type="submit"
                            disabled={searchVehicleMutation.isPending}
                            className="bg-vnr-blue hover:bg-vnr-blue-dark"
                        >
                            {searchVehicleMutation.isPending ? "Searching..." : "Search"}
                        </Button>
                    </form>

                    {/* Search Results List */}
                    {searchResults.length > 0 && (
                        <div className="mt-4 border rounded-md divide-y max-h-60 overflow-y-auto animate-in fade-in-50 slide-in-from-top-2">
                            {searchResults.map((vehicle) => (
                                <button
                                    key={vehicle.id}
                                    onClick={() => selectVehicle(vehicle)}
                                    className="w-full flex items-center justify-between p-3 hover:bg-muted text-left transition-colors"
                                >
                                    <div>
                                        <div className="font-semibold font-mono">{vehicle.vehicle_number}</div>
                                        <div className="text-sm text-muted-foreground">Owner: {vehicle.owner_name}</div>
                                    </div>
                                    <div className="text-xs bg-secondary px-2 py-1 rounded">
                                        {vehicle.vehicle_type}
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {fetchedVehicle && (
                <Card className="vnr-glass border-vnr-blue/20 animate-in fade-in-50 slide-in-from-bottom-5">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Car className="h-5 w-5 text-vnr-blue" />
                            Vehicle Details
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label className="text-muted-foreground">Owner Name</Label>
                                <div className="font-semibold text-lg">{fetchedVehicle.owner_name}</div>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-muted-foreground">Phone Number</Label>
                                <div className="font-semibold text-lg">{fetchedVehicle.phone_number || "N/A"}</div>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-muted-foreground">Vehicle Type</Label>
                                <div className="capitalize">{fetchedVehicle.vehicle_type}</div>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-muted-foreground">Violation Location</Label>
                                <Select value={location} onValueChange={setLocation}>
                                    <SelectTrigger className="h-10 border-amber-300">
                                        <SelectValue placeholder="Select location" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {locationOptions.map((loc) => (
                                            <SelectItem key={loc} value={loc}>
                                                {loc}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="border-t pt-4 space-y-4">
                            <div className="space-y-2">
                                <Label>Issue Type</Label>
                                <Select value={issueType} onValueChange={handleIssueChange}>
                                    <SelectTrigger className="h-12">
                                        <SelectValue placeholder="Select issue type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="wrong_parking">
                                            <div className="flex items-center gap-2">
                                                <div className="bg-red-100 p-1.5 rounded-md">
                                                    <AlertCircle className="h-5 w-5 text-red-600" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-semibold">Wrong Parking</span>
                                                    <span className="text-[10px] text-muted-foreground">गलत पार्किंग / తప్పు పార్కింగ్</span>
                                                </div>
                                            </div>
                                        </SelectItem>
                                        <SelectItem value="window_open">
                                            <div className="flex items-center gap-2">
                                                <div className="bg-orange-100 p-1.5 rounded-md">
                                                    <X className="h-5 w-5 text-orange-600" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-semibold">Windows Open</span>
                                                    <span className="text-[10px] text-muted-foreground">खिड़की खुली है / కిటికీ తెరిచి ఉంది</span>
                                                </div>
                                            </div>
                                        </SelectItem>
                                        <SelectItem value="other">
                                            <div className="flex items-center gap-2">
                                                <div className="bg-vnr-blue/10 p-1.5 rounded-md">
                                                    <AlertCircle className="h-5 w-5 text-vnr-blue" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-semibold">Other Issue</span>
                                                    <span className="text-[10px] text-muted-foreground">अन्य समस्या / ఇతర సమస్య</span>
                                                </div>
                                            </div>
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label>Upload Evidence (Optional)</Label>
                                <div className="flex gap-2 items-center">
                                    <div className="flex-1">
                                        <Input
                                            id="image"
                                            type="file"
                                            accept="image/*"
                                            onChange={handleFileChange}
                                            className="cursor-pointer file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-vnr-blue/10 file:text-vnr-blue hover:file:bg-vnr-blue/20"
                                        />
                                    </div>
                                    <Button
                                        variant="outline"
                                        onClick={showCamera ? stopCamera : startCamera}
                                        className="gap-2"
                                    >
                                        <Camera className="h-4 w-4" />
                                        {showCamera ? "Cancel" : "Take Photo"}
                                    </Button>
                                </div>
                                {showCamera && (
                                    <div className="relative mt-4 border rounded-lg overflow-hidden bg-black aspect-video">
                                        <video
                                            autoPlay
                                            playsInline
                                            ref={(video) => {
                                                if (video && cameraStream) {
                                                    video.srcObject = cameraStream;
                                                }
                                            }}
                                            className="w-full h-full object-cover"
                                        />
                                        <Button
                                            onClick={capturePhoto}
                                            className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-full w-12 h-12 flex items-center justify-center p-0"
                                        >
                                            <div className="w-10 h-10 border-2 border-black rounded-full" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="absolute top-2 right-2 text-primary-foreground hover:bg-primary/20"
                                            onClick={stopCamera}
                                        >
                                            <X className="h-6 w-6" />
                                        </Button>
                                    </div>
                                )}
                                {selectedFile && !showCamera && (
                                    <div className="text-sm text-green-600 flex items-center gap-2 mt-2">
                                        <AlertCircle className="h-4 w-4" />
                                        Selected: {selectedFile.name}
                                    </div>
                                )}
                                <p className="text-xs text-muted-foreground">
                                    Upload an image or take a photo of the violation.
                                </p>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="message">Notification Message</Label>
                                <Textarea
                                    id="message"
                                    value={customMessage}
                                    onChange={(e) => setCustomMessage(e.target.value)}
                                    placeholder="Type your message here..."
                                    rows={5}
                                />
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                    <AlertCircle className="h-3 w-3" />
                                    You can edit this message before sending.
                                </p>
                            </div>

                            <div className="flex flex-col gap-3">
                                <Button
                                    onClick={handleSendNotification}
                                    className="w-full bg-vnr-blue hover:bg-vnr-blue-dark text-white h-12"
                                    disabled={!fetchedVehicle.phone_number || isSubmitting}
                                >
                                    <Send className="mr-2 h-4 w-4" />
                                    {isSubmitting ? "Sending Automated Alert..." : "Send Automated Notification"}
                                </Button>

                                <div className="relative">
                                    <div className="absolute inset-0 flex items-center">
                                        <span className="w-full border-t" />
                                    </div>
                                    <div className="relative flex justify-center text-xs uppercase">
                                        <span className="bg-background px-2 text-muted-foreground">Or share manually</span>
                                    </div>
                                </div>

                                <Button
                                    variant="outline"
                                    className="w-full border-[#25D366] text-[#25D366] hover:bg-[#25D366]/10 h-12"
                                    onClick={() => {
                                        if (fetchedVehicle?.phone_number) {
                                            const phone = fetchedVehicle.phone_number.replace(/\D/g, '');
                                            const text = encodeURIComponent(customMessage);
                                            window.open(`https://wa.me/${phone.startsWith('91') ? phone : '91' + phone}?text=${text}`, '_blank');
                                        }
                                    }}
                                    disabled={!fetchedVehicle?.phone_number}
                                >
                                    <MessageSquare className="mr-2 h-4 w-4" />
                                    Open in WhatsApp App
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
};

export default WrongParking;
