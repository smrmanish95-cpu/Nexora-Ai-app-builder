import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  Edit3,
  Eye,
  FileCode2,
  FolderTree,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Layout,
  Lock,
  Maximize2,
  Minimize2,
  Monitor,
  Palette,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Rocket,
  Save,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Terminal,
  Trash2,
  Undo2,
  Upload,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { VsCodeCodeEditor } from './VsCodeCodeEditor';
import { detectLanguageFromFilename } from './languageSupport';
import {
  compileBlueprintToFiles,
  generateWebsiteBlueprintFromPrompt,
} from './websiteBuilderGenerators';
import {
  applyApprovedImprovementPatch,
  buildOpenApiSpec,
  exportWebsiteFormatZip,
  runAllFiveAcceptanceTests,
  runTwelveAgentPipeline,
  runWebsiteQaSuite,
} from './websiteQaEngine';
import type {
  AcceptanceTestRunResult,
  BackendStack,
  DatabaseEngine,
  FrontendStack,
  HostingTarget,
  ProjectAssetItem,
  QaTestReport,
  SectionType,
  WebsitePage,
  WebsiteProjectBlueprint,
  WebsiteSection,
  ZipExportFormat,
} from './websiteBuilderTypes';
import type { ProjectFiles } from './templates';

export interface WebsiteBuilderViewProps {
  initialPrompt?: string;
  initialProjectName?: string;
  onSyncToWorkspace: (files: ProjectFiles, projectName: string, prompt: string) => void;
  onCallAiAssist: (params: {
    action: string;
    prompt: string;
    code: string;
    filePath: string;
    projectSummary: string;
  }) => Promise<{ ok: boolean; resultText?: string; error?: string; provider?: string; model?: string }>;
  onTestDatabaseConnection: (params: {
    engine: DatabaseEngine;
    connectionUrl: string;
  }) => Promise<{ ok: boolean; reachable: boolean; latencyMs: number; note: string }>;
  onTriggerHostingDeploy: (
    target: HostingTarget,
    blueprint: WebsiteProjectBlueprint
  ) => void;
  onNotify: (tone: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

type LeftTab = 'explorer' | 'pages' | 'components' | 'assets' | 'database' | 'apis';
type CenterMode = 'preview' | 'visual' | 'code';
type RightTab = 'ai' | 'design' | 'properties' | 'agents';
type ViewportMode = 'desktop' | 'tablet' | 'mobile';

const COPY = {
  en: {
    title: 'NEXORA Website Builder',
    generateBtn: 'Generate Full-Stack App',
    saveBtn: 'Sync to Workspace',
    testBtn: 'Run QA Tests',
    buildBtn: 'Compile & Audit',
    downloadBtn: 'Export ZIP',
    guideTitle: 'Quick Guide (4 Steps)',
    guideSteps: [
      '1. Enter a business, school, hospital, store, or SaaS prompt in English or Hindi and click Generate.',
      '2. Switch Center modes between Live Preview (routes + mobile/tablet), Visual Editor, and Code Editor.',
      '3. Inspect Database ERD & test real DB connectivity, review OpenAPI 3.0 specs, or customize Roles.',
      '4. Run QA Tests, verify all 5 Acceptance Tests, or export any of 5 verified ZIP formats & Deploy configs.',
    ],
  },
  hi: {
    title: 'NEXORA वेबसाइट बिल्डर',
    generateBtn: 'फुल-स्टैक ऐप बनाएं',
    saveBtn: 'वर्कस्पेस में सेव करें',
    testBtn: 'QA टेस्ट चलाएं',
    buildBtn: 'कम्पाइल और जांचें',
    downloadBtn: 'ZIP डाउनलोड करें',
    guideTitle: 'शुरुआती गाइड (4 आसान चरण)',
    guideSteps: [
      '1. हिंदी या अंग्रेजी में वेबसाइट/ऐप विवरण लिखें (जैसे स्कूल, हॉस्पिटल, ई-कॉमर्स) और जनरेट दबाएं।',
      '2. बीच में Live Preview (Desktop/Tablet/Mobile), Visual Editor या Code Editor चुनें।',
      '3. Database ERD देखें, असली कनेक्शन टेस्ट करें, API जांचें और कस्टम रोल्स जोड़ें।',
      '4. QA टेस्ट व 5 स्वीकृति परीक्षण चलाएं और 5 में से किसी भी ZIP फॉर्मेट में प्रोजेक्ट डाउनलोड करें।',
    ],
  },
};

function buildIsolatedPreviewSrcDoc(files: ProjectFiles, activeRouteSlug: string): string {
  const rawHtml = files['index.html'] || '<!doctype html><html><body><p>Empty index.html</p></body></html>';
  const css = files['style.css'] || '';
  const js = files['script.js'] || '';
  const logoSvg = files['assets/logo.svg'] || '';
  const logoDataUri = logoSvg ? `data:image/svg+xml;utf8,${encodeURIComponent(logoSvg)}` : '';

  const bridgeScript = `
<script>
(function(){
  if (!window.location.hash) { window.location.hash = ${JSON.stringify(`#/${activeRouteSlug || 'home'}`)}; }
  var sendLog = function(level, msg){
    try { window.parent.postMessage({ __nexoraPreviewLog: true, level: level, message: String(msg) }, '*'); } catch(_e){}
  };
  var origErr = console.error;
  console.error = function(){
    sendLog('error', Array.prototype.slice.call(arguments).join(' '));
    return origErr.apply(console, arguments);
  };
  var origWarn = console.warn;
  console.warn = function(){
    sendLog('warn', Array.prototype.slice.call(arguments).join(' '));
    return origWarn.apply(console, arguments);
  };
  window.addEventListener('error', function(ev){
    sendLog('error', (ev && ev.message ? ev.message : 'Script runtime error'));
  });
  window.addEventListener('hashchange', function(){
    try { window.parent.postMessage({ __nexoraPreviewRoute: window.location.hash }, '*'); } catch(_e){}
  });
})();
</script>`;

  let doc = rawHtml;
  if (logoDataUri) {
    doc = doc.replace(/src=["']\.\/assets\/logo\.svg["']/g, `src="${logoDataUri}"`);
  }
  doc = doc.replace(
    /<link[^>]+href=["']\.\/style\.css["'][^>]*>/i,
    `<style>\n${css}\n</style>`
  );
  doc = doc.replace(
    /<script[^>]+src=["']\.\/script\.js["'][^>]*><\/script>/i,
    `${bridgeScript}\n<script>\n${js}\n</script>`
  );
  if (!doc.includes('__nexoraPreviewLog')) {
    doc = doc.replace('</body>', `${bridgeScript}\n</body>`);
  }
  return doc;
}

export const WebsiteBuilderView: React.FC<WebsiteBuilderViewProps> = ({
  initialPrompt = '',
  initialProjectName = '',
  onSyncToWorkspace,
  onCallAiAssist,
  onTestDatabaseConnection,
  onTriggerHostingDeploy,
  onNotify,
}) => {
  const [lang, setLang] = useState<'en' | 'hi'>('en');
  const [promptInput, setPromptInput] = useState(
    initialPrompt.trim() ||
      'Create a responsive multi-page hospital management web application with Super Admin, Hospital Admin, Doctor, Reception and Pathology roles'
  );

  const [blueprint, setBlueprint] = useState<WebsiteProjectBlueprint>(() =>
    generateWebsiteBlueprintFromPrompt({
      prompt:
        initialPrompt.trim() ||
        'Create a responsive multi-page hospital management web application with Super Admin, Hospital Admin, Doctor, Reception and Pathology roles',
      customAppName: initialProjectName.trim() || undefined,
    })
  );

  const [undoStack, setUndoStack] = useState<WebsiteProjectBlueprint[]>([]);
  const [redoStack, setRedoStack] = useState<WebsiteProjectBlueprint[]>([]);

  const [leftTab, setLeftTab] = useState<LeftTab>('pages');
  const [centerMode, setCenterMode] = useState<CenterMode>('preview');
  const [rightTab, setRightTab] = useState<RightTab>('ai');
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);

  const [selectedPageId, setSelectedPageId] = useState<string>(() => blueprint.pages[0]?.id || 'page_home');
  const [activeRouteSlug, setActiveRouteSlug] = useState<string>('home');
  const [selectedFile, setSelectedFile] = useState<string>('index.html');
  const [fileFilter, setFileFilter] = useState('');
  const [previewRefreshNonce, setPreviewRefreshNonce] = useState(0);
  const [previewLogs, setPreviewLogs] = useState<Array<{ time: string; level: string; message: string }>>([]);
  const [showLogsDrawer, setShowLogsDrawer] = useState(false);

  // Page management modals/state
  const [newPageTitle, setNewPageTitle] = useState('');
  const [confirmDeletePageId, setConfirmDeletePageId] = useState<string | null>(null);
  const [confirmDeleteAssetId, setConfirmDeleteAssetId] = useState<string | null>(null);

  // Role creator
  const [newRoleName, setNewRoleName] = useState('');

  // Database live connection probe
  const [dbConnUrl, setDbConnUrl] = useState('');
  const [dbTestState, setDbTestState] = useState<{
    running: boolean;
    result: { ok: boolean; reachable: boolean; latencyMs: number; note: string } | null;
  }>({ running: false, result: null });

  // API Explorer interactive tester
  const [selectedApiId, setSelectedApiId] = useState<string>(() => blueprint.apis[0]?.id || 'api_health');
  const [apiTestOutput, setApiTestOutput] = useState<string>('');

  // Code AI Assist state
  const [aiAssistInstruction, setAiAssistInstruction] = useState('');
  const [aiAssistLoading, setAiAssistLoading] = useState(false);
  const [aiAssistResult, setAiAssistResult] = useState<string>('');

  // QA, Agents & Acceptance Tests
  const [qaReport, setQaReport] = useState<QaTestReport>(() => runWebsiteQaSuite(blueprint));
  const agentStates = useMemo(() => runTwelveAgentPipeline(blueprint, qaReport), [blueprint, qaReport]);
  const [acceptanceResults, setAcceptanceResults] = useState<AcceptanceTestRunResult[] | null>(null);
  const [runningAcceptance, setRunningAcceptance] = useState(false);

  // Export ZIP modal
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportStatus, setExportStatus] = useState<string>('');
  const [showGuideModal, setShowGuideModal] = useState(false);
  const assetUploadInputRef = useRef<HTMLInputElement | null>(null);

  const selectedPage: WebsitePage = useMemo(
    () => blueprint.pages.find((p) => p.id === selectedPageId) || blueprint.pages[0],
    [blueprint.pages, selectedPageId]
  );

  const t = COPY[lang];

  // Keep preview logs & route hash synced from isolated iframe
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      const data = ev.data as Record<string, unknown> | null;
      if (!data || typeof data !== 'object') return;
      if (data.__nexoraPreviewLog === true) {
        setPreviewLogs((prev) => [
          {
            time: new Date().toLocaleTimeString(),
            level: String(data.level || 'info'),
            message: String(data.message || ''),
          },
          ...prev.slice(0, 39),
        ]);
      } else if (typeof data.__nexoraPreviewRoute === 'string') {
        const nextSlug = data.__nexoraPreviewRoute.replace(/^#\/?/, '').trim() || 'home';
        setActiveRouteSlug(nextSlug);
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  const commitBlueprintUpdate = (updater: (prev: WebsiteProjectBlueprint) => WebsiteProjectBlueprint, recompile = true) => {
    setUndoStack((u) => [blueprint, ...u.slice(0, 19)]);
    setRedoStack([]);
    setBlueprint((prev) => {
      const updated = updater(prev);
      const compiledFiles = recompile ? compileBlueprintToFiles(updated) : updated.files;
      const next: WebsiteProjectBlueprint = {
        ...updated,
        files: compiledFiles,
        updatedAtMs: Date.now(),
      };
      setQaReport(runWebsiteQaSuite(next));
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const [top, ...rest] = undoStack;
    setUndoStack(rest);
    setRedoStack((r) => [blueprint, ...r.slice(0, 19)]);
    setBlueprint(top);
    setQaReport(runWebsiteQaSuite(top));
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const [top, ...rest] = redoStack;
    setRedoStack(rest);
    setUndoStack((u) => [blueprint, ...u.slice(0, 19)]);
    setBlueprint(top);
    setQaReport(runWebsiteQaSuite(top));
  };

  const handleGenerateFromPrompt = (customPrompt?: string) => {
    const targetPrompt = (customPrompt ?? promptInput).trim();
    if (customPrompt) setPromptInput(targetPrompt);
    const nextBp = generateWebsiteBlueprintFromPrompt({
      prompt: targetPrompt,
      frontendStack: blueprint.frontendStack,
      backendStack: blueprint.backendStack,
      databaseEngine: blueprint.databaseEngine,
    });
    setUndoStack((u) => [blueprint, ...u.slice(0, 19)]);
    setRedoStack([]);
    setBlueprint(nextBp);
    setSelectedPageId(nextBp.pages[0]?.id || 'page_home');
    setActiveRouteSlug(nextBp.pages[0]?.slug || 'home');
    setSelectedApiId(nextBp.apis[0]?.id || 'api_health');
    const report = runWebsiteQaSuite(nextBp);
    setQaReport(report);
    setPreviewLogs([]);
    setPreviewRefreshNonce((n) => n + 1);
    onNotify(
      report.failed === 0 ? 'success' : 'warning',
      `${nextBp.tokens.appName} Generated`,
      `${Object.keys(nextBp.files).length} files created (${nextBp.pages.length} pages, ${nextBp.tables.length} tables, ${nextBp.apis.length} APIs).`
    );
  };

  const handleRunQa = () => {
    const report = runWebsiteQaSuite(blueprint);
    setQaReport(report);
    setRightTab('agents');
    onNotify(
      report.failed === 0 ? 'success' : 'error',
      `QA Suite: ${report.passed}/${report.total} Passed`,
      `${report.failed} failed, ${report.skipped} skipped.`
    );
  };

  const handleCompileBuild = () => {
    commitBlueprintUpdate((prev) => prev, true);
    setPreviewRefreshNonce((n) => n + 1);
    onNotify('success', 'Project Compiled & Audited', 'Rebuilt multi-page frontend, React/TS source, SQL schemas & API routes.');
  };

  const handleSaveToWorkspace = () => {
    onSyncToWorkspace(blueprint.files, blueprint.tokens.appName, blueprint.prompt);
    onNotify('success', 'Synced to NEXORA Workspace', `${Object.keys(blueprint.files).length} files loaded into main Code Editor & Exporter.`);
  };

  // Page operations
  const handleAddPage = () => {
    const title = newPageTitle.trim();
    if (!title) return;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `page-${Date.now()}`;
    if (blueprint.pages.some((p) => p.slug === slug)) {
      onNotify('warning', 'Duplicate Slug', `Page route "#/${slug}" already exists.`);
      return;
    }
    const newPage: WebsitePage = {
      id: `page_${Date.now()}`,
      title,
      slug,
      navLabel: title.slice(0, 18),
      kind: 'custom',
      showInNav: true,
      protected: false,
      allowedRoles: [],
      description: `${title} custom section view`,
      sections: [
        {
          id: `sec_${Date.now()}`,
          type: 'cards',
          title,
          subtitle: 'Custom generated page section ready for editing.',
          columns: 3,
          paddingY: 'normal',
          align: 'left',
          surfaceTone: 'elevated',
          items: [
            { id: 'i1', title: 'Primary Block', badge: 'Active', description: 'Configure copy or connect API data.' },
            { id: 'i2', title: 'Secondary Block', badge: 'Ready', description: 'Add metrics, forms, or tables.' },
          ],
        },
      ],
    };
    commitBlueprintUpdate((prev) => ({
      ...prev,
      pages: [...prev.pages.filter((p) => p.kind !== 'not-found'), newPage, ...prev.pages.filter((p) => p.kind === 'not-found')],
    }));
    setNewPageTitle('');
    setSelectedPageId(newPage.id);
    setActiveRouteSlug(newPage.slug);
  };

  const handleDuplicatePage = (page: WebsitePage) => {
    const copySlug = `${page.slug}-copy`;
    const copyPage: WebsitePage = {
      ...page,
      id: `page_${Date.now()}`,
      title: `${page.title} Copy`,
      navLabel: `${page.navLabel} Copy`,
      slug: copySlug,
      sections: page.sections.map((s) => ({ ...s, id: `${s.id}_copy_${Date.now()}` })),
    };
    commitBlueprintUpdate((prev) => ({
      ...prev,
      pages: [...prev.pages.filter((p) => p.kind !== 'not-found'), copyPage, ...prev.pages.filter((p) => p.kind === 'not-found')],
    }));
    setSelectedPageId(copyPage.id);
  };

  const handleDeletePage = (pageId: string) => {
    if (blueprint.pages.length <= 2) {
      onNotify('warning', 'Cannot Delete', 'At least Home and 404 pages are required.');
      return;
    }
    commitBlueprintUpdate((prev) => ({
      ...prev,
      pages: prev.pages.filter((p) => p.id !== pageId),
    }));
    setConfirmDeletePageId(null);
    setSelectedPageId(blueprint.pages[0]?.id || 'page_home');
  };

  // Visual section editing
  const handleAddSectionToPage = (type: SectionType) => {
    const label = type.charAt(0).toUpperCase() + type.slice(1);
    const newSec: WebsiteSection = {
      id: `sec_${Date.now()}`,
      type,
      title: `${label} Module`,
      subtitle: `Interactive ${type} section configured in NEXORA Website Builder.`,
      ctaText: type === 'hero' || type === 'form' ? 'Submit / Explore' : undefined,
      ctaRoute: 'contact',
      columns: type === 'table' || type === 'form' || type === 'dashboard' ? 1 : 3,
      paddingY: 'normal',
      align: 'left',
      surfaceTone: type === 'hero' ? 'accent' : 'elevated',
      items: [
        { id: `item_${Date.now()}_1`, title: `${label} Entry A`, badge: 'Active', description: 'Editable block copy.' },
        { id: `item_${Date.now()}_2`, title: `${label} Entry B`, badge: 'Verified', description: 'Supports responsive grid.' },
      ],
    };
    commitBlueprintUpdate((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => (p.id === selectedPage.id ? { ...p, sections: [...p.sections, newSec] } : p)),
    }));
  };

  const handleMoveSection = (sectionId: string, dir: -1 | 1) => {
    commitBlueprintUpdate((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => {
        if (p.id !== selectedPage.id) return p;
        const idx = p.sections.findIndex((s) => s.id === sectionId);
        if (idx < 0) return p;
        const nextIdx = idx + dir;
        if (nextIdx < 0 || nextIdx >= p.sections.length) return p;
        const copy = [...p.sections];
        const [moved] = copy.splice(idx, 1);
        copy.splice(nextIdx, 0, moved);
        return { ...p, sections: copy };
      }),
    }));
  };

  const handleUpdateSectionField = (sectionId: string, patch: Partial<WebsiteSection>) => {
    commitBlueprintUpdate((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === selectedPage.id
          ? {
              ...p,
              sections: p.sections.map((s) => (s.id === sectionId ? { ...s, ...patch } : s)),
            }
          : p
      ),
    }));
  };

  const handleDeleteSection = (sectionId: string) => {
    commitBlueprintUpdate((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === selectedPage.id ? { ...p, sections: p.sections.filter((s) => s.id !== sectionId) } : p
      ),
    }));
  };

  // Asset Manager Upload (MIME + 2MB validation)
  const handleAssetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify('error', 'File Too Large', 'Assets are limited to 2 MB per file.');
      return;
    }
    const allowedExt = /\.(png|jpe?g|webp|svg|ico|css|js|txt|json|woff2?)$/i;
    if (!allowedExt.test(file.name)) {
      onNotify('error', 'Unsupported Asset Type', 'Allowed: PNG, JPG, WEBP, SVG, ICO, CSS, JS, JSON, WOFF2.');
      return;
    }
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
    const isText = /\.(svg|css|js|txt|json)$/i.test(cleanName);
    const contentOrDataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      if (isText) reader.readAsText(file);
      else reader.readAsDataURL(file);
    });
    const kind: ProjectAssetItem['kind'] = cleanName.endsWith('.svg')
      ? 'svg'
      : cleanName.endsWith('.css')
        ? 'css'
        : cleanName.endsWith('.js')
          ? 'js'
          : /\.(woff2?)$/i.test(cleanName)
            ? 'font'
            : 'image';
    const assetPath = `assets/${cleanName}`;
    const newAsset: ProjectAssetItem = {
      id: `asset_${Date.now()}`,
      name: cleanName,
      path: `./${assetPath}`,
      kind,
      sizeBytes: file.size,
      mimeType: file.type || 'application/octet-stream',
      contentOrDataUrl,
    };
    commitBlueprintUpdate(
      (prev) => ({
        ...prev,
        assets: [...prev.assets.filter((a) => a.name !== cleanName), newAsset],
        files: { ...prev.files, [assetPath]: contentOrDataUrl },
      }),
      false
    );
    onNotify('success', 'Asset Uploaded', `Added ./${assetPath}`);
  };

  // Code Editor AI Assist
  const runCodeAiAction = async (action: string) => {
    setAiAssistLoading(true);
    setAiAssistResult('');
    try {
      const resp = await onCallAiAssist({
        action,
        prompt: aiAssistInstruction.trim() || `Perform "${action}" cleanly for ${selectedFile}`,
        code: blueprint.files[selectedFile] || '',
        filePath: selectedFile,
        projectSummary: `${blueprint.tokens.appName} (${blueprint.category}, ${blueprint.frontendStack}, ${blueprint.backendStack}, ${blueprint.databaseEngine})`,
      });
      if (!resp.ok || !resp.resultText) {
        onNotify('error', 'AI Assist Notice', resp.error || 'No live AI provider available for this action.');
        setAiAssistResult(`Error: ${resp.error || 'AI provider unavailable.'}`);
      } else {
        setAiAssistResult(resp.resultText);
        onNotify('success', `AI ${action} Ready`, `Generated via ${resp.provider || 'AI'}.`);
      }
    } finally {
      setAiAssistLoading(false);
    }
  };

  // DB Test Connection
  const handleRunDbConnectionTest = async () => {
    setDbTestState({ running: true, result: null });
    try {
      const result = await onTestDatabaseConnection({
        engine: blueprint.databaseEngine,
        connectionUrl: dbConnUrl.trim(),
      });
      setDbTestState({ running: false, result });
      onNotify(result.ok ? 'success' : 'warning', 'Database Connection Check', result.note);
    } catch (err: unknown) {
      const note = err instanceof Error ? err.message : 'Database connection check failed.';
      setDbTestState({ running: false, result: { ok: false, reachable: false, latencyMs: 0, note } });
    }
  };

  const handleRunAcceptanceSuite = async () => {
    setRunningAcceptance(true);
    try {
      const results = await runAllFiveAcceptanceTests();
      setAcceptanceResults(results);
      const passedCount = results.filter((r) => r.overallStatus === 'passed').length;
      onNotify(
        passedCount === results.length ? 'success' : 'warning',
        `Acceptance Tests: ${passedCount}/${results.length} Passed`,
        'All 5 target application types & verified ZIP exports checked.'
      );
    } finally {
      setRunningAcceptance(false);
    }
  };

  const handleExportFormat = async (format: ZipExportFormat) => {
    setExportStatus(`Packaging ${format}...`);
    const res = await exportWebsiteFormatZip(blueprint, format, true);
    if (res.verified) {
      setExportStatus(`Verified & downloaded ${res.filename} (${res.entryCount} files, ${res.byteLength} bytes).`);
      onNotify('success', 'ZIP Export Verified', `${res.filename} (${res.entryCount} files)`);
    } else {
      setExportStatus(`Export verification failed for ${format}.`);
      onNotify('error', 'ZIP Verification Failed', `Archive ${res.filename} could not be verified.`);
    }
  };

  const fileList = useMemo(() => {
    const q = fileFilter.trim().toLowerCase();
    return Object.keys(blueprint.files)
      .sort()
      .filter((k) => !q || k.toLowerCase().includes(q));
  }, [blueprint.files, fileFilter]);

  const previewSrcDoc = useMemo(
    () => buildIsolatedPreviewSrcDoc(blueprint.files, activeRouteSlug),
    [blueprint.files, activeRouteSlug, previewRefreshNonce]
  );

  const selectedApi = useMemo(
    () => blueprint.apis.find((a) => a.id === selectedApiId) || blueprint.apis[0],
    [blueprint.apis, selectedApiId]
  );

  return (
    <div className="flex flex-col h-[calc(100vh-4.5rem)] min-h-[680px] bg-[#060918] text-slate-100 border border-indigo-500/20 rounded-xl overflow-hidden shadow-2xl">
      {/* TOP BAR */}
      <header className="h-14 px-3 bg-[#090e24] border-b border-indigo-500/20 flex items-center justify-between gap-2 overflow-x-auto shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <Globe className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider text-blue-400 font-semibold whitespace-nowrap">
              {t.title}
            </span>
            <input
              type="text"
              value={blueprint.tokens.appName}
              onChange={(e) =>
                commitBlueprintUpdate((prev) => ({
                  ...prev,
                  tokens: { ...prev.tokens, appName: e.target.value },
                  seo: { ...prev.seo, defaultTitle: `${e.target.value} — ${prev.tokens.tagline}` },
                }))
              }
              aria-label="Project Name"
              className="bg-transparent text-xs font-bold text-white focus:outline-none border-b border-transparent focus:border-blue-500 w-44 truncate"
            />
          </div>
        </div>

        {/* Center Top Controls: Undo/Redo + Route + Viewport */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo"
            aria-label="Undo"
            className="p-1.5 rounded-lg bg-[#0d142d] border border-indigo-500/20 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo"
            aria-label="Redo"
            className="p-1.5 rounded-lg bg-[#0d142d] border border-indigo-500/20 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-5 w-px bg-indigo-500/20 mx-1" />

          <select
            value={activeRouteSlug}
            onChange={(e) => {
              setActiveRouteSlug(e.target.value);
              const matched = blueprint.pages.find((p) => p.slug === e.target.value);
              if (matched) setSelectedPageId(matched.id);
              setPreviewRefreshNonce((n) => n + 1);
            }}
            aria-label="Active Preview Route"
            className="bg-[#0d142d] border border-indigo-500/25 rounded-lg px-2 py-1 text-xs font-mono text-blue-300 focus:outline-none"
          >
            {blueprint.pages.map((p) => (
              <option key={p.id} value={p.slug}>
                #/{p.slug} ({p.navLabel})
              </option>
            ))}
          </select>

          <div className="flex items-center bg-[#0d142d] border border-indigo-500/20 rounded-lg p-0.5">
            {(['desktop', 'tablet', 'mobile'] as const).map((vp) => (
              <button
                key={vp}
                type="button"
                onClick={() => setViewport(vp)}
                title={`${vp} viewport`}
                aria-label={`${vp} viewport`}
                className={`p-1 rounded cursor-pointer ${
                  viewport === vp ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {vp === 'desktop' ? (
                  <Monitor className="w-3.5 h-3.5" />
                ) : vp === 'tablet' ? (
                  <Tablet className="w-3.5 h-3.5" />
                ) : (
                  <Smartphone className="w-3.5 h-3.5" />
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPreviewRefreshNonce((n) => n + 1)}
            title="Refresh Live Preview"
            aria-label="Refresh Live Preview"
            className="p-1.5 rounded-lg bg-[#0d142d] border border-indigo-500/20 text-slate-300 hover:text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreenPreview((v) => !v)}
            title="Fullscreen Preview"
            aria-label="Fullscreen Preview"
            className="p-1.5 rounded-lg bg-[#0d142d] border border-indigo-500/20 text-slate-300 hover:text-white cursor-pointer"
          >
            {isFullscreenPreview ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Right Top Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLang((l) => (l === 'en' ? 'hi' : 'en'))}
            className="px-2 py-1 rounded-lg bg-[#0d142d] border border-indigo-500/20 text-[11px] font-semibold text-slate-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'en' ? 'हिंदी' : 'EN'}
          </button>
          <button
            type="button"
            onClick={() => setShowGuideModal(true)}
            title="Beginner Guide"
            aria-label="Beginner Guide"
            className="p-1.5 rounded-lg bg-[#0d142d] border border-indigo-500/20 text-slate-300 hover:text-white cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleSaveToWorkspace}
            className="px-2.5 py-1.5 rounded-lg bg-[#0d142d] hover:bg-[#152045] border border-indigo-500/25 text-xs font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.saveBtn}</span>
          </button>
          <button
            type="button"
            onClick={handleRunQa}
            className="px-2.5 py-1.5 rounded-lg bg-[#0d142d] hover:bg-[#152045] border border-indigo-500/25 text-xs font-semibold text-slate-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${qaReport.failed === 0 ? 'text-emerald-400' : 'text-amber-400'}`} />
            <span>{t.testBtn}</span>
          </button>
          <button
            type="button"
            onClick={handleCompileBuild}
            className="px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-xs font-semibold text-blue-300 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>{t.buildBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setExportStatus('');
              setShowExportModal(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.downloadBtn}</span>
          </button>
        </div>
      </header>

      {/* MAIN 3-COLUMN STUDIO BODY */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        {/* LEFT PANEL */}
        <aside className="w-full lg:w-72 bg-[#080d22] border-b lg:border-b-0 lg:border-r border-indigo-500/20 flex flex-col min-h-0 shrink-0 max-h-72 lg:max-h-none">
          <div className="grid grid-cols-6 border-b border-indigo-500/20 bg-[#060918]">
            {(
              [
                { id: 'explorer', label: 'Files', Icon: FolderTree },
                { id: 'pages', label: 'Pages', Icon: Layout },
                { id: 'components', label: 'UI', Icon: Layers },
                { id: 'assets', label: 'Assets', Icon: ImageIcon },
                { id: 'database', label: 'DB', Icon: Database },
                { id: 'apis', label: 'APIs', Icon: Server },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setLeftTab(id)}
                className={`py-2 px-1 flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer border-b-2 transition-colors ${
                  leftTab === id
                    ? 'border-blue-500 text-blue-400 bg-[#0c1330]'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
            {/* EXPLORER */}
            {leftTab === 'explorer' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={fileFilter}
                  onChange={(e) => setFileFilter(e.target.value)}
                  placeholder="Filter workspace files..."
                  className="w-full bg-[#060918] border border-indigo-500/20 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-200 focus:outline-none focus:border-blue-500"
                />
                <div className="space-y-1">
                  {fileList.map((fp) => (
                    <button
                      key={fp}
                      type="button"
                      onClick={() => {
                        setSelectedFile(fp);
                        setCenterMode('code');
                      }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg font-mono text-[11px] flex items-center justify-between cursor-pointer ${
                        selectedFile === fp && centerMode === 'code'
                          ? 'bg-blue-600/25 text-blue-300 border border-blue-500/30'
                          : 'text-slate-300 hover:bg-[#0e1635]'
                      }`}
                    >
                      <span className="truncate">{fp}</span>
                      <FileCode2 className="w-3 h-3 shrink-0 text-slate-500" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* PAGES MANAGER */}
            {leftTab === 'pages' && (
              <div className="space-y-3">
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="New page title..."
                    className="flex-1 min-w-0 bg-[#060918] border border-indigo-500/20 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddPage}
                    className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                <div className="space-y-1.5">
                  {blueprint.pages.map((p) => (
                    <div
                      key={p.id}
                      className={`p-2.5 rounded-xl border transition-colors space-y-1.5 ${
                        selectedPage.id === p.id
                          ? 'bg-[#101a3f] border-blue-500/50'
                          : 'bg-[#060918] border-indigo-500/15'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPageId(p.id);
                            setActiveRouteSlug(p.slug);
                          }}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="font-semibold text-white truncate">{p.title}</div>
                          <div className="text-[10px] font-mono text-slate-400">#/{p.slug}</div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          {p.protected && <Lock className="w-3 h-3 text-amber-400" />}
                          <button
                            type="button"
                            onClick={() => handleDuplicatePage(p)}
                            title="Duplicate page"
                            className="p-1 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          {p.kind !== 'home' && p.kind !== 'not-found' && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePageId(p.id)}
                              title="Delete page"
                              className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      {selectedPage.id === p.id && p.kind !== 'not-found' && (
                        <div className="pt-1.5 border-t border-indigo-500/15 space-y-1.5">
                          <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                            <span>Protected (Auth Required)</span>
                            <input
                              type="checkbox"
                              checked={p.protected}
                              onChange={(e) =>
                                commitBlueprintUpdate((prev) => ({
                                  ...prev,
                                  pages: prev.pages.map((pg) =>
                                    pg.id === p.id ? { ...pg, protected: e.target.checked } : pg
                                  ),
                                }))
                              }
                            />
                          </label>
                          <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                            <span>Show in Top Nav</span>
                            <input
                              type="checkbox"
                              checked={p.showInNav}
                              onChange={(e) =>
                                commitBlueprintUpdate((prev) => ({
                                  ...prev,
                                  pages: prev.pages.map((pg) =>
                                    pg.id === p.id ? { ...pg, showInNav: e.target.checked } : pg
                                  ),
                                }))
                              }
                            />
                          </label>
                        </div>
                      )}

                      {confirmDeletePageId === p.id && (
                        <div className="p-2 rounded bg-rose-950/50 border border-rose-500/30 flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-rose-200">Delete page?</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeletePage(p.id)}
                              className="px-2 py-0.5 bg-rose-600 text-white rounded cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePageId(null)}
                              className="px-2 py-0.5 bg-slate-800 text-slate-300 rounded cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* COMPONENT & LAYOUT DESIGNERS */}
            {leftTab === 'components' && (
              <div className="space-y-3">
                <div className="p-2.5 rounded-xl bg-[#060918] border border-indigo-500/15 space-y-2">
                  <div className="font-semibold text-blue-300 text-[11px] uppercase tracking-wider">
                    Shell Designers (Header, Sidebar, Footer)
                  </div>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Header Layout</span>
                    <select
                      value={blueprint.tokens.headerStyle}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          tokens: {
                            ...prev.tokens,
                            headerStyle: e.target.value as WebsiteProjectBlueprint['tokens']['headerStyle'],
                          },
                        }))
                      }
                      className="w-full bg-[#0b1128] border border-indigo-500/20 rounded px-2 py-1 text-xs"
                    >
                      <option value="three-zone">Three-Zone Bar (Brand / Nav / Role)</option>
                      <option value="centered">Centered Navigation</option>
                      <option value="minimal">Minimal Compact</option>
                    </select>
                  </label>
                  <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                    <span>Enable App Sidebar</span>
                    <input
                      type="checkbox"
                      checked={blueprint.tokens.sidebarEnabled}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          tokens: { ...prev.tokens, sidebarEnabled: e.target.checked },
                        }))
                      }
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Button / Card Radius ({blueprint.tokens.radiusPx}px)</span>
                    <input
                      type="range"
                      min={2}
                      max={20}
                      value={blueprint.tokens.radiusPx}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          tokens: { ...prev.tokens, radiusPx: Number(e.target.value) },
                        }))
                      }
                      className="w-full"
                    />
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="font-semibold text-blue-300 text-[11px] uppercase tracking-wider">
                    Insert onto "{selectedPage.navLabel}"
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      ['hero', 'features', 'services', 'products', 'form', 'table', 'cards', 'modal', 'dashboard', 'stats'] as const
                    ).map((secType) => (
                      <button
                        key={secType}
                        type="button"
                        onClick={() => {
                          handleAddSectionToPage(secType);
                          setCenterMode('visual');
                        }}
                        className="px-2.5 py-2 rounded-lg bg-[#060918] hover:bg-blue-600/20 border border-indigo-500/20 text-left text-[11px] font-medium capitalize text-slate-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3 h-3 text-blue-400 shrink-0" />
                        <span>{secType}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ASSET MANAGER */}
            {leftTab === 'assets' && (
              <div className="space-y-3">
                <input
                  ref={assetUploadInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.svg,.ico,.css,.js,.json,.woff2"
                  onChange={handleAssetUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => assetUploadInputRef.current?.click()}
                  className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Asset (&lt;= 2MB)</span>
                </button>
                <div className="space-y-2">
                  {blueprint.assets.map((asset) => (
                    <div
                      key={asset.id}
                      className="p-2.5 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] text-white truncate">{asset.name}</div>
                          <div className="text-[10px] text-slate-400">
                            {asset.kind.toUpperCase()} • {asset.sizeBytes} B
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(asset.path);
                              onNotify('info', 'Copied Path', asset.path);
                            }}
                            title="Copy relative path"
                            className="p-1 text-slate-400 hover:text-white cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          {asset.id !== 'asset_logo' && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAssetId(asset.id)}
                              title="Delete asset"
                              className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      {asset.kind === 'image' && asset.contentOrDataUrl.startsWith('data:image') && (
                        <img
                          src={asset.contentOrDataUrl}
                          alt={asset.name}
                          className="w-full h-20 object-contain rounded bg-slate-950 p-1"
                        />
                      )}
                      {confirmDeleteAssetId === asset.id && (
                        <div className="flex items-center justify-between text-[11px] text-rose-300 bg-rose-950/40 px-2 py-1 rounded">
                          <span>Remove asset?</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                const relKey = asset.path.replace(/^\.\//, '');
                                commitBlueprintUpdate((prev) => {
                                  const nextFiles = { ...prev.files };
                                  delete nextFiles[relKey];
                                  return {
                                    ...prev,
                                    assets: prev.assets.filter((a) => a.id !== asset.id),
                                    files: nextFiles,
                                  };
                                }, false);
                                setConfirmDeleteAssetId(null);
                              }}
                              className="px-2 py-0.5 bg-rose-600 text-white rounded cursor-pointer"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAssetId(null)}
                              className="px-2 py-0.5 bg-slate-800 rounded cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* DATABASE DESIGNER + VISUAL ERD + CONNECTION TEST */}
            {leftTab === 'database' && (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-slate-400">Database Engine</span>
                  <select
                    value={blueprint.databaseEngine}
                    onChange={(e) =>
                      commitBlueprintUpdate((prev) => ({
                        ...prev,
                        databaseEngine: e.target.value as DatabaseEngine,
                      }))
                    }
                    className="w-full bg-[#060918] border border-indigo-500/20 rounded-lg px-2.5 py-1.5 text-xs"
                  >
                    <option value="postgresql">PostgreSQL</option>
                    <option value="supabase">Supabase (Postgres + Auth)</option>
                    <option value="firestore">Firebase Firestore</option>
                    <option value="firebase">Firebase Realtime / Firestore</option>
                    <option value="mysql">MySQL 8</option>
                    <option value="sqlite">SQLite</option>
                  </select>
                </label>

                {/* Live DB Connection Probe */}
                <div className="p-2.5 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-2">
                  <div className="text-[11px] font-semibold text-blue-300">Real Connection Check</div>
                  <input
                    type="text"
                    value={dbConnUrl}
                    onChange={(e) => setDbConnUrl(e.target.value)}
                    placeholder={
                      blueprint.databaseEngine === 'supabase' || blueprint.databaseEngine.includes('fire')
                        ? 'https://your-project.supabase.co'
                        : blueprint.databaseEngine === 'sqlite'
                          ? './database/app.db'
                          : 'postgres://host:5432/dbname'
                    }
                    className="w-full bg-[#0b1128] border border-indigo-500/20 rounded px-2 py-1 text-[11px] font-mono text-slate-200"
                  />
                  <button
                    type="button"
                    disabled={dbTestState.running}
                    onClick={handleRunDbConnectionTest}
                    className="w-full py-1.5 rounded bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                  >
                    {dbTestState.running ? 'Probing Server Endpoint...' : 'Test DB Connection'}
                  </button>
                  {dbTestState.result && (
                    <div
                      className={`p-2 rounded text-[11px] border ${
                        dbTestState.result.ok
                          ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                          : 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                      }`}
                    >
                      {dbTestState.result.note} ({dbTestState.result.latencyMs}ms)
                    </div>
                  )}
                </div>

                {/* Visual ERD Diagram */}
                <div className="p-2.5 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-2">
                  <div className="text-[11px] font-semibold text-slate-300">Visual ERD ({blueprint.relations.length} relations)</div>
                  <svg viewBox="0 0 240 120" className="w-full h-28 bg-[#040712] rounded border border-slate-800">
                    {blueprint.tables.slice(0, 4).map((tbl, i) => {
                      const x = 10 + (i % 2) * 120;
                      const y = 10 + Math.floor(i / 2) * 58;
                      return (
                        <g key={tbl.name}>
                          <rect x={x} y={y} width="102" height="44" rx="6" fill="#0f172a" stroke="#3b82f6" strokeWidth="1" />
                          <text x={x + 8} y={y + 16} fill="#93c5fd" fontSize="9" fontFamily="monospace" fontWeight="700">
                            {tbl.name}
                          </text>
                          <text x={x + 8} y={y + 30} fill="#94a3b8" fontSize="8" fontFamily="monospace">
                            {tbl.fields.length} fields • PK:{tbl.fields.find((f) => f.primaryKey)?.name || 'id'}
                          </text>
                        </g>
                      );
                    })}
                    {blueprint.relations.slice(0, 3).map((_, idx) => (
                      <line
                        key={idx}
                        x1={112}
                        y1={32 + idx * 14}
                        x2={130}
                        y2={32 + idx * 14}
                        stroke="#14b8a6"
                        strokeWidth="1.5"
                        strokeDasharray="3 2"
                      />
                    ))}
                  </svg>
                </div>

                {/* Table Inspector */}
                {blueprint.tables.map((tbl) => (
                  <div key={tbl.name} className="p-2.5 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-emerald-400">{tbl.name}</span>
                      <span className="text-[10px] text-slate-400">{tbl.fields.length} cols</span>
                    </div>
                    <div className="space-y-0.5 font-mono text-[10px]">
                      {tbl.fields.map((f) => (
                        <div key={f.name} className="flex items-center justify-between text-slate-300">
                          <span>
                            {f.primaryKey ? 'PK ' : f.foreignKey ? 'FK ' : ''}
                            {f.name}
                          </span>
                          <span className="text-blue-400">{f.type}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* API DESIGNER & EXPLORER */}
            {leftTab === 'apis' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-blue-300">{blueprint.apis.length} REST Endpoints</span>
                  <button
                    type="button"
                    onClick={() => {
                      const spec = JSON.stringify(buildOpenApiSpec(blueprint), null, 2);
                      navigator.clipboard?.writeText(spec);
                      onNotify('success', 'OpenAPI 3.0 Spec Copied', 'Copied openapi.json specification.');
                    }}
                    className="px-2 py-1 rounded bg-[#060918] border border-indigo-500/25 text-[10px] font-mono text-emerald-300 cursor-pointer"
                  >
                    Copy OpenAPI 3.0
                  </button>
                </div>

                <div className="space-y-1.5">
                  {blueprint.apis.map((api) => (
                    <button
                      key={api.id}
                      type="button"
                      onClick={() => setSelectedApiId(api.id)}
                      className={`w-full text-left p-2 rounded-lg border font-mono text-[10px] space-y-1 cursor-pointer ${
                        selectedApi?.id === api.id
                          ? 'bg-[#101a3f] border-blue-500/50'
                          : 'bg-[#060918] border-indigo-500/15'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-blue-400">{api.method}</span>
                        <span className="text-slate-400">{api.rateLimitPerMin}/min</span>
                      </div>
                      <div className="text-white truncate">{api.path}</div>
                    </button>
                  ))}
                </div>

                {selectedApi && (
                  <div className="p-2.5 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-2">
                    <div className="text-[11px] font-semibold text-white">{selectedApi.summary}</div>
                    <div className="text-[10px] text-slate-400">
                      Roles: {selectedApi.allowedRoles.length ? selectedApi.allowedRoles.join(', ') : 'Public'}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setApiTestOutput(
                          JSON.stringify(
                            {
                              simulatedEndpoint: `${selectedApi.method} ${selectedApi.path}`,
                              rateLimitRemaining: selectedApi.rateLimitPerMin - 1,
                              schemaSample: selectedApi.responseSchema,
                            },
                            null,
                            2
                          )
                        )
                      }
                      className="w-full py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-semibold cursor-pointer"
                    >
                      Inspect Contract Response
                    </button>
                    {apiTestOutput && (
                      <pre className="p-2 rounded bg-slate-950 text-[10px] font-mono text-emerald-300 overflow-x-auto">
                        {apiTestOutput}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER WORKSPACE: LIVE PREVIEW / VISUAL EDITOR / CODE EDITOR */}
        <section
          className={
            isFullscreenPreview
              ? 'fixed inset-0 z-50 bg-[#050814] flex flex-col'
              : 'flex-1 min-w-0 flex flex-col bg-[#050814] min-h-0'
          }
        >
          {/* Mode Switch Bar */}
          <div className="h-11 px-3 bg-[#080d22] border-b border-indigo-500/20 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'preview', label: 'Live Preview', Icon: Eye },
                  { id: 'visual', label: 'Visual Section Editor', Icon: Edit3 },
                  { id: 'code', label: 'Code Editor & AI', Icon: Code2 },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCenterMode(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    centerMode === id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-[#0f1735]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLogsDrawer((s) => !s)}
                className="px-2.5 py-1 rounded bg-[#0d142d] border border-indigo-500/20 text-[11px] font-mono text-slate-300 flex items-center gap-1.5 cursor-pointer"
              >
                <Terminal className="w-3 h-3 text-blue-400" />
                <span>Console ({previewLogs.length})</span>
              </button>
              {isFullscreenPreview && (
                <button
                  type="button"
                  onClick={() => setIsFullscreenPreview(false)}
                  className="px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Exit Fullscreen
                </button>
              )}
            </div>
          </div>

          {/* CENTER BODY */}
          <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
            {centerMode === 'preview' && (
              <div className="flex-1 bg-[#03050d] p-3 flex items-center justify-center overflow-auto">
                <div
                  className="h-full bg-slate-950 border border-indigo-500/25 rounded-xl overflow-hidden shadow-2xl transition-all duration-200"
                  style={{
                    width: viewport === 'mobile' ? '390px' : viewport === 'tablet' ? '768px' : '100%',
                    maxWidth: '100%',
                  }}
                >
                  <iframe
                    key={previewRefreshNonce}
                    title={`${blueprint.tokens.appName} Live Preview`}
                    srcDoc={previewSrcDoc}
                    sandbox="allow-scripts allow-modals allow-forms"
                    className="w-full h-full border-0"
                  />
                </div>
              </div>
            )}

            {centerMode === 'visual' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-indigo-500/20">
                  <div>
                    <h2 className="font-bold text-white text-base">
                      Editing Page: {selectedPage.title} (#/{selectedPage.slug})
                    </h2>
                    <p className="text-xs text-slate-400">
                      Reorder sections, adjust grid columns/padding/text, or add new modules from the UI tab.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['hero', 'features', 'form', 'table'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleAddSectionToPage(st)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0d142d] hover:bg-blue-600/25 border border-indigo-500/25 text-xs font-semibold capitalize cursor-pointer"
                      >
                        + {st}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedPage.sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="p-4 rounded-xl bg-[#090f26] border border-indigo-500/25 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-blue-500/15 text-blue-300">
                        {sec.type}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSection(sec.id, -1)}
                          className="px-2 py-0.5 rounded bg-[#0d142d] text-xs text-slate-300 disabled:opacity-40 cursor-pointer"
                        >
                          Up
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedPage.sections.length - 1}
                          onClick={() => handleMoveSection(sec.id, 1)}
                          className="px-2 py-0.5 rounded bg-[#0d142d] text-xs text-slate-300 disabled:opacity-40 cursor-pointer"
                        >
                          Down
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSection(sec.id)}
                          className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          title="Delete section"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <label className="space-y-1 text-xs">
                        <span className="text-slate-400">Section Title</span>
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) => handleUpdateSectionField(sec.id, { title: e.target.value })}
                          className="w-full bg-[#060918] border border-indigo-500/20 rounded-lg px-2.5 py-1.5 text-white"
                        />
                      </label>
                      <label className="space-y-1 text-xs">
                        <span className="text-slate-400">Primary CTA Label</span>
                        <input
                          type="text"
                          value={sec.ctaText || ''}
                          onChange={(e) => handleUpdateSectionField(sec.id, { ctaText: e.target.value })}
                          placeholder="Optional CTA button label"
                          className="w-full bg-[#060918] border border-indigo-500/20 rounded-lg px-2.5 py-1.5 text-white"
                        />
                      </label>
                    </div>

                    <label className="block space-y-1 text-xs">
                      <span className="text-slate-400">Subtitle / Description</span>
                      <textarea
                        rows={2}
                        value={sec.subtitle}
                        onChange={(e) => handleUpdateSectionField(sec.id, { subtitle: e.target.value })}
                        className="w-full bg-[#060918] border border-indigo-500/20 rounded-lg px-2.5 py-1.5 text-white resize-none"
                      />
                    </label>

                    <div className="grid grid-cols-3 gap-3 text-xs">
                      <label className="space-y-1">
                        <span className="text-slate-400">Columns</span>
                        <select
                          value={sec.columns}
                          onChange={(e) =>
                            handleUpdateSectionField(sec.id, { columns: Number(e.target.value) as 1 | 2 | 3 | 4 })
                          }
                          className="w-full bg-[#060918] border border-indigo-500/20 rounded px-2 py-1"
                        >
                          <option value={1}>1 Column</option>
                          <option value={2}>2 Columns</option>
                          <option value={3}>3 Columns</option>
                          <option value={4}>4 Columns</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Spacing</span>
                        <select
                          value={sec.paddingY}
                          onChange={(e) =>
                            handleUpdateSectionField(sec.id, {
                              paddingY: e.target.value as WebsiteSection['paddingY'],
                            })
                          }
                          className="w-full bg-[#060918] border border-indigo-500/20 rounded px-2 py-1"
                        >
                          <option value="compact">Compact</option>
                          <option value="normal">Balanced</option>
                          <option value="spacious">Spacious</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className="text-slate-400">Surface Tone</span>
                        <select
                          value={sec.surfaceTone}
                          onChange={(e) =>
                            handleUpdateSectionField(sec.id, {
                              surfaceTone: e.target.value as WebsiteSection['surfaceTone'],
                            })
                          }
                          className="w-full bg-[#060918] border border-indigo-500/20 rounded px-2 py-1"
                        >
                          <option value="canvas">Canvas</option>
                          <option value="elevated">Elevated</option>
                          <option value="accent">Accent Gradient</option>
                        </select>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {centerMode === 'code' && (
              <div className="flex-1 flex flex-col min-h-0">
                {/* Code Editor AI Actions Bar */}
                <div className="p-2 bg-[#080d22] border-b border-indigo-500/20 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-mono text-blue-300 px-1.5">{selectedFile}</span>
                  <input
                    type="text"
                    value={aiAssistInstruction}
                    onChange={(e) => setAiAssistInstruction(e.target.value)}
                    placeholder="AI instruction (optional)..."
                    className="flex-1 min-w-[160px] bg-[#060918] border border-indigo-500/20 rounded px-2 py-1 text-xs text-white"
                  />
                  {(
                    [
                      ['generate-component', 'Generate Component'],
                      ['fix-code', 'Fix Code'],
                      ['explain-code', 'Explain'],
                      ['refactor-code', 'Refactor'],
                      ['optimize-code', 'Optimize'],
                      ['create-tests', 'Create Tests'],
                    ] as const
                  ).map(([act, lbl]) => (
                    <button
                      key={act}
                      type="button"
                      disabled={aiAssistLoading}
                      onClick={() => runCodeAiAction(act)}
                      className="px-2 py-1 rounded bg-[#0e1738] hover:bg-blue-600/30 border border-indigo-500/25 text-[11px] font-semibold text-slate-200 disabled:opacity-50 cursor-pointer"
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {aiAssistResult && (
                  <div className="max-h-40 overflow-y-auto bg-[#0b132e] border-b border-blue-500/30 p-3 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-blue-300">AI Assistant Output</span>
                      <button
                        type="button"
                        onClick={() => setAiAssistResult('')}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <pre className="whitespace-pre-wrap font-mono text-[11px] text-slate-200">{aiAssistResult}</pre>
                  </div>
                )}

                <div className="flex-1 min-h-0 flex flex-col">
                  <VsCodeCodeEditor
                    value={blueprint.files[selectedFile] || ''}
                    filename={selectedFile}
                    languageId={detectLanguageFromFilename(selectedFile).id}
                    onChange={(nextVal) =>
                      commitBlueprintUpdate(
                        (prev) => ({
                          ...prev,
                          files: { ...prev.files, [selectedFile]: nextVal },
                        }),
                        false
                      )
                    }
                  />
                </div>
              </div>
            )}
          </div>

          {showLogsDrawer && (
            <div className="h-32 bg-[#040712] border-t border-indigo-500/25 p-2.5 overflow-y-auto font-mono text-[11px] space-y-1 shrink-0">
              {previewLogs.length === 0 ? (
                <div className="text-slate-500">Zero runtime console warnings or errors recorded inside live preview.</div>
              ) : (
                previewLogs.map((l, idx) => (
                  <div key={idx} className={l.level === 'error' ? 'text-rose-400' : 'text-amber-300'}>
                    [{l.time}] [{l.level.toUpperCase()}] {l.message}
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* RIGHT PANEL */}
        <aside className="w-full lg:w-80 bg-[#080d22] border-t lg:border-t-0 lg:border-l border-indigo-500/20 flex flex-col min-h-0 shrink-0 max-h-80 lg:max-h-none">
          <div className="grid grid-cols-4 border-b border-indigo-500/20 bg-[#060918]">
            {(
              [
                { id: 'ai', label: 'AI & Fixes', Icon: Sparkles },
                { id: 'design', label: 'Design/SEO', Icon: Palette },
                { id: 'properties', label: 'Auth/Admin', Icon: Lock },
                { id: 'agents', label: 'QA/Deploy', Icon: Rocket },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setRightTab(id)}
                className={`py-2 px-1 flex flex-col items-center gap-0.5 text-[10px] font-semibold cursor-pointer border-b-2 ${
                  rightTab === id
                    ? 'border-blue-500 text-blue-400 bg-[#0c1330]'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4 text-xs">
            {/* AI ASSISTANT + IMPROVEMENT AGENT */}
            {rightTab === 'ai' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="font-semibold text-blue-300 block">Prompt (English / हिंदी)</label>
                  <textarea
                    rows={3}
                    value={promptInput}
                    onChange={(e) => setPromptInput(e.target.value)}
                    placeholder="Describe your website or full-stack web app..."
                    className="w-full bg-[#060918] border border-indigo-500/25 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-blue-500 resize-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={blueprint.frontendStack}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          frontendStack: e.target.value as FrontendStack,
                        }))
                      }
                      className="bg-[#060918] border border-indigo-500/20 rounded-lg px-2 py-1.5 text-[11px]"
                    >
                      <option value="html-css-js">HTML + CSS + JS SPA</option>
                      <option value="react-ts-vite">React + TS + Vite</option>
                    </select>
                    <select
                      value={blueprint.backendStack}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          backendStack: e.target.value as BackendStack,
                        }))
                      }
                      className="bg-[#060918] border border-indigo-500/20 rounded-lg px-2 py-1.5 text-[11px]"
                    >
                      <option value="node-express">Node.js / Express</option>
                      <option value="python-fastapi">Python / FastAPI</option>
                      <option value="none">Static Frontend Only</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleGenerateFromPrompt()}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>{t.generateBtn}</span>
                  </button>
                </div>

                {/* Preset Blueprint Starters */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    1-Click Blueprint Templates
                  </div>
                  <div className="space-y-1.5">
                    {[
                      {
                        label: 'Hospital Suite (5 Roles)',
                        prompt:
                          'Create a hospital management web app with Super Admin, Hospital Admin, Doctor, Reception and Pathology roles',
                      },
                      {
                        label: 'School Portal (Admin + Student)',
                        prompt: 'Build a school management portal with Admin and Student roles, attendance, timetable and fees',
                      },
                      {
                        label: 'E-Commerce Store + Checkout',
                        prompt: 'Build an e-commerce store website with products, search, cart and checkout flow',
                      },
                      {
                        label: 'Full-Stack SaaS + PostgreSQL',
                        prompt: 'Create a full-stack CRM SaaS application with PostgreSQL database, auth and REST APIs',
                      },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleGenerateFromPrompt(preset.prompt)}
                        className="w-full text-left px-2.5 py-2 rounded-lg bg-[#060918] hover:bg-[#111a3d] border border-indigo-500/20 text-[11px] text-slate-200 font-medium cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI Improvement Agent (Approval-gated) */}
                <div className="space-y-2 pt-2 border-t border-indigo-500/20">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-300">Website Improvement Agent</span>
                    <button
                      type="button"
                      disabled={aiAssistLoading}
                      onClick={() => runCodeAiAction('ai-audit')}
                      className="text-[10px] px-2 py-0.5 rounded bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 cursor-pointer"
                    >
                      Live AI Audit
                    </button>
                  </div>
                  {blueprint.improvements.map((imp) => (
                    <div
                      key={imp.id}
                      className="p-2.5 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="uppercase text-blue-300">{imp.category}</span>
                        <span className={imp.severity === 'high' ? 'text-amber-400' : 'text-slate-400'}>
                          {imp.severity}
                        </span>
                      </div>
                      <div className="font-semibold text-white">{imp.title}</div>
                      <div className="text-[11px] text-slate-400">{imp.description}</div>
                      {imp.applied ? (
                        <div className="text-[11px] text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Applied to {imp.targetFile}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            commitBlueprintUpdate((prev) => applyApprovedImprovementPatch(prev, imp.id), false);
                            onNotify('success', 'Improvement Applied', `${imp.title} applied to ${imp.targetFile}.`);
                          }}
                          className="w-full py-1.5 rounded bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/30 text-emerald-200 font-semibold text-[11px] cursor-pointer"
                        >
                          Approve & Apply Patch
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* DESIGN TOKENS & SEO */}
            {rightTab === 'design' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="font-semibold text-blue-300">Theme & Palette</div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400">Primary</span>
                      <input
                        type="color"
                        value={blueprint.tokens.primaryColor}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            tokens: { ...prev.tokens, primaryColor: e.target.value },
                          }))
                        }
                        className="w-full h-8 rounded bg-transparent cursor-pointer"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[11px] text-slate-400">Accent</span>
                      <input
                        type="color"
                        value={blueprint.tokens.accentColor}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            tokens: { ...prev.tokens, accentColor: e.target.value },
                          }))
                        }
                        className="w-full h-8 rounded bg-transparent cursor-pointer"
                      />
                    </label>
                  </div>
                  <label className="flex items-center justify-between text-xs pt-1 cursor-pointer">
                    <span>Light Mode Theme</span>
                    <input
                      type="checkbox"
                      checked={blueprint.tokens.themeMode === 'light'}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          tokens: {
                            ...prev.tokens,
                            themeMode: e.target.checked ? 'light' : 'dark',
                            canvasColor: e.target.checked ? '#f8fafc' : '#070b18',
                            surfaceColor: e.target.checked ? '#ffffff' : '#0f172a',
                            textColor: e.target.checked ? '#0f172a' : '#f8fafc',
                          },
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="space-y-2 pt-3 border-t border-indigo-500/20">
                  <div className="font-semibold text-blue-300">SEO & Structured Metadata</div>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Meta Title</span>
                    <input
                      type="text"
                      value={blueprint.seo.defaultTitle}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          seo: { ...prev.seo, defaultTitle: e.target.value },
                        }))
                      }
                      className="w-full bg-[#060918] border border-indigo-500/20 rounded px-2 py-1.5 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Meta Description</span>
                    <textarea
                      rows={2}
                      value={blueprint.seo.defaultDescription}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          seo: { ...prev.seo, defaultDescription: e.target.value },
                        }))
                      }
                      className="w-full bg-[#060918] border border-indigo-500/20 rounded px-2 py-1.5 text-xs resize-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-400">Canonical Site URL (HTTPS)</span>
                    <input
                      type="text"
                      value={blueprint.seo.siteUrl}
                      onChange={(e) =>
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          seo: { ...prev.seo, siteUrl: e.target.value },
                        }))
                      }
                      className="w-full bg-[#060918] border border-indigo-500/20 rounded px-2 py-1.5 text-xs font-mono"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* AUTHENTICATION, ROLES & ADMIN PANEL DESIGNER */}
            {rightTab === 'properties' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="font-semibold text-blue-300">RBAC Role Manager ({blueprint.roles.length})</div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newRoleName}
                      onChange={(e) => setNewRoleName(e.target.value)}
                      placeholder="Custom role (e.g. Pharmacist)"
                      className="flex-1 min-w-0 bg-[#060918] border border-indigo-500/20 rounded px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const label = newRoleName.trim();
                        if (!label) return;
                        const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                        if (blueprint.roles.some((r) => r.id === slug)) return;
                        commitBlueprintUpdate((prev) => ({
                          ...prev,
                          roles: [
                            ...prev.roles,
                            {
                              id: slug,
                              name: slug,
                              label,
                              description: `Custom role ${label}`,
                              permissions: ['records.read', 'records.update'],
                              dashboardWidgets: ['My Queue', 'Notifications'],
                            },
                          ],
                        }));
                        setNewRoleName('');
                      }}
                      className="px-2.5 py-1 bg-blue-600 text-white rounded text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {blueprint.roles.map((r) => (
                      <div key={r.id} className="p-2 rounded-lg bg-[#060918] border border-indigo-500/15 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">{r.label}</span>
                          {!r.isSystemDefault && blueprint.roles.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                commitBlueprintUpdate((prev) => ({
                                  ...prev,
                                  roles: prev.roles.filter((item) => item.id !== r.id),
                                }))
                              }
                              className="text-slate-400 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400">{r.description}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-indigo-500/20">
                  <div className="font-semibold text-blue-300">Auth & Admin Panel Options</div>
                  {(
                    [
                      ['enforceServerSideRbac', 'Enforce Server-Side RBAC Middleware'],
                      ['registrationEnabled', 'User Self-Registration Route'],
                      ['passwordResetEnabled', 'Password Reset Flow'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={blueprint.auth[key]}
                        onChange={(e) =>
                          commitBlueprintUpdate((prev) => ({
                            ...prev,
                            auth: { ...prev.auth, [key]: e.target.checked },
                          }))
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* 12 AGENTS, QA, 5 ACCEPTANCE TESTS & DEPLOYMENT CENTER */}
            {rightTab === 'agents' && (
              <div className="space-y-4">
                {/* QA Report Summary */}
                <div className="p-3 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Executable QA Report</span>
                    <button
                      type="button"
                      onClick={handleRunQa}
                      className="text-[10px] px-2 py-0.5 rounded bg-blue-600 text-white font-semibold cursor-pointer"
                    >
                      Re-run
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-center font-mono text-[10px]">
                    <div className="p-1.5 rounded bg-emerald-950/40 text-emerald-300">{qaReport.passed} Pass</div>
                    <div className="p-1.5 rounded bg-rose-950/40 text-rose-300">{qaReport.failed} Fail</div>
                    <div className="p-1.5 rounded bg-slate-900 text-slate-400">{qaReport.skipped} Skip</div>
                    <div className="p-1.5 rounded bg-slate-900 text-slate-400">{qaReport.notTested} N/T</div>
                  </div>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {qaReport.checks.map((chk) => (
                      <div key={chk.id} className="flex items-start gap-1.5 text-[10px] border-t border-slate-800/80 pt-1">
                        {chk.status === 'passed' ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                        ) : chk.status === 'failed' ? (
                          <XCircle className="w-3 h-3 text-rose-400 shrink-0 mt-0.5" />
                        ) : (
                          <Activity className="w-3 h-3 text-slate-500 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="font-semibold text-slate-200">{chk.title}</div>
                          <div className="text-slate-400">{chk.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 5 Mandatory Acceptance Tests */}
                <div className="p-3 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-blue-300">Acceptance Tests (1–5)</span>
                    <button
                      type="button"
                      disabled={runningAcceptance}
                      onClick={handleRunAcceptanceSuite}
                      className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[10px] font-semibold cursor-pointer"
                    >
                      {runningAcceptance ? 'Running...' : 'Run All 5 Tests'}
                    </button>
                  </div>
                  {acceptanceResults && (
                    <div className="space-y-1.5">
                      {acceptanceResults.map((r) => (
                        <div key={r.testId} className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] space-y-0.5">
                          <div className="flex items-center justify-between font-semibold">
                            <span className="text-white">{r.testId}: {r.name}</span>
                            <span className={r.overallStatus === 'passed' ? 'text-emerald-400' : 'text-rose-400'}>
                              {r.overallStatus.toUpperCase()}
                            </span>
                          </div>
                          <div className="text-slate-400">
                            {r.generatedFileCount} files • {r.routesPassed}/{r.routesChecked} routes • {r.roles.length} roles • ZIP: {r.zipEntryCount} files ({r.zipByteLength} B)
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Deployment Center */}
                <div className="p-3 rounded-xl bg-[#060918] border border-indigo-500/20 space-y-2">
                  <div className="font-semibold text-blue-300">Deployment Center</div>
                  {(
                    [
                      { target: 'netlify' as const, label: 'Netlify', scope: 'Static / Frontend', cfg: 'netlify.toml' },
                      { target: 'vercel' as const, label: 'Vercel', scope: 'Frontend + Edge', cfg: 'vercel.json' },
                      { target: 'render' as const, label: 'Render', scope: 'Full-Stack & Backend API', cfg: 'render.yaml' },
                      { target: 'railway' as const, label: 'Railway', scope: 'Backend + PostgreSQL', cfg: 'backend/package.json' },
                      { target: 'firebase-hosting' as const, label: 'Firebase Hosting', scope: 'Static / SPA', cfg: 'firebase.json' },
                    ]
                  ).map((d) => (
                    <div
                      key={d.target}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-white text-[11px]">{d.label}</div>
                        <div className="text-[10px] text-slate-400">
                          {d.scope} • {d.cfg}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTriggerHostingDeploy(d.target, blueprint)}
                        className="px-2.5 py-1 rounded bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/35 text-blue-300 text-[10px] font-semibold shrink-0 cursor-pointer"
                      >
                        Prepare
                      </button>
                    </div>
                  ))}
                </div>

                {/* 12 Specialized Website Builder Agents */}
                <div className="space-y-1.5">
                  <div className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-blue-400" />
                    <span>12 Website Builder Agents</span>
                  </div>
                  {agentStates.map((ag) => (
                    <div key={ag.id} className="p-2 rounded-lg bg-[#060918] border border-indigo-500/15 space-y-0.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-white">{ag.name}</span>
                        <span
                          className={
                            ag.status === 'completed'
                              ? 'text-emerald-400'
                              : ag.status === 'failed'
                                ? 'text-rose-400'
                                : 'text-slate-400'
                          }
                        >
                          {ag.status}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">{ag.outputSummary}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* 5-FORMAT ZIP EXPORT MODAL */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#0b1128] border border-indigo-500/30 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-base">Verified Website ZIP Export (5 Formats)</h3>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Every archive runs HTTPS mixed-content sanitization, checks missing files, and verifies non-empty ZIP readability via JSZip before download.
            </p>
            <div className="space-y-2">
              {(
                [
                  { fmt: 'static-html' as const, title: 'Static HTML ZIP', desc: 'index.html, style.css, script.js, manifest.json, SEO & hosting configs' },
                  { fmt: 'react-source' as const, title: 'React Source ZIP', desc: 'Vite React source (src/App.tsx, src/main.tsx, package.json)' },
                  { fmt: 'typescript-source' as const, title: 'TypeScript Source ZIP', desc: 'Typed API client, strict tsconfig.json, OpenAPI 3.0 spec & source' },
                  { fmt: 'full-stack-source' as const, title: 'Full-Stack Source ZIP', desc: 'Frontend + Express/FastAPI backend + SQL schema/migrations + OpenAPI' },
                  { fmt: 'production-build' as const, title: 'Production Build ZIP', desc: 'Ready-to-upload dist/ static bundle + Netlify/Vercel/Firebase configs' },
                ]
              ).map((item) => (
                <button
                  key={item.fmt}
                  type="button"
                  onClick={() => handleExportFormat(item.fmt)}
                  className="w-full text-left p-3 rounded-xl bg-[#060918] hover:bg-[#131d42] border border-indigo-500/20 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <div className="font-semibold text-white text-xs">{item.title}</div>
                    <div className="text-[11px] text-slate-400">{item.desc}</div>
                  </div>
                  <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                </button>
              ))}
            </div>
            {exportStatus && (
              <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{exportStatus}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BEGINNER GUIDE MODAL */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#0b1128] border border-indigo-500/30 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-base">{t.guideTitle}</h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
              {t.guideSteps.map((s, idx) => (
                <li key={idx} className="p-2.5 rounded-lg bg-[#060918] border border-indigo-500/15">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
