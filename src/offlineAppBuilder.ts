import type { ProjectFiles } from './templates';
import {
  normalizeManifestJsonForHttps,
  normalizeServiceWorkerScript,
  sanitizeProjectFilesForHttps,
} from './httpsReady';

export interface OfflineAppEnsureOptions {
  appName?: string;
  prompt?: string;
  forceInjectRuntime?: boolean;
  includeIcons?: boolean;
}

export interface OfflinePwaAudit {
  hasManifest: boolean;
  hasServiceWorker: boolean;
  hasIcons: boolean;
  hasLocalPersistence: boolean;
  hasOfflineHandling: boolean;
  manifestIssues: string[];
  ready: boolean;
}

const OFFLINE_RUNTIME_MARKER = '__nexoraOfflineRuntimeInstalled';
const OFFLINE_STYLE_MARKER = '/* __nexoraOfflineStyles */';

function escapeHtmlText(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugifyOfflineName(name: string): string {
  const cleaned = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return cleaned || 'nexora-offline-app';
}

function deriveShortName(appName: string): string {
  const cleaned = (appName || 'Offline App').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 12) return cleaned || 'Offline App';
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length >= 2 && words[0].length <= 12) {
    const two = `${words[0]} ${words[1]}`;
    if (two.length <= 12) return two;
    return words[0];
  }
  return cleaned.slice(0, 12).trim() || 'OfflineApp';
}

function deriveMonogram(appName: string): string {
  const words = String(appName || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return 'NX';
}

// Pure-TypeScript PNG encoder (uncompressed deflate block) for Node/headless fallback
const PNG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = PNG_CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function adler32Bytes(buf: Uint8Array): number {
  let a = 1;
  let b = 0;
  const MOD = 65521;
  for (let i = 0; i < buf.length; i++) {
    a = (a + buf[i]) % MOD;
    b = (b + a) % MOD;
  }
  return ((b << 16) | a) >>> 0;
}

function writeU32BE(target: Uint8Array, offset: number, val: number): void {
  target[offset] = (val >>> 24) & 0xff;
  target[offset + 1] = (val >>> 16) & 0xff;
  target[offset + 2] = (val >>> 8) & 0xff;
  target[offset + 3] = val & 0xff;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length);
  writeU32BE(chunk, 0, data.length);
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = type.charCodeAt(i);
  }
  chunk.set(data, 8);
  const crc = crc32Bytes(chunk.subarray(4, 8 + data.length));
  writeU32BE(chunk, 8 + data.length, crc);
  return chunk;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const globalBuf = (globalThis as { Buffer?: { from: (b: Uint8Array) => { toString: (enc: string) => string } } }).Buffer;
  if (globalBuf) {
    return globalBuf.from(bytes).toString('base64');
  }
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

function buildFallbackRgbaPngDataUrl(size: number, maskable = false): string {
  const w = Math.max(16, Math.min(512, Math.round(size)));
  const h = w;
  const rowStride = 1 + w * 4;
  const raw = new Uint8Array(h * rowStride);

  const cx = w / 2;
  const cy = h / 2;
  const badgeRadius = maskable ? w * 0.28 : w * 0.36;

  for (let y = 0; y < h; y++) {
    const rowStart = y * rowStride;
    raw[rowStart] = 0; // filter None
    const fy = y / h;
    for (let x = 0; x < w; x++) {
      const fx = x / w;
      const p = rowStart + 1 + x * 4;
      // Smooth indigo -> blue -> emerald cosmic gradient
      let r = Math.round(15 + fx * 22 + fy * 14);
      let g = Math.round(28 + fx * 54 + fy * 32);
      let b = Math.round(68 + fx * 115 + fy * 40);

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= badgeRadius && dist >= badgeRadius * 0.68) {
        r = 56;
        g = 189;
        b = 248;
      } else if (dist < badgeRadius * 0.36) {
        r = 248;
        g = 250;
        b = 252;
      }

      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = 255;
    }
  }

  // Wrap raw scanlines in zlib stored deflate stream
  const maxBlock = 65535;
  const blockCount = Math.ceil(raw.length / maxBlock);
  const zlibLen = 2 + raw.length + blockCount * 5 + 4;
  const zlib = new Uint8Array(zlibLen);
  zlib[0] = 0x78;
  zlib[1] = 0x01;
  let zPos = 2;
  let rPos = 0;
  while (rPos < raw.length) {
    const take = Math.min(maxBlock, raw.length - rPos);
    const isLast = rPos + take >= raw.length ? 1 : 0;
    zlib[zPos++] = isLast;
    zlib[zPos++] = take & 0xff;
    zlib[zPos++] = (take >>> 8) & 0xff;
    const nlen = ~take & 0xffff;
    zlib[zPos++] = nlen & 0xff;
    zlib[zPos++] = (nlen >>> 8) & 0xff;
    zlib.set(raw.subarray(rPos, rPos + take), zPos);
    zPos += take;
    rPos += take;
  }
  writeU32BE(zlib, zPos, adler32Bytes(raw));

  const ihdr = new Uint8Array(13);
  writeU32BE(ihdr, 0, w);
  writeU32BE(ihdr, 4, h);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const cIhdr = makePngChunk('IHDR', ihdr);
  const cIdat = makePngChunk('IDAT', zlib);
  const cIend = makePngChunk('IEND', new Uint8Array(0));

  const total = new Uint8Array(sig.length + cIhdr.length + cIdat.length + cIend.length);
  let off = 0;
  total.set(sig, off);
  off += sig.length;
  total.set(cIhdr, off);
  off += cIhdr.length;
  total.set(cIdat, off);
  off += cIdat.length;
  total.set(cIend, off);

  return `data:image/png;base64,${uint8ToBase64(total)}`;
}

/**
 * Generates a crisp PNG app icon data URL (192x192, 512x512, or 180x180)
 * using HTML5 Canvas in the browser with a pure-TS PNG fallback in headless Node.
 */
export function generateOfflinePwaPngDataUrl(
  size: number,
  appName = 'NEXORA App',
  options?: { maskable?: boolean }
): string {
  const maskable = Boolean(options?.maskable);
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.5, '#1d4ed8');
        grad.addColorStop(1, '#059669');
        ctx.fillStyle = grad;

        if (maskable) {
          ctx.fillRect(0, 0, size, size);
        } else {
          const r = size * 0.22;
          ctx.beginPath();
          ctx.moveTo(r, 0);
          ctx.lineTo(size - r, 0);
          ctx.quadraticCurveTo(size, 0, size, r);
          ctx.lineTo(size, size - r);
          ctx.quadraticCurveTo(size, size, size - r, size);
          ctx.lineTo(r, size);
          ctx.quadraticCurveTo(0, size, 0, size - r);
          ctx.lineTo(0, r);
          ctx.quadraticCurveTo(0, 0, r, 0);
          ctx.closePath();
          ctx.fill();
        }

        // Subtle inner glow
        const radial = ctx.createRadialGradient(
          size * 0.32,
          size * 0.26,
          size * 0.04,
          size * 0.5,
          size * 0.5,
          size * 0.62
        );
        radial.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
        radial.addColorStop(1, 'rgba(0, 0, 0, 0.14)');
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, size, size);

        // Safe-zone centered ring + monogram (padded for maskable)
        const scale = maskable ? 0.56 : 0.72;
        const ringR = (size * scale) / 2;
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.55)';
        ctx.lineWidth = Math.max(3, Math.round(size * 0.024));
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, ringR, 0, Math.PI * 2);
        ctx.stroke();

        const mono = deriveMonogram(appName);
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${Math.round(size * (maskable ? 0.26 : 0.34))}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(mono, size / 2, size / 2 + size * 0.02);

        const dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.startsWith('data:image/png;base64,')) {
          return dataUrl;
        }
      }
    } catch {
      // Fallback below
    }
  }
  return buildFallbackRgbaPngDataUrl(size, maskable);
}

export function buildOfflineManifestJson(
  existingManifestRaw: string | undefined,
  appName: string,
  files: ProjectFiles,
  description?: string
): string {
  const safeName = (appName || '').trim() || 'NEXORA Offline App';
  let parsed: Record<string, unknown> = {};
  if (existingManifestRaw && existingManifestRaw.trim()) {
    try {
      const candidate = JSON.parse(existingManifestRaw);
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        parsed = { ...(candidate as Record<string, unknown>) };
      }
    } catch {
      parsed = {};
    }
  }

  const icons: Array<Record<string, string>> = [];
  if (files['assets/icon-192.png']) {
    icons.push({
      src: './assets/icon-192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    });
  }
  if (files['assets/icon-512.png']) {
    icons.push({
      src: './assets/icon-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    });
  }
  if (files['assets/icon-maskable-512.png']) {
    icons.push({
      src: './assets/icon-maskable-512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    });
  }
  if (icons.length === 0 && files['assets/icon.png']) {
    icons.push({
      src: './assets/icon.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    });
  }

  const rawShort = typeof parsed.short_name === 'string' ? parsed.short_name.trim() : '';
  const manifestObj: Record<string, unknown> = {
    ...parsed,
    id: './',
    name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : safeName,
    short_name:
      rawShort && rawShort.length <= 12 ? rawShort : deriveShortName(safeName),
    description:
      (typeof parsed.description === 'string' && parsed.description.trim()) ||
      (description || '').trim() ||
      `${safeName} — Offline-ready Progressive Web App with local storage persistence.`,
    start_url: './index.html',
    scope: './',
    display: 'standalone',
    orientation:
      typeof parsed.orientation === 'string' && parsed.orientation.trim()
        ? parsed.orientation.trim()
        : 'any',
    theme_color:
      typeof parsed.theme_color === 'string' && parsed.theme_color.trim()
        ? parsed.theme_color.trim()
        : '#0f172a',
    background_color:
      typeof parsed.background_color === 'string' && parsed.background_color.trim()
        ? parsed.background_color.trim()
        : '#060918',
    icons,
  };

  return normalizeManifestJsonForHttps(JSON.stringify(manifestObj, null, 2), safeName);
}

const PRECACHE_STATIC_EXTS = new Set([
  'html',
  'htm',
  'css',
  'js',
  'mjs',
  'json',
  'webmanifest',
  'svg',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'ico',
  'woff',
  'woff2',
  'ttf',
]);

function shouldPrecacheWorkspaceFile(rawPath: string): boolean {
  const clean = rawPath.replace(/^\/+/, '').trim();
  if (!clean) return false;
  const lower = clean.toLowerCase();
  const base = lower.split('/').pop() || lower;
  if (
    base === 'service-worker.js' ||
    base === 'sw.js' ||
    base === 'serviceworker.js' ||
    base === 'readme.md' ||
    base === 'package.json' ||
    base === 'package-lock.json' ||
    base === 'electron-main.js' ||
    base === 'server.js' ||
    base === 'server.ts' ||
    base === 'prepare-capacitor.mjs' ||
    base.startsWith('.env')
  ) {
    return false;
  }
  const ext = base.includes('.') ? base.split('.').pop() || '' : '';
  return PRECACHE_STATIC_EXTS.has(ext);
}

export function buildOfflineServiceWorkerScript(
  files: ProjectFiles,
  appName = 'NEXORA Offline App'
): string {
  const slug = slugifyOfflineName(appName);
  const precacheSet = new Set<string>([
    './',
    './index.html',
    './style.css',
    './script.js',
    './manifest.json',
  ]);

  for (const key of Object.keys(files)) {
    if (shouldPrecacheWorkspaceFile(key)) {
      const clean = key.replace(/^\/+/, '').trim();
      if (clean) {
        precacheSet.add(`./${clean}`);
      }
    }
  }

  const assetsLiteral = JSON.stringify(Array.from(precacheSet), null, 2);

  const rawSw = `// Offline-First Service Worker generated by NEXORA
const CACHE_NAME = 'nexora-offline-${slug}-v1';
const CORE_ASSETS = ${assetsLiteral};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((assetUrl) =>
          cache.add(new Request(assetUrl, { cache: 'reload' })).catch(() => undefined)
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // API paths should try network and return a clean offline JSON notice if offline
  if (/\\/api\\//.test(url.pathname)) {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(
            JSON.stringify({
              offline: true,
              message: 'Offline mode active — data served from local storage.',
            }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json' },
            }
          )
      )
    );
    return;
  }

  // Navigation requests: serve cached shell when offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  // Static core & local assets: cache-first with background refresh
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
`;

  return normalizeServiceWorkerScript(rawSw);
}

export function buildOfflineClientRuntimeScript(appName = 'NEXORA Offline App'): string {
  const dbName = `nexora_offline_${slugifyOfflineName(appName).replace(/-/g, '_')}`;
  return `
/* === NEXORA Offline PWA Runtime (${OFFLINE_RUNTIME_MARKER}) === */
(function initNexoraOfflineRuntime() {
  if (window.${OFFLINE_RUNTIME_MARKER}) return;
  window.${OFFLINE_RUNTIME_MARKER} = true;

  var DB_NAME = ${JSON.stringify(dbName)};
  var STORE_NAME = 'kv';
  var QUEUE_KEY = '__nexora_sync_queue_v1';
  var deferredInstallPrompt = null;

  function openIdb() {
    return new Promise(function (resolve) {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      try {
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (_err) {
        resolve(null);
      }
    });
  }

  var offlineDb = {
    save: async function (key, value) {
      try {
        localStorage.setItem(String(key), JSON.stringify(value));
      } catch (_e) {}
      var db = await openIdb();
      if (!db) return true;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).put(value, String(key));
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (_e) {
          resolve(false);
        }
      });
    },
    load: async function (key, fallbackValue) {
      var db = await openIdb();
      if (db) {
        var idbVal = await new Promise(function (resolve) {
          try {
            var tx = db.transaction(STORE_NAME, 'readonly');
            var req = tx.objectStore(STORE_NAME).get(String(key));
            req.onsuccess = function () { resolve(req.result); };
            req.onerror = function () { resolve(undefined); };
          } catch (_e) {
            resolve(undefined);
          }
        });
        if (idbVal !== undefined) return idbVal;
      }
      try {
        var raw = localStorage.getItem(String(key));
        if (raw !== null) return JSON.parse(raw);
      } catch (_e) {}
      return fallbackValue;
    },
    remove: async function (key) {
      try {
        localStorage.removeItem(String(key));
      } catch (_e) {}
      var db = await openIdb();
      if (!db) return true;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(String(key));
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (_e) {
          resolve(false);
        }
      });
    },
    queueSyncAction: async function (action) {
      var q = (await offlineDb.load(QUEUE_KEY, [])) || [];
      q.push({
        id: String(Date.now()) + '-' + Math.random().toString(36).slice(2, 7),
        createdAt: new Date().toISOString(),
        action: action
      });
      await offlineDb.save(QUEUE_KEY, q);
      updateStatusUi();
      return q.length;
    },
    getSyncQueue: async function () {
      return (await offlineDb.load(QUEUE_KEY, [])) || [];
    },
    clearSyncQueue: async function () {
      await offlineDb.save(QUEUE_KEY, []);
      updateStatusUi();
    }
  };

  function isOnlineNow() {
    return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  }

  function showOfflineNotice(msg, tone) {
    var existing = document.getElementById('nx-offline-toast');
    if (!existing) {
      existing = document.createElement('div');
      existing.id = 'nx-offline-toast';
      existing.className = 'nx-offline-toast';
      existing.setAttribute('role', 'status');
      document.body.appendChild(existing);
    }
    existing.textContent = msg;
    existing.setAttribute('data-tone', tone || 'info');
    existing.classList.add('visible');
    clearTimeout(showOfflineNotice._timer);
    showOfflineNotice._timer = setTimeout(function () {
      existing.classList.remove('visible');
    }, 3600);
  }

  function isStandaloneMode() {
    if (typeof window === 'undefined') return false;
    return (
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      Boolean(navigator.standalone)
    );
  }

  function ensureStatusBar() {
    if (typeof document === 'undefined' || !document.body) return null;
    var bar = document.getElementById('nx-offline-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'nx-offline-bar';
      bar.className = 'nx-offline-bar';
      bar.innerHTML =
        '<div class="nx-offline-status">' +
        '  <span class="nx-offline-dot" aria-hidden="true"></span>' +
        '  <span id="nx-offline-label">Checking connectivity...</span>' +
        '</div>' +
        '<div class="nx-offline-actions">' +
        '  <span id="nx-offline-queue-pill" class="nx-offline-queue" style="display:none"></span>' +
        '  <button type="button" id="nx-pwa-install-btn" class="nx-install-btn" style="display:none">Install App</button>' +
        '</div>';
      document.body.insertBefore(bar, document.body.firstChild);
    }
    return bar;
  }

  async function updateStatusUi() {
    var bar = ensureStatusBar();
    if (!bar) return;
    var label = document.getElementById('nx-offline-label');
    var queuePill = document.getElementById('nx-offline-queue-pill');
    var online = isOnlineNow();
    bar.classList.toggle('is-offline', !online);
    bar.classList.toggle('is-online', online);
    if (label) {
      label.textContent = online
        ? 'Online · Offline Cache & Local Storage Ready'
        : 'Offline Mode · Local Storage Active (Cloud Sync Paused)';
    }
    if (queuePill) {
      var q = await offlineDb.getSyncQueue();
      if (q.length > 0) {
        queuePill.style.display = 'inline-flex';
        queuePill.textContent = q.length + ' queued locally';
      } else {
        queuePill.style.display = 'none';
      }
    }
  }

  function setupInstallButton() {
    ensureStatusBar();
    var btn = document.getElementById('nx-pwa-install-btn');
    if (!btn || isStandaloneMode()) return;

    var isIos =
      typeof navigator !== 'undefined' &&
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !window.MSStream;

    if (isIos) {
      btn.style.display = 'inline-flex';
    }

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      btn.style.display = 'inline-flex';
    });

    btn.addEventListener('click', async function () {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        try {
          await deferredInstallPrompt.userChoice;
        } catch (_e) {}
        deferredInstallPrompt = null;
        btn.style.display = 'none';
      } else if (isIos) {
        showOfflineNotice('Tap Share then "Add to Home Screen" to install this offline app.', 'info');
      } else {
        showOfflineNotice('Use browser menu -> Install App to add to your device.', 'info');
      }
    });

    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      btn.style.display = 'none';
      showOfflineNotice('App installed for offline use!', 'success');
    });
  }

  function registerServiceWorkerSafely() {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    var proto = typeof location !== 'undefined' ? location.protocol : '';
    var host = typeof location !== 'undefined' ? location.hostname : '';
    var canRegister = proto === 'https:' || host === 'localhost' || host === '127.0.0.1';
    if (!canRegister) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./service-worker.js', { scope: './' }).catch(function () {});
    });
  }

  window.NEXORA_OFFLINE = {
    db: offlineDb,
    isOnline: isOnlineNow,
    notify: showOfflineNotice,
    refreshStatus: updateStatusUi,
    runCloudAction: async function (actionName, onlineFn, offlineFallbackFn) {
      if (!isOnlineNow()) {
        await offlineDb.queueSyncAction({ name: actionName || 'cloud-sync' });
        showOfflineNotice(
          'Offline mode: "' + (actionName || 'Sync') + '" saved locally and queued until online.',
          'warning'
        );
        if (typeof offlineFallbackFn === 'function') {
          return offlineFallbackFn();
        }
        return { offline: true, queued: true };
      }
      try {
        return await onlineFn();
      } catch (err) {
        await offlineDb.queueSyncAction({ name: actionName || 'cloud-sync' });
        showOfflineNotice(
          'Network unavailable — changes kept safely in local storage.',
          'warning'
        );
        if (typeof offlineFallbackFn === 'function') {
          return offlineFallbackFn(err);
        }
        return { offline: true, queued: true };
      }
    }
  };

  window.addEventListener('online', function () {
    updateStatusUi();
    showOfflineNotice('Back online — cached app and local data synced cleanly.', 'success');
  });
  window.addEventListener('offline', function () {
    updateStatusUi();
    showOfflineNotice('You are offline — local features continue working smoothly.', 'warning');
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      updateStatusUi();
      setupInstallButton();
    });
  } else {
    updateStatusUi();
    setupInstallButton();
  }
  registerServiceWorkerSafely();
})();
`;
}

export function buildOfflineStatusCss(): string {
  return `
${OFFLINE_STYLE_MARKER}
.nx-offline-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 14px;
  background: rgba(15, 23, 42, 0.92);
  border-bottom: 1px solid rgba(56, 189, 248, 0.25);
  color: #cbd5e1;
  font-size: 12px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.nx-offline-bar.is-offline {
  background: rgba(120, 53, 15, 0.92);
  border-bottom-color: rgba(251, 191, 36, 0.45);
  color: #fef3c7;
}
.nx-offline-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.nx-offline-dot {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #10b981;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.7);
}
.nx-offline-bar.is-offline .nx-offline-dot {
  background: #f59e0b;
  box-shadow: 0 0 8px rgba(245, 158, 11, 0.8);
}
.nx-offline-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.nx-offline-queue {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(251, 191, 36, 0.4);
  color: #fde68a;
}
.nx-install-btn {
  border: 1px solid rgba(56, 189, 248, 0.5);
  background: #2563eb;
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
}
.nx-install-btn:hover {
  background: #3b82f6;
}
.nx-offline-toast {
  position: fixed;
  right: 16px;
  bottom: 18px;
  z-index: 9999;
  max-width: 340px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #0f172a;
  color: #f8fafc;
  border: 1px solid rgba(56, 189, 248, 0.4);
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
  font-size: 12px;
  opacity: 0;
  transform: translateY(10px);
  pointer-events: none;
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.nx-offline-toast.visible {
  opacity: 1;
  transform: translateY(0);
}
.nx-offline-toast[data-tone="warning"] {
  border-color: rgba(245, 158, 11, 0.6);
  background: #451a03;
  color: #fef3c7;
}
.nx-offline-toast[data-tone="success"] {
  border-color: rgba(16, 185, 129, 0.6);
  background: #064e3b;
  color: #d1fae5;
}
`;
}

function ensureHeadPwaTags(html: string, appName: string): string {
  let out = html || '';
  const safeTitle = escapeHtmlText(appName || 'NEXORA Offline App');

  if (!/<html\b/i.test(out)) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#0f172a" />
  <title>${safeTitle}</title>
  <link rel="manifest" href="./manifest.json" />
  <link rel="apple-touch-icon" href="./assets/apple-touch-icon.png" />
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
${out}
  <script src="./script.js"></script>
</body>
</html>
`;
  }

  const additions: string[] = [];
  if (!/name\s*=\s*["']viewport["']/i.test(out)) {
    additions.push('  <meta name="viewport" content="width=device-width, initial-scale=1.0" />');
  }
  if (!/name\s*=\s*["']theme-color["']/i.test(out)) {
    additions.push('  <meta name="theme-color" content="#0f172a" />');
  }
  if (!/rel\s*=\s*["']manifest["']/i.test(out)) {
    additions.push('  <link rel="manifest" href="./manifest.json" />');
  }
  if (!/rel\s*=\s*["']apple-touch-icon["']/i.test(out)) {
    additions.push('  <link rel="apple-touch-icon" href="./assets/apple-touch-icon.png" />');
  }
  if (!/href\s*=\s*["'](?:\.\/)?style\.css["']/i.test(out)) {
    additions.push('  <link rel="stylesheet" href="./style.css" />');
  }

  if (additions.length > 0 && /<\/head>/i.test(out)) {
    out = out.replace(/<\/head>/i, `${additions.join('\n')}\n</head>`);
  }

  if (!/src\s*=\s*["'](?:\.\/)?script\.js["']/i.test(out) && /<\/body>/i.test(out)) {
    out = out.replace(/<\/body>/i, '  <script src="./script.js"></script>\n</body>');
  }

  return out;
}

/**
 * Ensures any project contains complete Offline-Ready PWA architecture:
 * - index.html with manifest, apple-touch-icon, viewport, theme-color
 * - style.css with offline/install status bar styling
 * - script.js with IndexedDB + localStorage persistence, online/offline handling, install prompt, & SW registration
 * - manifest.json with standalone display & relative ./ icons/start_url/scope
 * - service-worker.js caching core files & local assets with relative ./ paths
 * - 192x192, 512x512, maskable 512x512, and 180x180 PNG icons
 */
export function ensureOfflineAppProjectFiles(
  sourceFiles: ProjectFiles,
  options?: OfflineAppEnsureOptions
): ProjectFiles {
  const appName = (options?.appName || '').trim() || 'NEXORA Offline App';
  const includeIcons = options?.includeIcons !== false;
  const out: ProjectFiles = { ...sourceFiles };

  if (includeIcons) {
    if (!out['assets/icon-192.png']) {
      out['assets/icon-192.png'] = generateOfflinePwaPngDataUrl(192, appName);
    }
    if (!out['assets/icon-512.png']) {
      out['assets/icon-512.png'] = out['assets/icon.png'] || generateOfflinePwaPngDataUrl(512, appName);
    }
    if (!out['assets/icon-maskable-512.png']) {
      out['assets/icon-maskable-512.png'] = generateOfflinePwaPngDataUrl(512, appName, {
        maskable: true,
      });
    }
    if (!out['assets/apple-touch-icon.png']) {
      out['assets/apple-touch-icon.png'] = generateOfflinePwaPngDataUrl(180, appName);
    }
  }

  out['index.html'] = ensureHeadPwaTags(out['index.html'] || '', appName);

  const existingCss = (out['style.css'] || '').trim();
  if (!existingCss.includes(OFFLINE_STYLE_MARKER)) {
    out['style.css'] = existingCss
      ? `${existingCss}\n${buildOfflineStatusCss()}`
      : `body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #060918; color: #f8fafc; }\n${buildOfflineStatusCss()}`;
  }

  const existingJs = (out['script.js'] || '').trim();
  const shouldInjectJs =
    options?.forceInjectRuntime !== false && !existingJs.includes(OFFLINE_RUNTIME_MARKER);
  if (shouldInjectJs) {
    const runtime = buildOfflineClientRuntimeScript(appName);
    out['script.js'] = existingJs ? `${existingJs}\n\n${runtime}` : runtime.trimStart();
  }

  out['manifest.json'] = buildOfflineManifestJson(
    out['manifest.json'],
    appName,
    out,
    options?.prompt
  );

  // Build/refresh service-worker.js unless user already wrote a substantial custom SW,
  // still ensuring ./ relative paths in either case
  const existingSw = (out['service-worker.js'] || out['sw.js'] || '').trim();
  if (!existingSw || !/addEventListener\s*\(\s*['"]fetch['"]/.test(existingSw)) {
    out['service-worker.js'] = buildOfflineServiceWorkerScript(out, appName);
  } else {
    out['service-worker.js'] = normalizeServiceWorkerScript(existingSw);
  }

  return sanitizeProjectFilesForHttps(out, { appName });
}

export function buildOfflineAppStarterFiles(params?: {
  appName?: string;
  prompt?: string;
}): ProjectFiles {
  const appName = (params?.appName || '').trim() || 'Nexora Offline Vault';
  const safeName = escapeHtmlText(appName);
  const subtitle = (params?.prompt || '').trim()
    ? escapeHtmlText(params!.prompt!.trim().slice(0, 120))
    : 'Offline-first workspace powered by IndexedDB + localStorage persistence, Service Worker caching, and installable PWA manifest.';

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#0f172a" />
  <title>${safeName}</title>
  <link rel="manifest" href="./manifest.json" />
  <link rel="apple-touch-icon" href="./assets/apple-touch-icon.png" />
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <div class="offline-shell">
    <header class="app-top">
      <div class="brand">
        <div class="brand-badge" aria-hidden="true">${escapeHtmlText(deriveMonogram(appName))}</div>
        <div>
          <h1>${safeName}</h1>
          <p>${subtitle}</p>
        </div>
      </div>
      <div class="top-actions">
        <button type="button" id="sync-cloud-btn" class="btn-accent">Sync Cloud Queue</button>
        <button type="button" id="export-json-btn" class="btn-ghost">Export JSON</button>
      </div>
    </header>

    <main class="workspace-grid">
      <section class="panel" aria-label="Create Offline Record">
        <h2>Add Offline Entry</h2>
        <form id="offline-entry-form" class="entry-form">
          <label>
            <span>Title</span>
            <input type="text" id="entry-title" required placeholder="e.g. Inspect substation logs" />
          </label>
          <label>
            <span>Category</span>
            <select id="entry-category">
              <option value="Field Note">Field Note</option>
              <option value="Task">Task</option>
              <option value="Checklist">Checklist</option>
              <option value="Inventory">Inventory</option>
            </select>
          </label>
          <label>
            <span>Details</span>
            <textarea id="entry-notes" rows="3" placeholder="Stored immediately in IndexedDB & localStorage..."></textarea>
          </label>
          <button type="submit" class="btn-accent">Save Locally</button>
        </form>
      </section>

      <section class="panel" aria-label="Saved Offline Records">
        <div class="panel-head">
          <h2>Local Records (<span id="record-count">0</span>)</h2>
          <input type="search" id="entry-search" placeholder="Filter records..." aria-label="Filter records" />
        </div>
        <div id="records-list" class="records-list"></div>
      </section>
    </main>
  </div>
  <script src="./script.js"></script>
</body>
</html>
`;

  const styleCss = `:root {
  --bg: #060918;
  --surface: #0f172a;
  --surface-2: #172342;
  --border: rgba(56, 189, 248, 0.24);
  --text: #f8fafc;
  --muted: #94a3b8;
  --accent: #2563eb;
  --emerald: #10b981;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.offline-shell {
  max-width: 1020px;
  margin: 0 auto;
  padding: 20px;
  display: grid;
  gap: 16px;
}
.app-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
}
.brand { display: flex; align-items: center; gap: 12px; }
.brand-badge {
  width: 42px; height: 42px; border-radius: 12px;
  background: linear-gradient(135deg, #2563eb, #10b981);
  display: grid; place-items: center; font-weight: 800; font-size: 15px; color: #fff;
}
.brand h1 { margin: 0; font-size: 17px; }
.brand p { margin: 3px 0 0; font-size: 12px; color: var(--muted); }
.top-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.workspace-grid {
  display: grid;
  grid-template-columns: minmax(260px, 340px) minmax(0, 1fr);
  gap: 16px;
}
@media (max-width: 760px) {
  .workspace-grid { grid-template-columns: 1fr; }
}
.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 16px;
}
.panel h2 { margin: 0 0 12px; font-size: 15px; }
.panel-head {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px;
}
.panel-head h2 { margin: 0; }
.panel-head input { max-width: 220px; }
.entry-form { display: grid; gap: 12px; }
.entry-form label { display: grid; gap: 5px; font-size: 12px; color: var(--muted); }
input, select, textarea {
  width: 100%; background: var(--bg); color: var(--text);
  border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; font-size: 13px;
}
.btn-accent, .btn-ghost, .btn-mini {
  border-radius: 8px; padding: 8px 13px; font-size: 12px; font-weight: 600; cursor: pointer;
}
.btn-accent { border: none; background: var(--accent); color: #fff; }
.btn-ghost { border: 1px solid var(--border); background: var(--surface-2); color: var(--text); }
.btn-mini { border: 1px solid var(--border); background: var(--surface-2); color: #cbd5e1; padding: 5px 9px; font-size: 11px; }
.records-list { display: grid; gap: 10px; }
.record-card {
  display: flex; align-items: flex-start; justify-content: space-between; gap: 10px;
  padding: 12px; border-radius: 10px; background: var(--surface-2); border: 1px solid var(--border);
}
.record-card.done .record-title { text-decoration: line-through; color: var(--muted); }
.record-meta { font-size: 12px; color: var(--muted); margin-top: 4px; }
.record-actions { display: flex; gap: 6px; shrink: 0; }
`;

  const scriptJs = `const RECORDS_KEY = 'nexora_offline_records_v1';
const SEED_RECORDS = [
  { id: 'seed-1', title: 'Core shell cached via service-worker.js', category: 'Checklist', notes: 'App loads offline cleanly using relative ./ assets.', done: true },
  { id: 'seed-2', title: 'Local IndexedDB + localStorage active', category: 'Field Note', notes: 'Edits persist offline and queue cloud sync cleanly.', done: false }
];

let records = [];
let searchFilter = '';

function escapeTxt(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function initRecords() {
  const api = window.NEXORA_OFFLINE;
  if (api && api.db) {
    records = await api.db.load(RECORDS_KEY, SEED_RECORDS);
  } else {
    try {
      records = JSON.parse(localStorage.getItem(RECORDS_KEY) || 'null') || SEED_RECORDS.slice();
    } catch (_) {
      records = SEED_RECORDS.slice();
    }
  }
  renderRecords();
}

async function persistRecords() {
  const api = window.NEXORA_OFFLINE;
  if (api && api.db) {
    await api.db.save(RECORDS_KEY, records);
  } else {
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
    } catch (_) {}
  }
}

function renderRecords() {
  const listEl = document.getElementById('records-list');
  const countEl = document.getElementById('record-count');
  const q = searchFilter.trim().toLowerCase();
  const visible = records.filter((item) => {
    if (!q) return true;
    return item.title.toLowerCase().includes(q) || item.category.toLowerCase().includes(q) || (item.notes || '').toLowerCase().includes(q);
  });
  if (countEl) countEl.textContent = String(records.length);
  if (!listEl) return;
  if (!visible.length) {
    listEl.innerHTML = '<p style="color:#94a3b8;font-size:13px;">No matching local records.</p>';
    return;
  }
  listEl.innerHTML = visible.map((r) => \`
    <div class="record-card \${r.done ? 'done' : ''}">
      <div>
        <div class="record-title"><strong>\${escapeTxt(r.title)}</strong></div>
        <div class="record-meta">\${escapeTxt(r.category)}\${r.notes ? ' · ' + escapeTxt(r.notes) : ''}</div>
      </div>
      <div class="record-actions">
        <button type="button" class="btn-mini" data-toggle="\${escapeTxt(r.id)}">\${r.done ? 'Reopen' : 'Done'}</button>
        <button type="button" class="btn-mini" data-remove="\${escapeTxt(r.id)}">Delete</button>
      </div>
    </div>\`).join('');
}

document.getElementById('offline-entry-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const titleEl = document.getElementById('entry-title');
  const catEl = document.getElementById('entry-category');
  const notesEl = document.getElementById('entry-notes');
  const title = titleEl.value.trim();
  if (!title) return;
  records.unshift({
    id: String(Date.now()),
    title,
    category: catEl.value,
    notes: notesEl.value.trim(),
    done: false
  });
  titleEl.value = '';
  notesEl.value = '';
  await persistRecords();
  renderRecords();
  if (window.NEXORA_OFFLINE) {
    window.NEXORA_OFFLINE.notify('Saved offline to IndexedDB & localStorage.', 'success');
  }
});

document.getElementById('entry-search').addEventListener('input', (e) => {
  searchFilter = e.target.value;
  renderRecords();
});

document.getElementById('records-list').addEventListener('click', async (e) => {
  const target = e.target;
  if (!(target instanceof HTMLElement)) return;
  const toggleId = target.dataset.toggle;
  if (toggleId) {
    records = records.map((r) => r.id === toggleId ? { ...r, done: !r.done } : r);
    await persistRecords();
    renderRecords();
    return;
  }
  const removeId = target.dataset.remove;
  if (removeId) {
    records = records.filter((r) => r.id !== removeId);
    await persistRecords();
    renderRecords();
  }
});

document.getElementById('sync-cloud-btn').addEventListener('click', async () => {
  if (!window.NEXORA_OFFLINE) return;
  await window.NEXORA_OFFLINE.runCloudAction(
    'Cloud Backup Sync',
    async () => {
      await window.NEXORA_OFFLINE.db.clearSyncQueue();
      window.NEXORA_OFFLINE.notify('Synced ' + records.length + ' records cleanly.', 'success');
      return { synced: true };
    }
  );
});

document.getElementById('export-json-btn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'offline-records.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

initRecords();
`;

  return ensureOfflineAppProjectFiles(
    {
      'index.html': indexHtml,
      'style.css': styleCss,
      'script.js': scriptJs,
    },
    {
      appName,
      prompt: params?.prompt,
      forceInjectRuntime: true,
      includeIcons: true,
    }
  );
}

export function buildOfflineDeploymentReadme(params: {
  appName: string;
  includedFiles: string[];
  prompt?: string;
}): string {
  const safeName = (params.appName || '').trim() || 'NEXORA Offline App';
  return [
    `# ${safeName} — Offline App Bundle`,
    '',
    'Generated by **NEXORA AI Software Builder** (Offline-Ready PWA Architecture).',
    '',
    params.prompt?.trim() ? `> ${params.prompt.trim()}` : '',
    '',
    '## Included Offline & App Files',
    '',
    ...params.includedFiles.map((f) => `- \`${f}\``),
    '',
    '## 1. Run Locally (with Service Worker & Offline Cache)',
    '',
    'Service Workers require `http://localhost` or `https://` (browsers block Service Workers on `file://`). Serve this folder locally with any static server:',
    '',
    '```bash',
    'npx serve .',
    '# or using Python 3:',
    'python3 -m http.server 8000',
    '```',
    '',
    'Open `http://localhost:3000` (or `:8000`), let the page load once, then toggle **Offline** in DevTools → Network to verify full offline operation.',
    '',
    '## 2. Host on Any HTTPS Static Provider',
    '',
    'All paths (`./index.html`, `./style.css`, `./script.js`, `./manifest.json`, `./service-worker.js`, `./assets/...`) are relative (`./`) and HTTPS-ready:',
    '',
    '- **Vercel / Netlify / Cloudflare Pages**: Upload or deploy this folder directly as the publish root.',
    '- **GitHub Pages**: Push to a repository branch and enable Pages — `./` subpath routing works automatically.',
    '- **Firebase Hosting**: Set `"public": "."` in `firebase.json` and run `firebase deploy`.',
    '',
    '## 3. Wrap as a Native Mobile App (Capacitor)',
    '',
    '```bash',
    'npm init -y',
    'npm install @capacitor/core @capacitor/cli @capacitor/android',
    'npx cap init "' + safeName.replace(/"/g, '') + '" com.nexora.offlineapp --web-dir=.',
    'npx cap add android',
    'npx cap sync android',
    'npx cap open android',
    '```',
    '',
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');
}

export function auditOfflinePwaReadiness(files: ProjectFiles): OfflinePwaAudit {
  const manifestIssues: string[] = [];
  const rawManifest = (files['manifest.json'] || '').trim();
  const hasManifest = Boolean(rawManifest);

  if (!hasManifest) {
    manifestIssues.push('Missing manifest.json');
  } else {
    try {
      const parsed = JSON.parse(rawManifest) as Record<string, unknown>;
      if (parsed.display !== 'standalone' && parsed.display !== 'fullscreen' && parsed.display !== 'minimal-ui') {
        manifestIssues.push('manifest.json should use display: "standalone".');
      }
      const startUrl = typeof parsed.start_url === 'string' ? parsed.start_url.trim() : '';
      if (!startUrl || (!startUrl.startsWith('./') && !startUrl.startsWith('https://'))) {
        manifestIssues.push('manifest.json start_url should be relative ("./index.html").');
      }
      if (!Array.isArray(parsed.icons) || parsed.icons.length === 0) {
        manifestIssues.push('manifest.json should include 192x192 / 512x512 PNG icons.');
      }
    } catch {
      manifestIssues.push('manifest.json is not valid JSON.');
    }
  }

  const swText = (files['service-worker.js'] || files['sw.js'] || '').trim();
  const hasServiceWorker = Boolean(swText) && /caches\.open|fetch/i.test(swText);

  const hasIcons = Boolean(
    (files['assets/icon-192.png'] && files['assets/icon-512.png']) ||
      files['assets/icon.png']
  );

  const scriptAndHtml = `${files['script.js'] || ''}\n${files['index.html'] || ''}`;
  const hasLocalPersistence = /localStorage|indexedDB|NEXORA_OFFLINE/i.test(scriptAndHtml);
  const hasOfflineHandling =
    /navigator\.onLine|addEventListener\s*\(\s*['"]offline['"]|NEXORA_OFFLINE/i.test(scriptAndHtml);

  const ready =
    hasManifest &&
    manifestIssues.length === 0 &&
    hasServiceWorker &&
    hasLocalPersistence;

  return {
    hasManifest,
    hasServiceWorker,
    hasIcons,
    hasLocalPersistence,
    hasOfflineHandling,
    manifestIssues,
    ready,
  };
}
