import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { productStatusLabel, productStatusTone } from "@/lib/status";
import { updateSupplierProductAction } from "@/app/actions/supplier";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm, type SchemaField } from "@/components/ui/SchemaForm";

export const metadata = { title: "Edit Product" };

type Props = { params: Promise<{ id: string }> };

function linesToText(v: unknown): string {
  if (Array.isArray(v)) return v.map((x) => String(x)).join("\n");
  return "";
}

function specsToText(v: unknown): string {
  if (!Array.isArray(v)) return "";
  return v
    .map((x) => {
      const o = x as { label?: string; value?: string };
      return o?.label && o?.value ? `${o.label}: ${o.value}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

export default async function SupplierEditProductPage({ params }: Props) {
  const { id } = await params;
  const user = await requireRole(["SUPPLIER"], "/supplier/products");
  const supplier = await db.supplier.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!supplier) redirect("/suppliers/register");

  const product = await db.product.findFirst({
    where: { id, supplierId: supplier.id },
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1 },
      offers: { where: { supplierId: supplier.id }, take: 1 },
    },
  });
  if (!product) notFound();

  const wholesaleCents = product.offers[0]?.wholesaleCents ?? product.costCents ?? 0;

  const fields: SchemaField[] = [
    { name: "id", type: "hidden", defaultValue: product.id },
    { name: "name", label: "Product name", type: "text", required: true, full: true, defaultValue: product.name },
    { name: "categoryId", label: "Category", type: "text", defaultValue: product.categoryId, disabled: true, hint: "Category is managed by CHAP merchandising." },
    { name: "brandName", label: "Brand", type: "text", defaultValue: "" },
    { name: "description", label: "Description", type: "textarea", required: true, rows: 5, defaultValue: product.description },
    { name: "highlights", label: "Highlights (one per line)", type: "textarea", rows: 4, defaultValue: linesToText(product.highlights) },
    { name: "specs", label: "Specifications (Label: Value per line)", type: "textarea", rows: 4, defaultValue: specsToText(product.specs) },
    { name: "wholesaleKes", label: "Your wholesale price (KES)", type: "number", required: true, step: "0.01", min: 1, defaultValue: (wholesaleCents / 100).toFixed(2) },
    { name: "suggestedRetailKes", label: "CHAP retail price (KES)", type: "number", defaultValue: (product.priceCents / 100).toFixed(2), disabled: true, hint: "Retail price is set by CHAP." },
    { name: "stock", label: "Stock available", type: "number", required: true, min: 0, defaultValue: product.stock },
    { name: "leadTimeDays", label: "Lead time (days to dispatch)", type: "number", min: 1, defaultValue: product.offers[0]?.leadTimeDays ?? 2 },
    { name: "warrantyMonths", label: "Warranty (months)", type: "number", min: 0, defaultValue: product.warrantyMonths },
    { name: "warrantyInfo", label: "Warranty details", type: "text", defaultValue: product.warrantyInfo ?? "" },
    { name: "weightGrams", label: "Weight (grams)", type: "number", min: 0, defaultValue: product.weightGrams },
    { name: "imageUrl", label: "Product image", type: "images", single: true, full: true, defaultValue: product.images[0]?.url ?? "", hint: "Upload a replacement photo or keep the current image. JPG, PNG, WebP, GIF or AVIF up to 4 MB." },
  ];

  return (
    <div className="space-y-5">
      <Link href="/supplier/products" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to my products
      </Link>
      <PageHeader
        title={product.name}
        description={`SKU ${product.sku} · CHAP retail price ${formatKES(product.priceCents)}`}
        actions={<Badge tone={productStatusTone[product.status]}>{productStatusLabel[product.status]}</Badge>}
      />
      {product.status === "PENDING_REVIEW" && (
        <Notice tone="info" title="Awaiting CHAP review">
          Your submission is being reviewed. Saving changes keeps it in the review queue.
        </Notice>
      )}
      {product.status === "DISABLED" && (
        <Notice tone="warning" title="This product is not live">
          It was withdrawn or not approved. Saving changes will resubmit it to CHAP for review.
        </Notice>
      )}
      {product.status === "ACTIVE" && (
        <Notice tone="info" title="Changes to live products">
          Stock and wholesale price updates apply immediately. Changing the product name sends the listing back to CHAP for a quick re-review.
        </Notice>
      )}
      <div className="card p-5 sm:p-6">
        <SchemaForm action={updateSupplierProductAction} fields={fields} submitLabel="Save changes" pendingText="Saving…" />
      </div>
    </div>
  );
}
