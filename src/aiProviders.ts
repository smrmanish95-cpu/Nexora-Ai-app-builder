import type { PlatformTarget } from './templates';
import {
  parseAiGeneratedResponse,
  validateProjectFilesBeforeApply,
  type GeneratedProjectFiles,
} from './aiResponseParser';

export { parseAiGeneratedResponse, type GeneratedProjectFiles };

export type AiProvider =
  | 'gemini'
  | 'groq'
  | 'cerebras'
  | 'deepseek'
  | 'openrouter'
  | 'puter'
  | 'pollinations';

export type KeyBasedAiProvider = 'gemini' | 'groq' | 'cerebras' | 'deepseek' | 'openrouter';
export type ZeroKeyAiProvider = 'puter' | 'pollinations';
export type GeneratorPreset =
  | 'standard'
  | 'app-builder'
  | 'offline-pwa'
  | 'capacitor-android'
  | 'spatial-3d-8d';

export type ProviderAttemptOutcome =
  | 'succeeded'
  | 'skipped'
  | 'quota'
  | 'timeout'
  | 'error';

export interface ProviderAttemptRecord {
  provider: AiProvider;
  model: string;
  ok: boolean;
  outcome: ProviderAttemptOutcome;
  statusCode?: number;
  reason?: string;
  recoveredNonStreaming?: boolean;
  durationMs?: number;
}

export function isUsableApiKeyString(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 8) return false;
  if (/\s/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('your_') ||
    lower.startsWith('your-') ||
    lower.includes('placeholder') ||
    lower.includes('replace_me') ||
    lower.includes('insert_key') ||
    /^x{6,}$/i.test(trimmed) ||
    /^sk-x{4,}$/i.test(trimmed)
  ) {
    return false;
  }
  return true;
}

export function classifyProviderError(
  errOrMessage: unknown,
  explicitStatusCode?: number
): {
  outcome: 'quota' | 'timeout' | 'error';
  statusCode: number;
  shortLabel: string;
  message: string;
} {
  const rawMessage =
    errOrMessage instanceof Error
      ? errOrMessage.message
      : typeof errOrMessage === 'string'
        ? errOrMessage
        : 'Provider request failed.';
  const message = rawMessage.trim() || 'Provider request failed.';
  const lower = message.toLowerCase();
  const isAbortErr = errOrMessage instanceof Error && errOrMessage.name === 'AbortError';

  const embeddedStatus =
    explicitStatusCode ??
    (typeof (errOrMessage as { statusCode?: unknown; status?: unknown } | null)?.statusCode ===
    'number'
      ? Number((errOrMessage as { statusCode: number }).statusCode)
      : typeof (errOrMessage as { status?: unknown } | null)?.status === 'number'
        ? Number((errOrMessage as { status: number }).status)
        : undefined);

  const isQuotaError =
    embeddedStatus === 429 ||
    embeddedStatus === 402 ||
    /\b429\b|\b402\b|rate[_\s-]*limit|too many requests|resource_exhausted|insufficient[_\s-]*(credits|quota|funds|balance)|exceeded your current quota|quota exceeded|billing|payment required|credit balance|credits exhausted/i.test(
      lower
    );

  if (isQuotaError) {
    return {
      outcome: 'quota',
      statusCode: embeddedStatus === 402 ? 402 : 429,
      shortLabel: 'Quota / Rate Limit (429)',
      message,
    };
  }

  const isTimeoutError =
    embeddedStatus === 504 ||
    embeddedStatus === 408 ||
    isAbortErr ||
    /timed?\s*out|timeout|stalled|no chunks|inactivity|etimedout|socket hang up|aborted/i.test(
      lower
    );

  if (isTimeoutError) {
    return {
      outcome: 'timeout',
      statusCode: embeddedStatus === 408 ? 408 : 504,
      shortLabel: 'Timed Out / Stalled',
      message,
    };
  }

  return {
    outcome: 'error',
    statusCode:
      typeof embeddedStatus === 'number' && embeddedStatus >= 400 && embeddedStatus < 600
        ? embeddedStatus
        : 502,
    shortLabel: 'Failed',
    message,
  };
}

export const SPATIAL_3D_8D_SYSTEM_PROMPT = [
  'You are an expert Three.js, WebGL, Web Audio API, and HTML5 MediaRecorder software architect.',
  'Generate a complete, self-contained pure-code 3D-to-8D simulated visual & spatial-audio scene builder web application without external video APIs or server build pipelines.',
  '',
  'Mandatory Functional Rules:',
  '1. Keep "index.html", "style.css", "script.js", and "manifest.json" intact as clean, self-contained files.',
  '2. Render an interactive HTML5 canvas powered by Three.js / WebGL (importmap to https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js + <script type="module" src="script.js"> and a safe Canvas2D fallback if offline).',
  '3. Include selectable dimension modes: 3D, 4D, 5D, 6D, 7D, and 8D. Each mode must adjust 3D geometry/wireframes/instanced particles, camera orbit kinematics, lighting/color parameters, and optional Web Audio API stereo/HRTF spatial panning (especially in 360-degree L/R spatial panning in 8D mode) purely in code.',
  '4. Include a capture resolution selector: Ultra HD (3840x2160 / 4K), Full HD (1920x1080), and HD (1280x720), plus Record Video and Stop & Download buttons using canvas.captureStream() and MediaRecorder (combining active Web Audio MediaStreamAudioDestinationNode tracks when audio is enabled).',
  '5. Inspect WebGL MAX_RENDERBUFFER_SIZE / MAX_VIEWPORT_DIMS and scale canvas/renderer safely within hardware/browser limits with a clear notice if falling back from 4K to a supported resolution or codec, then trigger an immediate file download on Stop.',
  '6. HTTPS & RELATIVE PATHS: Always use https:// for all external CDN/font/asset URLs (never http://). Use ./ relative paths (./style.css, ./script.js, ./manifest.json, start_url "./index.html", scope "./") so deployment works cleanly on any HTTPS host or subpath.',
].join('\n');

export const CAPACITOR_ANDROID_GENERATOR_SYSTEM_PROMPT = [
  'You are an expert mobile web-app code generator for Capacitor-based Android apps.',
  'When given a user app idea, generate a complete, working, self-contained web app using clean HTML5, CSS3, and vanilla JavaScript.',
  '',
  'Rules:',
  '1. Make the UI mobile-first, responsive, touch-friendly, and fast on Android WebView.',
  '2. Include proper viewport settings (<meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">).',
  '3. Use localStorage for saving user data unless the user asks otherwise.',
  '4. Avoid external paid APIs or broken CDN links unless clearly requested. ALWAYS use https:// URLs for all external CDNs, fonts, icons, media, and API endpoints (never http://). Keep all asset, routing, manifest.json ("start_url": "./index.html", "scope": "./"), and service-worker paths relative (./).',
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

export const ALL_AI_PROVIDERS: AiProvider[] = [
  'gemini',
  'groq',
  'cerebras',
  'deepseek',
  'openrouter',
  'puter',
  'pollinations',
];

export const KEY_BASED_AI_PROVIDERS: KeyBasedAiProvider[] = [
  'gemini',
  'groq',
  'cerebras',
  'deepseek',
  'openrouter',
];

export const ZERO_KEY_AI_PROVIDERS: ZeroKeyAiProvider[] = ['puter', 'pollinations'];

export const AI_PROVIDER_LABELS: Record<AiProvider, string> = {
  gemini: 'Google Gemini (Free Tier)',
  groq: 'Groq Cloud (Free Tier)',
  cerebras: 'Cerebras Inference (Free Tier)',
  deepseek: 'DeepSeek API (Direct)',
  openrouter: 'OpenRouter (:free Models)',
  puter: 'Puter.js (Zero-Key Online)',
  pollinations: 'Pollinations AI (Zero-Key Online)',
};

export const AI_PROVIDER_SHORT_LABELS: Record<AiProvider, string> = {
  gemini: 'Gemini',
  groq: 'Groq',
  cerebras: 'Cerebras',
  deepseek: 'DeepSeek',
  openrouter: 'OpenRouter',
  puter: 'Puter.js',
  pollinations: 'Pollinations',
};

export const GEMINI_PRESET_MODELS: { id: string; label: string }[] = [
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash (Default)' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Free Tier)' },
  { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (Fast Free Tier)' },
  { id: 'gemini-4-hydrogen', label: 'gemini-4-hydrogen' },
  { id: 'gemini-3.1-flash-lite', label: 'gemini-3.1-flash-lite' },
];

export const GROQ_PRESET_MODELS: { id: string; label: string }[] = [
  { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile (Free Tier)' },
  { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant (Fast Free)' },
  { id: 'qwen/qwen3-32b', label: 'Qwen 3 32B (Free Tier)' },
  { id: 'meta-llama/llama-4-scout-17b-16e-instruct', label: 'Llama 4 Scout 17B' },
];

export const CEREBRAS_PRESET_MODELS: { id: string; label: string }[] = [
  { id: 'llama3.3-70b', label: 'Llama 3.3 70B (Free Tier)' },
  { id: 'llama3.1-8b', label: 'Llama 3.1 8B (Ultra Fast)' },
  { id: 'qwen-3-32b', label: 'Qwen 3 32B (Free Tier)' },
];

export const DEEPSEEK_PRESET_MODELS: { id: string; label: string }[] = [
  { id: 'deepseek-chat', label: 'DeepSeek V3 Chat (Default)' },
  { id: 'deepseek-reasoner', label: 'DeepSeek R1 Reasoner' },
];

export const OPENROUTER_PRESET_MODELS: { id: string; label: string }[] = [
  { id: 'deepseek/deepseek-chat-v3-0324:free', label: 'DeepSeek V3 (:free)' },
  { id: 'deepseek/deepseek-r1-0528:free', label: 'DeepSeek R1 (:free)' },
  { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B (:free)' },
  { id: 'qwen/qwen3-coder:free', label: 'Qwen 3 Coder (:free)' },
  { id: 'qwen/qwen-2.5-coder-32b-instruct:free', label: 'Qwen 2.5 Coder (:free)' },
];

export const POLLINATIONS_PRESET_MODELS: { id: string; label: string }[] = [
  { id: 'openai', label: 'Pollinations Default (Zero-Key)' },
  { id: 'mistral', label: 'Mistral (Zero-Key)' },
  { id: 'llama', label: 'Llama (Zero-Key)' },
];

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
export const DEFAULT_CEREBRAS_MODEL = 'llama3.3-70b';
export const DEFAULT_DEEPSEEK_MODEL = 'deepseek-chat';
export const DEFAULT_OPENROUTER_MODEL = 'deepseek/deepseek-chat-v3-0324:free';
export const DEFAULT_PUTER_MODEL = 'gpt-4o-mini';
export const DEFAULT_POLLINATIONS_MODEL = 'openai';

export const PUTER_SDK_SCRIPT_URL = 'https://js.puter.com/v2/';
export const POLLINATIONS_TEXT_ENDPOINT = 'https://text.pollinations.ai/';
export const CLOUD_STALL_TIMEOUT_MS = 45_000;

export function getPlatformGuidance(platform: PlatformTarget): string {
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

export type BackendDatabaseOption = 'none' | 'firebase' | 'supabase' | 'both';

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
    'Include a clean User Login / Sign Up / Sign Out bar or modal AND full Database CRUD controls (create, list, update, delete records) wired to window.nexoraBackend (with graceful error feedback if keys are not configured yet), and NEVER hardcode API keys or credentials in your output.',
  ].join(' ');
}

export function buildStrictSystemPrompt(
  platform: PlatformTarget,
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none'
): string {
  const modeRule =
    mode === 'refine'
      ? 'You are modifying an EXISTING single-file HTML5 application. Preserve all working structure, styles, and features that were not asked to change, and cleanly integrate the requested modifications into the complete updated HTML document.'
      : 'You are building a brand-new, complete, working, multi-feature single-file HTML5 web application from scratch.';

  return [
    'You are NEXORA AI Software Builder, an expert senior frontend software architect.',
    modeRule,
    getPlatformGuidance(platform),
    getBackendDatabaseGuidance(backendDatabase),
    'STRICT OUTPUT REQUIREMENTS:',
    '1. For standard Web, Mobile UI, Desktop UI, and Data Entry apps, output raw, valid, self-contained HTML5 source code starting with <!DOCTYPE html> and ending with </html> (with CSS in <style> and JS in <script>).',
    '2. If the user explicitly requests additional or standalone programming/markup files (Python .py, TypeScript/TSX .ts/.tsx, Java .java, C/C++ .c/.cpp, PHP .php, SQL .sql, YAML .yml/.yaml, or Markdown .md), output clearly labeled fenced code blocks with the filename in a comment above or on line 1 (e.g. ```python\\n# main.py ... ```) alongside any companion HTML preview if applicable.',
    '3. PYTHON BACKEND & FULL-STACK RULES: Whenever the user asks for a Python API/backend (FastAPI or Flask) or Python full-stack app:',
    '   - Generate `app.py` (FastAPI with CORSMiddleware allow_origins=["*"], or Flask with flask_cors CORS enabled), `requirements.txt`, and `README.md` containing exact install/start commands (`pip install -r requirements.txt` and `uvicorn app:app --host 0.0.0.0 --port 8000` or `python app.py`).',
    '   - Generate a working frontend (`index.html` / `script.js`) that calls `window.NEXORA_PYTHON_API.request("/api/...", { method, body })` (which connects cleanly to a configured live Python server URL and automatically falls back to an in-browser simulated API when no live Python server is connected so Live Preview never breaks).',
    '4. Do NOT wrap plain single-file HTML5 responses in markdown code fences or add commentary before <!DOCTYPE html> or after </html>.',
    '5. SMART MEDIA & ICON HELPER (ZERO BROKEN IMAGES):',
    '   - UI Icons: Load Lucide Icons CDN in <head> (<script src="https://unpkg.com/lucide@latest"></script>), render crisp UI icons via <i data-lucide="icon-name"></i>, and call if (window.lucide) lucide.createIcons(); in your script (including after dynamic DOM renders).',
    '   - Vector Illustrations & Logos: Use clean inline <svg> illustrations, brand marks, and CSS gradients.',
    '   - Photos & Media: Whenever photographic images fit the design, ONLY use valid HTTPS URLs from Unsplash (https://images.unsplash.com/photo-...) or seeded Picsum placeholders (https://picsum.photos/seed/<topic>/<width>/<height>), and ALWAYS add an onerror fallback on every <img> tag (e.g., loading="lazy" onerror="this.onerror=null;this.style.display=\'none\';") inside a styled gradient container so apps never show broken image icons.',
    '6. Every button, tab, filter, form, and interactive control MUST be 100% wired with working vanilla JavaScript event listeners and real DOM state updates (no dead buttons, no TODOs, no placeholders).',
    '7. ENVIRONMENT-AWARE HTTPS + LOCALHOST & RELATIVE PATHS: Always use https:// URLs for every external CDN, font, icon, media asset, and production API endpoint (NEVER generate bare http://localhost:... calls that run on live HTTPS hosts). When connecting to an optional backend API, detect localhost/127.0.0.1 vs live HTTPS dynamically (or use window.NEXORA_PYTHON_API / window.NEXORA_ENV), wrap fetches in short AbortController timeouts, show a non-blocking status notice if unreachable, and fall back smoothly to localStorage/mock data. Keep all routing, asset paths (./style.css, ./script.js, ./manifest.json, ./assets/...), manifest.json ("start_url": "./index.html", "scope": "./"), and service worker registration (navigator.serviceWorker.register("./sw.js", { scope: "./" })) strictly relative (./).',
    '8. Make the application genuinely multi-feature, visually cohesive, accessible (high contrast, clean typography), and free of runtime console errors.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildCapacitorAndroidSystemPrompt(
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

export function buildAppBuilderSystemPrompt(
  platform: PlatformTarget,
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
    '3. Mobile-first, responsive layout with <meta name="viewport" content="width=device-width, initial-scale=1.0">, touch-friendly 44px+ controls, and zero broken external CDN links. Always use https:// for all external CDNs, fonts, icons, media, and production API URLs (never bare http://localhost calls on live HTTPS hosts — guard backend requests with hostname checks or window.NEXORA_PYTHON_API + AbortController timeouts + mock fallback). Keep all routing, asset paths (./style.css, ./script.js, ./manifest.json), and service-worker paths strictly relative (./).',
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

export function buildSpatial3d8dSystemPrompt(
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none',
  structuredJson = true
): string {
  const formatInstruction = structuredJson
    ? 'Return ONLY a valid JSON object containing "index.html", "style.css", "script.js", and "manifest.json" (no markdown fences).'
    : 'Output raw, valid HTML5 starting with <!DOCTYPE html> and ending with </html> (or clearly separated HTML/CSS/JS blocks).';
  const modeNote =
    mode === 'refine'
      ? 'You are refining an EXISTING 3D-to-8D Three.js spatial studio web app. Preserve working 3D–8D modes, Web Audio 8D panning, and 4K MediaRecorder capture unless specifically asked to change them.'
      : 'Build a brand-new interactive 3D-to-8D Three.js spatial scene builder with collapsible bottom HUD dock and unobstructed center canvas.';
  const backendNote = getBackendDatabaseGuidance(backendDatabase);
  return [SPATIAL_3D_8D_SYSTEM_PROMPT, modeNote, formatInstruction, backendNote]
    .filter(Boolean)
    .join('\n\n');
}

export function buildOfflinePwaSystemPrompt(
  platform: PlatformTarget,
  mode: 'create' | 'refine',
  backendDatabase: BackendDatabaseOption = 'none'
): string {
  const modeRule =
    mode === 'refine'
      ? 'You are refining an EXISTING Offline-Ready Progressive Web App. Preserve existing offline caching, local persistence, online/offline status indicator, and working features unless asked to change them.'
      : 'You are building a brand-new, complete, Offline-Ready Progressive Web App from scratch.';

  return [
    'You are NEXORA Offline App Architect, an expert Progressive Web App (PWA) & Offline-First engineer.',
    modeRule,
    getPlatformGuidance(platform),
    getBackendDatabaseGuidance(backendDatabase),
    'OFFLINE-READY PWA ARCHITECTURE RULES:',
    '1. Generate a valid PWA "manifest.json" with "id": "./", "name", "short_name" (<= 12 chars), "start_url": "./index.html", "scope": "./", "display": "standalone", and PNG icons using relative "./" paths.',
    '2. Generate a clean "service-worker.js" that precaches "./", "./index.html", "./style.css", "./script.js", "./manifest.json", and local assets using relative "./" paths with cache-first + network-fallback fetch handling.',
    '3. Register "./service-worker.js" safely inside script.js ONLY when location.protocol === "https:" or hostname is localhost/127.0.0.1 (never error in sandboxed preview frames).',
    '4. Persist all user/app data locally using IndexedDB (with automatic localStorage fallback) so every core workflow creates, edits, searches, and deletes records smoothly with zero internet connection.',
    '5. Include clear online/offline status handling (navigator.onLine + online/offline listeners + visible status indicator) so offline mode keeps local features working and cloud/API actions display a clear non-breaking offline notice.',
    '6. Include an in-app PWA Install button wired to beforeinstallprompt (and iOS Add to Home Screen guidance) when not running in standalone mode, plus strictly https:// external links and ./ relative asset paths.',
    '7. Output ONLY valid JSON (no markdown fences) in this exact structure:',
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

export function buildPromptRefinementSystemInstruction(
  platform: PlatformTarget,
  preset: GeneratorPreset = 'standard',
  backendDatabase: BackendDatabaseOption = 'none'
): string {
  const presetDesc =
    preset === 'app-builder'
      ? 'Multi-screen Web & Capacitor mobile-ready application with 3-4 interactive views, centralized localStorage state, forms/cards, manifest.json, and capacitor.config.json.'
      : preset === 'offline-pwa'
        ? 'Offline-Ready Progressive Web App (PWA) with valid manifest.json, service-worker.js caching core assets using ./ relative paths, IndexedDB + localStorage persistence, online/offline indicator, and install prompt.'
        : preset === 'capacitor-android'
          ? 'Mobile-first Capacitor Android WebView application (touch-friendly, responsive, offline-safe localStorage, manifest.json).'
          : preset === 'spatial-3d-8d'
            ? 'Pure-code 3D-to-8D Three.js WebGL + Web Audio spatial scene studio with 4K MediaRecorder video capture.'
            : `${platform} interactive application.`;

  const backendNote =
    backendDatabase !== 'none'
      ? `Include authentication and CRUD workflows backed by ${backendDatabase.toUpperCase()}.`
      : '';

  return [
    'You are NEXORA Prompt Architect. Rewrite and expand the user app idea into a clear, actionable, production-ready build specification for an AI code generator.',
    `Target format: ${presetDesc}`,
    backendNote,
    'Rules:',
    '1. Preserve every core feature and constraint from the user input without changing the user intent.',
    '2. Add concrete UI layout details, interactive controls, key user flows, data persistence, and edge-case/accessibility polish.',
    '3. Output ONLY the refined prompt as clean plain text (no markdown fences, no "Refined Prompt:" header, no conversational preamble). Keep it focused under 220 words.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function cleanRefinedPromptOutput(raw: string): string {
  let text = (typeof raw === 'string' ? raw : '').trim();
  if (!text) return '';
  const fenced = text.match(/```(?:text|markdown|md|prompt)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    text = fenced[1].trim();
  }
  text = text
    .replace(/^(?:refined\s+prompt|improved\s+prompt|enhanced\s+prompt)\s*:\s*/i, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim();
  return text;
}

export function stripMarkdownHtml(raw: string): string {
  let text = raw.trim();
  const fenced = text.match(/```(?:html|htm)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    text = fenced[1].trim();
  } else {
    text = text
      .replace(/^```(?:html|htm)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }
  const doctypeIdx = text.search(/<!doctype\s+html/i);
  const htmlIdx = text.search(/<html[\s>]/i);
  const startIdx = doctypeIdx !== -1 ? doctypeIdx : htmlIdx;
  if (startIdx > 0) {
    text = text.slice(startIdx);
  }
  const endMatch = text.match(/<\/html>/i);
  if (endMatch && endMatch.index !== undefined) {
    text = text.slice(0, endMatch.index + endMatch[0].length);
  }
  return text.trim();
}

export function extractTextFromPollinationsPayload(rawBody: string): string {
  const trimmed = rawBody.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        choices?: Array<{ message?: { content?: unknown }; text?: unknown }>;
        content?: unknown;
        text?: unknown;
        error?: unknown;
      };
      if (parsed?.error) {
        const msg =
          typeof parsed.error === 'string'
            ? parsed.error
            : (parsed.error as { message?: string })?.message || 'Pollinations error';
        throw new Error(msg);
      }
      const choiceContent = parsed?.choices?.[0]?.message?.content ?? parsed?.choices?.[0]?.text;
      if (typeof choiceContent === 'string' && choiceContent.trim()) {
        return choiceContent;
      }
      if (typeof parsed?.content === 'string' && parsed.content.trim()) {
        return parsed.content;
      }
      if (typeof parsed?.text === 'string' && parsed.text.trim()) {
        return parsed.text;
      }
    } catch (err) {
      if (err instanceof Error && err.message && trimmed.includes('"error"')) {
        throw err;
      }
    }
  }
  return trimmed;
}

// ============================================================================
// Built-In Zero-Key Online AI #1: Puter.js (https://js.puter.com/v2/)
// ============================================================================

interface PuterAiSdk {
  ai?: {
    chat: (
      promptOrMessages: string | Array<{ role: string; content: string }>,
      options?: { model?: string; stream?: boolean; temperature?: number }
    ) => Promise<unknown>;
  };
}

let puterLoadPromise: Promise<PuterAiSdk> | null = null;

export function extractPuterResponseText(response: unknown): string {
  if (typeof response === 'string') return response;
  if (!response || typeof response !== 'object') return '';
  const res = response as Record<string, unknown>;
  if (res.success === false) {
    const errObj = res.error as { message?: unknown } | string | undefined;
    const msg =
      typeof errObj === 'string'
        ? errObj
        : typeof errObj?.message === 'string'
          ? errObj.message
          : 'Puter.js AI request returned an error.';
    throw new Error(msg);
  }
  const msgContent = (res.message as { content?: unknown } | undefined)?.content;
  if (typeof msgContent === 'string') return msgContent;
  if (Array.isArray(msgContent)) {
    const joined = msgContent
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          const p = part as { text?: unknown; content?: unknown };
          if (typeof p.text === 'string') return p.text;
          if (typeof p.content === 'string') return p.content;
        }
        return '';
      })
      .join('');
    if (joined.trim()) return joined;
  }
  if (typeof res.text === 'string') return res.text;
  if (typeof res.content === 'string') return res.content;
  const choice = Array.isArray(res.choices) ? (res.choices[0] as Record<string, unknown>) : null;
  const choiceMsg = (choice?.message as { content?: unknown } | undefined)?.content;
  if (typeof choiceMsg === 'string') return choiceMsg;
  return String(res.toString ? res.toString() : '').replace(/^\[object Object\]$/, '');
}

export function loadPuterScript(timeoutMs = 12_000): Promise<PuterAiSdk> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Puter.js requires a browser environment.'));
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return Promise.reject(new Error('Offline: cannot load Puter.js online SDK.'));
  }
  const win = window as unknown as { puter?: PuterAiSdk };
  if (win.puter?.ai?.chat) {
    return Promise.resolve(win.puter);
  }
  if (puterLoadPromise) {
    return puterLoadPromise;
  }

  puterLoadPromise = new Promise<PuterAiSdk>((resolve, reject) => {
    let settled = false;
    const finishOk = (sdk: PuterAiSdk) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(sdk);
    };
    const finishErr = (msg: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      puterLoadPromise = null;
      reject(new Error(msg));
    };

    const timer = window.setTimeout(() => {
      finishErr(`Timed out loading Puter.js SDK after ${Math.round(timeoutMs / 1000)}s.`);
    }, timeoutMs);

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PUTER_SDK_SCRIPT_URL}"], script[data-nexora-puter="true"]`
    );
    const script = existing || document.createElement('script');

    const handleReady = () => {
      if (win.puter?.ai?.chat) {
        finishOk(win.puter);
        return;
      }
      // Give script a short tick to attach window.puter
      window.setTimeout(() => {
        if (win.puter?.ai?.chat) {
          finishOk(win.puter);
        } else {
          finishErr('Puter.js loaded without an active puter.ai.chat runtime.');
        }
      }, 150);
    };

    script.addEventListener('load', handleReady, { once: true });
    script.addEventListener(
      'error',
      () => finishErr('Failed to load Puter.js online script (network or CSP blocked).'),
      { once: true }
    );

    if (!existing) {
      script.src = PUTER_SDK_SCRIPT_URL;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.dataset.nexoraPuter = 'true';
      document.head.appendChild(script);
    } else if ((script as HTMLScriptElement & { readyState?: string }).readyState === 'complete') {
      handleReady();
    }
  });

  return puterLoadPromise;
}

export async function checkPuterOnlineHealth(): Promise<{
  status: 'valid' | 'error';
  valid: boolean;
  latencyMs: number;
  message: string;
}> {
  const started = Date.now();
  try {
    await loadPuterScript(8000);
    return {
      status: 'valid',
      valid: true,
      latencyMs: Date.now() - started,
      message: 'Puter.js online & ready (Zero-Key)',
    };
  } catch (err: unknown) {
    return {
      status: 'error',
      valid: false,
      latencyMs: Date.now() - started,
      message: err instanceof Error ? err.message : 'Puter.js unavailable',
    };
  }
}

export async function executePuterChatCompletion(params: {
  systemInstruction: string;
  userPrompt: string;
  model?: string;
  timeoutMs?: number;
  onProgress?: (info: {
    stage: 'connecting' | 'streaming' | 'validating' | 'retrying';
    charsReceived: number;
    model: string;
    elapsedMs: number;
    note?: string;
  }) => void;
}): Promise<{
  rawText: string;
  model: string;
}> {
  const startedAt = Date.now();
  const resolvedModel = params.model?.trim() || DEFAULT_PUTER_MODEL;
  const timeoutMs = params.timeoutMs ?? CLOUD_STALL_TIMEOUT_MS;

  params.onProgress?.({
    stage: 'connecting',
    charsReceived: 0,
    model: resolvedModel,
    elapsedMs: 0,
    note: 'Loading Puter.js zero-key cloud AI...',
  });

  const puterSdk = await loadPuterScript(12_000);
  if (!puterSdk.ai?.chat) {
    throw new Error('Puter.js SDK does not expose puter.ai.chat.');
  }

  let timeoutHandle: number | undefined;
  try {
    const messages = [
      { role: 'system', content: params.systemInstruction },
      { role: 'user', content: params.userPrompt },
    ];
    const response = await Promise.race([
      puterSdk.ai.chat(messages, { model: resolvedModel, stream: false }),
      new Promise<never>((_, reject) => {
        timeoutHandle = window.setTimeout(() => {
          reject(
            new Error(
              `Puter.js AI timed out or stalled after ${Math.round(timeoutMs / 1000)}s.`
            )
          );
        }, timeoutMs);
      }),
    ]);

    const rawText = extractPuterResponseText(response);
    if (!rawText.trim()) {
      throw new Error('Puter.js returned an empty AI response.');
    }
    return { rawText, model: resolvedModel };
  } finally {
    if (timeoutHandle !== undefined) {
      window.clearTimeout(timeoutHandle);
    }
  }
}

export function buildGenerationPrompts(params: {
  instruction: string;
  mode: 'create' | 'refine';
  platform: PlatformTarget;
  generatorPreset?: GeneratorPreset;
  capacitorPackageId?: string;
  backendDatabase?: BackendDatabaseOption;
  currentCode?: string;
  existingIndexHtml?: string;
}) {
  const isAppBuilderPreset = params.generatorPreset === 'app-builder';
  const isOfflinePwaPreset = params.generatorPreset === 'offline-pwa';
  const isCapacitorPreset = params.generatorPreset === 'capacitor-android';
  const isSpatialPreset = params.generatorPreset === 'spatial-3d-8d';

  const systemInstruction = isAppBuilderPreset
    ? buildAppBuilderSystemPrompt(
        params.platform,
        params.mode,
        params.backendDatabase ?? 'none',
        params.capacitorPackageId
      )
    : isOfflinePwaPreset
      ? buildOfflinePwaSystemPrompt(
          params.platform,
          params.mode,
          params.backendDatabase ?? 'none'
        )
      : isCapacitorPreset
        ? buildCapacitorAndroidSystemPrompt(
            params.mode,
            params.backendDatabase ?? 'none',
            params.capacitorPackageId
          )
        : isSpatialPreset
          ? buildSpatial3d8dSystemPrompt(params.mode, params.backendDatabase ?? 'none', false)
          : buildStrictSystemPrompt(
              params.platform,
              params.mode,
              params.backendDatabase ?? 'none'
            );

  const userPrompt = isAppBuilderPreset
    ? params.mode === 'refine'
      ? `Refine the following multi-screen Web & Mobile-ready App Builder app and return ONLY valid JSON with appName, packageId, and files ("index.html", "style.css", "script.js", "manifest.json", "capacitor.config.json").\n\nRequested changes:\n${params.instruction.trim()}\n\nCurrent HTML source:\n${params.currentCode ?? params.existingIndexHtml ?? ''}`
      : `Build a complete interactive multi-screen Web & Mobile-ready app (with navigation tabs, localStorage state, forms/cards, manifest.json, and capacitor.config.json) for:\n${params.instruction.trim()}`
    : isOfflinePwaPreset
      ? params.mode === 'refine'
        ? `Refine the following Offline-Ready PWA app and return ONLY valid JSON with appName and files ("index.html", "style.css", "script.js", "manifest.json", "service-worker.js") keeping IndexedDB/localStorage persistence and online/offline handling intact.\n\nRequested changes:\n${params.instruction.trim()}\n\nCurrent HTML source:\n${params.currentCode ?? params.existingIndexHtml ?? ''}`
        : `Build a complete Offline-Ready PWA app with manifest.json, service-worker.js, IndexedDB + localStorage persistence, online/offline indicator, and install prompt for:\n${params.instruction.trim()}`
      : isCapacitorPreset
        ? params.mode === 'refine'
          ? `Modify the following existing Capacitor Android mobile web app and return ONLY valid JSON with appName, packageId, and files ("index.html", "style.css", "script.js", "manifest.json").\n\nRequested changes:\n${params.instruction.trim()}\n\nCurrent HTML source:\n${params.currentCode ?? params.existingIndexHtml ?? ''}`
          : `App idea:\n${params.instruction.trim()}`
        : isSpatialPreset
          ? params.mode === 'refine'
            ? `Refine the following 3D-to-8D spatial Three.js scene builder while preserving 3D–8D modes, Web Audio spatial panning, and 4K MediaRecorder video download.\n\nRequested changes:\n${params.instruction.trim()}\n\nCurrent HTML source:\n${params.currentCode ?? params.existingIndexHtml ?? ''}`
            : `Create a 3D-to-8D Three.js spatial visual & audio scene builder with 4K video recording and direct download for:\n${params.instruction.trim()}`
          : params.mode === 'refine'
            ? `Modify the following existing ${params.platform} single-file HTML5 application.\n\nRequested changes:\n${params.instruction.trim()}\n\nCurrent HTML source:\n${params.currentCode ?? ''}`
            : `Build a complete, working, multi-feature ${params.platform} single-file HTML5 application for:\n${params.instruction.trim()}`;

  return { systemInstruction, userPrompt, isCapacitorPreset };
}

export async function generateWithPuterJs(params: {
  instruction: string;
  mode: 'create' | 'refine';
  platform: PlatformTarget;
  generatorPreset?: GeneratorPreset;
  capacitorPackageId?: string;
  backendDatabase?: BackendDatabaseOption;
  currentCode?: string;
  existingIndexHtml?: string;
  existingCss?: string;
  existingJs?: string;
  existingManifest?: string;
  model?: string;
  timeoutMs?: number;
  onProgress?: (info: {
    stage: 'connecting' | 'streaming' | 'validating' | 'retrying';
    charsReceived: number;
    model: string;
    elapsedMs: number;
    note?: string;
  }) => void;
}): Promise<{
  code: string;
  files: Partial<GeneratedProjectFiles>;
  model: string;
  appName?: string;
  packageId?: string;
}> {
  const { systemInstruction, userPrompt, isCapacitorPreset } = buildGenerationPrompts(params);
  const startedAt = Date.now();
  const completion = await executePuterChatCompletion({
    systemInstruction,
    userPrompt,
    model: params.model,
    timeoutMs: params.timeoutMs ?? CLOUD_STALL_TIMEOUT_MS,
    onProgress: params.onProgress,
  });

  params.onProgress?.({
    stage: 'validating',
    charsReceived: completion.rawText.length,
    model: completion.model,
    elapsedMs: Date.now() - startedAt,
  });

  const parsedOutput = parseAiGeneratedResponse(completion.rawText, {
    existingIndexHtml: params.mode === 'refine' ? params.existingIndexHtml : undefined,
    existingCss: params.mode === 'refine' ? params.existingCss : undefined,
    existingJs: params.mode === 'refine' ? params.existingJs : undefined,
    existingManifest: params.mode === 'refine' ? params.existingManifest : undefined,
    ensureMobileViewport: isCapacitorPreset,
  });
  const check = validateProjectFilesBeforeApply(parsedOutput.files, {
    mode: params.mode,
    rawText: parsedOutput.parseMode === 'raw-html' ? completion.rawText : '',
  });
  if (!parsedOutput.ok || !parsedOutput.files['index.html']?.trim() || !check.valid) {
    throw new Error(
      check.reason ||
        parsedOutput.validationError ||
        'Puter.js AI response did not contain a valid HTML document.'
    );
  }

  return {
    code: parsedOutput.bundledHtml || parsedOutput.files['index.html'] || '',
    files: parsedOutput.files,
    model: completion.model,
    ...(parsedOutput.appName ? { appName: parsedOutput.appName } : {}),
    ...(parsedOutput.packageId ? { packageId: parsedOutput.packageId } : {}),
  };
}

export async function refinePromptWithPuterJs(params: {
  prompt: string;
  platform: PlatformTarget;
  generatorPreset?: GeneratorPreset;
  backendDatabase?: BackendDatabaseOption;
  model?: string;
  timeoutMs?: number;
  onProgress?: (info: {
    stage: 'connecting' | 'streaming' | 'validating' | 'retrying';
    charsReceived: number;
    model: string;
    elapsedMs: number;
    note?: string;
  }) => void;
}): Promise<{
  refinedPrompt: string;
  model: string;
}> {
  const systemInstruction = buildPromptRefinementSystemInstruction(
    params.platform,
    params.generatorPreset ?? 'standard',
    params.backendDatabase ?? 'none'
  );
  const completion = await executePuterChatCompletion({
    systemInstruction,
    userPrompt: `Refine and structure this user app prompt for optimal app generation:\n\n${params.prompt.trim()}`,
    model: params.model,
    timeoutMs: params.timeoutMs ?? 30_000,
    onProgress: params.onProgress,
  });
  const cleaned = cleanRefinedPromptOutput(completion.rawText);
  if (!cleaned || cleaned.length < 12) {
    throw new Error('Puter.js returned an empty or unusable refined prompt.');
  }
  return {
    refinedPrompt: cleaned,
    model: completion.model,
  };
}

// ============================================================================
// Built-In Zero-Key Online AI #2: Pollinations (https://text.pollinations.ai/)
// Direct client fallback when server route is unreachable
// ============================================================================

export async function executePollinationsClientCompletion(params: {
  systemInstruction: string;
  userPrompt: string;
  model?: string;
  timeoutMs?: number;
  onProgress?: (info: {
    stage: 'connecting' | 'streaming' | 'validating' | 'retrying';
    charsReceived: number;
    model: string;
    elapsedMs: number;
    note?: string;
  }) => void;
}): Promise<{
  rawText: string;
  model: string;
}> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Offline: cannot reach Pollinations text endpoint.');
  }
  const resolvedModel = params.model?.trim() || DEFAULT_POLLINATIONS_MODEL;
  const timeoutMs = params.timeoutMs ?? CLOUD_STALL_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  params.onProgress?.({
    stage: 'connecting',
    charsReceived: 0,
    model: resolvedModel,
    elapsedMs: 0,
    note: 'Connecting to Pollinations zero-key AI...',
  });

  try {
    const res = await fetch(POLLINATIONS_TEXT_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: params.userPrompt },
        ],
        model: resolvedModel,
        private: true,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      const err = new Error(
        text.trim() || `Pollinations returned HTTP ${res.status}.`
      ) as Error & { statusCode?: number };
      err.statusCode = res.status;
      throw err;
    }

    const bodyText = await res.text();
    const extracted = extractTextFromPollinationsPayload(bodyText);
    if (!extracted.trim()) {
      throw new Error('Pollinations returned an empty response.');
    }
    return {
      rawText: extracted,
      model: resolvedModel,
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      const timeoutErr = new Error(
        `Pollinations AI timed out after ${Math.round(timeoutMs / 1000)}s.`
      ) as Error & { statusCode?: number };
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timer);
  }
}

export async function generateWithPollinationsClient(params: {
  instruction: string;
  mode: 'create' | 'refine';
  platform: PlatformTarget;
  generatorPreset?: GeneratorPreset;
  capacitorPackageId?: string;
  backendDatabase?: BackendDatabaseOption;
  currentCode?: string;
  existingIndexHtml?: string;
  existingCss?: string;
  existingJs?: string;
  existingManifest?: string;
  model?: string;
  timeoutMs?: number;
  onProgress?: (info: {
    stage: 'connecting' | 'streaming' | 'validating' | 'retrying';
    charsReceived: number;
    model: string;
    elapsedMs: number;
    note?: string;
  }) => void;
}): Promise<{
  code: string;
  files: Partial<GeneratedProjectFiles>;
  model: string;
  appName?: string;
  packageId?: string;
}> {
  const { systemInstruction, userPrompt, isCapacitorPreset } = buildGenerationPrompts(params);
  const startedAt = Date.now();
  const completion = await executePollinationsClientCompletion({
    systemInstruction,
    userPrompt,
    model: params.model,
    timeoutMs: params.timeoutMs ?? CLOUD_STALL_TIMEOUT_MS,
    onProgress: params.onProgress,
  });

  params.onProgress?.({
    stage: 'validating',
    charsReceived: completion.rawText.length,
    model: completion.model,
    elapsedMs: Date.now() - startedAt,
  });

  const parsedOutput = parseAiGeneratedResponse(completion.rawText, {
    existingIndexHtml: params.mode === 'refine' ? params.existingIndexHtml : undefined,
    existingCss: params.mode === 'refine' ? params.existingCss : undefined,
    existingJs: params.mode === 'refine' ? params.existingJs : undefined,
    existingManifest: params.mode === 'refine' ? params.existingManifest : undefined,
    ensureMobileViewport: isCapacitorPreset,
  });
  const check = validateProjectFilesBeforeApply(parsedOutput.files, {
    mode: params.mode,
    rawText: parsedOutput.parseMode === 'raw-html' ? completion.rawText : '',
  });
  if (!parsedOutput.ok || !parsedOutput.files['index.html']?.trim() || !check.valid) {
    throw new Error(
      check.reason ||
        parsedOutput.validationError ||
        'Pollinations AI response did not contain a valid HTML document.'
    );
  }

  return {
    code: parsedOutput.bundledHtml || parsedOutput.files['index.html'] || '',
    files: parsedOutput.files,
    model: completion.model,
    ...(parsedOutput.appName ? { appName: parsedOutput.appName } : {}),
    ...(parsedOutput.packageId ? { packageId: parsedOutput.packageId } : {}),
  };
}

export async function refinePromptWithPollinationsClient(params: {
  prompt: string;
  platform: PlatformTarget;
  generatorPreset?: GeneratorPreset;
  backendDatabase?: BackendDatabaseOption;
  model?: string;
  timeoutMs?: number;
  onProgress?: (info: {
    stage: 'connecting' | 'streaming' | 'validating' | 'retrying';
    charsReceived: number;
    model: string;
    elapsedMs: number;
    note?: string;
  }) => void;
}): Promise<{
  refinedPrompt: string;
  model: string;
}> {
  const systemInstruction = buildPromptRefinementSystemInstruction(
    params.platform,
    params.generatorPreset ?? 'standard',
    params.backendDatabase ?? 'none'
  );
  const completion = await executePollinationsClientCompletion({
    systemInstruction,
    userPrompt: `Refine and structure this user app prompt for optimal app generation:\n\n${params.prompt.trim()}`,
    model: params.model,
    timeoutMs: params.timeoutMs ?? 30_000,
    onProgress: params.onProgress,
  });
  const cleaned = cleanRefinedPromptOutput(completion.rawText);
  if (!cleaned || cleaned.length < 12) {
    throw new Error('Pollinations returned an empty or unusable refined prompt.');
  }
  return {
    refinedPrompt: cleaned,
    model: completion.model,
  };
}
