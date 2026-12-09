/**
 * Nexora AI - Autonomous AI Coding Engine Core
 * Handles structured file operations, multi-agent collaboration, self-improvement loop,
 * project memory, and sandboxed validation.
 */

import type { ProjectFiles } from './templates';

export interface ProjectWorkspaceState {
  projectId: string;
  projectName: string;
  files: ProjectFiles;
  fileTree: string[];
  dependencies: Record<string, string>;
  metadata: {
    createdAt: number;
    updatedAt: number;
    techStack: string;
    authRequired: boolean;
    databaseType: string;
    version: number;
  };
  memory: {
    requirements: string[];
    approvedDecisions: string[];
    knownBugs: string[];
    completedTasks: string[];
    pendingTasks: string[];
  };
  backups: Array<{ timestamp: number; version: number; files: ProjectFiles }>;
  history: Array<{ timestamp: number; action: string; file: string }>;
}

export type CodingEngineStatus = 'idle' | 'understanding' | 'planning' | 'generating' | 'validating' | 'testing' | 'debugging' | 'repairing' | 'finalized' | 'paused';

export interface CodingEngineJob {
  jobId: string;
  status: CodingEngineStatus;
  currentTask: string;
  activeAgent: string;
  progress: number;
  repairAttempts: number;
  maxRepairAttempts: number;
  errorReports: string[];
  modifiedFiles: string[];
}

export function createDefaultWorkspace(projectName = 'Nexora Autonomous App', techStack = 'React + Vite + Tailwind'): ProjectWorkspaceState {
  const initialFiles: ProjectFiles = {
    'index.html': '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>' + projectName + '</title>\n  <link rel="stylesheet" href="./style.css" />\n</head>\n<body class="bg-slate-950 text-slate-100 min-h-screen">\n  <div id="root"></div>\n  <script type="module" src="./script.js"></script>\n</body>\n</html>',
    'style.css': '@import "tailwindcss";\nbody { font-family: system-ui, sans-serif; }',
    'script.js': 'console.log("Autonomous AI Coding Engine initialized for ' + projectName + '");',
    'package.json': JSON.stringify({ name: projectName.toLowerCase().replace(/\s+/g, '-'), version: '1.0.0', dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0' } }, null, 2),
    'README.md': '# ' + projectName + '\n\nGenerated autonomously by NEXORA AI Coding Engine.',
  };

  return {
    projectId: 'proj_' + Date.now(),
    projectName,
    files: initialFiles,
    fileTree: Object.keys(initialFiles),
    dependencies: { react: '^19.0.0', 'react-dom': '^19.0.0', tailwindcss: '^4.0.0' },
    metadata: {
      createdAt: Date.now(),
      updatedAt: Date.now(),
      techStack,
      authRequired: true,
      databaseType: 'PostgreSQL / LocalStorage',
      version: 1,
    },
    memory: {
      requirements: ['Responsive user interface', 'Secure authentication', 'Persistent storage', 'REST API connectivity'],
      approvedDecisions: ['Using Tailwind CSS for styling', 'Modular component architecture'],
      knownBugs: [],
      completedTasks: ['Project scaffolding', 'Workspace initialization'],
      pendingTasks: ['Component unit testing', 'API endpoint integration', 'Security hardening'],
    },
    backups: [{ timestamp: Date.now(), version: 1, files: { ...initialFiles } }],
    history: [{ timestamp: Date.now(), action: 'Initialize Workspace', file: 'project' }],
  };
}

export function applyWorkspaceBackup(workspace: ProjectWorkspaceState): ProjectWorkspaceState {
  const nextVersion = workspace.metadata.version + 1;
  return {
    ...workspace,
    metadata: { ...workspace.metadata, updatedAt: Date.now(), version: nextVersion },
    backups: [...workspace.backups, { timestamp: Date.now(), version: nextVersion, files: { ...workspace.files } }],
  };
}

export function executeFileOperation(
  workspace: ProjectWorkspaceState,
  action: 'create' | 'edit' | 'delete' | 'rename',
  filename: string,
  content?: string,
  newFilename?: string
): ProjectWorkspaceState {
  const backedUp = applyWorkspaceBackup(workspace);
  const nextFiles = { ...backedUp.files };

  if (action === 'create' || action === 'edit') {
    if (content !== undefined) {
      nextFiles[filename] = content;
    }
  } else if (action === 'delete') {
    delete nextFiles[filename];
  } else if (action === 'rename' && newFilename) {
    if (nextFiles[filename] !== undefined) {
      nextFiles[newFilename] = nextFiles[filename];
      delete nextFiles[filename];
    }
  }

  const fileTree = Object.keys(nextFiles);
  const historyItem = { timestamp: Date.now(), action: `${action.toUpperCase()} file`, file: filename };

  return {
    ...backedUp,
    files: nextFiles,
    fileTree,
    history: [historyItem, ...backedUp.history],
  };
}
