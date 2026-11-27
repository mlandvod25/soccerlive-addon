import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'crypto';
import { deflateSync, inflateSync } from 'zlib';
const key = () => createHash('sha256').update(process.env.CONFIG_SECRET || 'dev-secret').digest();
export function seal(o: unknown): string {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(deflateSync(JSON.stringify(o))), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64url');
}
export function unseal(t: string): any {
  const b = Buffer.from(t, 'base64url'), d = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  return JSON.parse(inflateSync(Buffer.concat([d.update(b.subarray(28)), d.final()])).toString());
}
