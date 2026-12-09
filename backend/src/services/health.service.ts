import { checkDatabaseHealth } from '../config/database';

export const healthService = {
  async getStatus() {
    const dbConnected = await checkDatabaseHealth();
    return {
      status: dbConnected ? 'ok' : 'degraded',
      uptimeSeconds: Math.floor(process.uptime()),
      database: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };
  },
};
