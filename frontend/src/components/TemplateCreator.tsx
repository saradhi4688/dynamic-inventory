import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, Save, Layers } from "lucide-react";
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

interface Field {
  id: string;
  name: string;
  type: string;
}

const FIELD_TYPES = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "select", label: "Select" },
];

export function TemplateCreator() {
  const [categoryName, setCategoryName] = useState("");
  const [fields, setFields] = useState<Field[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");
  const { authFetch } = useAuth();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

  const addField = () => {
    const newField: Field = {
      id: crypto.randomUUID(),
      name: "",
      type: "text",
    };
    setFields([...fields, newField]);
  };

  const removeField = (id: string) => {
    setFields(fields.filter((f) => f.id !== id));
  };

  const updateField = (id: string, updates: Partial<Field>) => {
    setFields(fields.map((f) => (f.id === id ? { ...f, ...updates } : f)));
  };

  const handleSave = async () => {
    if (!categoryName.trim() || fields.length === 0) return;

    setIsSaving(true);
    setSaveStatus("idle");

    try {
      const fieldsSchema = fields.map((f) => ({
        name: f.name,
        type: f.type,
      }));

      const response = await authFetch(`${API_URL}/templates`, {
        method: "POST",
        body: JSON.stringify({
          category_name: categoryName,
          fields_schema: fieldsSchema,
        }),
      });

      if (response.ok) {
        setSaveStatus("success");
        setCategoryName("");
        setFields([]);
      } else {
        setSaveStatus("error");
      }
    } catch (error) {
      setSaveStatus("error");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader className="space-y-1">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-xl font-semibold">New Category Template</CardTitle>
        </div>
        <CardDescription>
          Define a product category and its custom fields
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="category-name">Category Name</Label>
          <Input
            id="category-name"
            placeholder="e.g., Electronics, Clothing, Furniture"
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            className="h-10"
          />
        </div>

        <Separator />

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label>Fields</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addField}
              className="h-8 gap-1"
            >
              <Plus className="h-4 w-4" />
              Add Field
            </Button>
          </div>

          <div className="space-y-2">
            <AnimatePresence mode="popLayout">
              {fields.map((field, index) => (
                <motion.div
                  key={field.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{
                    duration: 0.2,
                    delay: index * 0.05,
                  }}
                  className="flex items-center gap-3"
                >
                  <div className="flex-1">
                    <Input
                      placeholder="Field name (e.g., Color, Size)"
                      value={field.name}
                      onChange={(e) =>
                        updateField(field.id, { name: e.target.value })
                      }
                      className="h-10"
                    />
                  </div>
                  <div className="w-32">
                    <Select
                      value={field.type}
                      onValueChange={(value) =>
                        updateField(field.id, { type: value })
                      }
                    >
                      <SelectTrigger className="h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {FIELD_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeField(field.id)}
                    className="h-10 w-10 shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </motion.div>
              ))}
            </AnimatePresence>

            {fields.length === 0 && (
              <div className="rounded-md border border-dashed p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  No fields added yet. Click "Add Field" to start defining your template.
                </p>
              </div>
            )}
          </div>
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <div>
            {saveStatus === "success" && (
              <p className="text-sm text-green-600">Template saved successfully!</p>
            )}
            {saveStatus === "error" && (
              <p className="text-sm text-red-600">Failed to save template. Try again.</p>
            )}
          </div>
          <Button
            onClick={handleSave}
            disabled={!categoryName.trim() || fields.length === 0 || isSaving}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {isSaving ? "Saving..." : "Save Template"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
