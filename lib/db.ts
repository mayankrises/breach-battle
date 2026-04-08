import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient };

function createPrismaClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    datasources: {
      db: {
        // Append connection pool settings to whatever URL is configured.
        // connection_limit=5  — max 5 simultaneous connections per process
        //   (Supabase's transaction pooler already manages the broader pool)
        // pool_timeout=15     — wait up to 15s for a free connection before erroring
        // pgbouncer=true      — disables prepared statements, required for PgBouncer
        url: (() => {
          const base = process.env.DATABASE_URL ?? "";
          const sep = base.includes("?") ? "&" : "?";
          return `${base}${sep}connection_limit=5&pool_timeout=15&pgbouncer=true`;
        })(),
      },
    },
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
