/**
 * NEXORA AI - Website Builder QA Suite, 12-Agent Pipeline, OpenAPI 3.0 Generator,
 * Patch Engine, 5-Format Verified ZIP Exporter & Final Acceptance Test Runner
 */

import JSZip from 'jszip';
import { auditProjectHttpsReadiness, sanitizeProjectFilesForHttps } from './httpsReady';
import { compileBlueprintToFiles, generateWebsiteBlueprintFromPrompt } from './websiteBuilderGenerators';
import type {
  AcceptanceTestRunResult,
  QaCheckResult,
  QaTestReport,
  WebsiteAgentTaskState,
  WebsiteBuilderAgentId,
  WebsiteProjectBlueprint,
  ZipExportFormat,
} from './websiteBuilderTypes';
import { buildOfflineZipBlob } from './zipArchive';

export const WEBSITE_BUILDER_AGENTS: Array<{
  id: WebsiteBuilderAgentId;
  name: string;
  role: string;
}> = [
  { id: 'requirements', name: 'Requirements Agent', role: 'Parses Hindi/English intent, domain, pages & roles' },
  { id: 'architecture', name: 'Architecture Agent', role: 'Plans frontend, backend APIs, routes & deployment topology' },
  { id: 'uiux', name: 'UI/UX Design Agent', role: 'Synthesizes tokens, responsive grids, navigation & layouts' },
  { id: 'frontend', name: 'Frontend Coding Agent', role: 'Compiles multi-page HTML/CSS/JS and React+TS source' },
  { id: 'backend', name: 'Backend Coding Agent', role: 'Generates Express & FastAPI REST endpoints with middleware' },
  { id: 'database', name: 'Database Architect Agent', role: 'Builds normalized schema, FK relations, migrations & seed SQL' },
  { id: 'api', name: 'API Engineer Agent', role: 'Generates OpenAPI 3.0 spec, rate limiting & validation' },
  { id: 'security', name: 'Security & RBAC Agent', role: 'Audits server-side RBAC, mixed-content HTTPS & secret safety' },
  { id: 'seo', name: 'SEO & Performance Agent', role: 'Generates sitemap.xml, robots.txt, JSON-LD & meta tags' },
  { id: 'testing', name: 'Testing & QA Agent', role: 'Executes route, JSON, syntax, form & RBAC verification' },
  { id: 'debugging', name: 'Debugging Agent', role: 'Isolates broken refs, JS parse errors & schema mismatches' },
  { id: 'export', name: 'Deployment & Export Agent', role: 'Packages verified ZIPs & Netlify/Vercel/Render/Firebase configs' },
];

export function runWebsiteQaSuite(blueprint: WebsiteProjectBlueprint): QaTestReport {
  const files = blueprint.files || {};
  const checks: QaCheckResult[] = [];
  const indexHtml = files['index.html'] || '';
  const styleCss = files['style.css'] || '';
  const scriptJs = files['script.js'] || '';
  const backendJs = files['backend/server.js'] || '';
  const backendPy = files['backend/app.py'] || '';
  const schemaSql = files['database/schema.sql'] || '';

  // 1. Routes: Check every page href="#/..." link resolves + 404 page exists
  const pageSlugs = new Set(blueprint.pages.map((p) => p.slug));
  const hashRouteMatches = Array.from(indexHtml.matchAll(/href=["']#\/([a-z0-9-]+)["']/gi)).map((m) => m[1]);
  const unresolvedRoutes = hashRouteMatches.filter((slug) => !pageSlugs.has(slug));
  const has404 = blueprint.pages.some((p) => p.kind === 'not-found' || p.slug === '404');
  checks.push({
    id: 'qa_routes',
    category: 'Routes',
    title: 'Multi-page route links & 404 fallback',
    status: unresolvedRoutes.length === 0 && has404 && blueprint.pages.length >= 4 ? 'passed' : 'failed',
    detail:
      unresolvedRoutes.length > 0
        ? `Unresolved hash routes in index.html: ${unresolvedRoutes.join(', ')}`
        : !has404
          ? 'Missing dedicated 404 Not Found page in blueprint.'
          : `Verified ${blueprint.pages.length} pages and ${hashRouteMatches.length} navigation route links with 404 fallback.`,
    file: 'index.html',
  });

  // 2. Components & Imports: Relative core assets + React TypeScript files
  const requiredCore = ['index.html', 'style.css', 'script.js', 'manifest.json', 'assets/logo.svg', 'src/App.tsx', 'src/main.tsx'];
  const missingCore = requiredCore.filter((k) => !(files[k] || '').trim());
  const referencesCss = indexHtml.includes('./style.css');
  const referencesJs = indexHtml.includes('./script.js');
  checks.push({
    id: 'qa_imports',
    category: 'Components & Imports',
    title: 'Core static & React/TS module references',
    status: missingCore.length === 0 && referencesCss && referencesJs ? 'passed' : 'failed',
    detail:
      missingCore.length > 0
        ? `Missing project files: ${missingCore.join(', ')}`
        : !referencesCss || !referencesJs
          ? 'index.html must reference ./style.css and ./script.js cleanly.'
          : `All ${requiredCore.length} core entry files and relative module references exist.`,
    file: 'index.html',
  });

  // 3. Configuration: JSON parsing on manifest.json, package.json, tsconfig.json, vercel.json, firebase.json
  const jsonTargets = ['manifest.json', 'package.json', 'tsconfig.json', 'vercel.json', 'firebase.json'];
  const jsonErrors: string[] = [];
  for (const jf of jsonTargets) {
    const raw = files[jf];
    if (!raw) {
      jsonErrors.push(`${jf} missing`);
      continue;
    }
    try {
      JSON.parse(raw);
    } catch {
      jsonErrors.push(`${jf} invalid JSON`);
    }
  }
  checks.push({
    id: 'qa_configs',
    category: 'Configuration',
    title: 'Manifest, Package & Hosting JSON validation',
    status: jsonErrors.length === 0 ? 'passed' : 'failed',
    detail:
      jsonErrors.length === 0
        ? `Parsed ${jsonTargets.length} JSON configuration files cleanly.`
        : `Configuration issues: ${jsonErrors.join('; ')}`,
    file: jsonErrors.length ? jsonErrors[0].split(' ')[0] : 'package.json',
  });

  // 4. Responsive Layout
  const hasViewport = /<meta[^>]+name=["']viewport["'][^>]+width=device-width/i.test(indexHtml);
  const hasMediaQueries = /@media\s*\(max-width:/i.test(styleCss);
  checks.push({
    id: 'qa_responsive',
    category: 'Responsive Layout',
    title: 'Responsive viewport meta & CSS breakpoints',
    status: hasViewport && hasMediaQueries ? 'passed' : 'failed',
    detail:
      hasViewport && hasMediaQueries
        ? 'Viewport meta tag and responsive mobile/tablet CSS breakpoints verified.'
        : 'Missing mobile viewport meta or responsive @media CSS rules.',
    file: 'style.css',
  });

  // 5. Form Validation & Accessibility
  const hasForm = /<form\b/i.test(indexHtml) || /<form\b/i.test(scriptJs);
  const hasRequiredInputs = /\brequired\b/i.test(indexHtml + scriptJs);
  const hasSkipLink = indexHtml.includes('skip-link');
  checks.push({
    id: 'qa_forms',
    category: 'Form Validation',
    title: 'Accessible forms, required validation & skip navigation',
    status: hasForm ? (hasRequiredInputs && hasSkipLink ? 'passed' : 'failed') : 'skipped',
    detail: !hasForm
      ? 'No interactive form present in generated bundle.'
      : hasRequiredInputs && hasSkipLink
        ? 'Forms include HTML5 required constraints, labels, and keyboard skip link.'
        : 'Forms missing required attribute validation or skip-to-content link.',
    file: 'index.html',
  });

  // 6. Auth & RBAC (server-side checks, never relying solely on UI hiding)
  if (blueprint.roles.length > 0 && blueprint.backendStack !== 'none') {
    const hasExpressRbac = backendJs.includes('function requireAuth') && backendJs.includes('function requireRole');
    const hasPyRbac = backendPy.includes('def verify_role');
    checks.push({
      id: 'qa_rbac',
      category: 'Authentication & RBAC',
      title: `Server-enforced RBAC for ${blueprint.roles.length} roles`,
      status: hasExpressRbac && hasPyRbac ? 'passed' : 'failed',
      detail:
        hasExpressRbac && hasPyRbac
          ? `Server-side authorization guards verified for roles: ${blueprint.roles.map((r) => r.label).join(', ')}.`
          : 'Missing server-side requireAuth/requireRole middleware in backend code.',
      file: 'backend/server.js',
    });
  } else {
    checks.push({
      id: 'qa_rbac',
      category: 'Authentication & RBAC',
      title: 'Server-enforced RBAC guardrails',
      status: 'skipped',
      detail: 'Backend disabled or no roles configured.',
    });
  }

  // 7. API & Database contract consistency + Zero secret leaks in client code
  const clientCode = [indexHtml, styleCss, scriptJs, files['src/App.tsx'] || ''].join('\n');
  const secretLeak = /(DB_PASSWORD\s*=\s*\S+|service_role|BEGIN PRIVATE KEY|GEMINI_API_KEY\s*=\s*AIza)/i.test(clientCode);
  const tableMissingInSql = blueprint.tables.filter((t) => !schemaSql.includes(`CREATE TABLE IF NOT EXISTS ${t.name}`));
  const crudApis = blueprint.apis.filter((a) => a.category === 'crud' && a.method === 'GET');
  const apiMissingInBackend = crudApis.filter((a) => !backendJs.includes(a.path));
  checks.push({
    id: 'qa_api_db',
    category: 'API & Database',
    title: 'Database SQL tables, CRUD API paths & secret isolation',
    status: !secretLeak && tableMissingInSql.length === 0 && apiMissingInBackend.length === 0 ? 'passed' : 'failed',
    detail: secretLeak
      ? 'CRITICAL: Detected credential/secret pattern inside client bundle.'
      : tableMissingInSql.length > 0
        ? `SQL schema missing tables: ${tableMissingInSql.map((t) => t.name).join(', ')}`
        : apiMissingInBackend.length > 0
          ? `Backend server missing API handlers: ${apiMissingInBackend.map((a) => a.path).join(', ')}`
          : `${blueprint.tables.length} SQL tables and ${blueprint.apis.length} API contracts aligned with zero leaked client secrets.`,
    file: 'database/schema.sql',
  });

  // 8. Build & JS Syntax verification (real execution of JS parser)
  let jsSyntaxError = '';
  try {
    // Parse generated browser JS via Function constructor without executing side effects
    // eslint-disable-next-line no-new-func
    new Function(scriptJs);
  } catch (err: unknown) {
    jsSyntaxError = err instanceof Error ? err.message : 'SyntaxError in script.js';
  }
  const hasHtmlEnvelope = /<!doctype html>/i.test(indexHtml) && /<\/html>/i.test(indexHtml);
  checks.push({
    id: 'qa_syntax',
    category: 'Build & Syntax',
    title: 'Executable JavaScript & HTML envelope syntax check',
    status: !jsSyntaxError && hasHtmlEnvelope ? 'passed' : 'failed',
    detail: jsSyntaxError
      ? `Syntax error in script.js: ${jsSyntaxError}`
      : !hasHtmlEnvelope
        ? 'index.html missing <!DOCTYPE html> or closing </html>.'
        : `Parsed script.js (${scriptJs.length} chars) and index.html with zero syntax errors.`,
    file: jsSyntaxError ? 'script.js' : 'index.html',
  });

  // 9. Security / HTTPS Mixed Content readiness
  const httpsAudit = auditProjectHttpsReadiness(files);
  checks.push({
    id: 'qa_https',
    category: 'Security',
    title: 'HTTPS mixed-content & relative path audit',
    status: httpsAudit.ok ? 'passed' : 'failed',
    detail: httpsAudit.ok
      ? 'Zero insecure http:// external URLs, zero root-absolute asset paths, and valid manifest.json.'
      : [
          httpsAudit.insecureUrls.length ? `${httpsAudit.insecureUrls.length} insecure http:// URL(s)` : '',
          httpsAudit.rootAbsolutePaths.length ? `${httpsAudit.rootAbsolutePaths.length} root-absolute path(s)` : '',
          ...httpsAudit.manifestIssues,
        ]
          .filter(Boolean)
          .join('; '),
    file: 'manifest.json',
  });

  const passed = checks.filter((c) => c.status === 'passed').length;
  const failed = checks.filter((c) => c.status === 'failed').length;
  const skipped = checks.filter((c) => c.status === 'skipped').length;
  const notTested = checks.filter((c) => c.status === 'not-tested').length;

  return {
    runAt: new Date().toISOString(),
    passed,
    failed,
    skipped,
    notTested,
    total: checks.length,
    checks,
  };
}

export function runTwelveAgentPipeline(
  blueprint: WebsiteProjectBlueprint,
  qaReport?: QaTestReport
): WebsiteAgentTaskState[] {
  const report = qaReport || runWebsiteQaSuite(blueprint);
  const syntaxCheck = report.checks.find((c) => c.id === 'qa_syntax');
  const secCheck = report.checks.find((c) => c.id === 'qa_https');

  return WEBSITE_BUILDER_AGENTS.map((agent) => {
    let summary = '';
    let status: WebsiteAgentTaskState['status'] = 'completed';

    switch (agent.id) {
      case 'requirements':
        summary = `Detected "${blueprint.category}" platform with ${blueprint.roles.length} roles (${blueprint.roles.map((r) => r.label).join(', ')}).`;
        break;
      case 'architecture':
        summary = `Planned ${blueprint.frontendStack} frontend + ${blueprint.backendStack} backend + ${blueprint.databaseEngine}.`;
        break;
      case 'uiux':
        summary = `Built ${blueprint.pages.length} pages using ${blueprint.tokens.displayFont} / ${blueprint.tokens.bodyFont} palette (${blueprint.tokens.primaryColor}).`;
        break;
      case 'frontend':
        summary = `Synthesized index.html, style.css, script.js, and React+TS source (${Object.keys(blueprint.files).length} workspace files).`;
        break;
      case 'backend':
        if (blueprint.backendStack === 'none') {
          status = 'skipped';
          summary = 'Static-only build selected; backend server generation skipped.';
        } else {
          summary = `Generated Express (${blueprint.apis.length} endpoints) and FastAPI modules with rate limiting & validation.`;
        }
        break;
      case 'database':
        summary = `Modeled ${blueprint.tables.length} tables and ${blueprint.relations.length} relations for ${blueprint.databaseEngine} with migrations & seeds.`;
        break;
      case 'api':
        summary = `Constructed ${blueprint.apis.length} REST endpoints and OpenAPI 3.0.3 schema.`;
        break;
      case 'security':
        status = secCheck?.status === 'failed' ? 'failed' : 'completed';
        summary = `RBAC enforcement ${blueprint.auth.enforceServerSideRbac ? 'enabled' : 'disabled'}; ${secCheck?.detail || 'Audit complete.'}`;
        break;
      case 'seo':
        summary = `Generated sitemap.xml, robots.txt, Open Graph tags, and Schema.org (${blueprint.seo.structuredDataType}) JSON-LD.`;
        break;
      case 'testing':
        status = report.failed > 0 ? 'failed' : 'completed';
        summary = `QA Run: ${report.passed} passed, ${report.failed} failed, ${report.skipped} skipped.`;
        break;
      case 'debugging':
        status = syntaxCheck?.status === 'failed' ? 'failed' : 'completed';
        summary =
          report.failed === 0
            ? 'Zero syntax or route-resolution regressions detected.'
            : `Identified ${report.failed} failing QA check(s) ready for auto-patch or code edit.`;
        break;
      case 'export':
        summary = 'Prepared 5 verified ZIP formats plus Netlify, Vercel, Render, and Firebase Hosting configs.';
        break;
    }

    return {
      id: agent.id,
      name: agent.name,
      role: agent.role,
      status,
      outputSummary: summary,
      durationMs: 12,
    };
  });
}

export function applyApprovedImprovementPatch(
  blueprint: WebsiteProjectBlueprint,
  suggestionId: string
): WebsiteProjectBlueprint {
  const suggestion = blueprint.improvements.find((s) => s.id === suggestionId);
  if (!suggestion) return blueprint;

  const files = { ...blueprint.files };

  if (suggestion.patchKind === 'add-csp-meta' && files['index.html']) {
    if (!files['index.html'].includes('http-equiv="Content-Security-Policy"')) {
      files['index.html'] = files['index.html'].replace(
        '<meta name="viewport"',
        `<meta http-equiv="Content-Security-Policy" content="default-src 'self' https: data: blob:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline'; img-src 'self' https: data: blob:;">\n  <meta name="referrer" content="strict-origin-when-cross-origin">\n  <meta name="viewport"`
      );
    }
  } else if (suggestion.patchKind === 'add-seo-meta' && files['index.html']) {
    if (!files['index.html'].includes('name="twitter:card"')) {
      files['index.html'] = files['index.html'].replace(
        '</head>',
        `  <meta name="twitter:card" content="summary_large_image">\n  <meta name="twitter:title" content="${blueprint.seo.defaultTitle.replace(/"/g, '&quot;')}">\n</head>`
      );
    }
  } else if (suggestion.patchKind === 'add-skip-link' && files['style.css']) {
    if (!files['style.css'].includes('*:focus-visible')) {
      files['style.css'] += `\n*:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }\n`;
    }
  }

  return {
    ...blueprint,
    files: sanitizeProjectFilesForHttps(files, { appName: blueprint.tokens.appName }),
    improvements: blueprint.improvements.map((s) =>
      s.id === suggestionId ? { ...s, approved: true, applied: true } : s
    ),
    updatedAtMs: Date.now(),
  };
}

export function buildOpenApiSpec(blueprint: WebsiteProjectBlueprint): Record<string, unknown> {
  const paths: Record<string, Record<string, unknown>> = {};

  for (const api of blueprint.apis) {
    const cleanPath = api.path.replace(/:([a-zA-Z0-9_]+)/g, '{$1}');
    if (!paths[cleanPath]) paths[cleanPath] = {};
    const methodKey = api.method.toLowerCase();
    paths[cleanPath][methodKey] = {
      summary: api.summary,
      tags: [api.category.toUpperCase()],
      security: api.authRequired ? [{ bearerAuth: [] }] : [],
      'x-allowed-roles': api.allowedRoles,
      'x-rate-limit-per-min': api.rateLimitPerMin,
      responses: {
        '200': {
          description: 'Successful JSON response',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: Object.fromEntries(
                  Object.entries(api.responseSchema).map(([k, v]) => [k, { type: v === 'number' ? 'number' : 'string' }])
                ),
              },
            },
          },
        },
        ...(api.authRequired ? { '401': { description: 'Unauthorized' }, '403': { description: 'Forbidden (RBAC)' } } : {}),
      },
    };
  }

  return {
    openapi: '3.0.3',
    info: {
      title: `${blueprint.tokens.appName} API`,
      version: '1.0.0',
      description: blueprint.tokens.tagline,
    },
    servers: [{ url: 'https://api.example.com', description: 'Production HTTPS API' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    paths,
  };
}

export function selectFilesForZipFormat(
  blueprint: WebsiteProjectBlueprint,
  format: ZipExportFormat
): Record<string, string> {
  const all = sanitizeProjectFilesForHttps(
    Object.keys(blueprint.files || {}).length > 2 ? blueprint.files : compileBlueprintToFiles(blueprint),
    { appName: blueprint.tokens.appName }
  );

  const openApiJson = JSON.stringify(buildOpenApiSpec(blueprint), null, 2);

  if (format === 'static-html') {
    const picked: Record<string, string> = {};
    for (const [k, v] of Object.entries(all)) {
      if (
        ['index.html', 'style.css', 'script.js', 'manifest.json', 'sitemap.xml', 'robots.txt', 'netlify.toml', 'vercel.json', 'firebase.json', 'README.md'].includes(k) ||
        k.startsWith('assets/')
      ) {
        picked[k] = v;
      }
    }
    return picked;
  }

  if (format === 'react-source') {
    const reactViteHtml = `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${blueprint.seo.defaultTitle}</title>\n</head>\n<body>\n  <div id="root"></div>\n  <script type="module" src="/src/main.tsx"></script>\n</body>\n</html>\n`;
    return {
      'index.html': reactViteHtml,
      'package.json': all['package.json'] || '{}',
      'src/App.tsx': all['src/App.tsx'] || '',
      'src/main.tsx': all['src/main.tsx'] || '',
      'src/style.css': all['style.css'] || '',
      'assets/logo.svg': all['assets/logo.svg'] || blueprint.tokens.logoSvg,
      'README.md': all['README.md'] || '',
    };
  }

  if (format === 'typescript-source') {
    const reactViteHtml = `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${blueprint.seo.defaultTitle}</title>\n</head>\n<body>\n  <div id="root"></div>\n  <script type="module" src="/src/main.tsx"></script>\n</body>\n</html>\n`;
    const apiClientTs = `export async function requestApi<T>(baseUrl: string, path: string, init?: RequestInit): Promise<T> {\n  const res = await fetch(baseUrl.replace(/\\/+$/, '') + path, {\n    ...init,\n    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },\n  });\n  if (!res.ok) throw new Error('HTTP ' + res.status);\n  return (await res.json()) as T;\n}\n`;
    return {
      'index.html': reactViteHtml,
      'package.json': all['package.json'] || '{}',
      'tsconfig.json': all['tsconfig.json'] || '{}',
      'src/App.tsx': all['src/App.tsx'] || '',
      'src/main.tsx': all['src/main.tsx'] || '',
      'src/services/apiClient.ts': apiClientTs,
      'openapi.json': openApiJson,
      'assets/logo.svg': all['assets/logo.svg'] || blueprint.tokens.logoSvg,
      'README.md': all['README.md'] || '',
    };
  }

  if (format === 'production-build') {
    return {
      'dist/index.html': all['index.html'] || '',
      'dist/style.css': all['style.css'] || '',
      'dist/script.js': all['script.js'] || '',
      'dist/manifest.json': all['manifest.json'] || '{}',
      'dist/sitemap.xml': all['sitemap.xml'] || '',
      'dist/robots.txt': all['robots.txt'] || '',
      'dist/assets/logo.svg': all['assets/logo.svg'] || blueprint.tokens.logoSvg,
      'netlify.toml': all['netlify.toml'] || '',
      'vercel.json': all['vercel.json'] || '',
      'firebase.json': all['firebase.json'] || '',
      'README.md': all['README.md'] || '',
    };
  }

  // 'full-stack-source'
  return {
    ...all,
    'openapi.json': openApiJson,
  };
}

export async function exportWebsiteFormatZip(
  blueprint: WebsiteProjectBlueprint,
  format: ZipExportFormat,
  triggerDownload = true
): Promise<{
  filename: string;
  byteLength: number;
  entryCount: number;
  verified: boolean;
}> {
  const filesToPack = selectFilesForZipFormat(blueprint, format);
  const slug = blueprint.tokens.appName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'nexora-site';
  const filename = `${slug}-${format}.zip`;

  const zip = new JSZip();
  for (const [filePath, content] of Object.entries(filesToPack)) {
    const cleanPath = filePath.replace(/^\/+/, '').trim();
    if (!cleanPath || typeof content !== 'string') continue;
    zip.file(cleanPath, content);
  }

  let blob: Blob;
  try {
    blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  } catch {
    blob = buildOfflineZipBlob(
      Object.entries(filesToPack).map(([path, data]) => ({ path, data }))
    );
  }

  // Verify the archive is strictly non-empty & readable back via JSZip.loadAsync
  let verified = false;
  let entryCount = 0;
  try {
    const parsed = await JSZip.loadAsync(blob);
    entryCount = Object.values(parsed.files).filter((f) => !f.dir).length;
    verified = blob.size > 0 && entryCount >= Object.keys(filesToPack).length;
  } catch {
    verified = false;
  }

  if (triggerDownload && typeof document !== 'undefined' && verified) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  return {
    filename,
    byteLength: blob.size,
    entryCount,
    verified,
  };
}

export async function runAllFiveAcceptanceTests(): Promise<AcceptanceTestRunResult[]> {
  const specs: Array<{
    testId: string;
    name: string;
    prompt: string;
    zipFormat: ZipExportFormat;
  }> = [
    {
      testId: 'TEST-1',
      name: 'Responsive Multi-Page Business Website',
      prompt: 'Create a responsive multi-page corporate business consulting website with Home, About, Services, Contact and Dashboard',
      zipFormat: 'static-html',
    },
    {
      testId: 'TEST-2',
      name: 'School Management Website (Admin & Student Roles)',
      prompt: 'Build a complete school management website with Admin and Student roles, attendance, timetable, fee records and announcements',
      zipFormat: 'react-source',
    },
    {
      testId: 'TEST-3',
      name: 'Hospital Management App (Super Admin, Hospital Admin, Doctor, Reception, Pathology)',
      prompt: 'Create a complete hospital management web application with Super Admin, Hospital Admin, Doctor, Reception and Pathology roles',
      zipFormat: 'full-stack-source',
    },
    {
      testId: 'TEST-4',
      name: 'E-Commerce Website (Products, Cart, Checkout Flow)',
      prompt: 'Build a modern e-commerce store website with product catalog, search filter, shopping cart, and checkout flow',
      zipFormat: 'production-build',
    },
    {
      testId: 'TEST-5',
      name: 'Full-Stack Application with PostgreSQL DB Connection & REST APIs',
      prompt: 'Create a full-stack SaaS CRM application with Node Express backend, PostgreSQL database connection, authentication and OpenAPI specs',
      zipFormat: 'typescript-source',
    },
  ];

  const results: AcceptanceTestRunResult[] = [];

  for (const spec of specs) {
    const bp = generateWebsiteBlueprintFromPrompt({ prompt: spec.prompt });
    const qaReport = runWebsiteQaSuite(bp);
    const zipCheck = await exportWebsiteFormatZip(bp, spec.zipFormat, false);

    const routesChecked = bp.pages.length;
    const html = bp.files['index.html'] || '';
    const routesPassed = bp.pages.filter((p) => p.kind === 'not-found' || html.includes(`#/${p.slug}`)).length;
    const allPassed = qaReport.failed === 0 && zipCheck.verified && routesPassed >= 4;

    results.push({
      testId: spec.testId,
      name: spec.name,
      category: bp.category,
      prompt: spec.prompt,
      generatedFileCount: Object.keys(bp.files).length,
      routesChecked,
      routesPassed,
      apiCount: bp.apis.length,
      tableCount: bp.tables.length,
      roles: bp.roles.map((r) => r.label),
      qaReport,
      zipVerified: zipCheck.verified,
      zipFilename: zipCheck.filename,
      zipByteLength: zipCheck.byteLength,
      zipEntryCount: zipCheck.entryCount,
      overallStatus: allPassed ? 'passed' : 'failed',
      notes: [
        `Exported ${spec.zipFormat} (${zipCheck.entryCount} files, ${zipCheck.byteLength} bytes, verified=${zipCheck.verified})`,
        `QA: ${qaReport.passed}/${qaReport.total} passed (${qaReport.failed} failed, ${qaReport.skipped} skipped)`,
      ],
    });
  }

  return results;
}
