"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, PackagePlus } from "lucide-react";
import { addItemsToCartAction } from "@/app/actions/cart";
import { buttonClasses } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export function AddBundleToCartButton({
  items,
  className,
}: {
  items: { productId: string; quantity: number; name: string; hasVariants: boolean }[];
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const blocked = items.some((i) => i.hasVariants);

  const add = () => {
    if (blocked || pending) return;
    setMsg(null);
    startTransition(async () => {
      let res: Awaited<ReturnType<typeof addItemsToCartAction>>;
      try {
        res = await addItemsToCartAction(items.map((i) => ({ productId: i.productId, quantity: i.quantity })));
      } catch {
        res = { ok: false, message: "Some items could not be added. Please try again." };
      }
      if (res.ok) {
        setMsg({ ok: true, text: res.message || "Bundle added to cart" });
        router.refresh();
      } else {
        setMsg({ ok: false, text: res.message || "Some items could not be added" });
      }
    });
  };

  return (
    <div className={className}>
      <button type="button" onClick={add} disabled={pending || blocked} className={buttonClasses("primary", "md", "w-full")} title={blocked ? "This bundle contains items with options — add them individually" : undefined}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
        {blocked ? "Contains items with options" : "Add bundle to cart"}
      </button>
      {msg && (
        <p className={cn("mt-2 flex items-center justify-center gap-1 text-xs font-semibold", msg.ok ? "text-emerald-700" : "text-red-600")}>
          {msg.ok && <Check className="h-3.5 w-3.5" />} {msg.text}
        </p>
      )}
    </div>
  );
}
