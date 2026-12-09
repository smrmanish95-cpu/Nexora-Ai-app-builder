import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Eraser,
  FileArchive,
  FileCode2,
  FileJson,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  Palette,
  Scissors,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  detectLanguageFromFilename,
  SUPPORTED_FILE_PRESETS,
  type SupportedLanguageId,
} from './languageSupport';
import type { ProjectFiles } from './templates';

interface FolderTreeNode {
  kind: 'folder';
  name: string;
  path: string;
  children: TreeNode[];
  fileCount: number;
}

interface FileTreeNode {
  kind: 'file';
  name: string;
  path: string;
}

type TreeNode = FolderTreeNode | FileTreeNode;

const ROOT_FILE_PRIORITY = [
  'index.html',
  'style.css',
  'script.js',
  'manifest.json',
  'capacitor.config.json',
  'package.json',
  'README.md',
];

function buildWorkspaceTree(
  filePaths: string[],
  virtualFolders: string[],
  filterQuery: string
): { nodes: TreeNode[]; allFolderPaths: string[]; visibleFileCount: number } {
  const query = filterQuery.trim().toLowerCase();

  const matchingFiles = query
    ? filePaths.filter((p) => p.toLowerCase().includes(query))
    : filePaths;

  const matchingFolders = query
    ? virtualFolders.filter((f) => f.toLowerCase().includes(query))
    : virtualFolders;

  interface MutableFolder {
    name: string;
    path: string;
    folders: Map<string, MutableFolder>;
    files: string[];
  }

  const root: MutableFolder = {
    name: '',
    path: '',
    folders: new Map(),
    files: [],
  };

  const ensureFolder = (folderParts: string[]) => {
    let curr = root;
    let accum = '';
    for (const seg of folderParts) {
      accum = accum ? `${accum}/${seg}` : seg;
      let next = curr.folders.get(seg);
      if (!next) {
        next = {
          name: seg,
          path: accum,
          folders: new Map(),
          files: [],
        };
        curr.folders.set(seg, next);
      }
      curr = next;
    }
    return curr;
  };

  for (const folderPath of matchingFolders) {
    const segs = folderPath.split('/').filter(Boolean);
    if (segs.length > 0) {
      ensureFolder(segs);
    }
  }

  for (const filePath of matchingFiles) {
    const segs = filePath.split('/').filter(Boolean);
    if (segs.length === 0) continue;
    if (segs.length === 1) {
      root.files.push(filePath);
    } else {
      const parent = ensureFolder(segs.slice(0, -1));
      parent.files.push(filePath);
    }
  }

  const allFolderPaths: string[] = [];

  const finalizeFolder = (node: MutableFolder, isRoot: boolean): TreeNode[] => {
    const folderNodes: FolderTreeNode[] = Array.from(node.folders.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((child) => {
        allFolderPaths.push(child.path);
        const children = finalizeFolder(child, false);
        const fileCount = children.reduce(
          (sum, c) => sum + (c.kind === 'file' ? 1 : c.fileCount),
          0
        );
        return {
          kind: 'folder',
          name: child.name,
          path: child.path,
          children,
          fileCount,
        };
      });

    const sortedFiles = [...node.files].sort((a, b) => {
      if (isRoot) {
        const ia = ROOT_FILE_PRIORITY.indexOf(a);
        const ib = ROOT_FILE_PRIORITY.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
      }
      const nameA = a.split('/').pop() || a;
      const nameB = b.split('/').pop() || b;
      return nameA.localeCompare(nameB);
    });

    const fileNodes: FileTreeNode[] = sortedFiles.map((fullPath) => ({
      kind: 'file',
      name: fullPath.split('/').pop() || fullPath,
      path: fullPath,
    }));

    return [...folderNodes, ...fileNodes];
  };

  const nodes = finalizeFolder(root, true);
  return { nodes, allFolderPaths, visibleFileCount: matchingFiles.length };
}

function renderExplorerFileIcon(
  filename: string,
  overrideId?: SupportedLanguageId | null
) {
  const lang = detectLanguageFromFilename(filename, overrideId);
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

export interface VsCodeFileExplorerProps {
  files: ProjectFiles;
  virtualFolders: string[];
  activeFile: string;
  expandedFolders: Record<string, boolean>;
  languageOverrides: Record<string, SupportedLanguageId>;
  filterQuery: string;
  onFilterChange: (q: string) => void;
  onToggleFolder: (folderPath: string) => void;
  onExpandAll: (folderPaths: string[]) => void;
  onCollapseAll: () => void;
  onSelectFile: (filePath: string) => void;
  onCreateFileSubmit: (filePath: string) => boolean;
  onCreateFolderSubmit: (folderPath: string) => boolean;
  onDeleteFile: (filePath: string) => void;
  onDeleteFolder: (folderPath: string) => void;
  onTriggerZipUpload: () => void;
  onExportWorkspaceZip: () => void;
  onTriggerImportSplit: () => void;
  onOpenPasteSplit: () => void;
  onOpenIconStudio: () => void;
  onRequestClearAll: () => void;
  zipImporting?: boolean;
  zipExporting?: boolean;
  isWorkspaceCodeEmpty?: boolean;
  busy?: boolean;
  totalKb: string;
  fileCount: number;
}

export const VsCodeFileExplorer: React.FC<VsCodeFileExplorerProps> = ({
  files,
  virtualFolders,
  activeFile,
  expandedFolders,
  languageOverrides,
  filterQuery,
  onFilterChange,
  onToggleFolder,
  onExpandAll,
  onCollapseAll,
  onSelectFile,
  onCreateFileSubmit,
  onCreateFolderSubmit,
  onDeleteFile,
  onDeleteFolder,
  onTriggerZipUpload,
  onExportWorkspaceZip,
  onTriggerImportSplit,
  onOpenPasteSplit,
  onOpenIconStudio,
  onRequestClearAll,
  zipImporting = false,
  zipExporting = false,
  isWorkspaceCodeEmpty = false,
  busy = false,
  totalKb,
  fileCount,
}) => {
  const [addingFileOpen, setAddingFileOpen] = useState(false);
  const [newFileInput, setNewFileInput] = useState('');
  const [addingFolderOpen, setAddingFolderOpen] = useState(false);
  const [newFolderInput, setNewFolderInput] = useState('');

  const filePaths = useMemo(() => Object.keys(files), [files]);

  const { nodes, allFolderPaths, visibleFileCount } = useMemo(
    () => buildWorkspaceTree(filePaths, virtualFolders, filterQuery),
    [filePaths, virtualFolders, filterQuery]
  );

  const uniqueFolderTotal = useMemo(() => {
    const set = new Set<string>();
    for (const vf of virtualFolders) {
      if (vf.trim()) set.add(vf.trim());
    }
    for (const fp of filePaths) {
      const parts = fp.split('/').filter(Boolean);
      for (let i = 1; i < parts.length; i += 1) {
        set.add(parts.slice(0, i).join('/'));
      }
    }
    return set.size;
  }, [filePaths, virtualFolders]);

  const startCreateFileInFolder = (folderPrefix?: string) => {
    setAddingFolderOpen(false);
    setAddingFileOpen(true);
    setNewFileInput(folderPrefix ? `${folderPrefix}/` : '');
  };

  const handleFileFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileInput.trim()) return;
    const ok = onCreateFileSubmit(newFileInput);
    if (ok) {
      setNewFileInput('');
      setAddingFileOpen(false);
    }
  };

  const handleFolderFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderInput.trim()) return;
    const ok = onCreateFolderSubmit(newFolderInput);
    if (ok) {
      setNewFolderInput('');
      setAddingFolderOpen(false);
    }
  };

  const isSearching = filterQuery.trim().length > 0;

  const renderTreeNodes = (items: TreeNode[], depth: number): React.ReactNode =>
    items.map((node) => {
      const indentPx = 8 + depth * 12;

      if (node.kind === 'folder') {
        const isExpanded = isSearching || Boolean(expandedFolders[node.path]);
        return (
          <div key={`folder:${node.path}`}>
            <div
              className="group flex items-center justify-between gap-1 rounded-md pr-1.5 py-1 text-xs text-slate-300 hover:bg-indigo-500/12 hover:text-white transition-colors select-none"
              style={{ paddingLeft: `${indentPx}px` }}
            >
              <button
                type="button"
                onClick={() => onToggleFolder(node.path)}
                aria-expanded={isExpanded}
                title={node.path}
                className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
              >
                {isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
                {isExpanded ? (
                  <FolderOpen className="w-3.5 h-3.5 text-amber-300/90 shrink-0" />
                ) : (
                  <Folder className="w-3.5 h-3.5 text-amber-300/80 shrink-0" />
                )}
                <span className="truncate font-mono text-[11.5px] font-medium">
                  {node.name}
                </span>
                <span className="text-[10px] font-mono text-slate-500 tabular-nums shrink-0">
                  {node.fileCount}
                </span>
              </button>
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startCreateFileInFolder(node.path);
                  }}
                  title={`New file in ${node.path}/`}
                  aria-label={`New file in ${node.path}`}
                  className="p-0.5 text-slate-400 hover:text-blue-300 rounded cursor-pointer"
                >
                  <FilePlus2 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteFolder(node.path);
                  }}
                  title={`Remove folder ${node.path}`}
                  aria-label={`Remove folder ${node.path}`}
                  className="p-0.5 text-slate-400 hover:text-rose-400 rounded cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
            {isExpanded && node.children.length > 0 && (
              <div className="relative">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 bottom-1 w-px bg-indigo-500/15"
                  style={{ left: `${indentPx + 6}px` }}
                />
                {renderTreeNodes(node.children, depth + 1)}
              </div>
            )}
          </div>
        );
      }

      const isSelected = activeFile === node.path;
      const canDeleteFile = node.path !== 'index.html';
      const langMeta = detectLanguageFromFilename(
        node.path,
        languageOverrides[node.path]
      );

      return (
        <div
          key={`file:${node.path}`}
          className={`group flex items-center justify-between gap-1 rounded-md pr-1.5 py-1 text-xs font-mono transition-colors ${
            isSelected
              ? 'bg-indigo-500/22 text-white border border-indigo-400/35'
              : 'text-slate-400 hover:text-slate-100 hover:bg-indigo-500/10 border border-transparent'
          }`}
          style={{ paddingLeft: `${indentPx + 14}px` }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onSelectFile(node.path)}
            title={`${node.path} (${langMeta.label})`}
            className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
          >
            {renderExplorerFileIcon(node.path, languageOverrides[node.path])}
            <span className="truncate text-[11.5px]">{node.name}</span>
            <span
              className={`ml-auto text-[9px] font-mono uppercase tracking-tight shrink-0 opacity-80 ${langMeta.textColorClass}`}
            >
              {langMeta.shortBadge}
            </span>
          </button>
          {canDeleteFile && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteFile(node.path);
              }}
              title={`Delete ${node.path}`}
              aria-label={`Delete ${node.path}`}
              className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-rose-400 p-0.5 transition-opacity cursor-pointer shrink-0"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      );
    });

  return (
    <aside
      aria-label="Project Folder Explorer"
      className="w-full md:w-[252px] max-h-64 md:max-h-none shrink-0 bg-[#070b1c] border-b md:border-b-0 md:border-r border-indigo-500/20 flex flex-col"
    >
      {/* Explorer Title + Action Controls */}
      <div className="px-2.5 py-2 border-b border-indigo-500/20 flex items-center justify-between gap-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 truncate">
          Explorer
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={zipImporting}
            onClick={onTriggerZipUpload}
            title="Upload .ZIP project archive with full nested folders"
            aria-label="Upload .ZIP"
            className="p-1 text-amber-300 hover:text-white bg-[#0d142d] border border-amber-500/30 rounded transition-colors cursor-pointer disabled:opacity-55"
          >
            {zipImporting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileArchive className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onTriggerImportSplit}
            title="Import bundled/multi-language file (.txt, .md, .html) and auto-split"
            aria-label="Import file and auto-split"
            className="p-1 text-blue-300 hover:text-white bg-[#0d142d] border border-blue-500/30 rounded transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenPasteSplit}
            title="Paste combined multi-language code to auto-split"
            aria-label="Paste and auto-split code"
            className="p-1 text-emerald-300 hover:text-white bg-[#0d142d] border border-emerald-500/25 rounded transition-colors cursor-pointer"
          >
            <Scissors className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => startCreateFileInFolder()}
            title="New file (supports nested paths like src/App.tsx)"
            aria-label="Add new file"
            className="p-1 text-slate-300 hover:text-white bg-[#0d142d] border border-indigo-500/25 rounded transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setAddingFileOpen(false);
              setAddingFolderOpen((v) => !v);
              setNewFolderInput('');
            }}
            title="New folder (e.g. src/services)"
            aria-label="Add new folder"
            className="p-1 text-amber-200 hover:text-white bg-[#0d142d] border border-indigo-500/25 rounded transition-colors cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenIconStudio}
            title="Open App Icon & Splash Studio"
            aria-label="Open App Icon & Splash Studio"
            className="p-1 text-indigo-300 hover:text-white bg-[#0d142d] border border-indigo-500/25 rounded transition-colors cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={isWorkspaceCodeEmpty || busy}
            onClick={onRequestClearAll}
            title={
              isWorkspaceCodeEmpty
                ? 'All project files are already empty'
                : 'Clear all code across active project files'
            }
            aria-label="Clear All Code"
            className="p-1 text-rose-300 hover:text-white disabled:opacity-40 bg-[#0d142d] border border-rose-500/25 rounded transition-colors cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Filter + Expand/Collapse Controls */}
      <div className="px-2 py-1.5 border-b border-indigo-500/15 flex items-center gap-1 bg-[#080d22]">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3 h-3 text-slate-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => onFilterChange(e.target.value)}
            placeholder="Filter files..."
            aria-label="Filter project files"
            className="w-full bg-[#060918] border border-indigo-500/20 focus:border-blue-500 rounded pl-6 pr-5 py-1 text-[11px] font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none"
          />
          {filterQuery && (
            <button
              type="button"
              onClick={() => onFilterChange('')}
              aria-label="Clear file filter"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => onExpandAll(allFolderPaths)}
          title="Expand all folders"
          aria-label="Expand all folders"
          className="p-1 text-slate-400 hover:text-white bg-[#0d142d] border border-indigo-500/20 rounded cursor-pointer shrink-0"
        >
          <ChevronsUpDown className="w-3 h-3" />
        </button>
        <button
          type="button"
          onClick={onCollapseAll}
          title="Collapse all folders"
          aria-label="Collapse all folders"
          className="p-1 text-slate-400 hover:text-white bg-[#0d142d] border border-indigo-500/20 rounded cursor-pointer shrink-0"
        >
          <ChevronsDownUp className="w-3 h-3" />
        </button>
      </div>

      {/* Inline New File Creator */}
      {addingFileOpen && (
        <form
          onSubmit={handleFileFormSubmit}
          className="p-2 border-b border-indigo-500/20 bg-[#0a1026] space-y-2"
        >
          <input
            type="text"
            autoFocus
            value={newFileInput}
            onChange={(e) => setNewFileInput(e.target.value)}
            placeholder="e.g. src/api/client.ts or main.py"
            aria-label="New file path"
            className="w-full bg-[#060918] border border-indigo-500/30 rounded px-2 py-1 text-xs font-mono text-slate-100 focus:outline-none focus:border-blue-500"
          />
          <div className="flex flex-wrap gap-1">
            {SUPPORTED_FILE_PRESETS.slice(0, 8).map((preset) => (
              <button
                key={preset.filename}
                type="button"
                onClick={() => setNewFileInput(preset.filename)}
                title={`Use ${preset.filename} (${preset.label})`}
                className="px-1.5 py-0.5 text-[10px] font-mono text-slate-300 hover:text-white bg-[#060918] hover:bg-indigo-600/30 border border-indigo-500/20 rounded cursor-pointer"
              >
                {preset.filename}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="flex-1 py-1 text-[11px] font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded cursor-pointer"
            >
              Create File
            </button>
            <button
              type="button"
              onClick={() => setAddingFileOpen(false)}
              className="px-2 py-1 text-[11px] text-slate-400 hover:text-white bg-[#0d142d] rounded cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Inline New Folder Creator */}
      {addingFolderOpen && (
        <form
          onSubmit={handleFolderFormSubmit}
          className="p-2 border-b border-indigo-500/20 bg-[#0a1026] space-y-2"
        >
          <input
            type="text"
            autoFocus
            value={newFolderInput}
            onChange={(e) => setNewFolderInput(e.target.value)}
            placeholder="e.g. src/components or api"
            aria-label="New folder path"
            className="w-full bg-[#060918] border border-amber-500/30 rounded px-2 py-1 text-xs font-mono text-slate-100 focus:outline-none focus:border-amber-400"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="flex-1 py-1 text-[11px] font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded cursor-pointer"
            >
              Create Folder
            </button>
            <button
              type="button"
              onClick={() => setAddingFolderOpen(false)}
              className="px-2 py-1 text-[11px] text-slate-400 hover:text-white bg-[#0d142d] rounded cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Collapsible Multi-Folder File Tree */}
      <div
        className="flex-1 p-1.5 overflow-y-auto space-y-0.5 min-h-[120px]"
        role="tree"
        aria-label="Project folders and files"
      >
        {nodes.length === 0 ? (
          <div className="px-2 py-4 text-center space-y-1.5">
            <div className="text-[11px] text-slate-400">
              {isSearching
                ? `No files matched "${filterQuery}"`
                : 'Workspace has no files yet.'}
            </div>
            {isSearching && (
              <button
                type="button"
                onClick={() => onFilterChange('')}
                className="text-[11px] text-blue-400 hover:text-blue-300 underline cursor-pointer"
              >
                Reset filter
              </button>
            )}
          </div>
        ) : (
          renderTreeNodes(nodes, 0)
        )}
      </div>

      {/* Explorer Footer Summary + Export Folder Tree Button */}
      <div className="px-2.5 py-1.5 border-t border-indigo-500/15 bg-[#060918] flex items-center justify-between gap-2 text-[10.5px] font-mono text-slate-400 tabular-nums">
        <span className="truncate">
          {isSearching ? `${visibleFileCount}/${fileCount}` : fileCount} files ·{' '}
          {uniqueFolderTotal} dirs · {totalKb} KB
        </span>
        <button
          type="button"
          disabled={zipExporting}
          onClick={onExportWorkspaceZip}
          title="Export updated workspace & nested folder hierarchy as .zip"
          className="px-1.5 py-0.5 rounded bg-[#0d142d] hover:bg-indigo-600/30 border border-indigo-500/25 text-indigo-200 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          {zipExporting ? 'Zipping...' : 'Export .ZIP'}
        </button>
      </div>
    </aside>
  );
};
