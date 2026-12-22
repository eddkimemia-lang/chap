import Link from "next/link";
import { HelpCircle, Pencil, PlusCircle, X } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { deleteFaqAction, saveFaqAction } from "@/app/actions/admin-marketing";
import { faqFields } from "@/lib/content-fields";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "FAQs" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminFaqsPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/faqs");
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : "";
  const faqs = await db.fAQ.findMany({ orderBy: [{ category: "asc" }, { sortOrder: "asc" }] });
  const editing = editId ? faqs.find((f) => f.id === editId) : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Frequently asked questions"
        description="Manage the questions shown on /faq and used for FAQ structured data in Google search. Group by category and reorder freely."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">FAQs ({faqs.length})</h2>
            <p className="text-xs text-ink-500">Inactive FAQs are hidden from customers but kept for reference.</p>
          </div>
          {faqs.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<HelpCircle className="h-5 w-5" />} title="No FAQs yet" description="Add common questions about delivery, payments, returns and warranties on the right." />
            </div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {faqs.map((f) => (
                <li key={f.id} className={cn("flex items-start justify-between gap-4 px-5 py-3.5", editing?.id === f.id && "bg-brand-50/50")}>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                      {f.question}
                      {f.category && <Badge tone="neutral">{f.category}</Badge>}
                      {!f.active && <Badge tone="warning">Hidden</Badge>}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-500">{f.answer}</p>
                    <p className="mt-0.5 text-[10px] text-ink-400">Sort order {f.sortOrder}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                    <Link href={`/admin/faqs?edit=${f.id}`} className={buttonClasses("outline", "xs")}>
                      <Pencil className="h-3 w-3" /> Edit
                    </Link>
                    <ActionButton action={deleteFaqAction} payload={{ faqId: f.id }} label="Delete" variant="ghost" size="xs" confirm="Delete this FAQ?" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="card h-fit p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              {editing ? <Pencil className="h-4 w-4 text-brand-600" /> : <PlusCircle className="h-4 w-4 text-brand-600" />}
              {editing ? "Edit FAQ" : "New FAQ"}
            </h2>
            {editing && (
              <Link href="/admin/faqs" className="inline-flex items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                <X className="h-3.5 w-3.5" /> Cancel
              </Link>
            )}
          </div>
          <p className="mb-4 mt-0.5 text-xs text-ink-500">Write answers the way a helpful support agent would: direct, specific and honest about timeframes and conditions.</p>
          <SchemaForm key={editing?.id ?? "new"} action={saveFaqAction} fields={faqFields(editing)} submitLabel={editing ? "Save FAQ" : "Add FAQ"} pendingText="Saving…" variant="primary" />
        </aside>
      </div>
    </div>
  );
}
