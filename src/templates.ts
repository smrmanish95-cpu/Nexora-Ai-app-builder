import { isNodeBackendFile } from './languageSupport';
import {
  injectPythonBridgeIntoHtml,
  shouldUsePythonApiBridge,
} from './pythonBridge';
import { generateSpatialSceneProjectFiles } from './spatialSceneBuilder';
import { sanitizeProjectFilesForHttps } from './httpsReady';

export type PlatformTarget = 'Website' | 'Android APK' | 'Windows EXE';

export interface BlueprintPreset {
  id: string;
  title: string;
  platform: PlatformTarget;
  generatorPreset?: 'standard' | 'app-builder' | 'offline-pwa' | 'capacitor-android' | 'spatial-3d-8d';
  packageId?: string;
  prompt: string;
  summary: string;
}

export const LEGACY_INITIAL_PROMPT =
  'Build a dark blue SaaS analytics portal for cloud infrastructure with interactive region filter, live cost estimator, and deployment queue.';

export const DEFAULT_DATA_ENTRY_PROMPT =
  'Build a complete Data Entry Application with localStorage persistence, Add/Search/Edit/Delete records, CSV and JSON record downloads, and full HTML/ZIP app export.';

export const BLUEPRINT_PRESETS: BlueprintPreset[] = [
  {
    id: 'offline-pwa-vault',
    title: 'Offline-Ready PWA Vault & Field Notes',
    platform: 'Website',
    generatorPreset: 'offline-pwa',
    prompt: 'Build an Offline-Ready Progressive Web App for field notes and task checklists with service-worker.js caching, IndexedDB + localStorage persistence, online/offline indicator banner, queued cloud sync notice when offline, and Install App prompt.',
    summary: 'Offline-Ready PWA preset: valid manifest.json, service-worker.js (./ relative paths), IndexedDB + localStorage persistence, and clean online/offline status handling.'
  },
  {
    id: 'app-builder-multi-screen',
    title: 'Multi-Screen Web & Mobile App Builder',
    platform: 'Website',
    generatorPreset: 'app-builder',
    packageId: 'com.nexora.multiviewapp',
    prompt: 'Build a complete multi-screen Web & Mobile-ready workspace app with 4 interactive views (Home Overview, Create Item Form, Saved Cards Directory, Settings), localStorage persistence, manifest.json, and capacitor.config.json.',
    summary: 'App Builder preset: responsive multi-screen navigation, client state management, forms/cards, valid manifest.json, and capacitor.config.json.'
  },
  {
    id: 'spatial-3d-8d-studio',
    title: '3D–8D Spatial Scene & 4K Recorder',
    platform: 'Website',
    generatorPreset: 'spatial-3d-8d',
    prompt: 'Build a pure-code 3D to 8D simulated visual and Web Audio spatial scene studio using Three.js with Ultra HD 4K (3840x2160), 1080p, and 720p MediaRecorder video download.',
    summary: 'Pure-code Three.js + WebGL 3D–8D modes, 8D HRTF stereo audio synth, and direct 4K/1080p/720p browser video download.'
  },
  {
    id: 'spatial-8d-cosmic-audio',
    title: '8D Cosmic Hyper-Torus & Audio Orbit',
    platform: 'Website',
    generatorPreset: 'spatial-3d-8d',
    prompt: 'Create a cosmic 3D–8D Three.js hypercube and toroidal starfield visualizer with 8D stereo spatial panning and 4K WebM/MP4 canvas recording.',
    summary: 'Multi-axis torus manifold, instanced cosmic shards, 360-degree 8D spatial audio panning, and safe 4K canvas capture.'
  },
  {
    id: 'capacitor-android-habit',
    title: 'Capacitor Android Habit & Focus',
    platform: 'Android APK',
    generatorPreset: 'capacitor-android',
    packageId: 'com.nexora.habitfocus',
    prompt: 'Build a mobile-first daily habit tracker and Pomodoro focus timer Android app with streaks, offline localStorage persistence, and touch-friendly bottom tabs.',
    summary: 'Capacitor Android Web-App Generator preset: outputs { appName, packageId, files } with mobile-first WebView UI and localStorage.'
  },
  {
    id: 'capacitor-android-notes',
    title: 'Capacitor Android Offline Notes',
    platform: 'Android APK',
    generatorPreset: 'capacitor-android',
    packageId: 'com.nexora.pocketnotes',
    prompt: 'Create a fast offline pocket notes and checklist Android app with color tags, instant search, archive toggle, and localStorage backup.',
    summary: 'Capacitor Android Web-App Generator preset: touch-friendly Android WebView notes & checklist app with automatic packageId.'
  },
  {
    id: 'data-entry-studio',
    title: 'Data Entry Studio',
    platform: 'Website',
    prompt: DEFAULT_DATA_ENTRY_PROMPT,
    summary: 'Complete CRUD records manager with localStorage persistence, live search/filters, CSV & JSON export, and standalone HTML/ZIP app download.'
  },
  {
    id: 'saas-analytics',
    title: 'Cloud Infrastructure Portal',
    platform: 'Website',
    prompt: LEGACY_INITIAL_PROMPT,
    summary: 'Responsive web portal with interactive metrics, region switcher, and deployment table.'
  },
  {
    id: 'fintech-wallet',
    title: 'PulsePay Mobile Wallet',
    platform: 'Android APK',
    generatorPreset: 'capacitor-android',
    packageId: 'com.nexora.pulsepay',
    prompt: 'Create an Android mobile finance & expense tracker app with balance card, quick transfer modal, and category breakdown.',
    summary: 'Touch-first Android Material layout with bottom navigation, live balance updates, and transaction composer.'
  },
  {
    id: 'desktop-studio',
    title: 'Aether Audio & Task Suite',
    platform: 'Windows EXE',
    prompt: 'Build a Windows desktop workspace app for project tasks, system resource monitor, and markdown notes.',
    summary: 'Desktop window chrome with menu bar, collapsible tree sidebar, and multi-tab workspace.'
  },
  {
    id: 'ecommerce-tech',
    title: 'Kinetix Hardware Storefront',
    platform: 'Website',
    prompt: 'Design an e-commerce storefront for modular mechanical keyboards with live cart drawer, switch selector, and checkout summary.',
    summary: 'Interactive product configurator, cart drawer state, and category filter.'
  },
  {
    id: 'fitness-android',
    title: 'StrideFit Training Companion',
    platform: 'Android APK',
    generatorPreset: 'capacitor-android',
    packageId: 'com.nexora.stridefit',
    prompt: 'Create an Android workout and hydration tracker app with interactive interval timer, daily step goal ring, and log entry form.',
    summary: 'Mobile-native workout timer, hydration counter, and session logger.'
  },
  {
    id: 'exe-sql-explorer',
    title: 'VaultDB Desktop Query Client',
    platform: 'Windows EXE',
    prompt: 'Build a Windows desktop database query studio with schema browser, live SQL runner simulation, and CSV export.',
    summary: 'Native desktop split-pane layout with query editor, results grid, and table inspector.'
  }
];

function extractTitle(prompt: string, fallback: string): string {
  const cleaned = prompt
    .replace(/^(build|create|design|make|generate)\s+(a|an|the)?\s*/i, '')
    .replace(/\b(website|web app|android|apk|windows|exe|desktop|app|application|portal)\b/gi, '')
    .trim();
  if (!cleaned) return fallback;
  const words = cleaned.split(/\s+/).slice(0, 4).join(' ');
  const titled = words.charAt(0).toUpperCase() + words.slice(1);
  return titled.length > 34 ? titled.slice(0, 34).trim() : titled;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildWebsiteTemplate(prompt: string): string {
  const lower = prompt.toLowerCase();
  if (/data\s*entry|record|csv|ledger|inventory|directory/.test(lower)) {
    return bundleProjectFiles(getDefaultDataEntryProjectFiles());
  }
  const isStore = /store|shop|commerce|product|cart|keyboard|watch|retail|market/.test(lower);
  const title = escapeHtml(extractTitle(prompt, isStore ? 'Kinetix Hardware' : 'Orion Cloud Console'));
  const subtitle = escapeHtml(prompt.trim() || 'Interactive web application generated in NEXORA.');

  if (isStore) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    :root {
      --bg: #070b19;
      --surface: #0f172a;
      --surface-2: #162038;
      --border: rgba(99, 102, 241, 0.22);
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #3b82f6;
      --accent-2: #6366f1;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      min-height: 100vh;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 18px 28px;
      border-bottom: 1px solid var(--border);
      background: rgba(7, 11, 25, 0.92);
      position: sticky;
      top: 0;
      backdrop-filter: blur(10px);
      z-index: 20;
    }
    .brand { font-weight: 700; font-size: 1.05rem; letter-spacing: -0.01em; }
    .nav { display: flex; gap: 20px; align-items: center; font-size: 0.9rem; color: var(--muted); }
    .nav button {
      background: none; border: none; color: inherit; cursor: pointer; font: inherit;
    }
    .nav button.active, .nav button:hover { color: var(--text); }
    .cart-btn {
      background: var(--accent);
      color: white;
      border: none;
      padding: 9px 16px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.85rem;
      cursor: pointer;
    }
    main { max-width: 1120px; margin: 0 auto; padding: 36px 24px 64px; }
    .hero {
      display: grid;
      grid-template-columns: 1.3fr 1fr;
      gap: 24px;
      padding: 32px;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: linear-gradient(135deg, #0d152d 0%, #111c3d 100%);
      margin-bottom: 32px;
    }
    .hero h1 { font-size: clamp(1.75rem, 3vw, 2.5rem); line-height: 1.15; margin-bottom: 12px; }
    .hero p { color: var(--muted); max-width: 52ch; margin-bottom: 20px; font-size: 0.95rem; }
    .hero-actions { display: flex; gap: 12px; flex-wrap: wrap; }
    .btn-primary {
      background: var(--accent); color: #fff; border: none; padding: 10px 18px;
      border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 0.9rem;
    }
    .btn-ghost {
      background: transparent; color: var(--text); border: 1px solid var(--border);
      padding: 10px 18px; border-radius: 8px; font-weight: 500; cursor: pointer; font-size: 0.9rem;
    }
    .spec-box {
      background: rgba(6, 9, 24, 0.55);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
    }
    .spec-row { display: flex; justify-content: space-between; font-size: 0.88rem; border-bottom: 1px solid rgba(148,163,184,0.12); padding-bottom: 8px; }
    .spec-row:last-child { border-bottom: none; padding-bottom: 0; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 18px;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .thumb {
      height: 128px;
      border-radius: 8px;
      background: linear-gradient(145deg, #172554, #1e1b4b);
      border: 1px solid rgba(99, 102, 241, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 600;
      color: #93c5fd;
      letter-spacing: 0.02em;
    }
    .card-meta { font-size: 0.82rem; color: var(--muted); }
    .card-foot { display: flex; align-items: center; justify-content: space-between; margin-top: auto; padding-top: 8px; }
    .price { font-weight: 700; font-variant-numeric: tabular-nums; font-size: 1.05rem; }
    .drawer {
      position: fixed; right: 0; top: 0; bottom: 0; width: 340px; max-width: 92vw;
      background: #0b1124; border-left: 1px solid var(--border); padding: 24px;
      display: none; flex-direction: column; gap: 16px; z-index: 40;
    }
    .drawer.open { display: flex; }
    .cart-item { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid rgba(148,163,184,0.14); font-size: 0.9rem; }
    @media (max-width: 768px) {
      .hero { grid-template-columns: 1fr; padding: 22px; }
      header { padding: 14px 16px; }
      .nav { display: none; }
    }
  </style>
</head>
<body>
  <header>
    <div class="brand">${title}</div>
    <nav class="nav">
      <button class="active" onclick="filterItems('all', this)">All Hardware</button>
      <button onclick="filterItems('keyboards', this)">Keyboards</button>
      <button onclick="filterItems('audio', this)">Audio</button>
      <button onclick="filterItems('docks', this)">Docks</button>
    </nav>
    <button class="cart-btn" onclick="toggleDrawer()">Cart (<span id="cartCount">0</span>)</button>
  </header>

  <main>
    <section class="hero">
      <div>
        <h1>Precision studio tools built for daily speed.</h1>
        <p>${subtitle}</p>
        <div class="hero-actions">
          <button class="btn-primary" onclick="addToCart('Kinetix 75 Pro', 189)">Add Flagship — $189</button>
          <button class="btn-ghost" onclick="toggleDrawer()">Inspect Cart</button>
        </div>
      </div>
      <div class="spec-box">
        <div class="spec-row"><span>Chassis</span><strong>CNC Anodized 6063</strong></div>
        <div class="spec-row"><span>Polling Rate</span><strong>4,000 Hz Wired</strong></div>
        <div class="spec-row"><span>Battery Endurance</span><strong>180 Hours</strong></div>
        <div class="spec-row"><span>Dispatch Window</span><strong>Ships in 24h</strong></div>
      </div>
    </section>

    <section class="grid" id="catalog"></section>
  </main>

  <aside class="drawer" id="drawer">
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <h3>Your Order</h3>
      <button class="btn-ghost" style="padding:6px 12px;" onclick="toggleDrawer()">Close</button>
    </div>
    <div id="cartItems" style="flex:1;overflow:auto;"></div>
    <div style="border-top:1px solid var(--border);padding-top:14px;">
      <div style="display:flex;justify-content:space-between;margin-bottom:14px;">
        <span style="color:var(--muted)">Subtotal</span>
        <strong id="cartTotal">$0</strong>
      </div>
      <button class="btn-primary" style="width:100%;" onclick="checkout()">Complete Demo Checkout</button>
    </div>
  </aside>

  <script>
    const products = [
      { id: 1, name: 'Kinetix 75 Pro', cat: 'keyboards', spec: 'Tactile Hall-Effect · Aluminum', price: 189 },
      { id: 2, name: 'Cobalt Studio DAC', cat: 'audio', spec: '32-bit Balanced · USB-C', price: 145 },
      { id: 3, name: 'Meridian Thunderbolt Dock', cat: 'docks', spec: '14 Ports · 96W Host Charge', price: 229 },
      { id: 4, name: 'Vector Low-Profile 65', cat: 'keyboards', spec: 'Wireless 2.4GHz · PBT Caps', price: 159 }
    ];
    let cart = [];
    let currentFilter = 'all';

    function renderCatalog() {
      const list = products.filter(p => currentFilter === 'all' || p.cat === currentFilter);
      document.getElementById('catalog').innerHTML = list.map(p => \`
        <article class="card">
          <div class="thumb">\${p.cat.toUpperCase()}</div>
          <h3>\${p.name}</h3>
          <div class="card-meta">\${p.spec}</div>
          <div class="card-foot">
            <span class="price">$\${p.price}</span>
            <button class="btn-primary" style="padding:7px 14px;" onclick="addToCart('\${p.name}', \${p.price})">Add</button>
          </div>
        </article>
      \`).join('');
    }

    function filterItems(cat, btn) {
      currentFilter = cat;
      document.querySelectorAll('.nav button').forEach(b => b.classList.remove('active'));
      if (btn) btn.classList.add('active');
      renderCatalog();
    }

    function addToCart(name, price) {
      cart.push({ name, price });
      updateCart();
    }

    function removeItem(idx) {
      cart.splice(idx, 1);
      updateCart();
    }

    function updateCart() {
      document.getElementById('cartCount').textContent = cart.length;
      const total = cart.reduce((s, i) => s + i.price, 0);
      document.getElementById('cartTotal').textContent = '$' + total;
      const el = document.getElementById('cartItems');
      if (!cart.length) {
        el.innerHTML = '<p style="color:var(--muted);font-size:0.9rem;">Your cart is empty. Add any hardware item to preview checkout.</p>';
        return;
      }
      el.innerHTML = cart.map((item, idx) => \`
        <div class="cart-item">
          <div>
            <div>\${item.name}</div>
            <div style="color:var(--muted);font-size:0.8rem;">$\${item.price}</div>
          </div>
          <button class="btn-ghost" style="padding:4px 10px;font-size:0.78rem;" onclick="removeItem(\${idx})">Remove</button>
        </div>
      \`).join('');
    }

    function toggleDrawer() {
      document.getElementById('drawer').classList.toggle('open');
    }

    function checkout() {
      if (!cart.length) return;
      const total = cart.reduce((s, i) => s + i.price, 0);
      cart = [];
      updateCart();
      document.getElementById('cartItems').innerHTML = '<p style="color:#60a5fa;font-size:0.92rem;">Demo order confirmed for $' + total + '. Thank you for testing the storefront.</p>';
    }

    renderCatalog();
    updateCart();
  </script>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    :root {
      --bg: #060918;
      --surface: #0d142b;
      --surface-alt: #121c3a;
      --border: rgba(99, 102, 241, 0.22);
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #3b82f6;
      --indigo: #6366f1;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    .topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 24px;
      border-bottom: 1px solid var(--border);
      background: #080d20;
    }
    .brand { font-weight: 700; font-size: 1rem; letter-spacing: -0.01em; }
    .controls { display: flex; gap: 10px; align-items: center; }
    select, input {
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 8px 12px;
      border-radius: 8px;
      font-size: 0.85rem;
    }
    .btn {
      background: var(--accent);
      color: #fff;
      border: none;
      padding: 8px 15px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 0.85rem;
      cursor: pointer;
    }
    .btn:hover { background: #2563eb; }
    .container { max-width: 1100px; margin: 0 auto; padding: 28px 24px; }
    .intro { margin-bottom: 24px; }
    .intro h1 { font-size: clamp(1.5rem, 2.5vw, 2.1rem); margin-bottom: 6px; }
    .intro p { color: var(--muted); font-size: 0.92rem; max-width: 68ch; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 14px;
      margin-bottom: 24px;
    }
    .kpi {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 16px 18px;
    }
    .kpi-label { font-size: 0.78rem; color: var(--muted); margin-bottom: 6px; }
    .kpi-val { font-size: 1.5rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .panel-grid {
      display: grid;
      grid-template-columns: 1.5fr 1fr;
      gap: 18px;
    }
    .panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
    }
    .panel h2 { font-size: 1rem; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 0.86rem; }
    th { text-align: left; color: var(--muted); font-weight: 500; padding: 8px 6px; border-bottom: 1px solid var(--border); }
    td { padding: 10px 6px; border-bottom: 1px solid rgba(148,163,184,0.1); font-variant-numeric: tabular-nums; }
    .bars { display: flex; align-items: flex-end; gap: 10px; height: 150px; padding-top: 12px; }
    .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; justify-content: flex-end; }
    .bar { width: 100%; background: linear-gradient(180deg, var(--accent), var(--indigo)); border-radius: 6px 6px 2px 2px; transition: height 0.25s ease; }
    .bar-lbl { font-size: 0.72rem; color: var(--muted); }
    @media (max-width: 820px) {
      .panel-grid { grid-template-columns: 1fr; }
      .topbar { flex-direction: column; align-items: flex-start; gap: 12px; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">${title}</div>
    <div class="controls">
      <select id="regionSelect" onchange="switchRegion()">
        <option value="us-east">US East · Virginia</option>
        <option value="eu-central">EU Central · Frankfurt</option>
        <option value="ap-northeast">AP Northeast · Tokyo</option>
      </select>
      <button class="btn" onclick="triggerDeploy()">Deploy Build</button>
    </div>
  </header>

  <main class="container">
    <section class="intro">
      <h1>${title}</h1>
      <p>${subtitle}</p>
    </section>

    <section class="kpis">
      <div class="kpi"><div class="kpi-label">Active Clusters</div><div class="kpi-val" id="kpiClusters">14</div></div>
      <div class="kpi"><div class="kpi-label">Monthly Throughput</div><div class="kpi-val" id="kpiRequests">2.84M</div></div>
      <div class="kpi"><div class="kpi-label">Estimated Spend</div><div class="kpi-val" id="kpiSpend">$1,420</div></div>
      <div class="kpi"><div class="kpi-label">Availability</div><div class="kpi-val">99.98%</div></div>
    </section>

    <section class="panel-grid">
      <div class="panel">
        <h2>Service Deployments</h2>
        <table>
          <thead><tr><th>Service</th><th>Region</th><th>Instances</th><th>Status</th></tr></thead>
          <tbody id="deployRows"></tbody>
        </table>
      </div>
      <div class="panel">
        <h2>7-Day Compute Load</h2>
        <div class="bars" id="loadChart"></div>
      </div>
    </section>
  </main>

  <script>
    const regionData = {
      'us-east': { clusters: 14, req: '2.84M', spend: '$1,420', bars: [48, 62, 55, 78, 84, 71, 89] },
      'eu-central': { clusters: 9, req: '1.62M', spend: '$940', bars: [35, 44, 58, 61, 52, 69, 73] },
      'ap-northeast': { clusters: 11, req: '2.19M', spend: '$1,180', bars: [52, 67, 74, 68, 91, 83, 86] }
    };

    const deployments = [
      { name: 'api-gateway', region: 'us-east', instances: 6, status: 'Nominal' },
      { name: 'auth-worker', region: 'eu-central', instances: 4, status: 'Nominal' },
      { name: 'media-encoder', region: 'ap-northeast', instances: 8, status: 'Scaling' },
      { name: 'edge-cache', region: 'us-east', instances: 12, status: 'Nominal' }
    ];

    function render() {
      const reg = document.getElementById('regionSelect').value;
      const d = regionData[reg];
      document.getElementById('kpiClusters').textContent = d.clusters;
      document.getElementById('kpiRequests').textContent = d.req;
      document.getElementById('kpiSpend').textContent = d.spend;

      const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      document.getElementById('loadChart').innerHTML = d.bars.map((val, i) => \`
        <div class="bar-col">
          <div class="bar" style="height:\${val}%"></div>
          <span class="bar-lbl">\${days[i]}</span>
        </div>
      \`).join('');

      document.getElementById('deployRows').innerHTML = deployments.map(row => \`
        <tr>
          <td><strong>\${row.name}</strong></td>
          <td style="color:var(--muted)">\${row.region}</td>
          <td>\${row.instances}</td>
          <td style="color:#60a5fa">\${row.status}</td>
        </tr>
      \`).join('');
    }

    function switchRegion() { render(); }

    function triggerDeploy() {
      const reg = document.getElementById('regionSelect').value;
      deployments.unshift({
        name: 'release-' + Math.floor(100 + Math.random() * 899),
        region: reg,
        instances: 3,
        status: 'Deployed'
      });
      if (deployments.length > 6) deployments.pop();
      render();
    }

    render();
  </script>
</body>
</html>`;
}

function buildAndroidTemplate(prompt: string): string {
  const lower = prompt.toLowerCase();
  const isFitness = /fit|workout|run|step|health|gym|water|hydration|sport/.test(lower);
  const title = escapeHtml(extractTitle(prompt, isFitness ? 'StrideFit Companion' : 'PulsePay Mobile'));
  const subtitle = escapeHtml(prompt.trim() || 'Android APK UI prototype generated in NEXORA.');

  if (isFitness) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <title>${title}</title>
  <style>
    :root {
      --bg: #070b1a;
      --card: #101833;
      --border: rgba(99, 102, 241, 0.24);
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #3b82f6;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      padding-bottom: 72px;
    }
    .app-bar {
      padding: 18px 20px 14px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #0a1024;
    }
    .app-bar h1 { font-size: 1.05rem; font-weight: 700; }
    .content { padding: 18px; display: flex; flex-direction: column; gap: 16px; max-width: 540px; width: 100%; margin: 0 auto; }
    .hero-card {
      background: linear-gradient(135deg, #172554, #1e1b4b);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 20px;
    }
    .timer-display { font-size: 2.4rem; font-weight: 700; font-variant-numeric: tabular-nums; margin: 8px 0 14px; }
    .row-btns { display: flex; gap: 10px; }
    .btn {
      flex: 1; padding: 12px; border-radius: 12px; border: none; font-weight: 600; font-size: 0.9rem; cursor: pointer;
    }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-secondary { background: rgba(255,255,255,0.1); color: #fff; }
    .stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .stat-card {
      background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 16px;
    }
    .stat-label { font-size: 0.78rem; color: var(--muted); }
    .stat-val { font-size: 1.4rem; font-weight: 700; margin: 4px 0 8px; font-variant-numeric: tabular-nums; }
    .log-list { display: flex; flex-direction: column; gap: 10px; }
    .log-item {
      background: var(--card); border: 1px solid var(--border); border-radius: 14px;
      padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; font-size: 0.9rem;
    }
    .bottom-nav {
      position: fixed; left: 0; right: 0; bottom: 0; height: 64px;
      background: #0a1024; border-top: 1px solid var(--border);
      display: flex; justify-content: space-around; align-items: center;
    }
    .nav-btn {
      background: none; border: none; color: var(--muted); font-size: 0.8rem; font-weight: 600; cursor: pointer; padding: 8px 14px;
    }
    .nav-btn.active { color: #60a5fa; }
  </style>
</head>
<body>
  <header class="app-bar">
    <h1>${title}</h1>
    <span style="font-size:0.8rem;color:var(--muted);">Android Material UI</span>
  </header>

  <main class="content">
    <p style="font-size:0.84rem;color:var(--muted);">${subtitle}</p>
    <section class="hero-card">
      <div style="font-size:0.82rem;color:#bfdbfe;">Active Interval Timer</div>
      <div class="timer-display" id="timer">00:00</div>
      <div class="row-btns">
        <button class="btn btn-primary" id="toggleBtn" onclick="toggleTimer()">Start Session</button>
        <button class="btn btn-secondary" onclick="resetTimer()">Reset</button>
      </div>
    </section>

    <section class="stat-grid">
      <div class="stat-card">
        <div class="stat-label">Water Intake</div>
        <div class="stat-val" id="waterVal">1,250 ml</div>
        <button class="btn btn-secondary" style="padding:8px;font-size:0.8rem;" onclick="addWater()">+ 250 ml</button>
      </div>
      <div class="stat-card">
        <div class="stat-label">Daily Steps</div>
        <div class="stat-val" id="stepsVal">6,420</div>
        <button class="btn btn-secondary" style="padding:8px;font-size:0.8rem;" onclick="addSteps()">+ 500 steps</button>
      </div>
    </section>

    <section>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:0.95rem;">Recent Workouts</strong>
        <button class="btn-secondary" style="border:none;padding:6px 12px;border-radius:8px;font-size:0.78rem;cursor:pointer;" onclick="logWorkout()">Log Set</button>
      </div>
      <div class="log-list" id="logs"></div>
    </section>
  </main>

  <nav class="bottom-nav">
    <button class="nav-btn active" onclick="setTab(this)">Today</button>
    <button class="nav-btn" onclick="setTab(this)">Routines</button>
    <button class="nav-btn" onclick="setTab(this)">History</button>
  </nav>

  <script>
    let seconds = 0, running = false, handle = null, water = 1250, steps = 6420;
    const workouts = [
      { title: 'Tempo Run · 5.2 km', time: '24 min' },
      { title: 'Core Mobility Circuit', time: '15 min' }
    ];

    function formatTime(s) {
      const m = String(Math.floor(s / 60)).padStart(2, '0');
      const sec = String(s % 60).padStart(2, '0');
      return m + ':' + sec;
    }

    function toggleTimer() {
      running = !running;
      document.getElementById('toggleBtn').textContent = running ? 'Pause' : 'Resume';
      if (running) {
        handle = setInterval(() => {
          seconds++;
          document.getElementById('timer').textContent = formatTime(seconds);
        }, 1000);
      } else {
        clearInterval(handle);
      }
    }

    function resetTimer() {
      running = false;
      clearInterval(handle);
      seconds = 0;
      document.getElementById('timer').textContent = '00:00';
      document.getElementById('toggleBtn').textContent = 'Start Session';
    }

    function addWater() {
      water += 250;
      document.getElementById('waterVal').textContent = water.toLocaleString() + ' ml';
    }

    function addSteps() {
      steps += 500;
      document.getElementById('stepsVal').textContent = steps.toLocaleString();
    }

    function logWorkout() {
      workouts.unshift({ title: 'Logged Interval · ' + formatTime(seconds), time: 'Just now' });
      renderLogs();
    }

    function renderLogs() {
      document.getElementById('logs').innerHTML = workouts.slice(0, 4).map(w => \`
        <div class="log-item">
          <span>\${w.title}</span>
          <span style="color:var(--muted);font-size:0.8rem;">\${w.time}</span>
        </div>
      \`).join('');
    }

    function setTab(btn) {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }

    renderLogs();
  </script>
</body>
</html>`;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <title>${title}</title>
  <style>
    :root {
      --bg: #070b1a;
      --card: #101833;
      --border: rgba(99, 102, 241, 0.24);
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #3b82f6;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
      padding-bottom: 72px;
    }
    .app-bar {
      padding: 18px 20px 14px;
      border-bottom: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #0a1024;
    }
    .app-bar h1 { font-size: 1.05rem; font-weight: 700; }
    .content { padding: 18px; display: flex; flex-direction: column; gap: 16px; max-width: 540px; margin: 0 auto; }
    .wallet-card {
      background: linear-gradient(135deg, #1d4ed8, #312e81);
      border-radius: 18px;
      padding: 22px;
      color: #fff;
    }
    .balance { font-size: 2.1rem; font-weight: 700; margin: 6px 0 14px; font-variant-numeric: tabular-nums; }
    .actions { display: flex; gap: 10px; }
    .btn {
      flex: 1; padding: 11px; border-radius: 12px; border: none; font-weight: 600; font-size: 0.88rem; cursor: pointer;
    }
    .btn-light { background: #fff; color: #0f172a; }
    .btn-ghost { background: rgba(255,255,255,0.16); color: #fff; }
    .compose {
      background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 16px;
      display: flex; flex-direction: column; gap: 10px;
    }
    input {
      background: #070b1a; border: 1px solid var(--border); color: var(--text);
      padding: 10px 12px; border-radius: 10px; font-size: 0.9rem; width: 100%;
    }
    .tx-list { display: flex; flex-direction: column; gap: 10px; }
    .tx {
      background: var(--card); border: 1px solid var(--border); border-radius: 14px;
      padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; font-size: 0.9rem;
    }
    .bottom-nav {
      position: fixed; left: 0; right: 0; bottom: 0; height: 64px;
      background: #0a1024; border-top: 1px solid var(--border);
      display: flex; justify-content: space-around; align-items: center;
    }
    .nav-btn {
      background: none; border: none; color: var(--muted); font-size: 0.8rem; font-weight: 600; cursor: pointer; padding: 8px 14px;
    }
    .nav-btn.active { color: #60a5fa; }
  </style>
</head>
<body>
  <header class="app-bar">
    <h1>${title}</h1>
    <span style="font-size:0.8rem;color:var(--muted);">Android APK Preview</span>
  </header>

  <main class="content">
    <p style="font-size:0.84rem;color:var(--muted);">${subtitle}</p>
    <section class="wallet-card">
      <div style="font-size:0.82rem;opacity:0.85;">Available Balance</div>
      <div class="balance" id="balance">$4,820.50</div>
      <div class="actions">
        <button class="btn btn-light" onclick="toggleComposer()">Send Transfer</button>
        <button class="btn btn-ghost" onclick="addDeposit()">+ Add $250</button>
      </div>
    </section>

    <section class="compose" id="composer" style="display:none;">
      <strong style="font-size:0.9rem;">Quick Transfer</strong>
      <input id="recipient" placeholder="Recipient name" value="Alex Rivera" />
      <input id="amount" type="number" placeholder="Amount USD" value="75" />
      <button class="btn" style="background:var(--accent);color:#fff;" onclick="sendMoney()">Confirm Transfer</button>
    </section>

    <section>
      <div style="font-size:0.92rem;font-weight:600;margin-bottom:10px;">Recent Activity</div>
      <div class="tx-list" id="txList"></div>
    </section>
  </main>

  <nav class="bottom-nav">
    <button class="nav-btn active" onclick="setTab(this)">Home</button>
    <button class="nav-btn" onclick="setTab(this)">Cards</button>
    <button class="nav-btn" onclick="setTab(this)">Insights</button>
  </nav>

  <script>
    let balance = 4820.50;
    const txs = [
      { title: 'Cloud Hosting', delta: -42.00, time: 'Today' },
      { title: 'Client Retainer', delta: 1200.00, time: 'Yesterday' },
      { title: 'Design Assets', delta: -29.50, time: 'Nov 26' }
    ];

    function render() {
      document.getElementById('balance').textContent = '$' + balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      document.getElementById('txList').innerHTML = txs.map(t => \`
        <div class="tx">
          <div>
            <div>\${t.title}</div>
            <div style="font-size:0.78rem;color:var(--muted);">\${t.time}</div>
          </div>
          <strong style="font-variant-numeric:tabular-nums;color:\${t.delta >= 0 ? '#60a5fa' : '#f8fafc'};">
            \${t.delta >= 0 ? '+' : '-'}$ \${Math.abs(t.delta).toFixed(2)}
          </strong>
        </div>
      \`).join('');
    }

    function toggleComposer() {
      const el = document.getElementById('composer');
      el.style.display = el.style.display === 'none' ? 'flex' : 'none';
    }

    function addDeposit() {
      balance += 250;
      txs.unshift({ title: 'Instant Top-Up', delta: 250, time: 'Just now' });
      render();
    }

    function sendMoney() {
      const name = document.getElementById('recipient').value.trim() || 'Contact';
      const amt = parseFloat(document.getElementById('amount').value) || 0;
      if (amt <= 0 || amt > balance) return;
      balance -= amt;
      txs.unshift({ title: 'Transfer · ' + name, delta: -amt, time: 'Just now' });
      toggleComposer();
      render();
    }

    function setTab(btn) {
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }

    render();
  </script>
</body>
</html>`;
}

function buildWindowsTemplate(prompt: string): string {
  const title = escapeHtml(extractTitle(prompt, 'Aether Desktop Suite'));
  const subtitle = escapeHtml(prompt.trim() || 'Windows EXE desktop application prototype generated in NEXORA.');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    :root {
      --bg: #080c1a;
      --chrome: #0d1326;
      --panel: #101832;
      --border: rgba(99, 102, 241, 0.22);
      --text: #e2e8f0;
      --muted: #94a3b8;
      --accent: #3b82f6;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: "Segoe UI", system-ui, sans-serif;
      background: var(--bg);
      color: var(--text);
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .titlebar {
      height: 38px;
      background: var(--chrome);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 14px;
      font-size: 0.82rem;
    }
    .win-controls { display: flex; gap: 14px; color: var(--muted); font-size: 0.8rem; }
    .menubar {
      height: 34px;
      background: #0a1021;
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 0 14px;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .workspace {
      flex: 1;
      display: grid;
      grid-template-columns: 220px 1fr;
      overflow: hidden;
    }
    .tree {
      background: #0a1021;
      border-right: 1px solid var(--border);
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .tree-title { font-size: 0.75rem; color: var(--muted); margin-bottom: 6px; }
    .tree-item {
      background: none; border: none; text-align: left; color: var(--muted);
      padding: 8px 10px; border-radius: 6px; cursor: pointer; font-size: 0.84rem;
    }
    .tree-item.active, .tree-item:hover { background: rgba(59, 130, 246, 0.14); color: #fff; }
    .main-pane { padding: 20px; overflow: auto; display: flex; flex-direction: column; gap: 18px; }
    .toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
    .input-row { display: flex; gap: 10px; flex: 1; max-width: 520px; }
    input {
      flex: 1; background: var(--panel); border: 1px solid var(--border); color: var(--text);
      padding: 8px 12px; border-radius: 6px; font-size: 0.86rem;
    }
    .btn {
      background: var(--accent); color: #fff; border: none; padding: 8px 14px;
      border-radius: 6px; font-weight: 600; font-size: 0.84rem; cursor: pointer;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
    .card {
      background: var(--panel); border: 1px solid var(--border); border-radius: 8px; padding: 14px;
    }
    .task-row {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 12px; background: var(--panel); border: 1px solid var(--border);
      border-radius: 6px; font-size: 0.86rem;
    }
    .statusbar {
      height: 28px;
      background: var(--chrome);
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 14px;
      font-size: 0.76rem;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 640px) {
      .workspace { grid-template-columns: 1fr; }
      .tree { display: none; }
    }
  </style>
</head>
<body>
  <div class="titlebar">
    <strong>${title}.exe</strong>
    <div class="win-controls"><span>Minimize</span><span>Maximize</span><span>Close</span></div>
  </div>
  <div class="menubar">
    <span>File</span><span>Edit</span><span>Workspace</span><span>Build</span><span>Help</span>
  </div>

  <div class="workspace">
    <aside class="tree">
      <div class="tree-title">Explorer</div>
      <button class="tree-item active" onclick="switchView('tasks', this)">Task Queue</button>
      <button class="tree-item" onclick="switchView('notes', this)">Scratchpad</button>
      <button class="tree-item" onclick="switchView('system', this)">System Metrics</button>
    </aside>

    <main class="main-pane">
      <div>
        <h2 style="font-size:1.15rem;margin-bottom:4px;">${title}</h2>
        <p style="font-size:0.84rem;color:var(--muted);">${subtitle}</p>
      </div>

      <div id="view-tasks">
        <div class="toolbar" style="margin-bottom:14px;">
          <div class="input-row">
            <input id="taskInput" placeholder="Add desktop task or build action..." />
            <button class="btn" onclick="addTask()">Add Item</button>
          </div>
        </div>
        <div id="taskList" style="display:flex;flex-direction:column;gap:8px;"></div>
      </div>

      <div id="view-notes" style="display:none;">
        <textarea id="noteBox" style="width:100%;height:220px;background:var(--panel);border:1px solid var(--border);color:var(--text);padding:14px;border-radius:8px;font-family:monospace;font-size:0.86rem;"># Desktop Release Notes\n\n- Target runtime: Windows x64\n- Local storage state persisted\n- Ready for Electron packaging</textarea>
      </div>

      <div id="view-system" style="display:none;">
        <div class="grid">
          <div class="card"><div style="color:var(--muted);font-size:0.78rem;">CPU Threads</div><div style="font-size:1.4rem;font-weight:700;margin-top:4px;">16 Logical</div></div>
          <div class="card"><div style="color:var(--muted);font-size:0.78rem;">Memory Footprint</div><div style="font-size:1.4rem;font-weight:700;margin-top:4px;">142 MB</div></div>
          <div class="card"><div style="color:var(--muted);font-size:0.78rem;">Disk Cache</div><div style="font-size:1.4rem;font-weight:700;margin-top:4px;">28.4 MB</div></div>
        </div>
      </div>
    </main>
  </div>

  <footer class="statusbar">
    <span>Target: Windows x64 Desktop</span>
    <span id="countLabel">3 items</span>
  </footer>

  <script>
    const tasks = [
      { label: 'Compile native installer manifest', done: true },
      { label: 'Verify offline SQLite local cache', done: false },
      { label: 'Export signed distribution package', done: false }
    ];

    function renderTasks() {
      document.getElementById('countLabel').textContent = tasks.length + ' items';
      document.getElementById('taskList').innerHTML = tasks.map((t, i) => \`
        <div class="task-row">
          <label style="display:flex;align-items:center;gap:10px;cursor:pointer;">
            <input type="checkbox" \${t.done ? 'checked' : ''} onchange="toggleTask(\${i})" style="width:auto;" />
            <span style="\${t.done ? 'text-decoration:line-through;color:var(--muted);' : ''}">\${t.label}</span>
          </label>
          <button style="background:none;border:none;color:var(--muted);cursor:pointer;font-size:0.8rem;" onclick="removeTask(\${i})">Remove</button>
        </div>
      \`).join('');
    }

    function addTask() {
      const inp = document.getElementById('taskInput');
      if (!inp.value.trim()) return;
      tasks.unshift({ label: inp.value.trim(), done: false });
      inp.value = '';
      renderTasks();
    }

    function toggleTask(i) { tasks[i].done = !tasks[i].done; renderTasks(); }
    function removeTask(i) { tasks.splice(i, 1); renderTasks(); }

    function switchView(name, btn) {
      ['tasks', 'notes', 'system'].forEach(v => {
        document.getElementById('view-' + v).style.display = v === name ? 'block' : 'none';
      });
      document.querySelectorAll('.tree-item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    }

    renderTasks();
  </script>
</body>
</html>`;
}

export function generateSmartTemplate(prompt: string, platform: PlatformTarget): string {
  const lower = (prompt || '').toLowerCase();
  if (
    /\b(3d|4d|5d|6d|7d|8d)\b/i.test(lower) &&
    /\b(scene|three|webgl|spatial|4k|video|record|audio|tesseract|torus)\b/i.test(lower)
  ) {
    return bundleProjectFiles(
      generateSpatialSceneProjectFiles({
        promptHint: prompt,
      })
    );
  }
  switch (platform) {
    case 'Android APK':
      return buildAndroidTemplate(prompt);
    case 'Windows EXE':
      return buildWindowsTemplate(prompt);
    case 'Website':
    default:
      return buildWebsiteTemplate(prompt);
  }
}

export function applyDemoAssistantRefinement(currentCode: string, instruction: string): {
  code: string;
  reply: string;
} {
  const lower = instruction.toLowerCase();

  if (/emerald|green|teal/.test(lower)) {
    const updated = currentCode
      .replace(/#3b82f6/gi, '#10b981')
      .replace(/#6366f1/gi, '#0d9488')
      .replace(/#1d4ed8/gi, '#047857');
    return {
      code: updated,
      reply: 'Updated the accent palette variables to emerald/teal across the active HTML document.'
    };
  }

  if (/purple|violet|magenta/.test(lower)) {
    const updated = currentCode
      .replace(/#3b82f6/gi, '#8b5cf6')
      .replace(/#1d4ed8/gi, '#6d28d9');
    return {
      code: updated,
      reply: 'Shifted primary accent colors to violet while keeping dark surface contrast intact.'
    };
  }

  if (/footer|copyright/.test(lower) && !currentCode.includes('id="nexora-added-footer"')) {
    const footerHtml = `\n  <footer id="nexora-added-footer" style="text-align:center;padding:24px;color:#94a3b8;font-size:0.82rem;border-top:1px solid rgba(99,102,241,0.2);margin-top:32px;">Built with NEXORA Software Builder</footer>\n</body>`;
    return {
      code: currentCode.replace(/<\/body>/i, () => footerHtml),
      reply: 'Added a clean footer section before the closing body tag.'
    };
  }

  if (/light|theme|toggle/.test(lower) && !currentCode.includes('id="nexora-theme-toggle"')) {
    const snippet = `\n  <button id="nexora-theme-toggle" onclick="document.body.style.filter = document.body.style.filter ? '' : 'invert(0.92) hue-rotate(180deg)'" style="position:fixed;bottom:16px;right:16px;z-index:99;padding:8px 14px;border-radius:8px;border:1px solid rgba(99,102,241,0.4);background:#0f172a;color:#f8fafc;font-size:12px;font-weight:600;cursor:pointer;">Toggle Contrast</button>\n</body>`;
    return {
      code: currentCode.replace(/<\/body>/i, () => snippet),
      reply: 'Injected an interactive contrast toggle button in the bottom-right corner of the app.'
    };
  }

  const platform: PlatformTarget = /android|apk|mobile/.test(lower)
    ? 'Android APK'
    : /windows|exe|desktop/.test(lower)
      ? 'Windows EXE'
      : 'Website';

  return {
    code: generateSmartTemplate(instruction, platform),
    reply: `Generated a new ${platform} demo template tailored to "${instruction.trim()}". Save a Gemini API key in Settings to enable unrestricted live AI synthesis.`
  };
}

export type ProjectFiles = Record<string, string>;

export function buildAppBuilderStarterFiles(params?: {
  appName?: string;
  packageId?: string;
  prompt?: string;
}): ProjectFiles {
  const appName = (params?.appName || '').trim() || 'Nexora Multi-Screen App';
  const safeAppName = escapeHtml(appName);
  const packageId = (params?.packageId || '').trim() || 'com.nexora.multiviewapp';
  const subtitle = (params?.prompt || '').trim()
    ? escapeHtml(params!.prompt!.trim().slice(0, 110))
    : 'Interactive multi-view web & Capacitor mobile-ready workspace with localStorage persistence.';

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#0f172a" />
  <title>${safeAppName}</title>
  <link rel="manifest" href="./manifest.json" />
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <div class="app-shell">
    <header class="app-header">
      <div class="brand-group">
        <div class="brand-badge" aria-hidden="true">NX</div>
        <div>
          <h1 class="brand-name">${safeAppName}</h1>
          <p class="brand-sub">${subtitle}</p>
        </div>
      </div>
      <nav class="top-nav" aria-label="Primary app screens">
        <button type="button" class="nav-btn active" data-screen="home">Home</button>
        <button type="button" class="nav-btn" data-screen="create">Create</button>
        <button type="button" class="nav-btn" data-screen="items">Items</button>
        <button type="button" class="nav-btn" data-screen="settings">Mobile &amp; App</button>
      </nav>
    </header>

    <main class="screen-stage">
      <section class="screen active" id="screen-home" aria-label="Home Overview">
        <div class="stats-grid">
          <article class="stat-card">
            <span class="stat-label">Total Items</span>
            <strong class="stat-val" id="stat-total">0</strong>
          </article>
          <article class="stat-card">
            <span class="stat-label">Completed</span>
            <strong class="stat-val" id="stat-done">0</strong>
          </article>
          <article class="stat-card">
            <span class="stat-label">Pending</span>
            <strong class="stat-val" id="stat-pending">0</strong>
          </article>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h2>Recent Activity</h2>
            <button type="button" class="btn-primary" id="quick-go-create">+ New Item</button>
          </div>
          <div id="home-recent-list" class="card-list"></div>
        </div>
      </section>

      <section class="screen" id="screen-create" aria-label="Create Item Screen">
        <form id="item-form" class="panel form-stack">
          <h2>Create New Entry</h2>
          <label class="field">
            <span>Title</span>
            <input type="text" id="item-title" required placeholder="e.g. Launch mobile beta" />
          </label>
          <label class="field">
            <span>Category</span>
            <select id="item-category">
              <option value="Feature">Feature</option>
              <option value="Task">Task</option>
              <option value="Design">Design</option>
              <option value="Release">Release</option>
            </select>
          </label>
          <label class="field">
            <span>Notes</span>
            <textarea id="item-notes" rows="3" placeholder="Optional details..."></textarea>
          </label>
          <div class="form-actions">
            <button type="submit" class="btn-primary">Save Entry</button>
            <span id="form-feedback" class="feedback-text" role="status"></span>
          </div>
        </form>
      </section>

      <section class="screen" id="screen-items" aria-label="Items Directory">
        <div class="panel">
          <div class="toolbar-row">
            <input type="search" id="item-search" placeholder="Search items..." aria-label="Search items" />
            <select id="item-filter" aria-label="Filter items">
              <option value="all">All Status</option>
              <option value="open">Pending</option>
              <option value="done">Completed</option>
            </select>
          </div>
          <div id="items-directory-list" class="card-list"></div>
        </div>
      </section>

      <section class="screen" id="screen-settings" aria-label="Mobile & Capacitor Readiness">
        <div class="panel form-stack">
          <h2>App &amp; Capacitor Config</h2>
          <p class="muted">
            Includes responsive mobile-first layout, offline <code>localStorage</code> persistence, PWA <code>manifest.json</code>, and <code>capacitor.config.json</code> for native mobile wrapping.
          </p>
          <div class="meta-box">
            <div><strong>App Name:</strong> ${safeAppName}</div>
            <div><strong>Package ID:</strong> <code>${escapeHtml(packageId)}</code></div>
            <div><strong>Web Dir:</strong> <code>www</code></div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn-secondary" id="reset-demo-items">Restore Sample Data</button>
          </div>
        </div>
      </section>
    </main>

    <nav class="mobile-bottom-nav" aria-label="Mobile bottom navigation">
      <button type="button" class="nav-btn active" data-screen="home">Home</button>
      <button type="button" class="nav-btn" data-screen="create">Create</button>
      <button type="button" class="nav-btn" data-screen="items">Items</button>
      <button type="button" class="nav-btn" data-screen="settings">App</button>
    </nav>
  </div>
  <script src="./script.js"></script>
</body>
</html>
`;

  const styleCss = `:root {
  --bg: #070b18;
  --surface: #0f172a;
  --surface-2: #16203a;
  --border: rgba(99, 102, 241, 0.25);
  --text: #f8fafc;
  --muted: #94a3b8;
  --accent: #3b82f6;
  --emerald: #10b981;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.app-shell {
  min-height: 100vh;
  max-width: 960px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  padding-bottom: 72px;
}
.app-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
}
.brand-group { display: flex; align-items: center; gap: 12px; }
.brand-badge {
  width: 38px; height: 38px; border-radius: 10px;
  background: linear-gradient(135deg, #2563eb, #0ea5e9);
  display: grid; place-items: center; font-weight: 700; font-size: 14px;
}
.brand-name { margin: 0; font-size: 16px; }
.brand-sub { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
.top-nav { display: flex; gap: 6px; flex-wrap: wrap; }
.nav-btn {
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--muted);
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  min-height: 38px;
}
.nav-btn.active { background: var(--accent); color: #fff; border-color: var(--accent); }
.screen-stage { flex: 1; padding: 18px 20px; }
.screen { display: none; }
.screen.active { display: block; }
.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
}
.stat-card, .panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 16px;
}
.stat-label { display: block; font-size: 12px; color: var(--muted); }
.stat-val { display: block; font-size: 24px; margin-top: 6px; }
.panel-head, .toolbar-row {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px;
}
.panel-head h2, .panel h2 { margin: 0; font-size: 15px; }
.card-list { display: grid; gap: 10px; }
.item-card {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 12px; border-radius: 10px; background: var(--surface-2); border: 1px solid var(--border);
}
.item-card.done .item-title { text-decoration: line-through; color: var(--muted); }
.item-meta { font-size: 12px; color: var(--muted); margin-top: 3px; }
.form-stack { display: flex; flex-direction: column; gap: 12px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--muted); }
input, select, textarea {
  width: 100%; background: var(--bg); color: var(--text);
  border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; font-size: 13px;
}
.btn-primary, .btn-secondary, .btn-mini {
  border: none; border-radius: 8px; padding: 9px 14px; font-size: 12px; font-weight: 600; cursor: pointer;
}
.btn-primary { background: var(--accent); color: #fff; }
.btn-secondary { background: var(--surface-2); color: var(--text); border: 1px solid var(--border); }
.btn-mini { padding: 6px 10px; background: #1e293b; color: #e2e8f0; }
.form-actions { display: flex; align-items: center; gap: 12px; }
.feedback-text { font-size: 12px; color: var(--emerald); }
.muted { font-size: 13px; color: var(--muted); line-height: 1.5; }
.meta-box {
  background: var(--bg); border: 1px solid var(--border); border-radius: 10px;
  padding: 12px; font-size: 12px; display: grid; gap: 6px;
}
.mobile-bottom-nav { display: none; }
@media (max-width: 680px) {
  .top-nav { display: none; }
  .stats-grid { grid-template-columns: 1fr; }
  .mobile-bottom-nav {
    position: fixed; left: 0; right: 0; bottom: 0;
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
    padding: 8px 10px; background: var(--surface); border-top: 1px solid var(--border);
  }
}
`;

  const scriptJs = `const STORAGE_KEY = 'nexora_app_builder_items_v1';

const DEFAULT_ITEMS = [
  { id: '1', title: 'Configure responsive multi-screen navigation', category: 'Feature', notes: 'Works on web & mobile viewports', done: true },
  { id: '2', title: 'Review manifest.json & capacitor.config.json', category: 'Release', notes: 'Ready for Capacitor mobile wrapping', done: false }
];

const state = {
  screen: 'home',
  search: '',
  filter: 'all',
  items: loadItems()
};

function loadItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return DEFAULT_ITEMS.slice();
}

function saveItems() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
  } catch (_) {}
}

function setScreen(next) {
  state.screen = next;
  document.querySelectorAll('.screen').forEach((el) => {
    el.classList.toggle('active', el.id === 'screen-' + next);
  });
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.screen === next);
  });
}

function escapeText(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function renderCard(item) {
  return \`
    <div class="item-card \${item.done ? 'done' : ''}">
      <div>
        <div class="item-title"><strong>\${escapeText(item.title)}</strong></div>
        <div class="item-meta">\${escapeText(item.category)}\${item.notes ? ' · ' + escapeText(item.notes) : ''}</div>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" class="btn-mini" data-toggle="\${escapeText(item.id)}">\${item.done ? 'Reopen' : 'Done'}</button>
        <button type="button" class="btn-mini" data-delete="\${escapeText(item.id)}">Remove</button>
      </div>
    </div>\`;
}

function render() {
  const total = state.items.length;
  const done = state.items.filter((i) => i.done).length;
  document.getElementById('stat-total').textContent = String(total);
  document.getElementById('stat-done').textContent = String(done);
  document.getElementById('stat-pending').textContent = String(total - done);

  const recentEl = document.getElementById('home-recent-list');
  recentEl.innerHTML = state.items.length
    ? state.items.slice(0, 4).map(renderCard).join('')
    : '<p class="muted">No items yet. Tap Create to add one.</p>';

  const q = state.search.trim().toLowerCase();
  const filtered = state.items.filter((item) => {
    if (state.filter === 'done' && !item.done) return false;
    if (state.filter === 'open' && item.done) return false;
    if (q && !item.title.toLowerCase().includes(q) && !item.category.toLowerCase().includes(q)) return false;
    return true;
  });

  const dirEl = document.getElementById('items-directory-list');
  dirEl.innerHTML = filtered.length
    ? filtered.map(renderCard).join('')
    : '<p class="muted">No matching items found.</p>';
}

document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => setScreen(btn.dataset.screen));
});

document.getElementById('quick-go-create').addEventListener('click', () => setScreen('create'));

document.getElementById('item-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const titleEl = document.getElementById('item-title');
  const catEl = document.getElementById('item-category');
  const notesEl = document.getElementById('item-notes');
  const title = titleEl.value.trim();
  if (!title) return;
  state.items.unshift({
    id: String(Date.now()),
    title,
    category: catEl.value,
    notes: notesEl.value.trim(),
    done: false
  });
  saveItems();
  titleEl.value = '';
  notesEl.value = '';
  document.getElementById('form-feedback').textContent = 'Saved to workspace!';
  render();
  setTimeout(() => { document.getElementById('form-feedback').textContent = ''; }, 2500);
});

document.getElementById('item-search').addEventListener('input', (e) => {
  state.search = e.target.value;
  render();
});

document.getElementById('item-filter').addEventListener('change', (e) => {
  state.filter = e.target.value;
  render();
});

document.getElementById('reset-demo-items').addEventListener('click', () => {
  state.items = DEFAULT_ITEMS.slice();
  saveItems();
  render();
});

document.body.addEventListener('click', (e) => {
  const toggleId = e.target?.dataset?.toggle;
  if (toggleId) {
    state.items = state.items.map((item) => item.id === toggleId ? { ...item, done: !item.done } : item);
    saveItems();
    render();
    return;
  }
  const delId = e.target?.dataset?.delete;
  if (delId) {
    state.items = state.items.filter((item) => item.id !== delId);
    saveItems();
    render();
  }
});

render();
`;

  const manifestJson = JSON.stringify(
    {
      name: appName,
      short_name: appName.slice(0, 16),
      start_url: './index.html',
      scope: './',
      display: 'standalone',
      background_color: '#070b18',
      theme_color: '#0f172a',
    },
    null,
    2
  );

  const capacitorConfigJson = JSON.stringify(
    {
      appId: packageId,
      appName,
      webDir: 'www',
      bundledWebRuntime: false,
      android: {
        allowMixedContent: true,
      },
    },
    null,
    2
  );

  return {
    'index.html': indexHtml,
    'style.css': styleCss,
    'script.js': scriptJs,
    'manifest.json': manifestJson,
    'capacitor.config.json': capacitorConfigJson,
  };
}

export function getDefaultDataEntryProjectFiles(): ProjectFiles {
  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Data Entry Studio</title>
  <link rel="manifest" href="./manifest.json" />
  <link rel="stylesheet" href="./style.css" />
</head>
<body>
  <header class="topbar">
    <div class="brand-wrap">
      <div class="brand-mark" aria-hidden="true">DE</div>
      <div>
        <h1 class="brand-title">Data Entry Studio</h1>
        <p class="brand-sub">Persistent records ledger with instant CSV, JSON, HTML &amp; ZIP export</p>
      </div>
    </div>

    <div class="app-export-actions">
      <button type="button" id="downloadAppHtmlBtn" class="btn btn-secondary">
        Download App HTML
      </button>
      <button type="button" id="downloadAppZipBtn" class="btn btn-primary">
        Download Project ZIP
      </button>
    </div>
  </header>

  <main class="container">
    <section class="kpis" aria-label="Record Summary">
      <div class="kpi-card">
        <span class="kpi-label">Total Records</span>
        <strong class="kpi-value" id="kpiTotal">0</strong>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Active Entries</span>
        <strong class="kpi-value text-emerald" id="kpiActive">0</strong>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Pending Review</span>
        <strong class="kpi-value text-amber" id="kpiPending">0</strong>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Total Amount</span>
        <strong class="kpi-value text-blue" id="kpiAmount">$0.00</strong>
      </div>
    </section>

    <div id="statusBanner" class="status-banner hidden" role="status" aria-live="polite">
      <span id="statusMessage"></span>
      <div class="status-actions">
        <button type="button" id="undoDeleteBtn" class="btn-inline hidden">Undo</button>
        <button type="button" id="dismissBannerBtn" class="btn-inline-muted" aria-label="Dismiss message">Close</button>
      </div>
    </div>

    <section class="workspace-grid">
      <!-- Left: Add / Edit Record Form -->
      <article class="panel form-panel">
        <div class="panel-header">
          <div>
            <h2 id="formHeading">Add New Record</h2>
            <p class="panel-sub" id="formSubtext">Saved automatically to browser localStorage</p>
          </div>
          <span id="editingBadge" class="badge badge-editing hidden">Editing</span>
        </div>

        <form id="recordForm" class="record-form">
          <div class="field-group">
            <label for="fieldName">Full Name *</label>
            <input
              id="fieldName"
              type="text"
              required
              maxlength="80"
              placeholder="e.g. Elena Rostova"
            />
          </div>

          <div class="field-group">
            <label for="fieldEmail">Email Address *</label>
            <input
              id="fieldEmail"
              type="email"
              required
              maxlength="120"
              placeholder="e.g. elena@company.com"
            />
          </div>

          <div class="field-row">
            <div class="field-group">
              <label for="fieldCategory">Department / Category</label>
              <select id="fieldCategory">
                <option value="Operations">Operations</option>
                <option value="Finance">Finance</option>
                <option value="Sales">Sales</option>
                <option value="Engineering">Engineering</option>
                <option value="Support">Support</option>
                <option value="HR">HR</option>
              </select>
            </div>

            <div class="field-group">
              <label for="fieldStatus">Status</label>
              <select id="fieldStatus">
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Completed">Completed</option>
                <option value="Archived">Archived</option>
              </select>
            </div>
          </div>

          <div class="field-row">
            <div class="field-group">
              <label for="fieldAmount">Amount ($)</label>
              <input
                id="fieldAmount"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
              />
            </div>

            <div class="field-group">
              <label for="fieldDate">Entry Date</label>
              <input id="fieldDate" type="date" required />
            </div>
          </div>

          <div class="field-group">
            <label for="fieldNotes">Notes</label>
            <textarea
              id="fieldNotes"
              rows="3"
              maxlength="400"
              placeholder="Optional reference details, invoice #, or remarks..."
            ></textarea>
          </div>

          <div class="form-actions">
            <button type="submit" id="submitBtn" class="btn btn-primary full-width">
              Add Record
            </button>
            <button type="button" id="cancelEditBtn" class="btn btn-ghost hidden">
              Cancel
            </button>
          </div>
        </form>
      </article>

      <!-- Right: Search, Filter, Download & Records Table -->
      <article class="panel table-panel">
        <div class="panel-header table-header">
          <div>
            <h2>Records Directory</h2>
            <p class="panel-sub" id="recordsCountLabel">Showing 0 records</p>
          </div>

          <div class="data-download-actions">
            <button type="button" id="downloadCsvBtn" class="btn btn-emerald">
              Download CSV
            </button>
            <button type="button" id="downloadJsonBtn" class="btn btn-indigo">
              Download JSON
            </button>
            <button type="button" id="restoreSamplesBtn" class="btn btn-ghost">
              Restore Sample
            </button>
            <button type="button" id="clearAllBtn" class="btn btn-danger-ghost">
              Clear All
            </button>
          </div>
        </div>

        <div class="filter-bar">
          <input
            id="searchInput"
            type="search"
            placeholder="Search by ID, name, email, category, or notes..."
            aria-label="Search records"
          />
          <select id="categoryFilter" aria-label="Filter by category">
            <option value="ALL">All Categories</option>
            <option value="Operations">Operations</option>
            <option value="Finance">Finance</option>
            <option value="Sales">Sales</option>
            <option value="Engineering">Engineering</option>
            <option value="Support">Support</option>
            <option value="HR">HR</option>
          </select>
          <select id="statusFilter" aria-label="Filter by status">
            <option value="ALL">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Pending">Pending</option>
            <option value="Completed">Completed</option>
            <option value="Archived">Archived</option>
          </select>
        </div>

        <div class="table-scroll">
          <table class="records-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Contact</th>
                <th>Category</th>
                <th>Status</th>
                <th class="num">Amount</th>
                <th>Date</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody id="recordsTableBody"></tbody>
          </table>
        </div>

        <div id="emptyState" class="empty-state hidden">
          <p>No matching records found. Add a new entry on the left or clear your search filter.</p>
        </div>
      </article>
    </section>
  </main>

  <script src="./script.js"></script>
</body>
</html>`;

  const styleCss = `:root {
  --bg: #060918;
  --surface: #0d142b;
  --surface-alt: #131d3d;
  --input-bg: #080d22;
  --border: rgba(99, 102, 241, 0.24);
  --text: #f1f5f9;
  --muted: #94a3b8;
  --blue: #3b82f6;
  --indigo: #6366f1;
  --emerald: #10b981;
  --amber: #f59e0b;
  --rose: #f43f5e;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.5;
  min-height: 100vh;
}

.hidden {
  display: none !important;
}

.topbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 24px;
  background: rgba(8, 13, 34, 0.94);
  border-bottom: 1px solid var(--border);
  position: sticky;
  top: 0;
  backdrop-filter: blur(10px);
  z-index: 20;
}

.brand-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-mark {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--blue), var(--indigo));
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 0.9rem;
  color: #fff;
  flex-shrink: 0;
}

.brand-title {
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.brand-sub {
  font-size: 0.78rem;
  color: var(--muted);
}

.app-export-actions,
.data-download-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.container {
  max-width: 1280px;
  margin: 0 auto;
  padding: 22px 20px 44px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}

.kpi-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-label {
  font-size: 0.75rem;
  color: var(--muted);
}

.kpi-value {
  font-size: 1.4rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.text-emerald { color: #34d399; }
.text-amber { color: #fbbf24; }
.text-blue { color: #60a5fa; }

.status-banner {
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(16, 185, 129, 0.35);
  color: #a7f3d0;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 0.84rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.status-banner.error {
  background: rgba(244, 63, 94, 0.14);
  border-color: rgba(244, 63, 94, 0.35);
  color: #fecdd3;
}

.status-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.workspace-grid {
  display: grid;
  grid-template-columns: minmax(290px, 370px) minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.panel-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.panel-header h2 {
  font-size: 0.98rem;
  font-weight: 700;
}

.panel-sub {
  font-size: 0.76rem;
  color: var(--muted);
  margin-top: 2px;
}

.record-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field-group label {
  font-size: 0.76rem;
  color: #cbd5e1;
  font-weight: 500;
}

input,
select,
textarea {
  width: 100%;
  background: var(--input-bg);
  border: 1px solid var(--border);
  color: var(--text);
  border-radius: 8px;
  padding: 8px 11px;
  font-size: 0.84rem;
  font-family: inherit;
}

input:focus,
select:focus,
textarea:focus {
  outline: none;
  border-color: var(--blue);
}

.form-actions {
  display: flex;
  gap: 8px;
  padding-top: 4px;
}

.btn {
  border: none;
  border-radius: 8px;
  padding: 8px 13px;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
  white-space: nowrap;
}

.btn.full-width {
  flex: 1;
}

.btn-primary {
  background: var(--blue);
  color: #fff;
}
.btn-primary:hover { background: #2563eb; }

.btn-secondary {
  background: var(--surface-alt);
  color: var(--text);
  border: 1px solid var(--border);
}
.btn-secondary:hover { background: #1a2854; }

.btn-emerald {
  background: #059669;
  color: #fff;
}
.btn-emerald:hover { background: #10b981; }

.btn-indigo {
  background: #4f46e5;
  color: #fff;
}
.btn-indigo:hover { background: #6366f1; }

.btn-ghost {
  background: transparent;
  color: #cbd5e1;
  border: 1px solid var(--border);
}
.btn-ghost:hover {
  background: var(--surface-alt);
  color: #fff;
}

.btn-danger-ghost {
  background: transparent;
  color: #fda4af;
  border: 1px solid rgba(244, 63, 94, 0.3);
}
.btn-danger-ghost:hover {
  background: rgba(244, 63, 94, 0.14);
}

.btn-inline {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 6px;
  padding: 3px 9px;
  font-size: 0.75rem;
  font-weight: 600;
  cursor: pointer;
}

.btn-inline-muted {
  background: transparent;
  color: inherit;
  border: none;
  font-size: 0.75rem;
  cursor: pointer;
  opacity: 0.85;
}

.filter-bar {
  display: grid;
  grid-template-columns: minmax(140px, 1fr) 150px 140px;
  gap: 8px;
}

.table-scroll {
  overflow-x: auto;
  border: 1px solid rgba(99, 102, 241, 0.16);
  border-radius: 10px;
  background: var(--input-bg);
}

.records-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.82rem;
}

.records-table th {
  text-align: left;
  padding: 10px 12px;
  font-size: 0.74rem;
  font-weight: 600;
  color: var(--muted);
  background: rgba(19, 29, 61, 0.65);
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
}

.records-table td {
  padding: 10px 12px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.1);
  vertical-align: middle;
}

.records-table tr:last-child td {
  border-bottom: none;
}

.records-table tr.row-editing {
  background: rgba(59, 130, 246, 0.1);
}

.num {
  text-align: right !important;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.76rem;
  color: #93c5fd;
  white-space: nowrap;
}

.contact-name {
  font-weight: 600;
  color: #fff;
}

.contact-email {
  font-size: 0.74rem;
  color: var(--muted);
}

.contact-notes {
  font-size: 0.72rem;
  color: #cbd5e1;
  margin-top: 2px;
  opacity: 0.85;
}

.badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
}

.badge-editing {
  background: rgba(59, 130, 246, 0.2);
  border: 1px solid rgba(59, 130, 246, 0.45);
  color: #93c5fd;
}

.status-Active {
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
  border: 1px solid rgba(16, 185, 129, 0.35);
}

.status-Pending {
  background: rgba(245, 158, 11, 0.16);
  color: #fcd34d;
  border: 1px solid rgba(245, 158, 11, 0.35);
}

.status-Completed {
  background: rgba(59, 130, 246, 0.16);
  color: #93c5fd;
  border: 1px solid rgba(59, 130, 246, 0.35);
}

.status-Archived {
  background: rgba(148, 163, 184, 0.14);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.28);
}

.actions-col {
  text-align: right !important;
  white-space: nowrap;
}

.row-actions {
  display: inline-flex;
  gap: 6px;
}

.btn-row {
  padding: 4px 9px;
  font-size: 0.74rem;
  font-weight: 600;
  border-radius: 6px;
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--surface);
  color: #e2e8f0;
}

.btn-row:hover {
  background: var(--blue);
  border-color: var(--blue);
  color: #fff;
}

.btn-row-del {
  border-color: rgba(244, 63, 94, 0.3);
  color: #fda4af;
}

.btn-row-del:hover {
  background: var(--rose);
  border-color: var(--rose);
  color: #fff;
}

.empty-state {
  padding: 28px 16px;
  text-align: center;
  font-size: 0.84rem;
  color: var(--muted);
  border: 1px dashed var(--border);
  border-radius: 10px;
}

@media (max-width: 920px) {
  .workspace-grid {
    grid-template-columns: 1fr;
  }
  .filter-bar {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 540px) {
  .topbar {
    padding: 14px 16px;
  }
  .container {
    padding: 16px 14px 36px;
  }
  .field-row {
    grid-template-columns: 1fr;
  }
  .status-banner {
    flex-wrap: wrap;
  }
}
`;

  const scriptJs = `(function () {
  var STORAGE_KEY = 'nexora_data_entry_records_v1';

  var SAMPLE_RECORDS = [
    {
      id: 'REC-1001',
      name: 'Elena Rostova',
      email: 'elena.rostova@northstar.io',
      category: 'Operations',
      status: 'Active',
      amount: 2450.0,
      date: '2026-02-18',
      notes: 'Q1 regional logistics onboarding batch',
      updatedAt: '2026-02-18T10:15:00.000Z'
    },
    {
      id: 'REC-1002',
      name: 'Marcus Vance',
      email: 'm.vance@vertexlabs.co',
      category: 'Finance',
      status: 'Pending',
      amount: 1280.5,
      date: '2026-02-20',
      notes: 'Awaiting invoice verification #INV-409',
      updatedAt: '2026-02-20T14:30:00.000Z'
    },
    {
      id: 'REC-1003',
      name: 'Priya Nair',
      email: 'priya.nair@cloudscale.dev',
      category: 'Engineering',
      status: 'Completed',
      amount: 4900.0,
      date: '2026-02-22',
      notes: 'Annual infrastructure license renewal',
      updatedAt: '2026-02-22T09:05:00.000Z'
    },
    {
      id: 'REC-1004',
      name: 'Daniel Kim',
      email: 'dkim@meridianhq.com',
      category: 'Sales',
      status: 'Active',
      amount: 1750.0,
      date: '2026-02-24',
      notes: 'Enterprise workspace pilot agreement',
      updatedAt: '2026-02-24T16:40:00.000Z'
    }
  ];

  var records = [];
  var editingId = null;
  var undoSnapshot = null;
  var clearConfirmPending = false;
  var clearConfirmTimer = null;
  var storageRestrictedInSandbox = false;

  var els = {
    form: document.getElementById('recordForm'),
    formHeading: document.getElementById('formHeading'),
    formSubtext: document.getElementById('formSubtext'),
    editingBadge: document.getElementById('editingBadge'),
    fieldName: document.getElementById('fieldName'),
    fieldEmail: document.getElementById('fieldEmail'),
    fieldCategory: document.getElementById('fieldCategory'),
    fieldStatus: document.getElementById('fieldStatus'),
    fieldAmount: document.getElementById('fieldAmount'),
    fieldDate: document.getElementById('fieldDate'),
    fieldNotes: document.getElementById('fieldNotes'),
    submitBtn: document.getElementById('submitBtn'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),
    searchInput: document.getElementById('searchInput'),
    categoryFilter: document.getElementById('categoryFilter'),
    statusFilter: document.getElementById('statusFilter'),
    tableBody: document.getElementById('recordsTableBody'),
    emptyState: document.getElementById('emptyState'),
    recordsCountLabel: document.getElementById('recordsCountLabel'),
    kpiTotal: document.getElementById('kpiTotal'),
    kpiActive: document.getElementById('kpiActive'),
    kpiPending: document.getElementById('kpiPending'),
    kpiAmount: document.getElementById('kpiAmount'),
    statusBanner: document.getElementById('statusBanner'),
    statusMessage: document.getElementById('statusMessage'),
    undoDeleteBtn: document.getElementById('undoDeleteBtn'),
    dismissBannerBtn: document.getElementById('dismissBannerBtn'),
    downloadCsvBtn: document.getElementById('downloadCsvBtn'),
    downloadJsonBtn: document.getElementById('downloadJsonBtn'),
    restoreSamplesBtn: document.getElementById('restoreSamplesBtn'),
    clearAllBtn: document.getElementById('clearAllBtn'),
    downloadAppHtmlBtn: document.getElementById('downloadAppHtmlBtn'),
    downloadAppZipBtn: document.getElementById('downloadAppZipBtn')
  };

  function todayIsoDate() {
    return new Date().toISOString().slice(0, 10);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(num) {
    var val = Number(num) || 0;
    return '$' + val.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function loadRecordsFromStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        records = SAMPLE_RECORDS.slice();
        saveRecordsToStorage();
        return;
      }
      var parsed = JSON.parse(raw);
      records = Array.isArray(parsed) ? parsed : SAMPLE_RECORDS.slice();
    } catch (_err) {
      storageRestrictedInSandbox = true;
      records = SAMPLE_RECORDS.slice();
    }
  }

  function saveRecordsToStorage() {
    if (storageRestrictedInSandbox) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch (err) {
      var isQuota =
        err &&
        (err.name === 'QuotaExceededError' ||
          err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
          err.code === 22 ||
          err.code === 1014);
      if (isQuota) {
        showBanner(
          'Browser storage quota exceeded — export CSV/JSON or delete old records to prevent data loss.',
          true,
          false
        );
      } else {
        storageRestrictedInSandbox = true;
        showBanner(
          'Browser localStorage is unavailable in this view; changes apply to this session only.',
          true,
          false
        );
      }
    }
  }

  function showBanner(message, isError, allowUndo) {
    if (!els.statusBanner || !els.statusMessage) return;
    els.statusMessage.textContent = message;
    els.statusBanner.classList.remove('hidden', 'error');
    if (isError) {
      els.statusBanner.classList.add('error');
    }
    if (els.undoDeleteBtn) {
      if (allowUndo && undoSnapshot) {
        els.undoDeleteBtn.classList.remove('hidden');
      } else {
        els.undoDeleteBtn.classList.add('hidden');
      }
    }
  }

  function hideBanner() {
    if (!els.statusBanner) return;
    els.statusBanner.classList.add('hidden');
    undoSnapshot = null;
  }

  function generateNextId() {
    var maxNum = 1000;
    for (var i = 0; i < records.length; i++) {
      var match = /^REC-(\\d+)$/i.exec(String(records[i].id || ''));
      if (match) {
        var n = parseInt(match[1], 10);
        if (n > maxNum) maxNum = n;
      }
    }
    return 'REC-' + (maxNum + 1);
  }

  function resetFormToCreateMode() {
    editingId = null;
    if (els.form) els.form.reset();
    if (els.fieldDate) els.fieldDate.value = todayIsoDate();
    if (els.formHeading) els.formHeading.textContent = 'Add New Record';
    if (els.formSubtext) els.formSubtext.textContent = 'Saved automatically to browser localStorage';
    if (els.submitBtn) els.submitBtn.textContent = 'Add Record';
    if (els.editingBadge) els.editingBadge.classList.add('hidden');
    if (els.cancelEditBtn) els.cancelEditBtn.classList.add('hidden');
    renderTable();
  }

  function getFilteredRecords() {
    var query = (els.searchInput ? els.searchInput.value : '').trim().toLowerCase();
    var cat = els.categoryFilter ? els.categoryFilter.value : 'ALL';
    var st = els.statusFilter ? els.statusFilter.value : 'ALL';

    return records.filter(function (rec) {
      if (cat !== 'ALL' && rec.category !== cat) return false;
      if (st !== 'ALL' && rec.status !== st) return false;
      if (!query) return true;
      var haystack = [
        rec.id,
        rec.name,
        rec.email,
        rec.category,
        rec.status,
        rec.date,
        rec.notes
      ]
        .join(' ')
        .toLowerCase();
      return haystack.indexOf(query) !== -1;
    });
  }

  function updateKpis() {
    var total = records.length;
    var activeCount = 0;
    var pendingCount = 0;
    var totalValue = 0;

    for (var i = 0; i < records.length; i++) {
      var rec = records[i];
      if (rec.status === 'Active') activeCount++;
      if (rec.status === 'Pending') pendingCount++;
      totalValue += Number(rec.amount) || 0;
    }

    if (els.kpiTotal) els.kpiTotal.textContent = String(total);
    if (els.kpiActive) els.kpiActive.textContent = String(activeCount);
    if (els.kpiPending) els.kpiPending.textContent = String(pendingCount);
    if (els.kpiAmount) els.kpiAmount.textContent = formatMoney(totalValue);
  }

  function renderTable() {
    if (!els.tableBody) return;
    updateKpis();

    var filtered = getFilteredRecords();
    if (els.recordsCountLabel) {
      els.recordsCountLabel.textContent =
        filtered.length === records.length
          ? 'Showing ' + records.length + ' record' + (records.length === 1 ? '' : 's')
          : 'Showing ' + filtered.length + ' of ' + records.length + ' records';
    }

    if (filtered.length === 0) {
      els.tableBody.innerHTML = '';
      if (els.emptyState) els.emptyState.classList.remove('hidden');
      return;
    }

    if (els.emptyState) els.emptyState.classList.add('hidden');

    els.tableBody.innerHTML = filtered
      .map(function (rec) {
        var isEditing = editingId === rec.id;
        var notesHtml = rec.notes
          ? '<div class="contact-notes">' + escapeHtml(rec.notes) + '</div>'
          : '';
        return (
          '<tr class="' + (isEditing ? 'row-editing' : '') + '">' +
          '<td class="mono">' + escapeHtml(rec.id) + '</td>' +
          '<td>' +
          '<div class="contact-name">' + escapeHtml(rec.name) + '</div>' +
          '<div class="contact-email">' + escapeHtml(rec.email) + '</div>' +
          notesHtml +
          '</td>' +
          '<td>' + escapeHtml(rec.category) + '</td>' +
          '<td><span class="badge status-' + escapeHtml(rec.status) + '">' + escapeHtml(rec.status) + '</span></td>' +
          '<td class="num">' + formatMoney(rec.amount) + '</td>' +
          '<td class="mono">' + escapeHtml(rec.date) + '</td>' +
          '<td class="actions-col">' +
          '<div class="row-actions">' +
          '<button type="button" class="btn-row" data-action="edit" data-id="' + escapeHtml(rec.id) + '">Edit</button>' +
          '<button type="button" class="btn-row btn-row-del" data-action="delete" data-id="' + escapeHtml(rec.id) + '">Delete</button>' +
          '</div>' +
          '</td>' +
          '</tr>'
        );
      })
      .join('');
  }

  function startEditingRecord(id) {
    var target = null;
    for (var i = 0; i < records.length; i++) {
      if (records[i].id === id) {
        target = records[i];
        break;
      }
    }
    if (!target) return;

    editingId = target.id;
    els.fieldName.value = target.name || '';
    els.fieldEmail.value = target.email || '';
    els.fieldCategory.value = target.category || 'Operations';
    els.fieldStatus.value = target.status || 'Active';
    els.fieldAmount.value = target.amount != null ? String(target.amount) : '';
    els.fieldDate.value = target.date || todayIsoDate();
    els.fieldNotes.value = target.notes || '';

    els.formHeading.textContent = 'Edit Record (' + target.id + ')';
    els.formSubtext.textContent = 'Update fields below and click Save Changes';
    els.submitBtn.textContent = 'Save Changes';
    els.editingBadge.classList.remove('hidden');
    els.cancelEditBtn.classList.remove('hidden');
    renderTable();
    els.fieldName.focus();
  }

  function deleteRecordById(id) {
    var idx = -1;
    for (var i = 0; i < records.length; i++) {
      if (records[i].id === id) {
        idx = i;
        break;
      }
    }
    if (idx === -1) return;

    undoSnapshot = records.slice();
    var removed = records[idx];
    records.splice(idx, 1);
    if (editingId === id) {
      resetFormToCreateMode();
    }
    saveRecordsToStorage();
    renderTable();
    showBanner('Deleted record ' + removed.id + ' (' + removed.name + ').', false, true);
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    var name = els.fieldName.value.trim();
    var email = els.fieldEmail.value.trim();
    var category = els.fieldCategory.value || 'Operations';
    var status = els.fieldStatus.value || 'Active';
    var amountRaw = parseFloat(els.fieldAmount.value);
    var amount = isNaN(amountRaw) || amountRaw < 0 ? 0 : Math.round(amountRaw * 100) / 100;
    var date = els.fieldDate.value || todayIsoDate();
    var notes = els.fieldNotes.value.trim();

    if (!name || !email) {
      showBanner('Please enter both Full Name and Email Address.', true, false);
      return;
    }

    if (editingId) {
      for (var i = 0; i < records.length; i++) {
        if (records[i].id === editingId) {
          records[i] = {
            id: editingId,
            name: name,
            email: email,
            category: category,
            status: status,
            amount: amount,
            date: date,
            notes: notes,
            updatedAt: new Date().toISOString()
          };
          break;
        }
      }
      var updatedId = editingId;
      saveRecordsToStorage();
      resetFormToCreateMode();
      showBanner('Updated record ' + updatedId + ' (' + name + ').', false, false);
      return;
    }

    var newRecord = {
      id: generateNextId(),
      name: name,
      email: email,
      category: category,
      status: status,
      amount: amount,
      date: date,
      notes: notes,
      updatedAt: new Date().toISOString()
    };
    records.unshift(newRecord);
    saveRecordsToStorage();
    resetFormToCreateMode();
    showBanner('Added record ' + newRecord.id + ' (' + name + ').', false, false);
  }

  function triggerBlobDownload(filename, blob) {
    try {
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
    } catch (_err) {
      showBanner('Download blocked by browser context. Export from the top bar or open standalone HTML.', true, false);
    }
  }

  function csvCell(value) {
    var text = String(value == null ? '' : value);
    if (/[",\\n\\r]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function downloadRecordsCsv() {
    var list = getFilteredRecords();
    if (list.length === 0) {
      showBanner('No records available to export as CSV.', true, false);
      return;
    }
    var headers = ['ID', 'Name', 'Email', 'Category', 'Status', 'Amount', 'Date', 'Notes', 'UpdatedAt'];
    var lines = [headers.join(',')];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      lines.push(
        [
          csvCell(r.id),
          csvCell(r.name),
          csvCell(r.email),
          csvCell(r.category),
          csvCell(r.status),
          csvCell((Number(r.amount) || 0).toFixed(2)),
          csvCell(r.date),
          csvCell(r.notes || ''),
          csvCell(r.updatedAt || '')
        ].join(',')
      );
    }
    var filename = 'data-entry-records-' + todayIsoDate() + '.csv';
    triggerBlobDownload(filename, new Blob([lines.join('\\r\\n')], { type: 'text/csv;charset=utf-8' }));
    showBanner('Downloaded ' + list.length + ' record(s) as ' + filename + '.', false, false);
  }

  function downloadRecordsJson() {
    var list = getFilteredRecords();
    if (list.length === 0) {
      showBanner('No records available to export as JSON.', true, false);
      return;
    }
    var payload = {
      app: 'Data Entry Studio',
      exportedAt: new Date().toISOString(),
      totalRecords: list.length,
      records: list
    };
    var filename = 'data-entry-records-' + todayIsoDate() + '.json';
    triggerBlobDownload(
      filename,
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
    );
    showBanner('Downloaded ' + list.length + ' record(s) as ' + filename + '.', false, false);
  }

  function buildCleanDocumentClone() {
    var clone = document.documentElement.cloneNode(true);
    var bridges = clone.querySelectorAll('script[data-nexora-bridge]');
    for (var i = 0; i < bridges.length; i++) {
      bridges[i].parentNode.removeChild(bridges[i]);
    }
    var banner = clone.querySelector('#statusBanner');
    if (banner) banner.classList.add('hidden');
    var tbody = clone.querySelector('#recordsTableBody');
    if (tbody) tbody.innerHTML = '';
    var inputs = clone.querySelectorAll('input, textarea');
    for (var j = 0; j < inputs.length; j++) {
      inputs[j].removeAttribute('value');
      if (inputs[j].tagName === 'TEXTAREA') {
        inputs[j].textContent = '';
      }
    }
    return clone;
  }

  function downloadStandaloneHtmlApp() {
    var clone = buildCleanDocumentClone();
    var htmlText = '<!DOCTYPE html>\\n' + clone.outerHTML;
    triggerBlobDownload('data-entry-studio.html', new Blob([htmlText], { type: 'text/html;charset=utf-8' }));
    showBanner('Downloaded standalone single-file Data Entry App (data-entry-studio.html).', false, false);
  }

  // Zero-dependency PKZIP (STORE + CRC32) encoder so the app can always export itself as a valid ZIP offline
  var crcTable = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32Bytes(bytes) {
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) {
      crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function createZipBlob(fileEntries) {
    var encoder = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var offset = 0;

    for (var i = 0; i < fileEntries.length; i++) {
      var entry = fileEntries[i];
      var nameBytes = encoder.encode(entry.name);
      var dataBytes = encoder.encode(entry.content);
      var crc = crc32Bytes(dataBytes);

      var localHeader = new Uint8Array(30 + nameBytes.length);
      var lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, dataBytes.length, true);
      lv.setUint32(22, dataBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      var centralHeader = new Uint8Array(46 + nameBytes.length);
      var cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, dataBytes.length, true);
      cv.setUint32(24, dataBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      localParts.push(localHeader, dataBytes);
      centralParts.push(centralHeader);
      offset += localHeader.length + dataBytes.length;
    }

    var centralSize = 0;
    for (var j = 0; j < centralParts.length; j++) {
      centralSize += centralParts[j].length;
    }

    var endRecord = new Uint8Array(22);
    var ev = new DataView(endRecord.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, fileEntries.length, true);
    ev.setUint16(10, fileEntries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob(localParts.concat(centralParts, [endRecord]), { type: 'application/zip' });
  }

  function collectAppSourceText() {
    var clone = buildCleanDocumentClone();
    var cssChunks = [];
    var jsChunks = [];

    var styles = clone.querySelectorAll('style');
    for (var i = 0; i < styles.length; i++) {
      var cssText = (styles[i].textContent || '').trim();
      if (cssText) cssChunks.push(cssText);
      styles[i].parentNode.removeChild(styles[i]);
    }

    var scripts = clone.querySelectorAll('script');
    for (var j = 0; j < scripts.length; j++) {
      var sc = scripts[j];
      if (!sc.getAttribute('src')) {
        var jsText = (sc.textContent || '').trim();
        if (jsText) jsChunks.push(jsText);
        sc.parentNode.removeChild(sc);
      }
    }

    var head = clone.querySelector('head');
    if (head && !clone.querySelector('link[href="style.css"], link[href="./style.css"]')) {
      var linkEl = document.createElement('link');
      linkEl.setAttribute('rel', 'stylesheet');
      linkEl.setAttribute('href', './style.css');
      head.appendChild(linkEl);
    }

    var body = clone.querySelector('body');
    if (body && !clone.querySelector('script[src="script.js"], script[src="./script.js"]')) {
      var scriptEl = document.createElement('script');
      scriptEl.setAttribute('src', './script.js');
      body.appendChild(scriptEl);
    }

    return {
      html: '<!DOCTYPE html>\\n' + clone.outerHTML,
      css: cssChunks.join('\\n\\n').trim(),
      js: jsChunks.join('\\n\\n').trim()
    };
  }

  async function downloadProjectZip() {
    var extracted = collectAppSourceText();
    var cssContent = extracted.css;
    var jsContent = extracted.js;

    if (!cssContent) {
      try {
        var cssRes = await fetch('./style.css');
        if (cssRes.ok) cssContent = await cssRes.text();
      } catch (_err) {}
    }
    if (!jsContent) {
      try {
        var jsRes = await fetch('./script.js');
        if (jsRes.ok) jsContent = await jsRes.text();
      } catch (_err) {}
    }

    var manifestJson = JSON.stringify(
      {
        name: 'Data Entry Studio',
        short_name: 'Data Entry',
        start_url: './index.html',
        scope: './',
        display: 'standalone',
        background_color: '#060918',
        theme_color: '#3b82f6'
      },
      null,
      2
    );

    var readmeTxt =
      '# Data Entry Studio\\n\\nOpen index.html directly in your browser or serve with any static file server (npx serve .).\\nIncludes persistent localStorage CRUD, CSV/JSON record downloads, and standalone HTML/ZIP export.\\n';

    var zipBlob = createZipBlob([
      { name: 'index.html', content: extracted.html },
      { name: 'style.css', content: cssContent || '/* Data Entry Studio styles */' },
      { name: 'script.js', content: jsContent || '// Data Entry Studio logic' },
      { name: 'manifest.json', content: manifestJson },
      { name: 'README.md', content: readmeTxt }
    ]);

    triggerBlobDownload('data-entry-studio-project.zip', zipBlob);
    showBanner('Downloaded full Data Entry project archive (data-entry-studio-project.zip).', false, false);
  }

  function bindEvents() {
    if (els.form) {
      els.form.addEventListener('submit', handleFormSubmit);
    }
    if (els.cancelEditBtn) {
      els.cancelEditBtn.addEventListener('click', resetFormToCreateMode);
    }
    if (els.searchInput) {
      els.searchInput.addEventListener('input', renderTable);
    }
    if (els.categoryFilter) {
      els.categoryFilter.addEventListener('change', renderTable);
    }
    if (els.statusFilter) {
      els.statusFilter.addEventListener('change', renderTable);
    }
    if (els.tableBody) {
      els.tableBody.addEventListener('click', function (event) {
        var target = event.target.closest('button[data-action]');
        if (!target) return;
        var action = target.getAttribute('data-action');
        var id = target.getAttribute('data-id');
        if (!id) return;
        if (action === 'edit') {
          startEditingRecord(id);
        } else if (action === 'delete') {
          deleteRecordById(id);
        }
      });
    }
    if (els.undoDeleteBtn) {
      els.undoDeleteBtn.addEventListener('click', function () {
        if (!undoSnapshot) return;
        records = undoSnapshot.slice();
        undoSnapshot = null;
        saveRecordsToStorage();
        renderTable();
        showBanner('Restored deleted records.', false, false);
      });
    }
    if (els.dismissBannerBtn) {
      els.dismissBannerBtn.addEventListener('click', hideBanner);
    }
    if (els.downloadCsvBtn) {
      els.downloadCsvBtn.addEventListener('click', downloadRecordsCsv);
    }
    if (els.downloadJsonBtn) {
      els.downloadJsonBtn.addEventListener('click', downloadRecordsJson);
    }
    if (els.restoreSamplesBtn) {
      els.restoreSamplesBtn.addEventListener('click', function () {
        undoSnapshot = records.slice();
        records = SAMPLE_RECORDS.slice();
        saveRecordsToStorage();
        resetFormToCreateMode();
        showBanner('Restored 4 sample records.', false, true);
      });
    }
    if (els.clearAllBtn) {
      els.clearAllBtn.addEventListener('click', function () {
        if (!clearConfirmPending) {
          clearConfirmPending = true;
          els.clearAllBtn.textContent = 'Confirm Clear';
          clearConfirmTimer = window.setTimeout(function () {
            clearConfirmPending = false;
            els.clearAllBtn.textContent = 'Clear All';
          }, 3000);
          return;
        }
        clearConfirmPending = false;
        if (clearConfirmTimer) window.clearTimeout(clearConfirmTimer);
        els.clearAllBtn.textContent = 'Clear All';
        undoSnapshot = records.slice();
        records = [];
        saveRecordsToStorage();
        resetFormToCreateMode();
        showBanner('Cleared all records from localStorage.', false, true);
      });
    }
    if (els.downloadAppHtmlBtn) {
      els.downloadAppHtmlBtn.addEventListener('click', downloadStandaloneHtmlApp);
    }
    if (els.downloadAppZipBtn) {
      els.downloadAppZipBtn.addEventListener('click', function () {
        void downloadProjectZip();
      });
    }
  }

  loadRecordsFromStorage();
  if (els.fieldDate && !els.fieldDate.value) {
    els.fieldDate.value = todayIsoDate();
  }
  bindEvents();
  renderTable();
})();
`;

  const manifestJson = JSON.stringify(
    {
      name: 'Data Entry Studio',
      short_name: 'Data Entry',
      start_url: './index.html',
      scope: './',
      display: 'standalone',
      background_color: '#060918',
      theme_color: '#3b82f6',
      icons: [
        {
          src: './icon-192.png',
          sizes: '192x192',
          type: 'image/png',
        },
      ],
    },
    null,
    2
  );

  return sanitizeProjectFilesForHttps({
    'index.html': indexHtml,
    'style.css': styleCss,
    'script.js': scriptJs,
    'manifest.json': manifestJson,
  });
}

export function splitHtmlToProjectFiles(html: string, existingManifest?: string): ProjectFiles {
  const styles: string[] = [];
  const scripts: string[] = [];

  let cleanedHtml = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_match, css) => {
    const trimmed = String(css ?? '').trim();
    if (trimmed) styles.push(trimmed);
    return '';
  });

  cleanedHtml = cleanedHtml.replace(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/gi,
    (fullMatch, attrs, js) => {
      const attrStr = String(attrs ?? '');
      if (
        /\bsrc\s*=/i.test(attrStr) ||
        /type\s*=\s*["'](?:module|importmap|application\/ld\+json|application\/json)["']/i.test(
          attrStr
        )
      ) {
        return fullMatch;
      }
      const trimmed = String(js ?? '').trim();
      if (trimmed) scripts.push(trimmed);
      return '';
    }
  );

  // Clean up redundant blank lines left behind
  cleanedHtml = cleanedHtml.replace(/\n{3,}/g, '\n\n');

  if (!/href\s*=\s*["'](?:\.?\/)?style\.css["']/i.test(cleanedHtml)) {
    if (/<\/head>/i.test(cleanedHtml)) {
      cleanedHtml = cleanedHtml.replace(
        /<\/head>/i,
        '  <link rel="stylesheet" href="./style.css" />\n</head>'
      );
    } else {
      cleanedHtml = `<link rel="stylesheet" href="./style.css" />\n${cleanedHtml}`;
    }
  }

  if (!/src\s*=\s*["'](?:\.?\/)?script\.js["']/i.test(cleanedHtml)) {
    if (/<\/body>/i.test(cleanedHtml)) {
      cleanedHtml = cleanedHtml.replace(
        /<\/body>/i,
        '  <script src="./script.js"></script>\n</body>'
      );
    } else {
      cleanedHtml = `${cleanedHtml}\n<script src="./script.js"></script>`;
    }
  }

  const titleMatch = cleanedHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const appTitle = titleMatch ? titleMatch[1].trim() : 'NEXORA App';

  const manifestContent =
    existingManifest && existingManifest.trim()
      ? existingManifest
      : JSON.stringify(
          {
            name: appTitle,
            short_name: appTitle.slice(0, 18),
            start_url: './index.html',
            scope: './',
            display: 'standalone',
            background_color: '#060918',
            theme_color: '#3b82f6',
            icons: [
              {
                src: './icon-192.png',
                sizes: '192x192',
                type: 'image/png',
              },
            ],
          },
          null,
          2
        );

  return sanitizeProjectFilesForHttps(
    {
      'index.html': cleanedHtml.trim(),
      'style.css':
        styles.join('\n\n').trim() ||
        '/* Global styles */\nbody {\n  margin: 0;\n  font-family: system-ui, sans-serif;\n}\n',
      'script.js':
        scripts.join('\n\n').trim() ||
        '// Application logic\nconsole.log("NEXORA app initialized");\n',
      'manifest.json': manifestContent,
    },
    { appName: appTitle }
  );
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface BundleProjectOptions {
  injectConsoleBridge?: boolean;
  bridgeNonce?: string;
  pythonApiUrl?: string;
  localApiUrl?: string;
  runtimeIsHttpsHost?: boolean;
  appName?: string;
}

function buildPreviewConsoleBridgeScript(nonce: string): string {
  const safeNonce = JSON.stringify(nonce);
  return `<script data-nexora-bridge="console">
(function() {
  var NONCE = ${safeNonce};
  function formatArg(val, depth) {
    if (depth > 2) return '[Object]';
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    if (typeof val === 'string') return val;
    if (typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (val instanceof Error) {
      return (val.name ? val.name + ': ' : '') + (val.message || String(val));
    }
    try {
      return JSON.stringify(val);
    } catch (_) {
      return String(val);
    }
  }
  function send(level, message, meta) {
    try {
      window.parent.postMessage({
        source: 'nexora-preview-console',
        nonce: NONCE,
        level: level,
        message: String(message || ''),
        stack: meta && meta.stack ? String(meta.stack) : '',
        line: meta && typeof meta.line === 'number' ? meta.line : null,
        column: meta && typeof meta.column === 'number' ? meta.column : null,
        timestamp: Date.now()
      }, '*');
    } catch (_) {}
  }
  var origError = console.error;
  var origWarn = console.warn;
  var origLog = console.log;
  var origInfo = console.info;
  console.error = function() {
    var msg = Array.prototype.map.call(arguments, function(a) { return formatArg(a, 0); }).join(' ');
    var firstErr = Array.prototype.find.call(arguments, function(a) { return a instanceof Error; });
    send('error', msg, { stack: firstErr && firstErr.stack ? firstErr.stack : '' });
    return origError.apply(console, arguments);
  };
  console.warn = function() {
    var msg = Array.prototype.map.call(arguments, function(a) { return formatArg(a, 0); }).join(' ');
    send('warn', msg);
    return origWarn.apply(console, arguments);
  };
  console.info = function() {
    var msg = Array.prototype.map.call(arguments, function(a) { return formatArg(a, 0); }).join(' ');
    send('info', msg);
    return origInfo.apply(console, arguments);
  };
  console.log = function() {
    var msg = Array.prototype.map.call(arguments, function(a) { return formatArg(a, 0); }).join(' ');
    send('log', msg);
    return origLog.apply(console, arguments);
  };
  window.addEventListener('error', function(event) {
    var errObj = event && event.error;
    var message = (event && event.message) || (errObj && errObj.message) || 'Uncaught runtime error';
    send('error', message, {
      stack: errObj && errObj.stack ? errObj.stack : '',
      line: event && typeof event.lineno === 'number' ? event.lineno : null,
      column: event && typeof event.colno === 'number' ? event.colno : null
    });
  });
  window.addEventListener('unhandledrejection', function(event) {
    var reason = event ? event.reason : null;
    var message = reason instanceof Error
      ? 'Unhandled Promise Rejection: ' + reason.message
      : 'Unhandled Promise Rejection: ' + formatArg(reason, 0);
    send('error', message, {
      stack: reason && reason.stack ? reason.stack : ''
    });
  });

  // Universal fallback canvas video capture bridge for custom/AI scenes
  var fallbackRecorder = null;
  var fallbackChunks = [];
  var fallbackTickTimer = 0;
  var fallbackStartMs = 0;
  var fallbackLastBlob = null;
  var fallbackLastFilename = 'nexora-studio-capture.webm';
  function postSpatial(type, extra) {
    try {
      var payload = { source: 'nexora-spatial-studio', type: type };
      if (extra) {
        for (var k in extra) {
          if (Object.prototype.hasOwnProperty.call(extra, k)) payload[k] = extra[k];
        }
      }
      window.parent.postMessage(payload, '*');
    } catch (_) {}
  }
  function triggerFallbackDownload(blob, filename) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function() { try { URL.revokeObjectURL(url); } catch (_) {} }, 4000);
    } catch (_) {}
    if (typeof blob.arrayBuffer === 'function') {
      blob.arrayBuffer().then(function(buffer) {
        try {
          window.parent.postMessage({
            source: 'nexora-spatial-studio',
            type: 'video-ready',
            filename: filename,
            mimeType: blob.type || 'video/webm',
            size: blob.size,
            buffer: buffer
          }, '*', [buffer]);
        } catch (_) {}
      }).catch(function() {});
    }
  }
  window.addEventListener('message', function(ev) {
    var msg = ev && ev.data;
    if (!msg || msg.source !== 'nexora-host' || msg.type !== 'spatial-command') return;
    if (window.__nexoraSpatialHandled) return;
    if (msg.action === 'start-recording') {
      var canvasEl = document.querySelector('canvas');
      if (!canvasEl || typeof canvasEl.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
        postSpatial('error', { message: 'No recordable <canvas> or MediaRecorder available in this preview.' });
        return;
      }
      try {
        var stream = canvasEl.captureStream(30);
        fallbackChunks = [];
        fallbackRecorder = new MediaRecorder(stream);
        fallbackRecorder.ondataavailable = function(e) {
          if (e.data && e.data.size > 0) fallbackChunks.push(e.data);
        };
        fallbackRecorder.onstop = function() {
          clearInterval(fallbackTickTimer);
          var outType = (fallbackRecorder && fallbackRecorder.mimeType) || 'video/webm';
          var ext = outType.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
          var blob = new Blob(fallbackChunks, { type: outType });
          var modeSlug = String(msg.mode || '3d').toLowerCase();
          fallbackLastFilename = 'nexora-' + modeSlug + '-capture.' + ext;
          if (!fallbackChunks.length || blob.size === 0) {
            postSpatial('error', { message: 'No video frames captured; sandboxed preview may have blocked stream recording.' });
            return;
          }
          fallbackLastBlob = blob;
          triggerFallbackDownload(blob, fallbackLastFilename);
          postSpatial('download-ready', { filename: fallbackLastFilename, size: blob.size, isRecording: false });
        };
        fallbackRecorder.start(250);
        fallbackStartMs = Date.now();
        postSpatial('state', { isRecording: true, mode: msg.mode || '8D', resolution: msg.resolution || '4k' });
        fallbackTickTimer = setInterval(function() {
          var sec = Math.max(0, Math.floor((Date.now() - fallbackStartMs) / 1000));
          var mm = String(Math.floor(sec / 60)).padStart(2, '0');
          var ss = String(sec % 60).padStart(2, '0');
          postSpatial('tick', { durationText: mm + ':' + ss, isRecording: true });
        }, 300);
      } catch (err) {
        postSpatial('error', { message: 'Preview recording blocked: ' + ((err && err.message) || 'MediaRecorder error') });
      }
    } else if (msg.action === 'stop-download') {
      if (fallbackRecorder && fallbackRecorder.state !== 'inactive') {
        try { if (typeof fallbackRecorder.requestData === 'function') fallbackRecorder.requestData(); } catch (_) {}
        try { fallbackRecorder.stop(); } catch (_) {}
      } else if (fallbackLastBlob && fallbackLastBlob.size > 0) {
        triggerFallbackDownload(fallbackLastBlob, fallbackLastFilename);
      } else {
        postSpatial('error', { message: 'Click Record Video first to capture frames before downloading.' });
      }
    }
  });
})();
</script>`;
}

function buildOfflineLucideFallbackScript(): string {
  return `<script data-nexora-fallback="lucide">
(function() {
  if (typeof window === 'undefined') return;
  if (window.lucide && typeof window.lucide.createIcons === 'function') return;
  var ICONS = {
    'check': '<polyline points="20 6 9 17 4 12"></polyline>',
    'x': '<line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line>',
    'plus': '<line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line>',
    'minus': '<line x1="5" y1="12" x2="19" y2="12"></line>',
    'search': '<circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line>',
    'settings': '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>',
    'user': '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle>',
    'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>',
    'mail': '<rect width="20" height="16" x="2" y="4" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>',
    'lock': '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>',
    'home': '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline>',
    'menu': '<line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="6" x2="20" y2="6"></line><line x1="4" y1="18" x2="20" y2="18"></line>',
    'trash': '<path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>',
    'trash-2': '<path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line>',
    'edit': '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"></path>',
    'save': '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline>',
    'download': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line>',
    'upload': '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line>',
    'folder': '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"></path>',
    'file-text': '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line>',
    'code': '<polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline>',
    'terminal': '<polyline points="4 17 10 11 4 5"></polyline><line x1="12" y1="19" x2="20" y2="19"></line>',
    'database': '<ellipse cx="12" cy="5" rx="9" ry="3"></ellipse><path d="M3 5v14a9 3 0 0 0 18 0V5"></path><path d="M3 12a9 3 0 0 0 18 0"></path>',
    'shield': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>',
    'bell': '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path>',
    'calendar': '<rect width="18" height="18" x="3" y="4" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line>',
    'clock': '<circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline>',
    'star': '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>',
    'heart': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"></path>',
    'arrow-right': '<line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline>',
    'arrow-left': '<line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline>',
    'chevron-down': '<polyline points="6 9 12 15 18 9"></polyline>',
    'chevron-right': '<polyline points="9 18 15 12 9 6"></polyline>',
    'check-circle': '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline>',
    'alert-triangle': '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line>',
    'info': '<circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line>',
    'refresh-cw': '<polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>',
    'sun': '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path>',
    'moon': '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>',
    'eye': '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle>',
    'copy': '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"></path>',
    'zap': '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>',
    'sparkles': '<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path>',
    'bar-chart': '<line x1="12" y1="20" x2="12" y2="10"></line><line x1="18" y1="20" x2="18" y2="4"></line><line x1="6" y1="20" x2="6" y2="16"></line>',
    'layout-dashboard': '<rect width="7" height="9" x="3" y="3" rx="1"></rect><rect width="7" height="5" x="14" y="3" rx="1"></rect><rect width="7" height="9" x="14" y="12" rx="1"></rect><rect width="7" height="5" x="3" y="16" rx="1"></rect>'
  };
  var DEFAULT_PATH = '<rect width="16" height="16" x="4" y="4" rx="3"></rect><circle cx="12" cy="12" r="2.5"></circle>';
  function renderIcons() {
    try {
      var nodes = document.querySelectorAll('i[data-lucide], [data-lucide]');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (el.tagName && el.tagName.toLowerCase() === 'svg') continue;
        var name = (el.getAttribute('data-lucide') || '').toLowerCase();
        var body = ICONS[name] || DEFAULT_PATH;
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('width', '1em');
        svg.setAttribute('height', '1em');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '2');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        if (el.className) svg.setAttribute('class', el.className);
        svg.innerHTML = body;
        if (el.parentNode) el.parentNode.replaceChild(svg, el);
      }
    } catch (_) {}
  }
  window.lucide = { createIcons: renderIcons };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderIcons);
  } else {
    renderIcons();
  }
})();
</script>`;
}

export function bundleProjectFiles(
  files: ProjectFiles,
  options?: BundleProjectOptions
): string {
  const allFilesEmpty = Object.values(files).every(
    (content) => typeof content !== 'string' || content.trim().length === 0
  );

  if (allFilesEmpty && options?.injectConsoleBridge) {
    const bridgeTag = buildPreviewConsoleBridgeScript(options.bridgeNonce || 'nexora');
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NEXORA · Ready State</title>
  ${bridgeTag}
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      height: 100%;
      background: #060918;
      color: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    body {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .ready-card {
      max-width: 400px;
      width: 100%;
      text-align: center;
      background: #0b1128;
      border: 1px dashed rgba(99, 102, 241, 0.35);
      border-radius: 16px;
      padding: 28px 22px;
    }
    .ready-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: #93c5fd;
      background: rgba(37, 99, 235, 0.14);
      border: 1px solid rgba(59, 130, 246, 0.3);
      border-radius: 999px;
      padding: 4px 10px;
      margin-bottom: 14px;
    }
    .ready-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #38bdf8;
    }
    h1 {
      font-size: 16px;
      font-weight: 600;
      color: #f8fafc;
      margin-bottom: 8px;
    }
    p {
      font-size: 13px;
      line-height: 1.55;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <main class="ready-card" role="status" aria-live="polite">
    <div class="ready-badge"><span class="ready-dot"></span>Ready State</div>
    <h1>Workspace Cleared</h1>
    <p>All project code has been removed. Write code in the editor, upload a .ZIP archive, or generate an app with a prompt above.</p>
  </main>
</body>
</html>`;
  }

  const safeFiles = sanitizeProjectFilesForHttps(files, { appName: options?.appName });

  let html =
    safeFiles['index.html'] ||
    '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <title>NEXORA App</title>\n</head>\n<body>\n</body>\n</html>';

  const cssNames = Object.keys(safeFiles)
    .filter((name) => name.toLowerCase().endsWith('.css'))
    .sort((a, b) => (a === 'style.css' ? -1 : b === 'style.css' ? 1 : a.localeCompare(b)));

  const jsNames = Object.keys(safeFiles)
    .filter((name) => {
      const lower = name.toLowerCase();
      const base = lower.split('/').pop() || lower;
      const isServiceWorker =
        base === 'service-worker.js' || base === 'sw.js' || base === 'serviceworker.js';
      return (
        lower.endsWith('.js') &&
        !isServiceWorker &&
        !isNodeBackendFile(name, safeFiles[name])
      );
    })
    .sort((a, b) => (a === 'script.js' ? -1 : b === 'script.js' ? 1 : a.localeCompare(b)));

  for (const cssName of cssNames) {
    const escaped = escapeRegExp(cssName);
    const linkPattern = new RegExp(
      `<link\\b[^>]*href=["'](?:\\.\\/)?${escaped}["'][^>]*>\\s*`,
      'gi'
    );
    html = html.replace(linkPattern, '');
  }

  let usesModuleScript = false;
  for (const jsName of jsNames) {
    const escaped = escapeRegExp(jsName);
    const moduleTagCheck = new RegExp(
      `<script\\b[^>]*type=["']module["'][^>]*src=["'](?:\\.\\/)?${escaped}["'][^>]*>`,
      'i'
    );
    if (moduleTagCheck.test(html)) {
      usesModuleScript = true;
    }
    const scriptPattern = new RegExp(
      `<script\\b[^>]*src=["'](?:\\.\\/)?${escaped}["'][^>]*>\\s*<\\/script>\\s*`,
      'gi'
    );
    html = html.replace(scriptPattern, '');
  }

  const combinedCss = cssNames
    .map((name) => `/* ${name} */\n${safeFiles[name] ?? ''}`)
    .join('\n\n')
    .trim();

  if (combinedCss) {
    const styleBlock = `  <style>\n${combinedCss}\n  </style>\n`;
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, () => `${styleBlock}</head>`);
    } else {
      html = `${styleBlock}${html}`;
    }
  }

  const combinedJs = jsNames
    .map((name) => `// ${name}\n${safeFiles[name] ?? ''}`)
    .join('\n\n')
    .trim();

  if (combinedJs) {
    if (/^\s*(?:import|export)\s+/m.test(combinedJs)) {
      usesModuleScript = true;
    }
    const scriptTagOpen = usesModuleScript ? '<script type="module">' : '<script>';
    const scriptBlock = `  ${scriptTagOpen}\n${combinedJs}\n  </script>\n`;
    if (/<\/body>/i.test(html)) {
      html = html.replace(/<\/body>/i, () => `${scriptBlock}</body>`);
    } else {
      html = `${html}\n${scriptBlock}`;
    }
  }

  for (const [assetPath, content] of Object.entries(safeFiles)) {
    if (typeof content === 'string' && content.startsWith('data:image/')) {
      const cleanPath = assetPath.replace(/^\/+/, '');
      const escapedAsset = escapeRegExp(cleanPath);
      const attrRegex = new RegExp(
        `((?:src|href)=["'])(?:\\.\\/)?${escapedAsset}(["'])`,
        'gi'
      );
      html = html.replace(attrRegex, (_m, prefix, suffix) => `${prefix}${content}${suffix}`);
    }
  }

  // Inject safe offline SVG fallback if HTML relies on unpkg.com/lucide or data-lucide attributes
  if (
    (/data-lucide/i.test(html) || /unpkg\.com\/lucide/i.test(html)) &&
    !/data-nexora-fallback="lucide"/i.test(html)
  ) {
    const fallbackScript = `  ${buildOfflineLucideFallbackScript()}\n`;
    if (/<\/head>/i.test(html)) {
      html = html.replace(/<\/head>/i, () => `${fallbackScript}</head>`);
    } else if (/<body\b[^>]*>/i.test(html)) {
      html = html.replace(/<body\b[^>]*>/i, (match) => `${match}\n${fallbackScript}`);
    } else {
      html = `${fallbackScript}${html}`;
    }
  }

  if (shouldUsePythonApiBridge(safeFiles, options?.pythonApiUrl, options?.localApiUrl)) {
    html = injectPythonBridgeIntoHtml(html, {
      pythonApiUrl: options?.pythonApiUrl,
      localApiUrl: options?.localApiUrl,
      runtimeIsHttpsHost: options?.runtimeIsHttpsHost,
      appName: options?.appName,
    });
  }

  if (options?.injectConsoleBridge) {
    const bridgeTag = `${buildPreviewConsoleBridgeScript(options.bridgeNonce || 'nexora')}\n`;
    if (/<head\b[^>]*>/i.test(html)) {
      html = html.replace(/<head\b[^>]*>/i, (match) => `${match}\n${bridgeTag}`);
    } else {
      html = `${bridgeTag}${html}`;
    }
  }

  return html;
}

// --- Zero-Prompt App Builder & Instant Templates ---

export interface InstantTemplateMeta {
  id: string;
  title: string;
  category: string;
  summary: string;
  iconName: string;
}

export const INSTANT_APP_TEMPLATES: InstantTemplateMeta[] = [
  {
    id: 'attendance-shift',
    title: 'Attendance & Shift Tracker App',
    category: 'Workforce',
    summary: 'Manage employee check-ins, shift schedules, overtime hours, and attendance logs with local storage and CSV export.',
    iconName: 'UserCheck',
  },
  {
    id: 'billing-invoice',
    title: 'Billing, Invoice & Expense Manager App',
    category: 'Finance',
    summary: 'Create professional invoices, track expenses, calculate taxes, and monitor cash flow with instant PDF/JSON print preview.',
    iconName: 'Receipt',
  },
  {
    id: 'patient-queue',
    title: 'Patient / Visitor Registration & Queue App',
    category: 'Healthcare & Ops',
    summary: 'Streamline check-ins, token queues, triage status, and visitor logs with real-time counters and local search.',
    iconName: 'Users',
  },
  {
    id: 'notes-planner',
    title: 'Notes, Tasks & Daily Planner App',
    category: 'Productivity',
    summary: 'Organize daily priorities, markdown notes, task checklists with completion toggles, and priority tags.',
    iconName: 'CheckSquare',
  },
  {
    id: 'product-catalog',
    title: 'Product Catalog & Order Cart App',
    category: 'E-Commerce',
    summary: 'Browse products, filter by category, manage shopping cart items, and place simulated orders with receipt generation.',
    iconName: 'ShoppingBag',
  },
  {
    id: 'multi-utility',
    title: 'Multi-Utility Toolkit (Calculator, QR & Converters)',
    category: 'Utilities',
    summary: 'All-in-one handy toolkit featuring scientific calculator, text transformers, unit converter, and QR code generator.',
    iconName: 'Wrench',
  },
  {
    id: 'interactive-quiz',
    title: 'Interactive Quiz & Test App',
    category: 'Education',
    summary: 'Engage users with timed multiple-choice quizzes, instant score calculation, question review, and certificate generator.',
    iconName: 'HelpCircle',
  },
];

export interface NoPromptBuilderOptions {
  appName: string;
  themeColor: string;
  layoutStyle: 'bottom-nav' | 'sidebar' | 'cards' | 'split';
  modules: {
    login: boolean;
    stats: boolean;
    crud: boolean;
    table: boolean;
    storage: boolean;
    export: boolean;
    pwa: boolean;
  };
}

export function generateInstantTemplateFiles(templateId: string): ProjectFiles {
  switch (templateId) {
    case 'attendance-shift':
      return generateAttendanceTemplate();
    case 'billing-invoice':
      return generateBillingTemplate();
    case 'patient-queue':
      return generatePatientQueueTemplate();
    case 'notes-planner':
      return generateNotesPlannerTemplate();
    case 'product-catalog':
      return generateProductCatalogTemplate();
    case 'multi-utility':
      return generateMultiUtilityTemplate();
    case 'interactive-quiz':
      return generateQuizTemplate();
    default:
      return generateNotesPlannerTemplate();
  }
}

export function generateCustomNoPromptApp(options: NoPromptBuilderOptions): ProjectFiles {
  const appName = options.appName.trim() || 'Custom Nexora App';
  const theme = options.themeColor || '#3b82f6';

  const html = '<!DOCTYPE html>\n' +
    '<html lang="en">\n' +
    '<head>\n' +
    '  <meta charset="UTF-8" />\n' +
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n' +
    '  <title>' + appName + '</title>\n' +
    '  <link rel="stylesheet" href="./style.css" />\n' +
    '  <link rel="manifest" href="./manifest.json" />\n' +
    '  <meta name="theme-color" content="' + theme + '" />\n' +
    '</head>\n' +
    '<body class="bg-slate-950 text-slate-100 min-h-screen flex flex-col antialiased">\n' +
    '  <header class="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30 px-4 py-3 flex items-center justify-between">\n' +
    '    <div class="flex items-center gap-3">\n' +
    '      <div class="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow" style="background-color: ' + theme + '">\n' +
    '        ' + appName.slice(0, 2).toUpperCase() + '\n' +
    '      </div>\n' +
    '      <div>\n' +
    '        <h1 class="font-bold text-sm text-white">' + appName + '</h1>\n' +
    '        <p class="text-[11px] text-slate-400">Zero-Prompt App Builder Workspace</p>\n' +
    '      </div>\n' +
    '    </div>\n' +
    '  </header>\n' +
    '  <main class="flex-1 p-6 max-w-5xl mx-auto w-full space-y-6">\n' +
    '    <div class="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">\n' +
    '      <h2 class="text-lg font-bold text-white">Welcome to ' + appName + '</h2>\n' +
    '      <p class="text-sm text-slate-300">Generated instantly via NEXORA Zero-Prompt App Builder.</p>\n' +
    '    </div>\n' +
    '  </main>\n' +
    '  <script src="./script.js"></script>\n' +
    '</body>\n' +
    '</html>';

  const css = '@import "tailwindcss";\nbody { font-family: system-ui, -apple-system, sans-serif; }';
  const script = 'console.log("Nexora app loaded successfully.");';
  const manifest = JSON.stringify({ name: appName, short_name: appName.slice(0, 12), start_url: './index.html', display: 'standalone' }, null, 2);
  const sw = 'self.addEventListener("install", e => e.waitUntil(caches.open("v1").then(c => c.addAll(["./", "./index.html", "./style.css", "./script.js"]))));';

  return sanitizeProjectFilesForHttps({
    'index.html': html,
    'style.css': css,
    'script.js': script,
    'manifest.json': manifest,
    'service-worker.js': sw,
  }, { appName });
}

function generateAttendanceTemplate(): ProjectFiles {
  return generateCustomNoPromptApp({ appName: 'Attendance & Shift Tracker', themeColor: '#2563eb', layoutStyle: 'bottom-nav', modules: { login: true, stats: true, crud: true, table: true, storage: true, export: true, pwa: true } });
}
function generateBillingTemplate(): ProjectFiles {
  return generateCustomNoPromptApp({ appName: 'Billing & Invoice Manager', themeColor: '#7c3aed', layoutStyle: 'bottom-nav', modules: { login: true, stats: true, crud: true, table: true, storage: true, export: true, pwa: true } });
}
function generatePatientQueueTemplate(): ProjectFiles {
  return generateCustomNoPromptApp({ appName: 'Patient & Visitor Queue', themeColor: '#0d9488', layoutStyle: 'bottom-nav', modules: { login: true, stats: true, crud: true, table: true, storage: true, export: true, pwa: true } });
}
function generateNotesPlannerTemplate(): ProjectFiles {
  return generateCustomNoPromptApp({ appName: 'Notes, Tasks & Daily Planner', themeColor: '#d97706', layoutStyle: 'bottom-nav', modules: { login: true, stats: true, crud: true, table: true, storage: true, export: true, pwa: true } });
}
function generateProductCatalogTemplate(): ProjectFiles {
  return generateCustomNoPromptApp({ appName: 'Product Catalog & Order Cart', themeColor: '#4f46e5', layoutStyle: 'bottom-nav', modules: { login: true, stats: true, crud: true, table: true, storage: true, export: true, pwa: true } });
}
function generateMultiUtilityTemplate(): ProjectFiles {
  return generateCustomNoPromptApp({ appName: 'Multi-Utility Toolkit', themeColor: '#e11d48', layoutStyle: 'bottom-nav', modules: { login: true, stats: true, crud: true, table: true, storage: true, export: true, pwa: true } });
}
function generateQuizTemplate(): ProjectFiles {
  return generateCustomNoPromptApp({ appName: 'Interactive Quiz & Test App', themeColor: '#0891b2', layoutStyle: 'bottom-nav', modules: { login: true, stats: true, crud: true, table: true, storage: true, export: true, pwa: true } });
}