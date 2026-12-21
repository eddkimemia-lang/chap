import "server-only";
import { headers } from "next/headers";
import type { Role } from "@prisma/client";
import { db } from "./db";
import { getClientIp, type SessionUser } from "./auth";

type AuditInput = {
  actor?: Pick<SessionUser, "id" | "name" | "role"> | null;
  action: string;
  entity: string;
  entityId?: string | null;
  meta?: Record<string, unknown>;
};

/** Write an audit trail entry. Never throws — auditing must not break business flows. */
export async function logAudit({ actor, action, entity, entityId, meta }: AuditInput): Promise<void> {
  try {
    const h = await headers();
    await db.auditLog.create({
      data: {
        actorId: actor?.id ?? null,
        actorRole: (actor?.role as Role | undefined) ?? null,
        actorName: actor?.name ?? "system",
        action,
        entity,
        entityId: entityId ?? null,
        meta: meta ? JSON.parse(JSON.stringify(meta)) : undefined,
        ip: getClientIp(h),
      },
    });
  } catch (err) {
    console.error("[audit] failed to write log", err);
  }
}
