"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, PackagePlus } from "lucide-react";
import { addToCartAction } from "@/app/actions/cart";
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
    if (blocked) return;
    setMsg(null);
    startTransition(async () => {
      let ok = 0;
      let error = "";
      for (const item of items) {
        const res = await addToCartAction(item.productId, null, item.quantity);
        if (res.ok) ok++;
        else error = res.message;
      }
      if (ok === items.length) {
        setMsg({ ok: true, text: "Bundle added to cart" });
        router.refresh();
      } else {
        setMsg({ ok: false, text: error || "Some items could not be added" });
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
