import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { exportApi } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { FileDown } from "lucide-react";

const ReportsDownload = () => {
    const { toast } = useToast();
    const [reportType, setReportType] = useState<string>("logs");
    const [period, setPeriod] = useState<string>("daily");
    const [startDate, setStartDate] = useState<string>("");
    const [endDate, setEndDate] = useState<string>("");
    const [downloading, setDownloading] = useState<boolean>(false);

    const handleDownload = async () => {
        try {
            setDownloading(true);

            if (reportType === 'vehicles') {
                const response = await exportApi.exportCSV();
                const url = window.URL.createObjectURL(new Blob([response]));
                const link = document.createElement('a');
                link.href = url;
                link.setAttribute('download', 'vehicles_export.csv');
                document.body.appendChild(link);
                link.click();
                link.remove();
            } else if (reportType === 'wrong_parking') {
                if (period === 'custom') {
                    if (!startDate || !endDate) {
                        toast({ title: "Date Range Required", description: "Please select both start and end dates.", variant: "destructive" });
                        setDownloading(false);
                        return;
                    }
                    await exportApi.exportWrongParking(undefined, startDate, endDate);
                } else {
                    await exportApi.exportWrongParking(period as 'daily' | 'monthly' | 'yearly');
                }
            } else {
                if (period === 'custom') {
                    if (!startDate || !endDate) {
                        toast({
                            title: "Date Range Required",
                            description: "Please select both start and end dates.",
                            variant: "destructive"
                        });
                        setDownloading(false);
                        return;
                    }
                    await exportApi.exportLogs(undefined, startDate, endDate);
                } else {
                    await exportApi.exportLogs(period as 'daily' | 'monthly' | 'yearly');
                }
            }

            toast({
                title: "Report Downloaded",
                description: `Successfully downloaded report.`
            });
        } catch (error) {
            console.error(error);
            toast({
                title: "Download Failed",
                description: "Failed to generate report.",
                variant: "destructive"
            });
        } finally {
            setDownloading(false);
        }
    };

    return (
        <Card className="h-full">
            <CardHeader>
                <div className="flex items-center space-x-2">
                    <FileDown className="h-5 w-5 text-vnr-blue" />
                    <CardTitle>Download Reports</CardTitle>
                </div>
                <CardDescription>
                    Export parking entry/exit logs to CSV.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <Label>Report Type</Label>
                    <Select value={reportType} onValueChange={setReportType}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select Report Type" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="logs">Entry/Exit Logs</SelectItem>
                            <SelectItem value="vehicles">All Registered Vehicles</SelectItem>
                            <SelectItem value="wrong_parking">Wrong Parking Violations</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                {reportType !== 'vehicles' && (
                    <div className="space-y-2">
                        <Label>Select Period</Label>
                        <Select value={period} onValueChange={setPeriod}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select Period" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="daily">Daily Report (Today)</SelectItem>
                                <SelectItem value="monthly">Monthly Report (Current Month)</SelectItem>
                                <SelectItem value="yearly">Yearly Report (Current Year)</SelectItem>
                                <SelectItem value="custom">Custom Date Range</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}

                {period === 'custom' && reportType !== 'vehicles' && (
                    <div className="grid grid-cols-2 gap-2 animate-in fade-in slide-in-from-top-2">
                        <div className="space-y-1">
                            <Label className="text-xs">Start Date</Label>
                            <Input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs">End Date</Label>
                            <Input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                            />
                        </div>
                    </div>
                )}

                <Button
                    onClick={handleDownload}
                    disabled={downloading}
                    className="w-full bg-vnr-blue hover:bg-vnr-blue-dark"
                >
                    {downloading ? "Generating..." : "Download Report"}
                    <FileDown className="ml-2 h-4 w-4" />
                </Button>
            </CardContent>
        </Card>
    );
};

export default ReportsDownload;
