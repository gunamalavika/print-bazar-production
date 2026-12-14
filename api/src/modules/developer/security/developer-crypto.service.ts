import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

export interface EncryptedSecret {
  ciphertext: string;
  iv: string;
  authTag: string;
}

export interface GeneratedApiCredential {
  keyId: string;
  keyPrefix: string;
  secret: string;
  encrypted: EncryptedSecret;
}

@Injectable()
export class DeveloperCryptoService {
  private readonly logger = new Logger(DeveloperCryptoService.name);
  private cachedMasterKey: Buffer | null = null;

  /**
   * Resolves a 32-byte AES-256-GCM master key from DEVELOPER_MASTER_KEY outside the database.
   * In non-production environments without DEVELOPER_MASTER_KEY, derives a deterministic dev-only key.
   */
  private getMasterKey(): Buffer {
    if (this.cachedMasterKey) {
      return this.cachedMasterKey;
    }

    const raw = (process.env.DEVELOPER_MASTER_KEY || '').trim();
    if (raw) {
      let keyBuf: Buffer;
      if (/^[0-9a-fA-F]{64}$/.test(raw)) {
        keyBuf = Buffer.from(raw, 'hex');
      } else {
        const decoded = Buffer.from(raw, 'base64');
        keyBuf = decoded.length === 32 ? decoded : crypto.createHash('sha256').update(raw, 'utf8').digest();
      }
      this.cachedMasterKey = keyBuf;
      return keyBuf;
    }

    if (process.env.NODE_ENV === 'production') {
      throw new InternalServerErrorException(
        'DEVELOPER_MASTER_KEY environment variable is required in production for credential encryption.',
      );
    }

    this.logger.warn(
      'DEVELOPER_MASTER_KEY is not set; using ephemeral development-only master key. Set a 32-byte hex/base64 DEVELOPER_MASTER_KEY in production.',
    );
    const devSeed = process.env.JWT_SECRET || 'print-bazzar-2-dev-only-master-key-do-not-use-in-prod';
    this.cachedMasterKey = crypto.createHash('sha256').update(`pb-dev-master:${devSeed}`, 'utf8').digest();
    return this.cachedMasterKey;
  }

  encryptSecret(plaintext: string): EncryptedSecret {
    const key = this.getMasterKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return {
      ciphertext: encrypted.toString('base64'),
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
    };
  }

  decryptSecret(encrypted: EncryptedSecret): string {
    const key = this.getMasterKey();
    const iv = Buffer.from(encrypted.iv, 'base64');
    const authTag = Buffer.from(encrypted.authTag, 'base64');
    const ciphertext = Buffer.from(encrypted.ciphertext, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString('utf8');
  }

  generateApiCredential(environment: 'PRODUCTION' | 'SANDBOX'): GeneratedApiCredential {
    const envPrefix = environment === 'SANDBOX' ? 'pb_test_' : 'pb_live_';
    const keyId = `${envPrefix}${crypto.randomBytes(16).toString('hex')}`;
    const keyPrefix = keyId.slice(0, 14);
    const secret = `pbs_${crypto.randomBytes(32).toString('base64url')}`;
    const encrypted = this.encryptSecret(secret);
    return { keyId, keyPrefix, secret, encrypted };
  }

  /**
   * Canonical Signing Format (Developer Platform V1.0):
   *   HTTP_METHOD + "\n" +
   *   REQUEST_PATH + "\n" +
   *   SORTED_QUERY_STRING + "\n" +
   *   X_TIMESTAMP + "\n" +
   *   X_NONCE + "\n" +
   *   SHA256_HEX(RAW_BODY)
   */
  buildCanonicalQueryString(rawQuery: string | undefined): string {
    if (!rawQuery) return '';
    const params = new URLSearchParams(rawQuery);
    const entries = Array.from(params.entries()).sort(([kA, vA], [kB, vB]) => {
      if (kA === kB) return vA.localeCompare(vB);
      return kA.localeCompare(kB);
    });
    return entries
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
  }

  hashBody(rawBody: Buffer | string | undefined): string {
    const buf =
      rawBody === undefined || rawBody === null
        ? Buffer.alloc(0)
        : Buffer.isBuffer(rawBody)
          ? rawBody
          : Buffer.from(rawBody, 'utf8');
    return crypto.createHash('sha256').update(buf).digest('hex');
  }

  buildCanonicalString(input: {
    method: string;
    path: string;
    queryString?: string;
    timestamp: string;
    nonce: string;
    rawBody?: Buffer | string;
  }): string {
    const method = input.method.toUpperCase();
    const cleanPath = (input.path || '/').split('?')[0];
    const canonicalQuery = this.buildCanonicalQueryString(input.queryString);
    const bodyHash = this.hashBody(input.rawBody);
    return [method, cleanPath, canonicalQuery, input.timestamp, input.nonce, bodyHash].join('\n');
  }

  computeHmacSignature(secret: string, canonicalString: string): string {
    return crypto.createHmac('sha256', secret).update(canonicalString, 'utf8').digest('hex');
  }

  verifyHmacSignature(secret: string, canonicalString: string, providedSignature: string): boolean {
    if (!providedSignature || !/^[0-9a-fA-F]{64}$/.test(providedSignature)) {
      return false;
    }
    const expected = this.computeHmacSignature(secret, canonicalString);
    const expectedBuf = Buffer.from(expected, 'hex');
    const providedBuf = Buffer.from(providedSignature.toLowerCase(), 'hex');
    if (expectedBuf.length !== providedBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  }

  hashIdentifier(identifier: string): string {
    const key = this.getMasterKey();
    return crypto
      .createHmac('sha256', key)
      .update(`id:${identifier.trim().toLowerCase()}`, 'utf8')
      .digest('hex');
  }

  generateOtp(): { otp: string; salt: string; hash: string } {
    const otpInt = crypto.randomInt(100000, 1000000);
    const otp = String(otpInt);
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = this.hashOtp(otp, salt);
    return { otp, salt, hash };
  }

  hashOtp(otp: string, salt: string): string {
    const key = this.getMasterKey();
    return crypto.createHmac('sha256', key).update(`otp:${salt}:${otp.trim()}`, 'utf8').digest('hex');
  }

  verifyOtpHash(otp: string, salt: string, storedHash: string): boolean {
    const computed = this.hashOtp(otp, salt);
    const a = Buffer.from(computed, 'hex');
    const b = Buffer.from(storedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  generateOpaqueToken(prefix = 'pbc_'): { token: string; tokenHash: string } {
    const token = `${prefix}${crypto.randomBytes(32).toString('base64url')}`;
    const tokenHash = crypto.createHash('sha256').update(token, 'utf8').digest('hex');
    return { token, tokenHash };
  }

  hashOpaqueToken(token: string): string {
    return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
  }
}
