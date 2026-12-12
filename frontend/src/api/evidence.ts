import api from './client';

export interface UploadedEvidence {
  id: string;
  kind: 'BEFORE' | 'AFTER';
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  createdAt: string;
}

/**
 * Upload an evidence file. Returns the evidence record from the server.
 * @param file   The File/Blob to upload
 * @param kind   'BEFORE' | 'AFTER'
 * @param meta   Optional EXIF / location string
 */
export async function uploadEvidenceApi(
  file: File | Blob,
  kind: 'BEFORE' | 'AFTER',
  meta?: string
): Promise<UploadedEvidence> {
  const form = new FormData();
  form.append('file', file, (file as File).name ?? 'photo.jpg');
  form.append('kind', kind);
  if (meta) form.append('meta', meta);

  const { data } = await api.post('/evidence/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
  });
  return data.data.evidence as UploadedEvidence;
}

/**
 * Fetch a protected evidence image as a Blob and return a local object URL.
 * Caller is responsible for revoking the URL when done.
 */
export async function fetchEvidenceBlobUrl(evidenceId: string): Promise<string> {
  const response = await api.get(`/evidence/${evidenceId}/file`, {
    responseType: 'blob',
  });
  return URL.createObjectURL(response.data as Blob);
}
