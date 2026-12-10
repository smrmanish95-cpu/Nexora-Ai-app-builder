import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  AlignLeft,
  Archive,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  ClipboardPaste,
  Clock,
  Cloud,
  CloudUpload,
  Code2,
  Command,
  Copy,
  Cpu,
  Crown,
  Database,
  Download,
  Eraser,
  ExternalLink,
  Eye,
  EyeOff,
  FileArchive,
  FileCode2,
  FileJson,
  FileText,
  Flame,
  FolderGit2,
  FolderPlus,
  GitBranch,
  Globe,
  HardDrive,
  History,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Package,
  Palette,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  Scissors,
  Search,
  Send,
  Server,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Square,
  Tablet,
  Terminal,
  Trash2,
  Unlock,
  Upload,
  User,
  UserPlus,
  Video,
  Volume2,
  Wand2,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  AI_PROVIDER_LABELS,
  AI_PROVIDER_SHORT_LABELS,
  AiProvider,
  ALL_AI_PROVIDERS,
  CEREBRAS_PRESET_MODELS,
  checkPuterOnlineHealth,
  classifyProviderError,
  CLOUD_STALL_TIMEOUT_MS,
  DEEPSEEK_PRESET_MODELS,
  DEFAULT_CEREBRAS_MODEL,
  DEFAULT_DEEPSEEK_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_MODEL,
  DEFAULT_OPENROUTER_MODEL,
  DEFAULT_POLLINATIONS_MODEL,
  DEFAULT_PUTER_MODEL,
  GEMINI_PRESET_MODELS,
  generateWithPollinationsClient,
  generateWithPuterJs,
  type GeneratedProjectFiles,
  type GeneratorPreset,
  GROQ_PRESET_MODELS,
  OPENROUTER_PRESET_MODELS,
  type ProviderAttemptRecord,
  refinePromptWithPollinationsClient,
  refinePromptWithPuterJs,
} from './aiProviders';
import {
  buildAndroidPackageIdFromAppName,
  sanitizeAndroidPackageId,
  validateProjectFilesBeforeApply,
} from './aiResponseParser';
import {
  AiRequestError,
  type AiStreamProgress,
  requestServerAiGeneration,
  requestServerPromptRefinement,
} from './aiClient';
import {
  type ApiKeysConfig,
  type BackendDatabaseTarget,
  buildSerializableKeysBackupJson,
  CORE_FILES,
  countAllSavedApiKeys,
  createCustomApiKeyId,
  type CustomApiKeyEntry,
  type CustomApiKeyProviderType,
  DEFAULT_KEYS,
  getFallbackChainHelper,
  getFallbackPlanHelper,
  getProviderModelLabelHelper,
  hasAdminDeploymentTokens,
  hasAnySecretTokens,
  hasCustomAiKeyForProvider,
  isProviderConfiguredHelper,
  isProviderEnabledHelper,
  KEYS_STORAGE_KEY,
  mergeApiKeysNonDestructive,
  normalizeCustomApiKeysList,
  parseKeysBackupImportJson,
  persistGuestSessionUsage,
  parseKeysPayload,
  readGuestSessionUsage,
  readInitialVaultState,
  readUserPrefsFromStorage,
  type SavedSnapshot,
  type ServerEnvProvidersStatus,
  type ServerUsageSnapshot,
  SNAPSHOTS_STORAGE_KEY,
  stripSecretsFromKeysConfig,
  USER_AI_PROVIDERS_STORAGE_KEY,
  USER_PREFS_STORAGE_KEY,
  WORKSPACE_STORAGE_KEY,
  writeLocalStorageSafe,
  writeUserCloudAiProvidersToStorage,
  extractNonSecretUserPrefs,
} from './storageAndKeys';
import {
  BLUEPRINT_PRESETS,
  buildAppBuilderStarterFiles,
  bundleProjectFiles,
  DEFAULT_DATA_ENTRY_PROMPT,
  generateSmartTemplate,
  getDefaultDataEntryProjectFiles,
  LEGACY_INITIAL_PROMPT,
  PlatformTarget,
  ProjectFiles,
  splitHtmlToProjectFiles,
  INSTANT_APP_TEMPLATES,
  generateInstantTemplateFiles,
  generateCustomNoPromptApp,
  type NoPromptBuilderOptions,
} from './templates';
import { SoftwareFactoryView } from './SoftwareFactoryView';
import { WebsiteBuilderView } from './WebsiteBuilderView';
import { AndroidBuilderView } from './AndroidBuilderView';
import { CodingEngineView } from './CodingEngineView';
import { generateWebsiteBlueprintFromPrompt } from './websiteBuilderGenerators';
import { exportWebsiteFormatZip } from './websiteQaEngine';
import {
  clearPlatformErrorLogsInFirestore,
  CloudProject,
  connectFirebaseProject,
  DEFAULT_MASTER_CONFIG,
  DEFAULT_PLATFORM_ANALYTICS,
  deleteCloudProjectInFirestore,
  deleteUserApiVaultFromFirestore,
  disconnectFirebaseProject,
  duplicateCloudProjectInFirestore,
  fetchAllUsersInFirestore,
  fetchMasterAdminConfig,
  fetchPlatformAnalytics,
  fetchUserApiVaultFromFirestore,
  fetchUserCloudProjects,
  FirebaseAuthUser,
  FirebaseWebConfig,
  formatFirebaseAuthError,
  generateNexoraFirestoreRules,
  getFirebaseIdToken,
  getTodayQuotaDateKey,
  incrementUserDailyGeneration,
  isCapacitorNativeApp,
  isFirebaseConfigReady,
  logPlatformErrorToFirestore,
  MasterAdminConfig,
  NexoraUserProfile,
  parseAdminEmailList,
  parseFirebaseConfigSnippet,
  PlatformAnalyticsSummary,
  PlatformErrorLog,
  PROVISIONED_FIREBASE_CONFIG,
  recordPlatformMetric,
  registerEmailPassword,
  reloadFirebaseAuthUser,
  saveMasterAdminConfig,
  saveProjectToFirestore,
  saveUserApiVaultToFirestore,
  sendPasswordReset,
  sendUserEmailVerification,
  signInEmailPassword,
  signInWithGoogleNativeOrWeb,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeToAuthChanges,
  syncAdminAllowlistInFirestore,
  syncUserProfileInFirestore,
  testFirestoreConnection,
  updateUserRbacInFirestore,
  UserPlan,
} from './firebaseClient';
import {
  clearStoredAuthToken,
  resolveBackendUrl,
  subscribeApiUnauthorized,
} from './services/api';
import {
  buildGitHubPushManifest,
  createGitHubRepository,
  downloadArtifactFromGitHub,
  fetchGitHubCommitHistory,
  fetchWorkflowRunArtifacts,
  fetchWorkflowRunJobs,
  fetchWorkflowRunsForRepo,
  GitHubCommitRecord,
  GitHubFilePushResult,
  GitHubRateLimitHealth,
  GitHubRepoSummary,
  GitHubUserProfile,
  GitHubWorkflowArtifact,
  GitHubWorkflowJob,
  GitHubWorkflowRun,
  listUserGitHubRepos,
  normalizeRepoSlug,
  pingGitHubRateLimit,
  pushAtomicCommitToGitHub,
  pushFilesToGitHubContentsApi,
  verifyGitHubToken,
} from './githubClient';
import {
  blobToBase64,
  buildCapacitorAndroidProjectFiles,
  buildElectronWindowsProjectFiles,
  buildWebsiteZipBlob,
  exportAndroidNativeProjectZip,
  exportCapacitorWebBundleZip,
  exportFullSourceWithEnvZip,
  exportOfflineAppZip,
  exportPythonBackendZip,
  exportWebsiteZip,
  extractArtifactFromZipBlob,
  slugifyAppName,
  triggerBlobDownload,
  ZipExportResult,
} from './buildEngine';
import {
  buildOfflineAppStarterFiles,
  ensureOfflineAppProjectFiles,
} from './offlineAppBuilder';
import {
  checkSupabaseHealth,
  connectSupabaseProject,
  deleteSupabaseTableRow,
  disconnectSupabaseProject,
  getSupabaseCurrentUser,
  insertSupabaseTableRow,
  isSupabaseConfigReady,
  listSupabaseTableRows,
  signInSupabaseEmail,
  signOutSupabase,
  signUpSupabaseEmail,
  SupabaseAuthUser,
  SupabaseConfig,
  SupabaseConnectionHealth,
} from './supabaseClient';
import {
  BACKEND_DATABASE_LABELS,
  injectBackendSdkIntoScriptJs,
} from './backendInjection';
import {
  clearBrowserKeystoreKey,
  clearPersistentKeysMirrorFromIdb,
  decryptStringWithBrowserKeystore,
  decryptStringWithPin,
  decryptVaultForFirebaseUser,
  EncryptedKeyVault,
  encryptStringWithBrowserKeystore,
  encryptStringWithPin,
  encryptVaultForFirebaseUser,
  isBrowserKeystoreVault,
  isEncryptedKeyVault,
  isWebCryptoAvailable,
  loadPersistentKeysMirrorFromIdb,
  savePersistentKeysMirrorToIdb,
} from './keyCrypto';
import { AppIconStudio } from './AppIconStudio';
import { AdminPanelView, ServerFallbackStatus } from './AdminPanelView';
import { ReadinessExportCenter } from './ReadinessExportCenter';
import {
  getBrowserRuntimeEnvInfo,
  resolveEnvironmentAwareApiUrl,
  sanitizeProjectFilesForHttps,
} from './httpsReady';
import {
  generateSpatialSceneProjectFiles,
  SPATIAL_DIMENSION_MODES,
  SPATIAL_RESOLUTION_PRESETS,
  type SpatialDimensionMode,
  type SpatialResolutionId,
} from './spatialSceneBuilder';
import {
  ALL_LANGUAGE_OPTIONS,
  BACKEND_LANGUAGE_STARTERS,
  detectLanguageFromFilename,
  formatSourceCodeByExtension,
  getBackendRuntimeInfo,
  getStarterFileContentByLanguage,
  MULTI_LANGUAGE_EXTENSIONS,
  type SupportedLanguageId,
} from './languageSupport';
import {
  LocalDriveSaveResult,
  sanitizeProjectFolderName,
  saveProjectToLocalDrive,
} from './localDriveExport';
import {
  type MultiLanguageSplitResult,
  sanitizeImportedFilename,
  splitCombinedSingleFile,
} from './multiLanguageSplitter';
import { extractAndMapZipProject } from './zipImport';
import { VsCodeFileExplorer } from './VsCodeFileExplorer';
import { VsCodeCodeEditor } from './VsCodeCodeEditor';
import {
  executePythonInBrowser,
  getPyodideRuntimeStatus,
  type PyodideLoadStatus,
  type PythonExecutionOutputLine,
  type PythonVariableSummary,
} from './pythonRunner';
import {
  buildPythonFullStackStarterFiles,
  detectPythonProjectInfo,
  inferPythonRequirementsTxt,
} from './pythonBackendSupport';
import {
  normalizePythonApiBaseUrl,
  testPythonBackendHealth,
} from './pythonBridge';

type NavSection =
  | 'Dashboard'
  | 'Website Builder'
  | 'Android Builder'
  | 'Software Factory'
  | 'Coding Engine'
  | 'AI Assistant'
  | 'Code Editor'
  | 'Integrations'
  | 'GitHub'
  | 'Build & Export'
  | 'Readiness Center'
  | 'Admin Panel';

type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

interface ConsoleLogEntry {
  id: string;
  level: 'error' | 'warn' | 'info' | 'log';
  message: string;
  stack: string;
  line: number | null;
  column: number | null;
  timestamp: number;
}

interface AiKeyHealthState {
  status: 'idle' | 'checking' | 'valid' | 'error' | 'unconfigured';
  valid: boolean;
  latencyMs?: number;
  message: string;
  checkedAt?: number;
}

interface AppToast {
  id: string;
  tone: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface QuickCommandItem {
  id: string;
  category: 'Tools' | 'Navigation' | 'Files' | 'Cloud Projects' | 'Snapshots' | 'Blueprints' | 'GitHub Repos';
  title: string;
  subtitle: string;
  keywords: string;
  shortcut?: string;
  run: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

const INITIAL_PROMPT = DEFAULT_DATA_ENTRY_PROMPT;

const NAV_ITEMS: { id: NavSection; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'Dashboard', icon: LayoutDashboard },
  { id: 'Website Builder', icon: Globe },
  { id: 'Android Builder', icon: Smartphone },
  { id: 'Software Factory', icon: Cpu },
  { id: 'Coding Engine', icon: Terminal },
  { id: 'AI Assistant', icon: Bot },
  { id: 'Code Editor', icon: Code2 },
  { id: 'Integrations', icon: Database },
  { id: 'GitHub', icon: FolderGit2 },
  { id: 'Build & Export', icon: Package },
  { id: 'Readiness Center', icon: ClipboardCheck },
];

const PLATFORMS: PlatformTarget[] = ['Website', 'Android APK', 'Windows EXE'];

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getStarterFileContent(filename: string): string {
  return getStarterFileContentByLanguage(filename);
}

function renderFileIcon(filename: string) {
  const lang = detectLanguageFromFilename(filename);
  if (lang.id === 'image') {
    return <ImageIcon className="w-3.5 h-3.5 text-emerald-300 shrink-0" />;
  }
  if (lang.id === 'json') {
    return <FileJson className="w-3.5 h-3.5 text-emerald-300 shrink-0" />;
  }
  if (lang.id === 'markdown' || lang.id === 'text') {
    return <FileText className={`w-3.5 h-3.5 ${lang.textColorClass} shrink-0`} />;
  }
  return <FileCode2 className={`w-3.5 h-3.5 ${lang.textColorClass} shrink-0`} />;
}

// Storage and vault initialization helpers live in src/storageAndKeys.ts

function extractAppTitleFromFiles(files: ProjectFiles, fallback = 'NEXORA App'): string {
  const html = files['index.html'] || '';
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match ? match[1].trim() : '';
  return title || fallback;
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('Code Editor');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const initialVaultSnapshot = useMemo(() => readInitialVaultState(), []);
  const pendingLegacyAdminKeysRef = useRef<ApiKeysConfig | null>(
    initialVaultSnapshot.legacyUnencryptedSecrets
  );
  const [keys, setKeys] = useState<ApiKeysConfig>(initialVaultSnapshot.initialKeys);
  const [encryptedVault, setEncryptedVault] = useState<EncryptedKeyVault | null>(
    initialVaultSnapshot.initialVault
  );
  const [browserKeystoreActive, setBrowserKeystoreActive] = useState<boolean>(
    initialVaultSnapshot.hasBrowserKeystoreVault
  );
  const [vaultLocked, setVaultLocked] = useState<boolean>(
    Boolean(initialVaultSnapshot.initialVault)
  );
  const sessionPinRef = useRef<string>('');
  const [unlockModalOpen, setUnlockModalOpen] = useState<boolean>(false);
  const [unlockPinInput, setUnlockPinInput] = useState('');
  const [unlockBusy, setUnlockBusy] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [pinDraftNew, setPinDraftNew] = useState('');
  const [pinDraftConfirm, setPinDraftConfirm] = useState('');
  const [pinSaving, setPinSaving] = useState(false);
  const [allowUnencryptedKeyFallback, setAllowUnencryptedKeyFallback] = useState(false);
  const [unencryptedSecretsWarning, setUnencryptedSecretsWarning] = useState(false);
  const [sessionOnlySecretsWarning, setSessionOnlySecretsWarning] = useState(false);
  const [storageQuotaWarning, setStorageQuotaWarning] = useState<string | null>(null);
  const lastQuotaToastAtRef = useRef<number>(0);
  const hydratedLocalVaultRef = useRef<boolean>(false);
  const hydratedIdbMirrorRef = useRef<boolean>(false);
  const cloudVaultSyncedUidRef = useRef<string | null>(null);
  const keysImportInputRef = useRef<HTMLInputElement | null>(null);
  const [cloudVaultStatus, setCloudVaultStatus] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [clearKeysConfirmOpen, setClearKeysConfirmOpen] = useState<boolean>(false);

  const [projectName, setProjectName] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.prompt === LEGACY_INITIAL_PROMPT && !String(parsed.projectName || '').trim()) {
          return 'Data Entry Studio';
        }
        if (typeof parsed.projectName === 'string' && parsed.projectName.trim()) {
          return parsed.projectName;
        }
      }
    } catch {
      // ignore storage read errors
    }
    return 'Data Entry Studio';
  });

  const [prompt, setPrompt] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.prompt === LEGACY_INITIAL_PROMPT && !String(parsed.projectName || '').trim()) {
          return INITIAL_PROMPT;
        }
        if (typeof parsed.prompt === 'string') return parsed.prompt;
      }
    } catch {
      // ignore storage read errors
    }
    return INITIAL_PROMPT;
  });

  const [refinePrompt, setRefinePrompt] = useState<string>('');

  const [platform, setPlatform] = useState<PlatformTarget>(() => {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (PLATFORMS.includes(parsed.platform)) return parsed.platform;
      }
    } catch {
      // ignore storage read errors
    }
    return 'Website';
  });

  const [generatorPreset, setGeneratorPreset] = useState<GeneratorPreset>(() => {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.generatorPreset === 'app-builder') return 'app-builder';
        if (parsed.generatorPreset === 'capacitor-android') return 'capacitor-android';
        if (parsed.generatorPreset === 'spatial-3d-8d') return 'spatial-3d-8d';
      }
    } catch {
      // ignore storage read errors
    }
    return 'standard';
  });
  const [spatialMode, setSpatialMode] = useState<SpatialDimensionMode>('8D');
  const [spatialResolution, setSpatialResolution] = useState<SpatialResolutionId>('4k');
  const [spatialAudioDefault, setSpatialAudioDefault] = useState<boolean>(true);
  const [spatialRecordingActive, setSpatialRecordingActive] = useState<boolean>(false);
  const [spatialRecordingDuration, setSpatialRecordingDuration] = useState<string>('00:00');
  const [spatialCaptureStatus, setSpatialCaptureStatus] = useState<string | null>(null);
  const [spatialCaptureError, setSpatialCaptureError] = useState<string | null>(null);
  const [lastSpatialVideo, setLastSpatialVideo] = useState<{
    filename: string;
    mimeType: string;
    blob: Blob;
    url: string;
    size: number;
  } | null>(null);
  const previewIframeRef = useRef<HTMLIFrameElement | null>(null);
  const pendingSpatialRecordRef = useRef<boolean>(false);
  const spatialStartWatchdogRef = useRef<number | null>(null);
  const spatialRecordingActiveRef = useRef<boolean>(false);

  useEffect(() => {
    spatialRecordingActiveRef.current = spatialRecordingActive;
  }, [spatialRecordingActive]);

  useEffect(() => {
    return () => {
      if (lastSpatialVideo?.url) {
        try {
          URL.revokeObjectURL(lastSpatialVideo.url);
        } catch {
          // ignore
        }
      }
    };
  }, [lastSpatialVideo]);

  const [capacitorPackageId, setCapacitorPackageId] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const clean = sanitizeAndroidPackageId(parsed.capacitorPackageId);
        if (clean) return clean;
      }
    } catch {
      // ignore storage read errors
    }
    return '';
  });

  const [files, setFiles] = useState<ProjectFiles>(() => {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.prompt === LEGACY_INITIAL_PROMPT && !String(parsed.projectName || '').trim()) {
          return getDefaultDataEntryProjectFiles();
        }
        if (
          parsed.files &&
          typeof parsed.files === 'object' &&
          Object.keys(parsed.files).length > 0
        ) {
          return parsed.files as ProjectFiles;
        }
        if (typeof parsed.code === 'string' && parsed.code.trim()) {
          return splitHtmlToProjectFiles(parsed.code);
        }
      }
    } catch {
      // ignore storage read errors
    }
    return getDefaultDataEntryProjectFiles();
  });

  const [activeFile, setActiveFile] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          typeof parsed.activeFile === 'string' &&
          parsed.files?.[parsed.activeFile] !== undefined
        ) {
          return parsed.activeFile;
        }
      }
    } catch {
      // ignore storage errors
    }
    return 'index.html';
  });

  const [openTabs, setOpenTabs] = useState<string[]>(() => {
    const keysList = Object.keys(files);
    const seed = [activeFile, ...keysList.slice(0, 4)].filter(
      (f, idx, arr) => Boolean(f) && files[f] !== undefined && arr.indexOf(f) === idx
    );
    return seed.length > 0 ? seed : ['index.html'];
  });
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [virtualFolders, setVirtualFolders] = useState<string[]>([]);
  const [explorerFilterQuery, setExplorerFilterQuery] = useState('');
  const [languageOverrides, setLanguageOverrides] = useState<
    Record<string, SupportedLanguageId>
  >({});
  const [editorCursor, setEditorCursor] = useState<{ line: number; col: number }>({
    line: 1,
    col: 1,
  });

  useEffect(() => {
    setOpenTabs((prev) => {
      const valid = prev.filter((name) => files[name] !== undefined);
      if (activeFile && files[activeFile] !== undefined && !valid.includes(activeFile)) {
        return [...valid, activeFile];
      }
      if (valid.length !== prev.length) {
        return valid;
      }
      return prev;
    });
  }, [files, activeFile]);

  useEffect(() => {
    const parts = activeFile.split('/').filter(Boolean);
    if (parts.length <= 1) return;
    setExpandedFolders((prev) => {
      let changed = false;
      const next = { ...prev };
      for (let i = 1; i < parts.length; i += 1) {
        const key = parts.slice(0, i).join('/');
        if (!next[key]) {
          next[key] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [activeFile]);

  const previewBridgeNonceRef = useRef<string>(
    `nexora-${Math.random().toString(36).slice(2, 10)}`
  );

  const runtimeEnvInfo = useMemo(() => getBrowserRuntimeEnvInfo(), []);
  const runtimeIsHttpsHost = runtimeEnvInfo.runtimeEnv === 'https';

  const buildPreviewHtml = useCallback(
    (targetFiles: ProjectFiles, overridePythonUrl?: string, overrideLocalUrl?: string) =>
      bundleProjectFiles(targetFiles, {
        injectConsoleBridge: true,
        bridgeNonce: previewBridgeNonceRef.current,
        pythonApiUrl: overridePythonUrl !== undefined ? overridePythonUrl : keys.pythonApiUrl,
        localApiUrl: overrideLocalUrl !== undefined ? overrideLocalUrl : keys.localApiUrl,
        runtimeIsHttpsHost,
        appName: projectName.trim() || extractAppTitleFromFiles(targetFiles, 'NEXORA App'),
      }),
    [keys.pythonApiUrl, keys.localApiUrl, runtimeIsHttpsHost, projectName]
  );

  const bundledHtml = useMemo(
    () =>
      bundleProjectFiles(files, {
        pythonApiUrl: keys.pythonApiUrl,
        localApiUrl: keys.localApiUrl,
        runtimeIsHttpsHost,
        appName: projectName.trim() || extractAppTitleFromFiles(files, 'NEXORA App'),
      }),
    [files, keys.pythonApiUrl, keys.localApiUrl, runtimeIsHttpsHost, projectName]
  );
  const previewBundledHtml = useMemo(
    () => buildPreviewHtml(files),
    [files, buildPreviewHtml]
  );
  const [previewHtml, setPreviewHtml] = useState<string>(previewBundledHtml);
  const [previewViewport, setPreviewViewport] = useState<PreviewViewport>('desktop');
  const [iframeKey, setIframeKey] = useState(0);

  const previewStageRef = useRef<HTMLDivElement | null>(null);
  const [stageSize, setStageSize] = useState({ width: 640, height: 640 });

  useEffect(() => {
    const el = previewStageRef.current;
    if (!el) return;
    const updateSize = () => {
      setStageSize({
        width: el.clientWidth,
        height: el.clientHeight,
      });
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeNav, previewViewport]);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [isRefiningPrompt, setIsRefiningPrompt] = useState(false);
  const [originalPromptBackup, setOriginalPromptBackup] = useState<string | null>(null);
  const [lastProviderRun, setLastProviderRun] = useState<{
    action: 'generate' | 'refine-code' | 'refine-prompt';
    attempts: ProviderAttemptRecord[];
    fallbackUsed: boolean;
    recoveredNonStreaming: boolean;
    failed: boolean;
    failedReason?: string;
    preservedPrompt?: string;
  } | null>(null);
  const providerCooldownsRef = useRef<
    Partial<Record<AiProvider, { untilMs: number; reason: string }>>
  >({});
  const [aiProgress, setAiProgress] = useState<AiStreamProgress | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Settings Modal state
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Create New Project Modal state
  const [newProjectModalOpen, setNewProjectModalOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectPlatform, setNewProjectPlatform] = useState<PlatformTarget>('Website');
  const [newProjectGeneratorPreset, setNewProjectGeneratorPreset] = useState<GeneratorPreset>('standard');
  const [newProjectBackend, setNewProjectBackend] = useState<'none' | 'firebase' | 'supabase'>('none');
  const [newProjectPrompt, setNewProjectPrompt] = useState('');
  const [newProjectError, setNewProjectError] = useState<string | null>(null);
  const [draftKeys, setDraftKeys] = useState<ApiKeysConfig>(keys);
  const [firebasePasteRaw, setFirebasePasteRaw] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [showSecrets, setShowSecrets] = useState({
    gemini: false,
    groq: false,
    cerebras: false,
    deepseek: false,
    openrouter: false,
    firebase: false,
    supabase: false,
    github: false,
    netlify: false,
    vercel: false,
  });
  const [copiedSecretField, setCopiedSecretField] = useState<string | null>(null);
  const [showAddCustomKeyForm, setShowAddCustomKeyForm] = useState(false);
  const [newCustomKeyName, setNewCustomKeyName] = useState('');
  const [newCustomKeyProvider, setNewCustomKeyProvider] = useState<CustomApiKeyProviderType>('gemini');
  const [newCustomKeyValue, setNewCustomKeyValue] = useState('');
  const [newCustomKeyEndpoint, setNewCustomKeyEndpoint] = useState('');
  const [newCustomKeyModel, setNewCustomKeyModel] = useState('');
  const [newCustomKeyUseFallback, setNewCustomKeyUseFallback] = useState(true);
  const [customKeyVisibility, setCustomKeyVisibility] = useState<Record<string, boolean>>({});
  const [customKeyTestStatus, setCustomKeyTestStatus] = useState<
    Record<string, { status: 'checking' | 'valid' | 'error'; message: string; latencyMs?: number }>
  >({});

  // Live Firebase SDK Connection, Auth, & Firestore Projects State
  const [firebaseBundle, setFirebaseBundle] = useState<Awaited<
    ReturnType<typeof connectFirebaseProject>
  > | null>(null);
  const [firebaseConnecting, setFirebaseConnecting] = useState(false);
  const [firebaseConnError, setFirebaseConnError] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseAuthUser | null>(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [guestDemoMode, setGuestDemoMode] = useState<boolean>(() => {
    try {
      return (
        localStorage.getItem('nexora_guest_session') === '1' ||
        sessionStorage.getItem('nexora_guest_session') === '1'
      );
    } catch {
      return false;
    }
  });
  const guestDemoModeRef = useRef<boolean>(guestDemoMode);
  const [serverVerifiedAdmin, setServerVerifiedAdmin] = useState(false);
  const [serverRoleResolved, setServerRoleResolved] = useState(false);
  const [guestGenerationsUsed, setGuestGenerationsUsed] = useState<number>(
    () => readGuestSessionUsage().used
  );
  const [serverQuotaSettings, setServerQuotaSettings] = useState<{
    dailyFreeQuota: number;
    dailyProQuota: number;
    guestSessionQuota: number;
  }>({
    dailyFreeQuota: DEFAULT_MASTER_CONFIG.dailyFreeQuota,
    dailyProQuota: DEFAULT_MASTER_CONFIG.dailyProQuota,
    guestSessionQuota: 10,
  });
  const [serverUsageSnapshot, setServerUsageSnapshot] = useState<ServerUsageSnapshot | null>(null);

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [authDisplayName, setAuthDisplayName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccessNotice, setAuthSuccessNotice] = useState<string | null>(null);
  const [gateFirebasePaste, setGateFirebasePaste] = useState('');
  const [showGateFirebaseSetup, setShowGateFirebaseSetup] = useState(false);
  const [checkingEmailVerification, setCheckingEmailVerification] = useState(false);

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profilePhotoError, setProfilePhotoError] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  // Role-Based Access Control (RBAC), User Quotas & Admin Panel State
  const [currentUserProfile, setCurrentUserProfile] = useState<NexoraUserProfile | null>(null);
  const [profileSyncError, setProfileSyncError] = useState<string | null>(null);
  const [masterConfig, setMasterConfig] = useState<MasterAdminConfig>(DEFAULT_MASTER_CONFIG);
  const [serverFallbackStatus, setServerFallbackStatus] = useState<ServerFallbackStatus>({
    hasSharedFallbackKey: false,
    provider: 'gemini',
    model: DEFAULT_GEMINI_MODEL,
    keyHint: '',
    updatedAtMs: 0,
  });
  const [serverEnvProviders, setServerEnvProviders] = useState<ServerEnvProvidersStatus>({
    gemini: false,
    groq: false,
    cerebras: false,
    deepseek: false,
    openrouter: false,
  });
  const [adminUsers, setAdminUsers] = useState<NexoraUserProfile[]>([]);
  const [adminAnalytics, setAdminAnalytics] = useState<PlatformAnalyticsSummary>(
    DEFAULT_PLATFORM_ANALYTICS
  );
  const [adminRecentErrors, setAdminRecentErrors] = useState<PlatformErrorLog[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminBusyUid, setAdminBusyUid] = useState<string | null>(null);
  const [savingMasterControls, setSavingMasterControls] = useState(false);

  // Live Supabase SDK Connection, Health, Auth & Postgres CRUD State
  const [integrationsTab, setIntegrationsTab] = useState<'firebase' | 'supabase' | 'both'>('firebase');
  const [supabaseClient, setSupabaseClient] = useState<any | null>(null);
  const [supabaseConnecting, setSupabaseConnecting] = useState(false);
  const [supabaseConnError, setSupabaseConnError] = useState<string | null>(null);
  const [supabaseHealth, setSupabaseHealth] = useState<SupabaseConnectionHealth>({
    status: 'idle',
    valid: false,
    message: 'Not checked',
  });
  const [supabaseUser, setSupabaseUser] = useState<SupabaseAuthUser | null>(null);
  const [supabaseAuthMode, setSupabaseAuthMode] = useState<'signin' | 'signup'>('signin');
  const [supabaseAuthEmail, setSupabaseAuthEmail] = useState('');
  const [supabaseAuthPassword, setSupabaseAuthPassword] = useState('');
  const [supabaseAuthBusy, setSupabaseAuthBusy] = useState(false);
  const [supabaseAuthError, setSupabaseAuthError] = useState<string | null>(null);
  const [supabaseTableName, setSupabaseTableName] = useState('items');
  const [supabaseRowTitle, setSupabaseRowTitle] = useState('');
  const [supabaseRows, setSupabaseRows] = useState<Record<string, unknown>[]>([]);
  const [supabaseCrudBusy, setSupabaseCrudBusy] = useState(false);
  const [supabaseCrudError, setSupabaseCrudError] = useState<string | null>(null);

  const [cloudProjects, setCloudProjects] = useState<CloudProject[]>([]);
  const [cloudProjectsLoading, setCloudProjectsLoading] = useState(false);
  const [cloudProjectsError, setCloudProjectsError] = useState<string | null>(null);
  const [projectSearch, setProjectSearch] = useState('');
  const [activeCloudProjectId, setActiveCloudProjectId] = useState<string | null>(null);
  const [activeCloudProjectName, setActiveCloudProjectName] = useState<string>('');

  // Save Project to Cloud Modal
  const [saveCloudModalOpen, setSaveCloudModalOpen] = useState(false);
  const [cloudSaveName, setCloudSaveName] = useState('');
  const [cloudSaving, setCloudSaving] = useState(false);

  // Dashboard local snapshots
  const [snapshots, setSnapshots] = useState<SavedSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [snapshotName, setSnapshotName] = useState('');

  // AI Assistant conversation
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Connected to live AI builder. Enter a prompt or send instructions here to generate and refine your multi-file app.',
      timestamp: 'Now',
    },
  ]);

  // GitHub view state
  const [githubUser, setGithubUser] = useState<GitHubUserProfile | null>(null);
  const [githubVerifying, setGithubVerifying] = useState(false);
  const [githubConnError, setGithubConnError] = useState<string | null>(null);
  const [githubRepos, setGithubRepos] = useState<GitHubRepoSummary[]>([]);
  const [githubNewRepoName, setGithubNewRepoName] = useState('nexora-app');
  const [githubNewRepoDesc, setGithubNewRepoDesc] = useState('');
  const [githubNewRepoPrivate, setGithubNewRepoPrivate] = useState(false);
  const [githubCreatingRepo, setGithubCreatingRepo] = useState(false);
  const [githubBranch, setGithubBranch] = useState('main');
  const [githubCommitMsg, setGithubCommitMsg] = useState('Update app from NEXORA AI Software Builder');
  const [githubIncludeConfigs, setGithubIncludeConfigs] = useState(true);
  const [githubPushing, setGithubPushing] = useState(false);
  const [githubPushProgress, setGithubPushProgress] = useState<string | null>(null);
  const [githubPushedFiles, setGithubPushedFiles] = useState<GitHubFilePushResult[]>([]);
  const [githubResult, setGithubResult] = useState<{ url?: string; message: string } | null>(null);
  const [githubCommits, setGithubCommits] = useState<GitHubCommitRecord[]>([]);
  const [githubCommitsLoading, setGithubCommitsLoading] = useState(false);

  // Build & Export Engine state (Website ZIP + Full Source/.env + Local Drive Save + App Icon Studio + Live Hosting Deploy + GitHub Actions Android APK & Windows EXE)
  const [zipExporting, setZipExporting] = useState(false);
  const [offlineZipExporting, setOfflineZipExporting] = useState(false);
  const [capacitorBundleExporting, setCapacitorBundleExporting] = useState(false);
  const [androidApkExporting, setAndroidApkExporting] = useState(false);
  const [sourceEnvExporting, setSourceEnvExporting] = useState(false);
  const [localDriveSaving, setLocalDriveSaving] = useState(false);
  const [lastLocalDriveSave, setLastLocalDriveSave] = useState<LocalDriveSaveResult | null>(null);
  const [lastZipResult, setLastZipResult] = useState<ZipExportResult | null>(null);
  const [zipError, setZipError] = useState<string | null>(null);
  const [iconStudioOpen, setIconStudioOpen] = useState(false);

  // Confirmation dialogs for destructive delete actions
  const [deleteProjectConfirmTarget, setDeleteProjectConfirmTarget] =
    useState<CloudProject | null>(null);
  const [deletingCloudProject, setDeletingCloudProject] = useState(false);
  const [deleteSnapshotConfirmTarget, setDeleteSnapshotConfirmTarget] =
    useState<SavedSnapshot | null>(null);
  const [deleteFileConfirmTarget, setDeleteFileConfirmTarget] = useState<string | null>(null);
  const [clearAllCodeConfirmOpen, setClearAllCodeConfirmOpen] = useState(false);

  // Single-file multi-language auto-splitter & .zip upload state
  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  const zipFileInputRef = useRef<HTMLInputElement | null>(null);
  const [zipImporting, setZipImporting] = useState(false);
  const [lastAutoSplitResult, setLastAutoSplitResult] =
    useState<MultiLanguageSplitResult | null>(null);
  const [isDragOverEditor, setIsDragOverEditor] = useState(false);
  const [importSplitModalOpen, setImportSplitModalOpen] = useState(false);
  const [importPasteFilename, setImportPasteFilename] = useState('combined-bundle.txt');
  const [importPasteText, setImportPasteText] = useState('');
  const [importReplaceWorkspace, setImportReplaceWorkspace] = useState(false);

  const [deployTargetProvider, setDeployTargetProvider] = useState<'netlify' | 'vercel'>(() =>
    keys.deployProvider === 'vercel' || (!keys.netlifyToken.trim() && keys.vercelToken.trim())
      ? 'vercel'
      : 'netlify'
  );
  const [deploySiteName, setDeploySiteName] = useState('');
  const [netlifyExistingSiteId, setNetlifyExistingSiteId] = useState<string | null>(null);
  const [deployingLive, setDeployingLive] = useState(false);
  const [deployError, setDeployError] = useState<string | null>(null);
  const [liveDeployResult, setLiveDeployResult] = useState<{
    provider: 'netlify' | 'vercel';
    liveUrl: string;
    adminUrl: string;
    siteId: string;
    siteName: string;
    deployId: string;
    state: string;
    zipBytes: number;
    fileCount: number;
    deployedAt: string;
  } | null>(null);
  const [liveQrDataUrl, setLiveQrDataUrl] = useState<string>('');
  const [copiedLiveUrl, setCopiedLiveUrl] = useState(false);

  const [ciBuildTarget, setCiBuildTarget] = useState<'apk' | 'exe' | null>(null);
  const [ciBuildPhase, setCiBuildPhase] = useState<
    'idle' | 'pushing' | 'polling' | 'completed' | 'failed'
  >('idle');
  const [ciCommitSha, setCiCommitSha] = useState<string | null>(null);
  const [ciCommitUrl, setCiCommitUrl] = useState<string | null>(null);
  const [ciPushTriggeredAtMs, setCiPushTriggeredAtMs] = useState<number | null>(null);
  const [ciRun, setCiRun] = useState<GitHubWorkflowRun | null>(null);
  const [ciJobs, setCiJobs] = useState<GitHubWorkflowJob[]>([]);
  const [ciArtifacts, setCiArtifacts] = useState<GitHubWorkflowArtifact[]>([]);
  const [ciRecentRuns, setCiRecentRuns] = useState<GitHubWorkflowRun[]>([]);
  const [ciRecentRunsLoading, setCiRecentRunsLoading] = useState(false);
  const [ciBuildLogs, setCiBuildLogs] = useState<string[]>([]);
  const [ciError, setCiError] = useState<string | null>(null);
  const [ciPollCountdown, setCiPollCountdown] = useState(10);
  const [ciDownloadingArtifactId, setCiDownloadingArtifactId] = useState<number | null>(null);
  const [ciArtifactNotice, setCiArtifactNotice] = useState<string | null>(null);

  // Live Browser Console / Error Logger / In-Browser Python Runner state
  const [consoleEntries, setConsoleEntries] = useState<ConsoleLogEntry[]>([]);
  const [consoleTab, setConsoleTab] = useState<'console' | 'errors' | 'python'>('console');
  const [consoleLevelFilter, setConsoleLevelFilter] = useState<'all' | 'error' | 'warn' | 'log'>('all');
  const [consoleExpanded, setConsoleExpanded] = useState(true);
  const [preserveConsoleLogs, setPreserveConsoleLogs] = useState(false);

  // Pyodide In-Browser Python Execution & Connection Mode state
  const [pythonRunning, setPythonRunning] = useState(false);
  const [pyodideStatus, setPyodideStatus] = useState<PyodideLoadStatus>(
    () => getPyodideRuntimeStatus().status
  );
  const [pyodideStatusText, setPyodideStatusText] = useState<string>(
    () => getPyodideRuntimeStatus().detail
  );
  const [pythonConsoleLines, setPythonConsoleLines] = useState<PythonExecutionOutputLine[]>([]);
  const [pythonVariables, setPythonVariables] = useState<PythonVariableSummary[]>([]);
  const [pythonTraceback, setPythonTraceback] = useState<string | null>(null);
  const [pythonErrorLine, setPythonErrorLine] = useState<number | null>(null);
  const [pythonLastDurationMs, setPythonLastDurationMs] = useState<number | null>(null);
  const [pythonLastFile, setPythonLastFile] = useState<string>('main.py');
  const [pythonHealthTesting, setPythonHealthTesting] = useState(false);
  const [pythonHealthNote, setPythonHealthNote] = useState<string | null>(null);
  const [pythonZipExporting, setPythonZipExporting] = useState(false);

  // Live API Health Checks state
  const [aiHealth, setAiHealth] = useState<Record<AiProvider, AiKeyHealthState>>({
    gemini: { status: 'idle', valid: false, message: 'Not checked' },
    groq: { status: 'idle', valid: false, message: 'Not checked' },
    cerebras: { status: 'idle', valid: false, message: 'Not checked' },
    deepseek: { status: 'idle', valid: false, message: 'Not checked' },
    openrouter: { status: 'idle', valid: false, message: 'Not checked' },
    puter: { status: 'valid', valid: true, message: 'Zero-Key Puter.js Ready' },
    pollinations: { status: 'valid', valid: true, message: 'Zero-Key Pollinations Ready' },
  });
  const [lastRoutingNotice, setLastRoutingNotice] = useState<string | null>(null);
  const [githubRateHealth, setGithubRateHealth] = useState<GitHubRateLimitHealth | null>(null);
  const [githubRateChecking, setGithubRateChecking] = useState(false);
  const [healthCheckingAll, setHealthCheckingAll] = useState(false);

  // Global Notifications & Ctrl+K Command Palette
  const [toasts, setToasts] = useState<AppToast[]>([]);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [commandSelectedIdx, setCommandSelectedIdx] = useState(0);
  const commandInputRef = useRef<HTMLInputElement | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (
      tone: AppToast['tone'],
      title: string,
      message?: string,
      action?: { label: string; onAction: () => void }
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [
        {
          id,
          tone,
          title,
          message,
          actionLabel: action?.label,
          onAction: action?.onAction,
        },
        ...prev.slice(0, 2),
      ]);

      if (tone === 'error') {
        setErrorNotice(message ? `${title}: ${message}` : title);
        setStatusNotice(null);
      } else if (tone === 'success' || tone === 'info') {
        setStatusNotice(message || title);
        setErrorNotice(null);
      }

      const timeoutMs = tone === 'error' ? 7500 : 4500;
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, timeoutMs);
    },
    []
  );

  const currentFileContent = files[activeFile] ?? '';
  const firebaseConfigured = isFirebaseConfigReady(keys.firebaseConfig);
  const supabaseConfigured = isSupabaseConfigReady(keys.supabaseConfig);

  // Capture live JavaScript runtime errors, console logs, and 3D-8D video studio events from preview iframe
  useEffect(() => {
    const onIframeMessage = (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || typeof payload !== 'object') return;

      if (payload.source === 'nexora-spatial-studio') {
        if (spatialStartWatchdogRef.current !== null) {
          window.clearTimeout(spatialStartWatchdogRef.current);
          spatialStartWatchdogRef.current = null;
        }

        if (payload.type === 'ready') {
          if (pendingSpatialRecordRef.current) {
            pendingSpatialRecordRef.current = false;
            window.setTimeout(() => {
              try {
                previewIframeRef.current?.contentWindow?.postMessage(
                  {
                    source: 'nexora-host',
                    type: 'spatial-command',
                    action: 'start-recording',
                    mode: spatialMode,
                    resolution: spatialResolution,
                    audioEnabled: spatialAudioDefault,
                  },
                  '*'
                );
              } catch {
                setSpatialCaptureError(
                  'Unable to communicate with sandboxed preview iframe for recording. Download the HTML file and open it directly in a browser tab.'
                );
              }
            }, 120);
          }
          return;
        }

        if (payload.type === 'state') {
          if (typeof payload.isRecording === 'boolean') {
            setSpatialRecordingActive(payload.isRecording);
            if (!payload.isRecording) {
              setSpatialRecordingDuration('00:00');
            }
          }
          return;
        }

        if (payload.type === 'tick') {
          setSpatialRecordingActive(true);
          if (typeof payload.durationText === 'string') {
            setSpatialRecordingDuration(payload.durationText);
          }
          return;
        }

        if (payload.type === 'status') {
          if (payload.isError) {
            setSpatialCaptureError(String(payload.message || 'Video capture notice.'));
          } else if (payload.message) {
            setSpatialCaptureStatus(String(payload.message));
            setSpatialCaptureError(null);
          }
          return;
        }

        if (payload.type === 'error') {
          setSpatialRecordingActive(false);
          setSpatialCaptureError(
            String(
              payload.message ||
                'MediaRecorder or sandboxed preview blocked recording. Download HTML to record directly in your browser.'
            )
          );
          return;
        }

        if (payload.type === 'download-ready') {
          setSpatialRecordingActive(false);
          setSpatialRecordingDuration('00:00');
          setSpatialCaptureError(null);
          if (payload.message || payload.filename) {
            const sizeMb =
              typeof payload.size === 'number'
                ? ` (${(payload.size / (1024 * 1024)).toFixed(2)} MB)`
                : '';
            setSpatialCaptureStatus(
              String(payload.message || `Video ready: ${payload.filename}${sizeMb}`)
            );
          }
          return;
        }

        if (payload.type === 'video-ready' && payload.buffer instanceof ArrayBuffer) {
          setSpatialRecordingActive(false);
          setSpatialRecordingDuration('00:00');
          const mimeType = String(payload.mimeType || 'video/webm');
          const filename = String(payload.filename || 'nexora-spatial-video.webm');
          const blob = new Blob([payload.buffer], { type: mimeType });
          if (blob.size === 0) {
            setSpatialCaptureError(
              'Recorded video buffer was empty (sandboxed preview may have blocked stream capture).'
            );
            return;
          }
          const url = URL.createObjectURL(blob);
          setLastSpatialVideo((prev) => {
            if (prev?.url) {
              try {
                URL.revokeObjectURL(prev.url);
              } catch {
                // ignore
              }
            }
            return { filename, mimeType, blob, url, size: blob.size };
          });
          triggerBlobDownload(filename, blob);
          setSpatialCaptureError(null);
          setSpatialCaptureStatus(
            `Downloaded ${filename} (${(blob.size / (1024 * 1024)).toFixed(2)} MB).`
          );
          return;
        }
      }

      if (payload.source !== 'nexora-preview-console') return;
      if (payload.nonce !== previewBridgeNonceRef.current) return;

      const level: ConsoleLogEntry['level'] =
        payload.level === 'error' ||
        payload.level === 'warn' ||
        payload.level === 'info'
          ? payload.level
          : 'log';

      const entry: ConsoleLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        level,
        message: String(payload.message || ''),
        stack: String(payload.stack || ''),
        line: typeof payload.line === 'number' ? payload.line : null,
        column: typeof payload.column === 'number' ? payload.column : null,
        timestamp: typeof payload.timestamp === 'number' ? payload.timestamp : Date.now(),
      };

      setConsoleEntries((prev) => [...prev.slice(-199), entry]);
    };

    window.addEventListener('message', onIframeMessage);
    return () => {
      window.removeEventListener('message', onIframeMessage);
      if (spatialStartWatchdogRef.current !== null) {
        window.clearTimeout(spatialStartWatchdogRef.current);
      }
    };
  }, [spatialMode, spatialResolution, spatialAudioDefault]);

  // Connect to user's live Firebase project whenever Firebase Web Config changes
  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let cancelled = false;

    if (!firebaseConfigured) {
      setFirebaseBundle(null);
      setFirebaseUser(null);
      setProfileSyncError(null);
      setAuthResolved(true);
      setServerVerifiedAdmin(false);
      setCloudProjects([]);
      setActiveCloudProjectId(null);
      setActiveCloudProjectName('');
      setFirebaseConnError(null);
      disconnectFirebaseProject();
      return;
    }

    setAuthResolved(false);
    setFirebaseConnecting(true);
    setFirebaseConnError(null);

    connectFirebaseProject(keys.firebaseConfig)
      .then((bundle) => {
        if (cancelled) return;
        setFirebaseBundle(bundle);
        setFirebaseConnecting(false);
        unsubscribe = subscribeToAuthChanges(bundle, (user) => {
          if (!cancelled) {
            setServerRoleResolved(false);
            setFirebaseUser(user);
            setAuthResolved(true);
            if (user) {
              setGuestDemoMode(false);
              try {
                sessionStorage.removeItem('nexora_guest_session');
              } catch {
                // ignore storage errors
              }
            } else {
              setProfileSyncError(null);
              setServerVerifiedAdmin(false);
              setActiveCloudProjectId(null);
              setActiveCloudProjectName('');
            }
          }
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setFirebaseBundle(null);
        setFirebaseConnecting(false);
        setAuthResolved(true);
        const msg = err instanceof Error ? err.message : 'Failed to connect to Firebase project.';
        setFirebaseConnError(msg);
      });

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [
    firebaseConfigured,
    keys.firebaseConfig.apiKey,
    keys.firebaseConfig.authDomain,
    keys.firebaseConfig.projectId,
    keys.firebaseConfig.storageBucket,
    keys.firebaseConfig.messagingSenderId,
    keys.firebaseConfig.appId,
    keys.firebaseConfig.firestoreDatabaseId,
  ]);

  // Connect to user's live Supabase project whenever Supabase Project Config changes
  useEffect(() => {
    let cancelled = false;

    if (!supabaseConfigured) {
      setSupabaseClient(null);
      setSupabaseUser(null);
      setSupabaseRows([]);
      setSupabaseConnError(null);
      setSupabaseAuthError(null);
      setSupabaseCrudError(null);
      disconnectSupabaseProject();
      return;
    }

    setSupabaseConnecting(true);
    setSupabaseConnError(null);

    connectSupabaseProject(keys.supabaseConfig)
      .then(async (client) => {
        if (cancelled) return;
        setSupabaseClient(client);
        setSupabaseConnecting(false);
        const user = await getSupabaseCurrentUser(client).catch(() => null);
        if (!cancelled) {
          setSupabaseUser(user);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setSupabaseClient(null);
        setSupabaseConnecting(false);
        setSupabaseConnError(
          err instanceof Error ? err.message : 'Failed to connect to Supabase project.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, [supabaseConfigured, keys.supabaseConfig.url, keys.supabaseConfig.anonKey]);

  const loadCloudProjects = useCallback(async () => {
    if (!firebaseBundle || !firebaseUser) {
      setCloudProjects([]);
      return;
    }
    setCloudProjectsLoading(true);
    setCloudProjectsError(null);
    try {
      const list = await fetchUserCloudProjects(firebaseBundle, firebaseUser.uid);
      setCloudProjects(list);
    } catch (err: unknown) {
      setCloudProjectsError(
        err instanceof Error ? err.message : 'Unable to load projects from Firestore.'
      );
    } finally {
      setCloudProjectsLoading(false);
    }
  }, [firebaseBundle, firebaseUser]);

  // Strict server-verified RBAC: only grant Admin when backend verifies ID token against NEXORA_ADMIN_EMAILS
  const isAdminUser = useMemo(
    () => Boolean(firebaseUser?.email && serverVerifiedAdmin),
    [firebaseUser?.email, serverVerifiedAdmin]
  );

  const isAuthenticatedToWorkspace = useMemo(
    () => Boolean(firebaseUser) || guestDemoMode,
    [firebaseUser, guestDemoMode]
  );

  useEffect(() => {
    guestDemoModeRef.current = guestDemoMode;
  }, [guestDemoMode]);

  // Cleanly handle 401/expired backend API tokens without disrupting Guest/Local APK sessions
  useEffect(() => {
    return subscribeApiUnauthorized((reason) => {
      let persistedGuest = false;
      try {
        persistedGuest =
          localStorage.getItem('nexora_guest_session') === '1' ||
          sessionStorage.getItem('nexora_guest_session') === '1';
      } catch {
        persistedGuest = false;
      }
      if (guestDemoModeRef.current || persistedGuest) {
        return;
      }
      setAuthError(reason || 'Session expired. कृपया दोबारा लॉगिन करें।');
      notify('warning', 'Session Expired', reason || 'Please sign in again.');
    });
  }, [notify]);

  const syncKeysToCloudVault = useCallback(
    async (targetKeys: ApiKeysConfig) => {
      if (!firebaseBundle || !firebaseUser || !isWebCryptoAvailable()) {
        return;
      }
      const payload = isAdminUser
        ? targetKeys
        : stripSecretsFromKeysConfig(targetKeys, false, true);
      const totalKeys = countAllSavedApiKeys(payload, isAdminUser);
      if (totalKeys === 0) {
        return;
      }
      setCloudVaultStatus('syncing');
      try {
        const envelope = await encryptVaultForFirebaseUser(
          JSON.stringify(payload),
          firebaseUser.uid,
          totalKeys
        );
        await saveUserApiVaultToFirestore(firebaseBundle, firebaseUser.uid, envelope);
        setCloudVaultStatus('synced');
      } catch (err) {
        console.warn('Cloud API vault sync skipped:', err);
        setCloudVaultStatus('error');
      }
    },
    [firebaseBundle, firebaseUser, isAdminUser]
  );

  // Restore lossless IndexedDB key mirror (survives localStorage resets, PWA/WebView restarts & origin storage eviction)
  useEffect(() => {
    if (!authResolved || !serverRoleResolved || vaultLocked || hydratedIdbMirrorRef.current) {
      return;
    }
    hydratedIdbMirrorRef.current = true;
    let cancelled = false;

    (async () => {
      const rawMirror = await loadPersistentKeysMirrorFromIdb();
      if (cancelled || !rawMirror) return;
      try {
        const parsedMirror = parseKeysPayload(JSON.parse(rawMirror));
        const safeMirror = isAdminUser
          ? parsedMirror
          : stripSecretsFromKeysConfig(parsedMirror, false, true);
        if (!hasAnySecretTokens(safeMirror) && safeMirror.customApiKeys.length === 0) {
          return;
        }
        setKeys((prev) => {
          const merged = mergeApiKeysNonDestructive(prev, safeMirror, {
            preferIncomingSecrets: false,
          });
          writeUserCloudAiProvidersToStorage(merged);
          return merged;
        });
        setDraftKeys((prev) =>
          mergeApiKeysNonDestructive(prev, safeMirror, {
            preferIncomingSecrets: false,
          })
        );
      } catch {
        // ignore corrupt mirror payload
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authResolved, serverRoleResolved, isAdminUser, vaultLocked]);

  // Restore & merge encrypted per-user Firebase Key Vault (persists across new URLs, app updates & devices)
  useEffect(() => {
    if (
      !firebaseBundle ||
      !firebaseUser ||
      !authResolved ||
      !serverRoleResolved ||
      vaultLocked ||
      encryptedVault ||
      !isWebCryptoAvailable()
    ) {
      return;
    }
    if (cloudVaultSyncedUidRef.current === firebaseUser.uid) {
      return;
    }
    cloudVaultSyncedUidRef.current = firebaseUser.uid;
    let cancelled = false;

    (async () => {
      try {
        const vaultDoc = await fetchUserApiVaultFromFirestore(firebaseBundle, firebaseUser.uid);
        if (cancelled) return;

        if (!vaultDoc) {
          const localCount = countAllSavedApiKeys(keys, isAdminUser);
          if (localCount > 0) {
            await syncKeysToCloudVault(keys);
          }
          return;
        }

        const plaintext = await decryptVaultForFirebaseUser(vaultDoc, firebaseUser.uid);
        if (cancelled) return;

        const parsedCloud = parseKeysPayload(JSON.parse(plaintext));
        const safeCloud = isAdminUser
          ? parsedCloud
          : stripSecretsFromKeysConfig(parsedCloud, false, true);

        let mergedForUpload: ApiKeysConfig | null = null;
        setKeys((prev) => {
          const merged = mergeApiKeysNonDestructive(prev, safeCloud, {
            preferIncomingSecrets: false,
          });
          mergedForUpload = merged;
          writeUserCloudAiProvidersToStorage(merged);
          void savePersistentKeysMirrorToIdb(JSON.stringify(merged));
          return merged;
        });
        setDraftKeys((prev) =>
          mergeApiKeysNonDestructive(prev, safeCloud, {
            preferIncomingSecrets: false,
          })
        );
        setCloudVaultStatus('synced');

        if (mergedForUpload) {
          const finalSnapshot = mergedForUpload as ApiKeysConfig;
          const cloudCount = countAllSavedApiKeys(safeCloud, isAdminUser);
          const mergedCount = countAllSavedApiKeys(finalSnapshot, isAdminUser);
          if (mergedCount > cloudCount) {
            await syncKeysToCloudVault(finalSnapshot);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.warn('Cloud API vault restore warning:', err);
          setCloudVaultStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    firebaseBundle,
    firebaseUser,
    authResolved,
    serverRoleResolved,
    isAdminUser,
    vaultLocked,
    encryptedVault,
    keys,
    syncKeysToCloudVault,
  ]);

  // Enforce RBAC route, vault & key-isolation guard:
  // non-admins cannot access Admin Panel, unlock key vault, or hold admin/shared secrets in memory;
  // verified admins cleanly hydrate BrowserKeystoreVault (v2) or migrate legacy localStorage keys.
  useEffect(() => {
    if (!isAdminUser) {
      if (activeNav === 'Admin Panel') {
        setActiveNav('Dashboard');
      }
      if (isAuthenticatedToWorkspace) {
        setUnlockModalOpen(false);
      }
      if (authResolved && serverRoleResolved) {
        if (firebaseUser) {
          pendingLegacyAdminKeysRef.current = null;
        }
        sessionPinRef.current = '';
        setBrowserKeystoreActive(false);
        setUnencryptedSecretsWarning(false);
        setSessionOnlySecretsWarning(false);
        setKeys((prev) =>
          hasAdminDeploymentTokens(prev) || prev.adminEmails
            ? stripSecretsFromKeysConfig(prev, false, true)
            : prev
        );
        setDraftKeys((prev) =>
          hasAdminDeploymentTokens(prev) || prev.adminEmails
            ? stripSecretsFromKeysConfig(prev, false, true)
            : prev
        );
      }
      return;
    }

    if (!authResolved || !serverRoleResolved || encryptedVault || vaultLocked) {
      return;
    }

    if (hydratedLocalVaultRef.current) {
      return;
    }
    hydratedLocalVaultRef.current = true;

    let cancelled = false;

    (async () => {
      const applyHydratedAdminKeys = (hydrated: ApiKeysConfig) => {
        if (cancelled) return;
        setKeys((prev) => {
          const merged = mergeApiKeysNonDestructive(prev, hydrated, {
            preferIncomingSecrets: false,
          });
          writeUserCloudAiProvidersToStorage(merged);
          void savePersistentKeysMirrorToIdb(JSON.stringify(merged));
          return merged;
        });
        setDraftKeys((prev) =>
          mergeApiKeysNonDestructive(prev, hydrated, {
            preferIncomingSecrets: false,
          })
        );
        if (
          hydrated.deployProvider === 'vercel' ||
          (!hydrated.netlifyToken.trim() && hydrated.vercelToken.trim())
        ) {
          setDeployTargetProvider('vercel');
        }
      };

      const pendingLegacy = pendingLegacyAdminKeysRef.current;
      if (pendingLegacy) {
        pendingLegacyAdminKeysRef.current = null;
        applyHydratedAdminKeys(pendingLegacy);
        const upgraded = await encryptStringWithBrowserKeystore(JSON.stringify(pendingLegacy));
        if (cancelled) return;
        if (upgraded) {
          writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(upgraded));
          setBrowserKeystoreActive(true);
          setUnencryptedSecretsWarning(false);
          setSessionOnlySecretsWarning(false);
        } else {
          setUnencryptedSecretsWarning(true);
        }
        return;
      }

      try {
        const raw = localStorage.getItem(KEYS_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);

        if (isEncryptedKeyVault(parsed)) {
          if (!cancelled) {
            setEncryptedVault(parsed);
            setVaultLocked(true);
          }
          return;
        }

        if (isBrowserKeystoreVault(parsed)) {
          const plaintext = await decryptStringWithBrowserKeystore(parsed);
          if (cancelled) return;
          const hydrated = parseKeysPayload(JSON.parse(plaintext));
          applyHydratedAdminKeys(hydrated);
          setBrowserKeystoreActive(true);
          setUnencryptedSecretsWarning(false);
          setSessionOnlySecretsWarning(false);
          return;
        }

        const hydrated = parseKeysPayload(parsed);
        if (hasAnySecretTokens(hydrated) || hydrated.customApiKeys.length > 0) {
          applyHydratedAdminKeys(hydrated);
          const upgraded = await encryptStringWithBrowserKeystore(JSON.stringify(hydrated));
          if (cancelled) return;
          if (upgraded) {
            writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(upgraded));
            setBrowserKeystoreActive(true);
            setUnencryptedSecretsWarning(false);
            setSessionOnlySecretsWarning(false);
          } else {
            setUnencryptedSecretsWarning(true);
          }
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Unable to restore saved browser keystore vault.';
          setBrowserKeystoreActive(false);
          notify('warning', 'Saved Key Vault Needs Re-Save', msg);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    activeNav,
    authResolved,
    firebaseUser,
    isAdminUser,
    isAuthenticatedToWorkspace,
    serverRoleResolved,
    encryptedVault,
    vaultLocked,
    keys,
    notify,
  ]);

  const getAdminAuthPayload = useCallback(async (): Promise<{
    idToken: string;
    firebaseApiKey: string;
  } | null> => {
    if (!isAdminUser || !firebaseBundle || !firebaseUser) return null;
    const idToken = await getFirebaseIdToken(firebaseBundle);
    if (!idToken) return null;
    return {
      idToken,
      firebaseApiKey: keys.firebaseConfig.apiKey.trim(),
    };
  }, [isAdminUser, firebaseBundle, firebaseUser, keys.firebaseConfig.apiKey]);

  // Live Cloud AI Health Checks (Gemini / Groq / Cerebras / DeepSeek / OpenRouter / Puter.js / Pollinations)
  const checkSingleAiProviderHealth = useCallback(
    async (
      provider: 'gemini' | 'groq' | 'cerebras' | 'deepseek' | 'openrouter' | 'pollinations',
      apiKey: string,
      model?: string,
      hasServerEnv = false,
      enabled = true
    ): Promise<AiKeyHealthState> => {
      if (!enabled) {
        return {
          status: 'unconfigured',
          valid: false,
          message: 'Disabled in Settings',
          checkedAt: Date.now(),
        };
      }

      const trimmed = apiKey.trim();
      if (provider !== 'pollinations' && !trimmed && !hasServerEnv) {
        return {
          status: 'unconfigured',
          valid: false,
          message: 'Optional free-tier key not set',
          checkedAt: Date.now(),
        };
      }

      try {
        const idToken =
          firebaseBundle && firebaseUser
            ? await getFirebaseIdToken(firebaseBundle).catch(() => null)
            : null;
        const fbApiKey = keys.firebaseConfig.apiKey.trim();
        const controller = new AbortController();
        const timerId = window.setTimeout(() => controller.abort(), 8000);
        const res = await fetch(resolveBackendUrl('/api/health/ai'), {
          method: 'POST',
          credentials: 'same-origin',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
            ...(fbApiKey ? { 'X-Firebase-Api-Key': fbApiKey } : {}),
          },
          body: JSON.stringify({
            provider,
            ...(trimmed ? { apiKey: trimmed } : {}),
            ...(idToken ? { firebaseIdToken: idToken } : {}),
            ...(fbApiKey ? { firebaseApiKey: fbApiKey } : {}),
            ...(keys.firebaseConfig.projectId.trim()
              ? { firebaseProjectId: keys.firebaseConfig.projectId.trim() }
              : {}),
            ...(keys.firebaseConfig.firestoreDatabaseId?.trim()
              ? { firestoreDatabaseId: keys.firebaseConfig.firestoreDatabaseId.trim() }
              : {}),
            model,
          }),
        }).finally(() => window.clearTimeout(timerId));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(String(data?.error || `Health check returned HTTP ${res.status}`));
        }
        return {
          status: data.valid ? 'valid' : 'error',
          valid: Boolean(data.valid),
          latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : undefined,
          message: String(data.message || (data.valid ? 'Verified' : 'Invalid key')),
          checkedAt: Date.now(),
        };
      } catch (err: unknown) {
        if (provider === 'pollinations') {
          const started = Date.now();
          try {
            const directRes = await fetch('https://text.pollinations.ai/models', { method: 'GET' });
            if (directRes.ok) {
              return {
                status: 'valid',
                valid: true,
                latencyMs: Date.now() - started,
                message: 'Pollinations zero-key AI online',
                checkedAt: Date.now(),
              };
            }
          } catch {
            // fall through to error state below
          }
        }
        return {
          status: 'error',
          valid: false,
          message: err instanceof Error ? err.message : 'Health check endpoint unreachable',
          checkedAt: Date.now(),
        };
      }
    },
    [
      firebaseBundle,
      firebaseUser,
      keys.firebaseConfig.apiKey,
      keys.firebaseConfig.projectId,
      keys.firebaseConfig.firestoreDatabaseId,
    ]
  );

  const runLiveHealthChecks = useCallback(
    async (showToast = false) => {
      setHealthCheckingAll(true);
      setGithubRateChecking(true);

      setAiHealth((prev) => ({
        gemini: !keys.geminiEnabled
          ? { status: 'unconfigured', valid: false, message: 'Disabled in Settings', checkedAt: Date.now() }
          : keys.geminiKey.trim() || serverEnvProviders.gemini
            ? { ...prev.gemini, status: 'checking', message: 'Verifying...' }
            : { status: 'unconfigured', valid: false, message: 'Optional free-tier key not set', checkedAt: Date.now() },
        groq: !keys.groqEnabled
          ? { status: 'unconfigured', valid: false, message: 'Disabled in Settings', checkedAt: Date.now() }
          : keys.groqKey.trim() || serverEnvProviders.groq
            ? { ...prev.groq, status: 'checking', message: 'Verifying...' }
            : { status: 'unconfigured', valid: false, message: 'Optional free-tier key not set', checkedAt: Date.now() },
        cerebras: !keys.cerebrasEnabled
          ? { status: 'unconfigured', valid: false, message: 'Disabled in Settings', checkedAt: Date.now() }
          : keys.cerebrasKey.trim() || serverEnvProviders.cerebras
            ? { ...prev.cerebras, status: 'checking', message: 'Verifying...' }
            : { status: 'unconfigured', valid: false, message: 'Optional free-tier key not set', checkedAt: Date.now() },
        deepseek: !keys.deepseekEnabled
          ? { status: 'unconfigured', valid: false, message: 'Disabled in Settings', checkedAt: Date.now() }
          : keys.deepseekKey.trim() || serverEnvProviders.deepseek
            ? { ...prev.deepseek, status: 'checking', message: 'Verifying...' }
            : { status: 'unconfigured', valid: false, message: 'Optional API key not set', checkedAt: Date.now() },
        openrouter: !keys.openrouterEnabled
          ? { status: 'unconfigured', valid: false, message: 'Disabled in Settings', checkedAt: Date.now() }
          : keys.openrouterKey.trim() || serverEnvProviders.openrouter
            ? { ...prev.openrouter, status: 'checking', message: 'Verifying...' }
            : { status: 'unconfigured', valid: false, message: 'Optional free-tier key not set', checkedAt: Date.now() },
        puter: !keys.puterEnabled
          ? { status: 'unconfigured', valid: false, message: 'Disabled in Settings', checkedAt: Date.now() }
          : { ...prev.puter, status: 'checking', message: 'Checking Puter.js online SDK...' },
        pollinations: !keys.pollinationsEnabled
          ? { status: 'unconfigured', valid: false, message: 'Disabled in Settings', checkedAt: Date.now() }
          : { ...prev.pollinations, status: 'checking', message: 'Pinging Pollinations...' },
      }));

      setSupabaseHealth((prev) =>
        keys.supabaseConfig.url.trim() && keys.supabaseConfig.anonKey.trim()
          ? { ...prev, status: 'checking', message: 'Verifying...' }
          : { status: 'unconfigured', valid: false, message: 'No Supabase URL / Anon Key configured', checkedAt: Date.now() }
      );

      const [geminiRes, groqRes, cerebrasRes, deepseekRes, openrouterRes, puterCheck, pollinationsRes, ghRate, sbHealth] =
        await Promise.all([
          checkSingleAiProviderHealth(
            'gemini',
            keys.geminiKey,
            keys.geminiModel,
            serverEnvProviders.gemini,
            keys.geminiEnabled
          ),
          checkSingleAiProviderHealth(
            'groq',
            keys.groqKey,
            keys.groqModel,
            serverEnvProviders.groq,
            keys.groqEnabled
          ),
          checkSingleAiProviderHealth(
            'cerebras',
            keys.cerebrasKey,
            keys.cerebrasModel,
            serverEnvProviders.cerebras,
            keys.cerebrasEnabled
          ),
          checkSingleAiProviderHealth(
            'deepseek',
            keys.deepseekKey,
            keys.deepseekModel,
            serverEnvProviders.deepseek,
            keys.deepseekEnabled
          ),
          checkSingleAiProviderHealth(
            'openrouter',
            keys.openrouterKey,
            keys.openrouterModel,
            serverEnvProviders.openrouter,
            keys.openrouterEnabled
          ),
          keys.puterEnabled
            ? checkPuterOnlineHealth()
            : Promise.resolve({
                status: 'unconfigured' as const,
                valid: false,
                latencyMs: undefined,
                message: 'Disabled in Settings',
              }),
          checkSingleAiProviderHealth(
            'pollinations',
            '',
            DEFAULT_POLLINATIONS_MODEL,
            true,
            keys.pollinationsEnabled
          ),
          pingGitHubRateLimit(keys.githubToken),
          checkSupabaseHealth(keys.supabaseConfig),
        ]);

      const nextHealth: Record<AiProvider, AiKeyHealthState> = {
        gemini: geminiRes,
        groq: groqRes,
        cerebras: cerebrasRes,
        deepseek: deepseekRes,
        openrouter: openrouterRes,
        puter: {
          status: puterCheck.status,
          valid: puterCheck.valid,
          latencyMs: puterCheck.latencyMs,
          message: puterCheck.message,
          checkedAt: Date.now(),
        },
        pollinations: pollinationsRes,
      };
      setAiHealth(nextHealth);
      setGithubRateHealth(ghRate);
      setSupabaseHealth(sbHealth);
      setGithubRateChecking(false);
      setHealthCheckingAll(false);

      if (showToast) {
        const activeRes = nextHealth[keys.aiProvider];
        const label = AI_PROVIDER_SHORT_LABELS[keys.aiProvider];
        const aiSummary = activeRes.valid
          ? `${label} ready (${activeRes.latencyMs ?? 0}ms)`
          : `${label}: ${activeRes.message}`;
        const ghSummary = isAdminUser
          ? ghRate.ok
            ? ` · GitHub ${ghRate.remaining}/${ghRate.limit}`
            : ` · GitHub: ${ghRate.error || 'error'}`
          : '';
        const sbSummary = sbHealth.valid
          ? ` · Supabase valid (${sbHealth.latencyMs ?? 0}ms)`
          : sbHealth.status === 'error'
            ? ` · Supabase: ${sbHealth.message}`
            : '';
        notify('info', 'Cloud AI Health Check Complete', `${aiSummary}${ghSummary}${sbSummary}`);
      }
    },
    [
      isAdminUser,
      keys.geminiKey,
      keys.geminiModel,
      keys.geminiEnabled,
      keys.groqKey,
      keys.groqModel,
      keys.groqEnabled,
      keys.cerebrasKey,
      keys.cerebrasModel,
      keys.cerebrasEnabled,
      keys.deepseekKey,
      keys.deepseekModel,
      keys.deepseekEnabled,
      keys.openrouterKey,
      keys.openrouterModel,
      keys.openrouterEnabled,
      keys.puterEnabled,
      keys.pollinationsEnabled,
      keys.aiProvider,
      keys.githubToken,
      keys.supabaseConfig,
      serverEnvProviders.gemini,
      serverEnvProviders.groq,
      serverEnvProviders.cerebras,
      serverEnvProviders.deepseek,
      serverEnvProviders.openrouter,
      checkSingleAiProviderHealth,
      notify,
    ]
  );

  useEffect(() => {
    runLiveHealthChecks(false);
  }, [
    keys.geminiKey,
    keys.geminiModel,
    keys.geminiEnabled,
    keys.groqKey,
    keys.groqModel,
    keys.groqEnabled,
    keys.cerebrasKey,
    keys.cerebrasModel,
    keys.cerebrasEnabled,
    keys.deepseekKey,
    keys.deepseekModel,
    keys.deepseekEnabled,
    keys.openrouterKey,
    keys.openrouterModel,
    keys.openrouterEnabled,
    keys.puterEnabled,
    keys.pollinationsEnabled,
    keys.aiProvider,
    keys.fallbackProvider,
    keys.githubToken,
    keys.supabaseConfig.url,
    keys.supabaseConfig.anonKey,
    runLiveHealthChecks,
  ]);

  const loadServerMasterStatus = useCallback(async () => {
    try {
      const idToken =
        firebaseBundle && firebaseUser
          ? await getFirebaseIdToken(firebaseBundle)
          : null;
      const fbApiKey = keys.firebaseConfig.apiKey.trim() || undefined;
      const fbProjectId = keys.firebaseConfig.projectId.trim() || undefined;
      const fbDbId = keys.firebaseConfig.firestoreDatabaseId?.trim() || undefined;

      const [masterRes, aiStatusRes, usageRes] = await Promise.all([
        fetch(resolveBackendUrl('/api/admin/master-status'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            idToken: idToken || undefined,
            firebaseApiKey: fbApiKey,
            firebaseProjectId: fbProjectId,
            firestoreDatabaseId: fbDbId,
          }),
        }),
        fetch(resolveBackendUrl('/api/ai/status'), { cache: 'no-store', credentials: 'same-origin' }),
        fetch(resolveBackendUrl('/api/ai/usage'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            firebaseIdToken: idToken || undefined,
            firebaseApiKey: fbApiKey,
            firebaseProjectId: fbProjectId,
            firestoreDatabaseId: fbDbId,
          }),
        }),
      ]);

      if (aiStatusRes.ok) {
        const aiStatus = await aiStatusRes.json().catch(() => null);
        if (aiStatus?.providers) {
          setServerEnvProviders({
            gemini: Boolean(aiStatus.providers.gemini?.configured),
            groq: Boolean(aiStatus.providers.groq?.configured),
            cerebras: Boolean(aiStatus.providers.cerebras?.configured),
            deepseek: Boolean(aiStatus.providers.deepseek?.configured),
            openrouter: Boolean(aiStatus.providers.openrouter?.configured),
          });
        }
        if (aiStatus?.quotas) {
          setServerQuotaSettings({
            dailyFreeQuota: Number(aiStatus.quotas.dailyFreeQuota || 15),
            dailyProQuota: Number(aiStatus.quotas.dailyProQuota || 200),
            guestSessionQuota: Number(aiStatus.quotas.guestSessionQuota || 10),
          });
        }
      }

      if (usageRes.ok) {
        const usageData = await usageRes.json().catch(() => null);
        if (usageData?.usage) {
          setServerUsageSnapshot(usageData.usage as ServerUsageSnapshot);
          if (!firebaseUser && usageData.usage.period === 'session') {
            setGuestGenerationsUsed((prev) => {
              const next = Math.max(prev, Number(usageData.usage.used || 0));
              persistGuestSessionUsage(next);
              return next;
            });
          }
        }
      }

      if (masterRes.ok) {
        const data = await masterRes.json();
        const verifiedAdmin = Boolean(firebaseUser && data.isVerifiedAdmin);
        setServerVerifiedAdmin(verifiedAdmin);
        setServerFallbackStatus({
          hasSharedFallbackKey: Boolean(data.hasSharedFallbackKey),
          provider:
            data.provider === 'groq' ||
            data.provider === 'cerebras' ||
            data.provider === 'deepseek' ||
            data.provider === 'openrouter'
              ? data.provider
              : 'gemini',
          model: String(data.model || DEFAULT_GEMINI_MODEL),
          keyHint: verifiedAdmin ? String(data.keyHint || '') : '',
          updatedAtMs: Number(data.updatedAtMs || 0),
        });
        if (data.quotas) {
          setServerQuotaSettings({
            dailyFreeQuota: Number(data.quotas.dailyFreeQuota || 15),
            dailyProQuota: Number(data.quotas.dailyProQuota || 200),
            guestSessionQuota: Number(data.quotas.guestSessionQuota || 10),
          });
        }
        if (verifiedAdmin && Array.isArray(data.adminEmails) && data.adminEmails.length > 0) {
          const serverCsv = data.adminEmails.join(', ');
          setKeys((prev) => (prev.adminEmails === serverCsv ? prev : { ...prev, adminEmails: serverCsv }));
          setDraftKeys((prev) => (prev.adminEmails === serverCsv ? prev : { ...prev, adminEmails: serverCsv }));
        }
      }
    } catch {
      // ignore status ping failure
    } finally {
      setServerRoleResolved(true);
    }
  }, [
    firebaseBundle,
    firebaseUser,
    keys.firebaseConfig.apiKey,
    keys.firebaseConfig.projectId,
    keys.firebaseConfig.firestoreDatabaseId,
  ]);

  const loadAdminPanelData = useCallback(async () => {
    if (!firebaseBundle || !firebaseUser || !isAdminUser) return;
    setAdminLoading(true);
    setAdminError(null);
    try {
      const [usersList, analyticsRes, cfg] = await Promise.all([
        fetchAllUsersInFirestore(firebaseBundle),
        fetchPlatformAnalytics(firebaseBundle),
        fetchMasterAdminConfig(firebaseBundle),
      ]);
      setAdminUsers(usersList);
      setAdminAnalytics(analyticsRes.summary);
      setAdminRecentErrors(analyticsRes.recentErrors);
      setMasterConfig(cfg);
      await loadServerMasterStatus();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to load Admin Panel data. Deploy the RBAC Firestore Rules in Admin Panel.';
      setAdminError(msg);
    } finally {
      setAdminLoading(false);
    }
  }, [firebaseBundle, firebaseUser, isAdminUser, loadServerMasterStatus]);

  // Verify admin status & quota rules from backend ONLY after Firebase Auth state resolves
  useEffect(() => {
    if (!authResolved) {
      setServerRoleResolved(false);
      return;
    }
    setServerRoleResolved(false);
    void loadServerMasterStatus();
  }, [authResolved, loadServerMasterStatus]);

  // Sync user RBAC profile, master quota config, and Admin Panel data after server role verification
  useEffect(() => {
    let cancelled = false;

    if (!firebaseBundle || !firebaseUser) {
      setCurrentUserProfile(null);
      setProfileSyncError(null);
      setAdminUsers([]);
      setAdminError(null);
      return;
    }

    if (!serverRoleResolved) {
      return;
    }

    (async () => {
      try {
        await testFirestoreConnection(firebaseBundle);
        const [profileResult, cfg] = await Promise.all([
          syncUserProfileInFirestore(firebaseBundle, firebaseUser, isAdminUser),
          fetchMasterAdminConfig(firebaseBundle),
        ]);
        if (cancelled) return;
        setCurrentUserProfile(profileResult.profile);
        setProfileSyncError(
          profileResult.syncedToFirestore
            ? null
            : profileResult.syncError || 'Cloud Firestore profile sync is pending.'
        );
        setMasterConfig(cfg);

        if (isAdminUser) {
          await loadAdminPanelData();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to sync profile with Cloud Firestore.';
        if (!cancelled) {
          setProfileSyncError(msg);
        }
        console.warn('RBAC sync warning:', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [firebaseBundle, firebaseUser, isAdminUser, serverRoleResolved, loadAdminPanelData]);

  // Auto-load Firestore projects when user signs in
  useEffect(() => {
    if (firebaseBundle && firebaseUser) {
      loadCloudProjects();
    } else {
      setCloudProjects([]);
    }
  }, [firebaseBundle, firebaseUser, loadCloudProjects]);

  // Auto-bundle project files -> Live Preview iframe on code edits (160ms debounce)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreviewHtml(previewBundledHtml);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [previewBundledHtml]);

  // Persist workspace to localStorage with loud QuotaExceededError handling
  useEffect(() => {
    const res = writeLocalStorageSafe(
      WORKSPACE_STORAGE_KEY,
      JSON.stringify({
        projectName,
        prompt,
        platform,
        generatorPreset,
        capacitorPackageId,
        files,
        activeFile,
      })
    );
    if (res.ok) {
      setStorageQuotaWarning((prev) => (prev ? null : prev));
    } else {
      const msg =
        res.errorMessage ||
        'Auto-save to browser storage failed. Export a backup so edits are not lost.';
      setStorageQuotaWarning(msg);
      const now = Date.now();
      if (now - lastQuotaToastAtRef.current > 15000) {
        lastQuotaToastAtRef.current = now;
        notify(
          'error',
          res.quotaExceeded ? 'Browser Storage Full (Auto-Save Paused)' : 'Local Auto-Save Failed',
          msg,
          { label: 'Manage Snapshots', onAction: () => setActiveNav('Dashboard') }
        );
      }
    }
  }, [projectName, prompt, platform, generatorPreset, capacitorPackageId, files, activeFile, notify]);

  // Auto-clear transient status notice
  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  // Global Ctrl+K / Cmd+K quick command search + Escape modal close
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (!isAuthenticatedToWorkspace) return;
        e.preventDefault();
        setCommandPaletteOpen((prev) => {
          const next = !prev;
          if (next) {
            setCommandQuery('');
            setCommandSelectedIdx(0);
          }
          return next;
        });
        return;
      }

      if (e.key === 'Escape') {
        if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
          return;
        }
        setProfileMenuOpen(false);
        setSettingsOpen(false);
        setNewProjectModalOpen(false);
        setSaveCloudModalOpen(false);
        setIconStudioOpen(false);
        setUnlockModalOpen(false);
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [commandPaletteOpen, isAuthenticatedToWorkspace]);

  // Close profile dropdown on outside click
  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [profileMenuOpen]);

  useEffect(() => {
    setProfilePhotoError(false);
  }, [firebaseUser?.photoURL]);

  useEffect(() => {
    if (commandPaletteOpen) {
      window.setTimeout(() => commandInputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const orderedFileNames = useMemo(() => {
    const priority = [
      'index.html',
      'style.css',
      'script.js',
      'manifest.json',
      'capacitor.config.json',
    ];
    const keysList = Object.keys(files);
    return keysList.sort((a, b) => {
      const ia = priority.indexOf(a);
      const ib = priority.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [files]);

  const activeLanguageOverride = languageOverrides[activeFile] ?? null;

  const activeBackendRuntime = useMemo(
    () => getBackendRuntimeInfo(activeFile, currentFileContent, activeLanguageOverride),
    [activeFile, currentFileContent, activeLanguageOverride]
  );

  const workspaceBackendFiles = useMemo(
    () =>
      orderedFileNames.filter((name) =>
        Boolean(getBackendRuntimeInfo(name, files[name], languageOverrides[name] ?? null))
      ),
    [orderedFileNames, files, languageOverrides]
  );

  const pythonProjectInfo = useMemo(() => detectPythonProjectInfo(files), [files]);

  const isActiveFilePython = useMemo(() => {
    const lower = activeFile.toLowerCase();
    return (
      activeLanguageOverride === 'python' ||
      lower.endsWith('.py') ||
      lower.endsWith('.pyw')
    );
  }, [activeFile, activeLanguageOverride]);

  const selectedPythonRunFile = useMemo(
    () => (isActiveFilePython ? activeFile : pythonProjectInfo.entryFile),
    [isActiveFilePython, activeFile, pythonProjectInfo.entryFile]
  );

  const isBinaryImageFile = useMemo(
    () => currentFileContent.startsWith('data:image/'),
    [currentFileContent]
  );

  const activeFileStats = useMemo(() => {
    if (currentFileContent.startsWith('data:image/')) {
      const b64Part = currentFileContent.split(',')[1] || '';
      const bytes = Math.floor((b64Part.length * 3) / 4);
      const kb = (bytes / 1024).toFixed(1);
      return { lines: 1, kb };
    }
    const lines = currentFileContent.split('\n').length;
    const bytes = new Blob([currentFileContent]).size;
    const kb = (bytes / 1024).toFixed(1);
    return { lines, kb };
  }, [currentFileContent]);

  const totalBundleStats = useMemo(() => {
    const lines = bundledHtml.split('\n').length;
    const bytes = new Blob([bundledHtml]).size;
    const kb = (bytes / 1024).toFixed(1);
    return { lines, bytes, kb, fileCount: orderedFileNames.length };
  }, [bundledHtml, orderedFileNames.length]);

  const isWorkspaceCodeEmpty = useMemo(
    () =>
      Object.values(files).every(
        (content) => typeof content !== 'string' || content.trim().length === 0
      ),
    [files]
  );

  const activeAutoLanguage = useMemo(
    () => detectLanguageFromFilename(activeFile),
    [activeFile]
  );

  const activeFileLanguage = useMemo(
    () => detectLanguageFromFilename(activeFile, activeLanguageOverride),
    [activeFile, activeLanguageOverride]
  );

  const isProviderConfigured = useCallback(
    (provider: AiProvider, cfg: ApiKeysConfig = keys): boolean =>
      isProviderConfiguredHelper(provider, cfg, { isAdminUser, serverEnvProviders }),
    [isAdminUser, keys, serverEnvProviders]
  );

  const getProviderModelLabel = useCallback(
    (provider: AiProvider, cfg: ApiKeysConfig = keys): string =>
      getProviderModelLabelHelper(provider, cfg),
    [keys]
  );

  const getFallbackChain = useCallback(
    (cfg: ApiKeysConfig = keys): AiProvider[] =>
      getFallbackChainHelper(cfg, { isAdminUser, serverEnvProviders }),
    [isAdminUser, keys, serverEnvProviders]
  );

  const savedKeysCount = useMemo(
    () => countAllSavedApiKeys(keys, isAdminUser),
    [isAdminUser, keys]
  );

  const fallbackChain = useMemo(() => getFallbackChain(keys), [getFallbackChain, keys]);

  const backupProvidersCount = useMemo(() => {
    return fallbackChain.filter((p) => p !== keys.aiProvider).length;
  }, [fallbackChain, keys.aiProvider]);

  const canUseSharedFallback = useMemo(() => {
    if (!masterConfig.sharedFallbackEnabled || !serverFallbackStatus.hasSharedFallbackKey) {
      return false;
    }
    if (!firebaseBundle || !firebaseUser) return false;
    if (currentUserProfile?.blocked) return false;
    if (isAdminUser) return true;
    const plan = currentUserProfile?.plan ?? 'free';
    return plan === 'pro'
      ? masterConfig.allowSharedFallbackForPro
      : masterConfig.allowSharedFallbackForFree;
  }, [
    masterConfig.sharedFallbackEnabled,
    masterConfig.allowSharedFallbackForFree,
    masterConfig.allowSharedFallbackForPro,
    serverFallbackStatus.hasSharedFallbackKey,
    firebaseBundle,
    firebaseUser,
    currentUserProfile?.blocked,
    currentUserProfile?.plan,
    isAdminUser,
  ]);

  const effectiveDailyLimit = useMemo(() => {
    if (isAdminUser) return Infinity;
    if (!firebaseUser) {
      return serverQuotaSettings.guestSessionQuota;
    }
    return currentUserProfile?.plan === 'pro'
      ? Math.max(1, masterConfig.dailyProQuota || serverQuotaSettings.dailyProQuota)
      : Math.max(1, masterConfig.dailyFreeQuota || serverQuotaSettings.dailyFreeQuota);
  }, [
    isAdminUser,
    firebaseUser,
    currentUserProfile?.plan,
    masterConfig.dailyFreeQuota,
    masterConfig.dailyProQuota,
    serverQuotaSettings.dailyFreeQuota,
    serverQuotaSettings.dailyProQuota,
    serverQuotaSettings.guestSessionQuota,
  ]);

  const usageDisplay = useMemo(() => {
    const todayKey = getTodayQuotaDateKey();
    if (isAdminUser) {
      const used = currentUserProfile
        ? currentUserProfile.quotaDate === todayKey
          ? currentUserProfile.dailyGenerationsUsed
          : 0
        : 0;
      return {
        unlimited: true,
        used,
        limit: null as number | null,
        remaining: null as number | null,
        pctUsed: 0,
        exhausted: false,
        period: 'unlimited' as const,
        shortLabel: '∞ Credits',
        badgeLabel: 'ADMIN · ∞',
        subLabel: 'SUPER ADMIN · Unlimited Generations',
      };
    }

    if (firebaseUser) {
      const limit = Number.isFinite(effectiveDailyLimit)
        ? effectiveDailyLimit
        : serverQuotaSettings.dailyFreeQuota;
      const fsUsed = currentUserProfile
        ? currentUserProfile.quotaDate === todayKey
          ? currentUserProfile.dailyGenerationsUsed
          : 0
        : 0;
      const srvUsed =
        serverUsageSnapshot && serverUsageSnapshot.period === 'daily'
          ? serverUsageSnapshot.used
          : 0;
      const used = Math.max(fsUsed, srvUsed);
      const remaining = Math.max(0, limit - used);
      const pctUsed = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
      const planLabel = (currentUserProfile?.plan ?? 'free').toUpperCase();
      return {
        unlimited: false,
        used,
        limit,
        remaining,
        pctUsed,
        exhausted: remaining <= 0,
        period: 'daily' as const,
        shortLabel: `${remaining}/${limit} credits`,
        badgeLabel: `${remaining}/${limit} Credits`,
        subLabel: `${planLabel} Plan · ${used}/${limit} used today (resets 00:00 UTC)`,
      };
    }

    const limit =
      serverUsageSnapshot?.period === 'session' && serverUsageSnapshot.limit
        ? serverUsageSnapshot.limit
        : serverQuotaSettings.guestSessionQuota;
    const srvUsed =
      serverUsageSnapshot && serverUsageSnapshot.period === 'session'
        ? serverUsageSnapshot.used
        : 0;
    const used = Math.max(guestGenerationsUsed, srvUsed);
    const remaining = Math.max(0, limit - used);
    const pctUsed = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    return {
      unlimited: false,
      used,
      limit,
      remaining,
      pctUsed,
      exhausted: remaining <= 0,
      period: 'session' as const,
      shortLabel: `${remaining}/${limit} session`,
      badgeLabel: `${remaining}/${limit} Credits`,
      subLabel: `Guest Session · ${used}/${limit} credits used this session`,
    };
  }, [
    isAdminUser,
    firebaseUser,
    currentUserProfile,
    effectiveDailyLimit,
    serverQuotaSettings,
    serverUsageSnapshot,
    guestGenerationsUsed,
  ]);

  const activeApiKey = useMemo(() => {
    return (
      isProviderConfigured(keys.aiProvider, keys) ||
      (keys.autoFallback && fallbackChain.length > 0) ||
      canUseSharedFallback
    );
  }, [isProviderConfigured, keys, fallbackChain.length, canUseSharedFallback]);

  const activeModelLabel = getProviderModelLabel(keys.aiProvider, keys);

  const filteredCloudProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    if (!q) return cloudProjects;
    return cloudProjects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.platform.toLowerCase().includes(q) ||
        p.prompt.toLowerCase().includes(q)
    );
  }, [cloudProjects, projectSearch]);

  const persistKeysConfig = useCallback(
    async (nextKeys: ApiKeysConfig) => {
      // Persist workspace prefs + user AI keys/toggles locally + redundant IndexedDB mirror + Cloud Vault
      const safeForMirror = isAdminUser
        ? nextKeys
        : stripSecretsFromKeysConfig(nextKeys, false, true);

      const prefsRes = writeLocalStorageSafe(
        USER_PREFS_STORAGE_KEY,
        JSON.stringify(extractNonSecretUserPrefs(safeForMirror))
      );
      if (!prefsRes.ok) {
        setStorageQuotaWarning(prefsRes.errorMessage || 'Unable to save preferences to localStorage.');
      }

      const aiProvidersRes = writeUserCloudAiProvidersToStorage(safeForMirror);
      if (!aiProvidersRes.ok) {
        setStorageQuotaWarning(
          aiProvidersRes.errorMessage || 'Unable to save cloud AI provider settings to localStorage.'
        );
      }

      void savePersistentKeysMirrorToIdb(JSON.stringify(safeForMirror));
      void syncKeysToCloudVault(safeForMirror);

      if (!isAdminUser) {
        return;
      }

      const webCryptoOk = isWebCryptoAvailable();
      try {
        if (sessionPinRef.current && webCryptoOk) {
          const vault = await encryptStringWithPin(
            JSON.stringify(nextKeys),
            sessionPinRef.current
          );
          const writeRes = writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(vault));
          if (!writeRes.ok) {
            setStorageQuotaWarning(writeRes.errorMessage || 'Failed to persist encrypted key vault.');
            notify('error', 'Encrypted Key Save Failed', writeRes.errorMessage);
            return;
          }
          setEncryptedVault(vault);
          setBrowserKeystoreActive(false);
          setUnencryptedSecretsWarning(false);
          setSessionOnlySecretsWarning(false);
          return;
        }

        if (vaultLocked) {
          return;
        }

        const containsSecrets = hasAnySecretTokens(nextKeys);
        if (!containsSecrets) {
          const writeRes = writeLocalStorageSafe(
            KEYS_STORAGE_KEY,
            JSON.stringify(stripSecretsFromKeysConfig(nextKeys, true))
          );
          if (!writeRes.ok) {
            setStorageQuotaWarning(writeRes.errorMessage || 'Failed to save workspace settings.');
            notify('error', 'Settings Storage Error', writeRes.errorMessage);
            return;
          }
          setBrowserKeystoreActive(false);
          setUnencryptedSecretsWarning(false);
          setSessionOnlySecretsWarning(false);
          return;
        }

        const keystoreVault = await encryptStringWithBrowserKeystore(JSON.stringify(nextKeys));
        if (keystoreVault) {
          const writeRes = writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(keystoreVault));
          if (!writeRes.ok) {
            setStorageQuotaWarning(writeRes.errorMessage || 'Failed to persist encrypted key vault.');
            notify('error', 'Encrypted Key Save Failed', writeRes.errorMessage);
            return;
          }
          setEncryptedVault(null);
          setBrowserKeystoreActive(true);
          setUnencryptedSecretsWarning(false);
          setSessionOnlySecretsWarning(false);
          return;
        }

        if (allowUnencryptedKeyFallback || !webCryptoOk) {
          const writeRes = writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(nextKeys));
          if (!writeRes.ok) {
            setStorageQuotaWarning(writeRes.errorMessage || 'Failed to save keys to localStorage.');
            notify('error', 'Settings Storage Error', writeRes.errorMessage);
            return;
          }
          setBrowserKeystoreActive(false);
          setUnencryptedSecretsWarning(true);
          setSessionOnlySecretsWarning(false);
          return;
        }

        // Preserve any already-saved KEYS_STORAGE_KEY entry instead of wiping secrets when browser keystore temporarily fails;
        // AI keys remain safely stored in USER_AI_PROVIDERS_STORAGE_KEY, IndexedDB mirror, and Firebase Cloud Vault.
        const existingRaw = localStorage.getItem(KEYS_STORAGE_KEY);
        if (!existingRaw) {
          const writeRes = writeLocalStorageSafe(
            KEYS_STORAGE_KEY,
            JSON.stringify(stripSecretsFromKeysConfig(nextKeys, true, true))
          );
          if (!writeRes.ok) {
            setStorageQuotaWarning(writeRes.errorMessage || 'Failed to save non-secret configuration.');
            notify('error', 'Settings Storage Error', writeRes.errorMessage);
            return;
          }
        }
        setBrowserKeystoreActive(false);
        setUnencryptedSecretsWarning(false);
        setSessionOnlySecretsWarning(true);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to persist settings in browser storage.';
        notify('error', 'Key Storage Failed', msg);
      }
    },
    [isAdminUser, vaultLocked, allowUnencryptedKeyFallback, notify, syncKeysToCloudVault]
  );

  const handleProviderChange = (provider: AiProvider) => {
    const next = { ...keys, aiProvider: provider };
    setKeys(next);
    setDraftKeys(next);
    setErrorNotice(null);
    void persistKeysConfig(next);
  };

  const handleToggleAutoFallback = () => {
    const nextEnabled = !keys.autoFallback;
    const next = { ...keys, autoFallback: nextEnabled };
    setKeys(next);
    setDraftKeys(next);
    void persistKeysConfig(next);
    notify(
      'info',
      nextEnabled ? 'Auto-Fallback Enabled' : 'Auto-Fallback Disabled',
      nextEnabled
        ? 'NEXORA will automatically retry failed or rate-limited prompts using configured backup providers.'
        : 'Only the selected primary AI provider will be called.'
    );
  };

  const handleBackendDatabaseChange = (target: BackendDatabaseTarget) => {
    const next = { ...keys, backendDatabase: target };
    setKeys(next);
    setDraftKeys(next);
    if (target === 'firebase' || target === 'supabase' || target === 'both') {
      setIntegrationsTab(target);
    }
    void persistKeysConfig(next);
  };

  const handlePlatformSelect = (nextPlatform: PlatformTarget) => {
    setPlatform(nextPlatform);
    if (nextPlatform === 'Android APK') {
      setPreviewViewport('mobile');
      if (generatorPreset === 'spatial-3d-8d') {
        setGeneratorPreset('standard');
      }
    } else {
      setPreviewViewport('desktop');
      if (generatorPreset === 'capacitor-android') {
        setGeneratorPreset('standard');
      }
    }
  };

  const sendSpatialPreviewCommand = useCallback(
    (
      action: 'set-mode' | 'set-resolution' | 'set-audio' | 'start-recording' | 'stop-download',
      overrides?: {
        mode?: SpatialDimensionMode;
        resolution?: SpatialResolutionId;
        audioEnabled?: boolean;
      }
    ): boolean => {
      const win = previewIframeRef.current?.contentWindow;
      if (!win) return false;
      try {
        win.postMessage(
          {
            source: 'nexora-host',
            type: 'spatial-command',
            action,
            mode: overrides?.mode ?? spatialMode,
            resolution: overrides?.resolution ?? spatialResolution,
            audioEnabled: overrides?.audioEnabled ?? spatialAudioDefault,
          },
          '*'
        );
        return true;
      } catch {
        return false;
      }
    },
    [spatialMode, spatialResolution, spatialAudioDefault]
  );

  const handleBuildInstantSpatialScene = (overrides?: {
    mode?: SpatialDimensionMode;
    resolution?: SpatialResolutionId;
    audio?: boolean;
    promptHint?: string;
    customTitle?: string;
    autoStartRecording?: boolean;
  }) => {
    const nextMode = overrides?.mode ?? spatialMode;
    const nextRes = overrides?.resolution ?? spatialResolution;
    const nextAudio = overrides?.audio ?? spatialAudioDefault;
    const spatialFiles = generateSpatialSceneProjectFiles({
      appName: overrides?.customTitle?.trim() || projectName.trim() || undefined,
      initialMode: nextMode,
      initialResolution: nextRes,
      enableAudioByDefault: nextAudio,
      promptHint: overrides?.promptHint ?? prompt,
    });
    const resolvedTitle =
      overrides?.customTitle?.trim() || extractAppTitleFromFiles(spatialFiles, 'Aether 8D Spatial Studio');

    pendingSpatialRecordRef.current = Boolean(overrides?.autoStartRecording);
    setSpatialRecordingActive(false);
    setSpatialRecordingDuration('00:00');
    setSpatialCaptureError(null);
    setSpatialCaptureStatus(
      overrides?.autoStartRecording
        ? `Loading ${nextMode} 3D–8D Studio scene and starting capture...`
        : `${nextMode} mode ready (${
            SPATIAL_RESOLUTION_PRESETS.find((r) => r.id === nextRes)?.shortLabel || '4K'
          }). Click Record Video to capture.`
    );

    setPlatform('Website');
    setGeneratorPreset('spatial-3d-8d');
    setPreviewViewport('desktop');
    if (overrides?.customTitle?.trim()) {
      setProjectName(overrides.customTitle.trim());
    }
    setFiles(spatialFiles);
    setActiveFile('index.html');
    setPreviewHtml(buildPreviewHtml(spatialFiles));
    setIframeKey((k) => k + 1);
    setActiveCloudProjectId(null);
    setActiveCloudProjectName('');
    setErrorNotice(null);
    setStatusNotice(
      `Built pure-code ${nextMode} Three.js Spatial Scene ("${resolvedTitle}") with ${
        SPATIAL_RESOLUTION_PRESETS.find((r) => r.id === nextRes)?.shortLabel || '4K'
      } MediaRecorder capture.`
    );
    setActiveNav('Code Editor');
    notify(
      'success',
      '3D–8D Spatial Scene Ready',
      `Generated index.html, style.css, script.js, and manifest.json in pure code (${nextMode} mode + 4K MediaRecorder).`
    );
  };

  const handleBuildInstantAppBuilder = (options?: {
    promptHint?: string;
    customTitle?: string;
    packageId?: string;
  }) => {
    const cleanTitle =
      options?.customTitle?.trim() || projectName.trim() || 'Nexora Multi-Screen App';
    const pkgId =
      sanitizeAndroidPackageId(options?.packageId || capacitorPackageId) ||
      buildAndroidPackageIdFromAppName(cleanTitle);
    const appFiles = buildAppBuilderStarterFiles({
      appName: cleanTitle,
      packageId: pkgId,
      prompt: options?.promptHint || prompt,
    });
    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    setErrorNotice(null);
    setGeneratorPreset('app-builder');
    setCapacitorPackageId(pkgId);
    if (!projectName.trim()) {
      setProjectName(cleanTitle);
    }
    setFiles(appFiles);
    setActiveFile('index.html');
    setPreviewHtml(buildPreviewHtml(appFiles));
    setIframeKey((k) => k + 1);
    setActiveNav('Code Editor');
    const notice = `Loaded multi-screen App Builder workspace (${pkgId}) with manifest.json and capacitor.config.json.`;
    setStatusNotice(notice);
    notify('success', 'App Builder Workspace Ready', notice);
  };

  const handleBuildInstantOfflineApp = (options?: {
    promptHint?: string;
    customTitle?: string;
  }) => {
    const cleanTitle =
      options?.customTitle?.trim() || projectName.trim() || 'Nexora Offline Vault';
    const offlineFiles = buildOfflineAppStarterFiles({
      appName: cleanTitle,
      prompt: options?.promptHint || prompt,
    });
    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    setErrorNotice(null);
    setGeneratorPreset('offline-pwa');
    if (!projectName.trim()) {
      setProjectName(cleanTitle);
    }
    setFiles(offlineFiles);
    setActiveFile('index.html');
    setPreviewHtml(buildPreviewHtml(offlineFiles));
    setIframeKey((k) => k + 1);
    setActiveNav('Code Editor');
    const notice = `Loaded Offline-Ready PWA ("${cleanTitle}") with manifest.json, service-worker.js, IndexedDB + localStorage persistence, and PNG icons.`;
    setStatusNotice(notice);
    notify('success', 'Offline App Workspace Ready', notice);
  };

  const [noPromptAppName, setNoPromptAppName] = useState('My Workspace App');
  const [noPromptThemeColor, setNoPromptThemeColor] = useState('#3b82f6');
  const [noPromptLayoutStyle, setNoPromptLayoutStyle] = useState<'bottom-nav' | 'sidebar' | 'cards' | 'split'>('bottom-nav');
  const [noPromptModules, setNoPromptModules] = useState({
    login: true,
    stats: true,
    crud: true,
    table: true,
    storage: true,
    export: true,
    pwa: true,
  });

  const handleBuildInstantTemplate = (templateId: string, templateTitle: string) => {
    const templateFiles = generateInstantTemplateFiles(templateId);
    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    setErrorNotice(null);
    setGeneratorPreset('app-builder');
    if (!projectName.trim()) {
      setProjectName(templateTitle);
    }
    setFiles(templateFiles);
    setActiveFile('index.html');
    setPreviewHtml(buildPreviewHtml(templateFiles));
    setIframeKey((k) => k + 1);
    setActiveNav('Code Editor');
    const notice = `Loaded instant app template: "${templateTitle}" with local persistence and offline readiness.`;
    setStatusNotice(notice);
    notify('success', 'App Template Loaded', notice);
  };

  const handleBuildCustomNoPromptApp = () => {
    const customFiles = generateCustomNoPromptApp({
      appName: noPromptAppName,
      themeColor: noPromptThemeColor,
      layoutStyle: noPromptLayoutStyle,
      modules: noPromptModules,
    });
    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    setErrorNotice(null);
    setGeneratorPreset('app-builder');
    if (!projectName.trim()) {
      setProjectName(noPromptAppName);
    }
    setFiles(customFiles);
    setActiveFile('index.html');
    setPreviewHtml(buildPreviewHtml(customFiles));
    setIframeKey((k) => k + 1);
    setActiveNav('Code Editor');
    const notice = `Assembled custom app "${noPromptAppName}" via No-Prompt App Builder.`;
    setStatusNotice(notice);
    notify('success', 'Custom App Built Instantly', notice);
  };

  const handleGeneratorPresetSelect = (nextPreset: GeneratorPreset) => {
    setGeneratorPreset(nextPreset);
    if (nextPreset === 'app-builder') {
      if (!sanitizeAndroidPackageId(capacitorPackageId)) {
        const inferred = buildAndroidPackageIdFromAppName(
          projectName.trim() || extractAppTitleFromFiles(files, 'NexoraApp')
        );
        setCapacitorPackageId(inferred);
      }
      if (isWorkspaceCodeEmpty) {
        handleBuildInstantAppBuilder();
      }
    } else if (nextPreset === 'offline-pwa') {
      const hasOfflineSw = Boolean((files['service-worker.js'] || '').trim());
      if (isWorkspaceCodeEmpty || !hasOfflineSw) {
        if (isWorkspaceCodeEmpty) {
          handleBuildInstantOfflineApp();
        } else {
          const title = projectName.trim() || extractAppTitleFromFiles(files, 'Nexora Offline App');
          const upgraded = ensureOfflineAppProjectFiles(files, {
            appName: title,
            prompt,
            forceInjectRuntime: true,
            includeIcons: true,
          });
          setFiles(upgraded);
          setPreviewHtml(buildPreviewHtml(upgraded));
          setIframeKey((k) => k + 1);
          const msg = `Enabled Offline-Ready PWA files (service-worker.js, manifest.json, PNG icons & IndexedDB/localStorage) in "${title}".`;
          setStatusNotice(msg);
          notify('success', 'Offline App Mode Enabled', msg);
        }
      }
    } else if (nextPreset === 'capacitor-android') {
      setPlatform('Android APK');
      setPreviewViewport('mobile');
      if (!sanitizeAndroidPackageId(capacitorPackageId)) {
        const inferred = buildAndroidPackageIdFromAppName(
          projectName.trim() || extractAppTitleFromFiles(files, 'NexoraApp')
        );
        setCapacitorPackageId(inferred);
      }
    } else if (nextPreset === 'spatial-3d-8d') {
      setPlatform('Website');
      setPreviewViewport('desktop');
      const hasSpatialScene =
        String(files['script.js'] || '').includes('__nexoraSpatialHandled') ||
        String(files['index.html'] || '').includes('record-start-btn');
      if (!hasSpatialScene) {
        handleBuildInstantSpatialScene();
      }
    }
  };

  const handleSelectStudioDimensionMode = (dim: SpatialDimensionMode) => {
    setSpatialMode(dim);
    setGeneratorPreset('spatial-3d-8d');
    setSpatialCaptureError(null);
    const hasSpatialScene =
      String(files['script.js'] || '').includes('__nexoraSpatialHandled') ||
      String(previewHtml || '').includes('__nexoraSpatialHandled');
    if (hasSpatialScene) {
      sendSpatialPreviewCommand('set-mode', { mode: dim });
      setSpatialCaptureStatus(`Switched 3D–8D Studio to ${dim} mode.`);
    } else {
      handleBuildInstantSpatialScene({ mode: dim });
    }
  };

  const handleSelectStudioResolution = (nextRes: SpatialResolutionId) => {
    setSpatialResolution(nextRes);
    setSpatialCaptureError(null);
    sendSpatialPreviewCommand('set-resolution', { resolution: nextRes });
    const presetInfo = SPATIAL_RESOLUTION_PRESETS.find((r) => r.id === nextRes);
    setSpatialCaptureStatus(
      `Target resolution set to ${presetInfo?.label || nextRes} (auto-scales safely if hardware/WebGL limits apply).`
    );
  };

  const handleToggleStudioAudio = () => {
    const nextAudio = !spatialAudioDefault;
    setSpatialAudioDefault(nextAudio);
    sendSpatialPreviewCommand('set-audio', { audioEnabled: nextAudio });
  };

  const handleStudioStartRecording = () => {
    setSpatialCaptureError(null);
    if (typeof MediaRecorder === 'undefined') {
      const msg =
        'MediaRecorder is unavailable in this browser. Open NEXORA in Chrome, Edge, or Firefox to record 4K video.';
      setSpatialCaptureError(msg);
      notify('error', 'Recording Unsupported', msg);
      return;
    }

    const hasCanvasInPreview = /<canvas\b/i.test(previewHtml || '');
    if (!hasCanvasInPreview) {
      handleBuildInstantSpatialScene({ autoStartRecording: true });
      return;
    }

    const sent = sendSpatialPreviewCommand('start-recording');
    if (!sent) {
      const msg =
        'Preview frame is not ready or blocked by sandbox restrictions. Click "HTML" to download standalone studio and record directly.';
      setSpatialCaptureError(msg);
      return;
    }

    setSpatialCaptureStatus('Starting browser canvas stream capture...');
    if (spatialStartWatchdogRef.current !== null) {
      window.clearTimeout(spatialStartWatchdogRef.current);
    }
    spatialStartWatchdogRef.current = window.setTimeout(() => {
      if (!spatialRecordingActiveRef.current) {
        setSpatialCaptureError(
          'Sandboxed preview did not return a MediaRecorder stream. Try reloading preview or click "HTML" to open standalone in a browser tab.'
        );
      }
    }, 1800);
  };

  const handleStudioStopAndDownload = () => {
    if (spatialRecordingActive) {
      setSpatialCaptureStatus('Finalizing video Blob and triggering browser download...');
      const sent = sendSpatialPreviewCommand('stop-download');
      if (!sent) {
        setSpatialRecordingActive(false);
        setSpatialCaptureError(
          'Sandboxed preview disconnected before Stop & Download completed. Use "HTML" export for direct local recording.'
        );
      }
      return;
    }

    if (lastSpatialVideo?.blob && lastSpatialVideo.blob.size > 0) {
      triggerBlobDownload(lastSpatialVideo.filename, lastSpatialVideo.blob);
      setSpatialCaptureError(null);
      setSpatialCaptureStatus(
        `Downloaded ${lastSpatialVideo.filename} (${(lastSpatialVideo.size / (1024 * 1024)).toFixed(2)} MB).`
      );
      return;
    }

    // Attempt iframe stop/re-download in case recording started inside the iframe dock directly
    const sent = sendSpatialPreviewCommand('stop-download');
    if (!sent) {
      setSpatialCaptureStatus(
        'Click "Record Video" first to capture frames, then click "Stop & Download" to save the file.'
      );
    }
  };

  const resolvedCapacitorPackageId = useMemo(
    () =>
      sanitizeAndroidPackageId(capacitorPackageId) ||
      buildAndroidPackageIdFromAppName(
        projectName.trim() || extractAppTitleFromFiles(files, 'NexoraApp')
      ),
    [capacitorPackageId, projectName, files]
  );

  const handleActiveFileChange = (nextContent: string) => {
    setFiles((prev) => ({
      ...prev,
      [activeFile]: nextContent,
    }));
  };

  const handleRunProject = useCallback(() => {
    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    const freshBundle = buildPreviewHtml(files);
    setPreviewHtml(freshBundle);
    setIframeKey((k) => k + 1);
    notify('success', 'Preview Updated', `Bundled ${orderedFileNames.length} files into Live Preview.`);
  }, [preserveConsoleLogs, buildPreviewHtml, files, orderedFileNames.length, notify]);

  const expandAncestorFoldersForPath = useCallback((filePath: string) => {
    const parts = filePath.split('/').filter(Boolean);
    if (parts.length <= 1) return;
    setExpandedFolders((prev) => {
      const next = { ...prev };
      for (let i = 1; i < parts.length; i += 1) {
        next[parts.slice(0, i).join('/')] = true;
      }
      return next;
    });
  }, []);

  const openFileInWorkspace = useCallback(
    (filePath: string) => {
      expandAncestorFoldersForPath(filePath);
      setOpenTabs((prev) => (prev.includes(filePath) ? prev : [...prev, filePath]));
      setActiveFile(filePath);
    },
    [expandAncestorFoldersForPath]
  );

  const handleCloseTab = useCallback(
    (tabPath: string) => {
      setOpenTabs((prev) => {
        const idx = prev.indexOf(tabPath);
        const next = prev.filter((t) => t !== tabPath);
        if (activeFile === tabPath) {
          const fallback =
            next[Math.max(0, idx - 1)] ||
            next[0] ||
            orderedFileNames.find((f) => f !== tabPath) ||
            'index.html';
          if (fallback && files[fallback] !== undefined) {
            setActiveFile(fallback);
          }
        }
        return next;
      });
    },
    [activeFile, files, orderedFileNames]
  );

  const handleCreateFilePath = useCallback(
    (rawPath: string): boolean => {
      if (rawPath.includes('..')) {
        notify('error', 'Invalid Path', 'Relative parent segments (..) are not allowed.');
        return false;
      }
      const cleaned = sanitizeImportedFilename(rawPath);
      if (!cleaned) {
        notify('error', 'Invalid Filename', 'Enter a valid filename or path such as src/App.tsx.');
        return false;
      }
      if (files[cleaned] !== undefined) {
        notify('error', 'Duplicate File', `File "${cleaned}" already exists in this project.`);
        return false;
      }
      setErrorNotice(null);
      setFiles((prev) => ({
        ...prev,
        [cleaned]: getStarterFileContent(cleaned),
      }));
      openFileInWorkspace(cleaned);
      notify('success', 'File Created', `Added ${cleaned} to workspace.`);
      return true;
    },
    [files, notify, openFileInWorkspace]
  );

  const handleCreateFolderPath = useCallback(
    (rawFolderPath: string): boolean => {
      if (rawFolderPath.includes('..')) {
        notify('error', 'Invalid Folder', 'Relative parent segments (..) are not allowed.');
        return false;
      }
      const cleaned = sanitizeImportedFilename(rawFolderPath).replace(/\/+$/, '');
      if (!cleaned) {
        notify('error', 'Invalid Folder', 'Enter a valid folder name like src/components.');
        return false;
      }
      const parts = cleaned.split('/').filter(Boolean);
      const ancestors: string[] = [];
      for (let i = 1; i <= parts.length; i += 1) {
        ancestors.push(parts.slice(0, i).join('/'));
      }
      setVirtualFolders((prev) => Array.from(new Set([...prev, ...ancestors])));
      setExpandedFolders((prev) => {
        const next = { ...prev };
        for (const a of ancestors) next[a] = true;
        return next;
      });
      notify('success', 'Folder Created', `Created folder "${cleaned}/".`);
      return true;
    },
    [notify]
  );

  const handleDeleteFolder = useCallback(
    (folderPath: string) => {
      const prefix = `${folderPath}/`;
      const nestedFiles = Object.keys(files).filter((f) => f.startsWith(prefix));
      if (nestedFiles.length === 0) {
        setVirtualFolders((prev) =>
          prev.filter((f) => f !== folderPath && !f.startsWith(prefix))
        );
        notify('info', 'Folder Removed', `Removed empty folder "${folderPath}/".`);
        return;
      }
      const nextFiles: ProjectFiles = { ...files };
      let removedCount = 0;
      for (const nf of nestedFiles) {
        if (nf === 'index.html') continue;
        delete nextFiles[nf];
        removedCount += 1;
      }
      setFiles(nextFiles);
      setVirtualFolders((prev) =>
        prev.filter((f) => f !== folderPath && !f.startsWith(prefix))
      );
      setOpenTabs((prev) => prev.filter((t) => !t.startsWith(prefix)));
      if (activeFile.startsWith(prefix)) {
        const nextFocus =
          nextFiles['index.html'] !== undefined
            ? 'index.html'
            : Object.keys(nextFiles)[0] || 'index.html';
        setActiveFile(nextFocus);
      }
      setPreviewHtml(buildPreviewHtml(nextFiles));
      setIframeKey((k) => k + 1);
      notify('info', 'Folder Deleted', `Removed "${folderPath}/" (${removedCount} files).`);
    },
    [files, activeFile, buildPreviewHtml, notify]
  );

  const handleSelectOrCreateBackendStarter = (filename: string) => {
    if (!filename) return;
    const exists = files[filename] !== undefined;
    if (!exists) {
      const starter = getStarterFileContentByLanguage(filename);
      setFiles((prev) => {
        const next: ProjectFiles = {
          ...prev,
          [filename]: starter,
        };
        if (
          filename === 'app.py' &&
          prev['requirements.txt'] === undefined
        ) {
          next['requirements.txt'] = inferPythonRequirementsTxt(next, 'fastapi');
        }
        return next;
      });
    }
    setActiveFile(filename);
    setActiveNav('Code Editor');
    if (filename.toLowerCase().endsWith('.py')) {
      setConsoleTab('python');
      setConsoleExpanded(true);
    }
    const runtimeInfo = getBackendRuntimeInfo(filename, files[filename] ?? getStarterFileContentByLanguage(filename));
    if (runtimeInfo) {
      const msg = exists
        ? `Opened ${filename} (${runtimeInfo.runtimeLabel}). ${runtimeInfo.note}`
        : `Added ${filename} (${runtimeInfo.runtimeLabel} starter). ${runtimeInfo.note}`;
      setStatusNotice(msg);
      notify('info', `${runtimeInfo.runtimeLabel} (${filename})`, msg);
    }
  };

  const handleDeleteFile = (filename: string) => {
    if (filename === 'index.html') {
      notify(
        'warning',
        'Required Entry File',
        'index.html is the workspace entry point and cannot be deleted.'
      );
      return;
    }
    const content = files[filename] ?? '';
    if (content.trim().length > 0 || CORE_FILES.has(filename)) {
      setDeleteFileConfirmTarget(filename);
      return;
    }
    executeDeleteFile(filename);
  };

  const executeDeleteFile = (filename: string) => {
    if (filename === 'index.html') return;
    const remainingKeys = orderedFileNames.filter((k) => k !== filename);
    const nextFiles: ProjectFiles = { ...files };
    delete nextFiles[filename];
    setFiles(nextFiles);
    if (activeFile === filename) {
      setActiveFile(
        nextFiles['index.html'] !== undefined
          ? 'index.html'
          : remainingKeys[0] || 'index.html'
      );
    }
    setPreviewHtml(buildPreviewHtml(nextFiles));
    setIframeKey((k) => k + 1);
    setDeleteFileConfirmTarget(null);
    notify('info', 'File Deleted', `Removed "${filename}" from workspace.`);
  };

  const requestClearAllProjectCode = () => {
    if (isWorkspaceCodeEmpty) {
      notify('info', 'Already Empty', 'All active project files are already cleared.');
      return;
    }
    setClearAllCodeConfirmOpen(true);
  };

  const executeClearAllProjectCode = () => {
    const clearedFiles: ProjectFiles = {};
    for (const [filename, content] of Object.entries(files)) {
      if (typeof content === 'string' && content.startsWith('data:image/')) {
        continue;
      }
      clearedFiles[filename] = '';
    }
    if (Object.keys(clearedFiles).length === 0) {
      clearedFiles['index.html'] = '';
    }

    const nextActiveFile =
      clearedFiles[activeFile] !== undefined
        ? activeFile
        : clearedFiles['index.html'] !== undefined
          ? 'index.html'
          : Object.keys(clearedFiles)[0] || 'index.html';

    const clearedCount = Object.keys(clearedFiles).length;

    setFiles(clearedFiles);
    setActiveFile(nextActiveFile);
    setPreviewHtml(buildPreviewHtml(clearedFiles));
    setIframeKey((k) => k + 1);
    setConsoleEntries([]);
    setLastAutoSplitResult(null);
    setLastSpatialVideo((prev) => {
      if (prev?.url) {
        try {
          URL.revokeObjectURL(prev.url);
        } catch {
          // ignore revoke errors
        }
      }
      return null;
    });
    setSpatialCaptureError(null);
    setSpatialCaptureStatus(null);
    setErrorNotice(null);
    setClearAllCodeConfirmOpen(false);

    const storageRes = writeLocalStorageSafe(
      WORKSPACE_STORAGE_KEY,
      JSON.stringify({
        projectName,
        prompt,
        platform,
        generatorPreset,
        capacitorPackageId,
        files: clearedFiles,
        activeFile: nextActiveFile,
      })
    );
    if (storageRes.ok) {
      setStorageQuotaWarning((prev) => (prev ? null : prev));
    } else if (storageRes.errorMessage) {
      setStorageQuotaWarning(storageRes.errorMessage);
    }

    const msg = `Cleared all code across ${clearedCount} project file${clearedCount === 1 ? '' : 's'} and reset Live Preview to ready state.`;
    setStatusNotice(msg);
    notify('success', 'All Project Code Cleared', msg);
  };

  const handleFormatActiveFile = () => {
    if (isBinaryImageFile) return;
    const result = formatSourceCodeByExtension(
      currentFileContent,
      activeFile,
      activeLanguageOverride
    );
    if (result.error) {
      notify('error', 'Format Error', result.error);
      return;
    }
    if (!result.changed) {
      notify('info', 'Already Formatted', `${activeFile} (${activeFileLanguage.label}) is cleanly formatted.`);
      return;
    }
    handleActiveFileChange(result.formatted);
    notify('success', 'Code Formatted', `Formatted ${activeFile} (${activeFileLanguage.label}).`);
  };

  // Run Python directly in the browser via on-demand Pyodide WebAssembly (no server required)
  const handleRunPython = useCallback(
    async (explicitTarget?: string) => {
      const candidate =
        explicitTarget ||
        (activeFile.toLowerCase().endsWith('.py') || activeFile.toLowerCase().endsWith('.pyw')
          ? activeFile
          : pythonProjectInfo.hasPythonFiles
            ? pythonProjectInfo.entryFile
            : '');

      if (!candidate || files[candidate] === undefined) {
        const starterName = 'main.py';
        const starterCode = getStarterFileContentByLanguage(starterName);
        setFiles((prev) => ({ ...prev, [starterName]: starterCode }));
        setActiveFile(starterName);
        setConsoleTab('python');
        setConsoleExpanded(true);
        notify(
          'info',
          'Created main.py Starter',
          'Added main.py and focused the Python Runner — click Run Python again or edit code to run.'
        );
        return;
      }

      const codeToRun = files[candidate] ?? '';
      setConsoleTab('python');
      setConsoleExpanded(true);
      setPythonRunning(true);
      setPythonLastFile(candidate);
      setPythonTraceback(null);
      setPythonErrorLine(null);
      setPythonVariables([]);
      setPythonConsoleLines([
        {
          id: `py-sys-${Date.now()}`,
          stream: 'system',
          text: `Executing ${candidate} in-browser (Pyodide)...`,
          timestamp: Date.now(),
        },
      ]);

      try {
        const result = await executePythonInBrowser({
          code: codeToRun,
          activeFilename: candidate,
          projectFiles: files,
          onStage: (detail) => {
            const st = getPyodideRuntimeStatus();
            setPyodideStatus(st.status);
            setPyodideStatusText(detail);
          },
          onStdout: (line) => {
            setPythonConsoleLines((prev) => [
              ...prev,
              {
                id: `py-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                stream: 'stdout',
                text: line,
                timestamp: Date.now(),
              },
            ]);
          },
          onStderr: (line) => {
            setPythonConsoleLines((prev) => [
              ...prev,
              {
                id: `py-err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                stream: 'stderr',
                text: line,
                timestamp: Date.now(),
              },
            ]);
          },
        });

        const st = getPyodideRuntimeStatus();
        setPyodideStatus(st.status);
        setPyodideStatusText(st.detail);
        setPythonVariables(result.variables);
        setPythonTraceback(result.traceback);
        setPythonErrorLine(result.errorLine);
        setPythonLastDurationMs(result.durationMs);

        if (result.ok) {
          if (result.stdout.length === 0) {
            setPythonConsoleLines((prev) => [
              ...prev,
              {
                id: `py-done-${Date.now()}`,
                stream: 'system',
                text: `Completed ${candidate} cleanly in ${result.durationMs} ms (no stdout output).`,
                timestamp: Date.now(),
              },
            ]);
          }
          notify(
            'success',
            `Python Finished (${candidate})`,
            `Executed in ${result.durationMs} ms · ${result.variables.length} variable(s) inspected.`
          );
        } else {
          notify(
            'error',
            `Python Error (${candidate})`,
            result.errorSummary || 'Execution raised an exception — check traceback below.'
          );
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Unable to execute Python in browser.';
        const st = getPyodideRuntimeStatus();
        setPyodideStatus(st.status);
        setPyodideStatusText(st.detail);
        setPythonTraceback(msg);
        setPythonConsoleLines((prev) => [
          ...prev,
          {
            id: `py-fail-${Date.now()}`,
            stream: 'stderr',
            text: msg,
            timestamp: Date.now(),
          },
        ]);
        notify('error', 'Pyodide Execution Failed', msg);
      } finally {
        setPythonRunning(false);
      }
    },
    [activeFile, files, pythonProjectInfo, notify]
  );

  const handleLoadPythonFullStackStarter = useCallback(
    (framework: 'fastapi' | 'flask') => {
      const appTitle =
        projectName.trim() ||
        (framework === 'flask' ? 'Python Flask Studio' : 'Python FastAPI Studio');
      const starterFiles = buildPythonFullStackStarterFiles({
        framework,
        appName: appTitle,
      });
      setPlatform('Website');
      setFiles(starterFiles);
      setActiveFile('app.py');
      setActiveNav('Code Editor');
      setConsoleTab('python');
      setConsoleExpanded(true);
      setKeys((prev) => ({ ...prev, pythonFramework: framework }));
      setDraftKeys((prev) => ({ ...prev, pythonFramework: framework }));
      setPreviewHtml(buildPreviewHtml(starterFiles));
      setIframeKey((k) => k + 1);
      setPythonTraceback(null);
      setPythonConsoleLines([]);
      const label = framework === 'flask' ? 'Flask + Flask-CORS' : 'FastAPI + Uvicorn';
      const cmd =
        framework === 'flask'
          ? 'pip install -r requirements.txt && python app.py'
          : 'pip install -r requirements.txt && uvicorn app:app --host 0.0.0.0 --port 8000';
      setStatusNotice(`Loaded deploy-ready ${label} full-stack project. Run locally with: ${cmd}`);
      notify(
        'success',
        `Loaded ${label} Starter`,
        `Includes app.py, requirements.txt, README.md, and wired frontend (Preview works with simulated fallback).`
      );
    },
    [projectName, buildPreviewHtml, setKeys, setDraftKeys, notify]
  );

  const handlePythonApiUrlChange = useCallback(
    (rawUrl: string) => {
      setKeys((prev) => ({ ...prev, pythonApiUrl: rawUrl }));
      setDraftKeys((prev) => ({ ...prev, pythonApiUrl: rawUrl }));
      setPythonHealthNote(null);
    },
    [setKeys, setDraftKeys]
  );

  const handleLocalApiUrlChange = useCallback(
    (rawUrl: string) => {
      setKeys((prev) => ({ ...prev, localApiUrl: rawUrl }));
      setDraftKeys((prev) => ({ ...prev, localApiUrl: rawUrl }));
      setPythonHealthNote(null);
    },
    [setKeys, setDraftKeys]
  );

  const handleTestPythonApiConnection = useCallback(
    async (overrides?: { localUrl?: string; httpsUrl?: string }) => {
      const targetLocal = overrides?.localUrl !== undefined ? overrides.localUrl : keys.localApiUrl;
      const targetHttps = overrides?.httpsUrl !== undefined ? overrides.httpsUrl : keys.pythonApiUrl;
      const normalizedLocal = normalizePythonApiBaseUrl(targetLocal);
      const normalizedHttps = normalizePythonApiBaseUrl(targetHttps);

      if (!overrides) {
        if (normalizedLocal !== keys.localApiUrl || normalizedHttps !== keys.pythonApiUrl) {
          setKeys((prev) => ({
            ...prev,
            localApiUrl: normalizedLocal,
            pythonApiUrl: normalizedHttps,
          }));
          setDraftKeys((prev) => ({
            ...prev,
            localApiUrl: normalizedLocal,
            pythonApiUrl: normalizedHttps,
          }));
        }
      }

      setPythonHealthTesting(true);
      try {
        const res = await testPythonBackendHealth({
          localUrl: normalizedLocal,
          httpsUrl: normalizedHttps,
          runtimeIsHttpsRemote: runtimeIsHttpsHost,
        });
        setPythonHealthNote(res.detail);
        if (!overrides) {
          setPreviewHtml(buildPreviewHtml(files, normalizedHttps, normalizedLocal));
          setIframeKey((k) => k + 1);
        }
        notify(
          res.reachable ? 'success' : res.fallbackActive ? 'info' : 'warning',
          'Backend API Connection Check',
          res.detail
        );
      } finally {
        setPythonHealthTesting(false);
      }
    },
    [
      keys.localApiUrl,
      keys.pythonApiUrl,
      runtimeIsHttpsHost,
      files,
      buildPreviewHtml,
      setKeys,
      setDraftKeys,
      notify,
    ]
  );

  const handleExportPythonBackendZip = useCallback(async () => {
    setPythonZipExporting(true);
    try {
      const appTitle =
        projectName.trim() || extractAppTitleFromFiles(files, 'NEXORA Python Backend');
      const result = await exportPythonBackendZip({
        files,
        appName: appTitle,
        prompt,
        framework: keys.pythonFramework,
        localApiUrl: keys.localApiUrl,
        pythonApiUrl: keys.pythonApiUrl,
      });
      setLastZipResult(result);
      void recordPlatformMetric(firebaseBundle, 'zipExports', 1);
      notify(
        'success',
        'Python Backend Exported (.zip)',
        `Downloaded ${result.filename} (${result.fileCount} files with app.py, requirements.txt & README.md).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to package Python backend ZIP.';
      notify('error', 'Python Export Failed', msg);
    } finally {
      setPythonZipExporting(false);
    }
  }, [
    projectName,
    files,
    prompt,
    keys.pythonFramework,
    keys.localApiUrl,
    keys.pythonApiUrl,
    firebaseBundle,
    notify,
  ]);

  const applyCombinedImportContent = useCallback(
    (
      rawText: string,
      sourceFilename: string,
      options?: { replaceWorkspace?: boolean }
    ) => {
      if (!rawText || !rawText.trim()) {
        notify('warning', 'Empty File', `"${sourceFilename}" has no code or text to import.`);
        return;
      }
      if (rawText.length > 2 * 1024 * 1024) {
        notify(
          'error',
          'File Too Large',
          `"${sourceFilename}" exceeds the 2 MB browser import limit.`
        );
        return;
      }

      const splitResult = splitCombinedSingleFile(rawText, sourceFilename);
      const nextFiles: ProjectFiles = options?.replaceWorkspace
        ? {
            'index.html':
              splitResult.files['index.html'] ||
              '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>Imported Project</title>\n</head>\n<body>\n</body>\n</html>\n',
            ...splitResult.files,
          }
        : {
            ...files,
            ...splitResult.files,
          };

      setFiles(nextFiles);
      const nextTabs = splitResult.entries
        .slice(0, 6)
        .map((e) => e.filename)
        .filter((name, i, arr) => arr.indexOf(name) === i);
      setOpenTabs(
        nextTabs.includes(splitResult.primaryFile)
          ? nextTabs
          : [splitResult.primaryFile, ...nextTabs]
      );
      expandAncestorFoldersForPath(splitResult.primaryFile);
      setActiveFile(splitResult.primaryFile);
      setLastAutoSplitResult(splitResult);
      setImportSplitModalOpen(false);
      setPreviewHtml(buildPreviewHtml(nextFiles));
      setIframeKey((k) => k + 1);
      setActiveNav('Code Editor');
      setErrorNotice(null);
      setStatusNotice(splitResult.summaryMessage);
      notify(
        'success',
        splitResult.wasSplit ? 'Auto-Split Complete' : 'File Imported',
        splitResult.summaryMessage
      );
    },
    [files, buildPreviewHtml, expandAncestorFoldersForPath, notify]
  );

  const handleImportZipFileObject = useCallback(
    async (file: File, replaceWorkspace = false) => {
      setZipImporting(true);
      try {
        const result = await extractAndMapZipProject(file);
        const nextFiles: ProjectFiles = replaceWorkspace
          ? result.files
          : {
              ...files,
              ...result.files,
            };

        if (!projectName.trim() && result.projectNameGuess) {
          setProjectName(result.projectNameGuess);
        }

        const topLevelFolders = result.folders.filter((f) => !f.includes('/'));
        const nextExpanded: Record<string, boolean> = {};
        for (const rootFolder of topLevelFolders) {
          nextExpanded[rootFolder] = true;
        }
        const primaryParts = result.primaryFile.split('/').filter(Boolean);
        for (let i = 1; i < primaryParts.length; i += 1) {
          nextExpanded[primaryParts.slice(0, i).join('/')] = true;
        }

        const initialTabs = Array.from(
          new Set([
            result.primaryFile,
            ...result.entries
              .filter((e) => !e.isBinaryImage)
              .slice(0, 5)
              .map((e) => e.filename),
          ])
        );

        setFiles(nextFiles);
        setVirtualFolders((prev) =>
          replaceWorkspace
            ? result.folders
            : Array.from(new Set([...prev, ...result.folders]))
        );
        setExpandedFolders((prev) =>
          replaceWorkspace ? nextExpanded : { ...prev, ...nextExpanded }
        );
        setExplorerFilterQuery('');
        setOpenTabs(initialTabs);
        setActiveFile(result.primaryFile);
        setLastAutoSplitResult({
          files: result.files,
          entries: result.entries.map((entry) => ({
            filename: entry.filename,
            content: result.files[entry.filename] ?? '',
            languageId: entry.languageId,
            languageLabel: entry.languageLabel,
            shortBadge: entry.shortBadge,
            detectionSource: 'extension',
          })),
          detectedLanguages: result.detectedLanguages,
          primaryFile: result.primaryFile,
          unclassifiedFile: null,
          wasSplit: result.entries.length > 1,
          summaryMessage: result.summaryMessage,
        });
        setImportSplitModalOpen(false);
        setPreviewHtml(buildPreviewHtml(nextFiles));
        setIframeKey((k) => k + 1);
        setActiveNav('Code Editor');
        setErrorNotice(null);
        setStatusNotice(result.summaryMessage);
        notify('success', '.ZIP Project Imported', result.summaryMessage);
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : `Unable to extract "${file.name}".`;
        notify('error', '.ZIP Import Failed', msg);
      } finally {
        setZipImporting(false);
      }
    },
    [files, projectName, buildPreviewHtml, notify]
  );

  const handleImportSingleFileObject = useCallback(
    async (file: File, replaceWorkspace = false) => {
      if (
        file.name.toLowerCase().endsWith('.zip') ||
        file.type === 'application/zip' ||
        file.type === 'application/x-zip-compressed'
      ) {
        await handleImportZipFileObject(file, replaceWorkspace);
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        notify(
          'error',
          'File Too Large',
          `"${file.name}" is ${(file.size / (1024 * 1024)).toFixed(1)} MB. Max supported size is 2 MB.`
        );
        return;
      }
      try {
        const text = await file.text();
        applyCombinedImportContent(text, file.name, { replaceWorkspace });
      } catch (err: unknown) {
        notify(
          'error',
          'Import Failed',
          err instanceof Error ? err.message : `Unable to read "${file.name}".`
        );
      }
    },
    [applyCombinedImportContent, handleImportZipFileObject, notify]
  );

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleImportSingleFileObject(file, false);
  };

  const handleZipInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await handleImportZipFileObject(file, importReplaceWorkspace);
  };

  const handleWorkspaceDrop = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverEditor(false);
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    await handleImportSingleFileObject(file, false);
  };

  const handleApplyPasteSplit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!importPasteText.trim()) {
      notify('warning', 'Nothing to Split', 'Paste combined code or choose a file first.');
      return;
    }
    applyCombinedImportContent(
      importPasteText,
      importPasteFilename.trim() || 'combined-bundle.txt',
      { replaceWorkspace: importReplaceWorkspace }
    );
    setImportSplitModalOpen(false);
    setImportPasteText('');
  };

  const handleUsageFromServer = useCallback(
    (usageObj: ServerUsageSnapshot) => {
      setServerUsageSnapshot(usageObj);
      if (!firebaseUser && usageObj.period === 'session') {
        setGuestGenerationsUsed((prev) => {
          const nextUsed = Math.max(prev, Number(usageObj.used || 0));
          persistGuestSessionUsage(nextUsed);
          return nextUsed;
        });
      }
    },
    [firebaseUser]
  );

  const getActiveClientCooldowns = useCallback((): Partial<
    Record<AiProvider, { untilMs: number; reason: string }>
  > => {
    const now = Date.now();
    const active: Partial<Record<AiProvider, { untilMs: number; reason: string }>> = {};
    (Object.keys(providerCooldownsRef.current) as AiProvider[]).forEach((prov) => {
      const entry = providerCooldownsRef.current[prov];
      if (entry && entry.untilMs > now) {
        active[prov] = entry;
      } else {
        delete providerCooldownsRef.current[prov];
      }
    });
    return active;
  }, []);

  const markClientProviderQuotaCooldown = useCallback((provider: AiProvider, reason: string) => {
    providerCooldownsRef.current[provider] = {
      untilMs: Date.now() + 90_000,
      reason: reason.slice(0, 180),
    };
  }, []);

  const clearClientProviderQuotaCooldown = useCallback((provider: AiProvider) => {
    delete providerCooldownsRef.current[provider];
  }, []);

  const buildClientProviderKeysPayload = useCallback((): Partial<
    Record<'gemini' | 'groq' | 'cerebras' | 'deepseek' | 'openrouter', string>
  > | undefined => {
    const out: Partial<Record<'gemini' | 'groq' | 'cerebras' | 'deepseek' | 'openrouter', string>> = {};
    if (keys.geminiKey.trim()) out.gemini = keys.geminiKey.trim();
    if (keys.groqKey.trim()) out.groq = keys.groqKey.trim();
    if (keys.cerebrasKey.trim()) out.cerebras = keys.cerebrasKey.trim();
    if (keys.deepseekKey.trim()) out.deepseek = keys.deepseekKey.trim();
    if (keys.openrouterKey.trim()) out.openrouter = keys.openrouterKey.trim();
    return Object.keys(out).length > 0 ? out : undefined;
  }, [keys.geminiKey, keys.groqKey, keys.cerebrasKey, keys.deepseekKey, keys.openrouterKey]);

  const buildEnabledProvidersPayload = useCallback(
    () => ({
      gemini: keys.geminiEnabled,
      groq: keys.groqEnabled,
      cerebras: keys.cerebrasEnabled,
      deepseek: keys.deepseekEnabled,
      openrouter: keys.openrouterEnabled,
      pollinations: keys.pollinationsEnabled,
    }),
    [
      keys.geminiEnabled,
      keys.groqEnabled,
      keys.cerebrasEnabled,
      keys.deepseekEnabled,
      keys.openrouterEnabled,
      keys.pollinationsEnabled,
    ]
  );

  const buildProviderModelsPayload = useCallback(
    () => ({
      gemini: keys.geminiModel.trim() || DEFAULT_GEMINI_MODEL,
      groq: keys.groqModel.trim() || DEFAULT_GROQ_MODEL,
      cerebras: keys.cerebrasModel.trim() || DEFAULT_CEREBRAS_MODEL,
      deepseek: keys.deepseekModel.trim() || DEFAULT_DEEPSEEK_MODEL,
      openrouter: keys.openrouterModel.trim() || DEFAULT_OPENROUTER_MODEL,
      pollinations: DEFAULT_POLLINATIONS_MODEL,
    }),
    [keys.geminiModel, keys.groqModel, keys.cerebrasModel, keys.deepseekModel, keys.openrouterModel]
  );

  const buildCustomAiKeysPayload = useCallback((): CustomApiKeyEntry[] | undefined => {
    const active = normalizeCustomApiKeysList(keys.customApiKeys).filter(
      (entry) =>
        entry.enabled &&
        entry.useForAiFallback &&
        entry.providerType !== 'custom-service' &&
        Boolean(entry.apiKey.trim())
    );
    return active.length > 0 ? active : undefined;
  }, [keys.customApiKeys]);

  const invokeSingleProvider = async (
    provider: AiProvider,
    instruction: string,
    mode: 'create' | 'refine',
    targetPlatform: PlatformTarget,
    backendOverride?: BackendDatabaseTarget,
    presetOverride?: GeneratorPreset,
    packageIdOverride?: string
  ): Promise<{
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
  }> => {
    if (!isProviderEnabledHelper(provider, keys)) {
      throw new Error(`${AI_PROVIDER_LABELS[provider]} is disabled in Settings.`);
    }

    const activeBackend = backendOverride ?? keys.backendDatabase;
    const activePreset = presetOverride ?? generatorPreset;
    const activePackageId =
      sanitizeAndroidPackageId(packageIdOverride ?? capacitorPackageId) || undefined;

    if (provider === 'puter') {
      const puterResult = await generateWithPuterJs({
        instruction,
        mode,
        platform: targetPlatform,
        generatorPreset: activePreset,
        capacitorPackageId: activePackageId,
        backendDatabase: activeBackend,
        currentCode: mode === 'refine' ? bundledHtml : undefined,
        existingIndexHtml: mode === 'refine' ? files['index.html'] : undefined,
        existingCss: mode === 'refine' ? files['style.css'] : undefined,
        existingJs: mode === 'refine' ? files['script.js'] : undefined,
        existingManifest: mode === 'refine' ? files['manifest.json'] : undefined,
        model: DEFAULT_PUTER_MODEL,
        timeoutMs: CLOUD_STALL_TIMEOUT_MS,
        onProgress: (info) =>
          setAiProgress({
            provider: 'puter',
            model: info.model,
            stage: info.stage,
            charsReceived: info.charsReceived,
            elapsedMs: info.elapsedMs,
            ...(info.note ? { note: info.note } : {}),
          }),
      });
      return {
        code: puterResult.code,
        files: puterResult.files,
        ...(puterResult.appName ? { appName: puterResult.appName } : {}),
        ...(puterResult.packageId ? { packageId: puterResult.packageId } : {}),
        model: puterResult.model,
        provider: 'puter',
        recoveredNonStreaming: false,
      };
    }

    const clientApiKey =
      provider === 'groq'
        ? keys.groqKey.trim()
        : provider === 'cerebras'
          ? keys.cerebrasKey.trim()
          : provider === 'deepseek'
            ? keys.deepseekKey.trim()
            : provider === 'openrouter'
              ? keys.openrouterKey.trim()
              : provider === 'gemini'
                ? keys.geminiKey.trim()
                : '';

    const hasServerEnv =
      provider === 'pollinations'
        ? true
        : provider === 'groq'
          ? serverEnvProviders.groq
          : provider === 'cerebras'
            ? serverEnvProviders.cerebras
            : provider === 'deepseek'
              ? serverEnvProviders.deepseek
              : provider === 'openrouter'
                ? serverEnvProviders.openrouter
                : serverEnvProviders.gemini;

    const customApiKeysPayload = buildCustomAiKeysPayload();
    const hasCustomProviderKey =
      hasCustomAiKeyForProvider(provider, keys) ||
      Boolean(
        provider === 'openrouter' &&
          customApiKeysPayload?.some((entry) => entry.providerType === 'openai-compatible')
      );

    if (provider !== 'pollinations' && !clientApiKey && !hasServerEnv && !hasCustomProviderKey) {
      throw new Error(
        `${AI_PROVIDER_LABELS[provider]} key is not set. Add a free-tier key in Settings or rely on zero-key cloud fallback.`
      );
    }

    const currentProjectPayload =
      mode === 'refine'
        ? {
            'index.html': files['index.html'] || '',
            'style.css': files['style.css'] || '',
            'script.js': files['script.js'] || '',
            'manifest.json': files['manifest.json'] || '',
          }
        : undefined;

    const idToken =
      firebaseBundle && firebaseUser
        ? await getFirebaseIdToken(firebaseBundle).catch(() => null)
        : null;
    const providerKeysPayload = buildClientProviderKeysPayload();
    const enabledProvidersPayload = buildEnabledProvidersPayload();
    const modelsPayload = buildProviderModelsPayload();

    const invokeServerForCandidate = () =>
      requestServerAiGeneration({
        idToken,
        requestedProvider: provider,
        fallbackModelLabel: getProviderModelLabel(provider),
        mode,
        existingIndexHtml: files['index.html'],
        existingCss: files['style.css'],
        existingJs: files['script.js'],
        existingManifest: files['manifest.json'],
        ensureMobileViewport:
          activePreset === 'capacitor-android' || activePreset === 'app-builder',
        onProgress: setAiProgress,
        onUsage: handleUsageFromServer,
        payload: {
          prompt: instruction,
          platform: targetPlatform,
          generatorPreset: activePreset,
          ...(activePackageId ? { capacitorPackageId: activePackageId } : {}),
          backendDatabase: activeBackend,
          currentCode: mode === 'refine' ? bundledHtml : undefined,
          currentFiles: currentProjectPayload,
          mode,
          provider,
          model: getProviderModelLabel(provider),
          autoFallback: false,
          fallbackProvider: keys.fallbackProvider,
          ...(idToken ? { firebaseIdToken: idToken } : {}),
          ...(keys.firebaseConfig.apiKey.trim()
            ? { firebaseApiKey: keys.firebaseConfig.apiKey.trim() }
            : {}),
          ...(keys.firebaseConfig.projectId.trim()
            ? { firebaseProjectId: keys.firebaseConfig.projectId.trim() }
            : {}),
          ...(keys.firebaseConfig.firestoreDatabaseId?.trim()
            ? { firestoreDatabaseId: keys.firebaseConfig.firestoreDatabaseId.trim() }
            : {}),
          ...(clientApiKey ? { apiKey: clientApiKey } : {}),
          ...(providerKeysPayload ? { providerKeys: providerKeysPayload } : {}),
          ...(customApiKeysPayload ? { customApiKeys: customApiKeysPayload } : {}),
          enabledProviders: enabledProvidersPayload,
          models: modelsPayload,
        },
      });

    if (provider === 'pollinations') {
      try {
        return await invokeServerForCandidate();
      } catch (serverErr: unknown) {
        const directRes = await generateWithPollinationsClient({
          instruction,
          mode,
          platform: targetPlatform,
          generatorPreset: activePreset,
          capacitorPackageId: activePackageId,
          backendDatabase: activeBackend,
          currentCode: mode === 'refine' ? bundledHtml : undefined,
          existingIndexHtml: mode === 'refine' ? files['index.html'] : undefined,
          existingCss: mode === 'refine' ? files['style.css'] : undefined,
          existingJs: mode === 'refine' ? files['script.js'] : undefined,
          existingManifest: mode === 'refine' ? files['manifest.json'] : undefined,
          model: DEFAULT_POLLINATIONS_MODEL,
          timeoutMs: CLOUD_STALL_TIMEOUT_MS,
          onProgress: (info) =>
            setAiProgress({
              provider: 'pollinations',
              model: info.model,
              stage: info.stage,
              charsReceived: info.charsReceived,
              elapsedMs: info.elapsedMs,
              ...(info.note ? { note: info.note } : {}),
            }),
        }).catch(() => {
          throw serverErr;
        });
        return {
          code: directRes.code,
          files: directRes.files,
          ...(directRes.appName ? { appName: directRes.appName } : {}),
          ...(directRes.packageId ? { packageId: directRes.packageId } : {}),
          model: directRes.model,
          provider: 'pollinations',
          recoveredNonStreaming: false,
        };
      }
    }

    return invokeServerForCandidate();
  };

  const invokeSharedServerFallback = async (
    instruction: string,
    mode: 'create' | 'refine',
    targetPlatform: PlatformTarget,
    backendOverride?: BackendDatabaseTarget,
    presetOverride?: GeneratorPreset,
    packageIdOverride?: string
  ): Promise<{
    code: string;
    files?: Partial<GeneratedProjectFiles>;
    appName?: string;
    packageId?: string;
    model: string;
    provider: AiProvider;
    recoveredNonStreaming?: boolean;
    attempts?: ProviderAttemptRecord[];
    usage?: ServerUsageSnapshot;
  }> => {
    const activeBackend = backendOverride ?? keys.backendDatabase;
    const activePreset = presetOverride ?? generatorPreset;
    const activePackageId =
      sanitizeAndroidPackageId(packageIdOverride ?? capacitorPackageId) || undefined;
    if (!firebaseBundle || !firebaseUser) {
      throw new Error('Sign in with Firebase Auth to use the shared admin fallback quota.');
    }
    const idToken = await getFirebaseIdToken(firebaseBundle);
    if (!idToken) {
      throw new Error('Unable to obtain a Firebase ID token for shared fallback verification.');
    }
    const currentProjectPayload =
      mode === 'refine'
        ? {
            'index.html': files['index.html'] || '',
            'style.css': files['style.css'] || '',
            'script.js': files['script.js'] || '',
            'manifest.json': files['manifest.json'] || '',
          }
        : undefined;

    return requestServerAiGeneration({
      idToken,
      requestedProvider: serverFallbackStatus.provider,
      fallbackModelLabel: serverFallbackStatus.model || 'shared-fallback',
      mode,
      existingIndexHtml: files['index.html'],
      existingCss: files['style.css'],
      existingJs: files['script.js'],
      existingManifest: files['manifest.json'],
      ensureMobileViewport:
        activePreset === 'capacitor-android' || activePreset === 'app-builder',
      isSharedFallback: true,
      onProgress: setAiProgress,
      onUsage: handleUsageFromServer,
      payload: {
        prompt: instruction,
        platform: targetPlatform,
        generatorPreset: activePreset,
        ...(activePackageId ? { capacitorPackageId: activePackageId } : {}),
        backendDatabase: activeBackend,
        currentCode: mode === 'refine' ? bundledHtml : undefined,
        currentFiles: currentProjectPayload,
        mode,
        useSharedFallback: true,
        firebaseIdToken: idToken,
        firebaseApiKey: keys.firebaseConfig.apiKey.trim(),
        ...(keys.firebaseConfig.projectId.trim()
          ? { firebaseProjectId: keys.firebaseConfig.projectId.trim() }
          : {}),
        ...(keys.firebaseConfig.firestoreDatabaseId?.trim()
          ? { firestoreDatabaseId: keys.firebaseConfig.firestoreDatabaseId.trim() }
          : {}),
      },
    });
  };

  const recordSuccessfulGenerationUsage = async (serverUsage?: ServerUsageSnapshot) => {
    if (serverUsage) {
      setServerUsageSnapshot(serverUsage);
      if (!firebaseUser && serverUsage.period === 'session') {
        const nextGuestUsed = Math.max(guestGenerationsUsed, Number(serverUsage.used || 0));
        setGuestGenerationsUsed(nextGuestUsed);
        persistGuestSessionUsage(nextGuestUsed);
      }
    } else if (!firebaseUser) {
      setGuestGenerationsUsed((prev) => {
        const next = prev + 1;
        persistGuestSessionUsage(next);
        return next;
      });
    }

    if (firebaseBundle) {
      void recordPlatformMetric(firebaseBundle, 'aiGenerations', 1);
      if (firebaseUser) {
        const todayKey = getTodayQuotaDateKey();
        const baseUsed = Math.max(
          currentUserProfile?.quotaDate === todayKey ? currentUserProfile.dailyGenerationsUsed : 0,
          serverUsage?.period === 'daily' ? Math.max(0, serverUsage.used - 1) : 0
        );
        const nextUsed = await incrementUserDailyGeneration(
          firebaseBundle,
          firebaseUser.uid,
          baseUsed,
          currentUserProfile?.quotaDate
        );
        const resolvedUsed =
          serverUsage?.period === 'daily' ? Math.max(nextUsed, serverUsage.used) : nextUsed;
        setCurrentUserProfile((prev) =>
          prev ? { ...prev, dailyGenerationsUsed: resolvedUsed, quotaDate: todayKey } : prev
        );
      }
    }
  };

  const mergeProviderAttempts = (
    base: ProviderAttemptRecord[],
    incoming?: ProviderAttemptRecord[]
  ): ProviderAttemptRecord[] => {
    if (!incoming || incoming.length === 0) return base;
    const byProvider = new Map<AiProvider, ProviderAttemptRecord>();
    for (const item of base) {
      byProvider.set(item.provider, item);
    }
    for (const item of incoming) {
      const prev = byProvider.get(item.provider);
      // Prefer real execution outcomes over 'skipped'
      if (!prev || prev.outcome === 'skipped' || item.outcome !== 'skipped') {
        byProvider.set(item.provider, item);
      }
    }
    return Array.from(byProvider.values());
  };

  const callAiBackend = async (
    instruction: string,
    mode: 'create' | 'refine',
    targetPlatform: PlatformTarget,
    backendOverride?: BackendDatabaseTarget,
    presetOverride?: GeneratorPreset,
    packageIdOverride?: string
  ): Promise<{
    code: string;
    files?: Partial<GeneratedProjectFiles>;
    appName?: string;
    packageId?: string;
    model: string;
    provider: AiProvider;
    usage?: ServerUsageSnapshot;
    fallbackUsed: boolean;
    recoveredNonStreaming: boolean;
    primaryProvider: AiProvider;
    attempts: ProviderAttemptRecord[];
  }> => {
    if (currentUserProfile?.blocked) {
      throw new Error(
        'Your NEXORA account has been blocked by an administrator. Contact support for access.'
      );
    }

    if (!isAdminUser && usageDisplay.exhausted) {
      if (firebaseUser) {
        const planLabel = (currentUserProfile?.plan ?? 'free').toUpperCase();
        throw new Error(
          `Daily generation quota reached (${usageDisplay.used}/${usageDisplay.limit} on ${planLabel} plan). Request a Pro upgrade from Admin or try again tomorrow.`
        );
      }
      throw new Error(
        `Guest session generation limit reached (${usageDisplay.used}/${usageDisplay.limit} credits used this session). Sign in for higher daily limits.`
      );
    }

    const primaryProvider = keys.aiProvider;
    const plan = getFallbackPlanHelper(keys, {
      isAdminUser,
      serverEnvProviders,
      temporarilyUnavailable: getActiveClientCooldowns(),
    });
    const customApiKeysPayload = buildCustomAiKeysPayload();
    const hasCustomEndpointKey = Boolean(
      customApiKeysPayload?.some(
        (entry) => entry.providerType === 'openai-compatible' && Boolean(entry.endpointUrl.trim())
      )
    );
    const queue =
      plan.runnable.length === 0 && hasCustomEndpointKey ? (['openrouter'] as AiProvider[]) : plan.runnable;

    if (queue.length === 0 && !canUseSharedFallback) {
      throw new Error(
        `${AI_PROVIDER_LABELS[primaryProvider]} is not ready and no cloud fallback providers are enabled. Open Settings to enable Puter.js/Pollinations or add a free API key.`
      );
    }

    let attempts: ProviderAttemptRecord[] = plan.skipped.map((item) => ({
      provider: item.provider,
      model: item.model,
      ok: false,
      outcome: 'skipped',
      reason: item.reason,
    }));
    const triedProviders = new Set<AiProvider>();
    const actionKind = mode === 'refine' ? 'refine-code' : 'generate';

    for (let i = 0; i < queue.length; i++) {
      const candidate = queue[i];
      if (triedProviders.has(candidate)) continue;
      triedProviders.add(candidate);
      const started = Date.now();

      try {
        const res = await invokeSingleProvider(
          candidate,
          instruction,
          mode,
          targetPlatform,
          backendOverride,
          presetOverride,
          packageIdOverride
        );
        clearClientProviderQuotaCooldown(res.provider);
        if (res.attempts && res.attempts.length > 0) {
          attempts = mergeProviderAttempts(attempts, res.attempts);
        } else {
          attempts = mergeProviderAttempts(attempts, [
            {
              provider: res.provider,
              model: res.model,
              ok: true,
              outcome: 'succeeded',
              recoveredNonStreaming: Boolean(res.recoveredNonStreaming),
              durationMs: Date.now() - started,
              reason: res.recoveredNonStreaming
                ? 'Succeeded (non-streaming recovery)'
                : 'Succeeded',
            },
          ]);
        }

        const fallbackUsed = res.provider !== primaryProvider;
        const recoveredNonStreaming = Boolean(res.recoveredNonStreaming);
        if (fallbackUsed) {
          const failedAttempt = attempts.find(
            (a) => a.provider === primaryProvider && !a.ok
          );
          const primaryReason = failedAttempt?.reason || 'Unavailable';
          setLastRoutingNotice(
            `Auto-Fallback: ${AI_PROVIDER_SHORT_LABELS[primaryProvider]} (${primaryReason.slice(0, 48)}) -> ${AI_PROVIDER_SHORT_LABELS[res.provider]} (${res.model})${recoveredNonStreaming ? ' [Non-streaming recovery]' : ''}`
          );
        } else if (recoveredNonStreaming) {
          setLastRoutingNotice(
            `Stream stalled on ${AI_PROVIDER_SHORT_LABELS[res.provider]} — recovered cleanly via non-streaming completion.`
          );
        } else {
          setLastRoutingNotice(null);
        }

        setLastProviderRun({
          action: actionKind,
          attempts,
          fallbackUsed,
          recoveredNonStreaming,
          failed: false,
        });

        return {
          ...res,
          fallbackUsed,
          recoveredNonStreaming,
          primaryProvider,
          attempts,
        };
      } catch (err: unknown) {
        const errObj = err instanceof AiRequestError ? err : null;
        if (errObj?.attempts && errObj.attempts.length > 0) {
          attempts = mergeProviderAttempts(attempts, errObj.attempts);
          for (const a of errObj.attempts) {
            if (!a.ok) {
              triedProviders.add(a.provider);
            }
            if (a.outcome === 'quota') {
              markClientProviderQuotaCooldown(
                a.provider,
                a.reason || 'Quota or rate limit (429)'
              );
            }
          }
        } else {
          const classified = classifyProviderError(err, errObj?.statusCode);
          if (classified.outcome === 'quota') {
            markClientProviderQuotaCooldown(candidate, classified.message);
          }
          attempts = mergeProviderAttempts(attempts, [
            {
              provider: candidate,
              model: getProviderModelLabel(candidate),
              ok: false,
              outcome: classified.outcome,
              statusCode: classified.statusCode,
              durationMs: Date.now() - started,
              reason: classified.message,
            },
          ]);
        }

        const remainingNext = queue.slice(i + 1).find((p) => !triedProviders.has(p));
        if (remainingNext) {
          const reason = err instanceof Error ? err.message : 'Request failed';
          notify(
            'warning',
            `Switching to ${AI_PROVIDER_SHORT_LABELS[remainingNext]}`,
            `${AI_PROVIDER_SHORT_LABELS[candidate]} failed (${reason.slice(0, 90)}). Falling back automatically...`
          );
        }
      }
    }

    if (canUseSharedFallback) {
      try {
        notify(
          'warning',
          'Using Admin Shared Fallback',
          `Routing prompt via shared ${AI_PROVIDER_SHORT_LABELS[serverFallbackStatus.provider]} quota...`
        );
        const sharedRes = await invokeSharedServerFallback(
          instruction,
          mode,
          targetPlatform,
          backendOverride,
          presetOverride,
          packageIdOverride
        );
        attempts = mergeProviderAttempts(attempts, [
          {
            provider: sharedRes.provider,
            model: sharedRes.model,
            ok: true,
            outcome: 'succeeded',
            recoveredNonStreaming: Boolean(sharedRes.recoveredNonStreaming),
            reason: 'Succeeded (Admin Shared Fallback)',
          },
        ]);
        setLastRoutingNotice(
          `Admin Shared Fallback -> ${AI_PROVIDER_SHORT_LABELS[sharedRes.provider]} (${sharedRes.model})`
        );
        setLastProviderRun({
          action: actionKind,
          attempts,
          fallbackUsed: true,
          recoveredNonStreaming: Boolean(sharedRes.recoveredNonStreaming),
          failed: false,
        });
        return {
          ...sharedRes,
          fallbackUsed: true,
          recoveredNonStreaming: Boolean(sharedRes.recoveredNonStreaming),
          primaryProvider,
          attempts,
        };
      } catch (sharedErr: unknown) {
        const classified = classifyProviderError(sharedErr);
        attempts = mergeProviderAttempts(attempts, [
          {
            provider: serverFallbackStatus.provider,
            model: serverFallbackStatus.model,
            ok: false,
            outcome: classified.outcome,
            reason: `Shared: ${classified.message}`,
          },
        ]);
      }
    }

    const summary = attempts
      .filter((a) => a.outcome !== 'skipped')
      .map((a) => `${AI_PROVIDER_SHORT_LABELS[a.provider]}: ${a.reason || 'Failed'}`)
      .join(' | ');
    const finalMsg =
      attempts.filter((a) => a.outcome !== 'skipped').length > 1
        ? `All configured providers failed (${summary}). Your prompt is preserved.`
        : attempts.find((a) => a.outcome !== 'skipped')?.reason ||
          attempts[0]?.reason ||
          'AI generation failed.';

    setLastProviderRun({
      action: actionKind,
      attempts,
      fallbackUsed: false,
      recoveredNonStreaming: false,
      failed: true,
      failedReason: finalMsg,
      preservedPrompt: prompt,
    });

    throw new Error(finalMsg);
  };

  const applyGeneratedHtmlToWorkspace = (
    generated:
      | string
      | {
          code: string;
          files?: Partial<GeneratedProjectFiles>;
          appName?: string;
          packageId?: string;
        },
    preserveExtraFiles: boolean,
    backendTarget: BackendDatabaseTarget = keys.backendDatabase,
    customProjectTitle?: string,
    overridePackageId?: string,
    activePresetOverride?: GeneratorPreset
  ) => {
    const htmlCode = typeof generated === 'string' ? generated : generated.code;
    const structured = typeof generated === 'string' ? undefined : generated.files;
    const generatedAppName =
      typeof generated === 'string' ? '' : (generated.appName?.trim() || '');
    const generatedPackageId =
      typeof generated === 'string'
        ? ''
        : sanitizeAndroidPackageId(generated.packageId || overridePackageId || '');
    const structuredIndex = structured?.['index.html']?.trim() || '';
    const structuredCss = structured?.['style.css']?.trim() || '';
    const structuredJs = structured?.['script.js']?.trim() || '';
    const structuredManifest = structured?.['manifest.json']?.trim() || '';

    let split: ProjectFiles;
    if (structuredIndex) {
      const hasInlineStyleOrScript =
        /<style\b/i.test(structuredIndex) ||
        /<script\b(?![^>]*\bsrc\s*=)[^>]*>/i.test(structuredIndex);
      if (hasInlineStyleOrScript && !structuredCss && !structuredJs) {
        split = splitHtmlToProjectFiles(
          structuredIndex,
          structuredManifest || files['manifest.json']
        );
      } else {
        let nextIndex = structuredIndex;
        const resolvedCss =
          structuredCss ||
          (preserveExtraFiles ? files['style.css']?.trim() || '' : '') ||
          '/* Global styles */\nbody {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n';
        const resolvedJs =
          structuredJs ||
          (preserveExtraFiles ? files['script.js']?.trim() || '' : '') ||
          '// Application logic\nconsole.log("NEXORA app initialized");\n';
        const fallbackFromSplit = splitHtmlToProjectFiles(
          structuredIndex,
          structuredManifest || files['manifest.json']
        );
        const resolvedManifest =
          structuredManifest ||
          (preserveExtraFiles ? files['manifest.json']?.trim() || '' : '') ||
          fallbackFromSplit['manifest.json'];

        if (
          resolvedCss &&
          !/href\s*=\s*["'](?:\.\/)?style\.css["']/i.test(nextIndex)
        ) {
          if (/<\/head>/i.test(nextIndex)) {
            nextIndex = nextIndex.replace(
              /<\/head>/i,
              '  <link rel="stylesheet" href="./style.css" />\n</head>'
            );
          }
        }
        if (
          resolvedJs &&
          !/src\s*=\s*["'](?:\.\/)?script\.js["']/i.test(nextIndex)
        ) {
          if (/<\/body>/i.test(nextIndex)) {
            nextIndex = nextIndex.replace(
              /<\/body>/i,
              '  <script src="./script.js"></script>\n</body>'
            );
          }
        }

        split = {
          'index.html': nextIndex,
          'style.css': resolvedCss,
          'script.js': resolvedJs,
          'manifest.json': resolvedManifest,
        };
      }
    } else {
      split = splitHtmlToProjectFiles(htmlCode, files['manifest.json']);
    }

    const explicitTitle = customProjectTitle?.trim() || generatedAppName;
    if (explicitTitle) {
      const safeTitleText = explicitTitle
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      if (/<title[^>]*>[\s\S]*?<\/title>/i.test(split['index.html'])) {
        split['index.html'] = split['index.html'].replace(
          /<title[^>]*>[\s\S]*?<\/title>/i,
          `<title>${safeTitleText}</title>`
        );
      } else if (/<\/head>/i.test(split['index.html'])) {
        split['index.html'] = split['index.html'].replace(
          /<\/head>/i,
          `  <title>${safeTitleText}</title>\n</head>`
        );
      }
      try {
        const parsedManifest = JSON.parse(split['manifest.json'] || '{}');
        if (parsedManifest && typeof parsedManifest === 'object' && !Array.isArray(parsedManifest)) {
          parsedManifest.name = explicitTitle;
          parsedManifest.short_name = explicitTitle.slice(0, 18);
          split['manifest.json'] = JSON.stringify(parsedManifest, null, 2);
        }
      } catch {
        // Keep generated manifest.json as-is if non-JSON
      }
    }

    if (backendTarget !== 'none') {
      split['script.js'] = injectBackendSdkIntoScriptJs(split['script.js'] || '', {
        backend: backendTarget,
        firebaseConfig: keys.firebaseConfig,
        supabaseConfig: keys.supabaseConfig,
      });
    }

    // Include any additional multi-language files produced by AI (.py, .ts, .tsx, .java, .c, .cpp, .php, .sql, .yml, .md, etc.)
    const structuredExtras: ProjectFiles = {};
    if (structured) {
      for (const [k, v] of Object.entries(structured)) {
        if (!CORE_FILES.has(k) && typeof v === 'string' && v.trim()) {
          structuredExtras[k] = v;
        }
      }
    }

    let nextFiles: ProjectFiles = { ...split, ...structuredExtras };
    if (preserveExtraFiles) {
      const extras: ProjectFiles = {};
      for (const [k, v] of Object.entries(files)) {
        if (!CORE_FILES.has(k)) extras[k] = v;
      }
      nextFiles = { ...extras, ...split, ...structuredExtras };
    }

    const resolvedPreset = activePresetOverride ?? generatorPreset;
    if (
      (resolvedPreset === 'app-builder' || resolvedPreset === 'capacitor-android') &&
      !nextFiles['capacitor.config.json']
    ) {
      const capAppName =
        explicitTitle || projectName.trim() || extractAppTitleFromFiles(nextFiles, 'NexoraApp');
      const capAppId =
        generatedPackageId ||
        sanitizeAndroidPackageId(capacitorPackageId) ||
        buildAndroidPackageIdFromAppName(capAppName);
      nextFiles['capacitor.config.json'] = JSON.stringify(
        {
          appId: capAppId,
          appName: capAppName,
          webDir: 'www',
          bundledWebRuntime: false,
          android: {
            allowMixedContent: true,
          },
        },
        null,
        2
      );
    }

    if (resolvedPreset === 'offline-pwa' || Boolean((nextFiles['service-worker.js'] || '').trim())) {
      nextFiles = ensureOfflineAppProjectFiles(nextFiles, {
        appName: explicitTitle || generatedAppName || projectName.trim() || 'NEXORA Offline App',
        prompt,
        forceInjectRuntime: true,
        includeIcons: true,
      });
    } else {
      nextFiles = sanitizeProjectFilesForHttps(nextFiles, {
        appName: explicitTitle || generatedAppName || projectName.trim() || 'NEXORA App',
      });
    }

    const applyGuard = validateProjectFilesBeforeApply(nextFiles, {
      mode: preserveExtraFiles ? 'refine' : 'create',
    });
    if (!applyGuard.valid) {
      throw new Error(
        applyGuard.reason ||
          'Generated output was empty or truncated. Existing workspace code was preserved.'
      );
    }

    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    if (!customProjectTitle?.trim() && generatedAppName) {
      setProjectName(generatedAppName);
    }
    if (generatedPackageId) {
      setCapacitorPackageId(generatedPackageId);
    } else if (!preserveExtraFiles && explicitTitle) {
      setCapacitorPackageId(buildAndroidPackageIdFromAppName(explicitTitle));
    }
    setFiles(nextFiles);
    const firstExtraKey = Object.keys(structuredExtras)[0];
    if (!nextFiles[activeFile]) {
      setActiveFile(firstExtraKey || 'index.html');
    }
    const freshBundle = buildPreviewHtml(nextFiles);
    setPreviewHtml(freshBundle);
    setIframeKey((k) => k + 1);
  };

  const handleGenerateApp = async (
    customPrompt?: string,
    customPlatform?: PlatformTarget,
    customBackendDatabase?: BackendDatabaseTarget,
    customProjectTitle?: string,
    customGeneratorPreset?: GeneratorPreset,
    customPackageId?: string
  ) => {
    const rawPrompt = (customPrompt ?? prompt).trim();
    const targetPlatform = customPlatform ?? platform;
    const targetPreset = customGeneratorPreset ?? generatorPreset;
    const targetBackend = customBackendDatabase ?? keys.backendDatabase;
    const effectiveTitle = (customProjectTitle ?? '').trim();
    const effectivePackageId =
      sanitizeAndroidPackageId(customPackageId ?? capacitorPackageId) || undefined;

    if (!rawPrompt) {
      if (targetPreset === 'spatial-3d-8d') {
        handleBuildInstantSpatialScene({ customTitle: effectiveTitle || undefined });
        return;
      }
      if (targetPreset === 'offline-pwa') {
        handleBuildInstantOfflineApp({ customTitle: effectiveTitle || undefined });
        return;
      }
      handleBuildInstantTemplate('notes-planner', effectiveTitle || 'Notes, Tasks & Daily Planner App');
      return;
    }

    if (targetPreset === 'spatial-3d-8d' && !activeApiKey) {
      handleBuildInstantSpatialScene({
        promptHint: rawPrompt,
        customTitle: effectiveTitle || undefined,
      });
      return;
    }

    const aiInstruction =
      customProjectTitle?.trim()
        ? `Project Name: ${customProjectTitle.trim()}\nPlatform Target: ${targetPlatform}\n\n${rawPrompt}`
        : rawPrompt;

    setErrorNotice(null);
    setStatusNotice(null);
    setIsGenerating(true);

    try {
      const result = await callAiBackend(
        aiInstruction,
        'create',
        targetPlatform,
        targetBackend,
        targetPreset,
        effectivePackageId
      );
      applyGeneratedHtmlToWorkspace(
        {
          code: result.code,
          files: result.files,
          appName: result.appName,
          packageId: result.packageId,
        },
        false,
        targetBackend,
        effectiveTitle || undefined,
        effectivePackageId,
        targetPreset
      );
      setActiveCloudProjectId(null);
      setActiveCloudProjectName('');
      void recordSuccessfulGenerationUsage(result.usage);
      const resolvedLabel = effectiveTitle || result.appName || `${targetPlatform} app`;
      const pkgNote = result.packageId ? ` (${result.packageId})` : '';
      const sdkNote =
        targetBackend !== 'none'
          ? ` + injected ${BACKEND_DATABASE_LABELS[targetBackend]} SDK into script.js`
          : '';
      if (result.fallbackUsed) {
        notify(
          'warning',
          `Generated via Backup (${AI_PROVIDER_SHORT_LABELS[result.provider]})`,
          `${AI_PROVIDER_SHORT_LABELS[result.primaryProvider]} failed, so Auto-Fallback built "${resolvedLabel}"${pkgNote} using ${result.model}${sdkNote}.`
        );
      } else {
        notify(
          'success',
          'App Generated',
          `Created "${resolvedLabel}"${pkgNote} (${targetPlatform}) using ${result.model}${sdkNote}.`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate application.';
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'ai',
        title: 'App Generation Failed',
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform: targetPlatform,
      });
      const needsKey =
        msg.toLowerCase().includes('not configured') ||
        msg.toLowerCase().includes('not set') ||
        msg.toLowerCase().includes('disabled');
      notify(
        'error',
        'Generation Failed (Prompt Kept)',
        msg,
        needsKey ? { label: 'Open Settings', onAction: openSettings } : undefined
      );
      if (needsKey) {
        openSettings();
      }
    } finally {
      setIsGenerating(false);
      setAiProgress(null);
    }
  };

  const handleRefineUserPrompt = async () => {
    const rawPrompt = prompt.trim();
    if (!rawPrompt) {
      notify(
        'warning',
        'Prompt Required',
        'Enter an app idea first so AI can expand and structure it.'
      );
      return;
    }
    if (isGenerating || isRefining || isRefiningPrompt) return;

    const preservedOriginal = prompt;
    setErrorNotice(null);
    setStatusNotice(null);
    setIsRefiningPrompt(true);

    const primaryProvider = keys.aiProvider;
    const plan = getFallbackPlanHelper(keys, {
      isAdminUser,
      serverEnvProviders,
      temporarilyUnavailable: getActiveClientCooldowns(),
    });
    let attempts: ProviderAttemptRecord[] = plan.skipped.map((item) => ({
      provider: item.provider,
      model: item.model,
      ok: false,
      outcome: 'skipped',
      reason: item.reason,
    }));

    const applyRefinementSuccess = (res: {
      refinedPrompt: string;
      model: string;
      provider: AiProvider;
      fallbackUsed: boolean;
      recoveredNonStreaming: boolean;
      attempts: ProviderAttemptRecord[];
    }) => {
      setOriginalPromptBackup(preservedOriginal);
      setPrompt(res.refinedPrompt);
      setLastProviderRun({
        action: 'refine-prompt',
        attempts: res.attempts,
        fallbackUsed: res.fallbackUsed,
        recoveredNonStreaming: res.recoveredNonStreaming,
        failed: false,
        preservedPrompt: preservedOriginal,
      });
      const recNote = res.recoveredNonStreaming ? ' (non-streaming recovery)' : '';
      if (res.fallbackUsed) {
        setLastRoutingNotice(
          `Prompt Refined via Fallback -> ${AI_PROVIDER_SHORT_LABELS[res.provider]} (${res.model})${recNote}`
        );
        notify(
          'warning',
          `Prompt Refined via ${AI_PROVIDER_SHORT_LABELS[res.provider]}`,
          `${AI_PROVIDER_SHORT_LABELS[primaryProvider]} was unavailable; refined using ${res.model}${recNote}.`
        );
      } else {
        setStatusNotice(
          `Prompt refined with ${AI_PROVIDER_SHORT_LABELS[res.provider]}${recNote}`
        );
        notify(
          'success',
          'Prompt Refined',
          `Enhanced your prompt using ${AI_PROVIDER_SHORT_LABELS[res.provider]} (${res.model})${recNote}. Click Generate App when ready.`
        );
      }
    };

    try {
      const customApiKeysPayload = buildCustomAiKeysPayload();
      const hasCustomEndpointKey = Boolean(
        customApiKeysPayload?.some(
          (entry) => entry.providerType === 'openai-compatible' && Boolean(entry.endpointUrl.trim())
        )
      );
      const queue =
        plan.runnable.length === 0 && hasCustomEndpointKey ? (['openrouter'] as AiProvider[]) : plan.runnable;
      if (queue.length === 0 && !canUseSharedFallback) {
        throw new Error(
          'No cloud AI provider is enabled right now. Enable Puter.js / Pollinations or add a free API key in Settings.'
        );
      }

      const triedProviders = new Set<AiProvider>();
      const idToken =
        firebaseBundle && firebaseUser
          ? await getFirebaseIdToken(firebaseBundle).catch(() => null)
          : null;
      const providerKeysPayload = buildClientProviderKeysPayload();
      const enabledProvidersPayload = buildEnabledProvidersPayload();
      const modelsPayload = buildProviderModelsPayload();

      for (let i = 0; i < queue.length; i++) {
        const candidate = queue[i];
        if (triedProviders.has(candidate)) continue;
        triedProviders.add(candidate);
        const started = Date.now();

        try {
          if (candidate === 'puter') {
            const puterRefined = await refinePromptWithPuterJs({
              prompt: rawPrompt,
              platform,
              generatorPreset,
              backendDatabase: keys.backendDatabase,
              model: DEFAULT_PUTER_MODEL,
              timeoutMs: CLOUD_STALL_TIMEOUT_MS,
              onProgress: (info) =>
                setAiProgress({
                  provider: 'puter',
                  model: info.model,
                  stage: info.stage,
                  charsReceived: info.charsReceived,
                  elapsedMs: info.elapsedMs,
                  ...(info.note ? { note: info.note } : {}),
                }),
            });
            attempts = mergeProviderAttempts(attempts, [
              {
                provider: 'puter',
                model: puterRefined.model,
                ok: true,
                outcome: 'succeeded',
                recoveredNonStreaming: false,
                durationMs: Date.now() - started,
                reason: 'Succeeded (Zero-Key Online)',
              },
            ]);
            applyRefinementSuccess({
              refinedPrompt: puterRefined.refinedPrompt,
              model: puterRefined.model,
              provider: 'puter',
              fallbackUsed: primaryProvider !== 'puter',
              recoveredNonStreaming: false,
              attempts,
            });
            return;
          }

          const clientApiKey =
            candidate === 'groq'
              ? keys.groqKey.trim()
              : candidate === 'cerebras'
                ? keys.cerebrasKey.trim()
                : candidate === 'deepseek'
                  ? keys.deepseekKey.trim()
                  : candidate === 'openrouter'
                    ? keys.openrouterKey.trim()
                    : candidate === 'gemini'
                      ? keys.geminiKey.trim()
                      : '';

          const invokeServerRefine = () =>
            requestServerPromptRefinement({
              idToken,
              requestedProvider: candidate,
              fallbackModelLabel: getProviderModelLabel(candidate),
              onProgress: setAiProgress,
              payload: {
                prompt: rawPrompt,
                platform,
                generatorPreset,
                backendDatabase: keys.backendDatabase,
                provider: candidate,
                model: getProviderModelLabel(candidate),
                autoFallback: false,
                fallbackProvider: keys.fallbackProvider,
                ...(idToken ? { firebaseIdToken: idToken } : {}),
                ...(keys.firebaseConfig.apiKey.trim()
                  ? { firebaseApiKey: keys.firebaseConfig.apiKey.trim() }
                  : {}),
                ...(keys.firebaseConfig.projectId.trim()
                  ? { firebaseProjectId: keys.firebaseConfig.projectId.trim() }
                  : {}),
                ...(keys.firebaseConfig.firestoreDatabaseId?.trim()
                  ? { firestoreDatabaseId: keys.firebaseConfig.firestoreDatabaseId.trim() }
                  : {}),
                ...(clientApiKey ? { apiKey: clientApiKey } : {}),
                ...(providerKeysPayload ? { providerKeys: providerKeysPayload } : {}),
                ...(customApiKeysPayload ? { customApiKeys: customApiKeysPayload } : {}),
                enabledProviders: enabledProvidersPayload,
                models: modelsPayload,
              },
            });

          if (candidate === 'pollinations') {
            try {
              const serverRefined = await invokeServerRefine();
              clearClientProviderQuotaCooldown(serverRefined.provider);
              attempts = mergeProviderAttempts(attempts, serverRefined.attempts);
              applyRefinementSuccess({
                refinedPrompt: serverRefined.refinedPrompt,
                model: serverRefined.model,
                provider: serverRefined.provider,
                fallbackUsed: serverRefined.provider !== primaryProvider,
                recoveredNonStreaming: serverRefined.recoveredNonStreaming,
                attempts,
              });
              return;
            } catch (serverErr: unknown) {
              const directRefined = await refinePromptWithPollinationsClient({
                prompt: rawPrompt,
                platform,
                generatorPreset,
                backendDatabase: keys.backendDatabase,
                model: DEFAULT_POLLINATIONS_MODEL,
                timeoutMs: CLOUD_STALL_TIMEOUT_MS,
                onProgress: (info) =>
                  setAiProgress({
                    provider: 'pollinations',
                    model: info.model,
                    stage: info.stage,
                    charsReceived: info.charsReceived,
                    elapsedMs: info.elapsedMs,
                    ...(info.note ? { note: info.note } : {}),
                  }),
              }).catch(() => {
                throw serverErr;
              });
              attempts = mergeProviderAttempts(attempts, [
                {
                  provider: 'pollinations',
                  model: directRefined.model,
                  ok: true,
                  outcome: 'succeeded',
                  recoveredNonStreaming: false,
                  durationMs: Date.now() - started,
                  reason: 'Succeeded (Zero-Key Online)',
                },
              ]);
              applyRefinementSuccess({
                refinedPrompt: directRefined.refinedPrompt,
                model: directRefined.model,
                provider: 'pollinations',
                fallbackUsed: primaryProvider !== 'pollinations',
                recoveredNonStreaming: false,
                attempts,
              });
              return;
            }
          }

          const serverRefined = await invokeServerRefine();
          clearClientProviderQuotaCooldown(serverRefined.provider);
          attempts = mergeProviderAttempts(attempts, serverRefined.attempts);
          applyRefinementSuccess({
            refinedPrompt: serverRefined.refinedPrompt,
            model: serverRefined.model,
            provider: serverRefined.provider,
            fallbackUsed: serverRefined.provider !== primaryProvider,
            recoveredNonStreaming: serverRefined.recoveredNonStreaming,
            attempts,
          });
          return;
        } catch (err: unknown) {
          const errObj = err instanceof AiRequestError ? err : null;
          if (errObj?.attempts && errObj.attempts.length > 0) {
            attempts = mergeProviderAttempts(attempts, errObj.attempts);
            for (const a of errObj.attempts) {
              if (!a.ok) {
                triedProviders.add(a.provider);
              }
              if (a.outcome === 'quota') {
                markClientProviderQuotaCooldown(
                  a.provider,
                  a.reason || 'Quota or rate limit (429)'
                );
              }
            }
          } else {
            const classified = classifyProviderError(err, errObj?.statusCode);
            if (classified.outcome === 'quota') {
              markClientProviderQuotaCooldown(candidate, classified.message);
            }
            attempts = mergeProviderAttempts(attempts, [
              {
                provider: candidate,
                model: getProviderModelLabel(candidate),
                ok: false,
                outcome: classified.outcome,
                statusCode: classified.statusCode,
                durationMs: Date.now() - started,
                reason: classified.message,
              },
            ]);
          }
        }
      }

      if (canUseSharedFallback && idToken) {
        try {
          const sharedRefined = await requestServerPromptRefinement({
            idToken,
            requestedProvider: serverFallbackStatus.provider,
            fallbackModelLabel: serverFallbackStatus.model || 'shared-fallback',
            onProgress: setAiProgress,
            payload: {
              prompt: rawPrompt,
              platform,
              generatorPreset,
              backendDatabase: keys.backendDatabase,
              useSharedFallback: true,
              firebaseIdToken: idToken,
              firebaseApiKey: keys.firebaseConfig.apiKey.trim(),
              ...(keys.firebaseConfig.projectId.trim()
                ? { firebaseProjectId: keys.firebaseConfig.projectId.trim() }
                : {}),
              ...(keys.firebaseConfig.firestoreDatabaseId?.trim()
                ? { firestoreDatabaseId: keys.firebaseConfig.firestoreDatabaseId.trim() }
                : {}),
            },
          });
          attempts = mergeProviderAttempts(attempts, sharedRefined.attempts);
          applyRefinementSuccess({
            refinedPrompt: sharedRefined.refinedPrompt,
            model: sharedRefined.model,
            provider: sharedRefined.provider,
            fallbackUsed: true,
            recoveredNonStreaming: sharedRefined.recoveredNonStreaming,
            attempts,
          });
          return;
        } catch (sharedErr: unknown) {
          const classified = classifyProviderError(sharedErr);
          attempts = mergeProviderAttempts(attempts, [
            {
              provider: serverFallbackStatus.provider,
              model: serverFallbackStatus.model,
              ok: false,
              outcome: classified.outcome,
              reason: `Shared: ${classified.message}`,
            },
          ]);
        }
      }

      throw new Error(
        attempts.find((a) => a.outcome !== 'skipped')?.reason ||
          'Prompt refinement failed across configured providers.'
      );
    } catch (err: unknown) {
      // Explicitly preserve original prompt untouched
      setPrompt(preservedOriginal);
      const msg =
        err instanceof Error ? err.message : 'Prompt refinement failed across providers.';
      setLastProviderRun({
        action: 'refine-prompt',
        attempts,
        fallbackUsed: false,
        recoveredNonStreaming: false,
        failed: true,
        failedReason: msg,
        preservedPrompt: preservedOriginal,
      });
      notify(
        'warning',
        'Prompt Kept Unchanged',
        'Prompt refinement was unavailable across configured providers. Your original prompt is intact — click Generate App to proceed directly.',
        {
          label: 'Generate with Original',
          onAction: () => {
            void handleGenerateApp(preservedOriginal);
          },
        }
      );
    } finally {
      setIsRefiningPrompt(false);
      setAiProgress(null);
    }
  };

  const openNewProjectModal = useCallback(() => {
    setNewProjectName('');
    setNewProjectPlatform(platform);
    setNewProjectGeneratorPreset(generatorPreset);
    setNewProjectBackend(
      keys.backendDatabase === 'firebase' || keys.backendDatabase === 'supabase'
        ? keys.backendDatabase
        : 'none'
    );
    setNewProjectPrompt('');
    setNewProjectError(null);
    setMobileMenuOpen(false);
    setNewProjectModalOpen(true);
  }, [platform, generatorPreset, keys.backendDatabase]);

  const handleCreateAndGenerateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newProjectName.trim();
    const cleanPrompt = newProjectPrompt.trim();

    if (!cleanName) {
      setNewProjectError('Please enter a Project Name.');
      return;
    }
    if (!cleanPrompt) {
      setNewProjectError('Please enter an Initial App Prompt.');
      return;
    }

    const chosenPlatform = newProjectPlatform;
    const chosenPreset: GeneratorPreset =
      chosenPlatform === 'Android APK'
        ? newProjectGeneratorPreset === 'capacitor-android'
          ? 'capacitor-android'
          : newProjectGeneratorPreset === 'app-builder'
            ? 'app-builder'
            : newProjectGeneratorPreset === 'offline-pwa'
              ? 'offline-pwa'
              : 'standard'
        : chosenPlatform === 'Website' && newProjectGeneratorPreset === 'spatial-3d-8d'
          ? 'spatial-3d-8d'
          : newProjectGeneratorPreset === 'app-builder'
            ? 'app-builder'
            : newProjectGeneratorPreset === 'offline-pwa'
              ? 'offline-pwa'
              : 'standard';
    const derivedPackageId = buildAndroidPackageIdFromAppName(cleanName);
    const chosenBackend: BackendDatabaseTarget = newProjectBackend;

    const safeTitle = cleanName
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const blankProjectFiles: ProjectFiles = {
      'index.html': [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head>',
        '  <meta charset="UTF-8" />',
        chosenPreset === 'capacitor-android'
          ? '  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />'
          : '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
        `  <title>${safeTitle}</title>`,
        '  <link rel="stylesheet" href="./style.css" />',
        '  <link rel="manifest" href="./manifest.json" />',
        '</head>',
        '<body>',
        '  <main class="nx-bootstrap">',
        `    <h1>${safeTitle}</h1>`,
        '    <p>Workspace reset. Generating your new application with AI...</p>',
        '  </main>',
        '  <script src="./script.js"></script>',
        '</body>',
        '</html>',
      ].join('\n'),
      'style.css': [
        'body {',
        '  margin: 0;',
        '  min-height: 100vh;',
        '  display: grid;',
        '  place-items: center;',
        '  background: #060918;',
        '  color: #e2e8f0;',
        '  font-family: system-ui, -apple-system, sans-serif;',
        '}',
        '.nx-bootstrap {',
        '  text-align: center;',
        '  padding: 2rem;',
        '}',
        '.nx-bootstrap p {',
        '  color: #94a3b8;',
        '}',
      ].join('\n'),
      'script.js': `// ${cleanName} workspace initialized\nconsole.log(${JSON.stringify(`Initialized project: ${cleanName}`)});\n`,
      'manifest.json': JSON.stringify(
        {
          name: cleanName,
          short_name: cleanName.slice(0, 18),
          start_url: './index.html',
          scope: './',
          display: 'standalone',
          background_color: '#060918',
          theme_color: '#3b82f6',
        },
        null,
        2
      ),
    };

    const nextKeys: ApiKeysConfig = {
      ...keys,
      backendDatabase: chosenBackend,
    };

    setNewProjectError(null);
    setNewProjectModalOpen(false);
    setProjectName(cleanName);
    setPlatform(chosenPlatform);
    setGeneratorPreset(chosenPreset);
    setCapacitorPackageId(derivedPackageId);
    setPreviewViewport(chosenPlatform === 'Android APK' ? 'mobile' : 'desktop');
    setPrompt(cleanPrompt);
    setRefinePrompt('');
    setKeys(nextKeys);
    setDraftKeys(nextKeys);
    if (chosenBackend === 'firebase' || chosenBackend === 'supabase') {
      setIntegrationsTab(chosenBackend);
    }
    void persistKeysConfig(nextKeys);

    // Cleanly reset files, preview, console logs, deploy links, cloud link, and chat history
    setFiles(blankProjectFiles);
    setActiveFile('index.html');
    setPreviewHtml(buildPreviewHtml(blankProjectFiles));
    setIframeKey((k) => k + 1);
    setConsoleEntries([]);
    setActiveCloudProjectId(null);
    setActiveCloudProjectName('');
    setLiveDeployResult(null);
    setLastZipResult(null);
    setLastRoutingNotice(null);
    setErrorNotice(null);
    setStatusNotice(null);
    setChatInput('');
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'assistant',
        text: `Created fresh ${chosenPlatform} project "${cleanName}"${chosenPreset === 'capacitor-android' ? ` (Capacitor Android Generator · ${derivedPackageId})` : ''}${chosenBackend !== 'none' ? ` with ${BACKEND_DATABASE_LABELS[chosenBackend]} backend` : ''}. Generating initial application from your prompt...`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setActiveNav('Code Editor');

    await handleGenerateApp(
      cleanPrompt,
      chosenPlatform,
      chosenBackend,
      cleanName,
      chosenPreset,
      derivedPackageId
    );
  };

  const handleRefineApp = async (e?: React.FormEvent, overrideInstruction?: string) => {
    if (e) e.preventDefault();
    const instruction = (overrideInstruction ?? refinePrompt).trim();
    if (!instruction) {
      notify('warning', 'Instruction Required', 'Enter a modification instruction in Refine / Edit App.');
      return;
    }

    setErrorNotice(null);
    setStatusNotice(null);
    setIsRefining(true);

    try {
      const result = await callAiBackend(instruction, 'refine', platform);
      applyGeneratedHtmlToWorkspace(
        {
          code: result.code,
          files: result.files,
          appName: result.appName,
          packageId: result.packageId,
        },
        true
      );
      if (!overrideInstruction) setRefinePrompt('');
      void recordSuccessfulGenerationUsage(result.usage);
      if (result.fallbackUsed) {
        notify(
          'warning',
          `Refined via Backup (${AI_PROVIDER_SHORT_LABELS[result.provider]})`,
          `${AI_PROVIDER_SHORT_LABELS[result.primaryProvider]} failed, so Auto-Fallback updated the app using ${result.model}.`
        );
      } else {
        notify('success', 'App Refined', `Updated ${platform} workspace using ${result.model}.`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to refine application.';
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'ai',
        title: 'App Refinement Failed',
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform,
      });
      const needsKey =
        msg.toLowerCase().includes('not configured') ||
        msg.toLowerCase().includes('not set') ||
        msg.toLowerCase().includes('disabled');
      notify(
        'error',
        'Refinement Failed (Prompt Kept)',
        msg,
        needsKey ? { label: 'Open Settings', onAction: openSettings } : undefined
      );
      if (needsKey) {
        openSettings();
      }
    } finally {
      setIsRefining(false);
      setAiProgress(null);
    }
  };

  const handleFixRuntimeErrorWithAi = (entry: ConsoleLogEntry) => {
    const locationText = entry.line ? ` (line ${entry.line}${entry.column ? `:${entry.column}` : ''})` : '';
    const stackText = entry.stack ? `\nStack:\n${entry.stack.slice(0, 400)}` : '';
    const instruction = `Fix this JavaScript runtime error in the app without breaking existing functionality:\n${entry.message}${locationText}${stackText}`;
    handleRefineApp(undefined, instruction);
  };

  const handleAssistantSend = async (instructionOverride?: string) => {
    const text = (instructionOverride ?? chatInput).trim();
    if (!text) return;

    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text, timestamp: nowLabel },
    ]);
    setErrorNotice(null);
    setIsRefining(true);

    try {
      const result = await callAiBackend(text, 'refine', platform);
      applyGeneratedHtmlToWorkspace({ code: result.code, files: result.files }, true);
      if (!instructionOverride) setChatInput('');
      void recordSuccessfulGenerationUsage(result.usage);
      const fallbackNote = result.fallbackUsed
        ? ` (Auto-Fallback switched from ${AI_PROVIDER_SHORT_LABELS[result.primaryProvider]} to ${AI_PROVIDER_SHORT_LABELS[result.provider]})`
        : '';
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: `Updated your ${platform} project files using ${result.model}${fallbackNote} and rendered the bundled app in Live Preview.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Assistant request failed.';
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'ai',
        title: 'AI Assistant Failed',
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: `Error: ${msg}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      const needsKey =
        msg.toLowerCase().includes('not configured') ||
        msg.toLowerCase().includes('not set') ||
        msg.toLowerCase().includes('disabled');
      notify(
        'error',
        'Assistant Failed (Prompt Preserved)',
        msg,
        needsKey ? { label: 'Open Settings', onAction: openSettings } : undefined
      );
      if (needsKey) {
        openSettings();
      }
    } finally {
      setIsRefining(false);
      setAiProgress(null);
    }
  };

  // Firebase Auth Handlers
  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    if (!firebaseBundle) {
      setAuthError('Connect your Firebase Web Config first to use Email/Password sign-in.');
      return;
    }
    const cleanEmail = authEmail.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setAuthError('Please enter a valid email address. कृपया सही ईमेल पता डालें।');
      return;
    }
    if (!authPassword || authPassword.length < 6) {
      setAuthError('Password must be at least 6 characters. पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    setAuthSuccessNotice(null);
    try {
      if (authMode === 'signup') {
        const created = await registerEmailPassword(
          firebaseBundle,
          cleanEmail,
          authPassword,
          authDisplayName
        );
        setFirebaseUser(created);
        setGuestDemoMode(false);
        try {
          sessionStorage.removeItem('nexora_guest_session');
        } catch {
          // ignore storage errors
        }
        notify('success', 'Account Created', 'Signed in to NEXORA with your new Firebase account.');
      } else {
        const signedIn = await signInEmailPassword(firebaseBundle, cleanEmail, authPassword);
        setFirebaseUser(signedIn);
        setGuestDemoMode(false);
        try {
          sessionStorage.removeItem('nexora_guest_session');
        } catch {
          // ignore storage errors
        }
        notify('success', 'Signed In', 'Welcome back to NEXORA.');
      }
      setAuthPassword('');
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err);
      setAuthError(msg);
      notify('error', 'Authentication Failed', msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    if (!firebaseBundle) {
      setAuthError('Connect your Firebase Web Config first before resetting passwords.');
      return;
    }
    const cleanEmail = authEmail.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setAuthError('Enter your valid email address first to receive a password reset link.');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    setAuthSuccessNotice(null);
    try {
      await sendPasswordReset(firebaseBundle, cleanEmail);
      const notice = `Password reset email sent to ${cleanEmail}. Check your inbox and spam folder.`;
      setAuthSuccessNotice(notice);
      notify('success', 'Reset Link Sent', notice);
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err);
      setAuthError(msg);
      notify('error', 'Password Reset Failed', msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (authBusy) return;
    if (!firebaseBundle) {
      const msg = 'Connect your Firebase Web Config first to enable Google Sign-In.';
      setAuthError(msg);
      setShowGateFirebaseSetup(true);
      notify('warning', 'Firebase Not Configured', msg);
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    setAuthSuccessNotice(null);
    try {
      const user = await signInWithGoogleNativeOrWeb(firebaseBundle);
      setFirebaseUser(user);
      setGuestDemoMode(false);
      try {
        sessionStorage.removeItem('nexora_guest_session');
      } catch {
        // ignore storage errors
      }
      notify('success', 'Signed In', `Authenticated as ${user.email || 'Google User'}.`);
    } catch (err: unknown) {
      const msg = formatFirebaseAuthError(err);
      setAuthError(msg);
      notify('error', 'Google Sign-In Failed', msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleContinueAsGuestDemo = () => {
    if (authBusy) return;
    setAuthError(null);
    setAuthSuccessNotice(null);
    try {
      localStorage.setItem('nexora_guest_session', '1');
      sessionStorage.setItem('nexora_guest_session', '1');
    } catch {
      // ignore storage errors
    }
    guestDemoModeRef.current = true;
    setGuestDemoMode(true);
    notify(
      'info',
      'Guest Mode Active',
      'Signed in as Guest / Local User. आपकी सेव की हुई सभी API keys सुरक्षित हैं; Cloud Sync के लिए कभी भी Login कर सकते हैं।'
    );
  };

  const handleGateConnectFirebase = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFirebaseConfigSnippet(gateFirebasePaste);
    if (!parsed || !parsed.apiKey?.trim() || !parsed.projectId?.trim()) {
      setAuthError('Paste a valid Firebase Web Config snippet containing apiKey and projectId.');
      return;
    }
    const nextConfig: FirebaseWebConfig = {
      apiKey: parsed.apiKey.trim(),
      authDomain: parsed.authDomain?.trim() || `${parsed.projectId.trim()}.firebaseapp.com`,
      projectId: parsed.projectId.trim(),
      storageBucket: parsed.storageBucket?.trim() || `${parsed.projectId.trim()}.firebasestorage.app`,
      messagingSenderId: parsed.messagingSenderId?.trim() || '',
      appId: parsed.appId?.trim() || '',
      firestoreDatabaseId: parsed.firestoreDatabaseId?.trim() || '',
    };
    const nextKeys: ApiKeysConfig = {
      ...keys,
      firebaseConfig: nextConfig,
    };
    setKeys(nextKeys);
    setDraftKeys(nextKeys);
    await persistKeysConfig(nextKeys);
    setShowGateFirebaseSetup(false);
    setGateFirebasePaste('');
    setAuthError(null);
    notify('success', 'Firebase Connected', `Connected to Firebase project "${nextConfig.projectId}".`);
  };

  const handleFirebaseSignOut = async () => {
    setProfileMenuOpen(false);
    guestDemoModeRef.current = false;
    setGuestDemoMode(false);
    try {
      localStorage.removeItem('nexora_guest_session');
      sessionStorage.removeItem('nexora_guest_session');
    } catch {
      // ignore storage errors
    }
    clearStoredAuthToken();
    setServerVerifiedAdmin(false);
    setCurrentUserProfile(null);
    setAdminUsers([]);
    setAdminError(null);
    setActiveCloudProjectId(null);
    setActiveCloudProjectName('');
    setActiveNav('Code Editor');
    // Scrub admin deployment tokens & PIN state from memory on sign-out while preserving user's saved personal AI keys
    pendingLegacyAdminKeysRef.current = null;
    hydratedLocalVaultRef.current = false;
    hydratedIdbMirrorRef.current = false;
    cloudVaultSyncedUidRef.current = null;
    setCloudVaultStatus('idle');
    sessionPinRef.current = '';
    setUnencryptedSecretsWarning(false);
    setSessionOnlySecretsWarning(false);
    setAllowUnencryptedKeyFallback(false);
    setKeys((prev) => stripSecretsFromKeysConfig(prev, false, true));
    setDraftKeys((prev) => stripSecretsFromKeysConfig(prev, false, true));
    if (encryptedVault) {
      setVaultLocked(true);
    }
    if (firebaseBundle && firebaseUser) {
      await signOutFirebase(firebaseBundle);
    }
    notify('info', 'Logged Out', 'Signed out cleanly. Personal saved AI keys remain intact locally.');
  };

  // Cloud Firestore Save / Open / Duplicate / Delete Handlers
  const openSaveToCloudFlow = () => {
    if (!firebaseConfigured) {
      notify(
        'warning',
        'Firebase Config Required',
        isAdminUser
          ? 'Enter your Firebase Web Config in Settings to save projects to Firestore.'
          : 'Firebase Cloud saving is not configured by your administrator yet.',
        isAdminUser ? { label: 'Open Settings', onAction: openSettings } : undefined
      );
      if (isAdminUser) {
        openSettings();
      }
      return;
    }
    if (!firebaseUser) {
      notify(
        'info',
        'Sign In Required for Cloud Save',
        'Guest projects stay saved locally. Google या Email से Sign In करने पर Cloud Firestore में सेव कर सकते हैं।',
        { label: 'Sign In', onAction: handleFirebaseSignOut }
      );
      return;
    }
    setCloudSaveName(
      activeCloudProjectName ||
        projectName.trim() ||
        extractAppTitleFromFiles(files, `${platform} Project`)
    );
    setSaveCloudModalOpen(true);
  };

  const handleConfirmSaveToCloud = async (saveAsNew: boolean) => {
    if (!firebaseBundle || !firebaseUser) return;
    if (currentUserProfile?.blocked) {
      notify('error', 'Account Blocked', 'Blocked accounts cannot save new projects to Cloud Firestore.');
      return;
    }
    const isCreatingNew = saveAsNew || !activeCloudProjectId;
    const projectTitle = cloudSaveName.trim() || extractAppTitleFromFiles(files);
    setCloudSaving(true);
    setCloudProjectsError(null);
    try {
      const savedId = await saveProjectToFirestore(firebaseBundle, {
        uid: firebaseUser.uid,
        authorEmail: firebaseUser.email || '',
        projectId: saveAsNew ? null : activeCloudProjectId,
        name: projectTitle,
        platform,
        prompt,
        activeFile,
        files,
        bundleBytes: totalBundleStats.bytes,
        aiProvider: keys.aiProvider,
      });
      if (isCreatingNew) {
        void recordPlatformMetric(firebaseBundle, 'totalProjects', 1);
      }
      setActiveCloudProjectId(savedId);
      setActiveCloudProjectName(projectTitle);
      setSaveCloudModalOpen(false);
      notify('success', 'Saved to Cloud Firestore', `Project "${projectTitle}" synced to your Firebase account.`);
      await loadCloudProjects();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save project to Cloud Firestore.';
      setCloudProjectsError(msg);
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'firestore',
        title: 'Cloud Save Failed',
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform,
      });
      notify('error', 'Firestore Save Failed', msg);
    } finally {
      setCloudSaving(false);
    }
  };

  const handleOpenCloudProject = useCallback((project: CloudProject) => {
    const nextFiles: ProjectFiles =
      Object.keys(project.files).length > 0
        ? project.files
        : splitHtmlToProjectFiles(generateSmartTemplate(project.prompt || INITIAL_PROMPT, project.platform));
    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    setPlatform(project.platform);
    setProjectName(project.name);
    setCapacitorPackageId(buildAndroidPackageIdFromAppName(project.name));
    setPrompt(project.prompt || '');
    setFiles(nextFiles);
    setActiveFile(nextFiles[project.activeFile] !== undefined ? project.activeFile : 'index.html');
    setActiveCloudProjectId(project.id);
    setActiveCloudProjectName(project.name);
    setPreviewHtml(buildPreviewHtml(nextFiles));
    setIframeKey((k) => k + 1);
    setPreviewViewport(project.platform === 'Android APK' ? 'mobile' : 'desktop');
    setActiveNav('Code Editor');
    notify('info', 'Project Opened', `Loaded "${project.name}" from Cloud Firestore.`);
  }, [preserveConsoleLogs, buildPreviewHtml, notify]);

  const handleDuplicateCloudProject = async (project: CloudProject) => {
    if (!firebaseBundle || !firebaseUser) return;
    setCloudProjectsError(null);
    try {
      await duplicateCloudProjectInFirestore(firebaseBundle, firebaseUser.uid, project);
      notify('success', 'Project Duplicated', `Created a copy of "${project.name}" in Firestore.`);
      await loadCloudProjects();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to duplicate project in Firestore.';
      setCloudProjectsError(msg);
      notify('error', 'Firestore Duplicate Failed', msg);
    }
  };

  const handleDeleteCloudProject = async (project: CloudProject) => {
    if (!firebaseBundle || !firebaseUser) return;
    setCloudProjectsError(null);
    setDeletingCloudProject(true);
    try {
      await deleteCloudProjectInFirestore(firebaseBundle, firebaseUser.uid, project.id);
      if (activeCloudProjectId === project.id) {
        setActiveCloudProjectId(null);
        setActiveCloudProjectName('');
      }
      setCloudProjects((prev) => prev.filter((p) => p.id !== project.id));
      setDeleteProjectConfirmTarget(null);
      notify('info', 'Project Deleted', `Removed "${project.name}" from Firestore.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete project from Firestore.';
      setCloudProjectsError(msg);
      notify('error', 'Firestore Delete Failed', msg);
    } finally {
      setDeletingCloudProject(false);
    }
  };

  const handleDownloadHtml = useCallback(() => {
    const slug = platform.toLowerCase().replace(/\s+/g, '-');
    downloadTextFile(`nexora-${slug}-app.html`, bundledHtml, 'text/html;charset=utf-8');
    notify('success', 'HTML Exported', `Downloaded nexora-${slug}-app.html.`);
  }, [platform, bundledHtml, notify]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(currentFileContent);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      notify('error', 'Clipboard Unavailable', 'Browser clipboard access is blocked in this context.');
    }
  };

  const handleResetTemplate = () => {
    const useDataEntryDefault =
      platform === 'Website' && (!prompt.trim() || prompt.trim() === INITIAL_PROMPT);
    const freshFiles = useDataEntryDefault
      ? getDefaultDataEntryProjectFiles()
      : splitHtmlToProjectFiles(generateSmartTemplate(prompt || INITIAL_PROMPT, platform));
    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    setErrorNotice(null);
    setFiles(freshFiles);
    setActiveFile('index.html');
    setPreviewHtml(buildPreviewHtml(freshFiles));
    setIframeKey((k) => k + 1);
    setActiveCloudProjectId(null);
    setActiveCloudProjectName('');
    setProjectName(useDataEntryDefault ? 'Data Entry Studio' : '');
    notify(
      'info',
      'Workspace Reset',
      useDataEntryDefault
        ? 'Reset workspace to Data Entry Studio starter files.'
        : `Reset workspace to ${platform} starter files.`
    );
  };

  const openSettings = useCallback(() => {
    if (isAdminUser && vaultLocked && encryptedVault) {
      setUnlockError(null);
      setUnlockPinInput('');
      setUnlockModalOpen(true);
      return;
    }
    if (!isAdminUser) {
      // Keep user's own optional free-tier Cloud AI keys, models, and enable/disable toggles editable
      setDraftKeys(stripSecretsFromKeysConfig(keys, false, true));
    } else {
      setDraftKeys(keys);
    }
    setPinDraftNew('');
    setPinDraftConfirm('');
    setShowPasteBox(false);
    setFirebasePasteRaw('');
    setSettingsOpen(true);
  }, [isAdminUser, keys, vaultLocked, encryptedVault]);

  const handleUnlockVaultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminUser) {
      setUnlockModalOpen(false);
      return;
    }
    if (!encryptedVault) {
      setUnlockModalOpen(false);
      setVaultLocked(false);
      return;
    }
    setUnlockBusy(true);
    setUnlockError(null);
    try {
      const plaintext = await decryptStringWithPin(encryptedVault, unlockPinInput);
      const parsed = JSON.parse(plaintext);
      const hydrated = parseKeysPayload(parsed);
      sessionPinRef.current = unlockPinInput.trim();
      setKeys(hydrated);
      setDraftKeys(hydrated);
      setVaultLocked(false);
      setUnencryptedSecretsWarning(false);
      setSessionOnlySecretsWarning(false);
      setUnlockPinInput('');
      setUnlockModalOpen(false);
      if (hydrated.deployProvider === 'vercel' || (!hydrated.netlifyToken.trim() && hydrated.vercelToken.trim())) {
        setDeployTargetProvider('vercel');
      }
      notify('success', 'Key Vault Unlocked', 'Decrypted saved API keys into active session memory.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Incorrect Security PIN.';
      setUnlockError(msg);
    } finally {
      setUnlockBusy(false);
    }
  };

  const handleLockVaultNow = () => {
    if (!encryptedVault && !sessionPinRef.current) {
      notify('warning', 'PIN Lock Not Set', 'Set a Security PIN in Settings to lock saved API keys.');
      return;
    }
    sessionPinRef.current = '';
    setKeys((prev) => stripSecretsFromKeysConfig(prev, false));
    setDraftKeys((prev) => stripSecretsFromKeysConfig(prev, false));
    setVaultLocked(true);
    setSettingsOpen(false);
    setUnlockPinInput('');
    setUnlockError(null);
    notify('info', 'API Key Vault Locked', 'Cleared decrypted API keys from memory.');
  };

  const handleDisablePinEncryption = async () => {
    sessionPinRef.current = '';
    setEncryptedVault(null);
    setVaultLocked(false);
    setPinDraftNew('');
    setPinDraftConfirm('');
    const containsSecrets = hasAnySecretTokens(draftKeys);

    if (!containsSecrets) {
      const writeRes = writeLocalStorageSafe(
        KEYS_STORAGE_KEY,
        JSON.stringify(stripSecretsFromKeysConfig(draftKeys, true))
      );
      if (!writeRes.ok) {
        setStorageQuotaWarning(writeRes.errorMessage || 'Unable to update localStorage after disabling PIN.');
        notify('error', 'Browser Storage Error', writeRes.errorMessage);
        return;
      }
      setBrowserKeystoreActive(false);
      setUnencryptedSecretsWarning(false);
      setSessionOnlySecretsWarning(false);
      notify('info', 'PIN Lock Disabled', 'Encrypted key vault removed.');
      return;
    }

    const keystoreVault = await encryptStringWithBrowserKeystore(JSON.stringify(draftKeys));
    if (keystoreVault) {
      const writeRes = writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(keystoreVault));
      if (!writeRes.ok) {
        setStorageQuotaWarning(writeRes.errorMessage || 'Unable to update localStorage after disabling PIN.');
        notify('error', 'Browser Storage Error', writeRes.errorMessage);
        return;
      }
      setBrowserKeystoreActive(true);
      setUnencryptedSecretsWarning(false);
      setSessionOnlySecretsWarning(false);
      notify(
        'info',
        'PIN Lock Switched to Auto-Encrypted Keystore',
        'Your saved keys remain encrypted in localStorage using the browser AES-256-GCM keystore without needing a PIN prompt on reload.'
      );
      return;
    }

    const payloadToPersist =
      !allowUnencryptedKeyFallback
        ? stripSecretsFromKeysConfig(draftKeys, true)
        : draftKeys;
    const writeRes = writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(payloadToPersist));
    if (!writeRes.ok) {
      setStorageQuotaWarning(writeRes.errorMessage || 'Unable to update localStorage after disabling PIN.');
      notify('error', 'Browser Storage Error', writeRes.errorMessage);
      return;
    }
    setBrowserKeystoreActive(false);
    if (!allowUnencryptedKeyFallback) {
      setSessionOnlySecretsWarning(true);
      setUnencryptedSecretsWarning(false);
      notify(
        'warning',
        'PIN Disabled — Secrets Switched to Session-Only',
        'Removed encrypted vault from localStorage. Secrets remain in session memory only unless you set a new PIN or enable unencrypted fallback.'
      );
      return;
    }
    setUnencryptedSecretsWarning(true);
    setSessionOnlySecretsWarning(false);
    notify(
      'warning',
      'PIN Lock Disabled (Unencrypted Fallback Active)',
      'Keys are stored unencrypted in localStorage. Re-enable a Security PIN to protect them.'
    );
  };

  const handleParseFirebasePaste = () => {
    const parsed = parseFirebaseConfigSnippet(firebasePasteRaw);
    if (!parsed) {
      notify('warning', 'Invalid Firebase Snippet', 'Could not detect Firebase config fields in pasted text.');
      return;
    }
    setDraftKeys((prev) => ({
      ...prev,
      firebaseConfig: {
        ...prev.firebaseConfig,
        ...parsed,
      },
    }));
    setShowPasteBox(false);
    setFirebasePasteRaw('');
    notify('success', 'Config Parsed', 'Populated Firebase Web Config fields.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isAdminUser) {
      const nextUserKeys = stripSecretsFromKeysConfig(
        {
          ...keys,
          aiProvider: draftKeys.aiProvider,
          geminiKey: draftKeys.geminiKey.trim(),
          geminiModel: draftKeys.geminiModel.trim() || DEFAULT_GEMINI_MODEL,
          geminiEnabled: draftKeys.geminiEnabled,
          groqKey: draftKeys.groqKey.trim(),
          groqModel: draftKeys.groqModel.trim() || DEFAULT_GROQ_MODEL,
          groqEnabled: draftKeys.groqEnabled,
          cerebrasKey: draftKeys.cerebrasKey.trim(),
          cerebrasModel: draftKeys.cerebrasModel.trim() || DEFAULT_CEREBRAS_MODEL,
          cerebrasEnabled: draftKeys.cerebrasEnabled,
          deepseekKey: draftKeys.deepseekKey.trim(),
          deepseekModel: draftKeys.deepseekModel.trim() || DEFAULT_DEEPSEEK_MODEL,
          deepseekEnabled: draftKeys.deepseekEnabled,
          openrouterKey: draftKeys.openrouterKey.trim(),
          openrouterModel: draftKeys.openrouterModel.trim() || DEFAULT_OPENROUTER_MODEL,
          openrouterEnabled: draftKeys.openrouterEnabled,
          customApiKeys: normalizeCustomApiKeysList(draftKeys.customApiKeys),
          puterEnabled: draftKeys.puterEnabled,
          pollinationsEnabled: draftKeys.pollinationsEnabled,
          autoFallback: draftKeys.autoFallback,
          fallbackProvider: draftKeys.fallbackProvider,
          deployProvider: draftKeys.deployProvider,
          localApiUrl: normalizePythonApiBaseUrl(draftKeys.localApiUrl),
          pythonApiUrl: normalizePythonApiBaseUrl(draftKeys.pythonApiUrl),
        },
        false,
        true
      );
      setKeys(nextUserKeys);
      setDraftKeys(nextUserKeys);
      setSettingsOpen(false);
      await persistKeysConfig(nextUserKeys);
      notify(
        'success',
        'Cloud AI Settings Saved',
        'Saved all your API keys across browser storage, IndexedDB backup mirror, and encrypted Firebase Cloud Vault.'
      );
      return;
    }

    const newPin = pinDraftNew.trim();
    const confirmPin = pinDraftConfirm.trim();

    if (newPin || confirmPin) {
      if (newPin.length < 4) {
        notify('error', 'PIN Too Short', 'Security PIN must be at least 4 characters long.');
        return;
      }
      if (newPin !== confirmPin) {
        notify('error', 'PIN Mismatch', 'New Security PIN and confirmation do not match.');
        return;
      }
    }

    setPinSaving(true);
    setErrorNotice(null);
    const normalizedDraftKeys: ApiKeysConfig = {
      ...draftKeys,
      customApiKeys: normalizeCustomApiKeysList(draftKeys.customApiKeys),
      localApiUrl: normalizePythonApiBaseUrl(draftKeys.localApiUrl),
      pythonApiUrl: normalizePythonApiBaseUrl(draftKeys.pythonApiUrl),
    };
    try {
      const prefsRes = writeLocalStorageSafe(
        USER_PREFS_STORAGE_KEY,
        JSON.stringify(extractNonSecretUserPrefs(normalizedDraftKeys))
      );
      if (!prefsRes.ok) {
        setStorageQuotaWarning(prefsRes.errorMessage || 'Unable to save workspace preferences.');
      }
      writeUserCloudAiProvidersToStorage(normalizedDraftKeys);
      void savePersistentKeysMirrorToIdb(JSON.stringify(normalizedDraftKeys));
      void syncKeysToCloudVault(normalizedDraftKeys);

      const effectivePin = newPin || sessionPinRef.current;
      const webCryptoOk = isWebCryptoAvailable();
      const containsSecrets = hasAnySecretTokens(normalizedDraftKeys);
      let saveOutcome: 'encrypted' | 'keystore-encrypted' | 'clean' | 'session-only' | 'unencrypted' =
        'clean';

      if (effectivePin && webCryptoOk) {
        const vault = await encryptStringWithPin(JSON.stringify(normalizedDraftKeys), effectivePin);
        const writeRes = writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(vault));
        if (!writeRes.ok) {
          setStorageQuotaWarning(writeRes.errorMessage || 'Failed to save encrypted key vault.');
          throw new Error(writeRes.errorMessage || 'Failed to write encrypted key vault to localStorage.');
        }
        sessionPinRef.current = effectivePin;
        setEncryptedVault(vault);
        setBrowserKeystoreActive(false);
        setVaultLocked(false);
        setUnencryptedSecretsWarning(false);
        setSessionOnlySecretsWarning(false);
        saveOutcome = 'encrypted';
      } else if (!containsSecrets) {
        const writeRes = writeLocalStorageSafe(
          KEYS_STORAGE_KEY,
          JSON.stringify(stripSecretsFromKeysConfig(normalizedDraftKeys, true))
        );
        if (!writeRes.ok) {
          setStorageQuotaWarning(writeRes.errorMessage || 'Failed to save settings to localStorage.');
          throw new Error(writeRes.errorMessage || 'Failed to write settings to localStorage.');
        }
        setEncryptedVault(null);
        setBrowserKeystoreActive(false);
        setVaultLocked(false);
        setUnencryptedSecretsWarning(false);
        setSessionOnlySecretsWarning(false);
        saveOutcome = 'clean';
      } else {
        const keystoreVault = await encryptStringWithBrowserKeystore(
          JSON.stringify(normalizedDraftKeys)
        );
        if (keystoreVault) {
          const writeRes = writeLocalStorageSafe(KEYS_STORAGE_KEY, JSON.stringify(keystoreVault));
          if (!writeRes.ok) {
            setStorageQuotaWarning(writeRes.errorMessage || 'Failed to save encrypted key vault.');
            throw new Error(writeRes.errorMessage || 'Failed to write encrypted key vault to localStorage.');
          }
          setEncryptedVault(null);
          setBrowserKeystoreActive(true);
          setVaultLocked(false);
          setUnencryptedSecretsWarning(false);
          setSessionOnlySecretsWarning(false);
          saveOutcome = 'keystore-encrypted';
        } else if (allowUnencryptedKeyFallback || !webCryptoOk) {
          const writeRes = writeLocalStorageSafe(
            KEYS_STORAGE_KEY,
            JSON.stringify(normalizedDraftKeys)
          );
          if (!writeRes.ok) {
            setStorageQuotaWarning(writeRes.errorMessage || 'Failed to save keys to localStorage.');
            throw new Error(writeRes.errorMessage || 'Failed to write keys to localStorage.');
          }
          setEncryptedVault(null);
          setBrowserKeystoreActive(false);
          setVaultLocked(false);
          setUnencryptedSecretsWarning(true);
          setSessionOnlySecretsWarning(false);
          saveOutcome = 'unencrypted';
        } else {
          // Preserve existing vault in KEYS_STORAGE_KEY if present; secrets remain safely persisted in IDB mirror & Cloud Vault
          const existingRaw = localStorage.getItem(KEYS_STORAGE_KEY);
          if (!existingRaw) {
            const writeRes = writeLocalStorageSafe(
              KEYS_STORAGE_KEY,
              JSON.stringify(stripSecretsFromKeysConfig(normalizedDraftKeys, true, true))
            );
            if (!writeRes.ok) {
              setStorageQuotaWarning(writeRes.errorMessage || 'Failed to save settings to localStorage.');
              throw new Error(writeRes.errorMessage || 'Failed to write settings to localStorage.');
            }
          }
          setEncryptedVault(null);
          setBrowserKeystoreActive(false);
          setVaultLocked(false);
          setUnencryptedSecretsWarning(false);
          setSessionOnlySecretsWarning(true);
          saveOutcome = 'session-only';
        }
      }

      setKeys(normalizedDraftKeys);
      setDraftKeys(normalizedDraftKeys);
      setPinDraftNew('');
      setPinDraftConfirm('');
      setSettingsOpen(false);

      if (draftKeys.adminEmails.trim() !== keys.adminEmails.trim() && firebaseBundle && firebaseUser) {
        const idToken = await getFirebaseIdToken(firebaseBundle).catch(() => null);
        if (idToken) {
          await Promise.all([
            fetch(resolveBackendUrl('/api/admin/master-key'), {
              method: 'POST',
              credentials: 'same-origin',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
                ...(draftKeys.firebaseConfig.apiKey.trim()
                  ? { 'X-Firebase-Api-Key': draftKeys.firebaseConfig.apiKey.trim() }
                  : {}),
              },
              body: JSON.stringify({
                idToken,
                firebaseApiKey: draftKeys.firebaseConfig.apiKey.trim(),
                adminEmails: parseAdminEmailList(draftKeys.adminEmails),
                adminEmailsCsv: draftKeys.adminEmails,
              }),
            }).catch(() => undefined),
            syncAdminAllowlistInFirestore(
              firebaseBundle,
              draftKeys.adminEmails,
              firebaseUser.uid
            ).catch((allowErr) => {
              console.warn('Admin allowlist Firestore sync warning:', allowErr);
            }),
          ]);
          void loadServerMasterStatus();
        }
      }

      if (saveOutcome === 'encrypted') {
        notify(
          'success',
          'Encrypted Settings Saved',
          'API keys & tokens encrypted with your Security PIN (PBKDF2-SHA256 + AES-256-GCM).'
        );
      } else if (saveOutcome === 'keystore-encrypted') {
        notify(
          'success',
          'Encrypted Keys Saved',
          'API keys & tokens encrypted via AES-256-GCM browser keystore — they stay saved across reloads.'
        );
      } else if (saveOutcome === 'session-only') {
        notify(
          'warning',
          'Secrets Active for Session Only',
          'Browser keystore encryption was blocked here; keys remain in active memory only. Set a Security PIN or use HTTPS to persist them.'
        );
      } else if (saveOutcome === 'unencrypted') {
        notify(
          'warning',
          'Unencrypted Storage Fallback Active',
          webCryptoOk
            ? 'Secrets were stored unencrypted in localStorage per fallback opt-in. Set a Security PIN to encrypt them.'
            : 'Web Crypto is unavailable in this browser context; secrets were stored unencrypted in localStorage.'
        );
      } else {
        notify('success', 'Settings Saved', 'Workspace configuration saved and queued for live checks.');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save settings.';
      notify('error', 'Settings Save Failed', msg);
    } finally {
      setPinSaving(false);
    }
  };

  const handleCopySecretField = async (
    fieldKey: string,
    inputId: string,
    value: string,
    label: string
  ) => {
    const trimmed = value.trim();
    if (!trimmed) {
      notify('warning', 'Nothing to Copy', `${label} field is currently empty.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopiedSecretField(fieldKey);
      window.setTimeout(() => {
        setCopiedSecretField((prev) => (prev === fieldKey ? null : prev));
      }, 1800);
      notify('success', 'Copied', `${label} copied to clipboard.`);
    } catch {
      const el = document.getElementById(inputId) as HTMLInputElement | HTMLTextAreaElement | null;
      if (el) {
        el.focus();
        el.select();
      }
      notify(
        'warning',
        'Clipboard Restricted',
        `Press Ctrl+C (Cmd+C on Mac) inside the focused ${label} field to copy.`
      );
    }
  };

  const handlePasteSecretField = async (
    inputId: string,
    label: string,
    applyValue: (val: string) => void
  ) => {
    const focusInput = () => {
      const el = document.getElementById(inputId) as HTMLInputElement | HTMLTextAreaElement | null;
      if (el) {
        el.focus();
      }
    };
    try {
      if (!navigator.clipboard?.readText) {
        throw new Error('Clipboard read API unavailable');
      }
      const clipText = (await navigator.clipboard.readText()).trim();
      if (!clipText) {
        focusInput();
        notify('warning', 'Clipboard Empty', 'Copy your key first, then tap Paste or press Ctrl+V.');
        return;
      }
      applyValue(clipText);
      notify('success', 'Pasted', `${label} pasted from clipboard.`);
    } catch {
      focusInput();
      notify(
        'warning',
        'Use Manual Paste',
        `The ${label} box is now focused — press Ctrl+V (Cmd+V on Mac) or long-press the box and tap Paste.`
      );
    }
  };

  const handleClearSettings = () => {
    setClearKeysConfirmOpen(true);
  };

  const executeConfirmedClearKeys = async () => {
    setClearKeysConfirmOpen(false);
    pendingLegacyAdminKeysRef.current = null;
    sessionPinRef.current = '';
    setEncryptedVault(null);
    setBrowserKeystoreActive(false);
    setVaultLocked(false);
    setUnlockModalOpen(false);
    setUnencryptedSecretsWarning(false);
    setSessionOnlySecretsWarning(false);
    setAllowUnencryptedKeyFallback(false);
    setPinDraftNew('');
    setPinDraftConfirm('');
    setDraftKeys(DEFAULT_KEYS);
    setKeys(DEFAULT_KEYS);
    setCloudVaultStatus('idle');
    void clearBrowserKeystoreKey();
    void clearPersistentKeysMirrorFromIdb();
    if (firebaseBundle && firebaseUser) {
      void deleteUserApiVaultFromFirestore(firebaseBundle, firebaseUser.uid).catch(() => undefined);
    }
    try {
      localStorage.removeItem(KEYS_STORAGE_KEY);
      localStorage.removeItem(USER_AI_PROVIDERS_STORAGE_KEY);
      notify(
        'info',
        'All Keys Cleared',
        'Removed saved API keys from browser storage, IndexedDB mirror, and Firebase Cloud Vault.'
      );
    } catch (err: unknown) {
      notify(
        'error',
        'Storage Clear Failed',
        err instanceof Error ? err.message : 'Could not remove saved keys from browser localStorage.'
      );
    }
  };

  const applyKeysMutationImmediately = useCallback(
    (mutator: (prev: ApiKeysConfig) => ApiKeysConfig) => {
      const nextRaw = mutator(draftKeys);
      const normalizedNext: ApiKeysConfig = {
        ...nextRaw,
        customApiKeys: normalizeCustomApiKeysList(nextRaw.customApiKeys),
      };
      const safeNext = isAdminUser
        ? normalizedNext
        : stripSecretsFromKeysConfig(normalizedNext, false, true);
      setDraftKeys(safeNext);
      setKeys(safeNext);
      void persistKeysConfig(safeNext);
      return safeNext;
    },
    [draftKeys, isAdminUser, persistKeysConfig]
  );

  const handleAddCustomApiKey = () => {
    const cleanKey = newCustomKeyValue.trim();
    if (!cleanKey) {
      notify('warning', 'API Key Required', 'Paste or enter an API key before saving.');
      return;
    }
    const cleanEndpoint = newCustomKeyEndpoint.trim();
    if (newCustomKeyProvider === 'openai-compatible') {
      if (!cleanEndpoint || !cleanEndpoint.startsWith('https://')) {
        notify(
          'warning',
          'Valid HTTPS Base URL Required',
          'OpenAI-compatible endpoints must start with https:// (for example https://api.openai.com/v1).'
        );
        return;
      }
    }
    const nextNumber = draftKeys.customApiKeys.length + 1;
    const providerLabelMap: Record<CustomApiKeyProviderType, string> = {
      gemini: 'Gemini Key',
      groq: 'Groq Key',
      cerebras: 'Cerebras Key',
      deepseek: 'DeepSeek Key',
      openrouter: 'OpenRouter Key',
      'openai-compatible': 'Custom AI Endpoint',
      'custom-service': 'Service Key',
    };
    const entry: CustomApiKeyEntry = {
      id: createCustomApiKeyId(),
      name: newCustomKeyName.trim() || `${providerLabelMap[newCustomKeyProvider]} #${nextNumber}`,
      providerType: newCustomKeyProvider,
      apiKey: cleanKey,
      endpointUrl: cleanEndpoint,
      model: newCustomKeyModel.trim(),
      enabled: true,
      useForAiFallback: newCustomKeyProvider === 'custom-service' ? false : newCustomKeyUseFallback,
      updatedAt: new Date().toISOString(),
    };
    applyKeysMutationImmediately((prev) => ({
      ...prev,
      customApiKeys: [...prev.customApiKeys, entry],
    }));
    setNewCustomKeyName('');
    setNewCustomKeyValue('');
    setNewCustomKeyEndpoint('');
    setNewCustomKeyModel('');
    setNewCustomKeyUseFallback(true);
    setShowAddCustomKeyForm(false);
    notify(
      'success',
      'API Key Saved Permanently',
      `"${entry.name}" added and backed up across local storage, IndexedDB mirror, and encrypted Cloud Vault.`
    );
  };

  const handleToggleCustomKeyEnabled = (id: string) => {
    applyKeysMutationImmediately((prev) => ({
      ...prev,
      customApiKeys: prev.customApiKeys.map((entry) =>
        entry.id === id ? { ...entry, enabled: !entry.enabled } : entry
      ),
    }));
  };

  const handleToggleCustomKeyFallback = (id: string) => {
    applyKeysMutationImmediately((prev) => ({
      ...prev,
      customApiKeys: prev.customApiKeys.map((entry) =>
        entry.id === id && entry.providerType !== 'custom-service'
          ? { ...entry, useForAiFallback: !entry.useForAiFallback }
          : entry
      ),
    }));
  };

  const handleDeleteCustomApiKey = (id: string) => {
    const target = draftKeys.customApiKeys.find((entry) => entry.id === id);
    applyKeysMutationImmediately((prev) => ({
      ...prev,
      customApiKeys: prev.customApiKeys.filter((entry) => entry.id !== id),
    }));
    notify('info', 'API Key Removed', `Removed "${target?.name || 'key'}" from your saved list.`);
  };

  const handleTestCustomApiKey = async (entry: CustomApiKeyEntry) => {
    if (entry.providerType === 'custom-service') {
      setCustomKeyTestStatus((prev) => ({
        ...prev,
        [entry.id]: {
          status: 'valid',
          message: `Saved (${entry.apiKey.trim().length} chars) — ready for export/app integration`,
        },
      }));
      return;
    }

    setCustomKeyTestStatus((prev) => ({
      ...prev,
      [entry.id]: { status: 'checking', message: 'Testing endpoint...' },
    }));
    try {
      const idToken =
        firebaseBundle && firebaseUser
          ? await getFirebaseIdToken(firebaseBundle).catch(() => null)
          : null;
      const fbApiKey = keys.firebaseConfig.apiKey.trim();
      const res = await fetch(resolveBackendUrl('/api/health/ai'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          ...(fbApiKey ? { 'X-Firebase-Api-Key': fbApiKey } : {}),
        },
        body: JSON.stringify({
          provider: entry.providerType,
          apiKey: entry.apiKey,
          ...(entry.endpointUrl ? { endpointUrl: entry.endpointUrl } : {}),
          ...(entry.model ? { model: entry.model } : {}),
          ...(idToken ? { firebaseIdToken: idToken } : {}),
          ...(fbApiKey ? { firebaseApiKey: fbApiKey } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        valid?: boolean;
        latencyMs?: number;
        message?: string;
        error?: string;
      };
      setCustomKeyTestStatus((prev) => ({
        ...prev,
        [entry.id]: {
          status: data.valid ? 'valid' : 'error',
          message: String(data.message || data.error || `HTTP ${res.status}`),
          ...(typeof data.latencyMs === 'number' ? { latencyMs: data.latencyMs } : {}),
        },
      }));
    } catch (err) {
      setCustomKeyTestStatus((prev) => ({
        ...prev,
        [entry.id]: {
          status: 'error',
          message: err instanceof Error ? err.message : 'Connection failed',
        },
      }));
    }
  };

  const handleExportKeysBackup = () => {
    const sourceKeys = isAdminUser
      ? draftKeys
      : stripSecretsFromKeysConfig(draftKeys, false, true);
    const json = buildSerializableKeysBackupJson(sourceKeys);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`nexora-api-keys-backup-${dateStamp}.json`, json, 'application/json');
    notify(
      'success',
      'Backup Downloaded',
      `Exported ${countAllSavedApiKeys(sourceKeys, isAdminUser)} saved keys safely to JSON backup.`
    );
  };

  const handleImportKeysBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rawText = await file.text();
      const parsedBackup = parseKeysBackupImportJson(rawText);
      if (!parsedBackup) {
        notify(
          'error',
          'Invalid Backup File',
          'Selected file is not a valid NEXORA API keys JSON backup.'
        );
        return;
      }
      const safeIncoming = isAdminUser
        ? parsedBackup
        : stripSecretsFromKeysConfig(parsedBackup, false, true);
      const merged = mergeApiKeysNonDestructive(draftKeys, safeIncoming, {
        preferIncomingSecrets: false,
      });
      const safeMerged = isAdminUser
        ? merged
        : stripSecretsFromKeysConfig(merged, false, true);
      setDraftKeys(safeMerged);
      setKeys(safeMerged);
      await persistKeysConfig(safeMerged);
      notify(
        'success',
        'Backup Merged & Saved',
        `Restored backup cleanly (${countAllSavedApiKeys(safeMerged, isAdminUser)} total keys active without overwriting existing keys).`
      );
    } catch (err) {
      notify(
        'error',
        'Backup Import Failed',
        err instanceof Error ? err.message : 'Unable to read the backup file.'
      );
    }
  };

  const handleSaveSnapshot = (e: React.FormEvent) => {
    e.preventDefault();
    const label = snapshotName.trim() || `${platform} Build ${snapshots.length + 1}`;
    const next: SavedSnapshot = {
      id: `snap-${Date.now()}`,
      name: label,
      platform,
      generatorPreset,
      packageId: resolvedCapacitorPackageId,
      prompt,
      code: bundledHtml,
      files,
      updatedAt: new Date().toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    const updated = [next, ...snapshots].slice(0, 12);
    const writeRes = writeLocalStorageSafe(SNAPSHOTS_STORAGE_KEY, JSON.stringify(updated));
    if (!writeRes.ok) {
      const msg =
        writeRes.errorMessage ||
        'Could not save snapshot because browser localStorage is full.';
      setStorageQuotaWarning(msg);
      notify(
        'error',
        writeRes.quotaExceeded ? 'Snapshot Storage Full (QuotaExceededError)' : 'Snapshot Save Failed',
        msg
      );
      return;
    }
    setStorageQuotaWarning(null);
    setSnapshots(updated);
    setSnapshotName('');
    notify('success', 'Snapshot Saved', `Saved local snapshot "${label}".`);
  };

  const handleLoadSnapshot = useCallback((snap: SavedSnapshot) => {
    const loadedFiles = snap.files ?? splitHtmlToProjectFiles(snap.code);
    if (!preserveConsoleLogs) {
      setConsoleEntries([]);
    }
    setPlatform(snap.platform);
    setGeneratorPreset(
      snap.generatorPreset === 'app-builder'
        ? 'app-builder'
        : snap.generatorPreset === 'offline-pwa'
          ? 'offline-pwa'
          : snap.generatorPreset === 'capacitor-android'
            ? 'capacitor-android'
            : snap.generatorPreset === 'spatial-3d-8d'
              ? 'spatial-3d-8d'
              : 'standard'
    );
    setCapacitorPackageId(
      sanitizeAndroidPackageId(snap.packageId) || buildAndroidPackageIdFromAppName(snap.name)
    );
    setPrompt(snap.prompt);
    setFiles(loadedFiles);
    setActiveFile('index.html');
    setPreviewHtml(buildPreviewHtml(loadedFiles));
    setIframeKey((k) => k + 1);
    setPreviewViewport(snap.platform === 'Android APK' ? 'mobile' : 'desktop');
    setActiveNav('Code Editor');
    notify('info', 'Snapshot Loaded', `Loaded "${snap.name}" into Code Editor.`);
  }, [preserveConsoleLogs, buildPreviewHtml, notify]);

  const handleDeleteSnapshot = (id: string) => {
    const updated = snapshots.filter((s) => s.id !== id);
    const writeRes = writeLocalStorageSafe(SNAPSHOTS_STORAGE_KEY, JSON.stringify(updated));
    if (!writeRes.ok) {
      notify(
        'error',
        'Snapshot Storage Error',
        writeRes.errorMessage || 'Failed to update snapshots in browser storage.'
      );
      return;
    }
    setStorageQuotaWarning(null);
    setSnapshots(updated);
    setDeleteSnapshotConfirmTarget(null);
    notify('info', 'Snapshot Deleted', 'Removed saved local snapshot.');
  };

  const handleInjectBackendIntoGeneratedApp = (
    target: BackendDatabaseTarget = keys.backendDatabase
  ) => {
    if (target === 'none') {
      notify(
        'warning',
        'Select a Backend Database',
        'Choose Firebase, Supabase, or Both before injecting SDK boilerplate into script.js.'
      );
      return;
    }
    const updatedScript = injectBackendSdkIntoScriptJs(files['script.js'] || '', {
      backend: target,
      firebaseConfig: keys.firebaseConfig,
      supabaseConfig: keys.supabaseConfig,
    });
    const nextFiles = { ...files, 'script.js': updatedScript };
    setFiles(nextFiles);
    setActiveFile('script.js');
    setPreviewHtml(buildPreviewHtml(nextFiles));
    setIframeKey((k) => k + 1);
    setActiveNav('Code Editor');
    notify(
      'success',
      `${BACKEND_DATABASE_LABELS[target]} SDK Injected`,
      `Added initialized ${BACKEND_DATABASE_LABELS[target]} SDK boilerplate & NEXORA_ENV config to script.js.`
    );
  };

  const handleSanitizeHttpsPaths = () => {
    const resolvedName =
      projectName.trim() || extractAppTitleFromFiles(files, 'NEXORA App');
    const cleanedFiles = sanitizeProjectFilesForHttps(files, {
      appName: resolvedName,
    });
    setFiles(cleanedFiles);
    setPreviewHtml(buildPreviewHtml(cleanedFiles));
    setIframeKey((k) => k + 1);
    notify(
      'success',
      'HTTPS & Relative Paths Applied',
      'Upgraded external links to https:// and normalized asset, manifest, and service worker paths to ./ for HTTPS hosting.'
    );
  };

  // Supabase Live Auth & Postgres CRUD Handlers
  const handleSupabaseAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseClient) {
      setSupabaseAuthError('Enter your Supabase Project URL and Anon Key in Settings first.');
      return;
    }
    setSupabaseAuthBusy(true);
    setSupabaseAuthError(null);
    try {
      if (supabaseAuthMode === 'signup') {
        const res = await signUpSupabaseEmail(
          supabaseClient,
          supabaseAuthEmail,
          supabaseAuthPassword
        );
        if (res.user) {
          setSupabaseUser(res.user);
        }
        notify(
          'success',
          'Supabase Account Created',
          res.needsEmailConfirmation
            ? 'Check your email inbox to confirm your Supabase account.'
            : 'Signed in to your Supabase project.'
        );
      } else {
        const user = await signInSupabaseEmail(
          supabaseClient,
          supabaseAuthEmail,
          supabaseAuthPassword
        );
        setSupabaseUser(user);
        notify('success', 'Signed In to Supabase', `Authenticated as ${user.email || user.id}.`);
      }
      setSupabaseAuthPassword('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Supabase authentication failed.';
      setSupabaseAuthError(msg);
      notify('error', 'Supabase Auth Failed', msg);
    } finally {
      setSupabaseAuthBusy(false);
    }
  };

  const handleSupabaseSignOut = async () => {
    if (!supabaseClient) return;
    try {
      await signOutSupabase(supabaseClient);
      setSupabaseUser(null);
      notify('info', 'Signed Out', 'Disconnected from Supabase Auth session.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Supabase sign-out failed.';
      notify('error', 'Sign-Out Failed', msg);
    }
  };

  const handleLoadSupabaseRows = async () => {
    if (!supabaseClient) {
      setSupabaseCrudError('Configure your Supabase Project URL and Anon Key in Settings first.');
      return;
    }
    setSupabaseCrudBusy(true);
    setSupabaseCrudError(null);
    try {
      const rows = await listSupabaseTableRows(supabaseClient, supabaseTableName);
      setSupabaseRows(rows);
      notify('info', 'Supabase Rows Loaded', `Fetched ${rows.length} row(s) from "${supabaseTableName}".`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load rows from Supabase.';
      setSupabaseCrudError(msg);
      notify('error', 'Supabase Query Failed', msg);
    } finally {
      setSupabaseCrudBusy(false);
    }
  };

  const handleInsertSupabaseRow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseClient) {
      setSupabaseCrudError('Configure your Supabase Project URL and Anon Key in Settings first.');
      return;
    }
    const cleanTitle = supabaseRowTitle.trim();
    if (!cleanTitle) return;
    setSupabaseCrudBusy(true);
    setSupabaseCrudError(null);
    try {
      const created = await insertSupabaseTableRow(supabaseClient, supabaseTableName, {
        title: cleanTitle,
      });
      setSupabaseRows((prev) => [created, ...prev]);
      setSupabaseRowTitle('');
      notify('success', 'Row Inserted', `Added record to Supabase table "${supabaseTableName}".`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to insert row into Supabase.';
      setSupabaseCrudError(msg);
      notify('error', 'Supabase Insert Failed', msg);
    } finally {
      setSupabaseCrudBusy(false);
    }
  };

  const handleDeleteSupabaseRow = async (rowId: string | number) => {
    if (!supabaseClient) return;
    setSupabaseCrudBusy(true);
    setSupabaseCrudError(null);
    try {
      await deleteSupabaseTableRow(supabaseClient, supabaseTableName, rowId);
      setSupabaseRows((prev) => prev.filter((r) => r.id !== rowId));
      notify('info', 'Row Deleted', `Removed record ${String(rowId)} from "${supabaseTableName}".`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete row from Supabase.';
      setSupabaseCrudError(msg);
      notify('error', 'Supabase Delete Failed', msg);
    } finally {
      setSupabaseCrudBusy(false);
    }
  };

  const refreshGitHubConnection = useCallback(async (tokenValue: string) => {
    const cleanToken = tokenValue.trim();
    if (!cleanToken) {
      setGithubUser(null);
      setGithubRepos([]);
      setGithubConnError(null);
      setGithubCommits([]);
      return;
    }

    setGithubVerifying(true);
    setGithubConnError(null);
    try {
      const [profile, repos] = await Promise.all([
        verifyGitHubToken(cleanToken),
        listUserGitHubRepos(cleanToken).catch(() => []),
      ]);
      setGithubUser(profile);
      setGithubRepos(repos);
    } catch (err: unknown) {
      setGithubUser(null);
      setGithubRepos([]);
      setGithubConnError(
        err instanceof Error ? err.message : 'Unable to verify GitHub token.'
      );
    } finally {
      setGithubVerifying(false);
    }
  }, []);

  const refreshGitHubCommits = useCallback(
    async (tokenValue: string, repoSlug: string, branchName: string) => {
      const cleanToken = tokenValue.trim();
      const slug = normalizeRepoSlug(repoSlug);
      if (!cleanToken || !slug || !slug.includes('/')) {
        setGithubCommits([]);
        return;
      }

      setGithubCommitsLoading(true);
      try {
        const list = await fetchGitHubCommitHistory(cleanToken, slug, branchName);
        setGithubCommits(list);
      } catch {
        setGithubCommits([]);
      } finally {
        setGithubCommitsLoading(false);
      }
    },
    []
  );

  // Auto-verify GitHub PAT whenever token changes
  useEffect(() => {
    refreshGitHubConnection(keys.githubToken);
  }, [keys.githubToken, refreshGitHubConnection]);

  // Auto-load commit history when GitHub tab is open and repo is configured
  useEffect(() => {
    if (activeNav === 'GitHub' && keys.githubToken.trim() && keys.githubRepo.trim()) {
      refreshGitHubCommits(keys.githubToken, keys.githubRepo, githubBranch);
    }
  }, [activeNav, keys.githubToken, keys.githubRepo, githubBranch, refreshGitHubCommits]);

  // Clear cached Netlify site ID whenever the Netlify PAT changes
  useEffect(() => {
    setNetlifyExistingSiteId(null);
  }, [keys.netlifyToken]);

  const handleSelectGitHubRepo = (fullName: string, defaultBranch?: string) => {
    const nextKeys = { ...keys, githubRepo: fullName };
    setKeys(nextKeys);
    setDraftKeys(nextKeys);
    if (defaultBranch) setGithubBranch(defaultBranch);
    if (ciBuildPhase !== 'pushing') {
      setCiRun(null);
      setCiJobs([]);
      setCiArtifacts([]);
      setCiError(null);
      setCiBuildPhase('idle');
    }
    void persistKeysConfig(nextKeys);
  };

  const handleCreateGitHubRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    setGithubResult(null);
    setGithubConnError(null);

    if (!keys.githubToken.trim()) {
      setGithubResult({
        message: 'Add your GitHub Personal Access Token in Settings first.',
      });
      return;
    }

    setGithubCreatingRepo(true);
    try {
      const created = await createGitHubRepository(keys.githubToken, {
        name: githubNewRepoName,
        description: githubNewRepoDesc,
        isPrivate: githubNewRepoPrivate,
      });

      const nextKeys = { ...keys, githubRepo: created.fullName };
      setKeys(nextKeys);
      setDraftKeys(nextKeys);
      setGithubBranch(created.defaultBranch || 'main');
      setGithubRepos((prev) => [created, ...prev.filter((r) => r.fullName !== created.fullName)]);
      void persistKeysConfig(nextKeys);
      setGithubResult({
        url: created.htmlUrl,
        message: `Created repository ${created.fullName} and set as active target.`,
      });
      notify('success', 'Repository Created', `Provisioned ${created.fullName} on GitHub.`);
      await refreshGitHubCommits(keys.githubToken, created.fullName, created.defaultBranch);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create repository.';
      setGithubResult({ message: msg });
      notify('error', 'GitHub Repo Creation Failed', msg);
    } finally {
      setGithubCreatingRepo(false);
    }
  };

  const githubManifestFiles = useMemo(() => {
    const appTitle = projectName.trim() || extractAppTitleFromFiles(files, 'NEXORA App');
    return buildGitHubPushManifest(
      files,
      platform,
      appTitle,
      githubIncludeConfigs,
      resolvedCapacitorPackageId
    );
  }, [files, platform, projectName, githubIncludeConfigs, resolvedCapacitorPackageId]);

  const handleGithubPush = async (e: React.FormEvent) => {
    e.preventDefault();
    setGithubResult(null);
    setGithubPushedFiles([]);
    setGithubPushProgress(null);

    if (!keys.githubToken.trim() || !keys.githubRepo.trim()) {
      const msg = 'Add a GitHub Personal Access Token and select or create a repository first.';
      setGithubResult({ message: msg });
      notify('warning', 'GitHub Setup Incomplete', msg);
      return;
    }

    const repoSlug = normalizeRepoSlug(keys.githubRepo);
    setGithubPushing(true);
    try {
      const pushed = await pushFilesToGitHubContentsApi(keys.githubToken, {
        repoFullName: repoSlug,
        branch: githubBranch,
        commitMessage: githubCommitMsg,
        filesToPush: githubManifestFiles,
        onProgress: (index, total, filePath) => {
          setGithubPushProgress(`Pushing ${index} / ${total}: ${filePath}`);
        },
      });

      setGithubPushedFiles(pushed);
      setGithubPushProgress(null);
      setGithubResult({
        url: `https://github.com/${repoSlug}/tree/${encodeURIComponent(githubBranch.trim() || 'main')}`,
        message: `Pushed ${pushed.length} files to ${repoSlug} (${githubBranch}).`,
      });
      notify('success', 'Pushed to GitHub', `Committed ${pushed.length} files to ${repoSlug}.`);
      await refreshGitHubCommits(keys.githubToken, repoSlug, githubBranch);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'GitHub push failed.';
      setGithubPushProgress(null);
      setGithubResult({ message: msg });
      notify('error', 'GitHub Push Failed', msg);
    } finally {
      setGithubPushing(false);
    }
  };

  // Build & Export: Website ZIP via JSZip CDN
  const handleExportWebsiteZip = async () => {
    setZipExporting(true);
    setZipError(null);
    try {
      const appTitle = extractAppTitleFromFiles(files, 'NEXORA Website');
      const result = await exportWebsiteZip({
        files,
        appName: appTitle,
        prompt,
        localApiUrl: keys.localApiUrl,
        pythonApiUrl: keys.pythonApiUrl,
      });
      setLastZipResult(result);
      void recordPlatformMetric(firebaseBundle, 'zipExports', 1);
      notify(
        'success',
        'Website ZIP Exported',
        `Downloaded ${result.filename} (${(result.byteLength / 1024).toFixed(1)} KB, ${result.fileCount} files).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to build Website ZIP archive.';
      setZipError(msg);
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'build',
        title: 'ZIP Export Failed',
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform,
      });
      notify('error', 'ZIP Export Failed', msg);
    } finally {
      setZipExporting(false);
    }
  };

  // Build & Export: Download Offline-Ready PWA Bundle (.zip with standalone-HTML fallback)
  const handleDownloadOfflineApp = async () => {
    setOfflineZipExporting(true);
    setZipError(null);
    try {
      const appTitle =
        projectName.trim() || extractAppTitleFromFiles(files, 'NEXORA Offline App');
      const result = await exportOfflineAppZip({
        files,
        appName: appTitle,
        prompt,
        localApiUrl: keys.localApiUrl,
        pythonApiUrl: keys.pythonApiUrl,
      });
      setLastZipResult(result);
      void recordPlatformMetric(firebaseBundle, 'zipExports', 1);
      notify(
        'success',
        'Offline App Downloaded',
        result.fallbackUsed === 'standalone-html'
          ? `ZIP fallback triggered: downloaded standalone offline HTML (${result.filename}).`
          : `Downloaded ${result.filename} (${(result.byteLength / 1024).toFixed(1)} KB, ${result.fileCount} files incl. service-worker.js, manifest.json, PNG icons & README.md).`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to package Offline App bundle.';
      setZipError(msg);
      notify('error', 'Offline Export Failed', msg);
    } finally {
      setOfflineZipExporting(false);
    }
  };

  // Build & Export: Download Android Native APK Project ZIP for CodeAssist / AIDE / Termux
  const handleExportAndroidNativeApk = async () => {
    setAndroidApkExporting(true);
    setZipError(null);
    try {
      const appTitle =
        projectName.trim() || extractAppTitleFromFiles(files, 'NexoraApp');
      const result = await exportAndroidNativeProjectZip({
        files,
        appName: appTitle,
        packageId: resolvedCapacitorPackageId,
        prompt,
      });
      setLastZipResult(result);
      void recordPlatformMetric(firebaseBundle, 'zipExports', 1);
      notify(
        'success',
        'Android APK Project Exported',
        `Downloaded ${result.filename} (${(result.byteLength / 1024).toFixed(1)} KB, ${result.fileCount} files incl. AndroidManifest.xml, MainActivity.java, Gradle & www/). Open in CodeAssist, AIDE, or Termux on Android to build your APK!`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to package Android APK project.';
      setZipError(msg);
      notify('error', 'Android APK Export Failed', msg);
    } finally {
      setAndroidApkExporting(false);
    }
  };


  // Build & Export: Download Full Source + .env.example for VS Code
  const handleExportFullSourceEnv = async () => {
    setSourceEnvExporting(true);
    setZipError(null);
    try {
      const appTitle = extractAppTitleFromFiles(files, 'NEXORA Project');
      const result = await exportFullSourceWithEnvZip({
        files,
        appName: appTitle,
        platform,
        prompt,
      });
      setLastZipResult(result);
      void recordPlatformMetric(firebaseBundle, 'zipExports', 1);
      notify(
        'success',
        'Full Source + .env.example Exported',
        `Downloaded ${result.filename} (${result.fileCount} files, ready for VS Code).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to export VS Code source package.';
      setZipError(msg);
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'build',
        title: 'Full Source Export Failed',
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform,
      });
      notify('error', 'Source Export Failed', msg);
    } finally {
      setSourceEnvExporting(false);
    }
  };

  // Build & Export: Export Capacitor Web Bundle (www/index.html, style.css, script.js, manifest.json + starter capacitor.config.json) for local Android Studio APK builds
  const handleExportCapacitorWebBundle = async () => {
    setCapacitorBundleExporting(true);
    setZipError(null);
    try {
      const appTitle =
        projectName.trim() ||
        activeCloudProjectName.trim() ||
        extractAppTitleFromFiles(files, 'NexoraApp');
      const result = await exportCapacitorWebBundleZip({
        files,
        appName: appTitle,
        packageId: resolvedCapacitorPackageId,
        prompt,
      });
      setLastZipResult(result);
      void recordPlatformMetric(firebaseBundle, 'zipExports', 1);
      notify(
        'success',
        'Capacitor Web Bundle Exported',
        `Downloaded ${result.filename} (${result.fileCount} files, appId: ${resolvedCapacitorPackageId}). Extract and run "npm install && npx cap add android && npx cap open android" in Android Studio.`
      );
      setStatusNotice(
        `Exported ${result.filename} with www/* and capacitor.config.json (${resolvedCapacitorPackageId}).`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to package Capacitor Web Bundle archive.';
      setZipError(msg);
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'build',
        title: 'Capacitor Web Bundle Export Failed',
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform,
      });
      notify('error', 'Capacitor Bundle Export Failed', msg);
    } finally {
      setCapacitorBundleExporting(false);
    }
  };

  // Save Project to Local Drive (dedicated project-named folder via File System Access API or structured ZIP folder fallback)
  const handleSaveProjectToLocalDrive = async () => {
    const resolvedProjectName =
      projectName.trim() ||
      activeCloudProjectName.trim() ||
      extractAppTitleFromFiles(files, 'NEXORA-Project');

    setLocalDriveSaving(true);
    setZipError(null);
    try {
      const result = await saveProjectToLocalDrive({
        projectName: resolvedProjectName,
        files,
      });

      if (result.canceled) {
        notify(
          'info',
          'Folder Selection Canceled',
          `No files were written for "${result.folderName}/".`
        );
        return;
      }

      setLastLocalDriveSave(result);
      if (result.method === 'fs-access') {
        notify(
          'success',
          'Saved Project Folder to Local Drive',
          `Wrote ${result.fileCount} files into dedicated folder "${result.folderName}/".`
        );
      } else {
        notify(
          'success',
          'Downloaded Project Folder Archive',
          `Saved ${result.fileCount} files organized inside folder "${result.folderName}/" (${result.filename}).`
        );
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to save project folder to local drive.';
      setZipError(msg);
      notify('error', 'Local Drive Save Failed', msg);
    } finally {
      setLocalDriveSaving(false);
    }
  };

  // Save PNG icon / splash from HTML5 Canvas Studio into workspace assets/
  const handleSaveStudioAsset = (
    assetPath: 'assets/icon.png' | 'assets/splash.png',
    dataUrl: string
  ) => {
    setFiles((prev) => {
      const next: ProjectFiles = {
        ...prev,
        [assetPath]: dataUrl,
      };
      if (assetPath === 'assets/icon.png' && prev['manifest.json']) {
        try {
          const parsedManifest = JSON.parse(prev['manifest.json']);
          const iconsArr = Array.isArray(parsedManifest.icons) ? parsedManifest.icons : [];
          const withoutCustom = iconsArr.filter(
            (item: any) => item?.src !== 'assets/icon.png'
          );
          parsedManifest.icons = [
            {
              src: 'assets/icon.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
            ...withoutCustom,
          ];
          next['manifest.json'] = JSON.stringify(parsedManifest, null, 2);
        } catch {
          // preserve manifest.json if user edited invalid JSON
        }
      }
      return next;
    });
    setActiveFile(assetPath);
    notify(
      'success',
      `Saved ${assetPath}`,
      assetPath === 'assets/icon.png'
        ? 'Added 512×512 app icon to assets/icon.png for APK, EXE & Web exports.'
        : 'Added 1080×1920 splash screen to assets/splash.png.'
    );
  };

  // Build & Export: Deploy Live Website (In-memory ZIP -> Netlify Sites Deploy API or Vercel API + Mobile QR Code)
  const handleDeployLiveWebsite = async (reuseExistingSite = false) => {
    const provider = deployTargetProvider;
    const token =
      provider === 'vercel' ? keys.vercelToken.trim() : keys.netlifyToken.trim();

    if (!token) {
      const label = provider === 'vercel' ? 'Vercel Hosting' : 'Netlify Hosting';
      const msg = isAdminUser
        ? `Save your ${provider === 'vercel' ? 'Vercel Token' : 'Netlify Personal Access Token'} in Settings / API Keys before deploying live.`
        : `${label} is managed by your administrator and is not configured yet.`;
      setDeployError(msg);
      notify(
        'warning',
        `${label} Unavailable`,
        msg,
        isAdminUser ? { label: 'Open Settings', onAction: openSettings } : undefined
      );
      if (isAdminUser) openSettings();
      return;
    }

    if (!firebaseBundle || !firebaseUser) {
      const msg = 'Sign in with Firebase Auth before deploying live websites.';
      setDeployError(msg);
      notify('warning', 'Sign In Required', msg);
      return;
    }

    setDeployingLive(true);
    setDeployError(null);

    try {
      const idToken = await getFirebaseIdToken(firebaseBundle);
      if (!idToken) {
        throw new Error('Unable to verify your Firebase Auth session for live deployment.');
      }
      const fbApiKey = keys.firebaseConfig.apiKey.trim();
      const fbProjectId = keys.firebaseConfig.projectId.trim();
      const fbDbId = keys.firebaseConfig.firestoreDatabaseId?.trim() || '';

      const appTitle = extractAppTitleFromFiles(files, 'NEXORA App');
      const builtZip = await buildWebsiteZipBlob({
        files,
        appName: appTitle,
        prompt,
        localApiUrl: keys.localApiUrl,
        pythonApiUrl: keys.pythonApiUrl,
      });
      const siteSlug = slugifyAppName(deploySiteName.trim() || appTitle, 'nexora-app');

      let deployResponse: Response;
      if (provider === 'vercel') {
        deployResponse = await fetch(resolveBackendUrl('/api/deploy/vercel'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
            ...(fbApiKey ? { 'X-Firebase-Api-Key': fbApiKey } : {}),
          },
          body: JSON.stringify({
            token,
            projectName: siteSlug,
            files: builtZip.packageMap,
            firebaseIdToken: idToken,
            ...(fbApiKey ? { firebaseApiKey: fbApiKey } : {}),
            ...(fbProjectId ? { firebaseProjectId: fbProjectId } : {}),
            ...(fbDbId ? { firestoreDatabaseId: fbDbId } : {}),
          }),
        });
      } else {
        const zipBase64 = await blobToBase64(builtZip.blob);
        deployResponse = await fetch(resolveBackendUrl('/api/deploy/netlify'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
            ...(fbApiKey ? { 'X-Firebase-Api-Key': fbApiKey } : {}),
          },
          body: JSON.stringify({
            token,
            zipBase64,
            siteName: siteSlug,
            siteId: reuseExistingSite && netlifyExistingSiteId ? netlifyExistingSiteId : undefined,
            firebaseIdToken: idToken,
            ...(fbApiKey ? { firebaseApiKey: fbApiKey } : {}),
            ...(fbProjectId ? { firebaseProjectId: fbProjectId } : {}),
            ...(fbDbId ? { firestoreDatabaseId: fbDbId } : {}),
          }),
        });
      }

      const data = await deployResponse.json().catch(() => ({}));
      if (!deployResponse.ok || !data?.liveUrl) {
        if (provider === 'netlify' && reuseExistingSite && deployResponse.status === 404) {
          setNetlifyExistingSiteId(null);
        }
        throw new Error(data?.error || `Deployment failed (${deployResponse.status}).`);
      }

      const liveUrl = String(data.liveUrl);
      let qrDataUrl = '';
      try {
        qrDataUrl = await QRCode.toDataURL(liveUrl, {
          width: 240,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: {
            dark: '#060918',
            light: '#ffffff',
          },
        });
      } catch {
        qrDataUrl = '';
      }

      if (provider === 'netlify' && data.siteId) {
        setNetlifyExistingSiteId(String(data.siteId));
      }

      setLiveQrDataUrl(qrDataUrl.startsWith('data:image/png;base64,') ? qrDataUrl : '');
      setLiveDeployResult({
        provider,
        liveUrl,
        adminUrl: String(data.adminUrl || ''),
        siteId: String(data.siteId || ''),
        siteName: String(data.siteName || siteSlug),
        deployId: String(data.deployId || ''),
        state: String(data.state || 'ready'),
        zipBytes: builtZip.byteLength,
        fileCount: builtZip.fileCount,
        deployedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      });

      void recordPlatformMetric(
        firebaseBundle,
        provider === 'vercel' ? 'vercelDeploys' : 'netlifyDeploys',
        1
      );

      notify(
        'success',
        'Live Website Deployed',
        `Published to ${liveUrl} (${builtZip.fileCount} files · ${(builtZip.byteLength / 1024).toFixed(1)} KB).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to deploy live website.';
      setDeployError(msg);
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'deploy',
        title: `${provider === 'vercel' ? 'Vercel' : 'Netlify'} Deploy Failed`,
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform,
      });
      notify('error', 'Live Deploy Failed', msg);
    } finally {
      setDeployingLive(false);
    }
  };

  const handleCopyLiveDeployUrl = async () => {
    if (!liveDeployResult?.liveUrl) return;
    try {
      await navigator.clipboard.writeText(liveDeployResult.liveUrl);
      setCopiedLiveUrl(true);
      window.setTimeout(() => setCopiedLiveUrl(false), 1800);
      notify('success', 'Live URL Copied', liveDeployResult.liveUrl);
    } catch {
      notify('error', 'Clipboard Restricted', 'Copy the live URL directly from the link box.');
    }
  };

  // Build & Export: Fetch Recent GitHub Actions Runs
  const loadRecentWorkflowRuns = useCallback(async () => {
    const token = keys.githubToken.trim();
    const repoSlug = normalizeRepoSlug(keys.githubRepo);
    if (!token || !repoSlug || !repoSlug.includes('/')) {
      setCiRecentRuns([]);
      return;
    }
    setCiRecentRunsLoading(true);
    try {
      const runs = await fetchWorkflowRunsForRepo(token, repoSlug, githubBranch);
      setCiRecentRuns(runs);
    } catch {
      setCiRecentRuns([]);
    } finally {
      setCiRecentRunsLoading(false);
    }
  }, [keys.githubToken, keys.githubRepo, githubBranch]);

  useEffect(() => {
    if (activeNav === 'Build & Export' && keys.githubToken.trim() && keys.githubRepo.trim()) {
      loadRecentWorkflowRuns();
    }
  }, [activeNav, keys.githubToken, keys.githubRepo, loadRecentWorkflowRuns]);

  const appendCiLog = useCallback((line: string) => {
    const ts = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setCiBuildLogs((prev) => [...prev.slice(-60), `[${ts}] ${line}`]);
  }, []);

  const inspectWorkflowRunDetails = useCallback(
    async (run: GitHubWorkflowRun) => {
      const token = keys.githubToken.trim();
      const repoSlug = normalizeRepoSlug(keys.githubRepo);
      if (!token || !repoSlug) return;

      setCiRun(run);
      setCiError(null);
      setCiArtifactNotice(null);
      setCiCommitSha(run.headSha || null);
      setCiCommitUrl(
        run.headSha ? `https://github.com/${repoSlug}/commit/${run.headSha}` : null
      );

      if (run.name.toLowerCase().includes('apk') || run.name.toLowerCase().includes('android')) {
        setCiBuildTarget('apk');
      } else if (
        run.name.toLowerCase().includes('exe') ||
        run.name.toLowerCase().includes('windows')
      ) {
        setCiBuildTarget('exe');
      }

      try {
        const jobs = await fetchWorkflowRunJobs(token, repoSlug, run.id);
        setCiJobs(jobs);
        if (run.status === 'completed') {
          if (run.conclusion === 'success') {
            setCiBuildPhase('completed');
            const artifacts = await fetchWorkflowRunArtifacts(token, repoSlug, run.id);
            setCiArtifacts(artifacts);
          } else {
            setCiBuildPhase('failed');
            setCiArtifacts([]);
            setCiError(`Workflow #${run.runNumber} finished with status "${run.conclusion || 'failed'}".`);
          }
        } else {
          setCiBuildPhase('polling');
          setCiArtifacts([]);
          setCiPollCountdown(10);
        }
      } catch (err: unknown) {
        setCiError(err instanceof Error ? err.message : 'Unable to inspect workflow run.');
      }
    },
    [keys.githubToken, keys.githubRepo]
  );

  const pollActiveWorkflowRun = useCallback(async () => {
    const token = keys.githubToken.trim();
    const repoSlug = normalizeRepoSlug(keys.githubRepo);
    if (!token || !repoSlug || !repoSlug.includes('/')) return;

    try {
      let matchedRun: GitHubWorkflowRun | undefined;

      if (ciRun?.id) {
        const runs = await fetchWorkflowRunsForRepo(token, repoSlug, githubBranch);
        setCiRecentRuns(runs);
        matchedRun = runs.find((r) => r.id === ciRun.id);
      }

      if (!matchedRun && ciCommitSha) {
        const bySha = await fetchWorkflowRunsForRepo(token, repoSlug, githubBranch, ciCommitSha);
        matchedRun = bySha[0];
      }

      if (!matchedRun) {
        const recent = await fetchWorkflowRunsForRepo(token, repoSlug, githubBranch);
        setCiRecentRuns(recent);
        const minTime = (ciPushTriggeredAtMs ?? Date.now()) - 30000;
        matchedRun = recent.find((r) => {
          const created = Date.parse(r.createdAt);
          return (
            (ciCommitSha && r.headSha === ciCommitSha) ||
            (!Number.isNaN(created) && created >= minTime)
          );
        });
      }

      if (!matchedRun) {
        appendCiLog('Waiting for GitHub Actions to queue the workflow run...');
        return;
      }

      setCiRun(matchedRun);
      const jobs = await fetchWorkflowRunJobs(token, repoSlug, matchedRun.id);
      setCiJobs(jobs);

      if (matchedRun.status === 'completed') {
        if (matchedRun.conclusion === 'success') {
          appendCiLog(
            `Workflow #${matchedRun.runNumber} (${matchedRun.name}) succeeded. Fetching artifacts...`
          );
          const artifacts = await fetchWorkflowRunArtifacts(token, repoSlug, matchedRun.id);
          setCiArtifacts(artifacts);
          setCiBuildPhase('completed');
          appendCiLog(
            artifacts.length > 0
              ? `Ready: ${artifacts.map((a) => a.name).join(', ')}.`
              : 'Workflow completed, but no artifacts were returned.'
          );
          notify(
            'success',
            `Build #${matchedRun.runNumber} Succeeded`,
            artifacts.length > 0
              ? `Compiled artifact ready: ${artifacts.map((a) => a.name).join(', ')}.`
              : 'GitHub Actions workflow completed.'
          );
        } else {
          setCiBuildPhase('failed');
          setCiArtifacts([]);
          const failMsg = `Build #${matchedRun.runNumber} failed (${matchedRun.conclusion || 'failure'}). Inspect step details or view logs on GitHub.`;
          setCiError(failMsg);
          appendCiLog(failMsg);
          void logPlatformErrorToFirestore(firebaseBundle, {
            source: 'build',
            title: `GitHub Actions ${ciBuildTarget === 'exe' ? 'EXE' : 'APK'} Build Failed`,
            message: failMsg,
            userEmail: firebaseUser?.email,
            userId: firebaseUser?.uid,
            platform,
          });
          notify('error', `Build #${matchedRun.runNumber} Failed`, failMsg);
        }
      } else {
        const activeJob = jobs.find((j) => j.status === 'in_progress') || jobs[0];
        const activeStep = activeJob?.steps.find((s) => s.status === 'in_progress');
        appendCiLog(
          activeStep
            ? `Run #${matchedRun.runNumber} (${matchedRun.status}): ${activeStep.name}`
            : `Run #${matchedRun.runNumber}: ${matchedRun.status}`
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Workflow polling error.';
      appendCiLog(`Polling warning: ${msg}`);
    }
  }, [
    keys.githubToken,
    keys.githubRepo,
    githubBranch,
    ciRun?.id,
    ciCommitSha,
    ciPushTriggeredAtMs,
    ciBuildTarget,
    firebaseBundle,
    firebaseUser?.email,
    firebaseUser?.uid,
    platform,
    appendCiLog,
    notify,
  ]);

  // Poll GitHub Actions Workflow Runs API every 10 seconds while build is running
  useEffect(() => {
    if (ciBuildPhase !== 'polling') return;

    setCiPollCountdown(10);
    const pollInterval = window.setInterval(() => {
      setCiPollCountdown(10);
      pollActiveWorkflowRun();
    }, 10000);

    const countdownInterval = window.setInterval(() => {
      setCiPollCountdown((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);

    return () => {
      window.clearInterval(pollInterval);
      window.clearInterval(countdownInterval);
    };
  }, [ciBuildPhase, pollActiveWorkflowRun]);

  // Trigger Real Android APK (Capacitor) or Windows EXE (Electron) Cloud Build
  const handleTriggerCloudBuild = async (target: 'apk' | 'exe') => {
    setCiError(null);
    setCiArtifactNotice(null);

    if (!keys.githubToken.trim()) {
      const msg = isAdminUser
        ? 'Add your GitHub Personal Access Token (repo + workflow scopes) in Settings first.'
        : 'GitHub CI/CD integration is managed by your administrator and is not configured yet.';
      setCiError(msg);
      notify(
        'warning',
        isAdminUser ? 'GitHub PAT Required' : 'GitHub Integration Unavailable',
        msg,
        isAdminUser ? { label: 'Open Settings', onAction: openSettings } : undefined
      );
      if (isAdminUser) openSettings();
      return;
    }

    const repoSlug = normalizeRepoSlug(keys.githubRepo);
    if (!repoSlug || !repoSlug.includes('/')) {
      const msg = 'Select or create a GitHub repository ("owner/repo") before starting a cloud build.';
      setCiError(msg);
      notify('warning', 'Repository Required', msg);
      return;
    }

    const targetLabel = target === 'apk' ? 'Android APK (Capacitor)' : 'Windows EXE (Electron)';
    const appTitle = projectName.trim() || extractAppTitleFromFiles(files, 'NexoraApp');
    const branch = githubBranch.trim() || 'main';

    setCiBuildTarget(target);
    setCiBuildPhase('pushing');
    setCiRun(null);
    setCiJobs([]);
    setCiArtifacts([]);
    setCiCommitSha(null);
    setCiCommitUrl(null);
    setCiBuildLogs([]);

    appendCiLog(
      `Preparing ${targetLabel} project bundle (${target === 'apk' ? `appId: ${resolvedCapacitorPackageId}, ` : ''}${repoSlug} @ ${branch})...`
    );

    try {
      const projectBundle =
        target === 'apk'
          ? buildCapacitorAndroidProjectFiles({
              files,
              appName: appTitle,
              packageId: resolvedCapacitorPackageId,
              prompt,
              branch,
            })
          : buildElectronWindowsProjectFiles({
              files,
              appName: appTitle,
              prompt,
              branch,
            });

      const fileCount = Object.keys(projectBundle).length;
      appendCiLog(
        `Generated ${fileCount} files including .github/workflows/build.yml. Pushing commit to GitHub...`
      );

      const pushResult = await pushAtomicCommitToGitHub(keys.githubToken, {
        repoFullName: repoSlug,
        branch,
        commitMessage: `NEXORA CI/CD: Build ${targetLabel}`,
        filesToPush: projectBundle,
        onProgress: (stage) => {
          appendCiLog(stage);
        },
      });

      setCiCommitSha(pushResult.commitSha);
      setCiCommitUrl(pushResult.commitUrl);
      setCiPushTriggeredAtMs(Date.now());
      setCiBuildPhase('polling');
      setCiPollCountdown(10);
      void recordPlatformMetric(
        firebaseBundle,
        target === 'apk' ? 'apkBuilds' : 'exeBuilds',
        1
      );

      appendCiLog(
        `Pushed commit ${pushResult.commitSha.slice(0, 7)} (${pushResult.fileCount} files). Polling GitHub Actions every 10s...`
      );
      notify('info', 'Cloud Build Started', `Triggered ${targetLabel} build on ${repoSlug}. Polling every 10s.`);

      // Perform an initial check shortly after commit so queued run appears promptly
      window.setTimeout(() => {
        pollActiveWorkflowRun();
      }, 2800);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to push CI/CD project to GitHub.';
      setCiBuildPhase('failed');
      setCiError(msg);
      appendCiLog(`Error: ${msg}`);
      void logPlatformErrorToFirestore(firebaseBundle, {
        source: 'build',
        title: `${target.toUpperCase()} Cloud Build Trigger Failed`,
        message: msg,
        userEmail: firebaseUser?.email,
        userId: firebaseUser?.uid,
        platform,
      });
      notify('error', 'Cloud Build Trigger Failed', msg);
    }
  };

  // Admin Panel Mutation Handlers
  const handleAdminSwitchUserPlan = async (uid: string, nextPlan: UserPlan) => {
    if (!firebaseBundle || !isAdminUser) return;
    setAdminBusyUid(uid);
    try {
      await updateUserRbacInFirestore(firebaseBundle, uid, { plan: nextPlan });
      const idToken = await getFirebaseIdToken(firebaseBundle).catch(() => null);
      if (idToken) {
        const targetEmail = adminUsers.find((u) => u.uid === uid)?.email;
        await fetch(resolveBackendUrl('/api/admin/user-status'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
            ...(keys.firebaseConfig.apiKey.trim()
              ? { 'X-Firebase-Api-Key': keys.firebaseConfig.apiKey.trim() }
              : {}),
          },
          body: JSON.stringify({
            idToken,
            firebaseApiKey: keys.firebaseConfig.apiKey.trim(),
            targetUid: uid,
            plan: nextPlan,
            ...(targetEmail ? { email: targetEmail } : {}),
          }),
        }).catch(() => undefined);
      }
      setAdminUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, plan: nextPlan } : u))
      );
      if (firebaseUser?.uid === uid) {
        setCurrentUserProfile((prev) => (prev ? { ...prev, plan: nextPlan } : prev));
      }
      notify('success', 'User Plan Updated', `Switched user plan to ${nextPlan.toUpperCase()}.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update user plan.';
      notify('error', 'Plan Update Failed', msg);
    } finally {
      setAdminBusyUid(null);
    }
  };

  const handleAdminToggleUserBlock = async (uid: string, nextBlocked: boolean) => {
    if (!firebaseBundle || !isAdminUser) return;
    if (firebaseUser?.uid === uid) {
      notify('warning', 'Action Prevented', 'You cannot block your own active admin account.');
      return;
    }
    setAdminBusyUid(uid);
    try {
      await updateUserRbacInFirestore(firebaseBundle, uid, { blocked: nextBlocked });
      const idToken = await getFirebaseIdToken(firebaseBundle).catch(() => null);
      if (idToken) {
        const targetEmail = adminUsers.find((u) => u.uid === uid)?.email;
        await fetch(resolveBackendUrl('/api/admin/user-status'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
            ...(keys.firebaseConfig.apiKey.trim()
              ? { 'X-Firebase-Api-Key': keys.firebaseConfig.apiKey.trim() }
              : {}),
          },
          body: JSON.stringify({
            idToken,
            firebaseApiKey: keys.firebaseConfig.apiKey.trim(),
            targetUid: uid,
            blocked: nextBlocked,
            ...(targetEmail ? { email: targetEmail } : {}),
          }),
        }).catch(() => undefined);
      }
      setAdminUsers((prev) =>
        prev.map((u) => (u.uid === uid ? { ...u, blocked: nextBlocked } : u))
      );
      notify(
        nextBlocked ? 'warning' : 'success',
        nextBlocked ? 'User Blocked' : 'User Unblocked',
        nextBlocked
          ? 'User access to AI generation and cloud saves has been suspended.'
          : 'User access has been restored.'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update block status.';
      notify('error', 'Block Action Failed', msg);
    } finally {
      setAdminBusyUid(null);
    }
  };

  const handleAdminSaveMasterControls = async (params: {
    config: Omit<MasterAdminConfig, 'updatedAtMs' | 'updatedByEmail'>;
    newSharedApiKey: string;
    clearSharedApiKey: boolean;
    nextAdminEmailsCsv: string;
  }) => {
    if (!firebaseBundle || !firebaseUser || !isAdminUser) return;
    setSavingMasterControls(true);
    try {
      const savedCfg = await saveMasterAdminConfig(
        firebaseBundle,
        params.config,
        firebaseUser.email || firebaseUser.uid
      );
      setMasterConfig(savedCfg);

      const cleanedCsv = params.nextAdminEmailsCsv.trim() || keys.adminEmails;
      if (cleanedCsv !== keys.adminEmails) {
        const nextKeys = { ...keys, adminEmails: cleanedCsv };
        setKeys(nextKeys);
        setDraftKeys(nextKeys);
        void persistKeysConfig(nextKeys);
      }

      await syncAdminAllowlistInFirestore(firebaseBundle, cleanedCsv, firebaseUser.uid).catch(
        (allowErr) => {
          console.warn('Admin allowlist Firestore sync warning:', allowErr);
        }
      );

      const idToken = await getFirebaseIdToken(firebaseBundle);
      if (idToken) {
        const res = await fetch(resolveBackendUrl('/api/admin/master-key'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
            ...(keys.firebaseConfig.apiKey.trim()
              ? { 'X-Firebase-Api-Key': keys.firebaseConfig.apiKey.trim() }
              : {}),
          },
          body: JSON.stringify({
            idToken,
            firebaseApiKey: keys.firebaseConfig.apiKey.trim(),
            provider: params.config.sharedFallbackProvider,
            model:
              params.config.sharedFallbackProvider === 'openrouter'
                ? params.config.sharedOpenrouterModel
                : undefined,
            apiKey: params.newSharedApiKey || undefined,
            clearKey: params.clearSharedApiKey,
            adminEmails: parseAdminEmailList(cleanedCsv),
            adminEmailsCsv: cleanedCsv,
            dailyFreeQuota: params.config.dailyFreeQuota,
            dailyProQuota: params.config.dailyProQuota,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data?.error || 'Server rejected master fallback key update.');
        }
        await loadServerMasterStatus();
      }

      notify(
        'success',
        'Master Controls Saved',
        'Updated daily quotas, shared fallback routing, and server master key settings.'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save master controls.';
      notify('error', 'Master Save Failed', msg);
    } finally {
      setSavingMasterControls(false);
    }
  };

  const handleAdminClearErrorLogs = async () => {
    if (!firebaseBundle || !isAdminUser) return;
    try {
      await clearPlatformErrorLogsInFirestore(firebaseBundle, adminRecentErrors);
      setAdminRecentErrors([]);
      notify('success', 'Error Logs Cleared', 'Cleared recent error log records from Firestore.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to clear error logs.';
      notify('error', 'Clear Logs Failed', msg);
    }
  };

  const handleDownloadCiArtifact = async (artifact: GitHubWorkflowArtifact) => {
    if (!keys.githubToken.trim()) return;
    if (!firebaseBundle || !firebaseUser) {
      setCiArtifactNotice('Sign in with Firebase Auth to download build artifacts through the server proxy.');
      return;
    }
    setCiDownloadingArtifactId(artifact.id);
    setCiArtifactNotice(null);

    try {
      const idToken = await getFirebaseIdToken(firebaseBundle);
      if (!idToken) {
        throw new Error('Unable to verify Firebase Auth session for artifact download.');
      }
      const zipBlob = await downloadArtifactFromGitHub(
        keys.githubToken,
        artifact.archiveDownloadUrl,
        {
          idToken,
          firebaseApiKey: keys.firebaseConfig.apiKey.trim(),
          firebaseProjectId: keys.firebaseConfig.projectId.trim(),
          firestoreDatabaseId: keys.firebaseConfig.firestoreDatabaseId?.trim(),
        }
      );
      const preferredExts =
        ciBuildTarget === 'apk'
          ? ['.apk']
          : ciBuildTarget === 'exe'
            ? ['.exe']
            : ['.apk', '.exe'];

      const extracted = await extractArtifactFromZipBlob(
        zipBlob,
        artifact.name,
        preferredExts
      );
      triggerBlobDownload(extracted.filename, extracted.blob);
      setCiArtifactNotice(
        extracted.extractedBinary
          ? `Downloaded ${extracted.filename} (${(extracted.blob.size / (1024 * 1024)).toFixed(2)} MB).`
          : `Downloaded archive ${extracted.filename} (${(extracted.blob.size / 1024).toFixed(1)} KB).`
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Direct browser download blocked by CORS.';
      setCiArtifactNotice(
        `${msg} Use the "Open Artifact on GitHub" link beside it to download directly from your GitHub Actions run.`
      );
    } finally {
      setCiDownloadingArtifactId(null);
    }
  };

  const deviceGeometry = useMemo(() => {
    if (previewViewport === 'desktop') return null;

    const targetW = previewViewport === 'tablet' ? 768 : 390;
    const targetH = previewViewport === 'tablet' ? 1024 : 844;
    const bezelPadW = 24;
    const bezelPadH = previewViewport === 'tablet' ? 46 : 56;
    const outerW = targetW + bezelPadW;
    const outerH = targetH + bezelPadH;

    const availW = Math.max(240, stageSize.width - 24);
    const availH = Math.max(280, stageSize.height - 24);
    const scale = Math.min(1, availW / outerW, availH / outerH);

    return {
      targetW,
      targetH,
      outerW,
      outerH,
      scale,
      scaledW: Math.round(outerW * scale),
      scaledH: Math.round(outerH * scale),
    };
  }, [previewViewport, stageSize.width, stageSize.height]);

  const renderPreviewPane = () => (
    <div className="flex flex-col h-full bg-[#090e21] border border-indigo-500/20 rounded-xl overflow-hidden min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-3 sm:px-4 py-2.5 border-b border-indigo-500/20 bg-[#0b1128]">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-semibold text-slate-200 whitespace-nowrap">Live Preview</span>
          <span className="text-xs text-slate-400 font-mono tabular-nums truncate hidden sm:inline">
            {previewViewport === 'desktop'
              ? 'Desktop · Fluid'
              : previewViewport === 'tablet'
                ? 'Tablet · 768×1024'
                : 'Mobile · 390×844'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-lg">
            <button
              type="button"
              onClick={() => setPreviewViewport('desktop')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                previewViewport === 'desktop'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewViewport('tablet')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                previewViewport === 'tablet'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Tablet className="w-3.5 h-3.5" />
              <span>Tablet</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewViewport('mobile')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                previewViewport === 'mobile'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleRunProject}
            title="Reload bundled preview"
            aria-label="Reload bundled preview"
            className="p-1.5 text-slate-400 hover:text-slate-100 border border-indigo-500/20 rounded-lg bg-[#0d142d] hover:bg-[#131d42] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {workspaceBackendFiles.length > 0 && (
        <div className="px-3 py-1.5 border-b border-indigo-500/20 bg-[#071022] flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-200">
          <span>
            <strong className="text-sky-100">Backend Runtime Files:</strong>{' '}
            <span className="font-mono">{workspaceBackendFiles.join(', ')}</span> —{' '}
            {pythonProjectInfo.hasPythonFiles
              ? keys.pythonApiUrl.trim()
                ? `Python API Bridge connected to ${keys.pythonApiUrl.trim()} (auto-fallback if unreachable); test .py files directly via Run Python.`
                : 'Python files run in-browser via Pyodide, while frontend preview uses automatic simulated API fallback.'
              : 'server code runs & exports for backend runtimes (ZIP / Folder / GitHub), while Live Preview runs browser HTML/CSS/JS.'}
          </span>
        </div>
      )}

      {/* Always-Visible 3D–8D Studio & Video Download Bar */}
      <div
        className="px-3 py-2 border-b border-indigo-500/20 bg-[#080d22] flex flex-col gap-1.5"
        aria-label="3D to 8D Studio and Video Download Controls"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-blue-300 uppercase tracking-wider whitespace-nowrap">
              3D–8D Studio
            </span>
            <div
              className="flex items-center p-0.5 bg-[#060918] border border-indigo-500/25 rounded-lg"
              role="group"
              aria-label="3D to 8D dimension mode controls"
            >
              {SPATIAL_DIMENSION_MODES.map((dim) => (
                <button
                  key={dim}
                  type="button"
                  onClick={() => handleSelectStudioDimensionMode(dim)}
                  className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                    spatialMode === dim
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {dim}
                </button>
              ))}
            </div>

            <select
              value={spatialResolution}
              onChange={(e) => handleSelectStudioResolution(e.target.value as SpatialResolutionId)}
              aria-label="Video capture resolution selector"
              title="Select capture resolution (Ultra HD 4K auto-scales safely if GPU/browser limits apply)"
              className="bg-[#060918] border border-indigo-500/30 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-200 focus:outline-none cursor-pointer"
            >
              {SPATIAL_RESOLUTION_PRESETS.map((resOpt) => (
                <option key={resOpt.id} value={resOpt.id}>
                  {resOpt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleToggleStudioAudio}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                spatialAudioDefault
                  ? 'bg-emerald-600/20 border-emerald-400/40 text-emerald-200'
                  : 'bg-[#060918] border-indigo-500/25 text-slate-400 hover:text-slate-200'
              }`}
              title="Toggle 8D Web Audio spatial panning"
            >
              <Volume2 className="w-3 h-3" />
              <span>{spatialAudioDefault ? '8D Audio On' : 'Audio Off'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {spatialRecordingActive && (
              <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-rose-950/70 border border-rose-500/50 text-[11px] font-mono text-rose-200 tabular-nums">
                <span className="w-2 h-2 rounded-full bg-rose-400 animate-pulse" />
                <span>REC {spatialRecordingDuration}</span>
              </span>
            )}

            <button
              type="button"
              disabled={spatialRecordingActive}
              onClick={handleStudioStartRecording}
              className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold bg-blue-600 hover:bg-blue-500 disabled:opacity-55 text-white rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5" />
              <span>{spatialRecordingActive ? 'Recording...' : 'Record Video'}</span>
            </button>

            <button
              type="button"
              onClick={handleStudioStopAndDownload}
              className={`flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                spatialRecordingActive
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : lastSpatialVideo
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-[#131d42] hover:bg-[#1c2b5e] border border-indigo-500/35 text-slate-100'
              }`}
            >
              <Square className="w-3 h-3" />
              <span>
                {spatialRecordingActive
                  ? 'Stop & Download'
                  : lastSpatialVideo
                    ? 'Download Video'
                    : 'Stop & Download'}
              </span>
            </button>
          </div>
        </div>

        {(spatialCaptureError || spatialCaptureStatus || lastSpatialVideo) && (
          <div
            role="status"
            aria-live="polite"
            className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] ${
              spatialCaptureError
                ? 'bg-amber-950/45 border-amber-500/45 text-amber-200'
                : 'bg-[#060918] border-indigo-500/20 text-slate-300'
            }`}
          >
            <span className="min-w-0 truncate">
              {spatialCaptureError || spatialCaptureStatus}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {lastSpatialVideo && (
                <a
                  href={lastSpatialVideo.url}
                  download={lastSpatialVideo.filename}
                  className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200 underline font-semibold whitespace-nowrap"
                >
                  <Download className="w-3 h-3" />
                  <span>{lastSpatialVideo.filename}</span>
                </a>
              )}
              {spatialCaptureError && (
                <button
                  type="button"
                  onClick={handleDownloadHtml}
                  className="px-2 py-0.5 rounded bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-400/40 text-indigo-100 font-medium cursor-pointer whitespace-nowrap"
                >
                  Download Standalone HTML
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div
        ref={previewStageRef}
        className="flex-1 bg-[#050814] flex items-center justify-center overflow-hidden p-3"
      >
        {previewViewport === 'desktop' ? (
          <div className="w-full h-full min-h-[420px] flex flex-col rounded-xl border border-indigo-500/25 bg-[#080d20] overflow-hidden shadow-xl">
            <div className="h-8 px-3 bg-[#0c132b] border-b border-indigo-500/20 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-700" />
              </div>
              <div className="px-3 py-0.5 rounded bg-[#060918] border border-indigo-500/15 text-[11px] font-mono text-slate-400 truncate max-w-[260px]">
                localhost:3000/index.html
              </div>
              <span className="text-[11px] font-mono text-slate-500 tabular-nums">100%</span>
            </div>
            <iframe
              ref={previewIframeRef}
              key={iframeKey}
              title="NEXORA Desktop Live Preview"
              srcDoc={previewHtml}
              sandbox="allow-scripts allow-modals allow-forms allow-downloads"
              className="w-full flex-1 bg-[#060918] border-0"
            />
          </div>
        ) : deviceGeometry ? (
          <div
            style={{
              width: deviceGeometry.scaledW,
              height: deviceGeometry.scaledH,
            }}
            className="relative flex items-start justify-center shrink-0"
          >
            <div
              style={{
                width: deviceGeometry.outerW,
                height: deviceGeometry.outerH,
                transform: `scale(${deviceGeometry.scale})`,
                transformOrigin: 'top left',
              }}
              className={`bg-[#0b1126] border border-indigo-400/35 shadow-2xl flex flex-col items-center ${
                previewViewport === 'tablet'
                  ? 'rounded-[28px] px-3 py-3'
                  : 'rounded-[40px] px-3 py-3'
              }`}
            >
              <div className="w-full flex items-center justify-center shrink-0 pb-2.5">
                {previewViewport === 'tablet' ? (
                  <div className="w-2.5 h-2.5 rounded-full bg-[#1a2448] ring-1 ring-indigo-400/30" />
                ) : (
                  <div className="w-24 h-5 rounded-full bg-[#03050d] border border-indigo-500/20 flex items-center justify-end px-2">
                    <div className="w-2 h-2 rounded-full bg-indigo-900/90" />
                  </div>
                )}
              </div>

              <div
                style={{
                  width: deviceGeometry.targetW,
                  height: deviceGeometry.targetH,
                }}
                className={`overflow-hidden border border-indigo-500/25 bg-[#060918] ${
                  previewViewport === 'tablet' ? 'rounded-[14px]' : 'rounded-[24px]'
                }`}
              >
                <iframe
                  ref={previewIframeRef}
                  key={`${previewViewport}-${iframeKey}`}
                  title={`NEXORA ${previewViewport} Live Preview`}
                  srcDoc={previewHtml}
                  sandbox="allow-scripts allow-modals allow-forms allow-downloads"
                  style={{
                    width: deviceGeometry.targetW,
                    height: deviceGeometry.targetH,
                  }}
                  className="border-0 bg-[#060918] block"
                />
              </div>

              <div className="w-full flex items-center justify-center shrink-0 pt-2.5">
                <div
                  className={`h-1 rounded-full bg-slate-600/80 ${
                    previewViewport === 'tablet' ? 'w-28' : 'w-32'
                  }`}
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );

  const renderPromptBar = (showRefineBar = false) => (
    <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-3 flex flex-col gap-2.5">
      <div className="flex flex-col xl:flex-row xl:items-center gap-2.5">
        <div
          className="flex items-center p-1 bg-[#060918] border border-indigo-500/20 rounded-lg shrink-0 self-start xl:self-auto max-w-full overflow-x-auto"
          role="group"
          aria-label="Target platform"
        >
          {PLATFORMS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handlePlatformSelect(item)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                platform === item
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start xl:self-auto max-w-full">
          <div
            className="flex items-center p-1 bg-[#060918] border border-indigo-500/20 rounded-lg max-w-full overflow-x-auto"
            role="group"
            aria-label="AI provider"
          >
            {ALL_AI_PROVIDERS.map((prov) => (
              <button
                key={prov}
                type="button"
                onClick={() => handleProviderChange(prov)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  keys.aiProvider === prov
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {AI_PROVIDER_SHORT_LABELS[prov]}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleToggleAutoFallback}
            title="Auto-Fallback automatically retries failed or rate-limited prompts with configured backup providers"
            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
              keys.autoFallback
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Fallback: {keys.autoFallback ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleGenerateApp();
            }}
            placeholder={`Describe the ${platform} app to build from scratch...`}
            aria-label="App generation prompt"
            className="flex-1 min-w-0 bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500"
          />

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!prompt.trim() || isGenerating || isRefining || isRefiningPrompt}
              onClick={handleRefineUserPrompt}
              title="Expand and structure your prompt using available AI providers (with automatic fallback)"
              className="px-3 py-2 bg-[#131d42] hover:bg-indigo-600/80 disabled:opacity-55 border border-indigo-500/35 text-indigo-100 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
            >
              {isRefiningPrompt ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
              )}
              <span>{isRefiningPrompt ? 'Refining...' : 'Refine Prompt'}</span>
            </button>

            {originalPromptBackup &&
              originalPromptBackup.trim() !== prompt.trim() && (
                <button
                  type="button"
                  disabled={isGenerating || isRefining || isRefiningPrompt}
                  onClick={() => {
                    setPrompt(originalPromptBackup);
                    setOriginalPromptBackup(null);
                    setStatusNotice('Restored original prompt');
                  }}
                  title="Revert back to your original unrefined prompt"
                  className="px-2.5 py-2 bg-[#060918] hover:bg-[#101836] border border-slate-600/50 text-slate-300 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Original</span>
                </button>
              )}

            <button
              type="button"
              disabled={isGenerating || isRefining || isRefiningPrompt}
              onClick={() => handleGenerateApp()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-2"
            >
              <Terminal className="w-4 h-4" />
              <span>{isGenerating ? 'Generating...' : 'Generate App'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Generator Preset & Backend Database Selector Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-indigo-500/15">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1 whitespace-nowrap">
              <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
              <span>Generator</span>
            </span>
            <div
              className="flex items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-lg"
              role="group"
              aria-label="Generator preset mode"
            >
              <button
                type="button"
                onClick={() => handleGeneratorPresetSelect('standard')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  generatorPreset === 'standard'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Standard
              </button>
              <button
                type="button"
                onClick={() => handleGeneratorPresetSelect('app-builder')}
                title="Generate interactive multi-screen web & mobile-ready apps with state, forms/cards, manifest.json, and capacitor.config.json"
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  generatorPreset === 'app-builder'
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>App Builder</span>
              </button>
              <button
                type="button"
                onClick={() => handleGeneratorPresetSelect('offline-pwa')}
                title="Generate Offline-Ready PWA apps with manifest.json, service-worker.js (./ relative paths), IndexedDB + localStorage persistence, and online/offline handling"
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  generatorPreset === 'offline-pwa'
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <WifiOff className="w-3 h-3" />
                <span>Offline App</span>
              </button>
              <button
                type="button"
                onClick={() => handleGeneratorPresetSelect('capacitor-android')}
                title="Generate mobile-first HTML5/CSS3/JS Capacitor Android web app JSON with appName, packageId, and files"
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  generatorPreset === 'capacitor-android'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>Capacitor Android</span>
              </button>
              <button
                type="button"
                onClick={() => handleGeneratorPresetSelect('spatial-3d-8d')}
                title="Pure-code Three.js 3D-to-8D visual & spatial-audio scene builder with Ultra HD 4K MediaRecorder video download"
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  generatorPreset === 'spatial-3d-8d'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>3D–8D Studio</span>
              </button>
            </div>
          </div>

          {generatorPreset === 'offline-pwa' && (
            <div className="flex flex-wrap items-center gap-1.5 bg-[#060918] border border-teal-500/35 rounded-lg px-2 py-0.5">
              <span className="text-[11px] text-teal-300 font-medium whitespace-nowrap">
                PWA + Service Worker Ready
              </span>
              <button
                type="button"
                onClick={() => handleBuildInstantOfflineApp()}
                title="Load interactive Offline-Ready PWA starter with IndexedDB + localStorage, service-worker.js, manifest.json & PNG icons"
                className="px-2 py-0.5 text-[10px] font-semibold bg-teal-600/25 hover:bg-teal-600/40 text-teal-100 border border-teal-500/40 rounded cursor-pointer whitespace-nowrap"
              >
                Load Starter
              </button>
              <button
                type="button"
                disabled={offlineZipExporting}
                onClick={handleDownloadOfflineApp}
                title="Download complete Offline App bundle (.zip) with service-worker.js, manifest.json, icons & README"
                className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-600/30 hover:bg-emerald-600/45 disabled:opacity-55 text-emerald-100 border border-emerald-400/40 rounded cursor-pointer whitespace-nowrap flex items-center gap-1"
              >
                <Download className="w-3 h-3" />
                <span>{offlineZipExporting ? 'Packing...' : 'Download Offline App'}</span>
              </button>
            </div>
          )}

          {(generatorPreset === 'capacitor-android' || generatorPreset === 'app-builder') && (
            <div className="flex flex-wrap items-center gap-1.5 bg-[#060918] border border-emerald-500/30 rounded-lg px-2 py-0.5">
              <span className="text-[11px] text-emerald-300 font-medium whitespace-nowrap">
                Package ID:
              </span>
              <input
                type="text"
                value={capacitorPackageId}
                onChange={(e) => setCapacitorPackageId(e.target.value)}
                onBlur={() => {
                  const cleaned = sanitizeAndroidPackageId(capacitorPackageId);
                  if (cleaned) setCapacitorPackageId(cleaned);
                }}
                placeholder={resolvedCapacitorPackageId}
                aria-label="Capacitor Package ID"
                className="w-40 bg-transparent text-xs font-mono text-emerald-100 placeholder:text-slate-500 focus:outline-none"
              />
              {generatorPreset === 'app-builder' && (
                <button
                  type="button"
                  onClick={() => handleBuildInstantAppBuilder()}
                  title="Load interactive multi-screen App Builder starter with manifest.json & capacitor.config.json"
                  className="px-2 py-0.5 text-[10px] font-semibold bg-cyan-600/25 hover:bg-cyan-600/40 text-cyan-200 border border-cyan-500/35 rounded cursor-pointer whitespace-nowrap"
                >
                  Load Starter
                </button>
              )}
            </div>
          )}

          {generatorPreset === 'spatial-3d-8d' && (
            <div className="flex flex-wrap items-center gap-2 bg-[#060918] border border-blue-500/30 rounded-lg px-2.5 py-1">
              <div className="flex items-center gap-1" role="group" aria-label="Initial 3D to 8D mode">
                {SPATIAL_DIMENSION_MODES.map((dim) => (
                  <button
                    key={dim}
                    type="button"
                    onClick={() => handleSelectStudioDimensionMode(dim)}
                    className={`px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded cursor-pointer ${
                      spatialMode === dim
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {dim}
                  </button>
                ))}
              </div>
              <select
                value={spatialResolution}
                onChange={(e) => handleSelectStudioResolution(e.target.value as SpatialResolutionId)}
                aria-label="Target recording resolution"
                className="bg-[#0b1128] border border-indigo-500/25 rounded px-2 py-0.5 text-[11px] font-mono text-slate-200 focus:outline-none cursor-pointer"
              >
                {SPATIAL_RESOLUTION_PRESETS.map((resOpt) => (
                  <option key={resOpt.id} value={resOpt.id}>
                    {resOpt.shortLabel}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleToggleStudioAudio}
                className={`px-2 py-0.5 text-[11px] font-medium rounded border cursor-pointer ${
                  spatialAudioDefault
                    ? 'bg-emerald-600/20 border-emerald-400/40 text-emerald-200'
                    : 'bg-[#0b1128] border-indigo-500/20 text-slate-400'
                }`}
              >
                {spatialAudioDefault ? '8D Audio On' : 'Audio Off'}
              </button>
              <button
                type="button"
                onClick={() => handleBuildInstantSpatialScene()}
                className="px-2.5 py-0.5 text-[11px] font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded cursor-pointer whitespace-nowrap"
              >
                Build Pure-Code 3D–8D Scene
              </button>
              <button
                type="button"
                disabled={spatialRecordingActive}
                onClick={handleStudioStartRecording}
                className="px-2.5 py-0.5 text-[11px] font-semibold bg-indigo-600 hover:bg-indigo-500 disabled:opacity-55 text-white rounded cursor-pointer whitespace-nowrap"
              >
                {spatialRecordingActive ? 'Recording...' : 'Record Video'}
              </button>
              <button
                type="button"
                onClick={handleStudioStopAndDownload}
                className="px-2.5 py-0.5 text-[11px] font-semibold bg-rose-600 hover:bg-rose-500 text-white rounded cursor-pointer whitespace-nowrap"
              >
                Stop &amp; Download
              </button>
            </div>
          )}

          <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5 whitespace-nowrap">
            <Database className="w-3.5 h-3.5 text-blue-400" />
            <span>Backend</span>
          </span>
          <div
            className="flex items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-lg max-w-full overflow-x-auto"
            role="group"
            aria-label="Backend database selector"
          >
            {(['none', 'firebase', 'supabase', 'both'] as BackendDatabaseTarget[]).map((dbOpt) => (
              <button
                key={dbOpt}
                type="button"
                onClick={() => handleBackendDatabaseChange(dbOpt)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  keys.backendDatabase === dbOpt
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {BACKEND_DATABASE_LABELS[dbOpt]}
              </button>
            ))}
          </div>
          {keys.backendDatabase !== 'none' && (
            <span className="text-[11px] text-emerald-300/90">
              Auto-injects {BACKEND_DATABASE_LABELS[keys.backendDatabase]} SDK (Auth + CRUD) into script.js
            </span>
          )}
        </div>

        {keys.backendDatabase !== 'none' && (
          <div className="flex items-center gap-3 text-[11px]">
            {(keys.backendDatabase === 'firebase' || keys.backendDatabase === 'both') && (
              <button
                type="button"
                onClick={openSettings}
                className={`cursor-pointer hover:underline ${
                  firebaseConfigured ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {firebaseConfigured ? 'Firebase Config Ready' : 'Set Firebase Config'}
              </button>
            )}
            {(keys.backendDatabase === 'supabase' || keys.backendDatabase === 'both') && (
              <button
                type="button"
                onClick={openSettings}
                className={`cursor-pointer hover:underline ${
                  supabaseConfigured ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {supabaseConfigured ? 'Supabase Config Ready' : 'Set Supabase Config'}
              </button>
            )}
          </div>
        )}
      </div>

      {showRefineBar && (
        <form
          onSubmit={handleRefineApp}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2 border-t border-indigo-500/15"
        >
          <input
            type="text"
            value={refinePrompt}
            onChange={(e) => setRefinePrompt(e.target.value)}
            placeholder="Refine / Edit App: describe modifications to apply to the existing project files..."
            aria-label="Refine or edit existing app instruction"
            className="flex-1 min-w-0 bg-[#060918] border border-indigo-500/25 focus:border-indigo-400 focus:outline-none rounded-lg px-3.5 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={isGenerating || isRefining}
            className="px-4 py-2 bg-[#131d42] hover:bg-indigo-600 disabled:opacity-60 border border-indigo-500/30 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center justify-center gap-2"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{isRefining ? 'Refining...' : 'Refine / Edit App'}</span>
          </button>
        </form>
      )}

      {(isGenerating || isRefining || isRefiningPrompt) && aiProgress && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/25 text-xs text-indigo-200">
          <div className="flex items-center gap-2 min-w-0">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400 shrink-0" />
            <span className="truncate">
              {aiProgress.stage === 'fallback'
                ? `Switching provider (${aiProgress.note || AI_PROVIDER_SHORT_LABELS[aiProgress.provider]})...`
                : aiProgress.stage === 'retrying'
                  ? aiProgress.note ||
                    `Stream stalled — retrying ${AI_PROVIDER_SHORT_LABELS[aiProgress.provider]} non-streaming...`
                  : aiProgress.stage === 'validating'
                    ? `Validating generated files (${AI_PROVIDER_SHORT_LABELS[aiProgress.provider]})...`
                    : aiProgress.stage === 'streaming'
                      ? `${isRefiningPrompt ? 'Refining prompt' : 'Streaming'} via ${AI_PROVIDER_SHORT_LABELS[aiProgress.provider]} (${aiProgress.model})`
                      : `Connecting to ${AI_PROVIDER_SHORT_LABELS[aiProgress.provider]} (${aiProgress.model})...`}
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-300 shrink-0 tabular-nums">
            {aiProgress.charsReceived > 0
              ? `${(aiProgress.charsReceived / 1024).toFixed(1)} KB · `
              : ''}
            {(aiProgress.elapsedMs / 1000).toFixed(1)}s
          </span>
        </div>
      )}

      {lastProviderRun &&
        lastProviderRun.attempts.length > 0 &&
        (lastProviderRun.failed ||
          lastProviderRun.fallbackUsed ||
          lastProviderRun.recoveredNonStreaming ||
          lastProviderRun.action === 'refine-prompt' ||
          lastProviderRun.attempts.some((a) => !a.ok)) && (
          <div
            className={`rounded-lg px-3 py-2 border flex flex-col gap-2 text-xs ${
              lastProviderRun.failed
                ? 'bg-amber-950/35 border-amber-500/35 text-amber-100'
                : 'bg-[#070c20] border-indigo-500/25 text-slate-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium min-w-0">
                {lastProviderRun.failed ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <span className="truncate">
                  {lastProviderRun.failed
                    ? lastProviderRun.action === 'refine-prompt'
                      ? 'Prompt refinement unavailable — your original prompt was preserved.'
                      : 'Generation failed across attempted providers — your prompt was preserved.'
                    : lastProviderRun.action === 'refine-prompt'
                      ? 'Prompt refined cleanly'
                      : lastProviderRun.fallbackUsed
                        ? 'Completed via automatic provider fallback'
                        : 'Completed with non-streaming stall recovery'}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {lastProviderRun.failed &&
                  lastProviderRun.action === 'refine-prompt' && (
                    <button
                      type="button"
                      disabled={isGenerating || isRefining || isRefiningPrompt}
                      onClick={() =>
                        handleGenerateApp(lastProviderRun.preservedPrompt || prompt)
                      }
                      className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Generate with Original Prompt
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => setLastProviderRun(null)}
                  className="px-2 py-1 rounded bg-[#0e1635] hover:bg-[#17234f] border border-indigo-500/25 text-[11px] text-slate-300 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {lastProviderRun.attempts.map((attempt, index) => {
                const label = AI_PROVIDER_SHORT_LABELS[attempt.provider] || attempt.provider;
                const badgeClass =
                  attempt.outcome === 'succeeded'
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                    : attempt.outcome === 'quota'
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                      : attempt.outcome === 'timeout'
                        ? 'bg-orange-500/15 border-orange-500/35 text-orange-200'
                        : attempt.outcome === 'skipped'
                          ? 'bg-slate-800/70 border-slate-600/40 text-slate-400'
                          : 'bg-rose-500/15 border-rose-500/35 text-rose-200';
                const statusWord =
                  attempt.outcome === 'succeeded'
                    ? attempt.recoveredNonStreaming
                      ? 'Succeeded (Non-Stream)'
                      : 'Succeeded'
                    : attempt.outcome === 'quota'
                      ? 'Quota (429)'
                      : attempt.outcome === 'timeout'
                        ? 'Timed Out'
                        : attempt.outcome === 'skipped'
                          ? 'Skipped'
                          : 'Failed';
                return (
                  <span
                    key={`${attempt.provider}-${index}`}
                    title={attempt.reason || statusWord}
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] ${badgeClass}`}
                  >
                    <span className="font-semibold">{label}:</span>
                    <span>{statusWord}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            Provider: {AI_PROVIDER_LABELS[keys.aiProvider]} ({activeModelLabel})
          </span>
          <span aria-hidden="true">·</span>
          <span>Target: {platform}</span>
          <span aria-hidden="true">·</span>
          <span>Backend: {BACKEND_DATABASE_LABELS[keys.backendDatabase]}</span>
          {keys.autoFallback && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300/90">
                {backupProvidersCount > 0
                  ? `${backupProvidersCount} cloud backup${backupProvidersCount > 1 ? 's' : ''} ready`
                  : 'Primary Cloud Mode'}
              </span>
            </>
          )}
          {activeCloudProjectName && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-indigo-300">Cloud: {activeCloudProjectName}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          {(() => {
            const activeHealth = aiHealth[keys.aiProvider];
            const isZeroKeyProvider =
              keys.aiProvider === 'puter' || keys.aiProvider === 'pollinations';
            if (activeHealth.status === 'checking') {
              return (
                <span className="text-slate-300">
                  Verifying {AI_PROVIDER_SHORT_LABELS[keys.aiProvider]}...
                </span>
              );
            }
            if (activeHealth.status === 'valid') {
              return (
                <button
                  type="button"
                  onClick={openSettings}
                  className="text-emerald-400 font-mono tabular-nums hover:underline cursor-pointer"
                >
                  {isZeroKeyProvider ? 'Zero-Key Online' : 'Key Verified'} (
                  {activeHealth.latencyMs ?? 0}ms)
                </button>
              );
            }
            if (activeHealth.status === 'error') {
              return (
                <button
                  type="button"
                  onClick={openSettings}
                  className="text-rose-400 hover:underline cursor-pointer"
                >
                  {AI_PROVIDER_SHORT_LABELS[keys.aiProvider]} Issue: {activeHealth.message}
                </button>
              );
            }
            if (canUseSharedFallback) {
              return (
                <button
                  type="button"
                  onClick={openSettings}
                  className="text-emerald-300 hover:underline cursor-pointer"
                >
                  Cloud Fallback Active
                </button>
              );
            }
            if (isZeroKeyProvider) {
              return (
                <button
                  type="button"
                  onClick={openSettings}
                  className="text-emerald-300 hover:underline cursor-pointer"
                >
                  {AI_PROVIDER_SHORT_LABELS[keys.aiProvider]} Ready
                </button>
              );
            }
            return (
              <button
                type="button"
                onClick={openSettings}
                className="text-amber-300 hover:underline cursor-pointer"
              >
                Configure {AI_PROVIDER_SHORT_LABELS[keys.aiProvider]} / Free Cloud AI
              </button>
            );
          })()}
          <span aria-hidden="true">·</span>
          <span
            className={`font-mono ${
              currentUserProfile?.blocked
                ? 'text-rose-400'
                : usageDisplay.unlimited
                  ? 'text-amber-300'
                  : usageDisplay.exhausted
                    ? 'text-rose-400'
                    : usageDisplay.pctUsed >= 80
                      ? 'text-amber-300'
                      : 'text-indigo-300'
            }`}
          >
            {currentUserProfile?.blocked ? 'Account Blocked' : usageDisplay.subLabel}
          </span>
        </div>
        {errorNotice ? (
          <span className="text-rose-400">{errorNotice}</span>
        ) : statusNotice ? (
          <span className="text-blue-300">{statusNotice}</span>
        ) : null}
      </div>
    </div>
  );

  const renderFirebaseAuthForm = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center p-1 bg-[#060918] border border-indigo-500/20 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setAuthMode('signin');
              setAuthError(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              authMode === 'signin'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('signup');
              setAuthError(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
              authMode === 'signup'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Create Account
          </button>
        </div>

        <button
          type="button"
          disabled={authBusy || !firebaseBundle}
          onClick={handleGoogleSignIn}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#131d42] hover:bg-[#1a2759] disabled:opacity-50 border border-indigo-500/30 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          {authBusy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-300" />
          ) : (
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
              />
            </svg>
          )}
          <span>{authBusy ? 'Signing in...' : 'Continue with Google'}</span>
        </button>
      </div>

      <form onSubmit={handleEmailAuthSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="email"
          required
          disabled={authBusy}
          value={authEmail}
          onChange={(e) => setAuthEmail(e.target.value)}
          placeholder="Email address"
          aria-label="Email address"
          className="bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none disabled:opacity-60 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
        />
        <input
          type="password"
          required
          minLength={6}
          disabled={authBusy}
          value={authPassword}
          onChange={(e) => setAuthPassword(e.target.value)}
          placeholder="Password (min 6 chars)"
          aria-label="Password"
          className="bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none disabled:opacity-60 rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
        />
        <button
          type="submit"
          disabled={authBusy || !firebaseBundle}
          className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          {authBusy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : authMode === 'signup' ? (
            <UserPlus className="w-3.5 h-3.5" />
          ) : (
            <LogIn className="w-3.5 h-3.5" />
          )}
          <span>
            {authBusy
              ? 'Authenticating...'
              : authMode === 'signup'
                ? 'Create Account'
                : 'Sign In with Email'}
          </span>
        </button>
      </form>

      {authError && (
        <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
          {authError}
        </div>
      )}
    </div>
  );

  const renderMyProjectsPanel = () => (
    <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-white">
            My Projects (Cloud Firestore)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {firebaseUser
              ? `Synced under UID ${firebaseUser.uid.slice(0, 10)}… · ${keys.firebaseConfig.projectId}`
              : 'Connect Firebase and sign in to load, open, duplicate, or delete cloud projects.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">
          {firebaseUser && (
            <>
              <input
                type="text"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Filter projects..."
                aria-label="Filter cloud projects"
                className="w-full sm:w-40 bg-[#060918] border border-indigo-500/25 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                disabled={cloudProjectsLoading}
                onClick={loadCloudProjects}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${cloudProjectsLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={openSaveToCloudFlow}
                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>Save Current</span>
              </button>
            </>
          )}
        </div>
      </div>

      {cloudProjectsError && (
        <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
          {cloudProjectsError}
        </div>
      )}

      {!firebaseConfigured ? (
        <div className="py-6 px-4 text-center border border-dashed border-indigo-500/25 rounded-lg space-y-3">
          <p className="text-xs text-slate-400">
            {isAdminUser
              ? 'No Firebase Web Config saved yet. Add your Firebase project config in Settings to enable cloud storage.'
              : 'Cloud storage is not configured on this workspace yet. Contact your platform administrator.'}
          </p>
          {isAdminUser && (
            <button
              type="button"
              onClick={openSettings}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
            >
              Configure Firebase in Settings
            </button>
          )}
        </div>
      ) : !firebaseUser ? (
        <div className="p-4 border border-indigo-500/20 rounded-lg bg-[#080d22]">
          {renderFirebaseAuthForm()}
        </div>
      ) : cloudProjectsLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-14 rounded-lg bg-[#080d22] border border-indigo-500/15 animate-pulse"
            />
          ))}
        </div>
      ) : filteredCloudProjects.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-indigo-500/20 rounded-lg space-y-2">
          <p>
            {cloudProjects.length === 0
              ? 'No cloud projects saved yet under this account.'
              : 'No projects match your filter.'}
          </p>
          {cloudProjects.length === 0 && (
            <button
              type="button"
              onClick={openSaveToCloudFlow}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
            >
              Save Project to Cloud
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-indigo-500/15">
          {filteredCloudProjects.map((proj) => {
            const isActive = activeCloudProjectId === proj.id;
            const sizeKb = (proj.metadata.bundleBytes / 1024).toFixed(1);
            const updatedLabel = new Date(proj.updatedAtMs).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div
                key={proj.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-100 truncate">
                      {proj.name}
                    </span>
                    {isActive && (
                      <span className="text-[11px] text-blue-300 font-medium">
                        · Open in Editor
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                    {proj.platform} · {proj.metadata.fileCount} files · {sizeKb} KB · {updatedLabel}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenCloudProject(proj)}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicateCloudProject(proj)}
                    className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/20 rounded-lg transition-colors cursor-pointer"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteProjectConfirmTarget(proj)}
                    aria-label={`Delete ${proj.name}`}
                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:text-rose-200 bg-rose-950/25 hover:bg-rose-950/50 border border-rose-500/25 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );

  const renderAuthGateScreen = () => {
    const checkingSession = firebaseConfigured && !authResolved;

    return (
      <div className="flex-1 overflow-y-auto bg-[#060918] relative flex items-center justify-center p-4 sm:p-6">
        {/* Subtle ambient gradient backdrop */}
        <div
          className="pointer-events-none fixed inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[420px] rounded-full bg-indigo-600/15 blur-[120px]" />
          <div className="absolute -bottom-40 right-1/4 w-[520px] h-[360px] rounded-full bg-blue-600/10 blur-[120px]" />
        </div>

        <div className="relative z-10 w-full max-w-md space-y-5">
          {/* Brand Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-indigo-500/25 mx-auto">
              <svg
                viewBox="0 0 24 24"
                className="w-6 h-6 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M4 18V6l8 12V6" />
                <path d="M16 6l4 6-4 6" />
              </svg>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              NEXORA AI Software Builder
            </h1>
            <p className="text-xs text-slate-400">
              Sign in to access your multi-file builder workspace, cloud projects, and exports
            </p>
          </div>

          {/* Auth Card */}
          <div className="bg-[#0b1128]/95 border border-indigo-500/30 rounded-2xl p-6 shadow-2xl space-y-5">
            {checkingSession ? (
              <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                <Loader2 className="w-7 h-7 text-blue-400 animate-spin" />
                <div className="text-sm font-medium text-slate-200">
                  Verifying Firebase session...
                </div>
                <p className="text-xs text-slate-400">
                  Checking authentication state and RBAC permissions
                </p>
              </div>
            ) : (
              <>
                {/* Prominent Instant Guest / Local User Option at Top (visible without scrolling on mobile APK) */}
                <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/35 space-y-1.5">
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleContinueAsGuestDemo}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs sm:text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 shadow-md shadow-emerald-900/30 transition-all cursor-pointer"
                  >
                    <User className="w-4 h-4 text-white shrink-0" />
                    <span>Continue as Guest / Local User (बिना लॉगिन चलाएँ)</span>
                  </button>
                  <p className="text-[10px] text-center text-emerald-200/80">
                    APK व Web में ऑफलाइन/लोकल API Keys सुरक्षित रहेंगी — बिना सर्वर के तुरंत चलाएँ।
                  </p>
                </div>

                {!firebaseConfigured && vaultLocked && encryptedVault && (
                  <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 flex items-center justify-between gap-3">
                    <div className="text-[11px] text-amber-200">
                      <span className="font-semibold block">API Key Vault Locked</span>
                      <span className="text-amber-300/80">
                        Unlock your PIN vault to restore saved Firebase keys.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setUnlockError(null);
                        setUnlockPinInput('');
                        setUnlockModalOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/35 border border-amber-400/40 text-[11px] font-semibold text-amber-100 whitespace-nowrap cursor-pointer shrink-0"
                    >
                      Unlock PIN
                    </button>
                  </div>
                )}

                {forgotPasswordMode ? (
                  <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="text-base font-semibold text-white">Reset your password</h2>
                      <p className="text-xs text-slate-400">
                        Enter your account email and Firebase Auth will send a password reset link.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="gate-reset-email" className="text-xs font-medium text-slate-300">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="gate-reset-email"
                          type="email"
                          required
                          autoFocus
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full bg-[#060918] border border-indigo-500/30 focus:border-blue-500 focus:outline-none rounded-lg pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                        />
                      </div>
                    </div>

                    {authError && (
                      <div className="p-2.5 rounded-lg bg-rose-950/45 border border-rose-500/35 text-xs text-rose-300">
                        {authError}
                      </div>
                    )}

                    {authSuccessNotice && (
                      <div className="p-2.5 rounded-lg bg-emerald-950/45 border border-emerald-500/35 text-xs text-emerald-300">
                        {authSuccessNotice}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authBusy || !firebaseBundle}
                      className="w-full py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-50 transition-all cursor-pointer"
                    >
                      {authBusy ? 'Sending reset link...' : 'Send Reset Link'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setForgotPasswordMode(false);
                        setAuthError(null);
                        setAuthSuccessNotice(null);
                      }}
                      className="w-full text-center text-xs text-blue-400 hover:text-blue-300 hover:underline cursor-pointer"
                    >
                      Back to Login
                    </button>
                  </form>
                ) : (
                  <>
                    {/* Tabs: Login | Create Account */}
                    <div
                      className="grid grid-cols-2 p-1 bg-[#060918] border border-indigo-500/25 rounded-xl"
                      role="tablist"
                      aria-label="Authentication mode"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={authMode === 'signin'}
                        onClick={() => {
                          setAuthMode('signin');
                          setAuthError(null);
                          setAuthSuccessNotice(null);
                        }}
                        className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          authMode === 'signin'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Login
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={authMode === 'signup'}
                        onClick={() => {
                          setAuthMode('signup');
                          setAuthError(null);
                          setAuthSuccessNotice(null);
                        }}
                        className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          authMode === 'signup'
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Create Account
                      </button>
                    </div>

                    <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
                      {authMode === 'signup' && (
                        <div className="space-y-1.5">
                          <label htmlFor="gate-auth-name" className="text-xs font-medium text-slate-300">
                            Full Name
                          </label>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              id="gate-auth-name"
                              type="text"
                              value={authDisplayName}
                              onChange={(e) => setAuthDisplayName(e.target.value)}
                              placeholder="Alex Morgan"
                              className="w-full bg-[#060918] border border-indigo-500/30 focus:border-blue-500 focus:outline-none rounded-lg pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                            />
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label htmlFor="gate-auth-email" className="text-xs font-medium text-slate-300">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="gate-auth-email"
                            type="email"
                            required
                            value={authEmail}
                            onChange={(e) => setAuthEmail(e.target.value)}
                            placeholder="you@example.com"
                            className="w-full bg-[#060918] border border-indigo-500/30 focus:border-blue-500 focus:outline-none rounded-lg pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="gate-auth-password" className="text-xs font-medium text-slate-300">
                            Password
                          </label>
                          {authMode === 'signin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setForgotPasswordMode(true);
                                setAuthError(null);
                                setAuthSuccessNotice(null);
                              }}
                              className="text-[11px] font-medium text-blue-400 hover:text-blue-300 hover:underline cursor-pointer"
                            >
                              Forgot Password?
                            </button>
                          )}
                        </div>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="gate-auth-password"
                            type={showAuthPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={authPassword}
                            onChange={(e) => setAuthPassword(e.target.value)}
                            placeholder="Min 6 characters"
                            className="w-full bg-[#060918] border border-indigo-500/30 focus:border-blue-500 focus:outline-none rounded-lg pl-9 pr-10 py-2.5 text-sm text-white placeholder:text-slate-500"
                          />
                          <button
                            type="button"
                            onClick={() => setShowAuthPassword((v) => !v)}
                            aria-label={showAuthPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                          >
                            {showAuthPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {authError && (
                        <div className="p-2.5 rounded-lg bg-rose-950/45 border border-rose-500/35 text-xs text-rose-300">
                          {authError}
                        </div>
                      )}

                      {firebaseConnError && (
                        <div className="p-2.5 rounded-lg bg-rose-950/45 border border-rose-500/35 text-xs text-rose-300">
                          Firebase SDK Error: {firebaseConnError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={authBusy || !firebaseBundle}
                        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-50 shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
                      >
                        {authBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : authMode === 'signup' ? (
                          <UserPlus className="w-4 h-4" />
                        ) : (
                          <LogIn className="w-4 h-4" />
                        )}
                        <span>
                          {authBusy
                            ? authMode === 'signup'
                              ? 'Creating Account...'
                              : 'Signing In...'
                            : authMode === 'signup'
                              ? 'Create Account'
                              : 'Login to Workspace'}
                        </span>
                      </button>
                    </form>

                    <div className="relative flex items-center py-0.5">
                      <div className="flex-1 border-t border-indigo-500/20" />
                      <span className="px-3 text-[11px] uppercase tracking-wider text-slate-500">
                        or
                      </span>
                      <div className="flex-1 border-t border-indigo-500/20" />
                    </div>

                    <button
                      type="button"
                      disabled={authBusy || !firebaseBundle}
                      onClick={handleGoogleSignIn}
                      className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-[#131d42] hover:bg-[#1a2759] disabled:opacity-50 border border-indigo-500/30 transition-colors cursor-pointer"
                    >
                      {authBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-blue-300" />
                      ) : (
                        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#EA4335"
                            d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                          />
                        </svg>
                      )}
                      <span>
                        {authBusy
                          ? 'Connecting Google Sign-In...'
                          : isCapacitorNativeApp()
                            ? 'Continue with Google (Android Native)'
                            : 'Continue with Google'}
                      </span>
                    </button>

                    {/* Firebase Config Helper when not yet connected */}
                    {!firebaseConfigured && (
                      <div className="pt-3 border-t border-indigo-500/20 space-y-3">
                        <div className="p-3 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-amber-300 flex items-center gap-1.5">
                              <Flame className="w-3.5 h-3.5 text-amber-400" />
                              Firebase Auth not configured yet
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowGateFirebaseSetup((v) => !v)}
                              className="text-[11px] font-semibold text-blue-400 hover:underline cursor-pointer"
                            >
                              {showGateFirebaseSetup ? 'Hide Setup' : 'Connect Firebase'}
                            </button>
                          </div>

                          {showGateFirebaseSetup && (
                            <form onSubmit={handleGateConnectFirebase} className="space-y-2 pt-1">
                              <textarea
                                rows={3}
                                value={gateFirebasePaste}
                                onChange={(e) => setGateFirebasePaste(e.target.value)}
                                placeholder='Paste Firebase config snippet ({ apiKey: "...", authDomain: "...", projectId: "...", appId: "..." })'
                                className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-2 text-[11px] font-mono text-slate-100 placeholder:text-slate-600"
                              />
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={openSettings}
                                  className="text-[11px] text-slate-400 hover:text-slate-200 underline cursor-pointer"
                                >
                                  Open Full Settings
                                </button>
                                <button
                                  type="submit"
                                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
                                >
                                  Save &amp; Connect
                                </button>
                              </div>
                            </form>
                          )}
                        </div>
                      </div>
                    )}

                    <p className="text-[10px] text-center text-slate-400 pt-1">
                      Saved API keys persist safely across Guest &amp; Firebase sessions unless deleted by you.
                    </p>
                  </>
                )}
              </>
            )}
          </div>

          <p className="text-center text-[11px] text-slate-500">
            Role-based access automatically assigns standard User or <span className="text-amber-300/90">Admin</span> permissions after verification.
          </p>
        </div>
      </div>
    );
  };

  const userDisplayLabel =
    firebaseUser?.displayName?.trim() ||
    currentUserProfile?.displayName?.trim() ||
    firebaseUser?.email ||
    'Guest / Demo';
  const userEmailLabel = firebaseUser?.email || 'Local Demo Session';
  const userInitials = (userDisplayLabel || 'U')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
  const safeUserPhotoUrl =
    firebaseUser?.photoURL && /^https?:\/\//i.test(firebaseUser.photoURL)
      ? firebaseUser.photoURL
      : '';

  return (
    <div className="h-screen h-[100dvh] flex bg-[#060918] text-slate-100 overflow-hidden">
      {!isAuthenticatedToWorkspace ? (
        renderAuthGateScreen()
      ) : (
        <>
          {/* Mobile Sidebar Backdrop */}
          {mobileMenuOpen && (
            <div
              className="fixed inset-0 bg-black/60 z-30 lg:hidden"
              onClick={() => setMobileMenuOpen(false)}
            />
          )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[236px] shrink-0 bg-[#080d22] border-r border-indigo-500/20 flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-indigo-500/20 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 text-white"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M4 18V6l8 12V6" />
                <path d="M16 6l4 6-4 6" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="font-display font-bold text-base tracking-tight text-white leading-none">
                NEXORA
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">
                AI Software Builder
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-3 pt-3 pb-1 shrink-0">
          <button
            type="button"
            onClick={openNewProjectModal}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 border border-indigo-400/40 shadow-md shadow-indigo-500/20 transition-all whitespace-nowrap cursor-pointer"
          >
            <FolderPlus className="w-4 h-4 shrink-0" />
            <span>+ New Project</span>
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map(({ id, icon: Icon }) => {
            const active = activeNav === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveNav(id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-indigo-500/18 text-white border border-indigo-400/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-indigo-500/10 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : 'text-slate-400'}`} />
                <span className="truncate">{id}</span>
              </button>
            );
          })}

          {isAdminUser && (
            <button
              type="button"
              onClick={() => {
                setActiveNav('Admin Panel');
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                activeNav === 'Admin Panel'
                  ? 'bg-amber-500/20 text-amber-100 border border-amber-400/40'
                  : 'text-amber-300/90 hover:text-amber-100 hover:bg-amber-500/10 border border-transparent'
              }`}
            >
              <Crown className="w-4 h-4 shrink-0 text-amber-400" />
              <span className="truncate">👑 Admin Panel</span>
            </button>
          )}
        </nav>

        <div className="p-3 border-t border-indigo-500/20 space-y-2">
          <div className="px-3 py-2.5 rounded-lg bg-[#060918] border border-indigo-500/15 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-semibold">
              <span className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-blue-400" />
                <span>{isAdminUser ? 'Live Cloud Health' : 'Cloud AI Health'}</span>
              </span>
              <button
                type="button"
                disabled={healthCheckingAll}
                onClick={() => runLiveHealthChecks(true)}
                title="Run live cloud API health checks"
                aria-label="Run live cloud API health checks"
                className="text-[11px] font-medium text-blue-400 hover:text-blue-300 flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${healthCheckingAll ? 'animate-spin' : ''}`} />
                <span>Ping</span>
              </button>
            </div>

            {(() => {
              const activeAiHealth = aiHealth[keys.aiProvider];
              const aiLabel = AI_PROVIDER_SHORT_LABELS[keys.aiProvider];
              const isZeroKey =
                keys.aiProvider === 'puter' || keys.aiProvider === 'pollinations';
              return (
                <button
                  type="button"
                  onClick={openSettings}
                  className="w-full flex items-center justify-between text-[11px] hover:text-white cursor-pointer"
                >
                  <span className="text-slate-400">{aiLabel}</span>
                  <span
                    className={`font-mono tabular-nums ${
                      activeAiHealth.status === 'valid'
                        ? 'text-emerald-400'
                        : activeAiHealth.status === 'error'
                          ? 'text-rose-400'
                          : activeAiHealth.status === 'checking'
                            ? 'text-blue-300'
                            : isZeroKey
                              ? 'text-emerald-300'
                              : 'text-slate-500'
                    }`}
                  >
                    {activeAiHealth.status === 'valid'
                      ? `${isZeroKey ? 'Online' : 'Valid'} (${activeAiHealth.latencyMs ?? 0}ms)`
                      : activeAiHealth.status === 'checking'
                        ? 'Checking...'
                        : activeAiHealth.status === 'error'
                          ? isZeroKey
                            ? 'Unavailable'
                            : 'Invalid'
                          : isZeroKey
                            ? 'Zero-Key'
                            : 'Unset'}
                  </span>
                </button>
              );
            })()}

            <button
              type="button"
              onClick={() => {
                setIntegrationsTab('firebase');
                setActiveNav('Integrations');
              }}
              className="w-full flex items-center justify-between text-[11px] hover:text-white cursor-pointer"
            >
              <span className="text-slate-400">Firebase Auth</span>
              {isAdminUser ? (
                <span
                  className={`font-mono ${
                    firebaseConnError
                      ? 'text-rose-400'
                      : firebaseConnecting
                        ? 'text-blue-300'
                        : firebaseUser
                          ? 'text-emerald-400'
                          : firebaseBundle
                            ? 'text-blue-300'
                            : 'text-slate-500'
                  }`}
                >
                  {firebaseConnError
                    ? 'SDK Error'
                    : firebaseConnecting
                      ? 'Connecting...'
                      : firebaseUser
                        ? 'Signed In'
                        : firebaseBundle
                          ? 'SDK Live'
                          : 'Unset'}
                </span>
              ) : (
                <span
                  className={`font-medium ${
                    firebaseUser || firebaseConfigured ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {firebaseUser
                    ? 'Signed In'
                    : firebaseConfigured
                      ? 'Configured'
                      : 'Not Configured'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setIntegrationsTab('supabase');
                setActiveNav('Integrations');
              }}
              className="w-full flex items-center justify-between text-[11px] hover:text-white cursor-pointer"
            >
              <span className="text-slate-400">Supabase</span>
              {isAdminUser ? (
                <span
                  className={`font-mono ${
                    supabaseConnError || supabaseHealth.status === 'error'
                      ? 'text-rose-400'
                      : supabaseConnecting || supabaseHealth.status === 'checking'
                        ? 'text-blue-300'
                        : supabaseUser
                          ? 'text-emerald-400'
                          : supabaseHealth.valid
                            ? 'text-emerald-400'
                            : 'text-slate-500'
                  }`}
                >
                  {supabaseConnError || supabaseHealth.status === 'error'
                    ? 'Error'
                    : supabaseConnecting || supabaseHealth.status === 'checking'
                      ? 'Checking...'
                      : supabaseUser
                        ? 'Signed In'
                        : supabaseHealth.valid
                          ? `Live (${supabaseHealth.latencyMs ?? 0}ms)`
                          : 'Unset'}
                </span>
              ) : (
                <span
                  className={`font-medium ${
                    supabaseUser || supabaseConfigured ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {supabaseUser
                    ? 'Signed In'
                    : supabaseConfigured
                      ? 'Configured'
                      : 'Not Configured'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveNav('GitHub')}
              className="w-full flex items-center justify-between text-[11px] hover:text-white cursor-pointer"
            >
              <span className="text-slate-400">GitHub API</span>
              {isAdminUser ? (
                <span
                  className={`font-mono tabular-nums ${
                    githubRateChecking
                      ? 'text-blue-300'
                      : githubRateHealth?.ok
                        ? githubRateHealth.authenticated
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                        : githubRateHealth
                          ? 'text-rose-400'
                          : 'text-slate-500'
                  }`}
                >
                  {githubRateChecking
                    ? 'Pinging...'
                    : githubRateHealth?.ok
                      ? `${githubRateHealth.remaining}/${githubRateHealth.limit}`
                      : githubRateHealth
                        ? 'Error'
                        : 'Pending'}
                </span>
              ) : (
                <span
                  className={`font-medium ${
                    keys.githubToken.trim() || githubUser ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {keys.githubToken.trim() || githubUser ? 'Configured' : 'Not Configured'}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={openSettings}
            className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:text-white bg-[#0d142d] hover:bg-[#131d42] border border-indigo-500/20 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              {isAdminUser ? (
                vaultLocked ? (
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <KeyRound className="w-4 h-4 text-blue-400 shrink-0" />
                )
              ) : (
                <Settings className="w-4 h-4 text-blue-400 shrink-0" />
              )}
              <span>{isAdminUser ? 'API Keys' : 'Workspace Settings'}</span>
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {isAdminUser
                ? vaultLocked
                  ? 'Locked'
                  : `${savedKeysCount} saved`
                : canUseSharedFallback
                  ? 'Managed'
                  : activeApiKey
                    ? 'Ready'
                    : 'Status'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="h-16 px-3 sm:px-4 lg:px-6 border-b border-indigo-500/20 bg-[#080d22]/85 flex items-center justify-between gap-2 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-indigo-500/20 text-slate-300 hover:text-white cursor-pointer shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">NEXORA</span>
              {(projectName.trim() || activeCloudProjectName) && (
                <>
                  <span className="text-slate-600 hidden md:inline" aria-hidden="true">
                    /
                  </span>
                  <span
                    className="hidden md:inline-block text-xs font-medium text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 px-2 py-0.5 rounded-md truncate max-w-[160px]"
                    title={projectName.trim() || activeCloudProjectName}
                  >
                    {projectName.trim() || activeCloudProjectName}
                  </span>
                </>
              )}
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-100 truncate">
                {activeNav}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={openNewProjectModal}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 border border-indigo-400/40 shadow-sm shadow-indigo-500/20 rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">+ New Project</span>
              <span className="sm:hidden">+ New</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCommandQuery('');
                setCommandSelectedIdx(0);
                setCommandPaletteOpen(true);
              }}
              aria-label="Quick Search (Ctrl+K)"
              className="flex items-center gap-1.5 px-2.5 py-2 text-xs text-slate-300 hover:text-white bg-[#060918] hover:bg-[#101836] border border-indigo-500/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden xl:inline">Search</span>
              <kbd className="hidden 2xl:inline-block px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-[#0d142d] border border-indigo-500/20 rounded">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={openSaveToCloudFlow}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold text-slate-100 bg-[#131d42] hover:bg-indigo-600 border border-indigo-500/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5 text-blue-300" />
              <span className="hidden 2xl:inline">Save Project to Cloud</span>
              <span className="hidden md:inline 2xl:hidden">Cloud Save</span>
            </button>

            {isAdminUser && (vaultLocked || encryptedVault || sessionPinRef.current) && (
              <button
                type="button"
                onClick={() => {
                  if (vaultLocked) {
                    setUnlockError(null);
                    setUnlockPinInput('');
                    setUnlockModalOpen(true);
                  } else {
                    handleLockVaultNow();
                  }
                }}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  vaultLocked
                    ? 'bg-amber-600/20 hover:bg-amber-600/30 border-amber-400/40 text-amber-200'
                    : 'bg-[#0d142d] hover:bg-[#141e44] border-emerald-500/35 text-emerald-300'
                }`}
                title={vaultLocked ? 'Unlock encrypted API keys with PIN' : 'Lock API keys now'}
              >
                {vaultLocked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
                <span className="hidden 2xl:inline">{vaultLocked ? 'Unlock Keys' : 'Lock Vault'}</span>
              </button>
            )}

            {/* Usage / Credit Counter Pill */}
            <div
              title={usageDisplay.subLabel}
              className={`hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 ${
                usageDisplay.unlimited
                  ? 'bg-amber-950/30 border-amber-400/35 text-amber-300'
                  : usageDisplay.exhausted
                    ? 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                    : usageDisplay.pctUsed >= 80
                      ? 'bg-amber-950/30 border-amber-500/35 text-amber-200'
                      : 'bg-[#0d142d] border-indigo-500/25 text-indigo-200'
              }`}
            >
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>{usageDisplay.shortLabel}</span>
              {!usageDisplay.unlimited && (
                <span className="hidden md:inline-block w-10 h-1.5 rounded-full bg-[#060918] overflow-hidden border border-indigo-500/20">
                  <span
                    className={`block h-full transition-all ${
                      usageDisplay.exhausted
                        ? 'bg-rose-500'
                        : usageDisplay.pctUsed >= 80
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${usageDisplay.pctUsed}%` }}
                  />
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={openSettings}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium text-slate-200 bg-[#0d142d] hover:bg-[#141e44] border border-indigo-500/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={isAdminUser ? 'Settings / API Keys' : 'Workspace Settings'}
            >
              <Settings className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden xl:inline">Settings</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadHtml}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Download single-file HTML"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">HTML</span>
            </button>

            {/* Top-Right User Profile Menu & Logout */}
            <div className="relative" ref={profileMenuRef}>
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
                className={`flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isAdminUser
                    ? 'bg-amber-950/30 hover:bg-amber-950/45 border-amber-400/40'
                    : 'bg-[#0d142d] hover:bg-[#141e44] border-indigo-500/25'
                }`}
              >
                {safeUserPhotoUrl && !profilePhotoError ? (
                  <img
                    src={safeUserPhotoUrl}
                    alt={userDisplayLabel}
                    onError={() => setProfilePhotoError(true)}
                    className="w-6 h-6 rounded-full object-cover border border-indigo-400/40 shrink-0"
                  />
                ) : (
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                      isAdminUser
                        ? 'bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-950'
                        : 'bg-indigo-600 text-white'
                    }`}
                  >
                    {userInitials}
                  </span>
                )}

                <div className="hidden md:flex flex-col items-start text-left min-w-0 max-w-[130px]">
                  <span className="text-[11px] font-semibold text-slate-100 truncate w-full leading-tight">
                    {userDisplayLabel}
                  </span>
                  <span
                    className={`text-[9px] font-bold tracking-wider uppercase leading-tight ${
                      isAdminUser
                        ? 'text-amber-300'
                        : firebaseUser
                          ? 'text-indigo-300'
                          : 'text-slate-400'
                    }`}
                  >
                    {isAdminUser ? 'SUPER ADMIN' : firebaseUser ? 'User' : 'Guest / Demo'}
                  </span>
                </div>

                {isAdminUser ? (
                  <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-500/25 to-yellow-500/20 border border-amber-400/50 text-[9px] font-bold uppercase tracking-wider text-amber-300">
                    <Crown className="w-2.5 h-2.5 text-amber-300" />
                    SUPER ADMIN
                  </span>
                ) : (
                  <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/30 text-[9px] font-semibold uppercase tracking-wider text-indigo-200">
                    {firebaseUser ? 'User' : 'Guest'}
                  </span>
                )}

                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-72 bg-[#0b1128] border border-indigo-500/35 rounded-xl shadow-2xl overflow-hidden z-50"
                >
                  <div className="p-4 border-b border-indigo-500/20 bg-[#080d22] space-y-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                          isAdminUser
                            ? 'bg-gradient-to-br from-amber-400 to-yellow-600 text-slate-950'
                            : 'bg-indigo-600 text-white'
                        }`}
                      >
                        {userInitials}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">
                          {userDisplayLabel}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {userEmailLabel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      {isAdminUser ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gradient-to-r from-amber-500/25 to-yellow-500/20 border border-amber-400/50 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          <Crown className="w-3 h-3 text-amber-300" />
                          SUPER ADMIN
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-400/30 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
                          <User className="w-3 h-3" />
                          {firebaseUser ? 'User Role' : 'Guest / Demo'}
                        </span>
                      )}

                      <span className="text-[10px] font-mono text-slate-400">
                        {usageDisplay.unlimited ? 'Unlimited Quota' : usageDisplay.shortLabel}
                      </span>
                    </div>

                    {!usageDisplay.unlimited && (
                      <div className="pt-1 space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>
                            {usageDisplay.period === 'daily' ? 'Daily AI Credits' : 'Session AI Credits'}
                          </span>
                          <span className="font-mono tabular-nums text-slate-300">
                            {usageDisplay.used}/{usageDisplay.limit} used
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#050814] border border-indigo-500/20 overflow-hidden">
                          <div
                            className={`h-full transition-all ${
                              usageDisplay.exhausted
                                ? 'bg-rose-500'
                                : usageDisplay.pctUsed >= 80
                                  ? 'bg-amber-400'
                                  : 'bg-indigo-400'
                            }`}
                            style={{ width: `${usageDisplay.pctUsed}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-2 space-y-1">
                    {isAdminUser && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setActiveNav('Admin Panel');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-amber-200 hover:bg-amber-500/15 transition-colors cursor-pointer"
                      >
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                        <span>👑 Admin Panel</span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        openSettings();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 hover:bg-indigo-500/15 transition-colors cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-blue-400" />
                      <span>
                        {isAdminUser ? 'Account & API Settings' : 'Workspace Settings & Status'}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleFirebaseSignOut}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 text-rose-400" />
                      <span>{firebaseUser ? 'Logout' : 'Sign In / Switch Account'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 lg:p-5 flex flex-col gap-4">
          {firebaseUser && !firebaseUser.emailVerified && (
            <div className="bg-amber-950/35 border border-amber-500/35 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Email verification pending (<span className="font-mono">{firebaseUser.email}</span>). Your starter profile and initial cloud saves are active; verify your inbox link to unlock full account permissions and elevated roles.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  disabled={checkingEmailVerification}
                  onClick={async () => {
                    if (!firebaseBundle) return;
                    setCheckingEmailVerification(true);
                    try {
                      const refreshed = await reloadFirebaseAuthUser(firebaseBundle);
                      if (refreshed) {
                        setFirebaseUser(refreshed);
                        if (refreshed.emailVerified) {
                          void loadServerMasterStatus();
                          notify('success', 'Email Verified', 'Your email is confirmed and full cloud permissions are active.');
                        } else {
                          notify('info', 'Still Pending Verification', 'Click the link in your inbox first, then check status again.');
                        }
                      }
                    } catch (err: unknown) {
                      notify('error', 'Verification Check Failed', err instanceof Error ? err.message : 'Unable to refresh auth session.');
                    } finally {
                      setCheckingEmailVerification(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/45 border border-indigo-400/40 font-semibold text-indigo-100 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {checkingEmailVerification ? 'Checking...' : 'Check Verification Status'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!firebaseBundle) return;
                    try {
                      await sendUserEmailVerification(firebaseBundle);
                      notify('success', 'Verification Email Sent', 'Check your inbox and click the verification link, then click Check Verification Status.');
                    } catch (err: unknown) {
                      notify('error', 'Verification Failed', err instanceof Error ? err.message : 'Unable to send verification email.');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-400/40 font-semibold text-amber-100 whitespace-nowrap cursor-pointer"
                >
                  Resend Verification Email
                </button>
              </div>
            </div>
          )}
          {firebaseUser && profileSyncError && (
            <div className="bg-rose-950/35 border border-rose-500/35 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-rose-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  Cloud profile sync warning: {profileSyncError}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setProfileSyncError(null)}
                className="px-2.5 py-1 rounded-md bg-rose-900/40 hover:bg-rose-900/60 border border-rose-500/35 text-rose-100 font-medium cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
          {storageQuotaWarning && (
            <div className="bg-rose-950/45 border border-rose-500/45 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-rose-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  <strong>Local Auto-Save Limit Reached:</strong> {storageQuotaWarning}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={handleExportWebsiteZip}
                  className="px-3 py-1.5 rounded-lg bg-blue-600/30 hover:bg-blue-600/45 border border-blue-400/40 font-semibold text-blue-100 cursor-pointer"
                >
                  Export ZIP
                </button>
                <button
                  type="button"
                  onClick={handleSaveProjectToLocalDrive}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/45 border border-emerald-400/40 font-semibold text-emerald-100 cursor-pointer"
                >
                  Save to Local Drive
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('Dashboard')}
                  className="px-3 py-1.5 rounded-lg bg-amber-600/25 hover:bg-amber-600/40 border border-amber-400/40 font-semibold text-amber-100 cursor-pointer"
                >
                  Manage Snapshots
                </button>
                <button
                  type="button"
                  onClick={() => setStorageQuotaWarning(null)}
                  className="px-2.5 py-1.5 rounded-lg bg-rose-900/40 hover:bg-rose-900/60 border border-rose-500/35 text-rose-100 font-medium cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {isAdminUser && (unencryptedSecretsWarning || sessionOnlySecretsWarning) && (
            <div className="bg-amber-950/40 border border-amber-500/40 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-100">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  {unencryptedSecretsWarning
                    ? 'Warning: Sensitive API keys or deployment tokens are stored unencrypted in browser localStorage. Set a Security PIN to encrypt them with AES-256-GCM.'
                    : 'Session-Only Secrets: Your API keys & deployment tokens are active in memory for this tab only and are NOT saved unencrypted in browser storage. Set a Security PIN to encrypt & persist them.'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openSettings}
                  className="px-3 py-1.5 rounded-lg bg-amber-600/30 hover:bg-amber-600/45 border border-amber-400/45 font-semibold text-amber-50 cursor-pointer whitespace-nowrap"
                >
                  Set Security PIN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUnencryptedSecretsWarning(false);
                    setSessionOnlySecretsWarning(false);
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-900/40 hover:bg-amber-900/60 border border-amber-500/35 text-amber-100 font-medium cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {activeNav === 'Code Editor' && (
            <>
              {renderPromptBar(true)}
              <div className="flex-1 xl:min-h-[540px] grid grid-cols-1 xl:grid-cols-[1.15fr_0.95fr] gap-4">
                {/* Left Column: Multi-File IDE + Browser Console / Error Logger */}
                <div className="flex flex-col h-full gap-3 min-w-0">
                  {/* Multi-File IDE Workspace (File Tree + Code Editor) */}
                  <input
                    ref={importFileInputRef}
                    type="file"
                    accept={`${MULTI_LANGUAGE_EXTENSIONS.join(',')},.txt,.code,.zip,text/*`}
                    onChange={handleFileInputChange}
                    className="hidden"
                    aria-hidden="true"
                  />
                  <input
                    ref={zipFileInputRef}
                    type="file"
                    accept=".zip,application/zip,application/x-zip-compressed"
                    onChange={handleZipInputChange}
                    className="hidden"
                    aria-hidden="true"
                  />
                  <section
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!isDragOverEditor) setIsDragOverEditor(true);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setIsDragOverEditor(false);
                      }
                    }}
                    onDrop={handleWorkspaceDrop}
                    className={`flex-1 min-h-[440px] flex flex-col md:flex-row bg-[#090e21] border rounded-xl overflow-hidden transition-colors relative ${
                      isDragOverEditor
                        ? 'border-blue-400 ring-2 ring-blue-500/40'
                        : 'border-indigo-500/20'
                    }`}
                  >
                    {isDragOverEditor && (
                      <div className="pointer-events-none absolute inset-0 z-30 bg-[#060918]/85 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-blue-400 rounded-xl">
                        <Upload className="w-7 h-7 text-blue-400" />
                        <div className="text-sm font-semibold text-white">
                          Drop .ZIP Archive or Combined File
                        </div>
                        <div className="text-xs text-slate-300">
                          Extracts nested project folders safely &amp; auto-splits .txt, .md, .html dumps
                        </div>
                      </div>
                    )}

                    {/* VS Code-Style Multi-Folder Explorer Sidebar */}
                    <VsCodeFileExplorer
                      files={files}
                      virtualFolders={virtualFolders}
                      activeFile={activeFile}
                      expandedFolders={expandedFolders}
                      languageOverrides={languageOverrides}
                      filterQuery={explorerFilterQuery}
                      onFilterChange={setExplorerFilterQuery}
                      onToggleFolder={(folderPath) =>
                        setExpandedFolders((prev) => ({
                          ...prev,
                          [folderPath]: !prev[folderPath],
                        }))
                      }
                      onExpandAll={(folderPaths) => {
                        const next: Record<string, boolean> = {};
                        for (const fp of folderPaths) next[fp] = true;
                        setExpandedFolders(next);
                      }}
                      onCollapseAll={() => setExpandedFolders({})}
                      onSelectFile={openFileInWorkspace}
                      onCreateFileSubmit={handleCreateFilePath}
                      onCreateFolderSubmit={handleCreateFolderPath}
                      onDeleteFile={handleDeleteFile}
                      onDeleteFolder={handleDeleteFolder}
                      onTriggerZipUpload={() => zipFileInputRef.current?.click()}
                      onExportWorkspaceZip={() => void handleExportWebsiteZip()}
                      onTriggerImportSplit={() => importFileInputRef.current?.click()}
                      onOpenPasteSplit={() => setImportSplitModalOpen(true)}
                      onOpenIconStudio={() => setIconStudioOpen(true)}
                      onRequestClearAll={requestClearAllProjectCode}
                      zipImporting={zipImporting}
                      zipExporting={zipExporting}
                      isWorkspaceCodeEmpty={isWorkspaceCodeEmpty}
                      busy={isGenerating || isRefining}
                      totalKb={totalBundleStats.kb}
                      fileCount={orderedFileNames.length}
                    />

                    {/* Active Multi-Tab VS Code Editor Area */}
                    <div className="flex-1 flex flex-col min-w-0">
                      {/* Multi-Tab Open Files Bar */}
                      <div
                        role="tablist"
                        aria-label="Open editor tabs"
                        className="flex items-center overflow-x-auto bg-[#070b1c] border-b border-indigo-500/20 px-1.5 pt-1 gap-1 shrink-0"
                      >
                        {openTabs.map((tabPath) => {
                          const isTabActive = tabPath === activeFile;
                          const tabLang = detectLanguageFromFilename(
                            tabPath,
                            languageOverrides[tabPath] ?? null
                          );
                          const tabBase = tabPath.split('/').pop() || tabPath;
                          const hasDuplicateBase = openTabs.some(
                            (other) =>
                              other !== tabPath &&
                              (other.split('/').pop() || other) === tabBase
                          );
                          const tabDisplayName = hasDuplicateBase ? tabPath : tabBase;

                          return (
                            <div
                              key={tabPath}
                              className={`group flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-md text-xs font-mono border-t border-x transition-colors shrink-0 ${
                                isTabActive
                                  ? 'bg-[#0b1128] border-indigo-500/35 text-white border-b-2 border-b-blue-400'
                                  : 'bg-[#060918]/70 border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#0b1128]/50'
                              }`}
                            >
                              <button
                                type="button"
                                role="tab"
                                aria-selected={isTabActive}
                                title={tabPath}
                                onClick={() => openFileInWorkspace(tabPath)}
                                className="flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                {renderFileIcon(tabPath)}
                                <span>{tabDisplayName}</span>
                                <span
                                  className={`text-[9.5px] uppercase opacity-75 ${tabLang.textColorClass}`}
                                >
                                  {tabLang.shortBadge}
                                </span>
                              </button>
                              {openTabs.length > 1 && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCloseTab(tabPath);
                                  }}
                                  title={`Close tab ${tabPath}`}
                                  aria-label={`Close tab ${tabPath}`}
                                  className="p-0.5 rounded text-slate-500 hover:text-white hover:bg-slate-700/40 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Path Breadcrumb & Editor Action Toolbar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-indigo-500/20 bg-[#0b1128]">
                        <div className="flex items-center gap-1 min-w-0 overflow-x-auto text-xs font-mono">
                          {activeFile.split('/').map((segment, segIdx, segArr) => {
                            const isLast = segIdx === segArr.length - 1;
                            const partialFolder = segArr.slice(0, segIdx + 1).join('/');
                            return (
                              <React.Fragment key={`${partialFolder}-${segIdx}`}>
                                {segIdx > 0 && (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                                )}
                                {isLast ? (
                                  <span className="font-semibold text-slate-100 whitespace-nowrap">
                                    {segment}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedFolders((prev) => ({
                                        ...prev,
                                        [partialFolder]: true,
                                      }))
                                    }
                                    title={`Reveal folder ${partialFolder}`}
                                    className="text-slate-400 hover:text-blue-300 transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    {segment}
                                  </button>
                                )}
                              </React.Fragment>
                            );
                          })}
                          <span
                            className={`ml-1.5 px-1.5 py-0.5 text-[10px] font-mono rounded border whitespace-nowrap ${activeFileLanguage.badgeClass}`}
                          >
                            {activeFileLanguage.label}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <select
                            value=""
                            onChange={(e) => {
                              const picked = e.target.value;
                              if (picked) {
                                handleSelectOrCreateBackendStarter(picked);
                              }
                            }}
                            aria-label="Add or switch backend language starter"
                            title="Add or open a language starter (Node.js, Python, Go, Rust, Java, C#, PHP, SQL, TypeScript)"
                            className="bg-[#0d142d] border border-sky-500/30 rounded-md px-2 py-1 text-xs text-sky-200 focus:outline-none cursor-pointer"
                          >
                            <option value="">+ Lang Starter</option>
                            {BACKEND_LANGUAGE_STARTERS.map((langOpt) => (
                              <option key={langOpt.id} value={langOpt.filename}>
                                {langOpt.label} ({langOpt.filename})
                              </option>
                            ))}
                          </select>
                          {(isActiveFilePython || pythonProjectInfo.hasPythonFiles) && (
                            <button
                              type="button"
                              disabled={pythonRunning}
                              onClick={() => void handleRunPython()}
                              title={`Execute ${selectedPythonRunFile} right inside NEXORA via Pyodide (no Python server needed)`}
                              className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {pythonRunning ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                              <span>{pythonRunning ? 'Running Python...' : 'Run Python'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleRunProject}
                            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Run</span>
                          </button>
                          <button
                            type="button"
                            disabled={zipImporting}
                            onClick={() => zipFileInputRef.current?.click()}
                            title="Upload a .zip project archive preserving full folder structure & auto-mapping languages"
                            className="flex items-center gap-1 px-2.5 py-1 text-xs text-amber-200 hover:text-white bg-[#0d142d] hover:bg-amber-600/25 border border-amber-500/30 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-55"
                          >
                            {zipImporting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-300" />
                            ) : (
                              <FileArchive className="w-3.5 h-3.5 text-amber-300" />
                            )}
                            <span>{zipImporting ? 'Extracting...' : 'Upload .ZIP'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => importFileInputRef.current?.click()}
                            title="Import single bundled or multi-language file (.txt, .md, .html) to auto-split"
                            className="flex items-center gap-1 px-2.5 py-1 text-xs text-blue-200 hover:text-white bg-[#0d142d] hover:bg-blue-600/30 border border-blue-500/30 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-blue-300" />
                            <span className="hidden sm:inline">Import / Split</span>
                          </button>
                          {!isBinaryImageFile && activeFileLanguage.formattable && (
                            <button
                              type="button"
                              onClick={handleFormatActiveFile}
                              title={`Format ${activeFile} (${activeFileLanguage.label})`}
                              className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-[#0d142d] border border-indigo-500/20 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <AlignLeft className="w-3.5 h-3.5 text-indigo-300" />
                              <span>Format</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleCopyCode}
                            className="flex items-center gap-1 px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-[#0d142d] border border-indigo-500/20 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {copiedCode ? (
                              <Check className="w-3.5 h-3.5 text-blue-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={offlineZipExporting}
                            onClick={handleDownloadOfflineApp}
                            title="Download Offline-Ready App bundle (.zip) with manifest.json, service-worker.js, PNG icons & README"
                            className="flex items-center gap-1 px-2.5 py-1 text-xs text-teal-100 hover:text-white bg-[#0d142d] hover:bg-teal-600/30 disabled:opacity-60 border border-teal-500/35 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {offlineZipExporting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-300" />
                            ) : (
                              <WifiOff className="w-3.5 h-3.5 text-teal-300" />
                            )}
                            <span className="hidden md:inline">
                              {offlineZipExporting ? 'Packing...' : 'Download Offline App'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={localDriveSaving}
                            onClick={handleSaveProjectToLocalDrive}
                            title={`Save project into folder "${sanitizeProjectFolderName(projectName.trim() || activeCloudProjectName || extractAppTitleFromFiles(files, 'NEXORA-Project'))}/"`}
                            className="flex items-center gap-1 px-2.5 py-1 text-xs text-indigo-200 hover:text-white bg-[#0d142d] hover:bg-indigo-600/30 disabled:opacity-60 border border-indigo-500/25 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {localDriveSaving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <HardDrive className="w-3.5 h-3.5 text-blue-300" />
                            )}
                            <span className="hidden sm:inline">Save Folder</span>
                          </button>
                          {activeFile !== 'index.html' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteFile(activeFile)}
                              title={`Delete ${activeFile}`}
                              aria-label={`Delete ${activeFile}`}
                              className="p-1.5 text-slate-400 hover:text-rose-400 bg-[#0d142d] border border-indigo-500/20 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isWorkspaceCodeEmpty || isGenerating || isRefining}
                            onClick={requestClearAllProjectCode}
                            title={
                              isWorkspaceCodeEmpty
                                ? 'All project files are already empty'
                                : 'Remove / clear all code across every project file'
                            }
                            className="flex items-center gap-1 px-2.5 py-1 text-xs text-rose-200 hover:text-white disabled:opacity-45 bg-[#0d142d] hover:bg-rose-600/30 border border-rose-500/30 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Eraser className="w-3.5 h-3.5 text-rose-300" />
                            <span>Clear All Code</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleResetTemplate}
                            title="Reset to starter boilerplate"
                            aria-label="Reset workspace to starter boilerplate"
                            className="p-1.5 text-slate-400 hover:text-white bg-[#0d142d] border border-indigo-500/20 rounded-md transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {lastAutoSplitResult && lastAutoSplitResult.entries.length > 0 && (
                        <div className="px-3.5 py-1.5 border-b border-indigo-500/15 bg-[#070c1e] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span className="text-emerald-300 font-semibold whitespace-nowrap">
                              Imported ({lastAutoSplitResult.detectedLanguages.join(' · ')}):
                            </span>
                            {lastAutoSplitResult.entries.slice(0, 10).map((entry) => (
                              <button
                                key={entry.filename}
                                type="button"
                                onClick={() => openFileInWorkspace(entry.filename)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono transition-colors cursor-pointer ${
                                  activeFile === entry.filename
                                    ? 'bg-blue-600/30 border-blue-400/50 text-white'
                                    : 'bg-[#0b1128] border-indigo-500/25 text-slate-300 hover:text-white'
                                }`}
                              >
                                <span className="text-[10px] text-blue-300">{entry.shortBadge}</span>
                                <span>{entry.filename}</span>
                              </button>
                            ))}
                            {lastAutoSplitResult.entries.length > 10 && (
                              <span className="text-slate-400 font-mono tabular-nums">
                                +{lastAutoSplitResult.entries.length - 10} more in Explorer
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setLastAutoSplitResult(null)}
                            aria-label="Dismiss import summary"
                            className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {activeBackendRuntime && (
                        <div
                          role="status"
                          className="px-3.5 py-1.5 border-b border-sky-500/20 bg-[#071024] flex flex-wrap items-center justify-between gap-2 text-[11px] text-sky-200"
                        >
                          <span>
                            <strong className="text-sky-100">
                              {activeBackendRuntime.runtimeLabel} Runtime:
                            </strong>{' '}
                            {activeBackendRuntime.note}
                          </span>
                        </div>
                      )}

                      {(pythonProjectInfo.hasPythonFiles || isActiveFilePython || Boolean(keys.pythonApiUrl.trim())) && (() => {
                        const inlineEnvResolution = resolveEnvironmentAwareApiUrl({
                          localUrl: keys.localApiUrl,
                          httpsUrl: keys.pythonApiUrl,
                          runtimeIsHttpsRemote: runtimeIsHttpsHost,
                        });
                        return (
                          <div className="px-3.5 py-2 border-b border-amber-500/20 bg-[#080d22] space-y-1.5 text-[11px]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span className="font-semibold text-amber-300 whitespace-nowrap">
                                  Python Backend &amp; API Mode:
                                </span>
                                <span className="font-mono text-slate-300 whitespace-nowrap">
                                  {pythonProjectInfo.framework === 'flask' ? 'Flask' : pythonProjectInfo.framework === 'fastapi' ? 'FastAPI' : 'Python'} · {pythonProjectInfo.devCommand}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleLoadPythonFullStackStarter('fastapi')}
                                  className="px-2 py-0.5 rounded bg-[#0d142d] hover:bg-indigo-600/30 border border-indigo-500/25 text-indigo-200 whitespace-nowrap cursor-pointer"
                                >
                                  FastAPI Starter
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleLoadPythonFullStackStarter('flask')}
                                  className="px-2 py-0.5 rounded bg-[#0d142d] hover:bg-indigo-600/30 border border-indigo-500/25 text-indigo-200 whitespace-nowrap cursor-pointer"
                                >
                                  Flask Starter
                                </button>
                                <button
                                  type="button"
                                  disabled={pythonZipExporting}
                                  onClick={() => void handleExportPythonBackendZip()}
                                  className="px-2 py-0.5 rounded bg-amber-600/20 hover:bg-amber-600/35 border border-amber-400/35 text-amber-100 whitespace-nowrap cursor-pointer disabled:opacity-60"
                                >
                                  {pythonZipExporting ? 'Exporting...' : 'Export Python (.zip)'}
                                </button>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                <label
                                  htmlFor="python-api-url-inline"
                                  className="text-slate-400 whitespace-nowrap"
                                  title={
                                    runtimeIsHttpsHost
                                      ? 'Live HTTPS deployment active: enter an https:// backend URL (localhost endpoints are skipped cleanly).'
                                      : 'Localhost dev active: uses Local API URL or HTTPS endpoint.'
                                  }
                                >
                                  {runtimeIsHttpsHost ? 'HTTPS API URL:' : 'Local API URL:'}
                                </label>
                                <input
                                  id="python-api-url-inline"
                                  type="url"
                                  value={runtimeIsHttpsHost ? keys.pythonApiUrl : keys.localApiUrl}
                                  onChange={(e) =>
                                    runtimeIsHttpsHost
                                      ? handlePythonApiUrlChange(e.target.value)
                                      : handleLocalApiUrlChange(e.target.value)
                                  }
                                  placeholder={
                                    runtimeIsHttpsHost
                                      ? 'https://api.example.com (empty = simulated fallback)'
                                      : 'http://localhost:8000 (empty = simulated fallback)'
                                  }
                                  className="w-56 sm:w-64 bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded px-2 py-1 text-[11px] font-mono text-slate-100 placeholder:text-slate-600"
                                />
                                <button
                                  type="button"
                                  disabled={pythonHealthTesting}
                                  onClick={() => void handleTestPythonApiConnection()}
                                  className="px-2.5 py-1 rounded bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/35 text-blue-100 font-medium whitespace-nowrap cursor-pointer disabled:opacity-60"
                                >
                                  {pythonHealthTesting ? 'Checking...' : inlineEnvResolution.activeUrl ? 'Connect & Test' : 'Verify Fallback'}
                                </button>
                                <span
                                  className={`font-mono whitespace-nowrap ${
                                    inlineEnvResolution.activeUrl ? 'text-blue-300' : 'text-emerald-300'
                                  }`}
                                  title={pythonHealthNote || inlineEnvResolution.reason}
                                >
                                  {inlineEnvResolution.mode === 'live-local'
                                    ? 'Local Dev Mode'
                                    : inlineEnvResolution.mode === 'live-https'
                                      ? 'Live HTTPS Mode'
                                      : 'Simulated Fallback'}
                                </span>
                              </div>
                            </div>
                            {pythonHealthNote && (
                              <div className="text-[11px] font-mono text-slate-300 bg-[#060918] border border-indigo-500/20 rounded px-2.5 py-1 flex items-center justify-between gap-2">
                                <span className="truncate">{pythonHealthNote}</span>
                                <button
                                  type="button"
                                  onClick={() => setPythonHealthNote(null)}
                                  className="text-slate-500 hover:text-slate-300 shrink-0 cursor-pointer"
                                >
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      <div className="flex-1 flex bg-[#060a19] overflow-hidden relative min-h-[280px]">
                        {isBinaryImageFile ? (
                          <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 text-center overflow-auto">
                            <div className="p-4 rounded-2xl bg-[#0b1128] border border-indigo-500/25 shadow-xl">
                              <img
                                src={currentFileContent}
                                alt={activeFile}
                                className="max-w-[220px] max-h-[260px] rounded-xl object-contain mx-auto"
                              />
                            </div>
                            <div className="space-y-1">
                              <div className="text-xs font-mono text-slate-200">{activeFile}</div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                Binary PNG Asset · {activeFileStats.kb} KB (included in ZIP, Local Drive, GitHub, APK &amp; EXE exports)
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => setIconStudioOpen(true)}
                                className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg cursor-pointer"
                              >
                                <Palette className="w-3.5 h-3.5" />
                                <span>Customize in Icon Studio</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const a = document.createElement('a');
                                  a.href = currentFileContent;
                                  a.download = activeFile.split('/').pop() || 'asset.png';
                                  document.body.appendChild(a);
                                  a.click();
                                  document.body.removeChild(a);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#0d142d] hover:bg-[#131d42] border border-indigo-500/25 rounded-lg cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download PNG</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          <VsCodeCodeEditor
                            value={currentFileContent}
                            filename={activeFile}
                            languageId={activeFileLanguage.id}
                            onChange={handleActiveFileChange}
                            onCursorChange={setEditorCursor}
                          />
                        )}
                      </div>

                      {/* VS Code Status Bar: Cursor Position, Line/Size Metrics & Interactive Language Mode Selector */}
                      <div className="px-3 py-1 border-t border-indigo-500/20 bg-[#070b1c] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                        <div className="flex items-center gap-3 tabular-nums whitespace-nowrap">
                          <span className="text-slate-200">
                            Ln {editorCursor.line}, Col {editorCursor.col}
                          </span>
                          <span>{activeFileStats.lines} lines</span>
                          <span>{activeFileStats.kb} KB</span>
                          <span className="hidden sm:inline">UTF-8</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <label htmlFor="vscode-language-mode" className="text-slate-500">
                            Language Mode:
                          </label>
                          <select
                            id="vscode-language-mode"
                            value={activeLanguageOverride || 'auto'}
                            onChange={(e) => {
                              const picked = e.target.value;
                              setLanguageOverrides((prev) => {
                                const next = { ...prev };
                                if (picked === 'auto') {
                                  delete next[activeFile];
                                } else {
                                  next[activeFile] = picked as SupportedLanguageId;
                                }
                                return next;
                              });
                            }}
                            aria-label="Select editor syntax highlighting language mode"
                            className="bg-[#0d142d] border border-indigo-500/30 rounded px-2 py-0.5 text-[11px] font-mono text-indigo-200 focus:outline-none focus:border-blue-500 cursor-pointer"
                          >
                            <option value="auto">
                              Auto-Detect ({activeAutoLanguage.label})
                            </option>
                            {ALL_LANGUAGE_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label} ({opt.extension})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* Live Browser Console / Error Logger Below Code Editor */}
                  {(() => {
                    const errorCount = consoleEntries.filter((e) => e.level === 'error').length;
                    const warnCount = consoleEntries.filter((e) => e.level === 'warn').length;
                    const visibleEntries = consoleEntries.filter((entry) => {
                      if (consoleTab === 'errors') return entry.level === 'error';
                      if (consoleLevelFilter === 'all') return true;
                      return entry.level === consoleLevelFilter;
                    });

                    return (
                      <section
                        aria-label="Live Browser Console, Error Logger, and Python Runner"
                        className="bg-[#090e21] border border-indigo-500/20 rounded-xl overflow-hidden shrink-0"
                      >
                        <div className="px-3.5 py-2 bg-[#0b1128] border-b border-indigo-500/20 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setConsoleTab('console');
                                setConsoleExpanded(true);
                              }}
                              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                                consoleTab === 'console'
                                  ? 'bg-indigo-600 text-white'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <Terminal className="w-3.5 h-3.5" />
                              <span>Browser Console</span>
                              <span className="font-mono text-[11px] tabular-nums opacity-80">
                                ({consoleEntries.length})
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setConsoleTab('errors');
                                setConsoleExpanded(true);
                              }}
                              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                                consoleTab === 'errors'
                                  ? 'bg-rose-600/80 text-white'
                                  : errorCount > 0
                                    ? 'text-rose-300 hover:text-rose-200 bg-rose-950/30'
                                    : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Error Logger</span>
                              <span className="font-mono text-[11px] tabular-nums">
                                ({errorCount})
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setConsoleTab('python');
                                setConsoleExpanded(true);
                              }}
                              className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                                consoleTab === 'python'
                                  ? 'bg-emerald-600 text-white'
                                  : pythonTraceback
                                    ? 'text-rose-300 hover:text-rose-200 bg-rose-950/30'
                                    : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Python Runner</span>
                              <span className="font-mono text-[11px] tabular-nums opacity-80">
                                ({pythonConsoleLines.length})
                              </span>
                            </button>

                            {consoleTab === 'console' && consoleExpanded && (
                              <div className="hidden sm:flex items-center gap-1 ml-1 pl-2 border-l border-indigo-500/20">
                                {(['all', 'error', 'warn', 'log'] as const).map((lvl) => (
                                  <button
                                    key={lvl}
                                    type="button"
                                    onClick={() => setConsoleLevelFilter(lvl)}
                                    className={`px-2 py-0.5 text-[11px] rounded transition-colors cursor-pointer ${
                                      consoleLevelFilter === lvl
                                        ? 'bg-[#17234f] text-blue-300'
                                        : 'text-slate-500 hover:text-slate-300'
                                    }`}
                                  >
                                    {lvl === 'all'
                                      ? 'All'
                                      : lvl === 'error'
                                        ? `Err ${errorCount}`
                                        : lvl === 'warn'
                                          ? `Warn ${warnCount}`
                                          : 'Log'}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {consoleTab === 'python' ? (
                              <>
                                <span
                                  className={`hidden md:inline font-mono text-[11px] tabular-nums whitespace-nowrap ${
                                    pyodideStatus === 'ready'
                                      ? 'text-emerald-300'
                                      : pyodideStatus === 'error'
                                        ? 'text-rose-300'
                                        : 'text-slate-400'
                                  }`}
                                >
                                  {pyodideStatusText}
                                  {pythonLastDurationMs !== null ? ` · ${pythonLastDurationMs} ms` : ''}
                                </span>
                                <button
                                  type="button"
                                  disabled={pythonRunning}
                                  onClick={() => void handleRunPython()}
                                  className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-55 rounded cursor-pointer whitespace-nowrap"
                                >
                                  {pythonRunning ? 'Running...' : `Run ${selectedPythonRunFile}`}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPythonConsoleLines([]);
                                    setPythonVariables([]);
                                    setPythonTraceback(null);
                                    setPythonErrorLine(null);
                                  }}
                                  disabled={pythonConsoleLines.length === 0 && !pythonTraceback && pythonVariables.length === 0}
                                  className="px-2 py-1 text-[11px] text-slate-400 hover:text-white disabled:opacity-40 bg-[#060918] border border-indigo-500/20 rounded cursor-pointer"
                                >
                                  Clear
                                </button>
                              </>
                            ) : (
                              <>
                                <label className="hidden md:flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={preserveConsoleLogs}
                                    onChange={(e) => setPreserveConsoleLogs(e.target.checked)}
                                    className="rounded border-indigo-500/40"
                                  />
                                  <span>Preserve</span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => setConsoleEntries([])}
                                  disabled={consoleEntries.length === 0}
                                  className="px-2 py-1 text-[11px] text-slate-400 hover:text-white disabled:opacity-40 bg-[#060918] border border-indigo-500/20 rounded cursor-pointer"
                                >
                                  Clear
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setConsoleExpanded((v) => !v)}
                              aria-label={consoleExpanded ? 'Collapse console' : 'Expand console'}
                              className="p-1 text-slate-400 hover:text-white bg-[#060918] border border-indigo-500/20 rounded cursor-pointer"
                            >
                              {consoleExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronUp className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {consoleExpanded && consoleTab === 'python' && (
                          <div className="bg-[#050814] font-mono text-xs grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-indigo-500/15">
                            {/* Left 2 cols: stdout / stderr / traceback */}
                            <div className="lg:col-span-2 h-44 overflow-y-auto divide-y divide-indigo-500/10">
                              {pythonConsoleLines.length === 0 && !pythonTraceback ? (
                                <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs px-4 text-center gap-2">
                                  <span>
                                    In-Browser Python Runner (Pyodide) — executes Python modules &amp; FastAPI/Flask definitions with zero server setup.
                                  </span>
                                  <div className="flex flex-wrap items-center justify-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => void handleRunPython()}
                                      className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-semibold rounded-md cursor-pointer"
                                    >
                                      Run {selectedPythonRunFile}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleLoadPythonFullStackStarter('fastapi')}
                                      className="px-3 py-1 bg-[#0b1128] hover:bg-[#131d42] border border-indigo-500/25 text-indigo-200 font-sans rounded-md cursor-pointer"
                                    >
                                      Load FastAPI + UI Starter
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  {pythonConsoleLines.map((line) => (
                                    <div
                                      key={line.id}
                                      className={`px-3.5 py-1.5 flex items-start gap-2.5 ${
                                        line.stream === 'stderr'
                                          ? 'bg-rose-950/20 text-rose-200'
                                          : line.stream === 'system'
                                            ? 'text-blue-300 bg-[#070d20]'
                                            : 'text-slate-200'
                                      }`}
                                    >
                                      <span className="text-[10px] uppercase font-semibold shrink-0 mt-0.5 text-slate-500">
                                        {line.stream}
                                      </span>
                                      <pre className="whitespace-pre-wrap break-words text-[12px] leading-relaxed flex-1">
                                        {line.text}
                                      </pre>
                                    </div>
                                  ))}
                                  {pythonTraceback && (
                                    <div className="px-3.5 py-2 bg-rose-950/25 text-rose-200 space-y-1">
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-sans">
                                        <span className="font-semibold text-rose-300">
                                          Python Traceback · {pythonLastFile}
                                          {pythonErrorLine !== null ? ` (Line ${pythonErrorLine})` : ''}
                                        </span>
                                      </div>
                                      <pre className="whitespace-pre-wrap break-words text-[11px] leading-snug text-rose-100">
                                        {pythonTraceback}
                                      </pre>
                                    </div>
                                  )}
                                </>
                              )}
                            </div>

                            {/* Right col: Variables & Results Inspector */}
                            <div className="h-44 overflow-y-auto bg-[#060918]">
                              <div className="px-3 py-1.5 border-b border-indigo-500/15 text-[11px] font-sans font-semibold text-slate-300 flex items-center justify-between">
                                <span>Variables &amp; Results</span>
                                <span className="font-mono text-slate-400 tabular-nums">
                                  {pythonVariables.length}
                                </span>
                              </div>
                              {pythonVariables.length === 0 ? (
                                <div className="p-3 text-[11px] text-slate-500 font-sans">
                                  Top-level variables, routes, and objects appear here after each run.
                                </div>
                              ) : (
                                <div className="divide-y divide-indigo-500/10">
                                  {pythonVariables.map((v) => (
                                    <div key={v.name} className="px-3 py-1.5 text-[11px] space-y-0.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-amber-300 font-semibold truncate">{v.name}</span>
                                        <span className="text-slate-500 shrink-0">{v.typeName}</span>
                                      </div>
                                      <div className="text-slate-300 break-words">{v.preview}</div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {consoleExpanded && consoleTab !== 'python' && (
                          <div className="h-36 overflow-y-auto bg-[#050814] font-mono text-xs divide-y divide-indigo-500/10">
                            {visibleEntries.length === 0 ? (
                              <div className="h-full flex items-center justify-center text-slate-500 text-xs px-4 text-center">
                                {consoleTab === 'errors'
                                  ? 'No JavaScript runtime errors captured from Live Preview.'
                                  : 'Live Preview console idle. Runtime errors, warnings, and console.log output appear here automatically.'}
                              </div>
                            ) : (
                              visibleEntries.map((entry) => {
                                const timeLabel = new Date(entry.timestamp).toLocaleTimeString([], {
                                  hour12: false,
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit',
                                });
                                const rowStyle =
                                  entry.level === 'error'
                                    ? 'bg-rose-950/20 text-rose-200'
                                    : entry.level === 'warn'
                                      ? 'bg-amber-950/15 text-amber-200'
                                      : 'text-slate-300';
                                const tagStyle =
                                  entry.level === 'error'
                                    ? 'text-rose-400'
                                    : entry.level === 'warn'
                                      ? 'text-amber-400'
                                      : entry.level === 'info'
                                        ? 'text-blue-400'
                                        : 'text-slate-500';
                                return (
                                  <div
                                    key={entry.id}
                                    className={`px-3.5 py-2 flex items-start justify-between gap-3 ${rowStyle}`}
                                  >
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="flex items-start gap-2">
                                        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                                          {timeLabel}
                                        </span>
                                        <span className={`text-[11px] font-semibold uppercase shrink-0 ${tagStyle}`}>
                                          {entry.level}
                                        </span>
                                        <span className="break-words text-[12px]">
                                          {entry.message}
                                          {entry.line !== null ? (
                                            <span className="text-slate-500 ml-1.5">
                                              (line {entry.line}
                                              {entry.column !== null ? `:${entry.column}` : ''})
                                            </span>
                                          ) : null}
                                        </span>
                                      </div>
                                      {entry.stack && (
                                        <pre className="text-[11px] text-slate-400 whitespace-pre-wrap break-words pl-16 leading-snug">
                                          {entry.stack.split('\n').slice(0, 3).join('\n')}
                                        </pre>
                                      )}
                                    </div>

                                    {entry.level === 'error' && (
                                      <button
                                        type="button"
                                        disabled={isRefining || isGenerating}
                                        onClick={() => handleFixRuntimeErrorWithAi(entry)}
                                        className="flex items-center gap-1 px-2 py-1 text-[11px] font-sans font-medium text-blue-300 hover:text-white bg-[#131d42] hover:bg-indigo-600 disabled:opacity-50 border border-indigo-500/30 rounded shrink-0 cursor-pointer whitespace-nowrap"
                                      >
                                        <Sparkles className="w-3 h-3" />
                                        <span>Fix with AI</span>
                                      </button>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </section>
                    );
                  })()}
                </div>

                {/* Right Real-Time Bundled Iframe Preview */}
                <section className="h-full min-h-[480px] xl:min-h-[460px] min-w-0">{renderPreviewPane()}</section>
              </div>
            </>
          )}

          {activeNav === 'Dashboard' && (
            <div className="max-w-6xl w-full mx-auto space-y-6">
              {currentUserProfile?.blocked && (
                <div className="p-4 rounded-xl bg-rose-950/45 border border-rose-500/40 text-xs text-rose-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-rose-100">Account Suspended</div>
                    <div className="mt-0.5 text-rose-300">
                      Your account ({currentUserProfile.email || currentUserProfile.uid}) is currently blocked from AI generation and Cloud Firestore saves.
                    </div>
                  </div>
                </div>
              )}

              {renderPromptBar(false)}

              {/* Workspace Metrics Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Active Target</div>
                  <div className="text-lg font-display font-semibold text-white mt-1">
                    {platform}
                  </div>
                </div>
                <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Project Files</div>
                  <div className="text-lg font-mono font-semibold tabular-nums text-white mt-1">
                    {totalBundleStats.fileCount} files
                  </div>
                </div>
                <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Credits &amp; Usage</div>
                  <div
                    className={`text-lg font-mono font-semibold tabular-nums mt-1 ${
                      usageDisplay.unlimited
                        ? 'text-amber-300'
                        : usageDisplay.exhausted
                          ? 'text-rose-300'
                          : 'text-white'
                    }`}
                  >
                    {usageDisplay.badgeLabel}
                  </div>
                  {!usageDisplay.unlimited ? (
                    <div className="mt-2 space-y-1">
                      <div className="w-full h-1.5 rounded-full bg-[#060918] overflow-hidden border border-indigo-500/20">
                        <div
                          className={`h-full transition-all ${
                            usageDisplay.exhausted
                              ? 'bg-rose-500'
                              : usageDisplay.pctUsed >= 80
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                          }`}
                          style={{ width: `${usageDisplay.pctUsed}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-slate-400 truncate" title={usageDisplay.subLabel}>
                        {usageDisplay.subLabel}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[11px] text-amber-300/80 mt-1">
                      Super Admin · Unlimited
                    </div>
                  )}
                </div>
                <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Cloud Projects</div>
                  <div className="text-lg font-mono font-semibold tabular-nums text-white mt-1">
                    {firebaseUser ? `${cloudProjects.length} saved` : 'Signed out'}
                  </div>
                </div>
              </div>

              {/* Cloud Firestore My Projects Panel */}
              {renderMyProjectsPanel()}

              {/* Quick App Templates & No-Prompt Builder Section */}
              <section className="space-y-6 bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center justify-between flex-wrap gap-4 border-b border-indigo-500/15 pb-4">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-blue-400" />
                      Zero-Prompt App Builder & Instant Templates
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Build and preview complete production-ready apps instantly with 1 click—no prompt or API key required!
                    </p>
                  </div>
                </div>

                {/* 1-Click Ready-to-Use App Templates */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold text-slate-200">
                      1-Click Ready-to-Use App Templates (Offline-Capable)
                    </h3>
                    <span className="text-[11px] text-blue-300 font-mono">Instant Generation</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
                    {INSTANT_APP_TEMPLATES.map((tmpl) => (
                      <div
                        key={tmpl.id}
                        className="bg-[#0f172a] border border-indigo-500/20 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-blue-500/40 transition-colors"
                      >
                        <div className="space-y-1.5">
                          <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            {tmpl.category}
                          </span>
                          <h4 className="font-display font-semibold text-white text-xs">
                            {tmpl.title}
                          </h4>
                          <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">
                            {tmpl.summary}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleBuildInstantTemplate(tmpl.id, tmpl.title)}
                          className="w-full py-2 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                          <span>Launch 1-Click App</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Visual No-Prompt App Builder Panel */}
                <div className="bg-[#0f172a] border border-indigo-500/25 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                        <Wand2 className="w-4 h-4 text-purple-400" />
                        Visual No-Prompt App Builder (Click-to-Configure)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Customize your app name, theme color, layout style, and modules, then click build instantly.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">App Name</label>
                      <input
                        type="text"
                        value={noPromptAppName}
                        onChange={(e) => setNoPromptAppName(e.target.value)}
                        placeholder="e.g. Acme Dashboard"
                        className="w-full bg-[#060918] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Primary Theme Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={noPromptThemeColor}
                          onChange={(e) => setNoPromptThemeColor(e.target.value)}
                          className="w-9 h-9 rounded-lg bg-transparent cursor-pointer border border-slate-800"
                        />
                        <select
                          value={noPromptThemeColor}
                          onChange={(e) => setNoPromptThemeColor(e.target.value)}
                          className="flex-1 bg-[#060918] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                        >
                          <option value="#3b82f6">Ocean Blue (#3b82f6)</option>
                          <option value="#10b981">Emerald Green (#10b981)</option>
                          <option value="#8b5cf6">Royal Violet (#8b5cf6)</option>
                          <option value="#f59e0b">Amber Gold (#f59e0b)</option>
                          <option value="#f43f5e">Rose Red (#f43f5e)</option>
                          <option value="#0f172a">Dark Slate (#0f172a)</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">Layout Style</label>
                      <select
                        value={noPromptLayoutStyle}
                        onChange={(e) => setNoPromptLayoutStyle(e.target.value as any)}
                        className="w-full bg-[#060918] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                      >
                        <option value="bottom-nav">Bottom Nav / Tabs</option>
                        <option value="sidebar">Sidebar Navigation</option>
                        <option value="cards">Card Dashboard</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="block text-xs font-medium text-slate-300">Included Modules & Capabilities</label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noPromptModules.login}
                          onChange={(e) => setNoPromptModules({ ...noPromptModules, login: e.target.checked })}
                          className="rounded accent-blue-600"
                        />
                        Login Screen
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noPromptModules.stats}
                          onChange={(e) => setNoPromptModules({ ...noPromptModules, stats: e.target.checked })}
                          className="rounded accent-blue-600"
                        />
                        Dashboard Stats
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noPromptModules.crud}
                          onChange={(e) => setNoPromptModules({ ...noPromptModules, crud: e.target.checked })}
                          className="rounded accent-blue-600"
                        />
                        Data Entry Form
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noPromptModules.table}
                          onChange={(e) => setNoPromptModules({ ...noPromptModules, table: e.target.checked })}
                          className="rounded accent-blue-600"
                        />
                        Searchable Table
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noPromptModules.storage}
                          onChange={(e) => setNoPromptModules({ ...noPromptModules, storage: e.target.checked })}
                          className="rounded accent-blue-600"
                        />
                        LocalStorage Persistence
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noPromptModules.export}
                          onChange={(e) => setNoPromptModules({ ...noPromptModules, export: e.target.checked })}
                          className="rounded accent-blue-600"
                        />
                        CSV/JSON Export
                      </label>
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={noPromptModules.pwa}
                          onChange={(e) => setNoPromptModules({ ...noPromptModules, pwa: e.target.checked })}
                          className="rounded accent-blue-600"
                        />
                        Offline PWA Support
                      </label>
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleBuildCustomNoPromptApp()}
                      className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-2"
                    >
                      <Rocket className="w-4 h-4" />
                      <span>Build App Instantly</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Starter Prompt Presets */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-white">
                    Starter App Prompts
                  </h2>
                  <span className="text-xs text-slate-400">
                    {isAdminUser
                      ? 'Load a prompt and generate with your saved Gemini or OpenAI key'
                      : 'Load a prompt and generate instantly with NEXORA AI'}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {BLUEPRINT_PRESETS.map((preset) => (
                    <div
                      key={preset.id}
                      className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-blue-300 font-medium">{preset.platform}</span>
                          {preset.generatorPreset === 'offline-pwa' && (
                            <span className="font-mono text-[11px] text-teal-300">
                              Offline-Ready PWA
                            </span>
                          )}
                          {preset.generatorPreset === 'app-builder' && (
                            <span className="font-mono text-[11px] text-cyan-300">
                              Multi-Screen App Builder
                            </span>
                          )}
                          {preset.generatorPreset === 'capacitor-android' && (
                            <span className="font-mono text-[11px] text-emerald-300">
                              Capacitor Generator
                            </span>
                          )}
                          {preset.generatorPreset === 'spatial-3d-8d' && (
                            <span className="font-mono text-[11px] text-cyan-300">
                              3D–8D Spatial · 4K Video
                            </span>
                          )}
                        </div>
                        <h3 className="font-display font-semibold text-slate-100 text-sm">
                          {preset.title}
                        </h3>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          {preset.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextPreset: GeneratorPreset =
                            preset.generatorPreset === 'app-builder'
                              ? 'app-builder'
                              : preset.generatorPreset === 'offline-pwa'
                                ? 'offline-pwa'
                                : preset.generatorPreset === 'capacitor-android'
                                  ? 'capacitor-android'
                                  : preset.generatorPreset === 'spatial-3d-8d'
                                    ? 'spatial-3d-8d'
                                    : 'standard';
                          const nextPkgId =
                            preset.packageId ||
                            buildAndroidPackageIdFromAppName(preset.title);
                          setPlatform(preset.platform);
                          setGeneratorPreset(nextPreset);
                          if (
                            nextPreset === 'capacitor-android' ||
                            nextPreset === 'app-builder'
                          ) {
                            setCapacitorPackageId(nextPkgId);
                          }
                          setPrompt(preset.prompt);
                          setPreviewViewport(
                            preset.platform === 'Android APK' ? 'mobile' : 'desktop'
                          );
                          setActiveNav('Code Editor');
                          if (nextPreset === 'spatial-3d-8d') {
                            handleBuildInstantSpatialScene({
                              promptHint: preset.prompt,
                              customTitle: preset.title,
                            });
                          } else if (nextPreset === 'offline-pwa' && !activeApiKey) {
                            handleBuildInstantOfflineApp({
                              promptHint: preset.prompt,
                              customTitle: preset.title,
                            });
                          } else if (nextPreset === 'app-builder' && !activeApiKey) {
                            handleBuildInstantAppBuilder({
                              promptHint: preset.prompt,
                              customTitle: preset.title,
                              packageId: nextPkgId,
                            });
                          } else if (activeApiKey) {
                            handleGenerateApp(
                              preset.prompt,
                              preset.platform,
                              undefined,
                              undefined,
                              nextPreset,
                              nextPreset === 'capacitor-android' || nextPreset === 'app-builder'
                                ? nextPkgId
                                : undefined
                            );
                          } else {
                            setStatusNotice(
                              isAdminUser
                                ? 'Prompt loaded. Add an API key in Settings to generate with AI.'
                                : 'Prompt loaded. Platform AI generation is managed by your administrator.'
                            );
                          }
                        }}
                        className="w-full py-2 px-3 text-xs font-semibold text-white bg-[#131d42] hover:bg-blue-600 border border-indigo-500/25 rounded-lg transition-colors cursor-pointer"
                      >
                        {preset.generatorPreset === 'spatial-3d-8d'
                          ? 'Build 3D–8D Scene in Editor'
                          : preset.generatorPreset === 'offline-pwa' && !activeApiKey
                            ? 'Open Offline App Starter'
                            : preset.generatorPreset === 'app-builder' && !activeApiKey
                              ? 'Open Multi-Screen App Builder'
                              : activeApiKey
                                ? 'Generate in Editor'
                                : 'Load Prompt'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Local Browser Snapshots */}
              <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Local Browser Snapshots
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Offline backup snapshots stored in browser localStorage.
                    </p>
                  </div>
                  <form onSubmit={handleSaveSnapshot} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={snapshotName}
                      onChange={(e) => setSnapshotName(e.target.value)}
                      placeholder="Snapshot name..."
                      className="bg-[#060918] border border-indigo-500/25 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      className="flex items-center gap-1.5 px-3.5 py-1.5 bg-[#131d42] hover:bg-blue-600 border border-indigo-500/25 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Local</span>
                    </button>
                  </form>
                </div>

                {snapshots.length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-indigo-500/20 rounded-lg">
                    No local snapshots saved yet.
                  </div>
                ) : (
                  <div className="divide-y divide-indigo-500/15">
                    {snapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-medium text-slate-100">{snap.name}</div>
                          <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                            {snap.platform} · {snap.updatedAt}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleLoadSnapshot(snap)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-blue-600 rounded-lg transition-colors cursor-pointer"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteSnapshotConfirmTarget(snap)}
                            aria-label={`Delete ${snap.name}`}
                            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:text-rose-200 bg-rose-950/25 hover:bg-rose-950/50 border border-rose-500/25 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeNav === 'AI Assistant' && (
            <div className="flex-1 min-h-[540px] grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="flex flex-col bg-[#0b1128] border border-indigo-500/20 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-indigo-500/20 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-sm font-semibold text-white">
                        AI Multi-Model Refine Assistant
                      </h2>
                      <p className="text-xs text-slate-400">
                        {activeApiKey
                          ? `Primary: ${AI_PROVIDER_LABELS[keys.aiProvider]} (${activeModelLabel})`
                          : `Enable or configure ${AI_PROVIDER_SHORT_LABELS[keys.aiProvider]} in Settings`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="flex items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-lg">
                        {ALL_AI_PROVIDERS.map((prov) => (
                          <button
                            key={prov}
                            type="button"
                            onClick={() => handleProviderChange(prov)}
                            className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                              keys.aiProvider === prov
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {AI_PROVIDER_SHORT_LABELS[prov]}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleAutoFallback}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1 ${
                          keys.autoFallback
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <ShieldCheck className="w-3 h-3" />
                        <span>Auto-Fallback: {keys.autoFallback ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#060918] border border-indigo-500/15 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5 text-slate-300">
                      <span className="text-slate-400">Cloud Chain:</span>
                      {fallbackChain.length === 0 ? (
                        <button
                          type="button"
                          onClick={openSettings}
                          className="text-amber-300 hover:underline cursor-pointer"
                        >
                          All providers disabled — enable Cloud AI in Settings
                        </button>
                      ) : (
                        fallbackChain.map((prov, idx) => (
                          <React.Fragment key={prov}>
                            {idx > 0 && <ArrowRight className="w-3 h-3 text-slate-500" />}
                            <span
                              className={`font-mono px-1.5 py-0.5 rounded ${
                                idx === 0
                                  ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-500/30'
                                  : 'bg-[#0b1128] text-slate-300 border border-indigo-500/15'
                              }`}
                            >
                              {AI_PROVIDER_SHORT_LABELS[prov]}
                            </span>
                          </React.Fragment>
                        ))
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={openSettings}
                      className="text-blue-400 hover:underline cursor-pointer shrink-0"
                    >
                      Configure Cloud AI &amp; Models
                    </button>
                  </div>

                  {lastRoutingNotice && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                      {lastRoutingNotice}
                    </div>
                  )}
                </div>

                <div className="flex-1 p-4 space-y-3 overflow-y-auto">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`p-3.5 rounded-xl text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-blue-600/20 border border-blue-500/30 text-slate-100 ml-4 sm:ml-8'
                          : 'bg-[#060918] border border-indigo-500/20 text-slate-200 mr-4 sm:mr-8'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span className="font-medium text-slate-300">
                          {msg.role === 'user' ? 'You' : 'NEXORA AI'}
                        </span>
                        <span className="font-mono tabular-nums">{msg.timestamp}</span>
                      </div>
                      <p className="break-words">{msg.text}</p>
                    </div>
                  ))}
                </div>

                <div className="p-3 border-t border-indigo-500/20 space-y-2.5 bg-[#080d22]">
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Add interactive search and filter controls',
                      'Add a dark/light contrast toggle button',
                      'Add localStorage persistence and export JSON',
                      'Improve mobile responsiveness and spacing',
                    ].map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        disabled={isRefining || isGenerating}
                        onClick={() => handleAssistantSend(suggestion)}
                        className="px-2.5 py-1 text-xs text-slate-300 hover:text-white bg-[#0d142d] border border-indigo-500/20 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                  {(isGenerating || isRefining) && aiProgress && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-md bg-indigo-500/10 border border-indigo-500/25 text-[11px] text-indigo-200">
                      <span className="flex items-center gap-1.5 truncate">
                        <Loader2 className="w-3 h-3 animate-spin text-blue-400 shrink-0" />
                        <span className="truncate">
                          {aiProgress.stage === 'streaming'
                            ? `Streaming ${AI_PROVIDER_SHORT_LABELS[aiProgress.provider]} (${aiProgress.model})`
                            : aiProgress.stage === 'validating'
                              ? `Validating ${AI_PROVIDER_SHORT_LABELS[aiProgress.provider]} response...`
                              : `Connecting ${AI_PROVIDER_SHORT_LABELS[aiProgress.provider]}...`}
                        </span>
                      </span>
                      <span className="font-mono text-slate-300 shrink-0 tabular-nums">
                        {aiProgress.charsReceived > 0
                          ? `${(aiProgress.charsReceived / 1024).toFixed(1)} KB · `
                          : ''}
                        {(aiProgress.elapsedMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAssistantSend();
                    }}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Instruct AI to modify your existing project files..."
                      className="flex-1 min-w-0 bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={isRefining || isGenerating}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer w-full sm:w-auto"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{isRefining ? 'Refining...' : 'Refine App'}</span>
                    </button>
                  </form>
                </div>
              </section>

              <section className="h-full min-h-[480px] xl:min-h-[460px] min-w-0">{renderPreviewPane()}</section>
            </div>
          )}

          {activeNav === 'Integrations' && (
            <div className="max-w-5xl w-full mx-auto space-y-5">
              {/* Backend Service Selector & Quick Injection Header */}
              <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Integrations &amp; Backend Services
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Choose Firebase, Supabase, or both as your generated app&apos;s backend. Selected SDK initialization and environment config are injected into <span className="font-mono text-slate-300">script.js</span> for instant Auth &amp; Database CRUD.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={keys.backendDatabase === 'none'}
                      onClick={() => handleInjectBackendIntoGeneratedApp(keys.backendDatabase)}
                      className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>
                        {keys.backendDatabase === 'none'
                          ? 'Select Backend First'
                          : `Inject ${BACKEND_DATABASE_LABELS[keys.backendDatabase]} SDK into script.js`}
                      </span>
                    </button>
                    {isAdminUser ? (
                      <button
                        type="button"
                        onClick={openSettings}
                        className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        Configure Keys
                      </button>
                    ) : (
                      <span
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                          firebaseConfigured || supabaseConfigured
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-[#060918] border-indigo-500/20 text-slate-400'
                        }`}
                      >
                        {firebaseConfigured || supabaseConfigured
                          ? 'Managed by Platform'
                          : 'Not Configured'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-indigo-500/15">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-slate-400 font-medium">
                      App Generation Backend:
                    </span>
                    <div
                      className="flex items-center p-1 bg-[#060918] border border-indigo-500/20 rounded-lg"
                      role="group"
                      aria-label="App generation backend"
                    >
                      {(['none', 'firebase', 'supabase', 'both'] as BackendDatabaseTarget[]).map(
                        (opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleBackendDatabaseChange(opt)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                              keys.backendDatabase === opt
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {BACKEND_DATABASE_LABELS[opt]}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="flex items-center p-1 bg-[#060918] border border-indigo-500/20 rounded-lg self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setIntegrationsTab('firebase')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        integrationsTab === 'firebase'
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      <span>Firebase</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIntegrationsTab('supabase')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        integrationsTab === 'supabase'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>Supabase</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIntegrationsTab('both')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        integrationsTab === 'both'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Both Services
                    </button>
                  </div>
                </div>
              </section>

              {/* Firebase Workspace & Firestore Cloud Projects */}
              {(integrationsTab === 'firebase' || integrationsTab === 'both') && (
                <div className="space-y-5">
                  <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-base font-semibold text-white">
                          Firebase Cloud Project &amp; Authentication
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          {firebaseConnecting
                            ? 'Connecting to Firebase Web SDK v10...'
                            : firebaseBundle
                              ? isAdminUser
                                ? `Connected to project ${keys.firebaseConfig.projectId}`
                                : 'Configured · Connected'
                              : isAdminUser
                                ? 'Enter your Firebase Web Config in Settings to connect your live project.'
                                : 'Not Configured · Managed by Platform'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {isAdminUser ? (
                          <button
                            type="button"
                            onClick={openSettings}
                            className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            Edit Firebase Config
                          </button>
                        ) : (
                          <span
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                              firebaseConfigured
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-[#060918] border-indigo-500/20 text-slate-400'
                            }`}
                          >
                            {firebaseConfigured ? 'Configured' : 'Not Configured'}
                          </span>
                        )}
                        {firebaseUser && (
                          <button
                            type="button"
                            onClick={handleFirebaseSignOut}
                            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#060918] hover:bg-rose-950/50 border border-indigo-500/25 rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {firebaseConnError && (
                      <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
                        {firebaseConnError}
                      </div>
                    )}

                    {!firebaseConfigured ? (
                      <div className="p-4 rounded-lg bg-[#060918] border border-indigo-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span className="text-xs text-slate-300">
                          {isAdminUser
                            ? 'Configure your Firebase Web SDK keys (apiKey, authDomain, projectId, appId) to enable Email/Password & Google Sign-In and Cloud Firestore storage.'
                            : 'Firebase Cloud is not configured yet. Contact your platform administrator to enable Cloud Firestore project storage.'}
                        </span>
                        {isAdminUser ? (
                          <button
                            type="button"
                            onClick={openSettings}
                            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap cursor-pointer shrink-0"
                          >
                            Open Settings
                          </button>
                        ) : (
                          <span className="px-3 py-1.5 text-xs font-medium text-slate-400 bg-[#0b1128] border border-indigo-500/20 rounded-lg whitespace-nowrap shrink-0">
                            Not Configured
                          </span>
                        )}
                      </div>
                    ) : firebaseUser ? (
                      <div className="p-4 rounded-lg bg-[#060918] border border-indigo-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-white">
                            {firebaseUser.displayName || firebaseUser.email || 'Authenticated User'}
                          </div>
                          <div className="text-xs text-slate-400 font-mono">
                            {firebaseUser.email ? `${firebaseUser.email} · ` : ''}UID: {firebaseUser.uid}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={openSaveToCloudFlow}
                          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <CloudUpload className="w-3.5 h-3.5" />
                          <span>Save Project to Cloud</span>
                        </button>
                      </div>
                    ) : (
                      <div className="p-4 rounded-lg bg-[#060918] border border-indigo-500/20">
                        {renderFirebaseAuthForm()}
                      </div>
                    )}
                  </section>

                  {renderMyProjectsPanel()}

                  <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-4">
                    <div>
                      <h2 className="font-display text-base font-semibold text-white">
                        Target App Firebase SDK &amp; Rules
                      </h2>
                      <p className="text-xs text-slate-400 mt-1">
                        Inject Firebase v10 modular SDK Auth + Firestore CRUD boilerplate into <span className="font-mono text-slate-300">script.js</span> or download Firestore security rules.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleInjectBackendIntoGeneratedApp('firebase')}
                        className="flex items-center gap-2 px-4 py-2 bg-[#131d42] hover:bg-blue-600 border border-indigo-500/25 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <Database className="w-3.5 h-3.5" />
                        <span>Inject Firebase SDK into script.js</span>
                      </button>
                      {isAdminUser && (
                        <button
                          type="button"
                          onClick={() =>
                            downloadTextFile(
                              'firestore.rules',
                              generateNexoraFirestoreRules(keys.adminEmails)
                            )
                          }
                          className="px-4 py-2 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 text-slate-200 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                        >
                          Download firestore.rules
                        </button>
                      )}
                    </div>
                  </section>
                </div>
              )}

              {/* Supabase Workspace: Connection, Auth, Postgres Table CRUD & SQL Schema */}
              {(integrationsTab === 'supabase' || integrationsTab === 'both') && (
                <div className="space-y-5">
                  <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-base font-semibold text-white">
                          Supabase Project &amp; Authentication
                        </h2>
                        <p className="text-xs text-slate-400 mt-1">
                          {supabaseConnecting
                            ? 'Connecting to @supabase/supabase-js v2...'
                            : supabaseHealth.valid
                              ? isAdminUser
                                ? `Verified (${supabaseHealth.latencyMs ?? 0}ms) · ${keys.supabaseConfig.url}`
                                : 'Configured · Connected'
                              : supabaseConfigured
                                ? isAdminUser
                                  ? supabaseHealth.message
                                  : 'Configured · Managed by Platform'
                                : isAdminUser
                                  ? 'Enter your Supabase Project URL and Anon Key in Settings to connect.'
                                  : 'Not Configured · Managed by Platform'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => runLiveHealthChecks(true)}
                          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${healthCheckingAll ? 'animate-spin' : ''}`} />
                          <span>Test Connection</span>
                        </button>
                        {isAdminUser ? (
                          <button
                            type="button"
                            onClick={openSettings}
                            className="px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            Edit Supabase Config
                          </button>
                        ) : (
                          <span
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                              supabaseConfigured
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-[#060918] border-indigo-500/20 text-slate-400'
                            }`}
                          >
                            {supabaseConfigured ? 'Configured' : 'Not Configured'}
                          </span>
                        )}
                        {supabaseUser && (
                          <button
                            type="button"
                            onClick={handleSupabaseSignOut}
                            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#060918] hover:bg-rose-950/50 border border-indigo-500/25 rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {supabaseConnError && (
                      <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
                        {supabaseConnError}
                      </div>
                    )}

                    {!supabaseConfigured ? (
                      <div className="p-4 rounded-lg bg-[#060918] border border-indigo-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span className="text-xs text-slate-300">
                          {isAdminUser
                            ? 'Add your Supabase Project URL and Anon Key in Settings to enable Supabase Auth, live Postgres table CRUD testing, and automatic SDK injection.'
                            : 'Supabase Cloud is not configured yet. Contact your platform administrator to enable Supabase Auth and Postgres CRUD.'}
                        </span>
                        {isAdminUser ? (
                          <button
                            type="button"
                            onClick={openSettings}
                            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap cursor-pointer shrink-0"
                          >
                            Configure Supabase
                          </button>
                        ) : (
                          <span className="px-3 py-1.5 text-xs font-medium text-slate-400 bg-[#0b1128] border border-indigo-500/20 rounded-lg whitespace-nowrap shrink-0">
                            Not Configured
                          </span>
                        )}
                      </div>
                    ) : supabaseUser ? (
                      <div className="p-4 rounded-lg bg-[#060918] border border-emerald-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-sm font-semibold text-white">
                            {supabaseUser.email || 'Authenticated Supabase User'}
                          </div>
                          <div className="text-xs text-slate-400 font-mono">
                            User ID: {supabaseUser.id}
                          </div>
                        </div>
                        <span className="text-xs font-mono text-emerald-400">Session Active</span>
                      </div>
                    ) : (
                      <div className="p-4 rounded-lg bg-[#060918] border border-indigo-500/20 space-y-4">
                        <div className="flex items-center p-1 bg-[#0b1128] border border-indigo-500/20 rounded-lg w-fit">
                          <button
                            type="button"
                            onClick={() => {
                              setSupabaseAuthMode('signin');
                              setSupabaseAuthError(null);
                            }}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              supabaseAuthMode === 'signin'
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Sign In
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSupabaseAuthMode('signup');
                              setSupabaseAuthError(null);
                            }}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              supabaseAuthMode === 'signup'
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Create Account
                          </button>
                        </div>

                        <form onSubmit={handleSupabaseAuthSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="email"
                            required
                            value={supabaseAuthEmail}
                            onChange={(e) => setSupabaseAuthEmail(e.target.value)}
                            placeholder="Email address"
                            aria-label="Supabase email address"
                            className="bg-[#080d22] border border-indigo-500/25 focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                          />
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={supabaseAuthPassword}
                            onChange={(e) => setSupabaseAuthPassword(e.target.value)}
                            placeholder="Password (min 6 chars)"
                            aria-label="Supabase password"
                            className="bg-[#080d22] border border-indigo-500/25 focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                          />
                          <button
                            type="submit"
                            disabled={supabaseAuthBusy || !supabaseClient}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                          >
                            {supabaseAuthMode === 'signup' ? (
                              <UserPlus className="w-3.5 h-3.5" />
                            ) : (
                              <LogIn className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {supabaseAuthBusy
                                ? 'Authenticating...'
                                : supabaseAuthMode === 'signup'
                                  ? 'Sign Up with Supabase'
                                  : 'Sign In with Supabase'}
                            </span>
                          </button>
                        </form>

                        {supabaseAuthError && (
                          <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
                            {supabaseAuthError}
                          </div>
                        )}
                      </div>
                    )}
                  </section>

                  {/* Live Supabase Table CRUD Explorer */}
                  <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="font-display text-base font-semibold text-white">
                          Supabase Postgres Table CRUD Tester
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Query, insert, and delete rows directly against a table in your connected Supabase project.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={supabaseTableName}
                          onChange={(e) => setSupabaseTableName(e.target.value)}
                          placeholder="items"
                          aria-label="Supabase table name"
                          className="w-36 bg-[#060918] border border-indigo-500/25 focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs font-mono text-slate-100"
                        />
                        <button
                          type="button"
                          disabled={supabaseCrudBusy || !supabaseClient}
                          onClick={handleLoadSupabaseRows}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] disabled:opacity-50 border border-indigo-500/25 rounded-lg cursor-pointer whitespace-nowrap"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${supabaseCrudBusy ? 'animate-spin' : ''}`} />
                          <span>Load Rows</span>
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleInsertSupabaseRow} className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={supabaseRowTitle}
                        onChange={(e) => setSupabaseRowTitle(e.target.value)}
                        placeholder={`Insert new record title into "${supabaseTableName || 'items'}"...`}
                        aria-label="New row title"
                        className="flex-1 bg-[#060918] border border-indigo-500/25 focus:border-emerald-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                      />
                      <button
                        type="submit"
                        disabled={supabaseCrudBusy || !supabaseClient || !supabaseRowTitle.trim()}
                        className="flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Insert Row</span>
                      </button>
                    </form>

                    {supabaseCrudError && (
                      <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
                        {supabaseCrudError}
                      </div>
                    )}

                    {supabaseRows.length > 0 ? (
                      <div className="divide-y divide-indigo-500/15 border border-indigo-500/15 rounded-lg bg-[#060918]">
                        {supabaseRows.map((row, idx) => {
                          const rowId = row.id as string | number | undefined;
                          return (
                            <div
                              key={rowId !== undefined ? String(rowId) : idx}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <span className="font-mono text-slate-300 truncate">
                                {JSON.stringify(row)}
                              </span>
                              {rowId !== undefined && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSupabaseRow(rowId)}
                                  aria-label={`Delete row ${String(rowId)}`}
                                  className="p-1.5 text-slate-400 hover:text-rose-400 shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-5 text-center text-xs text-slate-500 border border-dashed border-indigo-500/20 rounded-lg">
                        Click &ldquo;Load Rows&rdquo; to inspect records from <span className="font-mono">{supabaseTableName || 'items'}</span>.
                      </div>
                    )}
                  </section>

                  <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-4">
                    <div>
                      <h2 className="font-display text-base font-semibold text-white">
                        Target App Supabase SDK &amp; SQL Schema
                      </h2>
                      <p className="text-xs text-slate-400 mt-1">
                        Inject <span className="font-mono text-slate-300">@supabase/supabase-js</span> v2 Auth &amp; Postgres CRUD helpers into <span className="font-mono text-slate-300">script.js</span> or download a starter SQL schema with Row Level Security.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleInjectBackendIntoGeneratedApp('supabase')}
                        className="flex items-center gap-2 px-4 py-2 bg-[#131d42] hover:bg-emerald-600 border border-indigo-500/25 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <Database className="w-3.5 h-3.5" />
                        <span>Inject Supabase SDK into script.js</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            'supabase_schema.sql',
                            `-- NEXORA Starter Table + Row Level Security\ncreate table if not exists public.items (\n  id uuid primary key default gen_random_uuid(),\n  user_id uuid references auth.users(id) on delete cascade default auth.uid(),\n  title text not null,\n  created_at timestamptz not null default now()\n);\n\nalter table public.items enable row level security;\n\ncreate policy "Users manage own items"\n  on public.items\n  for all\n  using (auth.uid() = user_id)\n  with check (auth.uid() = user_id);\n`
                          )
                        }
                        className="px-4 py-2 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 text-slate-200 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                      >
                        Download supabase_schema.sql
                      </button>
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}

          {activeNav === 'GitHub' && (
            <div className="max-w-5xl w-full mx-auto space-y-5">
              {/* 1. Verified Connection Status */}
              <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {githubUser?.avatarUrl ? (
                      <img
                        src={githubUser.avatarUrl}
                        alt={githubUser.login}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg border border-indigo-500/30 object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[#060918] border border-indigo-500/25 flex items-center justify-center">
                        <FolderGit2 className="w-5 h-5 text-blue-400" />
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-base font-semibold text-white">
                          {githubVerifying
                            ? 'Verifying GitHub Token...'
                            : githubUser
                              ? `Connected as @${githubUser.login}`
                              : 'GitHub Account Not Connected'}
                        </h2>
                        {githubUser && (
                          <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {githubUser
                          ? `${githubUser.name ? `${githubUser.name} · ` : ''}${githubUser.publicRepos} public repos`
                          : isAdminUser
                            ? 'Save a GitHub Personal Access Token (repo scope) in Settings to verify your account.'
                            : 'GitHub repository sync is managed by your platform administrator.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {githubUser?.htmlUrl && (
                      <a
                        href={githubUser.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#060918] hover:bg-[#101836] border border-indigo-500/20 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <span>Profile</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <button
                      type="button"
                      disabled={githubVerifying || !keys.githubToken.trim()}
                      onClick={() => refreshGitHubConnection(keys.githubToken)}
                      className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] disabled:opacity-50 border border-indigo-500/25 rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${githubVerifying ? 'animate-spin' : ''}`} />
                      <span>Verify</span>
                    </button>
                    {isAdminUser ? (
                      <button
                        type="button"
                        onClick={openSettings}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        Configure PAT
                      </button>
                    ) : (
                      <span
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                          githubUser || keys.githubToken.trim()
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-[#060918] border-indigo-500/20 text-slate-400'
                        }`}
                      >
                        {githubUser || keys.githubToken.trim() ? 'Configured' : 'Not Configured'}
                      </span>
                    )}
                  </div>
                </div>

                {githubConnError && (
                  <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
                    {githubConnError}
                  </div>
                )}
              </section>

              {/* 2. One-Click Create Repository */}
              <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Create New GitHub Repository
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    Provision a new repository under your GitHub account with one click and set it as your active push target.
                  </p>
                </div>

                <form onSubmit={handleCreateGitHubRepo} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="gh-new-repo-name" className="block text-xs text-slate-400 mb-1.5">
                        Repository Name
                      </label>
                      <input
                        id="gh-new-repo-name"
                        type="text"
                        required
                        value={githubNewRepoName}
                        onChange={(e) => setGithubNewRepoName(e.target.value)}
                        placeholder="nexora-cloud-app"
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="gh-new-repo-desc" className="block text-xs text-slate-400 mb-1.5">
                        Description (Optional)
                      </label>
                      <input
                        id="gh-new-repo-desc"
                        type="text"
                        value={githubNewRepoDesc}
                        onChange={(e) => setGithubNewRepoDesc(e.target.value)}
                        placeholder="Built with NEXORA AI"
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1.5">Visibility</label>
                      <div className="flex items-center p-1 bg-[#060918] border border-indigo-500/25 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setGithubNewRepoPrivate(false)}
                          className={`flex-1 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                            !githubNewRepoPrivate
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Public
                        </button>
                        <button
                          type="button"
                          onClick={() => setGithubNewRepoPrivate(true)}
                          className={`flex-1 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                            githubNewRepoPrivate
                              ? 'bg-indigo-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Private
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={githubCreatingRepo || !githubUser}
                      className="flex items-center gap-2 px-4 py-2 bg-[#131d42] hover:bg-blue-600 disabled:opacity-50 border border-indigo-500/30 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{githubCreatingRepo ? 'Creating Repo...' : 'Create Repository'}</span>
                    </button>
                  </div>
                </form>
              </section>

              {/* 3. Push All Project Files & Build Configs */}
              <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Push Project Files to GitHub
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Commits index.html, style.css, script.js, manifest.json, and build configs via the GitHub Contents API.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {Object.keys(githubManifestFiles).length} files queued
                  </span>
                </div>

                <form onSubmit={handleGithubPush} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="gh-repo-select" className="block text-xs text-slate-400 mb-1.5">
                        Target Repository (owner/repo)
                      </label>
                      {githubRepos.length > 0 ? (
                        <select
                          id="gh-repo-select"
                          value={keys.githubRepo}
                          onChange={(e) => {
                            const selected = githubRepos.find((r) => r.fullName === e.target.value);
                            handleSelectGitHubRepo(e.target.value, selected?.defaultBranch);
                          }}
                          className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
                        >
                          <option value="">Select repository...</option>
                          {keys.githubRepo &&
                            !githubRepos.some((r) => r.fullName === keys.githubRepo) && (
                              <option value={keys.githubRepo}>{keys.githubRepo}</option>
                            )}
                          {githubRepos.map((repo) => (
                            <option key={repo.id} value={repo.fullName}>
                              {repo.fullName} {repo.private ? '(private)' : ''}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id="gh-repo-select"
                          type="text"
                          value={keys.githubRepo}
                          onChange={(e) => handleSelectGitHubRepo(e.target.value)}
                          placeholder="owner/repository"
                          className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
                        />
                      )}
                    </div>

                    <div>
                      <label htmlFor="gh-branch-input" className="block text-xs text-slate-400 mb-1.5">
                        Branch
                      </label>
                      <input
                        id="gh-branch-input"
                        type="text"
                        value={githubBranch}
                        onChange={(e) => setGithubBranch(e.target.value)}
                        className="w-full bg-[#060918] border border-indigo-500/25 rounded-lg px-3 py-2 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label htmlFor="gh-commit-input" className="block text-xs text-slate-400 mb-1.5">
                        Commit Message
                      </label>
                      <input
                        id="gh-commit-input"
                        type="text"
                        value={githubCommitMsg}
                        onChange={(e) => setGithubCommitMsg(e.target.value)}
                        className="w-full bg-[#060918] border border-indigo-500/25 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#060918] border border-indigo-500/20 space-y-2.5">
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={githubIncludeConfigs}
                        onChange={(e) => setGithubIncludeConfigs(e.target.checked)}
                        className="rounded border-indigo-500/40"
                      />
                      <span>
                        Include build configs (capacitor.config.json, electron-main.js, package.json, README.md)
                      </span>
                    </label>
                    <div className="text-xs font-mono text-slate-400 leading-relaxed">
                      Files: {Object.keys(githubManifestFiles).join(' · ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={githubPushing || !keys.githubToken.trim() || !keys.githubRepo.trim()}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      <GitBranch className="w-3.5 h-3.5" />
                      <span>
                        {githubPushing
                          ? githubPushProgress || 'Pushing files...'
                          : 'Push All Files to GitHub'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          'deploy-pages.yml',
                          `name: Deploy Static HTML\non:\n  push:\n    branches: ["main"]\npermissions:\n  contents: read\n  pages: write\n  id-token: write\njobs:\n  deploy:\n    environment:\n      name: github-pages\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - uses: actions/upload-pages-artifact@v3\n        with:\n          path: .\n      - uses: actions/deploy-pages@v4\n`
                        )
                      }
                      className="px-4 py-2 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 text-slate-200 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Download Pages Workflow
                    </button>
                  </div>

                  {githubResult && (
                    <div className="p-3 rounded-lg bg-[#060918] border border-indigo-500/25 text-xs text-slate-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span>{githubResult.message}</span>
                        {githubResult.url && (
                          <a
                            href={githubResult.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-400 hover:underline flex items-center gap-1 shrink-0"
                          >
                            <span>Open on GitHub</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      {githubPushedFiles.length > 0 && (
                        <div className="pt-2 border-t border-indigo-500/15 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono text-slate-400">
                          {githubPushedFiles.map((f) => (
                            <a
                              key={f.path}
                              href={f.htmlUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-blue-300"
                            >
                              {f.path} ({f.sha.slice(0, 7)})
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </form>
              </section>

              {/* 4. Version History (Real Commits API) */}
              <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-blue-400" />
                    <h2 className="font-display text-base font-semibold text-white">
                      Version History
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={githubCommitsLoading || !keys.githubToken.trim() || !keys.githubRepo.trim()}
                    onClick={() =>
                      refreshGitHubCommits(keys.githubToken, keys.githubRepo, githubBranch)
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] disabled:opacity-50 border border-indigo-500/25 rounded-lg transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${githubCommitsLoading ? 'animate-spin' : ''}`}
                    />
                    <span>Refresh History</span>
                  </button>
                </div>

                {!keys.githubToken.trim() || !keys.githubRepo.trim() ? (
                  <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-indigo-500/20 rounded-lg">
                    {isAdminUser
                      ? 'Connect a GitHub PAT and select a repository to view commit history.'
                      : 'Select a configured repository to view commit history.'}
                  </div>
                ) : githubCommitsLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((row) => (
                      <div
                        key={row}
                        className="h-11 rounded-lg bg-[#080d22] border border-indigo-500/15 animate-pulse"
                      />
                    ))}
                  </div>
                ) : githubCommits.length === 0 ? (
                  <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-indigo-500/20 rounded-lg">
                    No commits found on branch "{githubBranch}" yet.
                  </div>
                ) : (
                  <div className="divide-y divide-indigo-500/15">
                    {githubCommits.map((commit) => {
                      const dateText = commit.dateIso
                        ? new Date(commit.dateIso).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '';
                      return (
                        <div
                          key={commit.sha}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-sm text-slate-100 truncate">
                              {commit.message}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">
                              {commit.shortSha} · {commit.authorName}
                              {dateText ? ` · ${dateText}` : ''}
                            </div>
                          </div>
                          {commit.htmlUrl && (
                            <a
                              href={commit.htmlUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1 text-xs text-blue-400 hover:underline shrink-0"
                            >
                              <span>Commit</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeNav === 'Build & Export' && (
            <div className="max-w-5xl w-full mx-auto space-y-5">
              {/* App Icon & Splash Studio Banner + VS Code Full Source Export */}
              <section className="bg-[#0b1128] border border-indigo-500/25 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-14 rounded-xl bg-[#060918] border border-indigo-500/30 flex items-center justify-center shrink-0 overflow-hidden">
                    {files['assets/icon.png'] ? (
                      <img
                        src={files['assets/icon.png']}
                        alt="App icon preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Palette className="w-6 h-6 text-indigo-400" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                        App Icon &amp; Splash Studio
                      </h2>
                      <span className="text-[11px] font-mono text-blue-300 bg-[#060918] border border-indigo-500/25 px-2 py-0.5 rounded">
                        {files['assets/icon.png'] ? 'assets/icon.png Ready' : '512×512 PNG'}
                      </span>
                      {files['assets/splash.png'] && (
                        <span className="text-[11px] font-mono text-emerald-300 bg-[#060918] border border-emerald-500/25 px-2 py-0.5 rounded">
                          assets/splash.png Ready
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Design or auto-generate a custom 512×512 app icon &amp; splash screen directly into <span className="font-mono text-slate-300">assets/</span> for Android APK &amp; Windows EXE builds.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIconStudioOpen(true)}
                    className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>{files['assets/icon.png'] ? 'Edit App Icon & Splash' : 'Generate App Icon'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={sourceEnvExporting}
                    onClick={handleExportFullSourceEnv}
                    className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-100 bg-[#131d42] hover:bg-[#192657] border border-indigo-400/35 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {sourceEnvExporting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5 text-blue-300" />
                    )}
                    <span>
                      {sourceEnvExporting
                        ? 'Packaging Source...'
                        : 'Download Full Source + .env.example'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={localDriveSaving}
                    onClick={handleSaveProjectToLocalDrive}
                    className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {localDriveSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <HardDrive className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {localDriveSaving ? 'Saving Folder...' : 'Save Project to Local Drive'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveNav('Readiness Center')}
                    className="flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-emerald-200 bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-400/35 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Readiness &amp; Export Center</span>
                  </button>
                </div>
              </section>

              {/* Clear Export vs Android APK Packaging Guide */}
              <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg bg-[#060918] border border-blue-500/20 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-blue-300">
                      Instant Local Downloads (Browser-Ready)
                    </span>
                    <FileArchive className="w-4 h-4 text-blue-400 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    <strong className="text-slate-200">Project ZIP</strong>,{' '}
                    <strong className="text-slate-200">Local Drive Folder</strong>, and{' '}
                    <strong className="text-slate-200">Capacitor Web Bundle</strong> download immediately in your browser with no external tools — they contain web source files, not a compiled <code className="font-mono text-slate-300">.apk</code> binary.
                  </p>
                </div>

                <div className="p-3.5 rounded-lg bg-[#060918] border border-indigo-500/25 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-300">
                      Real Android APK Compilation (.apk)
                    </span>
                    <Smartphone className="w-4 h-4 text-indigo-400 shrink-0" />
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Building an installable <code className="font-mono text-slate-300">.apk</code> requires{' '}
                    <strong className="text-slate-200">Capacitor + Android SDK / Gradle</strong>: use{' '}
                    <strong className="text-slate-200">Build APK (GitHub Actions)</strong> in the cloud, or click{' '}
                    <strong className="text-emerald-300">Export Capacitor Web Bundle</strong> to compile locally in Android Studio without GitHub.
                  </p>
                </div>
              </section>

              {/* Target Platform Export, Live Deploy & Cloud Build Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {/* 1. Website ZIP Export & Project-Wise Local Drive Save */}
                <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-blue-300 font-medium">Instant Local Download</span>
                      <FileArchive className="w-4 h-4 text-blue-400 shrink-0" />
                    </div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Local Folder &amp; ZIP Export
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Downloads instant web source into (<span className="font-mono text-slate-300">{sanitizeProjectFolderName(projectName.trim() || activeCloudProjectName || extractAppTitleFromFiles(files, 'NEXORA-Project'))}/</span>) or a standalone .zip archive (no Android SDK required).
                    </p>
                    {lastLocalDriveSave && lastLocalDriveSave.ok && (
                      <div className="text-[11px] font-mono text-emerald-300 tabular-nums">
                        Local Drive: {lastLocalDriveSave.folderName}/ ({lastLocalDriveSave.fileCount} files)
                      </div>
                    )}
                    {lastZipResult && (
                      <div className="text-[11px] font-mono text-blue-300 tabular-nums">
                        Last export: {lastZipResult.filename} ({(lastZipResult.byteLength / 1024).toFixed(1)} KB)
                      </div>
                    )}
                    {zipError && (
                      <div className="text-[11px] text-rose-400">{zipError}</div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={localDriveSaving}
                      onClick={handleSaveProjectToLocalDrive}
                      className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {localDriveSaving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <HardDrive className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {localDriveSaving ? 'Saving to Drive...' : 'Save Project to Local Drive'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={offlineZipExporting}
                      onClick={handleDownloadOfflineApp}
                      className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {offlineZipExporting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <WifiOff className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {offlineZipExporting
                          ? 'Packaging Offline App...'
                          : 'Download Offline App (.zip)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={zipExporting}
                      onClick={handleExportWebsiteZip}
                      className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {zipExporting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                      <span>{zipExporting ? 'Packaging ZIP...' : 'Export Website (.zip)'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={pythonZipExporting}
                      onClick={() => void handleExportPythonBackendZip()}
                      className="w-full py-2 px-3 bg-amber-600/20 hover:bg-amber-600/35 disabled:opacity-60 border border-amber-400/35 text-amber-100 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      {pythonZipExporting
                        ? 'Packaging Python Backend...'
                        : 'Export Python Backend (.zip)'}
                    </button>
                    <button
                      type="button"
                      disabled={sourceEnvExporting}
                      onClick={handleExportFullSourceEnv}
                      className="w-full py-2 px-3 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/25 text-indigo-200 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Download Full Source + .env.example
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadHtml}
                      className="w-full py-2 px-4 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Download Single-File HTML ({totalBundleStats.kb} KB)
                    </button>
                  </div>
                </div>

                {/* 2. Live Website Instant Deploy (Netlify Sites Deploy API / Vercel + QR Code) */}
                <div className="bg-[#0b1128] border border-emerald-500/25 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-emerald-300 font-medium">Instant Hosting</span>
                      <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
                    </div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Deploy Live Website
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Bundles index.html, style.css, and script.js in memory and deploys directly to generate a shareable live URL &amp; mobile QR code.
                    </p>

                    <div className="flex items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setDeployTargetProvider('netlify')}
                        className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                          deployTargetProvider === 'netlify'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Netlify
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeployTargetProvider('vercel')}
                        className={`flex-1 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                          deployTargetProvider === 'vercel'
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Vercel
                      </button>
                    </div>

                    <input
                      type="text"
                      value={deploySiteName}
                      onChange={(e) => setDeploySiteName(e.target.value)}
                      placeholder="Optional site name (e.g. nexora-demo)"
                      aria-label="Optional live site name"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-emerald-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={deployingLive}
                      onClick={() => handleDeployLiveWebsite(false)}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {deployingLive ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Globe className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {deployingLive
                          ? `Deploying to ${deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'}...`
                          : 'Deploy Live Website'}
                      </span>
                    </button>

                    {deployTargetProvider === 'netlify' && netlifyExistingSiteId ? (
                      <button
                        type="button"
                        disabled={deployingLive}
                        onClick={() => handleDeployLiveWebsite(true)}
                        className="w-full py-2 px-4 bg-[#060918] hover:bg-[#131d42] border border-emerald-500/25 text-emerald-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                      >
                        Update Existing .netlify.app Site
                      </button>
                    ) : isAdminUser ? (
                      <button
                        type="button"
                        onClick={openSettings}
                        className="w-full py-2 px-4 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                      >
                        {(deployTargetProvider === 'vercel' ? keys.vercelToken : keys.netlifyToken).trim()
                          ? `${deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'} Token Saved`
                          : `Add ${deployTargetProvider === 'vercel' ? 'Vercel' : 'Netlify'} Token`}
                      </button>
                    ) : (
                      <div className="w-full py-2 px-4 bg-[#060918] border border-indigo-500/20 text-xs font-medium rounded-lg flex items-center justify-between">
                        <span className="text-slate-400">
                          {deployTargetProvider === 'vercel' ? 'Vercel Hosting' : 'Netlify Hosting'}
                        </span>
                        <span
                          className={
                            (deployTargetProvider === 'vercel'
                              ? keys.vercelToken
                              : keys.netlifyToken
                            ).trim()
                              ? 'text-emerald-400'
                              : 'text-slate-400'
                          }
                        >
                          {(deployTargetProvider === 'vercel'
                            ? keys.vercelToken
                            : keys.netlifyToken
                          ).trim()
                            ? 'Configured'
                            : 'Not Configured'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Android APK Packaging Helper (Capacitor Bundle + GitHub Actions CI/CD) */}
                <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-indigo-300 font-medium">Capacitor + Android SDK</span>
                      <Smartphone className="w-4 h-4 text-indigo-400 shrink-0" />
                    </div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Android APK Build &amp; Bundle
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Compiling an <code className="font-mono text-slate-300">.apk</code> requires Capacitor + Android SDK/Gradle via GitHub Actions or local Android Studio.
                    </p>
                    <div className="pt-1 space-y-1">
                      <label htmlFor="export-capacitor-package-id" className="text-[11px] text-slate-400 block">
                        Capacitor App / Package ID
                      </label>
                      <input
                        id="export-capacitor-package-id"
                        type="text"
                        value={capacitorPackageId}
                        onChange={(e) => setCapacitorPackageId(e.target.value)}
                        onBlur={() => {
                          const cleaned = sanitizeAndroidPackageId(capacitorPackageId);
                          if (cleaned) setCapacitorPackageId(cleaned);
                        }}
                        placeholder={resolvedCapacitorPackageId}
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-emerald-200 placeholder:text-slate-500"
                      />
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#060918] border border-indigo-500/20 text-[11px] text-slate-400 space-y-1">
                      <div className="font-medium text-slate-200">Local Android Studio (No GitHub):</div>
                      <div className="font-mono text-[10px] text-emerald-300/90 leading-relaxed">
                        npm install &amp;&amp; npx cap add android &amp;&amp; npx cap sync android &amp;&amp; npx cap open android
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={capacitorBundleExporting}
                      onClick={handleExportCapacitorWebBundle}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {capacitorBundleExporting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Package className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {capacitorBundleExporting
                          ? 'Packaging Capacitor Bundle...'
                          : 'Export Capacitor Web Bundle'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={ciBuildPhase === 'pushing' || ciBuildPhase === 'polling'}
                      onClick={() => handleTriggerCloudBuild('apk')}
                      className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {ciBuildPhase === 'pushing' && ciBuildTarget === 'apk' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Rocket className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {ciBuildPhase === 'pushing' && ciBuildTarget === 'apk'
                          ? 'Pushing Capacitor Project...'
                          : 'Build APK (GitHub Actions)'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const resolvedTitle =
                          projectName.trim() || extractAppTitleFromFiles(files, 'NexoraApp');
                        downloadTextFile(
                          'capacitor.config.json',
                          JSON.stringify(
                            {
                              appId: resolvedCapacitorPackageId,
                              appName: resolvedTitle,
                              webDir: 'www',
                              bundledWebRuntime: false,
                              android: {
                                allowMixedContent: true,
                              },
                            },
                            null,
                            2
                          ),
                          'application/json'
                        );
                        setStatusNotice(`Downloaded capacitor.config.json (${resolvedCapacitorPackageId}).`);
                      }}
                      className="w-full py-2 px-4 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Download capacitor.config.json
                    </button>
                  </div>
                </div>

                {/* 4. Windows EXE Cloud Build (Electron + GitHub Actions) */}
                <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-blue-300 font-medium">Electron CI/CD</span>
                      <Monitor className="w-4 h-4 text-cyan-400 shrink-0" />
                    </div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Windows EXE Build
                    </h2>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Pushes a complete Electron Windows x64 project (electron-main.js, package.json, electron-builder) and .github/workflows/build.yml to compile a real .exe.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={ciBuildPhase === 'pushing' || ciBuildPhase === 'polling'}
                      onClick={() => handleTriggerCloudBuild('exe')}
                      className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {ciBuildPhase === 'pushing' && ciBuildTarget === 'exe' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Rocket className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {ciBuildPhase === 'pushing' && ciBuildTarget === 'exe'
                          ? 'Pushing Electron Project...'
                          : 'Build EXE'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadTextFile(
                          'electron-main.js',
                          `const { app, BrowserWindow } = require('electron');\nconst path = require('path');\n\nfunction createWindow() {\n  const win = new BrowserWindow({\n    width: 1280,\n    height: 820,\n    backgroundColor: '#060918',\n    webPreferences: { contextIsolation: true }\n  });\n  win.loadFile(path.join(__dirname, 'index.html'));\n}\n\napp.whenReady().then(createWindow);\napp.on('window-all-closed', () => {\n  if (process.platform !== 'darwin') app.quit();\n});\n`,
                          'application/javascript'
                        );
                        setStatusNotice('Downloaded electron-main.js.');
                      }}
                      className="w-full py-2 px-4 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 text-xs font-medium rounded-lg transition-colors cursor-pointer"
                    >
                      Download electron-main.js
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Deployment Shareable URL + Mobile Testing QR Code */}
              {(deployError || liveDeployResult) && (
                <section className="bg-[#0b1128] border border-emerald-500/30 rounded-xl p-5 space-y-4">
                  {deployError && (
                    <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
                      {deployError}
                    </div>
                  )}

                  {liveDeployResult && (
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="flex-1 min-w-0 space-y-3">
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                          <div>
                            <h2 className="font-display text-base font-semibold text-white">
                              Live Website Published ({liveDeployResult.provider === 'vercel' ? 'Vercel' : 'Netlify'})
                            </h2>
                            <p className="text-xs text-slate-400 font-mono tabular-nums">
                              {liveDeployResult.fileCount} files · {(liveDeployResult.zipBytes / 1024).toFixed(1)} KB bundle · Deployed at {liveDeployResult.deployedAt} ({liveDeployResult.state})
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-lg bg-[#060918] border border-emerald-500/25">
                          <a
                            href={liveDeployResult.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-sm font-mono text-emerald-300 hover:text-emerald-200 hover:underline truncate flex-1"
                          >
                            {liveDeployResult.liveUrl}
                          </a>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={handleCopyLiveDeployUrl}
                              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg cursor-pointer"
                            >
                              {copiedLiveUrl ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              <span>{copiedLiveUrl ? 'Copied' : 'Copy URL'}</span>
                            </button>
                            <a
                              href={liveDeployResult.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg whitespace-nowrap"
                            >
                              <span>Open Live Site</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </div>

                        {liveDeployResult.adminUrl && (
                          <div className="flex items-center gap-3 text-xs text-slate-400">
                            <a
                              href={liveDeployResult.adminUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-blue-400 hover:underline"
                            >
                              <span>Open Deploy Dashboard</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                            {liveDeployResult.deployId && (
                              <span className="font-mono text-slate-500">
                                Deploy ID: {liveDeployResult.deployId}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {liveQrDataUrl && (
                        <div className="flex flex-col items-center gap-2 p-3.5 rounded-xl bg-[#060918] border border-indigo-500/25 shrink-0 self-start md:self-center">
                          <img
                            src={liveQrDataUrl}
                            alt={`QR code for ${liveDeployResult.liveUrl}`}
                            className="w-36 h-36 rounded-lg bg-white p-1.5"
                          />
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                            <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Scan for Mobile Testing</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* GitHub Actions Target Configuration Bar */}
              <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      GitHub Actions Build Target
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {githubUser
                        ? isAdminUser
                          ? `Authenticated as @${githubUser.login}. Requires a GitHub PAT with repo and workflow scopes.`
                          : `Connected as @${githubUser.login}. Ready to trigger cloud APK & EXE builds.`
                        : isAdminUser
                          ? 'Connect your GitHub Personal Access Token (repo + workflow scopes) in Settings to run cloud APK & EXE builds.'
                          : 'Cloud build integration is managed by your platform administrator.'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveNav('GitHub')}
                      className="px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Manage Repos
                    </button>
                    {isAdminUser ? (
                      <button
                        type="button"
                        onClick={openSettings}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {keys.githubToken.trim() ? 'API Settings' : 'Add GitHub PAT'}
                      </button>
                    ) : (
                      <span
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap ${
                          keys.githubToken.trim() || githubUser
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-[#060918] border-indigo-500/20 text-slate-400'
                        }`}
                      >
                        {keys.githubToken.trim() || githubUser ? 'Configured' : 'Not Configured'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="ci-repo-select" className="block text-xs text-slate-400 mb-1.5">
                      Target Repository (owner/repo)
                    </label>
                    {githubRepos.length > 0 ? (
                      <select
                        id="ci-repo-select"
                        value={keys.githubRepo}
                        onChange={(e) => {
                          const selected = githubRepos.find((r) => r.fullName === e.target.value);
                          handleSelectGitHubRepo(e.target.value, selected?.defaultBranch);
                        }}
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
                      >
                        <option value="">Select repository...</option>
                        {keys.githubRepo &&
                          !githubRepos.some((r) => r.fullName === keys.githubRepo) && (
                            <option value={keys.githubRepo}>{keys.githubRepo}</option>
                          )}
                        {githubRepos.map((repo) => (
                          <option key={repo.id} value={repo.fullName}>
                            {repo.fullName} {repo.private ? '(private)' : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id="ci-repo-select"
                        type="text"
                        value={keys.githubRepo}
                        onChange={(e) => handleSelectGitHubRepo(e.target.value)}
                        placeholder="username/repository"
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
                      />
                    )}
                  </div>

                  <div>
                    <label htmlFor="ci-branch-input" className="block text-xs text-slate-400 mb-1.5">
                      Workflow Branch
                    </label>
                    <input
                      id="ci-branch-input"
                      type="text"
                      value={githubBranch}
                      onChange={(e) => setGithubBranch(e.target.value)}
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
                    />
                  </div>
                </div>
              </section>

              {/* Live GitHub Actions Build Progress, Logs & Artifacts */}
              {(ciBuildPhase !== 'idle' || ciError || ciRun || ciRecentRuns.length > 0) && (
                <section className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ciBuildPhase === 'pushing' || ciBuildPhase === 'polling' ? (
                        <Loader2 className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
                      ) : ciBuildPhase === 'completed' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : ciBuildPhase === 'failed' ? (
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h2 className="font-display text-base font-semibold text-white truncate">
                          {ciRun
                            ? `${ciRun.name} · Run #${ciRun.runNumber}`
                            : ciBuildTarget === 'apk'
                              ? 'Android APK CI/CD Pipeline'
                              : ciBuildTarget === 'exe'
                                ? 'Windows EXE CI/CD Pipeline'
                                : 'GitHub Actions Build Monitor'}
                        </h2>
                        <div className="text-xs text-slate-400 font-mono tabular-nums truncate">
                          {ciBuildPhase === 'polling'
                            ? `Status: ${ciRun?.status || 'queued'} · Polling GitHub Actions every 10s (next in ${ciPollCountdown}s)`
                            : ciRun
                              ? `Status: ${ciRun.status}${ciRun.conclusion ? ` · ${ciRun.conclusion}` : ''}`
                              : ciBuildPhase === 'pushing'
                                ? 'Pushing Capacitor / Electron project & workflow...'
                                : 'Select a recent run below or trigger Build APK / Build EXE.'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {ciCommitUrl && ciCommitSha && (
                        <a
                          href={ciCommitUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono text-slate-300 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 rounded-lg"
                        >
                          <span>{ciCommitSha.slice(0, 7)}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {ciRun?.htmlUrl && (
                        <a
                          href={ciRun.htmlUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-300 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 rounded-lg"
                        >
                          <span>View on GitHub</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {ciBuildPhase === 'polling' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setCiPollCountdown(10);
                              pollActiveWorkflowRun();
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/25 rounded-lg cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Poll Now</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCiBuildPhase('idle');
                              appendCiLog('Stopped live polling.');
                            }}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-300 bg-[#131d42] hover:bg-rose-950/50 border border-rose-500/25 rounded-lg cursor-pointer"
                          >
                            <Square className="w-3 h-3" />
                            <span>Stop</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {ciError && (
                    <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
                      {ciError}
                    </div>
                  )}

                  {/* Downloadable Artifacts (Shown when build succeeds) */}
                  {ciArtifacts.length > 0 && (
                    <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-emerald-300">
                          Compiled Build Artifacts Ready
                        </div>
                        <span className="text-[11px] font-mono text-emerald-400/80 tabular-nums">
                          {ciArtifacts.length} artifact{ciArtifacts.length === 1 ? '' : 's'}
                        </span>
                      </div>

                      <div className="divide-y divide-emerald-500/20">
                        {ciArtifacts.map((artifact) => {
                          const sizeText =
                            artifact.sizeInBytes >= 1024 * 1024
                              ? `${(artifact.sizeInBytes / (1024 * 1024)).toFixed(2)} MB`
                              : `${(artifact.sizeInBytes / 1024).toFixed(1)} KB`;
                          const isApk = artifact.name.toLowerCase().includes('apk');
                          const isExe = artifact.name.toLowerCase().includes('exe');
                          return (
                            <div
                              key={artifact.id}
                              className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-white truncate">
                                  {artifact.name}
                                </div>
                                <div className="text-xs font-mono text-slate-400 tabular-nums">
                                  Size: {sizeText}
                                  {artifact.expired ? ' · Expired' : ''}
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={artifact.expired || ciDownloadingArtifactId === artifact.id}
                                  onClick={() => handleDownloadCiArtifact(artifact)}
                                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  {ciDownloadingArtifactId === artifact.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Download className="w-3.5 h-3.5" />
                                  )}
                                  <span>
                                    {ciDownloadingArtifactId === artifact.id
                                      ? 'Downloading...'
                                      : isApk
                                        ? 'Download .apk'
                                        : isExe
                                          ? 'Download .exe'
                                          : 'Download Artifact'}
                                  </span>
                                </button>
                                {ciRun?.htmlUrl && (
                                  <a
                                    href={`${ciRun.htmlUrl}#artifacts`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-200 bg-[#060918] hover:bg-[#131d42] border border-indigo-500/25 rounded-lg whitespace-nowrap"
                                  >
                                    <span>GitHub Run</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {ciArtifactNotice && (
                        <div className="text-xs text-slate-200 bg-[#060918]/80 border border-indigo-500/20 rounded-lg px-3 py-2">
                          {ciArtifactNotice}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Live GitHub Actions Jobs & Steps + Console Logs */}
                  {(ciJobs.length > 0 || ciBuildLogs.length > 0) && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {/* Job Steps */}
                      <div className="bg-[#060918] border border-indigo-500/20 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-200">
                            CI/CD Workflow Steps
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            {ciJobs.length} job{ciJobs.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        {ciJobs.length === 0 ? (
                          <div className="text-xs text-slate-400 py-4 text-center">
                            Waiting for GitHub runner to assign job steps...
                          </div>
                        ) : (
                          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                            {ciJobs.map((job) => (
                              <div key={job.id} className="space-y-1.5">
                                <div className="flex items-center justify-between text-xs font-medium text-blue-300">
                                  <span>{job.name}</span>
                                  <span className="font-mono text-[11px] text-slate-400">
                                    {job.conclusion || job.status}
                                  </span>
                                </div>
                                <div className="space-y-1">
                                  {job.steps.map((step) => {
                                    const badge =
                                      step.conclusion === 'success'
                                        ? 'text-emerald-400'
                                        : step.conclusion === 'failure'
                                          ? 'text-rose-400'
                                          : step.status === 'in_progress'
                                            ? 'text-blue-400'
                                            : 'text-slate-500';
                                    const tag =
                                      step.conclusion === 'success'
                                        ? 'OK'
                                        : step.conclusion === 'failure'
                                          ? 'ERR'
                                          : step.status === 'in_progress'
                                            ? 'RUN'
                                            : step.conclusion === 'skipped'
                                              ? 'SKIP'
                                              : 'WAIT';
                                    return (
                                      <div
                                        key={`${job.id}-${step.number}`}
                                        className="flex items-center justify-between gap-2 text-xs font-mono py-0.5 border-b border-indigo-500/10 last:border-0"
                                      >
                                        <span className="text-slate-300 truncate">
                                          {String(step.number).padStart(2, '0')}. {step.name}
                                        </span>
                                        <span className={`text-[11px] shrink-0 ${badge}`}>
                                          {tag}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Live Console Event Stream */}
                      <div className="bg-[#060918] border border-indigo-500/20 rounded-xl p-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-200">
                            Live Build Console
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                            {ciBuildLogs.length} events
                          </span>
                        </div>
                        <div className="h-56 overflow-y-auto font-mono text-[11px] leading-relaxed text-slate-300 space-y-1 pr-1">
                          {ciBuildLogs.length === 0 ? (
                            <div className="text-slate-500">
                              Click Build APK or Build EXE to stream live CI/CD build progress.
                            </div>
                          ) : (
                            ciBuildLogs.map((line, i) => (
                              <div key={i} className="break-words">
                                {line}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Recent Repository Workflow Runs */}
                  {keys.githubToken.trim() && keys.githubRepo.trim() && (
                    <div className="pt-2 border-t border-indigo-500/15 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-300">
                          Recent GitHub Actions Runs ({normalizeRepoSlug(keys.githubRepo)})
                        </span>
                        <button
                          type="button"
                          disabled={ciRecentRunsLoading}
                          onClick={loadRecentWorkflowRuns}
                          className="flex items-center gap-1.5 text-xs text-blue-400 hover:underline cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-3 h-3 ${ciRecentRunsLoading ? 'animate-spin' : ''}`}
                          />
                          <span>Refresh Runs</span>
                        </button>
                      </div>

                      {ciRecentRuns.length === 0 ? (
                        <div className="text-xs text-slate-500 py-2">
                          No GitHub Actions runs recorded on branch "{githubBranch}" yet.
                        </div>
                      ) : (
                        <div className="divide-y divide-indigo-500/15">
                          {ciRecentRuns.slice(0, 6).map((run) => {
                            const selected = ciRun?.id === run.id;
                            return (
                              <div
                                key={run.id}
                                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-slate-100 truncate">
                                    #{run.runNumber} · {run.name}
                                    {selected ? ' · Inspecting' : ''}
                                  </div>
                                  <div className="text-[11px] font-mono text-slate-400 tabular-nums">
                                    {run.status}
                                    {run.conclusion ? ` (${run.conclusion})` : ''} ·{' '}
                                    {run.headSha.slice(0, 7)} ·{' '}
                                    {run.createdAt
                                      ? new Date(run.createdAt).toLocaleString([], {
                                          month: 'short',
                                          day: 'numeric',
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })
                                      : ''}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => inspectWorkflowRunDetails(run)}
                                    className="px-2.5 py-1 text-xs font-medium text-slate-200 bg-[#131d42] hover:bg-blue-600 border border-indigo-500/25 rounded-md transition-colors cursor-pointer"
                                  >
                                    Inspect & Artifacts
                                  </button>
                                  {run.htmlUrl && (
                                    <a
                                      href={run.htmlUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-xs text-blue-400 hover:underline flex items-center gap-1"
                                    >
                                      <span>GitHub</span>
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {activeNav === 'Website Builder' && (
            <WebsiteBuilderView
              initialPrompt={prompt}
              initialProjectName={projectName}
              onSyncToWorkspace={(nextFiles, nextName, nextPrompt) => {
                setFiles(nextFiles);
                setProjectName(nextName);
                setPrompt(nextPrompt);
                setActiveFile('index.html');
                setPreviewHtml(buildPreviewHtml(nextFiles));
                setIframeKey((k) => k + 1);
                setActiveNav('Code Editor');
              }}
              onCallAiAssist={async ({ action, prompt: assistPrompt, code, filePath, projectSummary }) => {
                try {
                  const idToken =
                    firebaseBundle && firebaseUser
                      ? await getFirebaseIdToken(firebaseBundle).catch(() => null)
                      : null;
                  const fbApiKey = keys.firebaseConfig.apiKey.trim();
                  const res = await fetch(resolveBackendUrl('/api/website-builder/assist'), {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
                      ...(fbApiKey ? { 'X-Firebase-Api-Key': fbApiKey } : {}),
                    },
                    body: JSON.stringify({
                      action,
                      prompt: assistPrompt,
                      code,
                      filePath,
                      projectSummary,
                      provider: keys.aiProvider,
                      autoFallback: keys.autoFallback,
                      providerKeys: {
                        gemini: keys.geminiKey,
                        groq: keys.groqKey,
                        cerebras: keys.cerebrasKey,
                        deepseek: keys.deepseekKey,
                        openrouter: keys.openrouterKey,
                      },
                      ...(buildCustomAiKeysPayload()
                        ? { customApiKeys: buildCustomAiKeysPayload() }
                        : {}),
                      ...(idToken ? { firebaseIdToken: idToken } : {}),
                      ...(fbApiKey ? { firebaseApiKey: fbApiKey } : {}),
                    }),
                  });
                  const data = (await res.json().catch(() => ({}))) as {
                    ok?: boolean;
                    resultText?: string;
                    error?: string;
                    provider?: string;
                    model?: string;
                  };
                  if (!res.ok || !data.ok) {
                    return { ok: false, error: data.error || `HTTP ${res.status}` };
                  }
                  return {
                    ok: true,
                    resultText: data.resultText,
                    provider: data.provider,
                    model: data.model,
                  };
                } catch (err: unknown) {
                  return {
                    ok: false,
                    error: err instanceof Error ? err.message : 'Unable to reach AI assist endpoint.',
                  };
                }
              }}
              onTestDatabaseConnection={async ({ engine, connectionUrl }) => {
                const res = await fetch(resolveBackendUrl('/api/database/test-connection'), {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ engine, connectionUrl }),
                });
                const data = (await res.json().catch(() => ({}))) as {
                  ok?: boolean;
                  reachable?: boolean;
                  latencyMs?: number;
                  note?: string;
                };
                return {
                  ok: Boolean(data.ok),
                  reachable: Boolean(data.reachable),
                  latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : 0,
                  note: String(data.note || `HTTP ${res.status}`),
                };
              }}
              onTriggerHostingDeploy={async (target, bp) => {
                setFiles(bp.files);
                setProjectName(bp.tokens.appName);
                setPrompt(bp.prompt);
                setPreviewHtml(buildPreviewHtml(bp.files));
                if (target === 'netlify' || target === 'vercel') {
                  setDeployTargetProvider(target);
                  setActiveNav('Build & Export');
                  notify(
                    'info',
                    `${target === 'vercel' ? 'Vercel' : 'Netlify'} Config Ready`,
                    `Synced ${bp.tokens.appName} files and ${target === 'vercel' ? 'vercel.json' : 'netlify.toml'} into Build & Export.`
                  );
                } else {
                  const zipRes = await exportWebsiteFormatZip(
                    bp,
                    target === 'firebase-hosting' ? 'static-html' : 'full-stack-source',
                    true
                  );
                  notify(
                    zipRes.verified ? 'success' : 'warning',
                    `${target} Bundle Prepared`,
                    `Downloaded verified ${zipRes.filename} (${zipRes.entryCount} files) containing ${target === 'render' ? 'render.yaml' : target === 'firebase-hosting' ? 'firebase.json' : 'backend/server.js'}.`
                  );
                }
              }}
              onNotify={notify}
            />
          )}

          {activeNav === 'Android Builder' && (
            <AndroidBuilderView
              initialPrompt={prompt}
              initialProjectName={projectName}
              initialPackageId={resolvedCapacitorPackageId}
              githubToken={keys.githubToken}
              githubRepo={keys.githubRepo}
              githubBranch={githubBranch}
              artifactAuthContext={{
                firebaseApiKey: keys.firebaseConfig.apiKey.trim(),
                firebaseProjectId: keys.firebaseConfig.projectId.trim(),
              }}
              onOpenGitHubSettings={() => setActiveNav('GitHub')}
              onSyncToWorkspace={(nextFiles, nextName, nextPackageId, nextPrompt) => {
                setFiles(nextFiles);
                setProjectName(nextName);
                setCapacitorPackageId(nextPackageId);
                setPlatform('Android APK');
                setPrompt(nextPrompt);
                const firstKey =
                  nextFiles['www/index.html']
                    ? 'www/index.html'
                    : nextFiles['index.html']
                      ? 'index.html'
                      : Object.keys(nextFiles)[0] || 'index.html';
                setActiveFile(firstKey);
                if (nextFiles['www/index.html'] || nextFiles['index.html']) {
                  const previewCandidate: ProjectFiles = nextFiles['www/index.html']
                    ? {
                        'index.html': nextFiles['www/index.html'],
                        'style.css': nextFiles['www/style.css'] || '',
                        'script.js': nextFiles['www/script.js'] || '',
                      }
                    : nextFiles;
                  setPreviewHtml(buildPreviewHtml(previewCandidate));
                  setIframeKey((k) => k + 1);
                }
                setActiveNav('Code Editor');
                notify(
                  'success',
                  `${nextName} Synced`,
                  `Synced ${Object.keys(nextFiles).length} Android files (${nextPackageId}) into Code Editor & Build Center.`
                );
              }}
              onCallAndroidAiAssist={async ({
                action,
                framework,
                prompt: assistPrompt,
                code,
                filePath,
                projectSummary,
              }) => {
                try {
                  const idToken =
                    firebaseBundle && firebaseUser
                      ? await getFirebaseIdToken(firebaseBundle).catch(() => null)
                      : null;
                  const fbApiKey = keys.firebaseConfig.apiKey.trim();
                  const res = await fetch(resolveBackendUrl('/api/android-builder/assist'), {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
                      ...(fbApiKey ? { 'X-Firebase-Api-Key': fbApiKey } : {}),
                    },
                    body: JSON.stringify({
                      action,
                      framework,
                      prompt: assistPrompt,
                      code,
                      filePath,
                      projectSummary,
                      provider: keys.aiProvider,
                      autoFallback: keys.autoFallback,
                      providerKeys: {
                        gemini: keys.geminiKey,
                        groq: keys.groqKey,
                        cerebras: keys.cerebrasKey,
                        deepseek: keys.deepseekKey,
                        openrouter: keys.openrouterKey,
                      },
                      ...(buildCustomAiKeysPayload()
                        ? { customApiKeys: buildCustomAiKeysPayload() }
                        : {}),
                      ...(idToken ? { firebaseIdToken: idToken } : {}),
                      ...(fbApiKey ? { firebaseApiKey: fbApiKey } : {}),
                    }),
                  });
                  const data = (await res.json().catch(() => ({}))) as {
                    ok?: boolean;
                    resultText?: string;
                    error?: string;
                    provider?: string;
                    model?: string;
                  };
                  if (!res.ok || !data.ok) {
                    return { ok: false, error: data.error || `HTTP ${res.status}` };
                  }
                  return {
                    ok: true,
                    resultText: data.resultText,
                    provider: data.provider,
                    model: data.model,
                  };
                } catch (err: unknown) {
                  return {
                    ok: false,
                    error:
                      err instanceof Error
                        ? err.message
                        : 'Unable to reach Android AI assist endpoint.',
                  };
                }
              }}
              onTestDatabaseConnection={async ({ engine, connectionUrl }) => {
                const res = await fetch(resolveBackendUrl('/api/database/test-connection'), {
                  method: 'POST',
                  credentials: 'same-origin',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ engine, connectionUrl }),
                });
                const data = (await res.json().catch(() => ({}))) as {
                  ok?: boolean;
                  reachable?: boolean;
                  latencyMs?: number;
                  note?: string;
                };
                return {
                  ok: Boolean(data.ok),
                  reachable: Boolean(data.reachable),
                  latencyMs: typeof data.latencyMs === 'number' ? data.latencyMs : 0,
                  note: String(data.note || `HTTP ${res.status}`),
                };
              }}
            />
          )}

          {activeNav === 'Coding Engine' && <CodingEngineView onNotify={notify} />}

          {activeNav === 'Software Factory' && (
            <SoftwareFactoryView
              onBuildGeneratedApp={(p, plat, pr, title) => {
                const bp = generateWebsiteBlueprintFromPrompt({
                  prompt: p,
                  customAppName: title,
                });
                setPrompt(p);
                setPlatform(plat);
                setGeneratorPreset(pr);
                setProjectName(bp.tokens.appName);
                setFiles(bp.files);
                setActiveFile('index.html');
                setPreviewHtml(buildPreviewHtml(bp.files));
                setIframeKey((k) => k + 1);
                setActiveNav('Website Builder');
                notify(
                  'success',
                  `${bp.tokens.appName} Loaded`,
                  `Synthesized ${Object.keys(bp.files).length} full-stack files across ${bp.pages.length} pages and ${bp.tables.length} database tables.`
                );
              }}
            />
          )}

          {activeNav === 'Readiness Center' && (
            <ReadinessExportCenter
              files={files}
              appName={projectName.trim() || extractAppTitleFromFiles(files, 'NEXORA App')}
              packageId={resolvedCapacitorPackageId}
              platform={platform}
              prompt={prompt}
              aiProvider={keys.aiProvider}
              autoFallback={keys.autoFallback}
              aiHealth={aiHealth}
              configuredProviders={{
                gemini: isProviderConfigured('gemini', keys),
                groq: isProviderConfigured('groq', keys),
                cerebras: isProviderConfigured('cerebras', keys),
                deepseek: isProviderConfigured('deepseek', keys),
                openrouter: isProviderConfigured('openrouter', keys),
                puter: isProviderConfigured('puter', keys),
                pollinations: isProviderConfigured('pollinations', keys),
              }}
              backendDatabase={keys.backendDatabase}
              firebaseConfigured={firebaseConfigured}
              firebaseConnected={Boolean(firebaseBundle)}
              firebaseSignedIn={Boolean(firebaseUser)}
              supabaseConfigured={supabaseConfigured}
              supabaseHealth={supabaseHealth}
              githubToken={isAdminUser ? keys.githubToken : ''}
              githubRepo={keys.githubRepo}
              githubBranch={githubBranch}
              githubRepos={isAdminUser ? githubRepos : []}
              githubUser={isAdminUser ? githubUser : null}
              githubRateHealth={isAdminUser ? githubRateHealth : null}
              netlifyToken={isAdminUser ? keys.netlifyToken : ''}
              vercelToken={isAdminUser ? keys.vercelToken : ''}
              deployTargetProvider={deployTargetProvider}
              deployingLive={deployingLive}
              liveDeployResult={
                liveDeployResult
                  ? {
                      provider: liveDeployResult.provider,
                      liveUrl: liveDeployResult.liveUrl,
                      adminUrl: liveDeployResult.adminUrl,
                      deployedAt: liveDeployResult.deployedAt,
                    }
                  : null
              }
              liveQrDataUrl={liveQrDataUrl}
              serverFallbackStatus={serverFallbackStatus}
              onOpenSettings={openSettings}
              onOpenIconStudio={() => setIconStudioOpen(true)}
              onOpenGitHubView={() => setActiveNav('GitHub')}
              onSelectGitHubRepo={handleSelectGitHubRepo}
              onChangeGitHubBranch={setGithubBranch}
              onDeployLiveWebsite={handleDeployLiveWebsite}
              onRunHealthChecks={() => runLiveHealthChecks(true)}
              onInjectBackendSdk={handleInjectBackendIntoGeneratedApp}
              onSanitizeHttpsPaths={handleSanitizeHttpsPaths}
              onDownloadFile={downloadTextFile}
              onSaveToLocalDrive={handleSaveProjectToLocalDrive}
              localDriveSaving={localDriveSaving}
              localApiUrl={keys.localApiUrl}
              pythonApiUrl={keys.pythonApiUrl}
              onNotify={notify}
              isAdminUser={isAdminUser}
              onGetAdminAuthPayload={getAdminAuthPayload}
            />
          )}

          {activeNav === 'Admin Panel' && isAdminUser && firebaseUser && (
            <AdminPanelView
              currentUser={firebaseUser}
              users={adminUsers}
              masterConfig={masterConfig}
              serverFallbackStatus={serverFallbackStatus}
              analytics={adminAnalytics}
              recentErrors={adminRecentErrors}
              adminEmailsCsv={keys.adminEmails}
              loading={adminLoading}
              error={adminError}
              busyUid={adminBusyUid}
              savingMaster={savingMasterControls}
              onRefresh={loadAdminPanelData}
              onSwitchUserPlan={handleAdminSwitchUserPlan}
              onToggleUserBlock={handleAdminToggleUserBlock}
              onSaveMasterControls={handleAdminSaveMasterControls}
              onClearErrorLogs={handleAdminClearErrorLogs}
            />
          )}
        </main>
      </div>
        </>
      )}

      {/* Save Project to Cloud Modal */}
      {saveCloudModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSaveCloudModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-cloud-modal-title"
            className="w-full max-w-md bg-[#0b1128] border border-indigo-500/30 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Cloud className="w-4 h-4 text-blue-400" />
                <h2
                  id="save-cloud-modal-title"
                  className="font-display text-base font-semibold text-white"
                >
                  Save Project to Cloud
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSaveCloudModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {!firebaseUser ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-300">
                    Sign in to <span className="font-mono text-blue-300">{keys.firebaseConfig.projectId}</span> to save your project files to Cloud Firestore under your user ID.
                  </p>
                  {renderFirebaseAuthForm()}
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="cloud-project-name"
                      className="text-xs font-medium text-slate-200 block"
                    >
                      Project Name
                    </label>
                    <input
                      id="cloud-project-name"
                      type="text"
                      value={cloudSaveName}
                      onChange={(e) => setCloudSaveName(e.target.value)}
                      placeholder="My NEXORA App"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2 text-sm text-slate-100"
                    />
                  </div>

                  <div className="p-3 rounded-lg bg-[#060918] border border-indigo-500/20 text-xs text-slate-400 space-y-1 font-mono tabular-nums">
                    <div className="text-slate-300">
                      Account: {firebaseUser.email || firebaseUser.uid}
                    </div>
                    <div>
                      Files: {orderedFileNames.join(', ')} ({totalBundleStats.kb} KB)
                    </div>
                    <div>Target: {platform}</div>
                  </div>

                  {cloudProjectsError && (
                    <div className="p-3 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300">
                      {cloudProjectsError}
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSaveCloudModalOpen(false)}
                      className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                    {activeCloudProjectId && (
                      <button
                        type="button"
                        disabled={cloudSaving}
                        onClick={() => handleConfirmSaveToCloud(true)}
                        className="px-4 py-2 text-xs font-semibold text-slate-100 bg-[#131d42] hover:bg-indigo-600 border border-indigo-500/30 rounded-lg transition-colors cursor-pointer"
                      >
                        Save as New Copy
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cloudSaving}
                      onClick={() => handleConfirmSaveToCloud(false)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {cloudSaving
                        ? 'Saving...'
                        : activeCloudProjectId
                          ? 'Update Cloud Project'
                          : 'Save to Firestore'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Settings / API Keys Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-modal-title"
            className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#0b1128] border border-indigo-500/30 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between shrink-0">
              <div>
                <h2
                  id="settings-modal-title"
                  className="font-display text-base font-semibold text-white"
                >
                  {isAdminUser
                    ? 'Cloud AI Providers & Admin Settings'
                    : 'Cloud AI Providers & Workspace Settings'}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Zero-cost online AI routing with Puter.js &amp; Pollinations plus optional free-tier keys stored locally in your browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="p-6 space-y-5 overflow-y-auto">
              {/* Active Cloud Sources Summary */}
              <div className="p-3.5 rounded-xl bg-[#060918] border border-indigo-500/25 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-indigo-300" />
                    <span>Cloud-Only Multi-AI Status</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                        cloudVaultStatus === 'synced'
                          ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-300'
                          : cloudVaultStatus === 'syncing'
                            ? 'bg-blue-950/50 border-blue-500/35 text-blue-300'
                            : 'bg-[#0b1128] border-indigo-500/25 text-indigo-200'
                      }`}
                    >
                      {firebaseUser
                        ? cloudVaultStatus === 'synced'
                          ? 'Cloud Vault + IDB Synced'
                          : cloudVaultStatus === 'syncing'
                            ? 'Syncing Cloud Vault...'
                            : 'Cloud + IDB Backup Ready'
                        : 'IndexedDB Mirror Active'}
                    </span>
                    {isAdminUser && (
                      <span className="text-[11px] font-mono text-emerald-300">
                        {encryptedVault || sessionPinRef.current
                          ? 'Vault: PIN-Encrypted (AES-256-GCM)'
                          : browserKeystoreActive
                            ? 'Vault: Auto-Encrypted Keystore'
                            : hasAnySecretTokens(draftKeys)
                              ? sessionOnlySecretsWarning
                                ? 'Vault: IndexedDB + Cloud Mirror'
                                : 'Vault: Unencrypted Fallback'
                              : 'Vault: Ready'}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="text-slate-400">Online Sources:</span>
                  {(
                    [
                      { id: 'gemini', label: 'Gemini', active: serverEnvProviders.gemini },
                      { id: 'groq', label: 'Groq', active: serverEnvProviders.groq },
                      { id: 'cerebras', label: 'Cerebras', active: serverEnvProviders.cerebras },
                      { id: 'deepseek', label: 'DeepSeek', active: serverEnvProviders.deepseek },
                      { id: 'openrouter', label: 'OpenRouter', active: serverEnvProviders.openrouter },
                    ] as const
                  ).map((item) => (
                    <span
                      key={item.id}
                      className={`px-2 py-0.5 rounded border font-mono ${
                        item.active
                          ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-300'
                          : 'bg-[#0b1128] border-slate-700/60 text-slate-400'
                      }`}
                    >
                      {item.label} {item.active ? '.env' : 'Client'}
                    </span>
                  ))}
                  <span
                    className={`px-2 py-0.5 rounded border font-mono ${
                      draftKeys.puterEnabled
                        ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-300'
                        : 'bg-[#0b1128] border-slate-700/60 text-slate-500'
                    }`}
                  >
                    Puter.js {draftKeys.puterEnabled ? 'Zero-Key' : 'Off'}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border font-mono ${
                      draftKeys.pollinationsEnabled
                        ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-300'
                        : 'bg-[#0b1128] border-slate-700/60 text-slate-500'
                    }`}
                  >
                    Pollinations {draftKeys.pollinationsEnabled ? 'Zero-Key' : 'Off'}
                  </span>
                </div>
              </div>

              {/* Primary Provider & Smart Auto-Fallback */}
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Primary Cloud AI Provider
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {ALL_AI_PROVIDERS.map((prov) => (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => setDraftKeys((k) => ({ ...k, aiProvider: prov }))}
                        className={`px-2.5 py-1 rounded border text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          draftKeys.aiProvider === prov
                            ? 'bg-indigo-600/30 border-indigo-400 text-white'
                            : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {AI_PROVIDER_SHORT_LABELS[prov]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Smart Auto-Fallback Card */}
                <div className="p-3 rounded-xl bg-[#060918] border border-indigo-500/25 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Cloud Multi-Provider Auto-Fallback</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Skips unconfigured/disabled providers, switches automatically on HTTP 429 quota limits or 45s stalls, and falls back to Puter.js and Pollinations with zero API keys required.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={draftKeys.autoFallback}
                      onClick={() =>
                        setDraftKeys((k) => ({ ...k, autoFallback: !k.autoFallback }))
                      }
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        draftKeys.autoFallback
                          ? 'bg-emerald-600/25 border-emerald-400/50 text-emerald-200'
                          : 'bg-[#0b1128] border-indigo-500/25 text-slate-400'
                      }`}
                    >
                      {draftKeys.autoFallback ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  {draftKeys.autoFallback && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-500/15">
                      <label htmlFor="fallback-priority-select" className="text-[11px] text-slate-300">
                        Preferred Backup Provider
                      </label>
                      <select
                        id="fallback-priority-select"
                        value={draftKeys.fallbackProvider}
                        onChange={(e) =>
                          setDraftKeys((k) => ({
                            ...k,
                            fallbackProvider: e.target.value as AiProvider | 'auto',
                          }))
                        }
                        className="bg-[#0b1128] border border-indigo-500/25 rounded-md px-2.5 py-1 text-[11px] text-slate-100 focus:outline-none focus:border-blue-500"
                      >
                        <option value="auto">
                          Auto (Gemini → Groq → Cerebras → DeepSeek → OpenRouter → Puter.js → Pollinations)
                        </option>
                        {ALL_AI_PROVIDERS.filter((p) => p !== draftKeys.aiProvider).map((p) => (
                          <option key={p} value={p}>
                            Prefer {AI_PROVIDER_LABELS[p]} first
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Built-In Zero-Key Online AI Fallbacks */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">
                      Built-In Zero-Key Online Fallbacks (No API Key Required)
                    </span>
                    <span className="text-[11px] text-emerald-300 font-mono">100% Cloud</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Puter.js */}
                    <div className="p-3 rounded-xl bg-[#060918]/75 border border-indigo-500/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-100 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftKeys.puterEnabled}
                            onChange={(e) =>
                              setDraftKeys((k) => ({ ...k, puterEnabled: e.target.checked }))
                            }
                            className="rounded border-indigo-500/40 bg-[#060918] text-blue-600 focus:ring-blue-500"
                          />
                          <span>Puter.js AI</span>
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await checkPuterOnlineHealth();
                            setAiHealth((prev) => ({
                              ...prev,
                              puter: { ...res, checkedAt: Date.now() },
                            }));
                            notify(res.valid ? 'success' : 'warning', 'Puter.js Check', res.message);
                          }}
                          className="px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] text-indigo-200 cursor-pointer whitespace-nowrap"
                        >
                          Ping
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Browser SDK (`puter.ai.chat()`) via <span className="font-mono text-slate-300">js.puter.com/v2</span>. Zero keys required.
                      </div>
                      <div className="text-[11px] font-mono text-emerald-300">
                        {draftKeys.puterEnabled ? aiHealth.puter.message : 'Disabled by toggle'}
                      </div>
                    </div>

                    {/* Pollinations AI */}
                    <div className="p-3 rounded-xl bg-[#060918]/75 border border-indigo-500/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-100 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftKeys.pollinationsEnabled}
                            onChange={(e) =>
                              setDraftKeys((k) => ({
                                ...k,
                                pollinationsEnabled: e.target.checked,
                              }))
                            }
                            className="rounded border-indigo-500/40 bg-[#060918] text-blue-600 focus:ring-blue-500"
                          />
                          <span>Pollinations AI</span>
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await checkSingleAiProviderHealth(
                              'pollinations',
                              '',
                              DEFAULT_POLLINATIONS_MODEL,
                              false,
                              draftKeys.pollinationsEnabled
                            );
                            setAiHealth((prev) => ({
                              ...prev,
                              pollinations: { ...res, checkedAt: Date.now() },
                            }));
                            notify(
                              res.valid ? 'success' : 'warning',
                              'Pollinations Check',
                              res.message
                            );
                          }}
                          className="px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] text-indigo-200 cursor-pointer whitespace-nowrap"
                        >
                          Ping
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Direct REST inference via <span className="font-mono text-slate-300">text.pollinations.ai</span>. Zero keys required.
                      </div>
                      <div className="text-[11px] font-mono text-emerald-300">
                        {draftKeys.pollinationsEnabled
                          ? aiHealth.pollinations.message
                          : 'Disabled by toggle'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Optional Free-Tier Cloud API Keys (Stored Locally in Browser) */}
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">
                      Optional Free-Tier Cloud API Providers
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Saved locally in browser · Enable or disable individually
                    </span>
                  </div>

                  {/* Gemini + Groq */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Google Gemini */}
                    <div className="p-3 rounded-xl bg-[#060918]/70 border border-indigo-500/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftKeys.geminiEnabled}
                            onChange={(e) =>
                              setDraftKeys((k) => ({ ...k, geminiEnabled: e.target.checked }))
                            }
                            className="rounded border-indigo-500/40 bg-[#060918] text-blue-600 focus:ring-blue-500"
                          />
                          <span>Google Gemini</span>
                          {serverEnvProviders.gemini && (
                            <span className="text-[10px] font-mono text-emerald-300">Server .env</span>
                          )}
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handlePasteSecretField('gemini-key-input', 'Gemini API Key', (val) =>
                                setDraftKeys((k) => ({ ...k, geminiKey: val }))
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          >
                            <ClipboardPaste className="w-3 h-3" />
                            Paste
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopySecretField(
                                'gemini',
                                'gemini-key-input',
                                draftKeys.geminiKey,
                                'Gemini API Key'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          >
                            {copiedSecretField === 'gemini' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedSecretField === 'gemini' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                      <div className="relative">
                        <input
                          id="gemini-key-input"
                          type={showSecrets.gemini ? 'text' : 'password'}
                          value={draftKeys.geminiKey}
                          onChange={(e) =>
                            setDraftKeys((k) => ({ ...k, geminiKey: e.target.value }))
                          }
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={
                            serverEnvProviders.gemini
                              ? 'Using server .env key (optional override)'
                              : 'Optional AIza... (AI Studio free tier)'
                          }
                          className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3 pr-9 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecrets((s) => ({ ...s, gemini: !s.gemini }))}
                          aria-label="Toggle Gemini key visibility"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          {showSecrets.gemini ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <select
                        id="gemini-model-select"
                        value={
                          GEMINI_PRESET_MODELS.some((m) => m.id === draftKeys.geminiModel.trim())
                            ? draftKeys.geminiModel.trim()
                            : '__custom__'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val !== '__custom__') {
                            setDraftKeys((k) => ({ ...k, geminiModel: val }));
                          }
                        }}
                        className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      >
                        {GEMINI_PRESET_MODELS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                        <option value="__custom__">Custom model...</option>
                      </select>
                      <input
                        id="gemini-model-input"
                        type="text"
                        value={draftKeys.geminiModel}
                        onChange={(e) =>
                          setDraftKeys((k) => ({ ...k, geminiModel: e.target.value }))
                        }
                        spellCheck={false}
                        placeholder={DEFAULT_GEMINI_MODEL}
                        aria-label="Gemini model slug"
                        className="w-full bg-[#060918] border border-indigo-500/20 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 placeholder:text-slate-600"
                      />
                    </div>

                    {/* Groq Cloud */}
                    <div className="p-3 rounded-xl bg-[#060918]/70 border border-indigo-500/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftKeys.groqEnabled}
                            onChange={(e) =>
                              setDraftKeys((k) => ({ ...k, groqEnabled: e.target.checked }))
                            }
                            className="rounded border-indigo-500/40 bg-[#060918] text-blue-600 focus:ring-blue-500"
                          />
                          <span>Groq Cloud</span>
                          {serverEnvProviders.groq && (
                            <span className="text-[10px] font-mono text-emerald-300">Server .env</span>
                          )}
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handlePasteSecretField('groq-key-input', 'Groq API Key', (val) =>
                                setDraftKeys((k) => ({ ...k, groqKey: val }))
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          >
                            <ClipboardPaste className="w-3 h-3" />
                            Paste
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopySecretField(
                                'groq',
                                'groq-key-input',
                                draftKeys.groqKey,
                                'Groq API Key'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          >
                            {copiedSecretField === 'groq' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedSecretField === 'groq' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                      <div className="relative">
                        <input
                          id="groq-key-input"
                          type={showSecrets.groq ? 'text' : 'password'}
                          value={draftKeys.groqKey}
                          onChange={(e) =>
                            setDraftKeys((k) => ({ ...k, groqKey: e.target.value }))
                          }
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={
                            serverEnvProviders.groq
                              ? 'Using server .env key (optional override)'
                              : 'Optional gsk_... (console.groq.com)'
                          }
                          className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3 pr-9 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecrets((s) => ({ ...s, groq: !s.groq }))}
                          aria-label="Toggle Groq key visibility"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          {showSecrets.groq ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <select
                        id="groq-model-select"
                        value={
                          GROQ_PRESET_MODELS.some((m) => m.id === draftKeys.groqModel.trim())
                            ? draftKeys.groqModel.trim()
                            : '__custom__'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val !== '__custom__') {
                            setDraftKeys((k) => ({ ...k, groqModel: val }));
                          }
                        }}
                        className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      >
                        {GROQ_PRESET_MODELS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                        <option value="__custom__">Custom model...</option>
                      </select>
                      <input
                        id="groq-model-input"
                        type="text"
                        value={draftKeys.groqModel}
                        onChange={(e) =>
                          setDraftKeys((k) => ({ ...k, groqModel: e.target.value }))
                        }
                        spellCheck={false}
                        placeholder={DEFAULT_GROQ_MODEL}
                        aria-label="Groq model slug"
                        className="w-full bg-[#060918] border border-indigo-500/20 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 placeholder:text-slate-600"
                      />
                    </div>
                  </div>

                  {/* Cerebras + OpenRouter */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Cerebras Inference */}
                    <div className="p-3 rounded-xl bg-[#060918]/70 border border-indigo-500/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftKeys.cerebrasEnabled}
                            onChange={(e) =>
                              setDraftKeys((k) => ({ ...k, cerebrasEnabled: e.target.checked }))
                            }
                            className="rounded border-indigo-500/40 bg-[#060918] text-blue-600 focus:ring-blue-500"
                          />
                          <span>Cerebras</span>
                          {serverEnvProviders.cerebras && (
                            <span className="text-[10px] font-mono text-emerald-300">Server .env</span>
                          )}
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handlePasteSecretField(
                                'cerebras-key-input',
                                'Cerebras API Key',
                                (val) => setDraftKeys((k) => ({ ...k, cerebrasKey: val }))
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          >
                            <ClipboardPaste className="w-3 h-3" />
                            Paste
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopySecretField(
                                'cerebras',
                                'cerebras-key-input',
                                draftKeys.cerebrasKey,
                                'Cerebras API Key'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          >
                            {copiedSecretField === 'cerebras' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedSecretField === 'cerebras' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                      <div className="relative">
                        <input
                          id="cerebras-key-input"
                          type={showSecrets.cerebras ? 'text' : 'password'}
                          value={draftKeys.cerebrasKey}
                          onChange={(e) =>
                            setDraftKeys((k) => ({ ...k, cerebrasKey: e.target.value }))
                          }
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={
                            serverEnvProviders.cerebras
                              ? 'Using server .env key (optional override)'
                              : 'Optional csk-... (cloud.cerebras.ai)'
                          }
                          className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3 pr-9 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowSecrets((s) => ({ ...s, cerebras: !s.cerebras }))
                          }
                          aria-label="Toggle Cerebras key visibility"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          {showSecrets.cerebras ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <select
                        id="cerebras-model-select"
                        value={
                          CEREBRAS_PRESET_MODELS.some((m) => m.id === draftKeys.cerebrasModel.trim())
                            ? draftKeys.cerebrasModel.trim()
                            : '__custom__'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val !== '__custom__') {
                            setDraftKeys((k) => ({ ...k, cerebrasModel: val }));
                          }
                        }}
                        className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      >
                        {CEREBRAS_PRESET_MODELS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                        <option value="__custom__">Custom model...</option>
                      </select>
                      <input
                        id="cerebras-model-input"
                        type="text"
                        value={draftKeys.cerebrasModel}
                        onChange={(e) =>
                          setDraftKeys((k) => ({ ...k, cerebrasModel: e.target.value }))
                        }
                        spellCheck={false}
                        placeholder={DEFAULT_CEREBRAS_MODEL}
                        aria-label="Cerebras model slug"
                        className="w-full bg-[#060918] border border-indigo-500/20 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 placeholder:text-slate-600"
                      />
                    </div>

                    {/* OpenRouter (:free Models) */}
                    <div className="p-3 rounded-xl bg-[#060918]/70 border border-indigo-500/20 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draftKeys.openrouterEnabled}
                            onChange={(e) =>
                              setDraftKeys((k) => ({
                                ...k,
                                openrouterEnabled: e.target.checked,
                              }))
                            }
                            className="rounded border-indigo-500/40 bg-[#060918] text-blue-600 focus:ring-blue-500"
                          />
                          <span>OpenRouter (:free)</span>
                          {serverEnvProviders.openrouter && (
                            <span className="text-[10px] font-mono text-emerald-300">Server .env</span>
                          )}
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              handlePasteSecretField(
                                'openrouter-key-input',
                                'OpenRouter API Key',
                                (val) => setDraftKeys((k) => ({ ...k, openrouterKey: val }))
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          >
                            <ClipboardPaste className="w-3 h-3" />
                            Paste
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopySecretField(
                                'openrouter',
                                'openrouter-key-input',
                                draftKeys.openrouterKey,
                                'OpenRouter API Key'
                              )
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          >
                            {copiedSecretField === 'openrouter' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            {copiedSecretField === 'openrouter' ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                      <div className="relative">
                        <input
                          id="openrouter-key-input"
                          type={showSecrets.openrouter ? 'text' : 'password'}
                          value={draftKeys.openrouterKey}
                          onChange={(e) =>
                            setDraftKeys((k) => ({ ...k, openrouterKey: e.target.value }))
                          }
                          autoComplete="off"
                          spellCheck={false}
                          placeholder={
                            serverEnvProviders.openrouter
                              ? 'Using server .env key (optional override)'
                              : 'Optional sk-or-v1-... (:free tier)'
                          }
                          className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3 pr-9 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setShowSecrets((s) => ({ ...s, openrouter: !s.openrouter }))
                          }
                          aria-label="Toggle OpenRouter key visibility"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                        >
                          {showSecrets.openrouter ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <select
                        id="openrouter-model-select"
                        value={
                          OPENROUTER_PRESET_MODELS.some(
                            (m) => m.id === draftKeys.openrouterModel.trim()
                          )
                            ? draftKeys.openrouterModel.trim()
                            : '__custom__'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val !== '__custom__') {
                            setDraftKeys((k) => ({ ...k, openrouterModel: val }));
                          }
                        }}
                        className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      >
                        {OPENROUTER_PRESET_MODELS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                        <option value="__custom__">Custom :free model...</option>
                      </select>
                      <input
                        id="openrouter-model-input"
                        type="text"
                        value={draftKeys.openrouterModel}
                        onChange={(e) =>
                          setDraftKeys((k) => ({ ...k, openrouterModel: e.target.value }))
                        }
                        spellCheck={false}
                        placeholder={DEFAULT_OPENROUTER_MODEL}
                        aria-label="OpenRouter model slug"
                        className="w-full bg-[#060918] border border-indigo-500/20 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 placeholder:text-slate-600"
                      />
                    </div>
                  </div>

                  {/* DeepSeek API (Direct) */}
                  <div className="p-3 rounded-xl bg-[#060918]/70 border border-indigo-500/25 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-200 flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftKeys.deepseekEnabled}
                          onChange={(e) =>
                            setDraftKeys((k) => ({
                              ...k,
                              deepseekEnabled: e.target.checked,
                            }))
                          }
                          className="rounded border-indigo-500/40 bg-[#060918] text-blue-600 focus:ring-blue-500"
                        />
                        <span>DeepSeek API (Direct)</span>
                        {serverEnvProviders.deepseek && (
                          <span className="text-[10px] font-mono text-emerald-300">Server .env</span>
                        )}
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await checkSingleAiProviderHealth(
                              'deepseek',
                              draftKeys.deepseekKey,
                              draftKeys.deepseekModel,
                              serverEnvProviders.deepseek,
                              draftKeys.deepseekEnabled
                            );
                            setAiHealth((prev) => ({
                              ...prev,
                              deepseek: { ...res, checkedAt: Date.now() },
                            }));
                            notify(
                              res.valid ? 'success' : 'warning',
                              'DeepSeek Key Check',
                              res.message
                            );
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-medium text-emerald-200 whitespace-nowrap cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Test
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handlePasteSecretField(
                              'deepseek-key-input',
                              'DeepSeek API Key',
                              (val) => setDraftKeys((k) => ({ ...k, deepseekKey: val }))
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                        >
                          <ClipboardPaste className="w-3 h-3" />
                          Paste
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopySecretField(
                              'deepseek',
                              'deepseek-key-input',
                              draftKeys.deepseekKey,
                              'DeepSeek API Key'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                        >
                          {copiedSecretField === 'deepseek' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedSecretField === 'deepseek' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <div className="relative">
                      <input
                        id="deepseek-key-input"
                        type={showSecrets.deepseek ? 'text' : 'password'}
                        value={draftKeys.deepseekKey}
                        onChange={(e) =>
                          setDraftKeys((k) => ({ ...k, deepseekKey: e.target.value }))
                        }
                        autoComplete="off"
                        spellCheck={false}
                        placeholder={
                          serverEnvProviders.deepseek
                            ? 'Using server .env key (optional override)'
                            : 'Optional sk-... (platform.deepseek.com)'
                        }
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3 pr-9 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setShowSecrets((s) => ({ ...s, deepseek: !s.deepseek }))
                        }
                        aria-label="Toggle DeepSeek key visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        {showSecrets.deepseek ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <select
                        id="deepseek-model-select"
                        value={
                          DEEPSEEK_PRESET_MODELS.some(
                            (m) => m.id === draftKeys.deepseekModel.trim()
                          )
                            ? draftKeys.deepseekModel.trim()
                            : '__custom__'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val !== '__custom__') {
                            setDraftKeys((k) => ({ ...k, deepseekModel: val }));
                          }
                        }}
                        className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100"
                      >
                        {DEEPSEEK_PRESET_MODELS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                        <option value="__custom__">Custom model...</option>
                      </select>
                      <input
                        id="deepseek-model-input"
                        type="text"
                        value={draftKeys.deepseekModel}
                        onChange={(e) =>
                          setDraftKeys((k) => ({ ...k, deepseekModel: e.target.value }))
                        }
                        spellCheck={false}
                        placeholder={DEFAULT_DEEPSEEK_MODEL}
                        aria-label="DeepSeek model slug"
                        className="w-full bg-[#060918] border border-indigo-500/20 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 placeholder:text-slate-600"
                      />
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  All keys auto-backup across <span className="font-mono text-slate-300">localStorage</span>, <span className="font-mono text-slate-300">IndexedDB</span>, and your encrypted <span className="font-mono text-slate-300">Firebase Cloud Vault</span> so updates never wipe them.
                </p>
              </div>

              {/* Unlimited API Keys, Custom Endpoints & Lossless Backup */}
              <div className="p-4 rounded-xl bg-[#060918] border border-indigo-500/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Unlimited API Keys &amp; Custom Endpoints</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono text-emerald-300">
                        {draftKeys.customApiKeys.length} added
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Add unlimited extra keys for Gemini, Groq, Cerebras, DeepSeek, OpenRouter, custom OpenAI-compatible AI APIs, or external service keys.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportKeysBackup}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0b1128] hover:bg-[#131d42] border border-indigo-500/25 text-[11px] text-slate-200 cursor-pointer"
                    >
                      <Download className="w-3 h-3 text-blue-400" />
                      <span>Export JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => keysImportInputRef.current?.click()}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0b1128] hover:bg-[#131d42] border border-indigo-500/25 text-[11px] text-slate-200 cursor-pointer"
                    >
                      <Upload className="w-3 h-3 text-emerald-400" />
                      <span>Import JSON</span>
                    </button>
                    <input
                      ref={keysImportInputRef}
                      type="file"
                      accept="application/json,.json"
                      onChange={handleImportKeysBackupFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAddCustomKeyForm((v) => !v)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Key</span>
                    </button>
                  </div>
                </div>

                {showAddCustomKeyForm && (
                  <div className="p-3.5 rounded-lg bg-[#0b1128] border border-blue-500/35 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label htmlFor="custom-key-name-input" className="text-[11px] text-slate-300">
                          Key Name / Label
                        </label>
                        <input
                          id="custom-key-name-input"
                          type="text"
                          value={newCustomKeyName}
                          onChange={(e) => setNewCustomKeyName(e.target.value)}
                          placeholder="e.g. Gemini Backup #2 or OpenAI GPT"
                          className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="custom-key-provider-select" className="text-[11px] text-slate-300">
                          Provider / Type
                        </label>
                        <select
                          id="custom-key-provider-select"
                          value={newCustomKeyProvider}
                          onChange={(e) =>
                            setNewCustomKeyProvider(e.target.value as CustomApiKeyProviderType)
                          }
                          className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                        >
                          <option value="gemini">Google Gemini (Extra / Rotation Key)</option>
                          <option value="groq">Groq (Extra / Rotation Key)</option>
                          <option value="cerebras">Cerebras (Extra / Rotation Key)</option>
                          <option value="deepseek">DeepSeek (Extra / Rotation Key)</option>
                          <option value="openrouter">OpenRouter (Extra / Rotation Key)</option>
                          <option value="openai-compatible">
                            Custom OpenAI-Compatible Endpoint (OpenAI, Together, Mistral...)
                          </option>
                          <option value="custom-service">Other App / Service API Key</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="custom-key-secret-input" className="text-[11px] text-slate-300">
                        API Key Value
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="custom-key-secret-input"
                          type="password"
                          value={newCustomKeyValue}
                          onChange={(e) => setNewCustomKeyValue(e.target.value)}
                          placeholder="Paste your API key here..."
                          autoComplete="off"
                          spellCheck={false}
                          className="flex-1 bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handlePasteSecretField('custom-key-secret-input', 'Custom API Key', (val) =>
                              setNewCustomKeyValue(val)
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#060918] hover:bg-[#131d42] border border-indigo-500/25 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5" />
                          <span>Paste</span>
                        </button>
                      </div>
                    </div>

                    {newCustomKeyProvider === 'openai-compatible' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="space-y-1">
                          <label htmlFor="custom-key-endpoint-input" className="text-[11px] text-slate-300">
                            HTTPS Base URL
                          </label>
                          <input
                            id="custom-key-endpoint-input"
                            type="url"
                            value={newCustomKeyEndpoint}
                            onChange={(e) => setNewCustomKeyEndpoint(e.target.value)}
                            placeholder="https://api.openai.com/v1"
                            spellCheck={false}
                            className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                          />
                        </div>
                        <div className="space-y-1">
                          <label htmlFor="custom-key-model-input" className="text-[11px] text-slate-300">
                            Model ID
                          </label>
                          <input
                            id="custom-key-model-input"
                            type="text"
                            value={newCustomKeyModel}
                            onChange={(e) => setNewCustomKeyModel(e.target.value)}
                            placeholder="gpt-4o-mini"
                            spellCheck={false}
                            className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                          />
                        </div>
                      </div>
                    )}

                    {newCustomKeyProvider !== 'openai-compatible' &&
                      newCustomKeyProvider !== 'custom-service' && (
                        <div className="space-y-1">
                          <label htmlFor="custom-key-override-model" className="text-[11px] text-slate-300">
                            Optional Model Override (leave blank for provider default)
                          </label>
                          <input
                            id="custom-key-override-model"
                            type="text"
                            value={newCustomKeyModel}
                            onChange={(e) => setNewCustomKeyModel(e.target.value)}
                            placeholder="Optional model ID..."
                            spellCheck={false}
                            className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                          />
                        </div>
                      )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      {newCustomKeyProvider !== 'custom-service' ? (
                        <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={newCustomKeyUseFallback}
                            onChange={(e) => setNewCustomKeyUseFallback(e.target.checked)}
                            className="rounded border-indigo-500/40 bg-[#060918] text-blue-500 focus:ring-blue-500"
                          />
                          <span>Use automatically in AI generation &amp; fallback rotation</span>
                        </label>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Stored securely for your external service integration
                        </span>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddCustomKeyForm(false)}
                          className="px-3 py-1.5 rounded-lg bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-[11px] text-slate-300 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleAddCustomApiKey}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-semibold text-white cursor-pointer"
                        >
                          Save Key Permanently
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {draftKeys.customApiKeys.length === 0 ? (
                  <div className="px-3 py-2.5 rounded-lg bg-[#0b1128]/70 border border-dashed border-indigo-500/25 text-[11px] text-slate-400">
                    No extra keys added yet. Click <span className="text-slate-200 font-semibold">+ Add Key</span> anytime to add unlimited backup keys or custom endpoints.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {draftKeys.customApiKeys.map((entry) => {
                      const revealed = Boolean(customKeyVisibility[entry.id]);
                      const testInfo = customKeyTestStatus[entry.id];
                      return (
                        <div
                          key={entry.id}
                          className="p-2.5 rounded-lg bg-[#0b1128] border border-indigo-500/20 flex flex-col gap-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="text-xs font-semibold text-white truncate max-w-[180px]">
                                {entry.name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 border border-indigo-400/25 text-[10px] font-mono text-indigo-200">
                                {entry.providerType}
                              </span>
                              {entry.model && (
                                <span className="px-1.5 py-0.5 rounded bg-[#060918] border border-slate-700 text-[10px] font-mono text-slate-300">
                                  {entry.model}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {entry.providerType !== 'custom-service' && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleCustomKeyFallback(entry.id)}
                                  className={`px-2 py-0.5 rounded border text-[10px] font-medium cursor-pointer ${
                                    entry.useForAiFallback
                                      ? 'bg-blue-500/15 border-blue-400/35 text-blue-200'
                                      : 'bg-[#060918] border-slate-700 text-slate-400'
                                  }`}
                                >
                                  {entry.useForAiFallback ? 'Auto-Rotate On' : 'Manual Only'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleToggleCustomKeyEnabled(entry.id)}
                                className={`px-2 py-0.5 rounded border text-[10px] font-medium cursor-pointer ${
                                  entry.enabled
                                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                    : 'bg-slate-800/70 border-slate-700 text-slate-400'
                                }`}
                              >
                                {entry.enabled ? 'Active' : 'Paused'}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleTestCustomApiKey(entry)}
                                disabled={testInfo?.status === 'checking'}
                                className="px-2 py-0.5 rounded bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/30 text-[10px] text-indigo-100 cursor-pointer disabled:opacity-60"
                              >
                                {testInfo?.status === 'checking' ? 'Testing...' : 'Test'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCustomApiKey(entry.id)}
                                title="Remove API key"
                                className="p-1 rounded bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/25 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <span className="truncate text-slate-300 bg-[#060918] border border-indigo-500/15 rounded px-2 py-0.5 max-w-[260px]">
                                {revealed
                                  ? entry.apiKey
                                  : `${entry.apiKey.slice(0, 6)}••••••••${entry.apiKey.slice(-4)}`}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomKeyVisibility((prev) => ({
                                    ...prev,
                                    [entry.id]: !prev[entry.id],
                                  }))
                                }
                                title={revealed ? 'Hide key' : 'Show key'}
                                className="p-1 rounded bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 cursor-pointer"
                              >
                                {revealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopySecretField(
                                    `custom-${entry.id}`,
                                    `custom-key-${entry.id}`,
                                    entry.apiKey,
                                    entry.name
                                  )
                                }
                                title="Copy key"
                                className="p-1 rounded bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 text-slate-300 cursor-pointer"
                              >
                                {copiedSecretField === `custom-${entry.id}` ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                            {entry.endpointUrl && (
                              <span className="text-[10px] text-slate-400 truncate max-w-[220px]">
                                {entry.endpointUrl}
                              </span>
                            )}
                          </div>

                          {testInfo && (
                            <div
                              className={`text-[10px] font-mono px-2 py-1 rounded border ${
                                testInfo.status === 'valid'
                                  ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                                  : testInfo.status === 'checking'
                                    ? 'bg-blue-950/40 border-blue-500/30 text-blue-300'
                                    : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
                              }`}
                            >
                              {testInfo.message}
                              {typeof testInfo.latencyMs === 'number' ? ` (${testInfo.latencyMs}ms)` : ''}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Environment-Aware Backend & API Connection (localhost + HTTPS) */}
              {(() => {
                const draftEnvResolution = resolveEnvironmentAwareApiUrl({
                  localUrl: draftKeys.localApiUrl,
                  httpsUrl: draftKeys.pythonApiUrl,
                  runtimeIsHttpsRemote: runtimeIsHttpsHost,
                });
                return (
                  <div className="p-3.5 rounded-xl bg-[#060918] border border-indigo-500/25 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                          <Server className="w-3.5 h-3.5 text-blue-400" />
                          <span>Environment-Aware Backend &amp; API Base URL (localhost + HTTPS)</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Uses Local Dev URL on <span className="font-mono text-slate-300">localhost</span> / <span className="font-mono text-slate-300">127.0.0.1</span> and enforces <span className="font-mono text-slate-300">https://</span> (or safe simulated fallback) on live HTTPS deployments.
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-mono whitespace-nowrap ${
                          runtimeIsHttpsHost
                            ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-300'
                            : 'bg-blue-950/50 border-blue-500/35 text-blue-300'
                        }`}
                      >
                        Runtime: {runtimeIsHttpsHost ? 'Live HTTPS Host' : 'Localhost Dev'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="settings-local-api-url" className="text-xs text-slate-300">
                          Local Dev Base URL (localhost / 127.0.0.1)
                        </label>
                        <input
                          id="settings-local-api-url"
                          type="url"
                          value={draftKeys.localApiUrl}
                          onChange={(e) =>
                            setDraftKeys((k) => ({ ...k, localApiUrl: e.target.value }))
                          }
                          spellCheck={false}
                          placeholder="http://localhost:8000"
                          className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="settings-https-api-url" className="text-xs text-slate-300">
                          Live HTTPS Base URL (Production Deployments)
                        </label>
                        <input
                          id="settings-https-api-url"
                          type="url"
                          value={draftKeys.pythonApiUrl}
                          onChange={(e) =>
                            setDraftKeys((k) => ({ ...k, pythonApiUrl: e.target.value }))
                          }
                          spellCheck={false}
                          placeholder="https://api.yourdomain.com (optional)"
                          className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                      <span className="font-mono text-slate-300 truncate max-w-full">
                        {draftEnvResolution.reason}
                      </span>
                      <button
                        type="button"
                        disabled={pythonHealthTesting}
                        onClick={() =>
                          void handleTestPythonApiConnection({
                            localUrl: draftKeys.localApiUrl,
                            httpsUrl: draftKeys.pythonApiUrl,
                          })
                        }
                        className="px-2.5 py-1 rounded bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/35 text-indigo-100 font-medium whitespace-nowrap cursor-pointer disabled:opacity-60"
                      >
                        {pythonHealthTesting ? 'Checking...' : 'Test Connection'}
                      </button>
                    </div>

                    {pythonHealthNote && (
                      <div className="text-[11px] font-mono text-emerald-200 bg-[#0b1128] border border-indigo-500/20 rounded-lg px-3 py-1.5">
                        {pythonHealthNote}
                      </div>
                    )}
                  </div>
                );
              })()}

              {!isAdminUser ? (
                <>
                  {/* Read-Only Platform Integration Status */}
                  <div className="space-y-3 pt-3 border-t border-indigo-500/15">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Platform Integration Status</span>
                      </span>
                      <span className="text-[11px] text-slate-400">Managed by Admin</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[
                        {
                          label: 'Zero-Key Cloud Fallbacks',
                          status:
                            draftKeys.puterEnabled || draftKeys.pollinationsEnabled
                              ? 'Puter.js / Pollinations Ready'
                              : 'Disabled',
                          active: draftKeys.puterEnabled || draftKeys.pollinationsEnabled,
                        },
                        {
                          label: 'Firebase Cloud & Auth',
                          status: firebaseConfigured ? 'Configured' : 'Not Configured',
                          active: firebaseConfigured,
                        },
                        {
                          label: 'Supabase Database',
                          status: supabaseConfigured ? 'Configured' : 'Not Configured',
                          active: supabaseConfigured,
                        },
                        {
                          label: 'GitHub Repository Sync',
                          status: 'Administrator Controlled',
                          active: Boolean(githubUser),
                        },
                      ].map((row) => (
                        <div
                          key={row.label}
                          className="px-3.5 py-2.5 rounded-lg bg-[#060918] border border-indigo-500/20 flex items-center justify-between gap-2"
                        >
                          <span className="text-xs text-slate-300">{row.label}</span>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded border ${
                              row.active
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-[#0b1128] border-indigo-500/20 text-slate-400'
                            }`}
                          >
                            {row.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-indigo-500/20 flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={handleClearSettings}
                      className="px-3.5 py-2 text-xs font-medium text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      Reset Cloud AI Keys
                    </button>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(false)}
                        className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
                      >
                        Save Cloud AI Settings
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>

              {/* Firebase Web Config */}
              <div className="space-y-3 pt-3 border-t border-indigo-500/15">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Firebase Web Config (v10 Modular SDK)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPasteBox((v) => !v)}
                    className="text-[11px] text-blue-400 hover:underline cursor-pointer"
                  >
                    {showPasteBox ? 'Hide Paste Importer' : 'Paste JSON / SDK Snippet'}
                  </button>
                </div>

                {showPasteBox && (
                  <div className="p-3 rounded-lg bg-[#060918] border border-indigo-500/25 space-y-2">
                    <textarea
                      id="firebase-paste-textarea"
                      value={firebasePasteRaw}
                      onChange={(e) => setFirebasePasteRaw(e.target.value)}
                      rows={4}
                      placeholder={'Paste Firebase config object:\n{\n  "apiKey": "...",\n  "authDomain": "...",\n  "projectId": "...",\n  "appId": "..."\n}'}
                      className="w-full bg-[#080d22] border border-indigo-500/20 rounded p-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleParseFirebasePaste}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
                      >
                        Apply Pasted Config
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handlePasteSecretField(
                            'firebase-paste-textarea',
                            'Firebase Config',
                            (val) => setFirebasePasteRaw(val)
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 rounded-md cursor-pointer"
                      >
                        <ClipboardPaste className="w-3.5 h-3.5" />
                        Paste from Clipboard
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="fb-apikey" className="text-xs text-slate-300">
                        apiKey
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handlePasteSecretField('fb-apikey', 'Firebase apiKey', (val) =>
                              setDraftKeys((k) => ({
                                ...k,
                                firebaseConfig: { ...k.firebaseConfig, apiKey: val },
                              }))
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          title="Paste Firebase apiKey from clipboard"
                        >
                          <ClipboardPaste className="w-3 h-3" />
                          Paste
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopySecretField(
                              'firebase',
                              'fb-apikey',
                              draftKeys.firebaseConfig.apiKey,
                              'Firebase apiKey'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          title="Copy Firebase apiKey"
                        >
                          {copiedSecretField === 'firebase' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedSecretField === 'firebase' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <div className="relative">
                      <input
                        id="fb-apikey"
                        type={showSecrets.firebase ? 'text' : 'password'}
                        value={draftKeys.firebaseConfig.apiKey}
                        onChange={(e) =>
                          setDraftKeys((k) => ({
                            ...k,
                            firebaseConfig: { ...k.firebaseConfig, apiKey: e.target.value },
                          }))
                        }
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="AIza..."
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3 pr-9 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecrets((s) => ({ ...s, firebase: !s.firebase }))}
                        aria-label="Toggle Firebase API key visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        {showSecrets.firebase ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="fb-projectid" className="text-xs text-slate-300">
                      projectId
                    </label>
                    <input
                      id="fb-projectid"
                      type="text"
                      value={draftKeys.firebaseConfig.projectId}
                      onChange={(e) =>
                        setDraftKeys((k) => ({
                          ...k,
                          firebaseConfig: { ...k.firebaseConfig, projectId: e.target.value },
                        }))
                      }
                      placeholder="my-firebase-project"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="fb-authdomain" className="text-xs text-slate-300">
                      authDomain
                    </label>
                    <input
                      id="fb-authdomain"
                      type="text"
                      value={draftKeys.firebaseConfig.authDomain}
                      onChange={(e) =>
                        setDraftKeys((k) => ({
                          ...k,
                          firebaseConfig: { ...k.firebaseConfig, authDomain: e.target.value },
                        }))
                      }
                      placeholder="my-project.firebaseapp.com"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="fb-appid" className="text-xs text-slate-300">
                      appId
                    </label>
                    <input
                      id="fb-appid"
                      type="text"
                      value={draftKeys.firebaseConfig.appId}
                      onChange={(e) =>
                        setDraftKeys((k) => ({
                          ...k,
                          firebaseConfig: { ...k.firebaseConfig, appId: e.target.value },
                        }))
                      }
                      placeholder="1:123456:web:abcdef"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="fb-bucket" className="text-xs text-slate-300">
                      storageBucket
                    </label>
                    <input
                      id="fb-bucket"
                      type="text"
                      value={draftKeys.firebaseConfig.storageBucket}
                      onChange={(e) =>
                        setDraftKeys((k) => ({
                          ...k,
                          firebaseConfig: {
                            ...k.firebaseConfig,
                            storageBucket: e.target.value,
                          },
                        }))
                      }
                      placeholder="my-project.appspot.com"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="fb-sender" className="text-xs text-slate-300">
                      messagingSenderId
                    </label>
                    <input
                      id="fb-sender"
                      type="text"
                      value={draftKeys.firebaseConfig.messagingSenderId}
                      onChange={(e) =>
                        setDraftKeys((k) => ({
                          ...k,
                          firebaseConfig: {
                            ...k.firebaseConfig,
                            messagingSenderId: e.target.value,
                          },
                        }))
                      }
                      placeholder="1234567890"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label htmlFor="fb-dbid" className="text-xs text-slate-300">
                      firestoreDatabaseId (optional / provisioned Enterprise DB ID)
                    </label>
                    <input
                      id="fb-dbid"
                      type="text"
                      value={draftKeys.firebaseConfig.firestoreDatabaseId || ''}
                      onChange={(e) =>
                        setDraftKeys((k) => ({
                          ...k,
                          firebaseConfig: {
                            ...k.firebaseConfig,
                            firestoreDatabaseId: e.target.value,
                          },
                        }))
                      }
                      placeholder="(default) or ai-studio-..."
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="rbac-admin-emails-input" className="text-xs text-slate-300 flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-amber-400" />
                      <span>Admin Email Allowlist (RBAC)</span>
                    </label>
                    <span className="text-[11px] text-slate-400">
                      Reveals 👑 Admin Panel when signed in
                    </span>
                  </div>
                  <input
                    id="rbac-admin-emails-input"
                    type="text"
                    value={draftKeys.adminEmails}
                    onChange={(e) =>
                      setDraftKeys((k) => ({ ...k, adminEmails: e.target.value }))
                    }
                    placeholder="admin@yourdomain.com, second-admin@yourdomain.com"
                    className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                  />
                </div>
              </div>

              {/* Supabase Project Config */}
              <div className="space-y-3 pt-3 border-t border-indigo-500/15">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Supabase Project Config (@supabase/supabase-js v2)
                  </span>
                  <span className="text-[11px] text-slate-400">Auth + Postgres Database</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="supabase-url-input" className="text-xs text-slate-300">
                        Supabase Project URL
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handlePasteSecretField(
                              'supabase-url-input',
                              'Supabase Project URL',
                              (val) =>
                                setDraftKeys((k) => ({
                                  ...k,
                                  supabaseConfig: { ...k.supabaseConfig, url: val },
                                }))
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          title="Paste Supabase Project URL from clipboard"
                        >
                          <ClipboardPaste className="w-3 h-3" />
                          Paste
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopySecretField(
                              'supabase-url',
                              'supabase-url-input',
                              draftKeys.supabaseConfig.url,
                              'Supabase Project URL'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          title="Copy Supabase Project URL"
                        >
                          {copiedSecretField === 'supabase-url' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedSecretField === 'supabase-url' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <input
                      id="supabase-url-input"
                      type="url"
                      value={draftKeys.supabaseConfig.url}
                      onChange={(e) =>
                        setDraftKeys((k) => ({
                          ...k,
                          supabaseConfig: { ...k.supabaseConfig, url: e.target.value },
                        }))
                      }
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="https://xyzcompany.supabase.co"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="supabase-anon-input" className="text-xs text-slate-300">
                        Supabase Anon Key
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handlePasteSecretField(
                              'supabase-anon-input',
                              'Supabase Anon Key',
                              (val) =>
                                setDraftKeys((k) => ({
                                  ...k,
                                  supabaseConfig: { ...k.supabaseConfig, anonKey: val },
                                }))
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          title="Paste Supabase Anon Key from clipboard"
                        >
                          <ClipboardPaste className="w-3 h-3" />
                          Paste
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopySecretField(
                              'supabase-anon',
                              'supabase-anon-input',
                              draftKeys.supabaseConfig.anonKey,
                              'Supabase Anon Key'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          title="Copy Supabase Anon Key"
                        >
                          {copiedSecretField === 'supabase-anon' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedSecretField === 'supabase-anon' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <div className="relative">
                      <input
                        id="supabase-anon-input"
                        type={showSecrets.supabase ? 'text' : 'password'}
                        value={draftKeys.supabaseConfig.anonKey}
                        onChange={(e) =>
                          setDraftKeys((k) => ({
                            ...k,
                            supabaseConfig: { ...k.supabaseConfig, anonKey: e.target.value },
                          }))
                        }
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="eyJhbGciOi... or sb_publishable_..."
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3.5 pr-9 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecrets((s) => ({ ...s, supabase: !s.supabase }))}
                        aria-label="Toggle Supabase Anon Key visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        {showSecrets.supabase ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* GitHub */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-indigo-500/15">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="github-token-input" className="text-xs text-slate-300">
                      GitHub Personal Token
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handlePasteSecretField('github-token-input', 'GitHub Token', (val) =>
                            setDraftKeys((k) => ({ ...k, githubToken: val }))
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                        title="Paste GitHub token from clipboard"
                      >
                        <ClipboardPaste className="w-3 h-3" />
                        Paste
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopySecretField(
                            'github',
                            'github-token-input',
                            draftKeys.githubToken,
                            'GitHub Token'
                          )
                        }
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                        title="Copy GitHub token"
                      >
                        {copiedSecretField === 'github' ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedSecretField === 'github' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <input
                      id="github-token-input"
                      type={showSecrets.github ? 'text' : 'password'}
                      value={draftKeys.githubToken}
                      onChange={(e) => setDraftKeys((k) => ({ ...k, githubToken: e.target.value }))}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder="ghp_... (repo + workflow scopes)"
                      className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3.5 pr-9 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecrets((s) => ({ ...s, github: !s.github }))}
                      aria-label="Toggle GitHub token visibility"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      {showSecrets.github ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="github-repo-input" className="text-xs text-slate-300">
                    GitHub Repository
                  </label>
                  <input
                    id="github-repo-input"
                    type="text"
                    value={draftKeys.githubRepo}
                    onChange={(e) => setDraftKeys((k) => ({ ...k, githubRepo: e.target.value }))}
                    placeholder="username/repository"
                    className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                  />
                </div>
              </div>

              {/* Live Hosting & Deployment Tokens (Netlify / Vercel) */}
              <div className="space-y-3 pt-3 border-t border-indigo-500/15">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Live Website Hosting Tokens (Instant Deploy)
                  </span>
                  <span className="text-[11px] text-slate-400">Netlify &amp; Vercel</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="netlify-token-input" className="text-xs text-slate-300">
                        Netlify Personal Access Token
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handlePasteSecretField('netlify-token-input', 'Netlify Token', (val) =>
                              setDraftKeys((k) => ({ ...k, netlifyToken: val }))
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          title="Paste Netlify token from clipboard"
                        >
                          <ClipboardPaste className="w-3 h-3" />
                          Paste
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopySecretField(
                              'netlify',
                              'netlify-token-input',
                              draftKeys.netlifyToken,
                              'Netlify Token'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          title="Copy Netlify token"
                        >
                          {copiedSecretField === 'netlify' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedSecretField === 'netlify' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <div className="relative">
                      <input
                        id="netlify-token-input"
                        type={showSecrets.netlify ? 'text' : 'password'}
                        value={draftKeys.netlifyToken}
                        onChange={(e) => setDraftKeys((k) => ({ ...k, netlifyToken: e.target.value }))}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="nfp_... (Netlify User Settings -> Applications)"
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3.5 pr-9 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecrets((s) => ({ ...s, netlify: !s.netlify }))}
                        aria-label="Toggle Netlify token visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        {showSecrets.netlify ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="vercel-token-input" className="text-xs text-slate-300">
                        Vercel Token (Optional)
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            handlePasteSecretField('vercel-token-input', 'Vercel Token', (val) =>
                              setDraftKeys((k) => ({ ...k, vercelToken: val }))
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/25 text-[11px] font-medium text-indigo-200 whitespace-nowrap cursor-pointer"
                          title="Paste Vercel token from clipboard"
                        >
                          <ClipboardPaste className="w-3 h-3" />
                          Paste
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopySecretField(
                              'vercel',
                              'vercel-token-input',
                              draftKeys.vercelToken,
                              'Vercel Token'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#060918] hover:bg-slate-800 border border-indigo-500/20 text-[11px] font-medium text-slate-300 whitespace-nowrap cursor-pointer"
                          title="Copy Vercel token"
                        >
                          {copiedSecretField === 'vercel' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          {copiedSecretField === 'vercel' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                    <div className="relative">
                      <input
                        id="vercel-token-input"
                        type={showSecrets.vercel ? 'text' : 'password'}
                        value={draftKeys.vercelToken}
                        onChange={(e) => setDraftKeys((k) => ({ ...k, vercelToken: e.target.value }))}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="vercel_... (Account Settings -> Tokens)"
                        className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3.5 pr-9 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecrets((s) => ({ ...s, vercel: !s.vercel }))}
                        aria-label="Toggle Vercel token visibility"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        {showSecrets.vercel ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Key Security & PIN Vault Encryption (Web Crypto PBKDF2 + AES-GCM) */}
              <div className="p-3.5 rounded-xl bg-[#060918] border border-indigo-500/25 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Key Security &amp; Encryption (AES-256-GCM)</span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {encryptedVault || sessionPinRef.current
                        ? 'Your saved API keys and tokens are encrypted in localStorage with your Security PIN (PBKDF2-SHA256 + AES-256-GCM) and lock on reload.'
                        : browserKeystoreActive
                          ? 'Auto-Encrypted: Your saved API keys are encrypted in localStorage via AES-256-GCM browser keystore and restore automatically across reloads. Add a Security PIN below to require a PIN unlock on reload.'
                          : allowUnencryptedKeyFallback || !isWebCryptoAvailable()
                            ? 'Warning: Unencrypted localStorage fallback is active. Set a Security PIN over HTTPS to encrypt saved secrets.'
                            : 'Keys saved without a PIN are automatically encrypted via your browser keystore (AES-256-GCM) and stay persistent across reloads. Set a 4+ char Security PIN below for reload-lock protection.'}
                    </p>
                  </div>
                  {(encryptedVault || sessionPinRef.current) && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleLockVaultNow}
                        className="px-2.5 py-1 text-[11px] font-medium text-amber-200 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-400/35 rounded-md cursor-pointer"
                      >
                        Lock Vault Now
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDisablePinEncryption()}
                        className="px-2.5 py-1 text-[11px] font-medium text-rose-300 bg-rose-950/30 hover:bg-rose-900/40 border border-rose-500/30 rounded-md cursor-pointer"
                      >
                        Disable PIN
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="security-pin-input" className="text-xs text-slate-300">
                      {encryptedVault || sessionPinRef.current
                        ? 'Change Security PIN (optional)'
                        : 'Set Security PIN (optional, min 4 chars)'}
                    </label>
                    <input
                      id="security-pin-input"
                      type="password"
                      value={pinDraftNew}
                      onChange={(e) => setPinDraftNew(e.target.value)}
                      autoComplete="new-password"
                      placeholder="••••"
                      className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="security-pin-confirm" className="text-xs text-slate-300">
                      Confirm Security PIN
                    </label>
                    <input
                      id="security-pin-confirm"
                      type="password"
                      value={pinDraftConfirm}
                      onChange={(e) => setPinDraftConfirm(e.target.value)}
                      autoComplete="new-password"
                      placeholder="••••"
                      className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                </div>

                {!encryptedVault &&
                  !sessionPinRef.current &&
                  !pinDraftNew.trim() &&
                  !browserKeystoreActive && (
                    <label className="flex items-start gap-2 pt-1 text-[11px] text-amber-200/90 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={allowUnencryptedKeyFallback}
                        onChange={(e) => setAllowUnencryptedKeyFallback(e.target.checked)}
                        className="mt-0.5 rounded border-amber-500/40 bg-[#0b1128] text-amber-500 focus:ring-amber-500"
                      />
                      <span>
                        Allow unencrypted localStorage fallback only if browser keystore encryption is unavailable in your browser context.
                      </span>
                    </label>
                  )}
              </div>

              <div className="pt-3 border-t border-indigo-500/20 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleClearSettings}
                  className="px-3.5 py-2 text-xs font-medium text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                >
                  Clear All Keys
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={pinSaving}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {pinSaving
                      ? 'Encrypting...'
                      : pinDraftNew.trim() || sessionPinRef.current
                        ? 'Save Encrypted Keys'
                        : 'Save Keys'}
                  </button>
                </div>
              </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Ctrl + K Quick Command Search Palette */}
      {commandPaletteOpen && (() => {
        const allCommands: QuickCommandItem[] = [
          {
            id: 'nav-editor',
            category: 'Navigation',
            title: 'Open Code Editor & Live Preview',
            subtitle: 'Switch to multi-file IDE, console logger, and device preview',
            keywords: 'code editor files ide preview',
            run: () => setActiveNav('Code Editor'),
          },
          {
            id: 'nav-dashboard',
            category: 'Navigation',
            title: 'Open Dashboard',
            subtitle: 'View workspace overview, cloud projects, and blueprints',
            keywords: 'dashboard home overview projects',
            run: () => setActiveNav('Dashboard'),
          },
          {
            id: 'nav-assistant',
            category: 'Navigation',
            title: 'Open AI Assistant',
            subtitle: 'Cloud-only multi-model code refinement with zero-key fallbacks',
            keywords: 'ai assistant chat gemini groq cerebras openrouter puter pollinations deepseek llama qwen',
            run: () => setActiveNav('AI Assistant'),
          },
          {
            id: 'nav-integrations',
            category: 'Navigation',
            title: 'Open Integrations & Services',
            subtitle: 'Firebase & Supabase Auth, Firestore/Postgres CRUD, and SDK injection',
            keywords: 'integrations services firebase supabase auth firestore postgres database',
            run: () => setActiveNav('Integrations'),
          },
          {
            id: 'nav-github',
            category: 'Navigation',
            title: 'Open GitHub Sync',
            subtitle: 'Verify PAT, create repositories, commit and inspect history',
            keywords: 'github git commit push repo',
            run: () => setActiveNav('GitHub'),
          },
          {
            id: 'nav-build',
            category: 'Navigation',
            title: 'Open Build & Export Engine',
            subtitle: 'Website ZIP export, Android APK, and Windows EXE CI/CD',
            keywords: 'build export zip apk exe actions',
            run: () => setActiveNav('Build & Export'),
          },
          {
            id: 'nav-readiness',
            category: 'Navigation',
            title: 'Open Project Readiness & Export Center',
            subtitle: 'Audit keys/configs, inspect README/.env.example/build.yml, and package for GitHub, VS Code, or live hosting',
            keywords: 'readiness export center readme env workflow capacitor electron vscode github host',
            run: () => setActiveNav('Readiness Center'),
          },
          ...(isAdminUser
            ? [
                {
                  id: 'nav-admin',
                  category: 'Navigation' as const,
                  title: 'Open 👑 Admin Panel',
                  subtitle: 'Manage Free/Pro users, block access, quotas, and platform analytics',
                  keywords: 'admin panel rbac users pro free block quota analytics errors',
                  run: () => setActiveNav('Admin Panel'),
                },
              ]
            : []),
          {
            id: 'tool-run',
            category: 'Tools',
            title: 'Run & Bundle Project',
            subtitle: 'Re-bundle files and reload the Live Preview iframe',
            keywords: 'run build bundle preview reload',
            run: () => {
              setActiveNav('Code Editor');
              handleRunProject();
            },
          },
          {
            id: 'tool-autofallback',
            category: 'Tools',
            title: `Toggle AI Auto-Fallback (${keys.autoFallback ? 'Currently ON' : 'Currently OFF'})`,
            subtitle: 'Automatically retry failed or rate-limited prompts using backup AI providers',
            keywords: 'auto fallback backup retry multi model routing',
            run: () => handleToggleAutoFallback(),
          },
          {
            id: 'tool-inject-sdk',
            category: 'Tools',
            title: `Inject Backend SDK into script.js (${BACKEND_DATABASE_LABELS[keys.backendDatabase]})`,
            subtitle: 'Add initialized Firebase and/or Supabase Auth + CRUD boilerplate to script.js',
            keywords: 'inject backend sdk firebase supabase script.js auth crud',
            run: () => handleInjectBackendIntoGeneratedApp(keys.backendDatabase),
          },
          {
            id: 'tool-console',
            category: 'Tools',
            title: 'Focus Browser Console / Error Logger',
            subtitle: 'Inspect runtime errors and console logs from Live Preview',
            keywords: 'console error logger debug runtime',
            run: () => {
              setActiveNav('Code Editor');
              setConsoleExpanded(true);
            },
          },
          {
            id: 'tool-health',
            category: 'Tools',
            title: 'Run Live API Health Checks',
            subtitle: 'Ping Gemini, Groq, Cerebras, OpenRouter, Puter.js, Pollinations, Firebase, Supabase, and GitHub',
            keywords: 'health ping check api status rate limit gemini groq cerebras openrouter puter pollinations supabase',
            run: () => runLiveHealthChecks(true),
          },
          {
            id: 'tool-deploy-live',
            category: 'Tools',
            title: 'Deploy Live Website (Netlify / Vercel)',
            subtitle: 'Bundle ZIP in memory and publish a live .netlify.app / .vercel.app URL + QR code',
            keywords: 'deploy live website netlify vercel publish url qr mobile',
            run: () => {
              setActiveNav('Build & Export');
              handleDeployLiveWebsite(false);
            },
          },
          {
            id: 'tool-local-drive-save',
            category: 'Tools',
            title: 'Save Project to Local Drive',
            subtitle: 'Save all workspace files into a dedicated project-named folder (or structured folder ZIP)',
            keywords: 'save local drive folder disk export directory filesystem',
            run: () => handleSaveProjectToLocalDrive(),
          },
          {
            id: 'tool-format-file',
            category: 'Tools',
            title: `Format Active File (${activeFile})`,
            subtitle: `Format ${activeFileLanguage.label} source code cleanly`,
            keywords: 'format code prettier indent python typescript sql java html css json',
            run: () => {
              setActiveNav('Code Editor');
              handleFormatActiveFile();
            },
          },
          {
            id: 'tool-upload-zip',
            category: 'Tools',
            title: 'Upload .ZIP Project Archive',
            subtitle: 'Extract .zip safely in browser, filter junk folders, and auto-map languages',
            keywords: 'upload zip archive import extract project folder jszip',
            run: () => {
              setActiveNav('Code Editor');
              window.setTimeout(() => zipFileInputRef.current?.click(), 40);
            },
          },
          {
            id: 'tool-clear-all-code',
            category: 'Tools',
            title: 'Clear All Project Code',
            subtitle: 'Remove all code across every file tab and reset Live Preview to ready state',
            keywords: 'clear remove delete wipe empty reset all code workspace files',
            run: () => {
              setActiveNav('Code Editor');
              requestClearAllProjectCode();
            },
          },
          {
            id: 'tool-offline-app-zip',
            category: 'Tools',
            title: 'Download Offline App (.zip)',
            subtitle: 'Package index.html, style.css, script.js, manifest.json, service-worker.js, PNG icons & README',
            keywords: 'download offline app pwa service worker manifest zip bundle',
            run: () => handleDownloadOfflineApp(),
          },
          {
            id: 'tool-offline-app-starter',
            category: 'Tools',
            title: 'Load Offline-Ready PWA Starter',
            subtitle: 'Generate offline-first workspace with service-worker.js, IndexedDB + localStorage, & install button',
            keywords: 'offline pwa starter service worker indexeddb manifest',
            run: () => handleBuildInstantOfflineApp(),
          },
          {
            id: 'tool-zip',
            category: 'Tools',
            title: 'Export Website (.zip)',
            subtitle: 'Package index.html, style.css, script.js, assets/, and README.md via JSZip',
            keywords: 'export zip website download archive jszip',
            run: () => handleExportWebsiteZip(),
          },
          {
            id: 'tool-source-env',
            category: 'Tools',
            title: 'Download Full Source + .env.example (VS Code)',
            subtitle: 'Export full project source, package.json, .gitignore, assets/, and .env.example',
            keywords: 'download full source env example vscode export project zip',
            run: () => handleExportFullSourceEnv(),
          },
          {
            id: 'tool-icon-studio',
            category: 'Tools',
            title: 'Open App Icon & Splash Studio',
            subtitle: 'Design or auto-generate 512x512 icon.png & splash.png into assets/',
            keywords: 'app icon splash canvas generator png assets studio',
            run: () => setIconStudioOpen(true),
          },
          {
            id: 'tool-html',
            category: 'Tools',
            title: 'Download Single-File HTML',
            subtitle: 'Export standalone bundled HTML5 document',
            keywords: 'download html single file',
            run: () => handleDownloadHtml(),
          },
          {
            id: 'tool-run-python',
            category: 'Tools',
            title: `Run Python in Browser (${selectedPythonRunFile})`,
            subtitle: 'Execute Python code via Pyodide WebAssembly with live stdout, variables & tracebacks',
            keywords: 'run python pyodide execute console fastapi flask app.py main.py',
            run: () => {
              setActiveNav('Code Editor');
              void handleRunPython();
            },
          },
          {
            id: 'tool-starter-fastapi',
            category: 'Tools',
            title: 'Load FastAPI Python Backend + Frontend Starter',
            subtitle: 'Create deploy-ready app.py (CORS), requirements.txt, README.md & connected HTML preview',
            keywords: 'fastapi python backend starter app.py requirements uvicorn cors',
            run: () => handleLoadPythonFullStackStarter('fastapi'),
          },
          {
            id: 'tool-starter-flask',
            category: 'Tools',
            title: 'Load Flask Python Backend + Frontend Starter',
            subtitle: 'Create deploy-ready Flask app.py (CORS), requirements.txt, README.md & connected UI',
            keywords: 'flask python backend starter app.py requirements cors gunicorn',
            run: () => handleLoadPythonFullStackStarter('flask'),
          },
          {
            id: 'tool-python-backend-zip',
            category: 'Tools',
            title: 'Export Deploy-Ready Python Backend (.zip)',
            subtitle: 'Package app.py, requirements.txt, README.md start commands & frontend assets',
            keywords: 'export python backend zip fastapi flask requirements uvicorn deploy',
            run: () => void handleExportPythonBackendZip(),
          },
          {
            id: 'tool-android-native-apk',
            category: 'Tools',
            title: 'Build Android APK (.zip)',
            subtitle: 'Package AndroidManifest.xml, MainActivity.java, Gradle, build-apk.sh & www/ for CodeAssist, AIDE or Termux',
            keywords: 'build android apk codeassist aide termux gradle capacitor local zip',
            run: () => void handleExportAndroidNativeApk(),
          },
          {
            id: 'tool-capacitor-bundle',
            category: 'Tools',
            title: 'Export Capacitor Web Bundle (.zip)',
            subtitle: 'Package www/* and capacitor.config.json for local Android Studio APK builds',
            keywords: 'export capacitor web bundle android studio apk local zip',
            run: () => handleExportCapacitorWebBundle(),
          },
          {
            id: 'tool-apk',
            category: 'Tools',
            title: 'Build Android APK (GitHub Actions)',
            subtitle: 'Push Capacitor project + workflow and poll CI/CD build',
            keywords: 'build android apk capacitor github actions',
            run: () => {
              setActiveNav('Build & Export');
              handleTriggerCloudBuild('apk');
            },
          },
          {
            id: 'tool-exe',
            category: 'Tools',
            title: 'Build Windows EXE (GitHub Actions)',
            subtitle: 'Push Electron project + workflow and poll CI/CD build',
            keywords: 'build windows exe electron github actions',
            run: () => {
              setActiveNav('Build & Export');
              handleTriggerCloudBuild('exe');
            },
          },
          {
            id: 'tool-cloud-save',
            category: 'Tools',
            title: 'Save Project to Cloud Firestore',
            subtitle: 'Persist current project files under your Firebase user account',
            keywords: 'save cloud firestore project backup',
            run: () => openSaveToCloudFlow(),
          },
          {
            id: 'tool-settings',
            category: 'Tools',
            title: isAdminUser ? 'Open Settings / Cloud AI Keys' : 'Open Cloud AI & Workspace Settings',
            subtitle: isAdminUser
              ? 'Configure Gemini, Groq, Cerebras, DeepSeek, OpenRouter, Puter.js, Pollinations, Firebase, Supabase, and GitHub PAT'
              : 'Configure zero-key and Cloud AI providers (Gemini, Groq, Cerebras, DeepSeek, OpenRouter) and view integration status',
            keywords: 'settings model config preferences cloud ai gemini groq cerebras deepseek openrouter puter pollinations',
            run: () => openSettings(),
          },
          ...orderedFileNames.map((fname): QuickCommandItem => ({
            id: `file-${fname}`,
            category: 'Files',
            title: fname,
            subtitle: `Edit ${fname} in Code Editor`,
            keywords: `file edit ${fname}`,
            run: () => {
              setActiveFile(fname);
              setActiveNav('Code Editor');
            },
          })),
          ...cloudProjects.map((proj): QuickCommandItem => ({
            id: `cloud-${proj.id}`,
            category: 'Cloud Projects',
            title: proj.name,
            subtitle: `${proj.platform} · ${proj.metadata.fileCount} files (Firestore)`,
            keywords: `cloud project ${proj.name} ${proj.platform}`,
            run: () => handleOpenCloudProject(proj),
          })),
          ...snapshots.map((snap): QuickCommandItem => ({
            id: `snap-${snap.id}`,
            category: 'Snapshots',
            title: snap.name,
            subtitle: `${snap.platform} · Saved ${snap.updatedAt}`,
            keywords: `snapshot local ${snap.name} ${snap.platform}`,
            run: () => handleLoadSnapshot(snap),
          })),
          {
            id: 'tool-import-split',
            category: 'Tools',
            title: 'Import & Auto-Split Multi-Language File',
            subtitle: 'Upload .txt, .md, or .html bundle and automatically split by language',
            keywords: 'import split multi language bundle txt md html upload',
            run: () => {
              setActiveNav('Code Editor');
              window.setTimeout(() => importFileInputRef.current?.click(), 40);
            },
          },
          {
            id: 'tool-paste-split',
            category: 'Tools',
            title: 'Paste & Auto-Split Combined Code',
            subtitle: 'Paste multi-language fenced blocks or section headers to split into editor tabs',
            keywords: 'paste split combined code blocks markdown headers',
            run: () => {
              setActiveNav('Code Editor');
              setImportSplitModalOpen(true);
            },
          },
          {
            id: 'tool-app-builder',
            category: 'Tools',
            title: 'Load Multi-Screen App Builder Starter',
            subtitle: 'Interactive web & Capacitor-ready multi-view app with manifest.json and capacitor.config.json',
            keywords: 'app builder mobile web capacitor multi screen navigation forms cards',
            run: () => handleBuildInstantAppBuilder(),
          },
          {
            id: 'tool-spatial-3d-8d',
            category: 'Tools',
            title: 'Build Pure-Code 3D–8D Scene (4K Recorder)',
            subtitle: 'Generate Three.js 3D–8D visual + 8D spatial audio studio with Ultra HD video download',
            keywords: '3d 4d 5d 6d 7d 8d spatial audio threejs 4k video recorder',
            run: () => handleBuildInstantSpatialScene(),
          },
          ...BLUEPRINT_PRESETS.map((preset): QuickCommandItem => ({
            id: `preset-${preset.id}`,
            category: 'Blueprints',
            title: preset.title,
            subtitle: `${preset.platform} · ${preset.summary}`,
            keywords: `blueprint template ${preset.title} ${preset.platform} ${preset.prompt}`,
            run: () => {
              const nextPreset: GeneratorPreset =
                preset.generatorPreset === 'app-builder'
                  ? 'app-builder'
                  : preset.generatorPreset === 'offline-pwa'
                    ? 'offline-pwa'
                    : preset.generatorPreset === 'capacitor-android'
                      ? 'capacitor-android'
                      : preset.generatorPreset === 'spatial-3d-8d'
                        ? 'spatial-3d-8d'
                        : 'standard';
              setPlatform(preset.platform);
              setGeneratorPreset(nextPreset);
              if (nextPreset === 'capacitor-android' || nextPreset === 'app-builder') {
                setCapacitorPackageId(
                  preset.packageId || buildAndroidPackageIdFromAppName(preset.title)
                );
              }
              setPrompt(preset.prompt);
              setPreviewViewport(preset.platform === 'Android APK' ? 'mobile' : 'desktop');
              setActiveNav('Code Editor');
              if (nextPreset === 'spatial-3d-8d') {
                handleBuildInstantSpatialScene({
                  promptHint: preset.prompt,
                  customTitle: preset.title,
                });
              } else if (nextPreset === 'offline-pwa') {
                handleBuildInstantOfflineApp({
                  promptHint: preset.prompt,
                  customTitle: preset.title,
                });
              } else if (nextPreset === 'app-builder') {
                handleBuildInstantAppBuilder({
                  promptHint: preset.prompt,
                  customTitle: preset.title,
                  packageId: preset.packageId,
                });
              } else {
                notify('info', 'Blueprint Loaded', `Loaded "${preset.title}" prompt.`);
              }
            },
          })),
          ...githubRepos.map((repo): QuickCommandItem => ({
            id: `gh-${repo.id}`,
            category: 'GitHub Repos',
            title: repo.fullName,
            subtitle: `Set active GitHub repository (${repo.defaultBranch})`,
            keywords: `github repository ${repo.fullName}`,
            run: () => {
              handleSelectGitHubRepo(repo.fullName, repo.defaultBranch);
              setActiveNav('GitHub');
              notify('info', 'Repository Selected', `Active repo set to ${repo.fullName}.`);
            },
          })),
        ];

        const q = commandQuery.trim().toLowerCase();
        const filteredCommands = q
          ? allCommands.filter(
              (item) =>
                item.title.toLowerCase().includes(q) ||
                item.subtitle.toLowerCase().includes(q) ||
                item.category.toLowerCase().includes(q) ||
                item.keywords.toLowerCase().includes(q)
            )
          : allCommands.slice(0, 14);

        const clampedIndex = Math.min(
          commandSelectedIdx,
          Math.max(0, filteredCommands.length - 1)
        );

        const executeSelected = (item: QuickCommandItem | undefined) => {
          if (!item) return;
          setCommandPaletteOpen(false);
          item.run();
        };

        return (
          <div
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-start justify-center pt-[12vh] p-4"
            onClick={() => setCommandPaletteOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Quick command search"
              className="w-full max-w-xl bg-[#0b1128] border border-indigo-500/35 rounded-2xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 px-4 py-3 border-b border-indigo-500/20 bg-[#080d22]">
                <Command className="w-4 h-4 text-blue-400 shrink-0" />
                <input
                  ref={commandInputRef}
                  type="text"
                  value={commandQuery}
                  onChange={(e) => {
                    setCommandQuery(e.target.value);
                    setCommandSelectedIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setCommandSelectedIdx((i) =>
                        filteredCommands.length === 0 ? 0 : (i + 1) % filteredCommands.length
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setCommandSelectedIdx((i) =>
                        filteredCommands.length === 0
                          ? 0
                          : (i - 1 + filteredCommands.length) % filteredCommands.length
                      );
                    } else if (e.key === 'Enter') {
                      e.preventDefault();
                      executeSelected(filteredCommands[clampedIndex]);
                    }
                  }}
                  placeholder="Search tools, files, cloud projects, snapshots, blueprints, repos..."
                  aria-label="Search commands and projects"
                  className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <kbd className="px-1.5 py-0.5 text-[10px] font-mono text-slate-400 bg-[#060918] border border-indigo-500/20 rounded">
                  ESC
                </kbd>
              </div>

              <div className="max-h-[360px] overflow-y-auto divide-y divide-indigo-500/10">
                {filteredCommands.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500">
                    No matching commands or projects found for "{commandQuery}".
                  </div>
                ) : (
                  filteredCommands.map((item, idx) => {
                    const active = idx === clampedIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setCommandSelectedIdx(idx)}
                        onClick={() => executeSelected(item)}
                        className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          active ? 'bg-indigo-600/25 text-white' : 'hover:bg-[#101836] text-slate-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">
                            {item.subtitle}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-blue-300 bg-[#060918] border border-indigo-500/20 px-2 py-0.5 rounded shrink-0">
                          {item.category}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="px-4 py-2 bg-[#080d22] border-t border-indigo-500/20 flex items-center justify-between text-[11px] text-slate-500">
                <span>↑↓ Navigate · Enter Run</span>
                <span className="font-mono tabular-nums">{filteredCommands.length} results</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Create New Project Modal */}
      {newProjectModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setNewProjectModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-new-project-title"
            className="w-full max-w-xl bg-[#0b1128] border border-indigo-500/35 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between bg-[#080d22] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shrink-0">
                  <FolderPlus className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h2
                    id="create-new-project-title"
                    className="font-display text-base font-semibold text-white leading-tight"
                  >
                    Create New Project
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Resets workspace files, chat history, and preview, then builds from scratch
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNewProjectModalOpen(false)}
                aria-label="Close Create New Project dialog"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleCreateAndGenerateProject}
              className="p-6 space-y-5 overflow-y-auto"
            >
              {/* 1) Project Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="new-project-name-input"
                  className="block text-xs font-semibold text-slate-200"
                >
                  1. Project Name
                </label>
                <input
                  id="new-project-name-input"
                  type="text"
                  autoFocus
                  value={newProjectName}
                  onChange={(e) => {
                    setNewProjectName(e.target.value);
                    if (newProjectError) setNewProjectError(null);
                  }}
                  placeholder="e.g. PulseTask Workspace or CryptoDesk Pro"
                  className="w-full bg-[#060918] border border-indigo-500/30 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>

              {/* 2) Platform Target */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-200">
                  2. Platform Target
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PLATFORMS.map((targetOpt) => {
                    const selected = newProjectPlatform === targetOpt;
                    const IconComp =
                      targetOpt === 'Android APK'
                        ? Smartphone
                        : targetOpt === 'Windows EXE'
                          ? Monitor
                          : Globe;
                    return (
                      <button
                        key={targetOpt}
                        type="button"
                        onClick={() => {
                          setNewProjectPlatform(targetOpt);
                          if (targetOpt === 'Android APK') {
                            setNewProjectGeneratorPreset('capacitor-android');
                          } else {
                            setNewProjectGeneratorPreset('standard');
                          }
                        }}
                        className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                          selected
                            ? 'bg-indigo-600/25 border-indigo-400 text-white shadow-sm shadow-indigo-500/20'
                            : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-slate-200 hover:border-indigo-500/40'
                        }`}
                      >
                        <IconComp
                          className={`w-4 h-4 shrink-0 ${
                            selected ? 'text-blue-300' : 'text-slate-400'
                          }`}
                        />
                        <span>{targetOpt}</span>
                      </button>
                    );
                  })}
                </div>

                {newProjectPlatform === 'Website' && (
                  <div className="pt-2 space-y-1.5">
                    <span className="block text-[11px] font-medium text-blue-300">
                      Web Generator Mode
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {(
                        [
                          {
                            id: 'standard',
                            label: 'Standard Multi-File',
                            sub: 'Responsive HTML/CSS/JS or multi-lang',
                          },
                          {
                            id: 'offline-pwa',
                            label: 'Offline-Ready PWA',
                            sub: 'service-worker.js, IndexedDB & offline bundle',
                          },
                          {
                            id: 'app-builder',
                            label: 'App Builder (Multi-Screen)',
                            sub: 'Multi-view nav, state, manifest + Capacitor config',
                          },
                          {
                            id: 'spatial-3d-8d',
                            label: '3D–8D Spatial & 4K',
                            sub: 'Three.js 3D–8D, 8D audio & 4K recording',
                          },
                        ] as const
                      ).map((modeOpt) => {
                        const active = newProjectGeneratorPreset === modeOpt.id;
                        return (
                          <button
                            key={modeOpt.id}
                            type="button"
                            onClick={() => setNewProjectGeneratorPreset(modeOpt.id)}
                            className={`flex flex-col items-start px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-blue-600/20 border-blue-400 text-white'
                                : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <span className="text-xs font-semibold">{modeOpt.label}</span>
                            <span className="text-[10px] text-slate-400 mt-0.5">{modeOpt.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {newProjectPlatform === 'Android APK' && (
                  <div className="pt-2 space-y-1.5">
                    <span className="block text-[11px] font-medium text-emerald-300">
                      Android Generator Mode
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {(
                        [
                          {
                            id: 'capacitor-android',
                            label: 'Capacitor Android',
                            sub: 'Mobile WebView + JSON { appName, packageId, files }',
                          },
                          {
                            id: 'offline-pwa',
                            label: 'Offline-Ready PWA',
                            sub: 'service-worker.js, IndexedDB & offline bundle',
                          },
                          {
                            id: 'app-builder',
                            label: 'App Builder (Multi-Screen)',
                            sub: 'Multi-screen nav, state, manifest & capacitor.config.json',
                          },
                          {
                            id: 'standard',
                            label: 'Standard Multi-File',
                            sub: 'Standard HTML/CSS/JS workspace',
                          },
                        ] as const
                      ).map((modeOpt) => {
                        const active = newProjectGeneratorPreset === modeOpt.id;
                        return (
                          <button
                            key={modeOpt.id}
                            type="button"
                            onClick={() => setNewProjectGeneratorPreset(modeOpt.id)}
                            className={`flex flex-col items-start px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                              active
                                ? 'bg-emerald-600/20 border-emerald-400 text-white'
                                : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <span className="text-xs font-semibold">{modeOpt.label}</span>
                            <span className="text-[10px] text-slate-400 mt-0.5">{modeOpt.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3) Backend Choice */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-200">
                  3. Backend Choice
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'none', label: 'None', sub: 'Frontend Only' },
                      { id: 'firebase', label: 'Firebase', sub: 'Auth + Firestore' },
                      { id: 'supabase', label: 'Supabase', sub: 'Auth + Postgres' },
                    ] as const
                  ).map((opt) => {
                    const selected = newProjectBackend === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNewProjectBackend(opt.id)}
                        className={`flex flex-col items-start px-3 py-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-indigo-600/25 border-indigo-400 text-white shadow-sm shadow-indigo-500/20'
                            : 'bg-[#060918] border-indigo-500/20 text-slate-400 hover:text-slate-200 hover:border-indigo-500/40'
                        }`}
                      >
                        <span className="text-xs font-semibold">{opt.label}</span>
                        <span className="text-[10px] text-slate-400 mt-0.5">{opt.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4) Initial App Prompt */}
              <div className="space-y-1.5">
                <label
                  htmlFor="new-project-prompt-input"
                  className="block text-xs font-semibold text-slate-200"
                >
                  4. Initial App Prompt
                </label>
                <textarea
                  id="new-project-prompt-input"
                  rows={4}
                  value={newProjectPrompt}
                  onChange={(e) => {
                    setNewProjectPrompt(e.target.value);
                    if (newProjectError) setNewProjectError(null);
                  }}
                  placeholder={`Describe what "${newProjectName.trim() || 'your new app'}" should do, its key screens, interactive workflows, and visual style...`}
                  className="w-full bg-[#060918] border border-indigo-500/30 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 resize-y"
                />
              </div>

              {newProjectError && (
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/35 text-xs text-rose-300">
                  {newProjectError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-indigo-500/15">
                <span className="text-[11px] text-slate-400">
                  Engine: {AI_PROVIDER_SHORT_LABELS[keys.aiProvider]} ({activeModelLabel})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setNewProjectModalOpen(false)}
                    className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] border border-indigo-500/20 rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isGenerating || isRefining}
                    className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-60 rounded-lg shadow-md shadow-indigo-500/20 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isGenerating ? 'Generating...' : 'Create & Generate'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Built-in HTML5 Canvas App Icon & Splash Studio */}
      <AppIconStudio
        open={iconStudioOpen}
        onClose={() => setIconStudioOpen(false)}
        appName={projectName.trim() || extractAppTitleFromFiles(files, 'NEXORA App')}
        prompt={prompt}
        hasIconInProject={Boolean(files['assets/icon.png'])}
        hasSplashInProject={Boolean(files['assets/splash.png'])}
        onSaveAsset={handleSaveStudioAsset}
      />

      {/* PIN Vault Unlock Modal */}
      {unlockModalOpen && (isAdminUser || !isAuthenticatedToWorkspace) && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setUnlockModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unlock-vault-title"
            className="w-full max-w-md bg-[#0b1128] border border-indigo-500/35 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between bg-[#080d22]">
              <div className="flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-amber-400" />
                <h2 id="unlock-vault-title" className="font-display text-base font-semibold text-white">
                  Unlock Encrypted API Key Vault
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setUnlockModalOpen(false)}
                aria-label="Dismiss unlock dialog"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUnlockVaultSubmit} className="p-6 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Your saved API keys are encrypted with <span className="font-mono text-blue-300">AES-256-GCM</span>. Enter your Security PIN to decrypt them for this session.
              </p>

              <div className="space-y-1.5">
                <label htmlFor="unlock-pin-input" className="text-xs text-slate-300">
                  Security PIN
                </label>
                <input
                  id="unlock-pin-input"
                  type="password"
                  autoFocus
                  value={unlockPinInput}
                  onChange={(e) => setUnlockPinInput(e.target.value)}
                  placeholder="Enter your PIN"
                  className="w-full bg-[#060918] border border-indigo-500/30 focus:border-blue-500 focus:outline-none rounded-lg px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>

              {unlockError && (
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/35 text-xs text-rose-300">
                  {unlockError}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClearSettings}
                  className="text-xs text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  Reset Vault
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setUnlockModalOpen(false)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg cursor-pointer"
                  >
                    Later
                  </button>
                  <button
                    type="submit"
                    disabled={unlockBusy || !unlockPinInput.trim()}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    {unlockBusy ? 'Decrypting...' : 'Unlock Keys'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Saved Cloud Project Confirmation Modal */}
      {deleteProjectConfirmTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !deletingCloudProject && setDeleteProjectConfirmTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-cloud-project-title"
            className="w-full max-w-md bg-[#0b1128] border border-rose-500/35 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between bg-[#080d22]">
              <div className="flex items-center gap-2.5">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <h2
                  id="delete-cloud-project-title"
                  className="font-display text-base font-semibold text-white"
                >
                  Delete Saved Project?
                </h2>
              </div>
              <button
                type="button"
                disabled={deletingCloudProject}
                onClick={() => setDeleteProjectConfirmTarget(null)}
                aria-label="Close delete confirmation"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <span className="font-semibold text-white">
                  &ldquo;{deleteProjectConfirmTarget.name}&rdquo;
                </span>{' '}
                from Cloud Firestore? This removes all {deleteProjectConfirmTarget.metadata.fileCount} saved files and cannot be undone.
              </p>
              <div className="p-3 rounded-lg bg-[#060918] border border-indigo-500/20 text-[11px] font-mono text-slate-400">
                Platform: {deleteProjectConfirmTarget.platform} ·{' '}
                {(deleteProjectConfirmTarget.metadata.bundleBytes / 1024).toFixed(1)} KB
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deletingCloudProject}
                  onClick={() => setDeleteProjectConfirmTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingCloudProject}
                  onClick={() => handleDeleteCloudProject(deleteProjectConfirmTarget)}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {deletingCloudProject ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>{deletingCloudProject ? 'Deleting...' : 'Delete Project'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Local Snapshot Confirmation Modal */}
      {deleteSnapshotConfirmTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteSnapshotConfirmTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-snapshot-title"
            className="w-full max-w-md bg-[#0b1128] border border-rose-500/35 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between bg-[#080d22]">
              <div className="flex items-center gap-2.5">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <h2
                  id="delete-snapshot-title"
                  className="font-display text-base font-semibold text-white"
                >
                  Delete Saved Snapshot?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDeleteSnapshotConfirmTarget(null)}
                aria-label="Close delete snapshot confirmation"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Delete local snapshot{' '}
                <span className="font-semibold text-white">
                  &ldquo;{deleteSnapshotConfirmTarget.name}&rdquo;
                </span>{' '}
                ({deleteSnapshotConfirmTarget.platform})? This action removes it from browser storage immediately.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteSnapshotConfirmTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSnapshot(deleteSnapshotConfirmTarget.id)}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Snapshot</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Paste / Import Combined Code Auto-Splitter Modal */}
      {importSplitModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setImportSplitModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-split-title"
            className="w-full max-w-2xl bg-[#0b1128] border border-indigo-500/35 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between bg-[#080d22]">
              <div className="flex items-center gap-2.5">
                <Scissors className="w-4 h-4 text-blue-400" />
                <h2
                  id="import-split-title"
                  className="font-display text-base font-semibold text-white"
                >
                  Single-File Multi-Language Auto-Splitter
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setImportSplitModalOpen(false)}
                aria-label="Close auto-splitter modal"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleApplyPasteSplit} className="p-6 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Upload a combined file (<span className="font-mono text-slate-100">.txt</span>,{' '}
                <span className="font-mono text-slate-100">.md</span>,{' '}
                <span className="font-mono text-slate-100">.html</span>) or paste mixed code blocks below. NEXORA detects languages from fenced blocks, file headers, HTML tags, or syntax and creates separate editor tabs automatically.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="import-paste-name" className="text-xs text-slate-400">
                    Source Name:
                  </label>
                  <input
                    id="import-paste-name"
                    type="text"
                    value={importPasteFilename}
                    onChange={(e) => setImportPasteFilename(e.target.value)}
                    placeholder="combined-bundle.txt"
                    className="bg-[#060918] border border-indigo-500/30 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={zipImporting}
                    onClick={() => zipFileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-200 bg-[#131d42] hover:bg-[#192657] border border-amber-500/35 rounded-lg cursor-pointer disabled:opacity-55"
                  >
                    <FileArchive className="w-3.5 h-3.5" />
                    <span>Upload .ZIP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importFileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-200 bg-[#131d42] hover:bg-[#192657] border border-blue-500/35 rounded-lg cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Choose File from Disk</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={10}
                value={importPasteText}
                onChange={(e) => setImportPasteText(e.target.value)}
                placeholder={'```html\n<h1>Hello</h1>\n```\n\n```python\ndef greet():\n    print("Hi")\n```\n\n```sql\nSELECT * FROM users;\n```'}
                aria-label="Combined multi-language source text"
                className="w-full bg-[#060918] border border-indigo-500/30 focus:border-blue-500 focus:outline-none rounded-xl p-3 text-xs font-mono text-slate-100 placeholder:text-slate-600"
              />

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={importReplaceWorkspace}
                  onChange={(e) => setImportReplaceWorkspace(e.target.checked)}
                  className="rounded border-indigo-500/40 bg-[#060918] text-blue-600"
                />
                <span>Replace existing workspace files (unchecked merges extracted files cleanly)</span>
              </label>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setImportSplitModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Auto-Split &amp; Select Tabs</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Individual File Confirmation Modal */}
      {deleteFileConfirmTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setDeleteFileConfirmTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-file-title"
            className="w-full max-w-md bg-[#0b1128] border border-rose-500/35 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between bg-[#080d22]">
              <div className="flex items-center gap-2.5">
                <Trash2 className="w-4 h-4 text-rose-400" />
                <h2
                  id="delete-file-title"
                  className="font-display text-base font-semibold text-white"
                >
                  Delete Project File?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDeleteFileConfirmTarget(null)}
                aria-label="Close delete file confirmation"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                Remove{' '}
                <span className="font-mono font-semibold text-white">
                  {deleteFileConfirmTarget}
                </span>{' '}
                from the active project? Live Preview and local workspace storage will update immediately.
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteFileConfirmTarget(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => executeDeleteFile(deleteFileConfirmTarget)}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete File</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Clear All Project Code Confirmation Modal */}
      {clearAllCodeConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setClearAllCodeConfirmOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-all-code-title"
            className="w-full max-w-md bg-[#0b1128] border border-rose-500/35 rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-indigo-500/20 flex items-center justify-between bg-[#080d22]">
              <div className="flex items-center gap-2.5">
                <Eraser className="w-4 h-4 text-rose-400" />
                <h2
                  id="clear-all-code-title"
                  className="font-display text-base font-semibold text-white"
                >
                  Clear All Project Code?
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setClearAllCodeConfirmOpen(false)}
                aria-label="Close clear all code confirmation"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                This will clear the code across all{' '}
                <span className="font-semibold text-white">
                  {orderedFileNames.length} active file{orderedFileNames.length === 1 ? '' : 's'}
                </span>
                , reset Live Preview to an empty ready state, and sync local workspace storage. Saved Cloud Projects and Local Snapshots remain untouched.
              </p>
              <div className="p-3 rounded-lg bg-[#060918] border border-indigo-500/20 text-[11px] font-mono text-slate-400 truncate">
                Files: {orderedFileNames.join(', ')} ({totalBundleStats.kb} KB)
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClearAllCodeConfirmOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeClearAllProjectCode}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>Clear All Code</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Clear All API Keys Modal */}
      {clearKeysConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0b1128] border border-rose-500/40 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-rose-500/20 flex items-center justify-between bg-[#080d1e]">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
                <h2 className="text-sm font-semibold text-white">Clear All Saved API Keys?</h2>
              </div>
              <button
                type="button"
                onClick={() => setClearKeysConfirmOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-[#131d42] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-300 leading-relaxed">
                This will permanently remove all saved API keys ({savedKeysCount} active) from browser storage, IndexedDB backup mirror, and your encrypted Cloud Vault. You may want to export a JSON backup first.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleExportKeysBackup}
                  className="px-3 py-2 text-xs font-medium text-blue-200 bg-blue-500/15 hover:bg-blue-500/25 border border-blue-400/30 rounded-lg cursor-pointer"
                >
                  Export Backup First
                </button>
                <button
                  type="button"
                  onClick={() => setClearKeysConfirmOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#131d42] hover:bg-[#192657] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void executeConfirmedClearKeys()}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete All Keys</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-[340px] max-w-[calc(100vw-2rem)] pointer-events-none"
        >
          {toasts.map((toast) => {
            const borderTone =
              toast.tone === 'error'
                ? 'border-rose-500/45 bg-[#190b16]/95'
                : toast.tone === 'warning'
                  ? 'border-amber-500/40 bg-[#17130a]/95'
                  : toast.tone === 'success'
                    ? 'border-emerald-500/40 bg-[#091819]/95'
                    : 'border-indigo-500/40 bg-[#0b1128]/95';

            return (
              <div
                key={toast.id}
                className={`pointer-events-auto rounded-xl border p-3.5 shadow-2xl backdrop-blur-xs flex items-start gap-2.5 ${borderTone}`}
              >
                <div className="mt-0.5 shrink-0">
                  {toast.tone === 'error' ? (
                    <XCircle className="w-4 h-4 text-rose-400" />
                  ) : toast.tone === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                  ) : toast.tone === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Activity className="w-4 h-4 text-blue-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-xs font-semibold text-white">{toast.title}</div>
                  {toast.message && (
                    <div className="text-[11px] text-slate-300 leading-snug break-words">
                      {toast.message}
                    </div>
                  )}
                  {toast.actionLabel && toast.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        toast.onAction?.();
                        dismissToast(toast.id);
                      }}
                      className="text-[11px] font-semibold text-blue-300 hover:underline cursor-pointer"
                    >
                      {toast.actionLabel}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="p-0.5 text-slate-400 hover:text-white shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
