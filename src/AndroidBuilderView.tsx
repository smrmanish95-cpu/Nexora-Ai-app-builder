import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  Code2,
  Database,
  Download,
  Eye,
  FileCode2,
  FolderTree,
  Hammer,
  Layers,
  Lock,
  MonitorSmartphone,
  Palette,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Save,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { VsCodeCodeEditor } from './VsCodeCodeEditor';
import { detectLanguageFromFilename } from './languageSupport';
import {
  ALL_ANDROID_COMPONENT_DEFS,
  ANDROID_FEATURE_CATALOG,
  buildAndroidIconSvg,
  buildPermissionsFromFeatures,
  buildPlayStoreMetadata,
  compileAndroidBlueprintToFiles,
  createComponentTemplate,
  createScreenByArchetype,
  generateAndroidBlueprintFromPrompt,
  isValidAndroidPackageId,
} from './androidBuilderGenerators';
import {
  applyAndroidQaAutoFix,
  buildAndroidAgentPipeline,
  downloadVerifiedAndroidArtifact,
  packageVerifiedAndroidSourceZip,
  runAndroidAcceptanceTests,
  runAndroidQaSuite,
  triggerAndroidCiBuildJob,
} from './androidQaBuildEngine';
import type {
  AndroidAcceptanceTestResult,
  AndroidBackendTarget,
  AndroidBuildJob,
  AndroidComponent,
  AndroidComponentType,
  AndroidDevicePreset,
  AndroidFeatureKey,
  AndroidFramework,
  AndroidIconPreset,
  AndroidOrientation,
  AndroidProjectBlueprint,
  AndroidQaReport,
  AndroidScreen,
  AndroidScreenArchetype,
} from './androidBuilderTypes';
import type { ProjectFiles } from './templates';
import type { ArtifactDownloadAuthContext } from './githubClient';

export interface AndroidBuilderViewProps {
  initialPrompt?: string;
  initialProjectName?: string;
  initialPackageId?: string;
  githubToken: string;
  githubRepo: string;
  githubBranch: string;
  artifactAuthContext?: ArtifactDownloadAuthContext;
  onOpenGitHubSettings: () => void;
  onSyncToWorkspace: (
    files: ProjectFiles,
    projectName: string,
    packageId: string,
    prompt: string
  ) => void;
  onCallAndroidAiAssist: (params: {
    action: string;
    framework: AndroidFramework;
    prompt: string;
    code: string;
    filePath: string;
    projectSummary: string;
  }) => Promise<{ ok: boolean; resultText?: string; error?: string; provider?: string; model?: string }>;
  onTestDatabaseConnection: (params: {
    engine: 'firebase' | 'firestore' | 'supabase' | 'postgresql' | 'sqlite';
    connectionUrl: string;
  }) => Promise<{ ok: boolean; reachable: boolean; latencyMs: number; note: string }>;
}

type LeftTab = 'projects' | 'screens' | 'components' | 'assets' | 'files' | 'database' | 'apis';
type CenterMode = 'preview' | 'designer' | 'code';
type RightTab = 'ai' | 'properties' | 'settings' | 'activity';
type SettingsSubTab = 'branding' | 'permissions' | 'signing' | 'playstore';
type ActivitySubTab = 'agents' | 'qa' | 'cicd' | 'downloads';

const SAVED_PROJECTS_STORAGE_KEY = 'nexora_android_builder_saved_v1';

const STARTER_PRESETS: Array<{
  title: string;
  framework: AndroidFramework;
  prompt: string;
}> = [
  {
    title: 'Hospital OPD & Doctor App',
    framework: 'kotlin-native',
    prompt:
      'Create a complete hospital management Android app with admin login, doctor login, patient registration, OPD queue, notifications and reports',
  },
  {
    title: 'E-Commerce Store & Orders',
    framework: 'react-native',
    prompt:
      'Build an ecommerce Android shopping app with login, registration, product catalog, cart, checkout, push notifications and order history',
  },
  {
    title: 'Billing, GST Invoice & Offline Stock',
    framework: 'capacitor',
    prompt:
      'Create a business billing, GST invoice and offline inventory tracker Android app with QR barcode scan and document export',
  },
  {
    title: 'Staff Attendance & Field Check-In',
    framework: 'android-webview',
    prompt:
      'Build an employee attendance and GPS field check-in Android app with offline storage and daily shift reports',
  },
];

const DEVICE_DIMENSIONS: Record<
  AndroidDevicePreset,
  { label: string; width: number; height: number }
> = {
  small: { label: 'Small 360dp', width: 320, height: 580 },
  standard: { label: 'Standard 390dp', width: 356, height: 660 },
  large: { label: 'Large 428dp', width: 392, height: 720 },
  tablet: { label: 'Tablet 768dp', width: 640, height: 480 },
};

const SCREEN_ARCHETYPES: Array<{ archetype: AndroidScreenArchetype; label: string }> = [
  { archetype: 'splash', label: 'Splash' },
  { archetype: 'welcome', label: 'Welcome' },
  { archetype: 'login', label: 'Login' },
  { archetype: 'register', label: 'Registration' },
  { archetype: 'forgot-password', label: 'Forgot Password' },
  { archetype: 'home', label: 'Home' },
  { archetype: 'dashboard', label: 'Dashboard' },
  { archetype: 'profile', label: 'Profile' },
  { archetype: 'settings', label: 'Settings' },
  { archetype: 'notifications', label: 'Notifications' },
  { archetype: 'search', label: 'Search' },
  { archetype: 'reports', label: 'Reports' },
  { archetype: 'admin', label: 'Admin Panel' },
  { archetype: 'custom', label: 'Custom Screen' },
];

const FRAMEWORK_OPTIONS: Array<{ id: AndroidFramework; label: string; subtitle: string }> = [
  { id: 'capacitor', label: 'Capacitor', subtitle: 'HTML/JS/CSS + Native Bridge' },
  { id: 'react-native', label: 'React Native', subtitle: 'TypeScript + Native Views' },
  { id: 'kotlin-native', label: 'Kotlin Native', subtitle: 'Jetpack Compose Material 3' },
  { id: 'android-webview', label: 'Android WebView', subtitle: 'Kotlin AssetLoader Shell' },
];

const BACKEND_OPTIONS: Array<{ id: AndroidBackendTarget; label: string }> = [
  { id: 'local-offline', label: 'Offline Local DB Only' },
  { id: 'firebase', label: 'Firebase Realtime + Auth' },
  { id: 'firestore', label: 'Cloud Firestore' },
  { id: 'supabase', label: 'Supabase PostgreSQL' },
  { id: 'rest-nodejs', label: 'Node.js / Express REST API' },
  { id: 'fastapi', label: 'Python FastAPI Backend' },
  { id: 'postgresql', label: 'PostgreSQL + REST Gateway' },
];

const ICON_PRESETS: Array<{ id: AndroidIconPreset; label: string }> = [
  { id: 'layers', label: 'Stack' },
  { id: 'shield', label: 'Shield' },
  { id: 'bolt', label: 'Spark' },
  { id: 'heart', label: 'Health' },
  { id: 'cart', label: 'Commerce' },
  { id: 'bank', label: 'Finance' },
];

function triggerBlobDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const AndroidBuilderView: React.FC<AndroidBuilderViewProps> = ({
  initialPrompt = '',
  initialProjectName = '',
  initialPackageId = '',
  githubToken,
  githubRepo,
  githubBranch,
  artifactAuthContext,
  onOpenGitHubSettings,
  onSyncToWorkspace,
  onCallAndroidAiAssist,
  onTestDatabaseConnection,
}) => {
  const [blueprint, setBlueprint] = useState<AndroidProjectBlueprint>(() =>
    generateAndroidBlueprintFromPrompt({
      prompt: initialPrompt,
      preferredAppName: initialProjectName,
      preferredPackageId: initialPackageId,
    })
  );
  const [undoStack, setUndoStack] = useState<AndroidProjectBlueprint[]>([]);
  const [redoStack, setRedoStack] = useState<AndroidProjectBlueprint[]>([]);
  const [compiledFiles, setCompiledFiles] = useState<ProjectFiles>(() =>
    compileAndroidBlueprintToFiles(blueprint, githubBranch).files
  );
  const [customOverrides, setCustomOverrides] = useState<Record<string, string>>({});
  const [savedProjects, setSavedProjects] = useState<AndroidProjectBlueprint[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_PROJECTS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as AndroidProjectBlueprint[]) : [];
    } catch {
      return [];
    }
  });

  // UI Navigation states (Section 17 workspace)
  const [leftTab, setLeftTab] = useState<LeftTab>('screens');
  const [centerMode, setCenterMode] = useState<CenterMode>('preview');
  const [rightTab, setRightTab] = useState<RightTab>('ai');
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('branding');
  const [activitySubTab, setActivitySubTab] = useState<ActivitySubTab>('agents');

  // Preview & Designer state
  const [devicePreset, setDevicePreset] = useState<AndroidDevicePreset>('standard');
  const [orientation, setOrientation] = useState<AndroidOrientation>('portrait');
  const [showSplashOverlay, setShowSplashOverlay] = useState(false);
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [confirmDeleteScreenId, setConfirmDeleteScreenId] = useState<string | null>(null);

  // Code Editor + Find & Replace
  const [activeCodeFile, setActiveCodeFile] = useState<string>('www/index.html');
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [fileFilter, setFileFilter] = useState('');

  // Prompt & AI Assistant
  const [promptInput, setPromptInput] = useState(
    initialPrompt || 'Create a complete hospital management Android app with doctor login, patient registration, appointments & notifications'
  );
  const [assistPrompt, setAssistPrompt] = useState('');
  const [assistBusy, setAssistBusy] = useState(false);
  const [assistOutput, setAssistOutput] = useState<string>('');

  // Database connectivity test
  const [dbTestState, setDbTestState] = useState<{
    busy: boolean;
    message: string;
    ok?: boolean;
  }>({ busy: false, message: '' });

  // QA, Acceptance Tests & Build Queue
  const [qaReport, setQaReport] = useState<AndroidQaReport | null>(null);
  const [acceptanceResults, setAcceptanceResults] = useState<AndroidAcceptanceTestResult[]>([]);
  const [runningAcceptance, setRunningAcceptance] = useState(false);
  const [buildJobs, setBuildJobs] = useState<AndroidBuildJob[]>([]);
  const [statusNotice, setStatusNotice] = useState<{
    tone: 'info' | 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [downloadingJobId, setDownloadingJobId] = useState<string | null>(null);
  const [lastVerifiedZipInfo, setLastVerifiedZipInfo] = useState<{
    filename: string;
    fileCount: number;
    byteLength: number;
    generatedAt: string;
  } | null>(null);

  // Preview Interactive State
  const [previewDraftInputs, setPreviewDraftInputs] = useState<Record<string, string>>({});
  const [previewLocalEntries, setPreviewLocalEntries] = useState<Array<{ id: string; text: string }>>([]);
  const [previewOfflineSimulated, setPreviewOfflineSimulated] = useState(false);

  const isHindi = blueprint.languageMode === 'hi';

  const commitBlueprintUpdate = (
    updater: (prev: AndroidProjectBlueprint) => AndroidProjectBlueprint,
    clearFileOverrides = false
  ) => {
    setUndoStack((u) => [...u.slice(-19), blueprint]);
    setRedoStack([]);
    const next = updater(blueprint);
    setBlueprint(next);
    const compiled = compileAndroidBlueprintToFiles(next, githubBranch);
    if (clearFileOverrides) {
      setCustomOverrides({});
      setCompiledFiles(compiled.files);
      setActiveCodeFile(compiled.entryFile);
    } else {
      setCompiledFiles({ ...compiled.files, ...customOverrides });
    }
  };

  useEffect(() => {
    const compiled = compileAndroidBlueprintToFiles(blueprint, githubBranch);
    setCompiledFiles({ ...compiled.files, ...customOverrides });
    if (!compiled.files[activeCodeFile] && !customOverrides[activeCodeFile]) {
      setActiveCodeFile(compiled.entryFile);
    }
  }, [blueprint, githubBranch, customOverrides, activeCodeFile]);

  const handleUndo = () => {
    const prev = undoStack[undoStack.length - 1];
    if (!prev) return;
    setRedoStack((r) => [...r, blueprint]);
    setUndoStack((u) => u.slice(0, -1));
    setBlueprint(prev);
  };

  const handleRedo = () => {
    const next = redoStack[redoStack.length - 1];
    if (!next) return;
    setUndoStack((u) => [...u, blueprint]);
    setRedoStack((r) => r.slice(0, -1));
    setBlueprint(next);
  };

  const activeScreen: AndroidScreen = useMemo(
    () =>
      blueprint.screens.find((s) => s.id === blueprint.activeScreenId) || blueprint.screens[0],
    [blueprint]
  );

  const selectedComponent: AndroidComponent | null = useMemo(
    () =>
      activeScreen?.components.find((c) => c.id === selectedComponentId) ||
      activeScreen?.components[0] ||
      null,
    [activeScreen, selectedComponentId]
  );

  const latestBuildJob = buildJobs[0] || null;
  const agents = useMemo(
    () => buildAndroidAgentPipeline(blueprint, qaReport, latestBuildJob),
    [blueprint, qaReport, latestBuildJob]
  );

  const allFileKeys = useMemo(() => {
    const keys = Object.keys(compiledFiles).sort();
    const q = fileFilter.trim().toLowerCase();
    return q ? keys.filter((k) => k.toLowerCase().includes(q)) : keys;
  }, [compiledFiles, fileFilter]);

  const handleGenerateFromPrompt = (
    customPrompt?: string,
    explicitFramework?: AndroidFramework
  ) => {
    const targetPrompt = (customPrompt ?? promptInput).trim();
    const nextBp = generateAndroidBlueprintFromPrompt({
      prompt: targetPrompt,
      preferredFramework: explicitFramework ?? blueprint.framework,
      languageMode: blueprint.languageMode,
    });
    commitBlueprintUpdate(() => nextBp, true);
    const nextReport = runAndroidQaSuite(
      nextBp,
      compileAndroidBlueprintToFiles(nextBp, githubBranch).files,
      latestBuildJob
    );
    setQaReport(nextReport);
    setStatusNotice({
      tone: 'success',
      text: isHindi
        ? `${nextBp.branding.appName} (${nextBp.framework}) सफलतापूर्वक जनरेट हो गया (${nextBp.screens.length} स्क्रीन)।`
        : `Generated ${nextBp.branding.appName} (${nextBp.framework}) with ${nextBp.screens.length} interactive screens.`,
    });
  };

  const handleSaveProjectLocally = () => {
    const nextList = [blueprint, ...savedProjects.filter((p) => p.id !== blueprint.id)].slice(0, 12);
    setSavedProjects(nextList);
    try {
      localStorage.setItem(SAVED_PROJECTS_STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // Ignore quota issue
    }
    onSyncToWorkspace(
      compiledFiles,
      blueprint.branding.appName,
      blueprint.branding.packageId,
      blueprint.prompt
    );
    setStatusNotice({
      tone: 'success',
      text: `Saved & synced "${blueprint.branding.appName}" (${Object.keys(compiledFiles).length} Android files) to NEXORA workspace.`,
    });
  };

  const handleRunQa = () => {
    const report = runAndroidQaSuite(blueprint, compiledFiles, latestBuildJob);
    setQaReport(report);
    setRightTab('activity');
    setActivitySubTab('qa');
    setStatusNotice({
      tone: report.overallPassed ? 'success' : 'warning',
      text: `QA complete: ${report.passedCount} passed, ${report.failedCount} failed, ${report.notTestedCount} external SDK not-tested.`,
    });
  };

  const handleApplyQaAutoFix = () => {
    const { updatedBlueprint, compiledFiles: fixedFiles } = applyAndroidQaAutoFix(blueprint);
    setCustomOverrides({});
    commitBlueprintUpdate(() => updatedBlueprint, true);
    const nextQa = runAndroidQaSuite(updatedBlueprint, fixedFiles, latestBuildJob);
    setQaReport(nextQa);
    setStatusNotice({
      tone: 'success',
      text: 'Applied Android Debugging Agent auto-fixes (Package ID, HTTPS endpoints, manifest permissions).',
    });
  };

  const handleExportSourceZip = async () => {
    try {
      const result = await packageVerifiedAndroidSourceZip(blueprint, compiledFiles);
      triggerBlobDownload(result.filename, result.blob);
      setLastVerifiedZipInfo({
        filename: result.filename,
        fileCount: result.fileCount,
        byteLength: result.byteLength,
        generatedAt: new Date().toISOString(),
      });
      setStatusNotice({
        tone: 'success',
        text: `Downloaded verified Android Source ZIP: ${result.filename} (${result.fileCount} files, ${(result.byteLength / 1024).toFixed(1)} KB).`,
      });
    } catch (err: unknown) {
      setStatusNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Unable to export Android ZIP.',
      });
    }
  };

  const handleTriggerCiBuild = async (variant: 'debug-apk' | 'release-apk' | 'aab') => {
    setRightTab('activity');
    setActivitySubTab('cicd');

    const updateQueue = (updatedJob: AndroidBuildJob) => {
      setBuildJobs((prev) => {
        const exists = prev.some((j) => j.buildId === updatedJob.buildId);
        return exists
          ? prev.map((j) => (j.buildId === updatedJob.buildId ? updatedJob : j))
          : [updatedJob, ...prev];
      });
    };

    const finalJob = await triggerAndroidCiBuildJob({
      blueprint,
      files: compiledFiles,
      variant,
      githubToken,
      repoFullName: githubRepo,
      branch: githubBranch,
      onJobUpdate: updateQueue,
    });

    if (finalJob.status === 'success') {
      setActivitySubTab('downloads');
      setStatusNotice({
        tone: 'success',
        text: `GitHub Actions verified ${finalJob.verifiedArtifact?.filename}. Ready in Android Download Center.`,
      });
    } else {
      setStatusNotice({
        tone: 'error',
        text: finalJob.failureReason || 'GitHub Actions APK build did not succeed.',
      });
    }
  };

  const handleDownloadVerifiedArtifact = async (job: AndroidBuildJob) => {
    if (job.status !== 'success' || !job.verifiedArtifact) return;
    setDownloadingJobId(job.buildId);
    try {
      const extracted = await downloadVerifiedAndroidArtifact({
        githubToken,
        job,
        authContext: artifactAuthContext,
      });
      triggerBlobDownload(extracted.filename, extracted.blob);
      setStatusNotice({
        tone: 'success',
        text: `Downloaded verified artifact "${extracted.filename}" (${(extracted.blob.size / (1024 * 1024)).toFixed(2)} MB).`,
      });
    } catch (err: unknown) {
      setStatusNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Artifact download failed.',
      });
    } finally {
      setDownloadingJobId(null);
    }
  };

  const handleAiAssistAction = async (
    action: 'explain-code' | 'debug-android' | 'improve-code' | 'generate-file'
  ) => {
    setAssistBusy(true);
    setAssistOutput('');
    const currentCode = compiledFiles[activeCodeFile] || '';
    const res = await onCallAndroidAiAssist({
      action,
      framework: blueprint.framework,
      prompt:
        assistPrompt.trim() ||
        `Review and improve ${activeCodeFile} for ${blueprint.branding.appName} (${blueprint.framework})`,
      code: currentCode,
      filePath: activeCodeFile,
      projectSummary: `App: ${blueprint.branding.appName}, Package: ${blueprint.branding.packageId}, Framework: ${blueprint.framework}, Backend: ${blueprint.backendTarget}`,
    });
    setAssistBusy(false);
    if (!res.ok) {
      setAssistOutput(`Error: ${res.error || 'AI assist unavailable.'}`);
      return;
    }
    setAssistOutput(res.resultText || 'Completed.');
  };

  const handleFindReplaceInActiveFile = () => {
    if (!findQuery) return;
    const current = compiledFiles[activeCodeFile] || '';
    if (!current.includes(findQuery)) {
      setStatusNotice({ tone: 'info', text: `No matches found for "${findQuery}" in ${activeCodeFile}.` });
      return;
    }
    const nextContent = current.split(findQuery).join(replaceQuery);
    setCustomOverrides((prev) => ({ ...prev, [activeCodeFile]: nextContent }));
    setStatusNotice({ tone: 'success', text: `Replaced occurrences of "${findQuery}" in ${activeCodeFile}.` });
  };

  const handleRunAcceptanceSuite = async () => {
    setRunningAcceptance(true);
    try {
      const res = await runAndroidAcceptanceTests();
      setAcceptanceResults(res);
      setRightTab('activity');
      setActivitySubTab('qa');
    } finally {
      setRunningAcceptance(false);
    }
  };

  const handleTestDbConnectivity = async () => {
    if (blueprint.backendTarget === 'local-offline') {
      setDbTestState({
        busy: false,
        ok: true,
        message: 'Local Offline Storage (localStorage / SharedPreferences) active; zero network latency.',
      });
      return;
    }
    setDbTestState({ busy: true, message: 'Probing backend endpoint...' });
    const mappedEngine: 'firebase' | 'firestore' | 'supabase' | 'postgresql' | 'sqlite' =
      blueprint.backendTarget === 'firebase'
        ? 'firebase'
        : blueprint.backendTarget === 'firestore'
          ? 'firestore'
          : blueprint.backendTarget === 'supabase'
            ? 'supabase'
            : 'postgresql';
    const res = await onTestDatabaseConnection({
      engine: mappedEngine,
      connectionUrl: blueprint.backendBaseUrl,
    });
    setDbTestState({
      busy: false,
      ok: res.ok,
      message: `${res.note} (${res.latencyMs}ms)`,
    });
  };

  const addScreen = (archetype: AndroidScreenArchetype) => {
    const newScreen = createScreenByArchetype(archetype, blueprint.branding.appName, {
      defaultName: blueprint.branding.appName,
      tagline: blueprint.branding.splashTagline,
      primaryColor: blueprint.branding.primaryColor,
      secondaryColor: blueprint.branding.secondaryColor,
      accentColor: blueprint.branding.accentColor,
      iconPreset: blueprint.branding.iconPreset,
      tables: blueprint.databaseTables,
      endpoints: blueprint.apiEndpoints,
      sampleColumns: ['Code', 'Item', 'Status'],
      sampleRows: [
        ['#1', 'Sample Record', 'Active'],
        ['#2', 'Queued Item', 'Pending'],
      ],
      listItems: ['Record #1 — Ready', 'Record #2 — Cached Offline'],
    });
    commitBlueprintUpdate((prev) => ({
      ...prev,
      screens: [...prev.screens, newScreen],
      activeScreenId: newScreen.id,
    }));
  };

  const duplicateScreen = (screen: AndroidScreen) => {
    const copyId = `${screen.id}-copy-${Date.now().toString(36).slice(-3)}`;
    const copy: AndroidScreen = {
      ...screen,
      id: copyId,
      name: `${screen.name} Copy`,
      route: `${screen.route}-copy`,
      components: screen.components.map((c, idx) => ({
        ...c,
        id: `${copyId}-cmp-${idx}`,
      })),
    };
    commitBlueprintUpdate((prev) => ({
      ...prev,
      screens: [...prev.screens, copy],
      activeScreenId: copy.id,
    }));
  };

  const deleteScreen = (screenId: string) => {
    if (blueprint.screens.length <= 1) return;
    commitBlueprintUpdate((prev) => {
      const remaining = prev.screens.filter((s) => s.id !== screenId);
      return {
        ...prev,
        screens: remaining,
        activeScreenId:
          prev.activeScreenId === screenId ? remaining[0].id : prev.activeScreenId,
      };
    });
    setConfirmDeleteScreenId(null);
  };

  const addComponentToActiveScreen = (type: AndroidComponentType) => {
    const created = createComponentTemplate(type, activeScreen.components.length + 1);
    commitBlueprintUpdate((prev) => ({
      ...prev,
      screens: prev.screens.map((s) =>
        s.id === activeScreen.id ? { ...s, components: [...s.components, created] } : s
      ),
    }));
    setSelectedComponentId(created.id);
  };

  const moveComponent = (componentId: string, dir: -1 | 1) => {
    commitBlueprintUpdate((prev) => ({
      ...prev,
      screens: prev.screens.map((s) => {
        if (s.id !== activeScreen.id) return s;
        const idx = s.components.findIndex((c) => c.id === componentId);
        if (idx < 0 || idx + dir < 0 || idx + dir >= s.components.length) return s;
        const copy = [...s.components];
        const [item] = copy.splice(idx, 1);
        copy.splice(idx + dir, 0, item);
        return { ...s, components: copy };
      }),
    }));
  };

  const deleteComponent = (componentId: string) => {
    commitBlueprintUpdate((prev) => ({
      ...prev,
      screens: prev.screens.map((s) =>
        s.id === activeScreen.id
          ? { ...s, components: s.components.filter((c) => c.id !== componentId) }
          : s
      ),
    }));
  };

  const updateSelectedComponent = (
    patch: Partial<AndroidComponent> & { propsPatch?: Partial<AndroidComponent['props']> }
  ) => {
    if (!selectedComponent) return;
    commitBlueprintUpdate((prev) => ({
      ...prev,
      screens: prev.screens.map((s) =>
        s.id !== activeScreen.id
          ? s
          : {
              ...s,
              components: s.components.map((c) =>
                c.id !== selectedComponent.id
                  ? c
                  : {
                      ...c,
                      ...patch,
                      props: { ...c.props, ...(patch.propsPatch || {}) },
                    }
              ),
            }
      ),
    }));
  };

  const toggleFeature = (featureKey: AndroidFeatureKey) => {
    commitBlueprintUpdate((prev) => {
      const nextFeatures = { ...prev.features, [featureKey]: !prev.features[featureKey] };
      const nextPerms = buildPermissionsFromFeatures(nextFeatures, true);
      return {
        ...prev,
        features: nextFeatures,
        permissions: nextPerms,
        playStore: buildPlayStoreMetadata(
          prev.branding.appName,
          prev.category,
          prev.branding.packageId,
          nextPerms
        ),
      };
    });
  };

  const packageIdValid = isValidAndroidPackageId(blueprint.branding.packageId);
  const frameSpec = DEVICE_DIMENSIONS[devicePreset];
  const frameW = orientation === 'landscape' ? Math.max(frameSpec.width, frameSpec.height) : Math.min(frameSpec.width, frameSpec.height);
  const frameH = orientation === 'landscape' ? Math.min(frameSpec.width, frameSpec.height) : Math.max(frameSpec.width, frameSpec.height);
  const activeFileLang = detectLanguageFromFilename(activeCodeFile);

  return (
    <div className="flex flex-col h-full min-h-[760px] bg-[#040712] text-slate-100 rounded-xl border border-slate-800/80 overflow-hidden">
      {/* TOP BAR */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-[#080e20] border-b border-slate-800/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg shrink-0 overflow-hidden border border-slate-700"
            dangerouslySetInnerHTML={{ __html: blueprint.branding.iconSvg }}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="Android Project Name"
                value={blueprint.branding.appName}
                onChange={(e) =>
                  commitBlueprintUpdate((prev) => ({
                    ...prev,
                    branding: {
                      ...prev.branding,
                      appName: e.target.value,
                      iconSvg: buildAndroidIconSvg(
                        prev.branding.iconPreset,
                        prev.branding.primaryColor,
                        prev.branding.secondaryColor,
                        e.target.value
                      ),
                    },
                  }))
                }
                className="bg-slate-900/90 border border-slate-700/80 rounded-md px-2 py-0.5 text-sm font-semibold text-white w-44 focus:outline-none focus:border-blue-500"
              />
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-blue-500/15 border border-blue-500/30 text-blue-300">
                {blueprint.framework}
              </span>
              <span className="hidden xl:inline text-[11px] font-mono text-slate-400">
                {blueprint.branding.packageId}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              commitBlueprintUpdate((prev) => ({
                ...prev,
                languageMode: prev.languageMode === 'hi' ? 'en' : 'hi',
              }))
            }
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800"
          >
            {isHindi ? 'EN' : 'हिंदी'}
          </button>

          <button
            type="button"
            onClick={handleSaveProjectLocally}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 border border-slate-700 text-slate-100 hover:bg-slate-800"
          >
            <Save className="w-3.5 h-3.5 text-blue-400" />
            {isHindi ? 'सेव करें' : 'Save'}
          </button>

          <button
            type="button"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title="Undo"
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40 hover:bg-slate-800"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo"
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40 hover:bg-slate-800"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setCenterMode('preview')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
              centerMode === 'preview'
                ? 'bg-blue-600 border-blue-500 text-white'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {isHindi ? 'प्रीव्यू' : 'Preview'}
          </button>

          <button
            type="button"
            onClick={handleRunQa}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-900 border border-slate-700 text-slate-100 hover:bg-slate-800"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            {isHindi ? 'टेस्ट' : 'Test'}
          </button>

          <button
            type="button"
            onClick={() =>
              handleTriggerCiBuild(
                blueprint.signing.buildVariant === 'release-aab'
                  ? 'aab'
                  : blueprint.signing.buildVariant === 'release-apk'
                    ? 'release-apk'
                    : 'debug-apk'
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white"
          >
            <Hammer className="w-3.5 h-3.5" />
            {isHindi ? 'APK बिल्ड' : 'Build APK'}
          </button>

          <button
            type="button"
            onClick={() => {
              setRightTab('activity');
              setActivitySubTab('downloads');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            {isHindi ? 'डाउनलोड' : 'Download'}
          </button>
        </div>
      </header>

      {statusNotice && (
        <div
          className={`px-3 py-2 text-xs flex items-center justify-between border-b ${
            statusNotice.tone === 'success'
              ? 'bg-emerald-950/50 border-emerald-700/40 text-emerald-200'
              : statusNotice.tone === 'warning'
                ? 'bg-amber-950/50 border-amber-700/40 text-amber-200'
                : statusNotice.tone === 'error'
                  ? 'bg-rose-950/50 border-rose-700/40 text-rose-200'
                  : 'bg-blue-950/50 border-blue-700/40 text-blue-200'
          }`}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-[11px] opacity-80 hover:opacity-100 underline ml-3"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3-COLUMN WORKSPACE: LEFT | CENTER | RIGHT */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT PANEL */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[#070b18] flex flex-col min-h-0">
          <div className="grid grid-cols-4 gap-1 p-1.5 border-b border-slate-800/80 bg-[#090f21]">
            {(
              [
                ['projects', 'Projects', Layers],
                ['screens', 'Screens', Smartphone],
                ['components', 'Blocks', Plus],
                ['assets', 'Assets', Palette],
                ['files', 'Files', FolderTree],
                ['database', 'DB', Database],
                ['apis', 'APIs', Server],
              ] as Array<[LeftTab, string, React.ComponentType<{ className?: string }>]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded text-[11px] font-medium transition-colors ${
                  leftTab === id
                    ? 'bg-blue-600/25 text-blue-300 border border-blue-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {leftTab === 'projects' && (
              <div className="space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  1-Click Android App Templates
                </div>
                {STARTER_PRESETS.map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    onClick={() => {
                      setPromptInput(preset.prompt);
                      handleGenerateFromPrompt(preset.prompt, preset.framework);
                    }}
                    className="w-full text-left p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-blue-500/50 transition-colors"
                  >
                    <div className="font-semibold text-slate-100">{preset.title}</div>
                    <div className="text-[11px] text-blue-300 font-mono mt-0.5">
                      Recommended: {preset.framework}
                    </div>
                  </button>
                ))}

                {savedProjects.length > 0 && (
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Saved Android Projects
                    </div>
                    {savedProjects.map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => {
                          commitBlueprintUpdate(() => proj, true);
                          setPromptInput(proj.prompt);
                        }}
                        className="w-full text-left p-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600"
                      >
                        <div className="font-medium text-slate-200">{proj.branding.appName}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {proj.framework} • {proj.branding.packageId}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {leftTab === 'screens' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Screens ({blueprint.screens.length})
                  </span>
                  <select
                    aria-label="Add screen type"
                    defaultValue=""
                    onChange={(e) => {
                      const val = e.target.value as AndroidScreenArchetype;
                      if (val) {
                        addScreen(val);
                        e.target.value = '';
                      }
                    }}
                    className="bg-blue-600/20 border border-blue-500/40 text-blue-200 rounded px-2 py-1 text-[11px]"
                  >
                    <option value="" disabled>
                      + Add Screen
                    </option>
                    {SCREEN_ARCHETYPES.map((a) => (
                      <option key={a.archetype} value={a.archetype} className="bg-slate-900">
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  {blueprint.screens.map((scr) => {
                    const active = scr.id === activeScreen?.id;
                    return (
                      <div
                        key={scr.id}
                        className={`p-2 rounded-lg border transition-colors ${
                          active
                            ? 'bg-blue-600/15 border-blue-500/50'
                            : 'bg-slate-900/70 border-slate-800/80 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setBlueprint((p) => ({ ...p, activeScreenId: scr.id }));
                              setSelectedComponentId(scr.components[0]?.id || null);
                            }}
                            className="text-left flex-1 min-w-0"
                          >
                            <div className="font-semibold text-slate-100 truncate">
                              {scr.name}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {scr.route} • {scr.components.length} blocks
                            </div>
                          </button>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => duplicateScreen(scr)}
                              title="Duplicate screen"
                              className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-slate-300 hover:bg-slate-700"
                            >
                              Copy
                            </button>
                            {blueprint.screens.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  confirmDeleteScreenId === scr.id
                                    ? deleteScreen(scr.id)
                                    : setConfirmDeleteScreenId(scr.id)
                                }
                                title="Delete screen"
                                className={`px-1.5 py-0.5 rounded text-[10px] ${
                                  confirmDeleteScreenId === scr.id
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-slate-800 text-rose-300 hover:bg-rose-950'
                                }`}
                              >
                                {confirmDeleteScreenId === scr.id ? 'Confirm' : 'Del'}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {leftTab === 'components' && (
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Add to "{activeScreen?.name}"
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {ALL_ANDROID_COMPONENT_DEFS.map((cmp) => (
                    <button
                      key={cmp.type}
                      type="button"
                      onClick={() => addComponentToActiveScreen(cmp.type)}
                      className="text-left p-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-blue-500/50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-100">{cmp.label}</span>
                        <Plus className="w-3.5 h-3.5 text-blue-400" />
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{cmp.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'assets' && (
              <div className="space-y-3">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Launcher Icon & Splash Assets
                </div>
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-3">
                  <div
                    className="w-14 h-14 rounded-xl overflow-hidden border border-slate-700 shrink-0"
                    dangerouslySetInnerHTML={{ __html: blueprint.branding.iconSvg }}
                  />
                  <div>
                    <div className="font-semibold text-slate-100">ic_launcher.svg</div>
                    <div className="text-[11px] text-slate-400">Adaptive icon + Android XML mipmap</div>
                  </div>
                </div>
                {blueprint.assets.map((asset) => (
                  <div key={asset.id} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="font-mono text-[11px] text-blue-300">{asset.path}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">Kind: {asset.kind}</div>
                  </div>
                ))}
              </div>
            )}

            {leftTab === 'files' && (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={fileFilter}
                    onChange={(e) => setFileFilter(e.target.value)}
                    placeholder="Filter Android files..."
                    className="w-full pl-8 pr-2 py-1.5 rounded bg-slate-900 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="space-y-1">
                  {allFileKeys.map((filePath) => (
                    <button
                      key={filePath}
                      type="button"
                      onClick={() => {
                        setActiveCodeFile(filePath);
                        setCenterMode('code');
                      }}
                      className={`w-full text-left px-2 py-1.5 rounded font-mono text-[11px] flex items-center gap-1.5 truncate ${
                        activeCodeFile === filePath && centerMode === 'code'
                          ? 'bg-blue-600/20 text-blue-200 border border-blue-500/40'
                          : 'text-slate-300 hover:bg-slate-900'
                      }`}
                    >
                      <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{filePath}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'database' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Database / Backend Integration
                  </label>
                  <select
                    value={blueprint.backendTarget}
                    onChange={(e) =>
                      commitBlueprintUpdate((prev) => ({
                        ...prev,
                        backendTarget: e.target.value as AndroidBackendTarget,
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1.5 text-xs text-slate-100"
                  >
                    {BACKEND_OPTIONS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    HTTPS Base Endpoint
                  </label>
                  <input
                    type="url"
                    value={blueprint.backendBaseUrl}
                    onChange={(e) =>
                      commitBlueprintUpdate((prev) => ({
                        ...prev,
                        backendBaseUrl: e.target.value,
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-md px-2 py-1.5 text-xs font-mono text-slate-100"
                  />
                </div>

                <button
                  type="button"
                  disabled={dbTestState.busy}
                  onClick={handleTestDbConnectivity}
                  className="w-full py-1.5 px-2.5 rounded-md bg-blue-600/20 border border-blue-500/40 text-blue-200 font-medium hover:bg-blue-600/30"
                >
                  {dbTestState.busy ? 'Testing endpoint...' : 'Test Real Backend Connection'}
                </button>
                {dbTestState.message && (
                  <div
                    className={`p-2 rounded border text-[11px] ${
                      dbTestState.ok
                        ? 'bg-emerald-950/40 border-emerald-700/40 text-emerald-200'
                        : 'bg-amber-950/40 border-amber-700/40 text-amber-200'
                    }`}
                  >
                    {dbTestState.message}
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Schemas ({blueprint.databaseTables.length})
                  </div>
                  {blueprint.databaseTables.map((tbl) => (
                    <div key={tbl.name} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                      <div className="font-mono font-semibold text-blue-300">{tbl.name}</div>
                      <div className="mt-1 space-y-0.5 text-[11px] font-mono text-slate-400">
                        {tbl.fields.map((f) => (
                          <div key={f.name}>
                            • {f.name}: <span className="text-slate-300">{f.type}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'apis' && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Generated Mobile API Service Routes
                </div>
                <p className="text-[11px] text-slate-400">
                  Zero API secrets or database keys are bundled into APK source files.
                </p>
                {blueprint.apiEndpoints.map((ep, idx) => (
                  <div key={`${ep.method}-${ep.path}-${idx}`} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-emerald-300">
                        {ep.method} {ep.path}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {ep.requiresAuth ? 'Auth' : 'Public'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{ep.summary}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER PANEL */}
        <main className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-[#050914] flex flex-col min-h-0">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800/80 bg-[#080d1d]">
            <div className="flex items-center gap-1">
              {(
                [
                  ['preview', 'Mobile Preview', Smartphone],
                  ['designer', 'Screen Designer', Layers],
                  ['code', 'Code Editor', Code2],
                ] as Array<[CenterMode, string, React.ComponentType<{ className?: string }>]>
              ).map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setCenterMode(mode)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                    centerMode === mode
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {centerMode === 'preview' && (
              <div className="flex items-center gap-1 text-[11px]">
                <select
                  aria-label="Preview Device Size"
                  value={devicePreset}
                  onChange={(e) => setDevicePreset(e.target.value as AndroidDevicePreset)}
                  className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-200"
                >
                  {Object.entries(DEVICE_DIMENSIONS).map(([id, spec]) => (
                    <option key={id} value={id}>
                      {spec.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setOrientation((o) => (o === 'portrait' ? 'landscape' : 'portrait'))
                  }
                  className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  {devicePreset === 'tablet' ? (
                    <Tablet className="w-3 h-3" />
                  ) : (
                    <MonitorSmartphone className="w-3 h-3" />
                  )}
                  {orientation === 'portrait' ? 'Portrait' : 'Landscape'}
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-auto p-3 flex flex-col">
            {centerMode === 'preview' && (
              <div className="flex flex-col items-center gap-2.5 flex-1">
                <div className="w-full flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-1.5">
                  <span className="text-slate-300 font-medium">
                    Visual Preview — Simulated Mobile UI Runtime (Not Hardware Android Emulator)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewOfflineSimulated((v) => !v)}
                      className={`px-2 py-0.5 rounded border text-[10px] font-mono ${
                        previewOfflineSimulated
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                          : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      }`}
                    >
                      {previewOfflineSimulated ? 'Offline Cache Mode' : 'HTTPS Online Mode'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSplashOverlay(true);
                        setTimeout(() => setShowSplashOverlay(false), 1600);
                      }}
                      className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 hover:bg-slate-700 text-[10px]"
                    >
                      Replay Splash
                    </button>
                  </div>
                </div>

                {/* DEVICE BEZEL */}
                <div
                  style={{
                    width: `${frameW}px`,
                    height: `${frameH}px`,
                    backgroundColor: blueprint.branding.backgroundColor,
                  }}
                  className="max-w-full rounded-[28px] border-[6px] border-slate-800 shadow-2xl flex flex-col overflow-hidden relative shrink-0"
                >
                  {/* Android Status Bar */}
                  <div className="px-4 py-1.5 text-[10px] font-mono flex items-center justify-between text-slate-300 bg-black/30">
                    <span>9:41</span>
                    <span className="truncate max-w-[160px]">{blueprint.branding.packageId}</span>
                    <span>{previewOfflineSimulated ? 'Offline' : '5G • 98%'}</span>
                  </div>

                  {showSplashOverlay ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
                      <div
                        className="w-20 h-20 rounded-2xl overflow-hidden shadow-lg"
                        dangerouslySetInnerHTML={{ __html: blueprint.branding.iconSvg }}
                      />
                      <div className="text-lg font-bold text-white">
                        {blueprint.branding.splashHeadline}
                      </div>
                      <div className="text-xs text-slate-400">
                        {blueprint.branding.splashTagline}
                      </div>
                    </div>
                  ) : (
                    <>
                      {activeScreen?.showTopBar && (
                        <div
                          style={{ backgroundColor: blueprint.branding.surfaceColor }}
                          className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className="w-7 h-7 rounded-lg overflow-hidden shrink-0"
                              dangerouslySetInnerHTML={{ __html: blueprint.branding.iconSvg }}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {activeScreen.title}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">
                                {activeScreen.subtitle}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            v{blueprint.branding.versionName}
                          </span>
                        </div>
                      )}

                      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                        {activeScreen?.components.map((cmp) => (
                          <div
                            key={cmp.id}
                            onClick={() => {
                              setSelectedComponentId(cmp.id);
                              setRightTab('properties');
                            }}
                            style={{ backgroundColor: blueprint.branding.surfaceColor }}
                            className={`rounded-xl p-3 border cursor-pointer transition-colors ${
                              selectedComponent?.id === cmp.id
                                ? 'border-blue-500/70'
                                : 'border-slate-800/90 hover:border-slate-700'
                            }`}
                          >
                            {cmp.type === 'form' ? (
                              <div className="space-y-2">
                                <div className="text-xs font-semibold text-white">
                                  {cmp.props.title || cmp.label}
                                </div>
                                {cmp.props.subtitle && (
                                  <div className="text-[11px] text-slate-400">{cmp.props.subtitle}</div>
                                )}
                                {(cmp.props.items || ['Field']).map((fieldLabel) => {
                                  const key = `${cmp.id}-${fieldLabel}`;
                                  return (
                                    <input
                                      key={key}
                                      type={/password/i.test(fieldLabel) ? 'password' : 'text'}
                                      value={previewDraftInputs[key] || ''}
                                      onChange={(e) =>
                                        setPreviewDraftInputs((p) => ({
                                          ...p,
                                          [key]: e.target.value,
                                        }))
                                      }
                                      placeholder={fieldLabel}
                                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700 text-xs text-slate-100"
                                    />
                                  );
                                })}
                                <button
                                  type="button"
                                  style={{ backgroundColor: blueprint.branding.primaryColor }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const vals = (cmp.props.items || ['Field'])
                                      .map((f) => previewDraftInputs[`${cmp.id}-${f}`]?.trim())
                                      .filter(Boolean);
                                    if (vals.length > 0) {
                                      setPreviewLocalEntries((prev) => [
                                        {
                                          id: Date.now().toString(36),
                                          text: `${vals.join(' • ')} (${previewOfflineSimulated ? 'Offline Saved' : 'Synced'})`,
                                        },
                                        ...prev,
                                      ]);
                                    }
                                    if (cmp.props.navigateToScreenId) {
                                      setBlueprint((p) => ({
                                        ...p,
                                        activeScreenId: cmp.props.navigateToScreenId!,
                                      }));
                                    }
                                  }}
                                  className="w-full py-2 rounded-lg text-xs font-semibold text-white"
                                >
                                  {cmp.props.actionLabel || 'Submit'}
                                </button>
                              </div>
                            ) : cmp.type === 'button' ? (
                              <button
                                type="button"
                                style={{
                                  backgroundColor:
                                    cmp.props.variant === 'primary'
                                      ? blueprint.branding.primaryColor
                                      : 'transparent',
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (cmp.props.navigateToScreenId) {
                                    setBlueprint((p) => ({
                                      ...p,
                                      activeScreenId: cmp.props.navigateToScreenId!,
                                    }));
                                  }
                                }}
                                className={`w-full py-2 rounded-lg text-xs font-semibold ${
                                  cmp.props.variant === 'primary'
                                    ? 'text-white'
                                    : 'border border-slate-700 text-slate-200'
                                }`}
                              >
                                {cmp.props.actionLabel || cmp.label}
                              </button>
                            ) : cmp.type === 'table' ? (
                              <div className="space-y-1.5">
                                <div className="text-xs font-semibold text-white">
                                  {cmp.props.title || cmp.label}
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-[11px] text-left">
                                    <thead>
                                      <tr className="border-b border-slate-700 text-slate-400">
                                        {(cmp.props.columns || []).map((c) => (
                                          <th key={c} className="py-1 pr-2">
                                            {c}
                                          </th>
                                        ))}
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {(cmp.props.rows || []).map((row, rIdx) => (
                                        <tr key={rIdx} className="border-b border-slate-800/70">
                                          {row.map((cell, cIdx) => (
                                            <td key={cIdx} className="py-1 pr-2 text-slate-200">
                                              {cell}
                                            </td>
                                          ))}
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            ) : cmp.type === 'chart' ? (
                              <div className="space-y-1.5">
                                <div className="text-xs font-semibold text-white">
                                  {cmp.props.title || cmp.label}
                                </div>
                                <div className="h-16 flex items-end gap-1.5 pt-2">
                                  {(cmp.props.chartValues || [40, 65, 55, 82, 74]).map((val, i) => (
                                    <div
                                      key={i}
                                      style={{
                                        height: `${Math.max(15, Math.min(100, val))}%`,
                                        backgroundColor: blueprint.branding.primaryColor,
                                      }}
                                      className="flex-1 rounded-t"
                                    />
                                  ))}
                                </div>
                              </div>
                            ) : cmp.type === 'list' ? (
                              <div className="space-y-1.5">
                                <div className="text-xs font-semibold text-white">
                                  {cmp.props.title || cmp.label}
                                </div>
                                {[...previewLocalEntries.map((e) => e.text), ...(cmp.props.items || [])]
                                  .slice(0, 5)
                                  .map((item, i) => (
                                    <div
                                      key={i}
                                      className="text-[11px] text-slate-300 py-1 border-b border-slate-800/70 last:border-0"
                                    >
                                      {item}
                                    </div>
                                  ))}
                              </div>
                            ) : cmp.type === 'search' ? (
                              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700 text-[11px] text-slate-400">
                                <Search className="w-3.5 h-3.5" />
                                <span>{cmp.props.placeholder || 'Search...'}</span>
                              </div>
                            ) : (
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <div className="text-xs font-semibold text-white">
                                    {cmp.props.title || cmp.label}
                                  </div>
                                  {cmp.props.badgeText && (
                                    <span className="text-[10px] font-mono text-blue-300">
                                      {cmp.props.badgeText}
                                    </span>
                                  )}
                                </div>
                                {(cmp.props.subtitle || cmp.props.placeholder) && (
                                  <div className="text-[11px] text-slate-400 mt-0.5">
                                    {cmp.props.subtitle || cmp.props.placeholder}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {activeScreen?.showBottomNav && (
                        <nav
                          style={{ backgroundColor: blueprint.branding.surfaceColor }}
                          className="border-t border-slate-800 px-2 py-1.5 flex items-center justify-around"
                        >
                          {blueprint.screens
                            .filter((s) =>
                              ['home', 'dashboard', 'search', 'notifications', 'profile'].includes(
                                s.archetype
                              )
                            )
                            .slice(0, 5)
                            .map((tab) => (
                              <button
                                key={tab.id}
                                type="button"
                                onClick={() =>
                                  setBlueprint((p) => ({ ...p, activeScreenId: tab.id }))
                                }
                                style={
                                  tab.id === activeScreen.id
                                    ? { color: blueprint.branding.accentColor }
                                    : undefined
                                }
                                className={`px-2 py-1 rounded text-[10px] font-semibold ${
                                  tab.id === activeScreen.id ? 'bg-white/5' : 'text-slate-400'
                                }`}
                              >
                                {tab.name}
                              </button>
                            ))}
                        </nav>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {centerMode === 'designer' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Screen Designer — {activeScreen?.name}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Reorder blocks, switch active screen, or add widgets from the Left Blocks tab.
                    </p>
                  </div>
                  <select
                    value={activeScreen?.id || ''}
                    onChange={(e) =>
                      setBlueprint((p) => ({ ...p, activeScreenId: e.target.value }))
                    }
                    className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-slate-100"
                  >
                    {blueprint.screens.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.route})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  {activeScreen?.components.map((cmp, index) => (
                    <div
                      key={cmp.id}
                      onClick={() => {
                        setSelectedComponentId(cmp.id);
                        setRightTab('properties');
                      }}
                      className={`p-3 rounded-lg border flex items-center justify-between gap-2 cursor-pointer ${
                        selectedComponent?.id === cmp.id
                          ? 'bg-blue-600/15 border-blue-500/60'
                          : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          {index + 1}. {cmp.label}{' '}
                          <span className="font-mono text-[10px] text-blue-300">[{cmp.type}]</span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {cmp.props.title || cmp.props.actionLabel || cmp.props.placeholder || 'Configured block'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveComponent(cmp.id, -1);
                          }}
                          className="px-2 py-1 rounded bg-slate-800 text-[11px] text-slate-200 hover:bg-slate-700"
                        >
                          Up
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveComponent(cmp.id, 1);
                          }}
                          className="px-2 py-1 rounded bg-slate-800 text-[11px] text-slate-200 hover:bg-slate-700"
                        >
                          Down
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteComponent(cmp.id);
                          }}
                          className="p-1.5 rounded bg-slate-800 text-rose-300 hover:bg-rose-950"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {centerMode === 'code' && (
              <div className="flex flex-col flex-1 min-h-[540px] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-lg p-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <select
                      aria-label="Active Android source file"
                      value={activeCodeFile}
                      onChange={(e) => setActiveCodeFile(e.target.value)}
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-slate-100 max-w-[260px]"
                    >
                      {Object.keys(compiledFiles)
                        .sort()
                        .map((k) => (
                          <option key={k} value={k}>
                            {k}
                          </option>
                        ))}
                    </select>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {activeFileLang.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      type="text"
                      value={findQuery}
                      onChange={(e) => setFindQuery(e.target.value)}
                      placeholder="Find..."
                      className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                    />
                    <input
                      type="text"
                      value={replaceQuery}
                      onChange={(e) => setReplaceQuery(e.target.value)}
                      placeholder="Replace..."
                      className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-[11px] text-slate-100"
                    />
                    <button
                      type="button"
                      onClick={handleFindReplaceInActiveFile}
                      className="px-2 py-1 rounded bg-slate-800 text-[11px] text-slate-200 hover:bg-slate-700"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      disabled={assistBusy}
                      onClick={() => {
                        setRightTab('ai');
                        handleAiAssistAction('debug-android');
                      }}
                      className="px-2 py-1 rounded bg-blue-600/25 border border-blue-500/40 text-[11px] text-blue-200 hover:bg-blue-600/35"
                    >
                      AI Debug
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-[460px] flex border border-slate-800 rounded-lg overflow-hidden">
                  <VsCodeCodeEditor
                    filename={activeCodeFile}
                    value={compiledFiles[activeCodeFile] || ''}
                    languageId={activeFileLang.id}
                    onChange={(nextVal) =>
                      setCustomOverrides((prev) => ({
                        ...prev,
                        [activeCodeFile]: nextVal,
                      }))
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </main>

        {/* RIGHT PANEL */}
        <aside className="lg:col-span-4 bg-[#070b18] flex flex-col min-h-0">
          <div className="grid grid-cols-4 gap-1 p-1.5 border-b border-slate-800/80 bg-[#090f21]">
            {(
              [
                ['ai', 'AI Assistant', Sparkles],
                ['properties', 'Properties', Wrench],
                ['settings', 'App Settings', Lock],
                ['activity', 'Build & QA', Activity],
              ] as Array<[RightTab, string, React.ComponentType<{ className?: string }>]>
            ).map(([tab, label, Icon]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRightTab(tab)}
                className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded text-[11px] font-medium ${
                  rightTab === tab
                    ? 'bg-blue-600/25 text-blue-300 border border-blue-500/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {rightTab === 'ai' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    {isHindi
                      ? 'Android ऐप का विवरण (हिंदी / English)'
                      : 'Describe Your Android App (Hindi or English)'}
                  </label>
                  <textarea
                    rows={4}
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder="e.g. Create a hospital management Android app with doctor login, patient intake, notifications & reports"
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 p-2.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Target Android Framework
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FRAMEWORK_OPTIONS.map((fw) => (
                      <button
                        key={fw.id}
                        type="button"
                        onClick={() =>
                          commitBlueprintUpdate(
                            (prev) => ({ ...prev, framework: fw.id }),
                            true
                          )
                        }
                        className={`text-left p-2 rounded-lg border ${
                          blueprint.framework === fw.id
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="font-semibold text-[11px]">{fw.label}</div>
                        <div className="text-[10px] text-slate-400">{fw.subtitle}</div>
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1.5">
                    {blueprint.frameworkReason}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleGenerateFromPrompt()}
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  {isHindi
                    ? 'Android प्रोजेक्ट और स्क्रीन जनरेट करें'
                    : 'Generate Android App & Native Files'}
                </button>

                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Live AI Code & Debugging Assist ({activeCodeFile})
                  </div>
                  <input
                    type="text"
                    value={assistPrompt}
                    onChange={(e) => setAssistPrompt(e.target.value)}
                    placeholder="Ask AI to explain, debug Kotlin/Gradle/TS, or extend this file..."
                    className="w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-2 text-xs text-slate-100"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      disabled={assistBusy}
                      onClick={() => handleAiAssistAction('explain-code')}
                      className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-100"
                    >
                      Explain
                    </button>
                    <button
                      type="button"
                      disabled={assistBusy}
                      onClick={() => handleAiAssistAction('debug-android')}
                      className="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-100"
                    >
                      Debug Fix
                    </button>
                    <button
                      type="button"
                      disabled={assistBusy}
                      onClick={() => handleAiAssistAction('improve-code')}
                      className="py-1.5 rounded bg-blue-600/25 border border-blue-500/40 text-[11px] text-blue-200"
                    >
                      Enhance
                    </button>
                  </div>
                  {assistBusy && (
                    <div className="text-[11px] text-blue-300 flex items-center gap-1.5">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      Querying Android AI Assistant...
                    </div>
                  )}
                  {assistOutput && (
                    <pre className="whitespace-pre-wrap text-[11px] font-mono bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-slate-200 max-h-56 overflow-y-auto">
                      {assistOutput}
                    </pre>
                  )}
                </div>
              </div>
            )}

            {rightTab === 'properties' && (
              <div className="space-y-3">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Active Screen Properties
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">Screen Title</label>
                    <input
                      type="text"
                      value={activeScreen?.title || ''}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          screens: prev.screens.map((s) =>
                            s.id === activeScreen.id ? { ...s, title: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-full mt-0.5 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                    />
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(activeScreen?.showTopBar)}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            screens: prev.screens.map((s) =>
                              s.id === activeScreen.id
                                ? { ...s, showTopBar: e.target.checked }
                                : s
                            ),
                          }))
                        }
                      />
                      Show App Bar
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(activeScreen?.showBottomNav)}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            screens: prev.screens.map((s) =>
                              s.id === activeScreen.id
                                ? { ...s, showBottomNav: e.target.checked }
                                : s
                            ),
                          }))
                        }
                      />
                      Bottom Nav
                    </label>
                  </div>
                </div>

                {selectedComponent ? (
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Component: {selectedComponent.type}
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400">Block Label</label>
                      <input
                        type="text"
                        value={selectedComponent.label}
                        onChange={(e) =>
                          updateSelectedComponent({ label: e.target.value })
                        }
                        className="w-full mt-0.5 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400">Heading / Title</label>
                      <input
                        type="text"
                        value={selectedComponent.props.title || ''}
                        onChange={(e) =>
                          updateSelectedComponent({ propsPatch: { title: e.target.value } })
                        }
                        className="w-full mt-0.5 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400">Action Button Text</label>
                      <input
                        type="text"
                        value={selectedComponent.props.actionLabel || ''}
                        onChange={(e) =>
                          updateSelectedComponent({
                            propsPatch: { actionLabel: e.target.value },
                          })
                        }
                        className="w-full mt-0.5 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400">Navigate To Screen</label>
                      <select
                        value={selectedComponent.props.navigateToScreenId || ''}
                        onChange={(e) =>
                          updateSelectedComponent({
                            propsPatch: { navigateToScreenId: e.target.value || undefined },
                          })
                        }
                        className="w-full mt-0.5 rounded bg-slate-950 border border-slate-700 px-2 py-1 text-xs text-white"
                      >
                        <option value="">None (stay on screen)</option>
                        {blueprint.screens.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.route})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ) : (
                  <div className="text-slate-400">
                    Click any block inside Mobile Preview or Screen Designer to edit its properties.
                  </div>
                )}
              </div>
            )}

            {rightTab === 'settings' && (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                  {(
                    [
                      ['branding', 'Branding'],
                      ['permissions', 'Permissions'],
                      ['signing', 'Signing'],
                      ['playstore', 'Play Store'],
                    ] as Array<[SettingsSubTab, string]>
                  ).map(([sub, label]) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSettingsSubTab(sub)}
                      className={`py-1 rounded text-[11px] font-medium ${
                        settingsSubTab === sub
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {settingsSubTab === 'branding' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="text-[11px] text-slate-400">
                        Android Package ID (e.g. com.company.app)
                      </label>
                      <input
                        type="text"
                        value={blueprint.branding.packageId}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            branding: { ...prev.branding, packageId: e.target.value.trim() },
                          }))
                        }
                        className={`w-full mt-0.5 rounded bg-slate-900 border px-2 py-1.5 font-mono text-xs ${
                          packageIdValid
                            ? 'border-slate-700 text-slate-100'
                            : 'border-rose-500 text-rose-200'
                        }`}
                      />
                      {!packageIdValid && (
                        <div className="text-[11px] text-rose-300 mt-0.5">
                          Invalid format. Use lowercase reverse-domain segments (com.nexora.myapp).
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-slate-400">Version Name</label>
                        <input
                          type="text"
                          value={blueprint.branding.versionName}
                          onChange={(e) =>
                            commitBlueprintUpdate((prev) => ({
                              ...prev,
                              branding: { ...prev.branding, versionName: e.target.value },
                            }))
                          }
                          className="w-full mt-0.5 rounded bg-slate-900 border border-slate-700 px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400">Version Code</label>
                        <input
                          type="number"
                          min={1}
                          value={blueprint.branding.versionCode}
                          onChange={(e) =>
                            commitBlueprintUpdate((prev) => ({
                              ...prev,
                              branding: {
                                ...prev.branding,
                                versionCode: Math.max(1, Number(e.target.value) || 1),
                              },
                            }))
                          }
                          className="w-full mt-0.5 rounded bg-slate-900 border border-slate-700 px-2 py-1 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[11px] text-slate-400">Primary</label>
                        <input
                          type="color"
                          value={blueprint.branding.primaryColor}
                          onChange={(e) =>
                            commitBlueprintUpdate((prev) => ({
                              ...prev,
                              branding: {
                                ...prev.branding,
                                primaryColor: e.target.value,
                                iconSvg: buildAndroidIconSvg(
                                  prev.branding.iconPreset,
                                  e.target.value,
                                  prev.branding.secondaryColor,
                                  prev.branding.appName
                                ),
                              },
                            }))
                          }
                          className="w-full h-8 rounded bg-slate-900 border border-slate-700"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400">Secondary</label>
                        <input
                          type="color"
                          value={blueprint.branding.secondaryColor}
                          onChange={(e) =>
                            commitBlueprintUpdate((prev) => ({
                              ...prev,
                              branding: {
                                ...prev.branding,
                                secondaryColor: e.target.value,
                                iconSvg: buildAndroidIconSvg(
                                  prev.branding.iconPreset,
                                  prev.branding.primaryColor,
                                  e.target.value,
                                  prev.branding.appName
                                ),
                              },
                            }))
                          }
                          className="w-full h-8 rounded bg-slate-900 border border-slate-700"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400">Accent</label>
                        <input
                          type="color"
                          value={blueprint.branding.accentColor}
                          onChange={(e) =>
                            commitBlueprintUpdate((prev) => ({
                              ...prev,
                              branding: { ...prev.branding, accentColor: e.target.value },
                            }))
                          }
                          className="w-full h-8 rounded bg-slate-900 border border-slate-700"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-slate-400 mb-1">Adaptive Icon Style</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {ICON_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              commitBlueprintUpdate((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  iconPreset: preset.id,
                                  iconSvg: buildAndroidIconSvg(
                                    preset.id,
                                    prev.branding.primaryColor,
                                    prev.branding.secondaryColor,
                                    prev.branding.appName
                                  ),
                                },
                              }))
                            }
                            className={`py-1.5 rounded border text-[11px] ${
                              blueprint.branding.iconPreset === preset.id
                                ? 'bg-blue-600/20 border-blue-500 text-blue-200'
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {settingsSubTab === 'permissions' && (
                  <div className="space-y-2.5">
                    <div className="text-[11px] text-slate-400">
                      Toggle only required device features. AndroidManifest.xml stays strictly scoped.
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ANDROID_FEATURE_CATALOG.map((feat) => (
                        <label
                          key={feat.key}
                          className="flex items-start gap-2 p-2 rounded bg-slate-900 border border-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(blueprint.features[feat.key])}
                            onChange={() => toggleFeature(feat.key)}
                            className="mt-0.5"
                          />
                          <div>
                            <div className="font-medium text-slate-100">{feat.label}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-slate-800 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Active AndroidManifest Permissions ({blueprint.permissions.filter((p) => p.enabled).length})
                      </div>
                      {blueprint.permissions
                        .filter((p) => p.enabled)
                        .map((perm) => (
                          <div key={perm.id} className="p-2 rounded bg-slate-900 border border-slate-800">
                            <div className="font-mono text-[11px] text-emerald-300">
                              {perm.manifestPermission}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {perm.humanExplanation}
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {settingsSubTab === 'signing' && (
                  <div className="space-y-2.5">
                    <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-700/40 text-[11px] text-emerald-200">
                      Security Policy: Keystore passwords and `.jks` private keys are NEVER stored in source code or client logs. Configure them strictly inside your GitHub Repository Settings → Secrets and variables → Actions.
                    </div>

                    <div>
                      <label className="text-[11px] text-slate-400">Default CI Output Variant</label>
                      <select
                        value={blueprint.signing.buildVariant}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            signing: {
                              ...prev.signing,
                              buildVariant: e.target.value as 'debug' | 'release-apk' | 'release-aab',
                            },
                          }))
                        }
                        className="w-full mt-0.5 rounded bg-slate-900 border border-slate-700 px-2 py-1.5 text-xs text-white"
                      >
                        <option value="debug">Debug APK (assembleDebug — no keystore required)</option>
                        <option value="release-apk">Signed Release APK (assembleRelease)</option>
                        <option value="release-aab">Signed Google Play Bundle AAB (bundleRelease)</option>
                      </select>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                      <div className="font-semibold text-slate-200">
                        Required GitHub Actions Encrypted Secrets (Release/AAB)
                      </div>
                      <ul className="font-mono text-[11px] text-blue-300 space-y-1">
                        <li>• {blueprint.signing.keystoreSecretName} (base64 encoded .jks)</li>
                        <li>• {blueprint.signing.storePasswordSecretName}</li>
                        <li>• {blueprint.signing.keyAliasSecretName}</li>
                        <li>• {blueprint.signing.keyPasswordSecretName}</li>
                      </ul>
                      <div className="text-[11px] text-slate-400 pt-1">
                        Generate keystore locally:{' '}
                        <code className="text-slate-200">
                          keytool -genkeypair -v -keystore release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
                        </code>
                      </div>
                    </div>
                  </div>
                )}

                {settingsSubTab === 'playstore' && (
                  <div className="space-y-2.5">
                    <div className="p-2.5 rounded-lg bg-blue-950/30 border border-blue-700/40 text-[11px] text-blue-200">
                      Google Play Publishing Prep assists with listing metadata, privacy policy, and AAB builds. Upload and store review submission are completed inside Google Play Console.
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400">Short Description (max 80 chars)</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={blueprint.playStore.shortDescription}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            playStore: { ...prev.playStore, shortDescription: e.target.value },
                          }))
                        }
                        className="w-full mt-0.5 rounded bg-slate-900 border border-slate-700 px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400">Privacy Policy Markdown Draft</label>
                      <textarea
                        rows={5}
                        value={blueprint.playStore.privacyPolicyMarkdown}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            playStore: {
                              ...prev.playStore,
                              privacyPolicyMarkdown: e.target.value,
                            },
                          }))
                        }
                        className="w-full mt-0.5 rounded bg-slate-900 border border-slate-700 p-2 font-mono text-[11px]"
                      />
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800 space-y-1">
                      <div className="font-semibold text-slate-200">Screenshot Checklist</div>
                      {blueprint.playStore.screenshotPlan.map((item) => (
                        <div key={item} className="text-[11px] text-slate-400">
                          • {item}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {rightTab === 'activity' && (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                  {(
                    [
                      ['agents', '10 Agents'],
                      ['qa', 'QA & Tests'],
                      ['cicd', 'APK CI/CD'],
                      ['downloads', 'Downloads'],
                    ] as Array<[ActivitySubTab, string]>
                  ).map(([sub, label]) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setActivitySubTab(sub)}
                      className={`py-1 rounded text-[11px] font-medium ${
                        activitySubTab === sub
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {activitySubTab === 'agents' && (
                  <div className="space-y-2">
                    {agents.map((ag) => (
                      <div
                        key={ag.id}
                        className="p-2.5 rounded-lg bg-slate-900 border border-slate-800"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                            <Bot className="w-3.5 h-3.5 text-blue-400" />
                            <span>{ag.name}</span>
                          </div>
                          <span
                            className={`text-[10px] font-mono uppercase ${
                              ag.status === 'completed'
                                ? 'text-emerald-300'
                                : ag.status === 'warning'
                                  ? 'text-amber-300'
                                  : ag.status === 'working'
                                    ? 'text-blue-300'
                                    : 'text-slate-400'
                            }`}
                          >
                            {ag.status}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">{ag.summary}</div>
                      </div>
                    ))}
                  </div>
                )}

                {activitySubTab === 'qa' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleRunQa}
                        className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs"
                      >
                        Run Android QA Suite
                      </button>
                      {qaReport && !qaReport.overallPassed && (
                        <button
                          type="button"
                          onClick={handleApplyQaAutoFix}
                          className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs"
                        >
                          Apply Auto-Fix
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={runningAcceptance}
                        onClick={handleRunAcceptanceSuite}
                        className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-xs"
                      >
                        {runningAcceptance ? 'Running 8 Tests...' : 'Run Tests 1–8'}
                      </button>
                    </div>

                    {qaReport && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] text-slate-400">
                          {qaReport.passedCount} passed • {qaReport.failedCount} failed •{' '}
                          {qaReport.warningCount} warnings • {qaReport.notTestedCount} external SDK not-tested
                        </div>
                        {qaReport.checks.map((chk) => (
                          <div
                            key={chk.id}
                            className="p-2 rounded bg-slate-900 border border-slate-800 flex items-start gap-2"
                          >
                            {chk.status === 'passed' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            ) : chk.status === 'failed' ? (
                              <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                            ) : (
                              <ShieldCheck className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <div className="font-semibold text-slate-100">
                                {chk.title}{' '}
                                <span className="font-mono text-[10px] uppercase text-slate-400">
                                  [{chk.status}]
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">{chk.detail}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {acceptanceResults.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-slate-800">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Acceptance Suite (Tests 1–8)
                        </div>
                        {acceptanceResults.map((t) => (
                          <div
                            key={t.testId}
                            className="p-2 rounded bg-slate-900 border border-slate-800"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-100">
                                {t.testId}: {t.title}
                              </span>
                              <span
                                className={`font-mono text-[10px] ${
                                  t.statusLabel === 'PASSED'
                                    ? 'text-emerald-300'
                                    : t.statusLabel.startsWith('PARTIAL')
                                      ? 'text-amber-300'
                                      : 'text-rose-300'
                                }`}
                              >
                                {t.statusLabel}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{t.details}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activitySubTab === 'cicd' && (
                  <div className="space-y-3">
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-100">
                          GitHub Actions Android CI/CD
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {githubRepo ? `${githubRepo}@${githubBranch}` : 'Not Connected'}
                        </span>
                      </div>
                      {!githubToken || !githubRepo ? (
                        <div className="text-[11px] text-amber-200 space-y-2">
                          <p>
                            Android APK / AAB compilation requires Java 17 + Android SDK + Gradle inside GitHub Actions. Connect your GitHub PAT and repository to run real cloud builds (no fake APKs are ever generated).
                          </p>
                          <button
                            type="button"
                            onClick={onOpenGitHubSettings}
                            className="px-2.5 py-1 rounded bg-amber-600/25 border border-amber-500/40 text-amber-200 hover:bg-amber-600/35"
                          >
                            Configure GitHub CI/CD Connection
                          </button>
                        </div>
                      ) : (
                        <div className="text-[11px] text-emerald-300">
                          Connected to GitHub repository {githubRepo}. Ready to trigger remote Gradle compilation.
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleTriggerCiBuild('debug-apk')}
                          className="py-1.5 px-2 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold text-[11px]"
                        >
                          Build Debug APK
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTriggerCiBuild('release-apk')}
                          className="py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-[11px]"
                        >
                          Signed Release
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTriggerCiBuild('aab')}
                          className="py-1.5 px-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-[11px]"
                        >
                          Play AAB
                        </button>
                      </div>
                    </div>

                    {buildJobs.map((job) => (
                      <div
                        key={job.buildId}
                        className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-white">
                            {job.buildId} • {job.variant}
                          </span>
                          <span
                            className={`text-[10px] font-mono uppercase ${
                              job.status === 'success'
                                ? 'text-emerald-300'
                                : job.status === 'failed'
                                  ? 'text-rose-300'
                                  : 'text-blue-300'
                            }`}
                          >
                            {job.status} ({job.progress}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded bg-slate-800 overflow-hidden">
                          <div
                            style={{ width: `${job.progress}%` }}
                            className={`h-full ${
                              job.status === 'failed'
                                ? 'bg-rose-500'
                                : job.status === 'success'
                                  ? 'bg-emerald-500'
                                  : 'bg-blue-500'
                            }`}
                          />
                        </div>
                        {job.failureReason && (
                          <div className="p-2 rounded bg-rose-950/40 border border-rose-700/40 text-[11px] text-rose-200 flex items-center justify-between gap-2">
                            <span>{job.failureReason}</span>
                            <button
                              type="button"
                              onClick={() => handleTriggerCiBuild(job.variant)}
                              className="px-2 py-0.5 rounded bg-rose-700 text-white shrink-0"
                            >
                              Retry
                            </button>
                          </div>
                        )}
                        <pre className="text-[10px] font-mono bg-slate-950 border border-slate-800 rounded p-2 text-slate-300 max-h-36 overflow-y-auto whitespace-pre-wrap">
                          {job.logs.join('\n')}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}

                {activitySubTab === 'downloads' && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-white">1. Android Source Project ZIP</div>
                          <div className="text-[11px] text-slate-400">
                            {blueprint.branding.appName} • {blueprint.branding.packageId} • v{blueprint.branding.versionName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleExportSourceZip}
                          className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Export ZIP
                        </button>
                      </div>
                      {lastVerifiedZipInfo && (
                        <div className="text-[11px] font-mono text-emerald-300">
                          Verified ZIP: {lastVerifiedZipInfo.filename} ({lastVerifiedZipInfo.fileCount} files,{' '}
                          {(lastVerifiedZipInfo.byteLength / 1024).toFixed(1)} KB)
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2.5">
                      <div className="font-semibold text-white">
                        {isHindi
                          ? '2–4. असली APK (.apk) और Play AAB डाउनलोड'
                          : '2–4. Compiled Debug APK, Signed Release APK & Play AAB'}
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {isHindi
                          ? 'असली .apk फाइल बनने के लिए Java 17 + Android SDK + Gradle चाहिए (ब्राउज़र सीधे APK कम्पाइल नहीं कर सकता)। नीचे से GitHub Actions Cloud Build चलाने पर असली .apk डाउनलोड बटन यहाँ अपने-आप खुल जाएगा।'
                          : 'Compiling a real installable .apk binary requires Java 17 + Android SDK + Gradle via GitHub Actions Cloud CI. Once the cloud build finishes, the real .apk / .aab download button unlocks right here.'}
                      </p>

                      {buildJobs.filter((j) => j.status === 'success' && j.verifiedArtifact).length === 0 ? (
                        <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-2">
                          <div className="text-[11px] text-amber-200">
                            {isHindi
                              ? 'अभी कोई कम्पाइल्ड APK तैयार नहीं है। पहले Cloud APK Build चलाएँ (या ऊपर से Source ZIP तुरंत डाउनलोड करें):'
                              : 'No compiled .apk artifact built yet in this session:'}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {githubToken && githubRepo ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleTriggerCiBuild('debug-apk')}
                                  className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs inline-flex items-center gap-1"
                                >
                                  <Hammer className="w-3.5 h-3.5" />
                                  {isHindi ? 'असली Debug APK बनाएँ' : 'Build Debug APK Now'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleTriggerCiBuild('release-apk')}
                                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium text-xs"
                                >
                                  Signed Release APK
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={onOpenGitHubSettings}
                                className="px-3 py-1.5 rounded bg-amber-600/25 border border-amber-500/40 text-amber-200 hover:bg-amber-600/35 font-semibold text-xs"
                              >
                                {isHindi
                                  ? 'APK बनाने के लिए GitHub कनेक्ट करें'
                                  : 'Connect GitHub to Build Real APK'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setActivitySubTab('cicd')}
                              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
                            >
                              {isHindi ? 'CI/CD लॉग्स देखें' : 'Open APK CI/CD Tab'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        buildJobs
                          .filter((j) => j.status === 'success' && j.verifiedArtifact)
                          .map((job) => (
                            <div
                              key={job.buildId}
                              className="p-2.5 rounded bg-slate-950 border border-emerald-700/40 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-emerald-300">
                                  {job.verifiedArtifact!.filename}
                                </span>
                                <span className="text-[10px] font-mono text-slate-400">
                                  Build {job.buildId} •{' '}
                                  {(job.verifiedArtifact!.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {job.appName} ({job.packageId}) v{job.versionName} • Verified{' '}
                                {new Date(job.verifiedArtifact!.verifiedAt).toLocaleString()}
                              </div>
                              <button
                                type="button"
                                disabled={downloadingJobId === job.buildId}
                                onClick={() => handleDownloadVerifiedArtifact(job)}
                                className="w-full py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs"
                              >
                                {downloadingJobId === job.buildId
                                  ? 'Downloading Verified Binary...'
                                  : `Download ${job.verifiedArtifact!.filename}`}
                              </button>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
