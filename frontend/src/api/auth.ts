import api, { tokenStore } from './client';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'CITIZEN' | 'DRIVER' | 'SUPERVISOR' | 'ADMIN';
  scope: string;
  driverCode?: string;
  vehicleNumber?: string;
  status: 'ACTIVE' | 'INACTIVE';
  tenantId: string;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export async function loginApi(email: string, password: string): Promise<AuthResult> {
  const { data } = await api.post('/auth/login', { email, password });
  const result: AuthResult = data.data;
  tokenStore.set(result.accessToken, result.refreshToken);
  return result;
}

export async function registerApi(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<AuthResult> {
  const { data } = await api.post('/auth/register', input);
  const result: AuthResult = data.data;
  tokenStore.set(result.accessToken, result.refreshToken);
  return result;
}

export async function refreshApi(): Promise<AuthResult> {
  const refreshToken = tokenStore.getRefresh();
  if (!refreshToken) throw new Error('No refresh token stored');
  const { data } = await api.post('/auth/refresh', { refreshToken });
  const result: AuthResult = data.data;
  tokenStore.set(result.accessToken, result.refreshToken);
  return result;
}

export async function logoutApi(): Promise<void> {
  const refreshToken = tokenStore.getRefresh();
  try {
    await api.post('/auth/logout', { refreshToken });
  } finally {
    tokenStore.clear();
  }
}

export async function getMeApi(): Promise<AuthUser> {
  const { data } = await api.get('/users/me');
  return data.data.user;
}

export async function updateMeApi(input: {
  name: string;
  phone?: string;
  scope?: string;
  password?: string;
}): Promise<AuthUser> {
  const { data } = await api.patch('/users/me', input);
  return data.data.user;
}
