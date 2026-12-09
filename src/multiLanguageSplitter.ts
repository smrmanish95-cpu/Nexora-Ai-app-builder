import {
  detectLanguageFromFilename,
  extractFileExtension,
  getLanguageMetadataById,
  type SupportedLanguageId,
} from './languageSupport';
import type { ProjectFiles } from './templates';

export interface SplitFileEntry {
  filename: string;
  content: string;
  languageId: SupportedLanguageId;
  languageLabel: string;
  shortBadge: string;
  detectionSource: 'fence' | 'header' | 'html-bundle' | 'syntax' | 'extension' | 'fallback';
}

export interface MultiLanguageSplitResult {
  files: ProjectFiles;
  entries: SplitFileEntry[];
  detectedLanguages: string[];
  primaryFile: string;
  unclassifiedFile: string | null;
  wasSplit: boolean;
  summaryMessage: string;
}

const FENCE_LANG_ALIASES: Record<string, SupportedLanguageId> = {
  html: 'html',
  htm: 'html',
  xhtml: 'html',
  css: 'css',
  scss: 'scss',
  sass: 'scss',
  less: 'less',
  js: 'javascript',
  javascript: 'javascript',
  node: 'javascript',
  nodejs: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  jsx: 'jsx',
  ts: 'typescript',
  typescript: 'typescript',
  mts: 'typescript',
  cts: 'typescript',
  tsx: 'tsx',
  vue: 'vue',
  svelte: 'svelte',
  json: 'json',
  jsonc: 'json',
  py: 'python',
  python: 'python',
  python3: 'python',
  java: 'java',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  'c++': 'cpp',
  cxx: 'cpp',
  cc: 'cpp',
  hpp: 'cpp',
  hh: 'cpp',
  cs: 'csharp',
  csharp: 'csharp',
  'c#': 'csharp',
  go: 'go',
  golang: 'go',
  rs: 'rust',
  rust: 'rust',
  rb: 'ruby',
  ruby: 'ruby',
  kt: 'kotlin',
  kts: 'kotlin',
  kotlin: 'kotlin',
  swift: 'swift',
  dart: 'dart',
  php: 'php',
  sql: 'sql',
  postgres: 'sql',
  postgresql: 'sql',
  mysql: 'sql',
  sqlite: 'sql',
  yml: 'yaml',
  yaml: 'yaml',
  xml: 'xml',
  md: 'markdown',
  markdown: 'markdown',
  mdx: 'markdown',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  shell: 'shell',
  ps1: 'powershell',
  powershell: 'powershell',
  pwsh: 'powershell',
  bat: 'batch',
  cmd: 'batch',
  batch: 'batch',
  dockerfile: 'dockerfile',
  docker: 'dockerfile',
  env: 'dotenv',
  dotenv: 'dotenv',
  toml: 'toml',
  ini: 'ini',
  conf: 'ini',
  properties: 'ini',
  svg: 'svg',
  txt: 'text',
  text: 'text',
  plaintext: 'text',
};

const KNOWN_EXT_SET = new Set([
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

function isKnownImportedFilename(candidate: string): boolean {
  if (!candidate) return false;
  const base = (candidate.split('/').pop() || candidate).trim().toLowerCase();
  if (
    base === 'dockerfile' ||
    base.startsWith('dockerfile.') ||
    base === '.env' ||
    base.startsWith('.env.') ||
    base === '.gitignore' ||
    base === '.dockerignore' ||
    base === 'makefile'
  ) {
    return true;
  }
  return KNOWN_EXT_SET.has(extractFileExtension(candidate));
}

const DEFAULT_FILENAMES: Record<SupportedLanguageId, string> = {
  html: 'index.html',
  css: 'style.css',
  scss: 'styles.scss',
  less: 'styles.less',
  javascript: 'script.js',
  jsx: 'Component.jsx',
  typescript: 'app.ts',
  tsx: 'App.tsx',
  vue: 'App.vue',
  svelte: 'App.svelte',
  json: 'data.json',
  python: 'main.py',
  java: 'Main.java',
  c: 'main.c',
  cpp: 'main.cpp',
  csharp: 'Program.cs',
  go: 'main.go',
  rust: 'src/main.rs',
  ruby: 'app.rb',
  kotlin: 'Main.kt',
  swift: 'main.swift',
  dart: 'main.dart',
  php: 'index.php',
  sql: 'query.sql',
  yaml: 'config.yml',
  xml: 'config.xml',
  markdown: 'NOTES.md',
  shell: 'script.sh',
  powershell: 'script.ps1',
  batch: 'script.bat',
  dockerfile: 'Dockerfile',
  dotenv: '.env.example',
  toml: 'config.toml',
  ini: 'settings.ini',
  svg: 'graphic.svg',
  image: 'asset.png',
  text: 'import-notes.txt',
};

function getDisplayMeta(langId: SupportedLanguageId): { label: string; shortBadge: string } {
  const meta = getLanguageMetadataById(langId);
  return { label: meta.label, shortBadge: meta.shortBadge };
}

export function sanitizeImportedFilename(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\\/g, '/')
    .replace(/^(\.\/)+/, '')
    .replace(/^\/+/, '');
  const segments = cleaned
    .split('/')
    .map((s) => s.trim().replace(/[<>:"|?*\x00-\x1f]/g, ''))
    .filter((s) => Boolean(s) && s !== '.' && s !== '..');
  return segments.join('/');
}

function inferDefaultFilenameForBlock(
  langId: SupportedLanguageId,
  content: string
): string {
  if (langId === 'java') {
    const classMatch = content.match(
      /\b(?:public\s+)?(?:final\s+|abstract\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)\b/
    );
    if (classMatch?.[1]) {
      return `${classMatch[1]}.java`;
    }
    return 'Main.java';
  }
  if (langId === 'json') {
    try {
      const parsed = JSON.parse(content.trim());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        if ('short_name' in parsed || 'start_url' in parsed || 'icons' in parsed) {
          return 'manifest.json';
        }
        if ('dependencies' in parsed || 'scripts' in parsed) {
          return 'package.json';
        }
      }
    } catch {
      // ignore invalid json heuristic
    }
    return 'data.json';
  }
  if (langId === 'tsx') {
    const compMatch = content.match(
      /\bexport\s+(?:default\s+)?(?:function|const|class)\s+([A-Z][A-Za-z0-9_]*)\b/
    );
    if (compMatch?.[1]) {
      return `${compMatch[1]}.tsx`;
    }
    return 'App.tsx';
  }
  if (langId === 'javascript') {
    if (
      /\brequire\s*\(\s*['"](?:http|https|express|fs|path|node:|pg|mysql)['"]\s*\)/.test(
        content
      ) ||
      /\bhttp\.createServer\s*\(/.test(content) ||
      /\bapp\.listen\s*\(/.test(content)
    ) {
      return 'server.js';
    }
    return 'script.js';
  }
  return DEFAULT_FILENAMES[langId] || 'snippet.txt';
}

export function inferLanguageFromContent(content: string): SupportedLanguageId {
  const trimmed = content.trim();
  if (!trimmed) return 'text';

  if (/^<\?xml\b/i.test(trimmed)) {
    return 'xml';
  }
  if (/^<!DOCTYPE\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    return 'html';
  }
  if (/^<svg[\s>]/i.test(trimmed) && /<\/svg>\s*$/i.test(trimmed)) {
    return 'svg';
  }
  if (/^<template\b[^>]*>[\s\S]*<\/template>/i.test(trimmed) && /<script\b/i.test(trimmed)) {
    return 'vue';
  }
  if (/^<\?php\b/i.test(trimmed)) {
    return 'php';
  }
  if (/^#!\s*\/(?:usr\/)?bin\/(?:env\s+)?(?:ba|z)?sh\b/m.test(trimmed)) {
    return 'shell';
  }
  if (/^FROM\s+\S+/m.test(trimmed) && /^(?:RUN|WORKDIR|COPY|CMD|EXPOSE|ENTRYPOINT)\s+/m.test(trimmed)) {
    return 'dockerfile';
  }

  // JSON check
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']'))
  ) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      // Not strict JSON; continue checking CSS/JS/etc.
    }
  }

  // Go check
  if (/^package\s+[a-z_][a-zA-Z0-9_]*\b/m.test(trimmed) && /\bfunc\s+[a-zA-Z_][a-zA-Z0-9_]*\s*\(/.test(trimmed)) {
    return 'go';
  }

  // Rust check
  if (/\bfn\s+main\s*\(\s*\)/.test(trimmed) || (/\blet\s+mut\b/.test(trimmed) && /\bprintln!\s*\(/.test(trimmed))) {
    return 'rust';
  }

  // C# check
  if (/\busing\s+System\b/.test(trimmed) && /\bnamespace\s+[A-Z][A-Za-z0-9_.]+/.test(trimmed)) {
    return 'csharp';
  }

  // Kotlin / Swift / Dart / Ruby checks
  if (/\bfun\s+[a-zA-Z_][a-zA-Z0-9_]*\s*\(/.test(trimmed) && /\b(?:val|var|data\s+class)\b/.test(trimmed)) {
    return 'kotlin';
  }
  if (/\bimport\s+Foundation\b/.test(trimmed) || (/\bstruct\s+[A-Z]/.test(trimmed) && /\blet\s+\w+\s*:/.test(trimmed))) {
    return 'swift';
  }
  if (/\bvoid\s+main\s*\(\s*\)/.test(trimmed) && /\b(?:final|const|Widget|Future<)\b/.test(trimmed)) {
    return 'dart';
  }
  if (/^def\s+[a-z_][a-zA-Z0-9_?!]*\b/m.test(trimmed) && /\bend\s*$/m.test(trimmed)) {
    return 'ruby';
  }

  // HTML fragment check
  if (
    /<(?:head|body|main|section|header|footer|div|form|table|h[1-6]|script|style)\b[^>]*>/i.test(
      trimmed
    ) &&
    /<\/[a-zA-Z0-9-]+>/.test(trimmed) &&
    !/\bexport\s+(?:default\s+)?(?:function|const)\b/.test(trimmed) &&
    !/\breturn\s*\(\s*</.test(trimmed)
  ) {
    return 'html';
  }

  // TSX / JSX check
  if (
    (/\bimport\s+React\b/.test(trimmed) || /\bfrom\s+['"]react['"]/.test(trimmed)) &&
    /<[A-Za-z][A-Za-z0-9.]*[\s/>]/.test(trimmed)
  ) {
    return 'tsx';
  }
  if (
    /\b(?:export\s+)?(?:function|const)\s+[A-Z][A-Za-z0-9_]*[\s\S]*\breturn\s*\(\s*<[a-zA-Z]/.test(
      trimmed
    )
  ) {
    return 'tsx';
  }

  // Java check
  if (
    /\bpublic\s+(?:final\s+|abstract\s+)?class\s+[A-Z][A-Za-z0-9_]*/.test(trimmed) ||
    /\bpublic\s+static\s+void\s+main\s*\(/.test(trimmed) ||
    /\bSystem\.out\.print/.test(trimmed)
  ) {
    return 'java';
  }

  // C / C++ check
  if (/#include\s*<[^>]+>/.test(trimmed) || /#include\s*"[^"]+"/.test(trimmed)) {
    if (
      /\b(?:iostream|vector|string|map|unordered_map|std::|cout|cin|namespace\s+std|template\s*<)\b/.test(
        trimmed
      )
    ) {
      return 'cpp';
    }
    return 'c';
  }

  // SQL check
  if (
    /(?:^|\n)\s*(?:CREATE\s+(?:TABLE|DATABASE|INDEX|VIEW|POLICY)|ALTER\s+TABLE|DROP\s+TABLE|SELECT\s+[\s\S]+?\s+FROM\b|INSERT\s+INTO\b|UPDATE\s+\S+\s+SET\b|DELETE\s+FROM\b)/i.test(
      trimmed
    ) &&
    !/\b(?:function|const|def|public\s+class)\b/.test(trimmed)
  ) {
    return 'sql';
  }

  // Python check
  if (
    /(?:^|\n)\s*(?:def\s+[a-zA-Z_][a-zA-Z0-9_]*\s*\([^)]*\)\s*(?:->\s*[^:]+)?\s*:|from\s+[a-zA-Z0-9_.]+\s+import\s+|if\s+__name__\s*==\s*['"]__main__['"]\s*:|@(?:dataclass|staticmethod|classmethod|property)\b)/.test(
      trimmed
    ) ||
    (/(?:^|\n)\s*class\s+[A-Za-z_][A-Za-z0-9_]*(?:\([^)]*\))?\s*:/.test(trimmed) &&
      !/\{/.test(trimmed))
  ) {
    return 'python';
  }

  // CSS / SCSS check
  if (
    /(?:^|\n)\s*(?::root|@media|@keyframes|@import\s+url|\*|body|html|[.#]?[a-zA-Z_-][a-zA-Z0-9_-]*(?:\s*,\s*[.#]?[a-zA-Z_-][a-zA-Z0-9_-]*)*)\s*\{[\s\S]*?[a-z-]+\s*:\s*[^;{}]+;/.test(
      trimmed
    ) &&
    !/\b(?:function|const|let|var|import|export|class|return)\b/.test(trimmed)
  ) {
    return /^\$[a-zA-Z_-]+\s*:/.test(trimmed) ? 'scss' : 'css';
  }

  // TypeScript check
  if (
    /(?:^|\n)\s*(?:export\s+)?(?:interface|type|enum)\s+[A-Z][A-Za-z0-9_]*/.test(trimmed) ||
    /:\s*(?:string|number|boolean|unknown|never|Record<|Promise<|Array<)\b/.test(trimmed)
  ) {
    return 'typescript';
  }

  // JavaScript check
  if (
    /\b(?:const|let|var|function|async\s+function|export\s+(?:default|function|const)|import\s+.*\s+from)\b/.test(
      trimmed
    ) ||
    /\b(?:document\.querySelector|document\.getElementById|window\.addEventListener|console\.log|addEventListener)\b/.test(
      trimmed
    )
  ) {
    return 'javascript';
  }

  // Dotenv check
  const envLines = trimmed
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  if (
    envLines.length >= 2 &&
    envLines.every((l) => /^[A-Z][A-Z0-9_]*=/.test(l))
  ) {
    return 'dotenv';
  }

  // YAML check
  const nonEmptyLines = trimmed
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
  if (
    nonEmptyLines.length >= 2 &&
    nonEmptyLines.every(
      (l) => /^[a-zA-Z0-9_.-]+\s*:\s*.*$/.test(l) || /^-\s+/.test(l)
    ) &&
    !/[;{}]/.test(trimmed)
  ) {
    return 'yaml';
  }

  // Markdown check
  if (
    /(?:^|\n)\s*#{1,4}\s+\S+/.test(trimmed) &&
    (/(?:^|\n)\s*[-*]\s+\S+/.test(trimmed) || /```/.test(trimmed))
  ) {
    return 'markdown';
  }

  return 'text';
}

interface ParsedHeaderHint {
  filename?: string;
  languageId?: SupportedLanguageId;
}

function parseHeaderHintLine(line: string): ParsedHeaderHint | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  if (/^#include\b/i.test(trimmed) || /^(?:import|from|export|const|let|var|function|def|class)\b/.test(trimmed)) {
    return null;
  }

  // Ignore plain prose sentences
  if (trimmed.length > 120) return null;

  // 1. Explicit filename with recognized extension inside comment / heading / divider / label
  const fileMatch = trimmed.match(
    /^(?:\/\/+|#+|<!--+|\/\*+|--+|={2,}|-{2,}|\[|\*\*|__)?\s*(?:={2,}|-{2,})?\s*(?:file(?:name)?\s*[:=]\s*)?[`"']?([A-Za-z0-9_./-]+(?:\.[a-zA-Z0-9]{1,12})?)[`"']?\s*(?:={2,}|-{2,}|-->|\*+\/|\]|\*\*|__)?\s*:?\s*$/i
  );
  if (fileMatch?.[1]) {
    const candidate = sanitizeImportedFilename(fileMatch[1]);
    if (candidate && isKnownImportedFilename(candidate)) {
      const meta = detectLanguageFromFilename(candidate);
      return { filename: candidate, languageId: meta.id };
    }
  }

  // 2. Explicit language section header (requires divider, comment marker, bracket, or Markdown heading)
  const isMarkedHeader =
    /^(?:#{1,6}\s+|\/\/\s*={2,}|\/\/\s*-{2,}|\/\/\s*(?:file|section)\b|\/\*\s*|<!--\s*|#\s*={2,}|#\s*-{2,}|--\s*={2,}|--\s*-{2,}|={3,}|-{3,}|\[)/i.test(
      trimmed
    ) || /(?:={3,}|-{3,}|-->|\*\/|\])$/.test(trimmed);

  if (isMarkedHeader) {
    const langMatch = trimmed.match(
      /(?:HTML5?|CSS3?|SCSS|LESS|JavaScript|JSX|JS|TypeScript|TSX|TS|Vue|Svelte|Python|PY|Java|C#|CSharp|Rust|Golang|Go|Ruby|Kotlin|Swift|Dart|C\+\+|CPP|PHP|SQL|YAML|JSON|XML|Markdown|Bash|Shell|PowerShell|Batch|Dockerfile|TOML|INI)/i
    );
    if (langMatch) {
      const token = langMatch[0].toLowerCase().replace(/^html5$/, 'html').replace(/^css3$/, 'css');
      const mapped = FENCE_LANG_ALIASES[token];
      if (mapped && mapped !== 'text') {
        return { languageId: mapped };
      }
    }
  }

  return null;
}

function makeUniqueFilename(
  desired: string,
  usedFilenames: Set<string>
): string {
  const clean = sanitizeImportedFilename(desired) || 'file.txt';
  if (!usedFilenames.has(clean)) {
    usedFilenames.add(clean);
    return clean;
  }
  const dotIdx = clean.lastIndexOf('.');
  const stem = dotIdx > 0 ? clean.slice(0, dotIdx) : clean;
  const ext = dotIdx > 0 ? clean.slice(dotIdx) : '';
  let counter = 2;
  while (usedFilenames.has(`${stem}_${counter}${ext}`)) {
    counter += 1;
  }
  const nextName = `${stem}_${counter}${ext}`;
  usedFilenames.add(nextName);
  return nextName;
}

interface RawExtractedBlock {
  filename?: string;
  languageId: SupportedLanguageId;
  content: string;
  detectionSource: SplitFileEntry['detectionSource'];
}

function extractFencedCodeBlocks(normalizedText: string): {
  blocks: RawExtractedBlock[];
  unclassified: string;
} {
  const lines = normalizedText.split('\n');
  const blocks: RawExtractedBlock[] = [];
  const unclassifiedLines: string[] = [];

  let inFence = false;
  let fenceMarker = '```';
  let currentLangToken = '';
  let currentFilename: string | undefined;
  let currentCodeLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!inFence) {
      const openMatch = trimmed.match(/^(```+|~~~+)\s*([^\s`~]*)(?:\s+(.*))?$/);
      if (openMatch) {
        inFence = true;
        fenceMarker = openMatch[1];
        const rawSpec = (openMatch[2] || '').trim();
        const extraMeta = (openMatch[3] || '').trim();

        currentLangToken = '';
        currentFilename = undefined;

        if (rawSpec) {
          // Handle patterns like ```python:main.py or ```js or ```main.py
          const colonIdx = rawSpec.indexOf(':');
          if (colonIdx > 0) {
            currentLangToken = rawSpec.slice(0, colonIdx).toLowerCase();
            const candidateFile = sanitizeImportedFilename(rawSpec.slice(colonIdx + 1));
            if (isKnownImportedFilename(candidateFile)) {
              currentFilename = candidateFile;
            }
          } else if (isKnownImportedFilename(rawSpec)) {
            currentFilename = sanitizeImportedFilename(rawSpec);
            currentLangToken = detectLanguageFromFilename(currentFilename).id;
          } else {
            currentLangToken = rawSpec.toLowerCase();
          }
        }

        if (!currentFilename && extraMeta) {
          const metaFileMatch = extraMeta.match(
            /(?:file(?:name)?=|title=)?["'`]?([A-Za-z0-9_./-]+(?:\.[a-zA-Z0-9]{1,12})?)["'`]?/i
          );
          if (metaFileMatch?.[1]) {
            const candidateFile = sanitizeImportedFilename(metaFileMatch[1]);
            if (isKnownImportedFilename(candidateFile)) {
              currentFilename = candidateFile;
            }
          }
        }

        // Check preceding non-empty unclassified line for a section/file header
        let checkIdx = unclassifiedLines.length - 1;
        while (checkIdx >= 0 && !unclassifiedLines[checkIdx].trim()) {
          checkIdx -= 1;
        }
        if (checkIdx >= 0) {
          const prevHint = parseHeaderHintLine(unclassifiedLines[checkIdx]);
          if (prevHint) {
            if (!currentFilename && prevHint.filename) {
              currentFilename = prevHint.filename;
            }
            if (!currentLangToken && prevHint.languageId) {
              currentLangToken = prevHint.languageId;
            }
            unclassifiedLines.splice(checkIdx);
          }
        }

        currentCodeLines = [];
        continue;
      }

      unclassifiedLines.push(line);
      continue;
    }

    // Check closing fence
    const closePattern = new RegExp(`^${fenceMarker[0]}{${fenceMarker.length},}\\s*$`);
    if (closePattern.test(trimmed)) {
      const code = currentCodeLines.join('\n').trimEnd();
      if (code.trim()) {
        const mappedFromToken = currentLangToken
          ? FENCE_LANG_ALIASES[currentLangToken] ||
            (detectLanguageFromFilename(`file.${currentLangToken}`).id !== 'text'
              ? detectLanguageFromFilename(`file.${currentLangToken}`).id
              : undefined)
          : undefined;
        const mappedFromFile = currentFilename
          ? detectLanguageFromFilename(currentFilename).id
          : undefined;
        const detectedLang =
          mappedFromFile && mappedFromFile !== 'text'
            ? mappedFromFile
            : mappedFromToken && mappedFromToken !== 'text'
              ? mappedFromToken
              : inferLanguageFromContent(code);

        blocks.push({
          filename: currentFilename,
          languageId: detectedLang,
          content: `${code}\n`,
          detectionSource: 'fence',
        });
      }
      inFence = false;
      currentCodeLines = [];
      currentFilename = undefined;
      currentLangToken = '';
      continue;
    }

    currentCodeLines.push(line);
  }

  // Handle unclosed trailing fence cleanly without dropping code
  if (inFence && currentCodeLines.length > 0) {
    const code = currentCodeLines.join('\n').trimEnd();
    if (code.trim()) {
      const mappedFromToken = currentLangToken
        ? FENCE_LANG_ALIASES[currentLangToken]
        : undefined;
      const detectedLang =
        mappedFromToken && mappedFromToken !== 'text'
          ? mappedFromToken
          : inferLanguageFromContent(code);
      blocks.push({
        filename: currentFilename,
        languageId: detectedLang,
        content: `${code}\n`,
        detectionSource: 'fence',
      });
    }
  }

  const remaining = unclassifiedLines
    .filter((l) => !/^[-=_*]{3,}$/.test(l.trim()))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { blocks, unclassified: remaining };
}

function extractHeaderDelimitedBlocks(normalizedText: string): {
  blocks: RawExtractedBlock[];
  unclassified: string;
} {
  const lines = normalizedText.split('\n');
  const sections: Array<{
    hint: ParsedHeaderHint | null;
    lines: string[];
  }> = [{ hint: null, lines: [] }];

  let headerCount = 0;

  for (const line of lines) {
    const hint = parseHeaderHintLine(line);
    if (hint) {
      headerCount += 1;
      sections.push({ hint, lines: [] });
      continue;
    }
    sections[sections.length - 1].lines.push(line);
  }

  if (headerCount === 0) {
    return { blocks: [], unclassified: normalizedText.trim() };
  }

  const blocks: RawExtractedBlock[] = [];
  const leadingUnclassified = sections[0].lines.join('\n').trim();

  for (let i = 1; i < sections.length; i++) {
    const sec = sections[i];
    const body = sec.lines.join('\n').trim();
    if (!body) continue;
    const langFromFile = sec.hint?.filename
      ? detectLanguageFromFilename(sec.hint.filename).id
      : undefined;
    const langId =
      langFromFile && langFromFile !== 'text'
        ? langFromFile
        : sec.hint?.languageId && sec.hint.languageId !== 'text'
          ? sec.hint.languageId
          : inferLanguageFromContent(body);

    blocks.push({
      filename: sec.hint?.filename,
      languageId: langId,
      content: `${body}\n`,
      detectionSource: 'header',
    });
  }

  return { blocks, unclassified: leadingUnclassified };
}

function extractBundledHtmlBlocks(
  htmlInput: string,
  explicitHtmlFilename?: string
): RawExtractedBlock[] | null {
  const trimmed = htmlInput.trim();
  const hasHtmlDoc =
    /<!DOCTYPE\s+html/i.test(trimmed) ||
    (/<html\b/i.test(trimmed) && /<\/html>/i.test(trimmed));
  const hasEmbeddedAssets =
    /<style\b[^>]*>[\s\S]+?<\/style>/i.test(trimmed) ||
    /<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]+?<\/script>/i.test(trimmed);

  if (!hasHtmlDoc && !hasEmbeddedAssets) return null;

  const styles: string[] = [];
  const classicScripts: string[] = [];
  const moduleScripts: string[] = [];

  let cleanedHtml = trimmed.replace(
    /<style\b[^>]*>([\s\S]*?)<\/style>/gi,
    (_m, css) => {
      const code = String(css ?? '').trim();
      if (code) styles.push(code);
      return '';
    }
  );

  cleanedHtml = cleanedHtml.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (fullMatch, attrs, js) => {
      const attrStr = String(attrs ?? '');
      if (
        /\bsrc\s*=/i.test(attrStr) ||
        /type\s*=\s*["'](?:importmap|application\/ld\+json|application\/json)["']/i.test(
          attrStr
        )
      ) {
        return fullMatch;
      }
      const code = String(js ?? '').trim();
      if (!code) return '';
      if (/type\s*=\s*["']module["']/i.test(attrStr)) {
        moduleScripts.push(code);
      } else {
        classicScripts.push(code);
      }
      return '';
    }
  );

  cleanedHtml = cleanedHtml.replace(/\n{3,}/g, '\n\n').trim();

  if (styles.length > 0 && !/href\s*=\s*["'](?:\.\/)?style\.css["']/i.test(cleanedHtml)) {
    if (/<\/head>/i.test(cleanedHtml)) {
      cleanedHtml = cleanedHtml.replace(
        /<\/head>/i,
        '  <link rel="stylesheet" href="style.css" />\n</head>'
      );
    } else {
      cleanedHtml = `<link rel="stylesheet" href="style.css" />\n${cleanedHtml}`;
    }
  }

  const allScripts = [...moduleScripts, ...classicScripts];
  if (
    allScripts.length > 0 &&
    !/src\s*=\s*["'](?:\.\/)?script\.js["']/i.test(cleanedHtml)
  ) {
    const scriptTag =
      moduleScripts.length > 0
        ? '  <script type="module" src="script.js"></script>\n'
        : '  <script src="script.js"></script>\n';
    if (/<\/body>/i.test(cleanedHtml)) {
      cleanedHtml = cleanedHtml.replace(/<\/body>/i, `${scriptTag}</body>`);
    } else {
      cleanedHtml = `${cleanedHtml}\n${scriptTag.trim()}`;
    }
  }

  const blocks: RawExtractedBlock[] = [
    {
      filename: explicitHtmlFilename || 'index.html',
      languageId: 'html',
      content: `${cleanedHtml}\n`,
      detectionSource: 'html-bundle',
    },
  ];

  if (styles.length > 0) {
    blocks.push({
      filename: 'style.css',
      languageId: 'css',
      content: `${styles.join('\n\n')}\n`,
      detectionSource: 'html-bundle',
    });
  }

  if (allScripts.length > 0) {
    blocks.push({
      filename: 'script.js',
      languageId: 'javascript',
      content: `${allScripts.join('\n\n')}\n`,
      detectionSource: 'html-bundle',
    });
  }

  return blocks.length > 1 ? blocks : null;
}

function detectSyntaxTransitionLanguage(
  line: string,
  nextLines: string[]
): SupportedLanguageId | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  if (/^<!DOCTYPE\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) {
    return 'html';
  }
  if (/^<\?php\b/i.test(trimmed)) {
    return 'php';
  }
  if (/^#include\s*<[^>]+>/.test(trimmed) || /^#include\s*"[^"]+"/.test(trimmed)) {
    const lookahead = [trimmed, ...nextLines.slice(0, 12)].join('\n');
    return /\b(?:iostream|vector|string|std::|cout|cin|namespace\s+std)\b/.test(lookahead)
      ? 'cpp'
      : 'c';
  }
  if (/^(?:public\s+)?(?:final\s+|abstract\s+)?class\s+[A-Z][A-Za-z0-9_]*\s*(?:extends|implements|\{)/.test(trimmed)) {
    return 'java';
  }
  if (/^(?:def\s+[a-zA-Z_][a-zA-Z0-9_]*\s*\([^)]*\)\s*(?:->\s*[^:]+)?\s*:|from\s+[a-zA-Z0-9_.]+\s+import\s+|if\s+__name__\s*==\s*['"]__main__['"]\s*:)/.test(trimmed)) {
    return 'python';
  }
  if (
    /^(?:CREATE\s+(?:TABLE|DATABASE|INDEX|VIEW)|ALTER\s+TABLE|DROP\s+TABLE|SELECT\s+.+\s+FROM\b|INSERT\s+INTO\b|UPDATE\s+\S+\s+SET\b|DELETE\s+FROM\b)/i.test(
      trimmed
    )
  ) {
    return 'sql';
  }
  if (/^(?:export\s+)?(?:interface|type|enum)\s+[A-Z][A-Za-z0-9_]*/.test(trimmed)) {
    return 'typescript';
  }
  if (
    /^(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+[a-zA-Z_$][a-zA-Z0-9_$]*\s*\(/.test(
      trimmed
    ) ||
    /^(?:const|let|var)\s+[a-zA-Z_$][a-zA-Z0-9_$]*\s*=/.test(trimmed)
  ) {
    const lookahead = [trimmed, ...nextLines.slice(0, 8)].join('\n');
    if (/:\s*(?:string|number|boolean|unknown|Record<|Promise<)/.test(lookahead)) {
      return 'typescript';
    }
    return 'javascript';
  }
  if (/^(?::root|@media|@keyframes|body|html|\*\s*\{|[.#][a-zA-Z_-][a-zA-Z0-9_-]*)\s*\{?\s*$/.test(trimmed)) {
    const lookahead = [trimmed, ...nextLines.slice(0, 6)].join('\n');
    if (/\{[\s\S]*?[a-z-]+\s*:\s*[^;{}]+;/.test(lookahead)) {
      return 'css';
    }
  }
  if (trimmed === '{' || trimmed === '[') {
    // Check if an upcoming closed JSON block parses cleanly
    let depth = 0;
    const collected: string[] = [];
    for (const candidate of [line, ...nextLines.slice(0, 60)]) {
      collected.push(candidate);
      for (const ch of candidate) {
        if (ch === '{' || ch === '[') depth += 1;
        if (ch === '}' || ch === ']') depth -= 1;
      }
      if (depth === 0 && collected.length > 0) {
        try {
          JSON.parse(collected.join('\n'));
          return 'json';
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

function extractSyntaxHeuristicBlocks(normalizedText: string): {
  blocks: RawExtractedBlock[];
  unclassified: string;
} {
  const lines = normalizedText.split('\n');
  const rawSegments: Array<{ lang: SupportedLanguageId; lines: string[] }> = [];

  let currentLang: SupportedLanguageId | null = null;
  let currentLines: string[] = [];
  let braceDepth = 0;
  let insideHtmlDoc = false;

  const flushCurrent = () => {
    const text = currentLines.join('\n').trim();
    if (!text) {
      currentLines = [];
      return;
    }
    const finalLang = currentLang ?? inferLanguageFromContent(text);
    rawSegments.push({ lang: finalLang, lines: [text] });
    currentLines = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (insideHtmlDoc) {
      currentLines.push(line);
      if (/<\/html>/i.test(trimmed)) {
        insideHtmlDoc = false;
        flushCurrent();
        currentLang = null;
      }
      continue;
    }

    const canStartNewSection =
      braceDepth === 0 &&
      (currentLines.length === 0 ||
        !lines[i - 1]?.trim() ||
        /^<\/html>/i.test(lines[i - 1]?.trim() || ''));

    if (canStartNewSection) {
      const transitionLang = detectSyntaxTransitionLanguage(line, lines.slice(i + 1));
      if (transitionLang && transitionLang !== currentLang) {
        if (currentLines.length > 0) {
          flushCurrent();
        }
        currentLang = transitionLang;
        if (transitionLang === 'html' && /^<!DOCTYPE|^<html/i.test(trimmed)) {
          insideHtmlDoc = true;
        }
      }
    }

    currentLines.push(line);

    if (currentLang && currentLang !== 'python' && currentLang !== 'html') {
      const noStrings = line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '');
      for (const ch of noStrings) {
        if (ch === '{') braceDepth += 1;
        if (ch === '}') braceDepth = Math.max(0, braceDepth - 1);
      }
    }
  }

  flushCurrent();

  const distinctCodeLangs = new Set(
    rawSegments.map((s) => s.lang).filter((l) => l !== 'text' && l !== 'markdown')
  );

  if (distinctCodeLangs.size < 2) {
    return { blocks: [], unclassified: normalizedText.trim() };
  }

  const blocks: RawExtractedBlock[] = [];
  const unclassifiedParts: string[] = [];

  for (const seg of rawSegments) {
    const body = seg.lines.join('\n').trim();
    if (!body) continue;
    if (seg.lang === 'text') {
      unclassifiedParts.push(body);
    } else {
      blocks.push({
        languageId: seg.lang,
        content: `${body}\n`,
        detectionSource: 'syntax',
      });
    }
  }

  return {
    blocks,
    unclassified: unclassifiedParts.join('\n\n').trim(),
  };
}

function choosePrimaryFocusFile(entries: SplitFileEntry[]): string {
  if (entries.length === 0) return 'index.html';
  const codeEntries = entries.filter((e) => e.detectionSource !== 'fallback');
  const pool = codeEntries.length > 0 ? codeEntries : entries;

  const htmlEntry = pool.find((e) => e.languageId === 'html');
  if (htmlEntry) return htmlEntry.filename;

  const priorityOrder: SupportedLanguageId[] = [
    'tsx',
    'typescript',
    'python',
    'java',
    'javascript',
    'sql',
    'php',
    'cpp',
    'c',
    'css',
    'json',
    'yaml',
    'markdown',
  ];

  for (const langId of priorityOrder) {
    const found = pool.find((e) => e.languageId === langId);
    if (found) return found.filename;
  }

  return pool[0].filename;
}

export function splitCombinedSingleFile(
  rawContent: string,
  importedFilename = 'bundle.txt'
): MultiLanguageSplitResult {
  const normalized = rawContent.replace(/\r\n/g, '\n');
  const cleanSourceName = sanitizeImportedFilename(importedFilename) || 'bundle.txt';
  const sourceExt = extractFileExtension(cleanSourceName);
  const sourceLangMeta = detectLanguageFromFilename(cleanSourceName);

  let rawBlocks: RawExtractedBlock[] = [];
  let remainingUnclassified = '';

  // Pass 1: Fenced code blocks (```html, ```css, ```py, ```sql, ```java, etc.)
  const fenced = extractFencedCodeBlocks(normalized);
  if (fenced.blocks.length >= 1) {
    rawBlocks = fenced.blocks;
    remainingUnclassified = fenced.unclassified;

    // Also inspect remaining text in case it contains header-delimited blocks or an HTML bundle
    if (remainingUnclassified) {
      const extraHeaders = extractHeaderDelimitedBlocks(remainingUnclassified);
      if (extraHeaders.blocks.length > 0) {
        rawBlocks.push(...extraHeaders.blocks);
        remainingUnclassified = extraHeaders.unclassified;
      }
    }
  } else {
    // Pass 2: Explicit file/section headers
    const headered = extractHeaderDelimitedBlocks(normalized);
    if (headered.blocks.length >= 2 || (headered.blocks.length === 1 && !headered.unclassified)) {
      rawBlocks = headered.blocks;
      remainingUnclassified = headered.unclassified;
    } else {
      // Pass 3: Bundled HTML document (<style>, <script>, HTML)
      const htmlBundled = extractBundledHtmlBlocks(
        normalized,
        sourceLangMeta.id === 'html' && cleanSourceName.endsWith('.html')
          ? cleanSourceName
          : 'index.html'
      );
      if (htmlBundled) {
        rawBlocks = htmlBundled;
      } else {
        // Pass 4: Heuristic multi-language syntax transition scanner
        const heuristic = extractSyntaxHeuristicBlocks(normalized);
        if (heuristic.blocks.length >= 2) {
          rawBlocks = heuristic.blocks;
          remainingUnclassified = heuristic.unclassified;
        }
      }
    }
  }

  // Fallback when input is a single coherent file (not multi-language/bundled)
  if (rawBlocks.length === 0) {
    const inferredLang =
      sourceLangMeta.id !== 'text' && sourceExt !== '.txt'
        ? sourceLangMeta.id
        : inferLanguageFromContent(normalized);
    const targetFilename =
      (sourceExt && sourceExt !== '.txt') || sourceLangMeta.id !== 'text'
        ? cleanSourceName
        : inferDefaultFilenameForBlock(inferredLang, normalized);
    const displayMeta = getDisplayMeta(inferredLang);
    const cleanText = normalized.trimEnd() ? `${normalized.trimEnd()}\n` : '';

    return {
      files: { [targetFilename]: cleanText },
      entries: [
        {
          filename: targetFilename,
          content: cleanText,
          languageId: inferredLang,
          languageLabel: displayMeta.label,
          shortBadge: displayMeta.shortBadge,
          detectionSource: sourceLangMeta.id !== 'text' ? 'extension' : 'syntax',
        },
      ],
      detectedLanguages: [displayMeta.shortBadge],
      primaryFile: targetFilename,
      unclassifiedFile: null,
      wasSplit: false,
      summaryMessage: `Imported ${targetFilename} (${displayMeta.label}).`,
    };
  }

  // Expand any extracted HTML block that itself embeds <style> and <script> (only if CSS/JS aren't already extracted)
  const hasExplicitCss = rawBlocks.some((b) => b.languageId === 'css');
  const hasExplicitJs = rawBlocks.some((b) => b.languageId === 'javascript');
  if (!hasExplicitCss && !hasExplicitJs) {
    const expandedBlocks: RawExtractedBlock[] = [];
    for (const block of rawBlocks) {
      if (block.languageId === 'html') {
        const subHtml = extractBundledHtmlBlocks(block.content, block.filename || 'index.html');
        if (subHtml) {
          expandedBlocks.push(...subHtml);
          continue;
        }
      }
      expandedBlocks.push(block);
    }
    rawBlocks = expandedBlocks;
  }

  const usedNames = new Set<string>();
  const entries: SplitFileEntry[] = [];
  const files: ProjectFiles = {};

  for (const block of rawBlocks) {
    const desiredName =
      block.filename || inferDefaultFilenameForBlock(block.languageId, block.content);
    const uniqueName = makeUniqueFilename(desiredName, usedNames);
    const resolvedMeta = detectLanguageFromFilename(uniqueName);
    const effectiveLangId =
      resolvedMeta.id !== 'text' ? resolvedMeta.id : block.languageId;
    const displayMeta = getDisplayMeta(effectiveLangId);

    files[uniqueName] = block.content;
    entries.push({
      filename: uniqueName,
      content: block.content,
      languageId: effectiveLangId,
      languageLabel: displayMeta.label,
      shortBadge: displayMeta.shortBadge,
      detectionSource: block.detectionSource,
    });
  }

  let unclassifiedFile: string | null = null;
  if (remainingUnclassified && remainingUnclassified.trim()) {
    const baseStem = cleanSourceName.replace(/\.[^.]+$/, '') || 'import';
    const noteCandidate =
      usedNames.has('import-notes.md') || baseStem.toLowerCase() === 'readme'
        ? `${baseStem}-notes.md`
        : 'import-notes.md';
    unclassifiedFile = makeUniqueFilename(noteCandidate, usedNames);
    const noteContent = `# Unclassified Notes (${cleanSourceName})\n\n${remainingUnclassified.trim()}\n`;
    files[unclassifiedFile] = noteContent;
    const mdMeta = getDisplayMeta('markdown');
    entries.push({
      filename: unclassifiedFile,
      content: noteContent,
      languageId: 'markdown',
      languageLabel: mdMeta.label,
      shortBadge: mdMeta.shortBadge,
      detectionSource: 'fallback',
    });
  }

  const detectedLanguages = Array.from(
    new Set(entries.map((e) => e.shortBadge))
  );
  const primaryFile = choosePrimaryFocusFile(entries);
  const splitFileList = entries.map((e) => e.filename).join(', ');
  const summaryMessage = `Auto-split ${cleanSourceName} into ${entries.length} files (${detectedLanguages.join(', ')}): ${splitFileList}.`;

  return {
    files,
    entries,
    detectedLanguages,
    primaryFile,
    unclassifiedFile,
    wasSplit: entries.length > 1 || Boolean(unclassifiedFile),
    summaryMessage,
  };
}
