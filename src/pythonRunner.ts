// In-Browser Python Execution Engine powered by on-demand Pyodide (CDN)
// Runs Python scripts and shimmed FastAPI/Flask API definitions without any Python backend server.

export type PyodideLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface PythonVariableSummary {
  name: string;
  typeName: string;
  preview: string;
}

export interface PythonExecutionOutputLine {
  id: string;
  stream: 'stdout' | 'stderr' | 'system';
  text: string;
  timestamp: number;
}

export interface PythonExecutionResult {
  ok: boolean;
  filename: string;
  pythonVersion: string;
  durationMs: number;
  stdout: string[];
  stderr: string[];
  variables: PythonVariableSummary[];
  traceback: string | null;
  errorLine: number | null;
  errorSummary: string | null;
  loadedPackages: string[];
}

interface PyodideInstance {
  runPythonAsync: (code: string) => Promise<unknown>;
  loadPackagesFromImports?: (
    code: string,
    options?: { messageCallback?: (msg: string) => void; errorCallback?: (msg: string) => void }
  ) => Promise<unknown>;
  FS: {
    mkdirTree: (path: string) => void;
    writeFile: (path: string, data: string, opts?: { encoding?: string }) => void;
    readdir: (path: string) => string[];
    stat: (path: string) => { mode: number };
    unlink: (path: string) => void;
    isDir: (mode: number) => boolean;
  };
  globals: {
    get: (key: string) => unknown;
    set: (key: string, value: unknown) => void;
  };
  setStdout: (opts: { batched?: (text: string) => void }) => void;
  setStderr: (opts: { batched?: (text: string) => void }) => void;
}

declare global {
  interface Window {
    loadPyodide?: (config?: { indexURL?: string }) => Promise<PyodideInstance>;
  }
}

export const PYODIDE_VERSION = '0.26.4';
export const PYODIDE_INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
export const PYODIDE_SCRIPT_URL = `${PYODIDE_INDEX_URL}pyodide.js`;
const PYODIDE_LOAD_TIMEOUT_MS = 35_000;

let currentStatus: PyodideLoadStatus = 'idle';
let currentStatusDetail = 'Idle · Loads on demand (~8 MB from CDN)';
let pyodideSingletonPromise: Promise<PyodideInstance> | null = null;
let pyodideScriptPromise: Promise<void> | null = null;
let shimsInitialized = false;

export function getPyodideRuntimeStatus(): {
  status: PyodideLoadStatus;
  detail: string;
} {
  return {
    status: currentStatus,
    detail: currentStatusDetail,
  };
}

function loadPyodideScriptTag(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('Pyodide can only run inside a browser environment.'));
  }
  if (typeof window.loadPyodide === 'function') {
    return Promise.resolve();
  }
  if (pyodideScriptPromise) {
    return pyodideScriptPromise;
  }

  pyodideScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${PYODIDE_SCRIPT_URL}"]`
    );

    const finishTimeout = window.setTimeout(() => {
      pyodideScriptPromise = null;
      reject(
        new Error(
          'Timed out loading Pyodide runtime from CDN. Check internet access or Content-Security-Policy settings.'
        )
      );
    }, PYODIDE_LOAD_TIMEOUT_MS);

    if (existing) {
      if (typeof window.loadPyodide === 'function') {
        window.clearTimeout(finishTimeout);
        resolve();
        return;
      }
      existing.addEventListener(
        'load',
        () => {
          window.clearTimeout(finishTimeout);
          resolve();
        },
        { once: true }
      );
      existing.addEventListener(
        'error',
        () => {
          window.clearTimeout(finishTimeout);
          pyodideScriptPromise = null;
          reject(new Error('Failed to load Pyodide runtime script from jsDelivr CDN.'));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = PYODIDE_SCRIPT_URL;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      window.clearTimeout(finishTimeout);
      if (typeof window.loadPyodide === 'function') {
        resolve();
      } else {
        pyodideScriptPromise = null;
        reject(new Error('Pyodide script loaded, but window.loadPyodide is unavailable.'));
      }
    };
    script.onerror = () => {
      window.clearTimeout(finishTimeout);
      pyodideScriptPromise = null;
      reject(
        new Error(
          'Unable to download Pyodide from CDN. Offline or CSP-restricted environments cannot initialize CDN WebAssembly.'
        )
      );
    };
    document.head.appendChild(script);
  });

  return pyodideScriptPromise;
}

const PYTHON_BOOTSTRAP_SHIMS = `
import sys
import os
import json
import types
import asyncio
import inspect
import traceback

if "/workspace" not in sys.path:
    sys.path.insert(0, "/workspace")

if os.path.isdir("/workspace"):
    os.chdir("/workspace")

_nexora_registered_apps = []

def _nexora_serialize(obj):
    if hasattr(obj, "model_dump") and callable(obj.model_dump):
        return obj.model_dump()
    if hasattr(obj, "dict") and callable(obj.dict):
        return obj.dict()
    if isinstance(obj, dict):
        return {str(k): _nexora_serialize(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_nexora_serialize(v) for v in obj]
    return obj

class _ShimBaseModel:
    def __init__(self, **kwargs):
        annotations = getattr(self.__class__, "__annotations__", {})
        for field in annotations:
            if field in kwargs:
                setattr(self, field, kwargs[field])
            elif hasattr(self.__class__, field):
                setattr(self, field, getattr(self.__class__, field))
            else:
                setattr(self, field, None)
        for k, v in kwargs.items():
            if not hasattr(self, k):
                setattr(self, k, v)

    def model_dump(self):
        return {k: _nexora_serialize(v) for k, v in self.__dict__.items() if not k.startswith("_")}

    def dict(self):
        return self.model_dump()

    def __repr__(self):
        fields = ", ".join(f"{k}={v!r}" for k, v in self.__dict__.items())
        return f"{self.__class__.__name__}({fields})"

def _install_web_shims():
    # Pydantic shim (only if real pydantic isn't loaded)
    if "pydantic" not in sys.modules:
        pydantic_mod = types.ModuleType("pydantic")
        pydantic_mod.BaseModel = _ShimBaseModel
        pydantic_mod.Field = lambda default=None, **kwargs: default
        sys.modules["pydantic"] = pydantic_mod

    # FastAPI shim (only if real fastapi isn't loaded)
    if "fastapi" not in sys.modules:
        fastapi_mod = types.ModuleType("fastapi")

        class HTTPException(Exception):
            def __init__(self, status_code=400, detail="Bad Request"):
                self.status_code = status_code
                self.detail = detail
                super().__init__(f"HTTP {status_code}: {detail}")

        class FastAPI:
            def __init__(self, title="NEXORA API", version="1.0.0", **kwargs):
                self.title = title
                self.version = version
                self.routes = []
                self.middlewares = []
                _nexora_registered_apps.append(self)

            def add_middleware(self, middleware_class, **options):
                self.middlewares.append((getattr(middleware_class, "__name__", str(middleware_class)), options))

            def _register(self, method, path):
                def decorator(fn):
                    self.routes.append((method.upper(), path, fn))
                    return fn
                return decorator

            def get(self, path, **kwargs):
                return self._register("GET", path)

            def post(self, path, **kwargs):
                return self._register("POST", path)

            def put(self, path, **kwargs):
                return self._register("PUT", path)

            def patch(self, path, **kwargs):
                return self._register("PATCH", path)

            def delete(self, path, **kwargs):
                return self._register("DELETE", path)

            def middleware(self, middleware_type):
                def decorator(fn):
                    return fn
                return decorator

        fastapi_mod.FastAPI = FastAPI
        fastapi_mod.HTTPException = HTTPException
        fastapi_mod.Query = lambda default=None, **kwargs: default
        fastapi_mod.Body = lambda default=None, **kwargs: default
        fastapi_mod.Path = lambda default=None, **kwargs: default
        fastapi_mod.Depends = lambda dep=None: dep
        fastapi_mod.Header = lambda default=None, **kwargs: default
        sys.modules["fastapi"] = fastapi_mod

        middleware_mod = types.ModuleType("fastapi.middleware")
        cors_mod = types.ModuleType("fastapi.middleware.cors")
        class CORSMiddleware:
            pass
        cors_mod.CORSMiddleware = CORSMiddleware
        middleware_mod.cors = cors_mod
        sys.modules["fastapi.middleware"] = middleware_mod
        sys.modules["fastapi.middleware.cors"] = cors_mod

        responses_mod = types.ModuleType("fastapi.responses")
        class JSONResponse:
            def __init__(self, content=None, status_code=200):
                self.content = content
                self.status_code = status_code
        class HTMLResponse:
            def __init__(self, content="", status_code=200):
                self.content = content
                self.status_code = status_code
        responses_mod.JSONResponse = JSONResponse
        responses_mod.HTMLResponse = HTMLResponse
        sys.modules["fastapi.responses"] = responses_mod

    # Uvicorn shim so uvicorn.run(...) inspects routes instead of blocking/crashing in browser
    if "uvicorn" not in sys.modules:
        uvicorn_mod = types.ModuleType("uvicorn")
        def _shim_run(app_obj, host="0.0.0.0", port=8000, **kwargs):
            print(f"[NEXORA Pyodide Shim] Simulated uvicorn startup prevented blocking socket on {host}:{port}.")
        uvicorn_mod.run = _shim_run
        sys.modules["uvicorn"] = uvicorn_mod

    # Flask + Flask-CORS shims
    if "flask" not in sys.modules:
        flask_mod = types.ModuleType("flask")

        class _ShimRequest:
            method = "GET"
            args = {}
            json = {}
            def get_json(self, silent=True):
                return {}

        class Flask:
            def __init__(self, import_name="__main__", **kwargs):
                self.import_name = import_name
                self.title = import_name
                self.routes = []
                _nexora_registered_apps.append(self)

            def route(self, rule, methods=None, **kwargs):
                method_list = [m.upper() for m in (methods or ["GET"])]
                def decorator(fn):
                    for m in method_list:
                        self.routes.append((m, rule, fn))
                    return fn
                return decorator

            def get(self, rule, **kwargs):
                return self.route(rule, methods=["GET"])

            def post(self, rule, **kwargs):
                return self.route(rule, methods=["POST"])

            def put(self, rule, **kwargs):
                return self.route(rule, methods=["PUT"])

            def delete(self, rule, **kwargs):
                return self.route(rule, methods=["DELETE"])

            def run(self, host="0.0.0.0", port=5000, **kwargs):
                print(f"[NEXORA Pyodide Shim] Simulated Flask dev server on http://{host}:{port} (browser preview uses in-memory/API mode).")

        def jsonify(*args, **kwargs):
            if args and len(args) == 1:
                return _nexora_serialize(args[0])
            if kwargs:
                return _nexora_serialize(kwargs)
            return list(args)

        flask_mod.Flask = Flask
        flask_mod.jsonify = jsonify
        flask_mod.request = _ShimRequest()
        flask_mod.abort = lambda code, desc="Error": (_ for _ in ()).throw(RuntimeError(f"HTTP {code}: {desc}"))
        sys.modules["flask"] = flask_mod

    if "flask_cors" not in sys.modules:
        cors_pkg = types.ModuleType("flask_cors")
        def CORS(app=None, **kwargs):
            return app
        cors_pkg.CORS = CORS
        sys.modules["flask_cors"] = cors_pkg

_install_web_shims()
`;

async function ensurePyodideReady(
  onStage?: (detail: string) => void
): Promise<PyodideInstance> {
  if (pyodideSingletonPromise) {
    return pyodideSingletonPromise;
  }

  currentStatus = 'loading';
  currentStatusDetail = 'Loading Pyodide WebAssembly from CDN...';
  onStage?.(currentStatusDetail);

  pyodideSingletonPromise = (async () => {
    try {
      await loadPyodideScriptTag();
      if (!window.loadPyodide) {
        throw new Error('window.loadPyodide missing after loading CDN script.');
      }
      currentStatusDetail = `Initializing CPython (${PYODIDE_VERSION})...`;
      onStage?.(currentStatusDetail);
      const instance = await window.loadPyodide({
        indexURL: PYODIDE_INDEX_URL,
      });

      if (!shimsInitialized) {
        await instance.runPythonAsync(PYTHON_BOOTSTRAP_SHIMS);
        shimsInitialized = true;
      }

      const versionRaw = await instance.runPythonAsync(
        'import sys; sys.version.split()[0]'
      );
      const pyVer = String(versionRaw || '3.12');
      currentStatus = 'ready';
      currentStatusDetail = `CPython ${pyVer} Ready (In-Browser)`;
      onStage?.(currentStatusDetail);
      return instance;
    } catch (err) {
      pyodideSingletonPromise = null;
      currentStatus = 'error';
      const msg = err instanceof Error ? err.message : 'Failed to initialize Pyodide.';
      currentStatusDetail = msg;
      throw err;
    }
  })();

  return pyodideSingletonPromise;
}

const SYNCABLE_TEXT_EXTENSIONS = [
  '.py',
  '.pyw',
  '.json',
  '.txt',
  '.csv',
  '.yml',
  '.yaml',
  '.sql',
  '.md',
  '.env',
];

const SHIMMED_SERVER_PACKAGES = new Set([
  'fastapi',
  'pydantic',
  'uvicorn',
  'flask',
  'flask_cors',
  'starlette',
  'gunicorn',
]);

function extractImportNames(code: string): string[] {
  const names = new Set<string>();
  const lines = code.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    const mFrom = line.match(/^from\s+([a-zA-Z_][a-zA-Z0-9_]*)(?:\.[a-zA-Z0-9_]+)?\s+import\b/);
    if (mFrom?.[1]) {
      names.add(mFrom[1]);
      continue;
    }
    const mImport = line.match(/^import\s+([a-zA-Z0-9_.,\s]+)/);
    if (mImport?.[1]) {
      for (const part of mImport[1].split(',')) {
        const clean = part.trim().split(/\s+as\s+/)[0].split('.')[0].trim();
        if (clean) names.add(clean);
      }
    }
  }
  return Array.from(names);
}

function syncWorkspaceFilesToPyodide(
  pyodide: PyodideInstance,
  projectFiles: Record<string, string>,
  activeFilename: string,
  activeCode: string
): void {
  try {
    pyodide.FS.mkdirTree('/workspace');
  } catch {
    // ignore if exists
  }

  // Clear previously synced files inside /workspace top-level (avoid stale modules)
  try {
    const existing = pyodide.FS.readdir('/workspace');
    for (const entry of existing) {
      if (entry === '.' || entry === '..') continue;
      const fullPath = `/workspace/${entry}`;
      try {
        const st = pyodide.FS.stat(fullPath);
        if (!pyodide.FS.isDir(st.mode)) {
          pyodide.FS.unlink(fullPath);
        }
      } catch {
        // ignore cleanup failure
      }
    }
  } catch {
    // ignore readdir errors
  }

  const merged: Record<string, string> = {
    ...projectFiles,
    [activeFilename]: activeCode,
  };

  for (const [rawPath, content] of Object.entries(merged)) {
    if (typeof content !== 'string') continue;
    const clean = rawPath.replace(/^\/+/, '').trim();
    if (!clean || clean.includes('..') || content.startsWith('data:image/')) continue;
    const lower = clean.toLowerCase();
    const shouldSync = SYNCABLE_TEXT_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!shouldSync) continue;

    const fullPath = `/workspace/${clean}`;
    const parent = fullPath.slice(0, fullPath.lastIndexOf('/'));
    if (parent && parent !== '/workspace') {
      try {
        pyodide.FS.mkdirTree(parent);
      } catch {
        // ignore mkdir error
      }
    }
    pyodide.FS.writeFile(fullPath, content, { encoding: 'utf8' });
  }
}

function parsePythonErrorLine(tracebackText: string, filename: string): number | null {
  const escapedName = filename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const fileLineRegex = new RegExp(
    `File "(?:<[^>]+>|[^"]*${escapedName})", line (\\d+)`,
    'g'
  );
  let lastLine: number | null = null;
  let match: RegExpExecArray | null;
  while ((match = fileLineRegex.exec(tracebackText)) !== null) {
    const n = Number(match[1]);
    if (Number.isFinite(n) && n > 0) {
      lastLine = n;
    }
  }
  if (lastLine !== null) return lastLine;

  const generic = tracebackText.match(/File "<exec>", line (\d+)/g);
  if (generic && generic.length > 0) {
    const last = generic[generic.length - 1];
    const numMatch = last.match(/line (\d+)/);
    if (numMatch?.[1]) return Number(numMatch[1]);
  }
  return null;
}

export async function executePythonInBrowser(params: {
  code: string;
  activeFilename: string;
  projectFiles: Record<string, string>;
  onStdout?: (line: string) => void;
  onStderr?: (line: string) => void;
  onStage?: (detail: string) => void;
}): Promise<PythonExecutionResult> {
  const startedAt = performance.now();
  const stdout: string[] = [];
  const stderr: string[] = [];
  const loadedPackages: string[] = [];

  const pyodide = await ensurePyodideReady(params.onStage);

  const pushStdout = (line: string) => {
    const clean = String(line ?? '');
    stdout.push(clean);
    params.onStdout?.(clean);
  };
  const pushStderr = (line: string) => {
    const clean = String(line ?? '');
    stderr.push(clean);
    params.onStderr?.(clean);
  };

  pyodide.setStdout({
    batched: (text: string) => pushStdout(text),
  });
  pyodide.setStderr({
    batched: (text: string) => pushStderr(text),
  });

  syncWorkspaceFilesToPyodide(
    pyodide,
    params.projectFiles,
    params.activeFilename,
    params.code
  );

  // Load any supported scientific/pure-python packages from imports if not shimmed
  if (typeof pyodide.loadPackagesFromImports === 'function') {
    const imported = extractImportNames(params.code);
    const nonShimmedCodeLines = imported
      .filter((pkg) => !SHIMMED_SERVER_PACKAGES.has(pkg))
      .map((pkg) => `import ${pkg}`)
      .join('\n');
    if (nonShimmedCodeLines) {
      try {
        await pyodide.loadPackagesFromImports(nonShimmedCodeLines, {
          messageCallback: (msg) => {
            if (/loading/i.test(msg)) {
              params.onStage?.(msg);
              loadedPackages.push(msg);
            }
          },
        });
      } catch {
        // Best-effort package preload; user script will surface real ImportError cleanly if genuinely missing
      }
    }
  }

  // Pass source safely via globals and run in an isolated __main__ module namespace
  pyodide.globals.set('__nexora_target_code', params.code);
  pyodide.globals.set('__nexora_target_file', params.activeFilename);

  const harness = `
import sys
import os
import json
import asyncio
import inspect
import importlib
import traceback

importlib.invalidate_caches()
if os.path.isdir("/workspace"):
    os.chdir("/workspace")

_nexora_registered_apps.clear()

_ns = {
    "__name__": "__main__",
    "__file__": f"/workspace/{__nexora_target_file}",
    "__package__": None,
}

_nexora_ok = True
_nexora_tb = ""
_nexora_vars = []

try:
    _compiled = compile(__nexora_target_code, f"/workspace/{__nexora_target_file}", "exec")
    exec(_compiled, _ns, _ns)

    # Probe FastAPI/Flask shimmed apps if defined without blocking
    for _app in list(_nexora_registered_apps):
        _routes = getattr(_app, "routes", [])
        if _routes:
            _route_labels = [f"{m} {p}" for m, p, _ in _routes]
            print(f"[NEXORA Web App Ready] Title: {getattr(_app, 'title', 'API')} · Routes ({len(_routes)}): {', '.join(_route_labels)}")
            for _m, _p, _fn in _routes:
                if _m == "GET" and _p in ("/api/health", "/health", "/"):
                    try:
                        _sig = inspect.signature(_fn)
                        if all(
                            param.default is not inspect.Parameter.empty
                            for param in _sig.parameters.values()
                        ):
                            _res = _fn()
                            if inspect.isawaitable(_res):
                                _res = await _res
                            print(f"[Route Probe {_m} {_p}] -> {json.dumps(_nexora_serialize(_res), default=str)}")
                            break
                    except Exception as _probe_err:
                        print(f"[Route Probe {_m} {_p} Note] {_probe_err}")
except Exception:
    _nexora_ok = False
    _nexora_tb = traceback.format_exc()
finally:
    for _k, _v in list(_ns.items()):
        if _k.startswith("__"):
            continue
        _tname = type(_v).__name__
        try:
            _repr_val = repr(_v)
        except Exception:
            _repr_val = f"<{_tname}>"
        if len(_repr_val) > 120:
            _repr_val = _repr_val[:117] + "..."
        _nexora_vars.append({
            "name": _k,
            "typeName": _tname,
            "preview": _repr_val,
        })

json.dumps({
    "ok": _nexora_ok,
    "pythonVersion": sys.version.split()[0],
    "traceback": _nexora_tb,
    "variables": _nexora_vars[:40],
})
`;

  try {
    const rawResult = await pyodide.runPythonAsync(harness);
    const parsed = JSON.parse(String(rawResult || '{}')) as {
      ok?: boolean;
      pythonVersion?: string;
      traceback?: string;
      variables?: PythonVariableSummary[];
    };

    const tb = (parsed.traceback || '').trim() || null;
    const errorLine = tb ? parsePythonErrorLine(tb, params.activeFilename) : null;
    const errorSummary = tb
      ? tb
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .pop() || 'Python execution error'
      : null;

    if (tb) {
      pushStderr(tb);
    }

    return {
      ok: Boolean(parsed.ok),
      filename: params.activeFilename,
      pythonVersion: parsed.pythonVersion || '3.12',
      durationMs: Math.round(performance.now() - startedAt),
      stdout,
      stderr,
      variables: Array.isArray(parsed.variables) ? parsed.variables : [],
      traceback: tb,
      errorLine,
      errorSummary,
      loadedPackages,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    pushStderr(msg);
    return {
      ok: false,
      filename: params.activeFilename,
      pythonVersion: '3.12',
      durationMs: Math.round(performance.now() - startedAt),
      stdout,
      stderr,
      variables: [],
      traceback: msg,
      errorLine: parsePythonErrorLine(msg, params.activeFilename),
      errorSummary: msg,
      loadedPackages,
    };
  }
}
