import "server-only";
import { cookies } from "next/headers";
import { getSessionUser, isStaff } from "@/lib/auth";

export const QUOTE_COOKIE = "chap_quotes";

/** A quote is viewable by staff, the account that owns its email, or the browser that requested it. */
export async function hasQuoteAccess(quoteNumber: string, quoteEmail: string): Promise<boolean> {
  const user = await getSessionUser();
  if (user) {
    if (isStaff(user.role)) return true;
    if (user.email.toLowerCase() === quoteEmail.toLowerCase()) return true;
  }
  const store = await cookies();
  const list = store.get(QUOTE_COOKIE)?.value?.split(",").filter(Boolean) ?? [];
  return list.includes(quoteNumber);
}
