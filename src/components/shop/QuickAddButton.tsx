"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, ShoppingCart } from "lucide-react";
import { addToCartAction } from "@/app/actions/cart";
import { cn } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/Button";

export function QuickAddButton({ productId, disabled, className }: { productId: string; disabled?: boolean; className?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<"idle" | "added" | "error">("idle");
  const [error, setError] = useState("");

  const handleAdd = () => {
    if (disabled) return;
    startTransition(async () => {
      const res = await addToCartAction(productId, null, 1);
      if (res.ok) {
        setState("added");
        setError("");
        router.refresh();
        setTimeout(() => setState("idle"), 1800);
      } else {
        setState("error");
        setError(res.message);
        setTimeout(() => setState("idle"), 2500);
      }
    });
  };

  if (disabled) {
    return (
      <span className={cn(buttonClasses("outline", "sm", "w-full cursor-not-allowed opacity-60"), className)}>
        Out of stock
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={handleAdd}
      disabled={pending}
      className={cn(
        buttonClasses(state === "added" ? "dark" : "primary", "sm", "w-full"),
        state === "error" && "!bg-red-600",
        className,
      )}
      title={state === "error" ? error : "Add to cart"}
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : state === "added" ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
      {pending ? "Adding…" : state === "added" ? "Added to cart" : state === "error" ? error.slice(0, 28) : "Add to cart"}
    </button>
  );
}
