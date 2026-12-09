import type { ProjectFiles } from './templates';

export type SpatialDimensionMode = '3D' | '4D' | '5D' | '6D' | '7D' | '8D';
export type SpatialResolutionId = '4k' | '1080p' | '720p';

export interface SpatialSceneGeneratorOptions {
  appName?: string;
  themeTitle?: string;
  initialMode?: SpatialDimensionMode;
  initialResolution?: SpatialResolutionId;
  enableAudioByDefault?: boolean;
  promptHint?: string;
}

export const SPATIAL_DIMENSION_MODES: SpatialDimensionMode[] = [
  '3D',
  '4D',
  '5D',
  '6D',
  '7D',
  '8D',
];

export const SPATIAL_RESOLUTION_PRESETS: Array<{
  id: SpatialResolutionId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
}> = [
  {
    id: '4k',
    label: 'Ultra HD (3840×2160 / 4K)',
    shortLabel: '4K (3840×2160)',
    width: 3840,
    height: 2160,
  },
  {
    id: '1080p',
    label: 'Full HD (1920×1080)',
    shortLabel: '1080p (1920×1080)',
    width: 1920,
    height: 1080,
  },
  {
    id: '720p',
    label: 'HD (1280×720)',
    shortLabel: '720p (1280×720)',
    width: 1280,
    height: 720,
  },
];

function escapeHtmlAttr(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function deriveThemeTitle(options?: SpatialSceneGeneratorOptions): string {
  const explicit = (options?.themeTitle || options?.appName || '').trim();
  if (explicit) return explicit.slice(0, 64);

  const hint = (options?.promptHint || '').trim();
  if (hint) {
    const cleaned = hint
      .replace(/^(build|create|design|generate|make)\s+(a|an|the)?\s*/i, '')
      .replace(/\b(3d|4d|5d|6d|7d|8d|three\.?js|webgl|4k|ultra\s*hd|video|recorder|app|scene)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 3) {
      const words = cleaned.split(' ').slice(0, 4).join(' ');
      return `${words.charAt(0).toUpperCase()}${words.slice(1)} Studio`.slice(0, 56);
    }
  }
  return 'Aether 8D Spatial Studio';
}

export function generateSpatialSceneProjectFiles(
  options?: SpatialSceneGeneratorOptions
): ProjectFiles {
  const title = deriveThemeTitle(options);
  const safeTitle = escapeHtmlAttr(title);
  const initialMode: SpatialDimensionMode = SPATIAL_DIMENSION_MODES.includes(
    options?.initialMode as SpatialDimensionMode
  )
    ? (options?.initialMode as SpatialDimensionMode)
    : '8D';
  const initialResolution: SpatialResolutionId =
    options?.initialResolution === '1080p' || options?.initialResolution === '720p'
      ? options.initialResolution
      : '4k';
  const autoAudio = Boolean(options?.enableAudioByDefault);

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="manifest" href="./manifest.json" />
  <link rel="stylesheet" href="./style.css" />
  <script type="importmap">
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
    }
  }
  </script>
</head>
<body>
  <div id="studio-root" class="studio-shell">
    <canvas id="scene-canvas" aria-label="Interactive 3D to 8D spatial canvas"></canvas>

    <header class="hud-top" aria-label="Scene readout">
      <div class="hud-title-block">
        <h1 class="hud-title">${safeTitle}</h1>
        <p id="hud-meta" class="hud-meta">Mode ${initialMode} · Ready · Pure WebGL &amp; Web Audio</p>
      </div>
      <div id="record-status-box" class="record-status-box" hidden>
        <span class="record-badge">REC</span>
        <span id="record-timer" class="record-timer">00:00</span>
        <span id="record-res-active" class="record-res-active">3840×2160</span>
      </div>
    </header>

    <div id="fallback-notice" class="fallback-notice" role="status" aria-live="polite" hidden></div>

    <div id="dock-wrap" class="dock-wrap">
      <button
        id="toggle-dock-btn"
        type="button"
        class="dock-toggle-btn"
        aria-expanded="true"
        aria-controls="control-dock"
      >
        Hide Controls (H)
      </button>

      <section id="control-dock" class="control-dock" aria-label="Spatial dimension and 4K recording controls">
        <div class="dock-row">
          <div class="control-group">
            <span class="control-label">Dimension Mode</span>
            <div id="mode-buttons" class="segmented-group" role="group" aria-label="Dimension modes 3D to 8D">
              <button type="button" class="seg-btn" data-mode="3D">3D</button>
              <button type="button" class="seg-btn" data-mode="4D">4D</button>
              <button type="button" class="seg-btn" data-mode="5D">5D</button>
              <button type="button" class="seg-btn" data-mode="6D">6D</button>
              <button type="button" class="seg-btn" data-mode="7D">7D</button>
              <button type="button" class="seg-btn" data-mode="8D">8D</button>
            </div>
          </div>

          <div class="control-group">
            <label for="resolution-select" class="control-label">Capture Resolution</label>
            <select id="resolution-select" class="studio-select">
              <option value="4k">Ultra HD 4K (3840×2160)</option>
              <option value="1080p">Full HD (1920×1080)</option>
              <option value="720p">HD (1280×720)</option>
            </select>
          </div>

          <div class="control-group audio-group">
            <span class="control-label">8D Spatial Audio</span>
            <div class="audio-controls">
              <button id="audio-toggle-btn" type="button" class="action-btn audio-btn">
                Enable Audio
              </button>
              <input
                id="audio-volume"
                type="range"
                min="0"
                max="100"
                value="55"
                aria-label="Spatial audio volume"
                class="volume-slider"
              />
              <span id="pan-readout" class="pan-readout">C</span>
            </div>
          </div>

          <div class="control-group record-group">
            <span class="control-label">Direct Browser Capture</span>
            <div class="record-actions">
              <button id="record-start-btn" type="button" class="action-btn record-start-btn">
                Record Video
              </button>
              <button id="record-stop-btn" type="button" class="action-btn record-stop-btn">
                Stop &amp; Download
              </button>
            </div>
          </div>
        </div>

        <div id="mode-summary" class="dock-footer">
          Drag to orbit · Scroll to zoom · Switch 3D–8D modes cleanly · Downloads WebM/MP4 directly
        </div>
      </section>
    </div>
  </div>
  <script type="module" src="./script.js"></script>
</body>
</html>`;

  const styleCss = `:root {
  --bg: #050814;
  --panel: rgba(11, 17, 36, 0.92);
  --panel-solid: #0b1124;
  --border: rgba(99, 102, 241, 0.28);
  --text: #f1f5f9;
  --muted: #94a3b8;
  --accent: #3b82f6;
  --accent-strong: #6366f1;
  --emerald: #10b981;
  --danger: #ef4444;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html,
body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--bg);
  color: var(--text);
  font-family: 'Plus Jakarta Sans', 'Segoe UI', system-ui, -apple-system, sans-serif;
  -webkit-font-smoothing: antialiased;
}

.studio-shell {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: radial-gradient(circle at 50% 42%, #111c42 0%, #060918 65%, #03050d 100%);
}

#scene-canvas {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  touch-action: none;
  cursor: grab;
}

#scene-canvas:active {
  cursor: grabbing;
}

.hud-top {
  position: absolute;
  top: 16px;
  left: 20px;
  right: 20px;
  z-index: 15;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  pointer-events: none;
}

.hud-title-block {
  pointer-events: auto;
  background: rgba(6, 10, 24, 0.84);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 10px 14px;
}

.hud-title {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: #ffffff;
}

.hud-meta {
  margin-top: 3px;
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}

.record-status-box {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  background: rgba(127, 29, 29, 0.88);
  border: 1px solid rgba(248, 113, 113, 0.55);
  border-radius: 10px;
  padding: 8px 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: #fee2e2;
}

.record-badge {
  font-weight: 700;
  color: #fecaca;
}

.fallback-notice {
  position: absolute;
  top: 84px;
  left: 20px;
  max-width: min(560px, calc(100vw - 40px));
  z-index: 16;
  background: rgba(30, 41, 59, 0.94);
  border: 1px solid rgba(251, 191, 36, 0.45);
  color: #fde68a;
  font-size: 12px;
  line-height: 1.45;
  padding: 9px 13px;
  border-radius: 10px;
}

.dock-wrap {
  position: fixed;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  width: min(980px, 96vw);
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  transition: transform 220ms cubic-bezier(0.16, 1, 0.3, 1);
}

.dock-wrap.collapsed {
  transform: translate(-50%, calc(100% - 34px));
}

.dock-toggle-btn {
  border: 1px solid var(--border);
  background: var(--panel-solid);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 600;
  padding: 5px 14px;
  border-radius: 999px;
  cursor: pointer;
  white-space: nowrap;
}

.dock-toggle-btn:hover {
  color: #ffffff;
  border-color: rgba(96, 165, 250, 0.6);
}

.control-dock {
  width: 100%;
  max-height: calc(100vh - 108px);
  overflow-y: auto;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 10px 14px;
  box-shadow: 0 18px 42px rgba(2, 6, 23, 0.7);
}

.dock-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.control-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.control-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
}

.segmented-group {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: #060918;
  border: 1px solid rgba(99, 102, 241, 0.22);
  border-radius: 8px;
  padding: 3px;
}

.seg-btn {
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  padding: 7px 11px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 140ms ease, color 140ms ease;
}

.seg-btn:hover {
  color: #f8fafc;
}

.seg-btn.active {
  background: var(--accent);
  color: #ffffff;
}

.studio-select {
  background: #060918;
  border: 1px solid rgba(99, 102, 241, 0.3);
  border-radius: 8px;
  color: var(--text);
  font-size: 12px;
  font-weight: 600;
  padding: 8px 10px;
  cursor: pointer;
}

.audio-controls,
.record-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.volume-slider {
  width: 78px;
  accent-color: var(--accent);
  cursor: pointer;
}

.pan-readout {
  min-width: 34px;
  text-align: center;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  color: #93c5fd;
}

.action-btn {
  border: 1px solid rgba(99, 102, 241, 0.32);
  border-radius: 8px;
  padding: 8px 13px;
  font-size: 12px;
  font-weight: 600;
  color: #ffffff;
  background: #131d42;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 140ms ease, opacity 140ms ease;
}

.action-btn:hover:not(:disabled) {
  background: #1c2b5e;
}

.action-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.audio-btn.active {
  background: #047857;
  border-color: rgba(16, 185, 129, 0.5);
}

.record-start-btn {
  background: #2563eb;
  border-color: rgba(59, 130, 246, 0.6);
}

.record-start-btn:hover:not(:disabled) {
  background: #1d4ed8;
}

.record-stop-btn {
  background: #b91c1c;
  border-color: rgba(248, 113, 113, 0.55);
}

.record-stop-btn:hover:not(:disabled) {
  background: #dc2626;
}

.dock-footer {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px solid rgba(99, 102, 241, 0.16);
  font-size: 11px;
  color: var(--muted);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

@media (max-width: 720px) {
  .hud-top {
    top: 10px;
    left: 10px;
    right: 10px;
  }
  .control-dock {
    padding: 10px;
  }
  .seg-btn {
    padding: 6px 8px;
  }
}`;

  const scriptJs = `const MODE_CONFIGS = {
  '3D': {
    label: '3D Spatial Geometry',
    orbitSpeed: 0.24,
    orbitRadius: 7.4,
    orbitElevation: 2.2,
    fov: 48,
    ringSpread: 1.0,
    tesseractScale: 0.0,
    knotOpacity: 0.0,
    particleRadius: 4.8,
    particleWave: 0.12,
    keyHex: 0xffe4b5,
    rimHex: 0x38bdf8,
    bgHex: 0x050814,
    audioPanRate: 0.08,
    audioPanDepth: 0.25,
    audioBaseHz: 110,
    audioHarmonicMix: 0.25,
    summary: '3D Studio: Grounded multi-part sculpture, steady perspective orbit, balanced 3-point lighting.'
  },
  '4D': {
    label: '4D Tesseract Phase',
    orbitSpeed: 0.36,
    orbitRadius: 7.8,
    orbitElevation: 2.5,
    fov: 50,
    ringSpread: 1.18,
    tesseractScale: 1.0,
    knotOpacity: 0.15,
    particleRadius: 5.4,
    particleWave: 0.24,
    keyHex: 0xfde68a,
    rimHex: 0x6366f1,
    bgHex: 0x06091a,
    audioPanRate: 0.18,
    audioPanDepth: 0.45,
    audioBaseHz: 130.81,
    audioHarmonicMix: 0.4,
    summary: '4D Tesseract: Nested W-axis hypercube projection with counter-rotating gimbal rings.'
  },
  '5D': {
    label: '5D Chromatic Harmonics',
    orbitSpeed: 0.48,
    orbitRadius: 8.2,
    orbitElevation: 2.9,
    fov: 53,
    ringSpread: 1.32,
    tesseractScale: 1.12,
    knotOpacity: 0.42,
    particleRadius: 6.1,
    particleWave: 0.36,
    keyHex: 0x93c5fd,
    rimHex: 0xec4899,
    bgHex: 0x070a1f,
    audioPanRate: 0.28,
    audioPanDepth: 0.65,
    audioBaseHz: 146.83,
    audioHarmonicMix: 0.58,
    summary: '5D Harmonics: Chromatic spectrum shifts, dynamic Lissajous elevation, and dual chord shimmer.'
  },
  '6D': {
    label: '6D Toroidal Manifold',
    orbitSpeed: 0.58,
    orbitRadius: 8.5,
    orbitElevation: 3.1,
    fov: 56,
    ringSpread: 1.48,
    tesseractScale: 1.24,
    knotOpacity: 0.72,
    particleRadius: 6.8,
    particleWave: 0.48,
    keyHex: 0x38bdf8,
    rimHex: 0xa855f7,
    bgHex: 0x080a22,
    audioPanRate: 0.4,
    audioPanDepth: 0.8,
    audioBaseHz: 164.81,
    audioHarmonicMix: 0.72,
    summary: '6D Manifold: Unfolded golden-ratio torus knot cage with responsive FOV breathing.'
  },
  '7D': {
    label: '7D Hyper-Kinetic Vortex',
    orbitSpeed: 0.74,
    orbitRadius: 8.9,
    orbitElevation: 3.4,
    fov: 59,
    ringSpread: 1.62,
    tesseractScale: 1.35,
    knotOpacity: 0.88,
    particleRadius: 7.4,
    particleWave: 0.65,
    keyHex: 0x67e8f9,
    rimHex: 0xf43f5e,
    bgHex: 0x09081d,
    audioPanRate: 0.56,
    audioPanDepth: 0.9,
    audioBaseHz: 174.61,
    audioHarmonicMix: 0.85,
    summary: '7D Vortex: High-energy spiral orbital shard wave with counter-sweeping rim illumination.'
  },
  '8D': {
    label: '8D Full Spatial Surround',
    orbitSpeed: 0.88,
    orbitRadius: 9.2,
    orbitElevation: 3.6,
    fov: 62,
    ringSpread: 1.78,
    tesseractScale: 1.48,
    knotOpacity: 1.0,
    particleRadius: 8.0,
    particleWave: 0.82,
    keyHex: 0xa5f3fc,
    rimHex: 0x10b981,
    bgHex: 0x040715,
    audioPanRate: 0.72,
    audioPanDepth: 1.0,
    audioBaseHz: 196.0,
    audioHarmonicMix: 1.0,
    summary: '8D Spatial Surround: Full 360° hyper-orbit synchronized with Web Audio HRTF stereo spatial panning.'
  }
};

const RESOLUTIONS = {
  '4k': { label: 'Ultra HD 4K', width: 3840, height: 2160, fps: 30, bitrate: 16000000 },
  '1080p': { label: 'Full HD 1080p', width: 1920, height: 1080, fps: 30, bitrate: 8000000 },
  '720p': { label: 'HD 720p', width: 1280, height: 720, fps: 30, bitrate: 4500000 }
};

window.__nexoraSpatialHandled = true;
const isEmbeddedPreview = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

const state = {
  mode: ${JSON.stringify(initialMode)},
  resolution: ${JSON.stringify(initialResolution)},
  audioEnabled: false,
  audioVolume: 0.55,
  isRecording: false,
  recordingStartMs: 0,
  activeWidth: 0,
  activeHeight: 0,
  engineType: 'initializing',
  isSoftwareGl: false,
  reducedMotion: window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  panValue: 0
};

const canvas = document.getElementById('scene-canvas');
const hudMeta = document.getElementById('hud-meta');
const fallbackNotice = document.getElementById('fallback-notice');
const modeButtonsWrap = document.getElementById('mode-buttons');
const resolutionSelect = document.getElementById('resolution-select');
const audioToggleBtn = document.getElementById('audio-toggle-btn');
const audioVolumeInput = document.getElementById('audio-volume');
const panReadout = document.getElementById('pan-readout');
const recordStartBtn = document.getElementById('record-start-btn');
const recordStopBtn = document.getElementById('record-stop-btn');
const recordStatusBox = document.getElementById('record-status-box');
const recordTimerEl = document.getElementById('record-timer');
const recordResActiveEl = document.getElementById('record-res-active');
const modeSummaryEl = document.getElementById('mode-summary');
const dockWrap = document.getElementById('dock-wrap');
const toggleDockBtn = document.getElementById('toggle-dock-btn');

if (resolutionSelect) {
  resolutionSelect.value = state.resolution;
}

function postToParentStudio(type, extra = {}) {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        Object.assign(
          {
            source: 'nexora-spatial-studio',
            type,
            mode: state.mode,
            resolution: state.resolution,
            audioEnabled: state.audioEnabled,
            isRecording: state.isRecording,
            activeWidth: state.activeWidth,
            activeHeight: state.activeHeight
          },
          extra
        ),
        '*'
      );
    }
  } catch {}
}

function showNotice(msg, persist = false, downloadInfo = null) {
  if (fallbackNotice) {
    if (!msg && !downloadInfo) {
      fallbackNotice.hidden = true;
      fallbackNotice.textContent = '';
    } else {
      fallbackNotice.textContent = '';
      if (msg) {
        const span = document.createElement('span');
        span.textContent = msg + ' ';
        fallbackNotice.appendChild(span);
      }
      if (downloadInfo && downloadInfo.url && downloadInfo.filename) {
        const dlLink = document.createElement('a');
        dlLink.href = downloadInfo.url;
        dlLink.download = downloadInfo.filename;
        dlLink.textContent = 'Download ' + downloadInfo.filename;
        dlLink.style.color = '#93c5fd';
        dlLink.style.textDecoration = 'underline';
        dlLink.style.fontWeight = '700';
        dlLink.style.marginLeft = '4px';
        fallbackNotice.appendChild(dlLink);
      }
      fallbackNotice.hidden = false;
      if (!persist) {
        window.clearTimeout(showNotice._t);
        showNotice._t = window.setTimeout(() => {
          if (!state.isRecording && !downloadInfo && fallbackNotice) {
            fallbackNotice.hidden = true;
          }
        }, 7000);
      }
    }
  }
  if (msg) {
    postToParentStudio('status', { message: msg, isError: Boolean(persist && /blocked|unsupported|unable|no video|failed/i.test(msg)) });
  }
}

function updateHudMeta() {
  const cfg = MODE_CONFIGS[state.mode] || MODE_CONFIGS['8D'];
  const resCfg = RESOLUTIONS[state.resolution] || RESOLUTIONS['4k'];
  const audioTxt = state.audioEnabled ? '8D Audio On' : 'Audio Off';
  const resLabel = state.isRecording && state.activeWidth
    ? state.activeWidth + '×' + state.activeHeight
    : resCfg.width + '×' + resCfg.height;
  if (hudMeta) {
    hudMeta.textContent =
      'Mode ' + state.mode + ' (' + cfg.label + ') · ' + resLabel + ' · ' + audioTxt;
  }
  if (modeSummaryEl) {
    modeSummaryEl.textContent = cfg.summary;
  }
  postToParentStudio('state');
}

function syncModeButtons() {
  if (!modeButtonsWrap) return;
  const buttons = modeButtonsWrap.querySelectorAll('button[data-mode]');
  buttons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
  });
}

// ---------- Web Audio API 8D Spatial Synthesizer ----------
const audioEngine = {
  ctx: null,
  masterGain: null,
  filter: null,
  stereoPanner: null,
  spatialPanner: null,
  streamDest: null,
  oscA: null,
  oscB: null,
  oscSub: null,
  harmonicGain: null,
  lfoOsc: null,
  lfoGain: null,

  ensureStarted() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      showNotice('Web Audio API is unavailable in this browser; continuing with silent video capture.');
      return false;
    }
    if (!this.ctx) {
      const ctx = new AudioCtx();
      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.0001;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 920;
      filter.Q.value = 1.8;

      const stereoPanner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const spatialPanner = ctx.createPanner ? ctx.createPanner() : null;
      if (spatialPanner) {
        spatialPanner.panningModel = 'HRTF';
        spatialPanner.distanceModel = 'inverse';
        spatialPanner.refDistance = 1;
        spatialPanner.maxDistance = 20;
      }

      const streamDest = ctx.createMediaStreamDestination ? ctx.createMediaStreamDestination() : null;

      const oscSub = ctx.createOscillator();
      oscSub.type = 'sine';
      oscSub.frequency.value = 98;

      const oscA = ctx.createOscillator();
      oscA.type = 'triangle';
      oscA.frequency.value = 196;

      const oscB = ctx.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.value = 293.66;

      const harmonicGain = ctx.createGain();
      harmonicGain.gain.value = 0.35;

      const lfoOsc = ctx.createOscillator();
      lfoOsc.type = 'sine';
      lfoOsc.frequency.value = 0.25;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 240;

      lfoOsc.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      oscSub.connect(filter);
      oscA.connect(filter);
      oscB.connect(harmonicGain);
      harmonicGain.connect(filter);

      let tailNode = filter;
      if (spatialPanner) {
        tailNode.connect(spatialPanner);
        tailNode = spatialPanner;
      }
      if (stereoPanner) {
        tailNode.connect(stereoPanner);
        tailNode = stereoPanner;
      }
      tailNode.connect(masterGain);
      masterGain.connect(ctx.destination);
      if (streamDest) {
        masterGain.connect(streamDest);
      }

      oscSub.start();
      oscA.start();
      oscB.start();
      lfoOsc.start();

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.filter = filter;
      this.stereoPanner = stereoPanner;
      this.spatialPanner = spatialPanner;
      this.streamDest = streamDest;
      this.oscA = oscA;
      this.oscB = oscB;
      this.oscSub = oscSub;
      this.harmonicGain = harmonicGain;
      this.lfoOsc = lfoOsc;
      this.lfoGain = lfoGain;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.masterGain.gain.setTargetAtTime(Math.max(0.01, state.audioVolume * 0.24), this.ctx.currentTime, 0.08);
    state.audioEnabled = true;
    if (audioToggleBtn) {
      audioToggleBtn.textContent = '8D Audio Active';
      audioToggleBtn.classList.add('active');
    }
    updateHudMeta();
    return true;
  },

  disable() {
    state.audioEnabled = false;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
    }
    if (audioToggleBtn) {
      audioToggleBtn.textContent = 'Enable Audio';
      audioToggleBtn.classList.remove('active');
    }
    if (panReadout) {
      panReadout.textContent = 'C';
    }
    updateHudMeta();
  },

  update(elapsedSec) {
    if (!state.audioEnabled || !this.ctx || !this.masterGain) return;
    const cfg = MODE_CONFIGS[state.mode] || MODE_CONFIGS['8D'];
    const now = this.ctx.currentTime;
    const angle = elapsedSec * cfg.audioPanRate * Math.PI * 2;
    const pan = Math.sin(angle) * cfg.audioPanDepth;
    state.panValue = pan;

    if (this.stereoPanner) {
      this.stereoPanner.pan.setTargetAtTime(pan, now, 0.04);
    }
    if (this.spatialPanner && typeof this.spatialPanner.positionX !== 'undefined') {
      const r = 3.2;
      this.spatialPanner.positionX.setTargetAtTime(Math.sin(angle) * r, now, 0.04);
      this.spatialPanner.positionY.setTargetAtTime(Math.sin(angle * 0.5) * 1.1, now, 0.04);
      this.spatialPanner.positionZ.setTargetAtTime(Math.cos(angle) * r, now, 0.04);
    }

    this.oscSub.frequency.setTargetAtTime(cfg.audioBaseHz * 0.5, now, 0.15);
    this.oscA.frequency.setTargetAtTime(cfg.audioBaseHz, now, 0.15);
    this.oscB.frequency.setTargetAtTime(cfg.audioBaseHz * 1.498, now, 0.15);
    this.harmonicGain.gain.setTargetAtTime(0.15 + cfg.audioHarmonicMix * 0.4, now, 0.15);
    this.masterGain.gain.setTargetAtTime(Math.max(0.001, state.audioVolume * 0.24), now, 0.08);

    const pct = Math.round(Math.abs(pan) * 100);
    if (panReadout) {
      panReadout.textContent = pct < 6 ? 'C' : (pan < 0 ? 'L' : 'R') + pct;
    }
  },

  getAudioTracks() {
    if (!state.audioEnabled || !this.streamDest) return [];
    return this.streamDest.stream.getAudioTracks();
  }
};

// ---------- Renderer Engine (Three.js WebGL + Canvas2D Safe Fallback) ----------
let activeEngine = null;

function detectSoftwareWebGL() {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return { isSoftware: true, maxDim: 1920, hasWebGL: false };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const maxRb = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 2048);
    const vpDims = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const maxVp = vpDims && vpDims.length ? Math.min(Number(vpDims[0] || maxRb), Number(vpDims[1] || maxRb)) : maxRb;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      isSoftware: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
      maxDim: Math.min(maxRb, maxVp),
      hasWebGL: true
    };
  } catch {
    return { isSoftware: true, maxDim: 1920, hasWebGL: false };
  }
}

const gpuProbe = detectSoftwareWebGL();
state.isSoftwareGl = gpuProbe.isSoftware;

function resolveSafeCaptureDimensions(requestedId) {
  const req = RESOLUTIONS[requestedId] || RESOLUTIONS['4k'];
  const maxDim = state.engineType === 'canvas2d-fallback'
    ? 1920
    : gpuProbe.isSoftware
      ? Math.min(gpuProbe.maxDim || 1920, 1920)
      : Math.max(1280, gpuProbe.maxDim || 4096);

  const candidates = [
    { width: req.width, height: req.height, label: req.label },
    { width: 2560, height: 1440, label: 'QHD 1440p' },
    { width: 1920, height: 1080, label: 'Full HD 1080p' },
    { width: 1280, height: 720, label: 'HD 720p' }
  ];

  const chosen = candidates.find((c) => c.width <= maxDim && c.height <= maxDim) || candidates[candidates.length - 1];
  const fellBack = chosen.width !== req.width || chosen.height !== req.height;
  return {
    requested: req,
    width: chosen.width,
    height: chosen.height,
    fps: gpuProbe.isSoftware ? 24 : req.fps,
    bitrate: chosen.width >= 3840 ? 16000000 : chosen.width >= 1920 ? 8000000 : 4500000,
    fellBack,
    reason: fellBack
      ? (gpuProbe.isSoftware
          ? 'Software WebGL detected: safely scaled ' + req.label + ' capture to ' + chosen.width + '×' + chosen.height + ' so recording stays smooth.'
          : 'Hardware WebGL limit (' + maxDim + 'px): safely scaled ' + req.label + ' capture to ' + chosen.width + '×' + chosen.height + '.')
      : ''
  };
}

async function bootThreeEngine() {
  const THREE = await import('three');
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');

  const isSoftwareGl = gpuProbe.isSoftware;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050814);
  scene.fog = new THREE.FogExp2(0x050814, 0.032);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    55,
    Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
    0.1,
    120
  );
  camera.position.set(0, 2.8, 8.8);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 3.8;
  controls.maxDistance = 18;

  let userInteracting = false;
  controls.addEventListener('start', () => {
    userInteracting = true;
  });
  controls.addEventListener('end', () => {
    userInteracting = false;
  });

  // 3-Point Warm/Cool Studio Rig
  const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.9);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffe4b5, 2.1);
  keyLight.position.set(6, 9, 6);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -6;
  keyLight.shadow.camera.right = 6;
  keyLight.shadow.camera.top = 6;
  keyLight.shadow.camera.bottom = -6;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x10b981, 14, 30, 1.5);
  rimLight.position.set(-5, 3, -4);
  scene.add(rimLight);

  const orbitLight = new THREE.PointLight(0x38bdf8, 12, 28, 1.4);
  orbitLight.position.set(4, 1.5, -3);
  scene.add(orbitLight);

  // Composite Multi-Part Spatial Sculpture
  const sculptureGroup = new THREE.Group();
  scene.add(sculptureGroup);

  const outerCrystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xc7d2fe,
    metalness: 0.15,
    roughness: 0.12,
    clearcoat: 1.0,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.45 : 1.0,
    ior: 1.65,
    thickness: 1.2
  });
  const outerCrystal = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), outerCrystalMat);
  outerCrystal.castShadow = !isSoftwareGl;
  sculptureGroup.add(outerCrystal);

  const innerCoreMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x2563eb,
    emissiveIntensity: 1.4,
    metalness: 0.85,
    roughness: 0.22
  });
  const innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), innerCoreMat);
  sculptureGroup.add(innerCore);

  const ringMatA = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.18
  });
  const ringMatB = new THREE.MeshStandardMaterial({
    color: 0x818cf8,
    metalness: 0.82,
    roughness: 0.34
  });
  const ringMatC = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    metalness: 0.78,
    roughness: 0.28
  });

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.055, 18, 96), ringMatA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.045, 18, 96), ringMatB);
  const ringC = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.036, 16, 96), ringMatC);
  sculptureGroup.add(ringA, ringB, ringC);

  // 4D Tesseract Dual-Box Wireframe
  const tesseractGroup = new THREE.Group();
  const outerBoxWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(2.6, 2.6, 2.6)),
    new THREE.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.72 })
  );
  const innerBoxWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.38, 1.38, 1.38)),
    new THREE.LineBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.85 })
  );
  tesseractGroup.add(outerBoxWire, innerBoxWire);
  sculptureGroup.add(tesseractGroup);

  // 6D-8D Toroidal Knot Envelope
  const knotMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.65,
    metalness: 0.88,
    roughness: 0.2,
    wireframe: true,
    transparent: true,
    opacity: 0.85
  });
  const torusKnot = new THREE.Mesh(new THREE.TorusKnotGeometry(2.15, 0.14, 140, 18, 3, 5), knotMat);
  sculptureGroup.add(torusKnot);

  // Instanced Orbital Crystal Field (120 nodes)
  const shardCount = 120;
  const shardGeo = new THREE.OctahedronGeometry(0.11, 0);
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.75,
    roughness: 0.25,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.45
  });
  const shardInstanced = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  shardInstanced.frustumCulled = false;
  const _dummyObj = new THREE.Object3D();
  const _tempColor = new THREE.Color();
  const _targetBg = new THREE.Color();
  const _targetKey = new THREE.Color();
  const _targetRim = new THREE.Color();

  for (let i = 0; i < shardCount; i++) {
    _tempColor.setHSL((i / shardCount) * 0.45 + 0.5, 0.82, 0.64);
    shardInstanced.setColorAt(i, _tempColor);
  }
  if (shardInstanced.instanceColor) shardInstanced.instanceColor.needsUpdate = true;
  shardInstanced.computeBoundingSphere();
  scene.add(shardInstanced);

  // Ground Contact Pedestal Disc
  const floorDisc = new THREE.Mesh(
    new THREE.CircleGeometry(6.8, 64),
    new THREE.MeshStandardMaterial({
      color: 0x091026,
      metalness: 0.6,
      roughness: 0.65,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    })
  );
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.y = -3.1;
  floorDisc.receiveShadow = !isSoftwareGl;
  scene.add(floorDisc);

  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(3.2, 3.3, 96),
    new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45
    })
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = -3.08;
  scene.add(floorRing);

  const clock = new THREE.Clock();
  let frameId = 0;
  let smoothRingSpread = 1.0;
  let smoothTesseract = 1.0;
  let smoothKnotOpacity = 0.8;
  let smoothRadius = 9.0;
  let smoothElevation = 3.2;

  function applyDisplaySize() {
    if (state.isRecording) return;
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
  }

  function setCaptureSize(width, height) {
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
  }

  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 65);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const syncState = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (syncState === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  canvas.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    showNotice('WebGL GPU context paused; recovering rendering context automatically.', true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    showNotice('WebGL GPU context restored.');
  });

  window.addEventListener('resize', applyDisplaySize);
  applyDisplaySize();

  function tick() {
    const delta = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.getElapsedTime();
    const cfg = MODE_CONFIGS[state.mode] || MODE_CONFIGS['8D'];
    const motionScale = state.reducedMotion ? 0.2 : 1.0;

    smoothRingSpread = THREE.MathUtils.damp(smoothRingSpread, cfg.ringSpread, 4.5, delta);
    smoothTesseract = THREE.MathUtils.damp(smoothTesseract, cfg.tesseractScale, 4.5, delta);
    smoothKnotOpacity = THREE.MathUtils.damp(smoothKnotOpacity, cfg.knotOpacity, 4.0, delta);
    smoothRadius = THREE.MathUtils.damp(smoothRadius, cfg.orbitRadius, 3.2, delta);
    smoothElevation = THREE.MathUtils.damp(smoothElevation, cfg.orbitElevation, 3.2, delta);

    const targetFov = cfg.fov + (state.mode === '8D' ? Math.sin(elapsed * 0.9) * 3.0 * motionScale : 0);
    camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.0, delta);
    camera.updateProjectionMatrix();

    _targetBg.setHex(cfg.bgHex);
    scene.background.lerp(_targetBg, 1 - Math.exp(-3.5 * delta));
    if (scene.fog) scene.fog.color.copy(scene.background);

    _targetKey.setHex(cfg.keyHex);
    _targetRim.setHex(cfg.rimHex);
    keyLight.color.lerp(_targetKey, 1 - Math.exp(-3.5 * delta));
    rimLight.color.lerp(_targetRim, 1 - Math.exp(-3.5 * delta));

    const speed = cfg.orbitSpeed * motionScale;
    outerCrystal.rotation.y += delta * speed * 0.85;
    outerCrystal.rotation.x = Math.sin(elapsed * 0.7) * 0.35;
    innerCore.rotation.y -= delta * speed * 1.4;
    innerCore.rotation.z += delta * speed * 0.6;
    const corePulse = 1 + Math.sin(elapsed * (1.5 + speed)) * 0.08 * motionScale;
    innerCore.scale.setScalar(corePulse);

    ringA.scale.setScalar(smoothRingSpread);
    ringB.scale.setScalar(smoothRingSpread * 1.02);
    ringC.scale.setScalar(smoothRingSpread * 1.05);
    ringA.rotation.x = elapsed * speed * 0.9;
    ringA.rotation.y = elapsed * speed * 0.4;
    ringB.rotation.y = -elapsed * speed * 0.75;
    ringB.rotation.z = Math.PI * 0.25 + elapsed * speed * 0.5;
    ringC.rotation.x = Math.PI * 0.38 - elapsed * speed * 0.65;
    ringC.rotation.z = elapsed * speed * 0.85;

    tesseractGroup.visible = smoothTesseract > 0.03;
    if (tesseractGroup.visible) {
      tesseractGroup.scale.setScalar(Math.max(0.01, smoothTesseract));
      outerBoxWire.rotation.y = elapsed * speed * 0.45;
      outerBoxWire.rotation.x = elapsed * speed * 0.28;
      const wScale = 0.65 + Math.sin(elapsed * (1.2 + speed)) * 0.22 * motionScale;
      innerBoxWire.scale.setScalar(wScale);
      innerBoxWire.rotation.y = -elapsed * speed * 0.9;
      innerBoxWire.rotation.z = elapsed * speed * 0.6;
    }

    torusKnot.visible = smoothKnotOpacity > 0.03;
    if (torusKnot.visible) {
      knotMat.opacity = smoothKnotOpacity * 0.78;
      torusKnot.rotation.y = elapsed * speed * 0.32;
      torusKnot.rotation.z = Math.sin(elapsed * 0.5) * 0.4;
    }

    for (let i = 0; i < shardCount; i++) {
      const phi = (i / shardCount) * Math.PI * 2 + elapsed * (0.28 + speed * 0.4);
      const layer = (i % 5) - 2;
      const rad = cfg.particleRadius + Math.sin(elapsed * 1.4 + i) * cfg.particleWave * motionScale;
      _dummyObj.position.set(
        Math.cos(phi) * rad,
        layer * 0.72 + Math.sin(elapsed * 1.8 + i * 0.4) * cfg.particleWave * motionScale,
        Math.sin(phi) * rad
      );
      _dummyObj.rotation.set(elapsed + i, elapsed * 0.7 + i, 0);
      _dummyObj.scale.setScalar(0.75 + (i % 3) * 0.3);
      _dummyObj.updateMatrix();
      shardInstanced.setMatrixAt(i, _dummyObj.matrix);
    }
    shardInstanced.instanceMatrix.needsUpdate = true;

    const lightTheta = elapsed * (0.65 + speed);
    orbitLight.position.set(Math.cos(lightTheta) * 5.2, Math.sin(lightTheta * 0.7) * 2.4 + 1.2, Math.sin(lightTheta) * 5.2);

    if (!userInteracting) {
      const camTheta = elapsed * speed * 0.55;
      const desiredX = Math.sin(camTheta) * smoothRadius;
      const desiredZ = Math.cos(camTheta) * smoothRadius;
      const desiredY = smoothElevation + Math.sin(camTheta * 1.5) * (state.mode === '8D' ? 1.2 : 0.45) * motionScale;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredX, 2.2, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredY, 2.2, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredZ, 2.2, delta);
    }

    controls.update();
    audioEngine.update(elapsed);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  state.engineType = 'three-webgl';
  activeEngine = {
    setCaptureSize,
    restoreDisplaySize: applyDisplaySize
  };
  tick();
}

function bootCanvas2DFallbackEngine() {
  state.engineType = 'canvas2d-fallback';
  const ctx = canvas.getContext('2d');
  let targetW = Math.max(320, window.innerWidth);
  let targetH = Math.max(240, window.innerHeight);

  function applyDisplaySize() {
    if (state.isRecording) return;
    targetW = Math.max(320, window.innerWidth);
    targetH = Math.max(240, window.innerHeight);
    canvas.width = targetW;
    canvas.height = targetH;
  }

  function setCaptureSize(width, height) {
    targetW = width;
    targetH = height;
    canvas.width = width;
    canvas.height = height;
  }

  window.addEventListener('resize', applyDisplaySize);
  applyDisplaySize();

  const start = performance.now();
  function drawFrame() {
    const elapsed = (performance.now() - start) / 1000;
    const cfg = MODE_CONFIGS[state.mode] || MODE_CONFIGS['8D'];
    audioEngine.update(elapsed);

    const w = canvas.width;
    const h = canvas.height;
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    grad.addColorStop(0, '#172554');
    grad.addColorStop(1, '#040715');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.24 * cfg.ringSpread * 0.68;

    ctx.save();
    ctx.translate(cx, cy);
    for (let ring = 0; ring < 4; ring++) {
      ctx.beginPath();
      ctx.strokeStyle = ring % 2 === 0 ? '#60a5fa' : '#34d399';
      ctx.lineWidth = Math.max(2, w * 0.0022);
      const tilt = elapsed * cfg.orbitSpeed * (ring % 2 === 0 ? 1 : -1) + ring * 0.55;
      ctx.ellipse(0, 0, radius * (0.55 + ring * 0.22), Math.max(18, Math.abs(Math.cos(tilt)) * radius * (0.55 + ring * 0.22)), tilt * 0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    requestAnimationFrame(drawFrame);
  }

  activeEngine = {
    setCaptureSize,
    restoreDisplaySize: applyDisplaySize
  };
  drawFrame();
}

// ---------- Direct Browser Video Recording (canvas.captureStream + MediaRecorder) ----------
let mediaRecorder = null;
let recordedChunks = [];
let recordIntervalId = 0;
let activeStream = null;
let lastRecordedExport = null;

function pickSupportedMimeType() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4'
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function formatDuration(ms) {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return m + ':' + s;
}

function triggerVideoBlobDownload(blob, filename) {
  if (lastRecordedExport && lastRecordedExport.objectUrl && lastRecordedExport.blob !== blob) {
    try {
      URL.revokeObjectURL(lastRecordedExport.objectUrl);
    } catch {}
  }
  const url = URL.createObjectURL(blob);
  lastRecordedExport = { blob, filename, objectUrl: url };

  if (recordStopBtn) {
    recordStopBtn.disabled = false;
    recordStopBtn.textContent = 'Download Video Again';
  }

  let clickSucceeded = false;
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    clickSucceeded = true;
  } catch {
    clickSucceeded = false;
  }

  const sizeLabel = (blob.size / (1024 * 1024)).toFixed(2) + ' MB';
  const statusMsg = isEmbeddedPreview
    ? 'Ready: ' + filename + ' (' + sizeLabel + '). If the sandboxed preview blocked auto-download, use the link or host Download button.'
    : (clickSucceeded
        ? 'Downloaded ' + filename + ' (' + sizeLabel + ').'
        : 'Video ready (' + sizeLabel + '). Click to save:');

  showNotice(statusMsg, true, { url, filename });
  postToParentStudio('download-ready', { filename, size: blob.size, message: statusMsg });

  if (typeof blob.arrayBuffer === 'function' && isEmbeddedPreview) {
    blob.arrayBuffer().then((buffer) => {
      try {
        window.parent.postMessage(
          {
            source: 'nexora-spatial-studio',
            type: 'video-ready',
            filename,
            mimeType: blob.type || 'video/webm',
            size: blob.size,
            buffer
          },
          '*',
          [buffer]
        );
      } catch {
        // Transferable fallback without transfer list
        try {
          window.parent.postMessage(
            {
              source: 'nexora-spatial-studio',
              type: 'video-ready',
              filename,
              mimeType: blob.type || 'video/webm',
              size: blob.size
            },
            '*'
          );
        } catch {}
      }
    }).catch(() => {});
  }
}

function resetRecordingControls() {
  state.isRecording = false;
  if (recordStartBtn) recordStartBtn.disabled = false;
  if (recordStopBtn) {
    recordStopBtn.disabled = false;
    recordStopBtn.textContent = lastRecordedExport ? 'Download Video Again' : 'Stop & Download';
  }
  if (recordStatusBox) recordStatusBox.hidden = true;
  if (activeEngine) activeEngine.restoreDisplaySize();
  updateHudMeta();
}

function startRecording() {
  if (state.isRecording) return;
  if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
    const blockedMsg = isEmbeddedPreview
      ? 'MediaRecorder or canvas.captureStream() is blocked/unsupported in this sandboxed preview. Download the HTML or open in Chrome/Edge/Firefox to record.'
      : 'MediaRecorder or canvas.captureStream() is unsupported in this browser. Try Chrome, Edge, or Firefox.';
    showNotice(blockedMsg, true);
    postToParentStudio('error', { message: blockedMsg });
    return;
  }

  const resolved = resolveSafeCaptureDimensions(state.resolution);
  state.activeWidth = resolved.width;
  state.activeHeight = resolved.height;
  state.isRecording = true;

  if (activeEngine) {
    activeEngine.setCaptureSize(resolved.width, resolved.height);
  } else {
    canvas.width = Math.max(320, resolved.width);
    canvas.height = Math.max(240, resolved.height);
  }

  let canvasStream = null;
  try {
    canvasStream = canvas.captureStream(resolved.fps);
  } catch (err) {
    resetRecordingControls();
    const secMsg = 'Sandboxed preview or browser security policy blocked canvas.captureStream(): ' + (err && err.message ? err.message : 'Blocked.');
    showNotice(secMsg, true);
    postToParentStudio('error', { message: secMsg });
    return;
  }

  const mimeType = pickSupportedMimeType();
  const audioTracks = audioEngine.getAudioTracks();
  const tracks = [...canvasStream.getVideoTracks(), ...audioTracks];
  activeStream = new MediaStream(tracks);

  try {
    const recOptions = mimeType
      ? { mimeType, videoBitsPerSecond: resolved.bitrate }
      : { videoBitsPerSecond: resolved.bitrate };
    mediaRecorder = new MediaRecorder(activeStream, recOptions);
  } catch {
    try {
      mediaRecorder = new MediaRecorder(canvasStream);
      showNotice(
        'Selected codec/audio mix fell back to default browser encoder at ' + resolved.width + '×' + resolved.height + '.',
        true
      );
    } catch (err) {
      resetRecordingControls();
      const errMsg = 'Unable to initialize MediaRecorder (may be blocked by browser or sandboxed preview): ' + (err && err.message ? err.message : 'Unsupported configuration.');
      showNotice(errMsg, true);
      postToParentStudio('error', { message: errMsg });
      return;
    }
  }

  recordedChunks = [];
  mediaRecorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      recordedChunks.push(ev.data);
    }
  };

  mediaRecorder.onerror = (ev) => {
    window.clearInterval(recordIntervalId);
    const errText = (ev && ev.error && ev.error.message) ? ev.error.message : 'Browser MediaRecorder stopped unexpectedly.';
    resetRecordingControls();
    showNotice('Recording error: ' + errText, true);
    postToParentStudio('error', { message: 'Recording error: ' + errText });
  };

  mediaRecorder.onstop = () => {
    window.clearInterval(recordIntervalId);
    const outType = (mediaRecorder && mediaRecorder.mimeType) || mimeType || 'video/webm';
    const ext = outType.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(recordedChunks, { type: outType });
    const filename =
      'nexora-' +
      state.mode.toLowerCase() +
      '-' +
      state.activeWidth +
      'x' +
      state.activeHeight +
      '.' +
      ext;

    if (activeStream) {
      activeStream.getTracks().forEach((t) => {
        if (t.kind === 'video') t.stop();
      });
      activeStream = null;
    }

    if (!recordedChunks.length || blob.size === 0) {
      resetRecordingControls();
      const emptyMsg = isEmbeddedPreview
        ? 'No video frames were captured (preview sandbox or headless renderer may have blocked MediaRecorder stream). Download the HTML and open locally for direct 4K capture.'
        : 'No video frames were captured. Let the scene record for at least 1 second before clicking Stop & Download.';
      showNotice(emptyMsg, true);
      postToParentStudio('error', { message: emptyMsg });
      return;
    }

    triggerVideoBlobDownload(blob, filename);
    resetRecordingControls();
  };

  try {
    mediaRecorder.start(250);
  } catch (err) {
    resetRecordingControls();
    const startErrMsg = 'MediaRecorder failed to start: ' + (err && err.message ? err.message : 'Permission or sandbox error.');
    showNotice(startErrMsg, true);
    postToParentStudio('error', { message: startErrMsg });
    return;
  }

  state.recordingStartMs = Date.now();
  if (recordStartBtn) recordStartBtn.disabled = true;
  if (recordStopBtn) {
    recordStopBtn.disabled = false;
    recordStopBtn.textContent = 'Stop & Download';
  }
  if (recordStatusBox) recordStatusBox.hidden = false;
  if (recordResActiveEl) recordResActiveEl.textContent = resolved.width + '×' + resolved.height;
  if (recordTimerEl) recordTimerEl.textContent = '00:00';
  recordIntervalId = window.setInterval(() => {
    const formatted = formatDuration(Date.now() - state.recordingStartMs);
    if (recordTimerEl) recordTimerEl.textContent = formatted;
    postToParentStudio('tick', { durationText: formatted });
  }, 300);

  if (resolved.fellBack && resolved.reason) {
    showNotice(resolved.reason, true);
  } else {
    showNotice(
      'Recording ' +
        resolved.requested.label +
        ' (' +
        resolved.width +
        '×' +
        resolved.height +
        (audioTracks.length ? ' + 8D Audio' : '') +
        '). Click Stop & Download when finished.',
      true
    );
  }
  updateHudMeta();
}

function stopAndDownloadRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    try {
      if (typeof mediaRecorder.requestData === 'function') {
        mediaRecorder.requestData();
      }
    } catch {}
    try {
      mediaRecorder.stop();
    } catch (err) {
      resetRecordingControls();
      showNotice('Unable to stop MediaRecorder: ' + (err && err.message ? err.message : 'Unknown error.'), true);
    }
    return;
  }

  if (lastRecordedExport && lastRecordedExport.blob && lastRecordedExport.blob.size > 0) {
    triggerVideoBlobDownload(lastRecordedExport.blob, lastRecordedExport.filename);
    return;
  }

  showNotice('Click Record Video first to capture frames, then click Stop & Download to save the video file.', true);
}

// ---------- UI Event Bindings (Safe Against Optional DOM Elements) ----------
if (modeButtonsWrap) {
  modeButtonsWrap.addEventListener('click', (ev) => {
    const btn = ev.target && ev.target.closest ? ev.target.closest('button[data-mode]') : null;
    if (!btn || !MODE_CONFIGS[btn.dataset.mode]) return;
    state.mode = btn.dataset.mode;
    syncModeButtons();
    updateHudMeta();
  });
}

if (resolutionSelect) {
  resolutionSelect.addEventListener('change', () => {
    if (RESOLUTIONS[resolutionSelect.value]) {
      state.resolution = resolutionSelect.value;
      updateHudMeta();
    }
  });
}

if (audioToggleBtn) {
  audioToggleBtn.addEventListener('click', () => {
    if (state.audioEnabled) {
      audioEngine.disable();
    } else {
      audioEngine.ensureStarted();
    }
  });
}

if (audioVolumeInput) {
  audioVolumeInput.addEventListener('input', () => {
    state.audioVolume = Math.max(0, Math.min(1, Number(audioVolumeInput.value) / 100));
  });
}

if (recordStartBtn) {
  recordStartBtn.addEventListener('click', startRecording);
}
if (recordStopBtn) {
  recordStopBtn.disabled = false;
  recordStopBtn.addEventListener('click', stopAndDownloadRecording);
}

function toggleDockVisibility() {
  if (!dockWrap || !toggleDockBtn) return;
  const collapsed = dockWrap.classList.toggle('collapsed');
  toggleDockBtn.setAttribute('aria-expanded', String(!collapsed));
  toggleDockBtn.textContent = collapsed ? 'Show Controls (H)' : 'Hide Controls (H)';
}

if (toggleDockBtn) {
  toggleDockBtn.addEventListener('click', toggleDockVisibility);
}
window.addEventListener('keydown', (ev) => {
  if ((ev.key === 'h' || ev.key === 'H') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (tag !== 'input' && tag !== 'select' && tag !== 'textarea') {
      toggleDockVisibility();
    }
  }
});

// Listen for commands from NEXORA host studio UI
window.addEventListener('message', (ev) => {
  const msg = ev && ev.data;
  if (!msg || msg.source !== 'nexora-host' || msg.type !== 'spatial-command') return;
  if (msg.mode && MODE_CONFIGS[msg.mode]) {
    state.mode = msg.mode;
    syncModeButtons();
  }
  if (msg.resolution && RESOLUTIONS[msg.resolution]) {
    state.resolution = msg.resolution;
    if (resolutionSelect) resolutionSelect.value = msg.resolution;
  }
  if (typeof msg.audioEnabled === 'boolean') {
    if (msg.audioEnabled && !state.audioEnabled) audioEngine.ensureStarted();
    if (!msg.audioEnabled && state.audioEnabled) audioEngine.disable();
  }
  if (msg.action === 'set-mode' || msg.action === 'set-resolution' || msg.action === 'set-audio') {
    updateHudMeta();
  } else if (msg.action === 'start-recording') {
    startRecording();
  } else if (msg.action === 'stop-download') {
    stopAndDownloadRecording();
  } else if (msg.action === 'ping') {
    postToParentStudio('ready');
  }
});

syncModeButtons();
updateHudMeta();
postToParentStudio('ready');

if (${autoAudio ? 'true' : 'false'}) {
  window.addEventListener('pointerdown', () => {
    if (!state.audioEnabled && !audioEngine.ctx) {
      audioEngine.ensureStarted();
    }
  }, { once: true });
}

bootThreeEngine().catch(() => {
  showNotice('CDN Three.js unreachable; running offline WebGL/Canvas2D 3D–8D fallback renderer.');
  bootCanvas2DFallbackEngine();
});`;

  const manifestJson = JSON.stringify(
    {
      name: title,
      short_name: title.slice(0, 24),
      start_url: './index.html',
      scope: './',
      display: 'standalone',
      background_color: '#050814',
      theme_color: '#3b82f6',
      description: 'Pure-code 3D-to-8D Three.js spatial visual & audio scene builder with 4K MediaRecorder export.',
    },
    null,
    2
  );

  return {
    'index.html': indexHtml,
    'style.css': styleCss,
    'script.js': scriptJs,
    'manifest.json': manifestJson,
  };
}
