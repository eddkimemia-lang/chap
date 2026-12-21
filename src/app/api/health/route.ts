import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getIntegrationStatus } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** Liveness / readiness probe for uptime monitors and container orchestrators. */
export async function GET() {
  let database: "ok" | "unavailable" = "ok";
  let dbError: string | undefined;
  const started = Date.now();
  try {
    await db.$queryRaw`SELECT 1`;
  } catch (err) {
    database = "unavailable";
    dbError = err instanceof Error ? err.message.split("\n")[0] : "Unknown database error";
  }

  const integrations = getIntegrationStatus();
  const configured = {
    mpesa: integrations.mpesa.enabled,
    mpesaSimulated: integrations.mpesa.simulated,
    smtp: integrations.smtp.configured,
    sms: integrations.sms.configured,
    whatsapp: integrations.whatsapp.configured,
    storage: integrations.storage.configured,
    cron: integrations.cron.configured,
  };

  const body = {
    ok: database === "ok",
    service: "chap",
    time: new Date().toISOString(),
    database,
    ...(dbError && process.env.NODE_ENV !== "production" ? { dbError } : {}),
    latencyMs: Date.now() - started,
    integrations: configured,
    version: process.env.npm_package_version ?? "1.0.0",
  };

  return NextResponse.json(body, { status: database === "ok" ? 200 : 503 });
}
