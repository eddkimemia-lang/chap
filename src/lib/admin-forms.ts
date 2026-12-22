import type { SchemaField } from "@/components/ui/SchemaForm";

export type ProductFormValues = {
  id?: string;
  name?: string;
  slug?: string | null;
  sku?: string | null;
  categoryId?: string;
  brandName?: string | null;
  description?: string;
  highlights?: unknown;
  specs?: unknown;
  condition?: string;
  warrantyMonths?: number;
  warrantyInfo?: string | null;
  status?: string;
  featured?: boolean;
  source?: string;
  supplierId?: string | null;
  shippingClass?: string;
  weightGrams?: number;
  deliveryEstimateText?: string | null;
  priceCents?: number;
  compareAtCents?: number | null;
  costCents?: number | null;
  resellerCommissionPct?: number | null;
  minMarginPct?: number | null;
  stock?: number;
  lowStockAt?: number;
  seoTitle?: string | null;
  seoDescription?: string | null;
  keywords?: string | null;
  images?: { url: string }[];
};

export type CategoryOption = { id: string; name: string; minMarginPct?: number };
export type SupplierOption = { id: string; businessName: string };

const kes = (cents?: number | null): string | undefined => (cents === null || cents === undefined ? undefined : String(cents / 100));

function highlightLines(v: unknown): string {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").join("\n") : "";
}

function specLines(v: unknown): string {
  if (!Array.isArray(v)) return "";
  return v
    .filter((x): x is { label: string; value: string } => !!x && typeof x === "object" && "label" in x && "value" in x)
    .map((x) => `${x.label}: ${x.value}`)
    .join("\n");
}

/** Field schema for the admin product create/edit form (matches saveProductAction). */
export function productFormFields({
  categories,
  suppliers,
  product,
  editing = false,
}: {
  categories: CategoryOption[];
  suppliers: SupplierOption[];
  product?: ProductFormValues;
  editing?: boolean;
}): SchemaField[] {
  const p = product ?? {};
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));
  if (editing && p.categoryId && !categories.some((c) => c.id === p.categoryId)) {
    categoryOptions.unshift({ value: p.categoryId, label: "Current category" });
  }
  const supplierOptions = [{ value: "", label: "— None / CHAP-owned stock —" }, ...suppliers.filter((s) => s.id !== p.supplierId || true).map((s) => ({ value: s.id, label: s.businessName }))];

  const fields: SchemaField[] = [];
  if (editing && p.id) fields.push({ name: "id", type: "hidden", defaultValue: p.id });

  fields.push(
    { name: "name", label: "Product name", type: "text", required: true, defaultValue: p.name, placeholder: "e.g. HP Pavilion 15 Core i5 12th Gen 16GB/512GB", full: true },
    {
      name: "categoryId",
      label: "Category",
      type: "select",
      required: true,
      defaultValue: p.categoryId ?? "",
      options: [{ value: "", label: "Choose a category…" }, ...categoryOptions],
    },
    {
      name: "brandName",
      label: "Brand",
      type: "text",
      defaultValue: p.brandName ?? "",
      placeholder: "e.g. HP, Samsung, Nike",
      hint: "Created automatically if it doesn't exist yet",
    },
    { name: "slug", label: "URL slug", type: "text", defaultValue: p.slug ?? "", placeholder: "auto-generated from the name", hint: editing ? "Changing the slug changes the public product URL" : "Leave blank to generate from the name" },
    { name: "sku", label: "SKU", type: "text", defaultValue: p.sku ?? "", placeholder: "auto-generated (CHAP-XXXXXX)", hint: editing ? "Warehouse / stock code" : "Leave blank to auto-generate" },
    {
      name: "condition",
      label: "Condition",
      type: "select",
      defaultValue: p.condition ?? "NEW",
      options: [
        { value: "NEW", label: "New" },
        { value: "REFURBISHED", label: "Refurbished" },
        { value: "USED", label: "Used" },
      ],
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      defaultValue: p.status ?? "DRAFT",
      options: [
        { value: "DRAFT", label: "Draft (hidden)" },
        { value: "PENDING_REVIEW", label: "Pending review" },
        { value: "ACTIVE", label: "Active (live on store)" },
        { value: "DISABLED", label: "Disabled" },
      ],
    },
    {
      name: "imageUrls",
      label: "Product gallery images",
      type: "images",
      full: true,
      maxImages: 8,
      defaultValue: (p.images ?? []).map((i) => i.url).join("\n"),
      hint: "Upload images or paste URLs. The first image is the main product photo shown on cards and at the top of the product gallery — use the arrows or “Make main” to reorder.",
    },
    { name: "priceKes", label: "Selling price (KES)", type: "number", required: true, step: "0.01", min: 1, defaultValue: kes(p.priceCents), placeholder: "12999" },
    { name: "compareAtKes", label: "Compare-at / was price (KES)", type: "number", step: "0.01", min: 0, defaultValue: kes(p.compareAtCents), hint: "Shows as a strike-through discount if higher than the selling price" },
    { name: "costKes", label: "Cost price (KES)", type: "number", step: "0.01", min: 0, defaultValue: kes(p.costCents), hint: "What CHAP pays (purchase or supplier wholesale). Used for margin and minimum-price checks." },
    { name: "resellerCommissionPct", label: "Reseller commission % override", type: "number", step: "0.1", min: 0, max: 50, defaultValue: p.resellerCommissionPct ?? "", hint: "Blank = store default commission rate" },
    { name: "minMarginPct", label: "Minimum margin % override", type: "number", step: "0.1", min: 0, max: 80, defaultValue: p.minMarginPct ?? "", hint: "Blank = category minimum margin" },
    { name: "stock", label: "Stock quantity", type: "number", required: true, min: 0, step: 1, defaultValue: p.stock ?? 0 },
    { name: "lowStockAt", label: "Low-stock alert threshold", type: "number", min: 0, step: 1, defaultValue: p.lowStockAt ?? 3 },
    {
      name: "shippingClass",
      label: "Shipping class",
      type: "select",
      defaultValue: p.shippingClass ?? "STANDARD",
      options: [
        { value: "STANDARD", label: "Standard parcel" },
        { value: "HEAVY", label: "Heavy / bulky" },
        { value: "FRAGILE", label: "Fragile" },
      ],
    },
    { name: "weightGrams", label: "Weight (grams)", type: "number", min: 0, step: 1, defaultValue: p.weightGrams ?? 0, hint: "Used in delivery fee calculations (per-kg component)" },
    { name: "warrantyMonths", label: "Warranty (months)", type: "number", min: 0, step: 1, defaultValue: p.warrantyMonths ?? 0, hint: "0 = no warranty" },
    {
      name: "source",
      label: "Product source",
      type: "select",
      defaultValue: p.source ?? "OWNED",
      options: [
        { value: "OWNED", label: "CHAP-owned stock" },
        { value: "SUPPLIER", label: "Supplier dropshipping" },
      ],
    },
    { name: "supplierId", label: "Supplier (for dropshipping)", type: "select", defaultValue: p.supplierId ?? "", options: supplierOptions, hint: "Required when a supplier fulfils this product." },
    { name: "warrantyInfo", label: "Warranty details", type: "text", defaultValue: p.warrantyInfo ?? "", placeholder: "e.g. 12-month manufacturer warranty" },
    { name: "deliveryEstimateText", label: "Delivery estimate text", type: "text", defaultValue: p.deliveryEstimateText ?? "", placeholder: "e.g. 1–3 business days in Nairobi" },
    { name: "featured", label: "Featured product", type: "checkbox", defaultValue: p.featured ?? false, hint: "Show in featured / homepage sections" },
    {
      name: "description",
      label: "Description",
      type: "textarea",
      required: true,
      defaultValue: p.description ?? "",
      rows: 5,
      hint: "At least 20 characters. Be accurate and specific — this is what customers read before buying.",
    },
    { name: "highlights", label: "Highlights", type: "textarea", defaultValue: highlightLines(p.highlights), rows: 4, hint: "One highlight per line, e.g. “Intel Core i5 12th Gen · 16GB RAM · 512GB SSD”" },
    { name: "specs", label: "Technical specifications", type: "textarea", defaultValue: specLines(p.specs), rows: 5, hint: "One per line as Label: Value, e.g. “RAM: 16GB DDR4”" },
    { name: "seoTitle", label: "SEO title", type: "text", defaultValue: p.seoTitle ?? "", placeholder: "Optional — defaults to the product name" },
    { name: "seoDescription", label: "SEO description", type: "textarea", defaultValue: p.seoDescription ?? "", rows: 2, placeholder: "Optional — shown in Google search results" },
    { name: "keywords", label: "SEO keywords", type: "text", defaultValue: p.keywords ?? "", placeholder: "Comma-separated, e.g. buy laptop kenya, hp pavilion" },
    {
      name: "approveBelowFloor",
      label: "Approve pricing below the profitability floor (Super Admin only)",
      type: "checkbox",
      defaultValue: false,
      hint: "Leave unticked unless you explicitly authorise selling below the recommended minimum. The override is recorded in the audit log.",
    },
  );
  return fields;
}
