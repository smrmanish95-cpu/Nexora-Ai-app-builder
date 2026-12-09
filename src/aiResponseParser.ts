import {
  normalizeRelativeAssetPathsInHtml,
  sanitizeProjectFilesForHttps,
} from './httpsReady';

export interface GeneratedProjectFiles {
  'index.html': string;
  'style.css': string;
  'script.js': string;
  'manifest.json': string;
  [filename: string]: string;
}

export type AiParseMode =
  | 'structured-json'
  | 'markdown-blocks'
  | 'raw-html'
  | 'raw-js-refine'
  | 'empty'
  | 'truncated';

export interface ParsedAiProjectResult {
  ok: boolean;
  files: Partial<GeneratedProjectFiles>;
  bundledHtml: string;
  rawText: string;
  parseMode: AiParseMode;
  appName?: string;
  packageId?: string;
  truncationDetected?: boolean;
  validationError?: string;
}

export interface ProjectFilesValidationResult {
  valid: boolean;
  reason?: string;
  truncationDetected?: boolean;
}

const CORE_FILE_KEYS = new Set([
  'index.html',
  'indexHtml',
  'index_html',
  'html',
  'style.css',
  'styleCss',
  'style_css',
  'styles.css',
  'css',
  'script.js',
  'scriptJs',
  'script_js',
  'app.js',
  'js',
  'javascript',
  'manifest.json',
  'manifestJson',
  'manifest_json',
  'manifest',
  'extraFiles',
  'additionalFiles',
  'appName',
  'app_name',
  'packageId',
  'package_id',
  'packageName',
  'appId',
]);

const JAVA_RESERVED_PACKAGE_WORDS = new Set([
  'abstract',
  'assert',
  'boolean',
  'break',
  'byte',
  'case',
  'catch',
  'char',
  'class',
  'const',
  'continue',
  'default',
  'do',
  'double',
  'else',
  'enum',
  'extends',
  'final',
  'finally',
  'float',
  'for',
  'goto',
  'if',
  'implements',
  'import',
  'instanceof',
  'int',
  'interface',
  'long',
  'native',
  'new',
  'null',
  'package',
  'private',
  'protected',
  'public',
  'return',
  'short',
  'static',
  'strictfp',
  'super',
  'switch',
  'synchronized',
  'this',
  'throw',
  'throws',
  'transient',
  'try',
  'void',
  'volatile',
  'while',
  'true',
  'false',
]);

export function sanitizeAndroidPackageId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().replace(/^["'`]+|["'`]+$/g, '').toLowerCase();
  if (!cleaned) return '';

  const rawSegments = cleaned
    .split('.')
    .map((seg) => seg.replace(/[^a-z0-9_]/g, ''))
    .filter(Boolean);

  if (rawSegments.length === 0) return '';

  const safeSegments = rawSegments.map((seg) => {
    let normalized = seg.slice(0, 32);
    if (!/^[a-z]/.test(normalized)) {
      normalized = `app${normalized}`.slice(0, 32);
    }
    if (JAVA_RESERVED_PACKAGE_WORDS.has(normalized)) {
      normalized = `${normalized}app`.slice(0, 32);
    }
    return normalized;
  });

  const finalSegments =
    safeSegments.length === 1 ? ['com', 'nexora', safeSegments[0]] : safeSegments;

  const joined = finalSegments.join('.').slice(0, 96);
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(joined) ? joined : '';
}

export function buildAndroidPackageIdFromAppName(appName: string): string {
  const cleaned = (appName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 24);
  const slug = cleaned || 'nexoraapp';
  const safeSlug = /^[a-z]/.test(slug) ? slug : `app${slug}`;
  return `com.nexora.${safeSlug}`;
}

const ALLOWED_EXTRA_FILE_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.xhtml',
  '.css',
  '.scss',
  '.sass',
  '.less',
  '.js',
  '.mjs',
  '.cjs',
  '.jsx',
  '.ts',
  '.mts',
  '.cts',
  '.tsx',
  '.vue',
  '.svelte',
  '.json',
  '.jsonc',
  '.py',
  '.pyw',
  '.java',
  '.c',
  '.h',
  '.cpp',
  '.cc',
  '.cxx',
  '.hpp',
  '.hh',
  '.cs',
  '.go',
  '.rs',
  '.rb',
  '.kt',
  '.kts',
  '.swift',
  '.dart',
  '.php',
  '.sql',
  '.yml',
  '.yaml',
  '.xml',
  '.plist',
  '.xsl',
  '.md',
  '.mdx',
  '.markdown',
  '.sh',
  '.bash',
  '.zsh',
  '.ps1',
  '.psm1',
  '.bat',
  '.cmd',
  '.dockerfile',
  '.env',
  '.toml',
  '.ini',
  '.cfg',
  '.conf',
  '.properties',
  '.svg',
  '.txt',
]);

function asNonEmptyString(value: unknown): string {
  if (typeof value === 'string') return value;
  return '';
}

function sanitizeSafeFilePath(rawPath: unknown): string {
  if (typeof rawPath !== 'string') return '';
  const clean = rawPath
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => Boolean(seg) && seg !== '.' && seg !== '..')
    .join('/');
  if (!clean || clean.length > 140) return '';
  const base = (clean.split('/').pop() || clean).toLowerCase();
  if (
    base === 'dockerfile' ||
    base.startsWith('dockerfile.') ||
    base === '.env' ||
    base.startsWith('.env.') ||
    base === '.gitignore' ||
    base === '.dockerignore'
  ) {
    return clean;
  }
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  const ext = base.slice(dotIdx);
  if (!ALLOWED_EXTRA_FILE_EXTENSIONS.has(ext)) return '';
  return clean;
}

function normalizeManifestValue(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return '';
    }
  }
  return '';
}

interface ExtractedStructuredJson {
  fileMap: Record<string, unknown>;
  appName?: string;
  packageId?: string;
}

function tryExtractStructuredJsonObject(raw: string): ExtractedStructuredJson | null {
  const candidates: string[] = [];
  const trimmed = raw.replace(/^\uFEFF/, '').trim();
  if (trimmed) candidates.push(trimmed);

  const fenceRegex = /```(?:[a-zA-Z0-9_-]+)?\s*([\s\S]*?)```/gi;
  let match: RegExpExecArray | null;
  while ((match = fenceRegex.exec(raw)) !== null) {
    if (match[1]?.trim()) {
      candidates.push(match[1].trim());
    }
  }

  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    candidates.push(raw.slice(firstBrace, lastBrace + 1));
  }

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const record = parsed as Record<string, unknown>;
        const rawAppName =
          typeof record.appName === 'string'
            ? record.appName
            : typeof record.app_name === 'string'
              ? record.app_name
              : typeof record.name === 'string'
                ? record.name
                : '';
        const cleanAppName = rawAppName.trim().slice(0, 80) || undefined;
        const cleanPackageId =
          sanitizeAndroidPackageId(
            record.packageId ?? record.package_id ?? record.packageName ?? record.appId
          ) || undefined;

        const nested =
          (record.files && typeof record.files === 'object' && !Array.isArray(record.files)
            ? (record.files as Record<string, unknown>)
            : null) ||
          (record.project && typeof record.project === 'object' && !Array.isArray(record.project)
            ? (record.project as Record<string, unknown>)
            : null);

        if (nested) {
          return {
            fileMap: {
              ...nested,
              ...(record.extraFiles ? { extraFiles: record.extraFiles } : {}),
              ...(record.additionalFiles ? { additionalFiles: record.additionalFiles } : {}),
            },
            ...(cleanAppName ? { appName: cleanAppName } : {}),
            ...(cleanPackageId ? { packageId: cleanPackageId } : {}),
          };
        }
        return {
          fileMap: record,
          ...(cleanAppName ? { appName: cleanAppName } : {}),
          ...(cleanPackageId ? { packageId: cleanPackageId } : {}),
        };
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}

function pickFirstString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = asNonEmptyString(obj[key]);
    if (val.trim()) return val;
  }
  return '';
}

function extractExtraFilesFromJsonObj(obj: Record<string, unknown>): Record<string, string> {
  const extras: Record<string, string> = {};

  for (const [key, val] of Object.entries(obj)) {
    if (CORE_FILE_KEYS.has(key)) continue;
    const safePath = sanitizeSafeFilePath(key);
    if (!safePath) continue;
    if (typeof val === 'string' && val.trim()) {
      extras[safePath] = val;
    } else if (
      (safePath.endsWith('.json') || safePath.endsWith('.jsonc')) &&
      val &&
      typeof val === 'object' &&
      !Array.isArray(val)
    ) {
      try {
        extras[safePath] = JSON.stringify(val, null, 2);
      } catch {
        // ignore unserializable object
      }
    }
  }

  const extraArrayCandidates = [obj.extraFiles, obj.additionalFiles];
  for (const candidateList of extraArrayCandidates) {
    if (!Array.isArray(candidateList)) continue;
    for (const entry of candidateList) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as { path?: unknown; name?: unknown; filename?: unknown; content?: unknown; code?: unknown };
      const safePath = sanitizeSafeFilePath(item.path ?? item.filename ?? item.name);
      const content =
        typeof item.content === 'string'
          ? item.content
          : typeof item.code === 'string'
            ? item.code
            : '';
      if (safePath && content.trim()) {
        extras[safePath] = content;
      }
    }
  }

  return extras;
}

function ensureHtmlHasStylesAndScript(
  html: string,
  css: string,
  js: string,
  ensureMobileViewport = false
): string {
  let out = html.trim();
  if (!out) return '';

  if (ensureMobileViewport && !/<meta\b[^>]*name=["']viewport["']/i.test(out)) {
    const viewportMeta =
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />';
    if (/<\/head>/i.test(out)) {
      out = out.replace(/<\/head>/i, `${viewportMeta}\n</head>`);
    } else if (/<head\b[^>]*>/i.test(out)) {
      out = out.replace(/<head\b[^>]*>/i, (m) => `${m}\n${viewportMeta}`);
    }
  }

  if (css.trim() && !/href\s*=\s*["'](?:\.?\/)?style\.css["']/i.test(out) && !/<style\b/i.test(out)) {
    if (/<\/head>/i.test(out)) {
      out = out.replace(/<\/head>/i, '  <link rel="stylesheet" href="./style.css" />\n</head>');
    }
  }
  if (js.trim() && !/src\s*=\s*["'](?:\.?\/)?script\.js["']/i.test(out)) {
    if (/<\/body>/i.test(out)) {
      out = out.replace(/<\/body>/i, '  <script src="./script.js"></script>\n</body>');
    }
  }
  return out;
}

export function composeBundledHtmlFromParts(parts: Partial<GeneratedProjectFiles>): string {
  const indexHtml = (parts['index.html'] || '').trim();
  if (!indexHtml) return '';

  let html = indexHtml;
  const css = (parts['style.css'] || '').trim();
  const js = (parts['script.js'] || '').trim();

  if (css) {
    html = html.replace(/<link\b[^>]*href=["'](?:\.\/)?style\.css["'][^>]*>\s*/gi, '');
    const styleBlock = `  <style>\n${css}\n  </style>\n`;
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, () => `${styleBlock}</head>`);
    } else if (/<body\b[^>]*>/i.test(html)) {
      html = html.replace(/<body\b[^>]*>/i, (match) => `<head>\n${styleBlock}</head>\n${match}`);
    } else {
      html = `${styleBlock}${html}`;
    }
  }

  if (js) {
    const isModuleScript =
      /<script\b[^>]*type=["']module["'][^>]*src=["'](?:\.\/)?script\.js["']/i.test(html) ||
      /^\s*(?:import|export)\s+/m.test(js);
    html = html.replace(/<script\b[^>]*src=["'](?:\.\/)?script\.js["'][^>]*>\s*<\/script>\s*/gi, '');
    const scriptTagOpen = isModuleScript ? '<script type="module">' : '<script>';
    const scriptBlock = `  ${scriptTagOpen}\n${js}\n  </script>\n`;
    if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, () => `${scriptBlock}</body>`);
    } else {
      html = `${html}\n${scriptBlock}`;
    }
  }

  return html.trim();
}

export function extractRawHtmlDocument(raw: string): string {
  let text = raw.trim();
  if (!text) return '';

  const fencedHtml = text.match(/```(?:html|htm)?\s*([\s\S]*?)```/i);
  if (fencedHtml && fencedHtml[1]) {
    text = fencedHtml[1].trim();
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

function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildMultiLanguageCompanionPreviewHtml(extraFiles: Record<string, string>): string {
  const entries = Object.entries(extraFiles);
  const cards = entries
    .map(([fname, content]) => {
      const linesCount = content.split('\n').length;
      const previewSlice = content.split('\n').slice(0, 14).join('\n');
      return `      <article class="file-card">
        <div class="file-head">
          <span class="file-name">${escapeHtmlText(fname)}</span>
          <span class="file-meta">${linesCount} lines</span>
        </div>
        <pre class="file-code"><code>${escapeHtmlText(previewSlice)}</code></pre>
      </article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Multi-Language Workspace Preview</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #060918; color: #e2e8f0; padding: 24px; }
    .wrap { max-width: 920px; margin: 0 auto; }
    .hero { background: #0b1128; border: 1px solid rgba(99,102,241,.28); border-radius: 14px; padding: 18px 20px; margin-bottom: 18px; }
    h1 { margin: 0 0 6px; font-size: 18px; color: #fff; }
    p { margin: 0; font-size: 13px; color: #94a3b8; }
    .grid { display: grid; gap: 14px; }
    .file-card { background: #0b1128; border: 1px solid rgba(99,102,241,.24); border-radius: 12px; overflow: hidden; }
    .file-head { display: flex; justify-content: space-between; align-items: center; padding: 10px 14px; background: #080d22; border-bottom: 1px solid rgba(99,102,241,.18); font-size: 12px; }
    .file-name { font-family: ui-monospace, monospace; font-weight: 600; color: #93c5fd; }
    .file-meta { font-family: ui-monospace, monospace; color: #64748b; font-size: 11px; }
    .file-code { margin: 0; padding: 12px 14px; font-family: ui-monospace, monospace; font-size: 12px; line-height: 1.5; color: #cbd5e1; overflow-x: auto; }
  </style>
</head>
<body>
  <main class="wrap">
    <header class="hero">
      <h1>Multi-Language Project Files (${entries.length})</h1>
      <p>Inspect, syntax-highlight, format, or export these source files from the NEXORA Code Editor and Export tabs.</p>
    </header>
    <section class="grid">
${cards}
    </section>
  </main>
</body>
</html>`;
}

function detectExplicitFilenameFromContext(labelHint: string, body: string): string {
  const hintMatch = labelHint.match(
    /([a-zA-Z0-9_./-]+\.(?:html|htm|css|scss|js|mjs|cjs|jsx|ts|tsx|json|py|java|c|cpp|cc|cxx|h|hpp|php|sql|yml|yaml|md|svg|txt))/i
  );
  if (hintMatch?.[1]) {
    const safe = sanitizeSafeFilePath(hintMatch[1]);
    if (safe) return safe;
  }
  const firstLine = (body.split('\n')[0] || '').trim();
  const commentFileMatch = firstLine.match(
    /^(?:\/\/|#|\/\*|--)\s*(?:file:\s*)?([a-zA-Z0-9_./-]+\.(?:html|htm|css|scss|js|mjs|cjs|jsx|ts|tsx|json|py|java|c|cpp|cc|cxx|h|hpp|php|sql|yml|yaml|md|svg|txt))/i
  );
  if (commentFileMatch?.[1]) {
    const safe = sanitizeSafeFilePath(commentFileMatch[1]);
    if (safe) return safe;
  }
  return '';
}

function defaultFilenameForFenceLang(lang: string, body: string, existingSet: Set<string>): string {
  const cleanLang = lang.toLowerCase();
  const pickUnique = (base: string, ext: string) => {
    const primary = `${base}${ext}`;
    if (!existingSet.has(primary)) return primary;
    let counter = 2;
    while (existingSet.has(`${base}_${counter}${ext}`)) {
      counter += 1;
    }
    return `${base}_${counter}${ext}`;
  };

  if (cleanLang === 'py' || cleanLang === 'python') {
    const looksLikeServerApp = /\b(?:FastAPI|Flask|uvicorn)\b/.test(body) && !existingSet.has('app.py');
    return looksLikeServerApp ? 'app.py' : pickUnique('main', '.py');
  }
  if ((cleanLang === 'txt' || cleanLang === 'text' || cleanLang === 'pip' || cleanLang === 'requirements') && /(?:fastapi|uvicorn|flask|pydantic|gunicorn|requests|numpy|pandas)/i.test(body)) {
    return existingSet.has('requirements.txt') ? pickUnique('requirements', '.txt') : 'requirements.txt';
  }
  if (cleanLang === 'ts' || cleanLang === 'typescript') return pickUnique('app', '.ts');
  if (cleanLang === 'tsx') return pickUnique('App', '.tsx');
  if (cleanLang === 'jsx') return pickUnique('App', '.jsx');
  if (cleanLang === 'java') {
    const classMatch = body.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
    return pickUnique(classMatch?.[1] || 'Main', '.java');
  }
  if (cleanLang === 'c') return pickUnique('main', '.c');
  if (cleanLang === 'cpp' || cleanLang === 'c++' || cleanLang === 'cc') return pickUnique('main', '.cpp');
  if (cleanLang === 'php') return pickUnique('index', '.php');
  if (cleanLang === 'sql') return pickUnique('schema', '.sql');
  if (cleanLang === 'yaml' || cleanLang === 'yml') return pickUnique('config', '.yml');
  if (cleanLang === 'md' || cleanLang === 'markdown') return pickUnique('NOTES', '.md');
  if (cleanLang === 'svg') return pickUnique('graphic', '.svg');
  return '';
}

function hasEscapedJsonLeakInHtml(html: string): boolean {
  const headSlice = html.slice(0, 600);
  if (/(?:<!doctype\s+html|<html)[^>]*\\"/i.test(headSlice)) {
    return true;
  }
  if (/^\s*<!doctype\s+html\\n/i.test(headSlice)) {
    return true;
  }
  return /\\n\s*\\n/.test(headSlice) && /\\"[a-zA-Z-]+\\"/i.test(headSlice);
}

export function detectTruncatedHtmlOrJson(
  raw: string,
  candidateHtml: string,
  finishReason?: string
): { truncated: boolean; reason?: string } {
  const normalizedFinish = (finishReason || '').trim().toUpperCase();
  const isLengthLimitFinish =
    normalizedFinish === 'MAX_TOKENS' || normalizedFinish === 'LENGTH';

  const html = candidateHtml.trim();
  if (html) {
    if (hasEscapedJsonLeakInHtml(html)) {
      return {
        truncated: true,
        reason: 'AI output contained an incomplete escaped JSON HTML string.',
      };
    }

    const startsFullDoc = /<!doctype\s+html|<html[\s>]/i.test(html);
    if (startsFullDoc && !/<\/html>/i.test(html)) {
      return {
        truncated: true,
        reason: isLengthLimitFinish
          ? 'AI response reached token limit before closing </html>.'
          : 'HTML response appears truncated (missing closing </html> tag).',
      };
    }

    const openScripts = (html.match(/<script\b/gi) || []).length;
    const closeScripts = (html.match(/<\/script>/gi) || []).length;
    if (openScripts > closeScripts) {
      return {
        truncated: true,
        reason: 'HTML response appears truncated (unclosed <script> tag).',
      };
    }

    const openStyles = (html.match(/<style\b/gi) || []).length;
    const closeStyles = (html.match(/<\/style>/gi) || []).length;
    if (openStyles > closeStyles) {
      return {
        truncated: true,
        reason: 'HTML response appears truncated (unclosed <style> tag).',
      };
    }
  }

  const trimmedRaw = raw.trim();
  if (trimmedRaw) {
    const looksLikeJsonAttempt =
      trimmedRaw.startsWith('{') || /^```(?:json|jsonc)?\s*\{/i.test(trimmedRaw);
    if (looksLikeJsonAttempt && !tryExtractStructuredJsonObject(trimmedRaw)) {
      return {
        truncated: true,
        reason: isLengthLimitFinish
          ? 'Structured JSON response was cut off at token limit before closing.'
          : 'Structured JSON response is malformed or truncated.',
      };
    }
  }

  if (isLengthLimitFinish && html.length < 120) {
    return {
      truncated: true,
      reason: 'AI generation stopped early due to token limit.',
    };
  }

  return { truncated: false };
}

export function validateProjectFilesBeforeApply(
  files: Partial<GeneratedProjectFiles> | undefined,
  options?: {
    mode?: 'create' | 'refine';
    finishReason?: string;
    rawText?: string;
  }
): ProjectFilesValidationResult {
  if (!files || typeof files !== 'object') {
    return {
      valid: false,
      reason: 'AI response did not produce any workspace files.',
    };
  }

  const indexHtml = typeof files['index.html'] === 'string' ? files['index.html'].trim() : '';
  if (!indexHtml || indexHtml.length < 32) {
    return {
      valid: false,
      reason: 'Generated index.html is empty or too short; existing project files were kept intact.',
    };
  }

  const hasMarkupTags = /<[a-zA-Z!][^>]*>/.test(indexHtml);
  if (!hasMarkupTags) {
    return {
      valid: false,
      reason: 'Generated index.html does not contain valid HTML markup; existing project files were kept intact.',
    };
  }

  const truncation = detectTruncatedHtmlOrJson(
    options?.rawText || '',
    indexHtml,
    options?.finishReason
  );
  if (truncation.truncated) {
    return {
      valid: false,
      truncationDetected: true,
      reason: truncation.reason || 'Generated output was truncated; existing project files were kept intact.',
    };
  }

  return { valid: true };
}

export function parseAiGeneratedResponse(
  rawText: string,
  options?: {
    existingIndexHtml?: string;
    existingCss?: string;
    existingJs?: string;
    existingManifest?: string;
    finishReason?: string;
    ensureMobileViewport?: boolean;
  }
): ParsedAiProjectResult {
  const raw = typeof rawText === 'string' ? rawText : String(rawText ?? '');
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      ok: false,
      files: {},
      bundledHtml: '',
      rawText: raw,
      parseMode: 'empty',
      validationError: 'AI provider returned an empty response.',
    };
  }

  const finalizeResult = (result: ParsedAiProjectResult): ParsedAiProjectResult => {
    if (!result.ok) return result;
    const htmlCandidate =
      (result.files['index.html'] || '').trim() || result.bundledHtml.trim();
    const check = validateProjectFilesBeforeApply(result.files, {
      finishReason: options?.finishReason,
      rawText: result.parseMode === 'raw-html' ? raw : '',
    });
    if (!check.valid) {
      return {
        ok: false,
        files: {},
        bundledHtml: '',
        rawText: raw,
        parseMode: check.truncationDetected ? 'truncated' : 'empty',
        truncationDetected: check.truncationDetected,
        validationError: check.reason,
      };
    }
    if (!htmlCandidate) {
      return {
        ok: false,
        files: {},
        bundledHtml: '',
        rawText: raw,
        parseMode: 'empty',
        validationError: 'Parsed AI output lacked index.html.',
      };
    }

    const sanitizedFiles = sanitizeProjectFilesForHttps(
      result.files as Record<string, string>,
      { appName: result.appName }
    ) as Partial<GeneratedProjectFiles>;
    const sanitizedBundledHtml =
      composeBundledHtmlFromParts(sanitizedFiles) ||
      normalizeRelativeAssetPathsInHtml(result.bundledHtml || sanitizedFiles['index.html'] || '');

    return {
      ...result,
      files: sanitizedFiles,
      bundledHtml: sanitizedBundledHtml,
    };
  };

  // 1) Structured JSON object with optional appName/packageId + web core keys + multi-language extraFiles
  const extractedJson = tryExtractStructuredJsonObject(trimmed);
  if (extractedJson) {
    const jsonObj = extractedJson.fileMap;
    const extractedMeta = {
      ...(extractedJson.appName ? { appName: extractedJson.appName } : {}),
      ...(extractedJson.packageId ? { packageId: extractedJson.packageId } : {}),
    };

    const indexHtml = pickFirstString(jsonObj, [
      'index.html',
      'indexHtml',
      'index_html',
      'html',
    ]);
    const styleCss = pickFirstString(jsonObj, [
      'style.css',
      'styleCss',
      'style_css',
      'styles.css',
      'css',
    ]);
    const scriptJs = pickFirstString(jsonObj, [
      'script.js',
      'scriptJs',
      'script_js',
      'app.js',
      'js',
      'javascript',
    ]);
    const manifestRaw =
      jsonObj['manifest.json'] ??
      jsonObj.manifestJson ??
      jsonObj.manifest_json ??
      jsonObj.manifest;
    const manifestJson = normalizeManifestValue(manifestRaw);
    const extraFiles = extractExtraFilesFromJsonObj(jsonObj);
    const hasExtraFiles = Object.keys(extraFiles).length > 0;

    const safeCss = styleCss.trim() || options?.existingCss?.trim() || '';
    const safeJs = scriptJs.trim() || options?.existingJs?.trim() || '';
    const safeManifest = manifestJson.trim() || options?.existingManifest?.trim() || '';

    if (indexHtml.trim()) {
      const normalizedHtml = ensureHtmlHasStylesAndScript(
        indexHtml,
        safeCss,
        safeJs,
        Boolean(options?.ensureMobileViewport)
      );
      const files: Partial<GeneratedProjectFiles> = {
        'index.html': normalizedHtml,
        ...(safeCss ? { 'style.css': safeCss } : {}),
        ...(safeJs ? { 'script.js': safeJs } : {}),
        ...(safeManifest ? { 'manifest.json': safeManifest } : {}),
        ...extraFiles,
      };
      return finalizeResult({
        ok: true,
        files,
        bundledHtml: composeBundledHtmlFromParts(files) || normalizedHtml,
        rawText: raw,
        parseMode: 'structured-json',
        ...extractedMeta,
      });
    }

    if ((styleCss.trim() || scriptJs.trim() || hasExtraFiles) && options?.existingIndexHtml?.trim()) {
      const normalizedExisting = ensureHtmlHasStylesAndScript(
        options.existingIndexHtml.trim(),
        safeCss,
        safeJs,
        Boolean(options?.ensureMobileViewport)
      );
      const files: Partial<GeneratedProjectFiles> = {
        'index.html': normalizedExisting,
        ...(safeCss ? { 'style.css': safeCss } : {}),
        ...(safeJs ? { 'script.js': safeJs } : {}),
        ...(safeManifest ? { 'manifest.json': safeManifest } : {}),
        ...extraFiles,
      };
      return finalizeResult({
        ok: true,
        files,
        bundledHtml: composeBundledHtmlFromParts(files) || normalizedExisting,
        rawText: raw,
        parseMode: 'structured-json',
        ...extractedMeta,
      });
    }

    if (hasExtraFiles) {
      const companionHtml = buildMultiLanguageCompanionPreviewHtml(extraFiles);
      const files: Partial<GeneratedProjectFiles> = {
        'index.html': companionHtml,
        ...extraFiles,
      };
      return finalizeResult({
        ok: true,
        files,
        bundledHtml: companionHtml,
        rawText: raw,
        parseMode: 'structured-json',
        ...extractedMeta,
      });
    }
  } else {
    const jsonTruncCheck = detectTruncatedHtmlOrJson(trimmed, '', options?.finishReason);
    if (jsonTruncCheck.truncated) {
      return {
        ok: false,
        files: {},
        bundledHtml: '',
        rawText: raw,
        parseMode: 'truncated',
        truncationDetected: true,
        validationError: jsonTruncCheck.reason,
      };
    }
  }

  // 2) Markdown code blocks fallback (web core + multi-language files)
  const fencePattern = /(?:^|\n)([^\n`]{0,120})\n?```([a-zA-Z0-9._+-]*)[ \t]*\n([\s\S]*?)```/g;
  const htmlBlocks: string[] = [];
  const cssBlocks: string[] = [];
  const jsBlocks: string[] = [];
  const manifestBlocks: string[] = [];
  const extraMarkdownFiles: Record<string, string> = {};
  const seenMarkdownNames = new Set<string>(['index.html', 'style.css', 'script.js', 'manifest.json']);

  let fenceMatch: RegExpExecArray | null;
  while ((fenceMatch = fencePattern.exec(raw)) !== null) {
    const labelHint = (fenceMatch[1] || '').toLowerCase();
    const lang = (fenceMatch[2] || '').toLowerCase();
    const body = (fenceMatch[3] || '').trim();
    if (!body) continue;

    const explicitFile = detectExplicitFilenameFromContext(fenceMatch[1] || '', body);

    if (
      lang === 'html' ||
      lang === 'htm' ||
      labelHint.includes('index.html') ||
      (!lang && /<!doctype|<html|<body|<main|<div/i.test(body))
    ) {
      if (explicitFile && explicitFile !== 'index.html' && explicitFile.endsWith('.html')) {
        extraMarkdownFiles[explicitFile] = body;
        seenMarkdownNames.add(explicitFile);
      } else {
        htmlBlocks.push(body);
      }
    } else if (
      lang === 'css' ||
      lang === 'scss' ||
      labelHint.includes('style.css') ||
      labelHint.includes('styles.css')
    ) {
      if (explicitFile && explicitFile !== 'style.css' && (explicitFile.endsWith('.css') || explicitFile.endsWith('.scss'))) {
        extraMarkdownFiles[explicitFile] = body;
        seenMarkdownNames.add(explicitFile);
      } else {
        cssBlocks.push(body);
      }
    } else if (
      lang === 'js' ||
      lang === 'javascript' ||
      labelHint.includes('script.js') ||
      labelHint.includes('app.js')
    ) {
      if (explicitFile && explicitFile !== 'script.js' && !explicitFile.endsWith('app.js')) {
        extraMarkdownFiles[explicitFile] = body;
        seenMarkdownNames.add(explicitFile);
      } else {
        jsBlocks.push(body);
      }
    } else if (lang === 'json' || labelHint.includes('manifest.json')) {
      if (explicitFile && explicitFile !== 'manifest.json') {
        extraMarkdownFiles[explicitFile] = body;
        seenMarkdownNames.add(explicitFile);
      } else if (
        labelHint.includes('manifest') ||
        body.includes('"short_name"') ||
        body.includes('"start_url"') ||
        body.includes('"display"')
      ) {
        manifestBlocks.push(body);
      } else if (explicitFile) {
        extraMarkdownFiles[explicitFile] = body;
        seenMarkdownNames.add(explicitFile);
      }
    } else {
      const targetName =
        explicitFile || defaultFilenameForFenceLang(lang, body, seenMarkdownNames);
      if (targetName) {
        extraMarkdownFiles[targetName] = body;
        seenMarkdownNames.add(targetName);
      }
    }
  }

  const hasExtraMarkdown = Object.keys(extraMarkdownFiles).length > 0;

  if (htmlBlocks.length > 0) {
    const htmlCode = htmlBlocks.join('\n').trim();
    const cssCode = cssBlocks.join('\n\n').trim() || options?.existingCss?.trim() || '';
    const jsCode = jsBlocks.join('\n\n').trim() || options?.existingJs?.trim() || '';
    const manifestCode = manifestBlocks[0]?.trim() || options?.existingManifest?.trim() || '';
    const normalizedHtml = ensureHtmlHasStylesAndScript(
      htmlCode,
      cssCode,
      jsCode,
      Boolean(options?.ensureMobileViewport)
    );
    const files: Partial<GeneratedProjectFiles> = {
      'index.html': normalizedHtml,
      ...(cssCode ? { 'style.css': cssCode } : {}),
      ...(jsCode ? { 'script.js': jsCode } : {}),
      ...(manifestCode ? { 'manifest.json': manifestCode } : {}),
      ...extraMarkdownFiles,
    };
    return finalizeResult({
      ok: true,
      files,
      bundledHtml: composeBundledHtmlFromParts(files) || normalizedHtml,
      rawText: raw,
      parseMode: 'markdown-blocks',
    });
  }

  // 3) Raw HTML document or non-empty HTML fragment fallback
  const extractedHtml = extractRawHtmlDocument(trimmed);
  const looksLikeHtmlDoc = /<!doctype|<html/i.test(extractedHtml);
  const looksLikeHtmlMarkup =
    looksLikeHtmlDoc ||
    /<(head|body|main|section|article|header|footer|nav|aside|div|form|table|canvas|svg|h1|h2|h3|p|ul|ol|button|input|script|style)\b[^>]*>/i.test(
      extractedHtml
    );

  if (extractedHtml && looksLikeHtmlMarkup) {
    const normalizedExtractedHtml = ensureHtmlHasStylesAndScript(
      extractedHtml,
      options?.existingCss?.trim() || '',
      options?.existingJs?.trim() || '',
      Boolean(options?.ensureMobileViewport)
    );
    const files: Partial<GeneratedProjectFiles> = {
      'index.html': normalizedExtractedHtml,
      ...(options?.existingCss?.trim() ? { 'style.css': options.existingCss.trim() } : {}),
      ...(options?.existingJs?.trim() ? { 'script.js': options.existingJs.trim() } : {}),
      ...(options?.existingManifest?.trim() ? { 'manifest.json': options.existingManifest.trim() } : {}),
      ...extraMarkdownFiles,
    };
    return finalizeResult({
      ok: true,
      files,
      bundledHtml: composeBundledHtmlFromParts(files) || normalizedExtractedHtml,
      rawText: raw,
      parseMode: 'raw-html',
    });
  }

  // 4) Markdown multi-language / JS / CSS blocks without HTML
  if ((jsBlocks.length > 0 || cssBlocks.length > 0 || hasExtraMarkdown) && options?.existingIndexHtml?.trim()) {
    const safeCss = cssBlocks.join('\n\n').trim() || options?.existingCss?.trim() || '';
    const safeJs = jsBlocks.join('\n\n').trim() || options?.existingJs?.trim() || '';
    const safeManifest = manifestBlocks[0]?.trim() || options?.existingManifest?.trim() || '';
    const normalizedExisting = ensureHtmlHasStylesAndScript(
      options.existingIndexHtml.trim(),
      safeCss,
      safeJs,
      Boolean(options?.ensureMobileViewport)
    );
    const files: Partial<GeneratedProjectFiles> = {
      'index.html': normalizedExisting,
      ...(safeCss ? { 'style.css': safeCss } : {}),
      ...(safeJs ? { 'script.js': safeJs } : {}),
      ...(safeManifest ? { 'manifest.json': safeManifest } : {}),
      ...extraMarkdownFiles,
    };
    return finalizeResult({
      ok: true,
      files,
      bundledHtml: composeBundledHtmlFromParts(files) || normalizedExisting,
      rawText: raw,
      parseMode: 'markdown-blocks',
    });
  }

  if (hasExtraMarkdown) {
    const companionHtml = buildMultiLanguageCompanionPreviewHtml(extraMarkdownFiles);
    const files: Partial<GeneratedProjectFiles> = {
      'index.html': companionHtml,
      ...extraMarkdownFiles,
    };
    return finalizeResult({
      ok: true,
      files,
      bundledHtml: companionHtml,
      rawText: raw,
      parseMode: 'markdown-blocks',
    });
  }

  const looksLikeRawJs =
    /\b(document\.|window\.|addEventListener|querySelector|const\s+\w+\s*=|let\s+\w+\s*=|function\s+\w+\s*\()/.test(
      trimmed
    );
  if (looksLikeRawJs && options?.existingIndexHtml?.trim()) {
    const cleanedJs = trimmed
      .replace(/^```(?:js|javascript)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const files: Partial<GeneratedProjectFiles> = {
      'index.html': options.existingIndexHtml.trim(),
      'script.js': cleanedJs,
    };
    return finalizeResult({
      ok: true,
      files,
      bundledHtml: composeBundledHtmlFromParts(files) || options.existingIndexHtml.trim(),
      rawText: raw,
      parseMode: 'raw-js-refine',
    });
  }

  return {
    ok: false,
    files: {},
    bundledHtml: '',
    rawText: raw,
    parseMode: 'empty',
    validationError: 'AI response did not match a valid HTML, JSON, or code block format.',
  };
}
