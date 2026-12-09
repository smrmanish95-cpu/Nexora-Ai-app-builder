import { loadLocalJSZip, slugifyAppName, triggerBlobDownload } from './buildEngine';
import { ProjectFiles } from './templates';
import { buildOfflineZipBlob } from './zipArchive';
import {
  buildPythonDeploymentReadmeSection,
  detectPythonProjectInfo,
  inferPythonRequirementsTxt,
} from './pythonBackendSupport';

interface DirectoryHandleLike {
  name: string;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryHandleLike>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<{
    createWritable(): Promise<{
      write(data: string | Uint8Array | Blob): Promise<void>;
      close(): Promise<void>;
    }>;
  }>;
}

type WindowWithDirectoryPicker = Window & {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
  }) => Promise<DirectoryHandleLike>;
};

export interface LocalDriveSaveResult {
  ok: boolean;
  canceled?: boolean;
  method: 'fs-access' | 'zip-folder-fallback';
  folderName: string;
  filename?: string;
  fileCount: number;
  byteLength?: number;
  fallbackReason?: string;
}

export function sanitizeProjectFolderName(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .slice(0, 80);
  return cleaned || 'NEXORA-Project';
}

export function isFileSystemDirectoryPickerAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as WindowWithDirectoryPicker).showDirectoryPicker === 'function';
}

function dataUrlToBinaryBytes(content: string): Uint8Array | null {
  if (!content.startsWith('data:')) return null;
  const commaIdx = content.indexOf(',');
  if (commaIdx === -1) return null;
  const meta = content.slice(0, commaIdx);
  const data = content.slice(commaIdx + 1);
  if (!/;base64/i.test(meta)) return null;
  try {
    const bin = atob(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function writeProjectFileToDirectory(
  projectRootDir: DirectoryHandleLike,
  relativePath: string,
  content: string
): Promise<void> {
  const cleanSegments = relativePath
    .replace(/^\/+/, '')
    .split('/')
    .map((seg) => seg.trim())
    .filter((seg) => Boolean(seg) && seg !== '.' && seg !== '..');

  if (cleanSegments.length === 0) return;

  let currentDir = projectRootDir;
  for (let i = 0; i < cleanSegments.length - 1; i += 1) {
    currentDir = await currentDir.getDirectoryHandle(cleanSegments[i], { create: true });
  }

  const fileName = cleanSegments[cleanSegments.length - 1];
  const fileHandle = await currentDir.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  const binaryPayload = dataUrlToBinaryBytes(content);
  await writable.write(binaryPayload ?? content);
  await writable.close();
}

export async function exportProjectFolderArchive(params: {
  projectName: string;
  files: ProjectFiles;
  fallbackReason?: string;
}): Promise<LocalDriveSaveResult> {
  const folderName = sanitizeProjectFolderName(params.projectName);
  const slug = slugifyAppName(folderName, 'nexora-project');

  const archiveEntries: Array<{ path: string; data: string | Uint8Array }> = [];
  for (const [rawPath, content] of Object.entries(params.files)) {
    const cleanPath = rawPath.replace(/^\/+/, '').trim();
    if (!cleanPath || typeof content !== 'string') continue;
    const binaryPayload = dataUrlToBinaryBytes(content);
    archiveEntries.push({
      path: `${folderName}/${cleanPath}`,
      data: binaryPayload ?? content,
    });
  }

  let blob: Blob;
  try {
    const JSZip = await loadLocalJSZip();
    const zip = new JSZip();
    for (const entry of archiveEntries) {
      zip.file(entry.path, entry.data);
    }
    blob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
  } catch {
    blob = buildOfflineZipBlob(archiveEntries);
  }
  const fileCount = archiveEntries.length;

  const filename = `${slug}-project-folder.zip`;
  triggerBlobDownload(filename, blob);

  return {
    ok: true,
    method: 'zip-folder-fallback',
    folderName,
    filename,
    fileCount,
    byteLength: blob.size,
    fallbackReason: params.fallbackReason,
  };
}

export async function saveProjectToLocalDrive(params: {
  projectName: string;
  files: ProjectFiles;
}): Promise<LocalDriveSaveResult> {
  const folderName = sanitizeProjectFolderName(params.projectName);
  const preparedFiles: ProjectFiles = { ...params.files };
  const pyInfo = detectPythonProjectInfo(preparedFiles);
  if (pyInfo.hasPythonFiles) {
    if (!preparedFiles['requirements.txt']) {
      preparedFiles['requirements.txt'] = inferPythonRequirementsTxt(
        preparedFiles,
        pyInfo.framework
      );
    }
    if (!preparedFiles['README.md']) {
      const pySection = buildPythonDeploymentReadmeSection(preparedFiles);
      preparedFiles['README.md'] = `# ${folderName}\n\n${pySection}\n`;
    }
  }

  const pickerFn =
    typeof window !== 'undefined'
      ? (window as WindowWithDirectoryPicker).showDirectoryPicker
      : undefined;

  if (typeof pickerFn === 'function') {
    try {
      const parentHandle = await pickerFn({
        mode: 'readwrite',
        startIn: 'documents',
      });
      const projectDirHandle = await parentHandle.getDirectoryHandle(folderName, {
        create: true,
      });

      let fileCount = 0;
      for (const [rawPath, content] of Object.entries(preparedFiles)) {
        const cleanPath = rawPath.replace(/^\/+/, '').trim();
        if (!cleanPath || typeof content !== 'string') continue;
        await writeProjectFileToDirectory(projectDirHandle, cleanPath, content);
        fileCount += 1;
      }

      return {
        ok: true,
        method: 'fs-access',
        folderName,
        fileCount,
      };
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return {
          ok: false,
          canceled: true,
          method: 'fs-access',
          folderName,
          fileCount: 0,
        };
      }
      const fallbackReason =
        err instanceof Error
          ? err.message
          : 'Directory picker blocked in this browser context; saved structured folder ZIP instead.';
      return exportProjectFolderArchive({
        projectName: folderName,
        files: preparedFiles,
        fallbackReason,
      });
    }
  }

  return exportProjectFolderArchive({
    projectName: folderName,
    files: preparedFiles,
    fallbackReason: 'File System Access API is not supported in this browser; downloaded structured folder ZIP.',
  });
}
