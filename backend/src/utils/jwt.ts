import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface AccessTokenPayload {
  sub: string;
  tenantId: string;
  typ: 'access';
}

export function signAccessToken(payload: { userId: string; tenantId: string }): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(
    {
      sub: payload.userId,
      tenantId: payload.tenantId,
      typ: 'access',
    } satisfies AccessTokenPayload,
    env.JWT_ACCESS_SECRET,
    options
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  if (!decoded || typeof decoded.sub !== 'string' || typeof decoded.tenantId !== 'string' || decoded.typ !== 'access') {
    throw new Error('Invalid access token claims');
  }
  return decoded;
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}
