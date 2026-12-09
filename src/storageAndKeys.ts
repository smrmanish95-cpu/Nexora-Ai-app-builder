import {
  ALL_AI_PROVIDERS,
  DEFAULT_CEREBRAS_MODEL,
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  DEFAULT_OPENROUTER_MODEL,
  DEFAULT_POLLINATIONS_MODEL,
  DEFAULT_PUTER_MODEL,
  isUsableApiKeyString,
  type AiProvider,
  type GeneratorPreset,
} from './aiProviders';
import {
  type FirebaseWebConfig,
  PROVISIONED_FIREBASE_CONFIG,
  getTodayQuotaDateKey,
} from './firebaseClient';
import {
  type EncryptedKeyVault,
  isBrowserKeystoreVault,
  isEncryptedKeyVault,
} from './keyCrypto';
import { type SupabaseConfig } from './supabaseClient';
import { type PlatformTarget, type ProjectFiles } from './templates';

export type BackendDatabaseTarget = 'none' | 'firebase' | 'supabase' | 'both';

export interface ServerEnvProvidersStatus {
  gemini: boolean;
  groq: boolean;
  cerebras: boolean;
  deepseek: boolean;
  openrouter: boolean;
}

export interface ApiKeysConfig {
  aiProvider: AiProvider;
  geminiKey: string;
  geminiModel: string;
  geminiEnabled: boolean;
  groqKey: string;
  groqModel: string;
  groqEnabled: boolean;
  cerebrasKey: string;
  cerebrasModel: string;
  cerebrasEnabled: boolean;
  deepseekKey: string;
  deepseekModel: string;
  deepseekEnabled: boolean;
  openrouterKey: string;
  openrouterModel: string;
  openrouterEnabled: boolean;
  puterEnabled: boolean;
  pollinationsEnabled: boolean;
  autoFallback: boolean;
  fallbackProvider: AiProvider | 'auto';
  firebaseConfig: FirebaseWebConfig;
  supabaseConfig: SupabaseConfig;
  backendDatabase: BackendDatabaseTarget;
  githubToken: string;
  githubRepo: string;
  netlifyToken: string;
  vercelToken: string;
  deployProvider: 'netlify' | 'vercel';
  localApiUrl: string;
  pythonApiUrl: string;
  pythonFramework: 'fastapi' | 'flask';
  adminEmails: string;
}

export interface SavedSnapshot {
  id: string;
  name: string;
  platform: PlatformTarget;
  generatorPreset?: GeneratorPreset;
  packageId?: string;
  prompt: string;
  code: string;
  files?: ProjectFiles;
  updatedAt: string;
}

export interface ServerUsageSnapshot {
  used: number;
  limit: number | null;
  remaining: number | null;
  unlimited: boolean;
  period: 'daily' | 'session' | 'unlimited';
  role: 'admin' | 'user' | 'guest';
  plan: 'free' | 'pro' | 'guest';
  date: string;
}

export interface LocalStorageWriteResult {
  ok: boolean;
  quotaExceeded: boolean;
  errorMessage?: string;
}

export const KEYS_STORAGE_KEY = 'nexora_api_keys_v1';
export const USER_PREFS_STORAGE_KEY = 'nexora_user_prefs_v1';
export const USER_AI_PROVIDERS_STORAGE_KEY = 'nexora_cloud_ai_providers_v1';
export const SNAPSHOTS_STORAGE_KEY = 'nexora_snapshots_v1';
export const WORKSPACE_STORAGE_KEY = 'nexora_workspace_v1';
export const GUEST_USAGE_STORAGE_KEY = 'nexora_guest_usage_v1';

export const CORE_FILES = new Set([
  'index.html',
  'style.css',
  'script.js',
  'manifest.json',
]);

export const DEFAULT_FIREBASE_CONFIG: FirebaseWebConfig = {
  ...PROVISIONED_FIREBASE_CONFIG,
};

export const DEFAULT_SUPABASE_CONFIG: SupabaseConfig = {
  url: '',
  anonKey: '',
};

export const DEFAULT_KEYS: ApiKeysConfig = {
  aiProvider: 'gemini',
  geminiKey: '',
  geminiModel: DEFAULT_GEMINI_MODEL,
  geminiEnabled: true,
  groqKey: '',
  groqModel: DEFAULT_GROQ_MODEL,
  groqEnabled: true,
  cerebrasKey: '',
  cerebrasModel: DEFAULT_CEREBRAS_MODEL,
  cerebrasEnabled: true,
  deepseekKey: '',
  deepseekModel: DEFAULT_DEEPSEEK_MODEL,
  deepseekEnabled: true,
  openrouterKey: '',
  openrouterModel: DEFAULT_OPENROUTER_MODEL,
  openrouterEnabled: true,
  puterEnabled: true,
  pollinationsEnabled: true,
  autoFallback: true,
  fallbackProvider: 'auto',
  firebaseConfig: DEFAULT_FIREBASE_CONFIG,
  supabaseConfig: DEFAULT_SUPABASE_CONFIG,
  backendDatabase: 'none',
  githubToken: '',
  githubRepo: '',
  netlifyToken: '',
  vercelToken: '',
  deployProvider: 'netlify',
  localApiUrl: 'http://localhost:8000',
  pythonApiUrl: '',
  pythonFramework: 'fastapi',
  adminEmails: 'mk9045280@gmail.com',
};

export function isProviderEnabledHelper(
  provider: AiProvider,
  cfg: ApiKeysConfig
): boolean {
  switch (provider) {
    case 'gemini':
      return cfg.geminiEnabled !== false;
    case 'groq':
      return cfg.groqEnabled !== false;
    case 'cerebras':
      return cfg.cerebrasEnabled !== false;
    case 'deepseek':
      return cfg.deepseekEnabled !== false;
    case 'openrouter':
      return cfg.openrouterEnabled !== false;
    case 'puter':
      return cfg.puterEnabled !== false;
    case 'pollinations':
      return cfg.pollinationsEnabled !== false;
  }
}

export function isProviderConfiguredHelper(
  provider: AiProvider,
  cfg: ApiKeysConfig,
  opts: {
    isAdminUser?: boolean;
    serverEnvProviders: ServerEnvProvidersStatus;
  }
): boolean {
  if (!isProviderEnabledHelper(provider, cfg)) {
    return false;
  }

  switch (provider) {
    case 'gemini':
      return Boolean(isUsableApiKeyString(cfg.geminiKey) || opts.serverEnvProviders.gemini);
    case 'groq':
      return Boolean(isUsableApiKeyString(cfg.groqKey) || opts.serverEnvProviders.groq);
    case 'cerebras':
      return Boolean(isUsableApiKeyString(cfg.cerebrasKey) || opts.serverEnvProviders.cerebras);
    case 'deepseek':
      return Boolean(isUsableApiKeyString(cfg.deepseekKey) || opts.serverEnvProviders.deepseek);
    case 'openrouter':
      return Boolean(
        isUsableApiKeyString(cfg.openrouterKey) || opts.serverEnvProviders.openrouter
      );
    case 'puter':
    case 'pollinations':
      return true;
  }
}

export function getProviderSkipReasonHelper(
  provider: AiProvider,
  cfg: ApiKeysConfig
): string {
  if (!isProviderEnabledHelper(provider, cfg)) {
    return 'Disabled in Settings';
  }
  if (provider === 'puter' || provider === 'pollinations') {
    return 'Disabled in Settings';
  }
  return 'Skipped (no API key configured)';
}

export function getProviderModelLabelHelper(
  provider: AiProvider,
  cfg: ApiKeysConfig
): string {
  switch (provider) {
    case 'groq':
      return cfg.groqModel.trim() || DEFAULT_GROQ_MODEL;
    case 'cerebras':
      return cfg.cerebrasModel.trim() || DEFAULT_CEREBRAS_MODEL;
    case 'deepseek':
      return cfg.deepseekModel.trim() || DEFAULT_DEEPSEEK_MODEL;
    case 'openrouter':
      return cfg.openrouterModel.trim() || DEFAULT_OPENROUTER_MODEL;
    case 'puter':
      return DEFAULT_PUTER_MODEL;
    case 'pollinations':
      return DEFAULT_POLLINATIONS_MODEL;
    case 'gemini':
    default:
      return cfg.geminiModel.trim() || DEFAULT_GEMINI_MODEL;
  }
}

export function getFallbackPlanHelper(
  cfg: ApiKeysConfig,
  opts: {
    isAdminUser?: boolean;
    serverEnvProviders: ServerEnvProvidersStatus;
    temporarilyUnavailable?: Partial<Record<AiProvider, { untilMs: number; reason: string }>>;
    nowMs?: number;
  }
): {
  runnable: AiProvider[];
  skipped: Array<{ provider: AiProvider; model: string; reason: string }>;
} {
  const nowMs = opts.nowMs ?? Date.now();
  const ordered: AiProvider[] = [];
  const pushUnique = (prov: AiProvider) => {
    if (!ordered.includes(prov)) ordered.push(prov);
  };

  pushUnique(cfg.aiProvider);
  if (cfg.autoFallback) {
    if (cfg.fallbackProvider !== 'auto') {
      pushUnique(cfg.fallbackProvider);
    }
    for (const candidate of ALL_AI_PROVIDERS) {
      pushUnique(candidate);
    }
  }

  const runnable: AiProvider[] = [];
  const skipped: Array<{ provider: AiProvider; model: string; reason: string }> = [];
  const cooldownDeferred: AiProvider[] = [];

  for (const prov of ordered) {
    const model = getProviderModelLabelHelper(prov, cfg);
    if (!isProviderConfiguredHelper(prov, cfg, opts)) {
      skipped.push({
        provider: prov,
        model,
        reason: getProviderSkipReasonHelper(prov, cfg),
      });
      continue;
    }

    const cooldown = opts.temporarilyUnavailable?.[prov];
    if (cooldown && cooldown.untilMs > nowMs) {
      cooldownDeferred.push(prov);
      skipped.push({
        provider: prov,
        model,
        reason: `Temporarily paused (${cooldown.reason})`,
      });
      continue;
    }

    runnable.push(prov);
  }

  // If every configured/enabled provider is currently in cooldown, fall back to trying the least-blocked configured list instead of deadlocking
  if (runnable.length === 0 && cooldownDeferred.length > 0) {
    for (const prov of cooldownDeferred) {
      runnable.push(prov);
      const idx = skipped.findIndex((s) => s.provider === prov);
      if (idx !== -1) skipped.splice(idx, 1);
    }
  }

  return { runnable, skipped };
}

export function getFallbackChainHelper(
  cfg: ApiKeysConfig,
  opts: {
    isAdminUser?: boolean;
    serverEnvProviders: ServerEnvProvidersStatus;
  }
): AiProvider[] {
  return getFallbackPlanHelper(cfg, opts).runnable;
}

export function readGuestSessionUsage(): { date: string; used: number } {
  const today = getTodayQuotaDateKey();
  try {
    const raw = sessionStorage.getItem(GUEST_USAGE_STORAGE_KEY);
    if (!raw) return { date: today, used: 0 };
    const parsed = JSON.parse(raw);
    if (parsed && parsed.date === today && Number.isFinite(Number(parsed.used))) {
      return { date: today, used: Math.max(0, Math.round(Number(parsed.used))) };
    }
  } catch {
    // ignore sessionStorage errors
  }
  return { date: today, used: 0 };
}

export function persistGuestSessionUsage(used: number): void {
  try {
    sessionStorage.setItem(
      GUEST_USAGE_STORAGE_KEY,
      JSON.stringify({
        date: getTodayQuotaDateKey(),
        used: Math.max(0, Math.round(used)),
      })
    );
  } catch {
    // ignore sessionStorage errors
  }
}

export function isQuotaExceededDomError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: unknown; code?: unknown; message?: unknown };
  const name = typeof e.name === 'string' ? e.name : '';
  const code = typeof e.code === 'number' ? e.code : -1;
  const msg = typeof e.message === 'string' ? e.message : '';
  return (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    code === 22 ||
    code === 1014 ||
    /quota|exceeded|storage full/i.test(msg)
  );
}

export function writeLocalStorageSafe(key: string, value: string): LocalStorageWriteResult {
  try {
    localStorage.setItem(key, value);
    return { ok: true, quotaExceeded: false };
  } catch (err: unknown) {
    const quotaExceeded = isQuotaExceededDomError(err);
    const errorMessage = quotaExceeded
      ? 'Browser storage quota exceeded (~5 MB limit). Export a ZIP/Local Drive backup, save to Cloud Firestore, or delete old snapshots/large base64 assets.'
      : err instanceof Error
        ? err.message
        : 'Browser localStorage write failed or is blocked.';
    return { ok: false, quotaExceeded, errorMessage };
  }
}

function normalizeProviderSelection(v: unknown, fallback: AiProvider = 'gemini'): AiProvider {
  if (
    v === 'gemini' ||
    v === 'groq' ||
    v === 'cerebras' ||
    v === 'deepseek' ||
    v === 'openrouter' ||
    v === 'puter' ||
    v === 'pollinations'
  ) {
    return v;
  }
  // Cleanly migrate removed paid-only/local selections to zero-cost cloud defaults
  if (v === 'local' || v === 'openai') {
    return 'puter';
  }
  return fallback;
}

export function parseKeysPayload(parsed: any): ApiKeysConfig {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_KEYS;
  const savedApiKey = String(parsed.firebaseConfig?.apiKey ?? parsed.firebaseKey ?? '').trim();
  const savedProjectId = String(parsed.firebaseConfig?.projectId ?? parsed.firebaseProjectId ?? '').trim();
  const hasSavedFirebase = Boolean(savedApiKey && savedProjectId);
  const migratedFb: FirebaseWebConfig = hasSavedFirebase
    ? {
        ...DEFAULT_FIREBASE_CONFIG,
        ...(parsed.firebaseConfig ?? {}),
        apiKey: savedApiKey,
        projectId: savedProjectId,
        firestoreDatabaseId:
          String(parsed.firebaseConfig?.firestoreDatabaseId ?? '').trim() ||
          (savedProjectId === PROVISIONED_FIREBASE_CONFIG.projectId
            ? PROVISIONED_FIREBASE_CONFIG.firestoreDatabaseId || ''
            : ''),
      }
    : { ...DEFAULT_FIREBASE_CONFIG };
  const validFallback = (v: unknown): AiProvider | 'auto' => {
    if (v === 'auto' || !v) return 'auto';
    return normalizeProviderSelection(v, 'gemini');
  };
  const validBackend = (v: unknown): BackendDatabaseTarget =>
    v === 'firebase' || v === 'supabase' || v === 'both' ? v : 'none';
  const migratedSb: SupabaseConfig = {
    ...DEFAULT_SUPABASE_CONFIG,
    ...(parsed.supabaseConfig ?? {}),
    url: typeof parsed.supabaseConfig?.url === 'string' ? parsed.supabaseConfig.url : '',
    anonKey: typeof parsed.supabaseConfig?.anonKey === 'string' ? parsed.supabaseConfig.anonKey : '',
  };

  return {
    ...DEFAULT_KEYS,
    aiProvider: normalizeProviderSelection(parsed.aiProvider, 'gemini'),
    fallbackProvider: validFallback(parsed.fallbackProvider),
    geminiKey: typeof parsed.geminiKey === 'string' ? parsed.geminiKey : '',
    geminiModel:
      typeof parsed.geminiModel === 'string' && parsed.geminiModel.trim()
        ? parsed.geminiModel.trim()
        : DEFAULT_GEMINI_MODEL,
    geminiEnabled: typeof parsed.geminiEnabled === 'boolean' ? parsed.geminiEnabled : true,
    groqKey: typeof parsed.groqKey === 'string' ? parsed.groqKey : '',
    groqModel:
      typeof parsed.groqModel === 'string' && parsed.groqModel.trim()
        ? parsed.groqModel.trim()
        : DEFAULT_GROQ_MODEL,
    groqEnabled: typeof parsed.groqEnabled === 'boolean' ? parsed.groqEnabled : true,
    cerebrasKey: typeof parsed.cerebrasKey === 'string' ? parsed.cerebrasKey : '',
    cerebrasModel:
      typeof parsed.cerebrasModel === 'string' && parsed.cerebrasModel.trim()
        ? parsed.cerebrasModel.trim()
        : DEFAULT_CEREBRAS_MODEL,
    cerebrasEnabled: typeof parsed.cerebrasEnabled === 'boolean' ? parsed.cerebrasEnabled : true,
    deepseekKey: typeof parsed.deepseekKey === 'string' ? parsed.deepseekKey : '',
    deepseekModel:
      typeof parsed.deepseekModel === 'string' && parsed.deepseekModel.trim()
        ? parsed.deepseekModel.trim()
        : DEFAULT_DEEPSEEK_MODEL,
    deepseekEnabled: typeof parsed.deepseekEnabled === 'boolean' ? parsed.deepseekEnabled : true,
    openrouterKey: typeof parsed.openrouterKey === 'string' ? parsed.openrouterKey : '',
    openrouterModel:
      typeof parsed.openrouterModel === 'string' && parsed.openrouterModel.trim()
        ? parsed.openrouterModel.trim()
        : DEFAULT_OPENROUTER_MODEL,
    openrouterEnabled:
      typeof parsed.openrouterEnabled === 'boolean' ? parsed.openrouterEnabled : true,
    puterEnabled: typeof parsed.puterEnabled === 'boolean' ? parsed.puterEnabled : true,
    pollinationsEnabled:
      typeof parsed.pollinationsEnabled === 'boolean' ? parsed.pollinationsEnabled : true,
    autoFallback: typeof parsed.autoFallback === 'boolean' ? parsed.autoFallback : true,
    firebaseConfig: migratedFb,
    supabaseConfig: migratedSb,
    backendDatabase: validBackend(parsed.backendDatabase),
    githubToken: typeof parsed.githubToken === 'string' ? parsed.githubToken : '',
    githubRepo: typeof parsed.githubRepo === 'string' ? parsed.githubRepo : '',
    netlifyToken: typeof parsed.netlifyToken === 'string' ? parsed.netlifyToken : '',
    vercelToken: typeof parsed.vercelToken === 'string' ? parsed.vercelToken : '',
    deployProvider: parsed.deployProvider === 'vercel' ? 'vercel' : 'netlify',
    localApiUrl:
      typeof parsed.localApiUrl === 'string'
        ? parsed.localApiUrl.trim()
        : DEFAULT_KEYS.localApiUrl,
    pythonApiUrl: typeof parsed.pythonApiUrl === 'string' ? parsed.pythonApiUrl.trim() : '',
    pythonFramework: parsed.pythonFramework === 'flask' ? 'flask' : 'fastapi',
    adminEmails:
      typeof parsed.adminEmails === 'string' && parsed.adminEmails.trim()
        ? parsed.adminEmails
        : DEFAULT_KEYS.adminEmails,
  };
}

export function hasAnySecretTokens(cfg: ApiKeysConfig): boolean {
  return Boolean(
    cfg.geminiKey.trim() ||
      cfg.groqKey.trim() ||
      cfg.cerebrasKey.trim() ||
      cfg.deepseekKey.trim() ||
      cfg.openrouterKey.trim() ||
      cfg.githubToken.trim() ||
      cfg.netlifyToken.trim() ||
      cfg.vercelToken.trim()
  );
}

export function hasAdminDeploymentTokens(cfg: ApiKeysConfig): boolean {
  return Boolean(
    cfg.githubToken.trim() || cfg.netlifyToken.trim() || cfg.vercelToken.trim()
  );
}

export function stripSecretsFromKeysConfig(
  cfg: ApiKeysConfig,
  preserveAdminEmails = false,
  preserveUserAiKeys = false
): ApiKeysConfig {
  return {
    ...cfg,
    geminiKey: preserveUserAiKeys ? cfg.geminiKey : '',
    groqKey: preserveUserAiKeys ? cfg.groqKey : '',
    cerebrasKey: preserveUserAiKeys ? cfg.cerebrasKey : '',
    deepseekKey: preserveUserAiKeys ? cfg.deepseekKey : '',
    openrouterKey: preserveUserAiKeys ? cfg.openrouterKey : '',
    githubToken: '',
    netlifyToken: '',
    vercelToken: '',
    adminEmails: preserveAdminEmails ? cfg.adminEmails : '',
  };
}

export function extractNonSecretUserPrefs(cfg: ApiKeysConfig): Partial<ApiKeysConfig> {
  return {
    aiProvider: cfg.aiProvider,
    fallbackProvider: cfg.fallbackProvider,
    geminiModel: cfg.geminiModel,
    geminiEnabled: cfg.geminiEnabled,
    groqModel: cfg.groqModel,
    groqEnabled: cfg.groqEnabled,
    cerebrasModel: cfg.cerebrasModel,
    cerebrasEnabled: cfg.cerebrasEnabled,
    deepseekModel: cfg.deepseekModel,
    deepseekEnabled: cfg.deepseekEnabled,
    openrouterModel: cfg.openrouterModel,
    openrouterEnabled: cfg.openrouterEnabled,
    puterEnabled: cfg.puterEnabled,
    pollinationsEnabled: cfg.pollinationsEnabled,
    autoFallback: cfg.autoFallback,
    firebaseConfig: cfg.firebaseConfig,
    backendDatabase: cfg.backendDatabase,
    deployProvider: cfg.deployProvider,
    localApiUrl: cfg.localApiUrl,
    pythonApiUrl: cfg.pythonApiUrl,
    pythonFramework: cfg.pythonFramework,
  };
}

export interface UserCloudAiProviderStorage {
  aiProvider: AiProvider;
  fallbackProvider: AiProvider | 'auto';
  autoFallback: boolean;
  geminiKey: string;
  geminiModel: string;
  geminiEnabled: boolean;
  groqKey: string;
  groqModel: string;
  groqEnabled: boolean;
  cerebrasKey: string;
  cerebrasModel: string;
  cerebrasEnabled: boolean;
  deepseekKey: string;
  deepseekModel: string;
  deepseekEnabled: boolean;
  openrouterKey: string;
  openrouterModel: string;
  openrouterEnabled: boolean;
  puterEnabled: boolean;
  pollinationsEnabled: boolean;
}

export function extractUserCloudAiProviderStorage(
  cfg: ApiKeysConfig
): UserCloudAiProviderStorage {
  return {
    aiProvider: cfg.aiProvider,
    fallbackProvider: cfg.fallbackProvider,
    autoFallback: cfg.autoFallback,
    geminiKey: cfg.geminiKey,
    geminiModel: cfg.geminiModel,
    geminiEnabled: cfg.geminiEnabled,
    groqKey: cfg.groqKey,
    groqModel: cfg.groqModel,
    groqEnabled: cfg.groqEnabled,
    cerebrasKey: cfg.cerebrasKey,
    cerebrasModel: cfg.cerebrasModel,
    cerebrasEnabled: cfg.cerebrasEnabled,
    deepseekKey: cfg.deepseekKey,
    deepseekModel: cfg.deepseekModel,
    deepseekEnabled: cfg.deepseekEnabled,
    openrouterKey: cfg.openrouterKey,
    openrouterModel: cfg.openrouterModel,
    openrouterEnabled: cfg.openrouterEnabled,
    puterEnabled: cfg.puterEnabled,
    pollinationsEnabled: cfg.pollinationsEnabled,
  };
}

export function readUserCloudAiProvidersFromStorage(): Partial<ApiKeysConfig> {
  try {
    const raw = localStorage.getItem(USER_AI_PROVIDERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return extractUserCloudAiProviderStorage(parseKeysPayload(parsed));
  } catch {
    return {};
  }
}

export function writeUserCloudAiProvidersToStorage(
  cfg: ApiKeysConfig
): LocalStorageWriteResult {
  return writeLocalStorageSafe(
    USER_AI_PROVIDERS_STORAGE_KEY,
    JSON.stringify(extractUserCloudAiProviderStorage(cfg))
  );
}

export function readUserPrefsFromStorage(): Partial<ApiKeysConfig> {
  try {
    const raw = localStorage.getItem(USER_PREFS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const prefs = extractNonSecretUserPrefs(parseKeysPayload(parsed));
    if (!parsed.firebaseConfig || typeof parsed.firebaseConfig !== 'object') {
      delete prefs.firebaseConfig;
    }
    return prefs;
  } catch {
    return {};
  }
}

export function readInitialVaultState(): {
  initialKeys: ApiKeysConfig;
  initialVault: EncryptedKeyVault | null;
  hasBrowserKeystoreVault: boolean;
  legacyUnencryptedSecrets: ApiKeysConfig | null;
} {
  const userPrefs = readUserPrefsFromStorage();
  const userCloudAi = readUserCloudAiProvidersFromStorage();
  const mergedNonSecretAndUserAi: ApiKeysConfig = {
    ...DEFAULT_KEYS,
    ...userPrefs,
    ...userCloudAi,
  };

  try {
    const raw = localStorage.getItem(KEYS_STORAGE_KEY);
    if (!raw) {
      return {
        initialKeys: stripSecretsFromKeysConfig(mergedNonSecretAndUserAi, false, true),
        initialVault: null,
        hasBrowserKeystoreVault: false,
        legacyUnencryptedSecrets: null,
      };
    }
    const parsed = JSON.parse(raw);
    if (isEncryptedKeyVault(parsed)) {
      return {
        initialKeys: stripSecretsFromKeysConfig(mergedNonSecretAndUserAi, false, true),
        initialVault: parsed,
        hasBrowserKeystoreVault: false,
        legacyUnencryptedSecrets: null,
      };
    }
    if (isBrowserKeystoreVault(parsed)) {
      return {
        initialKeys: stripSecretsFromKeysConfig(mergedNonSecretAndUserAi, false, true),
        initialVault: null,
        hasBrowserKeystoreVault: true,
        legacyUnencryptedSecrets: null,
      };
    }
    const hydrated = parseKeysPayload(parsed);
    const hasSecrets = hasAnySecretTokens(hydrated);
    const mergedHydrated = { ...hydrated, ...userPrefs, ...userCloudAi };
    return {
      initialKeys: stripSecretsFromKeysConfig(mergedHydrated, false, true),
      initialVault: null,
      hasBrowserKeystoreVault: false,
      legacyUnencryptedSecrets: hasSecrets ? mergedHydrated : null,
    };
  } catch {
    return {
      initialKeys: stripSecretsFromKeysConfig(mergedNonSecretAndUserAi, false, true),
      initialVault: null,
      hasBrowserKeystoreVault: false,
      legacyUnencryptedSecrets: null,
    };
  }
}
