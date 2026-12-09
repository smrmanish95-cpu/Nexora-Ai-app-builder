import type { ProjectFiles } from './templates';

export type AndroidCategory =
  | 'business'
  | 'education'
  | 'hospital'
  | 'ecommerce'
  | 'banking-demo'
  | 'inventory'
  | 'crm'
  | 'erp'
  | 'booking'
  | 'social'
  | 'utility'
  | 'custom';

export type AndroidFramework =
  | 'capacitor'
  | 'react-native'
  | 'kotlin-native'
  | 'android-webview';

export type AndroidBackendTarget =
  | 'local-offline'
  | 'firebase'
  | 'firestore'
  | 'supabase'
  | 'rest-nodejs'
  | 'fastapi'
  | 'postgresql';

export type AndroidScreenArchetype =
  | 'splash'
  | 'welcome'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'home'
  | 'dashboard'
  | 'profile'
  | 'settings'
  | 'notifications'
  | 'search'
  | 'reports'
  | 'admin'
  | 'custom';

export type AndroidComponentType =
  | 'text'
  | 'button'
  | 'input'
  | 'form'
  | 'card'
  | 'list'
  | 'table'
  | 'tabs'
  | 'drawer'
  | 'bottom-nav'
  | 'dialog'
  | 'chart'
  | 'image'
  | 'search'
  | 'notification';

export type AndroidFeatureKey =
  | 'camera'
  | 'image-picker'
  | 'file-upload'
  | 'notifications'
  | 'location'
  | 'qr-scanner'
  | 'offline-storage'
  | 'connectivity'
  | 'deep-linking'
  | 'share'
  | 'pdf-view'
  | 'document-export';

export type AndroidDevicePreset = 'small' | 'standard' | 'large' | 'tablet';
export type AndroidOrientation = 'portrait' | 'landscape';

export interface AndroidPermissionSpec {
  id: string;
  manifestPermission: string;
  label: string;
  sensitivity: 'normal' | 'runtime' | 'special';
  requiredByFeature: AndroidFeatureKey | 'core';
  humanExplanation: string;
  enabled: boolean;
}

export interface AndroidComponent {
  id: string;
  type: AndroidComponentType;
  label: string;
  props: {
    title?: string;
    subtitle?: string;
    placeholder?: string;
    actionLabel?: string;
    navigateToScreenId?: string;
    items?: string[];
    badgeText?: string;
    variant?: 'primary' | 'secondary' | 'surface' | 'alert';
    columns?: string[];
    rows?: string[][];
    chartValues?: number[];
  };
}

export interface AndroidScreen {
  id: string;
  name: string;
  route: string;
  archetype: AndroidScreenArchetype;
  title: string;
  subtitle: string;
  showTopBar: boolean;
  showBottomNav: boolean;
  requiresAuth: boolean;
  components: AndroidScreenComponent[];
}

export type AndroidScreenComponent = AndroidComponent;

export type AndroidIconPreset = 'layers' | 'shield' | 'bolt' | 'heart' | 'cart' | 'bank';

export interface AndroidBrandingConfig {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  compileSdk: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  surfaceColor: string;
  fontFamily: 'Plus Jakarta Sans' | 'Inter' | 'Roboto' | 'Space Grotesk';
  iconPreset: AndroidIconPreset;
  iconSvg: string;
  splashHeadline: string;
  splashTagline: string;
}

export interface AndroidSigningConfig {
  buildVariant: 'debug' | 'release-apk' | 'release-aab';
  keystoreSecretName: string;
  storePasswordSecretName: string;
  keyAliasSecretName: string;
  keyPasswordSecretName: string;
  keystoreFileHint: string;
  minifyEnabled: boolean;
  shrinkResources: boolean;
}

export interface AndroidPlayStoreMetadata {
  shortDescription: string;
  fullDescription: string;
  supportEmail: string;
  privacyPolicyUrl: string;
  privacyPolicyMarkdown: string;
  categoryLabel: string;
  contentRating: 'Everyone' | 'Teen' | 'Business Utility';
  screenshotPlan: string[];
  dataSafetySummary: string[];
}

export interface AndroidDatabaseField {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'timestamp' | 'json';
  required?: boolean;
}

export interface AndroidDatabaseTable {
  name: string;
  fields: AndroidDatabaseField[];
}

export interface AndroidApiEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  summary: string;
  requiresAuth: boolean;
}

export interface AndroidAssetItem {
  id: string;
  name: string;
  path: string;
  kind: 'svg' | 'icon' | 'splash' | 'data';
  content: string;
}

export interface AndroidProjectBlueprint {
  id: string;
  prompt: string;
  languageMode: 'en' | 'hi';
  category: AndroidCategory;
  framework: AndroidFramework;
  recommendedFramework: AndroidFramework;
  frameworkReason: string;
  backendTarget: AndroidBackendTarget;
  backendBaseUrl: string;
  includeAuth: boolean;
  offlineSyncEnabled: boolean;
  features: Record<AndroidFeatureKey, boolean>;
  permissions: AndroidPermissionSpec[];
  branding: AndroidBrandingConfig;
  signing: AndroidSigningConfig;
  playStore: AndroidPlayStoreMetadata;
  screens: AndroidScreen[];
  activeScreenId: string;
  databaseTables: AndroidDatabaseTable[];
  apiEndpoints: AndroidApiEndpoint[];
  assets: AndroidAssetItem[];
  architectureNotes: string[];
  updatedAt: string;
}

export type AndroidAgentRoleId =
  | 'android-planner'
  | 'android-architecture'
  | 'mobile-ui-designer'
  | 'kotlin-rn-developer'
  | 'backend-integration'
  | 'database'
  | 'permission-security'
  | 'testing'
  | 'debugging'
  | 'apk-build';

export interface AndroidAgentActivity {
  id: AndroidAgentRoleId;
  name: string;
  responsibility: string;
  status: 'idle' | 'working' | 'completed' | 'warning';
  summary: string;
  durationMs: number;
}

export type AndroidQaCheckStatus = 'passed' | 'failed' | 'warning' | 'not-tested';

export interface AndroidQaCheck {
  id: string;
  category:
    | 'package-id'
    | 'manifest'
    | 'dependencies'
    | 'gradle'
    | 'resources'
    | 'syntax'
    | 'security'
    | 'https-api'
    | 'unit-tests'
    | 'ci-sdk';
  title: string;
  status: AndroidQaCheckStatus;
  detail: string;
  autoFixable?: boolean;
  executionScope: 'browser-static-js' | 'external-android-sdk';
}

export interface AndroidQaReport {
  ranAt: string;
  framework: AndroidFramework;
  overallPassed: boolean;
  passedCount: number;
  failedCount: number;
  warningCount: number;
  notTestedCount: number;
  checks: AndroidQaCheck[];
  suggestedFixes: string[];
}

export type AndroidBuildArtifactType = 'source-zip' | 'debug-apk' | 'release-apk' | 'aab';

export interface AndroidVerifiedArtifact {
  artifactId: number;
  name: string;
  filename: string;
  type: AndroidBuildArtifactType;
  sizeBytes: number;
  archiveDownloadUrl: string;
  verifiedAt: string;
  extractedBinary: boolean;
}

export interface AndroidBuildJob {
  buildId: string;
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  framework: AndroidFramework;
  variant: 'debug-apk' | 'release-apk' | 'aab';
  status: 'queued' | 'pushing' | 'building' | 'verifying' | 'success' | 'failed';
  progress: number;
  createdAt: string;
  updatedAt: string;
  repoFullName: string;
  branch: string;
  commitSha?: string;
  workflowRunId?: number;
  workflowRunUrl?: string;
  logs: string[];
  failureReason?: string;
  verifiedArtifact?: AndroidVerifiedArtifact;
}

export interface AndroidAcceptanceTestResult {
  testId: string;
  title: string;
  passed: boolean;
  statusLabel: 'PASSED' | 'FAILED' | 'PARTIAL (LIVE CREDENTIALS REQUIRED)';
  details: string;
  durationMs: number;
}

export interface CompiledAndroidProject {
  files: ProjectFiles;
  framework: AndroidFramework;
  packageId: string;
  entryFile: string;
  buildCommands: string[];
}
