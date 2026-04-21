import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Package, History, ArrowUpDown, MapPin, AlertTriangle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TransactionHistory } from "./TransactionHistory";
import { StockMovement } from "./StockMovement";
import { useAuth } from "@/contexts/AuthContext";

interface InventoryItem {
  id: string;
  item_name: string;
  sku_code: string;
  stock_quantity: number;
  low_stock_threshold: number;
  version: number;
  location_id: string | null;
  location_name: string | null;
  custom_attributes: Record<string, string | number>;
  created_at: string;
  is_active: boolean;
}

export function InventoryList({ refreshTrigger = 0 }: { refreshTrigger?: number }) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [showStockMovement, setShowStockMovement] = useState(false);
  const { toast } = useToast();
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  useEffect(() => {
    fetchInventory();
  }, [refreshTrigger]);

  const fetchInventory = async () => {
    setIsLoading(true);
    try {
      const response = await authFetch(`${API_URL}/inventory`);
      const data = await response.json();
      setItems(data.items || []);
    } catch {
      toast({
        title: "Error",
        description: "Failed to load inventory",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (item: InventoryItem) => {
    if (!confirm(`Are you sure you want to delete "${item.item_name}"?`)) return;

    try {
      const response = await authFetch(`${API_URL}/inventory/${item.id}`, {
        method: "DELETE",
        body: JSON.stringify({}),
      });

      if (!response.ok) throw new Error("Delete failed");

      setItems((prev) => prev.filter((i) => i.id !== item.id));
      toast({ title: "Success", description: "Item deleted successfully" });
    } catch {
      toast({ title: "Error", description: "Failed to delete item", variant: "destructive" });
    }
  };

  const openHistory = (item: InventoryItem) => {
    setSelectedItem(item);
    setShowHistory(true);
  };

  const openStockMovement = (item: InventoryItem) => {
    setSelectedItem(item);
    setShowStockMovement(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 rounded-md border p-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-8 w-28" />
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-md border border-dashed p-12 text-center">
        <div className="mb-4 rounded-full bg-muted p-4">
          <Package className="h-8 w-8 text-muted-foreground" />
        </div>
        <p className="text-lg font-medium">No products found</p>
        <p className="text-sm text-muted-foreground">
          Add your first product to get started
        </p>
      </div>
    );
  }

  const getStockStatus = (quantity: number, threshold: number) => {
    if (quantity === 0) {
      return { label: "Out of Stock", color: "bg-red-100 text-red-700 border-red-200" };
    }
    if (quantity <= threshold) {
      return { label: "Low Stock", color: "bg-orange-100 text-orange-700 border-orange-200" };
    }
    return null;
  };

  return (
    <>
      <div className="space-y-2">
        <AnimatePresence>
          {items.map((item, index) => {
            const stockStatus = getStockStatus(item.stock_quantity, item.low_stock_threshold);
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: index * 0.05 }}
                className={`rounded-md border p-4 transition-colors ${
                  stockStatus ? stockStatus.color : "hover:bg-muted/50"
                }`}
              >
                <div className="flex items-start gap-4">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      stockStatus ? "bg-white/80" : "bg-primary/10 text-primary"
                    }`}
                  >
                    <Package className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium truncate">{item.item_name}</p>
                      {stockStatus && (
                        <Badge variant="outline" className="text-xs">
                          {stockStatus.label}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{item.sku_code}</p>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      {item.location_name && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {item.location_name}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        Alert at: {item.low_stock_threshold}
                      </span>
                    </div>
                    {Object.keys(item.custom_attributes).length > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground truncate">
                        {Object.entries(item.custom_attributes)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(" • ")}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center gap-2">
                      <motion.div
                        key={`${item.id}-${item.stock_quantity}`}
                        initial={{ scale: 1.2 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                        className="px-3 py-1 rounded-md bg-muted text-center"
                      >
                        <p
                          className={`text-sm font-semibold ${
                            stockStatus ? "text-red-600" : ""
                          }`}
                        >
                          Qty: {item.stock_quantity}
                        </p>
                      </motion.div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => openStockMovement(item)}
                        title="Record stock movement"
                      >
                        <ArrowUpDown className="h-3 w-3 mr-1" />
                        Record Movement
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => openHistory(item)}
                        title="View transaction history"
                      >
                        <History className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => handleDelete(item)}
                        title="Delete item"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Transaction History Dialog */}
      <Dialog open={showHistory} onOpenChange={setShowHistory}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Transaction History
            </DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <TransactionHistory itemId={selectedItem.id} />
          )}
        </DialogContent>
      </Dialog>

      {/* Stock Movement Dialog */}
      <Dialog open={showStockMovement} onOpenChange={setShowStockMovement}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowUpDown className="h-5 w-5" />
              Record Stock Movement
            </DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <StockMovement
              itemId={selectedItem.id}
              itemName={selectedItem.item_name}
              currentStock={selectedItem.stock_quantity}
              onSuccess={() => {
                fetchInventory();
                setShowStockMovement(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
