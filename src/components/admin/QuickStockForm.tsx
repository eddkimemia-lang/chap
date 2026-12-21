"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { ActionState } from "@/lib/form";

/**
 * Compact inline stock editor used in admin tables. Submits `{ productId, quantity }`
 * to an action-state server action and refreshes the page on success.
 */
export function QuickStockForm({
  action,
  productId,
  current,
  label = "Set",
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  productId: string;
  current: number;
  label?: string;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(action, null);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  return (
    <form action={formAction} className="inline-flex items-center gap-1.5" title={state?.message}>
      <input type="hidden" name="productId" value={productId} />
      <input
        type="number"
        name="quantity"
        min={0}
        step={1}
        defaultValue={current}
        required
        aria-label="New stock quantity"
        className="h-8 w-20 rounded-lg border border-ink-200 bg-white px-2 py-1 text-xs font-semibold text-ink-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
      />
      <SubmitButton size="xs" variant="outline" pendingText="…">
        {label}
      </SubmitButton>
    </form>
  );
}
