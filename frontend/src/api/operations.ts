import api from './client';
import { ComplaintRecord, PriorityLevel } from '../types';
import { mapApiComplaintToRecord, ApiComplaint } from './complaints';

export interface QueueResult {
  complaints: ComplaintRecord[];
  counts: Record<string, number>;
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export async function getQueueApi(params?: {
  status?: string;
  ward?: string;
  categoryKey?: string;
  priority?: string;
  page?: number;
  limit?: number;
  search?: string;
}): Promise<QueueResult> {
  const { data } = await api.get('/operations/queue', { params });
  return {
    complaints: (data.data.complaints as ApiComplaint[]).map(mapApiComplaintToRecord),
    counts: data.data.counts ?? {},
    meta: data.meta ?? { total: 0, page: 1, limit: 20, totalPages: 1 },
  };
}

export async function reviewComplaintApi(
  complaintId: string,
  input: { priority: PriorityLevel; internalNote?: string; moveToUnderReview?: boolean }
): Promise<ComplaintRecord> {
  const { data } = await api.patch(`/operations/complaints/${complaintId}/review`, input);
  return mapApiComplaintToRecord(data.data.complaint);
}

export async function assignComplaintApi(
  complaintId: string,
  input: { driverId: string; vehicleId: string; priority?: PriorityLevel }
): Promise<ComplaintRecord> {
  const { data } = await api.post(`/operations/complaints/${complaintId}/assign`, input);
  return mapApiComplaintToRecord(data.data.complaint);
}

export async function rejectComplaintApi(
  complaintId: string,
  reason: string
): Promise<ComplaintRecord> {
  const { data } = await api.post(`/operations/complaints/${complaintId}/reject`, { reason });
  return mapApiComplaintToRecord(data.data.complaint);
}

export async function verifyComplaintApi(
  complaintId: string,
  note?: string
): Promise<ComplaintRecord> {
  const { data } = await api.post(`/operations/complaints/${complaintId}/verify`, { note });
  return mapApiComplaintToRecord(data.data.complaint);
}

export async function returnComplaintApi(
  complaintId: string,
  reason: string
): Promise<ComplaintRecord> {
  const { data } = await api.post(`/operations/complaints/${complaintId}/return`, { reason });
  return mapApiComplaintToRecord(data.data.complaint);
}
