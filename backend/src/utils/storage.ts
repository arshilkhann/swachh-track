import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env';
import { extensionForMime } from './fileValidation';

export interface StorageProvider {
  save(params: { tenantId: string; buffer: Buffer; mimeType: string }): Promise<string>;
  read(storageKey: string): Promise<Buffer>;
  remove(storageKey: string): Promise<void>;
}

class LocalPrivateStorageProvider implements StorageProvider {
  private getSafePath(storageKey: string): string {
    const resolved = path.resolve(env.resolvedStorageDir, storageKey);
    const rootWithSep = env.resolvedStorageDir.endsWith(path.sep)
      ? env.resolvedStorageDir
      : `${env.resolvedStorageDir}${path.sep}`;
    if (!resolved.startsWith(rootWithSep)) {
      throw new Error('Invalid storage key path traversal attempt');
    }
    return resolved;
  }

  async save(params: { tenantId: string; buffer: Buffer; mimeType: string }): Promise<string> {
    const safeTenant = params.tenantId.replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${crypto.randomUUID()}${extensionForMime(params.mimeType)}`;
    const storageKey = path.join(safeTenant, fileName);
    const fullPath = this.getSafePath(storageKey);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer);
    return storageKey.replace(/\\/g, '/');
  }

  async read(storageKey: string): Promise<Buffer> {
    const fullPath = this.getSafePath(storageKey);
    return fs.readFile(fullPath);
  }

  async remove(storageKey: string): Promise<void> {
    const fullPath = this.getSafePath(storageKey);
    await fs.unlink(fullPath).catch(() => undefined);
  }
}

export const storageProvider: StorageProvider = new LocalPrivateStorageProvider();
