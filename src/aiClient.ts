import {
  AI_PROVIDER_LABELS,
  AI_PROVIDER_SHORT_LABELS,
  CLOUD_STALL_TIMEOUT_MS,
  type AiProvider,
  type ProviderAttemptRecord,
} from './aiProviders';
import {
  type GeneratedProjectFiles,
  parseAiGeneratedResponse,
  validateProjectFilesBeforeApply,
} from './aiResponseParser';
import { type ServerUsageSnapshot } from './storageAndKeys';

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
    const response = await fetch(params.endpoint, {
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
          statusCode: 504,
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
  const { responseOk, responseStatus, finalData } = await streamServerAiNdjson({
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

  const attempts = normalizeAttemptsList(finalData?.attempts);
  const failed = !responseOk || finalData?.type === 'error' || finalData?.ok === false;

  if (failed) {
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
  const { responseOk, responseStatus, finalData } = await streamServerAiNdjson({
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

  const attempts = normalizeAttemptsList(finalData?.attempts) ?? [];
  const failed = !responseOk || finalData?.type === 'error' || finalData?.ok === false;
  if (failed) {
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
