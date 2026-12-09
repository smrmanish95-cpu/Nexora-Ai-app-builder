// Deploy-Ready Python Backend Generator & Inspection Helpers
// Generates FastAPI / Flask backends with CORS enabled, requirements.txt, and exact start commands in README.md

export type PythonBackendFramework = 'fastapi' | 'flask' | 'script';

export interface PythonProjectAnalysis {
  hasPythonFiles: boolean;
  pythonFiles: string[];
  entryFile: string;
  framework: PythonBackendFramework;
  hasRequirementsTxt: boolean;
  hasCorsEnabled: boolean;
  installCommand: string;
  devCommand: string;
  prodCommand: string;
}

function slugTitle(appName: string): string {
  return (appName || 'NEXORA Python API').replace(/['"`\\<>]/g, '').trim() || 'NEXORA Python API';
}

export function detectPythonProjectInfo(files: Record<string, string>): PythonProjectAnalysis {
  const pythonFiles = Object.keys(files).filter((name) => {
    const lower = name.toLowerCase();
    return lower.endsWith('.py') || lower.endsWith('.pyw');
  });

  if (pythonFiles.length === 0) {
    return {
      hasPythonFiles: false,
      pythonFiles: [],
      entryFile: 'app.py',
      framework: 'fastapi',
      hasRequirementsTxt: Boolean(files['requirements.txt']?.trim()),
      hasCorsEnabled: false,
      installCommand: 'pip install -r requirements.txt',
      devCommand: 'uvicorn app:app --host 0.0.0.0 --port 8000',
      prodCommand: 'uvicorn app:app --host 0.0.0.0 --port 8000',
    };
  }

  const preferredOrder = ['app.py', 'main.py', 'server.py', 'api.py', 'backend/app.py', 'backend/main.py'];
  const entryFile =
    preferredOrder.find((candidate) => pythonFiles.includes(candidate)) || pythonFiles[0];

  const combinedPython = pythonFiles.map((f) => files[f] || '').join('\n');
  const isFastApi = /\bFastAPI\b|from\s+fastapi\b|import\s+fastapi\b/.test(combinedPython);
  const isFlask = !isFastApi && (/\bFlask\b|from\s+flask\b|import\s+flask\b/.test(combinedPython));
  const framework: PythonBackendFramework = isFastApi ? 'fastapi' : isFlask ? 'flask' : 'script';

  const hasCorsEnabled =
    /CORSMiddleware|flask_cors|Access-Control-Allow-Origin/i.test(combinedPython);

  const modulePath = entryFile.replace(/\.pyw?$/i, '').replace(/\//g, '.');
  const devCommand =
    framework === 'fastapi'
      ? `uvicorn ${modulePath}:app --host 0.0.0.0 --port 8000`
      : `python ${entryFile}`;
  const prodCommand =
    framework === 'fastapi'
      ? `uvicorn ${modulePath}:app --host 0.0.0.0 --port 8000`
      : framework === 'flask'
        ? `gunicorn -b 0.0.0.0:8000 ${modulePath}:app`
        : `python ${entryFile}`;

  return {
    hasPythonFiles: true,
    pythonFiles,
    entryFile,
    framework,
    hasRequirementsTxt: Boolean((files['requirements.txt'] || '').trim()),
    hasCorsEnabled,
    installCommand: 'pip install -r requirements.txt',
    devCommand,
    prodCommand,
  };
}

const KNOWN_PYPI_IMPORTS: Array<{ pattern: RegExp; pkg: string }> = [
  { pattern: /\b(?:from|import)\s+fastapi\b/, pkg: 'fastapi>=0.115.0' },
  { pattern: /\b(?:from|import)\s+uvicorn\b|\bFastAPI\b/, pkg: 'uvicorn[standard]>=0.32.0' },
  { pattern: /\b(?:from|import)\s+pydantic\b|\bBaseModel\b/, pkg: 'pydantic>=2.9.0' },
  { pattern: /\b(?:from|import)\s+flask\b|\bFlask\b/, pkg: 'flask>=3.1.0' },
  { pattern: /\b(?:from|import)\s+flask_cors\b|\bCORS\(/, pkg: 'flask-cors>=5.0.0' },
  { pattern: /\b(?:from|import)\s+flask\b/, pkg: 'gunicorn>=23.0.0' },
  { pattern: /\b(?:from|import)\s+requests\b/, pkg: 'requests>=2.32.0' },
  { pattern: /\b(?:from|import)\s+httpx\b/, pkg: 'httpx>=0.27.0' },
  { pattern: /\b(?:from|import)\s+numpy\b/, pkg: 'numpy>=2.1.0' },
  { pattern: /\b(?:from|import)\s+pandas\b/, pkg: 'pandas>=2.2.0' },
  { pattern: /\b(?:from|import)\s+sqlalchemy\b/i, pkg: 'sqlalchemy>=2.0.35' },
  { pattern: /\b(?:from|import)\s+dotenv\b/, pkg: 'python-dotenv>=1.0.1' },
  { pattern: /\b(?:from|import)\s+aiofiles\b/, pkg: 'aiofiles>=24.1.0' },
  { pattern: /\b(?:from|import)\s+multipart\b/, pkg: 'python-multipart>=0.0.12' },
];

export function inferPythonRequirementsTxt(
  files: Record<string, string>,
  fallbackFramework: PythonBackendFramework = 'fastapi'
): string {
  const existing = (files['requirements.txt'] || '').trim();
  if (existing) {
    return existing.endsWith('\n') ? existing : `${existing}\n`;
  }

  const combinedPython = Object.entries(files)
    .filter(([name]) => name.toLowerCase().endsWith('.py') || name.toLowerCase().endsWith('.pyw'))
    .map(([, code]) => code)
    .join('\n');

  const deps = new Set<string>();
  for (const rule of KNOWN_PYPI_IMPORTS) {
    if (rule.pattern.test(combinedPython)) {
      deps.add(rule.pkg);
    }
  }

  if (deps.size === 0) {
    if (fallbackFramework === 'flask') {
      deps.add('flask>=3.1.0');
      deps.add('flask-cors>=5.0.0');
      deps.add('gunicorn>=23.0.0');
    } else {
      deps.add('fastapi>=0.115.0');
      deps.add('uvicorn[standard]>=0.32.0');
      deps.add('pydantic>=2.9.0');
    }
  }

  return `${Array.from(deps).join('\n')}\n`;
}

export function buildPythonDeploymentReadmeSection(files: Record<string, string>): string {
  const info = detectPythonProjectInfo(files);
  if (!info.hasPythonFiles) return '';

  const frameworkTitle =
    info.framework === 'fastapi'
      ? 'FastAPI (ASGI)'
      : info.framework === 'flask'
        ? 'Flask (WSGI)'
        : 'Python Script / API';

  return [
    `## Python Backend Setup & Start Commands (${frameworkTitle})`,
    '',
    'Run the included Python backend locally or on any Python cloud host (Render, Railway, Fly.io, DigitalOcean):',
    '',
    '```bash',
    'python -m venv .venv',
    'source .venv/bin/activate  # On Windows: .venv\\Scripts\\activate',
    info.installCommand,
    info.devCommand,
    '```',
    '',
    ...(info.framework === 'flask'
      ? [
          'Production WSGI command:',
          '',
          '```bash',
          info.prodCommand,
          '```',
          '',
        ]
      : []),
    `- **Entry File:** \`${info.entryFile}\``,
    `- **Dependencies:** \`requirements.txt\``,
    `- **CORS Status:** ${info.hasCorsEnabled ? 'Enabled for browser frontend connections' : 'Configure CORS if hosting frontend on a separate origin'}`,
  ].join('\n');
}

export function buildFastApiAppPy(appName = 'NEXORA API'): string {
  const safeTitle = slugTitle(appName);
  return `"""${safeTitle} — FastAPI Backend with CORS enabled."""
from datetime import datetime, timezone
from typing import List, Optional
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title=${JSON.stringify(safeTitle)}, version="1.0.0")

# Allow live browser previews and deployed web frontends to connect cleanly
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ItemCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    category: str = Field(default="Backend Task")
    status: str = Field(default="active")


class ItemUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    status: Optional[str] = None


class ItemRecord(ItemCreate):
    id: str
    createdAt: str


_DB: List[dict] = [
    {
        "id": "py-1",
        "title": "Verify FastAPI CORS & Health Route",
        "category": "API Setup",
        "status": "done",
        "createdAt": datetime.now(timezone.utc).isoformat(),
    },
    {
        "id": "py-2",
        "title": "Deploy app.py + requirements.txt",
        "category": "Deployment",
        "status": "active",
        "createdAt": datetime.now(timezone.utc).isoformat(),
    },
]


@app.get("/")
@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "framework": "fastapi",
        "service": ${JSON.stringify(safeTitle)},
        "count": len(_DB),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/items", response_model=List[ItemRecord])
def list_items():
    return _DB


@app.post("/api/items", response_model=ItemRecord, status_code=201)
def create_item(payload: ItemCreate):
    record = {
        "id": f"py-{uuid4().hex[:8]}",
        "title": payload.title.strip(),
        "category": payload.category.strip() or "General",
        "status": payload.status.strip() or "active",
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    _DB.insert(0, record)
    return record


@app.patch("/api/items/{item_id}", response_model=ItemRecord)
def update_item(item_id: str, payload: ItemUpdate):
    for item in _DB:
        if item["id"] == item_id:
            if payload.title is not None:
                item["title"] = payload.title.strip() or item["title"]
            if payload.category is not None:
                item["category"] = payload.category.strip() or item["category"]
            if payload.status is not None:
                item["status"] = payload.status.strip() or item["status"]
            return item
    raise HTTPException(status_code=404, detail="Item not found")


@app.delete("/api/items/{item_id}")
def delete_item(item_id: str):
    for idx, item in enumerate(_DB):
        if item["id"] == item_id:
            removed = _DB.pop(idx)
            return {"deleted": True, "item": removed}
    raise HTTPException(status_code=404, detail="Item not found")


if __name__ == "__main__":
    import uvicorn

    print(f"Loaded FastAPI app '{app.title}' with {len(_DB)} sample records.")
    uvicorn.run("app:app", host="0.0.0.0", port=8000, reload=True)
`;
}

export function buildFlaskAppPy(appName = 'NEXORA Flask API'): string {
  const safeTitle = slugTitle(appName);
  return `"""${safeTitle} — Flask Backend with Flask-CORS enabled."""
from datetime import datetime, timezone
from uuid import uuid4

from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}, r"/*": {"origins": "*"}})

_DB = [
    {
        "id": "fl-1",
        "title": "Flask API + CORS Configured",
        "category": "API Setup",
        "status": "done",
        "createdAt": datetime.now(timezone.utc).isoformat(),
    },
    {
        "id": "fl-2",
        "title": "Test In-Browser or Connect Live URL",
        "category": "Preview",
        "status": "active",
        "createdAt": datetime.now(timezone.utc).isoformat(),
    },
]


@app.route("/", methods=["GET"])
@app.route("/api/health", methods=["GET"])
def health_check():
    return jsonify(
        {
            "status": "ok",
            "framework": "flask",
            "service": ${JSON.stringify(safeTitle)},
            "count": len(_DB),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


@app.route("/api/items", methods=["GET"])
def list_items():
    return jsonify(_DB)


@app.route("/api/items", methods=["POST"])
def create_item():
    payload = request.get_json(silent=True) or {}
    title = str(payload.get("title", "")).strip()
    if not title:
        return jsonify({"error": "title is required"}), 400
    record = {
        "id": f"fl-{uuid4().hex[:8]}",
        "title": title,
        "category": str(payload.get("category", "General")).strip() or "General",
        "status": str(payload.get("status", "active")).strip() or "active",
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    _DB.insert(0, record)
    return jsonify(record), 201


@app.route("/api/items/<item_id>", methods=["PATCH", "PUT"])
def update_item(item_id):
    payload = request.get_json(silent=True) or {}
    for item in _DB:
        if item["id"] == item_id:
            if "title" in payload and str(payload["title"]).strip():
                item["title"] = str(payload["title"]).strip()
            if "category" in payload and str(payload["category"]).strip():
                item["category"] = str(payload["category"]).strip()
            if "status" in payload and str(payload["status"]).strip():
                item["status"] = str(payload["status"]).strip()
            return jsonify(item)
    return jsonify({"error": "Item not found"}), 404


@app.route("/api/items/<item_id>", methods=["DELETE"])
def delete_item(item_id):
    for idx, item in enumerate(_DB):
        if item["id"] == item_id:
            removed = _DB.pop(idx)
            return jsonify({"deleted": True, "item": removed})
    return jsonify({"error": "Item not found"}), 404


if __name__ == "__main__":
    print(f"Loaded Flask API '${safeTitle.replace(/'/g, '')}' with {len(_DB)} records.")
    app.run(host="0.0.0.0", port=8000, debug=True)
`;
}

export function buildPythonFullStackStarterFiles(params: {
  framework: 'fastapi' | 'flask';
  appName?: string;
}): Record<string, string> {
  const safeName = slugTitle(
    params.appName || (params.framework === 'flask' ? 'Python Flask Studio' : 'Python FastAPI Studio')
  );
  const appPy =
    params.framework === 'flask' ? buildFlaskAppPy(safeName) : buildFastApiAppPy(safeName);
  const requirementsTxt =
    params.framework === 'flask'
      ? 'flask>=3.1.0\nflask-cors>=5.0.0\ngunicorn>=23.0.0\n'
      : 'fastapi>=0.115.0\nuvicorn[standard]>=0.32.0\npydantic>=2.9.0\n';

  const frameworkLabel = params.framework === 'flask' ? 'Flask' : 'FastAPI';

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeName}</title>
  <link rel="stylesheet" href="./style.css" />
  <link rel="manifest" href="./manifest.json" />
</head>
<body>
  <div class="shell">
    <header class="topbar">
      <div>
        <div class="eyebrow">Python ${frameworkLabel} Full-Stack Workspace</div>
        <h1>${safeName}</h1>
      </div>
      <div class="mode-controls">
        <span id="connection-badge" class="mode-badge">Mode: Simulated Fallback</span>
        <button type="button" id="health-btn" class="btn-secondary">Check /api/health</button>
      </div>
    </header>

    <section class="panel connection-panel">
      <label for="api-url-input">Environment-Aware Backend URL (defaults on localhost; HTTPS endpoint on live HTTPS hosts; empty = simulated fallback)</label>
      <div class="url-row">
        <input id="api-url-input" type="url" placeholder="https://api.example.com (localhost uses http://localhost:8000)" />
        <button type="button" id="apply-url-btn" class="btn-primary">Connect &amp; Test</button>
      </div>
      <p id="status-line" class="status-line">Checking environment...</p>
    </section>

    <section class="grid">
      <form id="item-form" class="panel form-panel">
        <h2>Add Record via Python API</h2>
        <label for="item-title">Title</label>
        <input id="item-title" type="text" required placeholder="e.g. Deploy ${frameworkLabel} container" />
        <label for="item-category">Category</label>
        <select id="item-category">
          <option value="API Feature">API Feature</option>
          <option value="Database">Database</option>
          <option value="Deployment">Deployment</option>
        </select>
        <button type="submit" class="btn-primary">POST /api/items</button>
      </form>

      <div class="panel list-panel">
        <div class="list-head">
          <h2>Records (<span id="item-count">0</span>)</h2>
          <button type="button" id="refresh-btn" class="btn-secondary">Refresh</button>
        </div>
        <div id="items-list" class="items-list"></div>
      </div>
    </section>
  </div>
  <script src="./script.js"></script>
</body>
</html>
`;

  const styleCss = `:root {
  color-scheme: dark;
  --bg: #060918;
  --surface: #0b1128;
  --border: rgba(99, 102, 241, 0.25);
  --text: #f8fafc;
  --muted: #94a3b8;
  --accent: #2563eb;
  --emerald: #10b981;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  min-height: 100vh;
  padding: 20px;
}

.shell {
  max-width: 920px;
  margin: 0 auto;
  display: grid;
  gap: 16px;
}

.topbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px 20px;
}

.eyebrow {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #60a5fa;
  margin-bottom: 4px;
}

h1 { font-size: 20px; font-weight: 700; }
h2 { font-size: 15px; font-weight: 600; margin-bottom: 10px; }

.mode-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.mode-badge {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 12px;
  color: #34d399;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px;
}

.connection-panel label,
.form-panel label {
  display: block;
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 6px;
}

.url-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

input, select {
  width: 100%;
  background: #060918;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 9px 12px;
  color: var(--text);
  font-size: 13px;
}

.url-row input { flex: 1; min-width: 220px; }

.form-panel {
  display: grid;
  gap: 10px;
  align-content: start;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}

.btn-primary, .btn-secondary {
  border: none;
  border-radius: 8px;
  padding: 9px 14px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.btn-primary { background: var(--accent); color: #fff; }
.btn-secondary {
  background: #131d42;
  color: #e2e8f0;
  border: 1px solid var(--border);
}

.status-line {
  margin-top: 8px;
  font-size: 12px;
  color: var(--muted);
  font-family: ui-monospace, SFMono-Regular, monospace;
}

.list-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.items-list {
  display: grid;
  gap: 8px;
}

.item-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  background: #060918;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 10px 12px;
}

.item-title { font-size: 13px; font-weight: 600; }
.item-meta { font-size: 11px; color: var(--muted); margin-top: 2px; }
.item-actions { display: flex; gap: 6px; }
.btn-del {
  background: rgba(244, 63, 94, 0.16);
  color: #fda4af;
  border: 1px solid rgba(244, 63, 94, 0.35);
  border-radius: 6px;
  padding: 5px 8px;
  font-size: 11px;
  cursor: pointer;
}
`;

  const scriptJs = `// Connected to window.NEXORA_PYTHON_API (live backend URL or automatic in-browser mock fallback)
const itemsListEl = document.getElementById('items-list');
const itemCountEl = document.getElementById('item-count');
const statusLineEl = document.getElementById('status-line');
const badgeEl = document.getElementById('connection-badge');
const urlInputEl = document.getElementById('api-url-input');

function apiClient() {
  return window.NEXORA_PYTHON_API;
}

function updateModeUi(mode, note) {
  const isLive = mode === 'live';
  if (badgeEl) {
    badgeEl.textContent = isLive ? 'Mode: Live Python Backend' : 'Mode: Simulated Fallback';
    badgeEl.style.color = isLive ? '#60a5fa' : '#34d399';
  }
  if (statusLineEl && note) {
    statusLineEl.textContent = note;
  }
}

async function loadItems() {
  const api = apiClient();
  if (!api) return;
  const res = await api.request('/api/items', { method: 'GET' });
  const list = Array.isArray(res.data) ? res.data : [];
  updateModeUi(res.mode, res.note || 'Loaded ' + list.length + ' items via ' + res.mode);
  if (itemCountEl) itemCountEl.textContent = String(list.length);
  if (!itemsListEl) return;

  if (list.length === 0) {
    itemsListEl.innerHTML = '<div class="item-meta">No records yet. Add one on the left.</div>';
    return;
  }

  itemsListEl.innerHTML = list
    .map((item) => {
      const safeTitle = String(item.title || 'Untitled').replace(/[<>&"]/g, '');
      const safeCat = String(item.category || 'General').replace(/[<>&"]/g, '');
      const safeStatus = String(item.status || 'active').replace(/[<>&"]/g, '');
      return (
        '<div class="item-card">' +
        '<div><div class="item-title">' + safeTitle + '</div>' +
        '<div class="item-meta">' + safeCat + ' · ' + safeStatus + '</div></div>' +
        '<div class="item-actions">' +
        '<button type="button" class="btn-secondary" data-toggle="' + String(item.id) + '" data-status="' + safeStatus + '">' + (safeStatus === 'done' ? 'Reopen' : 'Done') + '</button>' +
        '<button type="button" class="btn-del" data-delete="' + String(item.id) + '">Delete</button>' +
        '</div></div>'
      );
    })
    .join('');

  itemsListEl.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-toggle');
      const nextStatus = btn.getAttribute('data-status') === 'done' ? 'active' : 'done';
      await api.request('/api/items/' + encodeURIComponent(id), {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      await loadItems();
    });
  });

  itemsListEl.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-delete');
      await api.request('/api/items/' + encodeURIComponent(id), { method: 'DELETE' });
      await loadItems();
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const api = apiClient();
  const initialStatus = api && typeof api.getStatus === 'function' ? api.getStatus() : null;
  if (urlInputEl && api) {
    urlInputEl.value = api.getBaseUrl();
  }
  if (initialStatus) {
    updateModeUi(initialStatus.mode, initialStatus.note);
  }

  window.addEventListener('nexora:connection-status', (evt) => {
    const detail = evt && evt.detail;
    if (detail) updateModeUi(detail.mode, detail.note);
  });

  document.getElementById('apply-url-btn')?.addEventListener('click', async () => {
    if (!api || !urlInputEl) return;
    const active = api.setBaseUrl(urlInputEl.value.trim());
    urlInputEl.value = active;
    const health = await (api.testConnection ? api.testConnection() : api.health());
    updateModeUi(health.mode, health.note || 'Updated backend API connection.');
    await loadItems();
  });

  document.getElementById('health-btn')?.addEventListener('click', async () => {
    if (!api) return;
    const health = await (api.testConnection ? api.testConnection() : api.health());
    updateModeUi(health.mode, (health.note || '') + ' · /api/health -> ' + JSON.stringify(health.data));
  });

  document.getElementById('refresh-btn')?.addEventListener('click', () => {
    void loadItems();
  });

  document.getElementById('item-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!api) return;
    const titleEl = document.getElementById('item-title');
    const catEl = document.getElementById('item-category');
    const title = titleEl ? titleEl.value.trim() : '';
    if (!title) return;
    await api.request('/api/items', {
      method: 'POST',
      body: { title, category: catEl ? catEl.value : 'General', status: 'active' },
    });
    if (titleEl) titleEl.value = '';
    await loadItems();
  });

  void loadItems();
});
`;

  const manifestJson = JSON.stringify(
    {
      name: safeName,
      short_name: safeName.slice(0, 20),
      start_url: './index.html',
      scope: './',
      display: 'standalone',
      background_color: '#060918',
      theme_color: '#2563eb',
      icons: [],
    },
    null,
    2
  );

  const initialMap: Record<string, string> = {
    'index.html': indexHtml,
    'style.css': styleCss,
    'script.js': scriptJs,
    'manifest.json': manifestJson,
    'app.py': appPy,
    'requirements.txt': requirementsTxt,
  };

  const readmeMd = [
    `# ${safeName}`,
    '',
    `Full-stack Python (**${frameworkLabel}**) + Web Frontend generated by **NEXORA AI Software Builder**.`,
    '',
    buildPythonDeploymentReadmeSection(initialMap),
    '',
    '## Included Files',
    '',
    ...Object.keys(initialMap).map((f) => `- \`${f}\``),
    '- `README.md`',
    '',
  ].join('\n');

  return {
    ...initialMap,
    'README.md': readmeMd,
  };
}
