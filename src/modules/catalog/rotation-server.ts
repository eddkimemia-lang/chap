import "server-only";
import { cache } from "react";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { rotationSeed } from "./rotation";

/**
 * Per-request rotation context.
 *
 *   seedFor(scope) = hash(visitorKey + refreshNonce + scope)
 *
 * • refreshNonce is regenerated on every server render → every page refresh shows a fresh mix;
 * • visitorKey is derived from the visitor's `chap_vid` cookie (set by middleware), their
 *   session token, IP and user-agent → two different customers get different mixes even for the
 *   same URL / same shared pagination link;
 * • scope keeps sections independent (trending ≠ best sellers ≠ category rails).
 *
 * Cached per request via React.cache(), so generateMetadata(), the page and all rails in one
 * render share the same nonce and produce matching, deterministic HTML.
 */
export type RotationContext = {
  visitorKey: string;
  nonce: string;
  seedFor(scope: string): number;
};

const TOKEN_RE = /^[a-zA-Z0-9_-]{8,48}$/;

/** Validate a rotation token that arrived through the URL (`?r=…`). */
export function cleanRotationToken(value: string | null | undefined): string | null {
  if (!value) return null;
  return TOKEN_RE.test(value) ? value : null;
}

export const getRotationContext = cache(async (): Promise<RotationContext> => {
  const [store, h] = await Promise.all([cookies(), headers()]);
  const visitorCookie = store.get("chap_vid")?.value ?? "";
  const sessionToken = store.get("chap_session")?.value ?? "";
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const ip = forwarded || h.get("x-real-ip")?.trim() || "local";
  const userAgent = h.get("user-agent") ?? "";

  // Hashed so no cookie/session value is ever carried around in the seed material.
  const visitorKey = String(rotationSeed([visitorCookie, sessionToken, ip, userAgent]));
  const nonce = randomBytes(9).toString("base64url"); // 12 URL-safe characters

  return {
    visitorKey,
    nonce,
    seedFor(scope: string) {
      return rotationSeed([visitorKey, nonce, scope]);
    },
  };
});

/**
 * Seed for a rotating listing (default "Recommended" sort on /products and /category/[slug]).
 *
 * A token passed via `?r=…` pins the shuffle so pagination (page 2, 3, …) keeps the same order;
 * without a token every request gets a brand-new shuffle. The visitor key is always part of the
 * seed, so even a copied `?r=` link shows a different order to a different customer.
 */
export const getListingRotation = cache(async (token?: string): Promise<{ seed: number; token: string }> => {
  const ctx = await getRotationContext();
  const effective = cleanRotationToken(token) ?? ctx.nonce;
  return { seed: rotationSeed([ctx.visitorKey, effective, "listing"]), token: effective };
});
