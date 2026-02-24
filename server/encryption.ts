import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const SALT = 'venuevue-field-encryption-v1';
const ENCRYPTED_PREFIX = 'enc:v1:';

let derivedKey: Buffer | null = null;

function getDerivedKey(): Buffer | null {
  if (derivedKey) return derivedKey;
  const secret = process.env.ENCRYPTION_KEY;
  if (!secret) return null;
  derivedKey = crypto.scryptSync(secret, SALT, 32);
  return derivedKey;
}

export function isEncryptionEnabled(): boolean {
  return !!process.env.ENCRYPTION_KEY;
}

export function encrypt(plaintext: string): string {
  const key = getDerivedKey();
  if (!key) return plaintext;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const combined = Buffer.concat([iv, authTag, encrypted]);
  return ENCRYPTED_PREFIX + combined.toString('base64');
}

export function decrypt(ciphertext: string): string {
  if (!ciphertext.startsWith(ENCRYPTED_PREFIX)) {
    return ciphertext;
  }

  const key = getDerivedKey();
  if (!key) return ciphertext;

  try {
    const raw = ciphertext.slice(ENCRYPTED_PREFIX.length);
    const combined = Buffer.from(raw, 'base64');
    const iv = combined.subarray(0, IV_LENGTH);
    const authTag = combined.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
    const encrypted = combined.subarray(IV_LENGTH + AUTH_TAG_LENGTH);
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (err) {
    console.error('[Encryption] Decryption failed, returning ciphertext as-is:', (err as Error).message);
    return ciphertext;
  }
}

export function encryptIfEnabled(value: string | null | undefined): string | null | undefined {
  if (value == null) return value;
  return encrypt(value);
}

export function decryptIfNeeded(value: string | null | undefined): string | null | undefined {
  if (value == null) return value;
  return decrypt(value);
}
