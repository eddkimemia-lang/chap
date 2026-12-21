import { Check, Clock, Package, PackageCheck, ShieldCheck, Truck, XCircle } from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { cn } from "@/lib/utils";

const STEPS = [
  { key: "received", label: "Order received", icon: Package },
  { key: "payment", label: "Payment confirmed", icon: ShieldCheck },
  { key: "processing", label: "Processing", icon: Clock },
  { key: "shipped", label: "Shipped", icon: Truck },
  { key: "out", label: "Out for delivery", icon: Truck },
  { key: "delivered", label: "Delivered", icon: PackageCheck },
] as const;

function stepIndexFor(status: OrderStatus): number {
  switch (status) {
    case "ORDER_RECEIVED":
      return 0;
    case "PAYMENT_CONFIRMED":
      return 1;
    case "PROCESSING":
    case "SUPPLIER_NOTIFIED":
    case "READY_FOR_DISPATCH":
      return 2;
    case "SHIPPED":
      return 3;
    case "OUT_FOR_DELIVERY":
      return 4;
    case "DELIVERED":
      return 5;
    default:
      return 0;
  }
}

export function OrderProgress({ status, isCod = false }: { status: OrderStatus; isCod?: boolean }) {
  if (status === "CANCELLED" || status === "RETURNED") {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-800">
        <XCircle className="h-5 w-5 shrink-0" />
        <span>
          <strong>{status === "CANCELLED" ? "This order was cancelled." : "This order was returned / refunded."}</strong>{" "}
          {status === "CANCELLED" ? "If you paid, any refund is processed by our finance team." : "Any eligible refund is processed to your original payment method."}
        </span>
      </div>
    );
  }

  const current = stepIndexFor(status);

  return (
    <ol className="grid grid-cols-3 gap-3 sm:grid-cols-6">
      {STEPS.map((step, i) => {
        const done = i < current || status === "DELIVERED";
        const active = i === current && status !== "DELIVERED";
        const Icon = step.icon;
        const label = step.key === "payment" && isCod ? "Order confirmed" : step.label;
        return (
          <li key={step.key} className="flex flex-col items-center text-center">
            <span
              className={cn(
                "grid h-10 w-10 place-items-center rounded-full border-2 transition",
                done
                  ? "border-emerald-500 bg-emerald-500 text-white"
                  : active
                    ? "border-brand-600 bg-brand-50 text-brand-600 ring-4 ring-brand-500/15"
                    : "border-ink-200 bg-white text-ink-300",
              )}
            >
              {done ? <Check className="h-5 w-5" /> : <Icon className="h-4 w-4" />}
            </span>
            <span
              className={cn(
                "mt-1.5 text-[11px] font-semibold leading-tight sm:text-xs",
                done ? "text-emerald-700" : active ? "text-ink-900" : "text-ink-400",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
