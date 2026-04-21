import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Papa from "papaparse";
import { Upload, FileSpreadsheet, AlertCircle, Check, X, Loader2, ArrowRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/contexts/AuthContext";

interface Template {
  id: string;
  category_name: string;
  fields_schema: { name: string; type: string }[];
}

interface Location {
  id: string;
  name: string;
}

interface FieldMapping {
  templateField: string;
  csvColumn: string;
}

interface CsvRow {
  [key: string]: string;
}

interface ValidationError {
  row: number;
  field: string;
  message: string;
}

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export function BulkUpload({ onUploadComplete }: { onUploadComplete?: () => void }) {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [selectedLocation, setSelectedLocation] = useState<string>("");
  const [csvData, setCsvData] = useState<CsvRow[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [fieldMappings, setFieldMappings] = useState<FieldMapping[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showMappingDialog, setShowMappingDialog] = useState(false);
  const { toast } = useToast();
  const { authFetch } = useAuth();

  // Required fields for inventory items
  const requiredFields = [
    { name: "item_name", label: "Product Name" },
    { name: "sku_code", label: "SKU Code" },
    { name: "stock_quantity", label: "Stock Quantity" },
  ];

  // Fetch templates and locations
  useEffect(() => {
    fetchTemplates();
    fetchLocations();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await authFetch(`${API_URL}/templates`);
      const data = await response.json();
      setTemplates(data.templates || []);
    } catch {
      toast({
        title: "Error",
        description: "Failed to fetch templates",
        variant: "destructive",
      });
    }
  };

  const fetchLocations = async () => {
    try {
      const response = await authFetch(`${API_URL}/locations`);
      const data = await response.json();
      setLocations(data.locations || []);
    } catch {
      toast({
        title: "Error",
        description: "Failed to fetch locations",
        variant: "destructive",
      });
    }
  };

  // Handle file drop/upload
  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".csv")) {
      toast({
        title: "Invalid File",
        description: "Please upload a CSV file",
        variant: "destructive",
      });
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.data && results.data.length > 0) {
          setCsvData(results.data as CsvRow[]);
          setCsvHeaders(results.meta.fields || []);
          setShowMappingDialog(true);
          setUploadProgress(0);

          // Initialize field mappings
          const initialMappings: FieldMapping[] = [];
          const allFields = [...requiredFields];

          if (selectedTemplate) {
            const template = templates.find((t) => t.id === selectedTemplate);
            if (template) {
              template.fields_schema.forEach((field) => {
                allFields.push({ name: field.name, label: field.name });
              });
            }
          }

          // Auto-map fields with matching names
          allFields.forEach((field) => {
            const matchingHeader = results.meta.fields?.find(
              (h) => h.toLowerCase().replace(/[_\s]/g, "") === field.name.toLowerCase().replace(/[_\s]/g, "")
            );
            if (matchingHeader) {
              initialMappings.push({ templateField: field.name, csvColumn: matchingHeader });
            }
          });

          setFieldMappings(initialMappings);

          toast({
            title: "CSV Parsed",
            description: `${results.data.length} rows loaded successfully`,
            variant: "success",
          });
        }
      },
      error: () => {
        toast({
          title: "Parse Error",
          description: "Failed to parse CSV file",
          variant: "destructive",
        });
      },
    });
  }, [selectedTemplate, templates, toast]);

  // Update field mapping
  const updateFieldMapping = (templateField: string, csvColumn: string) => {
    setFieldMappings((prev) => {
      const filtered = prev.filter((m) => m.templateField !== templateField);
      if (csvColumn && csvColumn !== "__unmapped__") {
        filtered.push({ templateField, csvColumn });
      }
      return filtered;
    });
  };

  // Validate data before upload
  const validateData = (): ValidationError[] => {
    const errors: ValidationError[] = [];

    // Check required field mappings
    requiredFields.forEach((field) => {
      const mapping = fieldMappings.find((m) => m.templateField === field.name);
      if (!mapping) {
        errors.push({
          row: 0,
          field: field.name,
          message: `Required field "${field.label}" is not mapped`,
        });
      }
    });

    // Validate each row
    csvData.forEach((row, index) => {
      const rowNum = index + 1;

      requiredFields.forEach((field) => {
        const mapping = fieldMappings.find((m) => m.templateField === field.name);
        if (mapping) {
          const value = row[mapping.csvColumn]?.trim();
          if (!value) {
            errors.push({
              row: rowNum,
              field: field.name,
              message: `${field.label} is required`,
            });
          }
        }
      });
    });

    return errors;
  };

  // Run validation when mappings change
  useEffect(() => {
    if (csvData.length > 0) {
      const errors = validateData();
      setValidationErrors(errors);
    }
  }, [fieldMappings, csvData]);

  // Transform CSV data to inventory items
  const transformData = () => {
    return csvData.map((row) => {
      const item: Record<string, any> = {
        custom_attributes: {},
      };

      fieldMappings.forEach((mapping) => {
        const value = row[mapping.csvColumn];

        if (mapping.templateField === "item_name") {
          item.item_name = value;
        } else if (mapping.templateField === "sku_code") {
          item.sku_code = value;
        } else if (mapping.templateField === "stock_quantity") {
          item.stock_quantity = parseInt(value) || 0;
        } else {
          // Custom attribute
          item.custom_attributes[mapping.templateField] = value;
        }
      });

      if (selectedLocation) {
        item.location_id = selectedLocation;
      }

      return item;
    });
  };

  // Handle upload
  const handleUpload = async () => {
    const errors = validateData();
    if (errors.length > 0) {
      toast({
        title: "Validation Failed",
        description: `${errors.length} errors found. Please fix before uploading.`,
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    setUploadProgress(25);

    try {
      const items = transformData();
      setUploadProgress(50);

      const response = await authFetch(`${API_URL}/inventory/bulk`, {
        method: "POST",
        body: JSON.stringify({
          items,
          template_id: selectedTemplate || null,
          default_location_id: selectedLocation || null,
        }),
      });

      setUploadProgress(75);

      const result = await response.json();

      if (response.ok && result.success) {
        setUploadProgress(100);
        toast({
          title: "Upload Complete",
          description: `Successfully imported ${result.count} items`,
          variant: "success",
        });
        setShowMappingDialog(false);
        setCsvData([]);
        setCsvHeaders([]);
        setFieldMappings([]);
        onUploadComplete?.();
      } else {
        toast({
          title: "Upload Failed",
          description: result.message || result.error || "Unknown error",
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Upload Error",
        description: "Failed to upload items. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // Get available fields for mapping
  const getAvailableFields = () => {
    const fields = [...requiredFields];
    if (selectedTemplate) {
      const template = templates.find((t) => t.id === selectedTemplate);
      if (template) {
        template.fields_schema.forEach((field) => {
          fields.push({ name: field.name, label: field.name });
        });
      }
    }
    return fields;
  };

  // Get CSV columns that are already mapped
  const getMappedCsvColumns = () => {
    return fieldMappings.map((m) => m.csvColumn);
  };

  // Download sample CSV
  const downloadSampleCsv = () => {
    const fields = getAvailableFields();
    const headers = fields.map((f) => f.name).join(",");
    const sampleData = fields.map((f) => {
      if (f.name === "item_name") return "Sample Product";
      if (f.name === "sku_code") return "SKU001";
      if (f.name === "stock_quantity") return "100";
      return "value";
    }).join(",");

    const csvContent = `${headers}\n${sampleData}`;
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sample_inventory_import.csv";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const hasValidationErrors = validationErrors.length > 0;
  const hasRequiredMappings = requiredFields.every((field) =>
    fieldMappings.some((m) => m.templateField === field.name)
  );

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            Bulk Import
          </CardTitle>
          <CardDescription>
            Import multiple products at once using a CSV file
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Product Template (Optional)</Label>
              <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                <SelectTrigger>
                  <SelectValue placeholder="Select template..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No Template</SelectItem>
                  {templates.map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      {template.category_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Default Location (Optional)</Label>
              <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                <SelectTrigger>
                  <SelectValue placeholder="Select location..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No Default Location</SelectItem>
                  {locations.map((location) => (
                    <SelectItem key={location.id} value={location.id}>
                      {location.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="border-2 border-dashed rounded-lg p-6 text-center space-y-4 hover:bg-muted/50 transition-colors">
            <div className="flex flex-col items-center gap-2">
              <Upload className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm font-medium">Upload CSV File</p>
              <p className="text-xs text-muted-foreground">
                Drag and drop or click to select
              </p>
            </div>
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="hidden"
              id="csv-upload"
            />
            <Button
              variant="outline"
              onClick={() => document.getElementById("csv-upload")?.click()}
            >
              Select CSV File
            </Button>
            <Button variant="ghost" size="sm" onClick={downloadSampleCsv}>
              <Download className="h-4 w-4 mr-1" />
              Download Sample
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={showMappingDialog} onOpenChange={setShowMappingDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Map CSV Fields</DialogTitle>
            <DialogDescription>
              Match your CSV columns to the product fields. {csvData.length} rows loaded.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6">
            {hasValidationErrors && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 border border-red-200 rounded-lg p-4"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 text-red-500 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-medium text-red-800">
                      {validationErrors.length} validation errors found
                    </p>
                    <p className="text-sm text-red-600 mt-1">
                      Fix the mapping or CSV data before uploading
                    </p>
                  </div>
                </div>
              </motion.div>
            )}

            <div className="grid gap-4">
              <h3 className="font-medium text-sm">Required Fields</h3>
              {requiredFields.map((field) => {
                const currentMapping = fieldMappings.find(
                  (m) => m.templateField === field.name
                );
                const isMissing = !currentMapping;

                return (
                  <div
                    key={field.name}
                    className={`flex items-center gap-4 p-3 rounded-lg border ${
                      isMissing ? "border-red-300 bg-red-50" : "border-green-200 bg-green-50"
                    }`}
                  >
                    <div className="flex-1">
                      <Label className={isMissing ? "text-red-700" : "text-green-700"}>
                        {field.label}
                        <span className="text-red-500 ml-1">*</span>
                      </Label>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    <Select
                      value={currentMapping?.csvColumn || "__unmapped__"}
                      onValueChange={(value) =>
                        updateFieldMapping(field.name, value)
                      }
                    >
                      <SelectTrigger className="w-[200px]">
                        <SelectValue placeholder="Select CSV column..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__unmapped__">-- Not Mapped --</SelectItem>
                        {csvHeaders.map((header) => (
                          <SelectItem key={header} value={header}>
                            {header}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {isMissing ? (
                      <X className="h-5 w-5 text-red-500" />
                    ) : (
                      <Check className="h-5 w-5 text-green-500" />
                    )}
                  </div>
                );
              })}

              {selectedTemplate && (
                <>
                  <h3 className="font-medium text-sm mt-4">
                    Template Fields (Optional)
                  </h3>
                  {(() => {
                    const template = templates.find((t) => t.id === selectedTemplate);
                    if (!template) return null;

                    return template.fields_schema.map((field) => {
                      const currentMapping = fieldMappings.find(
                        (m) => m.templateField === field.name
                      );

                      return (
                        <div
                          key={field.name}
                          className="flex items-center gap-4 p-3 rounded-lg border"
                        >
                          <div className="flex-1">
                            <Label>{field.name}</Label>
                            <Badge variant="outline" className="ml-2 text-xs">
                              {field.type}
                            </Badge>
                          </div>
                          <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          <Select
                            value={currentMapping?.csvColumn || "__unmapped__"}
                            onValueChange={(value) =>
                              updateFieldMapping(field.name, value)
                            }
                          >
                            <SelectTrigger className="w-[200px]">
                              <SelectValue placeholder="Select CSV column..." />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="__unmapped__">-- Not Mapped --</SelectItem>
                              {csvHeaders.map((header) => (
                                <SelectItem key={header} value={header}>
                                  {header}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      );
                    });
                  })()}
                </>
              )}
            </div>

            {/* Preview Section */}
            <div className="space-y-2">
              <h3 className="font-medium text-sm">Data Preview</h3>
              <div className="border rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted sticky top-0">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium">Row</th>
                      {requiredFields.map((field) => {
                        const mapping = fieldMappings.find(
                          (m) => m.templateField === field.name
                        );
                        return mapping ? (
                          <th key={field.name} className="px-3 py-2 text-left text-xs font-medium">
                            {field.label}
                          </th>
                        ) : null;
                      })}
                      <th className="px-3 py-2 text-left text-xs font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {csvData.slice(0, 5).map((row, index) => {
                      const rowErrors = validationErrors.filter((e) => e.row === index + 1);
                      const hasErrors = rowErrors.length > 0;

                      return (
                        <tr
                          key={index}
                          className={`border-t ${hasErrors ? "bg-red-50" : ""}`}
                        >
                          <td className="px-3 py-2 text-xs">{index + 1}</td>
                          {requiredFields.map((field) => {
                            const mapping = fieldMappings.find(
                              (m) => m.templateField === field.name
                            );
                            if (!mapping) return null;
                            const value = row[mapping.csvColumn];
                            const fieldError = rowErrors.find((e) => e.field === field.name);

                            return (
                              <td
                                key={field.name}
                                className={`px-3 py-2 text-xs ${
                                  fieldError ? "text-red-600 font-medium" : ""
                                }`}
                              >
                                {value || "—"}
                              </td>
                            );
                          })}
                          <td className="px-3 py-2">
                            {hasErrors ? (
                              <Badge variant="destructive" className="text-xs">
                                {rowErrors.length} errors
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-xs text-green-600 border-green-300">
                                Valid
                              </Badge>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {csvData.length > 5 && (
                <p className="text-xs text-muted-foreground text-center">
                  Showing first 5 of {csvData.length} rows
                </p>
              )}
            </div>

            {isUploading && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Uploading...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <Progress value={uploadProgress} className="h-2" />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowMappingDialog(false)}
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button
                onClick={handleUpload}
                disabled={isUploading || !hasRequiredMappings || hasValidationErrors}
                className="gap-2"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Upload {csvData.length} Items
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
