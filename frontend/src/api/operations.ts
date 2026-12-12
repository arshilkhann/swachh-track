import api from './client';
import { ComplaintRecord, PriorityLevel } from '../types';
import { mapApiComplaintToRecord, ApiComplaint } from './complaints';

export interface QueueResult {
  complaints: ComplaintRecord[];
  counts: Record<string, number>;
  meta: { total: number; page: number; limit: number; totalPages: number };
}

export async function createCheckInTagApi(id: string, latitude: number, longitude: number): Promise<string> {
  const { data } = await api.post(`/operations/complaints/${id}/check-in-tag`, { latitude, longitude });
  return data.data.qrCode;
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

export async function listOperationsComplaints() {
  const query = { status: 'ALL', limit: 100 };
  const first = await getQueueApi(query);
  const complaints = new Map(first.complaints.map(complaint => [complaint.id, complaint]));
  for (let page = 2; page <= first.meta.totalPages; page += 1) {
    const result = await getQueueApi({ ...query, page });
    for (const complaint of result.complaints) complaints.set(complaint.id, complaint);
  }
  return [...complaints.values()];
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
  input: { driverId: string; vehicleId: string; priority?: PriorityLevel; reason?: string }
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
