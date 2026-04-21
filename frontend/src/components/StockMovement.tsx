import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { ArrowUp, ArrowDown, Minus, ArrowRightLeft, Package, FileText, User } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

interface StockMovementProps {
  itemId: string;
  itemName: string;
  currentStock: number;
  onSuccess?: () => void;
}

const transactionTypes = [
  { value: "in", label: "Stock In (Received)", icon: ArrowUp, color: "text-green-600" },
  { value: "out", label: "Stock Out (Shipped)", icon: ArrowDown, color: "text-red-600" },
  { value: "adjustment", label: "Adjustment (Set Value)", icon: Minus, color: "text-blue-600" },
  { value: "transfer_in", label: "Transfer In", icon: ArrowRightLeft, color: "text-purple-600" },
  { value: "transfer_out", label: "Transfer Out", icon: ArrowRightLeft, color: "text-orange-600" },
];

export function StockMovement({ itemId, itemName, currentStock, onSuccess }: StockMovementProps) {
  const [transactionType, setTransactionType] = useState<string>("");
  const [quantity, setQuantity] = useState<string>("");
  const [reference, setReference] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [performedBy, setPerformedBy] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  const handleSubmit = async () => {
    if (!transactionType || !quantity) {
      toast({
        title: "Error",
        description: "Please select transaction type and enter quantity",
        variant: "destructive",
      });
      return;
    }

    const qty = parseInt(quantity);
    if (isNaN(qty) || qty <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid positive quantity",
        variant: "destructive",
      });
      return;
    }

    // Check for sufficient stock
    if ((transactionType === "out" || transactionType === "transfer_out") && qty > currentStock) {
      toast({
        title: "Error",
        description: `Insufficient stock. Current stock: ${currentStock}`,
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await authFetch(`${API_URL}/inventory/${itemId}/stock-movement`, {
        method: "POST",
        body: JSON.stringify({
          transaction_type: transactionType,
          quantity: qty,
          reference: reference || undefined,
          notes: notes || undefined,
          performed_by: performedBy || undefined,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to record stock movement");
      }

      const data = await response.json();

      toast({
        title: "Success",
        description: `Stock updated from ${data.transaction.previous_quantity} to ${data.transaction.new_quantity}`,
      });

      // Reset form
      setTransactionType("");
      setQuantity("");
      setReference("");
      setNotes("");
      setPerformedBy("");

      onSuccess?.();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to record stock movement",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedType = transactionTypes.find((t) => t.value === transactionType);
  const Icon = selectedType?.icon || Package;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Package className="h-4 w-4" />
          Record Stock Movement
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm text-muted-foreground">
          Item: <span className="font-medium text-foreground">{itemName}</span>
          <br />
          Current Stock: <span className="font-medium text-foreground">{currentStock}</span>
        </div>

        <div className="space-y-2">
          <Label>Transaction Type</Label>
          <Select value={transactionType} onValueChange={setTransactionType}>
            <SelectTrigger>
              <SelectValue placeholder="Select transaction type" />
            </SelectTrigger>
            <SelectContent>
              {transactionTypes.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  <div className="flex items-center gap-2">
                    <type.icon className={`h-4 w-4 ${type.color}`} />
                    {type.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <motion.div
          initial={false}
          animate={{ opacity: transactionType ? 1 : 0.5 }}
        >
          <div className="space-y-2">
            <Label>
              {transactionType === "adjustment" ? "New Stock Level" : "Quantity"}
            </Label>
            <Input
              type="number"
              min="1"
              placeholder={transactionType === "adjustment" ? "Enter new stock level" : "Enter quantity"}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              disabled={!transactionType}
            />
            {transactionType === "adjustment" && (
              <p className="text-xs text-muted-foreground">
                This will set the absolute stock value (not add/subtract)
              </p>
            )}
          </div>
        </motion.div>

        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <FileText className="h-3 w-3" />
            Reference (Optional)
          </Label>
          <Input
            placeholder="e.g., PO-12345, Invoice #5678"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label>Notes (Optional)</Label>
          <Input
            placeholder="Additional details about this movement"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <User className="h-3 w-3" />
            Performed By
          </Label>
          <Input
            placeholder="Your name or ID"
            value={performedBy}
            onChange={(e) => setPerformedBy(e.target.value)}
          />
        </div>

        <Button
          onClick={handleSubmit}
          disabled={isSubmitting || !transactionType || !quantity}
          className="w-full gap-2"
        >
          {selectedType && <Icon className="h-4 w-4" />}
          {isSubmitting ? "Processing..." : "Record Movement"}
        </Button>
      </CardContent>
    </Card>
  );
}
