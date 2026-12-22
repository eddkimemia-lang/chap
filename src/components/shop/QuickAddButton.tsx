"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ShoppingCart } from "lucide-react";
import { addToCartAction } from "@/app/actions/cart";
import { cn } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/Button";

export function QuickAddButton({ productId, disabled, className }: { productId: string; disabled?: boolean; className?: string }) {
  const router = useRouter();
  const busyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"idle" | "added" | "error">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const resetLater = (delay: number) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setState("idle");
      setError("");
      timerRef.current = null;
    }, delay);
  };

  const handleAdd = async () => {
    if (disabled || busyRef.current) return;
    busyRef.current = true;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setBusy(true);
    setError("");
    // Optimistic feedback: the button confirms the click immediately while the cart updates in the background.
    setState("added");

    let res: Awaited<ReturnType<typeof addToCartAction>>;
    try {
      res = await addToCartAction(productId, null, 1);
    } catch {
      res = { ok: false, message: "Could not add to cart. Please try again." };
    }
    busyRef.current = false;
    setBusy(false);

    if (res.ok) {
      router.refresh();
      resetLater(1800);
    } else {
      setState("error");
      setError(res.message || "Could not add to cart");
      resetLater(2800);
    }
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
      disabled={busy}
      aria-busy={busy}
      className={cn(
        buttonClasses(state === "added" ? "dark" : "primary", "sm", "w-full disabled:!opacity-100"),
        state === "added" && "cursor-wait",
        state === "error" && "!bg-red-600",
        className,
      )}
      title={state === "error" ? error : state === "added" ? "Added to cart" : "Add to cart"}
    >
      {state === "added" ? <Check className="h-4 w-4" /> : <ShoppingCart className="h-4 w-4" />}
      {state === "added" ? "Added to cart" : state === "error" ? error.slice(0, 28) : "Add to cart"}
    </button>
  );
}
