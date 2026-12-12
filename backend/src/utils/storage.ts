import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { env } from '../config/env';
import { prisma } from '../config/database';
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

const localStorage = new LocalPrivateStorageProvider();
const databasePrefix = 'db:';

const databaseStorage: StorageProvider = {
  async save({ buffer }) {
    const storageKey = `${databasePrefix}${crypto.randomUUID()}`;
    await prisma.evidenceBlob.create({ data: { storageKey, bytes: new Uint8Array(buffer) } });
    return storageKey;
  },
  async read(storageKey) {
    const record = await prisma.evidenceBlob.findUniqueOrThrow({ where: { storageKey } });
    return Buffer.from(record.bytes);
  },
  async remove(storageKey) {
    await prisma.evidenceBlob.deleteMany({ where: { storageKey } });
  },
};

function providerForKey(storageKey: string): StorageProvider {
  return storageKey.startsWith(databasePrefix) ? databaseStorage : localStorage;
}

export const storageProvider: StorageProvider = {
  save: params => (env.UPLOAD_STORAGE === 'database' ? databaseStorage : localStorage).save(params),
  read: key => providerForKey(key).read(key),
  remove: key => providerForKey(key).remove(key),
};
