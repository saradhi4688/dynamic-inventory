import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TemplateCreator } from "./TemplateCreator";
import { AddProduct } from "./AddProduct";
import { InventorySearch } from "./InventorySearch";
import { InventoryList } from "./InventoryList";
import { LocationManager } from "./LocationManager";
import { AnalyticsDashboard } from "./AnalyticsDashboard";
import { LowStockAlerts } from "./LowStockAlerts";
import { BulkUpload } from "./BulkUpload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/toaster";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { Package, Settings, BarChart3, Building2, Loader2, Users, Bell, Check, X } from "lucide-react";

interface JoinRequest {
  id: string;
  user_id: string;
  user_name: string;
  email: string;
  status: string;
  created_at: string;
}

type ViewType = "dashboard" | "inventory" | "locations" | "templates" | "join";

export function ManagerDashboard() {
  const { user, authFetch } = useAuth();
  const { toast } = useToast();
  const [activeView, setActiveView] = useState<ViewType>("dashboard");
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [inviteCode, setInviteCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<JoinRequest[]>([]);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
  const isAdmin = user?.role === "admin";

  const hasOrganization = !!user?.organization_id;

  // Fetch pending join requests for admin notification
  const fetchPendingRequests = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const response = await authFetch(`${API_URL}/organization/requests`);
      if (!response.ok) throw new Error("Failed to fetch requests");
      const data = await response.json();
      setPendingRequests(data.requests || []);
    } catch {
      // Silently fail - notifications are secondary
    }
  }, [API_URL, authFetch, isAdmin]);

  useEffect(() => {
    fetchPendingRequests();
    const interval = setInterval(fetchPendingRequests, 30000);
    return () => clearInterval(interval);
  }, [fetchPendingRequests]);

  const handleApprove = async (requestId: string) => {
    setProcessingId(requestId);
    try {
      const response = await authFetch(`${API_URL}/organization/requests/approve`, {
        method: "POST",
        body: JSON.stringify({ request_id: requestId, action: "approve" }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to approve");
      }
      toast({ title: "Approved", description: "Employee added to organization" });
      fetchPendingRequests();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (requestId: string) => {
    setProcessingId(requestId);
    try {
      const response = await authFetch(`${API_URL}/organization/requests/approve`, {
        method: "POST",
        body: JSON.stringify({ request_id: requestId, action: "reject" }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to reject");
      }
      toast({ title: "Rejected", description: "Join request rejected" });
      fetchPendingRequests();
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setProcessingId(null);
    }
  };

  // Filter navigation based on role
  const navigation = [
    ...(isAdmin ? [{ id: "dashboard" as ViewType, label: "Dashboard", icon: BarChart3 }] : []),
    { id: "inventory" as ViewType, label: "Inventory", icon: Package },
    ...(isAdmin ? [
      { id: "locations" as ViewType, label: "Locations", icon: Building2 },
      { id: "templates" as ViewType, label: "Templates", icon: Settings },
    ] : []),
    // Show join tab for employees without an organization
    ...(!isAdmin && !hasOrganization ? [{ id: "join" as ViewType, label: "Join Org", icon: Users }] : []),
  ];

  // Redirect employees without org to join page, otherwise default to inventory
  useEffect(() => {
    if (!isAdmin && !hasOrganization && activeView !== "join") {
      setActiveView("join");
    } else if (!isAdmin && hasOrganization && activeView === "dashboard") {
      setActiveView("inventory");
    }
  }, [isAdmin, hasOrganization, activeView]);

  const handleJoinOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;

    setIsJoining(true);
    try {
      const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";
      const response = await authFetch(`${API_URL}/organization/join`, {
        method: "POST",
        body: JSON.stringify({ invite_code: inviteCode }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to join organization");
      }

      toast({
        title: "Request submitted!",
        description: "Your join request has been sent to the admin for approval.",
      });
      setInviteCode("");
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-white/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
                <Package className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-lg font-semibold leading-tight">Inventory Manager</h1>
                <p className="text-xs text-muted-foreground">Enterprise Edition</p>
              </div>
            </div>
            <nav className="flex items-center gap-1">
              {navigation.map((item) => (
                <Button
                  key={item.id}
                  variant={activeView === item.id ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setActiveView(item.id)}
                  className="gap-2"
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Button>
              ))}
              {isAdmin && (
                <Popover open={notifOpen} onOpenChange={setNotifOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="ghost" size="sm" className="relative gap-2">
                      <Bell className="h-4 w-4" />
                      {pendingRequests.length > 0 && (
                        <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-red-500 text-[10px] font-medium text-white flex items-center justify-center">
                          {pendingRequests.length > 9 ? "9+" : pendingRequests.length}
                        </span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80 p-0" align="end">
                    <div className="p-3 border-b">
                      <h4 className="font-semibold text-sm">Join Requests</h4>
                      <p className="text-xs text-muted-foreground">
                        {pendingRequests.length} pending approval{pendingRequests.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {pendingRequests.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-6">
                          No pending requests
                        </p>
                      ) : (
                        <div className="divide-y">
                          {pendingRequests.map((req) => (
                            <div key={req.id} className="p-3 flex items-center justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium truncate">{req.user_name}</p>
                                <p className="text-xs text-muted-foreground truncate">{req.email}</p>
                                <p className="text-[10px] text-muted-foreground">
                                  {new Date(req.created_at).toLocaleDateString()}
                                </p>
                              </div>
                              <div className="flex gap-1">
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-green-600 hover:bg-green-50"
                                  onClick={() => handleApprove(req.id)}
                                  disabled={processingId === req.id}
                                >
                                  {processingId === req.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Check className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-7 w-7 text-red-600 hover:bg-red-50"
                                  onClick={() => handleReject(req.id)}
                                  disabled={processingId === req.id}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeView === "dashboard" && isAdmin && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">Analytics Dashboard</h2>
                  <p className="text-muted-foreground">
                    Real-time insights into your inventory performance
                  </p>
                </div>
                <LowStockAlerts />
                <AnalyticsDashboard />
              </div>
            )}

            {activeView === "inventory" && (
              <div className="grid gap-8 lg:grid-cols-2">
                <div className="space-y-6">
                  <div>
                    <h2 className="text-2xl font-semibold tracking-tight">Add Product</h2>
                    <p className="text-muted-foreground">
                      Add a new item to your inventory with location tracking
                    </p>
                  </div>
                  <AddProduct onProductAdded={() => setRefreshTrigger((prev) => prev + 1)} />
                  <div>
                    <h2 className="text-2xl font-semibold tracking-tight">Bulk Import</h2>
                    <p className="text-muted-foreground">
                      Import multiple products from CSV file
                    </p>
                  </div>
                  <BulkUpload onUploadComplete={() => setRefreshTrigger((prev) => prev + 1)} />
                </div>
                <div className="space-y-6">
                  <div>
                    <h2 className="text-2xl font-semibold tracking-tight">Instant Search</h2>
                    <p className="text-muted-foreground">
                      Search across all inventory fields including custom attributes
                    </p>
                  </div>
                  <InventorySearch />
                  <div className="pt-4">
                    <h3 className="mb-4 text-lg font-medium">All Inventory</h3>
                    <InventoryList refreshTrigger={refreshTrigger} />
                  </div>
                </div>
              </div>
            )}

            {activeView === "locations" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">Locations & Warehouses</h2>
                  <p className="text-muted-foreground">
                    Manage your storage locations and track stock by warehouse
                  </p>
                </div>
                <LocationManager />
              </div>
            )}

            {activeView === "templates" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">Product Templates</h2>
                  <p className="text-muted-foreground">
                    Create and manage product category templates with custom fields
                  </p>
                </div>
                <TemplateCreator />
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight">Bulk Import Products</h2>
                  <p className="text-muted-foreground">
                    Import multiple products using a CSV file
                  </p>
                </div>
                <BulkUpload onUploadComplete={() => setRefreshTrigger((prev) => prev + 1)} />
              </div>
            )}

            {/* Join Organization View for Employees without Org */}
            {activeView === "join" && (
              <div className="max-w-md mx-auto space-y-6">
                <div className="text-center">
                  <h2 className="text-2xl font-semibold tracking-tight">Join an Organization</h2>
                  <p className="text-muted-foreground mt-2">
                    Enter the 6-character invite code provided by your organization admin
                  </p>
                </div>
                <form onSubmit={handleJoinOrg} className="space-y-4">
                  <div>
                    <Input
                      placeholder="Enter invite code (e.g., ABC123)"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      maxLength={6}
                      className="text-center text-lg tracking-wider"
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={isJoining || inviteCode.length !== 6}>
                    {isJoining ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      "Submit Join Request"
                    )}
                  </Button>
                </form>
                <div className="bg-muted p-4 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <strong>Note:</strong> Your request will be sent to the organization admin for approval. 
                    Once approved, you&apos;ll be able to access the inventory.
                  </p>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
      <Toaster />
    </div>
  );
}
