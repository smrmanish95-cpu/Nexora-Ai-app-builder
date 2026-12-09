import JSZip from 'jszip';
import {
  detectLanguageFromFilename,
  extractFileExtension,
  getLanguageMetadataById,
  type SupportedLanguageId,
} from './languageSupport';
import {
  inferLanguageFromContent,
  sanitizeImportedFilename,
} from './multiLanguageSplitter';
import type { ProjectFiles } from './templates';

export interface ZipImportedFileEntry {
  filename: string;
  languageId: SupportedLanguageId;
  languageLabel: string;
  shortBadge: string;
  sizeBytes: number;
  isBinaryImage: boolean;
}

export interface ZipImportResult {
  archiveName: string;
  files: ProjectFiles;
  folders: string[];
  entries: ZipImportedFileEntry[];
  detectedLanguages: string[];
  primaryFile: string;
  ignoredCount: number;
  ignoredReasons: string[];
  projectNameGuess: string;
  summaryMessage: string;
}

const MAX_ARCHIVE_BYTES = 15 * 1024 * 1024; // 15 MB archive ceiling
const MAX_SINGLE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB per extracted file
const MAX_IMAGE_FILE_BYTES = 512 * 1024; // 512 KB per embedded image asset
const MAX_TOTAL_EXTRACTED_BYTES = 10 * 1024 * 1024; // 10 MB total extracted payload
const MAX_EXTRACTED_FILES = 250;

const JUNK_DIR_SEGMENTS = new Set([
  '__macosx',
  '.git',
  '.svn',
  '.hg',
  'node_modules',
  '.next',
  'dist',
  'build',
  '.gradle',
  '.venv',
  'venv',
  '__pycache__',
  'target',
  '.idea',
]);

const JUNK_BASENAMES = new Set([
  '.ds_store',
  'thumbs.db',
  'desktop.ini',
  '.gitkeep',
]);

const UNSUPPORTED_BINARY_EXTS = new Set([
  '.exe',
  '.apk',
  '.aab',
  '.dll',
  '.so',
  '.dylib',
  '.bin',
  '.class',
  '.jar',
  '.war',
  '.pyc',
  '.pyo',
  '.o',
  '.obj',
  '.zip',
  '.tar',
  '.gz',
  '.7z',
  '.rar',
  '.pdf',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
  '.mp3',
  '.mp4',
  '.webm',
  '.mov',
  '.avi',
  '.wav',
]);

const IMAGE_MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const EXT_BY_LANGUAGE: Partial<Record<SupportedLanguageId, string>> = {
  html: '.html',
  css: '.css',
  scss: '.scss',
  less: '.less',
  javascript: '.js',
  jsx: '.jsx',
  typescript: '.ts',
  tsx: '.tsx',
  vue: '.vue',
  svelte: '.svelte',
  json: '.json',
  python: '.py',
  java: '.java',
  c: '.c',
  cpp: '.cpp',
  csharp: '.cs',
  go: '.go',
  rust: '.rs',
  ruby: '.rb',
  kotlin: '.kt',
  swift: '.swift',
  dart: '.dart',
  php: '.php',
  sql: '.sql',
  yaml: '.yml',
  xml: '.xml',
  markdown: '.md',
  shell: '.sh',
  powershell: '.ps1',
  batch: '.bat',
  toml: '.toml',
  ini: '.ini',
  svg: '.svg',
};

function hasUnsafePathTraversal(rawPath: string): boolean {
  const normalized = rawPath.replace(/\\/g, '/');
  if (normalized.includes('\x00')) return true;
  const parts = normalized.split('/');
  return parts.some((seg) => seg.trim() === '..');
}

function isJunkSystemPath(cleanPath: string): boolean {
  const parts = cleanPath.split('/').filter(Boolean);
  if (parts.length === 0) return true;
  for (const seg of parts) {
    if (JUNK_DIR_SEGMENTS.has(seg.toLowerCase())) {
      return true;
    }
  }
  const base = parts[parts.length - 1].toLowerCase();
  if (JUNK_BASENAMES.has(base) || base.startsWith('._')) {
    return true;
  }
  return false;
}

function containsBinaryNullBytes(bytes: Uint8Array): boolean {
  const sampleLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < sampleLen; i += 1) {
    if (bytes[i] === 0) return true;
  }
  return false;
}

function uint8ToBase64DataUrl(bytes: Uint8Array, mime: string): string {
  let binary = '';
  const chunkSize = 0x4000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

async function inflateRawBytesOffline(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser DecompressionStream is unavailable for deflated ZIP fallback.');
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  await writer.write(copy);
  await writer.close();
  const outBuf = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(outBuf);
}

export async function extractRawZipEntriesFallback(
  buffer: ArrayBuffer
): Promise<Array<{ rawName: string; bytes: Uint8Array }>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8', { fatal: false });

  // Locate End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error('Invalid or corrupted ZIP archive (missing End of Central Directory).');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const results: Array<{ rawName: string; bytes: Uint8Array }> = [];
  let cursor = cdOffset;

  for (let idx = 0; idx < totalEntries && cursor + 46 <= bytes.length; idx += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break;
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const externalAttrs = view.getUint32(cursor + 38, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const rawName = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));
    cursor += 46 + nameLen + extraLen + commentLen;

    const isDir = rawName.endsWith('/') || (externalAttrs & 0x10) !== 0;
    if (isDir) continue;
    if (uncompressedSize > MAX_SINGLE_FILE_BYTES) continue;
    if (localHeaderOffset + 30 > bytes.length) continue;
    if (view.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;

    const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const dataEnd = dataStart + compressedSize;
    if (dataEnd > bytes.length) continue;

    const payload = bytes.subarray(dataStart, dataEnd);
    if (method === 0) {
      results.push({ rawName, bytes: payload });
    } else if (method === 8) {
      const inflated = await inflateRawBytesOffline(payload);
      results.push({ rawName, bytes: inflated });
    }
  }

  return results;
}

async function readZipEntriesSafely(
  buffer: ArrayBuffer
): Promise<Array<{ rawName: string; bytes: Uint8Array }>> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const extracted: Array<{ rawName: string; bytes: Uint8Array }> = [];
    const zipObjects = Object.values(zip.files);

    for (const item of zipObjects) {
      if (item.dir) continue;
      const originalName =
        (item as unknown as { unsafeOriginalName?: string }).unsafeOriginalName ||
        item.name;
      if (hasUnsafePathTraversal(originalName) || hasUnsafePathTraversal(item.name)) {
        extracted.push({ rawName: originalName, bytes: new Uint8Array(0) });
        continue;
      }
      const cleanPreview = sanitizeImportedFilename(item.name);
      if (!cleanPreview || isJunkSystemPath(cleanPreview)) {
        extracted.push({ rawName: originalName, bytes: new Uint8Array(0) });
        continue;
      }
      const bytes = await item.async('uint8array');
      extracted.push({ rawName: originalName, bytes });
    }
    return extracted;
  } catch {
    return extractRawZipEntriesFallback(buffer);
  }
}

const PRESERVED_TOP_DIRS = new Set([
  'src',
  'app',
  'public',
  'assets',
  'components',
  'pages',
  'lib',
  'utils',
  'styles',
  'server',
  'api',
  'backend',
  'frontend',
  'services',
  'routes',
  'models',
  'scripts',
  'config',
  'tests',
  'docs',
  'packages',
  'modules',
]);

function stripCommonWrapperFolder(
  items: Array<{ path: string; bytes: Uint8Array }>
): { items: Array<{ path: string; bytes: Uint8Array }>; strippedFolder: string } {
  if (items.length === 0) return { items, strippedFolder: '' };
  const nestedSegments = items
    .map((item) => item.path.split('/'))
    .filter((parts) => parts.length >= 2);

  if (nestedSegments.length !== items.length) {
    return { items, strippedFolder: '' };
  }

  const candidateRoot = nestedSegments[0][0];
  if (
    !candidateRoot ||
    PRESERVED_TOP_DIRS.has(candidateRoot.toLowerCase()) ||
    !nestedSegments.every((parts) => parts[0] === candidateRoot)
  ) {
    return { items, strippedFolder: '' };
  }

  return {
    items: items.map((item) => ({
      path: item.path.slice(candidateRoot.length + 1),
      bytes: item.bytes,
    })),
    strippedFolder: candidateRoot,
  };
}

function choosePrimaryZipEntry(entries: ZipImportedFileEntry[]): string {
  if (entries.length === 0) return 'index.html';

  const exactCandidates = [
    'index.html',
    'public/index.html',
    'src/App.tsx',
    'src/App.jsx',
    'App.tsx',
    'src/main.tsx',
    'src/main.ts',
    'src/index.tsx',
    'src/index.ts',
    'app.ts',
    'main.py',
    'app.py',
    'Main.java',
    'main.go',
    'cmd/main.go',
    'src/main.rs',
    'Program.cs',
    'app.rb',
    'main.dart',
    'script.js',
    'server.ts',
    'server.js',
    'query.sql',
    'schema.sql',
    'README.md',
  ];

  for (const cand of exactCandidates) {
    const match = entries.find(
      (e) => e.filename.toLowerCase() === cand.toLowerCase()
    );
    if (match) return match.filename;
  }

  const priorityOrder: SupportedLanguageId[] = [
    'html',
    'tsx',
    'jsx',
    'vue',
    'svelte',
    'typescript',
    'python',
    'go',
    'rust',
    'java',
    'csharp',
    'kotlin',
    'swift',
    'dart',
    'ruby',
    'javascript',
    'sql',
    'php',
    'cpp',
    'c',
    'scss',
    'css',
    'json',
    'yaml',
    'markdown',
    'dockerfile',
    'shell',
  ];

  for (const langId of priorityOrder) {
    const match = entries.find((e) => e.languageId === langId && !e.isBinaryImage);
    if (match) return match.filename;
  }

  return entries[0].filename;
}

function isBrowserFile(input: File | ArrayBuffer): input is File {
  return typeof File !== 'undefined' && input instanceof File;
}

export async function extractAndMapZipProject(
  input: File | ArrayBuffer,
  explicitArchiveName?: string
): Promise<ZipImportResult> {
  const fileInput = isBrowserFile(input) ? input : null;
  const bufferInput = fileInput ? null : (input as ArrayBuffer);

  const archiveName =
    explicitArchiveName || (fileInput ? fileInput.name : 'project.zip');

  const byteSize = fileInput ? fileInput.size : bufferInput!.byteLength;

  if (byteSize === 0) {
    throw new Error(`"${archiveName}" is empty (0 bytes).`);
  }
  if (byteSize > MAX_ARCHIVE_BYTES) {
    throw new Error(
      `"${archiveName}" is ${(byteSize / (1024 * 1024)).toFixed(1)} MB. Max supported .zip upload size is 15 MB.`
    );
  }

  const buffer = fileInput ? await fileInput.arrayBuffer() : bufferInput!;

  const rawEntries = await readZipEntriesSafely(buffer);
  if (rawEntries.length === 0) {
    throw new Error(`No readable files found inside "${archiveName}".`);
  }

  let ignoredCount = 0;
  const ignoredReasons = new Set<string>();
  const cleanCandidates: Array<{ path: string; bytes: Uint8Array }> = [];

  for (const item of rawEntries) {
    if (hasUnsafePathTraversal(item.rawName)) {
      ignoredCount += 1;
      ignoredReasons.add('unsafe path traversal (..)');
      continue;
    }

    const cleanPath = sanitizeImportedFilename(item.rawName);
    if (!cleanPath || isJunkSystemPath(cleanPath)) {
      ignoredCount += 1;
      ignoredReasons.add('system/junk directories (__MACOSX, .git, node_modules)');
      continue;
    }

    cleanCandidates.push({ path: cleanPath, bytes: item.bytes });
  }

  const { items: normalizedItems, strippedFolder } =
    stripCommonWrapperFolder(cleanCandidates);

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const files: ProjectFiles = {};
  const entries: ZipImportedFileEntry[] = [];
  let totalExtractedBytes = 0;

  for (const item of normalizedItems) {
    if (entries.length >= MAX_EXTRACTED_FILES) {
      ignoredCount += 1;
      ignoredReasons.add(`file limit (${MAX_EXTRACTED_FILES} files max)`);
      continue;
    }

    const ext = extractFileExtension(item.path);
    const imageMime = IMAGE_MIME_BY_EXT[ext];

    if (imageMime) {
      if (item.bytes.byteLength > MAX_IMAGE_FILE_BYTES) {
        ignoredCount += 1;
        ignoredReasons.add('oversized images (> 512 KB)');
        continue;
      }
      totalExtractedBytes += item.bytes.byteLength;
      if (totalExtractedBytes > MAX_TOTAL_EXTRACTED_BYTES) {
        throw new Error(
          `Extracted archive size exceeded 10 MB safety limit inside "${archiveName}".`
        );
      }
      const imageDisplayMeta = getLanguageMetadataById('image');
      const dataUrl = uint8ToBase64DataUrl(item.bytes, imageMime);
      files[item.path] = dataUrl;
      entries.push({
        filename: item.path,
        languageId: 'image',
        languageLabel: imageDisplayMeta.label,
        shortBadge: imageDisplayMeta.shortBadge,
        sizeBytes: item.bytes.byteLength,
        isBinaryImage: true,
      });
      continue;
    }

    if (UNSUPPORTED_BINARY_EXTS.has(ext) || containsBinaryNullBytes(item.bytes)) {
      ignoredCount += 1;
      ignoredReasons.add('compiled/binary files');
      continue;
    }

    if (item.bytes.byteLength > MAX_SINGLE_FILE_BYTES) {
      ignoredCount += 1;
      ignoredReasons.add('oversized text files (> 2 MB)');
      continue;
    }

    totalExtractedBytes += item.bytes.byteLength;
    if (totalExtractedBytes > MAX_TOTAL_EXTRACTED_BYTES) {
      throw new Error(
        `Extracted archive size exceeded 10 MB safety limit inside "${archiveName}".`
      );
    }

    const textContent = decoder.decode(item.bytes).replace(/\r\n/g, '\n');
    const extMeta = detectLanguageFromFilename(item.path);

    let mappedFilename = item.path;
    let resolvedLangId: SupportedLanguageId = extMeta.id;

    // Infer language from code content when extension is absent or generic (.code / .txt snippet)
    if (extMeta.id === 'text') {
      const inferredFromCode = inferLanguageFromContent(textContent);
      if (inferredFromCode !== 'text' && inferredFromCode !== 'markdown') {
        resolvedLangId = inferredFromCode;
        if (!ext || ext === '.code' || ext === '.src') {
          const suggestedExt = EXT_BY_LANGUAGE[inferredFromCode];
          if (suggestedExt) {
            mappedFilename = ext
              ? `${item.path.slice(0, item.path.length - ext.length)}${suggestedExt}`
              : `${item.path}${suggestedExt}`;
          }
        }
      }
    }

    const displayMeta = getLanguageMetadataById(resolvedLangId);
    files[mappedFilename] = textContent;
    entries.push({
      filename: mappedFilename,
      languageId: resolvedLangId,
      languageLabel: displayMeta.label,
      shortBadge: displayMeta.shortBadge,
      sizeBytes: item.bytes.byteLength,
      isBinaryImage: false,
    });
  }

  if (entries.length === 0) {
    throw new Error(
      `No supported source or web files remained in "${archiveName}" after filtering system/binary entries.`
    );
  }

  const folderSet = new Set<string>();
  for (const entry of entries) {
    const parts = entry.filename.split('/');
    for (let i = 1; i < parts.length; i += 1) {
      folderSet.add(parts.slice(0, i).join('/'));
    }
  }
  const folders = Array.from(folderSet).sort((a, b) => a.localeCompare(b));

  const detectedLanguages = Array.from(new Set(entries.map((e) => e.shortBadge)));
  const primaryFile = choosePrimaryZipEntry(entries);

  let projectNameGuess = strippedFolder;
  if (!projectNameGuess && files['package.json']) {
    try {
      const pkg = JSON.parse(files['package.json']);
      if (pkg && typeof pkg.name === 'string' && pkg.name.trim()) {
        projectNameGuess = pkg.name.trim();
      }
    } catch {
      // ignore invalid package.json
    }
  }
  if (!projectNameGuess && files['manifest.json']) {
    try {
      const mf = JSON.parse(files['manifest.json']);
      if (mf && typeof mf.name === 'string' && mf.name.trim()) {
        projectNameGuess = mf.name.trim();
      }
    } catch {
      // ignore invalid manifest.json
    }
  }
  if (!projectNameGuess) {
    projectNameGuess = archiveName.replace(/\.zip$/i, '');
  }

  const skippedSuffix =
    ignoredCount > 0 ? ` (ignored ${ignoredCount} system/binary entries)` : '';
  const folderNote = folders.length > 0 ? ` across ${folders.length} folders` : '';
  const summaryMessage = `Imported ${entries.length} files${folderNote} from ${archiveName} (${detectedLanguages.join(', ')}) — opened ${primaryFile}${skippedSuffix}.`;

  return {
    archiveName,
    files,
    folders,
    entries,
    detectedLanguages,
    primaryFile,
    ignoredCount,
    ignoredReasons: Array.from(ignoredReasons),
    projectNameGuess,
    summaryMessage,
  };
}
