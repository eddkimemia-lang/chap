import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// Serverless runtimes open one connection per function instance. On Prisma Postgres
// (Vercel Marketplace) DATABASE_URL is the direct migration connection and
// DATABASE_URL_POOLED is the pooler meant for application traffic. Locally only
// DATABASE_URL exists, so fall back to it.
const runtimeDatabaseUrl = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;

// Set PRISMA_QUERY_LOG=1 to print every SQL statement (useful when profiling query counts).
const logLevels: ("query" | "info" | "warn" | "error")[] =
  process.env.PRISMA_QUERY_LOG === "1"
    ? ["query", "warn", "error"]
    : process.env.NODE_ENV === "development"
      ? ["warn", "error"]
      : ["error"];

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(runtimeDatabaseUrl ? { datasources: { db: { url: runtimeDatabaseUrl } } } : {}),
    log: logLevels,
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
