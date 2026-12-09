// Smart Frontend-to-Python Connection Mode (Environment-Aware: localhost + live HTTPS)
// Resolves local dev vs live HTTPS backend base URLs cleanly, enforces request timeouts,
// and transparently falls back to an in-browser localStorage simulated REST API when offline/unreachable.

import {
  isLoopbackOrLocalUrl,
  resolveEnvironmentAwareApiUrl,
} from './httpsReady';

export const PYTHON_BRIDGE_START_MARKER = '/* === NEXORA_PYTHON_API_START === */';
export const PYTHON_BRIDGE_END_MARKER = '/* === NEXORA_PYTHON_API_END === */';

export function normalizePythonApiBaseUrl(rawUrl?: string): string {
  const clean = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  if (/^https:\/\//i.test(clean)) return clean;
  if (/^http:\/\//i.test(clean)) {
    return isLoopbackOrLocalUrl(clean) ? clean : `https://${clean.slice('http://'.length)}`;
  }
  return isLoopbackOrLocalUrl(clean) ? `http://${clean}` : `https://${clean}`;
}

export interface PythonBridgeBuildParams {
  pythonApiUrl?: string;
  localApiUrl?: string;
  appName?: string;
  runtimeIsHttpsHost?: boolean;
}

export function buildPythonApiBridgeScript(params: PythonBridgeBuildParams): string {
  const cleanHttpsOrOverride = normalizePythonApiBaseUrl(params.pythonApiUrl);
  const cleanLocal = normalizePythonApiBaseUrl(params.localApiUrl);
  // Keep backward compatibility if someone passed a localhost URL in pythonApiUrl
  const effectiveLocal =
    cleanLocal || (cleanHttpsOrOverride && isLoopbackOrLocalUrl(cleanHttpsOrOverride) ? cleanHttpsOrOverride : '');
  const effectiveHttps =
    cleanHttpsOrOverride && !isLoopbackOrLocalUrl(cleanHttpsOrOverride) ? cleanHttpsOrOverride : '';

  const safeAppName = (params.appName || 'NEXORA Python API').replace(/['"\\]/g, '').trim();
  const hostHttpsHintLiteral =
    params.runtimeIsHttpsHost === true
      ? 'true'
      : params.runtimeIsHttpsHost === false
        ? 'false'
        : 'null';

  return [
    PYTHON_BRIDGE_START_MARKER,
    '(function initNexoraPythonBridge(global) {',
    '  if (!global) return;',
    `  var DEFAULT_LOCAL_URL = ${JSON.stringify(effectiveLocal)};`,
    `  var DEFAULT_HTTPS_URL = ${JSON.stringify(effectiveHttps)};`,
    `  var HOST_HTTPS_HINT = ${hostHttpsHintLiteral};`,
    '  var URL_STORAGE_KEY = "nexora_python_api_base_url_v1";',
    '  var LOCAL_URL_STORAGE_KEY = "nexora_python_local_url_v1";',
    '  var DB_STORAGE_KEY = "nexora_python_mock_db_v1";',
    '  var DEFAULT_REQUEST_TIMEOUT_MS = 4500;',
    `  var APP_LABEL = ${JSON.stringify(safeAppName)};`,
    '',
    '  var LOCAL_HOST_RE = /^(?:localhost|127\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}|0\\.0\\.0\\.0|\\[::1\\]|::1)(?::\\d+)?(?:\\/|$|\\?|#)/i;',
    '  function isLocalHostOnly(host) {',
    '    var h = String(host || "").trim().replace(/^\\[|\\]$/g, "").toLowerCase();',
    '    if (!h) return false;',
    '    return /^(?:localhost|127\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}|0\\.0\\.0\\.0|::1)$/i.test(h);',
    '  }',
    '  function isLocalUrl(u) {',
    '    var s = String(u || "").trim().replace(/^https?:\\/\\//i, "");',
    '    return Boolean(s) && LOCAL_HOST_RE.test(s);',
    '  }',
    '  function normalizeUrl(u) {',
    '    var s = String(u || "").trim().replace(/\\/+$/, "");',
    '    if (!s) return "";',
    '    if (/^https:\\/\\//i.test(s)) return s;',
    '    if (/^http:\\/\\//i.test(s)) {',
    '      return isLocalUrl(s) ? s : ("https://" + s.slice(7));',
    '    }',
    '    return isLocalUrl(s) ? ("http://" + s) : ("https://" + s);',
    '  }',
    '  function isRemoteHttpsRuntime() {',
    '    if (HOST_HTTPS_HINT === true) return true;',
    '    if (HOST_HTTPS_HINT === false && global.location && (global.location.protocol === "about:" || global.location.protocol === "blob:")) return false;',
    '    try {',
    '      var loc = global.location;',
    '      if (!loc) return false;',
    '      var proto = String(loc.protocol || "").toLowerCase();',
    '      var host = String(loc.hostname || "").trim();',
    '      if (proto === "about:" || proto === "blob:" || proto === "data:" || !host) {',
    '        var ref = typeof document !== "undefined" ? String(document.referrer || "") : "";',
    '        if (ref) {',
    '          var parsed = new URL(ref);',
    '          return parsed.protocol === "https:" && !isLocalHostOnly(parsed.hostname);',
    '        }',
    '        return false;',
    '      }',
    '      return proto === "https:" && !isLocalHostOnly(host);',
    '    } catch (_) {',
    '      return false;',
    '    }',
    '  }',
    '',
    '  function resolveEndpoints(localOverride, httpsOverride) {',
    '    var locU = normalizeUrl(localOverride !== undefined ? localOverride : configuredLocalUrl);',
    '    var httpsU = normalizeUrl(httpsOverride !== undefined ? httpsOverride : configuredHttpsUrl);',
    '    if (httpsU && isLocalUrl(httpsU)) {',
    '      if (!locU) locU = httpsU;',
    '      httpsU = "";',
    '    }',
    '    if (locU && !isLocalUrl(locU)) {',
    '      if (!httpsU) httpsU = locU;',
    '      locU = "";',
    '    }',
    '    var remoteHttps = isRemoteHttpsRuntime();',
    '    if (remoteHttps) {',
    '      if (httpsU) {',
    '        return { activeUrl: httpsU, localUrl: locU, httpsUrl: httpsU, runtimeEnv: "https", mode: "live", skippedLocalhost: Boolean(locU), note: "Connected via HTTPS endpoint: " + httpsU };',
    '      }',
    '      return {',
    '        activeUrl: "",',
    '        localUrl: locU,',
    '        httpsUrl: "",',
    '        runtimeEnv: "https",',
    '        mode: "mock-fallback",',
    '        skippedLocalhost: Boolean(locU),',
    '        note: locU ? ("Localhost endpoint (" + locU + ") skipped on live HTTPS host to prevent Mixed Content; simulated fallback active.") : "Simulated in-browser API active (no HTTPS backend URL set).",',
    '      };',
    '    }',
    '    if (locU) {',
    '      return { activeUrl: locU, localUrl: locU, httpsUrl: httpsU, runtimeEnv: "localhost", mode: "live", skippedLocalhost: false, note: "Using local backend URL: " + locU };',
    '    }',
    '    if (httpsU) {',
    '      return { activeUrl: httpsU, localUrl: "", httpsUrl: httpsU, runtimeEnv: "localhost", mode: "live", skippedLocalhost: false, note: "Using HTTPS backend URL: " + httpsU };',
    '    }',
    '    return { activeUrl: "", localUrl: "", httpsUrl: "", runtimeEnv: "localhost", mode: "mock-fallback", skippedLocalhost: false, note: "Simulated in-browser API active (no live server URL configured)." };',
    '  }',
    '',
    '  function loadStoredDb() {',
    '    try {',
    '      var raw = global.localStorage && global.localStorage.getItem(DB_STORAGE_KEY);',
    '      if (raw) {',
    '        var parsed = JSON.parse(raw);',
    '        if (parsed && typeof parsed === "object") return parsed;',
    '      }',
    '    } catch (_) {}',
    '    return {',
    '      items: [',
    '        { id: "sim-1", title: "Environment-Aware API & Offline Fallback Ready", category: "System", status: "done", createdAt: new Date().toISOString() },',
    '        { id: "sim-2", title: "Works on localhost Dev & Live HTTPS Hosts", category: "API Setup", status: "active", createdAt: new Date().toISOString() }',
    '      ]',
    '    };',
    '  }',
    '',
    '  function saveStoredDb(db) {',
    '    try {',
    '      if (global.localStorage) global.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));',
    '    } catch (_) {}',
    '  }',
    '',
    '  var configuredLocalUrl = DEFAULT_LOCAL_URL;',
    '  var configuredHttpsUrl = DEFAULT_HTTPS_URL;',
    '  try {',
    '    if (!configuredLocalUrl && global.localStorage) {',
    '      configuredLocalUrl = normalizeUrl(global.localStorage.getItem(LOCAL_URL_STORAGE_KEY) || "");',
    '    }',
    '    if (!configuredHttpsUrl && global.localStorage) {',
    '      var savedMain = normalizeUrl(global.localStorage.getItem(URL_STORAGE_KEY) || "");',
    '      if (savedMain && isLocalUrl(savedMain)) {',
    '        if (!configuredLocalUrl) configuredLocalUrl = savedMain;',
    '      } else if (savedMain) {',
    '        configuredHttpsUrl = savedMain;',
    '      }',
    '    }',
    '  } catch (_) {}',
    '',
    '  var resolved = resolveEndpoints(configuredLocalUrl, configuredHttpsUrl);',
    '  var activeBaseUrl = resolved.activeUrl;',
    '  var lastStatus = {',
    '    runtimeEnv: resolved.runtimeEnv,',
    '    mode: resolved.mode,',
    '    activeUrl: activeBaseUrl,',
    '    localUrl: resolved.localUrl,',
    '    httpsUrl: resolved.httpsUrl,',
    '    skippedLocalhost: resolved.skippedLocalhost,',
    '    fallbackReason: resolved.skippedLocalhost ? resolved.note : "",',
    '    timedOut: false,',
    '    note: resolved.note,',
    '  };',
    '',
    '  function syncGlobalEnv() {',
    '    global.NEXORA_ENV = Object.assign({}, global.NEXORA_ENV || {}, {',
    '      API_BASE_URL: activeBaseUrl,',
    '      LOCAL_API_URL: resolved.localUrl,',
    '      HTTPS_API_URL: resolved.httpsUrl,',
    '      PYTHON_API_URL: activeBaseUrl,',
    '      PYTHON_CONNECTION_MODE: activeBaseUrl ? "live" : "mock-fallback",',
    '      RUNTIME_ENV: resolved.runtimeEnv,',
    '      LOCALHOST_SKIPPED: resolved.skippedLocalhost,',
    '      FALLBACK_NOTE: lastStatus.note,',
    '    });',
    '  }',
    '  syncGlobalEnv();',
    '',
    '  function emitStatus(patch) {',
    '    lastStatus = Object.assign({}, lastStatus, patch || {});',
    '    syncGlobalEnv();',
    '    try {',
    '      if (typeof global.CustomEvent === "function" && typeof global.dispatchEvent === "function") {',
    '        global.dispatchEvent(new global.CustomEvent("nexora:connection-status", { detail: lastStatus }));',
    '      }',
    '    } catch (_) {}',
    '  }',
    '',
    '  function runMockRestRoute(rawPath, options) {',
    '    var method = String((options && options.method) || "GET").toUpperCase();',
    '    var cleanPath = String(rawPath || "/api/health").split("?")[0];',
    '    if (!cleanPath.startsWith("/")) cleanPath = "/" + cleanPath;',
    '    var body = options && options.body !== undefined ? options.body : null;',
    '    if (typeof body === "string") {',
    '      try { body = JSON.parse(body); } catch (_) {}',
    '    }',
    '',
    '    if (cleanPath === "/" || cleanPath === "/api/health" || cleanPath === "/health") {',
    '      var dbHealth = loadStoredDb();',
    '      var itemCount = Array.isArray(dbHealth.items) ? dbHealth.items.length : 0;',
    '      return {',
    '        ok: true,',
    '        status: 200,',
    '        mode: "mock-fallback",',
    '        runtimeEnv: resolved.runtimeEnv,',
    '        note: lastStatus.note || "Simulated in-browser API active.",',
    '        data: { status: "ok", mode: "mock-fallback", runtimeEnv: resolved.runtimeEnv, service: APP_LABEL, count: itemCount, timestamp: new Date().toISOString() },',
    '      };',
    '    }',
    '',
    '    var parts = cleanPath.replace(/^\\/api\\//, "").split("/").filter(Boolean);',
    '    var collection = parts[0] || "items";',
    '    var itemId = parts[1] || "";',
    '    var db = loadStoredDb();',
    '    if (!Array.isArray(db[collection])) db[collection] = [];',
    '',
    '    if (method === "GET" && !itemId) {',
    '      return {',
    '        ok: true,',
    '        status: 200,',
    '        mode: "mock-fallback",',
    '        runtimeEnv: resolved.runtimeEnv,',
    '        note: "Served from simulated browser storage for /api/" + collection + ".",',
    '        data: db[collection].slice(),',
    '      };',
    '    }',
    '',
    '    if (method === "GET" && itemId) {',
    '      var found = db[collection].find(function (x) { return String(x && x.id) === String(itemId); });',
    '      return {',
    '        ok: Boolean(found),',
    '        status: found ? 200 : 404,',
    '        mode: "mock-fallback",',
    '        runtimeEnv: resolved.runtimeEnv,',
    '        data: found || { error: "Not found" },',
    '      };',
    '    }',
    '',
    '    if (method === "POST") {',
    '      var created = Object.assign(',
    '        {},',
    '        body && typeof body === "object" ? body : { value: body },',
    '        { id: "sim-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6), createdAt: new Date().toISOString() }',
    '      );',
    '      db[collection].unshift(created);',
    '      saveStoredDb(db);',
    '      return { ok: true, status: 201, mode: "mock-fallback", runtimeEnv: resolved.runtimeEnv, note: "Created in simulated fallback store.", data: created };',
    '    }',
    '',
    '    if ((method === "PATCH" || method === "PUT") && itemId) {',
    '      var updated = null;',
    '      db[collection] = db[collection].map(function (row) {',
    '        if (String(row && row.id) === String(itemId)) {',
    '          updated = Object.assign({}, row, body && typeof body === "object" ? body : {});',
    '          return updated;',
    '        }',
    '        return row;',
    '      });',
    '      saveStoredDb(db);',
    '      return { ok: Boolean(updated), status: updated ? 200 : 404, mode: "mock-fallback", runtimeEnv: resolved.runtimeEnv, data: updated || { error: "Not found" } };',
    '    }',
    '',
    '    if (method === "DELETE" && itemId) {',
    '      var removed = null;',
    '      db[collection] = db[collection].filter(function (row) {',
    '        if (String(row && row.id) === String(itemId)) { removed = row; return false; }',
    '        return true;',
    '      });',
    '      saveStoredDb(db);',
    '      return { ok: Boolean(removed), status: removed ? 200 : 404, mode: "mock-fallback", runtimeEnv: resolved.runtimeEnv, data: { deleted: Boolean(removed), item: removed } };',
    '    }',
    '',
    '    return { ok: true, status: 200, mode: "mock-fallback", runtimeEnv: resolved.runtimeEnv, data: { path: cleanPath, method: method, simulated: true } };',
    '  }',
    '',
    '  var api = {',
    '    getBaseUrl: function () { return activeBaseUrl; },',
    '    getStatus: function () { return Object.assign({}, lastStatus); },',
    '    resolveBaseUrl: function (localU, httpsU) { return resolveEndpoints(localU, httpsU); },',
    '    setBaseUrl: function (nextUrl) {',
    '      var clean = normalizeUrl(nextUrl);',
    '      if (!clean) {',
    '        configuredLocalUrl = "";',
    '        configuredHttpsUrl = "";',
    '      } else if (isLocalUrl(clean)) {',
    '        configuredLocalUrl = clean;',
    '      } else {',
    '        configuredHttpsUrl = clean;',
    '      }',
    '      resolved = resolveEndpoints(configuredLocalUrl, configuredHttpsUrl);',
    '      activeBaseUrl = resolved.activeUrl;',
    '      try {',
    '        if (global.localStorage) {',
    '          if (resolved.httpsUrl) global.localStorage.setItem(URL_STORAGE_KEY, resolved.httpsUrl);',
    '          else if (!resolved.localUrl) global.localStorage.removeItem(URL_STORAGE_KEY);',
    '          if (resolved.localUrl) global.localStorage.setItem(LOCAL_URL_STORAGE_KEY, resolved.localUrl);',
    '          else global.localStorage.removeItem(LOCAL_URL_STORAGE_KEY);',
    '        }',
    '      } catch (_) {}',
    '      emitStatus({',
    '        runtimeEnv: resolved.runtimeEnv,',
    '        mode: resolved.mode,',
    '        activeUrl: activeBaseUrl,',
    '        localUrl: resolved.localUrl,',
    '        httpsUrl: resolved.httpsUrl,',
    '        skippedLocalhost: resolved.skippedLocalhost,',
    '        timedOut: false,',
    '        note: resolved.note,',
    '      });',
    '      return activeBaseUrl;',
    '    },',
    '    getMode: function () { return activeBaseUrl ? "live" : "mock-fallback"; },',
    '    request: async function (path, options) {',
    '      var opts = options || {};',
    '      if (!activeBaseUrl || opts.forceMock) {',
    '        return runMockRestRoute(path, opts);',
    '      }',
    '      if (isRemoteHttpsRuntime() && /^http:\\/\\//i.test(activeBaseUrl)) {',
    '        var safeNote = "Blocked insecure http:// endpoint on live HTTPS deployment; simulated fallback active.";',
    '        emitStatus({ mode: "mock-fallback", activeUrl: "", skippedLocalhost: true, note: safeNote });',
    '        var blockedFb = runMockRestRoute(path, opts);',
    '        blockedFb.note = safeNote;',
    '        return blockedFb;',
    '      }',
    '      var cleanPath = String(path || "/").startsWith("/") ? String(path) : ("/" + String(path || ""));',
    '      var targetUrl = activeBaseUrl + cleanPath;',
    '      var method = String(opts.method || "GET").toUpperCase();',
    '      var headers = Object.assign({}, opts.headers || {});',
    '      var timeoutMs = typeof opts.timeoutMs === "number" && opts.timeoutMs > 0 ? opts.timeoutMs : DEFAULT_REQUEST_TIMEOUT_MS;',
    '      var controller = typeof global.AbortController === "function" ? new global.AbortController() : null;',
    '      var timerId = controller ? global.setTimeout(function () { controller.abort(); }, timeoutMs) : null;',
    '      var init = { method: method, headers: headers };',
    '      if (controller) init.signal = controller.signal;',
    '      if (opts.body !== undefined && method !== "GET" && method !== "HEAD") {',
    '        if (typeof opts.body === "string") {',
    '          init.body = opts.body;',
    '        } else {',
    '          headers["Content-Type"] = headers["Content-Type"] || "application/json";',
    '          init.body = JSON.stringify(opts.body);',
    '        }',
    '      }',
    '      try {',
    '        var resp = await global.fetch(targetUrl, init);',
    '        if (timerId !== null) global.clearTimeout(timerId);',
    '        var ct = (resp.headers.get("content-type") || "").toLowerCase();',
    '        var data = ct.indexOf("application/json") !== -1 ? await resp.json() : await resp.text();',
    '        var liveNote = "Connected to live backend (" + activeBaseUrl + ")";',
    '        emitStatus({ mode: "live", timedOut: false, note: liveNote });',
    '        return {',
    '          ok: resp.ok,',
    '          status: resp.status,',
    '          mode: "live",',
    '          runtimeEnv: resolved.runtimeEnv,',
    '          note: liveNote,',
    '          data: data,',
    '        };',
    '      } catch (networkErr) {',
    '        if (timerId !== null) global.clearTimeout(timerId);',
    '        var isTimeout = Boolean(networkErr && networkErr.name === "AbortError");',
    '        var reason = isTimeout',
    '          ? ("timed out after " + Math.round(timeoutMs / 1000) + "s")',
    '          : (networkErr && networkErr.message ? networkErr.message : "unreachable");',
    '        var fallback = runMockRestRoute(path, opts);',
    '        var fbNote = "Backend " + activeBaseUrl + " " + reason + " — using built-in simulated fallback.";',
    '        fallback.timedOut = isTimeout;',
    '        fallback.note = fbNote;',
    '        emitStatus({ mode: "mock-fallback", timedOut: isTimeout, fallbackReason: reason, note: fbNote });',
    '        return fallback;',
    '      }',
    '    },',
    '    testConnection: function () { return api.request("/api/health", { method: "GET", timeoutMs: 3500 }); },',
    '    health: function () { return api.request("/api/health", { method: "GET" }); },',
    '    get: function (path) { return api.request(path, { method: "GET" }); },',
    '    post: function (path, body) { return api.request(path, { method: "POST", body: body }); },',
    '    put: function (path, body) { return api.request(path, { method: "PUT", body: body }); },',
    '    patch: function (path, body) { return api.request(path, { method: "PATCH", body: body }); },',
    '    del: function (path) { return api.request(path, { method: "DELETE" }); },',
    '    list: function (resource) { return api.get("/api/" + String(resource || "items").replace(/^\\/+/, "")); },',
    '    create: function (resource, data) { return api.post("/api/" + String(resource || "items").replace(/^\\/+/, ""), data); },',
    '    update: function (resource, id, data) { return api.patch("/api/" + String(resource || "items").replace(/^\\/+/, "") + "/" + encodeURIComponent(String(id)), data); },',
    '    remove: function (resource, id) { return api.del("/api/" + String(resource || "items").replace(/^\\/+/, "") + "/" + encodeURIComponent(String(id))); },',
    '  };',
    '',
    '  global.NEXORA_PYTHON_API = api;',
    '  global.nexoraPython = api;',
    '  global.NEXORA_API_CLIENT = api;',
    '})(typeof window !== "undefined" ? window : globalThis);',
    PYTHON_BRIDGE_END_MARKER,
  ].join('\n');
}

export function stripExistingPythonBridge(code: string): string {
  const startIdx = code.indexOf(PYTHON_BRIDGE_START_MARKER);
  const endIdx = code.indexOf(PYTHON_BRIDGE_END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return code;
  }
  const before = code.slice(0, startIdx).replace(/\s+$/, '');
  const after = code.slice(endIdx + PYTHON_BRIDGE_END_MARKER.length).replace(/^\s+/, '');
  if (!before) return after;
  if (!after) return before;
  return `${before}\n\n${after}`;
}

export function injectPythonBridgeIntoScriptJs(
  scriptJs: string,
  params: PythonBridgeBuildParams
): string {
  const cleaned = stripExistingPythonBridge(scriptJs);
  const bridge = buildPythonApiBridgeScript(params);
  return cleaned.trim() ? `${bridge}\n\n${cleaned}` : `${bridge}\n`;
}

export function injectPythonBridgeIntoHtml(
  html: string,
  params: PythonBridgeBuildParams
): string {
  if (!html || !html.trim()) return html;
  const tag = `  <script data-nexora-python-bridge="true">\n${buildPythonApiBridgeScript(params)}\n  </script>\n`;
  if (html.includes('data-nexora-python-bridge="true"')) {
    return html.replace(
      /<script\s+data-nexora-python-bridge="true">[\s\S]*?<\/script>\s*/i,
      () => tag
    );
  }
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (match) => `${match}\n${tag}`);
  }
  return `${tag}${html}`;
}

export function shouldUsePythonApiBridge(
  files: Record<string, string>,
  pythonApiUrl?: string,
  localApiUrl?: string
): boolean {
  if (normalizePythonApiBaseUrl(pythonApiUrl).length > 0) return true;
  if (normalizePythonApiBaseUrl(localApiUrl).length > 0) return true;
  if (Object.keys(files).some((k) => k.toLowerCase().endsWith('.py') || k.toLowerCase().endsWith('.pyw'))) {
    return true;
  }
  const combinedWeb = `${files['index.html'] || ''}\n${files['script.js'] || ''}`;
  return /NEXORA_PYTHON_API|nexoraPython|NEXORA_API_CLIENT|PYTHON_API_URL|NEXORA_ENV/i.test(combinedWeb);
}

export async function testPythonBackendHealth(
  target:
    | string
    | {
        localUrl?: string;
        httpsUrl?: string;
        runtimeIsHttpsRemote?: boolean;
      }
): Promise<{
  ok: boolean;
  reachable: boolean;
  fallbackActive: boolean;
  status: number;
  resolvedUrl: string;
  runtimeEnv: 'localhost' | 'https';
  detail: string;
}> {
  const resolution =
    typeof target === 'string'
      ? resolveEnvironmentAwareApiUrl({ httpsUrl: target })
      : resolveEnvironmentAwareApiUrl({
          localUrl: target?.localUrl,
          httpsUrl: target?.httpsUrl,
          runtimeIsHttpsRemote: target?.runtimeIsHttpsRemote,
        });

  if (!resolution.activeUrl) {
    return {
      ok: true,
      reachable: false,
      fallbackActive: true,
      status: 200,
      resolvedUrl: '',
      runtimeEnv: resolution.runtimeEnv,
      detail: resolution.reason,
    };
  }

  const normalized = resolution.activeUrl;
  const endpoints = ['/api/health', '/health', '/'];
  let lastError = 'Connection failed';
  let timedOut = false;

  for (const suffix of endpoints) {
    try {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 3800);
      const resp = await fetch(`${normalized}${suffix}`, {
        method: 'GET',
        signal: controller.signal,
      }).finally(() => globalThis.clearTimeout(timer));
      if (resp.ok) {
        return {
          ok: true,
          reachable: true,
          fallbackActive: false,
          status: resp.status,
          resolvedUrl: normalized,
          runtimeEnv: resolution.runtimeEnv,
          detail: `Connected cleanly to ${normalized}${suffix} (HTTP ${resp.status}).`,
        };
      }
      lastError = `HTTP ${resp.status} on ${suffix}`;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        timedOut = true;
        lastError = 'Timed out after 3.8s';
      } else {
        lastError = err instanceof Error ? err.message : 'Unreachable / CORS blocked';
      }
    }
  }

  return {
    ok: false,
    reachable: false,
    fallbackActive: true,
    status: timedOut ? 504 : 0,
    resolvedUrl: normalized,
    runtimeEnv: resolution.runtimeEnv,
    detail: `${normalized} ${timedOut ? 'timed out' : `unreachable (${lastError})`} — non-blocking fallback to built-in/mock API active.`,
  };
}
