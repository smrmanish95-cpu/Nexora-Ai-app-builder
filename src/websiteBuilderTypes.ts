/**
 * NEXORA AI - Advanced AI Website & Full-Stack Web Application Builder Types
 */

import type { ProjectFiles } from './templates';

export type WebsiteCategory =
  | 'business'
  | 'portfolio'
  | 'corporate'
  | 'ecommerce'
  | 'hospital'
  | 'school'
  | 'college'
  | 'crm'
  | 'erp'
  | 'inventory'
  | 'accounting'
  | 'billing'
  | 'saas'
  | 'admin'
  | 'education'
  | 'booking'
  | 'government'
  | 'custom';

export type FrontendStack = 'html-css-js' | 'react-ts-vite';
export type BackendStack = 'none' | 'node-express' | 'python-fastapi';
export type DatabaseEngine =
  | 'firebase'
  | 'firestore'
  | 'supabase'
  | 'postgresql'
  | 'mysql'
  | 'sqlite';

export type SectionType =
  | 'hero'
  | 'features'
  | 'services'
  | 'products'
  | 'about'
  | 'contact'
  | 'stats'
  | 'dashboard'
  | 'table'
  | 'form'
  | 'cards'
  | 'auth'
  | 'modal'
  | 'custom';

export interface SectionItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  badge?: string;
  price?: string;
  image?: string;
  actionLabel?: string;
  targetRoute?: string;
}

export interface WebsiteSection {
  id: string;
  type: SectionType;
  title: string;
  subtitle: string;
  ctaText?: string;
  ctaRoute?: string;
  secondaryCtaText?: string;
  secondaryCtaRoute?: string;
  imageUrl?: string;
  items: SectionItem[];
  columns: 1 | 2 | 3 | 4;
  paddingY: 'compact' | 'normal' | 'spacious';
  align: 'left' | 'center';
  surfaceTone: 'canvas' | 'elevated' | 'accent';
}

export type PageRoleKind =
  | 'home'
  | 'about'
  | 'services'
  | 'products'
  | 'contact'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'profile'
  | 'settings'
  | 'admin'
  | 'users'
  | 'reports'
  | 'not-found'
  | 'custom';

export interface WebsitePage {
  id: string;
  title: string;
  slug: string;
  navLabel: string;
  kind: PageRoleKind;
  showInNav: boolean;
  protected: boolean;
  allowedRoles: string[];
  description: string;
  sections: WebsiteSection[];
}

export interface DesignTokens {
  appName: string;
  tagline: string;
  logoSvg: string;
  themeMode: 'dark' | 'light';
  primaryColor: string;
  accentColor: string;
  canvasColor: string;
  surfaceColor: string;
  textColor: string;
  displayFont: 'Plus Jakarta Sans' | 'Outfit' | 'Manrope' | 'Playfair Display' | 'Bricolage Grotesque';
  bodyFont: 'DM Sans' | 'Plus Jakarta Sans' | 'Manrope' | 'Public Sans';
  radiusPx: number;
  spacingScale: 'compact' | 'balanced' | 'airy';
  headerStyle: 'three-zone' | 'centered' | 'minimal';
  footerStyle: 'columns' | 'minimal';
  sidebarEnabled: boolean;
}

export interface DbFieldSchema {
  name: string;
  type: string;
  primaryKey?: boolean;
  foreignKey?: { table: string; field: string };
  nullable?: boolean;
  unique?: boolean;
  indexed?: boolean;
  defaultValue?: string;
}

export interface DbTableSchema {
  name: string;
  description: string;
  fields: DbFieldSchema[];
  indexes: string[];
  sampleRows: Array<Record<string, string | number | boolean>>;
}

export interface DbRelationSchema {
  id: string;
  fromTable: string;
  fromField: string;
  toTable: string;
  toField: string;
  cardinality: '1:1' | '1:N' | 'N:M';
}

export interface ApiEndpointSpec {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  summary: string;
  category: 'auth' | 'users' | 'crud' | 'database' | 'reports' | 'upload' | 'search';
  authRequired: boolean;
  allowedRoles: string[];
  rateLimitPerMin: number;
  requestSchema: Record<string, string>;
  responseSchema: Record<string, string>;
}

export interface RoleDefinition {
  id: string;
  name: string;
  label: string;
  description: string;
  permissions: string[];
  dashboardWidgets: string[];
  isSystemDefault?: boolean;
}

export interface SeoConfig {
  siteUrl: string;
  defaultTitle: string;
  defaultDescription: string;
  keywords: string[];
  ogImage: string;
  twitterHandle: string;
  canonicalBase: string;
  structuredDataType: 'Organization' | 'WebApplication' | 'MedicalOrganization' | 'EducationalOrganization' | 'Store';
}

export type WebsiteBuilderAgentId =
  | 'requirements'
  | 'architecture'
  | 'uiux'
  | 'frontend'
  | 'backend'
  | 'database'
  | 'api'
  | 'security'
  | 'seo'
  | 'testing'
  | 'debugging'
  | 'export';

export interface WebsiteAgentTaskState {
  id: WebsiteBuilderAgentId;
  name: string;
  role: string;
  status: 'idle' | 'running' | 'completed' | 'failed' | 'skipped';
  outputSummary: string;
  durationMs?: number;
}

export interface WebsiteImprovementSuggestion {
  id: string;
  category: 'uiux' | 'responsive' | 'accessibility' | 'performance' | 'seo' | 'code' | 'security';
  severity: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  targetFile: string;
  approved: boolean;
  applied: boolean;
  patchKind:
    | 'add-skip-link'
    | 'add-seo-meta'
    | 'add-rate-limit-headers'
    | 'enhance-responsive-grid'
    | 'add-lazy-images'
    | 'harden-form-validation'
    | 'add-csp-meta';
}

export interface ProjectAssetItem {
  id: string;
  name: string;
  path: string;
  kind: 'image' | 'svg' | 'icon' | 'font' | 'document' | 'css' | 'js';
  sizeBytes: number;
  mimeType: string;
  contentOrDataUrl: string;
}

export interface AuthSecurityConfig {
  enabled: boolean;
  emailPasswordLogin: boolean;
  registrationEnabled: boolean;
  passwordResetEnabled: boolean;
  passwordChangeEnabled: boolean;
  sessionMode: 'jwt-http-only' | 'firebase-auth' | 'supabase-auth';
  enforceServerSideRbac: boolean;
}

export interface AdminPanelConfig {
  enabled: boolean;
  title: string;
  showTotalUsers: boolean;
  showActivityAnalytics: boolean;
  showUserManagement: boolean;
  showRoleManagement: boolean;
  showDatabaseStatus: boolean;
  showApiStatus: boolean;
  showAuditLogs: boolean;
  showNotifications: boolean;
  showReports: boolean;
}

export interface WebsiteProjectBlueprint {
  id: string;
  prompt: string;
  category: WebsiteCategory;
  frontendStack: FrontendStack;
  backendStack: BackendStack;
  databaseEngine: DatabaseEngine;
  tokens: DesignTokens;
  pages: WebsitePage[];
  tables: DbTableSchema[];
  relations: DbRelationSchema[];
  apis: ApiEndpointSpec[];
  roles: RoleDefinition[];
  auth: AuthSecurityConfig;
  adminPanel: AdminPanelConfig;
  seo: SeoConfig;
  assets: ProjectAssetItem[];
  improvements: WebsiteImprovementSuggestion[];
  files: ProjectFiles;
  updatedAtMs: number;
}

export type ZipExportFormat =
  | 'static-html'
  | 'react-source'
  | 'typescript-source'
  | 'full-stack-source'
  | 'production-build';

export type HostingTarget =
  | 'netlify'
  | 'vercel'
  | 'render'
  | 'railway'
  | 'firebase-hosting';

export interface QaCheckResult {
  id: string;
  category:
    | 'Routes'
    | 'Components & Imports'
    | 'Configuration'
    | 'Responsive Layout'
    | 'Form Validation'
    | 'Authentication & RBAC'
    | 'API & Database'
    | 'Build & Syntax'
    | 'Security';
  title: string;
  status: 'passed' | 'failed' | 'skipped' | 'not-tested';
  detail: string;
  file?: string;
}

export interface QaTestReport {
  runAt: string;
  passed: number;
  failed: number;
  skipped: number;
  notTested: number;
  total: number;
  checks: QaCheckResult[];
}

export interface AcceptanceTestRunResult {
  testId: string;
  name: string;
  category: WebsiteCategory;
  prompt: string;
  generatedFileCount: number;
  routesChecked: number;
  routesPassed: number;
  apiCount: number;
  tableCount: number;
  roles: string[];
  qaReport: QaTestReport;
  zipVerified: boolean;
  zipFilename: string;
  zipByteLength: number;
  zipEntryCount: number;
  overallStatus: 'passed' | 'failed';
  notes: string[];
}
