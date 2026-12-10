import 'dotenv/config';
import express, { type NextFunction, type Request, type Response as ExpressResponse } from 'express';
import rateLimit from 'express-rate-limit';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import {
  parseAiGeneratedResponse,
  sanitizeAndroidPackageId,
  validateProjectFilesBeforeApply,
  type GeneratedProjectFiles,
} from './src/aiResponseParser';
import {
  DurableServerStateStore,
  getTodayUtcDateKey,
  type QuotaReservation,
} from './serverStateStore';
import {
  CLOUD_STALL_TIMEOUT_MS,
  DEFAULT_CEREBRAS_MODEL,
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  DEFAULT_OPENROUTER_MODEL,
  DEFAULT_POLLINATIONS_MODEL,
  POLLINATIONS_TEXT_ENDPOINT,
  buildPromptRefinementSystemInstruction,
  classifyProviderError,
  cleanRefinedPromptOutput,
  extractTextFromPollinationsPayload,
  isUsableApiKeyString,
  type ProviderAttemptRecord,
} from './src/aiProviders';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

type KeyBasedServerAiProvider = 'gemini' | 'groq' | 'cerebras' | 'deepseek' | 'openrouter';
type AiProvider = KeyBasedServerAiProvider | 'pollinations';
type TargetPlatform = 'Website' | 'Android APK' | 'Windows EXE';
type GeneratorPreset =
  | 'standard'
  | 'app-builder'
  | 'offline-pwa'
  | 'capacitor-android'
  | 'spatial-3d-8d';

const ENV_GEMINI_MODEL = (process.env.GEMINI_MODEL || '').trim() || DEFAULT_GEMINI_MODEL;
const ENV_GROQ_MODEL = (process.env.GROQ_MODEL || '').trim() || DEFAULT_GROQ_MODEL;
const ENV_CEREBRAS_MODEL = (process.env.CEREBRAS_MODEL || '').trim() || DEFAULT_CEREBRAS_MODEL;
const ENV_DEEPSEEK_MODEL = (process.env.DEEPSEEK_MODEL || '').trim() || DEFAULT_DEEPSEEK_MODEL;
const ENV_OPENROUTER_MODEL =
  (process.env.OPENROUTER_MODEL || '').trim() || DEFAULT_OPENROUTER_MODEL;
const ENV_POLLINATIONS_MODEL =
  (process.env.POLLINATIONS_MODEL || '').trim() || DEFAULT_POLLINATIONS_MODEL;
const DEFAULT_ADMIN_EMAIL = 'mk9045280@gmail.com';
const GUEST_SESSION_COOKIE_NAME = 'nexora_guest_sid';
const PROVIDER_QUOTA_COOLDOWN_MS = 90_000;

const VALID_AI_PROVIDERS = new Set<AiProvider>([
  'gemini',
  'groq',
  'cerebras',
  'deepseek',
  'openrouter',
  'pollinations',
]);

const serverProviderCooldowns = new Map<string, { untilMs: number; reason: string }>();

function getActiveServerProviderCooldown(cooldownKey: string): string | null {
  const entry = serverProviderCooldowns.get(cooldownKey);
  if (!entry) return null;
  if (entry.untilMs <= Date.now()) {
    serverProviderCooldowns.delete(cooldownKey);
    return null;
  }
  return entry.reason;
}

function markServerProviderQuotaCooldown(cooldownKey: string, reason: string): void {
  serverProviderCooldowns.set(cooldownKey, {
    untilMs: Date.now() + PROVIDER_QUOTA_COOLDOWN_MS,
    reason: reason.slice(0, 180),
  });
}

function clearServerProviderCooldown(cooldownKey: string): void {
  serverProviderCooldowns.delete(cooldownKey);
}

function getServerEnvProviderKey(provider: AiProvider): string {
  if (provider === 'pollinations') return '';
  const raw =
    provider === 'groq'
      ? (process.env.GROQ_API_KEY || '').trim()
      : provider === 'cerebras'
        ? (process.env.CEREBRAS_API_KEY || '').trim()
        : provider === 'deepseek'
          ? (process.env.DEEPSEEK_API_KEY || '').trim()
          : provider === 'openrouter'
            ? (process.env.OPENROUTER_API_KEY || '').trim()
            : (process.env.GEMINI_API_KEY || '').trim();
  return isUsableApiKeyString(raw) ? raw : '';
}

const rawEnvSharedProvider = (process.env.NEXORA_SHARED_FALLBACK_PROVIDER || '').trim();
const initialSharedFallbackProvider: KeyBasedServerAiProvider =
  rawEnvSharedProvider === 'groq'
    ? 'groq'
    : rawEnvSharedProvider === 'cerebras'
      ? 'cerebras'
      : rawEnvSharedProvider === 'deepseek'
        ? 'deepseek'
        : rawEnvSharedProvider === 'openrouter'
          ? 'openrouter'
          : 'gemini';

const initialSharedFallbackModel =
  initialSharedFallbackProvider === 'openrouter'
    ? ENV_OPENROUTER_MODEL
    : initialSharedFallbackProvider === 'groq'
      ? ENV_GROQ_MODEL
      : initialSharedFallbackProvider === 'cerebras'
        ? ENV_CEREBRAS_MODEL
        : initialSharedFallbackProvider === 'deepseek'
          ? ENV_DEEPSEEK_MODEL
          : ENV_GEMINI_MODEL;

const initialEnvAdmins = (process.env.NEXORA_ADMIN_EMAILS || '')
  .split(/[,\n;]+/)
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

interface ServerQuotaConfig {
  dailyFreeQuota: number;
  dailyProQuota: number;
  guestSessionQuota: number;
}

function parsePositiveIntEnv(raw: string | undefined, fallback: number, max = 100000): number {
  const num = Number(raw);
  if (Number.isFinite(num) && num >= 1) {
    return Math.min(max, Math.round(num));
  }
  return fallback;
}

const initialQuotaConfig: ServerQuotaConfig = {
  dailyFreeQuota: parsePositiveIntEnv(process.env.NEXORA_DAILY_FREE_QUOTA, 15, 10000),
  dailyProQuota: parsePositiveIntEnv(process.env.NEXORA_DAILY_PRO_QUOTA, 200, 100000),
  guestSessionQuota: parsePositiveIntEnv(process.env.NEXORA_GUEST_SESSION_QUOTA, 10, 1000),
};

const serverStore = new DurableServerStateStore({
  baseDir: __dirname,
  envAdminEmails: initialEnvAdmins,
  defaultAdminEmail: DEFAULT_ADMIN_EMAIL,
  initialQuotaConfig,
  initialMasterFallback: {
    provider: initialSharedFallbackProvider,
    model: initialSharedFallbackModel,
    apiKey: (process.env.NEXORA_SHARED_FALLBACK_KEY || '').trim(),
    updatedAtMs: 0,
    updatedByEmail: '',
  },
});

interface UsageSnapshot {
  used: number;
  limit: number | null;
  remaining: number | null;
  unlimited: boolean;
  period: 'daily' | 'session' | 'unlimited';
  role: 'admin' | 'user' | 'guest';
  plan: 'free' | 'pro' | 'guest';
  date: string;
}

function buildUsageSnapshot(params: {
  actorKeys: string[];
  floorUsed?: number;
  limit: number | null;
  unlimited: boolean;
  period: 'daily' | 'session' | 'unlimited';
  role: 'admin' | 'user' | 'guest';
  plan: 'free' | 'pro' | 'guest';
}): UsageSnapshot {
  const today = getTodayUtcDateKey();
  const used = Math.max(
    Math.max(0, Math.round(params.floorUsed ?? 0)),
    serverStore.getActorUsageCount(params.actorKeys, today)
  );
  if (params.unlimited || params.limit === null) {
    return {
      used,
      limit: null,
      remaining: null,
      unlimited: true,
      period: 'unlimited',
      role: params.role,
      plan: params.plan,
      date: today,
    };
  }
  const remaining = Math.max(0, params.limit - used);
  return {
    used,
    limit: params.limit,
    remaining,
    unlimited: false,
    period: params.period,
    role: params.role,
    plan: params.plan,
    date: today,
  };
}

let defaultFirebaseServerMeta: {
  apiKey: string;
  projectId: string;
  firestoreDatabaseId: string;
} = {
  apiKey: (process.env.FIREBASE_WEB_API_KEY || '').trim(),
  projectId: (process.env.FIREBASE_PROJECT_ID || '').trim(),
  firestoreDatabaseId: (process.env.FIRESTORE_DATABASE_ID || '').trim() || '(default)',
};

function parseEmailCsv(raw: unknown): string[] {
  if (typeof raw !== 'string') return [];
  return Array.from(
    new Set(
      raw
        .split(/[,\n;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.includes('@'))
    )
  );
}

function maskKeyHint(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 45000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new UpstreamApiError(
        `Upstream request timed out after ${Math.round(timeoutMs / 1000)}s.`,
        504
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function verifyFirebaseIdToken(
  idToken: string,
  firebaseApiKey: string
): Promise<{ uid: string; email: string; emailVerified: boolean }> {
  const cleanToken = idToken.trim();
  const cleanFbKey = firebaseApiKey.trim() || defaultFirebaseServerMeta.apiKey;
  if (!cleanToken || !cleanFbKey) {
    throw new UpstreamApiError('Firebase authentication token and Web API key are required.', 401);
  }

  const lookupRes = await fetchWithTimeout(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cleanFbKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: cleanToken }),
    },
    15000
  );

  const lookupData = await lookupRes.json().catch(() => ({}));
  if (!lookupRes.ok || !Array.isArray(lookupData?.users) || lookupData.users.length === 0) {
    throw new UpstreamApiError(
      lookupData?.error?.message || 'Invalid or expired Firebase session token.',
      401
    );
  }

  const user = lookupData.users[0];
  const email = typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
  const uid = typeof user.localId === 'string' ? user.localId : '';
  const emailVerified = Boolean(user.emailVerified);
  if (!uid || !email) {
    throw new UpstreamApiError('Authenticated Firebase account has no verified email.', 403);
  }
  return { uid, email, emailVerified };
}

function extractBearerToken(req: Request, bodyToken?: unknown): string {
  if (typeof bodyToken === 'string' && bodyToken.trim()) {
    return bodyToken.trim();
  }
  const authHeader = typeof req.headers.authorization === 'string' ? req.headers.authorization.trim() : '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return '';
}

function extractFirebaseApiKey(req: Request, bodyApiKey?: unknown): string {
  if (typeof bodyApiKey === 'string' && bodyApiKey.trim()) {
    return bodyApiKey.trim();
  }
  const headerVal = req.headers['x-firebase-api-key'];
  if (typeof headerVal === 'string' && headerVal.trim()) {
    return headerVal.trim();
  }
  return defaultFirebaseServerMeta.apiKey;
}

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function signGuestSessionId(sid: string, secret: string): string {
  const sig = crypto.createHmac('sha256', secret).update(`guest-sid:${sid}`).digest('hex');
  return `${sid}.${sig}`;
}

function verifySignedGuestSessionCookie(rawCookie: string | undefined, secret: string): string | null {
  if (!rawCookie) return null;
  const dotIdx = rawCookie.indexOf('.');
  if (dotIdx <= 0) return null;
  const sid = rawCookie.slice(0, dotIdx);
  const sigHex = rawCookie.slice(dotIdx + 1);
  if (!/^[a-f0-9]{24,64}$/i.test(sid) || !/^[a-f0-9]{64}$/i.test(sigHex)) {
    return null;
  }
  const expectedHex = crypto
    .createHmac('sha256', secret)
    .update(`guest-sid:${sid}`)
    .digest('hex');
  const a = Buffer.from(sigHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? sid : null;
}

function resolveGuestActorKeys(req: Request, res: ExpressResponse): string[] {
  const secret = serverStore.getSessionSecret();
  const cookies = parseCookieHeader(req.headers.cookie);
  let sid = verifySignedGuestSessionCookie(cookies[GUEST_SESSION_COOKIE_NAME], secret);

  if (!sid) {
    sid = crypto.randomBytes(16).toString('hex');
    const signedValue = signGuestSessionId(sid, secret);
    const forwardedProto = String(req.get('x-forwarded-proto') || '').toLowerCase();
    const isHttps = req.secure || forwardedProto === 'https';
    const cookieParts = [
      `${GUEST_SESSION_COOKIE_NAME}=${encodeURIComponent(signedValue)}`,
      'Path=/',
      'Max-Age=86400',
      'HttpOnly',
      ...(isHttps ? ['Secure', 'SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
    ];
    res.append('Set-Cookie', cookieParts.join('; '));
  }

  const rawIp = String(req.ip || req.socket?.remoteAddress || 'unknown').trim();
  const ua = String(req.get('user-agent') || '').slice(0, 180);
  const fpHash = crypto
    .createHmac('sha256', secret)
    .update(`guest-fp:${rawIp}|${ua}`)
    .digest('hex')
    .slice(0, 24);

  return [`guest:sid:${sid}`, `guest:fp:${fpHash}`];
}

async function fetchUserFirestorePlanAndBlockStatus(params: {
  idToken: string;
  uid: string;
  email: string;
  projectId?: string;
  databaseId?: string;
}): Promise<{ plan: 'free' | 'pro'; blocked: boolean; firestoreUsed: number }> {
  const cached = serverStore.getUserAccessRecord(params.uid);
  const cleanProjectId = (params.projectId || defaultFirebaseServerMeta.projectId).trim();
  const cleanDbId =
    (params.databaseId || defaultFirebaseServerMeta.firestoreDatabaseId).trim() || '(default)';

  if (cached?.blocked) {
    return { plan: cached.plan, blocked: true, firestoreUsed: 0 };
  }

  if (!cleanProjectId || !params.idToken || !params.uid) {
    throw new UpstreamApiError(
      'Unable to verify account status: Firebase project configuration is missing on the server.',
      503
    );
  }

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cleanProjectId
    )}/databases/${encodeURIComponent(cleanDbId)}/documents/nexora_users/${encodeURIComponent(
      params.uid
    )}`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${params.idToken}`,
        },
      },
      6000
    );

    if (res.status === 404) {
      if (cached) {
        return { plan: cached.plan, blocked: cached.blocked, firestoreUsed: 0 };
      }
      return { plan: 'free', blocked: false, firestoreUsed: 0 };
    }

    if (!res.ok) {
      throw new UpstreamApiError(
        `Unable to verify user access status with Firestore (${res.status}).`,
        503
      );
    }

    const docData = await res.json().catch(() => null);
    const fields = docData?.fields;
    if (!fields || typeof fields !== 'object') {
      throw new UpstreamApiError('Invalid user access record returned by Firestore.', 503);
    }

    const planVal: 'free' | 'pro' = fields?.plan?.stringValue === 'pro' ? 'pro' : 'free';
    const blockedVal = Boolean(fields?.blocked?.booleanValue);
    const today = getTodayUtcDateKey();
    const quotaDate = String(fields?.quotaDate?.stringValue || '');
    const rawUsed = Number(
      fields?.dailyGenerationsUsed?.integerValue ?? fields?.dailyGenerationsUsed?.doubleValue ?? 0
    );
    const firestoreUsed =
      quotaDate === today && Number.isFinite(rawUsed) && rawUsed >= 0 ? Math.round(rawUsed) : 0;

    await serverStore.setUserAccessRecord(params.uid, {
      plan: planVal,
      blocked: blockedVal,
      email: params.email,
    });

    return { plan: planVal, blocked: blockedVal, firestoreUsed };
  } catch (err: unknown) {
    if (err instanceof UpstreamApiError) {
      throw err;
    }
    throw new UpstreamApiError(
      'Unable to verify account block status with Firestore. Please retry.',
      503
    );
  }
}

interface ResolvedCallerContext {
  authenticated: boolean;
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
  role: 'admin' | 'user' | 'guest';
  plan: 'free' | 'pro' | 'guest';
  blocked: boolean;
  actorKeys: string[];
  usage: UsageSnapshot;
}

async function resolveCallerContext(
  req: Request,
  res: ExpressResponse,
  options: {
    idToken?: unknown;
    firebaseApiKey?: unknown;
    firebaseProjectId?: unknown;
    firestoreDatabaseId?: unknown;
  } = {}
): Promise<ResolvedCallerContext> {
  const token = extractBearerToken(req, options.idToken);
  const fbApiKey = extractFirebaseApiKey(req, options.firebaseApiKey);

  if (token && fbApiKey) {
    const verified = await verifyFirebaseIdToken(token, fbApiKey);
    const isAdmin = verified.emailVerified && serverStore.isAdminEmail(verified.email);
    const actorKey = `user:${verified.uid}`;

    if (isAdmin) {
      return {
        authenticated: true,
        uid: verified.uid,
        email: verified.email,
        emailVerified: verified.emailVerified,
        isAdmin: true,
        role: 'admin',
        plan: 'pro',
        blocked: false,
        actorKeys: [actorKey],
        usage: buildUsageSnapshot({
          actorKeys: [actorKey],
          limit: null,
          unlimited: true,
          period: 'unlimited',
          role: 'admin',
          plan: 'pro',
        }),
      };
    }

    const fsAccess = await fetchUserFirestorePlanAndBlockStatus({
      idToken: token,
      uid: verified.uid,
      email: verified.email,
      projectId: typeof options.firebaseProjectId === 'string' ? options.firebaseProjectId : undefined,
      databaseId:
        typeof options.firestoreDatabaseId === 'string' ? options.firestoreDatabaseId : undefined,
    });

    const quotaCfg = serverStore.getQuotaConfig();
    const limit = fsAccess.plan === 'pro' ? quotaCfg.dailyProQuota : quotaCfg.dailyFreeQuota;

    return {
      authenticated: true,
      uid: verified.uid,
      email: verified.email,
      emailVerified: verified.emailVerified,
      isAdmin: false,
      role: 'user',
      plan: fsAccess.plan,
      blocked: fsAccess.blocked,
      actorKeys: [actorKey],
      usage: buildUsageSnapshot({
        actorKeys: [actorKey],
        floorUsed: fsAccess.firestoreUsed,
        limit,
        unlimited: false,
        period: 'daily',
        role: 'user',
        plan: fsAccess.plan,
      }),
    };
  }

  const guestActorKeys = resolveGuestActorKeys(req, res);
  const quotaCfg = serverStore.getQuotaConfig();
  return {
    authenticated: false,
    uid: '',
    email: '',
    emailVerified: false,
    isAdmin: false,
    role: 'guest',
    plan: 'guest',
    blocked: false,
    actorKeys: guestActorKeys,
    usage: buildUsageSnapshot({
      actorKeys: guestActorKeys,
      limit: quotaCfg.guestSessionQuota,
      unlimited: false,
      period: 'session',
      role: 'guest',
      plan: 'guest',
    }),
  };
}

async function requireAuthenticatedCaller(
  req: Request,
  res: ExpressResponse,
  body: Record<string, unknown> = {}
): Promise<ResolvedCallerContext | null> {
  const token = extractBearerToken(req, body.idToken ?? body.firebaseIdToken);
  const fbApiKey = extractFirebaseApiKey(req, body.firebaseApiKey);

  if (!token || !fbApiKey) {
    res.status(401).json({
      error: 'Authentication required. Sign in with Firebase Auth to access this endpoint.',
      code: 'UNAUTHORIZED',
      statusCode: 401,
    });
    return null;
  }

  try {
    const caller = await resolveCallerContext(req, res, {
      idToken: token,
      firebaseApiKey: fbApiKey,
      firebaseProjectId: body.firebaseProjectId,
      firestoreDatabaseId: body.firestoreDatabaseId,
    });
    if (!caller.authenticated) {
      res.status(401).json({
        error: 'Authentication required.',
        code: 'UNAUTHORIZED',
        statusCode: 401,
      });
      return null;
    }
    if (caller.blocked) {
      res.status(403).json({
        error: 'Your NEXORA account has been suspended by an administrator.',
        code: 'ACCOUNT_BLOCKED',
        statusCode: 403,
      });
      return null;
    }
    return caller;
  } catch (err: unknown) {
    const status = inferErrorStatusCode(err);
    res.status(status).json({
      error: err instanceof Error ? err.message : 'Authentication verification failed.',
      code: status >= 500 ? 'AUTH_VERIFICATION_UNAVAILABLE' : 'UNAUTHORIZED',
      statusCode: status,
    });
    return null;
  }
}

class UpstreamApiError extends Error {
  statusCode: number;
  rawResponse?: string;
  constructor(message: string, statusCode = 502, rawResponse?: string) {
    super(message);
    this.statusCode = statusCode;
    if (rawResponse) {
      this.rawResponse = rawResponse;
    }
  }
}

function getPlatformGuidance(platform: TargetPlatform): string {
  switch (platform) {
    case 'Android APK':
      return [
        'Target UI: Android Mobile UI (mobile-first single-file web prototype).',
        'Design conventions: Compact mobile header bar, fixed bottom navigation bar with 3-4 working tabs, touch-friendly cards and buttons (min 44px height), interactive forms/modals/drawers, and clean dark-themed Material-inspired spacing optimized for 390px mobile viewports as well as responsive screens.',
      ].join(' ');
    case 'Windows EXE':
      return [
        'Target UI: Windows Desktop App UI (desktop-native single-file web prototype).',
        'Design conventions: Top window titlebar with app name and window controls, menu/toolbar strip, left sidebar/explorer navigation switching between multiple working views, rich main workspace pane with interactive tables/forms/tools, and a bottom status bar showing live state.',
      ].join(' ');
    case 'Website':
    default:
      return [
        'Target UI: Responsive Modern Website / Web Application.',
        'Design conventions: Clean top navigation bar, structured multi-section or dashboard layout, interactive controls (tabs, filters, live forms, dynamic lists/charts, or drawers), responsive grid layout for both desktop and mobile viewports.',
      ].join(' ');
  }
}

type BackendDatabaseOption = 'none' | 'firebase' | 'supabase' | 'both';

function getBackendDatabaseGuidance(backend: BackendDatabaseOption): string {
  if (backend === 'none') return '';
  const serviceLabel =
    backend === 'both'
      ? 'Firebase (Auth + Firestore) AND Supabase (Auth + Postgres)'
      : backend === 'supabase'
        ? 'Supabase (Auth + Postgres)'
        : 'Firebase (Auth + Firestore)';
  return [
    `BACKEND DATABASE INTEGRATION (${serviceLabel}):`,
    'NEXORA automatically injects initialized SDK helpers and environment config into window.NEXORA_ENV and window.nexoraBackend at the top of script.js.',
    'window.nexoraBackend exposes async methods: init(), signUp(email, password), signIn(email, password), signOut(), onAuthChange(cb), createRecord(collectionOrTable, data), listRecords(collectionOrTable), updateRecord(collectionOrTable, id, updates), deleteRecord(collectionOrTable, id).',
    'Include a clean User Login / Sign Up / Sign Out UI AND working Database CRUD controls wired to window.nexoraBackend (with graceful fallback/error messages if keys are not configured yet), and NEVER hardcode API keys or secrets in your output.',
  ].join(' ');
}

function buildGeminiStructuredSystemPrompt(
  platform: TargetPlatform,
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none'
): string {
  const modeRule =
    mode === 'refine'
      ? 'You are modifying an EXISTING multi-file project. Preserve all working structure, styles, and features that were not asked to change, and cleanly integrate the requested modifications across index.html, style.css, script.js, manifest.json, and any extraFiles.'
      : 'You are building a brand-new, complete, working, multi-feature application from scratch.';

  return [
    'You are NEXORA AI Software Builder, an expert senior software architect.',
    modeRule,
    getPlatformGuidance(platform),
    getBackendDatabaseGuidance(backendDatabase),
    'STRUCTURED JSON OUTPUT REQUIREMENTS:',
    'Return ONLY a valid JSON object containing these keys:',
    '- "index.html": Non-empty HTML5 document string. For web and Data Entry apps, include <link rel="stylesheet" href="./style.css"> and <link rel="manifest" href="./manifest.json"> inside <head>, <script src="https://unpkg.com/lucide@latest"></script> if using Lucide icons, and <script src="./script.js"></script> before </body>. For standalone non-web language projects (Python, Java, C/C++, SQL, etc.), include a clean interactive HTML5 summary/runner preview page.',
    '- "style.css": Complete CSS stylesheet string for the web UI.',
    '- "script.js": Complete vanilla JavaScript string implementing all interactive controls, state management, Lucide icon initialization, and window.nexoraBackend calls if enabled.',
    '- "manifest.json": Valid JSON string for the PWA manifest (name, short_name, start_url: "./index.html", scope: "./", display, background_color, theme_color).',
    '- "extraFiles" (optional array of { "path": string, "content": string }): Use whenever the prompt requests additional or non-browser programming/markup files such as Python (.py), TypeScript/TSX (.ts, .tsx), Java (.java), C/C++ (.c, .cpp, .h), PHP (.php), SQL (.sql), YAML (.yml/.yaml), or Markdown (.md). Keep index.html, style.css, script.js, and manifest.json as the default set for standard web and Data Entry apps.',
    'HTTPS & RELATIVE-PATH DEPLOYMENT RULES (STRICT):',
    '- Always use https:// URLs for all external CDNs, fonts, icons, media assets, and API endpoints (NEVER generate http:// links that cause Mixed Content blocks on HTTPS hosts).',
    '- Keep all routing, asset paths (./style.css, ./script.js, ./assets/...), manifest.json ("start_url": "./index.html", "scope": "./"), and any service-worker registration ("./sw.js", { scope: "./" }) strictly relative (./) for clean deployment on Vercel, Netlify, GitHub Pages, Firebase Hosting, or Cloudflare Pages.',
    'SMART MEDIA & ICON HELPER (ZERO BROKEN IMAGES):',
    '- UI Icons: Load Lucide Icons CDN in <head>, render icons via <i data-lucide="icon-name"></i>, and run if (window.lucide) lucide.createIcons(); in script.js.',
    '- Vector Illustrations & Logos: Use clean inline <svg> illustrations, brand marks, and CSS gradients.',
    '- Photos & Media: ONLY use valid HTTPS URLs from Unsplash (https://images.unsplash.com/photo-...) or seeded Picsum placeholders (https://picsum.photos/seed/<topic>/<width>/<height>) with loading="lazy" and onerror fallback.',
    'Every button, tab, filter, form, and interactive control MUST work cleanly without runtime errors.',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildStrictSystemPrompt(
  platform: TargetPlatform,
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none'
): string {
  const modeRule =
    mode === 'refine'
      ? 'You are modifying an EXISTING single-file HTML5 or multi-language application. Preserve all working structure, styles, and features that were not asked to change, and cleanly integrate the requested modifications.'
      : 'You are building a brand-new, complete, working, multi-feature application from scratch.';

  return [
    'You are NEXORA AI Software Builder, an expert senior software architect.',
    modeRule,
    getPlatformGuidance(platform),
    getBackendDatabaseGuidance(backendDatabase),
    'STRICT OUTPUT REQUIREMENTS:',
    '1. For standard Web, Mobile UI, Desktop UI, and Data Entry apps, output ONLY raw, valid, self-contained HTML5 source code starting with <!DOCTYPE html> and ending with </html> (with CSS in <style> and JS in <script>, no markdown fences).',
    '2. If the prompt explicitly requests additional or standalone programming/markup files (Python .py, TypeScript/TSX .ts/.tsx, Java .java, C/C++ .c/.cpp, PHP .php, SQL .sql, YAML .yml/.yaml, or Markdown .md), output clearly labeled fenced code blocks with the filename in a comment on line 1 (e.g. ```python\\n# main.py ... ```) alongside a working HTML5 preview block if applicable.',
    '3. PYTHON BACKEND & FULL-STACK RULES: Whenever the prompt requests a Python API/backend (FastAPI or Flask) or Python full-stack app, output `app.py` (with FastAPI CORSMiddleware or Flask-CORS enabled), `requirements.txt`, and `README.md` with exact start commands (`pip install -r requirements.txt` and `uvicorn app:app --host 0.0.0.0 --port 8000` or `python app.py`), AND wire frontend JS to `window.NEXORA_PYTHON_API.request(...)` so Live Preview works with in-browser fallback.',
    '4. Do NOT include unrelated prose or explanations outside code blocks.',
    '5. SMART MEDIA & ICON HELPER (ZERO BROKEN IMAGES):',
    '   - UI Icons: Load Lucide Icons CDN in <head> (<script src="https://unpkg.com/lucide@latest"></script>), render crisp UI icons via <i data-lucide="icon-name"></i>, and call if (window.lucide) lucide.createIcons(); in your script (including after dynamic DOM renders).',
    '   - Vector Illustrations & Logos: Use clean inline <svg> illustrations, brand marks, and CSS gradients.',
    '   - Photos & Media: Whenever photographic images fit the design, ONLY use valid HTTPS URLs from Unsplash (https://images.unsplash.com/photo-...) or seeded Picsum placeholders (https://picsum.photos/seed/<topic>/<width>/<height>), and ALWAYS add an onerror fallback on every <img> tag (e.g., loading="lazy" onerror="this.onerror=null;this.style.display=\'none\';") inside a styled gradient container so apps never show broken image icons.',
    '6. Every button, tab, filter, form, and interactive control MUST be 100% wired with working vanilla JavaScript event listeners and real DOM state updates (no dead buttons, no TODOs, no placeholders).',
    '7. ENVIRONMENT-AWARE HTTPS + LOCALHOST & RELATIVE PATHS: Always use https:// URLs for all external CDNs, fonts, icons, media assets, and production API endpoints (never hardcode bare http://localhost:... calls that execute on live HTTPS deployments). Guard optional backend requests with localhost/HTTPS hostname checks or window.NEXORA_PYTHON_API + short AbortController timeouts and non-blocking mock fallback. Keep all routing, asset references (./style.css, ./script.js, ./manifest.json, ./assets/...), manifest.json ("start_url": "./index.html", "scope": "./"), and service-worker paths (./sw.js) strictly relative (./) for clean deployment on localhost, Vercel, Netlify, GitHub Pages, Firebase Hosting, and Cloudflare Pages.',
    '8. Make the application genuinely multi-feature, visually cohesive, accessible (high contrast, clean typography), and free of runtime console errors.',
  ]
    .filter(Boolean)
    .join('\n');
}

const CAPACITOR_ANDROID_GENERATOR_SYSTEM_PROMPT = [
  'You are an expert mobile web-app code generator for Capacitor-based Android apps.',
  'When given a user app idea, generate a complete, working, self-contained web app using clean HTML5, CSS3, and vanilla JavaScript.',
  '',
  'Rules:',
  '1. Make the UI mobile-first, responsive, touch-friendly, and fast on Android WebView.',
  '2. Include proper viewport settings (<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">).',
  '3. Use localStorage for saving user data unless the user asks otherwise.',
  '4. Avoid external paid APIs or broken CDN links unless clearly requested. ALWAYS use https:// URLs for all external CDNs, fonts, icons, media, and API endpoints (never http://). Keep all asset, routing, manifest.json ("start_url": "./index.html", "scope": "./"), and service-worker paths strictly relative (./).',
  '5. Output ONLY valid JSON in this exact format, with no markdown fences or extra text outside JSON:',
  '{',
  '  "appName": "Short App Name",',
  '  "packageId": "com.example.appname",',
  '  "files": {',
  '    "index.html": "...",',
  '    "style.css": "...",',
  '    "script.js": "...",',
  '    "manifest.json": "..."',
  '  }',
  '}',
].join('\n');

function buildCapacitorAndroidSystemPrompt(
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none',
  preferredPackageId?: string
): string {
  const extras: string[] = [];
  if (preferredPackageId?.trim()) {
    extras.push(`Preferred Android packageId: "${preferredPackageId.trim()}".`);
  }
  if (mode === 'refine') {
    extras.push(
      'You are refining an EXISTING Capacitor Android web app. Preserve working features not asked to change and return the complete updated JSON object with appName, packageId, and all four files ("index.html", "style.css", "script.js", "manifest.json").'
    );
  }
  const backendNote = getBackendDatabaseGuidance(backendDatabase);
  if (backendNote) {
    extras.push(backendNote);
  }
  return extras.length > 0
    ? `${CAPACITOR_ANDROID_GENERATOR_SYSTEM_PROMPT}\n\n${extras.join('\n')}`
    : CAPACITOR_ANDROID_GENERATOR_SYSTEM_PROMPT;
}

function buildAppBuilderSystemPrompt(
  platform: TargetPlatform,
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none',
  preferredPackageId?: string
): string {
  const pkgHint = preferredPackageId?.trim() || 'com.nexora.myapp';
  const modeRule =
    mode === 'refine'
      ? 'You are refining an EXISTING multi-screen Web & Mobile-ready application. Preserve existing views, state persistence, and working features unless asked to change them.'
      : 'You are building a brand-new, complete, interactive multi-view / multi-screen Web & Mobile-ready application from scratch.';

  return [
    'You are NEXORA App Builder, an expert web and Capacitor mobile-ready application architect.',
    modeRule,
    getPlatformGuidance(platform),
    getBackendDatabaseGuidance(backendDatabase),
    'APP BUILDER ARCHITECTURE RULES:',
    '1. Build a genuine multi-view / multi-screen app with 3-4 distinct interactive screens (e.g., Dashboard/Home, Create/Add Form, Explorer/Records, Settings/Profile) switched cleanly via a responsive navigation bar / mobile bottom tab bar.',
    '2. Implement clean centralized client-side state management persisted in localStorage (with add, filter/search, edit/toggle, and delete actions across cards/forms).',
    '3. Mobile-first, responsive layout with <meta name="viewport" content="width=device-width, initial-scale=1.0">, touch-friendly 44px+ controls, and zero broken external CDN links. Always use https:// URLs for all external CDNs, fonts, icons, media, and production API endpoints (never bare http://localhost calls on live HTTPS deployments; guard API requests with hostname checks or window.NEXORA_PYTHON_API + AbortController timeouts + non-blocking mock fallback). Keep all routing, asset paths (./style.css, ./script.js, ./manifest.json), and service-worker paths relative (./).',
    '4. Include a valid PWA "manifest.json" (with "start_url": "./index.html", "scope": "./") AND a mobile-wrapping "capacitor.config.json" (with "appId", "appName", and "webDir": "www") inside the returned files.',
    `5. Output ONLY valid JSON (no markdown fences) in this exact structure (preferred packageId: "${pkgHint}"):`,
    '{',
    '  "appName": "Short App Name",',
    '  "packageId": "com.example.appname",',
    '  "files": {',
    '    "index.html": "...",',
    '    "style.css": "...",',
    '    "script.js": "...",',
    '    "manifest.json": "...",',
    '    "capacitor.config.json": "..."',
    '  }',
    '}',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildOfflinePwaSystemPrompt(
  platform: TargetPlatform,
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none'
): string {
  const modeRule =
    mode === 'refine'
      ? 'You are refining an EXISTING Offline-Ready Progressive Web App. Preserve existing offline caching, local persistence, online/offline indicator, and working features unless asked to change them.'
      : 'You are building a brand-new, complete, Offline-Ready Progressive Web App from scratch.';

  return [
    'You are NEXORA Offline App Architect, an expert Progressive Web App (PWA) & Offline-First engineer.',
    modeRule,
    getPlatformGuidance(platform),
    getBackendDatabaseGuidance(backendDatabase),
    'OFFLINE-READY PWA ARCHITECTURE RULES:',
    '1. Generate a valid PWA "manifest.json" with "id": "./", "name", "short_name" (<= 12 chars), "start_url": "./index.html", "scope": "./", "display": "standalone", and PNG icons using relative "./" paths.',
    '2. Generate a clean "service-worker.js" that precaches "./", "./index.html", "./style.css", "./script.js", "./manifest.json", and local assets using relative "./" paths with cache-first + network-fallback fetch handling.',
    '3. Register "./service-worker.js" safely inside script.js ONLY when location.protocol === "https:" or hostname is localhost/127.0.0.1.',
    '4. Persist all user/app data locally using IndexedDB (with automatic localStorage fallback) so every core workflow works offline without internet.',
    '5. Include clear online/offline status handling (navigator.onLine + online/offline listeners + visible status indicator) so offline mode keeps local features working and cloud/API actions show a clean non-breaking offline notice.',
    '6. Output ONLY valid JSON (no markdown fences) in this exact structure:',
    '{',
    '  "appName": "Short App Name",',
    '  "files": {',
    '    "index.html": "...",',
    '    "style.css": "...",',
    '    "script.js": "...",',
    '    "manifest.json": "...",',
    '    "service-worker.js": "..."',
    '  }',
    '}',
  ]
    .filter(Boolean)
    .join('\n');
}

const SPATIAL_3D_8D_SYSTEM_PROMPT = [
  'You are an expert Three.js, WebGL, Web Audio API, and HTML5 MediaRecorder software architect.',
  'Generate a complete, self-contained pure-code 3D-to-8D simulated visual & spatial-audio scene builder web application without external video APIs or server build pipelines.',
  '',
  'Mandatory Functional Rules:',
  '1. Keep "index.html", "style.css", "script.js", and "manifest.json" intact as clean, self-contained files.',
  '2. Render an interactive HTML5 canvas powered by Three.js / WebGL (importmap to https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js + <script type="module" src="./script.js"> and a safe Canvas2D fallback if offline).',
  '3. Include selectable dimension modes: 3D, 4D, 5D, 6D, 7D, and 8D. Each mode adjusts 3D geometry/wireframes/instanced particles, camera orbit kinematics, lighting/color parameters, and optional Web Audio API stereo/HRTF spatial panning (especially 360-degree L/R spatial panning in 8D mode) purely in code.',
  '4. Include a capture resolution selector: Ultra HD (3840x2160 / 4K), Full HD (1920x1080), and HD (1280x720), plus Record Video and Stop & Download buttons using canvas.captureStream() and MediaRecorder (combining active Web Audio tracks when enabled).',
  '5. Inspect WebGL MAX_RENDERBUFFER_SIZE / MAX_VIEWPORT_DIMS and scale canvas/renderer safely within hardware/browser limits with a clear notice if falling back from 4K to a supported resolution or codec, then trigger an immediate file download on Stop.',
  '6. HTTPS & RELATIVE PATHS: Always use https:// for all external CDN/font/asset URLs (never http://). Keep ./style.css, ./script.js, ./manifest.json, start_url "./index.html", and scope "./" strictly relative (./).',
].join('\n');

function buildSpatial3d8dSystemPrompt(
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none',
  structuredJson = true
): string {
  const formatInstruction = structuredJson
    ? 'Return ONLY a valid JSON object containing "index.html", "style.css", "script.js", and "manifest.json" (no markdown fences).'
    : 'Output raw, valid HTML5 starting with <!DOCTYPE html> and ending with </html>.';
  const modeNote =
    mode === 'refine'
      ? 'You are refining an EXISTING 3D-to-8D Three.js spatial studio web app. Preserve working 3D–8D mode switches, Web Audio 8D panning, and 4K MediaRecorder capture unless asked to change them.'
      : 'Build a brand-new interactive 3D-to-8D Three.js spatial scene builder with collapsible bottom HUD dock and unobstructed center canvas.';
  const backendNote = getBackendDatabaseGuidance(backendDatabase);
  return [SPATIAL_3D_8D_SYSTEM_PROMPT, modeNote, formatInstruction, backendNote]
    .filter(Boolean)
    .join('\n\n');
}

function inferErrorStatusCode(err: unknown): number {
  if (err instanceof UpstreamApiError) return err.statusCode;
  const maybeStatus = (err as { status?: number; statusCode?: number } | null)?.status ??
    (err as { status?: number; statusCode?: number } | null)?.statusCode;
  if (typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 600) {
    return maybeStatus;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  if (msg.includes('timed out') || msg.includes('timeout')) {
    return 504;
  }
  if (msg.includes('429') || msg.includes('rate limit') || msg.includes('quota')) {
    return 429;
  }
  if (msg.includes('404') || msg.includes('not found')) {
    return 404;
  }
  if (msg.includes('400') || msg.includes('bad request') || msg.includes('invalid argument')) {
    return 400;
  }
  if (msg.includes('401') || msg.includes('403') || msg.includes('api key') || msg.includes('unauthorized')) {
    return 401;
  }
  return 502;
}

function sanitizeGeminiModelName(requestedModel: unknown): string {
  if (typeof requestedModel !== 'string') return DEFAULT_GEMINI_MODEL;
  const cleaned = requestedModel
    .trim()
    .replace(/^models\//i, '')
    .replace(/[^a-zA-Z0-9._-]/g, '');
  return cleaned || DEFAULT_GEMINI_MODEL;
}

interface ServerAiGenerationResult {
  code: string;
  files: Partial<GeneratedProjectFiles>;
  appName?: string;
  packageId?: string;
  model: string;
  rawResponse?: string;
  parseMode?: string;
  recoveredNonStreaming?: boolean;
}

interface ServerAiParseOptions {
  existingCss?: string;
  existingJs?: string;
  existingManifest?: string;
  ensureMobileViewport?: boolean;
  useCapacitorSchema?: boolean;
}

type ServerAiProgressHandler = (info: {
  provider: AiProvider;
  model: string;
  stage: 'connecting' | 'streaming' | 'validating' | 'retrying';
  charsReceived: number;
  elapsedMs: number;
  note?: string;
}) => void;

interface IdleTimeoutGuard {
  signal: AbortSignal;
  touch: () => void;
  clear: () => void;
  getAbortReason: () => string | null;
  hasReceivedChunk: () => boolean;
}

function createIdleAbortGuard(
  inactivityMs = 45000,
  totalMs = 150000,
  externalSignal?: AbortSignal,
  firstChunkMs?: number
): IdleTimeoutGuard {
  const controller = new AbortController();
  let abortReason: string | null = null;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let receivedChunk = false;

  const triggerAbort = (reason: string) => {
    if (!abortReason) abortReason = reason;
    if (!controller.signal.aborted) {
      controller.abort(new Error(reason));
    }
  };

  const scheduleIdleTimer = (waitMs: number, initial: boolean) => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      triggerAbort(
        initial
          ? `AI provider stalled (no initial chunk received within ${Math.round(waitMs / 1000)}s).`
          : `AI provider stalled (no chunks received for ${Math.round(waitMs / 1000)}s).`
      );
    }, waitMs);
  };

  const totalTimer = setTimeout(() => {
    triggerAbort(
      `AI generation exceeded maximum ${Math.round(totalMs / 1000)}s limit.`
    );
  }, totalMs);

  const onExternalAbort = () => {
    triggerAbort('AI generation request was canceled.');
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  scheduleIdleTimer(firstChunkMs ?? inactivityMs, true);

  return {
    signal: controller.signal,
    touch: () => {
      receivedChunk = true;
      if (!controller.signal.aborted) {
        scheduleIdleTimer(inactivityMs, false);
      }
    },
    clear: () => {
      if (idleTimer) clearTimeout(idleTimer);
      clearTimeout(totalTimer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
    getAbortReason: () => abortReason,
    hasReceivedChunk: () => receivedChunk,
  };
}

function createGeminiClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractGeminiSdkText(response: unknown): string {
  const candidate = (
    response as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    } | null
  )?.candidates?.[0];
  const parts = candidate?.content?.parts;
  if (Array.isArray(parts)) {
    const nonThoughtParts = parts
      .filter((p) => !p?.thought && typeof p?.text === 'string')
      .map((p) => p.text as string);
    if (nonThoughtParts.length > 0) {
      return nonThoughtParts.join('');
    }
  }
  const directText = (response as { text?: string } | null)?.text;
  if (typeof directText === 'string' && directText) {
    return directText;
  }
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((p) => typeof p?.text === 'string')
    .map((p) => p.text as string)
    .join('');
}

async function runGeminiTextOrJsonCompletion(params: {
  apiKey: string;
  requestedModel: string;
  systemInstruction: string;
  userPrompt: string;
  useJsonSchema: boolean;
  useCapacitorSchema?: boolean;
  firstChunkTimeoutMs?: number;
  idleTimeoutMs?: number;
  totalTimeoutMs?: number;
  onProgress?: ServerAiProgressHandler;
  abortSignal?: AbortSignal;
}): Promise<{
  rawText: string;
  lastFinishReason: string;
  blockReason: string;
  model: string;
  recoveredNonStreaming: boolean;
}> {
  const model = sanitizeGeminiModelName(params.requestedModel);
  const ai = createGeminiClient(params.apiKey);
  const startedAt = Date.now();
  const firstChunkMs = params.firstChunkTimeoutMs ?? 22000;
  const idleMs = params.idleTimeoutMs ?? 45000;
  const totalMs = params.totalTimeoutMs ?? 150000;

  const buildConfig = (signal: AbortSignal): Record<string, unknown> => {
    const config: Record<string, unknown> = {
      systemInstruction: params.systemInstruction,
      abortSignal: signal,
    };
    if (params.useJsonSchema) {
      config.responseMimeType = 'application/json';
      config.responseSchema = params.useCapacitorSchema
        ? {
            type: Type.OBJECT,
            properties: {
              appName: { type: Type.STRING },
              packageId: { type: Type.STRING },
              files: {
                type: Type.OBJECT,
                properties: {
                  'index.html': { type: Type.STRING },
                  'style.css': { type: Type.STRING },
                  'script.js': { type: Type.STRING },
                  'manifest.json': { type: Type.STRING },
                  'capacitor.config.json': { type: Type.STRING },
                },
                required: ['index.html', 'style.css', 'script.js', 'manifest.json'],
              },
            },
            required: ['appName', 'packageId', 'files'],
          }
        : {
            type: Type.OBJECT,
            properties: {
              'index.html': { type: Type.STRING },
              'style.css': { type: Type.STRING },
              'script.js': { type: Type.STRING },
              'manifest.json': { type: Type.STRING },
              extraFiles: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    path: { type: Type.STRING },
                    content: { type: Type.STRING },
                  },
                  required: ['path', 'content'],
                },
              },
            },
            required: ['index.html'],
          };
    }
    return config;
  };

  const runStream = async () => {
    const guard = createIdleAbortGuard(idleMs, totalMs, params.abortSignal, firstChunkMs);
    const config = buildConfig(guard.signal);
    let rawText = '';
    let lastFinishReason = '';
    let blockReason = '';
    let lastProgressAt = 0;

    params.onProgress?.({
      provider: 'gemini',
      model,
      stage: 'connecting',
      charsReceived: 0,
      elapsedMs: Date.now() - startedAt,
    });

    try {
      const stream = await Promise.race([
        ai.models.generateContentStream({
          model,
          contents: params.userPrompt,
          config,
        }),
        new Promise<never>((_, reject) => {
          guard.signal.addEventListener(
            'abort',
            () => reject(new UpstreamApiError(guard.getAbortReason() || 'Gemini request aborted.', 504)),
            { once: true }
          );
        }),
      ]);

      for await (const chunk of stream) {
        if (guard.signal.aborted) {
          throw new UpstreamApiError(guard.getAbortReason() || 'Gemini stream timed out.', 504);
        }
        guard.touch();

        const chunkText = extractGeminiSdkText(chunk);
        if (chunkText) {
          rawText += chunkText;
        }
        const cand = (
          chunk as {
            candidates?: Array<{ finishReason?: string }>;
            promptFeedback?: { blockReason?: string };
          }
        )?.candidates?.[0];
        if (cand?.finishReason) {
          lastFinishReason = String(cand.finishReason);
        }
        const fb = (chunk as { promptFeedback?: { blockReason?: string } })?.promptFeedback;
        if (fb?.blockReason) {
          blockReason = String(fb.blockReason);
        }

        const now = Date.now();
        if (now - lastProgressAt >= 250) {
          lastProgressAt = now;
          params.onProgress?.({
            provider: 'gemini',
            model,
            stage: 'streaming',
            charsReceived: rawText.length,
            elapsedMs: now - startedAt,
          });
        }
      }

      if (guard.signal.aborted) {
        throw new UpstreamApiError(guard.getAbortReason() || 'Gemini stream timed out.', 504);
      }

      return { rawText, lastFinishReason, blockReason };
    } catch (err: unknown) {
      if (guard.signal.aborted && !params.abortSignal?.aborted) {
        throw new UpstreamApiError(
          guard.getAbortReason() || 'Gemini stream timed out.',
          504,
          rawText.slice(0, 20000)
        );
      }
      throw err;
    } finally {
      guard.clear();
    }
  };

  const runNonStreaming = async () => {
    const waitMs = Math.min(60000, totalMs);
    const guard = createIdleAbortGuard(waitMs, waitMs, params.abortSignal, waitMs);
    const config = buildConfig(guard.signal);
    params.onProgress?.({
      provider: 'gemini',
      model,
      stage: 'retrying',
      charsReceived: 0,
      elapsedMs: Date.now() - startedAt,
      note: 'Stream stalled or empty — switching to non-streaming Gemini completion...',
    });

    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: params.userPrompt,
          config,
        }),
        new Promise<never>((_, reject) => {
          guard.signal.addEventListener(
            'abort',
            () => reject(new UpstreamApiError(guard.getAbortReason() || 'Gemini non-streaming request timed out.', 504)),
            { once: true }
          );
        }),
      ]);
      const rawText = extractGeminiSdkText(response);
      const cand = (
        response as {
          candidates?: Array<{ finishReason?: string }>;
          promptFeedback?: { blockReason?: string };
        }
      )?.candidates?.[0];
      const fb = (response as { promptFeedback?: { blockReason?: string } })?.promptFeedback;
      return {
        rawText,
        lastFinishReason: cand?.finishReason ? String(cand.finishReason) : '',
        blockReason: fb?.blockReason ? String(fb.blockReason) : '',
      };
    } catch (err: unknown) {
      if (guard.signal.aborted && !params.abortSignal?.aborted) {
        throw new UpstreamApiError(
          guard.getAbortReason() || 'Gemini non-streaming request timed out.',
          504
        );
      }
      if (err instanceof UpstreamApiError) throw err;
      const errStatus = inferErrorStatusCode(err);
      throw new UpstreamApiError(
        err instanceof Error ? err.message : 'Gemini non-streaming request failed.',
        errStatus
      );
    } finally {
      guard.clear();
    }
  };

  try {
    const streamed = await runStream();
    if (streamed.rawText.trim()) {
      return { ...streamed, model, recoveredNonStreaming: false };
    }
    if (params.abortSignal?.aborted) {
      return { ...streamed, model, recoveredNonStreaming: false };
    }
    const nonStreamed = await runNonStreaming();
    return { ...nonStreamed, model, recoveredNonStreaming: true };
  } catch (err: unknown) {
    const classified = classifyProviderError(err, inferErrorStatusCode(err));
    // Never retry non-streaming on quota/billing/auth/bad-request errors; only recover on stream stalls/timeouts
    if (classified.outcome === 'timeout' && !params.abortSignal?.aborted) {
      const nonStreamed = await runNonStreaming();
      return { ...nonStreamed, model, recoveredNonStreaming: true };
    }
    if (err instanceof UpstreamApiError) throw err;
    throw new UpstreamApiError(
      err instanceof Error ? err.message : 'Gemini API request failed.',
      classified.statusCode
    );
  }
}

async function generateWithGemini(
  apiKey: string,
  requestedModel: string,
  systemInstruction: string,
  userPrompt: string,
  existingIndexHtml?: string,
  options?: {
    onProgress?: ServerAiProgressHandler;
    abortSignal?: AbortSignal;
    parseOptions?: ServerAiParseOptions;
  }
): Promise<ServerAiGenerationResult> {
  const model = sanitizeGeminiModelName(requestedModel);
  const startedAt = Date.now();
  const useCapacitorSchema = Boolean(options?.parseOptions?.useCapacitorSchema);

  let attemptResult: {
    rawText: string;
    lastFinishReason: string;
    blockReason: string;
    model: string;
    recoveredNonStreaming: boolean;
  };
  try {
    attemptResult = await runGeminiTextOrJsonCompletion({
      apiKey,
      requestedModel: model,
      systemInstruction,
      userPrompt,
      useJsonSchema: true,
      useCapacitorSchema,
      onProgress: options?.onProgress,
      abortSignal: options?.abortSignal,
    });
  } catch (err: unknown) {
    const errText = err instanceof Error ? err.message.toLowerCase() : '';
    const errStatus = inferErrorStatusCode(err);
    if (
      errStatus === 400 &&
      (errText.includes('schema') ||
        errText.includes('responsemimetype') ||
        errText.includes('response_mime_type') ||
        errText.includes('json'))
    ) {
      attemptResult = await runGeminiTextOrJsonCompletion({
        apiKey,
        requestedModel: model,
        systemInstruction,
        userPrompt,
        useJsonSchema: false,
        onProgress: options?.onProgress,
        abortSignal: options?.abortSignal,
      });
    } else if (err instanceof UpstreamApiError) {
      throw err;
    } else {
      throw new UpstreamApiError(
        err instanceof Error ? err.message : 'Gemini API request failed.',
        errStatus
      );
    }
  }

  options?.onProgress?.({
    provider: 'gemini',
    model,
    stage: 'validating',
    charsReceived: attemptResult.rawText.length,
    elapsedMs: Date.now() - startedAt,
  });

  let parsed = parseAiGeneratedResponse(attemptResult.rawText, {
    existingIndexHtml,
    existingCss: options?.parseOptions?.existingCss,
    existingJs: options?.parseOptions?.existingJs,
    existingManifest: options?.parseOptions?.existingManifest,
    ensureMobileViewport: options?.parseOptions?.ensureMobileViewport,
    finishReason: attemptResult.lastFinishReason,
  });

  // If schema-wrapped JSON output was truncated or malformed, retry cleanly once without JSON schema wrapper
  if (!parsed.ok && parsed.truncationDetected && !options?.abortSignal?.aborted) {
    try {
      options?.onProgress?.({
        provider: 'gemini',
        model,
        stage: 'retrying',
        charsReceived: attemptResult.rawText.length,
        elapsedMs: Date.now() - startedAt,
        note: 'Retrying without strict schema wrapper to recover complete code...',
      });
      const retryAttempt = await runGeminiTextOrJsonCompletion({
        apiKey,
        requestedModel: model,
        systemInstruction,
        userPrompt,
        useJsonSchema: false,
        onProgress: options?.onProgress,
        abortSignal: options?.abortSignal,
      });
      const retryParsed = parseAiGeneratedResponse(retryAttempt.rawText, {
        existingIndexHtml,
        existingCss: options?.parseOptions?.existingCss,
        existingJs: options?.parseOptions?.existingJs,
        existingManifest: options?.parseOptions?.existingManifest,
        ensureMobileViewport: options?.parseOptions?.ensureMobileViewport,
        finishReason: retryAttempt.lastFinishReason,
      });
      attemptResult = retryAttempt;
      parsed = retryParsed;
    } catch {
      // Keep original diagnostics if clean retry also fails
    }
  }

  const indexHtml = (parsed.files['index.html'] || '').trim();
  const validation = validateProjectFilesBeforeApply(parsed.files, {
    finishReason: attemptResult.lastFinishReason,
    rawText: parsed.parseMode === 'raw-html' ? attemptResult.rawText : '',
  });

  if (!parsed.ok || !indexHtml || !validation.valid) {
    const reasonSuffix = attemptResult.blockReason
      ? ` (blocked: ${attemptResult.blockReason})`
      : attemptResult.lastFinishReason && attemptResult.lastFinishReason !== 'STOP'
        ? ` (finishReason: ${attemptResult.lastFinishReason})`
        : '';
    const detailMsg =
      validation.reason ||
      parsed.validationError ||
      `Gemini (${model}) response did not include a valid index.html${reasonSuffix}.`;
    throw new UpstreamApiError(
      detailMsg,
      502,
      attemptResult.rawText.slice(0, 20000)
    );
  }

  return {
    code: parsed.bundledHtml || indexHtml,
    files: parsed.files,
    ...(parsed.appName ? { appName: parsed.appName } : {}),
    ...(parsed.packageId ? { packageId: parsed.packageId } : {}),
    model,
    rawResponse: attemptResult.rawText,
    parseMode: parsed.parseMode,
    recoveredNonStreaming: attemptResult.recoveredNonStreaming,
  };
}

async function readOpenAiCompatibleResponse(
  url: string,
  headers: Record<string, string>,
  payload: Record<string, unknown>,
  provider: AiProvider,
  fallbackModel: string,
  options?: {
    onProgress?: ServerAiProgressHandler;
    abortSignal?: AbortSignal;
    firstChunkTimeoutMs?: number;
    idleTimeoutMs?: number;
    totalTimeoutMs?: number;
    allowNonStreamingFallback?: boolean;
  }
): Promise<{
  rawText: string;
  model: string;
  finishReason: string;
  recoveredNonStreaming: boolean;
}> {
  const startedAt = Date.now();
  const firstChunkMs = options?.firstChunkTimeoutMs ?? 22000;
  const idleMs = options?.idleTimeoutMs ?? 45000;
  const totalMs = options?.totalTimeoutMs ?? 150000;

  const executeRequest = async (streamMode: boolean) => {
    const guard = createIdleAbortGuard(
      streamMode ? idleMs : Math.min(60000, totalMs),
      totalMs,
      options?.abortSignal,
      streamMode ? firstChunkMs : Math.min(60000, totalMs)
    );

    if (streamMode) {
      options?.onProgress?.({
        provider,
        model: fallbackModel,
        stage: 'connecting',
        charsReceived: 0,
        elapsedMs: 0,
      });
    } else {
      options?.onProgress?.({
        provider,
        model: fallbackModel,
        stage: 'retrying',
        charsReceived: 0,
        elapsedMs: Date.now() - startedAt,
        note: 'Stream stalled — retrying non-streaming completion...',
      });
    }

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        signal: guard.signal,
        body: JSON.stringify({ ...payload, stream: streamMode }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        const errMsg =
          errData?.error?.message ||
          errData?.message ||
          `${provider} API request failed with status ${res.status}.`;
        throw new UpstreamApiError(String(errMsg), res.status);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!streamMode || !res.body || contentType.includes('application/json')) {
        const data = await res.json().catch(() => ({}));
        guard.touch();
        return {
          rawText: String(data?.choices?.[0]?.message?.content ?? ''),
          model: String(data?.model || fallbackModel),
          finishReason: String(data?.choices?.[0]?.finish_reason || ''),
        };
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = '';
      let rawText = '';
      let resolvedModel = fallbackModel;
      let finishReason = '';
      let lastProgressAt = 0;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        guard.touch();
        sseBuffer += decoder.decode(value, { stream: true });

        const lines = sseBuffer.split(/\r?\n/);
        sseBuffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || !line.startsWith('data:')) continue;
          const jsonPart = line.slice(5).trim();
          if (!jsonPart || jsonPart === '[DONE]') continue;

          try {
            const parsedChunk = JSON.parse(jsonPart);
            if (parsedChunk?.model) {
              resolvedModel = String(parsedChunk.model);
            }
            const choice = parsedChunk?.choices?.[0];
            const deltaText =
              typeof choice?.delta?.content === 'string'
                ? choice.delta.content
                : typeof choice?.message?.content === 'string'
                  ? choice.message.content
                  : '';
            if (deltaText) {
              rawText += deltaText;
            }
            if (choice?.finish_reason) {
              finishReason = String(choice.finish_reason);
            }
          } catch {
            // Ignore partial or non-JSON SSE control frames
          }
        }

        const now = Date.now();
        if (now - lastProgressAt >= 250) {
          lastProgressAt = now;
          options?.onProgress?.({
            provider,
            model: resolvedModel,
            stage: 'streaming',
            charsReceived: rawText.length,
            elapsedMs: now - startedAt,
          });
        }
      }

      if (sseBuffer.trim().startsWith('data:')) {
        const trailing = sseBuffer.trim().slice(5).trim();
        if (trailing && trailing !== '[DONE]') {
          try {
            const parsedTrailing = JSON.parse(trailing);
            const choice = parsedTrailing?.choices?.[0];
            const deltaText =
              typeof choice?.delta?.content === 'string' ? choice.delta.content : '';
            if (deltaText) rawText += deltaText;
            if (choice?.finish_reason) finishReason = String(choice.finish_reason);
          } catch {
            // ignore
          }
        }
      }

      return { rawText, model: resolvedModel, finishReason };
    } catch (err: unknown) {
      if (guard.signal.aborted && !options?.abortSignal?.aborted) {
        throw new UpstreamApiError(
          guard.getAbortReason() || `${provider} request timed out.`,
          504
        );
      }
      if (err instanceof UpstreamApiError) throw err;
      throw new UpstreamApiError(
        err instanceof Error ? err.message : `${provider} network failure.`,
        inferErrorStatusCode(err)
      );
    } finally {
      guard.clear();
    }
  };

  try {
    const streamed = await executeRequest(true);
    if (streamed.rawText.trim()) {
      return { ...streamed, recoveredNonStreaming: false };
    }
    if (options?.allowNonStreamingFallback === false || options?.abortSignal?.aborted) {
      return { ...streamed, recoveredNonStreaming: false };
    }
    const nonStreamed = await executeRequest(false);
    return { ...nonStreamed, recoveredNonStreaming: true };
  } catch (err: unknown) {
    const classified = classifyProviderError(err, inferErrorStatusCode(err));
    if (
      options?.allowNonStreamingFallback !== false &&
      classified.outcome === 'timeout' &&
      !options?.abortSignal?.aborted
    ) {
      const nonStreamed = await executeRequest(false);
      return { ...nonStreamed, recoveredNonStreaming: true };
    }
    throw err;
  }
}

async function generateWithOpenAiCompatibleEndpoint(params: {
  endpoint: string;
  headers: Record<string, string>;
  model: string;
  provider: 'groq' | 'cerebras' | 'deepseek' | 'openrouter';
  providerLabel: string;
  systemInstruction: string;
  userPrompt: string;
  existingIndexHtml?: string;
  options?: {
    onProgress?: ServerAiProgressHandler;
    abortSignal?: AbortSignal;
    parseOptions?: ServerAiParseOptions;
  };
}): Promise<ServerAiGenerationResult> {
  const startedAt = Date.now();
  const streamResult = await readOpenAiCompatibleResponse(
    params.endpoint,
    params.headers,
    {
      model: params.model,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
      temperature: 0.4,
    },
    params.provider,
    params.model,
    {
      ...params.options,
      firstChunkTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
      idleTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
    }
  );

  params.options?.onProgress?.({
    provider: params.provider,
    model: streamResult.model,
    stage: 'validating',
    charsReceived: streamResult.rawText.length,
    elapsedMs: Date.now() - startedAt,
  });

  const parsed = parseAiGeneratedResponse(streamResult.rawText, {
    existingIndexHtml: params.existingIndexHtml,
    existingCss: params.options?.parseOptions?.existingCss,
    existingJs: params.options?.parseOptions?.existingJs,
    existingManifest: params.options?.parseOptions?.existingManifest,
    ensureMobileViewport: params.options?.parseOptions?.ensureMobileViewport,
    finishReason: streamResult.finishReason,
  });
  const indexHtml = (parsed.files['index.html'] || '').trim();
  const validation = validateProjectFilesBeforeApply(parsed.files, {
    finishReason: streamResult.finishReason,
    rawText: parsed.parseMode === 'raw-html' ? streamResult.rawText : '',
  });
  if (!parsed.ok || !indexHtml || !validation.valid) {
    throw new UpstreamApiError(
      validation.reason ||
        parsed.validationError ||
        `${params.providerLabel} returned an empty or truncated response.`,
      502,
      streamResult.rawText.slice(0, 20000)
    );
  }
  return {
    code: parsed.bundledHtml || indexHtml,
    files: parsed.files,
    ...(parsed.appName ? { appName: parsed.appName } : {}),
    ...(parsed.packageId ? { packageId: parsed.packageId } : {}),
    model: streamResult.model,
    rawResponse: streamResult.rawText,
    parseMode: parsed.parseMode,
    recoveredNonStreaming: streamResult.recoveredNonStreaming,
  };
}

async function generateWithGroq(
  apiKey: string,
  requestedModel: string,
  systemInstruction: string,
  userPrompt: string,
  existingIndexHtml?: string,
  options?: {
    onProgress?: ServerAiProgressHandler;
    abortSignal?: AbortSignal;
    parseOptions?: ServerAiParseOptions;
  }
): Promise<ServerAiGenerationResult> {
  const model = requestedModel.trim() || ENV_GROQ_MODEL;
  return generateWithOpenAiCompatibleEndpoint({
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    model,
    provider: 'groq',
    providerLabel: 'Groq',
    systemInstruction,
    userPrompt,
    existingIndexHtml,
    options,
  });
}

async function generateWithCerebras(
  apiKey: string,
  requestedModel: string,
  systemInstruction: string,
  userPrompt: string,
  existingIndexHtml?: string,
  options?: {
    onProgress?: ServerAiProgressHandler;
    abortSignal?: AbortSignal;
    parseOptions?: ServerAiParseOptions;
  }
): Promise<ServerAiGenerationResult> {
  const model = requestedModel.trim() || ENV_CEREBRAS_MODEL;
  return generateWithOpenAiCompatibleEndpoint({
    endpoint: 'https://api.cerebras.ai/v1/chat/completions',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    model,
    provider: 'cerebras',
    providerLabel: 'Cerebras',
    systemInstruction,
    userPrompt,
    existingIndexHtml,
    options,
  });
}

async function generateWithDeepSeek(
  apiKey: string,
  requestedModel: string,
  systemInstruction: string,
  userPrompt: string,
  existingIndexHtml?: string,
  options?: {
    onProgress?: ServerAiProgressHandler;
    abortSignal?: AbortSignal;
    parseOptions?: ServerAiParseOptions;
  }
): Promise<ServerAiGenerationResult> {
  const model = requestedModel.trim() || ENV_DEEPSEEK_MODEL;
  return generateWithOpenAiCompatibleEndpoint({
    endpoint: 'https://api.deepseek.com/chat/completions',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    model,
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    systemInstruction,
    userPrompt,
    existingIndexHtml,
    options,
  });
}

async function generateWithOpenRouter(
  apiKey: string,
  requestedModel: string,
  systemInstruction: string,
  userPrompt: string,
  existingIndexHtml?: string,
  options?: {
    onProgress?: ServerAiProgressHandler;
    abortSignal?: AbortSignal;
    parseOptions?: ServerAiParseOptions;
  }
): Promise<ServerAiGenerationResult> {
  const model = requestedModel.trim() || ENV_OPENROUTER_MODEL;
  return generateWithOpenAiCompatibleEndpoint({
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://nexora-builder.local',
      'X-Title': 'NEXORA AI Software Builder',
    },
    model,
    provider: 'openrouter',
    providerLabel: 'OpenRouter',
    systemInstruction,
    userPrompt,
    existingIndexHtml,
    options,
  });
}

async function runPollinationsCompletion(params: {
  requestedModel: string;
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
  onProgress?: ServerAiProgressHandler;
  abortSignal?: AbortSignal;
}): Promise<{
  rawText: string;
  model: string;
}> {
  const resolvedModel = params.requestedModel.trim() || ENV_POLLINATIONS_MODEL;
  const timeoutMs = Math.min(params.timeoutMs ?? CLOUD_STALL_TIMEOUT_MS, CLOUD_STALL_TIMEOUT_MS);
  const guard = createIdleAbortGuard(timeoutMs, timeoutMs, params.abortSignal, timeoutMs);
  const startedAt = Date.now();

  params.onProgress?.({
    provider: 'pollinations',
    model: resolvedModel,
    stage: 'connecting',
    charsReceived: 0,
    elapsedMs: 0,
    note: 'Connecting to Pollinations zero-key AI...',
  });

  try {
    const response = await fetch(POLLINATIONS_TEXT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/plain, application/json',
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: params.userPrompt },
        ],
        model: resolvedModel,
        private: true,
      }),
      signal: guard.signal,
    });

    const bodyText = await response.text().catch(() => '');
    if (!response.ok) {
      throw new UpstreamApiError(
        bodyText.trim() || `Pollinations AI returned HTTP ${response.status}.`,
        response.status >= 400 && response.status < 600 ? response.status : 502
      );
    }

    guard.touch();
    const extracted = extractTextFromPollinationsPayload(bodyText);
    if (!extracted.trim()) {
      throw new UpstreamApiError('Pollinations returned an empty response.', 502);
    }

    params.onProgress?.({
      provider: 'pollinations',
      model: resolvedModel,
      stage: 'streaming',
      charsReceived: extracted.length,
      elapsedMs: Date.now() - startedAt,
    });

    return {
      rawText: extracted,
      model: resolvedModel,
    };
  } catch (err: unknown) {
    if (guard.signal.aborted && !params.abortSignal?.aborted) {
      throw new UpstreamApiError(
        guard.getAbortReason() || `Pollinations timed out after ${Math.round(timeoutMs / 1000)}s.`,
        504
      );
    }
    if (err instanceof UpstreamApiError) throw err;
    throw new UpstreamApiError(
      err instanceof Error ? err.message : 'Pollinations network failure.',
      inferErrorStatusCode(err)
    );
  } finally {
    guard.clear();
  }
}

async function generateWithPollinations(
  requestedModel: string,
  systemInstruction: string,
  userPrompt: string,
  existingIndexHtml?: string,
  options?: {
    onProgress?: ServerAiProgressHandler;
    abortSignal?: AbortSignal;
    parseOptions?: ServerAiParseOptions;
  }
): Promise<ServerAiGenerationResult> {
  const startedAt = Date.now();
  const completion = await runPollinationsCompletion({
    requestedModel,
    systemInstruction,
    userPrompt,
    timeoutMs: CLOUD_STALL_TIMEOUT_MS,
    onProgress: options?.onProgress,
    abortSignal: options?.abortSignal,
  });

  options?.onProgress?.({
    provider: 'pollinations',
    model: completion.model,
    stage: 'validating',
    charsReceived: completion.rawText.length,
    elapsedMs: Date.now() - startedAt,
  });

  const parsed = parseAiGeneratedResponse(completion.rawText, {
    existingIndexHtml,
    existingCss: options?.parseOptions?.existingCss,
    existingJs: options?.parseOptions?.existingJs,
    existingManifest: options?.parseOptions?.existingManifest,
    ensureMobileViewport: options?.parseOptions?.ensureMobileViewport,
  });
  const indexHtml = (parsed.files['index.html'] || '').trim();
  const validation = validateProjectFilesBeforeApply(parsed.files, {
    rawText: parsed.parseMode === 'raw-html' ? completion.rawText : '',
  });
  if (!parsed.ok || !indexHtml || !validation.valid) {
    throw new UpstreamApiError(
      validation.reason ||
        parsed.validationError ||
        'Pollinations returned an empty or truncated response.',
      502,
      completion.rawText.slice(0, 20000)
    );
  }
  return {
    code: parsed.bundledHtml || indexHtml,
    files: parsed.files,
    ...(parsed.appName ? { appName: parsed.appName } : {}),
    ...(parsed.packageId ? { packageId: parsed.packageId } : {}),
    model: completion.model,
    rawResponse: completion.rawText,
    parseMode: parsed.parseMode,
    recoveredNonStreaming: false,
  };
}

function sanitizeSafeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URLs
  }
  return '';
}

function sanitizeDeploySlug(raw: unknown, fallback = 'nexora-app'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function isAllowedCorsOrigin(origin: string, req: Request): boolean {
  if (!origin) return false;
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }
  if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
    return false;
  }

  const configuredCors = (process.env.CORS_ORIGINS || '')
    .split(/[,\n;]+/)
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (configuredCors.includes(parsedOrigin.origin)) {
    return true;
  }

  const appUrlRaw = (process.env.APP_URL || '').trim();
  if (appUrlRaw) {
    try {
      if (new URL(appUrlRaw).origin === parsedOrigin.origin) {
        return true;
      }
    } catch {
      // ignore invalid APP_URL
    }
  }

  const reqHost = String(req.get('x-forwarded-host') || req.get('host') || '').trim();
  if (reqHost && parsedOrigin.host === reqHost) {
    return true;
  }

  const hostname = parsedOrigin.hostname.toLowerCase();
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return true;
  }

  if (parsedOrigin.protocol === 'https:' && hostname.endsWith('.run.app')) {
    return true;
  }

  return false;
}

async function startServer() {
  try {
    const rawAppletCfg = await fs.readFile(
      path.resolve(__dirname, 'firebase-applet-config.json'),
      'utf8'
    );
    const parsedCfg = JSON.parse(rawAppletCfg);
    if (parsedCfg && typeof parsedCfg === 'object') {
      defaultFirebaseServerMeta = {
        apiKey: defaultFirebaseServerMeta.apiKey || String(parsedCfg.apiKey || '').trim(),
        projectId: defaultFirebaseServerMeta.projectId || String(parsedCfg.projectId || '').trim(),
        firestoreDatabaseId:
          defaultFirebaseServerMeta.firestoreDatabaseId !== '(default)'
            ? defaultFirebaseServerMeta.firestoreDatabaseId
            : String(parsedCfg.firestoreDatabaseId || '').trim() || '(default)',
      };
    }
  } catch {
    // firebase-applet-config.json optional
  }

  await serverStore.init({
    envAdminEmails: initialEnvAdmins,
    envFallbackKey: (process.env.NEXORA_SHARED_FALLBACK_KEY || '').trim(),
    envFallbackProvider: initialSharedFallbackProvider,
    envFallbackModel: initialSharedFallbackModel,
  });

  const app = express();
  app.set('trust proxy', 1);

  // Enable strict origin-checked CORS with credentials for signed session cookies across /api/*
  app.use('/api', (req: Request, res: ExpressResponse, next: NextFunction) => {
    const requestOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';

    if (requestOrigin) {
      if (isAllowedCorsOrigin(requestOrigin, req)) {
        res.setHeader('Access-Control-Allow-Origin', requestOrigin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader(
          'Access-Control-Allow-Headers',
          'Content-Type, Authorization, X-Requested-With, X-Firebase-Api-Key, X-Firebase-Project-Id, X-Firestore-Database-Id'
        );
        res.setHeader('Access-Control-Max-Age', '86400');
      } else if (req.method !== 'GET') {
        res.status(403).json({
          error: 'Origin not allowed by NEXORA CORS policy.',
          code: 'CORS_FORBIDDEN',
          statusCode: 403,
        });
        return;
      }
    }

    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  });

  const createJsonRateLimiter = (maxRequests: number, windowMs: number, msg: string) =>
    rateLimit({
      windowMs,
      limit: maxRequests,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      skip: (req) => req.method === 'OPTIONS',
      handler: (_req, res) => {
        res.status(429).json({
          error: msg,
          code: 'RATE_LIMITED',
          statusCode: 429,
        });
      },
    });

  const generalApiLimiter = createJsonRateLimiter(
    120,
    60_000,
    'Too many API requests from this IP. Please slow down and try again shortly.'
  );
  const aiGenerateLimiter = createJsonRateLimiter(
    20,
    60_000,
    'Too many AI generation requests from this IP. Wait a minute before retrying.'
  );
  const privilegedApiLimiter = createJsonRateLimiter(
    30,
    60_000,
    'Too many deploy/admin requests from this IP. Please retry in a minute.'
  );

  app.use('/api', generalApiLimiter);
  app.use(['/api/ai/generate', '/api/ai/refine-prompt', '/api/generate', '/api/website-builder/assist', '/api/android-builder/assist'], aiGenerateLimiter);
  app.use(['/api/admin', '/api/deploy', '/api/github', '/api/health'], privilegedApiLimiter);

  app.use(express.json({ limit: '25mb' }));

  app.use((err: unknown, req: Request, res: ExpressResponse, next: NextFunction) => {
    if (
      err &&
      typeof err === 'object' &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.parse.failed' &&
      req.path.startsWith('/api')
    ) {
      res.status(400).json({
        error: 'Malformed JSON payload in request body.',
        code: 'INVALID_JSON',
        statusCode: 400,
      });
      return;
    }
    next(err);
  });

  app.post('/api/auth/verify-role', async (req, res) => {
    const {
      idToken = '',
      firebaseApiKey = '',
      firebaseProjectId = '',
      firestoreDatabaseId = '',
    } = req.body ?? {};
    const token = extractBearerToken(req, idToken);
    if (!token) {
      res.json({
        authenticated: false,
        uid: '',
        email: '',
        isVerifiedAdmin: false,
        role: 'guest',
        quotas: serverStore.getQuotaConfig(),
      });
      return;
    }

    try {
      const caller = await resolveCallerContext(req, res, {
        idToken: token,
        firebaseApiKey,
        firebaseProjectId,
        firestoreDatabaseId,
      });
      res.json({
        authenticated: caller.authenticated,
        uid: caller.uid,
        email: caller.email,
        emailVerified: caller.emailVerified,
        isVerifiedAdmin: caller.isAdmin,
        role: caller.role,
        plan: caller.plan,
        blocked: caller.blocked,
        usage: caller.usage,
        quotas: serverStore.getQuotaConfig(),
      });
    } catch (err: unknown) {
      const status = inferErrorStatusCode(err);
      res.status(status).json({
        authenticated: false,
        isVerifiedAdmin: false,
        role: 'guest',
        error: err instanceof Error ? err.message : 'Role verification failed.',
      });
    }
  });

  app.post('/api/admin/master-status', async (req, res) => {
    const {
      idToken = '',
      firebaseApiKey = '',
      firebaseProjectId = '',
      firestoreDatabaseId = '',
    } = req.body ?? {};
    const masterState = serverStore.getMasterFallback();
    const quotaCfg = serverStore.getQuotaConfig();
    const hasKey = Boolean(masterState.apiKey.trim());
    let isVerifiedAdmin = false;
    let verifiedRole: 'admin' | 'user' | 'guest' = 'guest';
    let callerUsage: UsageSnapshot | null = null;

    const token = extractBearerToken(req, idToken);
    const fbKey = extractFirebaseApiKey(req, firebaseApiKey);

    if (token && fbKey) {
      try {
        const caller = await resolveCallerContext(req, res, {
          idToken: token,
          firebaseApiKey: fbKey,
          firebaseProjectId,
          firestoreDatabaseId,
        });
        isVerifiedAdmin = caller.isAdmin;
        verifiedRole = caller.role;
        callerUsage = caller.usage;
      } catch {
        isVerifiedAdmin = false;
        verifiedRole = 'guest';
      }
    }

    res.json({
      hasSharedFallbackKey: hasKey,
      provider: masterState.provider,
      model: masterState.model,
      isVerifiedAdmin,
      role: verifiedRole,
      keyHint: isVerifiedAdmin && hasKey ? maskKeyHint(masterState.apiKey) : '',
      updatedAtMs: masterState.updatedAtMs,
      updatedByEmail: isVerifiedAdmin ? masterState.updatedByEmail : '',
      adminEmails: isVerifiedAdmin ? serverStore.getAdminEmails() : [],
      quotas: quotaCfg,
      ...(callerUsage ? { usage: callerUsage } : {}),
    });
  });

  app.post('/api/admin/master-key', async (req, res) => {
    const {
      idToken = '',
      firebaseApiKey = '',
      provider = 'gemini',
      model = '',
      apiKey,
      clearKey = false,
      adminEmailsCsv,
      adminEmails,
      dailyFreeQuota,
      dailyProQuota,
      guestSessionQuota,
    } = req.body ?? {};

    try {
      const verified = await verifyFirebaseIdToken(
        extractBearerToken(req, idToken),
        extractFirebaseApiKey(req, firebaseApiKey)
      );

      if (!verified.emailVerified || !serverStore.isAdminEmail(verified.email)) {
        res.status(403).json({
          error: `Forbidden: "${verified.email}" is not an authorized verified admin in NEXORA_ADMIN_EMAILS.`,
        });
        return;
      }

      const selectedProvider: KeyBasedServerAiProvider =
        provider === 'groq'
          ? 'groq'
          : provider === 'cerebras'
            ? 'cerebras'
            : provider === 'deepseek'
              ? 'deepseek'
              : provider === 'openrouter'
                ? 'openrouter'
                : 'gemini';

      const existingMaster = serverStore.getMasterFallback();
      let resolvedModel = existingMaster.model;
      if (typeof model === 'string' && model.trim()) {
        resolvedModel = model.trim();
      } else if (selectedProvider === 'gemini') {
        resolvedModel = ENV_GEMINI_MODEL;
      } else if (selectedProvider === 'groq') {
        resolvedModel = ENV_GROQ_MODEL;
      } else if (selectedProvider === 'cerebras') {
        resolvedModel = ENV_CEREBRAS_MODEL;
      } else if (selectedProvider === 'deepseek') {
        resolvedModel = ENV_DEEPSEEK_MODEL;
      } else {
        resolvedModel = ENV_OPENROUTER_MODEL;
      }

      const parsedFromCsv =
        typeof adminEmailsCsv === 'string' ? parseEmailCsv(adminEmailsCsv) : [];
      const parsedFromArray = Array.isArray(adminEmails)
        ? Array.from(
            new Set(
              adminEmails
                .map((item) => (typeof item === 'string' ? item.trim().toLowerCase() : ''))
                .filter((item) => item.includes('@'))
            )
          )
        : [];
      const parsedAdmins = parsedFromArray.length > 0 ? parsedFromArray : parsedFromCsv;

      const updated = await serverStore.updateMasterControls({
        provider: selectedProvider,
        model: resolvedModel,
        apiKey: typeof apiKey === 'string' ? apiKey : undefined,
        clearKey: clearKey === true,
        updatedByEmail: verified.email,
        adminEmails: parsedAdmins.length > 0 ? parsedAdmins : undefined,
        quotaConfig: {
          dailyFreeQuota: typeof dailyFreeQuota === 'number' ? dailyFreeQuota : undefined,
          dailyProQuota: typeof dailyProQuota === 'number' ? dailyProQuota : undefined,
          guestSessionQuota: typeof guestSessionQuota === 'number' ? guestSessionQuota : undefined,
        },
      });

      res.json({
        ok: true,
        hasSharedFallbackKey: Boolean(updated.masterFallback.apiKey),
        keyHint: maskKeyHint(updated.masterFallback.apiKey),
        provider: updated.masterFallback.provider,
        model: updated.masterFallback.model,
        updatedAtMs: updated.masterFallback.updatedAtMs,
        updatedByEmail: updated.masterFallback.updatedByEmail,
        adminEmails: updated.adminEmails,
        quotas: updated.quotaConfig,
      });
    } catch (err: unknown) {
      const status = inferErrorStatusCode(err);
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Admin verification failed.',
      });
    }
  });

  app.post('/api/admin/user-status', async (req, res) => {
    const {
      idToken = '',
      firebaseApiKey = '',
      targetUid = '',
      plan,
      blocked,
      email = '',
    } = req.body ?? {};

    try {
      const verified = await verifyFirebaseIdToken(
        extractBearerToken(req, idToken),
        extractFirebaseApiKey(req, firebaseApiKey)
      );

      if (!verified.emailVerified || !serverStore.isAdminEmail(verified.email)) {
        res.status(403).json({
          error: 'Forbidden: Only verified administrators can update user access status.',
        });
        return;
      }

      const cleanUid = typeof targetUid === 'string' ? targetUid.trim() : '';
      if (!cleanUid || !/^[a-zA-Z0-9_-]{1,128}$/.test(cleanUid)) {
        res.status(400).json({ error: 'Valid targetUid is required.' });
        return;
      }

      const saved = await serverStore.setUserAccessRecord(cleanUid, {
        plan: plan === 'pro' ? 'pro' : plan === 'free' ? 'free' : undefined,
        blocked: typeof blocked === 'boolean' ? blocked : undefined,
        email: typeof email === 'string' ? email : undefined,
      });

      res.json({ ok: true, uid: cleanUid, record: saved });
    } catch (err: unknown) {
      const status = inferErrorStatusCode(err);
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Unable to sync user status.',
      });
    }
  });

  // Safe availability check so frontend never reads raw API keys from .env or bundle
  app.get('/api/ai/status', (_req, res) => {
    const geminiEnv = Boolean(getServerEnvProviderKey('gemini'));
    const groqEnv = Boolean(getServerEnvProviderKey('groq'));
    const cerebrasEnv = Boolean(getServerEnvProviderKey('cerebras'));
    const deepseekEnv = Boolean(getServerEnvProviderKey('deepseek'));
    const openrouterEnv = Boolean(getServerEnvProviderKey('openrouter'));
    const masterState = serverStore.getMasterFallback();
    const sharedConfigured = Boolean(masterState.apiKey.trim());

    res.json({
      ok: true,
      defaultProvider: 'gemini',
      defaultGeminiModel: ENV_GEMINI_MODEL,
      quotas: serverStore.getQuotaConfig(),
      providers: {
        gemini: {
          configured: geminiEnv,
          source: geminiEnv ? 'env' : 'none',
          defaultModel: ENV_GEMINI_MODEL,
        },
        groq: {
          configured: groqEnv,
          source: groqEnv ? 'env' : 'none',
          defaultModel: ENV_GROQ_MODEL,
        },
        cerebras: {
          configured: cerebrasEnv,
          source: cerebrasEnv ? 'env' : 'none',
          defaultModel: ENV_CEREBRAS_MODEL,
        },
        deepseek: {
          configured: deepseekEnv,
          source: deepseekEnv ? 'env' : 'none',
          defaultModel: ENV_DEEPSEEK_MODEL,
        },
        openrouter: {
          configured: openrouterEnv,
          source: openrouterEnv ? 'env' : 'none',
          defaultModel: ENV_OPENROUTER_MODEL,
        },
        puter: {
          configured: true,
          zeroKey: true,
          source: 'builtin',
          defaultModel: 'gpt-4o-mini',
        },
        pollinations: {
          configured: true,
          zeroKey: true,
          source: 'builtin',
          defaultModel: ENV_POLLINATIONS_MODEL,
        },
      },
      sharedFallback: {
        configured: sharedConfigured,
        provider: masterState.provider,
        model: masterState.model,
      },
    });
  });

  const handleAiUsageRequest = async (req: Request, res: ExpressResponse) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    try {
      const caller = await resolveCallerContext(req, res, {
        idToken: body.firebaseIdToken ?? body.idToken,
        firebaseApiKey: body.firebaseApiKey,
        firebaseProjectId: body.firebaseProjectId,
        firestoreDatabaseId: body.firestoreDatabaseId,
      });
      res.json({
        ok: true,
        role: caller.role,
        isVerifiedAdmin: caller.isAdmin,
        blocked: caller.blocked,
        usage: caller.usage,
        quotas: serverStore.getQuotaConfig(),
      });
    } catch (err: unknown) {
      const status = inferErrorStatusCode(err);
      res.status(status).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to resolve AI usage quota.',
      });
    }
  };

  app.get('/api/ai/usage', handleAiUsageRequest);
  app.post('/api/ai/usage', handleAiUsageRequest);

  type CandidateProvider = AiProvider | 'openai-compatible';

  interface SanitizedCustomServerKey {
    id: string;
    name: string;
    provider: KeyBasedServerAiProvider | 'openai-compatible';
    apiKey: string;
    endpointUrl: string;
    model: string;
  }

  function sanitizeCustomOpenAiEndpoint(rawUrl: unknown): string | null {
    if (typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.length > 400) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:') return null;
      const host = parsed.hostname.toLowerCase();
      if (
        !host ||
        host === 'localhost' ||
        host === '0.0.0.0' ||
        host === '::1' ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        /^127\./.test(host) ||
        /^10\./.test(host) ||
        /^192\.168\./.test(host) ||
        /^169\.254\./.test(host) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(host)
      ) {
        return null;
      }
      return parsed.toString().replace(/\/+$/, '');
    } catch {
      return null;
    }
  }

  function resolveOpenAiChatCompletionsUrl(baseOrFullUrl: string): string {
    const clean = baseOrFullUrl.replace(/\/+$/, '');
    if (/\/(chat\/completions|completions)$/i.test(clean)) {
      return clean;
    }
    return `${clean}/chat/completions`;
  }

  function resolveOpenAiModelsUrl(baseOrFullUrl: string): string {
    const clean = baseOrFullUrl.replace(/\/+$/, '');
    if (/\/chat\/completions$/i.test(clean)) {
      return clean.replace(/\/chat\/completions$/i, '/models');
    }
    if (/\/models$/i.test(clean)) {
      return clean;
    }
    return `${clean}/models`;
  }

  function parseSanitizedCustomAiKeys(raw: unknown): SanitizedCustomServerKey[] {
    if (!Array.isArray(raw)) return [];
    const seen = new Set<string>();
    const out: SanitizedCustomServerKey[] = [];
    for (let i = 0; i < raw.length && out.length < 100; i += 1) {
      const item = raw[i];
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      if (rec.enabled === false || rec.useForAiFallback === false) continue;
      const apiKey = typeof rec.apiKey === 'string' ? rec.apiKey.trim() : '';
      if (!isUsableApiKeyString(apiKey)) continue;
      const provRaw = typeof rec.provider === 'string' ? rec.provider.trim() : '';
      const provider: SanitizedCustomServerKey['provider'] | null =
        provRaw === 'gemini' ||
        provRaw === 'groq' ||
        provRaw === 'cerebras' ||
        provRaw === 'deepseek' ||
        provRaw === 'openrouter' ||
        provRaw === 'openai-compatible'
          ? provRaw
          : null;
      if (!provider) continue;
      let endpointUrl = '';
      if (provider === 'openai-compatible') {
        const cleanUrl = sanitizeCustomOpenAiEndpoint(rec.endpointUrl);
        if (!cleanUrl) continue;
        endpointUrl = cleanUrl;
      }
      const model =
        typeof rec.model === 'string' && rec.model.trim()
          ? rec.model.trim().slice(0, 160)
          : provider === 'gemini'
            ? ENV_GEMINI_MODEL
            : provider === 'groq'
              ? ENV_GROQ_MODEL
              : provider === 'cerebras'
                ? ENV_CEREBRAS_MODEL
                : provider === 'deepseek'
                  ? ENV_DEEPSEEK_MODEL
                  : provider === 'openrouter'
                    ? ENV_OPENROUTER_MODEL
                    : '';
      if (provider === 'openai-compatible' && !model) continue;
      const dedupeKey = `${provider}::${endpointUrl}::${apiKey}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      out.push({
        id: typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim().slice(0, 64) : `ck_${i}`,
        name:
          typeof rec.name === 'string' && rec.name.trim()
            ? rec.name.trim().slice(0, 80)
            : provider,
        provider,
        apiKey,
        endpointUrl,
        model,
      });
    }
    return out;
  }

  interface CandidateTarget {
    provider: CandidateProvider;
    wireProvider: AiProvider;
    model: string;
    apiKey: string;
    endpointUrl?: string;
    label?: string;
    cooldownKey: string;
    source: 'env' | 'client-override' | 'shared-fallback' | 'zero-key-online' | 'custom-key';
  }

  const resolveServerAiCandidates = (opts: {
    selectedProvider: AiProvider;
    selectedModel: string;
    caller: ResolvedCallerContext;
    apiKey?: unknown;
    providerKeys?: unknown;
    customApiKeys?: unknown;
    enabledProviders?: unknown;
    models?: unknown;
    autoFallback?: unknown;
    fallbackProvider?: unknown;
    useSharedFallback?: unknown;
  }): {
    candidates: CandidateTarget[];
    skippedAttempts: ProviderAttemptRecord[];
    resolvedPrimaryProvider: AiProvider;
    resolvedPrimaryModel: string;
    errorStatus?: number;
    errorCode?: string;
    errorMessage?: string;
  } => {
    const candidates: CandidateTarget[] = [];
    const skippedAttempts: ProviderAttemptRecord[] = [];
    const masterState = serverStore.getMasterFallback();

    if (opts.useSharedFallback === true) {
      if (!isUsableApiKeyString(masterState.apiKey)) {
        return {
          candidates: [],
          skippedAttempts: [],
          resolvedPrimaryProvider: opts.selectedProvider,
          resolvedPrimaryModel: opts.selectedModel,
          errorStatus: 503,
          errorCode: 'MISSING_API_KEY',
          errorMessage:
            'No Admin Shared Fallback key is configured on the server (.env or Admin Panel).',
        };
      }
      if (!opts.caller.authenticated) {
        return {
          candidates: [],
          skippedAttempts: [],
          resolvedPrimaryProvider: opts.selectedProvider,
          resolvedPrimaryModel: opts.selectedModel,
          errorStatus: 401,
          errorCode: 'UNAUTHORIZED',
          errorMessage: 'Sign in with Firebase Auth to use the shared fallback pool.',
        };
      }

      candidates.push({
        provider: masterState.provider,
        wireProvider: masterState.provider,
        model: masterState.model,
        apiKey: masterState.apiKey.trim(),
        cooldownKey: `shared:${masterState.provider}`,
        source: 'shared-fallback',
      });
      return {
        candidates,
        skippedAttempts,
        resolvedPrimaryProvider: masterState.provider,
        resolvedPrimaryModel: masterState.model,
      };
    }

    const clientProviderKeys =
      opts.providerKeys &&
      typeof opts.providerKeys === 'object' &&
      !Array.isArray(opts.providerKeys)
        ? (opts.providerKeys as Record<string, unknown>)
        : null;
    const singleOverrideKey =
      typeof opts.apiKey === 'string' && isUsableApiKeyString(opts.apiKey)
        ? opts.apiKey.trim()
        : '';
    const customKeysList = parseSanitizedCustomAiKeys(opts.customApiKeys);
    const enabledMap =
      opts.enabledProviders &&
      typeof opts.enabledProviders === 'object' &&
      !Array.isArray(opts.enabledProviders)
        ? (opts.enabledProviders as Record<string, unknown>)
        : null;
    const modelsMap =
      opts.models && typeof opts.models === 'object' && !Array.isArray(opts.models)
        ? (opts.models as Record<string, unknown>)
        : null;

    const isProvEnabled = (prov: AiProvider): boolean => {
      if (!enabledMap) return true;
      return enabledMap[prov] !== false;
    };

    const resolveKey = (
      prov: AiProvider
    ): { key: string; source: 'env' | 'client-override' | 'zero-key-online' } => {
      if (prov === 'pollinations') {
        return { key: '__zero_key__', source: 'zero-key-online' };
      }
      if (prov === opts.selectedProvider && singleOverrideKey) {
        return { key: singleOverrideKey, source: 'client-override' };
      }
      const multiOverride = clientProviderKeys?.[prov];
      if (typeof multiOverride === 'string' && isUsableApiKeyString(multiOverride)) {
        return { key: multiOverride.trim(), source: 'client-override' };
      }
      const envKey = getServerEnvProviderKey(prov);
      return { key: envKey, source: 'env' };
    };

    const resolveModel = (prov: AiProvider): string => {
      if (prov === opts.selectedProvider && opts.selectedModel) {
        return opts.selectedModel;
      }
      const mapModel = modelsMap?.[prov];
      if (typeof mapModel === 'string' && mapModel.trim()) {
        return mapModel.trim();
      }
      if (prov === 'gemini') return ENV_GEMINI_MODEL;
      if (prov === 'groq') return ENV_GROQ_MODEL;
      if (prov === 'cerebras') return ENV_CEREBRAS_MODEL;
      if (prov === 'deepseek') return ENV_DEEPSEEK_MODEL;
      if (prov === 'openrouter') return ENV_OPENROUTER_MODEL;
      return ENV_POLLINATIONS_MODEL;
    };

    const enableFallback = opts.autoFallback !== false;
    const preferredFallback =
      typeof opts.fallbackProvider === 'string' &&
      VALID_AI_PROVIDERS.has(opts.fallbackProvider as AiProvider)
        ? (opts.fallbackProvider as AiProvider)
        : null;

    const orderedProviders: AiProvider[] = enableFallback
      ? Array.from(
          new Set<AiProvider>([
            opts.selectedProvider,
            ...(preferredFallback ? [preferredFallback] : []),
            'gemini',
            'groq',
            'cerebras',
            'deepseek',
            'openrouter',
            'pollinations',
          ])
        )
      : [opts.selectedProvider];

    const configuredEntries: Array<{
      target: CandidateTarget;
      cooldownReason: string | null;
    }> = [];

    for (const prov of orderedProviders) {
      if (prov === 'pollinations' && enableFallback) {
        // Queue custom OpenAI-compatible AI endpoints before anonymous zero-key Pollinations fallback
        for (const ck of customKeysList) {
          if (ck.provider !== 'openai-compatible') continue;
          const ckCooldown = `custom:${ck.id}`;
          configuredEntries.push({
            target: {
              provider: 'openai-compatible',
              wireProvider: 'openrouter',
              model: ck.model,
              apiKey: ck.apiKey,
              endpointUrl: ck.endpointUrl,
              label: ck.name,
              cooldownKey: ckCooldown,
              source: 'custom-key',
            },
            cooldownReason: getActiveServerProviderCooldown(ckCooldown),
          });
        }
      }

      const modelName = resolveModel(prov);
      if (!isProvEnabled(prov)) {
        skippedAttempts.push({
          provider: prov,
          model: modelName,
          ok: false,
          outcome: 'skipped',
          reason: 'Disabled in Settings',
        });
        continue;
      }

      const matchingCustomKeys = customKeysList.filter((ck) => ck.provider === prov);
      const { key, source } = resolveKey(prov);
      if (!key && matchingCustomKeys.length === 0) {
        skippedAttempts.push({
          provider: prov,
          model: modelName,
          ok: false,
          outcome: 'skipped',
          reason: 'Not configured (missing or invalid API key)',
        });
        continue;
      }

      const seenProvKeys = new Set<string>();
      if (key) {
        seenProvKeys.add(key);
        configuredEntries.push({
          target: {
            provider: prov,
            wireProvider: prov,
            model: modelName,
            apiKey: key,
            cooldownKey: prov,
            source,
          },
          cooldownReason: getActiveServerProviderCooldown(prov),
        });
      }

      for (const ck of matchingCustomKeys) {
        if (seenProvKeys.has(ck.apiKey)) continue;
        seenProvKeys.add(ck.apiKey);
        const ckCooldown = `custom:${ck.id}`;
        configuredEntries.push({
          target: {
            provider: prov,
            wireProvider: prov,
            model: ck.model || modelName,
            apiKey: ck.apiKey,
            label: ck.name,
            cooldownKey: ckCooldown,
            source: 'custom-key',
          },
          cooldownReason: getActiveServerProviderCooldown(ckCooldown),
        });
      }
    }

    if (!enableFallback) {
      for (const ck of customKeysList) {
        if (ck.provider !== 'openai-compatible') continue;
        const ckCooldown = `custom:${ck.id}`;
        configuredEntries.push({
          target: {
            provider: 'openai-compatible',
            wireProvider: 'openrouter',
            model: ck.model,
            apiKey: ck.apiKey,
            endpointUrl: ck.endpointUrl,
            label: ck.name,
            cooldownKey: ckCooldown,
            source: 'custom-key',
          },
          cooldownReason: getActiveServerProviderCooldown(ckCooldown),
        });
      }
    }

    const readyEntries = configuredEntries.filter((item) => !item.cooldownReason);
    if (readyEntries.length > 0) {
      for (const item of configuredEntries) {
        if (item.cooldownReason) {
          skippedAttempts.push({
            provider: item.target.wireProvider,
            model: item.target.label
              ? `${item.target.label} (${item.target.model})`
              : item.target.model,
            ok: false,
            outcome: 'skipped',
            reason: `Skipped temporarily (recent quota/rate-limit: ${item.cooldownReason})`,
          });
        } else {
          candidates.push(item.target);
        }
      }
    } else {
      // If every configured provider is in cooldown, attempt them anyway so the user isn't deadlocked
      for (const item of configuredEntries) {
        candidates.push(item.target);
      }
    }

    if (candidates.length === 0) {
      return {
        candidates: [],
        skippedAttempts,
        resolvedPrimaryProvider: opts.selectedProvider,
        resolvedPrimaryModel: opts.selectedModel,
        errorStatus: 503,
        errorCode: 'MISSING_API_KEY',
        errorMessage:
          'All cloud AI providers are currently disabled or unconfigured. Enable Pollinations/Puter zero-key fallback or add a free Gemini, Groq, Cerebras, DeepSeek, OpenRouter, or custom key in Settings.',
      };
    }

    return {
      candidates,
      skippedAttempts,
      resolvedPrimaryProvider: opts.selectedProvider,
      resolvedPrimaryModel: opts.selectedModel,
    };
  };

  const handleAiGenerateRequest = async (req: Request, res: ExpressResponse) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({
        error: 'Request body must be a JSON object.',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    const {
      prompt,
      platform = 'Website',
      generatorPreset = 'standard',
      capacitorPackageId = '',
      currentCode = '',
      currentFiles = null,
      mode = 'create',
      provider = 'gemini',
      model = '',
      backendDatabase = 'none',
      apiKey,
      providerKeys,
      customApiKeys,
      enabledProviders,
      models,
      autoFallback = true,
      fallbackProvider = 'auto',
      useSharedFallback = false,
      firebaseIdToken = '',
      firebaseApiKey = '',
      firebaseProjectId = '',
      firestoreDatabaseId = '',
    } = req.body as Record<string, unknown>;

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({
        error: 'Validation error: "prompt" must be a non-empty string.',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    if (prompt.length > 50000) {
      res.status(400).json({
        error: 'Validation error: "prompt" exceeds the 50,000 character limit.',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    if (
      provider !== undefined &&
      provider !== null &&
      provider !== '' &&
      (typeof provider !== 'string' || !VALID_AI_PROVIDERS.has(provider as AiProvider))
    ) {
      res.status(400).json({
        error: `Validation error: unsupported provider "${String(provider)}". Allowed values: gemini, groq, cerebras, deepseek, openrouter, pollinations.`,
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    if (mode !== undefined && mode !== 'create' && mode !== 'refine') {
      res.status(400).json({
        error: 'Validation error: "mode" must be "create" or "refine".',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    let selectedProvider: AiProvider =
      typeof provider === 'string' && VALID_AI_PROVIDERS.has(provider as AiProvider)
        ? (provider as AiProvider)
        : 'gemini';
    let selectedModel = typeof model === 'string' ? model.trim() : '';
    const selectedPlatform: TargetPlatform =
      platform === 'Android APK' || platform === 'Windows EXE' ? platform : 'Website';
    const selectedPreset: GeneratorPreset =
      generatorPreset === 'app-builder'
        ? 'app-builder'
        : generatorPreset === 'offline-pwa'
          ? 'offline-pwa'
          : generatorPreset === 'capacitor-android'
            ? 'capacitor-android'
            : generatorPreset === 'spatial-3d-8d'
              ? 'spatial-3d-8d'
              : 'standard';
    const preferredPackageId = sanitizeAndroidPackageId(capacitorPackageId) || undefined;
    const selectedMode: 'create' | 'refine' = mode === 'refine' ? 'refine' : 'create';
    const selectedBackend: BackendDatabaseOption =
      backendDatabase === 'firebase' ||
      backendDatabase === 'supabase' ||
      backendDatabase === 'both'
        ? backendDatabase
        : 'none';

    const currentFilesObj =
      currentFiles && typeof currentFiles === 'object' && !Array.isArray(currentFiles)
        ? (currentFiles as Record<string, unknown>)
        : null;

    const existingIndexHtml =
      currentFilesObj && typeof currentFilesObj['index.html'] === 'string'
        ? currentFilesObj['index.html']
        : typeof currentCode === 'string'
          ? currentCode
          : '';
    const existingCss =
      currentFilesObj && typeof currentFilesObj['style.css'] === 'string'
        ? currentFilesObj['style.css']
        : '';
    const existingJs =
      currentFilesObj && typeof currentFilesObj['script.js'] === 'string'
        ? currentFilesObj['script.js']
        : '';
    const existingManifest =
      currentFilesObj && typeof currentFilesObj['manifest.json'] === 'string'
        ? currentFilesObj['manifest.json']
        : '';

    const parseOptions: ServerAiParseOptions = {
      ...(selectedMode === 'refine'
        ? {
            existingCss,
            existingJs,
            existingManifest,
          }
        : {}),
      ensureMobileViewport:
        selectedPreset === 'capacitor-android' || selectedPreset === 'app-builder',
      useCapacitorSchema:
        selectedPreset === 'capacitor-android' || selectedPreset === 'app-builder',
    };

    if (
      selectedMode === 'refine' &&
      !existingIndexHtml.trim() &&
      (!currentCode || typeof currentCode !== 'string' || !currentCode.trim())
    ) {
      res.status(400).json({
        error: 'No existing HTML code found to refine. Generate an app first.',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    const refineContextBlock = (() => {
      if (currentFiles && typeof currentFiles === 'object' && !Array.isArray(currentFiles)) {
        const filesMap = currentFiles as Record<string, unknown>;
        const filteredFiles: Record<string, string> = {
          'index.html': String(filesMap['index.html'] ?? existingIndexHtml ?? ''),
          'style.css': String(filesMap['style.css'] ?? ''),
          'script.js': String(filesMap['script.js'] ?? ''),
          'manifest.json': String(filesMap['manifest.json'] ?? ''),
        };
        for (const [fname, val] of Object.entries(filesMap)) {
          if (
            !filteredFiles[fname] &&
            typeof val === 'string' &&
            !val.startsWith('data:image/')
          ) {
            filteredFiles[fname] = val;
          }
        }
        return JSON.stringify(filteredFiles, null, 2);
      }
      return typeof currentCode === 'string' ? currentCode : '';
    })();

    const buildPromptsForProvider = (targetProv: CandidateProvider) => {
      if (selectedPreset === 'app-builder') {
        const systemInstruction = buildAppBuilderSystemPrompt(
          selectedPlatform,
          selectedMode,
          selectedBackend,
          preferredPackageId
        );
        const userPrompt =
          selectedMode === 'refine'
            ? `Modify the following existing multi-screen Web & Mobile-ready App Builder project and return ONLY valid JSON with appName, packageId, and files ("index.html", "style.css", "script.js", "manifest.json", "capacitor.config.json").\n\nRequested changes:\n${prompt.trim()}\n\nCurrent project files:\n${refineContextBlock}`
            : `Build a complete interactive multi-screen Web & Mobile-ready application (multi-view navigation, client state with localStorage persistence, forms/cards, responsive mobile-first layout, manifest.json, and capacitor.config.json) for:\n${prompt.trim()}`;
        return { systemInstruction, userPrompt };
      }

      if (selectedPreset === 'offline-pwa') {
        const systemInstruction = buildOfflinePwaSystemPrompt(
          selectedPlatform,
          selectedMode,
          selectedBackend
        );
        const userPrompt =
          selectedMode === 'refine'
            ? `Refine the following existing Offline-Ready PWA project and return ONLY valid JSON with appName and files ("index.html", "style.css", "script.js", "manifest.json", "service-worker.js") while keeping IndexedDB/localStorage persistence and online/offline handling intact.\n\nRequested changes:\n${prompt.trim()}\n\nCurrent project files:\n${refineContextBlock}`
            : `Build a complete Offline-Ready PWA application with manifest.json, service-worker.js, IndexedDB + localStorage persistence, online/offline indicator, and install prompt for:\n${prompt.trim()}`;
        return { systemInstruction, userPrompt };
      }

      if (selectedPreset === 'capacitor-android') {
        const systemInstruction = buildCapacitorAndroidSystemPrompt(
          selectedMode,
          selectedBackend,
          preferredPackageId
        );
        const userPrompt =
          selectedMode === 'refine'
            ? `Modify the following existing Capacitor Android mobile web app and return ONLY valid JSON in the required { "appName", "packageId", "files": { "index.html", "style.css", "script.js", "manifest.json" } } structure.\n\nRequested changes:\n${prompt.trim()}\n\nCurrent project files:\n${refineContextBlock}`
            : `App idea:\n${prompt.trim()}`;
        return { systemInstruction, userPrompt };
      }

      if (selectedPreset === 'spatial-3d-8d') {
        const structuredJson = targetProv === 'gemini';
        const systemInstruction = buildSpatial3d8dSystemPrompt(
          selectedMode,
          selectedBackend,
          structuredJson
        );
        const userPrompt =
          selectedMode === 'refine'
            ? `Refine the following 3D-to-8D Three.js spatial scene builder while keeping index.html, style.css, script.js, and manifest.json intact (with 3D–8D modes, Web Audio spatial panning, and 4K MediaRecorder video download).\n\nRequested changes:\n${prompt.trim()}\n\nCurrent project files:\n${refineContextBlock}`
            : `Create a pure-code 3D-to-8D Three.js spatial visual & audio scene builder with Ultra HD 4K (3840x2160), 1080p, and 720p canvas.captureStream() + MediaRecorder direct video download for:\n${prompt.trim()}`;
        return { systemInstruction, userPrompt };
      }

      const systemInstruction =
        targetProv === 'gemini'
          ? buildGeminiStructuredSystemPrompt(selectedPlatform, selectedMode, selectedBackend)
          : buildStrictSystemPrompt(selectedPlatform, selectedMode, selectedBackend);

      const userPrompt =
        selectedMode === 'refine'
          ? targetProv === 'gemini'
            ? `Modify the following existing ${selectedPlatform} project files and return updated structured JSON ("index.html", "style.css", "script.js", "manifest.json", and optional "extraFiles" for any non-web language files).\n\nRequested changes:\n${prompt.trim()}\n\nCurrent project files:\n${refineContextBlock}`
            : `Modify the following existing ${selectedPlatform} application.\n\nRequested changes:\n${prompt.trim()}\n\nCurrent project source:\n${typeof currentCode === 'string' && currentCode.trim() ? currentCode : existingIndexHtml}`
          : targetProv === 'gemini'
            ? `Build a complete, working, multi-feature ${selectedPlatform} application and return structured JSON ("index.html", "style.css", "script.js", "manifest.json", and optional "extraFiles" if extra language files such as .py, .ts, .tsx, .java, .c, .cpp, .php, .sql, .yml, or .md are requested) for:\n${prompt.trim()}`
            : `Build a complete, working, multi-feature ${selectedPlatform} application for:\n${prompt.trim()}`;

      return { systemInstruction, userPrompt };
    };

    let caller: ResolvedCallerContext;
    try {
      caller = await resolveCallerContext(req, res, {
        idToken: firebaseIdToken,
        firebaseApiKey,
        firebaseProjectId,
        firestoreDatabaseId,
      });
    } catch (authErr: unknown) {
      const statusCode = inferErrorStatusCode(authErr);
      res.status(statusCode).json({
        error:
          authErr instanceof Error
            ? authErr.message
            : 'Authentication verification failed.',
        code: statusCode >= 500 ? 'AUTH_VERIFICATION_UNAVAILABLE' : 'UNAUTHORIZED',
        statusCode,
      });
      return;
    }

    if (caller.blocked) {
      res.status(403).json({
        error: 'Your NEXORA account has been suspended by an administrator.',
        code: 'ACCOUNT_BLOCKED',
        statusCode: 403,
        usage: caller.usage,
      });
      return;
    }

    const resolution = resolveServerAiCandidates({
      selectedProvider,
      selectedModel,
      caller,
      apiKey,
      providerKeys,
      customApiKeys,
      enabledProviders,
      models,
      autoFallback,
      fallbackProvider,
      useSharedFallback,
    });
    selectedProvider = resolution.resolvedPrimaryProvider;
    selectedModel = resolution.resolvedPrimaryModel;

    if (resolution.errorStatus || resolution.candidates.length === 0) {
      res.status(resolution.errorStatus || 503).json({
        error: resolution.errorMessage || 'No AI API key configured.',
        code: resolution.errorCode || 'MISSING_API_KEY',
        statusCode: resolution.errorStatus || 503,
        provider: selectedProvider,
        attempts: resolution.skippedAttempts,
      });
      return;
    }

    const candidates = resolution.candidates;
    const executedAttempts: ProviderAttemptRecord[] = [];

    // Atomic quota reservation BEFORE invoking AI providers (prevents parallel request bypass)
    let activeReservation: QuotaReservation | null = null;
    let reservedUsageSnapshot: UsageSnapshot = caller.usage;
    if (!caller.isAdmin && !caller.usage.unlimited && caller.usage.limit !== null) {
      const reservationOutcome = await serverStore.reserveQuotaSlot({
        actorKeys: caller.actorKeys,
        limit: caller.usage.limit,
        floorUsed: caller.usage.used,
      });
      if (!reservationOutcome.reserved) {
        const exhaustedUsage: UsageSnapshot = {
          used: reservationOutcome.used,
          limit: reservationOutcome.limit,
          remaining: 0,
          unlimited: false,
          period: caller.usage.period,
          role: caller.role,
          plan: caller.plan,
          date: getTodayUtcDateKey(),
        };
        const limitLabel =
          caller.role === 'guest'
            ? `Guest session limit reached (${exhaustedUsage.used}/${exhaustedUsage.limit} generations). Sign in to continue.`
            : `Daily generation quota reached (${exhaustedUsage.used}/${exhaustedUsage.limit} on ${caller.plan.toUpperCase()} plan). Request a Pro upgrade from Admin or try again tomorrow.`;
        res.status(429).json({
          error: limitLabel,
          code: 'QUOTA_EXCEEDED',
          statusCode: 429,
          usage: exhaustedUsage,
        });
        return;
      }
      activeReservation = reservationOutcome.reservation;
      reservedUsageSnapshot = {
        used: reservationOutcome.used,
        limit: reservationOutcome.limit,
        remaining: reservationOutcome.remaining,
        unlimited: false,
        period: caller.usage.period,
        role: caller.role,
        plan: caller.plan,
        date: getTodayUtcDateKey(),
      };
    }

    const wantsStream = req.body.stream === true;
    const streamAbortController = new AbortController();
    let clientDisconnected = false;
    let streamCompletedOrRolledBack = false;

    const cleanupConnectionAbort = () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        streamAbortController.abort();
      }
    };
    req.on('close', cleanupConnectionAbort);

    const writeNdjsonEvent = (eventPayload: Record<string, unknown>) => {
      if (!wantsStream || res.writableEnded || clientDisconnected) return;
      try {
        res.write(`${JSON.stringify(eventPayload)}\n`);
      } catch {
        // Ignore broken pipe writes; close listener handles rollback
      }
    };

    if (wantsStream) {
      res.status(200);
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
    }

    let lastErrorStatus = 502;
    let lastErrorMessage = 'Failed to generate application code.';
    let lastRawResponse: string | undefined;

    for (let idx = 0; idx < candidates.length; idx += 1) {
      if (clientDisconnected) break;
      const candidate = candidates[idx];
      const attemptStart = Date.now();
      const { systemInstruction, userPrompt } = buildPromptsForProvider(candidate.provider);

      writeNdjsonEvent({
        type: 'status',
        stage: 'trying_provider',
        provider: candidate.wireProvider,
        model: candidate.label ? `${candidate.label} (${candidate.model})` : candidate.model,
        attemptIndex: idx + 1,
        totalProviders: candidates.length,
      });

      const progressCallback: ServerAiProgressHandler | undefined = wantsStream
        ? (info) => {
            writeNdjsonEvent({
              type: 'progress',
              ...info,
            });
          }
        : undefined;

      try {
        let result: ServerAiGenerationResult;
        if (candidate.provider === 'groq') {
          result = await generateWithGroq(
            candidate.apiKey,
            candidate.model,
            systemInstruction,
            userPrompt,
            selectedMode === 'refine' ? existingIndexHtml : undefined,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              parseOptions,
            }
          );
        } else if (candidate.provider === 'cerebras') {
          result = await generateWithCerebras(
            candidate.apiKey,
            candidate.model,
            systemInstruction,
            userPrompt,
            selectedMode === 'refine' ? existingIndexHtml : undefined,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              parseOptions,
            }
          );
        } else if (candidate.provider === 'deepseek') {
          result = await generateWithDeepSeek(
            candidate.apiKey,
            candidate.model,
            systemInstruction,
            userPrompt,
            selectedMode === 'refine' ? existingIndexHtml : undefined,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              parseOptions,
            }
          );
        } else if (candidate.provider === 'openrouter') {
          result = await generateWithOpenRouter(
            candidate.apiKey,
            candidate.model,
            systemInstruction,
            userPrompt,
            selectedMode === 'refine' ? existingIndexHtml : undefined,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              parseOptions,
            }
          );
        } else if (candidate.provider === 'openai-compatible' && candidate.endpointUrl) {
          result = await generateWithOpenAiCompatibleEndpoint({
            endpoint: resolveOpenAiChatCompletionsUrl(candidate.endpointUrl),
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${candidate.apiKey}`,
            },
            model: candidate.model,
            provider: 'openrouter',
            providerLabel: candidate.label || 'Custom Endpoint',
            systemInstruction,
            userPrompt,
            existingIndexHtml: selectedMode === 'refine' ? existingIndexHtml : undefined,
            options: {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              parseOptions,
            },
          });
        } else if (candidate.provider === 'pollinations') {
          result = await generateWithPollinations(
            candidate.model,
            systemInstruction,
            userPrompt,
            selectedMode === 'refine' ? existingIndexHtml : undefined,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              parseOptions,
            }
          );
        } else {
          result = await generateWithGemini(
            candidate.apiKey,
            candidate.model,
            systemInstruction,
            userPrompt,
            selectedMode === 'refine' ? existingIndexHtml : undefined,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              parseOptions,
            }
          );
        }

        const validationCheck = validateProjectFilesBeforeApply(result.files, {
          mode: selectedMode,
        });
        if (!validationCheck.valid) {
          throw new UpstreamApiError(
            validationCheck.reason || `${candidate.label || candidate.provider} produced invalid or empty output.`,
            502,
            result.rawResponse
          );
        }

        if (clientDisconnected) {
          await serverStore.rollbackQuotaSlot(activeReservation);
          streamCompletedOrRolledBack = true;
          return;
        }

        clearServerProviderCooldown(candidate.cooldownKey);
        const resolvedLabelModel = candidate.label
          ? `${candidate.label} (${result.model})`
          : result.model;
        executedAttempts.push({
          provider: candidate.wireProvider,
          model: resolvedLabelModel,
          ok: true,
          outcome: 'succeeded',
          recoveredNonStreaming: Boolean(result.recoveredNonStreaming),
          durationMs: Date.now() - attemptStart,
          reason: result.recoveredNonStreaming
            ? 'Succeeded (non-streaming recovery)'
            : candidate.source === 'custom-key'
              ? `Succeeded (${candidate.label || 'Custom Key'})`
              : 'Succeeded',
        });

        const combinedAttempts = [...resolution.skippedAttempts, ...executedAttempts];
        const finalPayload = {
          ok: true,
          code: result.code,
          files: result.files,
          ...(result.appName ? { appName: result.appName } : {}),
          ...(result.packageId ? { packageId: result.packageId } : {}),
          model: resolvedLabelModel,
          provider: candidate.wireProvider,
          primaryProvider: selectedProvider,
          fallbackUsed: candidate.wireProvider !== selectedProvider || candidate.source === 'custom-key',
          recoveredNonStreaming: Boolean(result.recoveredNonStreaming),
          keySource: candidate.source,
          attempts: combinedAttempts,
          parseMode: result.parseMode,
          usage: reservedUsageSnapshot,
        };

        streamCompletedOrRolledBack = true;
        req.off('close', cleanupConnectionAbort);

        if (wantsStream) {
          writeNdjsonEvent({ type: 'result', ...finalPayload });
          res.end();
        } else {
          res.json(finalPayload);
        }
        return;
      } catch (err: unknown) {
        const classified = classifyProviderError(err, inferErrorStatusCode(err));
        const statusCode = classified.statusCode;
        const message = classified.message;
        lastErrorStatus = statusCode;
        lastErrorMessage = message;
        if (err instanceof UpstreamApiError && err.rawResponse) {
          lastRawResponse = err.rawResponse;
        }
        if (classified.outcome === 'quota') {
          markServerProviderQuotaCooldown(candidate.cooldownKey, message);
        }
        executedAttempts.push({
          provider: candidate.wireProvider,
          model: candidate.label ? `${candidate.label} (${candidate.model})` : candidate.model,
          ok: false,
          outcome: classified.outcome,
          statusCode,
          durationMs: Date.now() - attemptStart,
          reason: message,
        });
        if (idx < candidates.length - 1 && !clientDisconnected) {
          const nextCand = candidates[idx + 1];
          writeNdjsonEvent({
            type: 'fallback',
            fromProvider: candidate.wireProvider,
            toProvider: nextCand.wireProvider,
            toModel: nextCand.label ? `${nextCand.label} (${nextCand.model})` : nextCand.model,
            reason: message,
          });
        }
      }
    }

    req.off('close', cleanupConnectionAbort);

    // Rollback reserved quota slot when all providers fail or client disconnects
    if (!streamCompletedOrRolledBack) {
      await serverStore.rollbackQuotaSlot(activeReservation);
      streamCompletedOrRolledBack = true;
    }
    const restoredUsage = buildUsageSnapshot({
      actorKeys: caller.actorKeys,
      floorUsed: caller.usage.used,
      limit: caller.usage.limit,
      unlimited: caller.isAdmin,
      period: caller.usage.period,
      role: caller.role,
      plan: caller.plan,
    });

    if (clientDisconnected) {
      if (!res.writableEnded) res.end();
      return;
    }

    const combinedAttempts = [...resolution.skippedAttempts, ...executedAttempts];
    const failurePayload = {
      ok: false,
      error:
        executedAttempts.length > 1
          ? `All ${executedAttempts.length} AI providers failed. Last error (${executedAttempts[executedAttempts.length - 1].provider}): ${lastErrorMessage}`
          : lastErrorMessage,
      code: 'AI_GENERATION_FAILED',
      statusCode: lastErrorStatus,
      provider: selectedProvider,
      attempts: combinedAttempts,
      usage: restoredUsage,
      ...(lastRawResponse ? { rawResponse: lastRawResponse } : {}),
    };

    if (wantsStream) {
      writeNdjsonEvent({ type: 'error', ...failurePayload });
      res.end();
    } else {
      res.status(lastErrorStatus).json(failurePayload);
    }
  };

  const handleAiRefinePromptRequest = async (req: Request, res: ExpressResponse) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({
        error: 'Request body must be a JSON object.',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    const {
      prompt,
      platform = 'Website',
      generatorPreset = 'standard',
      backendDatabase = 'none',
      provider = 'gemini',
      model = '',
      apiKey,
      providerKeys,
      customApiKeys,
      enabledProviders,
      models,
      autoFallback = true,
      fallbackProvider = 'auto',
      useSharedFallback = false,
      firebaseIdToken = '',
      firebaseApiKey = '',
      firebaseProjectId = '',
      firestoreDatabaseId = '',
    } = req.body as Record<string, unknown>;

    if (typeof prompt !== 'string' || !prompt.trim()) {
      res.status(400).json({
        error: 'Validation error: "prompt" must be a non-empty string.',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    if (prompt.length > 50000) {
      res.status(400).json({
        error: 'Validation error: "prompt" exceeds the 50,000 character limit.',
        code: 'VALIDATION_ERROR',
        statusCode: 400,
      });
      return;
    }

    const originalPrompt = prompt.trim();
    const selectedProvider: AiProvider =
      typeof provider === 'string' && VALID_AI_PROVIDERS.has(provider as AiProvider)
        ? (provider as AiProvider)
        : 'gemini';
    const selectedModel = typeof model === 'string' ? model.trim() : '';
    const selectedPlatform: TargetPlatform =
      platform === 'Android APK' || platform === 'Windows EXE' ? platform : 'Website';
    const selectedPreset: GeneratorPreset =
      generatorPreset === 'app-builder'
        ? 'app-builder'
        : generatorPreset === 'offline-pwa'
          ? 'offline-pwa'
          : generatorPreset === 'capacitor-android'
            ? 'capacitor-android'
            : generatorPreset === 'spatial-3d-8d'
              ? 'spatial-3d-8d'
              : 'standard';
    const selectedBackend: BackendDatabaseOption =
      backendDatabase === 'firebase' ||
      backendDatabase === 'supabase' ||
      backendDatabase === 'both'
        ? backendDatabase
        : 'none';

    let caller: ResolvedCallerContext;
    try {
      caller = await resolveCallerContext(req, res, {
        idToken: firebaseIdToken,
        firebaseApiKey,
        firebaseProjectId,
        firestoreDatabaseId,
      });
    } catch (authErr: unknown) {
      const statusCode = inferErrorStatusCode(authErr);
      res.status(statusCode).json({
        error:
          authErr instanceof Error
            ? authErr.message
            : 'Authentication verification failed.',
        code: statusCode >= 500 ? 'AUTH_VERIFICATION_UNAVAILABLE' : 'UNAUTHORIZED',
        statusCode,
        originalPrompt,
      });
      return;
    }

    if (caller.blocked) {
      res.status(403).json({
        error: 'Your NEXORA account has been suspended by an administrator.',
        code: 'ACCOUNT_BLOCKED',
        statusCode: 403,
        originalPrompt,
      });
      return;
    }

    const resolution = resolveServerAiCandidates({
      selectedProvider,
      selectedModel,
      caller,
      apiKey,
      providerKeys,
      customApiKeys,
      enabledProviders,
      models,
      autoFallback,
      fallbackProvider,
      useSharedFallback,
    });

    if (resolution.errorStatus || resolution.candidates.length === 0) {
      res.status(resolution.errorStatus || 503).json({
        ok: false,
        error: resolution.errorMessage || 'No AI API key configured.',
        code: resolution.errorCode || 'MISSING_API_KEY',
        statusCode: resolution.errorStatus || 503,
        provider: selectedProvider,
        originalPrompt,
        attempts: resolution.skippedAttempts,
      });
      return;
    }

    const systemInstruction = buildPromptRefinementSystemInstruction(
      selectedPlatform,
      selectedPreset,
      selectedBackend
    );
    const userPrompt = `Refine and structure this user app prompt for optimal app generation:\n\n${originalPrompt}`;

    const wantsStream = req.body.stream === true;
    const streamAbortController = new AbortController();
    let clientDisconnected = false;

    const cleanupConnectionAbort = () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
        streamAbortController.abort();
      }
    };
    req.on('close', cleanupConnectionAbort);

    const writeNdjsonEvent = (eventPayload: Record<string, unknown>) => {
      if (!wantsStream || res.writableEnded || clientDisconnected) return;
      try {
        res.write(`${JSON.stringify(eventPayload)}\n`);
      } catch {
        // Ignore broken pipe writes
      }
    };

    if (wantsStream) {
      res.status(200);
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();
    }

    const candidates = resolution.candidates;
    const executedAttempts: ProviderAttemptRecord[] = [];
    let lastErrorStatus = 502;
    let lastErrorMessage = 'Failed to refine prompt.';

    for (let idx = 0; idx < candidates.length; idx += 1) {
      if (clientDisconnected) break;
      const candidate = candidates[idx];
      const attemptStart = Date.now();

      writeNdjsonEvent({
        type: 'status',
        stage: 'trying_provider',
        provider: candidate.wireProvider,
        model: candidate.label ? `${candidate.label} (${candidate.model})` : candidate.model,
        attemptIndex: idx + 1,
        totalProviders: candidates.length,
      });

      const progressCallback: ServerAiProgressHandler | undefined = wantsStream
        ? (info) => {
            writeNdjsonEvent({
              type: 'progress',
              ...info,
            });
          }
        : undefined;

      try {
        let rawText = '';
        let resolvedModel = candidate.model;
        let recoveredNonStreaming = false;

        if (candidate.provider === 'gemini') {
          const geminiOut = await runGeminiTextOrJsonCompletion({
            apiKey: candidate.apiKey,
            requestedModel: candidate.model,
            systemInstruction,
            userPrompt,
            useJsonSchema: false,
            firstChunkTimeoutMs: 18000,
            idleTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
            totalTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
            onProgress: progressCallback,
            abortSignal: streamAbortController.signal,
          });
          rawText = geminiOut.rawText;
          resolvedModel = geminiOut.model;
          recoveredNonStreaming = geminiOut.recoveredNonStreaming;
        } else if (candidate.provider === 'groq') {
          const groqOut = await readOpenAiCompatibleResponse(
            'https://api.groq.com/openai/v1/chat/completions',
            {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${candidate.apiKey}`,
            },
            {
              model: candidate.model,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: userPrompt },
              ],
              temperature: 0.4,
              max_tokens: 900,
            },
            'groq',
            candidate.model,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              firstChunkTimeoutMs: 18000,
              idleTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
              totalTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
            }
          );
          rawText = groqOut.rawText;
          resolvedModel = groqOut.model;
          recoveredNonStreaming = groqOut.recoveredNonStreaming;
        } else if (candidate.provider === 'cerebras') {
          const cbOut = await readOpenAiCompatibleResponse(
            'https://api.cerebras.ai/v1/chat/completions',
            {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${candidate.apiKey}`,
            },
            {
              model: candidate.model,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: userPrompt },
              ],
              temperature: 0.4,
              max_tokens: 900,
            },
            'cerebras',
            candidate.model,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              firstChunkTimeoutMs: 18000,
              idleTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
              totalTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
            }
          );
          rawText = cbOut.rawText;
          resolvedModel = cbOut.model;
          recoveredNonStreaming = cbOut.recoveredNonStreaming;
        } else if (candidate.provider === 'deepseek') {
          const dsOut = await readOpenAiCompatibleResponse(
            'https://api.deepseek.com/chat/completions',
            {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${candidate.apiKey}`,
            },
            {
              model: candidate.model,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: userPrompt },
              ],
              temperature: 0.4,
              max_tokens: 900,
            },
            'deepseek',
            candidate.model,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              firstChunkTimeoutMs: 18000,
              idleTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
              totalTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
            }
          );
          rawText = dsOut.rawText;
          resolvedModel = dsOut.model;
          recoveredNonStreaming = dsOut.recoveredNonStreaming;
        } else if (candidate.provider === 'openai-compatible' && candidate.endpointUrl) {
          const customOut = await readOpenAiCompatibleResponse(
            resolveOpenAiChatCompletionsUrl(candidate.endpointUrl),
            {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${candidate.apiKey}`,
            },
            {
              model: candidate.model,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: userPrompt },
              ],
              temperature: 0.4,
              max_tokens: 900,
            },
            'openrouter',
            candidate.model,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              firstChunkTimeoutMs: 18000,
              idleTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
              totalTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
            }
          );
          rawText = customOut.rawText;
          resolvedModel = customOut.model;
          recoveredNonStreaming = customOut.recoveredNonStreaming;
        } else if (candidate.provider === 'pollinations') {
          const polOut = await runPollinationsCompletion({
            requestedModel: candidate.model,
            systemInstruction,
            userPrompt,
            timeoutMs: CLOUD_STALL_TIMEOUT_MS,
            onProgress: progressCallback,
            abortSignal: streamAbortController.signal,
          });
          rawText = polOut.rawText;
          resolvedModel = polOut.model;
          recoveredNonStreaming = false;
        } else {
          const orOut = await readOpenAiCompatibleResponse(
            'https://openrouter.ai/api/v1/chat/completions',
            {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${candidate.apiKey}`,
              'HTTP-Referer': 'https://nexora-builder.local',
              'X-Title': 'NEXORA AI Software Builder',
            },
            {
              model: candidate.model,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: userPrompt },
              ],
              temperature: 0.4,
              max_tokens: 900,
            },
            'openrouter',
            candidate.model,
            {
              onProgress: progressCallback,
              abortSignal: streamAbortController.signal,
              firstChunkTimeoutMs: 18000,
              idleTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
              totalTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
            }
          );
          rawText = orOut.rawText;
          resolvedModel = orOut.model;
          recoveredNonStreaming = orOut.recoveredNonStreaming;
        }

        const refinedPrompt = cleanRefinedPromptOutput(rawText);
        if (!refinedPrompt || refinedPrompt.length < 12) {
          throw new UpstreamApiError(
            `${candidate.label || candidate.provider} returned an empty or unusable refined prompt.`,
            502
          );
        }

        if (clientDisconnected) return;

        clearServerProviderCooldown(candidate.cooldownKey);
        const resolvedLabelModel = candidate.label ? `${candidate.label} (${resolvedModel})` : resolvedModel;
        executedAttempts.push({
          provider: candidate.wireProvider,
          model: resolvedLabelModel,
          ok: true,
          outcome: 'succeeded',
          recoveredNonStreaming,
          durationMs: Date.now() - attemptStart,
          reason: recoveredNonStreaming
            ? 'Succeeded (non-streaming recovery)'
            : 'Succeeded',
        });

        const finalPayload = {
          ok: true,
          refinedPrompt,
          originalPrompt,
          provider: candidate.wireProvider,
          primaryProvider: resolution.resolvedPrimaryProvider,
          model: resolvedLabelModel,
          fallbackUsed:
            candidate.wireProvider !== resolution.resolvedPrimaryProvider ||
            candidate.source === 'custom-key',
          recoveredNonStreaming,
          attempts: [...resolution.skippedAttempts, ...executedAttempts],
        };

        req.off('close', cleanupConnectionAbort);
        if (wantsStream) {
          writeNdjsonEvent({ type: 'result', ...finalPayload });
          res.end();
        } else {
          res.json(finalPayload);
        }
        return;
      } catch (err: unknown) {
        const classified = classifyProviderError(err, inferErrorStatusCode(err));
        lastErrorStatus = classified.statusCode;
        lastErrorMessage = classified.message;
        if (classified.outcome === 'quota') {
          markServerProviderQuotaCooldown(candidate.cooldownKey, classified.message);
        }
        executedAttempts.push({
          provider: candidate.wireProvider,
          model: candidate.label ? `${candidate.label} (${candidate.model})` : candidate.model,
          ok: false,
          outcome: classified.outcome,
          statusCode: classified.statusCode,
          durationMs: Date.now() - attemptStart,
          reason: classified.message,
        });
        if (idx < candidates.length - 1 && !clientDisconnected) {
          const nextCand = candidates[idx + 1];
          writeNdjsonEvent({
            type: 'fallback',
            fromProvider: candidate.wireProvider,
            toProvider: nextCand.wireProvider,
            toModel: nextCand.label ? `${nextCand.label} (${nextCand.model})` : nextCand.model,
            reason: classified.message,
          });
        }
      }
    }

    req.off('close', cleanupConnectionAbort);
    if (clientDisconnected) {
      if (!res.writableEnded) res.end();
      return;
    }

    const failurePayload = {
      ok: false,
      error:
        executedAttempts.length > 1
          ? `All ${executedAttempts.length} AI providers failed during prompt refinement. Last error (${executedAttempts[executedAttempts.length - 1].provider}): ${lastErrorMessage}`
          : lastErrorMessage,
      code: 'AI_PROMPT_REFINE_FAILED',
      statusCode: lastErrorStatus,
      provider: resolution.resolvedPrimaryProvider,
      originalPrompt,
      attempts: [...resolution.skippedAttempts, ...executedAttempts],
    };

    if (wantsStream) {
      writeNdjsonEvent({ type: 'error', ...failurePayload });
      res.end();
    } else {
      res.status(lastErrorStatus).json(failurePayload);
    }
  };

  app.post('/api/ai/generate', handleAiGenerateRequest);
  app.post('/api/ai/refine-prompt', handleAiRefinePromptRequest);
  app.post('/api/generate', handleAiGenerateRequest);

  app.post('/api/health/ai', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    let caller: ResolvedCallerContext;
    try {
      caller = await resolveCallerContext(req, res, {
        idToken: body.firebaseIdToken ?? body.idToken,
        firebaseApiKey: body.firebaseApiKey,
        firebaseProjectId: body.firebaseProjectId,
        firestoreDatabaseId: body.firestoreDatabaseId,
      });
    } catch (authErr: unknown) {
      res.status(inferErrorStatusCode(authErr)).json({
        error: authErr instanceof Error ? authErr.message : 'Unable to verify caller identity.',
      });
      return;
    }

    if (caller.blocked) {
      res.status(403).json({
        error: 'Your NEXORA account has been suspended by an administrator.',
      });
      return;
    }

    const {
      provider = 'gemini',
      apiKey,
      model = '',
      endpointUrl = '',
    } = body;

    if (provider === 'openai-compatible') {
      const cleanEndpoint = sanitizeCustomOpenAiEndpoint(endpointUrl);
      const customKey =
        typeof apiKey === 'string' && isUsableApiKeyString(apiKey) ? apiKey.trim() : '';
      if (!cleanEndpoint || !customKey) {
        res.json({
          provider: 'openai-compatible',
          status: 'error',
          valid: false,
          source: 'custom',
          message: !cleanEndpoint
            ? 'Valid public HTTPS OpenAI-compatible base URL is required.'
            : 'API key is required.',
        });
        return;
      }
      const started = Date.now();
      try {
        const probeRes = await fetchWithTimeout(
          resolveOpenAiModelsUrl(cleanEndpoint),
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${customKey}` },
          },
          15000
        );
        const latencyMs = Date.now() - started;
        if (probeRes.ok) {
          res.json({
            provider: 'openai-compatible',
            status: 'valid',
            valid: true,
            source: 'custom',
            model: typeof model === 'string' ? model.trim() : '',
            latencyMs,
            message: 'Custom OpenAI-compatible endpoint reachable & key verified',
          });
          return;
        }
        if (probeRes.status === 401 || probeRes.status === 403) {
          res.json({
            provider: 'openai-compatible',
            status: 'error',
            valid: false,
            source: 'custom',
            latencyMs,
            message: `Authentication rejected (${probeRes.status})`,
          });
          return;
        }
        // Some custom endpoints don't expose GET /models; try minimal chat/completions ping
        const chatRes = await fetchWithTimeout(
          resolveOpenAiChatCompletionsUrl(cleanEndpoint),
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${customKey}`,
            },
            body: JSON.stringify({
              model: typeof model === 'string' && model.trim() ? model.trim() : 'gpt-4o-mini',
              messages: [{ role: 'user', content: 'ping' }],
              max_tokens: 1,
            }),
          },
          15000
        );
        const chatLatency = Date.now() - started;
        if (!chatRes.ok) {
          const errData = await chatRes.json().catch(() => ({}));
          const msg = errData?.error?.message || `Endpoint returned HTTP ${chatRes.status}`;
          res.json({
            provider: 'openai-compatible',
            status: 'error',
            valid: false,
            source: 'custom',
            latencyMs: chatLatency,
            message: msg,
          });
          return;
        }
        res.json({
          provider: 'openai-compatible',
          status: 'valid',
          valid: true,
          source: 'custom',
          model: typeof model === 'string' ? model.trim() : '',
          latencyMs: chatLatency,
          message: 'Custom OpenAI-compatible chat endpoint verified',
        });
        return;
      } catch (err: unknown) {
        res.json({
          provider: 'openai-compatible',
          status: 'error',
          valid: false,
          source: 'custom',
          latencyMs: Date.now() - started,
          message: err instanceof Error ? err.message : 'Unable to reach custom endpoint',
        });
        return;
      }
    }

    const selectedProvider: AiProvider =
      typeof provider === 'string' && VALID_AI_PROVIDERS.has(provider as AiProvider)
        ? (provider as AiProvider)
        : 'gemini';

    if (selectedProvider === 'pollinations') {
      const started = Date.now();
      try {
        const polRes = await fetchWithTimeout(
          'https://text.pollinations.ai/models',
          { method: 'GET' },
          15000
        );
        const latencyMs = Date.now() - started;
        if (!polRes.ok) {
          res.json({
            provider: 'pollinations',
            status: 'error',
            valid: false,
            source: 'builtin',
            latencyMs,
            message: `Pollinations probe returned HTTP ${polRes.status}`,
          });
          return;
        }
        res.json({
          provider: 'pollinations',
          status: 'valid',
          valid: true,
          source: 'builtin',
          model: typeof model === 'string' && model.trim() ? model.trim() : ENV_POLLINATIONS_MODEL,
          latencyMs,
          message: 'Pollinations zero-key AI online',
        });
        return;
      } catch (err: unknown) {
        res.json({
          provider: 'pollinations',
          status: 'error',
          valid: false,
          source: 'builtin',
          latencyMs: Date.now() - started,
          message: err instanceof Error ? err.message : 'Pollinations unreachable',
        });
        return;
      }
    }

    const customKey =
      typeof apiKey === 'string' && isUsableApiKeyString(apiKey) ? apiKey.trim() : '';
    const envKey = getServerEnvProviderKey(selectedProvider);
    const trimmedKey = customKey || envKey;
    const keySource = customKey ? 'custom' : envKey ? 'env' : 'none';

    if (!trimmedKey) {
      res.json({
        provider: selectedProvider,
        status: 'unconfigured',
        valid: false,
        source: 'none',
        message: `No ${selectedProvider} API key configured (optional)`,
      });
      return;
    }

    const started = Date.now();
    try {
      if (selectedProvider === 'groq') {
        const groqModel =
          typeof model === 'string' && model.trim() ? model.trim() : ENV_GROQ_MODEL;
        const groqRes = await fetchWithTimeout(
          'https://api.groq.com/openai/v1/models',
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${trimmedKey}` },
          },
          15000
        );
        const latencyMs = Date.now() - started;
        if (!groqRes.ok) {
          const errData = await groqRes.json().catch(() => ({}));
          const msg = errData?.error?.message || `Groq key check failed (${groqRes.status})`;
          res.json({
            provider: 'groq',
            status: 'error',
            valid: false,
            source: keySource,
            latencyMs,
            message: msg,
          });
          return;
        }
        res.json({
          provider: 'groq',
          status: 'valid',
          valid: true,
          source: keySource,
          model: groqModel,
          latencyMs,
          message: keySource === 'env' ? 'Groq verified via server .env' : 'Groq free-tier key verified',
        });
        return;
      }

      if (selectedProvider === 'cerebras') {
        const cbModel =
          typeof model === 'string' && model.trim() ? model.trim() : ENV_CEREBRAS_MODEL;
        const cbRes = await fetchWithTimeout(
          'https://api.cerebras.ai/v1/models',
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${trimmedKey}` },
          },
          15000
        );
        const latencyMs = Date.now() - started;
        if (!cbRes.ok) {
          const errData = await cbRes.json().catch(() => ({}));
          const msg = errData?.error?.message || `Cerebras key check failed (${cbRes.status})`;
          res.json({
            provider: 'cerebras',
            status: 'error',
            valid: false,
            source: keySource,
            latencyMs,
            message: msg,
          });
          return;
        }
        res.json({
          provider: 'cerebras',
          status: 'valid',
          valid: true,
          source: keySource,
          model: cbModel,
          latencyMs,
          message:
            keySource === 'env'
              ? 'Cerebras verified via server .env'
              : 'Cerebras free-tier key verified',
        });
        return;
      }

      if (selectedProvider === 'deepseek') {
        const dsModel =
          typeof model === 'string' && model.trim() ? model.trim() : ENV_DEEPSEEK_MODEL;
        const dsRes = await fetchWithTimeout(
          'https://api.deepseek.com/models',
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${trimmedKey}` },
          },
          15000
        );
        const latencyMs = Date.now() - started;
        if (!dsRes.ok) {
          const errData = await dsRes.json().catch(() => ({}));
          const msg =
            errData?.error?.message ||
            errData?.message ||
            `DeepSeek key check failed (${dsRes.status})`;
          res.json({
            provider: 'deepseek',
            status: 'error',
            valid: false,
            source: keySource,
            latencyMs,
            message: msg,
          });
          return;
        }
        res.json({
          provider: 'deepseek',
          status: 'valid',
          valid: true,
          source: keySource,
          model: dsModel,
          latencyMs,
          message:
            keySource === 'env'
              ? 'DeepSeek verified via server .env'
              : 'DeepSeek API key verified',
        });
        return;
      }

      if (selectedProvider === 'openrouter') {
        const orRes = await fetchWithTimeout(
          'https://openrouter.ai/api/v1/auth/key',
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${trimmedKey}`,
            },
          },
          15000
        );
        const latencyMs = Date.now() - started;
        if (!orRes.ok) {
          const errData = await orRes.json().catch(() => ({}));
          const msg =
            errData?.error?.message ||
            errData?.message ||
            `OpenRouter key check failed (${orRes.status})`;
          res.json({
            provider: 'openrouter',
            status: 'error',
            valid: false,
            source: keySource,
            latencyMs,
            message: msg,
          });
          return;
        }
        res.json({
          provider: 'openrouter',
          status: 'valid',
          valid: true,
          source: keySource,
          model: typeof model === 'string' && model.trim() ? model.trim() : ENV_OPENROUTER_MODEL,
          latencyMs,
          message:
            keySource === 'env'
              ? 'OpenRouter verified via server .env'
              : 'OpenRouter key verified',
        });
        return;
      }

      const geminiModel = sanitizeGeminiModelName(model);
      const gRes = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}?key=${encodeURIComponent(trimmedKey)}`,
        { method: 'GET' },
        15000
      );
      const latencyMs = Date.now() - started;
      if (!gRes.ok) {
        const errData = await gRes.json().catch(() => ({}));
        const msg =
          errData?.error?.message || `Gemini key/model check failed (${gRes.status})`;
        res.json({
          provider: 'gemini',
          status: 'error',
          valid: false,
          source: keySource,
          latencyMs,
          message: msg,
        });
        return;
      }
      res.json({
        provider: 'gemini',
        status: 'valid',
        valid: true,
        source: keySource,
        model: geminiModel,
        latencyMs,
        message:
          keySource === 'env'
            ? `Gemini (${geminiModel}) verified via server .env`
            : `Gemini (${geminiModel}) verified`,
      });
    } catch (err: unknown) {
      const latencyMs = Date.now() - started;
      const rawMsg = err instanceof Error ? err.message : 'Key verification failed';
      res.json({
        provider: selectedProvider,
        status: 'error',
        valid: false,
        latencyMs,
        message: rawMsg,
      });
    }
  });

  app.post('/api/deploy/netlify', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const caller = await requireAuthenticatedCaller(req, res, body);
    if (!caller) return;

    const { token, zipBase64, siteName = '', siteId = '' } = body;
    const cleanToken = typeof token === 'string' ? token.trim() : '';

    if (!cleanToken) {
      res.status(400).json({ error: 'Missing Netlify Personal Access Token. Save it in Settings first.' });
      return;
    }
    if (typeof zipBase64 !== 'string' || !zipBase64.trim()) {
      res.status(400).json({ error: 'Missing bundled ZIP payload for Netlify deployment.' });
      return;
    }

    const zipBuffer = Buffer.from(zipBase64, 'base64');
    if (!zipBuffer.length || zipBuffer.length > 20 * 1024 * 1024) {
      res.status(400).json({ error: 'Invalid or oversized ZIP bundle (max 20 MB).' });
      return;
    }

    const cleanSiteId = typeof siteId === 'string' ? siteId.trim() : '';
    if (cleanSiteId && !/^[a-zA-Z0-9-]{4,64}$/.test(cleanSiteId)) {
      res.status(400).json({ error: 'Invalid Netlify site ID format.' });
      return;
    }

    try {
      let targetSiteId = cleanSiteId;
      let siteInfo: Record<string, any> = {};

      if (!targetSiteId) {
        const requestedSlug =
          typeof siteName === 'string' && siteName.trim()
            ? sanitizeDeploySlug(siteName, '')
            : '';

        const createBody = requestedSlug
          ? { name: `${requestedSlug}-${Math.random().toString(36).slice(2, 6)}` }
          : {};

        let siteRes = await fetchWithTimeout(
          'https://api.netlify.com/api/v1/sites',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cleanToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(createBody),
          },
          25000
        );

        // If custom name collided on Netlify, retry with auto-generated subdomain
        if (siteRes.status === 422 && requestedSlug) {
          siteRes = await fetchWithTimeout(
            'https://api.netlify.com/api/v1/sites',
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${cleanToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({}),
            },
            25000
          );
        }

        const siteData = await siteRes.json().catch(() => ({}));
        if (!siteRes.ok || !siteData?.id) {
          const msg =
            siteData?.message ||
            siteData?.error ||
            `Netlify site creation failed (${siteRes.status}).`;
          res.status(siteRes.status >= 400 ? siteRes.status : 502).json({ error: String(msg) });
          return;
        }
        targetSiteId = String(siteData.id);
        siteInfo = siteData;
      }

      if (!/^[a-zA-Z0-9-]{4,64}$/.test(targetSiteId)) {
        res.status(502).json({ error: 'Netlify returned an invalid site identifier.' });
        return;
      }

      const deployRes = await fetchWithTimeout(
        `https://api.netlify.com/api/v1/sites/${encodeURIComponent(targetSiteId)}/deploys`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cleanToken}`,
            'Content-Type': 'application/zip',
          },
          body: zipBuffer,
        },
        45000
      );

      let deployData: Record<string, any> = await deployRes.json().catch(() => ({}));
      if (!deployRes.ok) {
        const msg =
          deployData?.message ||
          deployData?.error ||
          `Netlify ZIP upload failed (${deployRes.status}).`;
        res.status(deployRes.status >= 400 ? deployRes.status : 502).json({ error: String(msg) });
        return;
      }

      const deployId = typeof deployData?.id === 'string' ? deployData.id : '';
      if (
        deployId &&
        /^[a-zA-Z0-9-]{4,64}$/.test(deployId) &&
        deployData?.state &&
        deployData.state !== 'ready' &&
        deployData.state !== 'error'
      ) {
        for (let attempt = 0; attempt < 6; attempt++) {
          await new Promise((r) => setTimeout(r, 1200));
          const checkRes = await fetchWithTimeout(
            `https://api.netlify.com/api/v1/deploys/${encodeURIComponent(deployId)}`,
            {
              headers: {
                Authorization: `Bearer ${cleanToken}`,
              },
            },
            15000
          );
          if (!checkRes.ok) break;
          const updated = await checkRes.json().catch(() => null);
          if (updated) {
            deployData = updated;
            if (updated.state === 'ready' || updated.state === 'error') break;
          }
        }
      }

      const liveUrl =
        sanitizeSafeHttpUrl(deployData?.ssl_url) ||
        sanitizeSafeHttpUrl(siteInfo?.ssl_url) ||
        sanitizeSafeHttpUrl(deployData?.deploy_ssl_url) ||
        sanitizeSafeHttpUrl(deployData?.url) ||
        sanitizeSafeHttpUrl(siteInfo?.url) ||
        sanitizeSafeHttpUrl(deployData?.deploy_url);

      if (!liveUrl) {
        res.status(502).json({
          error: 'Netlify deployment succeeded, but no valid live URL was returned.',
        });
        return;
      }

      res.json({
        provider: 'netlify',
        siteId: targetSiteId,
        siteName: String(siteInfo?.name || deployData?.name || sanitizeDeploySlug(siteName)),
        deployId,
        state: String(deployData?.state || 'ready'),
        liveUrl,
        adminUrl:
          sanitizeSafeHttpUrl(deployData?.admin_url) ||
          sanitizeSafeHttpUrl(siteInfo?.admin_url),
      });
    } catch (err: unknown) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach Netlify Deploy API.',
      });
    }
  });

  app.post('/api/deploy/vercel', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const caller = await requireAuthenticatedCaller(req, res, body);
    if (!caller) return;

    const { token, projectName = 'nexora-app', files } = body;
    const cleanToken = typeof token === 'string' ? token.trim() : '';

    if (!cleanToken) {
      res.status(400).json({ error: 'Missing Vercel Token. Save it in Settings first.' });
      return;
    }

    if (!files || typeof files !== 'object' || Array.isArray(files)) {
      res.status(400).json({ error: 'Missing project files payload for Vercel deployment.' });
      return;
    }

    const fileEntries: { file: string; data: string; encoding?: 'base64' | 'utf-8' }[] = [];
    let totalBytes = 0;

    for (const [rawPath, content] of Object.entries(files as Record<string, unknown>)) {
      if (typeof content !== 'string') continue;
      if (rawPath.includes('\0')) continue;
      const normalizedSlashes = rawPath.replace(/\\/g, '/').replace(/^(\.\/)+/, '').replace(/^\/+/, '');
      const segments = normalizedSlashes.split('/').filter((seg) => seg.length > 0 && seg !== '.');
      if (segments.length === 0 || segments.some((seg) => seg === '..')) continue;
      const cleanPath = segments.join('/');

      const isHiddenSensitive =
        /(^|\/)\.env(\.|$)/i.test(cleanPath) ||
        cleanPath === '.git' ||
        cleanPath.startsWith('.git/') ||
        cleanPath.includes('/.git/') ||
        cleanPath === '.DS_Store' ||
        cleanPath.endsWith('/.DS_Store') ||
        cleanPath === '.npmrc' ||
        cleanPath.endsWith('/.npmrc') ||
        cleanPath === '.nexora-state' ||
        cleanPath.startsWith('.nexora-state/');
      if (isHiddenSensitive) continue;

      const base64Match = content.match(/^data:[^;]+;base64,([A-Za-z0-9+/=]+)$/);
      if (base64Match) {
        const b64 = base64Match[1];
        totalBytes += Buffer.from(b64, 'base64').length;
        if (totalBytes > 15 * 1024 * 1024) {
          res.status(400).json({ error: 'Project files exceed maximum deployment size (15 MB).' });
          return;
        }
        fileEntries.push({ file: cleanPath, data: b64, encoding: 'base64' });
      } else {
        totalBytes += Buffer.byteLength(content, 'utf8');
        if (totalBytes > 15 * 1024 * 1024) {
          res.status(400).json({ error: 'Project files exceed maximum deployment size (15 MB).' });
          return;
        }
        fileEntries.push({ file: cleanPath, data: content });
      }
    }

    if (fileEntries.length === 0) {
      res.status(400).json({ error: 'No deployable files found in project.' });
      return;
    }

    try {
      const safeName = sanitizeDeploySlug(projectName, 'nexora-app');
      const vcRes = await fetchWithTimeout(
        'https://api.vercel.com/v13/deployments',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cleanToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: safeName,
            files: fileEntries,
            target: 'production',
            projectSettings: {
              framework: null,
            },
          }),
        },
        45000
      );

      const vcData = await vcRes.json().catch(() => ({}));
      if (!vcRes.ok) {
        const msg =
          vcData?.error?.message ||
          vcData?.message ||
          `Vercel deployment failed (${vcRes.status}).`;
        res.status(vcRes.status >= 400 ? vcRes.status : 502).json({ error: String(msg) });
        return;
      }

      const rawDomain =
        (Array.isArray(vcData?.alias) && vcData.alias[0]) ||
        vcData?.url ||
        '';
      const candidateUrl =
        typeof rawDomain === 'string' && rawDomain.trim()
          ? rawDomain.startsWith('http')
            ? rawDomain
            : `https://${rawDomain}`
          : '';
      const liveUrl = sanitizeSafeHttpUrl(candidateUrl);

      if (!liveUrl) {
        res.status(502).json({
          error: 'Vercel deployment succeeded, but no valid live URL was returned.',
        });
        return;
      }

      res.json({
        provider: 'vercel',
        siteId: String(vcData?.projectId || vcData?.id || ''),
        siteName: String(vcData?.name || safeName),
        deployId: String(vcData?.id || ''),
        state: String(vcData?.readyState || 'READY'),
        liveUrl,
        adminUrl: sanitizeSafeHttpUrl(vcData?.inspectorUrl),
      });
    } catch (err: unknown) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to reach Vercel Deployments API.',
      });
    }
  });

  app.post('/api/health/deploy', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const caller = await requireAuthenticatedCaller(req, res, body);
    if (!caller) return;

    const { provider = 'netlify', token } = body;
    const cleanToken = typeof token === 'string' ? token.trim() : '';
    const target = provider === 'vercel' ? 'vercel' : 'netlify';

    if (!cleanToken) {
      res.json({ provider: target, valid: false, status: 'unconfigured', message: 'No token configured' });
      return;
    }

    const started = Date.now();
    try {
      if (target === 'vercel') {
        const vcRes = await fetchWithTimeout(
          'https://api.vercel.com/v2/user',
          {
            headers: { Authorization: `Bearer ${cleanToken}` },
          },
          15000
        );
        const latencyMs = Date.now() - started;
        if (!vcRes.ok) {
          res.json({ provider: 'vercel', valid: false, status: 'error', latencyMs, message: `Vercel token invalid (${vcRes.status})` });
          return;
        }
        const data = await vcRes.json().catch(() => ({}));
        const label = data?.user?.username || data?.user?.email || 'Vercel';
        res.json({ provider: 'vercel', valid: true, status: 'valid', latencyMs, message: `Connected as ${label}` });
        return;
      }

      const nlRes = await fetchWithTimeout(
        'https://api.netlify.com/api/v1/user',
        {
          headers: { Authorization: `Bearer ${cleanToken}` },
        },
        15000
      );
      const latencyMs = Date.now() - started;
      if (!nlRes.ok) {
        res.json({ provider: 'netlify', valid: false, status: 'error', latencyMs, message: `Netlify token invalid (${nlRes.status})` });
        return;
      }
      const data = await nlRes.json().catch(() => ({}));
      const label = data?.full_name || data?.email || data?.slug || 'Netlify';
      res.json({ provider: 'netlify', valid: true, status: 'valid', latencyMs, message: `Connected as ${label}` });
    } catch (err: unknown) {
      res.json({
        provider: target,
        valid: false,
        status: 'error',
        latencyMs: Date.now() - started,
        message: err instanceof Error ? err.message : 'Deploy health check failed',
      });
    }
  });

  // Server-side proxy for GitHub Actions artifact downloads (requires authenticated user)
  app.post('/api/github/artifact', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const caller = await requireAuthenticatedCaller(req, res, body);
    if (!caller) return;

    const { token, url } = body;
    const cleanToken = typeof token === 'string' ? token.trim() : '';
    const rawUrl = typeof url === 'string' ? url.trim() : '';

    if (!cleanToken) {
      res.status(400).json({ error: 'Missing GitHub Personal Access Token.' });
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid GitHub artifact download URL.' });
      return;
    }

    const isAllowedGitHubArtifactUrl =
      parsedUrl.protocol === 'https:' &&
      parsedUrl.hostname === 'api.github.com' &&
      /^\/repos\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/actions\/artifacts\/\d+\/zip$/.test(
        parsedUrl.pathname
      );

    if (!isAllowedGitHubArtifactUrl) {
      res.status(400).json({ error: 'Artifact URL must target a valid GitHub Actions artifact archive.' });
      return;
    }

    try {
      const ghRes = await fetchWithTimeout(
        parsedUrl.toString(),
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${cleanToken}`,
            Accept: 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28',
            'User-Agent': 'NEXORA-Builder',
          },
          redirect: 'follow',
        },
        45000
      );

      if (!ghRes.ok) {
        const errData = await ghRes.json().catch(() => ({}));
        res.status(ghRes.status).json({
          error:
            errData?.message ||
            `GitHub artifact download failed (${ghRes.status}). Ensure your PAT has "repo" and "actions:read" permissions.`,
        });
        return;
      }

      const arrayBuf = await ghRes.arrayBuffer();
      res.setHeader('Content-Type', 'application/zip');
      res.send(Buffer.from(arrayBuf));
    } catch (err: unknown) {
      res.status(inferErrorStatusCode(err)).json({
        error: err instanceof Error ? err.message : 'Unable to proxy GitHub build artifact.',
      });
    }
  });

  const handleBuilderSourceFilesRequest = async (req: Request, res: ExpressResponse) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const token = extractBearerToken(req, body.idToken ?? body.firebaseIdToken);
    const fbApiKey = extractFirebaseApiKey(req, body.firebaseApiKey);

    try {
      const verified = await verifyFirebaseIdToken(token, fbApiKey);
      if (!verified.emailVerified || !serverStore.isAdminEmail(verified.email)) {
        res.status(403).json({
          error: 'Forbidden: Web Builder source packaging is restricted to Admin accounts.',
          code: 'FORBIDDEN_ADMIN_ONLY',
        });
        return;
      }
    } catch (authErr: unknown) {
      const status = inferErrorStatusCode(authErr);
      res.status(status).json({
        error:
          authErr instanceof Error
            ? authErr.message
            : 'Admin authentication required to export Web Builder source.',
        code: 'UNAUTHORIZED',
      });
      return;
    }

    const ROOT_ALLOWLIST = [
      'package.json',
      'tsconfig.json',
      'vite.config.ts',
      'eslint.config.js',
      'index.html',
      'metadata.json',
      'firebase-applet-config.json',
      'firebase-blueprint.json',
      'firestore.rules',
      '.env.example',
      '.gitignore',
      'server.ts',
    ];
    const ALLOWED_SRC_EXTENSIONS = new Set(['.ts', '.tsx', '.css', '.json', '.svg']);

    try {
      const files: Record<string, string> = {};

      for (const relPath of ROOT_ALLOWLIST) {
        const absPath = path.resolve(__dirname, relPath);
        if (!absPath.startsWith(__dirname + path.sep) && absPath !== __dirname) continue;
        try {
          const stat = await fs.stat(absPath);
          if (stat.isFile() && stat.size <= 1024 * 1024) {
            files[relPath] = await fs.readFile(absPath, 'utf8');
          }
        } catch {
          // Optional root file missing — skip cleanly
        }
      }

      const srcRoot = path.resolve(__dirname, 'src');
      const walkSrc = async (dir: string) => {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const full = path.join(dir, entry.name);
          if (!full.startsWith(srcRoot + path.sep)) continue;
          if (entry.isDirectory()) {
            if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) {
              continue;
            }
            await walkSrc(full);
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (!ALLOWED_SRC_EXTENSIONS.has(ext)) continue;
            const stat = await fs.stat(full);
            if (stat.size > 1024 * 1024) continue;
            const rel = path.relative(__dirname, full).replace(/\\/g, '/');
            files[rel] = await fs.readFile(full, 'utf8');
          }
        }
      };

      await walkSrc(srcRoot);

      try {
        const workflowContent = await fs.readFile(
          path.resolve(__dirname, '.github', 'workflows', 'build.yml'),
          'utf8'
        );
        files['.github/workflows/build.yml'] = workflowContent;
      } catch {
        files['.github/workflows/build.yml'] = [
          'name: NEXORA Web Builder CI',
          '',
          'on:',
          '  push:',
          '    branches: ["main"]',
          '  workflow_dispatch:',
          '',
          'jobs:',
          '  verify-and-build:',
          '    name: Typecheck & Vite Build',
          '    runs-on: ubuntu-latest',
          '    steps:',
          '      - name: Checkout repository',
          '        uses: actions/checkout@v4',
          '',
          '      - name: Setup Node.js 20',
          '        uses: actions/setup-node@v4',
          '        with:',
          '          node-version: "20"',
          '',
          '      - name: Install dependencies',
          '        run: npm install --no-audit --no-fund',
          '',
          '      - name: TypeScript check',
          '        run: npm run lint',
          '',
          '      - name: Build production frontend bundle',
          '        run: npm run build',
          '',
        ].join('\n');
      }

      try {
        files['README.md'] = await fs.readFile(path.resolve(__dirname, 'README.md'), 'utf8');
      } catch {
        files['README.md'] = [
          '# NEXORA AI Software Builder',
          '',
          'Full-stack React + TypeScript + Vite + Express web application builder with multi-model AI routing, Firebase/Supabase integrations, GitHub Actions CI/CD (Android APK & Windows EXE), and instant Netlify/Vercel hosting.',
          '',
          '## 1. Open in VS Code & Run Locally',
          '',
          '```bash',
          'cp .env.example .env   # Configure optional server-side GEMINI_API_KEY & admin emails',
          'npm install',
          'npm run dev            # Runs Express + Vite middleware on http://localhost:3000',
          '```',
          '',
          '## 2. Production Build & Self-Hosting Live',
          '',
          'Deploy to Google Cloud Run, Render, Railway, Fly.io, or any Node.js 20+ host:',
          '',
          '```bash',
          'npm install',
          'npm run build          # Builds static frontend assets into dist/',
          'npm start              # Serves dist/ and /api/* endpoints on process.env.PORT || 3000',
          '```',
          '',
          '### Environment Variables',
          '- `GEMINI_API_KEY` (optional server-side key)',
          '- `APP_URL` (public base URL of your hosted deployment)',
          '- `NEXORA_ADMIN_EMAILS` (comma-separated admin allowlist for RBAC)',
          '- `NEXORA_SHARED_FALLBACK_KEY` (optional shared server fallback key managed via Admin Panel)',
          '',
        ].join('\n');
      }

      const totalBytes = Object.values(files).reduce(
        (acc, content) => acc + Buffer.byteLength(content, 'utf8'),
        0
      );

      res.json({
        files,
        fileCount: Object.keys(files).length,
        totalBytes,
        serverEnv: {
          hasGeminiEnvKey: Boolean(getServerEnvProviderKey('gemini')),
          hasGroqEnvKey: Boolean(getServerEnvProviderKey('groq')),
          hasCerebrasEnvKey: Boolean(getServerEnvProviderKey('cerebras')),
          hasDeepSeekEnvKey: Boolean(getServerEnvProviderKey('deepseek')),
          hasOpenRouterEnvKey: Boolean(getServerEnvProviderKey('openrouter')),
          hasSharedFallbackEnvKey: Boolean(serverStore.getMasterFallback().apiKey.trim()),
          hasAdminEmailsEnv: serverStore.getAdminEmails().length > 0,
          hasAppUrlEnv: Boolean((process.env.APP_URL || '').trim()),
        },
      });
    } catch (err: unknown) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to package builder source files.',
      });
    }
  };

  app.get('/api/builder/source-files', handleBuilderSourceFilesRequest);
  app.post('/api/builder/source-files', handleBuilderSourceFilesRequest);

  app.post('/api/website-builder/assist', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action.trim() : 'explain-code';
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 12000) : '';
    const code = typeof body.code === 'string' ? body.code.slice(0, 32000) : '';
    const filePath = typeof body.filePath === 'string' ? body.filePath.trim().slice(0, 240) : 'index.html';
    const projectSummary =
      typeof body.projectSummary === 'string' ? body.projectSummary.trim().slice(0, 4000) : '';

    if (!prompt && !code) {
      res.status(400).json({ error: 'Provide code context or an instruction prompt for AI assist.' });
      return;
    }

    let caller: ResolvedCallerContext;
    try {
      caller = await resolveCallerContext(req, res, {
        idToken: body.firebaseIdToken ?? body.idToken,
        firebaseApiKey: body.firebaseApiKey,
        firebaseProjectId: body.firebaseProjectId,
        firestoreDatabaseId: body.firestoreDatabaseId,
      });
    } catch (authErr: unknown) {
      res.status(inferErrorStatusCode(authErr)).json({
        error: authErr instanceof Error ? authErr.message : 'Unable to verify caller identity.',
      });
      return;
    }

    if (caller.blocked) {
      res.status(403).json({ error: 'Your NEXORA account has been suspended by an administrator.' });
      return;
    }

    const selectedProvider: AiProvider =
      typeof body.provider === 'string' && VALID_AI_PROVIDERS.has(body.provider as AiProvider)
        ? (body.provider as AiProvider)
        : 'gemini';
    const selectedModel = typeof body.model === 'string' ? body.model.trim() : '';

    const resolution = resolveServerAiCandidates({
      selectedProvider,
      selectedModel,
      caller,
      apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
      providerKeys: body.providerKeys,
      customApiKeys: body.customApiKeys,
      enabledProviders: body.enabledProviders,
      models: body.models,
      autoFallback: body.autoFallback !== false,
      fallbackProvider: typeof body.fallbackProvider === 'string' ? body.fallbackProvider : undefined,
      useSharedFallback: body.useSharedFallback === true,
    });

    if (resolution.errorStatus || resolution.candidates.length === 0) {
      res.status(resolution.errorStatus || 503).json({
        ok: false,
        error: resolution.errorMessage || 'No AI API key configured for live code assistant.',
        code: resolution.errorCode || 'MISSING_API_KEY',
      });
      return;
    }

    const systemInstruction = [
      'You are NEXORA Website Builder Code & Architecture Assistant.',
      `Requested action: ${action}`,
      'Always follow strict HTTPS URLs (https://), relative ./ asset paths, zero hardcoded secrets, and accessible HTML/TypeScript.',
      action === 'explain-code' || action === 'ai-audit' || action === 'plan-website'
        ? 'Provide clear, concise, actionable technical analysis or structured recommendations in plain Markdown.'
        : 'Return clean, drop-in updated code or component implementation matching the file language.',
    ].join('\n');

    const userMessage = [
      projectSummary ? `Project Context:\n${projectSummary}` : '',
      `Target File: ${filePath}`,
      prompt ? `Instruction:\n${prompt}` : '',
      code ? `Current File Content:\n\`\`\`\n${code}\n\`\`\`` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    for (const candidate of resolution.candidates) {
      try {
        if (candidate.provider === 'gemini') {
          const ai = createGeminiClient(candidate.apiKey);
          const response = await ai.models.generateContent({
            model: sanitizeGeminiModelName(candidate.model || DEFAULT_GEMINI_MODEL),
            contents: userMessage,
            config: { systemInstruction },
          });
          const text = extractGeminiSdkText(response).trim();
          if (!text) throw new Error('Gemini returned empty assist response.');
          res.json({ ok: true, action, resultText: text, provider: 'gemini', model: candidate.model });
          return;
        }

        if (candidate.provider === 'pollinations') {
          const pol = await runPollinationsCompletion({
            requestedModel: candidate.model,
            systemInstruction,
            userPrompt: userMessage,
            timeoutMs: CLOUD_STALL_TIMEOUT_MS,
          });
          res.json({
            ok: true,
            action,
            resultText: pol.rawText.trim(),
            provider: 'pollinations',
            model: pol.model,
          });
          return;
        }

        const endpoint =
          candidate.provider === 'openai-compatible' && candidate.endpointUrl
            ? resolveOpenAiChatCompletionsUrl(candidate.endpointUrl)
            : candidate.provider === 'groq'
              ? 'https://api.groq.com/openai/v1/chat/completions'
              : candidate.provider === 'cerebras'
                ? 'https://api.cerebras.ai/v1/chat/completions'
                : candidate.provider === 'deepseek'
                  ? 'https://api.deepseek.com/chat/completions'
                  : 'https://openrouter.ai/api/v1/chat/completions';
        const resp = await fetchWithTimeout(
          endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${candidate.apiKey}`,
            },
            body: JSON.stringify({
              model: candidate.model,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: userMessage },
              ],
              temperature: 0.3,
            }),
          },
          30000
        );
        if (!resp.ok) {
          throw new Error(`${candidate.label || candidate.provider} returned HTTP ${resp.status}`);
        }
        const json = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = (json.choices?.[0]?.message?.content || '').trim();
        if (!text) throw new Error(`${candidate.label || candidate.provider} returned empty text.`);
        res.json({ ok: true, action, resultText: text, provider: candidate.wireProvider, model: candidate.model });
        return;
      } catch (err) {
        if (candidate === resolution.candidates[resolution.candidates.length - 1]) {
          res.status(inferErrorStatusCode(err)).json({
            ok: false,
            error: err instanceof Error ? err.message : 'AI assist request failed.',
          });
          return;
        }
      }
    }
  });

  app.post('/api/android-builder/assist', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action.trim() : 'debug-android';
    const framework = typeof body.framework === 'string' ? body.framework.trim() : 'capacitor';
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 12000) : '';
    const code = typeof body.code === 'string' ? body.code.slice(0, 32000) : '';
    const filePath = typeof body.filePath === 'string' ? body.filePath.trim().slice(0, 240) : 'MainActivity.kt';
    const projectSummary =
      typeof body.projectSummary === 'string' ? body.projectSummary.trim().slice(0, 4000) : '';

    if (!prompt && !code) {
      res.status(400).json({ error: 'Provide Android code context or an instruction prompt for AI assist.' });
      return;
    }

    let caller: ResolvedCallerContext;
    try {
      caller = await resolveCallerContext(req, res, {
        idToken: body.firebaseIdToken ?? body.idToken,
        firebaseApiKey: body.firebaseApiKey,
        firebaseProjectId: body.firebaseProjectId,
        firestoreDatabaseId: body.firestoreDatabaseId,
      });
    } catch (authErr: unknown) {
      res.status(inferErrorStatusCode(authErr)).json({
        error: authErr instanceof Error ? authErr.message : 'Unable to verify caller identity.',
      });
      return;
    }

    if (caller.blocked) {
      res.status(403).json({ error: 'Your NEXORA account has been suspended by an administrator.' });
      return;
    }

    const selectedProvider: AiProvider =
      typeof body.provider === 'string' && VALID_AI_PROVIDERS.has(body.provider as AiProvider)
        ? (body.provider as AiProvider)
        : 'gemini';
    const selectedModel = typeof body.model === 'string' ? body.model.trim() : '';

    const resolution = resolveServerAiCandidates({
      selectedProvider,
      selectedModel,
      caller,
      apiKey: typeof body.apiKey === 'string' ? body.apiKey : undefined,
      providerKeys: body.providerKeys,
      customApiKeys: body.customApiKeys,
      enabledProviders: body.enabledProviders,
      models: body.models,
      autoFallback: body.autoFallback !== false,
      fallbackProvider: typeof body.fallbackProvider === 'string' ? body.fallbackProvider : undefined,
      useSharedFallback: body.useSharedFallback === true,
    });

    if (resolution.errorStatus || resolution.candidates.length === 0) {
      res.status(resolution.errorStatus || 503).json({
        ok: false,
        error: resolution.errorMessage || 'No AI API key configured for Android code assistant.',
        code: resolution.errorCode || 'MISSING_API_KEY',
      });
      return;
    }

    const systemInstruction = [
      'You are NEXORA Android Builder Architecture, Kotlin/Compose, React Native, Capacitor, and Gradle Build Assistant.',
      `Target Android framework: ${framework}`,
      `Requested action: ${action}`,
      'Enforce: HTTPS-only endpoints (https://), zero hardcoded private API keys or keystore passwords in Android source code, Java 17 / Android SDK 34 compatibility, and scoped AndroidManifest.xml permissions.',
      action === 'explain-code' || action === 'debug-android' || action === 'plan-android'
        ? 'Provide structured diagnostics and concrete Android / Gradle / Kotlin / React Native fixes in concise Markdown.'
        : 'Return clean, drop-in code matching the target file language (Kotlin, TypeScript, XML, Gradle, or JS).',
    ].join('\n');

    const userMessage = [
      projectSummary ? `Android Project Context:\n${projectSummary}` : '',
      `Target File: ${filePath}`,
      prompt ? `Instruction:\n${prompt}` : '',
      code ? `Current File Content:\n\`\`\`\n${code}\n\`\`\`` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    for (const candidate of resolution.candidates) {
      try {
        if (candidate.provider === 'gemini') {
          const ai = createGeminiClient(candidate.apiKey);
          const response = await ai.models.generateContent({
            model: sanitizeGeminiModelName(candidate.model || DEFAULT_GEMINI_MODEL),
            contents: userMessage,
            config: { systemInstruction },
          });
          const text = extractGeminiSdkText(response).trim();
          if (!text) throw new Error('Gemini returned empty Android assist response.');
          res.json({ ok: true, action, resultText: text, provider: 'gemini', model: candidate.model });
          return;
        }

        if (candidate.provider === 'pollinations') {
          const pol = await runPollinationsCompletion({
            requestedModel: candidate.model,
            systemInstruction,
            userPrompt: userMessage,
            timeoutMs: CLOUD_STALL_TIMEOUT_MS,
          });
          res.json({
            ok: true,
            action,
            resultText: pol.rawText.trim(),
            provider: 'pollinations',
            model: pol.model,
          });
          return;
        }

        const endpoint =
          candidate.provider === 'openai-compatible' && candidate.endpointUrl
            ? resolveOpenAiChatCompletionsUrl(candidate.endpointUrl)
            : candidate.provider === 'groq'
              ? 'https://api.groq.com/openai/v1/chat/completions'
              : candidate.provider === 'cerebras'
                ? 'https://api.cerebras.ai/v1/chat/completions'
                : candidate.provider === 'deepseek'
                  ? 'https://api.deepseek.com/chat/completions'
                  : 'https://openrouter.ai/api/v1/chat/completions';
        const resp = await fetchWithTimeout(
          endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${candidate.apiKey}`,
            },
            body: JSON.stringify({
              model: candidate.model,
              messages: [
                { role: 'system', content: systemInstruction },
                { role: 'user', content: userMessage },
              ],
              temperature: 0.25,
            }),
          },
          30000
        );
        if (!resp.ok) {
          throw new Error(`${candidate.label || candidate.provider} returned HTTP ${resp.status}`);
        }
        const json = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = (json.choices?.[0]?.message?.content || '').trim();
        if (!text) throw new Error(`${candidate.label || candidate.provider} returned empty text.`);
        res.json({ ok: true, action, resultText: text, provider: candidate.wireProvider, model: candidate.model });
        return;
      } catch (err) {
        if (candidate === resolution.candidates[resolution.candidates.length - 1]) {
          res.status(inferErrorStatusCode(err)).json({
            ok: false,
            error: err instanceof Error ? err.message : 'Android AI assist request failed.',
          });
          return;
        }
      }
    }
  });

  app.post('/api/database/test-connection', async (req, res) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const engine = typeof body.engine === 'string' ? body.engine.trim().toLowerCase() : 'postgresql';
    const connectionInput = typeof body.connectionUrl === 'string' ? body.connectionUrl.trim() : '';
    const started = Date.now();

    if (engine === 'sqlite') {
      const validFile = !connectionInput || /^[a-zA-Z0-9_./:-]+$/.test(connectionInput);
      res.json({
        ok: validFile,
        engine,
        reachable: validFile,
        latencyMs: Date.now() - started,
        note: validFile
          ? `SQLite target ("${connectionInput || './database/app.db'}") syntax verified for local/server runtime.`
          : 'Invalid SQLite file path characters.',
      });
      return;
    }

    if (!connectionInput) {
      res.status(400).json({
        ok: false,
        engine,
        reachable: false,
        latencyMs: Date.now() - started,
        note: 'Provide a database connection string or HTTPS project URL to test real connectivity.',
      });
      return;
    }

    // HTTPS endpoint checks for Supabase / Firebase / Firestore REST endpoints
    if (engine === 'supabase' || engine === 'firebase' || engine === 'firestore') {
      let parsed: URL;
      try {
        parsed = new URL(connectionInput);
      } catch {
        res.status(400).json({
          ok: false,
          engine,
          reachable: false,
          latencyMs: Date.now() - started,
          note: `Invalid ${engine} URL. Expected https://...`,
        });
        return;
      }
      if (parsed.protocol !== 'https:' || /^(169\.254\.|127\.|10\.|192\.168\.|0\.0\.0\.0|localhost)/i.test(parsed.hostname)) {
        res.status(400).json({
          ok: false,
          engine,
          reachable: false,
          latencyMs: Date.now() - started,
          note: 'Refused non-HTTPS or internal network URL during database endpoint check.',
        });
        return;
      }
      try {
        const probe = await fetchWithTimeout(parsed.origin, { method: 'HEAD' }, 8000);
        res.json({
          ok: probe.status < 500,
          engine,
          reachable: true,
          latencyMs: Date.now() - started,
          note: `HTTPS endpoint ${parsed.origin} responded (HTTP ${probe.status}). Credentials remain out of client bundles.`,
        });
      } catch (err: unknown) {
        res.json({
          ok: false,
          engine,
          reachable: false,
          latencyMs: Date.now() - started,
          note: err instanceof Error ? err.message : `Unable to reach ${parsed.origin}.`,
        });
      }
      return;
    }

    // PostgreSQL / MySQL TCP port probe without exposing credentials in response
    let parsedDb: URL;
    try {
      parsedDb = new URL(connectionInput);
    } catch {
      res.status(400).json({
        ok: false,
        engine,
        reachable: false,
        latencyMs: Date.now() - started,
        note: `Invalid ${engine} connection URI format.`,
      });
      return;
    }

    const host = parsedDb.hostname;
    if (!host || /^(169\.254\.169\.254|metadata\.google\.internal)$/i.test(host)) {
      res.status(400).json({
        ok: false,
        engine,
        reachable: false,
        latencyMs: Date.now() - started,
        note: 'Blocked restricted host address.',
      });
      return;
    }

    const defaultPort = engine === 'mysql' ? 3306 : 5432;
    const port = Number(parsedDb.port) || defaultPort;

    const tcpResult = await new Promise<{ ok: boolean; note: string }>((resolve) => {
      const socket = new net.Socket();
      let settled = false;
      const done = (ok: boolean, note: string) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({ ok, note });
      };
      socket.setTimeout(5000);
      socket.once('connect', () =>
        done(true, `TCP socket connected to ${host}:${port} (${engine}). Database credentials not stored on server.`)
      );
      socket.once('timeout', () => done(false, `Connection to ${host}:${port} timed out after 5s.`));
      socket.once('error', (err) => done(false, `TCP connection failed (${host}:${port}): ${err.message}`));
      socket.connect(port, host);
    });

    res.json({
      ok: tcpResult.ok,
      engine,
      reachable: tcpResult.ok,
      latencyMs: Date.now() - started,
      note: tcpResult.note,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NEXORA server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
