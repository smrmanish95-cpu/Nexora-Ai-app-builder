import JSZip from 'jszip';
import { bundleProjectFiles, PlatformTarget, ProjectFiles } from './templates';
import { buildOfflineZipBlob } from './zipArchive';
import { sanitizeAndroidPackageId } from './aiResponseParser';
import {
  buildFastApiAppPy,
  buildFlaskAppPy,
  buildPythonDeploymentReadmeSection,
  detectPythonProjectInfo,
  inferPythonRequirementsTxt,
} from './pythonBackendSupport';
import {
  injectPythonBridgeIntoScriptJs,
  shouldUsePythonApiBridge,
} from './pythonBridge';
import { sanitizeProjectFilesForHttps } from './httpsReady';
import {
  buildOfflineDeploymentReadme,
  ensureOfflineAppProjectFiles,
} from './offlineAppBuilder';
import { buildAndroidNativeProjectMap } from './androidApkBuilder';

export async function loadLocalJSZip(): Promise<typeof JSZip> {
  return JSZip;
}

// Backwards-compatible alias (now powered locally by bundled jszip without external CDN calls)
export const loadJSZipFromCdn = loadLocalJSZip;

async function generateZipBlobSafely(
  entries: Array<{ path: string; data: string | Uint8Array }>
): Promise<Blob> {
  try {
    const zip = new JSZip();
    for (const entry of entries) {
      const cleanPath = entry.path.replace(/^\/+/, '').trim();
      if (cleanPath) {
        zip.file(cleanPath, entry.data);
      }
    }
    return await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  } catch {
    return buildOfflineZipBlob(entries);
  }
}

export function slugifyAppName(name: string, fallback = 'nexora-app'): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

export function sanitizePackageIdSlug(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 24);
  return cleaned || 'nexoraapp';
}

export function triggerBlobDownload(filename: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function dataUrlToUint8Array(value: string): Uint8Array | null {
  const match = value.match(/^data:[^;]+;base64,([A-Za-z0-9+/=]+)$/);
  if (!match || !match[1]) return null;
  try {
    const binary = atob(match[1]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function toZipPayload(content: string): string | Uint8Array {
  return dataUrlToUint8Array(content) ?? content;
}

export function buildEnvExampleContent(appName: string): string {
  const safeName = appName.trim() || 'NEXORA App';
  return [
    `# ${safeName} - Environment Variables Template`,
    '# Copy this file to ".env" for local development in VS Code.',
    '# NEVER commit real secret keys or tokens to Git.',
    '',
    '# Cloud AI Providers (Optional Free-Tier Keys — Zero-Key Puter.js & Pollinations built-in)',
    'GEMINI_API_KEY=',
    'GEMINI_MODEL=gemini-3.8-flash',
    'GROQ_API_KEY=',
    'GROQ_MODEL=llama-3.3-70b-versatile',
    'CEREBRAS_API_KEY=',
    'CEREBRAS_MODEL=llama3.3-70b',
    'OPENROUTER_API_KEY=',
    'OPENROUTER_MODEL=deepseek/deepseek-chat-v3-0324:free',
    '',
    '# NEXORA RBAC, Admin Allowlist & Shared Fallback (Server-Side)',
    'NEXORA_ADMIN_EMAILS=',
    'NEXORA_SHARED_FALLBACK_KEY=',
    'NEXORA_SHARED_FALLBACK_PROVIDER=gemini',
    'NEXORA_DAILY_FREE_QUOTA=15',
    'NEXORA_DAILY_PRO_QUOTA=200',
    'NEXORA_GUEST_SESSION_QUOTA=10',
    '',
    '# Server Runtime & CORS',
    'APP_URL=http://localhost:3000',
    'PORT=3000',
    'CORS_ORIGINS=',
    '',
    '# Firebase Auth & Cloud Firestore',
    'FIREBASE_WEB_API_KEY=',
    'FIREBASE_AUTH_DOMAIN=',
    'FIREBASE_PROJECT_ID=',
    'FIRESTORE_DATABASE_ID=(default)',
    'FIREBASE_STORAGE_BUCKET=',
    'FIREBASE_MESSAGING_SENDER_ID=',
    'FIREBASE_APP_ID=',
    '',
    '# Supabase Backend',
    'SUPABASE_URL=',
    'SUPABASE_ANON_KEY=',
    '',
    '# GitHub CI/CD (APK/EXE Builds) & Live Web Hosting',
    'GITHUB_TOKEN=',
    'GITHUB_REPO=',
    'GITHUB_BRANCH=main',
    'NETLIFY_AUTH_TOKEN=',
    'NETLIFY_SITE_ID=',
    'VERCEL_TOKEN=',
    '',
  ].join('\n');
}

export function buildReadmeMarkdown(params: {
  appName: string;
  platform: PlatformTarget | 'Website' | 'Android APK' | 'Windows EXE';
  prompt: string;
  filesList: string[];
  mode: 'website-zip' | 'capacitor-apk' | 'electron-exe' | 'vscode-source';
}): string {
  const { appName, platform, prompt, filesList, mode } = params;
  const runSection =
    mode === 'capacitor-apk'
      ? [
          '## Android APK Build (Capacitor)',
          '',
          '```bash',
          'npm install',
          'npx cap add android',
          'npx cap sync android',
          'cd android && ./gradlew assembleDebug',
          '```',
        ]
      : mode === 'electron-exe'
        ? [
            '## Windows EXE Build (Electron)',
            '',
            '```bash',
            'npm install',
            'npm run start      # Run desktop window locally',
            'npm run build:win  # Build Windows x64 portable .exe in dist/',
            '```',
          ]
        : mode === 'vscode-source'
          ? [
              '## Open in VS Code & Run Locally',
              '',
              '```bash',
              'cp .env.example .env   # Add your own local API keys without committing .env',
              'npm install',
              'npm run dev            # Launches local static dev server',
              '```',
            ]
          : [
              '## Running Locally',
              '',
              'Open `index.html` directly in a browser or serve this directory with any static web server:',
              '',
              '```bash',
              'npx serve .',
              '```',
            ];

  return [
    `# ${appName}`,
    '',
    `Generated with **NEXORA AI Software Builder** (${platform}).`,
    '',
    prompt.trim() ? `> ${prompt.trim()}` : '',
    '',
    '## Included Files',
    '',
    ...filesList.map((f) => `- \`${f}\``),
    '',
    ...runSection,
    '',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export interface ZipExportResult {
  filename: string;
  byteLength: number;
  fileCount: number;
  includedFiles: string[];
}

export interface BuiltWebsiteZip extends ZipExportResult {
  blob: Blob;
  packageMap: Record<string, string>;
}

export async function buildWebsiteZipBlob(params: {
  files: ProjectFiles;
  appName: string;
  prompt: string;
  pythonApiUrl?: string;
  localApiUrl?: string;
}): Promise<BuiltWebsiteZip> {
  const normalizedSource = sanitizeProjectFilesForHttps(params.files, {
    appName: params.appName,
  });
  const packageMap: Record<string, string> = {};
  const coreOrder = ['index.html', 'style.css', 'script.js', 'manifest.json'];

  for (const name of coreOrder) {
    if (normalizedSource[name] !== undefined) {
      packageMap[name] = normalizedSource[name];
    }
  }

  for (const [name, content] of Object.entries(normalizedSource)) {
    const clean = name.replace(/^\/+/, '');
    if (clean && packageMap[clean] === undefined) {
      packageMap[clean] = content;
    }
  }

  if (!packageMap['index.html']) {
    packageMap['index.html'] =
      '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>NEXORA App</title>\n  <link rel="stylesheet" href="./style.css" />\n</head>\n<body>\n  <script src="./script.js"></script>\n</body>\n</html>\n';
  }
  if (!packageMap['style.css']) {
    packageMap['style.css'] = '/* Stylesheet */\n';
  }
  if (!packageMap['script.js']) {
    packageMap['script.js'] = '// Application script\n';
  }

  const pyInfo = detectPythonProjectInfo(packageMap);
  if (pyInfo.hasPythonFiles && !packageMap['requirements.txt']) {
    packageMap['requirements.txt'] = inferPythonRequirementsTxt(
      packageMap,
      pyInfo.framework
    );
  }
  if (
    packageMap['script.js'] !== undefined &&
    shouldUsePythonApiBridge(packageMap, params.pythonApiUrl, params.localApiUrl)
  ) {
    packageMap['script.js'] = injectPythonBridgeIntoScriptJs(packageMap['script.js'], {
      pythonApiUrl: params.pythonApiUrl,
      localApiUrl: params.localApiUrl,
      appName: params.appName,
    });
  }
  const pySection = buildPythonDeploymentReadmeSection(packageMap);

  const fileKeysForReadme = [...Object.keys(packageMap), 'README.md'];
  const baseReadme = buildReadmeMarkdown({
    appName: params.appName,
    platform: 'Website',
    prompt: params.prompt,
    filesList: fileKeysForReadme,
    mode: 'website-zip',
  });
  packageMap['README.md'] = pySection ? `${baseReadme}\n${pySection}\n` : baseReadme;

  const blob = await generateZipBlobSafely(
    Object.entries(packageMap).map(([filePath, content]) => ({
      path: filePath,
      data: toZipPayload(content),
    }))
  );

  const slug = slugifyAppName(params.appName, 'nexora-website');
  const filename = `${slug}-website.zip`;

  return {
    blob,
    packageMap,
    filename,
    byteLength: blob.size,
    fileCount: Object.keys(packageMap).length,
    includedFiles: Object.keys(packageMap),
  };
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function exportWebsiteZip(params: {
  files: ProjectFiles;
  appName: string;
  prompt: string;
  pythonApiUrl?: string;
  localApiUrl?: string;
}): Promise<ZipExportResult> {
  const built = await buildWebsiteZipBlob(params);
  triggerBlobDownload(built.filename, built.blob);

  return {
    filename: built.filename,
    byteLength: built.byteLength,
    fileCount: built.fileCount,
    includedFiles: built.includedFiles,
  };
}

export function buildCapacitorWebBundleMap(params: {
  files: ProjectFiles;
  appName: string;
  packageId?: string;
  prompt?: string;
}): {
  packageMap: Record<string, string>;
  appName: string;
  packageId: string;
  filename: string;
} {
  const safeAppName = (params.appName || '').trim() || 'NexoraApp';
  const pkgSlug = slugifyAppName(safeAppName, 'nexora-capacitor-app');
  const idSlug = sanitizePackageIdSlug(safeAppName);
  const resolvedAppId = sanitizeAndroidPackageId(params.packageId) || `com.nexora.${idSlug}`;

  const normalizedSource = sanitizeProjectFilesForHttps(params.files, {
    appName: safeAppName,
  });
  const packageMap: Record<string, string> = {};
  const coreOrder = ['index.html', 'style.css', 'script.js', 'manifest.json'];

  for (const name of coreOrder) {
    const val = normalizedSource[name];
    if (typeof val === 'string' && val.trim()) {
      packageMap[`www/${name}`] = val;
    }
  }

  for (const [rawName, content] of Object.entries(normalizedSource)) {
    const clean = rawName.replace(/^\/+/, '').trim();
    if (!clean || packageMap[`www/${clean}`] !== undefined) continue;
    packageMap[`www/${clean}`] = content;
  }

  if (!packageMap['www/index.html']) {
    packageMap['www/index.html'] =
      '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />\n  <title>' +
      safeAppName.replace(/[<>&]/g, '') +
      '</title>\n  <link rel="stylesheet" href="./style.css" />\n  <link rel="manifest" href="./manifest.json" />\n</head>\n<body>\n  <script src="./script.js"></script>\n</body>\n</html>\n';
  }
  if (!packageMap['www/style.css']) {
    packageMap['www/style.css'] = '/* Global styles */\n';
  }
  if (!packageMap['www/script.js']) {
    packageMap['www/script.js'] = '// Application logic\n';
  }
  if (!packageMap['www/manifest.json']) {
    packageMap['www/manifest.json'] = JSON.stringify(
      {
        name: safeAppName,
        short_name: safeAppName.slice(0, 24),
        start_url: './index.html',
        scope: './',
        display: 'standalone',
        background_color: '#060918',
        theme_color: '#2563eb',
        icons: packageMap['www/assets/icon.png']
          ? [
              {
                src: './assets/icon.png',
                sizes: '512x512',
                type: 'image/png',
              },
            ]
          : [],
      },
      null,
      2
    );
  }

  if (params.files['assets/icon.png']) {
    packageMap['resources/icon.png'] = params.files['assets/icon.png'];
  }
  if (params.files['assets/splash.png']) {
    packageMap['resources/splash.png'] = params.files['assets/splash.png'];
  }

  packageMap['capacitor.config.json'] = JSON.stringify(
    {
      appId: resolvedAppId,
      appName: safeAppName,
      webDir: 'www',
      bundledWebRuntime: false,
      android: {
        allowMixedContent: true,
      },
    },
    null,
    2
  );

  packageMap['package.json'] = JSON.stringify(
    {
      name: pkgSlug,
      version: '1.0.0',
      private: true,
      description: `${safeAppName} (${resolvedAppId}) Capacitor web bundle generated by NEXORA`,
      scripts: {
        'cap:add': 'npx cap add android',
        'cap:sync': 'npx cap sync android',
        'cap:open': 'npx cap open android',
      },
      dependencies: {
        '@capacitor/core': '^6.1.2',
      },
      devDependencies: {
        '@capacitor/cli': '^6.1.2',
        '@capacitor/android': '^6.1.2',
      },
    },
    null,
    2
  );

  packageMap['.gitignore'] = ['node_modules/', 'android/', '.gradle/', '*.apk', 'dist/'].join('\n') + '\n';

  const fileList = [...Object.keys(packageMap), 'README.md'];
  packageMap['README.md'] = [
    `# ${safeAppName} — Capacitor Android Web Bundle`,
    '',
    `- **App Name:** \`${safeAppName}\``,
    `- **Package ID:** \`${resolvedAppId}\``,
    `- **Web Directory:** \`www/\` (\`index.html\`, \`style.css\`, \`script.js\`, \`manifest.json\`)`,
    '',
    params.prompt?.trim() ? `> ${params.prompt.trim()}` : '',
    '',
    '## Build Android APK Locally in Android Studio (No GitHub Required)',
    '',
    'This archive is an instant web bundle ready for Capacitor + Android SDK / Gradle compilation.',
    'Extract this folder and run:',
    '',
    '```bash',
    'npm install',
    'npx cap add android',
    'npx cap sync android',
    'npx cap open android',
    '```',
    '',
    'Then in **Android Studio**, choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**,',
    'or build directly via Gradle from your terminal:',
    '',
    '```bash',
    'cd android && ./gradlew assembleDebug',
    '```',
    '',
    '## Included Files',
    '',
    ...fileList.map((f) => `- \`${f}\``),
    '',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  return {
    packageMap,
    appName: safeAppName,
    packageId: resolvedAppId,
    filename: `${pkgSlug}-capacitor-web-bundle.zip`,
  };
}

export async function exportCapacitorWebBundleZip(params: {
  files: ProjectFiles;
  appName: string;
  packageId?: string;
  prompt?: string;
}): Promise<BuiltWebsiteZip> {
  const built = buildCapacitorWebBundleMap(params);
  const blob = await generateZipBlobSafely(
    Object.entries(built.packageMap).map(([filePath, content]) => ({
      path: filePath,
      data: toZipPayload(content),
    }))
  );

  triggerBlobDownload(built.filename, blob);

  return {
    blob,
    packageMap: built.packageMap,
    filename: built.filename,
    byteLength: blob.size,
    fileCount: Object.keys(built.packageMap).length,
    includedFiles: Object.keys(built.packageMap),
  };
}

export async function exportFullSourceWithEnvZip(params: {
  files: ProjectFiles;
  appName: string;
  platform: PlatformTarget;
  prompt: string;
}): Promise<ZipExportResult> {
  const normalizedSource = sanitizeProjectFilesForHttps(params.files, {
    appName: params.appName,
  });
  const packageMap: Record<string, string> = {};
  const coreOrder = ['index.html', 'style.css', 'script.js', 'manifest.json'];

  for (const name of coreOrder) {
    if (normalizedSource[name] !== undefined) {
      packageMap[name] = normalizedSource[name];
    }
  }

  for (const [name, content] of Object.entries(normalizedSource)) {
    const clean = name.replace(/^\/+/, '');
    if (clean && packageMap[clean] === undefined) {
      packageMap[clean] = content;
    }
  }

  if (!packageMap['index.html']) {
    packageMap['index.html'] =
      '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>NEXORA App</title>\n  <link rel="stylesheet" href="./style.css" />\n</head>\n<body>\n  <script src="./script.js"></script>\n</body>\n</html>\n';
  }
  if (!packageMap['style.css']) {
    packageMap['style.css'] = '/* Stylesheet */\n';
  }
  if (!packageMap['script.js']) {
    packageMap['script.js'] = '// Application script\n';
  }

  const pyInfo = detectPythonProjectInfo(packageMap);
  if (pyInfo.hasPythonFiles && !packageMap['requirements.txt']) {
    packageMap['requirements.txt'] = inferPythonRequirementsTxt(
      packageMap,
      pyInfo.framework
    );
  }

  const slug = slugifyAppName(params.appName, 'nexora-source');
  packageMap['.env.example'] = buildEnvExampleContent(params.appName);
  packageMap['.gitignore'] =
    [
      'node_modules/',
      'dist/',
      '.env',
      '.env.local',
      '.DS_Store',
      ...(pyInfo.hasPythonFiles ? ['__pycache__/', '*.pyc', '.venv/', 'venv/'] : []),
    ].join('\n') + '\n';
  packageMap['package.json'] = JSON.stringify(
    {
      name: slug,
      version: '1.0.0',
      private: true,
      description: `${params.appName.trim() || 'NEXORA App'} exported for VS Code local development`,
      scripts: {
        dev: 'npx serve . -l 3000',
        start: 'npx serve . -l 3000',
      },
    },
    null,
    2
  );

  const fileListWithReadme = [...Object.keys(packageMap), 'README.md'];
  const baseReadme = buildReadmeMarkdown({
    appName: params.appName,
    platform: params.platform,
    prompt: params.prompt,
    filesList: fileListWithReadme,
    mode: 'vscode-source',
  });
  const pySection = buildPythonDeploymentReadmeSection(packageMap);
  packageMap['README.md'] = pySection ? `${baseReadme}\n${pySection}\n` : baseReadme;

  const blob = await generateZipBlobSafely(
    Object.entries(packageMap).map(([filePath, content]) => ({
      path: filePath,
      data: toZipPayload(content),
    }))
  );

  const filename = `${slug}-full-source-env.zip`;
  triggerBlobDownload(filename, blob);

  return {
    filename,
    byteLength: blob.size,
    fileCount: Object.keys(packageMap).length,
    includedFiles: Object.keys(packageMap),
  };
}

export async function extractArtifactFromZipBlob(
  zipBlob: Blob,
  artifactName: string,
  preferredExtensions: string[]
): Promise<{ filename: string; blob: Blob; extractedBinary: boolean }> {
  try {
    const zip = await JSZip.loadAsync(zipBlob);
    const entries = Object.values(zip.files).filter((entry) => !entry.dir);

    for (const ext of preferredExtensions) {
      const match = entries.find((entry) => entry.name.toLowerCase().endsWith(ext));
      if (match) {
        const extractedBlob = await match.async('blob');
        const baseName = match.name.split('/').pop() || `${artifactName}${ext}`;
        return {
          filename: baseName,
          blob: extractedBlob,
          extractedBinary: true,
        };
      }
    }
  } catch {
    // Fall back to returning the original artifact archive zip
  }

  return {
    filename: `${artifactName}.zip`,
    blob: zipBlob,
    extractedBinary: false,
  };
}

export function buildCapacitorAndroidProjectFiles(params: {
  files: ProjectFiles;
  appName: string;
  packageId?: string;
  prompt: string;
  branch: string;
}): Record<string, string> {
  const safeAppName = params.appName.trim() || 'NexoraApp';
  const pkgSlug = slugifyAppName(safeAppName, 'nexora-android-app');
  const idSlug = sanitizePackageIdSlug(safeAppName);
  const resolvedAppId = sanitizeAndroidPackageId(params.packageId) || `com.nexora.${idSlug}`;
  const branch = params.branch.trim() || 'main';

  const normalizedSource = sanitizeProjectFilesForHttps(params.files, {
    appName: safeAppName,
  });
  const output: Record<string, string> = {};

  for (const [rawName, content] of Object.entries(normalizedSource)) {
    const clean = rawName.replace(/^\/+/, '');
    if (clean) {
      output[`www/${clean}`] = content;
    }
  }

  if (!output['www/index.html']) {
    output['www/index.html'] =
      '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />\n  <title>Nexora Android App</title>\n  <link rel="stylesheet" href="./style.css" />\n</head>\n<body>\n  <script src="./script.js"></script>\n</body>\n</html>\n';
  }
  if (!output['www/style.css']) {
    output['www/style.css'] = '/* Global styles */\n';
  }
  if (!output['www/script.js']) {
    output['www/script.js'] = '// Application logic\n';
  }
  if (params.files['assets/icon.png']) {
    output['resources/icon.png'] = params.files['assets/icon.png'];
  }
  if (params.files['assets/splash.png']) {
    output['resources/splash.png'] = params.files['assets/splash.png'];
  }

  output['capacitor.config.json'] = JSON.stringify(
    {
      appId: resolvedAppId,
      appName: safeAppName,
      webDir: 'www',
      bundledWebRuntime: false,
      android: {
        allowMixedContent: true,
      },
    },
    null,
    2
  );

  output['package.json'] = JSON.stringify(
    {
      name: pkgSlug,
      version: '1.0.0',
      private: true,
      description: `${safeAppName} Android Capacitor build generated by NEXORA`,
      scripts: {
        'cap:sync': 'npx cap sync android',
      },
      dependencies: {
        '@capacitor/core': '^6.1.2',
      },
      devDependencies: {
        '@capacitor/cli': '^6.1.2',
        '@capacitor/android': '^6.1.2',
      },
    },
    null,
    2
  );

  output['.gitignore'] = ['node_modules/', 'android/', '.gradle/', '*.apk', 'dist/'].join('\n') + '\n';

  output['README.md'] = buildReadmeMarkdown({
    appName: safeAppName,
    platform: 'Android APK',
    prompt: params.prompt,
    filesList: [...Object.keys(output), '.github/workflows/build.yml'],
    mode: 'capacitor-apk',
  });

  output['.github/workflows/build.yml'] = [
    'name: NEXORA Build Android APK',
    '',
    'on:',
    '  push:',
    `    branches: ["${branch}"]`,
    '  workflow_dispatch:',
    '',
    'permissions:',
    '  contents: read',
    '',
    'concurrency:',
    '  group: ${{ github.workflow }}-${{ github.ref }}',
    '  cancel-in-progress: true',
    '',
    'jobs:',
    '  build-android-apk:',
    '    name: Build Android APK (Capacitor)',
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
    '      - name: Setup Java 17 (Temurin)',
    '        uses: actions/setup-java@v4',
    '        with:',
    '          distribution: temurin',
    '          java-version: "17"',
    '',
    '      - name: Resolve npm cache path',
    '        id: npm-cache',
    '        run: echo "dir=$(npm config get cache)" >> "$GITHUB_OUTPUT"',
    '',
    '      - name: Cache npm packages',
    '        uses: actions/cache@v4',
    '        with:',
    '          path: ${{ steps.npm-cache.outputs.dir }}',
    "          key: ${{ runner.os }}-npm-${{ hashFiles('**/package-lock.json', '**/package.json') }}",
    '          restore-keys: |',
    '            ${{ runner.os }}-npm-',
    '',
    '      - name: Cache Gradle caches & wrapper',
    '        uses: actions/cache@v4',
    '        with:',
    '          path: |',
    '            ~/.gradle/caches',
    '            ~/.gradle/wrapper',
    "          key: ${{ runner.os }}-gradle-${{ hashFiles('**/*.gradle*', '**/gradle-wrapper.properties', '**/package.json') }}",
    '          restore-keys: |',
    '            ${{ runner.os }}-gradle-',
    '',
    '      - name: Install Capacitor dependencies',
    '        run: |',
    '          if [ -f "package-lock.json" ]; then',
    '            npm ci --no-audit --no-fund',
    '          else',
    '            npm install --no-audit --no-fund',
    '          fi',
    '',
    '      - name: Add and sync Android Capacitor project',
    '        run: |',
    '          set -euo pipefail',
    '          if [ ! -d "android" ]; then',
    '            npx cap add android',
    '          fi',
    '          npx cap sync android',
    '          if [ -f "resources/icon.png" ]; then',
    '            for dir in android/app/src/main/res/mipmap-*; do',
    '              if [ -d "$dir" ]; then',
    '                cp resources/icon.png "$dir/ic_launcher.png" || true',
    '                cp resources/icon.png "$dir/ic_launcher_round.png" || true',
    '              fi',
    '            done',
    '          fi',
    '',
    '      - name: Build Debug APK with Gradle',
    '        run: |',
    '          set -euo pipefail',
    '          cd android',
    '          chmod +x gradlew',
    '          ./gradlew assembleDebug --no-daemon',
    '',
    '      - name: Stage & verify APK artifact',
    '        run: |',
    '          set -euo pipefail',
    '          rm -rf artifacts/android',
    '          mkdir -p artifacts/android',
    '          shopt -s nullglob',
    '          APK_FILES=(android/app/build/outputs/apk/debug/*.apk)',
    '          if [ ${#APK_FILES[@]} -eq 0 ]; then',
    '            echo "Error: No APK files were generated."',
    '            exit 1',
    '          fi',
    '          cp "${APK_FILES[@]}" artifacts/android/',
    '          ls -lh artifacts/android/*.apk',
    '',
    '      - name: Upload Android APK artifact',
    '        uses: actions/upload-artifact@v4',
    '        with:',
    '          name: nexora-android-apk',
    '          path: artifacts/android/*.apk',
    '          retention-days: 30',
    '          if-no-files-found: error',
    '',
  ].join('\n');

  return output;
}

export function buildElectronWindowsProjectFiles(params: {
  files: ProjectFiles;
  appName: string;
  prompt: string;
  branch: string;
}): Record<string, string> {
  const safeAppName = params.appName.trim() || 'NexoraDesktop';
  const safeProductTitle = safeAppName.replace(/['"`\\]/g, '').trim() || 'NexoraDesktop';
  const pkgSlug = slugifyAppName(safeAppName, 'nexora-windows-app');
  const idSlug = sanitizePackageIdSlug(safeAppName);
  const branch = params.branch.trim() || 'main';

  const normalizedSource = sanitizeProjectFilesForHttps(params.files, {
    appName: safeAppName,
  });
  const output: Record<string, string> = {};

  for (const [rawName, content] of Object.entries(normalizedSource)) {
    const clean = rawName.replace(/^\/+/, '');
    if (clean) {
      output[clean] = content;
    }
  }

  if (!output['index.html']) {
    output['index.html'] =
      '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Nexora Desktop App</title>\n  <link rel="stylesheet" href="./style.css" />\n</head>\n<body>\n  <script src="./script.js"></script>\n</body>\n</html>\n';
  }
  if (!output['style.css']) {
    output['style.css'] = '/* Global styles */\n';
  }
  if (!output['script.js']) {
    output['script.js'] = '// Application logic\n';
  }

  const hasCustomIcon = Boolean(output['assets/icon.png']);

  output['electron-main.js'] = [
    "const { app, BrowserWindow, Menu } = require('electron');",
    "const path = require('path');",
    '',
    'function createWindow() {',
    '  const win = new BrowserWindow({',
    '    width: 1280,',
    '    height: 820,',
    '    minWidth: 800,',
    '    minHeight: 600,',
    `    title: ${JSON.stringify(safeProductTitle)},`,
    ...(hasCustomIcon ? ["    icon: path.join(__dirname, 'assets', 'icon.png'),"] : []),
    "    backgroundColor: '#060918',",
    '    autoHideMenuBar: true,',
    '    webPreferences: {',
    '      contextIsolation: true,',
    '      nodeIntegration: false,',
    '    },',
    '  });',
    '',
    '  Menu.setApplicationMenu(null);',
    "  win.loadFile(path.join(__dirname, 'index.html'));",
    '}',
    '',
    'app.whenReady().then(() => {',
    '  createWindow();',
    "  app.on('activate', () => {",
    '    if (BrowserWindow.getAllWindows().length === 0) createWindow();',
    '  });',
    '});',
    '',
    "app.on('window-all-closed', () => {",
    "  if (process.platform !== 'darwin') app.quit();",
    '});',
    '',
  ].join('\n');

  output['package.json'] = JSON.stringify(
    {
      name: pkgSlug,
      version: '1.0.0',
      description: `${safeProductTitle} Windows EXE desktop application generated by NEXORA`,
      author: 'NEXORA Builder',
      main: 'electron-main.js',
      scripts: {
        start: 'electron .',
        'build:win': 'electron-builder --win portable --publish never',
      },
      devDependencies: {
        electron: '^32.2.0',
        'electron-builder': '^25.1.8',
      },
      build: {
        appId: `com.nexora.${idSlug}`,
        productName: safeProductTitle,
        directories: {
          output: 'dist',
        },
        files: ['**/*', '!dist/**', '!.github/**'],
        win: {
          ...(hasCustomIcon ? { icon: 'assets/icon.png' } : {}),
          target: [
            {
              target: 'portable',
              arch: ['x64'],
            },
          ],
        },
      },
    },
    null,
    2
  );

  output['.gitignore'] = ['node_modules/', 'dist/', '*.exe'].join('\n') + '\n';

  output['README.md'] = buildReadmeMarkdown({
    appName: safeProductTitle,
    platform: 'Windows EXE',
    prompt: params.prompt,
    filesList: [...Object.keys(output), '.github/workflows/build.yml'],
    mode: 'electron-exe',
  });

  output['.github/workflows/build.yml'] = [
    'name: NEXORA Build Windows EXE',
    '',
    'on:',
    '  push:',
    `    branches: ["${branch}"]`,
    '  workflow_dispatch:',
    '',
    'permissions:',
    '  contents: read',
    '',
    'concurrency:',
    '  group: ${{ github.workflow }}-${{ github.ref }}',
    '  cancel-in-progress: true',
    '',
    'jobs:',
    '  build-windows-exe:',
    '    name: Build Windows EXE (Electron)',
    '    runs-on: windows-latest',
    '    steps:',
    '      - name: Checkout repository',
    '        uses: actions/checkout@v4',
    '',
    '      - name: Setup Node.js 20',
    '        uses: actions/setup-node@v4',
    '        with:',
    '          node-version: "20"',
    '',
    '      - name: Resolve npm cache path',
    '        id: npm-cache',
    '        shell: bash',
    '        run: echo "dir=$(npm config get cache | tr -d \'\\r\')" >> "$GITHUB_OUTPUT"',
    '',
    '      - name: Cache npm packages',
    '        uses: actions/cache@v4',
    '        with:',
    '          path: ${{ steps.npm-cache.outputs.dir }}',
    "          key: ${{ runner.os }}-npm-${{ hashFiles('**/package-lock.json', '**/package.json') }}",
    '          restore-keys: |',
    '            ${{ runner.os }}-npm-',
    '',
    '      - name: Cache Electron & electron-builder binaries',
    '        uses: actions/cache@v4',
    '        with:',
    '          path: |',
    '            ~/AppData/Local/electron/Cache',
    '            ~/AppData/Local/electron-builder/Cache',
    "          key: ${{ runner.os }}-electron-${{ hashFiles('**/package-lock.json', '**/package.json') }}",
    '          restore-keys: |',
    '            ${{ runner.os }}-electron-',
    '',
    '      - name: Install Electron dependencies',
    '        shell: bash',
    '        run: |',
    '          if [ -f "package-lock.json" ]; then',
    '            npm ci --no-audit --no-fund',
    '          else',
    '            npm install --no-audit --no-fund',
    '          fi',
    '',
    '      - name: Package Windows Portable EXE',
    '        env:',
    '          CSC_IDENTITY_AUTO_DISCOVERY: "false"',
    '        run: npm run build:win',
    '',
    '      - name: Stage & verify EXE artifact',
    '        shell: bash',
    '        run: |',
    '          set -euo pipefail',
    '          rm -rf artifacts/windows',
    '          mkdir -p artifacts/windows',
    '          shopt -s nullglob',
    '          EXE_FILES=(dist/*.exe)',
    '          if [ ${#EXE_FILES[@]} -eq 0 ]; then',
    '            echo "Error: No Windows EXE files were generated."',
    '            exit 1',
    '          fi',
    '          cp "${EXE_FILES[@]}" artifacts/windows/',
    '          ls -lh artifacts/windows/*.exe',
    '',
    '      - name: Upload Windows EXE artifact',
    '        uses: actions/upload-artifact@v4',
    '        with:',
    '          name: nexora-windows-exe',
    '          path: artifacts/windows/*.exe',
    '          retention-days: 30',
    '          if-no-files-found: error',
    '',
  ].join('\n');

  return output;
}

export function buildUnifiedGitHubWorkflowYaml(branch = 'main'): string {
  const cleanBranch = branch.trim() || 'main';
  return [
    'name: NEXORA Multi-Platform Build (Android APK & Windows EXE)',
    '',
    'on:',
    '  push:',
    `    branches: ["${cleanBranch}"]`,
    '  workflow_dispatch:',
    '    inputs:',
    '      target:',
    '        description: "Build target to run"',
    '        required: true',
    '        default: "all"',
    '        type: choice',
    '        options:',
    '          - all',
    '          - apk',
    '          - exe',
    '',
    'permissions:',
    '  contents: read',
    '',
    'concurrency:',
    '  group: ${{ github.workflow }}-${{ github.ref }}',
    '  cancel-in-progress: true',
    '',
    'jobs:',
    '  build:',
    '    name: Build ${{ matrix.label }}',
    '    runs-on: ${{ matrix.os }}',
    '    strategy:',
    '      fail-fast: false',
    '      matrix:',
    '        include:',
    '          - platform: android',
    '            label: Android (Capacitor APK)',
    '            os: ubuntu-latest',
    '            artifact_name: nexora-android-apk',
    '          - platform: windows',
    '            label: Windows (Electron EXE)',
    '            os: windows-latest',
    '            artifact_name: nexora-windows-exe',
    '',
    '    steps:',
    '      - name: Check workflow target filter',
    '        id: filter',
    '        shell: bash',
    '        env:',
    '          EVENT_NAME: ${{ github.event_name }}',
    '          INPUT_TARGET: ${{ github.event.inputs.target }}',
    '          MATRIX_PLATFORM: ${{ matrix.platform }}',
    '        run: |',
    '          if [ "$EVENT_NAME" = "workflow_dispatch" ] && [ -n "$INPUT_TARGET" ] && [ "$INPUT_TARGET" != "all" ]; then',
    '            if [ "$INPUT_TARGET" = "apk" ] && [ "$MATRIX_PLATFORM" != "android" ]; then',
    '              echo "enabled=false" >> "$GITHUB_OUTPUT"',
    '              exit 0',
    '            fi',
    '            if [ "$INPUT_TARGET" = "exe" ] && [ "$MATRIX_PLATFORM" != "windows" ]; then',
    '              echo "enabled=false" >> "$GITHUB_OUTPUT"',
    '              exit 0',
    '            fi',
    '          fi',
    '          echo "enabled=true" >> "$GITHUB_OUTPUT"',
    '',
    '      - name: Checkout repository',
    "        if: steps.filter.outputs.enabled == 'true'",
    '        uses: actions/checkout@v4',
    '',
    '      - name: Setup Node.js 20',
    "        if: steps.filter.outputs.enabled == 'true'",
    '        uses: actions/setup-node@v4',
    '        with:',
    '          node-version: "20"',
    '',
    '      - name: Setup Java 17 (Temurin)',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'android'",
    '        uses: actions/setup-java@v4',
    '        with:',
    '          distribution: temurin',
    '          java-version: "17"',
    '',
    '      - name: Resolve npm cache path',
    '        id: npm-cache',
    "        if: steps.filter.outputs.enabled == 'true'",
    '        shell: bash',
    '        run: echo "dir=$(npm config get cache | tr -d \'\\r\')" >> "$GITHUB_OUTPUT"',
    '',
    '      - name: Cache npm packages',
    "        if: steps.filter.outputs.enabled == 'true'",
    '        uses: actions/cache@v4',
    '        with:',
    '          path: ${{ steps.npm-cache.outputs.dir }}',
    "          key: ${{ runner.os }}-npm-${{ matrix.platform }}-${{ hashFiles('**/package-lock.json', '**/package.json') }}",
    '          restore-keys: |',
    '            ${{ runner.os }}-npm-${{ matrix.platform }}-',
    '            ${{ runner.os }}-npm-',
    '',
    '      - name: Cache Gradle caches & wrapper (Android)',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'android'",
    '        uses: actions/cache@v4',
    '        with:',
    '          path: |',
    '            ~/.gradle/caches',
    '            ~/.gradle/wrapper',
    "          key: ${{ runner.os }}-gradle-${{ hashFiles('**/*.gradle*', '**/gradle-wrapper.properties', '**/package.json') }}",
    '          restore-keys: |',
    '            ${{ runner.os }}-gradle-',
    '',
    '      - name: Cache Electron & electron-builder binaries (Windows)',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'windows'",
    '        uses: actions/cache@v4',
    '        with:',
    '          path: |',
    '            ~/AppData/Local/electron/Cache',
    '            ~/AppData/Local/electron-builder/Cache',
    "          key: ${{ runner.os }}-electron-${{ hashFiles('**/package-lock.json', '**/package.json') }}",
    '          restore-keys: |',
    '            ${{ runner.os }}-electron-',
    '',
    '      - name: Install dependencies',
    "        if: steps.filter.outputs.enabled == 'true'",
    '        shell: bash',
    '        run: |',
    '          if [ -f "package-lock.json" ]; then',
    '            npm ci --no-audit --no-fund',
    '          else',
    '            npm install --no-audit --no-fund',
    '          fi',
    '',
    '      - name: Prepare web bundle in www/ for Capacitor',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'android'",
    '        shell: bash',
    '        run: npm run cap:prepare',
    '',
    '      - name: Add and sync Android Capacitor project',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'android'",
    '        shell: bash',
    '        run: |',
    '          set -euo pipefail',
    '          if [ ! -d "android" ]; then',
    '            npx cap add android',
    '          fi',
    '          npx cap sync android',
    '          if [ -f "assets/icon.png" ]; then',
    '            for dir in android/app/src/main/res/mipmap-*; do',
    '              if [ -d "$dir" ]; then',
    '                cp assets/icon.png "$dir/ic_launcher.png" || true',
    '                cp assets/icon.png "$dir/ic_launcher_round.png" || true',
    '              fi',
    '            done',
    '          fi',
    '',
    '      - name: Build Debug APK with Gradle',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'android'",
    '        shell: bash',
    '        run: |',
    '          set -euo pipefail',
    '          cd android',
    '          chmod +x gradlew',
    '          ./gradlew assembleDebug --no-daemon',
    '',
    '      - name: Stage & verify Android APK artifact',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'android'",
    '        shell: bash',
    '        run: |',
    '          set -euo pipefail',
    '          rm -rf artifacts/android',
    '          mkdir -p artifacts/android',
    '          shopt -s nullglob',
    '          APK_FILES=(android/app/build/outputs/apk/debug/*.apk)',
    '          if [ ${#APK_FILES[@]} -eq 0 ]; then',
    '            echo "Error: No APK files were generated."',
    '            exit 1',
    '          fi',
    '          cp "${APK_FILES[@]}" artifacts/android/',
    '          ls -lh artifacts/android/*.apk',
    '',
    '      - name: Package Windows Portable EXE (Electron)',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'windows'",
    '        env:',
    '          CSC_IDENTITY_AUTO_DISCOVERY: "false"',
    '        run: npm run build:win',
    '',
    '      - name: Stage & verify Windows EXE artifact',
    "        if: steps.filter.outputs.enabled == 'true' && matrix.platform == 'windows'",
    '        shell: bash',
    '        run: |',
    '          set -euo pipefail',
    '          rm -rf artifacts/windows',
    '          mkdir -p artifacts/windows',
    '          shopt -s nullglob',
    '          EXE_FILES=(dist/*.exe)',
    '          if [ ${#EXE_FILES[@]} -eq 0 ]; then',
    '            echo "Error: No Windows EXE files were generated."',
    '            exit 1',
    '          fi',
    '          cp "${EXE_FILES[@]}" artifacts/windows/',
    '          ls -lh artifacts/windows/*.exe',
    '',
    '      - name: Upload ${{ matrix.label }} artifact',
    "        if: steps.filter.outputs.enabled == 'true'",
    '        uses: actions/upload-artifact@v4',
    '        with:',
    '          name: ${{ matrix.artifact_name }}',
    '          path: artifacts/${{ matrix.platform }}/*',
    '          retention-days: 30',
    '          if-no-files-found: error',
    '',
  ].join('\n');
}

export function buildPrepareCapacitorScript(): string {
  return [
    "import fs from 'node:fs/promises';",
    "import path from 'node:path';",
    '',
    'const rootDir = process.cwd();',
    "const outDir = path.join(rootDir, 'www');",
    'const EXCLUDED = new Set([',
    "  'node_modules',",
    "  'dist',",
    "  'android',",
    "  'www',",
    "  'scripts',",
    "  '.git',",
    "  '.github',",
    "  'electron-main.js',",
    "  'capacitor.config.json',",
    "  'package.json',",
    "  'package-lock.json',",
    "  'README.md',",
    "  '.gitignore',",
    "  '.env',",
    "  '.env.example',",
    "  '.env.local',",
    ']);',
    '',
    'async function main() {',
    '  await fs.rm(outDir, { recursive: true, force: true });',
    '  await fs.mkdir(outDir, { recursive: true });',
    '',
    '  const entries = await fs.readdir(rootDir, { withFileTypes: true });',
    '  for (const entry of entries) {',
    "    if (EXCLUDED.has(entry.name) || entry.name.startsWith('.env')) continue;",
    '    const src = path.join(rootDir, entry.name);',
    '    const dest = path.join(outDir, entry.name);',
    '    await fs.cp(src, dest, { recursive: true, force: true });',
    '  }',
    "  console.log('Prepared Capacitor web assets in www/');",
    '}',
    '',
    'main().catch((err) => {',
    '  console.error(err);',
    '  process.exit(1);',
    '});',
    '',
  ].join('\n');
}

export function buildUnifiedProjectPackageMap(params: {
  files: ProjectFiles;
  appName: string;
  packageId?: string;
  platform: PlatformTarget;
  prompt: string;
  branch: string;
  backendDatabase?: string;
}): Record<string, string> {
  const safeAppName = params.appName.trim() || 'NexoraApp';
  const safeProductTitle = safeAppName.replace(/['"`\\]/g, '').trim() || 'NexoraApp';
  const pkgSlug = slugifyAppName(safeAppName, 'nexora-app');
  const idSlug = sanitizePackageIdSlug(safeAppName);
  const resolvedAppId = sanitizeAndroidPackageId(params.packageId) || `com.nexora.${idSlug}`;
  const branch = params.branch.trim() || 'main';

  const normalizedSource = sanitizeProjectFilesForHttps(params.files, {
    appName: safeProductTitle,
  });
  const output: Record<string, string> = {};
  const coreOrder = ['index.html', 'style.css', 'script.js', 'manifest.json'];

  for (const name of coreOrder) {
    if (normalizedSource[name] !== undefined) {
      output[name] = normalizedSource[name];
    }
  }

  for (const [rawName, content] of Object.entries(normalizedSource)) {
    const clean = rawName.replace(/^\/+/, '');
    if (clean && output[clean] === undefined) {
      output[clean] = content;
    }
  }

  if (!output['index.html']) {
    output['index.html'] =
      '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>NEXORA App</title>\n  <link rel="stylesheet" href="./style.css" />\n</head>\n<body>\n  <script src="./script.js"></script>\n</body>\n</html>\n';
  }
  if (!output['style.css']) {
    output['style.css'] = '/* Global styles */\n';
  }
  if (!output['script.js']) {
    output['script.js'] = '// Application logic\n';
  }
  if (!output['manifest.json']) {
    output['manifest.json'] = JSON.stringify(
      {
        name: safeProductTitle,
        short_name: safeProductTitle.slice(0, 24),
        start_url: './index.html',
        scope: './',
        display: 'standalone',
        background_color: '#060918',
        theme_color: '#2563eb',
        icons: output['assets/icon.png']
          ? [
              {
                src: './assets/icon.png',
                sizes: '512x512',
                type: 'image/png',
              },
            ]
          : [],
      },
      null,
      2
    );
  }

  const hasCustomIcon = Boolean(output['assets/icon.png']);

  output['capacitor.config.json'] = JSON.stringify(
    {
      appId: resolvedAppId,
      appName: safeProductTitle,
      webDir: 'www',
      bundledWebRuntime: false,
      android: {
        allowMixedContent: true,
      },
    },
    null,
    2
  );

  output['scripts/prepare-capacitor.mjs'] = buildPrepareCapacitorScript();

  output['electron-main.js'] = [
    "const { app, BrowserWindow, Menu } = require('electron');",
    "const path = require('path');",
    '',
    'function createWindow() {',
    '  const win = new BrowserWindow({',
    '    width: 1280,',
    '    height: 820,',
    '    minWidth: 800,',
    '    minHeight: 600,',
    `    title: ${JSON.stringify(safeProductTitle)},`,
    ...(hasCustomIcon ? ["    icon: path.join(__dirname, 'assets', 'icon.png'),"] : []),
    "    backgroundColor: '#060918',",
    '    autoHideMenuBar: true,',
    '    webPreferences: {',
    '      contextIsolation: true,',
    '      nodeIntegration: false,',
    '    },',
    '  });',
    '',
    '  Menu.setApplicationMenu(null);',
    "  win.loadFile(path.join(__dirname, 'index.html'));",
    '}',
    '',
    'app.whenReady().then(() => {',
    '  createWindow();',
    "  app.on('activate', () => {",
    '    if (BrowserWindow.getAllWindows().length === 0) createWindow();',
    '  });',
    '});',
    '',
    "app.on('window-all-closed', () => {",
    "  if (process.platform !== 'darwin') app.quit();",
    '});',
    '',
  ].join('\n');

  output['package.json'] = JSON.stringify(
    {
      name: pkgSlug,
      version: '1.0.0',
      private: true,
      description: `${safeProductTitle} (${params.platform}) generated by NEXORA AI Software Builder`,
      author: 'NEXORA Builder',
      main: 'electron-main.js',
      scripts: {
        dev: 'npx serve . -l 3000',
        start: 'electron .',
        'cap:prepare': 'node scripts/prepare-capacitor.mjs',
        'cap:sync': 'npm run cap:prepare && npx cap sync android',
        'build:win': 'electron-builder --win portable --publish never',
      },
      dependencies: {
        '@capacitor/core': '^6.1.2',
      },
      devDependencies: {
        '@capacitor/android': '^6.1.2',
        '@capacitor/cli': '^6.1.2',
        electron: '^32.2.0',
        'electron-builder': '^25.1.8',
      },
      build: {
        appId: resolvedAppId,
        productName: safeProductTitle,
        directories: {
          output: 'dist',
        },
        files: ['**/*', '!dist/**', '!android/**', '!www/**', '!scripts/**', '!.github/**'],
        win: {
          ...(hasCustomIcon ? { icon: 'assets/icon.png' } : {}),
          target: [
            {
              target: 'portable',
              arch: ['x64'],
            },
          ],
        },
      },
    },
    null,
    2
  );

  const pyInfo = detectPythonProjectInfo(output);
  if (pyInfo.hasPythonFiles && !output['requirements.txt']) {
    output['requirements.txt'] = inferPythonRequirementsTxt(output, pyInfo.framework);
  }
  const pySection = buildPythonDeploymentReadmeSection(output);

  output['.env.example'] = buildEnvExampleContent(safeProductTitle);
  output['.gitignore'] =
    [
      'node_modules/',
      'dist/',
      'android/',
      'www/',
      '.gradle/',
      '*.apk',
      '*.exe',
      '.env',
      '.env.local',
      '.DS_Store',
      ...(pyInfo.hasPythonFiles ? ['__pycache__/', '*.pyc', '.venv/', 'venv/'] : []),
    ].join('\n') + '\n';

  output['.github/workflows/build.yml'] = buildUnifiedGitHubWorkflowYaml(branch);

  const fileListWithReadme = [...Object.keys(output), 'README.md'];
  const baseUnifiedReadme = [
    `# ${safeProductTitle}`,
    '',
    `Built with **NEXORA AI Software Builder** · Primary target: **${params.platform}**${
      params.backendDatabase && params.backendDatabase !== 'none'
        ? ` · Backend: **${params.backendDatabase}**`
        : ''
    }`,
    '',
    params.prompt.trim() ? `> ${params.prompt.trim()}` : '',
    '',
    '## Included Files',
    '',
    ...fileListWithReadme.map((f) => `- \`${f}\``),
    '',
    '## 1. Open in VS Code & Run Locally',
    '',
    '```bash',
    'cp .env.example .env   # Fill in your keys locally (never commit .env)',
    'npm install',
    'npm run dev            # Serves the web app on http://localhost:3000',
    '```',
    '',
    '## 2. Build Android APK & Windows EXE (GitHub Actions CI/CD)',
    '',
    `Push this repository to branch \`${branch}\` (or run **Actions → NEXORA Multi-Platform Build → Run workflow**):`,
    '',
    '- **Android `.apk` (Capacitor)**: Runs `npm run cap:prepare`, `npx cap add android`, `npx cap sync android`, and `./gradlew assembleDebug` on `ubuntu-latest`.',
    '- **Windows `.exe` (Electron)**: Runs `npm run build:win` via `electron-builder` on `windows-latest`.',
    '',
    '## 3. Host Web Build Live',
    '',
    '- **Netlify / Vercel / GitHub Pages**: Publish the repository root (`index.html`, `style.css`, `script.js`, `assets/`).',
    '- **Local Desktop Window**: Run `npm start` after `npm install` to launch the Electron desktop wrapper.',
    '',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  output['README.md'] = pySection ? `${baseUnifiedReadme}\n${pySection}\n` : baseUnifiedReadme;

  return output;
}

export async function exportPythonBackendZip(params: {
  files: ProjectFiles;
  appName: string;
  prompt: string;
  framework?: 'fastapi' | 'flask';
  pythonApiUrl?: string;
  localApiUrl?: string;
}): Promise<ZipExportResult> {
  const safeAppName = params.appName.trim() || 'NEXORA Python Backend';
  const slug = slugifyAppName(safeAppName, 'nexora-python-backend');
  const normalizedSource = sanitizeProjectFilesForHttps(params.files, {
    appName: safeAppName,
  });
  const packageMap: Record<string, string> = {};

  for (const [rawName, content] of Object.entries(normalizedSource)) {
    const clean = rawName.replace(/^\/+/, '').trim();
    if (clean) {
      packageMap[clean] = content;
    }
  }

  const pyInfoBefore = detectPythonProjectInfo(packageMap);
  if (!pyInfoBefore.hasPythonFiles) {
    packageMap['app.py'] =
      params.framework === 'flask'
        ? buildFlaskAppPy(safeAppName)
        : buildFastApiAppPy(safeAppName);
  }

  const pyInfo = detectPythonProjectInfo(packageMap);
  packageMap['requirements.txt'] = inferPythonRequirementsTxt(
    packageMap,
    params.framework || (pyInfo.framework === 'flask' ? 'flask' : 'fastapi')
  );

  if (
    packageMap['script.js'] !== undefined &&
    shouldUsePythonApiBridge(packageMap, params.pythonApiUrl, params.localApiUrl)
  ) {
    packageMap['script.js'] = injectPythonBridgeIntoScriptJs(packageMap['script.js'], {
      pythonApiUrl: params.pythonApiUrl,
      localApiUrl: params.localApiUrl,
      appName: safeAppName,
    });
  }

  packageMap['.env.example'] = buildEnvExampleContent(safeAppName);
  packageMap['.gitignore'] =
    ['__pycache__/', '*.pyc', '*.pyo', '.venv/', 'venv/', '.env', '.env.local', '.DS_Store'].join('\n') + '\n';

  const pySection = buildPythonDeploymentReadmeSection(packageMap);
  const includedList = [...Object.keys(packageMap), 'README.md'];
  packageMap['README.md'] = [
    `# ${safeAppName} (Python Backend + Frontend)`,
    '',
    'Generated by **NEXORA AI Software Builder**.',
    '',
    params.prompt.trim() ? `> ${params.prompt.trim()}` : '',
    '',
    pySection,
    '',
    '## Included Files',
    '',
    ...includedList.map((f) => `- \`${f}\``),
    '',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  const filename = `${slug}-python-backend.zip`;
  return exportFileMapAsZip({
    fileMap: packageMap,
    zipFilename: filename,
  });
}

export async function exportFileMapAsZip(params: {
  fileMap: Record<string, string>;
  zipFilename: string;
}): Promise<ZipExportResult> {
  const entries = Object.entries(params.fileMap)
    .map(([filePath, content]) => ({
      path: filePath.replace(/^\/+/, ''),
      content,
    }))
    .filter((entry) => Boolean(entry.path));

  const blob = await generateZipBlobSafely(
    entries.map((entry) => ({
      path: entry.path,
      data: toZipPayload(entry.content),
    }))
  );

  triggerBlobDownload(params.zipFilename, blob);

  return {
    filename: params.zipFilename,
    byteLength: blob.size,
    fileCount: entries.length,
    includedFiles: entries.map((e) => e.path),
  };
}

export interface OfflineAppZipExportResult extends ZipExportResult {
  fallbackUsed?: 'offline-zip-encoder' | 'standalone-html';
}

export function buildOfflineAppPackageMap(params: {
  files: ProjectFiles;
  appName: string;
  prompt: string;
  pythonApiUrl?: string;
  localApiUrl?: string;
}): Record<string, string> {
  const safeAppName = (params.appName || '').trim() || 'NEXORA Offline App';
  const ensured = ensureOfflineAppProjectFiles(params.files, {
    appName: safeAppName,
    prompt: params.prompt,
    forceInjectRuntime: true,
    includeIcons: true,
  });

  const packageMap: Record<string, string> = {};
  const priorityOrder = [
    'index.html',
    'style.css',
    'script.js',
    'manifest.json',
    'service-worker.js',
  ];

  for (const name of priorityOrder) {
    if (ensured[name] !== undefined) {
      packageMap[name] = ensured[name];
    }
  }

  for (const [rawName, content] of Object.entries(ensured)) {
    const clean = rawName.replace(/^\/+/, '').trim();
    if (clean && packageMap[clean] === undefined) {
      packageMap[clean] = content;
    }
  }

  if (
    packageMap['script.js'] !== undefined &&
    shouldUsePythonApiBridge(packageMap, params.pythonApiUrl, params.localApiUrl)
  ) {
    packageMap['script.js'] = injectPythonBridgeIntoScriptJs(packageMap['script.js'], {
      pythonApiUrl: params.pythonApiUrl,
      localApiUrl: params.localApiUrl,
      appName: safeAppName,
    });
  }

  const includedWithReadme = [...Object.keys(packageMap), 'README.md'];
  packageMap['README.md'] = buildOfflineDeploymentReadme({
    appName: safeAppName,
    includedFiles: includedWithReadme,
    prompt: params.prompt,
  });

  return packageMap;
}

export async function buildOfflineAppZipBlob(params: {
  files: ProjectFiles;
  appName: string;
  prompt: string;
  pythonApiUrl?: string;
  localApiUrl?: string;
}): Promise<{
  blob: Blob;
  packageMap: Record<string, string>;
  filename: string;
  byteLength: number;
  fileCount: number;
  includedFiles: string[];
  usedFallbackEncoder: boolean;
}> {
  const packageMap = buildOfflineAppPackageMap(params);
  const entries = Object.entries(packageMap)
    .map(([filePath, content]) => ({
      path: filePath.replace(/^\/+/, '').trim(),
      data: toZipPayload(content),
    }))
    .filter((e) => Boolean(e.path));

  let blob: Blob;
  let usedFallbackEncoder = false;
  try {
    const zip = new JSZip();
    for (const entry of entries) {
      zip.file(entry.path, entry.data);
    }
    blob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  } catch {
    usedFallbackEncoder = true;
    blob = buildOfflineZipBlob(entries);
  }

  const slug = slugifyAppName(params.appName, 'nexora-offline-app');
  const filename = `${slug}-offline-app.zip`;

  return {
    blob,
    packageMap,
    filename,
    byteLength: blob.size,
    fileCount: entries.length,
    includedFiles: entries.map((e) => e.path),
    usedFallbackEncoder,
  };
}

export async function exportOfflineAppZip(params: {
  files: ProjectFiles;
  appName: string;
  prompt: string;
  pythonApiUrl?: string;
  localApiUrl?: string;
}): Promise<OfflineAppZipExportResult> {
  const slug = slugifyAppName(params.appName, 'nexora-offline-app');
  try {
    const built = await buildOfflineAppZipBlob(params);
    triggerBlobDownload(built.filename, built.blob);
    return {
      filename: built.filename,
      byteLength: built.byteLength,
      fileCount: built.fileCount,
      includedFiles: built.includedFiles,
      ...(built.usedFallbackEncoder ? { fallbackUsed: 'offline-zip-encoder' } : {}),
    };
  } catch {
    // Clean HTML fallback if ZIP packing fails in a restricted browser environment
    const packageMap = buildOfflineAppPackageMap(params);
    const bundledHtml = bundleProjectFiles(packageMap, {
      localApiUrl: params.localApiUrl,
      pythonApiUrl: params.pythonApiUrl,
      appName: params.appName,
    });
    const htmlFilename = `${slug}-offline-app.html`;
    const htmlBlob = new Blob([bundledHtml], { type: 'text/html;charset=utf-8' });
    triggerBlobDownload(htmlFilename, htmlBlob);
    return {
      filename: htmlFilename,
      byteLength: htmlBlob.size,
      fileCount: 1,
      includedFiles: [htmlFilename],
      fallbackUsed: 'standalone-html',
    };
  }
}

export async function exportAndroidNativeProjectZip(params: {
  files: ProjectFiles;
  appName: string;
  packageId?: string;
  prompt?: string;
}): Promise<ZipExportResult> {
  const built = buildAndroidNativeProjectMap(params);
  const entries = Object.entries(built.packageMap).map(([filePath, content]) => ({
    path: filePath.replace(/^\/+/, '').trim(),
    data: toZipPayload(content),
  }));

  const blob = await generateZipBlobSafely(entries);
  triggerBlobDownload(built.filename, blob);

  return {
    filename: built.filename,
    byteLength: blob.size,
    fileCount: entries.length,
    includedFiles: entries.map((e) => e.path),
  };
}



