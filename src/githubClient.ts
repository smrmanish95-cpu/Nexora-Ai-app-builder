import { PlatformTarget, ProjectFiles } from './templates';
import { sanitizeAndroidPackageId } from './aiResponseParser';
import { resolveBackendUrl } from './services/api';

export interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatarUrl: string;
  htmlUrl: string;
  publicRepos: number;
}

export interface GitHubRepoSummary {
  id: number;
  fullName: string;
  name: string;
  private: boolean;
  defaultBranch: string;
  htmlUrl: string;
}

export interface GitHubCommitRecord {
  sha: string;
  shortSha: string;
  message: string;
  authorName: string;
  dateIso: string;
  htmlUrl: string;
}

export interface GitHubFilePushResult {
  path: string;
  sha: string;
  htmlUrl: string;
}

const GITHUB_API_BASE = 'https://api.github.com';

function buildHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

async function parseJsonSafe(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

function encodeUtf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function encodeProjectFileToBase64(content: string): string {
  const dataUrlMatch = content.match(/^data:[^;]+;base64,([A-Za-z0-9+/=]+)$/);
  if (dataUrlMatch && dataUrlMatch[1]) {
    return dataUrlMatch[1];
  }
  return encodeUtf8ToBase64(content);
}

export function normalizeRepoSlug(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
}

export async function verifyGitHubToken(token: string): Promise<GitHubUserProfile> {
  if (!token.trim()) {
    throw new Error('GitHub Personal Access Token is empty.');
  }

  const res = await fetch(`${GITHUB_API_BASE}/user`, {
    headers: buildHeaders(token),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data?.message || `GitHub authentication failed (${res.status}).`);
  }

  return {
    login: String(data.login),
    name: data.name ? String(data.name) : null,
    avatarUrl: String(data.avatar_url ?? ''),
    htmlUrl: String(data.html_url ?? ''),
    publicRepos: Number(data.public_repos ?? 0),
  };
}

export async function listUserGitHubRepos(token: string): Promise<GitHubRepoSummary[]> {
  const res = await fetch(
    `${GITHUB_API_BASE}/user/repos?sort=updated&affiliation=owner,collaborator&per_page=30`,
    {
      headers: buildHeaders(token),
    }
  );
  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data?.message || `Failed to load repositories (${res.status}).`);
  }
  if (!Array.isArray(data)) return [];

  return data.map((repo: any) => ({
    id: Number(repo.id),
    fullName: String(repo.full_name),
    name: String(repo.name),
    private: Boolean(repo.private),
    defaultBranch: String(repo.default_branch ?? 'main'),
    htmlUrl: String(repo.html_url),
  }));
}

export async function createGitHubRepository(
  token: string,
  params: {
    name: string;
    description?: string;
    isPrivate?: boolean;
  }
): Promise<GitHubRepoSummary> {
  const cleanName = params.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!cleanName) {
    throw new Error('Repository name is required.');
  }

  const res = await fetch(`${GITHUB_API_BASE}/user/repos`, {
    method: 'POST',
    headers: {
      ...buildHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: cleanName,
      description:
        params.description?.trim() || 'Generated and synced via NEXORA AI Software Builder',
      private: Boolean(params.isPrivate),
      auto_init: true,
    }),
  });

  const data = await parseJsonSafe(res);
  if (!res.ok) {
    throw new Error(data?.errors?.[0]?.message || data?.message || `Repository creation failed (${res.status}).`);
  }

  return {
    id: Number(data.id),
    fullName: String(data.full_name),
    name: String(data.name),
    private: Boolean(data.private),
    defaultBranch: String(data.default_branch ?? 'main'),
    htmlUrl: String(data.html_url),
  };
}

export function buildGitHubPushManifest(
  files: ProjectFiles,
  platform: PlatformTarget,
  appName: string,
  includeBuildConfigs: boolean,
  packageId?: string
): Record<string, string> {
  const manifest: Record<string, string> = {};

  for (const [name, content] of Object.entries(files)) {
    const clean = name.replace(/^\/+/, '');
    if (clean) {
      manifest[clean] = content;
    }
  }

  if (includeBuildConfigs) {
    const safeAppName = appName.trim() || 'NexoraApp';
    const appIdSlug = safeAppName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '')
      .slice(0, 20) || 'app';
    const resolvedAppId = sanitizeAndroidPackageId(packageId) || `com.nexora.${appIdSlug}`;

    manifest['capacitor.config.json'] = JSON.stringify(
      {
        appId: resolvedAppId,
        appName: safeAppName,
        webDir: '.',
        bundledWebRuntime: false,
      },
      null,
      2
    );

    manifest['electron-main.js'] = [
      "const { app, BrowserWindow } = require('electron');",
      "const path = require('path');",
      '',
      'function createWindow() {',
      '  const win = new BrowserWindow({',
      '    width: 1280,',
      '    height: 820,',
      ...(manifest['assets/icon.png']
        ? ["    icon: path.join(__dirname, 'assets', 'icon.png'),"]
        : []),
      "    backgroundColor: '#060918',",
      '    webPreferences: { contextIsolation: true }',
      '  });',
      "  win.loadFile(path.join(__dirname, 'index.html'));",
      '}',
      '',
      'app.whenReady().then(createWindow);',
      "app.on('window-all-closed', () => {",
      "  if (process.platform !== 'darwin') app.quit();",
      '});',
      '',
    ].join('\n');

    manifest['package.json'] = JSON.stringify(
      {
        name: appIdSlug,
        version: '1.0.0',
        description: `${safeAppName} (${platform}) generated with NEXORA AI Software Builder`,
        main: 'electron-main.js',
        scripts: {
          desktop: 'electron .',
        },
      },
      null,
      2
    );

    manifest['README.md'] = [
      `# ${safeAppName}`,
      '',
      `Target Platform: **${platform}**`,
      '',
      '## Project Structure',
      ...Object.keys(manifest).map((f) => `- \`${f}\``),
      '',
      'Generated and synced with NEXORA AI Software Builder.',
      '',
    ].join('\n');
  }

  return manifest;
}

export async function pushFilesToGitHubContentsApi(
  token: string,
  params: {
    repoFullName: string;
    branch: string;
    commitMessage: string;
    filesToPush: Record<string, string>;
    onProgress?: (index: number, total: number, filePath: string) => void;
  }
): Promise<GitHubFilePushResult[]> {
  const repoSlug = normalizeRepoSlug(params.repoFullName);
  if (!repoSlug || !repoSlug.includes('/')) {
    throw new Error('Repository must be in "owner/repo" format.');
  }

  const branch = params.branch.trim() || 'main';
  const baseMessage = params.commitMessage.trim() || 'Update project files from NEXORA';
  const entries = Object.entries(params.filesToPush);
  const results: GitHubFilePushResult[] = [];

  for (let i = 0; i < entries.length; i++) {
    const [filePath, content] = entries[i];
    params.onProgress?.(i + 1, entries.length, filePath);

    const encodedPath = filePath
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    const apiUrl = `${GITHUB_API_BASE}/repos/${repoSlug}/contents/${encodedPath}`;

    let existingSha: string | undefined;
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
      headers: buildHeaders(token),
    });

    if (getRes.ok) {
      const existingData = await parseJsonSafe(getRes);
      if (existingData?.sha) {
        existingSha = String(existingData.sha);
      }
    } else if (getRes.status !== 404) {
      const errBody = await parseJsonSafe(getRes);
      throw new Error(
        errBody?.message || `Failed to inspect ${filePath} (${getRes.status}).`
      );
    }

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        ...buildHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: entries.length > 1 ? `${baseMessage} [${filePath}]` : baseMessage,
        content: encodeProjectFileToBase64(content),
        branch,
        ...(existingSha ? { sha: existingSha } : {}),
      }),
    });

    const putData = await parseJsonSafe(putRes);
    if (!putRes.ok) {
      throw new Error(
        putData?.message || `Failed to push ${filePath} (${putRes.status}).`
      );
    }

    results.push({
      path: filePath,
      sha: String(putData?.content?.sha ?? putData?.commit?.sha ?? ''),
      htmlUrl: String(putData?.content?.html_url ?? ''),
    });
  }

  return results;
}

export async function fetchGitHubCommitHistory(
  token: string,
  repoFullName: string,
  branch: string
): Promise<GitHubCommitRecord[]> {
  const repoSlug = normalizeRepoSlug(repoFullName);
  if (!repoSlug || !repoSlug.includes('/')) return [];

  const res = await fetch(
    `${GITHUB_API_BASE}/repos/${repoSlug}/commits?sha=${encodeURIComponent(
      branch.trim() || 'main'
    )}&per_page=10`,
    {
      headers: buildHeaders(token),
    }
  );

  if (!res.ok) {
    if (res.status === 404 || res.status === 409) {
      return [];
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData?.message || `Failed to fetch commits (${res.status}).`);
  }

  const data = await parseJsonSafe(res);
  if (!Array.isArray(data)) return [];

  return data.map((item: any) => {
    const sha = String(item.sha ?? '');
    return {
      sha,
      shortSha: sha.slice(0, 7),
      message: String(item.commit?.message ?? 'Commit').split('\n')[0],
      authorName: String(
        item.author?.login ?? item.commit?.author?.name ?? 'Unknown'
      ),
      dateIso: String(item.commit?.author?.date ?? ''),
      htmlUrl: String(item.html_url ?? ''),
    };
  });
}

export interface GitHubAtomicPushResult {
  commitSha: string;
  commitUrl: string;
  fileCount: number;
  branch: string;
}

export async function pushAtomicCommitToGitHub(
  token: string,
  params: {
    repoFullName: string;
    branch: string;
    commitMessage: string;
    filesToPush: Record<string, string>;
    onProgress?: (stage: string) => void;
  }
): Promise<GitHubAtomicPushResult> {
  const repoSlug = normalizeRepoSlug(params.repoFullName);
  if (!repoSlug || !repoSlug.includes('/')) {
    throw new Error('Repository must be in "owner/repo" format.');
  }

  const branch = params.branch.trim() || 'main';
  const entries = Object.entries(params.filesToPush);
  if (entries.length === 0) {
    throw new Error('No files queued for GitHub push.');
  }

  // Check if branch exists so we can perform an atomic single-commit Tree push
  params.onProgress?.(`Inspecting branch ${branch} on ${repoSlug}...`);
  const refRes = await fetch(
    `${GITHUB_API_BASE}/repos/${repoSlug}/git/ref/heads/${encodeURIComponent(branch)}`,
    {
      headers: buildHeaders(token),
      cache: 'no-store',
    }
  );

  // Empty repository or uninitialized branch -> fallback to Contents API putting workflow file last
  if (refRes.status === 404 || refRes.status === 409) {
    const ordered: Record<string, string> = {};
    for (const [k, v] of entries) {
      if (!k.startsWith('.github/')) ordered[k] = v;
    }
    for (const [k, v] of entries) {
      if (k.startsWith('.github/')) ordered[k] = v;
    }

    const pushed = await pushFilesToGitHubContentsApi(token, {
      repoFullName: repoSlug,
      branch,
      commitMessage: params.commitMessage,
      filesToPush: ordered,
      onProgress: (index, total, filePath) => {
        params.onProgress?.(`Uploading ${index}/${total}: ${filePath}`);
      },
    });

    const latestCommits = await fetchGitHubCommitHistory(token, repoSlug, branch).catch(() => []);
    const headCommit = latestCommits[0];
    return {
      commitSha: headCommit?.sha || pushed[pushed.length - 1]?.sha || '',
      commitUrl: headCommit?.htmlUrl || `https://github.com/${repoSlug}`,
      fileCount: pushed.length,
      branch,
    };
  }

  if (!refRes.ok) {
    const errData = await refRes.json().catch(() => ({}));
    throw new Error(errData?.message || `Failed to inspect branch ${branch} (${refRes.status}).`);
  }

  const refData = await parseJsonSafe(refRes);
  const baseCommitSha = String(refData?.object?.sha ?? '');
  if (!baseCommitSha) {
    throw new Error(`Could not resolve HEAD SHA for branch "${branch}".`);
  }

  const baseCommitRes = await fetch(
    `${GITHUB_API_BASE}/repos/${repoSlug}/git/commits/${baseCommitSha}`,
    {
      headers: buildHeaders(token),
      cache: 'no-store',
    }
  );
  const baseCommitData = await parseJsonSafe(baseCommitRes);
  if (!baseCommitRes.ok) {
    throw new Error(baseCommitData?.message || 'Failed to read base commit tree.');
  }
  const baseTreeSha = String(baseCommitData?.tree?.sha ?? '');

  // Create blobs for all project + CI/CD files
  const treeEntries: { path: string; mode: string; type: string; sha: string }[] = [];
  for (let i = 0; i < entries.length; i++) {
    const [filePath, content] = entries[i];
    params.onProgress?.(`Creating Git blob ${i + 1}/${entries.length}: ${filePath}`);

    const blobRes = await fetch(`${GITHUB_API_BASE}/repos/${repoSlug}/git/blobs`, {
      method: 'POST',
      headers: {
        ...buildHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        content: encodeProjectFileToBase64(content),
        encoding: 'base64',
      }),
    });
    const blobData = await parseJsonSafe(blobRes);
    if (!blobRes.ok || !blobData?.sha) {
      throw new Error(blobData?.message || `Failed to upload blob for ${filePath}.`);
    }

    treeEntries.push({
      path: filePath,
      mode: '100644',
      type: 'blob',
      sha: String(blobData.sha),
    });
  }

  params.onProgress?.('Building Git tree...');
  const treeRes = await fetch(`${GITHUB_API_BASE}/repos/${repoSlug}/git/trees`, {
    method: 'POST',
    headers: {
      ...buildHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      base_tree: baseTreeSha,
      tree: treeEntries,
    }),
  });
  const treeData = await parseJsonSafe(treeRes);
  if (!treeRes.ok || !treeData?.sha) {
    throw new Error(treeData?.message || 'Failed to create Git tree.');
  }

  params.onProgress?.('Creating CI/CD commit...');
  const commitRes = await fetch(`${GITHUB_API_BASE}/repos/${repoSlug}/git/commits`, {
    method: 'POST',
    headers: {
      ...buildHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: params.commitMessage,
      tree: String(treeData.sha),
      parents: [baseCommitSha],
    }),
  });
  const commitData = await parseJsonSafe(commitRes);
  if (!commitRes.ok || !commitData?.sha) {
    throw new Error(commitData?.message || 'Failed to create Git commit.');
  }

  const newCommitSha = String(commitData.sha);
  params.onProgress?.(`Updating branch ${branch} -> ${newCommitSha.slice(0, 7)}...`);

  const updateRefRes = await fetch(
    `${GITHUB_API_BASE}/repos/${repoSlug}/git/refs/heads/${encodeURIComponent(branch)}`,
    {
      method: 'PATCH',
      headers: {
        ...buildHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sha: newCommitSha,
        force: false,
      }),
    }
  );
  const updateRefData = await updateRefRes.json().catch(() => ({}));
  if (!updateRefRes.ok) {
    const rawMsg = String(updateRefData?.message || '');
    if (
      updateRefRes.status === 403 ||
      updateRefRes.status === 404 ||
      rawMsg.toLowerCase().includes('workflow')
    ) {
      throw new Error(
        `GitHub rejected pushing .github/workflows/build.yml (${rawMsg || updateRefRes.status}). Make sure your GitHub PAT includes both "repo" and "workflow" scopes.`
      );
    }
    throw new Error(rawMsg || `Failed to update branch ${branch} (${updateRefRes.status}).`);
  }

  return {
    commitSha: newCommitSha,
    commitUrl: String(commitData?.html_url ?? `https://github.com/${repoSlug}/commit/${newCommitSha}`),
    fileCount: entries.length,
    branch,
  };
}

export interface GitHubWorkflowRun {
  id: number;
  name: string;
  runNumber: number;
  status: string;
  conclusion: string | null;
  headSha: string;
  headBranch: string;
  event: string;
  htmlUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface GitHubWorkflowStep {
  number: number;
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface GitHubWorkflowJob {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  startedAt: string | null;
  completedAt: string | null;
  htmlUrl: string;
  steps: GitHubWorkflowStep[];
}

export interface GitHubWorkflowArtifact {
  id: number;
  name: string;
  sizeInBytes: number;
  archiveDownloadUrl: string;
  expired: boolean;
  createdAt: string;
  expiresAt: string;
}

export async function fetchWorkflowRunsForRepo(
  token: string,
  repoFullName: string,
  branch: string,
  headSha?: string
): Promise<GitHubWorkflowRun[]> {
  const repoSlug = normalizeRepoSlug(repoFullName);
  if (!repoSlug || !repoSlug.includes('/')) return [];

  const query = new URLSearchParams({
    branch: branch.trim() || 'main',
    per_page: '12',
  });
  if (headSha?.trim()) {
    query.set('head_sha', headSha.trim());
  }

  const res = await fetch(
    `${GITHUB_API_BASE}/repos/${repoSlug}/actions/runs?${query.toString()}`,
    {
      headers: buildHeaders(token),
      cache: 'no-store',
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Failed to query workflow runs (${res.status}).`);
  }

  const runs = Array.isArray(data?.workflow_runs) ? data.workflow_runs : [];
  return runs.map((run: any) => ({
    id: Number(run.id),
    name: String(run.name || 'GitHub Actions Build'),
    runNumber: Number(run.run_number ?? 0),
    status: String(run.status || 'queued'),
    conclusion: run.conclusion ? String(run.conclusion) : null,
    headSha: String(run.head_sha || ''),
    headBranch: String(run.head_branch || branch),
    event: String(run.event || 'push'),
    htmlUrl: String(run.html_url || ''),
    createdAt: String(run.created_at || ''),
    updatedAt: String(run.updated_at || ''),
  }));
}

export async function fetchWorkflowRunJobs(
  token: string,
  repoFullName: string,
  runId: number
): Promise<GitHubWorkflowJob[]> {
  const repoSlug = normalizeRepoSlug(repoFullName);
  if (!repoSlug || !runId) return [];

  const res = await fetch(
    `${GITHUB_API_BASE}/repos/${repoSlug}/actions/runs/${runId}/jobs?per_page=20`,
    {
      headers: buildHeaders(token),
      cache: 'no-store',
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Failed to fetch workflow jobs (${res.status}).`);
  }

  const jobs = Array.isArray(data?.jobs) ? data.jobs : [];
  return jobs.map((job: any) => ({
    id: Number(job.id),
    name: String(job.name || 'build'),
    status: String(job.status || 'queued'),
    conclusion: job.conclusion ? String(job.conclusion) : null,
    startedAt: job.started_at ? String(job.started_at) : null,
    completedAt: job.completed_at ? String(job.completed_at) : null,
    htmlUrl: String(job.html_url || ''),
    steps: Array.isArray(job.steps)
      ? job.steps.map((s: any) => ({
          number: Number(s.number ?? 0),
          name: String(s.name || 'Step'),
          status: String(s.status || 'queued'),
          conclusion: s.conclusion ? String(s.conclusion) : null,
          startedAt: s.started_at ? String(s.started_at) : null,
          completedAt: s.completed_at ? String(s.completed_at) : null,
        }))
      : [],
  }));
}

export async function fetchWorkflowRunArtifacts(
  token: string,
  repoFullName: string,
  runId: number
): Promise<GitHubWorkflowArtifact[]> {
  const repoSlug = normalizeRepoSlug(repoFullName);
  if (!repoSlug || !runId) return [];

  const res = await fetch(
    `${GITHUB_API_BASE}/repos/${repoSlug}/actions/runs/${runId}/artifacts?per_page=20`,
    {
      headers: buildHeaders(token),
      cache: 'no-store',
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || `Failed to fetch build artifacts (${res.status}).`);
  }

  const artifacts = Array.isArray(data?.artifacts) ? data.artifacts : [];
  return artifacts.map((item: any) => ({
    id: Number(item.id),
    name: String(item.name || 'build-artifact'),
    sizeInBytes: Number(item.size_in_bytes ?? 0),
    archiveDownloadUrl: String(item.archive_download_url || ''),
    expired: Boolean(item.expired),
    createdAt: String(item.created_at || ''),
    expiresAt: String(item.expires_at || ''),
  }));
}

export interface ArtifactDownloadAuthContext {
  idToken?: string | null;
  firebaseApiKey?: string;
  firebaseProjectId?: string;
  firestoreDatabaseId?: string;
}

export async function downloadArtifactFromGitHub(
  token: string,
  archiveDownloadUrl: string,
  authContext?: ArtifactDownloadAuthContext
): Promise<Blob> {
  const idToken = authContext?.idToken?.trim() || '';
  const fbApiKey = authContext?.firebaseApiKey?.trim() || '';
  const proxyRes = await fetch(resolveBackendUrl('/api/github/artifact'), {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
      ...(fbApiKey ? { 'X-Firebase-Api-Key': fbApiKey } : {}),
    },
    body: JSON.stringify({
      token: token.trim(),
      url: archiveDownloadUrl,
      ...(idToken ? { firebaseIdToken: idToken } : {}),
      ...(fbApiKey ? { firebaseApiKey: fbApiKey } : {}),
      ...(authContext?.firebaseProjectId?.trim()
        ? { firebaseProjectId: authContext.firebaseProjectId.trim() }
        : {}),
      ...(authContext?.firestoreDatabaseId?.trim()
        ? { firestoreDatabaseId: authContext.firestoreDatabaseId.trim() }
        : {}),
    }),
  });

  if (!proxyRes.ok) {
    const errData = await parseJsonSafe(proxyRes);
    throw new Error(
      errData?.error || `Artifact download failed (${proxyRes.status}).`
    );
  }
  return await proxyRes.blob();
}

export interface GitHubRateLimitHealth {
  ok: boolean;
  authenticated: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  latencyMs: number;
  scopes: string[];
  error?: string;
}

export async function pingGitHubRateLimit(token: string): Promise<GitHubRateLimitHealth> {
  const cleanToken = token.trim();
  const started = Date.now();

  try {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    if (cleanToken) {
      headers.Authorization = `Bearer ${cleanToken}`;
    }

    const res = await fetch(`${GITHUB_API_BASE}/rate_limit`, {
      headers,
      cache: 'no-store',
    });
    const latencyMs = Date.now() - started;
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return {
        ok: false,
        authenticated: Boolean(cleanToken),
        limit: 0,
        remaining: 0,
        resetAtMs: 0,
        latencyMs,
        scopes: [],
        error: data?.message || `GitHub API error (${res.status})`,
      };
    }

    const core = data?.resources?.core ?? data?.rate ?? {};
    const scopeHeader = res.headers.get('x-oauth-scopes') || '';
    const scopes = scopeHeader
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    return {
      ok: true,
      authenticated: Boolean(cleanToken),
      limit: Number(core.limit ?? 0),
      remaining: Number(core.remaining ?? 0),
      resetAtMs: Number(core.reset ?? 0) * 1000,
      latencyMs,
      scopes,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      authenticated: Boolean(cleanToken),
      limit: 0,
      remaining: 0,
      resetAtMs: 0,
      latencyMs: Date.now() - started,
      scopes: [],
      error: err instanceof Error ? err.message : 'GitHub network error',
    };
  }
}


