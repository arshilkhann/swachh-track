import { Tenant } from '@prisma/client';
import { prisma } from '../config/database';
import { env } from '../config/env';

export const tenantRepository = {
  async findActiveBySlug(slug?: string): Promise<Tenant | null> {
    const targetSlug = (slug || env.DEFAULT_TENANT_SLUG).trim().toLowerCase();
    return prisma.tenant.findFirst({
      where: { slug: targetSlug, status: 'ACTIVE' },
    });
  },
};
