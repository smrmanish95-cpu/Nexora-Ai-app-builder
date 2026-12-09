import { buildFastApiAppPy } from './pythonBackendSupport';

export type SupportedLanguageId =
  | 'html'
  | 'css'
  | 'scss'
  | 'less'
  | 'javascript'
  | 'jsx'
  | 'typescript'
  | 'tsx'
  | 'vue'
  | 'svelte'
  | 'python'
  | 'java'
  | 'php'
  | 'c'
  | 'cpp'
  | 'csharp'
  | 'go'
  | 'rust'
  | 'ruby'
  | 'kotlin'
  | 'swift'
  | 'dart'
  | 'sql'
  | 'json'
  | 'yaml'
  | 'xml'
  | 'svg'
  | 'markdown'
  | 'shell'
  | 'powershell'
  | 'batch'
  | 'dockerfile'
  | 'dotenv'
  | 'toml'
  | 'ini'
  | 'image'
  | 'text';

export interface LanguageMetadata {
  id: SupportedLanguageId;
  label: string;
  shortBadge: string;
  extension: string;
  textColorClass: string;
  badgeClass: string;
  formattable: boolean;
  isWebAsset: boolean;
}

export type SyntaxTokenKind =
  | 'plain'
  | 'keyword'
  | 'type'
  | 'string'
  | 'number'
  | 'comment'
  | 'tag'
  | 'attr'
  | 'key'
  | 'function'
  | 'operator';

export interface SyntaxToken {
  kind: SyntaxTokenKind;
  text: string;
}

export const SUPPORTED_FILE_PRESETS: Array<{
  filename: string;
  label: string;
  languageId: SupportedLanguageId;
}> = [
  { filename: 'src/App.tsx', label: 'TSX', languageId: 'tsx' },
  { filename: 'server.js', label: 'Node.js', languageId: 'javascript' },
  { filename: 'main.py', label: 'Python', languageId: 'python' },
  { filename: 'api/main.go', label: 'Go', languageId: 'go' },
  { filename: 'src/main.rs', label: 'Rust', languageId: 'rust' },
  { filename: 'Main.java', label: 'Java', languageId: 'java' },
  { filename: 'Program.cs', label: 'C#', languageId: 'csharp' },
  { filename: 'index.php', label: 'PHP', languageId: 'php' },
  { filename: 'query.sql', label: 'SQL', languageId: 'sql' },
  { filename: 'styles/app.scss', label: 'SCSS', languageId: 'scss' },
  { filename: 'Dockerfile', label: 'Dockerfile', languageId: 'dockerfile' },
  { filename: '.env.example', label: '.env', languageId: 'dotenv' },
];

export const BACKEND_LANGUAGE_STARTERS: Array<{
  id: string;
  label: string;
  filename: string;
  runtimeLabel: string;
}> = [
  { id: 'python-fastapi', label: 'Python (FastAPI)', filename: 'app.py', runtimeLabel: 'Pyodide + FastAPI' },
  { id: 'python', label: 'Python Script', filename: 'main.py', runtimeLabel: 'Python 3 (In-Browser)' },
  { id: 'nodejs', label: 'Node.js', filename: 'server.js', runtimeLabel: 'Node.js Server' },
  { id: 'go', label: 'Go', filename: 'main.go', runtimeLabel: 'Go Runtime' },
  { id: 'rust', label: 'Rust', filename: 'src/main.rs', runtimeLabel: 'Rust Cargo' },
  { id: 'java', label: 'Java', filename: 'Main.java', runtimeLabel: 'Java JVM' },
  { id: 'csharp', label: 'C# (.NET)', filename: 'Program.cs', runtimeLabel: '.NET Runtime' },
  { id: 'php', label: 'PHP', filename: 'index.php', runtimeLabel: 'PHP Server' },
  { id: 'sql', label: 'SQL', filename: 'query.sql', runtimeLabel: 'SQL Database' },
  { id: 'typescript', label: 'TypeScript', filename: 'app.ts', runtimeLabel: 'TypeScript / Node' },
];

export const MULTI_LANGUAGE_EXTENSIONS = [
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
  '.php',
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
  '.gradle',
  '.swift',
  '.dart',
  '.sql',
  '.yml',
  '.yaml',
  '.xml',
  '.svg',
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
] as const;

const LANGUAGE_REGISTRY: Record<SupportedLanguageId, Omit<LanguageMetadata, 'extension'> & { defaultExt: string }> = {
  html: {
    id: 'html',
    label: 'HTML',
    shortBadge: 'HTML',
    defaultExt: '.html',
    textColorClass: 'text-orange-300',
    badgeClass: 'bg-orange-500/15 border-orange-400/30 text-orange-300',
    formattable: true,
    isWebAsset: true,
  },
  css: {
    id: 'css',
    label: 'CSS',
    shortBadge: 'CSS',
    defaultExt: '.css',
    textColorClass: 'text-indigo-300',
    badgeClass: 'bg-indigo-500/15 border-indigo-400/30 text-indigo-300',
    formattable: true,
    isWebAsset: true,
  },
  scss: {
    id: 'scss',
    label: 'SCSS',
    shortBadge: 'SCSS',
    defaultExt: '.scss',
    textColorClass: 'text-pink-300',
    badgeClass: 'bg-pink-500/15 border-pink-400/30 text-pink-300',
    formattable: true,
    isWebAsset: false,
  },
  less: {
    id: 'less',
    label: 'Less',
    shortBadge: 'LESS',
    defaultExt: '.less',
    textColorClass: 'text-indigo-200',
    badgeClass: 'bg-indigo-500/15 border-indigo-400/30 text-indigo-200',
    formattable: true,
    isWebAsset: false,
  },
  javascript: {
    id: 'javascript',
    label: 'JavaScript',
    shortBadge: 'JS',
    defaultExt: '.js',
    textColorClass: 'text-amber-300',
    badgeClass: 'bg-amber-500/15 border-amber-400/30 text-amber-300',
    formattable: true,
    isWebAsset: true,
  },
  jsx: {
    id: 'jsx',
    label: 'JavaScript JSX',
    shortBadge: 'JSX',
    defaultExt: '.jsx',
    textColorClass: 'text-amber-200',
    badgeClass: 'bg-amber-500/15 border-amber-400/30 text-amber-200',
    formattable: true,
    isWebAsset: false,
  },
  typescript: {
    id: 'typescript',
    label: 'TypeScript',
    shortBadge: 'TS',
    defaultExt: '.ts',
    textColorClass: 'text-sky-300',
    badgeClass: 'bg-sky-500/15 border-sky-400/30 text-sky-300',
    formattable: true,
    isWebAsset: false,
  },
  tsx: {
    id: 'tsx',
    label: 'TypeScript JSX',
    shortBadge: 'TSX',
    defaultExt: '.tsx',
    textColorClass: 'text-cyan-300',
    badgeClass: 'bg-cyan-500/15 border-cyan-400/30 text-cyan-300',
    formattable: true,
    isWebAsset: false,
  },
  vue: {
    id: 'vue',
    label: 'Vue SFC',
    shortBadge: 'VUE',
    defaultExt: '.vue',
    textColorClass: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
    formattable: true,
    isWebAsset: false,
  },
  svelte: {
    id: 'svelte',
    label: 'Svelte',
    shortBadge: 'SVELTE',
    defaultExt: '.svelte',
    textColorClass: 'text-orange-300',
    badgeClass: 'bg-orange-500/15 border-orange-400/30 text-orange-300',
    formattable: true,
    isWebAsset: false,
  },
  python: {
    id: 'python',
    label: 'Python',
    shortBadge: 'PY',
    defaultExt: '.py',
    textColorClass: 'text-yellow-300',
    badgeClass: 'bg-yellow-500/15 border-yellow-400/30 text-yellow-300',
    formattable: true,
    isWebAsset: false,
  },
  java: {
    id: 'java',
    label: 'Java',
    shortBadge: 'JAVA',
    defaultExt: '.java',
    textColorClass: 'text-rose-300',
    badgeClass: 'bg-rose-500/15 border-rose-400/30 text-rose-300',
    formattable: true,
    isWebAsset: false,
  },
  php: {
    id: 'php',
    label: 'PHP',
    shortBadge: 'PHP',
    defaultExt: '.php',
    textColorClass: 'text-violet-300',
    badgeClass: 'bg-violet-500/15 border-violet-400/30 text-violet-300',
    formattable: true,
    isWebAsset: false,
  },
  c: {
    id: 'c',
    label: 'C',
    shortBadge: 'C',
    defaultExt: '.c',
    textColorClass: 'text-blue-300',
    badgeClass: 'bg-blue-500/15 border-blue-400/30 text-blue-300',
    formattable: true,
    isWebAsset: false,
  },
  cpp: {
    id: 'cpp',
    label: 'C++',
    shortBadge: 'C++',
    defaultExt: '.cpp',
    textColorClass: 'text-blue-200',
    badgeClass: 'bg-blue-500/15 border-blue-400/35 text-blue-200',
    formattable: true,
    isWebAsset: false,
  },
  csharp: {
    id: 'csharp',
    label: 'C#',
    shortBadge: 'C#',
    defaultExt: '.cs',
    textColorClass: 'text-purple-300',
    badgeClass: 'bg-purple-500/15 border-purple-400/30 text-purple-300',
    formattable: true,
    isWebAsset: false,
  },
  go: {
    id: 'go',
    label: 'Go',
    shortBadge: 'GO',
    defaultExt: '.go',
    textColorClass: 'text-cyan-300',
    badgeClass: 'bg-cyan-500/15 border-cyan-400/30 text-cyan-300',
    formattable: true,
    isWebAsset: false,
  },
  rust: {
    id: 'rust',
    label: 'Rust',
    shortBadge: 'RS',
    defaultExt: '.rs',
    textColorClass: 'text-orange-300',
    badgeClass: 'bg-orange-500/15 border-orange-400/30 text-orange-300',
    formattable: true,
    isWebAsset: false,
  },
  ruby: {
    id: 'ruby',
    label: 'Ruby',
    shortBadge: 'RB',
    defaultExt: '.rb',
    textColorClass: 'text-red-300',
    badgeClass: 'bg-red-500/15 border-red-400/30 text-red-300',
    formattable: true,
    isWebAsset: false,
  },
  kotlin: {
    id: 'kotlin',
    label: 'Kotlin',
    shortBadge: 'KT',
    defaultExt: '.kt',
    textColorClass: 'text-fuchsia-300',
    badgeClass: 'bg-fuchsia-500/15 border-fuchsia-400/30 text-fuchsia-300',
    formattable: true,
    isWebAsset: false,
  },
  swift: {
    id: 'swift',
    label: 'Swift',
    shortBadge: 'SWIFT',
    defaultExt: '.swift',
    textColorClass: 'text-orange-200',
    badgeClass: 'bg-orange-500/15 border-orange-400/30 text-orange-200',
    formattable: true,
    isWebAsset: false,
  },
  dart: {
    id: 'dart',
    label: 'Dart',
    shortBadge: 'DART',
    defaultExt: '.dart',
    textColorClass: 'text-sky-300',
    badgeClass: 'bg-sky-500/15 border-sky-400/30 text-sky-300',
    formattable: true,
    isWebAsset: false,
  },
  sql: {
    id: 'sql',
    label: 'SQL',
    shortBadge: 'SQL',
    defaultExt: '.sql',
    textColorClass: 'text-teal-300',
    badgeClass: 'bg-teal-500/15 border-teal-400/30 text-teal-300',
    formattable: true,
    isWebAsset: false,
  },
  json: {
    id: 'json',
    label: 'JSON',
    shortBadge: 'JSON',
    defaultExt: '.json',
    textColorClass: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
    formattable: true,
    isWebAsset: true,
  },
  yaml: {
    id: 'yaml',
    label: 'YAML',
    shortBadge: 'YAML',
    defaultExt: '.yml',
    textColorClass: 'text-pink-300',
    badgeClass: 'bg-pink-500/15 border-pink-400/30 text-pink-300',
    formattable: true,
    isWebAsset: false,
  },
  xml: {
    id: 'xml',
    label: 'XML',
    shortBadge: 'XML',
    defaultExt: '.xml',
    textColorClass: 'text-amber-300',
    badgeClass: 'bg-amber-500/15 border-amber-400/30 text-amber-300',
    formattable: true,
    isWebAsset: false,
  },
  svg: {
    id: 'svg',
    label: 'SVG Vector',
    shortBadge: 'SVG',
    defaultExt: '.svg',
    textColorClass: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
    formattable: true,
    isWebAsset: true,
  },
  markdown: {
    id: 'markdown',
    label: 'Markdown',
    shortBadge: 'MD',
    defaultExt: '.md',
    textColorClass: 'text-slate-200',
    badgeClass: 'bg-slate-500/20 border-slate-400/30 text-slate-200',
    formattable: true,
    isWebAsset: false,
  },
  shell: {
    id: 'shell',
    label: 'Shell / Bash',
    shortBadge: 'SH',
    defaultExt: '.sh',
    textColorClass: 'text-lime-300',
    badgeClass: 'bg-lime-500/15 border-lime-400/30 text-lime-300',
    formattable: true,
    isWebAsset: false,
  },
  powershell: {
    id: 'powershell',
    label: 'PowerShell',
    shortBadge: 'PS1',
    defaultExt: '.ps1',
    textColorClass: 'text-blue-300',
    badgeClass: 'bg-blue-500/15 border-blue-400/30 text-blue-300',
    formattable: true,
    isWebAsset: false,
  },
  batch: {
    id: 'batch',
    label: 'Batch Script',
    shortBadge: 'BAT',
    defaultExt: '.bat',
    textColorClass: 'text-slate-300',
    badgeClass: 'bg-slate-500/20 border-slate-400/30 text-slate-300',
    formattable: true,
    isWebAsset: false,
  },
  dockerfile: {
    id: 'dockerfile',
    label: 'Dockerfile',
    shortBadge: 'DOCKER',
    defaultExt: 'Dockerfile',
    textColorClass: 'text-sky-300',
    badgeClass: 'bg-sky-500/15 border-sky-400/30 text-sky-300',
    formattable: true,
    isWebAsset: false,
  },
  dotenv: {
    id: 'dotenv',
    label: 'Env (.env)',
    shortBadge: 'ENV',
    defaultExt: '.env',
    textColorClass: 'text-yellow-200',
    badgeClass: 'bg-yellow-500/15 border-yellow-400/30 text-yellow-200',
    formattable: true,
    isWebAsset: false,
  },
  toml: {
    id: 'toml',
    label: 'TOML',
    shortBadge: 'TOML',
    defaultExt: '.toml',
    textColorClass: 'text-slate-200',
    badgeClass: 'bg-slate-500/20 border-slate-400/30 text-slate-200',
    formattable: true,
    isWebAsset: false,
  },
  ini: {
    id: 'ini',
    label: 'INI / Config',
    shortBadge: 'INI',
    defaultExt: '.ini',
    textColorClass: 'text-slate-300',
    badgeClass: 'bg-slate-500/20 border-slate-400/30 text-slate-300',
    formattable: true,
    isWebAsset: false,
  },
  image: {
    id: 'image',
    label: 'Image Asset',
    shortBadge: 'IMG',
    defaultExt: '.png',
    textColorClass: 'text-emerald-300',
    badgeClass: 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300',
    formattable: false,
    isWebAsset: true,
  },
  text: {
    id: 'text',
    label: 'Plain Text',
    shortBadge: 'TXT',
    defaultExt: '.txt',
    textColorClass: 'text-slate-400',
    badgeClass: 'bg-slate-600/20 border-slate-500/30 text-slate-300',
    formattable: true,
    isWebAsset: false,
  },
};

export function getLanguageMetadataById(
  id: SupportedLanguageId,
  extension?: string
): LanguageMetadata {
  const entry = LANGUAGE_REGISTRY[id] || LANGUAGE_REGISTRY.text;
  const { defaultExt, ...rest } = entry;
  return {
    ...rest,
    extension: extension || defaultExt,
  };
}

export const ALL_LANGUAGE_OPTIONS: LanguageMetadata[] = (
  Object.keys(LANGUAGE_REGISTRY) as SupportedLanguageId[]
)
  .filter((id) => id !== 'image')
  .map((id) => getLanguageMetadataById(id));

export function extractFileExtension(filename: string): string {
  const base = (filename.split('/').pop() || filename).trim();
  const lower = base.toLowerCase();
  if (lower === '.env' || lower.startsWith('.env.')) {
    return '.env';
  }
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx <= 0) return '';
  return base.slice(dotIdx).toLowerCase();
}

export function detectLanguageFromFilename(
  filename: string,
  overrideId?: SupportedLanguageId | null
): LanguageMetadata {
  const ext = extractFileExtension(filename);
  if (overrideId && LANGUAGE_REGISTRY[overrideId]) {
    return getLanguageMetadataById(overrideId, ext || LANGUAGE_REGISTRY[overrideId].defaultExt);
  }

  const base = (filename.split('/').pop() || filename).trim().toLowerCase();
  let id: SupportedLanguageId = 'text';

  if (
    base === 'dockerfile' ||
    base.startsWith('dockerfile.') ||
    base.endsWith('.dockerfile')
  ) {
    id = 'dockerfile';
  } else if (base === '.env' || base.startsWith('.env.')) {
    id = 'dotenv';
  } else if (
    base === '.eslintrc' ||
    base === '.prettierrc' ||
    base === '.babelrc'
  ) {
    id = 'json';
  } else if (
    base === '.gitignore' ||
    base === '.dockerignore' ||
    base === '.npmignore' ||
    base === '.editorconfig' ||
    base === '.npmrc'
  ) {
    id = 'ini';
  } else if (base === 'makefile') {
    id = 'shell';
  } else {
    switch (ext) {
      case '.html':
      case '.htm':
      case '.xhtml':
        id = 'html';
        break;
      case '.css':
        id = 'css';
        break;
      case '.scss':
      case '.sass':
        id = 'scss';
        break;
      case '.less':
        id = 'less';
        break;
      case '.js':
      case '.mjs':
      case '.cjs':
        id = 'javascript';
        break;
      case '.jsx':
        id = 'jsx';
        break;
      case '.ts':
      case '.mts':
      case '.cts':
        id = 'typescript';
        break;
      case '.tsx':
        id = 'tsx';
        break;
      case '.vue':
        id = 'vue';
        break;
      case '.svelte':
        id = 'svelte';
        break;
      case '.py':
      case '.pyw':
        id = 'python';
        break;
      case '.java':
        id = 'java';
        break;
      case '.php':
        id = 'php';
        break;
      case '.c':
      case '.h':
        id = 'c';
        break;
      case '.cpp':
      case '.cc':
      case '.cxx':
      case '.hpp':
      case '.hh':
        id = 'cpp';
        break;
      case '.cs':
        id = 'csharp';
        break;
      case '.go':
        id = 'go';
        break;
      case '.rs':
        id = 'rust';
        break;
      case '.rb':
        id = 'ruby';
        break;
      case '.kt':
      case '.kts':
        id = 'kotlin';
        break;
      case '.gradle':
        id = 'java';
        break;
      case '.swift':
        id = 'swift';
        break;
      case '.dart':
        id = 'dart';
        break;
      case '.sql':
        id = 'sql';
        break;
      case '.json':
      case '.jsonc':
        id = 'json';
        break;
      case '.yml':
      case '.yaml':
        id = 'yaml';
        break;
      case '.xml':
      case '.plist':
      case '.xsl':
        id = 'xml';
        break;
      case '.svg':
        id = 'svg';
        break;
      case '.md':
      case '.mdx':
      case '.markdown':
        id = 'markdown';
        break;
      case '.sh':
      case '.bash':
      case '.zsh':
        id = 'shell';
        break;
      case '.ps1':
      case '.psm1':
        id = 'powershell';
        break;
      case '.bat':
      case '.cmd':
        id = 'batch';
        break;
      case '.dockerfile':
        id = 'dockerfile';
        break;
      case '.env':
        id = 'dotenv';
        break;
      case '.toml':
        id = 'toml';
        break;
      case '.ini':
      case '.cfg':
      case '.conf':
      case '.properties':
        id = 'ini';
        break;
      case '.png':
      case '.jpg':
      case '.jpeg':
      case '.webp':
      case '.ico':
      case '.gif':
        id = 'image';
        break;
      default:
        id = 'text';
        break;
    }
  }

  return getLanguageMetadataById(id, ext || LANGUAGE_REGISTRY[id].defaultExt);
}

export function isNodeBackendFile(filename: string, content?: string): boolean {
  const clean = filename.trim().replace(/\\/g, '/').toLowerCase();
  if (!clean.endsWith('.js') && !clean.endsWith('.cjs') && !clean.endsWith('.mjs')) {
    return false;
  }
  const base = clean.split('/').pop() || clean;
  if (
    base === 'server.js' ||
    base === 'server.cjs' ||
    base === 'server.mjs' ||
    base === 'backend.js' ||
    base === 'electron-main.js' ||
    clean.startsWith('server/') ||
    clean.startsWith('backend/') ||
    clean.startsWith('api/')
  ) {
    return true;
  }
  if (typeof content === 'string' && content.trim()) {
    if (
      /\brequire\s*\(\s*['"](?:http|https|express|fs|path|node:|pg|mysql|sqlite3)['"]\s*\)/.test(
        content
      ) ||
      /\bfrom\s+['"](?:express|node:http|node:fs)['"]/.test(content) ||
      /\bhttp\.createServer\s*\(/.test(content) ||
      /\bapp\.listen\s*\(/.test(content)
    ) {
      return true;
    }
  }
  return false;
}

export function getBackendRuntimeInfo(
  filename: string,
  content?: string,
  overrideId?: SupportedLanguageId | null
): { isBackend: boolean; runtimeLabel: string; note: string } | null {
  if (!overrideId && isNodeBackendFile(filename, content)) {
    return {
      isBackend: true,
      runtimeLabel: 'Node.js',
      note: 'Server code runs and exports for a Node.js backend runtime rather than static browser-only preview.',
    };
  }
  const lang = detectLanguageFromFilename(filename, overrideId);
  switch (lang.id) {
    case 'python':
      return {
        isBackend: true,
        runtimeLabel: 'Python (In-Browser + Server)',
        note: 'Click "Run Python" to execute in-browser via Pyodide without a server, or export ZIP with app.py, requirements.txt & README.md to run via uvicorn/python.',
      };
    case 'java':
      return {
        isBackend: true,
        runtimeLabel: 'Java (JVM)',
        note: 'Server/application code compiles and exports for a Java JVM runtime rather than static browser-only preview.',
      };
    case 'php':
      return {
        isBackend: true,
        runtimeLabel: 'PHP',
        note: 'Server code runs and exports for a PHP backend runtime rather than static browser-only preview.',
      };
    case 'sql':
      return {
        isBackend: true,
        runtimeLabel: 'SQL',
        note: 'Database schema and queries export for a SQL database engine rather than static browser-only preview.',
      };
    case 'go':
    case 'rust':
    case 'csharp':
    case 'ruby':
    case 'kotlin':
    case 'swift':
    case 'dart':
    case 'typescript':
    case 'tsx':
    case 'jsx':
    case 'vue':
    case 'svelte':
    case 'c':
    case 'cpp':
      return {
        isBackend: true,
        runtimeLabel: lang.label,
        note: `${lang.label} source edits with full syntax highlighting and exports cleanly in the project workspace ZIP.`,
      };
    default:
      return null;
  }
}

export function getStarterFileContentByLanguage(filename: string): string {
  const lang = detectLanguageFromFilename(filename);
  const baseName = (filename.split('/').pop() || filename).replace(/\.[^.]+$/, '');
  const javaClassName =
    baseName.replace(/[^a-zA-Z0-9_]/g, '').replace(/^[0-9]+/, '') || 'Main';

  switch (lang.id) {
    case 'html':
      return [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head>',
        '  <meta charset="UTF-8" />',
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        `  <title>${baseName || 'Page'}</title>`,
        '  <link rel="stylesheet" href="./style.css" />',
        '</head>',
        '<body>',
        '  <main class="container">',
        `    <h1>${baseName || 'Hello NEXORA'}</h1>`,
        '  </main>',
        '  <script src="./script.js"></script>',
        '</body>',
        '</html>',
        '',
      ].join('\n');
    case 'css':
      return `/* ${filename} */\n:root {\n  --accent: #3b82f6;\n}\n\n.container {\n  max-width: 960px;\n  margin: 0 auto;\n  padding: 1.5rem;\n}\n`;
    case 'scss':
      return `// ${filename}\n$accent: #3b82f6;\n$surface: #0f172a;\n\n.panel {\n  background: $surface;\n  border: 1px solid rgba($accent, 0.28);\n  padding: 1.25rem;\n\n  &__title {\n    color: #f8fafc;\n    font-weight: 600;\n  }\n}\n`;
    case 'less':
      return `// ${filename}\n@accent: #3b82f6;\n@surface: #0f172a;\n\n.panel {\n  background: @surface;\n  border: 1px solid @accent;\n  padding: 1.25rem;\n}\n`;
    case 'javascript': {
      if (isNodeBackendFile(filename)) {
        return [
          `// ${filename} - Node.js Backend Server (runs in Node.js runtime, not browser preview)`,
          "const http = require('http');",
          '',
          'const PORT = Number(process.env.PORT || 3000);',
          '',
          'const server = http.createServer((req, res) => {',
          "  res.setHeader('Content-Type', 'application/json; charset=utf-8');",
          "  if (req.url === '/api/health') {",
          "    res.end(JSON.stringify({ status: 'ok', runtime: 'node', timestamp: new Date().toISOString() }));",
          '    return;',
          '  }',
          "  res.end(JSON.stringify({ message: 'NEXORA Node.js API ready', path: req.url }));",
          '});',
          '',
          'server.listen(PORT, () => {',
          '  console.log(`Server listening on http://localhost:${PORT}`);',
          '});',
          '',
        ].join('\n');
      }
      return `// ${filename}\nexport function initModule() {\n  console.log('${filename} loaded');\n}\n`;
    }
    case 'jsx': {
      const compName =
        javaClassName.charAt(0).toUpperCase() + javaClassName.slice(1) || 'Component';
      return [
        "import React, { useState } from 'react';",
        '',
        `export default function ${compName}({ title = '${compName}' }) {`,
        '  const [count, setCount] = useState(0);',
        '',
        '  return (',
        '    <section className="card">',
        '      <h2>{title}</h2>',
        '      <button type="button" onClick={() => setCount((c) => c + 1)}>',
        '        Clicks: {count}',
        '      </button>',
        '    </section>',
        '  );',
        '}',
        '',
      ].join('\n');
    }
    case 'typescript':
      return [
        `// ${filename}`,
        'export interface RecordItem {',
        '  id: string;',
        '  title: string;',
        '  createdAt: string;',
        '}',
        '',
        'export function createRecord(title: string): RecordItem {',
        '  return {',
        '    id: crypto.randomUUID(),',
        '    title: title.trim(),',
        '    createdAt: new Date().toISOString(),',
        '  };',
        '}',
        '',
      ].join('\n');
    case 'tsx': {
      const compName =
        javaClassName.charAt(0).toUpperCase() + javaClassName.slice(1) || 'AppComponent';
      return [
        "import React, { useState } from 'react';",
        '',
        `export interface ${compName}Props {`,
        '  title?: string;',
        '}',
        '',
        `export const ${compName}: React.FC<${compName}Props> = ({ title = '${compName}' }) => {`,
        '  const [count, setCount] = useState(0);',
        '',
        '  return (',
        '    <section className="p-6 rounded-xl border border-slate-700 bg-slate-900 text-white">',
        '      <h2 className="text-lg font-semibold">{title}</h2>',
        '      <button',
        '        type="button"',
        '        onClick={() => setCount((c) => c + 1)}',
        '        className="mt-3 px-4 py-2 rounded-lg bg-blue-600 text-sm font-medium"',
        '      >',
        '        Count: {count}',
        '      </button>',
        '    </section>',
        '  );',
        '};',
        '',
      ].join('\n');
    }
    case 'vue':
      return [
        '<script setup lang="ts">',
        "import { ref } from 'vue';",
        `const title = ref('${baseName || 'VueComponent'}');`,
        'const count = ref(0);',
        '</script>',
        '',
        '<template>',
        '  <section class="vue-card">',
        '    <h2>{{ title }}</h2>',
        '    <button type="button" @click="count++">Count: {{ count }}</button>',
        '  </section>',
        '</template>',
        '',
        '<style scoped>',
        '.vue-card { padding: 1rem; border-radius: 10px; background: #0f172a; color: #f8fafc; }',
        '</style>',
        '',
      ].join('\n');
    case 'svelte':
      return [
        '<script lang="ts">',
        '  let count = 0;',
        `  export let title = '${baseName || 'SvelteComponent'}';`,
        '</script>',
        '',
        '<section class="svelte-card">',
        '  <h2>{title}</h2>',
        '  <button type="button" on:click={() => (count += 1)}>Count: {count}</button>',
        '</section>',
        '',
        '<style>',
        '  .svelte-card { padding: 1rem; border-radius: 10px; background: #0f172a; color: #f8fafc; }',
        '</style>',
        '',
      ].join('\n');
    case 'json':
      return '{\n  "name": "nexora-module",\n  "version": "1.0.0"\n}\n';
    case 'python': {
      const cleanLower = filename.toLowerCase().split('/').pop() || filename.toLowerCase();
      if (cleanLower === 'app.py' || cleanLower === 'server.py' || cleanLower === 'api.py') {
        return buildFastApiAppPy(baseName === 'app' ? 'NEXORA FastAPI Backend' : baseName);
      }
      return [
        `"""${filename} - Python module (runs in-browser via Pyodide)"""`,
        '',
        'from dataclasses import dataclass',
        'from typing import List',
        '',
        '@dataclass',
        'class Entry:',
        '    id: int',
        '    title: str',
        '',
        'def summarize(entries: List[Entry]) -> str:',
        '    return f"Loaded {len(entries)} entries"',
        '',
        'if __name__ == "__main__":',
        '    items = [Entry(id=1, title="Initial Record"), Entry(id=2, title="Pyodide Browser Runner Ready")]',
        '    print(summarize(items))',
        '',
      ].join('\n');
    }
    case 'java':
      return [
        `// ${filename}`,
        `public class ${javaClassName} {`,
        '    public static void main(String[] args) {',
        `        System.out.println("${javaClassName} started cleanly.");`,
        '    }',
        '}',
        '',
      ].join('\n');
    case 'c':
      return [
        `/* ${filename} */`,
        '#include <stdio.h>',
        '',
        'int main(void) {',
        `    printf("Hello from ${filename}\\n");`,
        '    return 0;',
        '}',
        '',
      ].join('\n');
    case 'cpp':
      return [
        `// ${filename}`,
        '#include <iostream>',
        '#include <string>',
        '',
        'int main() {',
        `    std::string appName = "${baseName || 'NexoraCppApp'}";`,
        '    std::cout << appName << " initialized." << std::endl;',
        '    return 0;',
        '}',
        '',
      ].join('\n');
    case 'csharp':
      return [
        `// ${filename}`,
        'using System;',
        '',
        'namespace NexoraApp',
        '{',
        `    public class ${javaClassName || 'Program'}`,
        '    {',
        '        public static void Main(string[] args)',
        '        {',
        '            Console.WriteLine("NEXORA .NET module ready.");',
        '        }',
        '    }',
        '}',
        '',
      ].join('\n');
    case 'go':
      return [
        `// ${filename}`,
        'package main',
        '',
        'import (',
        '    "encoding/json"',
        '    "fmt"',
        '    "net/http"',
        ')',
        '',
        'func main() {',
        '    http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {',
        '        w.Header().Set("Content-Type", "application/json")',
        '        _ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})',
        '    })',
        '    fmt.Println("Go service listening on :8080")',
        '    _ = http.ListenAndServe(":8080", nil)',
        '}',
        '',
      ].join('\n');
    case 'rust':
      return [
        `// ${filename}`,
        '#[derive(Debug)]',
        'struct Config {',
        '    name: String,',
        '    port: u16,',
        '}',
        '',
        'fn main() {',
        '    let cfg = Config { name: String::from("nexora-service"), port: 8080 };',
        '    println!("Running {} on port {}", cfg.name, cfg.port);',
        '}',
        '',
      ].join('\n');
    case 'ruby':
      return [
        `# ${filename}`,
        'require "json"',
        '',
        'payload = { status: "ok", service: "nexora-ruby" }',
        'puts JSON.pretty_generate(payload)',
        '',
      ].join('\n');
    case 'kotlin':
      return [
        `// ${filename}`,
        'data class ServiceInfo(val name: String, val version: String)',
        '',
        'fun main() {',
        '    val info = ServiceInfo(name = "nexora-kotlin", version = "1.0.0")',
        '    println("Started $info")',
        '}',
        '',
      ].join('\n');
    case 'swift':
      return [
        `// ${filename}`,
        'import Foundation',
        '',
        'struct AppConfig {',
        '    let name: String',
        '    let version: String',
        '}',
        '',
        'let config = AppConfig(name: "NexoraSwift", version: "1.0.0")',
        'print("Initialized \\(config.name) v\\(config.version)")',
        '',
      ].join('\n');
    case 'dart':
      return [
        `// ${filename}`,
        'void main() {',
        '  final items = <String>["workspace", "explorer", "preview"];',
        '  print("Dart module ready: ${items.join(\", \")}");',
        '}',
        '',
      ].join('\n');
    case 'php':
      return [
        '<?php',
        'declare(strict_types=1);',
        '',
        "header('Content-Type: application/json; charset=utf-8');",
        '',
        '$response = [',
        "    'status' => 'ok',",
        `    'module' => '${filename}',`,
        "    'timestamp' => gmdate('c'),",
        '];',
        '',
        'echo json_encode($response, JSON_PRETTY_PRINT);',
        '',
      ].join('\n');
    case 'sql':
      return [
        `-- ${filename}`,
        'CREATE TABLE IF NOT EXISTS records (',
        '  id INTEGER PRIMARY KEY,',
        '  title TEXT NOT NULL,',
        "  category TEXT DEFAULT 'general',",
        '  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
        ');',
        '',
        'SELECT id, title, category, created_at FROM records ORDER BY created_at DESC LIMIT 25;',
        '',
      ].join('\n');
    case 'yaml':
      return [
        `# ${filename}`,
        'name: nexora-project',
        'version: 1.0.0',
        'runtime:',
        '  port: 3000',
        '  env: development',
        'features:',
        '  - multi-language',
        '  - folder-explorer',
        '',
      ].join('\n');
    case 'xml':
      return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<configuration>',
        '  <app name="nexora-project" version="1.0.0" />',
        '</configuration>',
        '',
      ].join('\n');
    case 'markdown':
      return [
        `# ${baseName || 'Project Notes'}`,
        '',
        'Document architecture notes, API endpoints, and setup steps here.',
        '',
        '## Checklist',
        '- [x] Project created in NEXORA',
        '- [ ] Review files & export bundle',
        '',
      ].join('\n');
    case 'shell':
      return [
        '#!/usr/bin/env bash',
        'set -euo pipefail',
        '',
        `echo "Running ${filename}..."`,
        '',
      ].join('\n');
    case 'powershell':
      return [
        `# ${filename}`,
        '$ErrorActionPreference = "Stop"',
        `Write-Host "Running ${filename}..."`,
        '',
      ].join('\n');
    case 'batch':
      return [
        '@echo off',
        `REM ${filename}`,
        'setlocal enabledelayedexpansion',
        'echo Workspace script ready.',
        '',
      ].join('\n');
    case 'dockerfile':
      return [
        'FROM node:20-alpine',
        'WORKDIR /app',
        'COPY package*.json ./',
        'RUN npm ci --omit=dev',
        'COPY . .',
        'EXPOSE 3000',
        'CMD ["npm", "start"]',
        '',
      ].join('\n');
    case 'dotenv':
      return [
        '# Environment configuration template (never commit real secrets)',
        'PORT=3000',
        'NODE_ENV=development',
        'API_BASE_URL=http://localhost:8000',
        '',
      ].join('\n');
    case 'toml':
      return [
        `# ${filename}`,
        '[package]',
        'name = "nexora-project"',
        'version = "0.1.0"',
        'edition = "2021"',
        '',
      ].join('\n');
    case 'ini':
      return [
        `; ${filename}`,
        '[core]',
        'mode = development',
        'indent_size = 2',
        '',
      ].join('\n');
    case 'svg':
      return [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">',
        '  <rect width="128" height="128" rx="28" fill="#1e293b" />',
        '  <path d="M36 86L64 34L92 86H36Z" stroke="#60a5fa" stroke-width="8" stroke-linejoin="round" />',
        '</svg>',
        '',
      ].join('\n');
    default:
      return `# ${filename}\n`;
  }
}

const KEYWORD_SETS: Partial<Record<SupportedLanguageId, Set<string>>> = {
  javascript: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger',
    'default', 'delete', 'do', 'else', 'export', 'extends', 'finally', 'for', 'from',
    'function', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'of', 'return', 'static',
    'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield',
    'true', 'false', 'null', 'undefined',
  ]),
  jsx: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'delete',
    'do', 'else', 'export', 'extends', 'finally', 'for', 'from', 'function', 'if', 'import', 'in',
    'instanceof', 'let', 'new', 'of', 'return', 'static', 'super', 'switch', 'this', 'throw', 'try',
    'typeof', 'var', 'void', 'while', 'yield', 'true', 'false', 'null', 'undefined',
  ]),
  typescript: new Set([
    'abstract', 'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
    'declare', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'finally', 'for',
    'from', 'function', 'if', 'implements', 'import', 'in', 'instanceof', 'interface', 'keyof',
    'let', 'namespace', 'new', 'of', 'private', 'protected', 'public', 'readonly', 'return',
    'static', 'super', 'switch', 'this', 'throw', 'try', 'type', 'typeof', 'var', 'void',
    'while', 'yield', 'true', 'false', 'null', 'undefined',
  ]),
  tsx: new Set([
    'abstract', 'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
    'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'finally', 'for', 'from',
    'function', 'if', 'implements', 'import', 'in', 'instanceof', 'interface', 'let', 'new',
    'of', 'private', 'protected', 'public', 'readonly', 'return', 'static', 'super', 'switch',
    'this', 'throw', 'try', 'type', 'typeof', 'var', 'void', 'while', 'true', 'false', 'null',
    'undefined',
  ]),
  python: new Set([
    'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif',
    'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda',
    'match', 'case', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with',
    'yield', 'True', 'False', 'None',
  ]),
  java: new Set([
    'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'const',
    'continue', 'default', 'do', 'double', 'else', 'enum', 'extends', 'final', 'finally', 'float',
    'for', 'if', 'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native',
    'new', 'package', 'private', 'protected', 'public', 'record', 'return', 'short', 'static',
    'super', 'switch', 'synchronized', 'this', 'throw', 'throws', 'try', 'var', 'void', 'while',
    'true', 'false', 'null',
  ]),
  c: new Set([
    'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do', 'double', 'else',
    'enum', 'extern', 'float', 'for', 'goto', 'if', 'inline', 'int', 'long', 'register',
    'restrict', 'return', 'short', 'signed', 'sizeof', 'static', 'struct', 'switch', 'typedef',
    'union', 'unsigned', 'void', 'volatile', 'while', 'NULL',
  ]),
  cpp: new Set([
    'alignas', 'alignof', 'auto', 'bool', 'break', 'case', 'catch', 'char', 'class', 'const',
    'constexpr', 'continue', 'default', 'delete', 'do', 'double', 'else', 'enum', 'explicit',
    'export', 'extern', 'false', 'float', 'for', 'friend', 'if', 'inline', 'int', 'long',
    'mutable', 'namespace', 'new', 'noexcept', 'nullptr', 'operator', 'override', 'private',
    'protected', 'public', 'return', 'short', 'signed', 'sizeof', 'static', 'struct', 'switch',
    'template', 'this', 'throw', 'true', 'try', 'typedef', 'typename', 'union', 'unsigned',
    'using', 'virtual', 'void', 'volatile', 'while',
  ]),
  csharp: new Set([
    'abstract', 'as', 'async', 'await', 'base', 'bool', 'break', 'byte', 'case', 'catch', 'char',
    'class', 'const', 'continue', 'decimal', 'default', 'delegate', 'do', 'double', 'else', 'enum',
    'explicit', 'extern', 'false', 'finally', 'fixed', 'float', 'for', 'foreach', 'goto', 'if',
    'implicit', 'in', 'int', 'interface', 'internal', 'is', 'lock', 'long', 'namespace', 'new',
    'null', 'object', 'operator', 'out', 'override', 'params', 'private', 'protected', 'public',
    'readonly', 'record', 'ref', 'return', 'sbyte', 'sealed', 'short', 'sizeof', 'static', 'string',
    'struct', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'uint', 'ulong', 'unchecked',
    'unsafe', 'ushort', 'using', 'var', 'virtual', 'void', 'volatile', 'while',
  ]),
  go: new Set([
    'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'fallthrough', 'for',
    'func', 'go', 'goto', 'if', 'import', 'interface', 'map', 'package', 'range', 'return',
    'select', 'struct', 'switch', 'type', 'var', 'true', 'false', 'nil', 'iota',
  ]),
  rust: new Set([
    'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern',
    'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub',
    'ref', 'return', 'self', 'Self', 'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe',
    'use', 'where', 'while',
  ]),
  ruby: new Set([
    'alias', 'and', 'begin', 'break', 'case', 'class', 'def', 'defined?', 'do', 'else', 'elsif',
    'end', 'ensure', 'false', 'for', 'if', 'in', 'module', 'next', 'nil', 'not', 'or', 'redo',
    'require', 'require_relative', 'rescue', 'retry', 'return', 'self', 'super', 'then', 'true',
    'undef', 'unless', 'until', 'when', 'while', 'yield',
  ]),
  kotlin: new Set([
    'abstract', 'actual', 'annotation', 'as', 'break', 'by', 'catch', 'class', 'companion', 'const',
    'constructor', 'continue', 'crossinline', 'data', 'do', 'else', 'enum', 'expect', 'false',
    'final', 'finally', 'for', 'fun', 'if', 'import', 'in', 'infix', 'init', 'inline', 'inner',
    'interface', 'internal', 'is', 'lateinit', 'noinline', 'null', 'object', 'open', 'operator',
    'out', 'override', 'package', 'private', 'protected', 'public', 'reified', 'return', 'sealed',
    'super', 'suspend', 'tailrec', 'this', 'throw', 'true', 'try', 'typealias', 'val', 'var',
    'vararg', 'when', 'where', 'while',
  ]),
  swift: new Set([
    'actor', 'as', 'associatedtype', 'async', 'await', 'break', 'case', 'catch', 'class',
    'continue', 'default', 'defer', 'deinit', 'do', 'else', 'enum', 'extension', 'fallthrough',
    'false', 'fileprivate', 'final', 'for', 'func', 'guard', 'if', 'import', 'in', 'init',
    'inout', 'internal', 'is', 'let', 'mutating', 'nil', 'nonmutating', 'open', 'operator',
    'override', 'private', 'protocol', 'public', 'repeat', 'required', 'rethrows', 'return',
    'self', 'Self', 'static', 'struct', 'subscript', 'super', 'switch', 'throw', 'throws', 'true',
    'try', 'typealias', 'var', 'where', 'while',
  ]),
  dart: new Set([
    'abstract', 'as', 'assert', 'async', 'await', 'break', 'case', 'catch', 'class', 'const',
    'continue', 'covariant', 'default', 'deferred', 'do', 'dynamic', 'else', 'enum', 'export',
    'extends', 'extension', 'external', 'factory', 'false', 'final', 'finally', 'for', 'Function',
    'get', 'hide', 'if', 'implements', 'import', 'in', 'interface', 'is', 'late', 'library',
    'mixin', 'new', 'null', 'on', 'operator', 'part', 'required', 'rethrow', 'return', 'set',
    'show', 'static', 'super', 'switch', 'sync', 'this', 'throw', 'true', 'try', 'typedef', 'var',
    'void', 'while', 'with', 'yield',
  ]),
  php: new Set([
    'abstract', 'and', 'array', 'as', 'break', 'callable', 'case', 'catch', 'class', 'clone',
    'const', 'continue', 'declare', 'default', 'do', 'echo', 'else', 'elseif', 'empty', 'enum',
    'extends', 'final', 'finally', 'fn', 'for', 'foreach', 'function', 'global', 'if',
    'implements', 'include', 'include_once', 'instanceof', 'interface', 'isset', 'match',
    'namespace', 'new', 'or', 'print', 'private', 'protected', 'public', 'readonly', 'require',
    'require_once', 'return', 'static', 'switch', 'throw', 'trait', 'try', 'unset', 'use', 'var',
    'while', 'yield', 'true', 'false', 'null',
  ]),
  sql: new Set([
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE',
    'TABLE', 'IF', 'NOT', 'EXISTS', 'ALTER', 'DROP', 'ADD', 'COLUMN', 'PRIMARY', 'KEY',
    'FOREIGN', 'REFERENCES', 'DEFAULT', 'NULL', 'UNIQUE', 'INDEX', 'JOIN', 'INNER', 'LEFT',
    'RIGHT', 'OUTER', 'ON', 'AS', 'ORDER', 'BY', 'ASC', 'DESC', 'GROUP', 'HAVING', 'LIMIT',
    'OFFSET', 'UNION', 'ALL', 'DISTINCT', 'AND', 'OR', 'IN', 'IS', 'LIKE', 'BETWEEN', 'CASE',
    'WHEN', 'THEN', 'ELSE', 'END', 'BEGIN', 'COMMIT', 'ROLLBACK', 'POLICY', 'ENABLE', 'ROW',
    'LEVEL', 'SECURITY', 'USING', 'WITH', 'CHECK', 'CASCADE', 'RETURNING',
    'select', 'from', 'where', 'insert', 'into', 'values', 'update', 'set', 'delete', 'create',
    'table', 'if', 'not', 'exists', 'alter', 'drop', 'add', 'column', 'primary', 'key',
    'foreign', 'references', 'default', 'null', 'unique', 'index', 'join', 'inner', 'left',
    'right', 'outer', 'on', 'as', 'order', 'by', 'asc', 'desc', 'group', 'having', 'limit',
    'offset', 'union', 'all', 'distinct', 'and', 'or', 'in', 'is', 'like', 'between', 'case',
    'when', 'then', 'else', 'end', 'begin', 'commit', 'rollback', 'policy', 'enable', 'row',
    'level', 'security', 'using', 'with', 'check', 'cascade', 'returning',
  ]),
  shell: new Set([
    'if', 'then', 'else', 'elif', 'fi', 'case', 'esac', 'for', 'select', 'while', 'until', 'do',
    'done', 'in', 'function', 'time', 'export', 'local', 'readonly', 'set', 'unset', 'return',
    'exit', 'echo', 'printf', 'cd', 'pwd', 'source',
  ]),
  powershell: new Set([
    'begin', 'break', 'catch', 'class', 'continue', 'data', 'define', 'do', 'dynamicparam', 'else',
    'elseif', 'end', 'enum', 'exit', 'filter', 'finally', 'for', 'foreach', 'from', 'function',
    'if', 'in', 'param', 'process', 'return', 'switch', 'throw', 'trap', 'try', 'until', 'using',
    'var', 'while', 'workflow', 'Write-Host', 'Write-Output',
  ]),
  batch: new Set([
    'echo', 'off', 'on', 'set', 'setlocal', 'endlocal', 'if', 'else', 'exist', 'defined', 'for',
    'in', 'do', 'goto', 'call', 'exit', 'pause', 'rem', 'REM', 'ECHO', 'SET', 'IF', 'GOTO',
  ]),
  dockerfile: new Set([
    'FROM', 'AS', 'RUN', 'CMD', 'LABEL', 'MAINTAINER', 'EXPOSE', 'ENV', 'ADD', 'COPY',
    'ENTRYPOINT', 'VOLUME', 'USER', 'WORKDIR', 'ARG', 'ONBUILD', 'STOPSIGNAL', 'HEALTHCHECK',
    'SHELL',
  ]),
};

const TYPE_SETS: Partial<Record<SupportedLanguageId, Set<string>>> = {
  javascript: new Set([
    'Array', 'Boolean', 'Date', 'Error', 'JSON', 'Map', 'Math', 'Number', 'Object', 'Promise',
    'RegExp', 'Set', 'String', 'Symbol', 'console', 'document', 'window', 'localStorage', 'fetch',
  ]),
  jsx: new Set([
    'React', 'useState', 'useEffect', 'useMemo', 'useCallback', 'useRef', 'Array', 'Promise',
    'console', 'document', 'window', 'fetch',
  ]),
  typescript: new Set([
    'string', 'number', 'boolean', 'unknown', 'never', 'any', 'object', 'symbol', 'bigint',
    'Array', 'Promise', 'Record', 'Partial', 'Required', 'Omit', 'Pick', 'Map', 'Set', 'Date',
    'Error', 'JSON', 'Math', 'console', 'document', 'window', 'fetch',
  ]),
  tsx: new Set([
    'React', 'FC', 'useState', 'useEffect', 'useMemo', 'useCallback', 'useRef', 'string',
    'number', 'boolean', 'unknown', 'never', 'any', 'Record', 'Partial', 'Promise', 'Array',
    'console', 'document', 'window', 'fetch',
  ]),
  python: new Set([
    'int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'tuple', 'bytes', 'object', 'print',
    'len', 'range', 'enumerate', 'zip', 'isinstance', 'Exception', 'List', 'Dict', 'Optional',
    'Tuple', 'dataclass', 'self', 'cls',
  ]),
  java: new Set([
    'String', 'Integer', 'Double', 'Boolean', 'Long', 'List', 'ArrayList', 'Map', 'HashMap',
    'Set', 'Optional', 'System', 'Math', 'Object', 'Exception', 'RuntimeException', 'Override',
  ]),
  csharp: new Set(['Console', 'Task', 'List', 'Dictionary', 'Guid', 'DateTime', 'Exception', 'IEnumerable']),
  go: new Set(['string', 'int', 'int64', 'uint', 'float64', 'bool', 'byte', 'rune', 'error', 'any', 'fmt', 'http']),
  rust: new Set(['String', 'str', 'Vec', 'Option', 'Result', 'Box', 'HashMap', 'u8', 'u16', 'u32', 'u64', 'usize', 'i32', 'i64', 'f64', 'bool', 'println']),
  kotlin: new Set(['String', 'Int', 'Long', 'Double', 'Boolean', 'List', 'Map', 'Set', 'Unit', 'println']),
  swift: new Set(['String', 'Int', 'Double', 'Bool', 'Array', 'Dictionary', 'Set', 'URL', 'Data', 'print']),
  dart: new Set(['String', 'int', 'double', 'bool', 'List', 'Map', 'Set', 'Future', 'Stream', 'Widget', 'print']),
  c: new Set(['size_t', 'uint8_t', 'uint16_t', 'uint32_t', 'int32_t', 'FILE', 'printf', 'malloc', 'free']),
  cpp: new Set(['std', 'string', 'vector', 'map', 'set', 'unordered_map', 'cout', 'cin', 'endl', 'size_t', 'unique_ptr', 'shared_ptr']),
  php: new Set(['string', 'int', 'float', 'bool', 'array', 'iterable', 'object', 'callable', 'json_encode', 'json_decode', 'header', 'gmdate']),
  sql: new Set(['INTEGER', 'INT', 'BIGINT', 'TEXT', 'VARCHAR', 'BOOLEAN', 'BOOL', 'TIMESTAMP', 'TIMESTAMPTZ', 'DATE', 'UUID', 'JSONB', 'NUMERIC', 'SERIAL', 'CURRENT_TIMESTAMP', 'integer', 'text', 'varchar', 'boolean', 'timestamp', 'timestamptz', 'uuid', 'jsonb']),
};

function tokenizeQuotedString(
  line: string,
  startIdx: number,
  quote: string
): { text: string; nextIdx: number } {
  let i = startIdx + 1;
  while (i < line.length) {
    const ch = line[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === quote) {
      i += 1;
      break;
    }
    i += 1;
  }
  return { text: line.slice(startIdx, i), nextIdx: i };
}

function tokenizeMarkupLine(line: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;

  while (i < line.length) {
    if (line.startsWith('<!--', i)) {
      const end = line.indexOf('-->', i + 4);
      const sliceEnd = end === -1 ? line.length : end + 3;
      tokens.push({ kind: 'comment', text: line.slice(i, sliceEnd) });
      i = sliceEnd;
      continue;
    }

    if (line[i] === '<') {
      const tagMatch = line.slice(i).match(/^<\/?[a-zA-Z!?][a-zA-Z0-9:-]*/);
      if (tagMatch) {
        tokens.push({ kind: 'tag', text: tagMatch[0] });
        i += tagMatch[0].length;
        while (i < line.length) {
          if (line[i] === '>' || line.startsWith('/>', i) || line.startsWith('?>', i)) {
            const closeBracket = line.startsWith('/>', i)
              ? '/>'
              : line.startsWith('?>', i)
                ? '?>'
                : '>';
            tokens.push({ kind: 'tag', text: closeBracket });
            i += closeBracket.length;
            break;
          }
          if (line[i] === '"' || line[i] === "'") {
            const str = tokenizeQuotedString(line, i, line[i]);
            tokens.push({ kind: 'string', text: str.text });
            i = str.nextIdx;
            continue;
          }
          const attrMatch = line.slice(i).match(/^[a-zA-Z_:][a-zA-Z0-9_.:-]*/);
          if (attrMatch) {
            tokens.push({ kind: 'attr', text: attrMatch[0] });
            i += attrMatch[0].length;
            continue;
          }
          const spaceOrOp = line.slice(i).match(/^[\s=]+/);
          if (spaceOrOp) {
            tokens.push({ kind: 'plain', text: spaceOrOp[0] });
            i += spaceOrOp[0].length;
            continue;
          }
          tokens.push({ kind: 'plain', text: line[i] });
          i += 1;
        }
        continue;
      }
    }

    const nextSpecial = line.indexOf('<', i + 1);
    const chunkEnd = nextSpecial === -1 ? line.length : nextSpecial;
    tokens.push({ kind: 'plain', text: line.slice(i, chunkEnd) });
    i = chunkEnd;
  }

  return tokens;
}

function tokenizeJsonLine(line: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];
    if (ch === '"' || ch === "'") {
      const str = tokenizeQuotedString(line, i, ch);
      const after = line.slice(str.nextIdx);
      const isKey = /^\s*:/.test(after);
      tokens.push({ kind: isKey ? 'key' : 'string', text: str.text });
      i = str.nextIdx;
      continue;
    }
    const numMatch = line.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
    if (numMatch && (i === 0 || !/[a-zA-Z0-9_]/.test(line[i - 1]))) {
      tokens.push({ kind: 'number', text: numMatch[0] });
      i += numMatch[0].length;
      continue;
    }
    const litMatch = line.slice(i).match(/^(?:true|false|null)\b/);
    if (litMatch && (i === 0 || !/[a-zA-Z0-9_]/.test(line[i - 1]))) {
      tokens.push({ kind: 'keyword', text: litMatch[0] });
      i += litMatch[0].length;
      continue;
    }
    if (line.startsWith('//', i)) {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }
    tokens.push({ kind: 'plain', text: ch });
    i += 1;
  }

  return tokens;
}

function tokenizeYamlLine(line: string): SyntaxToken[] {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#')) {
    return [{ kind: 'comment', text: line }];
  }
  const keyMatch = line.match(/^(\s*(?:-\s+)?)([a-zA-Z0-9_.-]+)(\s*:)(.*)$/);
  if (keyMatch) {
    const tokens: SyntaxToken[] = [];
    if (keyMatch[1]) tokens.push({ kind: 'operator', text: keyMatch[1] });
    tokens.push({ kind: 'key', text: keyMatch[2] });
    tokens.push({ kind: 'operator', text: keyMatch[3] });
    const rest = keyMatch[4];
    if (rest) {
      const commentIdx = rest.indexOf(' #');
      const valuePart = commentIdx !== -1 ? rest.slice(0, commentIdx) : rest;
      const commentPart = commentIdx !== -1 ? rest.slice(commentIdx) : '';
      const vTrim = valuePart.trim();
      if (!vTrim) {
        tokens.push({ kind: 'plain', text: valuePart });
      } else if (/^(?:true|false|null|yes|no|on|off)$/i.test(vTrim)) {
        tokens.push({ kind: 'keyword', text: valuePart });
      } else if (/^-?\d+(?:\.\d+)?$/.test(vTrim)) {
        tokens.push({ kind: 'number', text: valuePart });
      } else {
        tokens.push({ kind: 'string', text: valuePart });
      }
      if (commentPart) tokens.push({ kind: 'comment', text: commentPart });
    }
    return tokens;
  }
  if (/^\s*-\s+/.test(line)) {
    const dashMatch = line.match(/^(\s*-\s+)(.*)$/);
    if (dashMatch) {
      return [
        { kind: 'operator', text: dashMatch[1] },
        { kind: 'string', text: dashMatch[2] },
      ];
    }
  }
  return [{ kind: 'plain', text: line }];
}

function tokenizeKeyValueConfigLine(line: string, langId: 'dotenv' | 'toml' | 'ini'): SyntaxToken[] {
  const trimmed = line.trimStart();
  if (!trimmed) return [{ kind: 'plain', text: line }];
  if (trimmed.startsWith('#') || (langId === 'ini' && trimmed.startsWith(';'))) {
    return [{ kind: 'comment', text: line }];
  }
  if ((langId === 'toml' || langId === 'ini') && /^\[[^\]]+\]\s*(?:[#;].*)?$/.test(trimmed)) {
    return [{ kind: 'tag', text: line }];
  }
  const eqMatch = line.match(/^(\s*(?:export\s+)?)([A-Za-z0-9_.-]+)(\s*=\s*)(.*)$/);
  if (eqMatch) {
    const tokens: SyntaxToken[] = [];
    if (eqMatch[1]) tokens.push({ kind: 'keyword', text: eqMatch[1] });
    tokens.push({ kind: 'key', text: eqMatch[2] });
    tokens.push({ kind: 'operator', text: eqMatch[3] });
    const val = eqMatch[4];
    if (/^(?:true|false)$/i.test(val.trim())) {
      tokens.push({ kind: 'keyword', text: val });
    } else if (/^-?\d+(?:\.\d+)?$/.test(val.trim())) {
      tokens.push({ kind: 'number', text: val });
    } else {
      tokens.push({ kind: 'string', text: val });
    }
    return tokens;
  }
  return [{ kind: 'plain', text: line }];
}

function tokenizeMarkdownLine(line: string): SyntaxToken[] {
  if (/^\s{0,3}#{1,6}\s/.test(line)) {
    return [{ kind: 'keyword', text: line }];
  }
  if (/^\s*```/.test(line)) {
    return [{ kind: 'comment', text: line }];
  }
  if (/^\s*>/.test(line)) {
    return [{ kind: 'comment', text: line }];
  }
  if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) {
    const m = line.match(/^(\s*(?:[-*+]|\d+\.)\s+)(.*)$/);
    if (m) {
      return [
        { kind: 'operator', text: m[1] },
        { kind: 'plain', text: m[2] },
      ];
    }
  }
  return [{ kind: 'plain', text: line }];
}

function tokenizeCssLine(line: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;

  while (i < line.length) {
    if (line.startsWith('/*', i)) {
      const end = line.indexOf('*/', i + 2);
      const sliceEnd = end === -1 ? line.length : end + 2;
      tokens.push({ kind: 'comment', text: line.slice(i, sliceEnd) });
      i = sliceEnd;
      continue;
    }
    if (line.startsWith('//', i)) {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }
    if (line[i] === '"' || line[i] === "'") {
      const str = tokenizeQuotedString(line, i, line[i]);
      tokens.push({ kind: 'string', text: str.text });
      i = str.nextIdx;
      continue;
    }
    if (line[i] === '$') {
      const scssVar = line.slice(i).match(/^\$[a-zA-Z_-][a-zA-Z0-9_-]*/);
      if (scssVar) {
        tokens.push({ kind: 'type', text: scssVar[0] });
        i += scssVar[0].length;
        continue;
      }
    }
    if (line[i] === '#') {
      const hexOrId = line.slice(i).match(/^#[a-zA-Z0-9_-]+/);
      if (hexOrId) {
        tokens.push({ kind: 'number', text: hexOrId[0] });
        i += hexOrId[0].length;
        continue;
      }
    }
    const propMatch = line.slice(i).match(/^(--?[a-zA-Z-]+)(?=\s*:)/);
    if (propMatch && (i === 0 || /[\s{;]/.test(line[i - 1]))) {
      tokens.push({ kind: 'attr', text: propMatch[1] });
      i += propMatch[1].length;
      continue;
    }
    const atRule = line.slice(i).match(/^@[a-zA-Z-]+/);
    if (atRule) {
      tokens.push({ kind: 'keyword', text: atRule[0] });
      i += atRule[0].length;
      continue;
    }
    const numMatch = line.slice(i).match(/^-?\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms|deg)?/);
    if (numMatch && (i === 0 || !/[a-zA-Z0-9_-]/.test(line[i - 1]))) {
      tokens.push({ kind: 'number', text: numMatch[0] });
      i += numMatch[0].length;
      continue;
    }
    tokens.push({ kind: 'plain', text: line[i] });
    i += 1;
  }

  return tokens;
}

function tokenizeCodeLine(line: string, langId: SupportedLanguageId): SyntaxToken[] {
  const keywords = KEYWORD_SETS[langId];
  const types = TYPE_SETS[langId];
  const tokens: SyntaxToken[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Comments
    if (
      (langId === 'python' ||
        langId === 'ruby' ||
        langId === 'shell' ||
        langId === 'powershell' ||
        langId === 'dockerfile') &&
      ch === '#'
    ) {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }
    if (langId === 'batch' && /^\s*(?:rem\b|::)/i.test(line.slice(i)) && i === line.search(/\S|$/)) {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }
    if (langId === 'sql' && line.startsWith('--', i)) {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }
    if (langId === 'php' && ch === '#') {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }
    if (
      langId !== 'python' &&
      langId !== 'ruby' &&
      langId !== 'sql' &&
      langId !== 'shell' &&
      langId !== 'dockerfile' &&
      line.startsWith('//', i)
    ) {
      tokens.push({ kind: 'comment', text: line.slice(i) });
      break;
    }
    if (line.startsWith('/*', i)) {
      const end = line.indexOf('*/', i + 2);
      const sliceEnd = end === -1 ? line.length : end + 2;
      tokens.push({ kind: 'comment', text: line.slice(i, sliceEnd) });
      i = sliceEnd;
      continue;
    }

    // Preprocessor / PHP tags / Decorators
    if ((langId === 'c' || langId === 'cpp') && ch === '#') {
      const directive = line.slice(i).match(/^#[a-zA-Z_]+/);
      if (directive) {
        tokens.push({ kind: 'keyword', text: directive[0] });
        i += directive[0].length;
        continue;
      }
    }
    if (langId === 'php' && (line.startsWith('<?php', i) || line.startsWith('?>', i))) {
      const marker = line.startsWith('<?php', i) ? '<?php' : '?>';
      tokens.push({ kind: 'tag', text: marker });
      i += marker.length;
      continue;
    }
    if ((langId === 'python' || langId === 'java' || langId === 'typescript' || langId === 'kotlin' || langId === 'dart' || langId === 'swift') && ch === '@') {
      const dec = line.slice(i).match(/^@[a-zA-Z_][a-zA-Z0-9_.]*/);
      if (dec) {
        tokens.push({ kind: 'attr', text: dec[0] });
        i += dec[0].length;
        continue;
      }
    }

    // Shell / PHP / PowerShell variables
    if ((langId === 'php' || langId === 'shell' || langId === 'powershell') && ch === '$') {
      const varMatch = line.slice(i).match(/^\$\{?[a-zA-Z_][a-zA-Z0-9_]*\}?/);
      if (varMatch) {
        tokens.push({ kind: 'attr', text: varMatch[0] });
        i += varMatch[0].length;
        continue;
      }
    }

    // Strings
    if (ch === '"' || ch === "'" || ch === '`') {
      const str = tokenizeQuotedString(line, i, ch);
      tokens.push({ kind: 'string', text: str.text });
      i = str.nextIdx;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_$]/.test(line[i - 1]))) {
      const numMatch = line.slice(i).match(/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)/);
      if (numMatch) {
        tokens.push({ kind: 'number', text: numMatch[0] });
        i += numMatch[0].length;
        continue;
      }
    }

    // Identifiers
    if (/[a-zA-Z_]/.test(ch)) {
      const identMatch = line.slice(i).match(/^[a-zA-Z_][a-zA-Z0-9_-]*/);
      if (identMatch) {
        const word = identMatch[0];
        const nextChar = line[i + word.length];
        if (keywords?.has(word)) {
          tokens.push({ kind: 'keyword', text: word });
        } else if (types?.has(word)) {
          tokens.push({ kind: 'type', text: word });
        } else if (nextChar === '(') {
          tokens.push({ kind: 'function', text: word });
        } else {
          tokens.push({ kind: 'plain', text: word });
        }
        i += word.length;
        continue;
      }
    }

    tokens.push({ kind: 'plain', text: ch });
    i += 1;
  }

  return tokens;
}

export function tokenizeCodeLines(
  code: string,
  filename: string,
  overrideId?: SupportedLanguageId | null
): SyntaxToken[][] {
  const lang = detectLanguageFromFilename(filename, overrideId);
  const lines = code.split('\n');

  return lines.map((line) => {
    if (!line) return [{ kind: 'plain', text: '' }];
    switch (lang.id) {
      case 'html':
      case 'vue':
      case 'svelte':
      case 'xml':
      case 'svg':
        return tokenizeMarkupLine(line);
      case 'css':
      case 'scss':
      case 'less':
        return tokenizeCssLine(line);
      case 'json':
        return tokenizeJsonLine(line);
      case 'yaml':
        return tokenizeYamlLine(line);
      case 'dotenv':
      case 'toml':
      case 'ini':
        return tokenizeKeyValueConfigLine(line, lang.id);
      case 'markdown':
        return tokenizeMarkdownLine(line);
      case 'text':
      case 'image':
        return [{ kind: 'plain', text: line }];
      default:
        return tokenizeCodeLine(line, lang.id);
    }
  });
}

export function getTokenTailwindClass(kind: SyntaxTokenKind): string {
  switch (kind) {
    case 'keyword':
      return 'text-fuchsia-300';
    case 'type':
      return 'text-cyan-300';
    case 'string':
      return 'text-emerald-300';
    case 'number':
      return 'text-amber-300';
    case 'comment':
      return 'text-slate-500 italic';
    case 'tag':
      return 'text-blue-400';
    case 'attr':
      return 'text-sky-300';
    case 'key':
      return 'text-indigo-300';
    case 'function':
      return 'text-yellow-200';
    case 'operator':
      return 'text-indigo-300';
    default:
      return 'text-indigo-100';
  }
}

function formatBraceBasedCode(code: string, indentSize = 2): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  let depth = 0;
  const out: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (out.length > 0 && out[out.length - 1] !== '') {
        out.push('');
      }
      continue;
    }

    const startsWithClosing = /^[}\])]/.test(trimmed);
    if (startsWithClosing) {
      depth = Math.max(0, depth - 1);
    }

    out.push(`${' '.repeat(depth * indentSize)}${trimmed}`);

    const strippedStrings = trimmed
      .replace(/(["'`])(?:\\.|(?!\1).)*\1/g, '')
      .replace(/\/\/.*$/, '');
    const opens = (strippedStrings.match(/[{[(]/g) || []).length;
    const closes = (strippedStrings.match(/[}\])]/g) || []).length;
    const net = opens - closes;
    if (startsWithClosing) {
      depth = Math.max(0, depth + Math.max(0, net + 1));
    } else {
      depth = Math.max(0, depth + net);
    }
  }

  return `${out.join('\n').trimEnd()}\n`;
}

function formatHtmlCode(code: string): string {
  const voidTags = new Set([
    'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link',
    'meta', 'param', 'source', 'track', 'wbr',
  ]);
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  let depth = 0;
  let insideRawBlock = false;
  const out: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (out.length > 0 && out[out.length - 1] !== '') out.push('');
      continue;
    }

    if (insideRawBlock) {
      if (/^<\/(?:script|style|pre|textarea|template)\b/i.test(trimmed)) {
        insideRawBlock = false;
        depth = Math.max(0, depth - 1);
        out.push(`${'  '.repeat(depth)}${trimmed}`);
      } else {
        out.push(rawLine.trimEnd());
      }
      continue;
    }

    if (/^<\//.test(trimmed)) {
      depth = Math.max(0, depth - 1);
    }

    out.push(`${'  '.repeat(depth)}${trimmed}`);

    if (
      /^<(?:script|style|pre|textarea)\b[^>]*>$/i.test(trimmed) &&
      !/<\/(?:script|style|pre|textarea)>/i.test(trimmed)
    ) {
      insideRawBlock = true;
      depth += 1;
      continue;
    }

    const openMatch = trimmed.match(/^<([a-zA-Z0-9-]+)\b[^>]*>$/);
    if (
      openMatch &&
      !trimmed.endsWith('/>') &&
      !trimmed.startsWith('<!') &&
      !trimmed.startsWith('<?') &&
      !voidTags.has(openMatch[1].toLowerCase()) &&
      !new RegExp(`</${openMatch[1]}>`, 'i').test(trimmed)
    ) {
      depth += 1;
    }
  }

  return `${out.join('\n').trimEnd()}\n`;
}

function normalizeWhitespaceOnly(code: string): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n').map((l) => l.trimEnd());
  return `${lines.join('\n').trimEnd()}\n`;
}

export function formatSourceCodeByExtension(
  code: string,
  filename: string,
  overrideId?: SupportedLanguageId | null
): { formatted: string; changed: boolean; error?: string } {
  const lang = detectLanguageFromFilename(filename, overrideId);

  if (lang.id === 'image') {
    return { formatted: code, changed: false };
  }

  if (lang.id === 'json') {
    try {
      const parsed = JSON.parse(code);
      const formatted = `${JSON.stringify(parsed, null, 2)}\n`;
      return { formatted, changed: formatted !== code };
    } catch (err: unknown) {
      return {
        formatted: code,
        changed: false,
        error: err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON syntax.',
      };
    }
  }

  let formatted = code;
  if (lang.id === 'html' || lang.id === 'svg' || lang.id === 'xml' || lang.id === 'vue' || lang.id === 'svelte') {
    formatted = formatHtmlCode(code);
  } else if (
    lang.id === 'css' ||
    lang.id === 'scss' ||
    lang.id === 'less' ||
    lang.id === 'javascript' ||
    lang.id === 'jsx' ||
    lang.id === 'typescript' ||
    lang.id === 'tsx' ||
    lang.id === 'php' ||
    lang.id === 'rust' ||
    lang.id === 'swift' ||
    lang.id === 'dart'
  ) {
    formatted = formatBraceBasedCode(code, 2);
  } else if (
    lang.id === 'java' ||
    lang.id === 'c' ||
    lang.id === 'cpp' ||
    lang.id === 'csharp' ||
    lang.id === 'go' ||
    lang.id === 'kotlin'
  ) {
    formatted = formatBraceBasedCode(code, 4);
  } else {
    formatted = normalizeWhitespaceOnly(code);
  }

  return {
    formatted,
    changed: formatted !== code,
  };
}
