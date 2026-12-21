import type {
  CommissionStatus,
  OrderStatus,
  PaymentProvider,
  PaymentStatus,
  PayoutStatus,
  ProductStatus,
  QuoteStatus,
  RefundStatus,
  ReviewStatus,
  SettlementStatus,
  SubOrderStatus,
  SupplierStatus,
  TicketStatus,
} from "@prisma/client";

export type Tone = "neutral" | "info" | "warning" | "success" | "danger" | "brand" | "accent";

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  "ORDER_RECEIVED",
  "PAYMENT_CONFIRMED",
  "PROCESSING",
  "SUPPLIER_NOTIFIED",
  "READY_FOR_DISPATCH",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export const orderStatusLabel: Record<OrderStatus, string> = {
  ORDER_RECEIVED: "Order received",
  PAYMENT_CONFIRMED: "Payment confirmed",
  PROCESSING: "Processing",
  SUPPLIER_NOTIFIED: "Supplier notified",
  READY_FOR_DISPATCH: "Ready for dispatch",
  SHIPPED: "Shipped",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURNED: "Returned / refunded",
};

export const orderStatusTone: Record<OrderStatus, Tone> = {
  ORDER_RECEIVED: "neutral",
  PAYMENT_CONFIRMED: "info",
  PROCESSING: "info",
  SUPPLIER_NOTIFIED: "info",
  READY_FOR_DISPATCH: "accent",
  SHIPPED: "accent",
  OUT_FOR_DELIVERY: "accent",
  DELIVERED: "success",
  CANCELLED: "danger",
  RETURNED: "warning",
};

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  INITIATED: "Payment initiated",
  AWAITING_CONFIRMATION: "Awaiting payment",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
  FAILED: "Payment failed",
  CANCELLED: "Payment cancelled",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
};

export const paymentStatusTone: Record<PaymentStatus, Tone> = {
  INITIATED: "warning",
  AWAITING_CONFIRMATION: "warning",
  PARTIALLY_PAID: "info",
  PAID: "success",
  FAILED: "danger",
  CANCELLED: "neutral",
  PARTIALLY_REFUNDED: "info",
  REFUNDED: "info",
};

export const paymentProviderLabel: Record<PaymentProvider, string> = {
  MPESA: "M-Pesa",
  COD: "Pay on delivery",
  MANUAL: "Bank / manual transfer",
  CARD: "Card",
  INSTALLMENT: "Lipa Mdogo Mdogo",
};

export const productStatusLabel: Record<ProductStatus, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "Pending review",
  ACTIVE: "Active",
  DISABLED: "Disabled",
};

export const productStatusTone: Record<ProductStatus, Tone> = {
  DRAFT: "neutral",
  PENDING_REVIEW: "warning",
  ACTIVE: "success",
  DISABLED: "danger",
};

export const supplierStatusLabel: Record<SupplierStatus, string> = {
  PENDING: "Pending verification",
  APPROVED: "Approved",
  SUSPENDED: "Suspended",
  REJECTED: "Rejected",
};

export const supplierStatusTone: Record<SupplierStatus, Tone> = {
  PENDING: "warning",
  APPROVED: "success",
  SUSPENDED: "danger",
  REJECTED: "danger",
};

export const resellerStatusLabel: Record<string, string> = {
  PENDING: "Pending approval",
  APPROVED: "Approved",
  SUSPENDED: "Suspended",
  REJECTED: "Rejected",
};

export const subOrderStatusLabel: Record<SubOrderStatus, string> = {
  NOTIFIED: "Awaiting supplier confirmation",
  CONFIRMED: "Confirmed by supplier",
  PROCESSING: "Processing",
  DISPATCHED: "Dispatched",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  FAILED: "Failed to fulfil",
};

export const subOrderStatusTone: Record<SubOrderStatus, Tone> = {
  NOTIFIED: "warning",
  CONFIRMED: "info",
  PROCESSING: "info",
  DISPATCHED: "accent",
  DELIVERED: "success",
  CANCELLED: "neutral",
  FAILED: "danger",
};

export const commissionStatusLabel: Record<CommissionStatus, string> = {
  PENDING: "Pending",
  CLEARING: "Clearing (return window)",
  APPROVED: "Approved",
  PAID: "Paid out",
  CANCELLED: "Cancelled",
  REVERSED: "Reversed",
};

export const commissionStatusTone: Record<CommissionStatus, Tone> = {
  PENDING: "warning",
  CLEARING: "info",
  APPROVED: "success",
  PAID: "success",
  CANCELLED: "neutral",
  REVERSED: "danger",
};

export const payoutStatusLabel: Record<PayoutStatus, string> = {
  REQUESTED: "Requested",
  APPROVED: "Approved",
  PROCESSING: "Processing",
  PAID: "Paid",
  REJECTED: "Rejected",
};

export const payoutStatusTone: Record<PayoutStatus, Tone> = {
  REQUESTED: "warning",
  APPROVED: "info",
  PROCESSING: "info",
  PAID: "success",
  REJECTED: "danger",
};

export const settlementStatusLabel: Record<SettlementStatus, string> = {
  PENDING: "Pending (return window)",
  APPROVED: "Approved",
  PAID: "Paid out",
};

export const settlementStatusTone: Record<SettlementStatus, Tone> = {
  PENDING: "warning",
  APPROVED: "info",
  PAID: "success",
};

export const refundStatusLabel: Record<RefundStatus, string> = {
  REQUESTED: "Requested",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  PROCESSED: "Processed",
};

export const refundStatusTone: Record<RefundStatus, Tone> = {
  REQUESTED: "warning",
  APPROVED: "info",
  REJECTED: "danger",
  PROCESSED: "success",
};

export const reviewStatusLabel: Record<ReviewStatus, string> = {
  PENDING: "Pending moderation",
  APPROVED: "Published",
  REJECTED: "Rejected",
};

export const reviewStatusTone: Record<ReviewStatus, Tone> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
};

export const ticketStatusLabel: Record<TicketStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export const ticketStatusTone: Record<TicketStatus, Tone> = {
  OPEN: "warning",
  IN_PROGRESS: "info",
  RESOLVED: "success",
  CLOSED: "neutral",
};

export const quoteStatusLabel: Record<QuoteStatus, string> = {
  NEW: "New request",
  QUOTED: "Quoted",
  APPROVED: "Approved by customer",
  WON: "Won",
  LOST: "Lost",
};

export const quoteStatusTone: Record<QuoteStatus, Tone> = {
  NEW: "warning",
  QUOTED: "info",
  APPROVED: "accent",
  WON: "success",
  LOST: "neutral",
};

export const conditionLabel: Record<string, string> = {
  NEW: "New",
  REFURBISHED: "Refurbished",
  USED: "Used",
};

export const roleLabel: Record<string, string> = {
  SUPER_ADMIN: "Super administrator",
  OPS_MANAGER: "Operations manager",
  PRODUCT_MANAGER: "Product manager",
  FINANCE_MANAGER: "Finance manager",
  SUPPORT: "Customer support",
  SUPPLIER: "Supplier",
  RESELLER: "Reseller",
  CUSTOMER: "Customer",
};
