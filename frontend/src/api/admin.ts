import api from './client';
import { UserAccount, UserRole } from '../types';

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  scope: string;
  driverCode?: string;
  vehicleNumber?: string;
  status: 'ACTIVE' | 'INACTIVE';
  tenantId: string;
  createdAt?: string;
}

function mapUser(u: ApiUser): UserAccount {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    password: '', // never expose real hash to frontend
    role: u.role,
    scope: u.scope,
    driverCode: u.driverCode,
    vehicleNumber: u.vehicleNumber,
    status: u.status,
  };
}

export async function listAdminUsersApi(params?: {
  role?: string;
  status?: string;
}): Promise<UserAccount[]> {
  const { data } = await api.get('/admin/users', { params });
  return (data.data.users as ApiUser[]).map(mapUser);
}

export async function createStaffUserApi(input: {
  name: string;
  email: string;
  role: UserRole;
  scope: string;
  phone?: string;
  vehicleNumber?: string;
  password?: string;
}): Promise<UserAccount> {
  const { data } = await api.post('/admin/users', input);
  return mapUser(data.data.user);
}

export async function updateUserRoleApi(
  userId: string,
  input: { role: UserRole; scope: string }
): Promise<UserAccount> {
  const { data } = await api.patch(`/admin/users/${userId}/role`, input);
  return mapUser(data.data.user);
}

export async function updateUserStatusApi(
  userId: string,
  status: 'ACTIVE' | 'INACTIVE'
): Promise<UserAccount> {
  const { data } = await api.patch(`/admin/users/${userId}/status`, { status });
  return mapUser(data.data.user);
}
