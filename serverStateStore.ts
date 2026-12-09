import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export type StoreAiProvider = 'gemini' | 'groq' | 'cerebras' | 'deepseek' | 'openrouter';

export interface DurableQuotaConfig {
  dailyFreeQuota: number;
  dailyProQuota: number;
  guestSessionQuota: number;
}

export interface DurableMasterFallbackState {
  provider: StoreAiProvider;
  model: string;
  apiKey: string;
  updatedAtMs: number;
  updatedByEmail: string;
}

export interface DurableUserAccessRecord {
  plan: 'free' | 'pro';
  blocked: boolean;
  email: string;
  updatedAtMs: number;
}

export interface QuotaReservation {
  actorKeys: string[];
  date: string;
  previousCounts: Record<string, number | undefined>;
}

interface PersistedServerStateFile {
  version: 1;
  sessionHmacSecret: string;
  adminEmails: string[];
  quotaConfig: DurableQuotaConfig;
  masterFallback: {
    provider: StoreAiProvider;
    model: string;
    encryptedApiKey?: string;
    updatedAtMs: number;
    updatedByEmail: string;
  };
  usageLedger: Record<string, { date: string; used: number }>;
  userAccessCache: Record<string, DurableUserAccessRecord>;
}

export function getTodayUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function normalizeEmailList(emails: string[]): string[] {
  return Array.from(
    new Set(
      emails
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item.includes('@'))
    )
  );
}

export class DurableServerStateStore {
  private readonly filePath: string;
  private state: PersistedServerStateFile;
  private loaded = false;
  private writeQueue: Promise<unknown> = Promise.resolve();

  constructor(initial: {
    baseDir: string;
    envAdminEmails: string[];
    defaultAdminEmail: string;
    initialQuotaConfig: DurableQuotaConfig;
    initialMasterFallback: DurableMasterFallbackState;
  }) {
    const customPath = (process.env.NEXORA_STATE_FILE || '').trim();
    this.filePath = customPath
      ? path.resolve(customPath)
      : path.resolve(initial.baseDir, '.nexora-state', 'server-store.json');

    const envSecret = (process.env.NEXORA_SESSION_SECRET || '').trim();
    const bootSecret = envSecret || crypto.randomBytes(32).toString('hex');
    const bootAdmins = normalizeEmailList(
      initial.envAdminEmails.length > 0 ? initial.envAdminEmails : [initial.defaultAdminEmail]
    );

    this.state = {
      version: 1,
      sessionHmacSecret: bootSecret,
      adminEmails: bootAdmins,
      quotaConfig: { ...initial.initialQuotaConfig },
      masterFallback: {
        provider: initial.initialMasterFallback.provider,
        model: initial.initialMasterFallback.model,
        updatedAtMs: initial.initialMasterFallback.updatedAtMs,
        updatedByEmail: initial.initialMasterFallback.updatedByEmail,
      },
      usageLedger: {},
      userAccessCache: {},
    };

    if (initial.initialMasterFallback.apiKey.trim()) {
      this.state.masterFallback.encryptedApiKey = this.encryptSecret(
        initial.initialMasterFallback.apiKey.trim()
      );
    }
  }

  private runLocked<T>(fn: () => Promise<T>): Promise<T> {
    const next = this.writeQueue.then(fn, fn);
    this.writeQueue = next.catch(() => {});
    return next;
  }

  private deriveKey(): Buffer {
    return crypto
      .createHash('sha256')
      .update(`nexora-store-key:${this.state.sessionHmacSecret}`)
      .digest();
  }

  private encryptSecret(plaintext: string): string {
    if (!plaintext) return '';
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.deriveKey(), iv);
    const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
  }

  private decryptSecret(payload: string | undefined): string {
    if (!payload) return '';
    const parts = payload.split(':');
    if (parts.length !== 3) return '';
    try {
      const iv = Buffer.from(parts[0], 'hex');
      const tag = Buffer.from(parts[1], 'hex');
      const enc = Buffer.from(parts[2], 'hex');
      const decipher = crypto.createDecipheriv('aes-256-gcm', this.deriveKey(), iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
    } catch {
      return '';
    }
  }

  private async persistToDisk(): Promise<void> {
    try {
      const dir = path.dirname(this.filePath);
      await fs.mkdir(dir, { recursive: true, mode: 0o700 });
      const tmpPath = `${this.filePath}.tmp.${process.pid}`;
      await fs.writeFile(tmpPath, JSON.stringify(this.state, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
      await fs.rename(tmpPath, this.filePath);
    } catch {
      // Keep running in memory if host filesystem is read-only
    }
  }

  async init(envOverrides: {
    envAdminEmails: string[];
    envFallbackKey: string;
    envFallbackProvider: StoreAiProvider;
    envFallbackModel: string;
  }): Promise<void> {
    await this.runLocked(async () => {
      if (this.loaded) return;
      this.loaded = true;
      try {
        const raw = await fs.readFile(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<PersistedServerStateFile>;
        if (parsed && typeof parsed === 'object') {
          const envSecret = (process.env.NEXORA_SESSION_SECRET || '').trim();
          if (!envSecret && typeof parsed.sessionHmacSecret === 'string' && parsed.sessionHmacSecret.length >= 32) {
            this.state.sessionHmacSecret = parsed.sessionHmacSecret;
          }

          if (Array.isArray(parsed.adminEmails) && parsed.adminEmails.length > 0) {
            const mergedAdmins = normalizeEmailList([
              ...parsed.adminEmails.map((item) => String(item || '')),
              ...envOverrides.envAdminEmails,
            ]);
            if (mergedAdmins.length > 0) {
              this.state.adminEmails = mergedAdmins;
            }
          }

          if (parsed.quotaConfig && typeof parsed.quotaConfig === 'object') {
            const qc = parsed.quotaConfig;
            if (typeof qc.dailyFreeQuota === 'number' && qc.dailyFreeQuota >= 1) {
              this.state.quotaConfig.dailyFreeQuota = Math.min(10000, Math.round(qc.dailyFreeQuota));
            }
            if (typeof qc.dailyProQuota === 'number' && qc.dailyProQuota >= 1) {
              this.state.quotaConfig.dailyProQuota = Math.min(100000, Math.round(qc.dailyProQuota));
            }
            if (typeof qc.guestSessionQuota === 'number' && qc.guestSessionQuota >= 1) {
              this.state.quotaConfig.guestSessionQuota = Math.min(1000, Math.round(qc.guestSessionQuota));
            }
          }

          if (parsed.masterFallback && typeof parsed.masterFallback === 'object') {
            const mf = parsed.masterFallback;
            const prov: StoreAiProvider =
              mf.provider === 'groq' ||
              mf.provider === 'cerebras' ||
              mf.provider === 'deepseek' ||
              mf.provider === 'openrouter'
                ? mf.provider
                : 'gemini';
            this.state.masterFallback = {
              provider: prov,
              model: typeof mf.model === 'string' && mf.model.trim() ? mf.model.trim() : this.state.masterFallback.model,
              encryptedApiKey: typeof mf.encryptedApiKey === 'string' ? mf.encryptedApiKey : undefined,
              updatedAtMs: Number(mf.updatedAtMs || 0),
              updatedByEmail: typeof mf.updatedByEmail === 'string' ? mf.updatedByEmail : '',
            };
          }

          if (parsed.usageLedger && typeof parsed.usageLedger === 'object') {
            const today = getTodayUtcDateKey();
            for (const [k, v] of Object.entries(parsed.usageLedger)) {
              if (v && typeof v === 'object' && v.date === today && typeof v.used === 'number' && v.used >= 0) {
                this.state.usageLedger[k] = { date: today, used: Math.round(v.used) };
              }
            }
          }

          if (parsed.userAccessCache && typeof parsed.userAccessCache === 'object') {
            for (const [uid, rec] of Object.entries(parsed.userAccessCache)) {
              if (rec && typeof rec === 'object') {
                this.state.userAccessCache[uid] = {
                  plan: rec.plan === 'pro' ? 'pro' : 'free',
                  blocked: Boolean(rec.blocked),
                  email: typeof rec.email === 'string' ? rec.email : '',
                  updatedAtMs: Number(rec.updatedAtMs || 0),
                };
              }
            }
          }
        }
      } catch {
        // First run or missing state file — persist initial snapshot
      }

      // If env explicitly provides shared fallback key and none is persisted yet, seed it
      if (envOverrides.envFallbackKey.trim() && !this.state.masterFallback.encryptedApiKey) {
        this.state.masterFallback.provider = envOverrides.envFallbackProvider;
        this.state.masterFallback.model = envOverrides.envFallbackModel;
        this.state.masterFallback.encryptedApiKey = this.encryptSecret(envOverrides.envFallbackKey.trim());
      }

      await this.persistToDisk();
    });
  }

  getSessionSecret(): string {
    return this.state.sessionHmacSecret;
  }

  getAdminEmails(): string[] {
    return [...this.state.adminEmails];
  }

  isAdminEmail(email: string): boolean {
    const clean = email.trim().toLowerCase();
    return Boolean(clean && this.state.adminEmails.includes(clean));
  }

  getQuotaConfig(): DurableQuotaConfig {
    return { ...this.state.quotaConfig };
  }

  getMasterFallback(): DurableMasterFallbackState {
    return {
      provider: this.state.masterFallback.provider,
      model: this.state.masterFallback.model,
      apiKey: this.decryptSecret(this.state.masterFallback.encryptedApiKey),
      updatedAtMs: this.state.masterFallback.updatedAtMs,
      updatedByEmail: this.state.masterFallback.updatedByEmail,
    };
  }

  getUserAccessRecord(uid: string): DurableUserAccessRecord | null {
    const rec = this.state.userAccessCache[uid];
    return rec ? { ...rec } : null;
  }

  async setUserAccessRecord(
    uid: string,
    record: { plan?: 'free' | 'pro'; blocked?: boolean; email?: string }
  ): Promise<DurableUserAccessRecord> {
    return this.runLocked(async () => {
      const prev = this.state.userAccessCache[uid];
      const next: DurableUserAccessRecord = {
        plan: record.plan ?? prev?.plan ?? 'free',
        blocked: record.blocked ?? prev?.blocked ?? false,
        email: (record.email ?? prev?.email ?? '').trim().toLowerCase(),
        updatedAtMs: Date.now(),
      };
      this.state.userAccessCache[uid] = next;
      await this.persistToDisk();
      return { ...next };
    });
  }

  getActorUsageCount(actorKeys: string[], today = getTodayUtcDateKey()): number {
    let maxUsed = 0;
    for (const key of actorKeys) {
      const entry = this.state.usageLedger[key];
      if (entry && entry.date === today && entry.used > maxUsed) {
        maxUsed = entry.used;
      }
    }
    return maxUsed;
  }

  async reserveQuotaSlot(params: {
    actorKeys: string[];
    limit: number;
    floorUsed?: number;
  }): Promise<
    | { reserved: true; used: number; limit: number; remaining: number; reservation: QuotaReservation }
    | { reserved: false; used: number; limit: number; remaining: 0 }
  > {
    return this.runLocked(async () => {
      const today = getTodayUtcDateKey();
      const uniqueKeys = Array.from(new Set(params.actorKeys.filter(Boolean)));
      const previousCounts: Record<string, number | undefined> = {};
      let currentUsed = Math.max(0, Math.round(params.floorUsed ?? 0));

      for (const key of uniqueKeys) {
        const entry = this.state.usageLedger[key];
        const val = entry && entry.date === today ? entry.used : 0;
        previousCounts[key] = entry && entry.date === today ? entry.used : undefined;
        if (val > currentUsed) currentUsed = val;
      }

      if (currentUsed >= params.limit) {
        return {
          reserved: false,
          used: currentUsed,
          limit: params.limit,
          remaining: 0,
        };
      }

      const nextUsed = currentUsed + 1;
      for (const key of uniqueKeys) {
        this.state.usageLedger[key] = { date: today, used: nextUsed };
      }

      if (Object.keys(this.state.usageLedger).length > 3000) {
        for (const [k, v] of Object.entries(this.state.usageLedger)) {
          if (v.date !== today) {
            delete this.state.usageLedger[k];
          }
        }
      }

      await this.persistToDisk();
      return {
        reserved: true,
        used: nextUsed,
        limit: params.limit,
        remaining: Math.max(0, params.limit - nextUsed),
        reservation: {
          actorKeys: uniqueKeys,
          date: today,
          previousCounts,
        },
      };
    });
  }

  async rollbackQuotaSlot(reservation: QuotaReservation | null): Promise<void> {
    if (!reservation) return;
    await this.runLocked(async () => {
      const today = getTodayUtcDateKey();
      if (reservation.date !== today) return;
      for (const key of reservation.actorKeys) {
        const entry = this.state.usageLedger[key];
        if (!entry || entry.date !== today) continue;
        const decremented = Math.max(0, entry.used - 1);
        this.state.usageLedger[key] = { date: today, used: decremented };
      }
      await this.persistToDisk();
    });
  }

  async updateMasterControls(params: {
    provider: StoreAiProvider;
    model: string;
    apiKey?: string;
    clearKey?: boolean;
    updatedByEmail: string;
    adminEmails?: string[];
    quotaConfig?: Partial<DurableQuotaConfig>;
  }): Promise<{
    masterFallback: DurableMasterFallbackState;
    adminEmails: string[];
    quotaConfig: DurableQuotaConfig;
  }> {
    return this.runLocked(async () => {
      this.state.masterFallback.provider = params.provider;
      this.state.masterFallback.model = params.model;
      this.state.masterFallback.updatedAtMs = Date.now();
      this.state.masterFallback.updatedByEmail = params.updatedByEmail;

      if (params.clearKey) {
        delete this.state.masterFallback.encryptedApiKey;
      } else if (typeof params.apiKey === 'string' && params.apiKey.trim()) {
        this.state.masterFallback.encryptedApiKey = this.encryptSecret(params.apiKey.trim());
      }

      if (params.quotaConfig) {
        const q = params.quotaConfig;
        if (typeof q.dailyFreeQuota === 'number' && Number.isFinite(q.dailyFreeQuota) && q.dailyFreeQuota >= 1) {
          this.state.quotaConfig.dailyFreeQuota = Math.min(10000, Math.round(q.dailyFreeQuota));
        }
        if (typeof q.dailyProQuota === 'number' && Number.isFinite(q.dailyProQuota) && q.dailyProQuota >= 1) {
          this.state.quotaConfig.dailyProQuota = Math.min(100000, Math.round(q.dailyProQuota));
        }
        if (typeof q.guestSessionQuota === 'number' && Number.isFinite(q.guestSessionQuota) && q.guestSessionQuota >= 1) {
          this.state.quotaConfig.guestSessionQuota = Math.min(1000, Math.round(q.guestSessionQuota));
        }
      }

      if (Array.isArray(params.adminEmails) && params.adminEmails.length > 0) {
        const normalized = normalizeEmailList(params.adminEmails);
        if (normalized.length > 0) {
          if (!normalized.includes(params.updatedByEmail.toLowerCase())) {
            normalized.unshift(params.updatedByEmail.toLowerCase());
          }
          this.state.adminEmails = normalized;
        }
      }

      await this.persistToDisk();
      return {
        masterFallback: this.getMasterFallback(),
        adminEmails: this.getAdminEmails(),
        quotaConfig: this.getQuotaConfig(),
      };
    });
  }
}
