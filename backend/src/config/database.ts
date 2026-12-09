import { Prisma, PrismaClient } from '@prisma/client';
import { env } from './env';

export type DbClient = PrismaClient | Prisma.TransactionClient;

export const prisma = new PrismaClient({
  log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

/**
 * Executes work inside a PostgreSQL transaction with transaction-local
 * `app.current_tenant_id` set for Row-Level Security (RLS) defense in depth.
 */
export async function runWithTenant<T>(
  tenantId: string,
  fn: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`;
    return fn(tx);
  });
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
