import {
  AssignmentStatus,
  ComplaintStatus,
  EvidenceKind,
  FeedbackRating,
  PriorityLevel,
  RecordStatus,
  UserRole,
  VehicleStatus,
  WasteType,
} from '@prisma/client';
import crypto from 'crypto';
import bcrypt from 'bcrypt';

export interface MemTenant {
  id: string;
  slug: string;
  name: string;
  city: string;
  state: string;
  timezone: string;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface MemUser {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  phone: string | null;
  passwordHash: string;
  role: UserRole;
  scope: string;
  driverCode: string | null;
  vehicleNumber: string | null;
  status: RecordStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemSession {
  id: string;
  tenantId: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface MemWard {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  zone: string;
  status: RecordStatus;
  areas: Array<{ id: string; tenantId: string; wardId: string; name: string; status: RecordStatus }>;
}

export interface MemCategory {
  id: string;
  tenantId: string;
  key: string;
  label: string;
  defaultWasteType: WasteType;
  description: string | null;
  status: RecordStatus;
}

export interface MemVehicle {
  id: string;
  tenantId: string;
  registration: string;
  type: string;
  zone: string;
  status: VehicleStatus;
}

export interface MemComplaint {
  id: string;
  tenantId: string;
  reference: string;
  citizenId: string;
  wardId: string | null;
  areaId: string | null;
  wardLabel: string;
  areaLabel: string;
  zone: string;
  categoryId: string | null;
  categoryKey: string;
  categoryLabel: string;
  wasteType: WasteType;
  title: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  priority: PriorityLevel;
  status: ComplaintStatus;
  assignedDriverId: string | null;
  assignedVehicleId: string | null;
  assignedVehicleReg: string | null;
  driverCompletionNote: string | null;
  blockerNote: string | null;
  returnReason: string | null;
  rejectionReason: string | null;
  internalNotes: string | null;
  idempotencyKey: string | null;
  submittedAt: Date;
  reviewedAt: Date | null;
  assignedAt: Date | null;
  startedAt: Date | null;
  submittedVerifyAt: Date | null;
  resolvedAt: Date | null;
  rejectedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MemHistory {
  id: string;
  tenantId: string;
  complaintId: string;
  previousStatus: ComplaintStatus | null;
  newStatus: ComplaintStatus;
  statusLabel: string;
  tone: string;
  description: string;
  reason: string | null;
  actorId: string | null;
  actorName: string;
  actorRole: UserRole;
  createdAt: Date;
}

export interface MemEvidence {
  id: string;
  tenantId: string;
  complaintId: string | null;
  uploadedById: string;
  kind: EvidenceKind;
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  metaText: string | null;
  createdAt: Date;
}

export interface MemFeedback {
  id: string;
  tenantId: string;
  complaintId: string;
  citizenId: string;
  rating: FeedbackRating;
  comment: string;
  submittedAt: Date;
}

export interface MemAuditLog {
  id: string;
  tenantId: string;
  actorId: string | null;
  actorLabel: string;
  action: string;
  targetEntity: string;
  summary: string;
  tone: string;
  reason: string | null;
  requestId: string | null;
  createdAt: Date;
}

export function createInMemoryStore() {
  const tenantId = '11111111-1111-4111-8111-111111111111';
  const tenantBId = '22222222-2222-4222-8222-222222222222';
  const passwordHash = bcrypt.hashSync('password123', 4);

  const tenants: MemTenant[] = [
    {
      id: tenantId,
      slug: 'nmc-nashik',
      name: 'Nashik Municipal Corporation',
      city: 'Nashik',
      state: 'Maharashtra',
      timezone: 'Asia/Kolkata',
      status: 'ACTIVE',
    },
    {
      id: tenantBId,
      slug: 'pmc-pune',
      name: 'Pune Municipal Corporation',
      city: 'Pune',
      state: 'Maharashtra',
      timezone: 'Asia/Kolkata',
      status: 'ACTIVE',
    },
  ];

  const citizenAId = 'aaaa1111-1111-4111-8111-111111111111';
  const citizenBId = 'bbbb1111-1111-4111-8111-111111111111';
  const driverAId = 'dddd1111-1111-4111-8111-111111111111';
  const driverBId = 'dddd2222-2222-4222-8222-222222222222';
  const driverInactiveId = 'dddd3333-3333-4333-8333-333333333333';
  const supervisorId = 'eeee1111-1111-4111-8111-111111111111';
  const adminId = 'ffff1111-1111-4111-8111-111111111111';
  const tenantBCitizenId = '99991111-1111-4111-8111-111111111111';

  const now = new Date();
  const users: MemUser[] = [
    {
      id: citizenAId,
      tenantId,
      name: 'Priya Deshmukh',
      email: 'priya@nashik.example',
      phone: '+919823011204',
      passwordHash,
      role: 'CITIZEN',
      scope: 'Ward 04 · Ramkund Gate',
      driverCode: null,
      vehicleNumber: null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: citizenBId,
      tenantId,
      name: 'Amit Joshi',
      email: 'amit@nashik.example',
      phone: '+919823099999',
      passwordHash,
      role: 'CITIZEN',
      scope: 'Ward 07 · College Road',
      driverCode: null,
      vehicleNumber: null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: driverAId,
      tenantId,
      name: 'Santosh Pawar',
      email: 'santosh@nmc.gov.in',
      phone: '+919823455001',
      passwordHash,
      role: 'DRIVER',
      scope: 'DRV-104 · MH-15-GV-4821',
      driverCode: 'DRV-104',
      vehicleNumber: 'MH-15-GV-4821',
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: driverBId,
      tenantId,
      name: 'Mahesh Shinde',
      email: 'mahesh@nmc.gov.in',
      phone: '+919823455008',
      passwordHash,
      role: 'DRIVER',
      scope: 'DRV-112 · MH-15-GV-5104',
      driverCode: 'DRV-112',
      vehicleNumber: 'MH-15-GV-5104',
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: driverInactiveId,
      tenantId,
      name: 'Vikram More',
      email: 'vikram@nmc.gov.in',
      phone: '+919823455015',
      passwordHash,
      role: 'DRIVER',
      scope: 'DRV-109 · Unassigned',
      driverCode: 'DRV-109',
      vehicleNumber: null,
      status: 'INACTIVE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: supervisorId,
      tenantId,
      name: 'Rajesh Kulkarni',
      email: 'rajesh@nmc.gov.in',
      phone: '+919822144010',
      passwordHash,
      role: 'SUPERVISOR',
      scope: 'Zone A (Wards 01–12)',
      driverCode: null,
      vehicleNumber: null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: adminId,
      tenantId,
      name: 'Sunita Jadhav',
      email: 'sunita@nmc.gov.in',
      phone: '+919822090001',
      passwordHash,
      role: 'ADMIN',
      scope: 'Municipal Admin · NMC',
      driverCode: null,
      vehicleNumber: null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: tenantBCitizenId,
      tenantId: tenantBId,
      name: 'Pune Citizen',
      email: 'citizen@pune.example',
      phone: '+919800000001',
      passwordHash,
      role: 'CITIZEN',
      scope: 'Ward 01 · Pune',
      driverCode: null,
      vehicleNumber: null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const wardId = '33331111-1111-4111-8111-111111111111';
  const areaId = '44441111-1111-4111-8111-111111111111';
  const wards: MemWard[] = [
    {
      id: wardId,
      tenantId,
      code: 'Ward 04',
      name: 'Panchavati',
      zone: 'Zone A',
      status: 'ACTIVE',
      areas: [{ id: areaId, tenantId, wardId, name: 'Ramkund Gate', status: 'ACTIVE' }],
    },
  ];

  const categories: MemCategory[] = [
    {
      id: '55551111-1111-4111-8111-111111111111',
      tenantId,
      key: 'overflow',
      label: 'Overflowing Community Bin',
      defaultWasteType: 'DRY',
      description: null,
      status: 'ACTIVE',
    },
    {
      id: '55552222-2222-4222-8222-222222222222',
      tenantId,
      key: 'legacy',
      label: 'Inactive Category',
      defaultWasteType: 'DRY',
      description: null,
      status: 'INACTIVE',
    },
  ];

  const activeVehicleId = '66661111-1111-4111-8111-111111111111';
  const maintVehicleId = '66662222-2222-4222-8222-222222222222';
  const vehicles: MemVehicle[] = [
    {
      id: activeVehicleId,
      tenantId,
      registration: 'MH-15-GV-4821',
      type: 'Tipper Truck',
      zone: 'Zone A',
      status: 'ACTIVE',
    },
    {
      id: maintVehicleId,
      tenantId,
      registration: 'MH-15-GV-3910',
      type: 'Tipper Truck',
      zone: 'Zone A',
      status: 'MAINTENANCE',
    },
  ];

  const sessions: MemSession[] = [];
  const complaints: MemComplaint[] = [];
  const history: MemHistory[] = [];
  const evidences: MemEvidence[] = [];
  const feedbacks: MemFeedback[] = [];
  const auditLogs: MemAuditLog[] = [];
  const notifications: Array<Record<string, unknown>> = [];
  const assignments: Array<{
    id: string;
    tenantId: string;
    complaintId: string;
    driverId: string;
    vehicleId: string;
    assignedById: string;
    status: AssignmentStatus;
    reason: string | null;
    assignedAt: Date;
    endedAt: Date | null;
  }> = [];

  const fileBuffers = new Map<string, Buffer>();

  return {
    ids: {
      tenantId,
      tenantBId,
      citizenAId,
      citizenBId,
      driverAId,
      driverBId,
      driverInactiveId,
      supervisorId,
      adminId,
      tenantBCitizenId,
      wardId,
      areaId,
      activeVehicleId,
      maintVehicleId,
    },
    tenants,
    users,
    sessions,
    wards,
    categories,
    vehicles,
    complaints,
    history,
    evidences,
    feedbacks,
    auditLogs,
    notifications,
    assignments,
    fileBuffers,
    uuid: () => crypto.randomUUID(),
  };
}
