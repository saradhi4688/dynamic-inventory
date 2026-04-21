import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import {
  Package,
  AlertTriangle,
  TrendingUp,
  MapPin,
  ArrowUp,
  ArrowDown,
  Minus,
  Activity,
  Clock,
  Trash2,
  FileEdit,
  Plus,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface Transaction {
  id: string;
  item_id: string;
  item_name: string;
  transaction_type: string;
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  reference: string | null;
  notes: string | null;
  performed_by: string;
  created_at: string;
}

interface LocationStats {
  name: string;
  total_stock: number;
  item_count: number;
}

interface TopMovingItem {
  id: string;
  item_name: string;
  sku_code: string;
  transaction_count: number;
}

interface AuditLog {
  id: string;
  table_name: string;
  record_id: string;
  action: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  performed_by: string;
  created_at: string;
}

interface DashboardData {
  totalItems: number;
  totalStock: number;
  lowStockCount: number;
  recentTransactions: Transaction[];
  stockByLocation: LocationStats[];
  topMovingItems: TopMovingItem[];
}

interface AuditData {
  logs: AuditLog[];
}

export function AnalyticsDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [auditData, setAuditData] = useState<AuditData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  const fetchAnalytics = useCallback(async () => {
    try {
      const response = await authFetch(`${API_URL}/analytics/dashboard`);
      if (!response.ok) throw new Error("Failed to fetch analytics");
      const result = await response.json();
      setData(result);
    } catch {
      toast({ title: "Error", description: "Failed to load analytics", variant: "destructive" });
    }
  }, [API_URL, toast, authFetch]);

  const fetchAuditLogs = useCallback(async () => {
    try {
      const response = await authFetch(`${API_URL}/audit-logs?limit=50`);
      if (!response.ok) throw new Error("Failed to fetch audit logs");
      const result = await response.json();
      setAuditData(result);
    } catch {
      // Silent fail - audit logs are supplementary
    }
  }, [API_URL, authFetch]);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([fetchAnalytics(), fetchAuditLogs()]);
      setIsLoading(false);
    };
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => clearInterval(interval);
  }, [fetchAnalytics, fetchAuditLogs]);

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case "in":
      case "transfer_in":
        return <ArrowUp className="h-4 w-4 text-green-600" />;
      case "out":
      case "transfer_out":
        return <ArrowDown className="h-4 w-4 text-red-600" />;
      case "adjustment":
        return <Minus className="h-4 w-4 text-blue-600" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  const getTransactionColor = (type: string) => {
    switch (type) {
      case "in":
      case "transfer_in":
        return "bg-green-50 text-green-700 border-green-200";
      case "out":
      case "transfer_out":
        return "bg-red-50 text-red-700 border-red-200";
      case "adjustment":
        return "bg-blue-50 text-blue-700 border-blue-200";
      default:
        return "bg-gray-50 text-gray-700 border-gray-200";
    }
  };

  const getAuditIcon = (action: string) => {
    switch (action) {
      case "DELETE":
        return <Trash2 className="h-4 w-4 text-red-600" />;
      case "UPDATE":
        return <FileEdit className="h-4 w-4 text-blue-600" />;
      case "INSERT":
      case "CREATE":
        return <Plus className="h-4 w-4 text-green-600" />;
      default:
        return <Activity className="h-4 w-4" />;
    }
  };

  const getAuditColor = (action: string) => {
    switch (action) {
      case "DELETE":
        return "bg-red-50 text-red-700 border-red-200";
      case "UPDATE":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "INSERT":
      case "CREATE":
        return "bg-green-50 text-green-700 border-green-200";
      default:
        return "bg-gray-50 text-gray-700 border-gray-200";
    }
  };

  const getItemNameFromAudit = (log: AuditLog): string => {
    if (log.old_data && log.old_data.item_name) {
      return String(log.old_data.item_name);
    }
    if (log.new_data && log.new_data.item_name) {
      return String(log.new_data.item_name);
    }
    return "Unknown Item";
  };

  const getItemSkuFromAudit = (log: AuditLog): string => {
    if (log.old_data && log.old_data.sku_code) {
      return String(log.old_data.sku_code);
    }
    if (log.new_data && log.new_data.sku_code) {
      return String(log.new_data.sku_code);
    }
    return "-";
  };

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Items</p>
                  <p className="text-3xl font-bold">{data.totalItems.toLocaleString()}</p>
                </div>
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Package className="h-6 w-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Stock</p>
                  <p className="text-3xl font-bold">{data.totalStock.toLocaleString()}</p>
                </div>
                <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-blue-500" />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className={data.lowStockCount > 0 ? "border-orange-200" : ""}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Low Stock Alerts</p>
                  <p className={`text-3xl font-bold ${data.lowStockCount > 0 ? "text-orange-600" : ""}`}>
                    {data.lowStockCount}
                  </p>
                </div>
                <div className={`h-12 w-12 rounded-full flex items-center justify-center ${
                  data.lowStockCount > 0 ? "bg-orange-500/10" : "bg-green-500/10"
                }`}>
                  <AlertTriangle className={`h-6 w-6 ${
                    data.lowStockCount > 0 ? "text-orange-500" : "text-green-500"
                  }`} />
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Stock by Location */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Stock by Location
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.stockByLocation.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No locations configured</p>
              ) : (
                <div className="space-y-4">
                  {data.stockByLocation.map((loc) => (
                    <div key={loc.name} className="flex items-center justify-between p-3 bg-muted rounded-lg">
                      <div>
                        <p className="font-medium">{loc.name}</p>
                        <p className="text-sm text-muted-foreground">{loc.item_count} items</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">{loc.total_stock.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">units</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Top Moving Items */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Top Moving Items (30 days)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.topMovingItems.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No recent transactions</p>
              ) : (
                <div className="space-y-3">
                  {data.topMovingItems.map((item, index) => (
                    <div key={item.id} className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-semibold">
                        {index + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{item.item_name}</p>
                        <p className="text-xs text-muted-foreground">{item.sku_code}</p>
                      </div>
                      <Badge variant="secondary">{item.transaction_count} txns</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Recent Transactions */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
      >
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Recent Stock Movements
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.recentTransactions.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No recent transactions</p>
            ) : (
              <div className="space-y-3">
                {data.recentTransactions.map((txn) => (
                  <div
                    key={txn.id}
                    className={`flex items-center gap-4 p-3 rounded-lg border ${getTransactionColor(txn.transaction_type)}`}
                  >
                    {getTransactionIcon(txn.transaction_type)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">{txn.item_name}</span>
                        <Badge variant="outline" className="text-xs capitalize">
                          {txn.transaction_type.replace("_", " ")}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span>{txn.previous_quantity} → {txn.new_quantity}</span>
                        <span className="text-muted-foreground">•</span>
                        <span className="text-muted-foreground">by {txn.performed_by}</span>
                        {txn.reference && (
                          <>
                            <span className="text-muted-foreground">•</span>
                            <span className="text-muted-foreground">Ref: {txn.reference}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      {new Date(txn.created_at).toLocaleDateString()}
                      <br />
                      {new Date(txn.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Audit Logs - Shows Deleted Items and All Changes */}
      {auditData && auditData.logs.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Activity Log - Deleted & Modified Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {auditData.logs.slice(0, 20).map((log) => (
                  <div
                    key={log.id}
                    className={`flex items-center gap-4 p-3 rounded-lg border ${getAuditColor(log.action)}`}
                  >
                    {getAuditIcon(log.action)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium truncate">
                          {getItemNameFromAudit(log)}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {log.action}
                        </Badge>
                        {log.action === "DELETE" && (
                          <Badge variant="destructive" className="text-xs">
                            Permanently Deleted
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">SKU: {getItemSkuFromAudit(log)}</span>
                        <span className="text-muted-foreground">•</span>
                        <span className="text-muted-foreground">by {log.performed_by}</span>
                      </div>
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      {new Date(log.created_at).toLocaleDateString()}
                      <br />
                      {new Date(log.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                ))}
                {auditData.logs.length > 20 && (
                  <p className="text-center text-sm text-muted-foreground py-2">
                    + {auditData.logs.length - 20} more entries
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
