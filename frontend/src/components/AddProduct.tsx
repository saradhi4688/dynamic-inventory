import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Package, Save, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/contexts/AuthContext";

interface Template {
  id: string;
  category_name: string;
  fields_schema: { name: string; type: string }[];
}

interface Location {
  id: string;
  name: string;
  is_active?: boolean;
}

interface FormData {
  item_name: string;
  sku_code: string;
  stock_quantity: number;
  low_stock_threshold: number;
  location_id: string;
  category_id: string;
  custom_attributes: Record<string, string | number>;
}

export function AddProduct({ onProductAdded }: { onProductAdded?: () => void }) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [formData, setFormData] = useState<FormData>({
    item_name: "",
    sku_code: "",
    stock_quantity: 0,
    low_stock_threshold: 10,
    location_id: "",
    category_id: "",
    custom_attributes: {},
  });
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  useEffect(() => {
    fetchTemplates();
    fetchLocations();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await authFetch(`${API_URL}/templates`);
      const data = await response.json();
      setTemplates(data.templates || []);
    } catch (error) {
      console.error("Failed to fetch templates:", error);
    }
  };

  const fetchLocations = async () => {
    try {
      const response = await authFetch(`${API_URL}/locations`);
      const data = await response.json();
      setLocations(data.locations?.filter((l: Location) => l.is_active !== false) || []);
    } catch (error) {
      console.error("Failed to fetch locations:", error);
    }
  };

  const handleCategoryChange = (templateId: string) => {
    const template = templates.find((t) => t.id === templateId) || null;
    setSelectedTemplate(template);
    setFormData((prev) => ({
      ...prev,
      category_id: templateId,
      custom_attributes: {},
    }));
  };

  const updateCustomAttribute = (fieldName: string, value: string | number) => {
    setFormData((prev) => ({
      ...prev,
      custom_attributes: {
        ...prev.custom_attributes,
        [fieldName]: value,
      },
    }));
  };

  const handleSubmit = async () => {
    if (!formData.item_name || !formData.sku_code || !selectedTemplate) return;

    setIsSaving(true);
    setSaveStatus("idle");

    try {
      const response = await authFetch(`${API_URL}/inventory`, {
        method: "POST",
        body: JSON.stringify({
          item_name: formData.item_name,
          sku_code: formData.sku_code,
          stock_quantity: formData.stock_quantity,
          low_stock_threshold: formData.low_stock_threshold,
          location_id: formData.location_id || undefined,
          custom_attributes: formData.custom_attributes,
        }),
      });

      if (response.ok) {
        setSaveStatus("success");
        setFormData({
          item_name: "",
          sku_code: "",
          stock_quantity: 0,
          low_stock_threshold: 10,
          location_id: "",
          category_id: "",
          custom_attributes: {},
        });
        setSelectedTemplate(null);
        onProductAdded?.();
      } else if (response.status === 409) {
        setSaveStatus("error");
        alert("SKU code already exists");
      } else {
        setSaveStatus("error");
      }
    } catch (error) {
      setSaveStatus("error");
    } finally {
      setIsSaving(false);
    }
  };

  const renderDynamicField = (field: { name: string; type: string }) => {
    const value = formData.custom_attributes[field.name] || "";

    switch (field.type) {
      case "number":
        return (
          <Input
            type="number"
            value={value}
            onChange={(e) => updateCustomAttribute(field.name, Number(e.target.value))}
            className="h-10"
            placeholder={`Enter ${field.name}`}
          />
        );
      case "select":
        return (
          <Select
            value={String(value)}
            onValueChange={(val) => updateCustomAttribute(field.name, val)}
          >
            <SelectTrigger className="h-10">
              <SelectValue placeholder={`Select ${field.name}`} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="option1">Option 1</SelectItem>
              <SelectItem value="option2">Option 2</SelectItem>
              <SelectItem value="option3">Option 3</SelectItem>
            </SelectContent>
          </Select>
        );
      case "text":
      default:
        return (
          <Input
            type="text"
            value={value}
            onChange={(e) => updateCustomAttribute(field.name, e.target.value)}
            className="h-10"
            placeholder={`Enter ${field.name}`}
          />
        );
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader className="space-y-1">
        <div className="flex items-center gap-2">
          <Package className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-xl font-semibold">Add Product</CardTitle>
        </div>
        <CardDescription>
          Add a new product to your inventory
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Category</Label>
          <Select value={formData.category_id} onValueChange={handleCategoryChange}>
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Select a category" />
            </SelectTrigger>
            <SelectContent>
              {templates.map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  {template.category_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="item-name">Product Name</Label>
            <Input
              id="item-name"
              value={formData.item_name}
              onChange={(e) => setFormData({ ...formData, item_name: e.target.value })}
              className="h-10"
              placeholder="e.g., iPhone 15 Pro"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="sku-code">SKU Code</Label>
            <Input
              id="sku-code"
              value={formData.sku_code}
              onChange={(e) => setFormData({ ...formData, sku_code: e.target.value })}
              className="h-10"
              placeholder="e.g., IPH-15-PRO-001"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="stock-quantity">Stock Quantity</Label>
            <Input
              id="stock-quantity"
              type="number"
              min={0}
              value={formData.stock_quantity}
              onChange={(e) => setFormData({ ...formData, stock_quantity: Number(e.target.value) })}
              className="h-10"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="low-stock-threshold">Low Stock Alert At</Label>
            <Input
              id="low-stock-threshold"
              type="number"
              min={0}
              value={formData.low_stock_threshold}
              onChange={(e) => setFormData({ ...formData, low_stock_threshold: Number(e.target.value) })}
              className="h-10"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            Location
          </Label>
          <Select
            value={formData.location_id}
            onValueChange={(value) => setFormData({ ...formData, location_id: value })}
          >
            <SelectTrigger className="h-10">
              <SelectValue placeholder="Select a location" />
            </SelectTrigger>
            <SelectContent>
              {locations.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <AnimatePresence>
          {selectedTemplate && selectedTemplate.fields_schema.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.3 }}
            >
              <Separator className="my-4" />
              <div className="space-y-4">
                <Label className="text-sm font-medium">
                  {selectedTemplate.category_name} Attributes
                </Label>
                <div className="grid gap-4">
                  {selectedTemplate.fields_schema.map((field, index) => (
                    <motion.div
                      key={field.name}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="space-y-2"
                    >
                      <Label className="text-sm text-muted-foreground">
                        {field.name}
                        <span className="ml-1 text-xs text-muted-foreground/60">
                          ({field.type})
                        </span>
                      </Label>
                      {renderDynamicField(field)}
                    </motion.div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <Separator />

        <div className="flex items-center justify-between">
          <div>
            {saveStatus === "success" && (
              <p className="text-sm text-green-600">Product added successfully!</p>
            )}
            {saveStatus === "error" && (
              <p className="text-sm text-red-600">Failed to add product. Try again.</p>
            )}
          </div>
          <Button
            onClick={handleSubmit}
            disabled={!formData.item_name || !formData.sku_code || isSaving}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {isSaving ? "Saving..." : "Add Product"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
