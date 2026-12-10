import {
  AI_PROVIDER_LABELS,
  AI_PROVIDER_SHORT_LABELS,
  buildGenerationPrompts,
  buildPromptRefinementSystemInstruction,
  cleanRefinedPromptOutput,
  CLOUD_STALL_TIMEOUT_MS,
  DEFAULT_CEREBRAS_MODEL,
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  DEFAULT_OPENROUTER_MODEL,
  isUsableApiKeyString,
  type AiProvider,
  type BackendDatabaseOption,
  type GeneratorPreset,
  type ProviderAttemptRecord,
} from './aiProviders';
import {
  type GeneratedProjectFiles,
  parseAiGeneratedResponse,
  validateProjectFilesBeforeApply,
} from './aiResponseParser';
import { isCapacitorNativeApp } from './firebaseClient';
import { hasConfiguredRemoteApiBaseUrl, resolveBackendUrl } from './services/api';
import { type CustomApiKeyEntry, type ServerUsageSnapshot } from './storageAndKeys';
import { type PlatformTarget } from './templates';

export interface AiStreamProgress {
  provider: AiProvider;
  model: string;
  stage: 'connecting' | 'streaming' | 'validating' | 'retrying' | 'fallback';
  charsReceived: number;
  elapsedMs: number;
  note?: string;
}

export interface ServerAiGenerateResponse {
  code: string;
  files?: Partial<GeneratedProjectFiles>;
  appName?: string;
  packageId?: string;
  model: string;
  provider: AiProvider;
  fallbackUsed?: boolean;
  recoveredNonStreaming?: boolean;
  attempts?: ProviderAttemptRecord[];
  usage?: ServerUsageSnapshot;
}

export interface ServerPromptRefineResponse {
  refinedPrompt: string;
  originalPrompt: string;
  model: string;
  provider: AiProvider;
  fallbackUsed: boolean;
  recoveredNonStreaming: boolean;
  attempts: ProviderAttemptRecord[];
}

export class AiRequestError extends Error {
  code?: string;
  statusCode: number;
  attempts?: ProviderAttemptRecord[];
  provider?: AiProvider;
  recoveredNonStreaming?: boolean;

  constructor(
    message: string,
    opts?: {
      code?: string;
      statusCode?: number;
      attempts?: ProviderAttemptRecord[];
      provider?: AiProvider;
      recoveredNonStreaming?: boolean;
    }
  ) {
    super(message);
    this.name = 'AiRequestError';
    this.code = opts?.code;
    this.statusCode = opts?.statusCode ?? 502;
    this.attempts = opts?.attempts;
    this.provider = opts?.provider;
    this.recoveredNonStreaming = opts?.recoveredNonStreaming;
  }
}

const CLIENT_INACTIVITY_TIMEOUT_MS = CLOUD_STALL_TIMEOUT_MS;
const CLIENT_TOTAL_TIMEOUT_MS = 160000;
const DIRECT_CALL_TIMEOUT_MS = 65000;

function normalizeProvider(raw: unknown, fallback: AiProvider): AiProvider {
  if (
    raw === 'gemini' ||
    raw === 'groq' ||
    raw === 'cerebras' ||
    raw === 'deepseek' ||
    raw === 'openrouter' ||
    raw === 'puter' ||
    raw === 'pollinations'
  ) {
    return raw;
  }
  return fallback;
}

function normalizeAttemptsList(raw: unknown): ProviderAttemptRecord[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const prov = normalizeProvider(item.provider, 'gemini');
      const outcome =
        item.outcome === 'succeeded' ||
        item.outcome === 'skipped' ||
        item.outcome === 'quota' ||
        item.outcome === 'timeout' ||
        item.outcome === 'error'
          ? item.outcome
          : item.ok === true
            ? 'succeeded'
            : 'error';
      return {
        provider: prov,
        model: String(item.model || ''),
        ok: Boolean(item.ok),
        outcome,
        ...(typeof item.statusCode === 'number' ? { statusCode: item.statusCode } : {}),
        ...(typeof item.reason === 'string' && item.reason
          ? { reason: item.reason }
          : typeof item.error === 'string' && item.error
            ? { reason: item.error }
            : {}),
        ...(typeof item.recoveredNonStreaming === 'boolean'
          ? { recoveredNonStreaming: item.recoveredNonStreaming }
          : {}),
        ...(typeof item.durationMs === 'number' ? { durationMs: item.durationMs } : {}),
      };
    });
}

export function shouldPreferDirectClientAi(): boolean {
  if (hasConfiguredRemoteApiBaseUrl()) {
    return false;
  }
  if (isCapacitorNativeApp()) {
    return true;
  }
  if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
    return true;
  }
  return false;
}

function isRecoverableBackendError(err: unknown): boolean {
  if (err instanceof AiRequestError) {
    if (err.code === 'OFFLINE') return false;
    if (err.code === 'INVALID_RESPONSE') return false;
    if (
      err.code === 'STREAM_INCOMPLETE' ||
      err.code === 'TIMEOUT' ||
      err.statusCode === 0 ||
      err.statusCode === 404 ||
      err.statusCode === 405 ||
      err.statusCode === 502 ||
      err.statusCode === 503 ||
      err.statusCode === 504
    ) {
      return true;
    }
    const lower = err.message.toLowerCase();
    return (
      lower.includes('failed to fetch') ||
      lower.includes('network') ||
      lower.includes('econnrefused') ||
      lower.includes('localhost') ||
      lower.includes('not found')
    );
  }
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('econnrefused') ||
    lower.includes('cors') ||
    lower.includes('aborted')
  );
}

function normalizeOpenAiChatCompletionsUrl(rawUrl: string | undefined, defaultUrl: string): string {
  const trimmed = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return defaultUrl;
  if (/\/chat\/completions$/i.test(trimmed)) return trimmed;
  return `${trimmed}/chat/completions`;
}

function getDefaultOpenAiEndpointForProvider(provider: AiProvider): string {
  switch (provider) {
    case 'groq':
      return 'https://api.groq.com/openai/v1/chat/completions';
    case 'cerebras':
      return 'https://api.cerebras.ai/v1/chat/completions';
    case 'deepseek':
      return 'https://api.deepseek.com/chat/completions';
    case 'openrouter':
    default:
      return 'https://openrouter.ai/api/v1/chat/completions';
  }
}

function getDefaultModelForProvider(provider: AiProvider): string {
  switch (provider) {
    case 'gemini':
      return DEFAULT_GEMINI_MODEL;
    case 'groq':
      return DEFAULT_GROQ_MODEL;
    case 'cerebras':
      return DEFAULT_CEREBRAS_MODEL;
    case 'deepseek':
      return DEFAULT_DEEPSEEK_MODEL;
    case 'openrouter':
    default:
      return DEFAULT_OPENROUTER_MODEL;
  }
}

async function callGeminiDirectRest(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
}): Promise<{ text: string; model: string }> {
  const requested = params.model.trim() || 'gemini-2.5-flash';
  const candidateModels = Array.from(
    new Set([requested, 'gemini-2.5-flash', 'gemini-2.5-flash-lite'])
  );

  let lastError: Error | null = null;

  for (const modelName of candidateModels) {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(
      () => controller.abort(),
      params.timeoutMs ?? DIRECT_CALL_TIMEOUT_MS
    );

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(params.apiKey.trim())}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: params.systemInstruction }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: params.userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.4,
          },
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string; status?: string; code?: number };
      };

      if (!res.ok) {
        const msg = data?.error?.message || `Gemini REST API error (${res.status}).`;
        const err = new AiRequestError(msg, {
          statusCode: res.status,
          provider: 'gemini',
        });
        // Try fallback model alias if model is not found on public v1beta endpoint
        if (res.status === 404 && modelName !== candidateModels[candidateModels.length - 1]) {
          lastError = err;
          continue;
        }
        throw err;
      }

      const parts = data?.candidates?.[0]?.content?.parts;
      const text = Array.isArray(parts)
        ? parts.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('')
        : '';

      if (!text.trim()) {
        throw new AiRequestError('Gemini returned an empty response.', {
          statusCode: 502,
          provider: 'gemini',
        });
      }

      return { text, model: modelName };
    } catch (err: unknown) {
      if (err instanceof AiRequestError) {
        lastError = err;
        if (err.statusCode !== 404) throw err;
      } else if (err instanceof Error && err.name === 'AbortError') {
        throw new AiRequestError('Gemini direct request timed out.', {
          code: 'TIMEOUT',
          statusCode: 504,
          provider: 'gemini',
        });
      } else {
        throw new AiRequestError(
          err instanceof Error ? err.message : 'Gemini network request failed.',
          { statusCode: 502, provider: 'gemini' }
        );
      }
    } finally {
      globalThis.clearTimeout(timer);
    }
  }

  throw (
    lastError ||
    new AiRequestError('Gemini model could not be reached.', {
      statusCode: 502,
      provider: 'gemini',
    })
  );
}

async function callOpenAiCompatibleDirect(params: {
  provider: AiProvider;
  endpoint: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
  extraHeaders?: Record<string, string>;
}): Promise<{ text: string; model: string }> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(
    () => controller.abort(),
    params.timeoutMs ?? DIRECT_CALL_TIMEOUT_MS
  );

  try {
    const res = await fetch(params.endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey.trim()}`,
        ...(params.extraHeaders || {}),
      },
      body: JSON.stringify({
        model: params.model.trim(),
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: params.userPrompt },
        ],
        stream: false,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: unknown }; text?: unknown }>;
      error?: { message?: string; type?: string; code?: string } | string;
    };

    if (!res.ok) {
      const errMsg =
        typeof data?.error === 'string'
          ? data.error
          : data?.error?.message || `Provider returned HTTP ${res.status}.`;
      throw new AiRequestError(errMsg, {
        statusCode: res.status,
        provider: params.provider,
      });
    }

    const rawContent = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text;
    const text =
      typeof rawContent === 'string'
        ? rawContent
        : Array.isArray(rawContent)
          ? rawContent
              .map((part) => (typeof part?.text === 'string' ? part.text : ''))
              .join('')
          : '';

    if (!text.trim()) {
      throw new AiRequestError(`${AI_PROVIDER_SHORT_LABELS[params.provider]} returned an empty response.`, {
        statusCode: 502,
        provider: params.provider,
      });
    }

    return { text, model: params.model.trim() };
  } catch (err: unknown) {
    if (err instanceof AiRequestError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AiRequestError(
        `${AI_PROVIDER_SHORT_LABELS[params.provider]} direct request timed out.`,
        {
          code: 'TIMEOUT',
          statusCode: 504,
          provider: params.provider,
        }
      );
    }
    throw new AiRequestError(
      err instanceof Error ? err.message : 'Direct AI request failed.',
      {
        statusCode: 502,
        provider: params.provider,
      }
    );
  } finally {
    globalThis.clearTimeout(timer);
  }
}

interface DirectExecutionCandidate {
  kind: 'gemini' | 'openai-compatible';
  provider: AiProvider;
  label: string;
  apiKey: string;
  model: string;
  endpoint?: string;
}

function buildDirectCandidatesForRequest(
  requestedProvider: AiProvider,
  payload: Record<string, unknown>
): DirectExecutionCandidate[] {
  const candidates: DirectExecutionCandidate[] = [];
  const seen = new Set<string>();
  const addCandidate = (c: DirectExecutionCandidate) => {
    const sig = `${c.kind}|${c.provider}|${c.endpoint || ''}|${c.model}|${c.apiKey.slice(0, 12)}`;
    if (!isUsableApiKeyString(c.apiKey) || seen.has(sig)) return;
    seen.add(sig);
    candidates.push(c);
  };

  const primaryKey = typeof payload.apiKey === 'string' ? payload.apiKey.trim() : '';
  const providerKeys =
    payload.providerKeys && typeof payload.providerKeys === 'object'
      ? (payload.providerKeys as Partial<Record<string, string>>)
      : {};
  const modelsMap =
    payload.models && typeof payload.models === 'object'
      ? (payload.models as Partial<Record<string, string>>)
      : {};
  const customKeys = Array.isArray(payload.customApiKeys)
    ? (payload.customApiKeys as CustomApiKeyEntry[])
    : [];

  const pushProviderKey = (prov: AiProvider, explicitKey?: string) => {
    const resolvedKey = (explicitKey || providerKeys[prov] || '').trim();
    if (!isUsableApiKeyString(resolvedKey)) return;
    const model =
      (prov === requestedProvider && typeof payload.model === 'string' && payload.model.trim()) ||
      (typeof modelsMap[prov] === 'string' && modelsMap[prov]?.trim()) ||
      getDefaultModelForProvider(prov);

    if (prov === 'gemini') {
      addCandidate({
        kind: 'gemini',
        provider: 'gemini',
        label: 'Gemini (Direct REST)',
        apiKey: resolvedKey,
        model,
      });
    } else if (
      prov === 'deepseek' ||
      prov === 'groq' ||
      prov === 'cerebras' ||
      prov === 'openrouter'
    ) {
      addCandidate({
        kind: 'openai-compatible',
        provider: prov,
        label: `${AI_PROVIDER_SHORT_LABELS[prov]} (Direct)`,
        apiKey: resolvedKey,
        model,
        endpoint: getDefaultOpenAiEndpointForProvider(prov),
      });
    }
  };

  // 1. Primary requested provider key
  pushProviderKey(requestedProvider, primaryKey);

  // 2. Matching custom API keys for requested provider (or openai-compatible OpenAI GPT keys)
  for (const entry of customKeys) {
    if (!entry || entry.enabled === false || !isUsableApiKeyString(entry.apiKey)) continue;
    if (entry.providerType === 'gemini' && requestedProvider === 'gemini') {
      addCandidate({
        kind: 'gemini',
        provider: 'gemini',
        label: entry.name || 'Gemini Custom Key',
        apiKey: entry.apiKey.trim(),
        model: entry.model?.trim() || getDefaultModelForProvider('gemini'),
      });
    } else if (
      entry.providerType === requestedProvider &&
      (entry.providerType === 'deepseek' ||
        entry.providerType === 'groq' ||
        entry.providerType === 'cerebras' ||
        entry.providerType === 'openrouter')
    ) {
      addCandidate({
        kind: 'openai-compatible',
        provider: entry.providerType,
        label: entry.name || AI_PROVIDER_SHORT_LABELS[entry.providerType],
        apiKey: entry.apiKey.trim(),
        model: entry.model?.trim() || getDefaultModelForProvider(entry.providerType),
        endpoint: normalizeOpenAiChatCompletionsUrl(
          entry.endpointUrl,
          getDefaultOpenAiEndpointForProvider(entry.providerType)
        ),
      });
    } else if (entry.providerType === 'openai-compatible') {
      const endpoint = normalizeOpenAiChatCompletionsUrl(
        entry.endpointUrl,
        'https://api.openai.com/v1/chat/completions'
      );
      addCandidate({
        kind: 'openai-compatible',
        provider: requestedProvider === 'openrouter' ? 'openrouter' : requestedProvider,
        label: entry.name || 'OpenAI GPT (Direct)',
        apiKey: entry.apiKey.trim(),
        model: entry.model?.trim() || 'gpt-4o-mini',
        endpoint,
      });
    }
  }

  // 3. Secondary direct key fallbacks (Gemini / DeepSeek / OpenAI-compatible) if primary wasn't supplied
  if (candidates.length === 0) {
    pushProviderKey('gemini');
    pushProviderKey('deepseek');
    pushProviderKey('groq');
    pushProviderKey('cerebras');
    pushProviderKey('openrouter');
  }

  return candidates;
}

async function runDirectCandidateText(params: {
  candidate: DirectExecutionCandidate;
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
  onProgress?: (progress: AiStreamProgress) => void;
}): Promise<{ text: string; model: string }> {
  const { candidate } = params;
  params.onProgress?.({
    provider: candidate.provider,
    model: candidate.model,
    stage: 'connecting',
    charsReceived: 0,
    elapsedMs: 0,
    note: `Direct ${candidate.label}`,
  });

  if (candidate.kind === 'gemini') {
    return callGeminiDirectRest({
      apiKey: candidate.apiKey,
      model: candidate.model,
      systemInstruction: params.systemInstruction,
      userPrompt: params.userPrompt,
      timeoutMs: params.timeoutMs,
    });
  }

  return callOpenAiCompatibleDirect({
    provider: candidate.provider,
    endpoint:
      candidate.endpoint || getDefaultOpenAiEndpointForProvider(candidate.provider),
    apiKey: candidate.apiKey,
    model: candidate.model,
    systemInstruction: params.systemInstruction,
    userPrompt: params.userPrompt,
    timeoutMs: params.timeoutMs,
    extraHeaders:
      candidate.endpoint?.includes('openrouter.ai')
        ? {
            'HTTP-Referer':
              typeof window !== 'undefined' ? window.location.origin : 'https://nexora.app',
            'X-Title': 'NEXORA AI Software Builder',
          }
        : undefined,
  });
}

async function generateDirectClientAi(params: {
  payload: Record<string, unknown>;
  requestedProvider: AiProvider;
  mode: 'create' | 'refine';
  existingIndexHtml?: string;
  existingCss?: string;
  existingJs?: string;
  existingManifest?: string;
  ensureMobileViewport?: boolean;
  onProgress?: (progress: AiStreamProgress) => void;
}): Promise<ServerAiGenerateResponse> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AiRequestError(
      'You appear to be offline. Reconnect to the internet to run Gemini, GPT, or DeepSeek.',
      {
        code: 'OFFLINE',
        statusCode: 0,
        provider: params.requestedProvider,
      }
    );
  }

  const candidates = buildDirectCandidatesForRequest(params.requestedProvider, params.payload);
  if (candidates.length === 0) {
    throw new AiRequestError(
      `No direct API key found for ${AI_PROVIDER_LABELS[params.requestedProvider]}. Settings में अपनी Gemini, OpenAI GPT, या DeepSeek API Key सेव करें।`,
      {
        code: 'NO_DIRECT_KEY',
        statusCode: 400,
        provider: params.requestedProvider,
      }
    );
  }

  const rawPrompt = String(params.payload.prompt || '').trim();
  const platform = (params.payload.platform as PlatformTarget) || 'Website';
  const generatorPreset = (params.payload.generatorPreset as GeneratorPreset) || 'standard';
  const capacitorPackageId =
    typeof params.payload.capacitorPackageId === 'string'
      ? params.payload.capacitorPackageId
      : undefined;
  const backendDatabase =
    (params.payload.backendDatabase as BackendDatabaseOption) || 'none';
  const currentCode =
    typeof params.payload.currentCode === 'string'
      ? params.payload.currentCode
      : params.existingIndexHtml;

  const { systemInstruction, userPrompt, isCapacitorPreset } = buildGenerationPrompts({
    instruction: rawPrompt,
    mode: params.mode,
    platform,
    generatorPreset,
    capacitorPackageId,
    backendDatabase,
    currentCode,
    existingIndexHtml: params.existingIndexHtml,
  });

  const attempts: ProviderAttemptRecord[] = [];
  let lastError: AiRequestError | null = null;

  for (const candidate of candidates) {
    const started = Date.now();
    try {
      const completion = await runDirectCandidateText({
        candidate,
        systemInstruction,
        userPrompt,
        timeoutMs: DIRECT_CALL_TIMEOUT_MS,
        onProgress: params.onProgress,
      });

      params.onProgress?.({
        provider: candidate.provider,
        model: completion.model,
        stage: 'validating',
        charsReceived: completion.text.length,
        elapsedMs: Date.now() - started,
      });

      const parsed = parseAiGeneratedResponse(completion.text, {
        existingIndexHtml: params.mode === 'refine' ? params.existingIndexHtml : undefined,
        existingCss: params.mode === 'refine' ? params.existingCss : undefined,
        existingJs: params.mode === 'refine' ? params.existingJs : undefined,
        existingManifest: params.mode === 'refine' ? params.existingManifest : undefined,
        ensureMobileViewport: Boolean(params.ensureMobileViewport || isCapacitorPreset),
      });

      const check = validateProjectFilesBeforeApply(parsed.files, {
        mode: params.mode,
        rawText: parsed.parseMode === 'raw-html' ? completion.text : '',
      });

      if (!parsed.ok || !parsed.files['index.html']?.trim() || !check.valid) {
        throw new AiRequestError(
          check.reason ||
            parsed.validationError ||
            `${candidate.label} returned incomplete HTML/JSON code.`,
          {
            code: 'INVALID_RESPONSE',
            statusCode: 502,
            provider: candidate.provider,
          }
        );
      }

      attempts.push({
        provider: candidate.provider,
        model: completion.model,
        ok: true,
        outcome: 'succeeded',
        recoveredNonStreaming: false,
        durationMs: Date.now() - started,
        reason: `Succeeded (${candidate.label})`,
      });

      return {
        code: parsed.bundledHtml || parsed.files['index.html'],
        files: parsed.files,
        ...(parsed.appName ? { appName: parsed.appName } : {}),
        ...(parsed.packageId ? { packageId: parsed.packageId } : {}),
        model: completion.model,
        provider: candidate.provider,
        fallbackUsed: candidate.provider !== params.requestedProvider,
        recoveredNonStreaming: false,
        attempts,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Direct AI call failed.';
      const status = err instanceof AiRequestError ? err.statusCode : 502;
      attempts.push({
        provider: candidate.provider,
        model: candidate.model,
        ok: false,
        outcome: status === 429 ? 'quota' : status === 504 ? 'timeout' : 'error',
        statusCode: status,
        durationMs: Date.now() - started,
        reason: msg,
      });
      lastError =
        err instanceof AiRequestError
          ? err
          : new AiRequestError(msg, { statusCode: status, provider: candidate.provider });
    }
  }

  throw new AiRequestError(
    lastError?.message || 'Direct client-side AI generation failed.',
    {
      code: lastError?.code || 'DIRECT_AI_FAILED',
      statusCode: lastError?.statusCode ?? 502,
      attempts,
      provider: params.requestedProvider,
    }
  );
}

async function refinePromptDirectClientAi(params: {
  payload: Record<string, unknown>;
  requestedProvider: AiProvider;
  onProgress?: (progress: AiStreamProgress) => void;
}): Promise<ServerPromptRefineResponse> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AiRequestError(
      'You appear to be offline. Reconnect to refine prompts with Gemini, GPT, or DeepSeek.',
      {
        code: 'OFFLINE',
        statusCode: 0,
        provider: params.requestedProvider,
      }
    );
  }

  const candidates = buildDirectCandidatesForRequest(params.requestedProvider, params.payload);
  if (candidates.length === 0) {
    throw new AiRequestError(
      `No direct API key found for ${AI_PROVIDER_LABELS[params.requestedProvider]}. Settings में अपनी API Key सेव करें।`,
      {
        code: 'NO_DIRECT_KEY',
        statusCode: 400,
        provider: params.requestedProvider,
      }
    );
  }

  const originalPrompt = String(params.payload.prompt || '').trim();
  const platform = (params.payload.platform as PlatformTarget) || 'Website';
  const generatorPreset = (params.payload.generatorPreset as GeneratorPreset) || 'standard';
  const backendDatabase =
    (params.payload.backendDatabase as BackendDatabaseOption) || 'none';

  const systemInstruction = buildPromptRefinementSystemInstruction(
    platform,
    generatorPreset,
    backendDatabase
  );
  const userPrompt = `Refine and structure this user app prompt for optimal app generation:\n\n${originalPrompt}`;

  const attempts: ProviderAttemptRecord[] = [];
  let lastError: AiRequestError | null = null;

  for (const candidate of candidates) {
    const started = Date.now();
    try {
      const completion = await runDirectCandidateText({
        candidate,
        systemInstruction,
        userPrompt,
        timeoutMs: 35_000,
        onProgress: params.onProgress,
      });

      const cleaned = cleanRefinedPromptOutput(completion.text);
      if (!cleaned || cleaned.length < 12) {
        throw new AiRequestError(`${candidate.label} returned an empty refined prompt.`, {
          code: 'EMPTY_REFINEMENT',
          statusCode: 502,
          provider: candidate.provider,
        });
      }

      attempts.push({
        provider: candidate.provider,
        model: completion.model,
        ok: true,
        outcome: 'succeeded',
        recoveredNonStreaming: false,
        durationMs: Date.now() - started,
        reason: `Succeeded (${candidate.label})`,
      });

      return {
        refinedPrompt: cleaned,
        originalPrompt,
        model: completion.model,
        provider: candidate.provider,
        fallbackUsed: candidate.provider !== params.requestedProvider,
        recoveredNonStreaming: false,
        attempts,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Direct prompt refinement failed.';
      const status = err instanceof AiRequestError ? err.statusCode : 502;
      attempts.push({
        provider: candidate.provider,
        model: candidate.model,
        ok: false,
        outcome: status === 429 ? 'quota' : status === 504 ? 'timeout' : 'error',
        statusCode: status,
        durationMs: Date.now() - started,
        reason: msg,
      });
      lastError =
        err instanceof AiRequestError
          ? err
          : new AiRequestError(msg, { statusCode: status, provider: candidate.provider });
    }
  }

  throw new AiRequestError(
    lastError?.message || 'Direct prompt refinement failed.',
    {
      code: lastError?.code || 'DIRECT_REFINE_FAILED',
      statusCode: lastError?.statusCode ?? 502,
      attempts,
      provider: params.requestedProvider,
    }
  );
}

async function streamServerAiNdjson(params: {
  endpoint: string;
  payload: Record<string, unknown>;
  idToken?: string | null;
  requestedProvider: AiProvider;
  fallbackModelLabel: string;
  inactivityTimeoutMs?: number;
  totalTimeoutMs?: number;
  offlineMessage: string;
  timeoutMessage: string;
  onProgress?: (progress: AiStreamProgress) => void;
  onUsage?: (usage: ServerUsageSnapshot) => void;
}): Promise<{ responseOk: boolean; responseStatus: number; finalData: any }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AiRequestError(params.offlineMessage, {
      code: 'OFFLINE',
      statusCode: 0,
      provider: params.requestedProvider,
    });
  }

  const startedAt = Date.now();
  const controller = new AbortController();
  const inactivityMs = params.inactivityTimeoutMs ?? CLIENT_INACTIVITY_TIMEOUT_MS;
  const totalMs = params.totalTimeoutMs ?? CLIENT_TOTAL_TIMEOUT_MS;
  let abortReason = '';
  let idleTimer: number | undefined;

  const resetIdleTimer = () => {
    if (idleTimer !== undefined) window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
      abortReason = `AI response stream stalled (no progress for ${Math.round(inactivityMs / 1000)}s).`;
      controller.abort();
    }, inactivityMs);
  };

  const totalTimer = window.setTimeout(() => {
    abortReason = params.timeoutMessage;
    controller.abort();
  }, totalMs);

  resetIdleTimer();

  params.onProgress?.({
    provider: params.requestedProvider,
    model: params.fallbackModelLabel,
    stage: 'connecting',
    charsReceived: 0,
    elapsedMs: 0,
  });

  try {
    const response = await fetch(resolveBackendUrl(params.endpoint), {
      method: 'POST',
      credentials: 'same-origin',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(params.idToken ? { Authorization: `Bearer ${params.idToken}` } : {}),
      },
      body: JSON.stringify({
        ...params.payload,
        stream: true,
      }),
    });

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    let finalData: any = null;

    if (response.body && contentType.includes('application/x-ndjson')) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const processLine = (rawLine: string) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return;
        let event: any;
        try {
          event = JSON.parse(trimmed);
        } catch {
          return;
        }
        if (event?.usage) {
          params.onUsage?.(event.usage as ServerUsageSnapshot);
        }
        if (event?.type === 'status') {
          params.onProgress?.({
            provider: normalizeProvider(event.provider, params.requestedProvider),
            model: event.model || params.fallbackModelLabel,
            stage: 'connecting',
            charsReceived: 0,
            elapsedMs: Date.now() - startedAt,
            note:
              event.totalProviders > 1
                ? `Attempt ${event.attemptIndex}/${event.totalProviders}`
                : undefined,
          });
        } else if (event?.type === 'progress') {
          params.onProgress?.({
            provider: normalizeProvider(event.provider, params.requestedProvider),
            model: event.model || params.fallbackModelLabel,
            stage: event.stage || 'streaming',
            charsReceived: Number(event.charsReceived || 0),
            elapsedMs: Number(event.elapsedMs || Date.now() - startedAt),
            ...(typeof event.note === 'string' && event.note ? { note: event.note } : {}),
          });
        } else if (event?.type === 'fallback') {
          const fromProv = normalizeProvider(event.fromProvider, params.requestedProvider);
          const toProv = normalizeProvider(event.toProvider, params.requestedProvider);
          const fromLabel = AI_PROVIDER_SHORT_LABELS[fromProv] || fromProv;
          const toLabel = AI_PROVIDER_SHORT_LABELS[toProv] || toProv;
          params.onProgress?.({
            provider: toProv,
            model: event.toModel || params.fallbackModelLabel,
            stage: 'fallback',
            charsReceived: 0,
            elapsedMs: Date.now() - startedAt,
            note: `${fromLabel} -> ${toLabel}`,
          });
        } else if (event?.type === 'result' || event?.type === 'error') {
          finalData = event;
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        resetIdleTimer();
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
          processLine(line);
        }
      }
      if (buffer.trim()) {
        processLine(buffer);
      }
    } else {
      finalData = await response.json().catch(() => ({}));
      if (finalData?.usage) {
        params.onUsage?.(finalData.usage as ServerUsageSnapshot);
      }
    }

    if (!finalData) {
      throw new AiRequestError(
        abortReason || 'AI response stream ended unexpectedly before delivering a complete result.',
        {
          code: 'STREAM_INCOMPLETE',
          statusCode: response.ok ? 504 : response.status || 504,
          provider: params.requestedProvider,
        }
      );
    }

    return {
      responseOk: response.ok,
      responseStatus: response.status,
      finalData,
    };
  } catch (err: unknown) {
    if (err instanceof AiRequestError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AiRequestError(abortReason || params.timeoutMessage, {
        code: 'TIMEOUT',
        statusCode: 504,
        provider: params.requestedProvider,
      });
    }
    throw err;
  } finally {
    if (idleTimer !== undefined) window.clearTimeout(idleTimer);
    window.clearTimeout(totalTimer);
  }
}

export async function requestServerAiGeneration(params: {
  payload: Record<string, unknown>;
  idToken?: string | null;
  requestedProvider: AiProvider;
  fallbackModelLabel: string;
  mode: 'create' | 'refine';
  existingIndexHtml?: string;
  existingCss?: string;
  existingJs?: string;
  existingManifest?: string;
  ensureMobileViewport?: boolean;
  isSharedFallback?: boolean;
  onProgress?: (progress: AiStreamProgress) => void;
  onUsage?: (usage: ServerUsageSnapshot) => void;
}): Promise<ServerAiGenerateResponse> {
  // Inside Android Capacitor APK (or Electron file://) without a remote VITE_API_BASE_URL,
  // bypass unreachable localhost:3000 and call Gemini / GPT / DeepSeek directly with user's saved keys.
  if (!params.isSharedFallback && shouldPreferDirectClientAi()) {
    return generateDirectClientAi({
      payload: params.payload,
      requestedProvider: params.requestedProvider,
      mode: params.mode,
      existingIndexHtml: params.existingIndexHtml,
      existingCss: params.existingCss,
      existingJs: params.existingJs,
      existingManifest: params.existingManifest,
      ensureMobileViewport: params.ensureMobileViewport,
      onProgress: params.onProgress,
    });
  }

  let streamResult: { responseOk: boolean; responseStatus: number; finalData: any };
  try {
    streamResult = await streamServerAiNdjson({
      endpoint: '/api/ai/generate',
      payload: params.payload,
      idToken: params.idToken,
      requestedProvider: params.requestedProvider,
      fallbackModelLabel: params.fallbackModelLabel,
      offlineMessage: 'You appear to be offline. Reconnect to the internet to generate with cloud AI.',
      timeoutMessage: 'AI generation timed out after 160s.',
      onProgress: params.onProgress,
      onUsage: params.onUsage,
    });
  } catch (serverErr: unknown) {
    if (
      !params.isSharedFallback &&
      isRecoverableBackendError(serverErr) &&
      buildDirectCandidatesForRequest(params.requestedProvider, params.payload).length > 0
    ) {
      return generateDirectClientAi({
        payload: params.payload,
        requestedProvider: params.requestedProvider,
        mode: params.mode,
        existingIndexHtml: params.existingIndexHtml,
        existingCss: params.existingCss,
        existingJs: params.existingJs,
        existingManifest: params.existingManifest,
        ensureMobileViewport: params.ensureMobileViewport,
        onProgress: params.onProgress,
      });
    }
    throw serverErr;
  }

  const { responseOk, responseStatus, finalData } = streamResult;
  const attempts = normalizeAttemptsList(finalData?.attempts);
  const failed = !responseOk || finalData?.type === 'error' || finalData?.ok === false;

  if (failed) {
    if (
      !params.isSharedFallback &&
      (responseStatus === 404 || responseStatus === 502 || responseStatus === 503 || responseStatus === 504) &&
      buildDirectCandidatesForRequest(params.requestedProvider, params.payload).length > 0
    ) {
      return generateDirectClientAi({
        payload: params.payload,
        requestedProvider: params.requestedProvider,
        mode: params.mode,
        existingIndexHtml: params.existingIndexHtml,
        existingCss: params.existingCss,
        existingJs: params.existingJs,
        existingManifest: params.existingManifest,
        ensureMobileViewport: params.ensureMobileViewport,
        onProgress: params.onProgress,
      });
    }

    if (finalData?.rawResponse) {
      console.error(
        `[NEXORA ${
          params.isSharedFallback
            ? 'Shared Fallback'
            : AI_PROVIDER_LABELS[params.requestedProvider]
        } Error] Raw response:`,
        finalData.rawResponse
      );
    }
    const errStatus = Number(finalData?.statusCode || responseStatus || 502);
    const statusTag =
      errStatus === 429 && finalData?.code !== 'QUOTA_EXCEEDED' ? 'Rate limit (429): ' : '';
    throw new AiRequestError(
      `${statusTag}${finalData?.error || `AI request failed (${errStatus}).`}`,
      {
        code: typeof finalData?.code === 'string' ? finalData.code : undefined,
        statusCode: errStatus,
        attempts,
        provider: params.requestedProvider,
      }
    );
  }

  const resolvedProvider = normalizeProvider(finalData?.provider, params.requestedProvider);

  const serverFiles =
    finalData?.files && typeof finalData.files === 'object'
      ? (finalData.files as Partial<GeneratedProjectFiles>)
      : undefined;
  const rawCode = String(finalData?.code ?? '');
  const returnedUsage = finalData?.usage
    ? (finalData.usage as ServerUsageSnapshot)
    : undefined;

  const returnedAppName =
    typeof finalData?.appName === 'string' && finalData.appName.trim()
      ? finalData.appName.trim()
      : undefined;
  const returnedPackageId =
    typeof finalData?.packageId === 'string' && finalData.packageId.trim()
      ? finalData.packageId.trim()
      : undefined;
  const recoveredNonStreaming = Boolean(finalData?.recoveredNonStreaming);
  const fallbackUsed = Boolean(finalData?.fallbackUsed);

  if (serverFiles) {
    const check = validateProjectFilesBeforeApply(serverFiles, {
      mode: params.mode,
    });
    if (check.valid) {
      return {
        code: rawCode || serverFiles['index.html'] || '',
        files: serverFiles,
        ...(returnedAppName ? { appName: returnedAppName } : {}),
        ...(returnedPackageId ? { packageId: returnedPackageId } : {}),
        model: String(finalData.model || params.fallbackModelLabel),
        provider: resolvedProvider,
        fallbackUsed,
        recoveredNonStreaming,
        attempts,
        usage: returnedUsage,
      };
    }
  }

  const clientParsed = parseAiGeneratedResponse(rawCode, {
    existingIndexHtml: params.mode === 'refine' ? params.existingIndexHtml : undefined,
    existingCss: params.mode === 'refine' ? params.existingCss : undefined,
    existingJs: params.mode === 'refine' ? params.existingJs : undefined,
    existingManifest: params.mode === 'refine' ? params.existingManifest : undefined,
    ensureMobileViewport: params.ensureMobileViewport,
  });
  if (clientParsed.ok && clientParsed.files['index.html']?.trim()) {
    const finalAppName = clientParsed.appName || returnedAppName;
    const finalPackageId = clientParsed.packageId || returnedPackageId;
    return {
      code: clientParsed.bundledHtml || clientParsed.files['index.html'],
      files: clientParsed.files,
      ...(finalAppName ? { appName: finalAppName } : {}),
      ...(finalPackageId ? { packageId: finalPackageId } : {}),
      model: String(finalData.model || params.fallbackModelLabel),
      provider: resolvedProvider,
      fallbackUsed,
      recoveredNonStreaming,
      attempts,
      usage: returnedUsage,
    };
  }

  console.error(
    `[NEXORA ${AI_PROVIDER_LABELS[resolvedProvider]} Parse Failure] Raw response:`,
    finalData?.rawResponse ?? rawCode ?? finalData
  );
  throw new AiRequestError(
    clientParsed.validationError ||
      `${AI_PROVIDER_LABELS[resolvedProvider]} returned an empty or truncated HTML document.`,
    {
      code: 'INVALID_RESPONSE',
      statusCode: 502,
      attempts,
      provider: resolvedProvider,
      recoveredNonStreaming,
    }
  );
}

export async function requestServerPromptRefinement(params: {
  payload: Record<string, unknown>;
  idToken?: string | null;
  requestedProvider: AiProvider;
  fallbackModelLabel: string;
  onProgress?: (progress: AiStreamProgress) => void;
}): Promise<ServerPromptRefineResponse> {
  if (!params.payload.useSharedFallback && shouldPreferDirectClientAi()) {
    return refinePromptDirectClientAi({
      payload: params.payload,
      requestedProvider: params.requestedProvider,
      onProgress: params.onProgress,
    });
  }

  let streamResult: { responseOk: boolean; responseStatus: number; finalData: any };
  try {
    streamResult = await streamServerAiNdjson({
      endpoint: '/api/ai/refine-prompt',
      payload: params.payload,
      idToken: params.idToken,
      requestedProvider: params.requestedProvider,
      fallbackModelLabel: params.fallbackModelLabel,
      inactivityTimeoutMs: CLOUD_STALL_TIMEOUT_MS,
      totalTimeoutMs: 90000,
      offlineMessage: 'You appear to be offline. Reconnect to refine prompts with cloud AI.',
      timeoutMessage: 'Prompt refinement timed out after 90s.',
      onProgress: params.onProgress,
    });
  } catch (serverErr: unknown) {
    if (
      !params.payload.useSharedFallback &&
      isRecoverableBackendError(serverErr) &&
      buildDirectCandidatesForRequest(params.requestedProvider, params.payload).length > 0
    ) {
      return refinePromptDirectClientAi({
        payload: params.payload,
        requestedProvider: params.requestedProvider,
        onProgress: params.onProgress,
      });
    }
    throw serverErr;
  }

  const { responseOk, responseStatus, finalData } = streamResult;
  const attempts = normalizeAttemptsList(finalData?.attempts) ?? [];
  const failed = !responseOk || finalData?.type === 'error' || finalData?.ok === false;
  if (failed) {
    if (
      !params.payload.useSharedFallback &&
      (responseStatus === 404 || responseStatus === 502 || responseStatus === 503 || responseStatus === 504) &&
      buildDirectCandidatesForRequest(params.requestedProvider, params.payload).length > 0
    ) {
      return refinePromptDirectClientAi({
        payload: params.payload,
        requestedProvider: params.requestedProvider,
        onProgress: params.onProgress,
      });
    }

    const errStatus = Number(finalData?.statusCode || responseStatus || 502);
    throw new AiRequestError(
      finalData?.error || `Prompt refinement failed (${errStatus}).`,
      {
        code: typeof finalData?.code === 'string' ? finalData.code : undefined,
        statusCode: errStatus,
        attempts,
        provider: params.requestedProvider,
      }
    );
  }

  const refinedPrompt =
    typeof finalData?.refinedPrompt === 'string' ? finalData.refinedPrompt.trim() : '';
  if (!refinedPrompt) {
    throw new AiRequestError('Prompt refinement returned an empty response.', {
      code: 'EMPTY_REFINEMENT',
      statusCode: 502,
      attempts,
      provider: params.requestedProvider,
    });
  }

  const resolvedProvider = normalizeProvider(finalData?.provider, params.requestedProvider);

  return {
    refinedPrompt,
    originalPrompt:
      typeof finalData?.originalPrompt === 'string'
        ? finalData.originalPrompt
        : String(params.payload.prompt || ''),
    model: String(finalData?.model || params.fallbackModelLabel),
    provider: resolvedProvider,
    fallbackUsed: Boolean(finalData?.fallbackUsed),
    recoveredNonStreaming: Boolean(finalData?.recoveredNonStreaming),
    attempts,
  };
}
