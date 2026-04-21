import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import {
  AlertTriangle,
  Package,
  MapPin,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ArrowUp,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface LowStockItem {
  id: string;
  item_name: string;
  sku_code: string;
  stock_quantity: number;
  low_stock_threshold: number;
  location_name: string | null;
  custom_attributes: Record<string, any>;
}

export function LowStockAlerts() {
  const [items, setItems] = useState<LowStockItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExpanded, setIsExpanded] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { toast } = useToast();
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  const fetchLowStock = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const response = await authFetch(`${API_URL}/inventory/low-stock`);
      if (!response.ok) throw new Error("Failed to fetch low stock items");
      const data = await response.json();
      setItems(data.items || []);
    } catch {
      toast({ title: "Error", description: "Failed to load low stock alerts", variant: "destructive" });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [API_URL, toast, authFetch]);

  useEffect(() => {
    fetchLowStock();
    const interval = setInterval(fetchLowStock, 60000);
    return () => clearInterval(interval);
  }, [fetchLowStock]);

  const getStockStatus = (current: number, threshold: number) => {
    const ratio = current / threshold;
    if (current === 0) return { label: "Out of Stock", color: "bg-red-500" };
    if (ratio <= 0.5) return { label: "Critical", color: "bg-red-500" };
    if (ratio <= 0.75) return { label: "Low", color: "bg-orange-500" };
    return { label: "Warning", color: "bg-yellow-500" };
  };

  if (isLoading) {
    return (
      <Card className="border-orange-200">
        <CardContent className="p-4">
          <Skeleton className="h-8 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
      >
        <Card className="border-green-200 bg-green-50/50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                <Package className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="font-medium text-green-800">Stock Levels Healthy</p>
                <p className="text-sm text-green-600">All items are above their low stock thresholds</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="border-orange-200">
        <CardHeader className="p-4 pb-0">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <div className="h-6 w-6 rounded-full bg-orange-100 flex items-center justify-center">
                <AlertTriangle className="h-3 w-3 text-orange-600" />
              </div>
              Low Stock Alerts
              <Badge variant="secondary" className="ml-2">{items.length}</Badge>
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={fetchLowStock}
                disabled={isRefreshing}
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setIsExpanded(!isExpanded)}
              >
                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </CardHeader>

        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              <CardContent className="p-4 pt-3">
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {items.map((item) => {
                    const status = getStockStatus(item.stock_quantity, item.low_stock_threshold);
                    return (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center gap-3 p-3 bg-white rounded-lg border border-orange-100"
                      >
                        <div className={`h-2 w-2 rounded-full ${status.color}`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium truncate">{item.item_name}</span>
                            <Badge variant="outline" className={`text-xs ${status.color.replace("bg-", "border-")} ${status.color.replace("bg-", "text-")}`}>
                              {status.label}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-3 text-sm text-muted-foreground">
                            <span className="font-mono">{item.sku_code}</span>
                            {item.location_name && (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {item.location_name}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="flex items-center gap-1 text-red-600 font-semibold">
                            <ArrowUp className="h-3 w-3 rotate-180" />
                            {item.stock_quantity}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            min: {item.low_stock_threshold}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </CardContent>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  );
}
