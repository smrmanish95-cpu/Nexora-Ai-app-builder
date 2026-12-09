// HTTPS-Ready & Subpath-Safe Relative Path Sanitizer for NEXORA Generated Apps & Exports
// Ensures all external CDNs/fonts/icons/media/APIs use strict https:// (zero Mixed Content)
// and all routing, asset paths, manifest.json, and service-worker paths use relative ./ paths.

export interface HttpsReadinessAudit {
  ok: boolean;
  insecureUrls: Array<{ file: string; url: string }>;
  rootAbsolutePaths: Array<{ file: string; path: string }>;
  manifestIssues: string[];
}

const PRESERVED_HTTP_XML_NAMESPACES = [
  'http://www.w3.org/',
  'http://schemas.openxmlformats.org/',
  'http://schemas.microsoft.com/',
  'http://purl.org/',
  'http://xmlns.com/',
  'http://ns.adobe.com/',
  'http://xml.org/',
  'http://www.iec.ch/',
];

const LOCAL_LOOPBACK_HOST_PATTERN =
  /^(?:localhost|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|0\.0\.0\.0|\[::1\]|::1)(?::\d+)?(?:\/|$|\?|#)/i;

function isPreservedHttpUrl(fullUrl: string, allowLocalhost = true): boolean {
  const lower = fullUrl.toLowerCase();
  if (PRESERVED_HTTP_XML_NAMESPACES.some((ns) => lower.startsWith(ns))) {
    return true;
  }
  if (allowLocalhost) {
    const rest = fullUrl.slice('http://'.length);
    if (LOCAL_LOOPBACK_HOST_PATTERN.test(rest)) {
      return true;
    }
  }
  return false;
}

/**
 * Upgrades insecure http:// URLs for external hosts to https:// while preserving XML/SVG namespaces
 * (e.g. http://www.w3.org/2000/svg) and optional loopback URLs (http://localhost:8000).
 * Also upgrades protocol-relative //cdn... links inside attributes, CSS url(), and module/fetch strings.
 */
export function enforceHttpsExternalUrls(
  text: string,
  options?: { allowLocalhost?: boolean }
): string {
  if (!text || typeof text !== 'string') return text;
  const allowLocalhost = options?.allowLocalhost !== false;

  // 1. Upgrade explicit http://<host>... when host starts with alphanumeric or [::1]
  let out = text.replace(
    /http:\/\/([a-zA-Z0-9\[][^\s"'`<>()\\,;]*)/g,
    (fullMatch) => {
      if (isPreservedHttpUrl(fullMatch, allowLocalhost)) {
        return fullMatch;
      }
      return `https://${fullMatch.slice('http://'.length)}`;
    }
  );

  // 2. Upgrade protocol-relative URLs in HTML attributes (src="//...", href="//...", poster="//...")
  out = out.replace(
    /(\b(?:src|href|poster|action|data|content)\s*=\s*["'])\/\/([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^"']*)(["'])/gi,
    (_m, pre, rest, post) => `${pre}https://${rest}${post}`
  );

  // 3. Upgrade protocol-relative URLs in CSS url(...) and @import
  out = out.replace(
    /(url\(\s*["']?)\/\/([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^)"']*)(["']?\s*\))/gi,
    (_m, pre, rest, post) => `${pre}https://${rest}${post}`
  );
  out = out.replace(
    /(@import\s+(?:url\()?\s*["'])\/\/([a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^"']*)(["'])/gi,
    (_m, pre, rest, post) => `${pre}https://${rest}${post}`
  );

  // 4. Upgrade protocol-relative known CDN strings in JS/JSON literals
  out = out.replace(
    /(["'])\/\/((?:fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|images\.unsplash\.com|picsum\.photos|ajax\.googleapis\.com|code\.jquery\.com|stackpath\.bootstrapcdn\.com|cdn\.tailwindcss\.com|esm\.sh|js\.puter\.com)\/[^"']+)\1/gi,
    (_m, quote, rest) => `${quote}https://${rest}${quote}`
  );

  return out;
}

function toRelativeDotSlash(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (!trimmed) return './';
  if (
    /^(?:https?:|data:|blob:|mailto:|tel:|sms:|javascript:|about:|#)/i.test(trimmed) ||
    trimmed.startsWith('//')
  ) {
    return trimmed;
  }
  if (trimmed === '/') return './index.html';
  if (trimmed.startsWith('/')) {
    return `./${trimmed.replace(/^\/+/, '')}`;
  }
  if (trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return trimmed;
  }
  return `./${trimmed}`;
}

const KNOWN_LOCAL_ASSET_EXTENSIONS =
  '(?:css|scss|less|js|mjs|cjs|json|webmanifest|html|htm|png|jpg|jpeg|webp|gif|svg|ico|woff|woff2|ttf|otf|eot|mp3|wav|ogg|mp4|webm|wasm)';

/**
 * Rewrites root-absolute local asset/navigation attributes in HTML (e.g. href="/style.css", src="/assets/x.png")
 * and bare core web asset links to explicit ./ relative paths so deployments on subpaths (GitHub Pages, etc.)
 * resolve cleanly without breaking.
 */
export function normalizeRelativeAssetPathsInHtml(html: string): string {
  if (!html || typeof html !== 'string') return html;

  let out = enforceHttpsExternalUrls(html);

  // Convert root-absolute href="/...", src="/...", poster="/...", manifest="/..." (never //external or data:)
  out = out.replace(
    /(\b(?:href|src|poster)\s*=\s*)(["'])\/(?!\/)([^"']*?)\2/gi,
    (_m, attrEq, quote, rest) => {
      const cleanRest = String(rest || '').trim();
      // Preserve API links untouched if someone put href="/api/..."
      if (/^api(?:\/|$)/i.test(cleanRest)) {
        return `${attrEq}${quote}/${cleanRest}${quote}`;
      }
      const nextVal = cleanRest ? `./${cleanRest.replace(/^\/+/, '')}` : './';
      return `${attrEq}${quote}${nextVal}${quote}`;
    }
  );

  // Convert bare relative asset references (style.css, script.js, manifest.json, sw.js, assets/...) -> ./style.css etc.
  const bareAssetPattern = new RegExp(
    `(\\b(?:href|src|poster)\\s*=\\s*)(["'])((?!https?:|data:|blob:|mailto:|tel:|javascript:|#|\\.|\\/)[a-zA-Z0-9_./-]+\\.${KNOWN_LOCAL_ASSET_EXTENSIONS}(?:[?#][^"']*)?)\\2`,
    'gi'
  );
  out = out.replace(
    bareAssetPattern,
    (_m, attrEq, quote, filePath) => `${attrEq}${quote}./${filePath}${quote}`
  );

  // Also normalize serviceWorker.register(...) inside inline <script> blocks
  out = out.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (fullMatch, attrs, body) => {
      if (/\bsrc\s*=/i.test(String(attrs || '')) || !String(body || '').trim()) {
        return fullMatch;
      }
      const normalizedBody = normalizeServiceWorkerCallsInJs(String(body));
      return `<script${attrs}>${normalizedBody}</script>`;
    }
  );

  return out;
}

export function normalizeRelativeAssetPathsInCss(css: string): string {
  if (!css || typeof css !== 'string') return css;

  let out = enforceHttpsExternalUrls(css);

  // url('/assets/...') or url("/fonts/...") -> url('./assets/...')
  out = out.replace(
    /url\(\s*(["']?)\/(?!\/)([^)"']+)\1\s*\)/gi,
    (_m, quote, rest) => {
      const cleanRest = String(rest || '').trim().replace(/^\/+/, '');
      return `url(${quote}./${cleanRest}${quote})`;
    }
  );

  return out;
}

export function normalizeServiceWorkerCallsInJs(js: string): string {
  if (!js || typeof js !== 'string') return js;

  // navigator.serviceWorker.register('/sw.js') or register('sw.js') -> register('./sw.js', { scope: './' })
  let out = js.replace(
    /(\bserviceWorker\.register\s*\(\s*)(["'])(?:\.?\/)?([^"']+?)\2(\s*(?:,\s*\{([^}]*)\})?\s*\))/gi,
    (_m, prefix, quote, swPath, suffix, optBody) => {
      const cleanPath = String(swPath).replace(/^\/+/, '');
      const normalizedSwPath = `${quote}./${cleanPath}${quote}`;
      if (optBody !== undefined) {
        let updatedOpts = String(optBody);
        if (/\bscope\s*:/i.test(updatedOpts)) {
          updatedOpts = updatedOpts.replace(
            /(\bscope\s*:\s*)(["'])\/(?!\/)([^"']*)\2/gi,
            (_s, pre, q, scRest) =>
              `${pre}${q}./${String(scRest || '').replace(/^\/+/, '')}${q}`
          );
        } else if (updatedOpts.trim()) {
          updatedOpts = `${updatedOpts.trimEnd()}, scope: './'`;
        } else {
          updatedOpts = ` scope: './' `;
        }
        return `${prefix}${normalizedSwPath}, {${updatedOpts}})${suffix.endsWith(')') ? '' : ''}`.replace(
          /\)\)+$/,
          ')'
        );
      }
      return `${prefix}${normalizedSwPath}, { scope: './' })`;
    }
  );

  // Normalize standalone scope: '/' in service worker options
  out = out.replace(
    /(\bscope\s*:\s*)(["'])\/(?!\/)\2/gi,
    (_m, pre, q) => `${pre}${q}./${q}`
  );

  return out;
}

export function normalizeRelativePathsInJs(js: string): string {
  if (!js || typeof js !== 'string') return js;

  let out = enforceHttpsExternalUrls(js);
  out = normalizeServiceWorkerCallsInJs(out);

  // Normalize root-absolute static asset strings in JS literals (e.g. '/assets/logo.png', '/manifest.json', '/sw.js')
  // Intentionally avoids touching API routes like '/api/items'
  const assetLiteralRegex = new RegExp(
    `(["'])/(?!api(?:/|$)|/)([a-zA-Z0-9_./-]+\\.${KNOWN_LOCAL_ASSET_EXTENSIONS}(?:[?#][^"']*)?)\\1`,
    'gi'
  );
  out = out.replace(
    assetLiteralRegex,
    (_m, quote, rest) => `${quote}./${String(rest).replace(/^\/+/, '')}${quote}`
  );

  return out;
}

export function normalizeServiceWorkerScript(swJs: string): string {
  if (!swJs || typeof swJs !== 'string') return swJs;
  let out = enforceHttpsExternalUrls(swJs);

  // Rewrite root-absolute URLs in SW pre-cache arrays / caches.match (e.g. '/', '/index.html', '/style.css', '/assets/...')
  out = out.replace(/(["'])\/\1/g, (_m, q) => `${q}./${q}`);
  const cacheAssetRegex = new RegExp(
    `(["'])/(?!api(?:/|$)|/)([a-zA-Z0-9_./-]+\\.${KNOWN_LOCAL_ASSET_EXTENSIONS})\\1`,
    'gi'
  );
  out = out.replace(
    cacheAssetRegex,
    (_m, quote, rest) => `${quote}./${String(rest).replace(/^\/+/, '')}${quote}`
  );

  return out;
}

export function normalizeManifestJsonForHttps(
  rawManifest: string,
  fallbackAppName = 'NEXORA App'
): string {
  const safeName = fallbackAppName.trim() || 'NEXORA App';
  let parsed: Record<string, unknown> | null = null;
  const trimmed = (rawManifest || '').trim();

  if (trimmed) {
    try {
      const candidate: unknown = JSON.parse(trimmed);
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        parsed = { ...(candidate as Record<string, unknown>) };
      }
    } catch {
      parsed = null;
    }
  }

  if (!parsed) {
    return enforceHttpsExternalUrls(trimmed);
  }

  const rawStart = typeof parsed.start_url === 'string' ? parsed.start_url.trim() : '';
  if (!rawStart || rawStart === '/' || rawStart === '/index.html' || rawStart === 'index.html') {
    parsed.start_url = './index.html';
  } else if (rawStart === './' || rawStart.startsWith('./')) {
    parsed.start_url = rawStart;
  } else if (/^https?:\/\//i.test(rawStart)) {
    parsed.start_url = enforceHttpsExternalUrls(rawStart);
  } else {
    parsed.start_url = `./${rawStart.replace(/^\/+/, '')}`;
  }

  const rawScope = typeof parsed.scope === 'string' ? parsed.scope.trim() : '';
  if (!rawScope || rawScope === '/') {
    parsed.scope = './';
  } else if (/^https?:\/\//i.test(rawScope)) {
    parsed.scope = enforceHttpsExternalUrls(rawScope);
  } else {
    parsed.scope = rawScope.startsWith('./') ? rawScope : `./${rawScope.replace(/^\/+/, '')}`;
  }

  if (Array.isArray(parsed.icons)) {
    parsed.icons = parsed.icons.map((icon) => {
      if (!icon || typeof icon !== 'object') return icon;
      const copy = { ...(icon as Record<string, unknown>) };
      if (typeof copy.src === 'string' && copy.src.trim()) {
        copy.src = toRelativeDotSlash(enforceHttpsExternalUrls(copy.src));
      }
      return copy;
    });
  }

  if (Array.isArray(parsed.shortcuts)) {
    parsed.shortcuts = parsed.shortcuts.map((shortcut) => {
      if (!shortcut || typeof shortcut !== 'object') return shortcut;
      const copy = { ...(shortcut as Record<string, unknown>) };
      if (typeof copy.url === 'string' && copy.url.trim()) {
        copy.url = toRelativeDotSlash(enforceHttpsExternalUrls(copy.url));
      }
      return copy;
    });
  }

  if (typeof parsed.id === 'string' && parsed.id.trim().startsWith('/')) {
    parsed.id = `./${parsed.id.trim().replace(/^\/+/, '')}`;
  }

  if (typeof parsed.name !== 'string' || !parsed.name.trim()) {
    parsed.name = safeName;
  }

  return enforceHttpsExternalUrls(JSON.stringify(parsed, null, 2));
}

function isServiceWorkerFilename(filePath: string): boolean {
  const base = filePath.split('/').pop()?.toLowerCase() || '';
  return base === 'sw.js' || base === 'service-worker.js' || base === 'serviceworker.js';
}

function isServerOnlyNodeFile(filePath: string): boolean {
  const base = filePath.split('/').pop()?.toLowerCase() || '';
  return (
    base === 'electron-main.js' ||
    base === 'server.js' ||
    base === 'server.ts' ||
    base === 'prepare-capacitor.mjs'
  );
}

/**
 * Sanitizes all generated/bundled project files so external links strictly use https://
 * and routing, asset paths, manifest.json, and service-worker paths strictly use relative ./.
 */
export function sanitizeProjectFilesForHttps<T extends Record<string, string>>(
  files: T,
  options?: { appName?: string }
): T {
  const next: Record<string, string> = {};
  const fallbackName = options?.appName?.trim() || 'NEXORA App';

  for (const [rawKey, content] of Object.entries(files)) {
    if (typeof content !== 'string') continue;

    // Leave binary data URLs untouched
    if (content.startsWith('data:')) {
      next[rawKey] = content;
      continue;
    }

    const lower = rawKey.toLowerCase();

    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      next[rawKey] = normalizeRelativeAssetPathsInHtml(content);
    } else if (lower.endsWith('.css') || lower.endsWith('.scss') || lower.endsWith('.less')) {
      next[rawKey] = normalizeRelativeAssetPathsInCss(content);
    } else if (lower === 'manifest.json' || lower.endsWith('/manifest.json') || lower.endsWith('.webmanifest')) {
      next[rawKey] = normalizeManifestJsonForHttps(content, fallbackName);
    } else if (isServiceWorkerFilename(rawKey)) {
      next[rawKey] = normalizeServiceWorkerScript(content);
    } else if (
      (lower.endsWith('.js') ||
        lower.endsWith('.mjs') ||
        lower.endsWith('.jsx') ||
        lower.endsWith('.ts') ||
        lower.endsWith('.tsx')) &&
      !isServerOnlyNodeFile(rawKey)
    ) {
      next[rawKey] = normalizeRelativePathsInJs(content);
    } else if (lower.endsWith('.py') || lower.endsWith('.svg') || lower.endsWith('.json') || lower.endsWith('.md')) {
      next[rawKey] = enforceHttpsExternalUrls(content);
    } else {
      next[rawKey] = content;
    }
  }

  return next as T;
}

/**
 * Audits workspace files for any remaining mixed-content http:// external URLs,
 * root-absolute / asset paths, or non-relative manifest.json entries.
 */
export function auditProjectHttpsReadiness(
  files: Record<string, string>
): HttpsReadinessAudit {
  const insecureUrls: Array<{ file: string; url: string }> = [];
  const rootAbsolutePaths: Array<{ file: string; path: string }> = [];
  const manifestIssues: string[] = [];

  for (const [file, content] of Object.entries(files)) {
    if (typeof content !== 'string' || content.startsWith('data:')) continue;
    const lower = file.toLowerCase();
    if (lower.endsWith('.env') || lower.endsWith('.env.example') || lower === 'readme.md') {
      continue;
    }

    // Check external http:// URLs (excluding XML namespaces and localhost)
    const httpMatches = content.match(/http:\/\/[a-zA-Z0-9\[][^\s"'`<>()\\,;]*/g) || [];
    for (const url of httpMatches) {
      if (!isPreservedHttpUrl(url, true)) {
        insecureUrls.push({ file, url });
      }
    }

    // Check root-absolute asset attributes in HTML
    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      const rootAttrRegex = /\b(?:href|src|poster)\s*=\s*["'](\/(?!\/|api(?:\/|$))[^"']*)["']/gi;
      let m: RegExpExecArray | null;
      while ((m = rootAttrRegex.exec(content)) !== null) {
        if (m[1]) rootAbsolutePaths.push({ file, path: m[1] });
      }
    }

    // Check manifest.json relative start_url & scope
    if (lower === 'manifest.json' || lower.endsWith('/manifest.json')) {
      try {
        const m = JSON.parse(content) as Record<string, unknown>;
        const startUrl = typeof m.start_url === 'string' ? m.start_url.trim() : '';
        if (startUrl && !startUrl.startsWith('./') && !startUrl.startsWith('https://')) {
          manifestIssues.push(`manifest.json start_url ("${startUrl}") should be relative ("./index.html").`);
        }
        const scope = typeof m.scope === 'string' ? m.scope.trim() : '';
        if (scope && !scope.startsWith('./') && !scope.startsWith('https://')) {
          manifestIssues.push(`manifest.json scope ("${scope}") should be relative ("./").`);
        }
        if (Array.isArray(m.icons)) {
          for (const icon of m.icons) {
            const src =
              icon && typeof icon === 'object' && typeof (icon as { src?: unknown }).src === 'string'
                ? ((icon as { src: string }).src || '').trim()
                : '';
            if (src && !src.startsWith('./') && !src.startsWith('https://') && !src.startsWith('data:')) {
              manifestIssues.push(`manifest.json icon src ("${src}") should use a relative "./" path.`);
            }
          }
        }
      } catch {
        manifestIssues.push('manifest.json contains invalid JSON.');
      }
    }
  }

  return {
    ok: insecureUrls.length === 0 && rootAbsolutePaths.length === 0 && manifestIssues.length === 0,
    insecureUrls,
    rootAbsolutePaths,
    manifestIssues,
  };
}

export interface EnvironmentAwareApiResolution {
  activeUrl: string;
  localUrl: string;
  httpsUrl: string;
  runtimeEnv: 'localhost' | 'https';
  mode: 'live-local' | 'live-https' | 'mock-fallback';
  skippedLocalhostOnHttps: boolean;
  reason: string;
}

export function isLoopbackHostName(hostname?: string): boolean {
  const clean = (hostname || '').trim().replace(/^\[|\]$/g, '').toLowerCase();
  if (!clean) return false;
  return /^(?:localhost|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|0\.0\.0\.0|::1)$/i.test(clean);
}

export function isLoopbackOrLocalUrl(rawUrl?: string): boolean {
  const clean = (rawUrl || '').trim();
  if (!clean) return false;
  const withoutScheme = clean.replace(/^https?:\/\//i, '');
  return LOCAL_LOOPBACK_HOST_PATTERN.test(withoutScheme);
}

export function getBrowserRuntimeEnvInfo(): {
  runtimeEnv: 'localhost' | 'https';
  hostname: string;
  protocol: string;
  isLocalhostOrigin: boolean;
} {
  if (typeof window === 'undefined' || !window.location) {
    return {
      runtimeEnv: 'localhost',
      hostname: 'localhost',
      protocol: 'http:',
      isLocalhostOrigin: true,
    };
  }
  const hostname = (window.location.hostname || '').trim();
  const protocol = (window.location.protocol || '').toLowerCase();
  const isLocalHost = isLoopbackHostName(hostname);
  // Sandboxed srcdoc/blob iframes report about: / blob: — inspect referrer when available
  if (protocol === 'about:' || protocol === 'blob:' || protocol === 'data:' || !hostname) {
    const ref = typeof document !== 'undefined' ? (document.referrer || '').trim() : '';
    if (ref) {
      try {
        const refUrl = new URL(ref);
        const refLocal = isLoopbackHostName(refUrl.hostname);
        if (refUrl.protocol === 'https:' && !refLocal) {
          return {
            runtimeEnv: 'https',
            hostname: refUrl.hostname,
            protocol: 'https:',
            isLocalhostOrigin: false,
          };
        }
        return {
          runtimeEnv: refLocal ? 'localhost' : 'https',
          hostname: refUrl.hostname,
          protocol: refUrl.protocol,
          isLocalhostOrigin: refLocal,
        };
      } catch {
        // Ignore unparseable referrer
      }
    }
  }
  const isHttpsRemote = protocol === 'https:' && !isLocalHost;
  return {
    runtimeEnv: isHttpsRemote ? 'https' : isLocalHost || protocol === 'http:' ? 'localhost' : 'https',
    hostname: hostname || 'localhost',
    protocol: protocol || 'http:',
    isLocalhostOrigin: isLocalHost || (protocol === 'http:' && !hostname),
  };
}

/**
 * Resolves the active API/backend base URL based on runtime environment:
 * - On localhost / 127.0.0.1: uses localUrl (e.g. http://localhost:8000) or falls back to httpsUrl / mock.
 * - On live non-localhost HTTPS hosts: strictly enforces https:// endpoints and NEVER lets
 *   http://localhost:... URLs trigger Mixed Content errors; gracefully switches to httpsUrl or mock fallback.
 */
export function resolveEnvironmentAwareApiUrl(params?: {
  localUrl?: string;
  httpsUrl?: string;
  runtimeIsHttpsRemote?: boolean;
}): EnvironmentAwareApiResolution {
  const normalizeSingle = (raw?: string): string => {
    const clean = (raw || '').trim().replace(/\/+$/, '');
    if (!clean) return '';
    if (/^https:\/\//i.test(clean)) return clean;
    if (/^http:\/\//i.test(clean)) {
      return isLoopbackOrLocalUrl(clean) ? clean : `https://${clean.slice('http://'.length)}`;
    }
    return isLoopbackOrLocalUrl(clean) ? `http://${clean}` : `https://${clean}`;
  };

  let rawLocal = normalizeSingle(params?.localUrl);
  let rawHttps = normalizeSingle(params?.httpsUrl);

  // Back-compat: if user put a localhost URL into the single httpsUrl field, treat it as localUrl
  if (rawHttps && isLoopbackOrLocalUrl(rawHttps)) {
    if (!rawLocal) rawLocal = rawHttps;
    rawHttps = '';
  }
  // If user put a remote domain into localUrl, promote it cleanly to httpsUrl
  if (rawLocal && !isLoopbackOrLocalUrl(rawLocal)) {
    const promoted = rawLocal.startsWith('http://')
      ? `https://${rawLocal.slice('http://'.length)}`
      : rawLocal;
    if (!rawHttps) rawHttps = promoted;
    rawLocal = '';
  }

  const runtimeInfo = getBrowserRuntimeEnvInfo();
  const isHttpsRemote =
    params?.runtimeIsHttpsRemote !== undefined
      ? params.runtimeIsHttpsRemote
      : runtimeInfo.runtimeEnv === 'https';

  if (isHttpsRemote) {
    if (rawHttps) {
      return {
        activeUrl: rawHttps,
        localUrl: rawLocal,
        httpsUrl: rawHttps,
        runtimeEnv: 'https',
        mode: 'live-https',
        skippedLocalhostOnHttps: Boolean(rawLocal),
        reason: `Using HTTPS endpoint (${rawHttps}) on live HTTPS deployment.`,
      };
    }
    if (rawLocal) {
      return {
        activeUrl: '',
        localUrl: rawLocal,
        httpsUrl: '',
        runtimeEnv: 'https',
        mode: 'mock-fallback',
        skippedLocalhostOnHttps: true,
        reason: `Skipped local endpoint (${rawLocal}) on live HTTPS host to prevent Mixed Content blocks; built-in fallback active.`,
      };
    }
    return {
      activeUrl: '',
      localUrl: '',
      httpsUrl: '',
      runtimeEnv: 'https',
      mode: 'mock-fallback',
      skippedLocalhostOnHttps: false,
      reason: 'No live HTTPS backend URL configured; built-in simulated fallback active.',
    };
  }

  // Localhost / local HTTP dev runtime
  if (rawLocal) {
    return {
      activeUrl: rawLocal,
      localUrl: rawLocal,
      httpsUrl: rawHttps,
      runtimeEnv: 'localhost',
      mode: 'live-local',
      skippedLocalhostOnHttps: false,
      reason: `Using local backend (${rawLocal}) in localhost environment.`,
    };
  }
  if (rawHttps) {
    return {
      activeUrl: rawHttps,
      localUrl: '',
      httpsUrl: rawHttps,
      runtimeEnv: 'localhost',
      mode: 'live-https',
      skippedLocalhostOnHttps: false,
      reason: `Using remote HTTPS backend (${rawHttps}) from localhost environment.`,
    };
  }
  return {
    activeUrl: '',
    localUrl: '',
    httpsUrl: '',
    runtimeEnv: 'localhost',
    mode: 'mock-fallback',
    skippedLocalhostOnHttps: false,
    reason: 'No backend endpoint configured; built-in simulated fallback active.',
  };
}

