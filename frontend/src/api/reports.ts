import api from './client';
import type { AuditLogEntry } from '../types';

export interface ReportSummary {
  totalCount: number;
  resolvedCount: number;
  assignmentCoveragePct: number;
  medianTimeToAssignMinutes: number | null;
  byWard: Array<{ ward: string; count: number }>;
  byCategory: Array<{ category: string; count: number }>;
}

export async function fetchReportSummaryApi(params?: {
  fromDate?: string;
  toDate?: string;
  ward?: string;
  categoryKey?: string;
  status?: string;
}): Promise<ReportSummary> {
  const { data } = await api.get('/reports/summary', { params });
  return data.data as ReportSummary;
}

export async function exportReportCsvApi(params?: {
  fromDate?: string;
  toDate?: string;
  ward?: string;
  categoryKey?: string;
  status?: string;
}): Promise<Blob> {
  const response = await api.get('/reports/export', {
    params,
    responseType: 'blob',
  });
  return response.data as Blob;
}

export async function fetchAuditLogsApi(params?: {
  action?: string;
  actorLabel?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}): Promise<{ logs: AuditLogEntry[]; meta: { total: number; page: number } }> {
  const { data } = await api.get('/audit', { params });
  return { logs: data.data.logs ?? [], meta: data.meta ?? { total: 0, page: 1 } };
}
