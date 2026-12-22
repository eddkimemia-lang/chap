import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { submitSupplierProductAction } from "@/app/actions/supplier";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { SchemaForm, type SchemaField } from "@/components/ui/SchemaForm";

export const metadata = { title: "Submit a Product" };

export default async function SupplierNewProductPage() {
  const user = await requireRole(["SUPPLIER"], "/supplier/products/new");
  const supplier = await db.supplier.findUnique({ where: { userId: user.id }, select: { id: true, status: true } });
  if (!supplier) redirect("/suppliers/register");

  const categories = await db.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, parent: { select: { name: true } } },
  });

  if (supplier.status !== "APPROVED") {
    return (
      <div className="space-y-5">
        <PageHeader title="Submit a product" description="Add a new product to the CHAP marketplace." />
        <Notice tone="warning" title="Your supplier account is pending approval">
          Product submissions unlock once CHAP approves <strong>{user.name}</strong>&apos;s business. You&apos;ll receive an email when your account is
          approved.{" "}
          <Link href="/supplier" className="font-bold underline">
            Back to dashboard
          </Link>
        </Notice>
      </div>
    );
  }

  const fields: SchemaField[] = [
    { name: "name", label: "Product name", type: "text", required: true, full: true, placeholder: "e.g. Oraimo 20,000mAh Power Bank" },
    {
      name: "categoryId",
      label: "Category",
      type: "select",
      required: true,
      options: [{ value: "", label: "Choose a category…" }, ...categories.map((c) => ({ value: c.id, label: `${c.parent ? `${c.parent.name} › ` : ""}${c.name}` }))],
    },
    { name: "brandName", label: "Brand", type: "text", placeholder: "e.g. Oraimo" },
    { name: "condition", label: "Condition", type: "select", defaultValue: "NEW", options: [
      { value: "NEW", label: "New" },
      { value: "REFURBISHED", label: "Refurbished" },
      { value: "USED", label: "Used" },
    ] },
    { name: "description", label: "Description", type: "textarea", required: true, rows: 5, placeholder: "Describe the product, what's in the box, key features and who it's for…" },
    { name: "highlights", label: "Highlights", type: "textarea", rows: 4, hint: "One highlight per line. Shown as bullet points on the product page." },
    { name: "specs", label: "Specifications", type: "textarea", rows: 4, hint: "One per line as Label: Value — e.g. Battery: 20,000mAh" },
    { name: "wholesaleKes", label: "Your wholesale price (KES)", type: "number", required: true, step: "0.01", min: 1, hint: "What you receive per unit." },
    { name: "suggestedRetailKes", label: "Suggested retail price (KES)", type: "number", required: true, step: "0.01", min: 1, hint: "CHAP sets the final retail price." },
    { name: "stock", label: "Stock available", type: "number", required: true, min: 0, defaultValue: 10 },
    { name: "leadTimeDays", label: "Lead time (days to dispatch)", type: "number", min: 1, defaultValue: 2 },
    { name: "warrantyMonths", label: "Warranty (months)", type: "number", min: 0, defaultValue: 0 },
    { name: "warrantyInfo", label: "Warranty details", type: "text", placeholder: "e.g. 12-month manufacturer warranty" },
    { name: "weightGrams", label: "Weight (grams)", type: "number", min: 0, defaultValue: 500 },
    { name: "imageUrl", label: "Product image", type: "images", single: true, full: true, placeholder: "Upload a photo of the product", hint: "Upload a clear photo of the product. JPG, PNG, WebP, GIF or AVIF up to 4 MB." },
  ];

  return (
    <div className="space-y-5">
      <Link href="/supplier/products" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to my products
      </Link>
      <PageHeader
        title="Submit a product"
        description="Tell us about the product and your wholesale price. Our merchandising team reviews every submission, sets the retail price and publishes it."
      />
      <Notice tone="info" title="How pricing works">
        You set your <strong>wholesale price</strong> — the amount CHAP pays you for each delivered unit. CHAP sets the customer-facing retail price, and your wholesale price is
        kept confidential.
      </Notice>
      <div className="card p-5 sm:p-6">
        <SchemaForm action={submitSupplierProductAction} fields={fields} submitLabel="Submit for review" pendingText="Submitting…" />
      </div>
    </div>
  );
}
