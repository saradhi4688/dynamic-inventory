import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import {
  History,
  ArrowUp,
  ArrowDown,
  Minus,
  ArrowRightLeft,
  Package,
  MapPin,
  FileText,
  User,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface Transaction {
  id: string;
  item_id: string;
  location_id: string | null;
  location_name: string | null;
  transaction_type: "in" | "out" | "adjustment" | "transfer_in" | "transfer_out";
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  reference: string | null;
  notes: string | null;
  performed_by: string;
  created_at: string;
}

interface TransactionHistoryProps {
  itemId: string;
}

export function TransactionHistory({ itemId }: TransactionHistoryProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { toast } = useToast();
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  const fetchTransactions = useCallback(async () => {
    try {
      setIsRefreshing(true);
      const response = await authFetch(`${API_URL}/inventory/${itemId}/transactions?limit=50`);
      if (!response.ok) throw new Error("Failed to fetch transactions");
      const data = await response.json();
      setTransactions(data.transactions || []);
    } catch {
      toast({ title: "Error", description: "Failed to load transaction history", variant: "destructive" });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [API_URL, itemId, toast, authFetch]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const getTransactionIcon = (type: string) => {
    switch (type) {
      case "in":
        return <ArrowUp className="h-4 w-4 text-green-600" />;
      case "out":
        return <ArrowDown className="h-4 w-4 text-red-600" />;
      case "adjustment":
        return <Minus className="h-4 w-4 text-blue-600" />;
      case "transfer_in":
      case "transfer_out":
        return <ArrowRightLeft className="h-4 w-4 text-purple-600" />;
      default:
        return <Package className="h-4 w-4" />;
    }
  };

  const getTransactionLabel = (type: string) => {
    const labels: Record<string, string> = {
      in: "Stock In",
      out: "Stock Out",
      adjustment: "Adjustment",
      transfer_in: "Transfer In",
      transfer_out: "Transfer Out",
    };
    return labels[type] || type;
  };

  const getTransactionColor = (type: string) => {
    switch (type) {
      case "in":
        return "bg-green-50 text-green-700 border-green-200";
      case "out":
        return "bg-red-50 text-red-700 border-red-200";
      case "adjustment":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "transfer_in":
      case "transfer_out":
        return "bg-purple-50 text-purple-700 border-purple-200";
      default:
        return "bg-gray-50 text-gray-700 border-gray-200";
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <History className="h-4 w-4" />
            Transaction History
            <Badge variant="secondary">{transactions.length}</Badge>
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={fetchTransactions}
            disabled={isRefreshing}
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {transactions.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <History className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>No transactions recorded for this item</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
            {transactions.map((txn, index) => (
              <motion.div
                key={txn.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`p-4 rounded-lg border ${getTransactionColor(txn.transaction_type)}`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">{getTransactionIcon(txn.transaction_type)}</div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-xs capitalize">
                        {getTransactionLabel(txn.transaction_type)}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {new Date(txn.created_at).toLocaleDateString()} {new Date(txn.created_at).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-sm">
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Qty:</span>
                        <span className="font-medium">{txn.quantity}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="text-muted-foreground">Stock:</span>
                        <span className="font-medium">
                          {txn.previous_quantity} → {txn.new_quantity}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                      {txn.location_name && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {txn.location_name}
                        </span>
                      )}
                      {txn.reference && (
                        <span className="flex items-center gap-1">
                          <FileText className="h-3 w-3" />
                          {txn.reference}
                        </span>
                      )}
                      {txn.performed_by && (
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {txn.performed_by}
                        </span>
                      )}
                    </div>

                    {txn.notes && (
                      <p className="text-sm text-muted-foreground italic">"{txn.notes}"</p>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
