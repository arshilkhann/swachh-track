import { runWithTenant } from '../config/database';
import { formatIstTimestamp } from '../constants';
import { auditRepository } from '../repositories/audit.repository';
import { buildPaginationMeta, parsePagination } from '../utils/pagination';

export const auditService = {
  async search(
    tenantId: string,
    query: {
      action?: string;
      actor?: string;
      target?: string;
      search?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const { page, limit, skip } = parsePagination(query.page, query.limit);
    const { logs, total } = await runWithTenant(tenantId, (tx) =>
      auditRepository.search(tx, tenantId, {
        action: query.action,
        actor: query.actor,
        target: query.target,
        search: query.search,
        skip,
        take: limit,
      })
    );

    return {
      logs: logs.map((l) => ({
        id: l.id,
        timestamp: l.createdAt.toISOString(),
        timestampIst: formatIstTimestamp(l.createdAt, true),
        actor: l.actorLabel,
        action: l.action,
        targetEntity: l.targetEntity,
        summary: l.summary,
        tone: l.tone,
        reason: l.reason ?? undefined,
        requestId: l.requestId ?? undefined,
      })),
      meta: buildPaginationMeta(page, limit, total),
    };
  },
};
