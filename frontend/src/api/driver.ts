import api from './client';
import { ComplaintRecord } from '../types';
import { mapApiComplaintToRecord, ApiComplaint } from './complaints';

export async function listDriverTasksApi(): Promise<ComplaintRecord[]> {
  const { data } = await api.get('/driver/tasks');
  return (data.data.tasks as ApiComplaint[]).map(mapApiComplaintToRecord);
}

export async function startDriverTaskApi(complaintId: string): Promise<ComplaintRecord> {
  const { data } = await api.post(`/driver/tasks/${complaintId}/start`);
  return mapApiComplaintToRecord(data.data.complaint);
}

export async function submitDriverEvidenceApi(
  complaintId: string,
  input: {
    evidenceId: string;
    note: string;
  }
): Promise<ComplaintRecord> {
  const { data } = await api.post(`/driver/tasks/${complaintId}/evidence`, input);
  return mapApiComplaintToRecord(data.data.complaint);
}

export async function reportDriverBlockerApi(
  complaintId: string,
  reason: string
): Promise<ComplaintRecord> {
  const { data } = await api.post(`/driver/tasks/${complaintId}/blocker`, { reason });
  return mapApiComplaintToRecord(data.data.complaint);
}

export async function scanQrApi(qrCode: string): Promise<{
  routeCode: string;
  stopName: string;
  visitedAtIst: string;
}> {
  const { data } = await api.post('/driver/routes/scan-qr', { qrCode });
  return data.data;
}
