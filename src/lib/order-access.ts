import "server-only";
import { cookies } from "next/headers";

export const ORDER_ACCESS_COOKIE = "chap_orders";

/** Guest orders placed in this browser are remembered in an httpOnly cookie (order numbers only). */
export async function hasOrderAccess(orderNumber: string, userId: string | null, orderUserId: string | null): Promise<boolean> {
  if (userId && orderUserId && userId === orderUserId) return true;
  const store = await cookies();
  const list = store.get(ORDER_ACCESS_COOKIE)?.value?.split(",").filter(Boolean) ?? [];
  return list.includes(orderNumber);
}
