import { PrismaClient } from "@prisma/client";

declare global {
  var __flowledgerPrisma: PrismaClient | undefined;
}

/** Reused across hot reloads in dev so we don't exhaust SQLite connections. */
export const db = global.__flowledgerPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.__flowledgerPrisma = db;
}
