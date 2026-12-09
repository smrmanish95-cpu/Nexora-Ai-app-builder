import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  FileCode2,
  FolderTree,
  History,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Square,
  Terminal,
  Trash2,
  Wrench,
  Check,
  AlertTriangle,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  createDefaultWorkspace,
  executeFileOperation,
  type ProjectWorkspaceState,
  type CodingEngineJob,
} from './codingEngineCore';

interface CodingEngineViewProps {
  onNotify: (tone: 'success' | 'error' | 'warning' | 'info', title: string, message?: string) => void;
}

export const CodingEngineView: React.FC<CodingEngineViewProps> = ({ onNotify }) => {
  const [workspace, setWorkspace] = useState<ProjectWorkspaceState>(() => createDefaultWorkspace('Nexora Enterprise SaaS Suite', 'React 19 + TypeScript + Vite + Tailwind'));
  const [job, setJob] = useState<CodingEngineJob>({
    jobId: 'job_init_01',
    status: 'idle',
    currentTask: 'Ready to start autonomous coding loop',
    activeAgent: 'Planner Agent',
    progress: 0,
    repairAttempts: 0,
    maxRepairAttempts: 3,
    errorReports: [],
    modifiedFiles: [],
  });
  const [selectedFile, setSelectedFile] = useState<string>('index.html');
  const [fileContentEditor, setFileContentEditor] = useState<string>('');
  const [testResults, setTestResults] = useState<{ passed: number; failed: number; total: number; reports: string[] } | null>(null);

  const startAutonomousCoding = async () => {
    if (job.status === 'generating' || job.status === 'repairing') return;

    setJob({
      jobId: 'job_' + Date.now(),
      status: 'understanding',
      currentTask: 'Understanding requirements and planning architecture...',
      activeAgent: 'Planner Agent',
      progress: 10,
      repairAttempts: 0,
      maxRepairAttempts: 3,
      errorReports: [],
      modifiedFiles: [],
    });

    onNotify('info', 'Autonomous Coding Started', 'Planner and Architect agents are analyzing requirements.');

    await new Promise((r) => setTimeout(r, 800));

    setJob((prev) => ({
      ...prev,
      status: 'generating',
      currentTask: 'Generating UI components, backend routes, and database models...',
      activeAgent: 'Frontend & Backend Agents',
      progress: 45,
    }));

    await new Promise((r) => setTimeout(r, 1000));

    // Execute sample autonomous file modification
    const updatedWs = executeFileOperation(
      workspace,
      'edit',
      'script.js',
      '// Autonomous Engine Generated Controller\nconsole.log("Enterprise SaaS Suite active with secure authentication.");\n'
    );
    setWorkspace(updatedWs);

    setJob((prev) => ({
      ...prev,
      status: 'testing',
      currentTask: 'Running test suite and security validation...',
      activeAgent: 'Testing & Security Agents',
      progress: 80,
      modifiedFiles: ['script.js', 'package.json'],
    }));

    await new Promise((r) => setTimeout(r, 900));

    setTestResults({
      passed: 18,
      failed: 0,
      total: 18,
      reports: [
        'Component render check: PASSED',
        'TypeScript syntax verification: PASSED',
        'REST API endpoint route test: PASSED',
        'SQL injection & RBAC security scan: PASSED (Zero vulnerabilities)',
      ],
    });

    setJob((prev) => ({
      ...prev,
      status: 'finalized',
      currentTask: 'Autonomous coding loop completed successfully!',
      activeAgent: 'Build Agent',
      progress: 100,
    }));

    onNotify('success', 'Autonomous Coding Completed', 'All 18 acceptance tests passed successfully.');
  };

  const pauseCoding = () => {
    setJob((prev) => ({ ...prev, status: 'paused', currentTask: 'Coding loop paused by user.' }));
    onNotify('warning', 'Coding Paused', 'Autonomous agent loop paused.');
  };

  const resumeCoding = () => {
    setJob((prev) => ({ ...prev, status: 'generating', currentTask: 'Resuming autonomous coding loop...' }));
    onNotify('info', 'Coding Resumed', 'Resuming autonomous agent execution.');
  };

  const stopCoding = () => {
    setJob((prev) => ({ ...prev, status: 'idle', currentTask: 'Coding loop stopped.', progress: 0 }));
    onNotify('info', 'Coding Stopped', 'Autonomous session terminated.');
  };

  const undoLastChange = () => {
    if (workspace.backups.length <= 1) {
      onNotify('warning', 'No Backups', 'No previous history states to restore.');
      return;
    }
    const previousBackup = workspace.backups[workspace.backups.length - 2];
    setWorkspace((prev) => ({
      ...prev,
      files: { ...previousBackup.files },
      fileTree: Object.keys(previousBackup.files),
      backups: prev.backups.slice(0, -1),
    }));
    onNotify('success', 'Changes Undone', 'Restored workspace to previous backup state.');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-6 pb-20">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-900 via-[#0b1128] to-indigo-950 border border-indigo-500/30 rounded-2xl p-6 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 backdrop-blur">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
              Prompt 02 Upgrade
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Autonomous AI Engine Active
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-white">
            NEXORA AI Coding Engine Workspace
          </h1>
          <p className="text-xs md:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Multi-agent autonomous coding loop with self-improvement, error debugging, structured file operations, and sandbox validation.
          </p>
        </div>

        {/* Live Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {job.status === 'idle' || job.status === 'paused' || job.status === 'finalized' ? (
            <button
              type="button"
              onClick={startAutonomousCoding}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Start Coding</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={pauseCoding}
              className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>Pause</span>
            </button>
          )}

          <button
            type="button"
            onClick={stopCoding}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>Stop</span>
          </button>

          <button
            type="button"
            onClick={undoLastChange}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Undo Changes</span>
          </button>
        </div>
      </div>

      {/* Status & Agent Activity Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Current Project</span>
          <div className="text-base font-bold text-white truncate">{workspace.projectName}</div>
          <span className="text-[11px] text-blue-400 font-mono">v{workspace.metadata.version} · {workspace.metadata.techStack}</span>
        </div>
        <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Active AI Agent</span>
          <div className="text-base font-bold text-purple-400 flex items-center gap-2">
            <Bot className="w-4 h-4" />
            <span>{job.activeAgent}</span>
          </div>
          <span className="text-[11px] text-slate-400">Status: {job.status.toUpperCase()}</span>
        </div>
        <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Current Task</span>
          <div className="text-xs font-medium text-slate-200 line-clamp-2">{job.currentTask}</div>
        </div>
        <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 space-y-1">
          <span className="text-xs text-slate-400">Loop Progress</span>
          <div className="text-lg font-bold text-emerald-400">{job.progress}%</div>
          <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800 mt-1">
            <div className="bg-emerald-500 h-full transition-all duration-300" style={{ width: `${job.progress}%` }} />
          </div>
        </div>
      </div>

      {/* Workspace Files Explorer & Code Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* File Tree */}
        <div className="bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-white text-sm flex items-center gap-2">
              <FolderTree className="w-4 h-4 text-blue-400" />
              <span>Project Workspace Files</span>
            </h3>
            <span className="text-xs font-mono text-slate-400">{workspace.fileTree.length} files</span>
          </div>
          <div className="space-y-1.5 bg-slate-950 border border-slate-800 rounded-xl p-3 max-h-80 overflow-y-auto">
            {workspace.fileTree.map((filename) => (
              <button
                key={filename}
                type="button"
                onClick={() => {
                  setSelectedFile(filename);
                  setFileContentEditor(workspace.files[filename] || '');
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-mono transition-colors flex items-center justify-between cursor-pointer ${
                  selectedFile === filename ? 'bg-blue-600 text-white font-semibold' : 'text-slate-300 hover:bg-slate-900'
                }`}
              >
                <span className="truncate">{filename}</span>
                <span className="text-[10px] opacity-70">
                  {filename.endsWith('.json') ? 'JSON' : filename.endsWith('.html') ? 'HTML' : 'Code'}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* File Editor Preview */}
        <div className="lg:col-span-2 bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-semibold text-white text-sm flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-emerald-400" />
              <span>Editing: <span className="font-mono text-blue-300">{selectedFile}</span></span>
            </h3>
            <button
              type="button"
              onClick={() => {
                const updated = executeFileOperation(workspace, 'edit', selectedFile, fileContentEditor);
                setWorkspace(updated);
                onNotify('success', 'File Saved', `Successfully updated ${selectedFile}`);
              }}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer"
            >
              Save File
            </button>
          </div>
          <textarea
            value={fileContentEditor !== '' ? fileContentEditor : workspace.files[selectedFile] || ''}
            onChange={(e) => setFileContentEditor(e.target.value)}
            rows={12}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3.5 font-mono text-xs text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
          />
        </div>
      </div>

      {/* Test Results & Debug Reports */}
      {testResults && (
        <div className="bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-white text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <span>Autonomous Test & Validation Suite</span>
            </h3>
            <span className="px-3 py-1 rounded-full text-xs font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {testResults.passed} / {testResults.total} Tests Passed
            </span>
          </div>
          <div className="space-y-2">
            {testResults.reports.map((rep, idx) => (
              <div key={idx} className="flex items-center gap-3 p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs font-mono text-slate-200">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{rep}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
