import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FolderGit2,
  Globe,
  HardDrive,
  Loader2,
  Monitor,
  Package,
  RefreshCw,
  Rocket,
  Server,
  Settings,
  Smartphone,
  Terminal,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  AI_PROVIDER_SHORT_LABELS,
  AiProvider,
  ALL_AI_PROVIDERS,
} from './aiProviders';
import { resolveBackendUrl } from './services/api';
import {
  buildUnifiedProjectPackageMap,
  exportAndroidNativeProjectZip,
  exportCapacitorWebBundleZip,
  exportFileMapAsZip,
  exportOfflineAppZip,
  exportPythonBackendZip,
  slugifyAppName,
} from './buildEngine';
import { auditOfflinePwaReadiness } from './offlineAppBuilder';
import { detectPythonProjectInfo } from './pythonBackendSupport';
import {
  GitHubRepoSummary,
  GitHubRateLimitHealth,
  GitHubUserProfile,
  normalizeRepoSlug,
  pushAtomicCommitToGitHub,
} from './githubClient';
import { PlatformTarget, ProjectFiles } from './templates';
import { BackendDatabaseTarget } from './backendInjection';
import { SupabaseConnectionHealth } from './supabaseClient';
import { ServerFallbackStatus } from './AdminPanelView';
import {
  auditProjectHttpsReadiness,
  resolveEnvironmentAwareApiUrl,
} from './httpsReady';

export type ReadinessPackageMode = 'app-project' | 'web-builder';
type ConfigPreviewTab = 'README.md' | '.env.example' | '.github/workflows/build.yml';

interface ReadinessCheckItem {
  id: string;
  title: string;
  category: string;
  status: 'ready' | 'warning' | 'missing';
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface BuilderSourceResponse {
  files: Record<string, string>;
  fileCount: number;
  totalBytes: number;
  serverEnv: {
    hasGeminiEnvKey: boolean;
    hasGroqEnvKey?: boolean;
    hasCerebrasEnvKey?: boolean;
    hasDeepSeekEnvKey?: boolean;
    hasOpenRouterEnvKey?: boolean;
    hasSharedFallbackEnvKey: boolean;
    hasAdminEmailsEnv: boolean;
    hasAppUrlEnv: boolean;
  };
}

export interface ReadinessExportCenterProps {
  files: ProjectFiles;
  appName: string;
  packageId?: string;
  platform: PlatformTarget;
  prompt: string;
  aiProvider: AiProvider;
  autoFallback: boolean;
  aiHealth: Record<AiProvider, { status: string; valid: boolean; message: string }>;
  configuredProviders: Record<AiProvider, boolean>;
  backendDatabase: BackendDatabaseTarget;
  firebaseConfigured: boolean;
  firebaseConnected: boolean;
  firebaseSignedIn: boolean;
  supabaseConfigured: boolean;
  supabaseHealth: SupabaseConnectionHealth;
  githubToken: string;
  githubRepo: string;
  githubBranch: string;
  githubRepos: GitHubRepoSummary[];
  githubUser: GitHubUserProfile | null;
  githubRateHealth: GitHubRateLimitHealth | null;
  netlifyToken: string;
  vercelToken: string;
  deployTargetProvider: 'netlify' | 'vercel';
  deployingLive: boolean;
  liveDeployResult: {
    provider: 'netlify' | 'vercel';
    liveUrl: string;
    adminUrl?: string;
    deployedAt: string;
  } | null;
  liveQrDataUrl: string;
  serverFallbackStatus: ServerFallbackStatus;
  onOpenSettings: () => void;
  onOpenIconStudio: () => void;
  onOpenGitHubView: () => void;
  onSelectGitHubRepo: (fullName: string, defaultBranch?: string) => void;
  onChangeGitHubBranch: (branch: string) => void;
  onDeployLiveWebsite: (reuseExisting?: boolean) => void;
  onRunHealthChecks: () => void;
  onInjectBackendSdk: (target: BackendDatabaseTarget) => void;
  onSanitizeHttpsPaths?: () => void;
  onDownloadFile: (filename: string, content: string, mime?: string) => void;
  onSaveToLocalDrive?: () => void;
  localDriveSaving?: boolean;
  localApiUrl?: string;
  pythonApiUrl?: string;
  onNotify: (tone: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
  onGetAdminAuthPayload?: () => Promise<{ idToken: string; firebaseApiKey: string } | null>;
  isAdminUser: boolean;
}

export const ReadinessExportCenter: React.FC<ReadinessExportCenterProps> = ({
  files,
  appName,
  packageId,
  platform,
  prompt,
  aiProvider,
  autoFallback,
  aiHealth,
  configuredProviders,
  backendDatabase,
  firebaseConfigured,
  firebaseConnected,
  firebaseSignedIn,
  supabaseConfigured,
  supabaseHealth,
  githubToken,
  githubRepo,
  githubBranch,
  githubRepos,
  githubUser,
  githubRateHealth,
  netlifyToken,
  vercelToken,
  deployTargetProvider,
  deployingLive,
  liveDeployResult,
  liveQrDataUrl,
  serverFallbackStatus,
  onOpenSettings,
  onOpenIconStudio,
  onOpenGitHubView,
  onSelectGitHubRepo,
  onChangeGitHubBranch,
  onDeployLiveWebsite,
  onRunHealthChecks,
  onInjectBackendSdk,
  onSanitizeHttpsPaths,
  onDownloadFile,
  onSaveToLocalDrive,
  localDriveSaving = false,
  localApiUrl = '',
  pythonApiUrl = '',
  onNotify,
  onGetAdminAuthPayload,
  isAdminUser,
}) => {
  const [packageModeState, setPackageMode] = useState<ReadinessPackageMode>('app-project');
  const packageMode: ReadinessPackageMode = isAdminUser ? packageModeState : 'app-project';
  const [previewTab, setPreviewTab] = useState<ConfigPreviewTab>('.github/workflows/build.yml');
  const [copiedFile, setCopiedFile] = useState<ConfigPreviewTab | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [pythonZipExporting, setPythonZipExporting] = useState(false);

  // Builder self-host source bundle fetched from /api/builder/source-files
  const [builderBundle, setBuilderBundle] = useState<BuilderSourceResponse | null>(null);
  const [builderLoading, setBuilderLoading] = useState(false);
  const [builderError, setBuilderError] = useState<string | null>(null);

  // GitHub Push & VS Code ZIP states
  const [commitMessage, setCommitMessage] = useState('NEXORA: Full project readiness & CI/CD export');
  const [pushingToGitHub, setPushingToGitHub] = useState(false);
  const [pushProgress, setPushProgress] = useState<string | null>(null);
  const [pushError, setPushError] = useState<string | null>(null);
  const [pushSuccess, setPushSuccess] = useState<{
    commitSha: string;
    commitUrl: string;
    fileCount: number;
    repoSlug: string;
    branch: string;
  } | null>(null);

  const [zipExporting, setZipExporting] = useState(false);
  const [offlineZipExporting, setOfflineZipExporting] = useState(false);
  const [capacitorBundleExporting, setCapacitorBundleExporting] = useState(false);
  const [androidApkExporting, setAndroidApkExporting] = useState(false);
  const [lastExportedZip, setLastExportedZip] = useState<{
    filename: string;
    fileCount: number;
    kb: string;
  } | null>(null);

  const loadBuilderSource = useCallback(async () => {
    if (!isAdminUser) {
      setBuilderBundle(null);
      return;
    }
    setBuilderLoading(true);
    setBuilderError(null);
    try {
      const authPayload = onGetAdminAuthPayload ? await onGetAdminAuthPayload() : null;
      if (!authPayload?.idToken) {
        throw new Error('Admin Firebase session token required to load Web Builder source.');
      }
      const res = await fetch(resolveBackendUrl('/api/builder/source-files'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authPayload.idToken}`,
          ...(authPayload.firebaseApiKey
            ? { 'X-Firebase-Api-Key': authPayload.firebaseApiKey }
            : {}),
        },
        body: JSON.stringify(authPayload),
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.files) {
        throw new Error(data?.error || `Failed to load builder source (${res.status}).`);
      }
      setBuilderBundle(data as BuilderSourceResponse);
    } catch (err: unknown) {
      setBuilderError(err instanceof Error ? err.message : 'Unable to fetch web builder source files.');
    } finally {
      setBuilderLoading(false);
    }
  }, [isAdminUser, onGetAdminAuthPayload]);

  useEffect(() => {
    if (isAdminUser) {
      loadBuilderSource();
    } else {
      setBuilderBundle(null);
      setBuilderError(null);
    }
  }, [isAdminUser, loadBuilderSource]);

  const appPackageMap = useMemo(
    () =>
      buildUnifiedProjectPackageMap({
        files,
        appName,
        packageId,
        platform,
        prompt,
        branch: githubBranch,
        backendDatabase,
      }),
    [files, appName, packageId, platform, prompt, githubBranch, backendDatabase]
  );

  const activePackageMap = useMemo(() => {
    if (packageMode === 'web-builder') {
      return builderBundle?.files ?? {};
    }
    return appPackageMap;
  }, [packageMode, builderBundle, appPackageMap]);

  const activePackageStats = useMemo(() => {
    const entries = Object.entries(activePackageMap);
    const totalBytes = entries.reduce((sum, [, val]) => sum + val.length, 0);
    return {
      fileCount: entries.length,
      kb: (totalBytes / 1024).toFixed(1),
      paths: entries.map(([p]) => p),
    };
  }, [activePackageMap]);

  const hasBackendSdkInScript = useMemo(() => {
    const script = files['script.js'] || '';
    if (backendDatabase === 'none') return true;
    const hasFb = script.includes('nexoraFirebaseAuth') || script.includes('firebase-app.js');
    const hasSb = script.includes('nexoraSupabase') || script.includes('supabase-js');
    if (backendDatabase === 'firebase') return hasFb;
    if (backendDatabase === 'supabase') return hasSb;
    return hasFb && hasSb;
  }, [files, backendDatabase]);

  const readinessChecks = useMemo<ReadinessCheckItem[]>(() => {
    const checks: ReadinessCheckItem[] = [];

    // 1. AI Provider & Auto-Fallback Check
    const primaryConfigured = configuredProviders[aiProvider];
    const primaryHealth = aiHealth[aiProvider];
    const backupCount = ALL_AI_PROVIDERS.filter((p) => p !== aiProvider && configuredProviders[p]).length;

    if (primaryConfigured && primaryHealth.valid) {
      checks.push({
        id: 'ai-provider',
        title: `AI Provider (${AI_PROVIDER_SHORT_LABELS[aiProvider]})`,
        category: 'AI Generation',
        status: 'ready',
        detail: `${primaryHealth.message}${
          autoFallback && backupCount > 0 ? ` · ${backupCount} cloud backup(s) active` : ''
        }`,
      });
    } else if (primaryConfigured && primaryHealth.status === 'error') {
      checks.push({
        id: 'ai-provider',
        title: `AI Provider (${AI_PROVIDER_SHORT_LABELS[aiProvider]})`,
        category: 'AI Generation',
        status: 'warning',
        detail: `${primaryHealth.message}. ${
          backupCount > 0 && autoFallback
            ? `${backupCount} backup cloud provider(s) configured for Auto-Fallback.`
            : 'Update your optional free-tier key or enable Puter/Pollinations zero-key fallback in Settings.'
        }`,
        actionLabel: 'Fix in Settings',
        onAction: onOpenSettings,
      });
    } else if (primaryConfigured) {
      checks.push({
        id: 'ai-provider',
        title: `AI Provider (${AI_PROVIDER_SHORT_LABELS[aiProvider]})`,
        category: 'AI Generation',
        status: 'ready',
        detail: `${AI_PROVIDER_SHORT_LABELS[aiProvider]} ready${
          autoFallback && backupCount > 0 ? ` · ${backupCount} cloud fallback(s) armed` : ''
        }.`,
      });
    } else if (serverFallbackStatus.hasSharedFallbackKey) {
      checks.push({
        id: 'ai-provider',
        title: isAdminUser ? 'AI Generation (Server Shared Fallback)' : 'AI Generation Engine',
        category: 'AI Generation',
        status: 'ready',
        detail: isAdminUser
          ? `Server shared fallback (${serverFallbackStatus.provider}) is active.`
          : 'Managed by Platform — AI generation is active and ready.',
      });
    } else {
      checks.push({
        id: 'ai-provider',
        title: 'AI Generation Engine',
        category: 'AI Generation',
        status: 'missing',
        detail: `Enable Puter.js / Pollinations zero-key fallbacks or add an optional free Gemini, Groq, Cerebras, or OpenRouter key in Settings.`,
        actionLabel: 'Open Settings',
        onAction: onOpenSettings,
      });
    }

    // 2. Backend Database Check
    if (backendDatabase === 'none') {
      checks.push({
        id: 'backend-db',
        title: 'Backend Database (Optional)',
        category: 'Data & Auth',
        status: 'ready',
        detail: 'Static / localStorage mode selected. Switch to Firebase or Supabase anytime in Editor.',
      });
    } else {
      const fbOk = backendDatabase === 'supabase' || (firebaseConfigured && firebaseConnected);
      const sbOk = backendDatabase === 'firebase' || (supabaseConfigured && supabaseHealth.valid);
      if (fbOk && sbOk && hasBackendSdkInScript) {
        checks.push({
          id: 'backend-db',
          title: `Backend SDK (${backendDatabase.toUpperCase()})`,
          category: 'Data & Auth',
          status: 'ready',
          detail: `Configured & verified${firebaseSignedIn ? ' · Firebase session active' : ''} · Auth + CRUD boilerplate injected into script.js.`,
        });
      } else if (!fbOk || !sbOk) {
        checks.push({
          id: 'backend-db',
          title: `Backend Config (${backendDatabase.toUpperCase()})`,
          category: 'Data & Auth',
          status: 'missing',
          detail: isAdminUser
            ? `${!fbOk ? 'Firebase Web Config incomplete. ' : ''}${
                !sbOk ? 'Supabase URL / Anon Key missing or invalid.' : ''
              }`.trim()
            : 'Not Configured · Backend credentials are managed by your administrator.',
          actionLabel: isAdminUser ? 'Configure Backend' : undefined,
          onAction: isAdminUser ? onOpenSettings : undefined,
        });
      } else {
        checks.push({
          id: 'backend-db',
          title: 'Backend Boilerplate Injection',
          category: 'Data & Auth',
          status: 'warning',
          detail: 'Backend service is ready, and SDK boilerplate can be injected into script.js.',
          actionLabel: 'Inject SDK Now',
          onAction: () => onInjectBackendSdk(backendDatabase),
        });
      }
    }

    // 3. GitHub PAT & Workflow Scope + Target Repository Check
    const cleanGhToken = githubToken.trim();
    const cleanRepoSlug = normalizeRepoSlug(githubRepo);
    const scopes = githubRateHealth?.scopes ?? [];
    const hasRepoScope = scopes.includes('repo') || scopes.includes('public_repo');
    const hasWorkflowScope = scopes.includes('workflow');

    if (!cleanGhToken) {
      checks.push({
        id: 'github-pat',
        title: isAdminUser ? 'GitHub PAT & CI/CD Scopes' : 'GitHub Integration',
        category: 'GitHub & APK/EXE CI',
        status: 'missing',
        detail: isAdminUser
          ? 'Add a GitHub Personal Access Token with "repo" and "workflow" scopes to push .github/workflows/build.yml.'
          : 'Not Configured · Managed by Platform Administrator.',
        actionLabel: isAdminUser ? 'Add GitHub PAT' : undefined,
        onAction: isAdminUser ? onOpenSettings : undefined,
      });
    } else if (!githubUser || githubRateHealth?.ok === false) {
      checks.push({
        id: 'github-pat',
        title: isAdminUser ? 'GitHub PAT Verification' : 'GitHub Integration',
        category: 'GitHub & APK/EXE CI',
        status: 'warning',
        detail: isAdminUser
          ? githubRateHealth?.error || 'GitHub token could not be verified yet. Check permissions.'
          : 'Configured · Verification pending.',
        actionLabel: 'Re-check Health',
        onAction: onRunHealthChecks,
      });
    } else if (scopes.length > 0 && (!hasRepoScope || !hasWorkflowScope)) {
      checks.push({
        id: 'github-pat',
        title: isAdminUser ? 'GitHub Token Scopes' : 'GitHub Integration Permissions',
        category: 'GitHub & APK/EXE CI',
        status: 'warning',
        detail: isAdminUser
          ? `Connected as @${githubUser.login}, missing scope(s): ${!hasRepoScope ? 'repo ' : ''}${
              !hasWorkflowScope ? 'workflow (required to push .github/workflows/build.yml)' : ''
            }.`
          : `Connected as @${githubUser.login} · Administrator permission update needed for workflow CI.`,
        actionLabel: isAdminUser ? 'Update Token' : undefined,
        onAction: isAdminUser ? onOpenSettings : undefined,
      });
    } else if (!cleanRepoSlug || !cleanRepoSlug.includes('/')) {
      checks.push({
        id: 'github-pat',
        title: 'Target GitHub Repository',
        category: 'GitHub & APK/EXE CI',
        status: 'warning',
        detail: `Authenticated as @${githubUser.login}, but no "owner/repo" target is selected yet.`,
        actionLabel: 'Select / Create Repo',
        onAction: onOpenGitHubView,
      });
    } else {
      checks.push({
        id: 'github-pat',
        title: 'GitHub Repo & Workflow CI/CD',
        category: 'GitHub & APK/EXE CI',
        status: 'ready',
        detail: `Configured (@${githubUser.login}) · Target ${cleanRepoSlug} (${githubBranch || 'main'})`,
      });
    }

    // 4. App Source, Icon & Packaging Readiness
    const hasCoreHtml = Boolean((files['index.html'] || '').trim());
    const hasIcon = Boolean(files['assets/icon.png']);
    if (hasCoreHtml && hasIcon) {
      checks.push({
        id: 'assets-bundle',
        title: 'App Entry & 512×512 Launcher Icon',
        category: 'APK / EXE Assets',
        status: 'ready',
        detail: `index.html + assets/icon.png ready for Capacitor Android APK and Electron Windows EXE packaging.`,
      });
    } else {
      checks.push({
        id: 'assets-bundle',
        title: 'App Icon (512×512 PNG)',
        category: 'APK / EXE Assets',
        status: hasCoreHtml ? 'warning' : 'missing',
        detail: hasCoreHtml
          ? 'Optional: generate a 512×512 assets/icon.png so Android APK and Windows EXE use your custom icon.'
          : 'Generate or write index.html in the Code Editor before exporting.',
        actionLabel: 'Open Icon Studio',
        onAction: onOpenIconStudio,
      });
    }

    // 5. Live Hosting & Self-Host Builder Server Env
    const activeDeployToken = deployTargetProvider === 'vercel' ? vercelToken.trim() : netlifyToken.trim();
    const envReady =
      builderBundle?.serverEnv?.hasGeminiEnvKey ||
      builderBundle?.serverEnv?.hasGroqEnvKey ||
      builderBundle?.serverEnv?.hasCerebrasEnvKey ||
      builderBundle?.serverEnv?.hasDeepSeekEnvKey ||
      builderBundle?.serverEnv?.hasOpenRouterEnvKey ||
      builderBundle?.serverEnv?.hasSharedFallbackEnvKey;
    if (packageMode === 'web-builder') {
      checks.push({
        id: 'self-host',
        title: 'Web Builder Server Environment',
        category: 'Self-Hosting Live',
        status: envReady ? 'ready' : 'warning',
        detail: envReady
          ? 'Server environment variables verified. Export includes package.json, server.ts, Vite config, and .env.example.'
          : 'Export includes .env.example — set GEMINI_API_KEY and NEXORA_ADMIN_EMAILS on your host (Cloud Run / Render / Railway).',
      });
    } else if (activeDeployToken) {
      checks.push({
        id: 'live-hosting',
        title: `Live Hosting (${deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'})`,
        category: 'Live Web Host',
        status: 'ready',
        detail: isAdminUser
          ? `${deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'} token configured for 1-click live deployment.`
          : `Configured (${deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'}) · Ready for live publishing.`,
      });
    } else {
      checks.push({
        id: 'live-hosting',
        title: isAdminUser ? 'Netlify / Vercel Deploy Token' : 'Live Web Hosting',
        category: 'Live Web Host',
        status: 'warning',
        detail: isAdminUser
          ? 'Add a Netlify Personal Access Token or Vercel Token in Settings for 1-click live hosting.'
          : 'Not Configured · Managed by Platform Administrator.',
        actionLabel: isAdminUser ? 'Add Deploy Token' : undefined,
        onAction: isAdminUser ? onOpenSettings : undefined,
      });
    }

    const pyInfo = detectPythonProjectInfo(files);
    const resolvedEnvApi = resolveEnvironmentAwareApiUrl({
      localUrl: localApiUrl,
      httpsUrl: pythonApiUrl,
    });
    if (pyInfo.hasPythonFiles || resolvedEnvApi.activeUrl) {
      checks.push({
        id: 'python-backend',
        title: pyInfo.hasPythonFiles
          ? `Python Backend (${pyInfo.framework.toUpperCase()} · ${pyInfo.entryFile})`
          : 'Environment-Aware Backend API',
        category: 'Python Runtime & Deploy',
        status: !pyInfo.hasPythonFiles || pyInfo.hasCorsEnabled ? 'ready' : 'warning',
        detail: `${
          pyInfo.hasPythonFiles
            ? `${pyInfo.pythonFiles.length} .py file(s) runnable via Pyodide (${pyInfo.devCommand}). `
            : ''
        }${resolvedEnvApi.reason}`,
      });
    }

    // 6. Strict HTTPS Mixed-Content & Relative Path Audit
    const httpsAudit = auditProjectHttpsReadiness(files);
    if (httpsAudit.ok) {
      checks.push({
        id: 'https-ready',
        title: 'HTTPS Links & Relative ./ Paths',
        category: 'HTTPS Hosting',
        status: 'ready',
        detail:
          'All external links use https:// and asset, routing, manifest.json, and service worker paths use relative ./ (Vercel, Netlify, GitHub Pages, Firebase, Cloudflare ready).',
      });
    } else {
      const issueParts: string[] = [];
      if (httpsAudit.insecureUrls.length > 0) {
        issueParts.push(`${httpsAudit.insecureUrls.length} insecure http:// link(s)`);
      }
      if (httpsAudit.rootAbsolutePaths.length > 0) {
        issueParts.push(`${httpsAudit.rootAbsolutePaths.length} root-absolute / path(s)`);
      }
      if (httpsAudit.manifestIssues.length > 0) {
        issueParts.push(`${httpsAudit.manifestIssues.length} manifest.json issue(s)`);
      }
      checks.push({
        id: 'https-ready',
        title: 'HTTPS & Relative Path Check',
        category: 'HTTPS Hosting',
        status: 'warning',
        detail: `Detected ${issueParts.join(', ')}. Note: exported ZIPs auto-sanitize paths, or click Auto-Fix to update workspace files now.`,
        actionLabel: onSanitizeHttpsPaths ? 'Auto-Fix to HTTPS & ./' : undefined,
        onAction: onSanitizeHttpsPaths,
      });
    }

    // 7. Offline App Architecture (PWA Manifest + Service Worker + Local Storage)
    const offlineAudit = auditOfflinePwaReadiness(files);
    if (offlineAudit.ready) {
      checks.push({
        id: 'offline-pwa',
        title: 'Offline-Ready App (PWA + Service Worker)',
        category: 'Offline Bundle',
        status: 'ready',
        detail: `Valid manifest.json, service-worker.js (relative ./ caching), and IndexedDB/localStorage persistence ready.`,
      });
    } else {
      checks.push({
        id: 'offline-pwa',
        title: 'Offline-Ready App Bundle',
        category: 'Offline Bundle',
        status: 'warning',
        detail: `Download Offline App automatically injects service-worker.js, standalone manifest.json, PNG icons, and IndexedDB/localStorage persistence.`,
      });
    }

    return checks;
  }, [
    aiProvider,
    configuredProviders,
    aiHealth,
    autoFallback,
    serverFallbackStatus,
    backendDatabase,
    firebaseConfigured,
    firebaseConnected,
    firebaseSignedIn,
    supabaseConfigured,
    supabaseHealth.valid,
    hasBackendSdkInScript,
    githubToken,
    githubRepo,
    githubBranch,
    githubUser,
    githubRateHealth,
    files,
    localApiUrl,
    pythonApiUrl,
    deployTargetProvider,
    netlifyToken,
    vercelToken,
    packageMode,
    builderBundle,
    isAdminUser,
    onOpenSettings,
    onRunHealthChecks,
    onOpenGitHubView,
    onOpenIconStudio,
    onInjectBackendSdk,
    onSanitizeHttpsPaths,
  ]);

  const readyCount = readinessChecks.filter((c) => c.status === 'ready').length;
  const totalCount = readinessChecks.length;

  const activePreviewContent = useMemo(() => {
    if (packageMode === 'web-builder' && !builderBundle?.files) {
      return builderLoading
        ? '// Loading Web Builder source files...'
        : `// ${builderError || 'Web Builder source bundle is unavailable. Click Retry above.'}`;
    }
    if (previewTab === '.github/workflows/build.yml') {
      return activePackageMap['.github/workflows/build.yml'] || '';
    }
    if (previewTab === '.env.example') {
      return activePackageMap['.env.example'] || '';
    }
    return activePackageMap['README.md'] || '';
  }, [packageMode, builderBundle, builderLoading, builderError, activePackageMap, previewTab]);

  const handleCopyActiveConfig = async () => {
    setCopyNotice(null);
    if (!activePreviewContent) return;
    try {
      await navigator.clipboard.writeText(activePreviewContent);
      setCopiedFile(previewTab);
      window.setTimeout(() => setCopiedFile((prev) => (prev === previewTab ? null : prev)), 1800);
    } catch {
      setCopyNotice('Clipboard restricted — select inside the code block below and press Ctrl+C.');
    }
  };

  const handleDownloadActiveConfig = () => {
    if (!activePreviewContent) return;
    const filename =
      previewTab === '.github/workflows/build.yml' ? 'build.yml' : previewTab;
    onDownloadFile(filename, activePreviewContent, 'text/plain;charset=utf-8');
    onNotify('success', `Downloaded ${filename}`, `Saved generated ${previewTab}.`);
  };

  const handleDownloadVsCodeZip = async () => {
    if (Object.keys(activePackageMap).length === 0) {
      onNotify(
        'warning',
        'Package Not Ready',
        builderError || 'Web Builder source files are still loading. Click Retry and try again.'
      );
      return;
    }
    setZipExporting(true);
    try {
      const slug =
        packageMode === 'web-builder'
          ? 'nexora-web-builder'
          : slugifyAppName(appName || 'nexora-project', 'nexora-project');
      const zipFilename =
        packageMode === 'web-builder'
          ? `${slug}-full-stack.zip`
          : `${slug}-vscode-ready.zip`;
      const result = await exportFileMapAsZip({
        fileMap: activePackageMap,
        zipFilename,
      });
      setLastExportedZip({
        filename: result.filename,
        fileCount: result.fileCount,
        kb: (result.byteLength / 1024).toFixed(1),
      });
      onNotify(
        'success',
        'VS Code Package Exported',
        `Downloaded ${result.filename} (${result.fileCount} files, ${(result.byteLength / 1024).toFixed(1)} KB).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to package project ZIP.';
      onNotify('error', 'Export Failed', msg);
    } finally {
      setZipExporting(false);
    }
  };

  const handleExportCapacitorBundle = async () => {
    setCapacitorBundleExporting(true);
    try {
      const result = await exportCapacitorWebBundleZip({
        files,
        appName: appName || 'NexoraApp',
        packageId,
        prompt,
      });
      setLastExportedZip({
        filename: result.filename,
        fileCount: result.fileCount,
        kb: (result.byteLength / 1024).toFixed(1),
      });
      onNotify(
        'success',
        'Capacitor Web Bundle Exported',
        `Downloaded ${result.filename} (${result.fileCount} files). Extract and run "npm install && npx cap add android && npx cap open android" in Android Studio.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to package Capacitor web bundle.';
      onNotify('error', 'Capacitor Bundle Failed', msg);
    } finally {
      setCapacitorBundleExporting(false);
    }
  };

  const handleExportAndroidNativeApk = async () => {
    setAndroidApkExporting(true);
    try {
      const result = await exportAndroidNativeProjectZip({
        files,
        appName: appName || 'NexoraApp',
        packageId,
        prompt,
      });
      setLastExportedZip({
        filename: result.filename,
        fileCount: result.fileCount,
        kb: (result.byteLength / 1024).toFixed(1),
      });
      onNotify(
        'success',
        'Android APK Project Exported',
        `Downloaded ${result.filename} (${result.fileCount} files incl. AndroidManifest.xml, MainActivity.java, Gradle & www/). Open in CodeAssist, AIDE, or Termux on Android to build your APK!`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to package Android APK project.';
      onNotify('error', 'Android APK Export Failed', msg);
    } finally {
      setAndroidApkExporting(false);
    }
  };

  const handleExportPythonBackendZip = async () => {
    setPythonZipExporting(true);
    try {
      const result = await exportPythonBackendZip({
        files,
        appName: appName || 'NEXORA Python Backend',
        prompt,
        localApiUrl,
        pythonApiUrl,
      });
      setLastExportedZip({
        filename: result.filename,
        fileCount: result.fileCount,
        kb: (result.byteLength / 1024).toFixed(1),
      });
      onNotify(
        'success',
        'Python Backend Exported',
        `Downloaded ${result.filename} (${result.fileCount} files including requirements.txt & README.md).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to export Python backend ZIP.';
      onNotify('error', 'Python Export Failed', msg);
    } finally {
      setPythonZipExporting(false);
    }
  };

  const handleDownloadOfflineApp = async () => {
    setOfflineZipExporting(true);
    try {
      const result = await exportOfflineAppZip({
        files,
        appName: appName || 'NEXORA Offline App',
        prompt,
        localApiUrl,
        pythonApiUrl,
      });
      setLastExportedZip({
        filename: result.filename,
        fileCount: result.fileCount,
        kb: (result.byteLength / 1024).toFixed(1),
      });
      onNotify(
        'success',
        'Offline App Downloaded',
        result.fallbackUsed === 'standalone-html'
          ? `ZIP fallback triggered: downloaded self-contained ${result.filename}.`
          : `Downloaded ${result.filename} (${result.fileCount} files incl. service-worker.js, manifest.json, PNG icons & README.md).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to package offline app bundle.';
      onNotify('error', 'Offline Export Failed', msg);
    } finally {
      setOfflineZipExporting(false);
    }
  };

  const handlePushFullPackageToGitHub = async () => {
    setPushError(null);
    setPushSuccess(null);

    if (Object.keys(activePackageMap).length === 0) {
      const msg = builderError || 'Web Builder source files are not loaded yet. Click Retry first.';
      setPushError(msg);
      return;
    }

    if (!githubToken.trim()) {
      if (!isAdminUser) {
        const msg = 'GitHub integration is managed by your platform administrator and is not configured yet.';
        setPushError(msg);
        onNotify('warning', 'GitHub Not Configured', msg);
        return;
      }
      const msg = 'Save your GitHub PAT (with repo + workflow scopes) in Settings first.';
      setPushError(msg);
      onOpenSettings();
      return;
    }

    const repoSlug = normalizeRepoSlug(githubRepo);
    if (!repoSlug || !repoSlug.includes('/')) {
      const msg = 'Select or create a GitHub repository ("owner/repo") before pushing.';
      setPushError(msg);
      return;
    }

    const branch = githubBranch.trim() || 'main';
    setPushingToGitHub(true);
    setPushProgress('Preparing full project commit...');

    try {
      const result = await pushAtomicCommitToGitHub(githubToken, {
        repoFullName: repoSlug,
        branch,
        commitMessage:
          commitMessage.trim() ||
          (packageMode === 'web-builder'
            ? 'NEXORA Web Builder: Initial full-stack export'
            : 'NEXORA: Full project readiness & CI/CD export'),
        filesToPush: activePackageMap,
        onProgress: (stage) => setPushProgress(stage),
      });

      setPushSuccess({
        commitSha: result.commitSha,
        commitUrl: result.commitUrl,
        fileCount: result.fileCount,
        repoSlug,
        branch: result.branch,
      });
      setPushProgress(null);
      onNotify(
        'success',
        'Pushed Complete Package to GitHub',
        `Committed ${result.fileCount} files (including README.md, .env.example & .github/workflows/build.yml) to ${repoSlug}.`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'GitHub push failed.';
      setPushError(msg);
      setPushProgress(null);
      onNotify('error', 'GitHub Push Failed', msg);
    } finally {
      setPushingToGitHub(false);
    }
  };

  return (
    <div className="max-w-6xl w-full mx-auto space-y-5">
      {/* Header & Package Scope Selector */}
      <section className="bg-[#0b1128] border border-indigo-500/25 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-base sm:text-lg font-semibold text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Project Readiness &amp; Export Center</span>
            </h2>
            <span className="text-xs font-mono text-slate-400">
              {readyCount} / {totalCount} checks ready · {activePackageStats.fileCount} files ({activePackageStats.kb} KB)
            </span>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Verify required keys and configs, generate clean <span className="font-mono text-slate-300">README.md</span>,{' '}
            <span className="font-mono text-slate-300">.env.example</span>, and dual Capacitor/Electron{' '}
            <span className="font-mono text-slate-300">.github/workflows/build.yml</span>, then push to GitHub, open in VS Code, or host live.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isAdminUser && (
            <div
              className="flex items-center p-1 bg-[#060918] border border-indigo-500/25 rounded-lg"
              role="group"
              aria-label="Export package scope"
            >
              <button
                type="button"
                onClick={() => setPackageMode('app-project')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  packageMode === 'app-project'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Generated App Project
              </button>
              <button
                type="button"
                onClick={() => setPackageMode('web-builder')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  packageMode === 'web-builder'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Web Builder (Self-Host)
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onRunHealthChecks}
            className="px-3 py-2 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-blue-400" />
            <span>{isAdminUser ? 'Re-Check Keys' : 'Refresh Status'}</span>
          </button>
        </div>
      </section>

      {packageMode === 'web-builder' && builderError && (
        <div className="p-3.5 rounded-xl bg-rose-950/35 border border-rose-500/35 text-xs text-rose-200 flex items-center justify-between gap-3">
          <span>{builderError}</span>
          <button
            type="button"
            onClick={loadBuilderSource}
            className="px-3 py-1 bg-rose-900/50 hover:bg-rose-800/60 rounded text-xs font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Step 1: Live Keys, Configs & Build Readiness Checklist */}
      <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              {isAdminUser
                ? '01. Required Keys & Configuration Readiness'
                : '01. Platform & Configuration Readiness'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {isAdminUser
                ? 'Live audit across AI providers, backend SDKs, GitHub PAT permissions, app icons, and hosting credentials.'
                : 'Live platform status across AI generation, backend services, GitHub sync, app icons, and hosting.'}
            </p>
          </div>
          {isAdminUser ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 text-xs font-medium text-indigo-200 bg-[#131d42] hover:bg-indigo-600/40 border border-indigo-500/25 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Open API Settings</span>
            </button>
          ) : (
            <span className="px-3 py-1.5 text-xs font-medium text-indigo-200 bg-[#131d42] border border-indigo-500/25 rounded-lg">
              Managed by Platform
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {readinessChecks.map((check) => (
            <div
              key={check.id}
              className="p-4 rounded-xl bg-[#060918] border border-indigo-500/20 flex flex-col justify-between gap-3 min-w-0"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400 truncate">{check.category}</span>
                  {check.status === 'ready' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-medium shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Ready</span>
                    </span>
                  ) : check.status === 'warning' ? (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-medium shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Review</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-400 font-medium shrink-0">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Missing</span>
                    </span>
                  )}
                </div>

                <div className="text-sm font-semibold text-white truncate">{check.title}</div>
                <p className="text-xs text-slate-400 leading-relaxed break-words">{check.detail}</p>
              </div>

              {check.actionLabel && check.onAction && (
                <button
                  type="button"
                  onClick={check.onAction}
                  className="self-start px-3 py-1.5 text-xs font-medium text-blue-300 hover:text-white bg-[#0b1128] hover:bg-indigo-600/35 border border-indigo-500/25 rounded-lg transition-colors cursor-pointer"
                >
                  {check.actionLabel}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Step 2: Generated README.md, .env.example & .github/workflows/build.yml Inspector */}
      <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-indigo-500/20 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#080d22]">
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              02. Generated Project Files ({packageMode === 'web-builder' ? 'Web Builder CI' : 'Capacitor APK + Electron EXE'})
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Clean, secret-free configuration files included automatically in your GitHub push and VS Code ZIP export.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-lg max-w-full overflow-x-auto">
              {(
                [
                  '.github/workflows/build.yml',
                  'README.md',
                  '.env.example',
                ] as ConfigPreviewTab[]
              ).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setPreviewTab(tab)}
                  className={`px-3 py-1.5 text-xs font-mono rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    previewTab === tab
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCopyActiveConfig}
              className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              {copiedFile === previewTab ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedFile === previewTab ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadActiveConfig}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>

        {copyNotice && (
          <div className="mx-5 mt-3 p-2.5 rounded-lg bg-amber-950/35 border border-amber-500/35 text-xs text-amber-200">
            {copyNotice}
          </div>
        )}

        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
            <span>
              Viewing {previewTab} · {activePreviewContent.split('\n').length} lines
            </span>
            <span>
              Includes: {activePackageStats.paths.slice(0, 6).join(', ')}
              {activePackageStats.paths.length > 6
                ? ` +${activePackageStats.paths.length - 6} more`
                : ''}
            </span>
          </div>

          <pre className="p-4 rounded-xl bg-[#060918] border border-indigo-500/20 text-xs font-mono text-indigo-100 overflow-x-auto max-h-80 leading-relaxed select-all">
            {builderLoading && packageMode === 'web-builder'
              ? 'Loading web builder source files...'
              : activePreviewContent}
          </pre>
        </div>
      </section>

      {/* Step 3: Clean Export Actions — GitHub Push, Open in VS Code, Host Live */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Card A: Push Complete Project to GitHub */}
        <div className="bg-[#0b1128] border border-indigo-500/25 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-indigo-300 font-medium">GitHub + Actions CI/CD</span>
              <FolderGit2 className="w-4 h-4 text-indigo-400 shrink-0" />
            </div>
            <h3 className="font-display text-base font-semibold text-white">
              Push Complete Package to GitHub
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Pushes {activePackageStats.fileCount} files in one atomic commit, including{' '}
              <span className="font-mono text-slate-300">README.md</span>,{' '}
              <span className="font-mono text-slate-300">.env.example</span>, and{' '}
              <span className="font-mono text-slate-300">.github/workflows/build.yml</span>.
            </p>

            <div className="space-y-2 pt-1">
              <div className="space-y-1">
                <label htmlFor="readiness-gh-repo" className="text-[11px] text-slate-400 block">
                  Target Repository (owner/repo)
                </label>
                {githubRepos.length > 0 ? (
                  <select
                    id="readiness-gh-repo"
                    value={githubRepo}
                    onChange={(e) => {
                      const sel = githubRepos.find((r) => r.fullName === e.target.value);
                      onSelectGitHubRepo(e.target.value, sel?.defaultBranch);
                    }}
                    className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
                  >
                    <option value="">Select repository...</option>
                    {githubRepo && !githubRepos.some((r) => r.fullName === githubRepo) && (
                      <option value={githubRepo}>{githubRepo}</option>
                    )}
                    {githubRepos.map((repo) => (
                      <option key={repo.id} value={repo.fullName}>
                        {repo.fullName} {repo.private ? '(private)' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="readiness-gh-repo"
                    type="text"
                    value={githubRepo}
                    onChange={(e) => onSelectGitHubRepo(e.target.value)}
                    placeholder="username/repository"
                    className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label htmlFor="readiness-gh-branch" className="text-[11px] text-slate-400 block">
                    Branch
                  </label>
                  <input
                    id="readiness-gh-branch"
                    type="text"
                    value={githubBranch}
                    onChange={(e) => onChangeGitHubBranch(e.target.value)}
                    className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="readiness-gh-msg" className="text-[11px] text-slate-400 block">
                    Commit Message
                  </label>
                  <input
                    id="readiness-gh-msg"
                    type="text"
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </div>
              </div>
            </div>

            {pushProgress && (
              <div className="p-2.5 rounded-lg bg-[#060918] border border-indigo-500/20 text-[11px] font-mono text-blue-300">
                {pushProgress}
              </div>
            )}

            {pushError && (
              <div className="p-2.5 rounded-lg bg-rose-950/35 border border-rose-500/30 text-xs text-rose-300">
                {pushError}
              </div>
            )}

            {pushSuccess && (
              <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
                <div>
                  Committed {pushSuccess.fileCount} files ({pushSuccess.commitSha.slice(0, 7)}) to{' '}
                  <span className="font-mono">{pushSuccess.repoSlug}</span>.
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={pushSuccess.commitUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emerald-300 hover:underline"
                  >
                    <span>View Commit</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <a
                    href={`https://github.com/${pushSuccess.repoSlug}/actions`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-300 hover:underline"
                  >
                    <span>Open Actions Builds</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={pushingToGitHub || (packageMode === 'web-builder' && builderLoading)}
              onClick={handlePushFullPackageToGitHub}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {pushingToGitHub ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" />
              )}
              <span>
                {pushingToGitHub
                  ? 'Pushing Package...'
                  : packageMode === 'web-builder'
                    ? 'Push Web Builder to GitHub'
                    : 'Push App + CI/CD to GitHub'}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenGitHubView}
              className="w-full py-2 px-3 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              Open GitHub Manager
            </button>
          </div>
        </div>

        {/* Card B: Open in VS Code (Download Clean Full Package ZIP) */}
        <div className="bg-[#0b1128] border border-blue-500/25 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-blue-300 font-medium">Local IDE Workspace</span>
              <Terminal className="w-4 h-4 text-blue-400 shrink-0" />
            </div>
            <h3 className="font-display text-base font-semibold text-white">
              Open Clean Package in VS Code
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Instant browser download ({activePackageStats.fileCount} files · {activePackageStats.kb} KB). Note: real{' '}
              <span className="font-mono text-slate-300">.apk</span> compilation requires Capacitor + Android SDK/Gradle via GitHub Actions or Android Studio.
            </p>

            <div className="p-3 rounded-lg bg-[#060918] border border-indigo-500/20 font-mono text-[11px] text-slate-300 space-y-1 leading-relaxed">
              <div>cp .env.example .env</div>
              <div>npm install</div>
              <div>
                {packageMode === 'web-builder'
                  ? 'npm run dev   # Port 3000 Express + Vite'
                  : 'npx cap add android && npx cap open android'}
              </div>
              <div>code .</div>
            </div>

            {lastExportedZip && (
              <div className="text-[11px] font-mono text-emerald-300">
                Exported: {lastExportedZip.filename} ({lastExportedZip.fileCount} files · {lastExportedZip.kb} KB)
              </div>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="button"
              disabled={zipExporting || (packageMode === 'web-builder' && builderLoading)}
              onClick={handleDownloadVsCodeZip}
              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {zipExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {zipExporting
                  ? 'Packaging ZIP...'
                  : packageMode === 'web-builder'
                    ? 'Download Web Builder ZIP'
                    : 'Download Full Project ZIP'}
              </span>
            </button>
            {packageMode === 'app-project' && (
              <>
                <button
                  type="button"
                  disabled={offlineZipExporting}
                  onClick={handleDownloadOfflineApp}
                  className="w-full py-2 px-3 bg-teal-600/25 hover:bg-teal-600/40 disabled:opacity-60 border border-teal-400/40 text-teal-100 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {offlineZipExporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 text-teal-300" />
                  )}
                  <span>
                    {offlineZipExporting
                      ? 'Packaging Offline App...'
                      : 'Download Offline App (.zip)'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={androidApkExporting}
                  onClick={handleExportAndroidNativeApk}
                  className="w-full py-2.5 px-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20"
                >
                  {androidApkExporting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Smartphone className="w-4 h-4 text-white" />
                  )}
                  <span>
                    {androidApkExporting
                      ? 'Packaging Android APK Project...'
                      : 'Build Android APK (.zip)'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={capacitorBundleExporting}
                  onClick={handleExportCapacitorBundle}
                  className="w-full py-2 px-3 bg-emerald-600/20 hover:bg-emerald-600/35 disabled:opacity-60 border border-emerald-400/35 text-emerald-100 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {capacitorBundleExporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Package className="w-3.5 h-3.5 text-emerald-300" />
                  )}
                  <span>
                    {capacitorBundleExporting
                      ? 'Packaging Capacitor Bundle...'
                      : 'Export Capacitor Web Bundle'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={pythonZipExporting}
                  onClick={handleExportPythonBackendZip}
                  className="w-full py-2 px-3 bg-amber-600/20 hover:bg-amber-600/35 disabled:opacity-60 border border-amber-400/35 text-amber-100 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {pythonZipExporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Terminal className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>
                    {pythonZipExporting
                      ? 'Packaging Python Backend...'
                      : 'Export Python Backend (.zip)'}
                  </span>
                </button>
              </>
            )}
            {packageMode === 'app-project' && onSaveToLocalDrive && (
              <button
                type="button"
                disabled={localDriveSaving}
                onClick={onSaveToLocalDrive}
                className="w-full py-2 px-3 bg-indigo-600/20 hover:bg-indigo-600/35 disabled:opacity-60 border border-indigo-400/35 text-indigo-100 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {localDriveSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <HardDrive className="w-3.5 h-3.5 text-indigo-300" />
                )}
                <span>
                  {localDriveSaving ? 'Saving Project Folder...' : 'Save Project to Local Drive'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onDownloadFile('.env.example', activePackageMap['.env.example'] || '', 'text/plain;charset=utf-8')
              }
              className="w-full py-2 px-3 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              Download .env.example Only
            </button>
          </div>
        </div>

        {/* Card C: Host Live Website / Web Builder */}
        <div className="bg-[#0b1128] border border-emerald-500/25 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-emerald-300 font-medium">
                {packageMode === 'web-builder' ? 'Full-Stack Production Host' : 'Instant Cloud Hosting'}
              </span>
              {packageMode === 'web-builder' ? (
                <Server className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
            </div>
            <h3 className="font-display text-base font-semibold text-white">
              {packageMode === 'web-builder'
                ? 'Host NEXORA Web Builder Live'
                : `Deploy App Live (${deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'})`}
            </h3>

            {packageMode === 'web-builder' ? (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-400 leading-relaxed">
                  NEXORA runs Express + Vite (<span className="font-mono text-slate-300">server.ts</span>) on Node.js 20. Deploy to Cloud Run, Render, Railway, or Fly.io directly from your pushed GitHub repo:
                </p>
                <div className="p-3 rounded-lg bg-[#060918] border border-emerald-500/20 font-mono text-[11px] text-emerald-200 space-y-1 leading-relaxed">
                  <div>Build Command: npm install && npm run build</div>
                  <div>Start Command: npm start</div>
                  <div>Env Vars: GEMINI_API_KEY, NEXORA_ADMIN_EMAILS</div>
                </div>
                <div className="text-[11px] text-slate-400 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                    <span>Builds Android APK cleanly via GitHub Actions</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Monitor className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>Builds Windows EXE cleanly via Electron</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-400 leading-relaxed">
                  Deploy the live web build directly via {deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'} API to get a public URL and mobile QR code.
                </p>

                {liveDeployResult && (
                  <div className="p-3 rounded-lg bg-[#060918] border border-emerald-500/25 flex items-center gap-3">
                    {liveQrDataUrl && (
                      <img
                        src={liveQrDataUrl}
                        alt="Live deploy QR code"
                        className="w-16 h-16 rounded bg-white p-1 shrink-0"
                      />
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="text-[11px] text-emerald-300 font-medium">
                        Active Live URL ({liveDeployResult.deployedAt})
                      </div>
                      <a
                        href={liveDeployResult.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-mono text-white hover:underline block truncate"
                      >
                        {liveDeployResult.liveUrl}
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            {packageMode === 'web-builder' ? (
              <>
                <button
                  type="button"
                  disabled={builderLoading}
                  onClick={handleDownloadVsCodeZip}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>Package Builder for Live Hosting</span>
                </button>
                <button
                  type="button"
                  onClick={loadBuilderSource}
                  className="w-full py-2 px-3 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                >
                  Refresh Live Source Snapshot
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={deployingLive}
                  onClick={() => onDeployLiveWebsite(false)}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {deployingLive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {deployingLive
                      ? 'Deploying Live...'
                      : `Deploy Live to ${deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'}`}
                  </span>
                </button>
                {isAdminUser ? (
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="w-full py-2 px-3 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                  >
                    {(deployTargetProvider === 'vercel' ? vercelToken : netlifyToken).trim()
                      ? 'Manage Hosting Token'
                      : 'Add Netlify / Vercel Token'}
                  </button>
                ) : (
                  <div className="w-full py-2 px-3 bg-[#060918] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg text-center">
                    {(deployTargetProvider === 'vercel' ? vercelToken : netlifyToken).trim()
                      ? 'Hosting Status: Configured'
                      : 'Hosting Status: Managed by Platform'}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
