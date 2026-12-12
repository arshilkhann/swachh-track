import api from './client';
import { ComplaintRecord, CitizenFeedback } from '../types';

export interface ApiComplaint {
  id: string;
  reference: string;
  citizenId: string;
  citizenName: string;
  categoryKey: string;
  categoryLabel: string;
  wasteType: string;
  title: string;
  description: string;
  ward: string;
  area: string;
  zone: string;
  latitude?: number;
  longitude?: number;
  submittedAtIst: string;
  submittedDateShort: string;
  priority: string;
  status: string;
  beforePhotoUrl?: string;
  beforePhotoName?: string;
  beforePhotoMeta?: string;
  afterPhotoUrl?: string;
  afterPhotoName?: string;
  afterPhotoMeta?: string;
  internalNotes?: string;
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedVehicle?: string;
  driverCompletionNote?: string;
  blockerNote?: string;
  returnReason?: string;
  rejectionReason?: string;
  feedback?: {
    rating: string;
    comment: string;
    submittedAtIst: string;
  };
  timeline?: Array<{
    id: string;
    statusLabel: string;
    tone: string;
    description: string;
    timestampIst: string;
  }>;
}

export function mapApiComplaintToRecord(c: ApiComplaint): ComplaintRecord {
  return {
    id: c.id,
    reference: c.reference,
    citizenId: c.citizenId,
    citizenName: c.citizenName ?? '',
    categoryKey: c.categoryKey as ComplaintRecord['categoryKey'],
    categoryLabel: c.categoryLabel,
    wasteType: c.wasteType as ComplaintRecord['wasteType'],
    title: c.title,
    description: c.description,
    ward: c.ward,
    area: c.area,
    zone: c.zone,
    latitude: c.latitude != null ? String(c.latitude) : undefined,
    longitude: c.longitude != null ? String(c.longitude) : undefined,
    submittedAtIst: c.submittedAtIst,
    submittedDateShort: c.submittedDateShort,
    priority: (c.priority as ComplaintRecord['priority']) ?? 'Medium',
    status: c.status as ComplaintRecord['status'],
    beforePhotoUrl: c.beforePhotoUrl ?? '',
    beforePhotoName: c.beforePhotoName ?? '',
    beforePhotoMeta: c.beforePhotoMeta ?? '',
    afterPhotoUrl: c.afterPhotoUrl,
    afterPhotoName: c.afterPhotoName,
    afterPhotoMeta: c.afterPhotoMeta,
    internalNotes: c.internalNotes,
    assignedDriverId: c.assignedDriverId,
    assignedDriverName: c.assignedDriverName,
    assignedVehicle: c.assignedVehicle,
    driverCompletionNote: c.driverCompletionNote,
    blockerNote: c.blockerNote,
    returnReason: c.returnReason,
    rejectionReason: c.rejectionReason,
    timeline: (c.timeline ?? []).map((t) => ({
      id: t.id,
      statusLabel: t.statusLabel,
      tone: t.tone as ComplaintRecord['timeline'][0]['tone'],
      description: t.description,
      timestampIst: t.timestampIst,
    })),
    feedback: c.feedback
      ? {
          rating: c.feedback.rating as CitizenFeedback['rating'],
          comment: c.feedback.comment,
          submittedAtIst: c.feedback.submittedAtIst,
        }
      : undefined,
  };
}

export async function listComplaintsApi(params?: {
  status?: string;
  page?: number;
  limit?: number;
}): Promise<ComplaintRecord[]> {
  const { data } = await api.get('/complaints', { params });
  return (data.data.complaints as ApiComplaint[]).map(mapApiComplaintToRecord);
}

export async function getComplaintApi(id: string): Promise<ComplaintRecord> {
  const { data } = await api.get(`/complaints/${id}`);
  return mapApiComplaintToRecord(data.data.complaint);
}

export async function deleteComplaintApi(id: string): Promise<boolean> {
  await api.delete(`/complaints/${id}`);
  return true;
}

export async function submitFeedbackApi(
  complaintId: string,
  input: { rating: string; comment: string }
): Promise<void> {
  await api.post(`/complaints/${complaintId}/feedback`, input);
}

export async function createComplaintApi(input: {
  categoryKey: string;
  categoryLabel: string;
  wasteType: string;
  title: string;
  description: string;
  ward: string;
  area: string;
  latitude?: number;
  longitude?: number;
  beforeEvidenceId?: string;
  idempotencyKey?: string;
}): Promise<ComplaintRecord> {
  const headers: Record<string, string> = {};
  if (input.idempotencyKey) {
    headers['Idempotency-Key'] = input.idempotencyKey;
  }
  const { idempotencyKey: _ik, ...body } = input;
  const { data } = await api.post('/complaints', body, { headers });
  return mapApiComplaintToRecord(data.data.complaint);
}
