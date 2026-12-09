import { prisma } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { createApp } from './app';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('server_started', {
    port: env.PORT,
    nodeEnv: env.NODE_ENV,
    defaultTenant: env.DEFAULT_TENANT_SLUG,
  });
});

async function shutdown(signal: string) {
  logger.info('server_shutting_down', { signal });
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
