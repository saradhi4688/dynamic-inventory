import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useDebounce } from "use-debounce";
import { Search, Loader2, Package } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";

interface InventoryItem {
  id: string;
  item_name: string;
  sku_code: string;
  stock_quantity: number;
  custom_attributes: Record<string, string | number>;
  created_at: string;
}

export function InventorySearch() {
  const [query, setQuery] = useState("");
  const [debouncedQuery] = useDebounce(query, 300);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  const searchInventory = useCallback(async (searchTerm: string) => {
    if (!searchTerm.trim()) {
      setItems([]);
      setHasSearched(false);
      return;
    }

    setIsLoading(true);
    try {
      const response = await authFetch(`${API_URL}/inventory/search?q=${encodeURIComponent(searchTerm)}`);
      const data = await response.json();
      setItems(data.items || []);
      setHasSearched(true);
    } catch {
      // Silently fail - user sees empty results
    } finally {
      setIsLoading(false);
    }
  }, [API_URL, authFetch]);

  useEffect(() => {
    searchInventory(debouncedQuery);
  }, [debouncedQuery, searchInventory]);

  return (
    <div className="w-full space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name, SKU, or attributes..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 pl-10 pr-10"
        />
        {isLoading && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>

      <AnimatePresence mode="wait">
        {isLoading ? (
          <motion.div
            key="skeleton"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-3"
          >
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4 rounded-md border p-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
                <Skeleton className="h-8 w-20" />
              </div>
            ))}
          </motion.div>
        ) : hasSearched ? (
          <motion.div
            key="results"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-2"
          >
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-md border border-dashed p-12 text-center">
                <div className="mb-4 rounded-full bg-muted p-4">
                  <Search className="h-8 w-8 text-muted-foreground" />
                </div>
                <p className="text-lg font-medium">No products found</p>
                <p className="text-sm text-muted-foreground">
                  Try adjusting your search terms
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((item, index) => {
                  const getStockBadge = (quantity: number) => {
                    if (quantity === 0) {
                      return (
                        <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                          Out of Stock
                        </span>
                      );
                    }
                    if (quantity <= 5) {
                      return (
                        <span className="inline-flex items-center rounded-full bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-700">
                          Low Stock
                        </span>
                      );
                    }
                    return null;
                  };

                  return (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className={`flex items-center gap-4 rounded-md border p-4 transition-colors ${
                        item.stock_quantity === 0
                          ? "border-red-200 bg-red-50/50"
                          : item.stock_quantity <= 5
                          ? "border-yellow-200 bg-yellow-50/30"
                          : "hover:bg-muted/50"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-full ${
                          item.stock_quantity === 0
                            ? "bg-red-100 text-red-600"
                            : item.stock_quantity <= 5
                            ? "bg-yellow-100 text-yellow-600"
                            : "bg-primary/10 text-primary"
                        }`}
                      >
                        <Package className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium truncate">{item.item_name}</p>
                          {getStockBadge(item.stock_quantity)}
                        </div>
                        <p className="text-sm text-muted-foreground">{item.sku_code}</p>
                        {Object.keys(item.custom_attributes).length > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground truncate">
                            {Object.entries(item.custom_attributes)
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(" • ")}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <p
                          className={`text-sm font-medium ${
                            item.stock_quantity === 0
                              ? "text-red-600"
                              : item.stock_quantity <= 5
                              ? "text-yellow-600"
                              : ""
                          }`}
                        >
                          {item.stock_quantity} in stock
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
