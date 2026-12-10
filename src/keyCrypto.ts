export interface EncryptedKeyVault {
  version: 1;
  encrypted: true;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  updatedAt: string;
}

const DEFAULT_PBKDF2_ITERATIONS = 210000;

function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function isEncryptedKeyVault(value: unknown): value is EncryptedKeyVault {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    v.encrypted === true &&
    v.version === 1 &&
    typeof v.saltB64 === 'string' &&
    typeof v.ivB64 === 'string' &&
    typeof v.ciphertextB64 === 'string' &&
    typeof v.iterations === 'number'
  );
}

export function isWebCryptoAvailable(): boolean {
  return Boolean(
    typeof globalThis !== 'undefined' &&
      globalThis.crypto &&
      typeof globalThis.crypto.subtle?.encrypt === 'function' &&
      typeof globalThis.crypto.subtle?.deriveKey === 'function'
  );
}

async function deriveAesKeyFromPin(
  pin: string,
  salt: Uint8Array,
  iterations: number,
  usage: 'encrypt' | 'decrypt'
): Promise<CryptoKey> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto API is unavailable in this browser context.');
  }
  const encoder = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    [usage]
  );
}

export async function encryptStringWithPin(
  plaintext: string,
  pin: string
): Promise<EncryptedKeyVault> {
  const normalizedPin = pin.trim();
  if (normalizedPin.length < 4) {
    throw new Error('Security PIN must be at least 4 characters long.');
  }

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const aesKey = await deriveAesKeyFromPin(
    normalizedPin,
    salt,
    DEFAULT_PBKDF2_ITERATIONS,
    'encrypt'
  );

  const encoded = new TextEncoder().encode(plaintext);
  const encryptedBuffer = await globalThis.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
    },
    aesKey,
    encoded
  );

  return {
    version: 1,
    encrypted: true,
    kdf: 'PBKDF2-SHA256',
    iterations: DEFAULT_PBKDF2_ITERATIONS,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(encryptedBuffer)),
    updatedAt: new Date().toISOString(),
  };
}

export async function decryptStringWithPin(
  vault: EncryptedKeyVault,
  pin: string
): Promise<string> {
  const normalizedPin = pin.trim();
  if (!normalizedPin) {
    throw new Error('Enter your Security PIN to unlock saved API keys.');
  }

  try {
    const salt = base64ToBytes(vault.saltB64);
    const iv = base64ToBytes(vault.ivB64);
    const ciphertext = base64ToBytes(vault.ciphertextB64);
    const iterations = Math.max(100000, Number(vault.iterations) || DEFAULT_PBKDF2_ITERATIONS);

    const aesKey = await deriveAesKeyFromPin(normalizedPin, salt, iterations, 'decrypt');
    const decryptedBuffer = await globalThis.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
      },
      aesKey,
      toArrayBuffer(ciphertext)
    );

    return new TextDecoder().decode(decryptedBuffer);
  } catch {
    throw new Error('Incorrect Security PIN or corrupted encrypted key vault.');
  }
}

export interface BrowserKeystoreVault {
  version: 2;
  encrypted: true;
  mode: 'browser-keystore';
  ivB64: string;
  ciphertextB64: string;
  updatedAt: string;
}

const KEYSTORE_DB_NAME = 'nexora_secure_keystore_v1';
const KEYSTORE_STORE_NAME = 'wrapping_keys';
const KEYSTORE_RECORD_ID = 'admin_vault_aes_gcm';

export function isBrowserKeystoreVault(value: unknown): value is BrowserKeystoreVault {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    v.encrypted === true &&
    v.version === 2 &&
    v.mode === 'browser-keystore' &&
    typeof v.ivB64 === 'string' &&
    typeof v.ciphertextB64 === 'string'
  );
}

function openKeystoreDatabase(): Promise<IDBDatabase | null> {
  if (typeof globalThis === 'undefined' || !('indexedDB' in globalThis) || !globalThis.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB.open(KEYSTORE_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(KEYSTORE_STORE_NAME)) {
          db.createObjectStore(KEYSTORE_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readKeyFromDb(db: IDBDatabase): Promise<CryptoKey | null> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(KEYSTORE_STORE_NAME, 'readonly');
      const store = tx.objectStore(KEYSTORE_STORE_NAME);
      const req = store.get(KEYSTORE_RECORD_ID);
      req.onsuccess = () => {
        const val = req.result;
        resolve(val && typeof val === 'object' ? (val as CryptoKey) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function writeKeyToDb(db: IDBDatabase, key: CryptoKey): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(KEYSTORE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(KEYSTORE_STORE_NAME);
      const req = store.put(key, KEYSTORE_RECORD_ID);
      req.onsuccess = () => resolve(true);
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function getOrCreateBrowserCryptoKey(createIfMissing: boolean): Promise<CryptoKey | null> {
  if (!isWebCryptoAvailable()) return null;
  const db = await openKeystoreDatabase();
  if (!db) return null;
  try {
    const existing = await readKeyFromDb(db);
    if (existing) {
      return existing;
    }
    if (!createIfMissing) {
      return null;
    }
    const created = await globalThis.crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    const saved = await writeKeyToDb(db, created);
    return saved ? created : null;
  } catch {
    return null;
  } finally {
    try {
      db.close();
    } catch {
      // ignore close errors
    }
  }
}

export async function encryptStringWithBrowserKeystore(
  plaintext: string
): Promise<BrowserKeystoreVault | null> {
  const aesKey = await getOrCreateBrowserCryptoKey(true);
  if (!aesKey) return null;
  try {
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plaintext);
    const encryptedBuffer = await globalThis.crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
      },
      aesKey,
      encoded
    );
    return {
      version: 2,
      encrypted: true,
      mode: 'browser-keystore',
      ivB64: bytesToBase64(iv),
      ciphertextB64: bytesToBase64(new Uint8Array(encryptedBuffer)),
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function decryptStringWithBrowserKeystore(
  vault: BrowserKeystoreVault
): Promise<string> {
  const aesKey = await getOrCreateBrowserCryptoKey(false);
  if (!aesKey) {
    throw new Error('Browser keystore key is unavailable; re-enter your API keys in Settings.');
  }
  try {
    const iv = base64ToBytes(vault.ivB64);
    const ciphertext = base64ToBytes(vault.ciphertextB64);
    const decryptedBuffer = await globalThis.crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
      },
      aesKey,
      toArrayBuffer(ciphertext)
    );
    return new TextDecoder().decode(decryptedBuffer);
  } catch {
    throw new Error('Unable to decrypt browser keystore vault; please re-save your API keys.');
  }
}

export async function clearBrowserKeystoreKey(): Promise<void> {
  const db = await openKeystoreDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(KEYSTORE_STORE_NAME, 'readwrite');
      const req = tx.objectStore(KEYSTORE_STORE_NAME).delete(KEYSTORE_RECORD_ID);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  try {
    db.close();
  } catch {
    // ignore
  }
}

export interface CloudUserKeyVaultEnvelope {
  version: 3;
  encrypted: true;
  mode: 'firebase-uid-aes-gcm';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  keyCount: number;
  updatedAtMs: number;
}

const CLOUD_VAULT_PBKDF2_ITERATIONS = 120000;

export function isCloudUserKeyVaultEnvelope(value: unknown): value is CloudUserKeyVaultEnvelope {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    v.encrypted === true &&
    v.version === 3 &&
    v.mode === 'firebase-uid-aes-gcm' &&
    typeof v.saltB64 === 'string' &&
    typeof v.ivB64 === 'string' &&
    typeof v.ciphertextB64 === 'string'
  );
}

export async function encryptVaultForFirebaseUser(
  plaintext: string,
  uid: string,
  keyCount: number
): Promise<CloudUserKeyVaultEnvelope> {
  const cleanUid = uid.trim();
  if (!cleanUid) {
    throw new Error('Firebase user UID is required for cloud vault encryption.');
  }
  if (!isWebCryptoAvailable()) {
    throw new Error('Web Crypto API is unavailable in this browser context.');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const secretMaterial = `nexora-cloud-vault-v3::${cleanUid}`;
  const aesKey = await deriveAesKeyFromPin(
    secretMaterial,
    salt,
    CLOUD_VAULT_PBKDF2_ITERATIONS,
    'encrypt'
  );
  const encoded = new TextEncoder().encode(plaintext);
  const encryptedBuffer = await globalThis.crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
    },
    aesKey,
    encoded
  );
  return {
    version: 3,
    encrypted: true,
    mode: 'firebase-uid-aes-gcm',
    kdf: 'PBKDF2-SHA256',
    iterations: CLOUD_VAULT_PBKDF2_ITERATIONS,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    ciphertextB64: bytesToBase64(new Uint8Array(encryptedBuffer)),
    keyCount: Math.max(0, Math.round(keyCount)),
    updatedAtMs: Date.now(),
  };
}

export async function decryptVaultForFirebaseUser(
  envelope: Partial<CloudUserKeyVaultEnvelope>,
  uid: string
): Promise<string> {
  const cleanUid = uid.trim();
  if (!cleanUid) {
    throw new Error('Firebase user UID is required to unlock cloud vault.');
  }
  if (
    !envelope ||
    envelope.mode !== 'firebase-uid-aes-gcm' ||
    !envelope.saltB64 ||
    !envelope.ivB64 ||
    !envelope.ciphertextB64
  ) {
    throw new Error('Invalid cloud key vault envelope.');
  }
  const salt = base64ToBytes(envelope.saltB64);
  const iv = base64ToBytes(envelope.ivB64);
  const ciphertext = base64ToBytes(envelope.ciphertextB64);
  const iterations = Math.max(50000, Number(envelope.iterations) || CLOUD_VAULT_PBKDF2_ITERATIONS);
  const secretMaterial = `nexora-cloud-vault-v3::${cleanUid}`;
  const aesKey = await deriveAesKeyFromPin(secretMaterial, salt, iterations, 'decrypt');
  const decryptedBuffer = await globalThis.crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(iv),
    },
    aesKey,
    toArrayBuffer(ciphertext)
  );
  return new TextDecoder().decode(decryptedBuffer);
}

const MIRROR_DB_NAME = 'nexora_persistent_vault_mirror_v1';
const MIRROR_STORE_NAME = 'vault_mirror';
const MIRROR_RECORD_ID = 'keys_snapshot_v1';

function openMirrorDatabase(): Promise<IDBDatabase | null> {
  if (typeof globalThis === 'undefined' || !('indexedDB' in globalThis) || !globalThis.indexedDB) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = globalThis.indexedDB.open(MIRROR_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(MIRROR_STORE_NAME)) {
          db.createObjectStore(MIRROR_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function savePersistentKeysMirrorToIdb(payloadJson: string): Promise<boolean> {
  const db = await openMirrorDatabase();
  if (!db) return false;
  try {
    return await new Promise<boolean>((resolve) => {
      try {
        const tx = db.transaction(MIRROR_STORE_NAME, 'readwrite');
        const req = tx.objectStore(MIRROR_STORE_NAME).put(payloadJson, MIRROR_RECORD_ID);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

export async function loadPersistentKeysMirrorFromIdb(): Promise<string | null> {
  const db = await openMirrorDatabase();
  if (!db) return null;
  try {
    return await new Promise<string | null>((resolve) => {
      try {
        const tx = db.transaction(MIRROR_STORE_NAME, 'readonly');
        const req = tx.objectStore(MIRROR_STORE_NAME).get(MIRROR_RECORD_ID);
        req.onsuccess = () => {
          resolve(typeof req.result === 'string' && req.result.trim() ? req.result : null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

export async function clearPersistentKeysMirrorFromIdb(): Promise<void> {
  const db = await openMirrorDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(MIRROR_STORE_NAME, 'readwrite');
      const req = tx.objectStore(MIRROR_STORE_NAME).delete(MIRROR_RECORD_ID);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
  try {
    db.close();
  } catch {
    // ignore
  }
}

