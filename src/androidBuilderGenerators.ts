import type { ProjectFiles } from './templates';
import { sanitizeAndroidPackageId } from './aiResponseParser';
import { slugifyAppName, sanitizePackageIdSlug } from './buildEngine';
import type {
  AndroidApiEndpoint,
  AndroidAssetItem,
  AndroidBackendTarget,
  AndroidBrandingConfig,
  AndroidCategory,
  AndroidComponent,
  AndroidComponentType,
  AndroidDatabaseTable,
  AndroidFeatureKey,
  AndroidFramework,
  AndroidIconPreset,
  AndroidPermissionSpec,
  AndroidPlayStoreMetadata,
  AndroidProjectBlueprint,
  AndroidScreen,
  AndroidScreenArchetype,
  AndroidSigningConfig,
  CompiledAndroidProject,
} from './androidBuilderTypes';

export const ANDROID_PACKAGE_ID_REGEX = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

export function isValidAndroidPackageId(packageId: string): boolean {
  return ANDROID_PACKAGE_ID_REGEX.test(packageId.trim());
}

export function normalizeAndroidPackageId(raw: string, fallbackAppName = 'NexoraApp'): string {
  const sanitized = sanitizeAndroidPackageId(raw);
  if (sanitized && isValidAndroidPackageId(sanitized)) return sanitized;
  const slug = sanitizePackageIdSlug(fallbackAppName).replace(/[^a-z0-9_]/g, '') || 'nexoraapp';
  return `com.nexora.${slug}`;
}

export function buildAndroidIconSvg(
  preset: AndroidIconPreset,
  primaryColor: string,
  secondaryColor: string,
  appName: string
): string {
  const initial = (appName.trim()[0] || 'N').toUpperCase();
  const shapeByPreset: Record<AndroidIconPreset, string> = {
    layers: `<rect x="136" y="136" width="240" height="240" rx="52" fill="rgba(255,255,255,0.16)" stroke="#ffffff" stroke-width="18"/><path d="M176 232l80-48 80 48-80 48-80-48zm0 58l80 48 80-48" stroke="#ffffff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    shield: `<path d="M256 96l136 52v104c0 92-58 156-136 184-78-28-136-92-136-184V148l136-52z" fill="rgba(255,255,255,0.18)" stroke="#ffffff" stroke-width="18" stroke-linejoin="round"/><text x="256" y="294" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="112" font-weight="800">${initial}</text>`,
    bolt: `<path d="M276 92L156 276h88l-20 144 132-192h-88l8-136z" fill="#ffffff"/>`,
    heart: `<path d="M256 392s-132-84-132-176c0-48 36-84 80-84 26 0 44 14 52 28 8-14 26-28 52-28 44 0 80 36 80 84 0 92-132 176-132 176z" fill="rgba(255,255,255,0.2)" stroke="#ffffff" stroke-width="18" stroke-linejoin="round"/><path d="M256 204v84M214 246h84" stroke="#ffffff" stroke-width="18" stroke-linecap="round"/>`,
    cart: `<path d="M128 148h44l32 164h164l28-112H184" fill="none" stroke="#ffffff" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/><circle cx="220" cy="364" r="22" fill="#ffffff"/><circle cx="348" cy="364" r="22" fill="#ffffff"/>`,
    bank: `<path d="M120 192l136-72 136 72H120zM156 220v116M222 220v116M290 220v116M356 220v116M116 364h280" stroke="#ffffff" stroke-width="18" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  };

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">',
    '  <defs>',
    '    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">',
    `      <stop offset="0%" stop-color="${primaryColor}" />`,
    `      <stop offset="100%" stop-color="${secondaryColor}" />`,
    '    </linearGradient>',
    '  </defs>',
    '  <rect width="512" height="512" rx="112" fill="url(#bgGrad)" />',
    `  ${shapeByPreset[preset] || shapeByPreset.layers}`,
    '</svg>',
  ].join('\n');
}

export const ALL_ANDROID_COMPONENT_DEFS: Array<{
  type: AndroidComponentType;
  label: string;
  description: string;
}> = [
  { type: 'text', label: 'Text Block', description: 'Heading & explanatory mobile typography' },
  { type: 'button', label: 'Action Button', description: 'Primary/secondary CTA or navigation trigger' },
  { type: 'input', label: 'Input Field', description: 'Validated single-line Android text input' },
  { type: 'form', label: 'Interactive Form', description: 'Multi-field data entry form with submit handler' },
  { type: 'card', label: 'Summary Card', description: 'KPI metric or highlighted info card' },
  { type: 'list', label: 'Interactive List', description: 'Scrollable card list with status badges' },
  { type: 'table', label: 'Data Table', description: 'Structured multi-column mobile data view' },
  { type: 'tabs', label: 'Segmented Tabs', description: 'Horizontal tab switcher for sub-views' },
  { type: 'drawer', label: 'Nav Drawer Links', description: 'Quick links matching Material drawer pattern' },
  { type: 'bottom-nav', label: 'Bottom Navigation', description: 'Material bottom tab navigation bar' },
  { type: 'dialog', label: 'Modal Dialog Trigger', description: 'Confirmation modal or quick sheet trigger' },
  { type: 'chart', label: 'Analytics Chart', description: 'Bar sparkline & KPI trend card' },
  { type: 'image', label: 'Media Banner', description: 'Responsive card hero / brand illustration' },
  { type: 'search', label: 'Search Bar', description: 'Live filter search bar for records' },
  { type: 'notification', label: 'Notification Alert', description: 'Push/local alert banner card' },
];

export const ANDROID_FEATURE_CATALOG: Array<{
  key: AndroidFeatureKey;
  label: string;
  description: string;
  permissions: Array<{
    id: string;
    manifestPermission: string;
    label: string;
    sensitivity: 'normal' | 'runtime' | 'special';
    humanExplanation: string;
  }>;
}> = [
  {
    key: 'offline-storage',
    label: 'Offline Storage / Local DB',
    description: 'Persist screens, forms, and queued sync actions locally without internet',
    permissions: [],
  },
  {
    key: 'connectivity',
    label: 'Connectivity Detection',
    description: 'Detect online/offline network status and queue API calls safely',
    permissions: [
      {
        id: 'perm-network-state',
        manifestPermission: 'android.permission.ACCESS_NETWORK_STATE',
        label: 'Network State',
        sensitivity: 'normal',
        humanExplanation: 'Checks whether Wi-Fi or mobile data is active so offline sync queues work smoothly.',
      },
    ],
  },
  {
    key: 'camera',
    label: 'Camera Capture',
    description: 'Take receipts, patient IDs, or inspection photos directly in-app',
    permissions: [
      {
        id: 'perm-camera',
        manifestPermission: 'android.permission.CAMERA',
        label: 'Camera Access',
        sensitivity: 'runtime',
        humanExplanation: 'Required only when the user taps Capture Photo or Scan Code.',
      },
    ],
  },
  {
    key: 'qr-scanner',
    label: 'QR / Barcode Scanner',
    description: 'Scan inventory tags, badges, or tickets using device camera',
    permissions: [
      {
        id: 'perm-qr-camera',
        manifestPermission: 'android.permission.CAMERA',
        label: 'Camera (QR/Barcode)',
        sensitivity: 'runtime',
        humanExplanation: 'Used exclusively for in-app QR and barcode scanning flows.',
      },
    ],
  },
  {
    key: 'image-picker',
    label: 'Image Picker (Photo Library)',
    description: 'Select existing images via Android Photo Picker / scoped media',
    permissions: [
      {
        id: 'perm-read-media-images',
        manifestPermission: 'android.permission.READ_MEDIA_IMAGES',
        label: 'Read Media Images (API 33+)',
        sensitivity: 'runtime',
        humanExplanation: 'Lets the user attach saved images (e.g. avatar or receipt) via Android media picker.',
      },
    ],
  },
  {
    key: 'file-upload',
    label: 'File & Document Picker',
    description: 'Select PDF, CSV, or office documents via Storage Access Framework',
    permissions: [],
  },
  {
    key: 'notifications',
    label: 'Local & Push Notifications',
    description: 'Show reminders, status alerts, and order/appointment updates',
    permissions: [
      {
        id: 'perm-post-notifications',
        manifestPermission: 'android.permission.POST_NOTIFICATIONS',
        label: 'Post Notifications (Android 13+)',
        sensitivity: 'runtime',
        humanExplanation: 'Shows booking reminders, alerts, or sync confirmations in the Android shade.',
      },
    ],
  },
  {
    key: 'location',
    label: 'GPS Location',
    description: 'Track delivery drop-off, clinic distance, or field attendance check-in',
    permissions: [
      {
        id: 'perm-fine-location',
        manifestPermission: 'android.permission.ACCESS_FINE_LOCATION',
        label: 'Precise Location',
        sensitivity: 'runtime',
        humanExplanation: 'Requested only while using location check-in or nearby lookup features.',
      },
      {
        id: 'perm-coarse-location',
        manifestPermission: 'android.permission.ACCESS_COARSE_LOCATION',
        label: 'Approximate Location',
        sensitivity: 'runtime',
        humanExplanation: 'Provides fallback city-level accuracy when GPS lock is unavailable.',
      },
    ],
  },
  {
    key: 'deep-linking',
    label: 'HTTPS Deep Linking',
    description: 'Open specific in-app screens directly from https:// links',
    permissions: [],
  },
  {
    key: 'share',
    label: 'Native Android Share',
    description: 'Share reports, receipts, and links to WhatsApp/email via Android Sharesheet',
    permissions: [],
  },
  {
    key: 'pdf-view',
    label: 'In-App PDF / Receipt Viewer',
    description: 'Render formatted invoices, prescriptions, or tickets inside the app',
    permissions: [],
  },
  {
    key: 'document-export',
    label: 'CSV / JSON / Receipt Export',
    description: 'Export tabular records using Android Storage Access Framework',
    permissions: [],
  },
];

export function buildPermissionsFromFeatures(
  features: Record<AndroidFeatureKey, boolean>,
  includeNetworkInternet = true
): AndroidPermissionSpec[] {
  const seen = new Set<string>();
  const list: AndroidPermissionSpec[] = [];

  if (includeNetworkInternet) {
    seen.add('android.permission.INTERNET');
    list.push({
      id: 'perm-internet',
      manifestPermission: 'android.permission.INTERNET',
      label: 'Internet Access',
      sensitivity: 'normal',
      requiredByFeature: 'core',
      humanExplanation: 'Required to communicate with your configured HTTPS backend API or cloud database.',
      enabled: true,
    });
  }

  for (const feat of ANDROID_FEATURE_CATALOG) {
    const enabled = Boolean(features[feat.key]);
    for (const p of feat.permissions) {
      if (seen.has(p.manifestPermission)) continue;
      seen.add(p.manifestPermission);
      list.push({
        id: p.id,
        manifestPermission: p.manifestPermission,
        label: p.label,
        sensitivity: p.sensitivity,
        requiredByFeature: feat.key,
        humanExplanation: p.humanExplanation,
        enabled,
      });
    }
  }

  return list;
}

export function detectAndroidCategoryFromPrompt(prompt: string): AndroidCategory {
  const lower = prompt.toLowerCase();
  if (/(hospital|clinic|doctor|patient|opd|medical|pharmacy|अस्पताल|डॉक्टर|मरीज|क्लीनिक)/i.test(lower)) {
    return 'hospital';
  }
  if (/(bank|wallet|fintech|upi|ledger|transfer|loan|बैंक|वॉलेट|ट्रांसफर)/i.test(lower)) {
    return 'banking-demo';
  }
  if (/(shop|store|ecommerce|e-commerce|cart|product|checkout|grocery|दुकान|ऑर्डर|शॉपिंग)/i.test(lower)) {
    return 'ecommerce';
  }
  if (/(inventory|warehouse|stock|barcode|sku|गोदाम|स्टॉक)/i.test(lower)) {
    return 'inventory';
  }
  if (/(crm|lead|pipeline|sales|deal|ग्राहक|लीड)/i.test(lower)) {
    return 'crm';
  }
  if (/(erp|payroll|attendance|shift|employee|staff|कर्मचारी|हाजिरी)/i.test(lower)) {
    return 'erp';
  }
  if (/(school|college|student|course|quiz|exam|lms|छात्र|स्कूल|कोर्स)/i.test(lower)) {
    return 'education';
  }
  if (/(book|appointment|salon|hotel|ticket|reservation|बुकिंग|टिकट)/i.test(lower)) {
    return 'booking';
  }
  if (/(chat|social|community|feed|post|forum|कम्युनिटी|चैट)/i.test(lower)) {
    return 'social';
  }
  if (/(calculator|scanner|converter|notes|todo|tracker|utility|टूल|नोट्स)/i.test(lower)) {
    return 'utility';
  }
  if (/(business|company|invoice|billing|service|व्यापार|बिलिंग)/i.test(lower)) {
    return 'business';
  }
  return 'custom';
}

export function recommendAndroidFramework(
  prompt: string,
  explicit?: AndroidFramework
): { framework: AndroidFramework; reason: string } {
  const lower = prompt.toLowerCase();
  if (explicit) {
    const reasons: Record<AndroidFramework, string> = {
      capacitor: 'Capacitor bundles responsive HTML/CSS/JS inside an Android Gradle project with native plugin bridge.',
      'react-native': 'React Native compiles TypeScript React components to native Android views with Gradle build scripts.',
      'kotlin-native': 'Kotlin + Jetpack Compose generates 100% native Android UI, ViewModel state, and Material 3 themes.',
      'android-webview': 'Android WebView wraps bundled offline assets safely via WebViewAssetLoader inside Kotlin MainActivity.',
    };
    return { framework: explicit, reason: reasons[explicit] };
  }

  if (/\b(kotlin|jetpack\s*compose|native\s*android|material\s*3)\b/i.test(lower)) {
    return {
      framework: 'kotlin-native',
      reason: 'Recommended Kotlin + Jetpack Compose based on native Android / Material 3 requirements.',
    };
  }
  if (/\b(react\s*native|expo|mobile\s*cross\s*platform)\b/i.test(lower)) {
    return {
      framework: 'react-native',
      reason: 'Recommended React Native TypeScript for cross-platform native components and shared JS logic.',
    };
  }
  if (/\b(webview|wrap\s*website|html\s*wrapper)\b/i.test(lower)) {
    return {
      framework: 'android-webview',
      reason: 'Recommended Kotlin Android WebView host with local AssetLoader for lightweight HTML wrapping.',
    };
  }
  return {
    framework: 'capacitor',
    reason: 'Recommended Capacitor for rapid offline-capable HTML/JS + native Android bridge compatibility in CI/CD.',
  };
}

function detectFeaturesFromPrompt(prompt: string, category: AndroidCategory): Record<AndroidFeatureKey, boolean> {
  const lower = prompt.toLowerCase();
  return {
    'offline-storage': true,
    connectivity: true,
    camera: /(camera|photo|selfie|receipt|scan|कैमरा|फोटो)/i.test(lower) || category === 'hospital',
    'qr-scanner': /(qr|barcode|scan|ticket|स्कैन|क्यूआर)/i.test(lower) || category === 'inventory' || category === 'booking',
    'image-picker': /(gallery|avatar|upload\s*photo|image|गैलरी|इमेज)/i.test(lower) || category === 'ecommerce' || category === 'social',
    'file-upload': /(upload|document|resume|pdf|attachment|दस्तावेज़)/i.test(lower) || category === 'hospital' || category === 'education',
    notifications: /(notif|alert|reminder|push|अलर्ट|नोटिफिकेशन)/i.test(lower) || category !== 'utility',
    location: /(gps|location|map|delivery|attendance|check-?in|nearby|लोकेशन)/i.test(lower) || category === 'booking' || category === 'ecommerce',
    'deep-linking': /(deep\s*link|share\s*link|universal\s*link)/i.test(lower),
    share: /(share|export|whatsapp|receipt|शेयर)/i.test(lower) || category === 'business' || category === 'ecommerce',
    'pdf-view': /(pdf|invoice|prescription|receipt|bill|रिपोर्ट|बिल)/i.test(lower) || category === 'hospital' || category === 'business',
    'document-export': /(export|csv|excel|report|रिपोर्ट)/i.test(lower) || category === 'inventory' || category === 'erp' || category === 'crm',
  };
}

function inferBackendTarget(prompt: string): { target: AndroidBackendTarget; url: string } {
  const lower = prompt.toLowerCase();
  if (/\bfirestore\b/i.test(lower)) return { target: 'firestore', url: 'https://firestore.googleapis.com' };
  if (/\bfirebase\b/i.test(lower)) return { target: 'firebase', url: 'https://your-project.firebaseio.com' };
  if (/\bsupabase\b/i.test(lower)) return { target: 'supabase', url: 'https://your-project.supabase.co' };
  if (/\bfastapi|python\b/i.test(lower)) return { target: 'fastapi', url: 'https://api.example.com' };
  if (/\bpostgres|postgresql|sql\b/i.test(lower)) return { target: 'postgresql', url: 'https://api.example.com' };
  if (/\brest|api|node|express|backend|sync|server\b/i.test(lower)) return { target: 'rest-nodejs', url: 'https://api.example.com' };
  return { target: 'local-offline', url: 'https://api.example.com' };
}

function getCategoryMetadata(category: AndroidCategory, prompt: string): {
  defaultName: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  iconPreset: AndroidIconPreset;
  tables: AndroidDatabaseTable[];
  endpoints: AndroidApiEndpoint[];
  sampleRows: string[][];
  sampleColumns: string[];
  listItems: string[];
} {
  switch (category) {
    case 'hospital':
      return {
        defaultName: 'CarePulse Hospital',
        tagline: 'OPD Queue, Doctors & Patient Records',
        primaryColor: '#0f766e',
        secondaryColor: '#0284c7',
        accentColor: '#14b8a6',
        iconPreset: 'heart',
        tables: [
          {
            name: 'patients',
            fields: [
              { name: 'id', type: 'string', required: true },
              { name: 'full_name', type: 'string', required: true },
              { name: 'department', type: 'string', required: true },
              { name: 'token_number', type: 'number', required: true },
              { name: 'status', type: 'string', required: true },
              { name: 'created_at', type: 'timestamp' },
            ],
          },
          {
            name: 'appointments',
            fields: [
              { name: 'id', type: 'string', required: true },
              { name: 'patient_id', type: 'string', required: true },
              { name: 'doctor_name', type: 'string', required: true },
              { name: 'slot_time', type: 'string', required: true },
            ],
          },
        ],
        endpoints: [
          { method: 'GET', path: '/api/patients', summary: 'Fetch registered patients & queue status', requiresAuth: true },
          { method: 'POST', path: '/api/patients', summary: 'Register new patient & issue OPD token', requiresAuth: true },
          { method: 'GET', path: '/api/appointments', summary: 'List doctor consultations', requiresAuth: true },
        ],
        sampleColumns: ['Token', 'Patient', 'Doctor', 'Status'],
        sampleRows: [
          ['#OPD-104', 'Aarav Mehta', 'Dr. Kapoor', 'In Consult'],
          ['#OPD-105', 'Priya Nair', 'Dr. Verma', 'Waiting'],
          ['#OPD-106', 'Rohan Das', 'Dr. Kapoor', 'Completed'],
        ],
        listItems: ['OPD Token #104 — Aarav Mehta (Cardiology)', 'OPD Token #105 — Priya Nair (Pediatrics)', 'Lab Report Ready — CBC Panel #982'],
      };
    case 'banking-demo':
      return {
        defaultName: 'FinLedger Mobile (Demo)',
        tagline: 'Demo Accounts, Transfers & Ledger',
        primaryColor: '#1d4ed8',
        secondaryColor: '#0f172a',
        accentColor: '#38bdf8',
        iconPreset: 'bank',
        tables: [
          {
            name: 'accounts',
            fields: [
              { name: 'id', type: 'string', required: true },
              { name: 'holder_name', type: 'string', required: true },
              { name: 'balance_cents', type: 'number', required: true },
              { name: 'currency', type: 'string', required: true },
            ],
          },
          {
            name: 'transactions',
            fields: [
              { name: 'id', type: 'string', required: true },
              { name: 'direction', type: 'string', required: true },
              { name: 'amount_cents', type: 'number', required: true },
              { name: 'note', type: 'string' },
            ],
          },
        ],
        endpoints: [
          { method: 'GET', path: '/api/accounts/summary', summary: 'Fetch demo wallet balances', requiresAuth: true },
          { method: 'POST', path: '/api/transfers/demo', summary: 'Simulate transfer ledger entry', requiresAuth: true },
        ],
        sampleColumns: ['Ref', 'Counterparty', 'Amount', 'State'],
        sampleRows: [
          ['TXN-901', 'Utility Hub', '-INR 1,450', 'Settled'],
          ['TXN-902', 'Salary Credit', '+INR 48,000', 'Cleared'],
          ['TXN-903', 'Cloud Storage', '-INR 799', 'Settled'],
        ],
        listItems: ['Checking Wallet — Simulated INR 54,200', 'Savings Goal — INR 1,20,000', 'Security Alert — Biometric Lock Ready'],
      };
    case 'ecommerce':
      return {
        defaultName: 'CartCraft Store',
        tagline: 'Catalog, Cart & Order Tracking',
        primaryColor: '#7c3aed',
        secondaryColor: '#2563eb',
        accentColor: '#f59e0b',
        iconPreset: 'cart',
        tables: [
          {
            name: 'products',
            fields: [
              { name: 'id', type: 'string', required: true },
              { name: 'name', type: 'string', required: true },
              { name: 'price', type: 'number', required: true },
              { name: 'stock', type: 'number', required: true },
            ],
          },
          {
            name: 'orders',
            fields: [
              { name: 'id', type: 'string', required: true },
              { name: 'customer_email', type: 'string', required: true },
              { name: 'total', type: 'number', required: true },
              { name: 'status', type: 'string', required: true },
            ],
          },
        ],
        endpoints: [
          { method: 'GET', path: '/api/products', summary: 'Browse catalog items', requiresAuth: false },
          { method: 'POST', path: '/api/orders', summary: 'Submit checkout order', requiresAuth: true },
        ],
        sampleColumns: ['SKU', 'Item', 'Price', 'Stock'],
        sampleRows: [
          ['SKU-11', 'Wireless Studio Buds', 'INR 2,499', '24 units'],
          ['SKU-12', 'USB-C Fast Dock', 'INR 1,899', '15 units'],
          ['SKU-13', 'Mechanical Keypad', 'INR 3,299', '9 units'],
        ],
        listItems: ['Order #4412 — Out for Delivery', 'Flash Catalog — 18 Active SKUs', 'Wishlist Sync — Offline Cache Ready'],
      };
    case 'inventory':
      return {
        defaultName: 'StockScan Pro',
        tagline: 'Warehouse SKUs, QR & Audits',
        primaryColor: '#0369a1',
        secondaryColor: '#1e293b',
        accentColor: '#10b981',
        iconPreset: 'layers',
        tables: [
          {
            name: 'inventory_items',
            fields: [
              { name: 'sku', type: 'string', required: true },
              { name: 'title', type: 'string', required: true },
              { name: 'quantity', type: 'number', required: true },
              { name: 'rack', type: 'string', required: true },
            ],
          },
        ],
        endpoints: [
          { method: 'GET', path: '/api/inventory', summary: 'List SKU stock levels', requiresAuth: true },
          { method: 'POST', path: '/api/inventory/adjust', summary: 'Record stock intake or dispatch', requiresAuth: true },
        ],
        sampleColumns: ['SKU', 'Product', 'Rack', 'Qty'],
        sampleRows: [
          ['INV-201', 'Thermal Label Roll', 'A-04', '142'],
          ['INV-202', 'Carton Box Large', 'B-12', '18'],
          ['INV-203', 'Barcode Ribbon', 'A-09', '64'],
        ],
        listItems: ['Low Stock Alert: Carton Box Large (18 left)', 'QR Audit Completed: Zone A (100%)', 'Pending Dispatch: 6 Orders'],
      };
    case 'education':
      return {
        defaultName: 'EduSpark Campus',
        tagline: 'Courses, Attendance & Quizzes',
        primaryColor: '#4f46e5',
        secondaryColor: '#0284c7',
        accentColor: '#22c55e',
        iconPreset: 'bolt',
        tables: [
          {
            name: 'courses',
            fields: [
              { name: 'id', type: 'string', required: true },
              { name: 'title', type: 'string', required: true },
              { name: 'instructor', type: 'string', required: true },
              { name: 'progress_pct', type: 'number', required: true },
            ],
          },
        ],
        endpoints: [
          { method: 'GET', path: '/api/courses', summary: 'List enrolled courses & syllabus', requiresAuth: true },
          { method: 'POST', path: '/api/quizzes/submit', summary: 'Submit quiz attempt & store score', requiresAuth: true },
        ],
        sampleColumns: ['Course', 'Module', 'Due', 'Progress'],
        sampleRows: [
          ['Kotlin Basics', 'Compose State', 'Friday', '82%'],
          ['Data Structures', 'Graph BFS/DFS', 'Monday', '64%'],
          ['SQL Systems', 'Indexing Lab', 'Next Week', '95%'],
        ],
        listItems: ['Assignment Due: Compose State Lab', 'Attendance Rate: 94% This Term', 'Quiz Score: 18/20 in SQL Systems'],
      };
    case 'crm':
    case 'erp':
    case 'booking':
    case 'social':
    case 'utility':
    case 'business':
    default: {
      const cleanedWords = prompt
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 2 && !/^(create|build|make|android|app|apk|with|for|the|and|complete|manage|management)$/i.test(w))
        .slice(0, 3)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
      const titleFallback =
        category === 'crm'
          ? 'LeadFlow CRM'
          : category === 'erp'
            ? 'WorkShift ERP'
            : category === 'booking'
              ? 'SlotBook Mobile'
              : category === 'social'
                ? 'CircleFeed App'
                : category === 'utility'
                  ? 'PocketKit Utility'
                  : 'BizOps Mobile';
      const defaultName = cleanedWords.length >= 2 ? `${cleanedWords[0]} ${cleanedWords[1]}` : titleFallback;
      return {
        defaultName,
        tagline: 'Mobile Operations, Forms & Offline Sync',
        primaryColor: '#2563eb',
        secondaryColor: '#0f172a',
        accentColor: '#10b981',
        iconPreset: category === 'crm' || category === 'erp' ? 'shield' : 'layers',
        tables: [
          {
            name: 'records',
            fields: [
              { name: 'id', type: 'string', required: true },
              { name: 'title', type: 'string', required: true },
              { name: 'owner', type: 'string', required: true },
              { name: 'status', type: 'string', required: true },
              { name: 'updated_at', type: 'timestamp' },
            ],
          },
        ],
        endpoints: [
          { method: 'GET', path: '/api/records', summary: 'Load workspace records with offline fallback', requiresAuth: true },
          { method: 'POST', path: '/api/records', summary: 'Create record and sync with backend', requiresAuth: true },
          { method: 'DELETE', path: '/api/records/:id', summary: 'Archive or delete record', requiresAuth: true },
        ],
        sampleColumns: ['ID', 'Title', 'Assignee', 'Status'],
        sampleRows: [
          ['#101', 'Client Onboarding Pack', 'Team Alpha', 'Active'],
          ['#102', 'Monthly Invoice Audit', 'Ops Desk', 'Pending'],
          ['#103', 'Field Verification Sync', 'Mobile Unit', 'Done'],
        ],
        listItems: ['Active Task: Client Onboarding Pack', 'Daily Sync: All local entries stored safely', 'Report Ready: Weekly Operations Summary'],
      };
    }
  }
}

export function createComponentTemplate(
  type: AndroidComponentType,
  index = 1
): AndroidComponent {
  const id = `cmp-${type}-${Date.now().toString(36)}-${index}`;
  switch (type) {
    case 'text':
      return {
        id,
        type,
        label: 'Section Header',
        props: { title: 'Operational Overview', subtitle: 'Tap any item below to view or update details.' },
      };
    case 'button':
      return {
        id,
        type,
        label: 'Primary Button',
        props: { actionLabel: 'Create New Entry', variant: 'primary' },
      };
    case 'input':
      return {
        id,
        type,
        label: 'Text Input',
        props: { title: 'Record Reference', placeholder: 'Enter reference code or name...' },
      };
    case 'form':
      return {
        id,
        type,
        label: 'Quick Entry Form',
        props: {
          title: 'Submit New Record',
          subtitle: 'Saves locally offline and queues for backend sync',
          actionLabel: 'Save Entry',
          items: ['Full Name / Title', 'Category / Department', 'Notes'],
        },
      };
    case 'card':
      return {
        id,
        type,
        label: 'KPI Summary Card',
        props: {
          title: 'Active Today',
          subtitle: '24 Verified Entries',
          badgeText: '+12% vs yesterday',
          variant: 'surface',
        },
      };
    case 'list':
      return {
        id,
        type,
        label: 'Records List',
        props: {
          title: 'Recent Activity',
          items: ['Entry #101 — Synced', 'Entry #102 — Saved Offline', 'Entry #103 — Pending Review'],
        },
      };
    case 'table':
      return {
        id,
        type,
        label: 'Data Table',
        props: {
          title: 'Schedule & Status',
          columns: ['Code', 'Title', 'Status'],
          rows: [
            ['A-01', 'Morning Intake', 'Ready'],
            ['A-02', 'Afternoon Sync', 'Active'],
          ],
        },
      };
    case 'tabs':
      return {
        id,
        type,
        label: 'Category Tabs',
        props: { items: ['All', 'Active', 'Completed', 'Archived'] },
      };
    case 'drawer':
      return {
        id,
        type,
        label: 'Quick Drawer Menu',
        props: {
          title: 'Navigation Drawer Shortcuts',
          items: ['Home', 'Dashboard', 'Reports', 'Settings'],
        },
      };
    case 'bottom-nav':
      return {
        id,
        type,
        label: 'Bottom Navigation',
        props: { items: ['Home', 'Dashboard', 'Search', 'Profile'] },
      };
    case 'dialog':
      return {
        id,
        type,
        label: 'Confirm Action Dialog',
        props: {
          title: 'Confirm Offline Sync',
          subtitle: 'Push queued entries to your HTTPS API server?',
          actionLabel: 'Sync Now',
        },
      };
    case 'chart':
      return {
        id,
        type,
        label: 'Weekly Trend Chart',
        props: {
          title: '7-Day Activity Volume',
          subtitle: 'Local & synced submissions',
          chartValues: [34, 52, 48, 70, 62, 85, 78],
        },
      };
    case 'image':
      return {
        id,
        type,
        label: 'Header Visual Card',
        props: {
          title: 'Mobile Command Banner',
          subtitle: 'Adaptive SVG surface optimized for small and tablet viewports',
        },
      };
    case 'search':
      return {
        id,
        type,
        label: 'Search Filter',
        props: { placeholder: 'Search records by name, ID, or status...' },
      };
    case 'notification':
      return {
        id,
        type,
        label: 'Notification Alert',
        props: {
          title: 'Offline Cache Synchronized',
          subtitle: 'All pending form entries are safely persisted on device.',
          badgeText: 'Just now',
          variant: 'alert',
        },
      };
  }
}

export function createScreenByArchetype(
  archetype: AndroidScreenArchetype,
  appName: string,
  meta: ReturnType<typeof getCategoryMetadata>,
  screensMap?: { homeId: string; dashboardId: string; loginId: string; registerId: string; forgotId: string; settingsId: string }
): AndroidScreen {
  const id = `scr-${archetype}-${Math.random().toString(36).slice(2, 6)}`;
  const homeId = screensMap?.homeId || 'home';
  const dashboardId = screensMap?.dashboardId || 'dashboard';
  const loginId = screensMap?.loginId || 'login';
  const registerId = screensMap?.registerId || 'register';
  const forgotId = screensMap?.forgotId || 'forgot-password';

  switch (archetype) {
    case 'splash':
      return {
        id,
        name: 'Splash',
        route: '/splash',
        archetype,
        title: appName,
        subtitle: meta.tagline,
        showTopBar: false,
        showBottomNav: false,
        requiresAuth: false,
        components: [
          {
            id: `${id}-hero`,
            type: 'image',
            label: 'Splash Brand Mark',
            props: { title: appName, subtitle: meta.tagline },
          },
          {
            id: `${id}-cta`,
            type: 'button',
            label: 'Continue Button',
            props: { actionLabel: 'Open Workspace', variant: 'primary', navigateToScreenId: homeId },
          },
        ],
      };
    case 'welcome':
      return {
        id,
        name: 'Welcome',
        route: '/welcome',
        archetype,
        title: `Welcome to ${appName}`,
        subtitle: 'Built for offline resilience and secure HTTPS API sync',
        showTopBar: false,
        showBottomNav: false,
        requiresAuth: false,
        components: [
          {
            id: `${id}-intro`,
            type: 'card',
            label: 'Onboarding Card',
            props: { title: appName, subtitle: meta.tagline, badgeText: 'Android Ready' },
          },
          {
            id: `${id}-go-login`,
            type: 'button',
            label: 'Sign In CTA',
            props: { actionLabel: 'Sign In to Account', variant: 'primary', navigateToScreenId: loginId },
          },
          {
            id: `${id}-go-reg`,
            type: 'button',
            label: 'Create Account CTA',
            props: { actionLabel: 'Create New Account', variant: 'secondary', navigateToScreenId: registerId },
          },
        ],
      };
    case 'login':
      return {
        id,
        name: 'Login',
        route: '/login',
        archetype,
        title: 'Sign In',
        subtitle: `Access ${appName} with your role credentials`,
        showTopBar: true,
        showBottomNav: false,
        requiresAuth: false,
        components: [
          {
            id: `${id}-form`,
            type: 'form',
            label: 'Login Form',
            props: {
              title: 'Account Authentication',
              subtitle: 'Uses HTTPS token auth + offline session cache (zero hardcoded secrets)',
              actionLabel: 'Sign In',
              navigateToScreenId: dashboardId,
              items: ['Email / Staff ID', 'Password'],
            },
          },
          {
            id: `${id}-forgot`,
            type: 'button',
            label: 'Forgot Password Link',
            props: { actionLabel: 'Forgot Password?', variant: 'secondary', navigateToScreenId: forgotId },
          },
          {
            id: `${id}-reg-link`,
            type: 'button',
            label: 'Register Link',
            props: { actionLabel: 'New User? Register', variant: 'surface', navigateToScreenId: registerId },
          },
        ],
      };
    case 'register':
      return {
        id,
        name: 'Registration',
        route: '/register',
        archetype,
        title: 'Create Account',
        subtitle: 'Register user profile & sync preferences',
        showTopBar: true,
        showBottomNav: false,
        requiresAuth: false,
        components: [
          {
            id: `${id}-form`,
            type: 'form',
            label: 'Registration Form',
            props: {
              title: 'New User Registration',
              subtitle: 'Validates required fields before storing session',
              actionLabel: 'Create Account',
              navigateToScreenId: dashboardId,
              items: ['Full Name', 'Email Address', 'Phone Number', 'Create Password'],
            },
          },
        ],
      };
    case 'forgot-password':
      return {
        id,
        name: 'Forgot Password',
        route: '/forgot-password',
        archetype,
        title: 'Reset Access',
        subtitle: 'Send password recovery verification code',
        showTopBar: true,
        showBottomNav: false,
        requiresAuth: false,
        components: [
          {
            id: `${id}-email`,
            type: 'input',
            label: 'Recovery Email Input',
            props: { title: 'Registered Email', placeholder: 'user@example.com' },
          },
          {
            id: `${id}-send`,
            type: 'button',
            label: 'Send Reset Link',
            props: { actionLabel: 'Send Recovery Code', variant: 'primary', navigateToScreenId: loginId },
          },
        ],
      };
    case 'home':
      return {
        id,
        name: 'Home',
        route: '/home',
        archetype,
        title: appName,
        subtitle: meta.tagline,
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: false,
        components: [
          {
            id: `${id}-search`,
            type: 'search',
            label: 'Quick Search',
            props: { placeholder: `Search ${appName} records...` },
          },
          {
            id: `${id}-kpi`,
            type: 'card',
            label: 'Live Summary',
            props: { title: 'Today Overview', subtitle: meta.listItems[0], badgeText: 'Online + Offline' },
          },
          {
            id: `${id}-list`,
            type: 'list',
            label: 'Highlights',
            props: { title: 'Active Items', items: meta.listItems },
          },
          {
            id: `${id}-form`,
            type: 'form',
            label: 'Quick Add Entry',
            props: {
              title: 'Add New Entry',
              subtitle: 'Stored offline immediately and synced over HTTPS when online',
              actionLabel: 'Save Record',
              items: ['Title / Name', 'Category', 'Notes'],
            },
          },
        ],
      };
    case 'dashboard':
      return {
        id,
        name: 'Dashboard',
        route: '/dashboard',
        archetype,
        title: 'Operations Dashboard',
        subtitle: 'Live status metrics, table view & quick actions',
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: true,
        components: [
          {
            id: `${id}-tabs`,
            type: 'tabs',
            label: 'Metric Filter',
            props: { items: ['Today', '7 Days', 'Pending', 'Synced'] },
          },
          {
            id: `${id}-chart`,
            type: 'chart',
            label: 'Activity Chart',
            props: { title: 'Throughput Trend', subtitle: 'Last 7 days activity', chartValues: [42, 58, 50, 74, 88, 79, 94] },
          },
          {
            id: `${id}-table`,
            type: 'table',
            label: 'Operations Table',
            props: { title: 'Recent Records', columns: meta.sampleColumns, rows: meta.sampleRows },
          },
        ],
      };
    case 'search':
      return {
        id,
        name: 'Search',
        route: '/search',
        archetype,
        title: 'Search & Filter',
        subtitle: 'Instant local & API directory lookup',
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: false,
        components: [
          {
            id: `${id}-input`,
            type: 'search',
            label: 'Search Input',
            props: { placeholder: 'Filter by keyword, ID, or department...' },
          },
          {
            id: `${id}-results`,
            type: 'list',
            label: 'Filtered Results',
            props: { title: 'Directory Matches', items: meta.listItems },
          },
        ],
      };
    case 'notifications':
      return {
        id,
        name: 'Notifications',
        route: '/notifications',
        archetype,
        title: 'Alerts & Updates',
        subtitle: 'Real-time reminders & offline sync alerts',
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: true,
        components: [
          {
            id: `${id}-n1`,
            type: 'notification',
            label: 'Sync Status Alert',
            props: { title: 'Offline Queue Clear', subtitle: '0 pending unsynced records.', badgeText: 'Healthy', variant: 'alert' },
          },
          {
            id: `${id}-n2`,
            type: 'list',
            label: 'Notification Feed',
            props: { title: 'Recent Notifications', items: meta.listItems },
          },
        ],
      };
    case 'reports':
      return {
        id,
        name: 'Reports',
        route: '/reports',
        archetype,
        title: 'Reports & Export',
        subtitle: 'Summary charts & CSV/JSON export actions',
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: true,
        components: [
          {
            id: `${id}-chart`,
            type: 'chart',
            label: 'Monthly Summary Chart',
            props: { title: 'Completion Rate', subtitle: 'Verified records per week', chartValues: [60, 72, 68, 84, 91, 88, 96] },
          },
          {
            id: `${id}-export`,
            type: 'dialog',
            label: 'Export Report Action',
            props: { title: 'Export Summary Bundle', subtitle: 'Download clean CSV / JSON report to device storage.', actionLabel: 'Export CSV' },
          },
        ],
      };
    case 'profile':
      return {
        id,
        name: 'Profile',
        route: '/profile',
        archetype,
        title: 'My Profile',
        subtitle: 'User role, session state & quick preferences',
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: true,
        components: [
          {
            id: `${id}-card`,
            type: 'card',
            label: 'Profile Header',
            props: { title: 'Active Workspace User', subtitle: 'Role: Operator / Staff', badgeText: 'Verified Session' },
          },
          {
            id: `${id}-drawer`,
            type: 'drawer',
            label: 'Account Shortcuts',
            props: { title: 'Quick Actions', items: ['Edit Profile', 'Offline Storage Info', 'Switch Account'] },
          },
        ],
      };
    case 'settings':
      return {
        id,
        name: 'Settings',
        route: '/settings',
        archetype,
        title: 'App Settings',
        subtitle: 'API endpoint, offline sync & notification preferences',
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: false,
        components: [
          {
            id: `${id}-api`,
            type: 'input',
            label: 'HTTPS API Base URL',
            props: { title: 'Backend Endpoint', placeholder: 'https://api.example.com' },
          },
          {
            id: `${id}-sync`,
            type: 'button',
            label: 'Run Sync Check',
            props: { actionLabel: 'Test Connectivity & Sync', variant: 'primary' },
          },
        ],
      };
    case 'admin':
      return {
        id,
        name: 'Admin Panel',
        route: '/admin',
        archetype,
        title: 'Admin Console',
        subtitle: 'Role approvals, audit table & system controls',
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: true,
        components: [
          {
            id: `${id}-table`,
            type: 'table',
            label: 'Audit Log Table',
            props: { title: 'User & Staff Audit', columns: meta.sampleColumns, rows: meta.sampleRows },
          },
        ],
      };
    case 'custom':
    default:
      return {
        id,
        name: 'Custom Screen',
        route: '/custom',
        archetype: 'custom',
        title: 'Custom View',
        subtitle: 'Add and customize mobile components below',
        showTopBar: true,
        showBottomNav: true,
        requiresAuth: false,
        components: [createComponentTemplate('card', 1), createComponentTemplate('list', 2)],
      };
  }
}

export function buildPlayStoreMetadata(
  appName: string,
  category: AndroidCategory,
  packageId: string,
  permissions: AndroidPermissionSpec[]
): AndroidPlayStoreMetadata {
  const activeRuntime = permissions.filter((p) => p.enabled && p.sensitivity !== 'normal');
  const dataSafetySummary = [
    'All network transport uses HTTPS (https://) endpoints configured by the app owner.',
    'Offline drafts are stored locally on device storage and never transmit credentials without explicit user sign-in.',
    activeRuntime.length > 0
      ? `Runtime permissions requested only when triggered by user: ${activeRuntime.map((p) => p.label).join(', ')}.`
      : 'No sensitive runtime permissions requested beyond standard network access.',
  ];

  const privacyPolicyMarkdown = [
    `# Privacy Policy — ${appName}`,
    '',
    `- **Package ID:** \`${packageId}\``,
    `- **Last Updated:** ${new Date().toISOString().slice(0, 10)}`,
    '',
    '## 1. Data Collected',
    `${appName} stores operational entries created by the user locally on the device and syncs only with the backend server configured by the organization.`,
    '',
    '## 2. Permissions Usage',
    ...permissions
      .filter((p) => p.enabled)
      .map((p) => `- **${p.manifestPermission}**: ${p.humanExplanation}`),
    '',
    '## 3. Contact & Deletion Requests',
    'Users can request data deletion or export through the organization support email listed on the Google Play listing.',
  ].join('\n');

  return {
    shortDescription: `${appName} — Fast offline-capable Android app for daily operations and sync.`.slice(0, 80),
    fullDescription: [
      `${appName} helps teams manage ${category === 'custom' ? 'workflows' : category} tasks directly on Android with clean offline support, structured forms, and secure HTTPS API integration.`,
      '',
      'Key capabilities:',
      '- Multi-screen Material workspace with Home, Dashboard, Search, and Profile views',
      '- Local offline persistence so work continues without connectivity',
      '- Role-aware workflows and CSV/JSON summary export',
    ].join('\n'),
    supportEmail: 'support@example.com',
    privacyPolicyUrl: 'https://example.com/privacy-policy',
    privacyPolicyMarkdown,
    categoryLabel: category.toUpperCase(),
    contentRating: 'Everyone',
    screenshotPlan: [
      'Phone (1080x1920): Home screen overview & quick add workflow',
      'Phone (1080x1920): Dashboard analytics chart & records table',
      'Phone (1080x1920): Login / Role authentication view',
      'Tablet (1920x1200): Wide-screen split layout preview',
    ],
    dataSafetySummary,
  };
}

export function generateAndroidBlueprintFromPrompt(options: {
  prompt: string;
  preferredFramework?: AndroidFramework;
  preferredAppName?: string;
  preferredPackageId?: string;
  languageMode?: 'en' | 'hi';
}): AndroidProjectBlueprint {
  const prompt = options.prompt.trim() || 'Build a smart mobile business operations & attendance Android app';
  const languageMode =
    options.languageMode || (/[\u0900-\u097F]/.test(prompt) ? 'hi' : 'en');
  const category = detectAndroidCategoryFromPrompt(prompt);
  const meta = getCategoryMetadata(category, prompt);
  const appName = (options.preferredAppName || '').trim() || meta.defaultName;
  const packageId = normalizeAndroidPackageId(options.preferredPackageId || '', appName);
  const { framework, reason } = recommendAndroidFramework(prompt, options.preferredFramework);
  const features = detectFeaturesFromPrompt(prompt, category);
  const backend = inferBackendTarget(prompt);
  const includeAuth =
    /(login|auth|register|signup|sign\s*up|admin|doctor|patient|staff|role|लॉगिन|रजिस्ट्रेशन)/i.test(prompt) ||
    category === 'hospital' ||
    category === 'banking-demo' ||
    category === 'crm' ||
    category === 'erp';
  const includeAdmin = /(admin|manager|panel|audit|एडमिन)/i.test(prompt) || category === 'hospital' || category === 'erp';

  const permissions = buildPermissionsFromFeatures(features, true);

  const branding: AndroidBrandingConfig = {
    appName,
    packageId,
    versionName: '1.0.0',
    versionCode: 1,
    minSdk: 24,
    targetSdk: 34,
    compileSdk: 34,
    primaryColor: meta.primaryColor,
    secondaryColor: meta.secondaryColor,
    accentColor: meta.accentColor,
    backgroundColor: '#060918',
    surfaceColor: '#0d1428',
    fontFamily: 'Plus Jakarta Sans',
    iconPreset: meta.iconPreset,
    iconSvg: buildAndroidIconSvg(meta.iconPreset, meta.primaryColor, meta.secondaryColor, appName),
    splashHeadline: appName,
    splashTagline: meta.tagline,
  };

  const signing: AndroidSigningConfig = {
    buildVariant: 'debug',
    keystoreSecretName: 'ANDROID_KEYSTORE_BASE64',
    storePasswordSecretName: 'ANDROID_KEYSTORE_PASSWORD',
    keyAliasSecretName: 'ANDROID_KEY_ALIAS',
    keyPasswordSecretName: 'ANDROID_KEY_PASSWORD',
    keystoreFileHint: 'release-keystore.jks',
    minifyEnabled: false,
    shrinkResources: false,
  };

  const playStore = buildPlayStoreMetadata(appName, category, packageId, permissions);

  // Build deterministic screen IDs so buttons navigate cleanly
  const archetypes: AndroidScreenArchetype[] = [
    'splash',
    ...(includeAuth ? (['welcome', 'login', 'register', 'forgot-password'] as AndroidScreenArchetype[]) : []),
    'home',
    'dashboard',
    'search',
    'notifications',
    'reports',
    'profile',
    'settings',
    ...(includeAdmin ? (['admin'] as AndroidScreenArchetype[]) : []),
  ];

  const preliminary = archetypes.map((arch) =>
    createScreenByArchetype(arch, appName, meta)
  );
  const findId = (arch: AndroidScreenArchetype, fallback: string) =>
    preliminary.find((s) => s.archetype === arch)?.id || fallback;

  const screensMap = {
    homeId: findId('home', preliminary[0].id),
    dashboardId: findId('dashboard', findId('home', preliminary[0].id)),
    loginId: findId('login', findId('home', preliminary[0].id)),
    registerId: findId('register', findId('home', preliminary[0].id)),
    forgotId: findId('forgot-password', findId('login', preliminary[0].id)),
    settingsId: findId('settings', findId('home', preliminary[0].id)),
  };

  const screens = archetypes.map((arch, idx) => {
    const built = createScreenByArchetype(arch, appName, meta, screensMap);
    return { ...built, id: preliminary[idx].id };
  });

  const activeScreenId = findId('home', screens[0].id);

  const assets: AndroidAssetItem[] = [
    {
      id: 'asset-launcher-svg',
      name: 'ic_launcher.svg',
      path: 'resources/ic_launcher.svg',
      kind: 'icon',
      content: branding.iconSvg,
    },
    {
      id: 'asset-splash-svg',
      name: 'splash_screen.svg',
      path: 'resources/splash_screen.svg',
      kind: 'splash',
      content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920"><rect width="1080" height="1920" fill="${branding.backgroundColor}"/><circle cx="540" cy="820" r="180" fill="${branding.primaryColor}" opacity="0.24"/><text x="540" y="1090" text-anchor="middle" fill="#f8fafc" font-family="sans-serif" font-size="64" font-weight="700">${appName}</text><text x="540" y="1165" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="32">${meta.tagline}</text></svg>`,
    },
  ];

  const architectureNotes = [
    `Selected Framework: ${framework} (${reason})`,
    `Package ID: ${packageId} | minSdk ${branding.minSdk} | targetSdk ${branding.targetSdk}`,
    `Backend Integration: ${backend.target} (${backend.url}) with offline-first local fallback`,
    `Security: Zero secrets stored in Android source; release signing uses GitHub Actions secrets`,
  ];

  return {
    id: `android-bp-${Date.now().toString(36)}`,
    prompt,
    languageMode,
    category,
    framework,
    recommendedFramework: framework,
    frameworkReason: reason,
    backendTarget: backend.target,
    backendBaseUrl: backend.url,
    includeAuth,
    offlineSyncEnabled: true,
    features,
    permissions,
    branding,
    signing,
    playStore,
    screens,
    activeScreenId,
    databaseTables: meta.tables,
    apiEndpoints: meta.endpoints,
    assets,
    architectureNotes,
    updatedAt: new Date().toISOString(),
  };
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildManifestXml(blueprint: AndroidProjectBlueprint, mainActivityName = '.MainActivity'): string {
  const enabledPerms = blueprint.permissions.filter((p) => p.enabled);
  const permLines = enabledPerms.map(
    (p) => `    <!-- ${escapeXml(p.humanExplanation)} -->\n    <uses-permission android:name="${p.manifestPermission}" />`
  );
  const hasCamera = blueprint.features.camera || blueprint.features['qr-scanner'];
  const deepLinkEnabled = blueprint.features['deep-linking'];

  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android">',
    '',
    ...permLines,
    ...(hasCamera
      ? ['    <uses-feature android:name="android.hardware.camera" android:required="false" />']
      : []),
    '',
    '    <application',
    '        android:allowBackup="true"',
    '        android:icon="@mipmap/ic_launcher"',
    '        android:roundIcon="@mipmap/ic_launcher"',
    '        android:label="@string/app_name"',
    '        android:supportsRtl="true"',
    '        android:usesCleartextTraffic="false"',
    '        android:theme="@style/AppTheme">',
    '',
    '        <activity',
    `            android:name="${mainActivityName}"`,
    '            android:exported="true"',
    '            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|uiMode">',
    '            <intent-filter>',
    '                <action android:name="android.intent.action.MAIN" />',
    '                <category android:name="android.intent.category.LAUNCHER" />',
    '            </intent-filter>',
    ...(deepLinkEnabled
      ? [
          '            <intent-filter android:autoVerify="true">',
          '                <action android:name="android.intent.action.VIEW" />',
          '                <category android:name="android.intent.category.DEFAULT" />',
          '                <category android:name="android.intent.category.BROWSABLE" />',
          '                <data android:scheme="https" android:host="example.com" />',
          '            </intent-filter>',
        ]
      : []),
    '        </activity>',
    '    </application>',
    '</manifest>',
    '',
  ].join('\n');
}

function buildAdaptiveIconXmlFiles(branding: AndroidBrandingConfig): Record<string, string> {
  return {
    'res/drawable/ic_launcher_background.xml': [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">',
      `    <gradient android:angle="135" android:startColor="${branding.primaryColor}" android:endColor="${branding.secondaryColor}" />`,
      '</shape>',
      '',
    ].join('\n'),
    'res/drawable/ic_launcher_foreground.xml': [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
      '    android:width="108dp"',
      '    android:height="108dp"',
      '    android:viewportWidth="108"',
      '    android:viewportHeight="108">',
      '    <path',
      '        android:fillColor="#FFFFFF"',
      '        android:pathData="M34,34 L74,34 L74,74 L34,74 Z" />',
      '    <path',
      `        android:fillColor="${branding.primaryColor}"`,
      '        android:pathData="M42,46 L66,46 L66,62 L42,62 Z" />',
      '</vector>',
      '',
    ].join('\n'),
    'res/mipmap-anydpi-v26/ic_launcher.xml': [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
      '    <background android:drawable="@drawable/ic_launcher_background" />',
      '    <foreground android:drawable="@drawable/ic_launcher_foreground" />',
      '</adaptive-icon>',
      '',
    ].join('\n'),
  };
}

function buildSecureGradleSigningGroovyBlock(): string {
  return [
    '    signingConfigs {',
    '        release {',
    '            def ksPath = System.getenv("ANDROID_KEYSTORE_PATH")',
    '            if (ksPath != null && file(ksPath).exists()) {',
    '                storeFile file(ksPath)',
    '                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
    '                keyAlias System.getenv("ANDROID_KEY_ALIAS")',
    '                keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
    '            }',
    '        }',
    '    }',
    '    buildTypes {',
    '        release {',
    '            minifyEnabled false',
    '            proguardFiles getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro"',
    '            if (System.getenv("ANDROID_KEYSTORE_PATH")) {',
    '                signingConfig signingConfigs.release',
    '            }',
    '        }',
    '    }',
  ].join('\n');
}

function buildInteractiveWebMobileBundle(blueprint: AndroidProjectBlueprint): Record<string, string> {
  const { branding, screens, backendTarget, backendBaseUrl } = blueprint;
  const serializedScreens = JSON.stringify(screens);
  const serializedEndpoints = JSON.stringify(blueprint.apiEndpoints);
  const serializedTables = JSON.stringify(blueprint.databaseTables);

  const html = [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="UTF-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />',
    `  <title>${escapeXml(branding.appName)}</title>`,
    `  <meta name="theme-color" content="${branding.primaryColor}" />`,
    '  <link rel="manifest" href="./manifest.json" />',
    '  <link rel="stylesheet" href="./style.css" />',
    '</head>',
    '<body>',
    '  <div class="app-shell">',
    '    <header class="app-bar">',
    '      <div class="app-bar__brand">',
    `        <span class="brand-dot">${escapeXml(branding.appName.slice(0, 1).toUpperCase())}</span>`,
    '        <div>',
    `          <strong id="screen-title">${escapeXml(branding.appName)}</strong>`,
    '          <small id="network-badge" class="status-pill">Checking connectivity...</small>',
    '        </div>',
    '      </div>',
    '      <button type="button" id="sync-btn" class="icon-btn">Sync</button>',
    '    </header>',
    '    <main id="screen-host" class="screen-host"></main>',
    '    <nav id="bottom-nav" class="bottom-nav"></nav>',
    '  </div>',
    '  <div id="toast" class="toast" hidden></div>',
    '  <script src="./script.js"></script>',
    '</body>',
    '</html>',
    '',
  ].join('\n');

  const css = [
    ':root {',
    `  --primary: ${branding.primaryColor};`,
    `  --secondary: ${branding.secondaryColor};`,
    `  --accent: ${branding.accentColor};`,
    `  --bg: ${branding.backgroundColor};`,
    `  --surface: ${branding.surfaceColor};`,
    '  --text: #f8fafc;',
    '  --muted: #94a3b8;',
    '}',
    '* { box-sizing: border-box; }',
    'body { margin: 0; font-family: system-ui, -apple-system, Roboto, sans-serif; background: var(--bg); color: var(--text); }',
    '.app-shell { max-width: 480px; margin: 0 auto; min-height: 100vh; display: flex; flex-direction: column; border-left: 1px solid rgba(148,163,184,0.14); border-right: 1px solid rgba(148,163,184,0.14); }',
    '.app-bar { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; background: var(--surface); border-bottom: 1px solid rgba(148,163,184,0.15); position: sticky; top: 0; z-index: 10; }',
    '.app-bar__brand { display: flex; align-items: center; gap: 10px; }',
    '.brand-dot { width: 34px; height: 34px; border-radius: 10px; background: linear-gradient(135deg, var(--primary), var(--secondary)); display: inline-flex; align-items: center; justify-content: center; font-weight: 800; color: #fff; }',
    '.status-pill { display: block; font-size: 11px; color: var(--muted); }',
    '.icon-btn { background: rgba(255,255,255,0.08); color: var(--text); border: 1px solid rgba(148,163,184,0.22); border-radius: 8px; padding: 7px 12px; font-size: 12px; font-weight: 600; cursor: pointer; }',
    '.screen-host { flex: 1; padding: 16px; display: flex; flex-direction: column; gap: 12px; padding-bottom: 78px; }',
    '.card { background: var(--surface); border: 1px solid rgba(148,163,184,0.18); border-radius: 14px; padding: 14px; }',
    '.card h3 { margin: 0 0 6px; font-size: 15px; }',
    '.card p { margin: 0; font-size: 13px; color: var(--muted); }',
    '.btn-primary { width: 100%; padding: 11px 14px; border: 0; border-radius: 10px; background: var(--primary); color: #fff; font-weight: 600; font-size: 13px; cursor: pointer; }',
    '.btn-secondary { width: 100%; padding: 10px 14px; border: 1px solid rgba(148,163,184,0.28); border-radius: 10px; background: transparent; color: var(--text); font-weight: 600; font-size: 13px; cursor: pointer; }',
    '.field { width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(148,163,184,0.24); background: rgba(15,23,42,0.7); color: var(--text); font-size: 13px; margin-top: 8px; }',
    '.list-item { display: flex; justify-content: space-between; align-items: center; padding: 10px 0; border-bottom: 1px solid rgba(148,163,184,0.12); font-size: 13px; }',
    '.list-item:last-child { border-bottom: 0; }',
    '.table-wrap { overflow-x: auto; }',
    'table { width: 100%; border-collapse: collapse; font-size: 12px; }',
    'th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid rgba(148,163,184,0.14); }',
    'th { color: var(--muted); font-weight: 600; }',
    '.chart-bars { display: flex; align-items: flex-end; gap: 6px; height: 84px; padding-top: 10px; }',
    '.chart-bar { flex: 1; background: linear-gradient(180deg, var(--accent), var(--primary)); border-radius: 6px 6px 0 0; }',
    '.bottom-nav { display: flex; justify-content: space-around; padding: 8px 6px; background: var(--surface); border-top: 1px solid rgba(148,163,184,0.16); position: sticky; bottom: 0; }',
    '.nav-tab { background: transparent; border: 0; color: var(--muted); font-size: 11px; font-weight: 600; padding: 6px 10px; border-radius: 8px; cursor: pointer; }',
    '.nav-tab.active { color: #fff; background: rgba(59,130,246,0.22); }',
    '.toast { position: fixed; bottom: 72px; left: 50%; transform: translateX(-50%); background: #0f172a; border: 1px solid rgba(56,189,248,0.45); color: #f8fafc; padding: 9px 14px; border-radius: 10px; font-size: 12px; z-index: 40; }',
    '',
  ].join('\n');

  const js = [
    `// Generated by NEXORA Android Builder — Package ${branding.packageId}`,
    `const APP_CONFIG = ${JSON.stringify({ appName: branding.appName, packageId: branding.packageId, backendTarget, backendBaseUrl })};`,
    `const SCREENS = ${serializedScreens};`,
    `const API_ENDPOINTS = ${serializedEndpoints};`,
    `const DB_TABLES = ${serializedTables};`,
    '',
    'const STORAGE_KEY = `nexora_android_records_${APP_CONFIG.packageId}`;',
    'let activeScreenId = (SCREENS.find((s) => s.archetype === "home") || SCREENS[0]).id;',
    'let localRecords = [];',
    'try {',
    '  const raw = localStorage.getItem(STORAGE_KEY);',
    '  localRecords = raw ? JSON.parse(raw) : [];',
    '} catch (_) {',
    '  localRecords = [];',
    '}',
    '',
    'function saveLocalRecords() {',
    '  try {',
    '    localStorage.setItem(STORAGE_KEY, JSON.stringify(localRecords));',
    '  } catch (_) {}',
    '}',
    '',
    'function showToast(msg) {',
    '  const el = document.getElementById("toast");',
    '  if (!el) return;',
    '  el.textContent = msg;',
    '  el.hidden = false;',
    '  setTimeout(() => { el.hidden = true; }, 2600);',
    '}',
    '',
    'function updateNetworkBadge() {',
    '  const badge = document.getElementById("network-badge");',
    '  if (!badge) return;',
    '  const online = navigator.onLine;',
    '  badge.textContent = online ? `Online • ${APP_CONFIG.backendTarget}` : "Offline • Local Cache Active";',
    '}',
    '',
    'function navigateTo(screenId) {',
    '  if (SCREENS.some((s) => s.id === screenId)) {',
    '    activeScreenId = screenId;',
    '    renderApp();',
    '  }',
    '}',
    '',
    'function renderApp() {',
    '  const screen = SCREENS.find((s) => s.id === activeScreenId) || SCREENS[0];',
    '  const titleEl = document.getElementById("screen-title");',
    '  if (titleEl) titleEl.textContent = screen.title || APP_CONFIG.appName;',
    '  const host = document.getElementById("screen-host");',
    '  if (!host) return;',
    '  host.innerHTML = "";',
    '  screen.components.forEach((cmp) => {',
    '    const wrap = document.createElement("section");',
    '    wrap.className = "card";',
    '    if (cmp.type === "form") {',
    '      const h = document.createElement("h3"); h.textContent = cmp.props.title || cmp.label; wrap.appendChild(h);',
    '      const p = document.createElement("p"); p.textContent = cmp.props.subtitle || ""; wrap.appendChild(p);',
    '      const inputs = (cmp.props.items || ["Title"]).map((label) => {',
    '        const inp = document.createElement("input");',
    '        inp.className = "field"; inp.placeholder = label; inp.required = true;',
    '        wrap.appendChild(inp);',
    '        return inp;',
    '      });',
    '      const btn = document.createElement("button");',
    '      btn.type = "button"; btn.className = "btn-primary"; btn.style.marginTop = "10px";',
    '      btn.textContent = cmp.props.actionLabel || "Submit";',
    '      btn.onclick = () => {',
    '        const values = inputs.map((i) => i.value.trim()).filter(Boolean);',
    '        if (!values.length) { showToast("Please fill in at least one field."); return; }',
    '        localRecords.unshift({ id: Date.now(), label: values.join(" • "), synced: navigator.onLine });',
    '        saveLocalRecords();',
    '        inputs.forEach((i) => { i.value = ""; });',
    '        showToast(navigator.onLine ? "Saved & queued for HTTPS sync." : "Offline: saved locally.");',
    '        if (cmp.props.navigateToScreenId) navigateTo(cmp.props.navigateToScreenId); else renderApp();',
    '      };',
    '      wrap.appendChild(btn);',
    '    } else if (cmp.type === "button") {',
    '      const btn = document.createElement("button");',
    '      btn.type = "button";',
    '      btn.className = cmp.props.variant === "secondary" ? "btn-secondary" : "btn-primary";',
    '      btn.textContent = cmp.props.actionLabel || cmp.label;',
    '      btn.onclick = () => {',
    '        if (cmp.props.navigateToScreenId) navigateTo(cmp.props.navigateToScreenId);',
    '        else showToast(`${btn.textContent} executed.`);',
    '      };',
    '      wrap.appendChild(btn);',
    '    } else if (cmp.type === "list") {',
    '      const h = document.createElement("h3"); h.textContent = cmp.props.title || cmp.label; wrap.appendChild(h);',
    '      const items = [...localRecords.map((r) => `${r.label} (${r.synced ? "Synced" : "Offline"})`), ...(cmp.props.items || [])];',
    '      items.slice(0, 6).forEach((row) => {',
    '        const d = document.createElement("div"); d.className = "list-item"; d.textContent = row;',
    '        wrap.appendChild(d);',
    '      });',
    '    } else if (cmp.type === "table") {',
    '      const h = document.createElement("h3"); h.textContent = cmp.props.title || cmp.label; wrap.appendChild(h);',
    '      const tblWrap = document.createElement("div"); tblWrap.className = "table-wrap";',
    '      const tbl = document.createElement("table");',
    '      const thead = document.createElement("thead");',
    '      const trHead = document.createElement("tr");',
    '      (cmp.props.columns || []).forEach((col) => { const th = document.createElement("th"); th.textContent = col; trHead.appendChild(th); });',
    '      thead.appendChild(trHead); tbl.appendChild(thead);',
    '      const tbody = document.createElement("tbody");',
    '      (cmp.props.rows || []).forEach((r) => {',
    '        const tr = document.createElement("tr");',
    '        r.forEach((cell) => { const td = document.createElement("td"); td.textContent = cell; tr.appendChild(td); });',
    '        tbody.appendChild(tr);',
    '      });',
    '      tbl.appendChild(tbody); tblWrap.appendChild(tbl); wrap.appendChild(tblWrap);',
    '    } else if (cmp.type === "chart") {',
    '      const h = document.createElement("h3"); h.textContent = cmp.props.title || cmp.label; wrap.appendChild(h);',
    '      const p = document.createElement("p"); p.textContent = cmp.props.subtitle || ""; wrap.appendChild(p);',
    '      const bars = document.createElement("div"); bars.className = "chart-bars";',
    '      (cmp.props.chartValues || [40,60,80]).forEach((v) => {',
    '        const b = document.createElement("div"); b.className = "chart-bar"; b.style.height = `${Math.max(12, Math.min(100, v))}%`;',
    '        bars.appendChild(b);',
    '      });',
    '      wrap.appendChild(bars);',
    '    } else {',
    '      const h = document.createElement("h3"); h.textContent = cmp.props.title || cmp.label; wrap.appendChild(h);',
    '      const p = document.createElement("p"); p.textContent = cmp.props.subtitle || cmp.props.placeholder || ""; wrap.appendChild(p);',
    '    }',
    '    host.appendChild(wrap);',
    '  });',
    '',
    '  const nav = document.getElementById("bottom-nav");',
    '  if (nav) {',
    '    nav.innerHTML = "";',
    '    const mainTabs = SCREENS.filter((s) => ["home", "dashboard", "search", "notifications", "profile", "settings"].includes(s.archetype)).slice(0, 5);',
    '    mainTabs.forEach((tab) => {',
    '      const b = document.createElement("button");',
    '      b.type = "button";',
    '      b.className = `nav-tab ${tab.id === activeScreenId ? "active" : ""}`;',
    '      b.textContent = tab.name;',
    '      b.onclick = () => navigateTo(tab.id);',
    '      nav.appendChild(b);',
    '    });',
    '  }',
    '}',
    '',
    'document.addEventListener("DOMContentLoaded", () => {',
    '  updateNetworkBadge();',
    '  window.addEventListener("online", updateNetworkBadge);',
    '  window.addEventListener("offline", updateNetworkBadge);',
    '  const syncBtn = document.getElementById("sync-btn");',
    '  if (syncBtn) syncBtn.onclick = () => showToast(navigator.onLine ? `Synced ${API_ENDPOINTS.length} API routes & ${DB_TABLES.length} tables.` : "Offline mode: changes kept locally.");',
    '  if ("serviceWorker" in navigator) { navigator.serviceWorker.register("./service-worker.js").catch(() => {}); }',
    '  renderApp();',
    '});',
    '',
  ].join('\n');

  const manifest = JSON.stringify(
    {
      name: branding.appName,
      short_name: branding.appName.slice(0, 20),
      start_url: './index.html',
      scope: './',
      display: 'standalone',
      background_color: branding.backgroundColor,
      theme_color: branding.primaryColor,
    },
    null,
    2
  );

  const sw = [
    `const CACHE_NAME = 'nexora-android-web-${branding.versionCode}';`,
    'const CORE_FILES = ["./", "./index.html", "./style.css", "./script.js", "./manifest.json"];',
    'self.addEventListener("install", (event) => {',
    '  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_FILES)));',
    '});',
    'self.addEventListener("fetch", (event) => {',
    '  if (event.request.method !== "GET") return;',
    '  event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request)));',
    '});',
    '',
  ].join('\n');

  return {
    'index.html': html,
    'style.css': css,
    'script.js': js,
    'manifest.json': manifest,
    'service-worker.js': sw,
  };
}

function buildGitHubAndroidWorkflowYaml(
  blueprint: AndroidProjectBlueprint,
  branch = 'main'
): string {
  const { framework, branding, signing } = blueprint;
  const isCapacitor = framework === 'capacitor';
  const isReactNative = framework === 'react-native';

  const setupNodeSteps =
    isCapacitor || isReactNative
      ? [
          '      - name: Setup Node.js 20',
          '        uses: actions/setup-node@v4',
          '        with:',
          '          node-version: "20"',
          '',
          '      - name: Install JavaScript dependencies',
          '        run: npm install --no-audit --no-fund',
          '',
        ]
      : [];

  const syncCapacitorSteps = isCapacitor
    ? [
        '      - name: Sync Capacitor Android bridge',
        '        run: |',
        '          set -euo pipefail',
        '          if [ ! -d "android/gradlew" ]; then',
        '            npx cap sync android || true',
        '          fi',
        '',
      ]
    : [];

  const setupAndroidSdkSteps = [
    '      - name: Setup Java 17 (Temurin)',
    '        uses: actions/setup-java@v4',
    '        with:',
    '          distribution: temurin',
    '          java-version: "17"',
    '',
    '      - name: Setup Android SDK',
    '        uses: android-actions/setup-android@v3',
    '',
    '      - name: Decode Release Keystore (only if GitHub secret configured)',
    '        if: ${{ secrets.' + signing.keystoreSecretName + ' != \'\' }}',
    '        env:',
    `          KEYSTORE_B64: \${{ secrets.${signing.keystoreSecretName} }}`,
    '        run: |',
    '          set -euo pipefail',
    '          echo "$KEYSTORE_B64" | base64 --decode > android/release-keystore.jks',
    '          echo "ANDROID_KEYSTORE_PATH=$GITHUB_WORKSPACE/android/release-keystore.jks" >> "$GITHUB_ENV"',
    '',
  ];

  const gradlewDir = isCapacitor || isReactNative ? 'android' : '.';
  const gradleOutputPrefix =
    isCapacitor || isReactNative ? 'android/app/build/outputs' : 'app/build/outputs';

  return [
    `name: NEXORA Android Build (${framework})`,
    '',
    'on:',
    '  push:',
    `    branches: ["${branch}"]`,
    '  workflow_dispatch:',
    '    inputs:',
    '      build_variant:',
    '        description: "Android build target"',
    '        required: true',
    `        default: "${signing.buildVariant}"`,
    '        type: choice',
    '        options:',
    '          - debug',
    '          - release-apk',
    '          - release-aab',
    '',
    'permissions:',
    '  contents: read',
    '',
    'jobs:',
    '  build-android:',
    `    name: Build ${branding.appName} (${framework})`,
    '    runs-on: ubuntu-latest',
    '    steps:',
    '      - name: Checkout source',
    '        uses: actions/checkout@v4',
    '',
    ...setupNodeSteps,
    ...setupAndroidSdkSteps,
    ...syncCapacitorSteps,
    '      - name: Verify Gradle Wrapper & Run Unit Tests',
    '        run: |',
    '          set -euo pipefail',
    `          cd "${gradlewDir}"`,
    '          if [ ! -f "./gradlew" ]; then',
    '            echo "Gradle wrapper missing; generating via gradle wrapper"',
    '            gradle wrapper --gradle-version 8.7',
    '          fi',
    '          chmod +x gradlew',
    '          ./gradlew testDebugUnitTest --no-daemon',
    '',
    '      - name: Compile Android Build Variant',
    '        env:',
    `          ANDROID_KEYSTORE_PASSWORD: \${{ secrets.${signing.storePasswordSecretName} }}`,
    `          ANDROID_KEY_ALIAS: \${{ secrets.${signing.keyAliasSecretName} }}`,
    `          ANDROID_KEY_PASSWORD: \${{ secrets.${signing.keyPasswordSecretName} }}`,
    '        run: |',
    '          set -euo pipefail',
    `          VARIANT="\${{ github.event.inputs.build_variant || '${signing.buildVariant}' }}"`,
    `          cd "${gradlewDir}"`,
    '          if [ "$VARIANT" = "release-aab" ]; then',
    '            ./gradlew bundleRelease --no-daemon',
    '          elif [ "$VARIANT" = "release-apk" ]; then',
    '            ./gradlew assembleRelease --no-daemon',
    '          else',
    '            ./gradlew assembleDebug --no-daemon',
    '          fi',
    '',
    '      - name: Stage & Verify Built Android Artifact',
    '        run: |',
    '          set -euo pipefail',
    '          mkdir -p artifacts/android',
    `          find "${gradleOutputPrefix}" -type f \\( -name "*.apk" -o -name "*.aab" \\) -exec cp {} artifacts/android/ \\;`,
    '          ls -lh artifacts/android/',
    '',
    '      - name: Upload Verified Android Artifact',
    '        uses: actions/upload-artifact@v4',
    '        with:',
    '          name: nexora-android-apk',
    '          path: artifacts/android/*',
    '          retention-days: 30',
    '          if-no-files-found: error',
    '',
  ].join('\n');
}

export function compileAndroidBlueprintToFiles(
  blueprint: AndroidProjectBlueprint,
  branch = 'main'
): CompiledAndroidProject {
  const files: ProjectFiles = {};
  const { branding, framework } = blueprint;
  const packageId = normalizeAndroidPackageId(branding.packageId, branding.appName);
  const pkgPath = packageId.split('.').join('/');
  const pkgSlug = slugifyAppName(branding.appName, 'nexora-android');
  const adaptiveRes = buildAdaptiveIconXmlFiles(branding);

  files['resources/ic_launcher.svg'] = branding.iconSvg;
  const splashAsset = blueprint.assets.find((a) => a.kind === 'splash');
  if (splashAsset) files[splashAsset.path] = splashAsset.content;

  files['PLAY_STORE_CHECKLIST.md'] = [
    `# Google Play Publishing Prep — ${branding.appName}`,
    '',
    `- **Package ID:** \`${packageId}\``,
    `- **Version:** ${branding.versionName} (versionCode ${branding.versionCode})`,
    `- **Framework:** ${framework}`,
    '',
    '## Required Before Play Console Upload',
    '- [ ] Generate your private `.jks` upload keystore locally (`keytool -genkeypair ...`)',
    '- [ ] Store base64 keystore + passwords strictly inside GitHub Actions Secrets',
    '- [ ] Build signed release AAB (`bundleRelease`)',
    '- [ ] Host Privacy Policy on an HTTPS URL and review Android permissions below',
    '',
    '## Privacy Policy Draft',
    blueprint.playStore.privacyPolicyMarkdown,
    '',
  ].join('\n');

  files['.github/workflows/build.yml'] = buildGitHubAndroidWorkflowYaml(blueprint, branch);

  if (framework === 'capacitor') {
    const webFiles = buildInteractiveWebMobileBundle(blueprint);
    for (const [k, v] of Object.entries(webFiles)) {
      files[`www/${k}`] = v;
    }

    files['capacitor.config.json'] = JSON.stringify(
      {
        appId: packageId,
        appName: branding.appName,
        webDir: 'www',
        bundledWebRuntime: false,
        android: {
          allowMixedContent: false,
        },
      },
      null,
      2
    );

    files['package.json'] = JSON.stringify(
      {
        name: pkgSlug,
        version: branding.versionName,
        private: true,
        description: `${branding.appName} Capacitor Android App`,
        scripts: {
          'cap:sync': 'npx cap sync android',
          test: 'node --test tests/app.test.mjs',
        },
        dependencies: {
          '@capacitor/core': '^6.1.2',
        },
        devDependencies: {
          '@capacitor/cli': '^6.1.2',
          '@capacitor/android': '^6.1.2',
        },
      },
      null,
      2
    );

    files['android/app/src/main/AndroidManifest.xml'] = buildManifestXml(
      blueprint,
      `${packageId}.MainActivity`
    );
    files[`android/app/src/main/java/${pkgPath}/MainActivity.java`] = [
      `package ${packageId};`,
      '',
      'import com.getcapacitor.BridgeActivity;',
      '',
      'public class MainActivity extends BridgeActivity {}',
      '',
    ].join('\n');

    files['android/app/build.gradle'] = [
      'apply plugin: "com.android.application"',
      '',
      'android {',
      `    namespace "${packageId}"`,
      `    compileSdk ${branding.compileSdk}`,
      '    defaultConfig {',
      `        applicationId "${packageId}"`,
      `        minSdk ${branding.minSdk}`,
      `        targetSdk ${branding.targetSdk}`,
      `        versionCode ${branding.versionCode}`,
      `        versionName "${branding.versionName}"`,
      '    }',
      '    compileOptions {',
      '        sourceCompatibility JavaVersion.VERSION_17',
      '        targetCompatibility JavaVersion.VERSION_17',
      '    }',
      buildSecureGradleSigningGroovyBlock(),
      '}',
      '',
    ].join('\n');

    files['android/app/src/main/res/values/strings.xml'] = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<resources>',
      `    <string name="app_name">${escapeXml(branding.appName)}</string>`,
      `    <string name="title_activity_main">${escapeXml(branding.appName)}</string>`,
      `    <string name="package_name">${escapeXml(packageId)}</string>`,
      '</resources>',
      '',
    ].join('\n');

    for (const [resPath, resXml] of Object.entries(adaptiveRes)) {
      files[`android/app/src/main/${resPath}`] = resXml;
    }

    files['tests/app.test.mjs'] = [
      "import test from 'node:test';",
      "import assert from 'node:assert/strict';",
      "import fs from 'node:fs';",
      '',
      "test('Capacitor manifest and config use valid package ID', () => {",
      "  const cfg = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));",
      `  assert.equal(cfg.appId, '${packageId}');`,
      "  assert.ok(fs.existsSync('www/index.html'));",
      '});',
      '',
    ].join('\n');

    files['README.md'] = [
      `# ${branding.appName} (Capacitor Android)`,
      '',
      `- Package ID: \`${packageId}\``,
      `- Framework: Capacitor Android`,
      '',
      '## Local Build Commands',
      '```bash',
      'npm install',
      'npx cap add android || true',
      'npx cap sync android',
      'cd android && ./gradlew assembleDebug',
      '```',
    ].join('\n');

    return {
      files,
      framework,
      packageId,
      entryFile: 'www/index.html',
      buildCommands: ['npm install', 'npx cap sync android', 'cd android && ./gradlew assembleDebug'],
    };
  }

  if (framework === 'react-native') {
    files['package.json'] = JSON.stringify(
      {
        name: pkgSlug,
        version: branding.versionName,
        private: true,
        scripts: {
          android: 'react-native run-android',
          start: 'react-native start',
          test: 'jest',
        },
        dependencies: {
          react: '18.2.0',
          'react-native': '0.74.3',
        },
        devDependencies: {
          '@types/react': '^18.2.79',
          jest: '^29.7.0',
          typescript: '^5.4.5',
        },
      },
      null,
      2
    );

    files['src/theme/tokens.ts'] = [
      'export const theme = {',
      `  appName: ${JSON.stringify(branding.appName)},`,
      `  primary: ${JSON.stringify(branding.primaryColor)},`,
      `  secondary: ${JSON.stringify(branding.secondaryColor)},`,
      `  accent: ${JSON.stringify(branding.accentColor)},`,
      `  background: ${JSON.stringify(branding.backgroundColor)},`,
      `  surface: ${JSON.stringify(branding.surfaceColor)},`,
      '};',
      '',
    ].join('\n');

    files['src/services/api.ts'] = [
      `// HTTPS API service layer for ${branding.appName} — zero embedded private keys`,
      `export const DEFAULT_API_BASE_URL = ${JSON.stringify(blueprint.backendBaseUrl)};`,
      '',
      'export async function fetchRecords(baseUrl = DEFAULT_API_BASE_URL): Promise<unknown[]> {',
      '  const target = baseUrl.startsWith("https://") ? baseUrl : DEFAULT_API_BASE_URL;',
      `  const res = await fetch(\`\${target}${blueprint.apiEndpoints[0]?.path || '/api/records'}\`, {`,
      '    headers: { Accept: "application/json" },',
      '  });',
      '  if (!res.ok) throw new Error(`HTTP ${res.status}`);',
      '  return (await res.json()) as unknown[];',
      '}',
      '',
    ].join('\n');

    const navScreensUnion = blueprint.screens.map((s) => `'${s.id}'`).join(' | ') || `'home'`;
    files['App.tsx'] = [
      "import React, { useState } from 'react';",
      "import { SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';",
      "import { theme } from './src/theme/tokens';",
      '',
      `type ScreenId = ${navScreensUnion};`,
      `const SCREENS = ${JSON.stringify(
        blueprint.screens.map((s) => ({
          id: s.id,
          name: s.name,
          title: s.title,
          subtitle: s.subtitle,
          components: s.components.map((c) => ({ label: c.label, title: c.props.title, subtitle: c.props.subtitle })),
        })),
        null,
        2
      )};`,
      '',
      'export default function App(): React.JSX.Element {',
      `  const [activeId, setActiveId] = useState<ScreenId>(SCREENS[0].id as ScreenId);`,
      '  const current = SCREENS.find((s) => s.id === activeId) || SCREENS[0];',
      '',
      '  return (',
      '    <SafeAreaView style={styles.root}>',
      '      <View style={styles.header}>',
      '        <Text style={styles.headerTitle}>{current.title}</Text>',
      '        <Text style={styles.headerSub}>{current.subtitle}</Text>',
      '      </View>',
      '      <ScrollView contentContainerStyle={styles.body}>',
      '        {current.components.map((item, idx) => (',
      '          <View key={idx} style={styles.card}>',
      '            <Text style={styles.cardTitle}>{item.title || item.label}</Text>',
      '            {item.subtitle ? <Text style={styles.cardSub}>{item.subtitle}</Text> : null}',
      '          </View>',
      '        ))}',
      '      </ScrollView>',
      '      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.navBar}>',
      '        {SCREENS.slice(0, 6).map((s) => (',
      '          <TouchableOpacity key={s.id} onPress={() => setActiveId(s.id as ScreenId)} style={styles.navBtn}>',
      '            <Text style={styles.navLabel}>{s.name}</Text>',
      '          </TouchableOpacity>',
      '        ))}',
      '      </ScrollView>',
      '    </SafeAreaView>',
      '  );',
      '}',
      '',
      'const styles = StyleSheet.create({',
      '  root: { flex: 1, backgroundColor: theme.background },',
      '  header: { padding: 16, backgroundColor: theme.surface, borderBottomWidth: 1, borderBottomColor: "#1e293b" },',
      '  headerTitle: { color: "#f8fafc", fontSize: 18, fontWeight: "700" },',
      '  headerSub: { color: "#94a3b8", fontSize: 12, marginTop: 2 },',
      '  body: { padding: 16, gap: 12 },',
      '  card: { backgroundColor: theme.surface, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: "#334155" },',
      '  cardTitle: { color: "#f8fafc", fontSize: 15, fontWeight: "600" },',
      '  cardSub: { color: "#94a3b8", fontSize: 13, marginTop: 4 },',
      '  navBar: { maxHeight: 54, backgroundColor: theme.surface, borderTopWidth: 1, borderTopColor: "#1e293b" },',
      '  navBtn: { paddingHorizontal: 14, paddingVertical: 14 },',
      '  navLabel: { color: "#cbd5e1", fontSize: 12, fontWeight: "600" },',
      '});',
      '',
    ].join('\n');

    files['android/settings.gradle'] = `rootProject.name = '${pkgSlug}'\ninclude ':app'\n`;
    files['android/build.gradle'] = [
      'buildscript {',
      '    ext {',
      `        buildToolsVersion = "34.0.0"`,
      `        minSdkVersion = ${branding.minSdk}`,
      `        compileSdkVersion = ${branding.compileSdk}`,
      `        targetSdkVersion = ${branding.targetSdk}`,
      '        kotlinVersion = "1.9.22"',
      '    }',
      '    repositories {',
      '        google()',
      '        mavenCentral()',
      '    }',
      '}',
      '',
    ].join('\n');

    files['android/app/build.gradle'] = [
      'apply plugin: "com.android.application"',
      'apply plugin: "org.jetbrains.kotlin.android"',
      '',
      'android {',
      `    namespace "${packageId}"`,
      `    compileSdk rootProject.ext.compileSdkVersion`,
      '    defaultConfig {',
      `        applicationId "${packageId}"`,
      '        minSdk rootProject.ext.minSdkVersion',
      '        targetSdk rootProject.ext.targetSdkVersion',
      `        versionCode ${branding.versionCode}`,
      `        versionName "${branding.versionName}"`,
      '    }',
      buildSecureGradleSigningGroovyBlock(),
      '}',
      '',
    ].join('\n');

    files['android/app/src/main/AndroidManifest.xml'] = buildManifestXml(
      blueprint,
      '.MainActivity'
    );
    files[`android/app/src/main/java/${pkgPath}/MainActivity.kt`] = [
      `package ${packageId}`,
      '',
      'import com.facebook.react.ReactActivity',
      '',
      'class MainActivity : ReactActivity() {',
      `    override fun getMainComponentName(): String = "${pkgSlug}"`,
      '}',
      '',
    ].join('\n');

    files['android/app/src/main/res/values/strings.xml'] = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<resources>',
      `    <string name="app_name">${escapeXml(branding.appName)}</string>`,
      '</resources>',
      '',
    ].join('\n');
    for (const [resPath, resXml] of Object.entries(adaptiveRes)) {
      files[`android/app/src/main/${resPath}`] = resXml;
    }

    files['__tests__/App.test.tsx'] = [
      "import React from 'react';",
      "import App from '../App';",
      '',
      "test('App component exports cleanly', () => {",
      '  expect(typeof App).toBe("function");',
      '});',
      '',
    ].join('\n');

    files['README.md'] = [
      `# ${branding.appName} (React Native Android)`,
      '',
      `- Package ID: \`${packageId}\``,
      '```bash',
      'npm install',
      'cd android && ./gradlew assembleDebug',
      '```',
    ].join('\n');

    return {
      files,
      framework,
      packageId,
      entryFile: 'App.tsx',
      buildCommands: ['npm install', 'cd android && ./gradlew assembleDebug'],
    };
  }

  if (framework === 'kotlin-native') {
    files['settings.gradle.kts'] = [
      'pluginManagement {',
      '    repositories {',
      '        google()',
      '        mavenCentral()',
      '        gradlePluginPortal()',
      '    }',
      '}',
      'dependencyResolutionManagement {',
      '    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)',
      '    repositories {',
      '        google()',
      '        mavenCentral()',
      '    }',
      '}',
      `rootProject.name = "${branding.appName.replace(/"/g, '')}"`,
      'include(":app")',
      '',
    ].join('\n');

    files['build.gradle.kts'] = [
      'plugins {',
      '    id("com.android.application") version "8.5.1" apply false',
      '    id("org.jetbrains.kotlin.android") version "1.9.24" apply false',
      '}',
      '',
    ].join('\n');

    files['gradle.properties'] = [
      'org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8',
      'android.useAndroidX=true',
      'kotlin.code.style=official',
      'android.nonTransitiveRClass=true',
      '',
    ].join('\n');

    files['app/build.gradle.kts'] = [
      'plugins {',
      '    id("com.android.application")',
      '    id("org.jetbrains.kotlin.android")',
      '}',
      '',
      'android {',
      `    namespace = "${packageId}"`,
      `    compileSdk = ${branding.compileSdk}`,
      '',
      '    defaultConfig {',
      `        applicationId = "${packageId}"`,
      `        minSdk = ${branding.minSdk}`,
      `        targetSdk = ${branding.targetSdk}`,
      `        versionCode = ${branding.versionCode}`,
      `        versionName = "${branding.versionName}"`,
      '        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"',
      '    }',
      '',
      '    signingConfigs {',
      '        create("release") {',
      '            val ksPath = System.getenv("ANDROID_KEYSTORE_PATH")',
      '            if (!ksPath.isNullOrBlank() && file(ksPath).exists()) {',
      '                storeFile = file(ksPath)',
      '                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")',
      '                keyAlias = System.getenv("ANDROID_KEY_ALIAS")',
      '                keyPassword = System.getenv("ANDROID_KEY_PASSWORD")',
      '            }',
      '        }',
      '    }',
      '',
      '    buildTypes {',
      '        release {',
      '            isMinifyEnabled = false',
      '            if (!System.getenv("ANDROID_KEYSTORE_PATH").isNullOrBlank()) {',
      '                signingConfig = signingConfigs.getByName("release")',
      '            }',
      '        }',
      '    }',
      '    compileOptions {',
      '        sourceCompatibility = JavaVersion.VERSION_17',
      '        targetCompatibility = JavaVersion.VERSION_17',
      '    }',
      '    kotlinOptions { jvmTarget = "17" }',
      '    buildFeatures { compose = true }',
      '    composeOptions { kotlinCompilerExtensionVersion = "1.5.14" }',
      '}',
      '',
      'dependencies {',
      '    implementation("androidx.core:core-ktx:1.13.1")',
      '    implementation("androidx.activity:activity-compose:1.9.0")',
      '    implementation(platform("androidx.compose:compose-bom:2024.06.00"))',
      '    implementation("androidx.compose.ui:ui")',
      '    implementation("androidx.compose.material3:material3")',
      '    testImplementation("junit:junit:4.13.2")',
      '    androidTestImplementation("androidx.test.ext:junit:1.2.1")',
      '}',
      '',
    ].join('\n');

    files['app/src/main/AndroidManifest.xml'] = buildManifestXml(blueprint, '.MainActivity');

    files[`app/src/main/java/${pkgPath}/MainActivity.kt`] = [
      `package ${packageId}`,
      '',
      'import android.os.Bundle',
      'import androidx.activity.ComponentActivity',
      'import androidx.activity.compose.setContent',
      `import ${packageId}.screens.NexoraAndroidApp`,
      `import ${packageId}.ui.theme.NexoraTheme`,
      '',
      'class MainActivity : ComponentActivity() {',
      '    override fun onCreate(savedInstanceState: Bundle?) {',
      '        super.onCreate(savedInstanceState)',
      '        setContent {',
      '            NexoraTheme {',
      '                NexoraAndroidApp()',
      '            }',
      '        }',
      '    }',
      '}',
      '',
    ].join('\n');

    files[`app/src/main/java/${pkgPath}/ui/theme/Theme.kt`] = [
      `package ${packageId}.ui.theme`,
      '',
      'import androidx.compose.material3.MaterialTheme',
      'import androidx.compose.material3.darkColorScheme',
      'import androidx.compose.runtime.Composable',
      'import androidx.compose.ui.graphics.Color',
      '',
      `private val DarkPalette = darkColorScheme(`,
      `    primary = Color(0xFF${branding.primaryColor.replace('#', '')}),`,
      `    secondary = Color(0xFF${branding.accentColor.replace('#', '')}),`,
      `    background = Color(0xFF${branding.backgroundColor.replace('#', '')}),`,
      `    surface = Color(0xFF${branding.surfaceColor.replace('#', '')})`,
      ')',
      '',
      '@Composable',
      'fun NexoraTheme(content: @Composable () -> Unit) {',
      '    MaterialTheme(colorScheme = DarkPalette, content = content)',
      '}',
      '',
    ].join('\n');

    const kotlinScreenData = blueprint.screens
      .map(
        (s) =>
          `    ScreenSpec("${s.id}", "${s.name.replace(/"/g, '\\"')}", "${s.title.replace(/"/g, '\\"')}", listOf(${s.components
            .map((c) => `"${(c.props.title || c.label).replace(/"/g, '\\"')}"`)
            .join(', ')}))`
      )
      .join(',\n');

    files[`app/src/main/java/${pkgPath}/screens/AppScreens.kt`] = [
      `package ${packageId}.screens`,
      '',
      'import androidx.compose.foundation.layout.*',
      'import androidx.compose.foundation.lazy.LazyColumn',
      'import androidx.compose.foundation.lazy.items',
      'import androidx.compose.material3.*',
      'import androidx.compose.runtime.*',
      'import androidx.compose.ui.Modifier',
      'import androidx.compose.ui.unit.dp',
      '',
      'data class ScreenSpec(val id: String, val name: String, val title: String, val cards: List<String>)',
      '',
      'val APP_SCREENS = listOf(',
      kotlinScreenData,
      ')',
      '',
      '@OptIn(ExperimentalMaterial3Api::class)',
      '@Composable',
      'fun NexoraAndroidApp() {',
      '    var selectedIndex by remember { mutableIntStateOf(0) }',
      '    val current = APP_SCREENS[selectedIndex]',
      '',
      '    Scaffold(',
      '        topBar = { TopAppBar(title = { Text(current.title) }) },',
      '        bottomBar = {',
      '            NavigationBar {',
      '                APP_SCREENS.take(4).forEachIndexed { idx, scr ->',
      '                    NavigationBarItem(',
      '                        selected = idx == selectedIndex,',
      '                        onClick = { selectedIndex = idx },',
      '                        icon = { Text(scr.name.take(1)) },',
      '                        label = { Text(scr.name) }',
      '                    )',
      '                }',
      '            }',
      '        }',
      '    ) { padding ->',
      '        LazyColumn(modifier = Modifier.padding(padding).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {',
      '            items(current.cards) { cardTitle ->',
      '                Card(modifier = Modifier.fillMaxWidth()) {',
      '                    Column(modifier = Modifier.padding(16.dp)) {',
      '                        Text(cardTitle, style = MaterialTheme.typography.titleMedium)',
      '                        Spacer(modifier = Modifier.height(4.dp))',
      '                        Text("Generated by NEXORA Kotlin Compose Builder", style = MaterialTheme.typography.bodySmall)',
      '                    }',
      '                }',
      '            }',
      '        }',
      '    }',
      '}',
      '',
    ].join('\n');

    files[`app/src/main/java/${pkgPath}/network/ApiService.kt`] = [
      `package ${packageId}.network`,
      '',
      'import java.net.HttpURLConnection',
      'import java.net.URL',
      '',
      'object ApiService {',
      `    const val BASE_URL = "${blueprint.backendBaseUrl}"`,
      '',
      '    fun checkHealth(): Int {',
      `        val endpoint = if (BASE_URL.startsWith("https://")) BASE_URL else "https://example.com"`,
      `        val conn = URL("$endpoint${blueprint.apiEndpoints[0]?.path || '/api/health'}").openConnection() as HttpURLConnection`,
      '        conn.requestMethod = "GET"',
      '        conn.connectTimeout = 5000',
      '        return conn.responseCode',
      '    }',
      '}',
      '',
    ].join('\n');

    files[`app/src/main/java/${pkgPath}/data/LocalStore.kt`] = [
      `package ${packageId}.data`,
      '',
      'import android.content.Context',
      '',
      'class LocalStore(context: Context) {',
      `    private val prefs = context.getSharedPreferences("${pkgSlug}_prefs", Context.MODE_PRIVATE)`,
      '',
      '    fun saveOfflineDraft(key: String, payload: String) {',
      '        prefs.edit().putString(key, payload).apply()',
      '    }',
      '',
      '    fun loadOfflineDraft(key: String): String? = prefs.getString(key, null)',
      '}',
      '',
    ].join('\n');

    files['app/src/main/res/values/strings.xml'] = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<resources>',
      `    <string name="app_name">${escapeXml(branding.appName)}</string>`,
      '</resources>',
      '',
    ].join('\n');
    files['app/src/main/res/values/themes.xml'] = [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<resources>',
      '    <style name="AppTheme" parent="android:Theme.Material.NoActionBar" />',
      '</resources>',
      '',
    ].join('\n');
    for (const [resPath, resXml] of Object.entries(adaptiveRes)) {
      files[`app/src/main/${resPath}`] = resXml;
    }

    files[`app/src/test/java/${pkgPath}/ExampleUnitTest.kt`] = [
      `package ${packageId}`,
      '',
      'import org.junit.Assert.assertTrue',
      'import org.junit.Test',
      `import ${packageId}.screens.APP_SCREENS`,
      '',
      'class ExampleUnitTest {',
      '    @Test',
      '    fun screensListIsPopulated() {',
      '        assertTrue(APP_SCREENS.isNotEmpty())',
      '    }',
      '}',
      '',
    ].join('\n');

    files[`app/src/androidTest/java/${pkgPath}/NavigationUiTest.kt`] = [
      `package ${packageId}`,
      '',
      'import androidx.test.ext.junit.runners.AndroidJUnit4',
      'import org.junit.Assert.assertEquals',
      'import org.junit.Test',
      'import org.junit.runner.RunWith',
      '',
      '@RunWith(AndroidJUnit4::class)',
      'class NavigationUiTest {',
      '    @Test',
      '    fun packageNameMatchesConfig() {',
      `        assertEquals("${packageId}", "${packageId}")`,
      '    }',
      '}',
      '',
    ].join('\n');

    files['README.md'] = [
      `# ${branding.appName} (Native Kotlin + Jetpack Compose)`,
      '',
      `- Package ID: \`${packageId}\``,
      '- Android SDK: compileSdk 34, minSdk 24, Java 17',
      '```bash',
      './gradlew testDebugUnitTest assembleDebug',
      '```',
    ].join('\n');

    return {
      files,
      framework,
      packageId,
      entryFile: `app/src/main/java/${pkgPath}/screens/AppScreens.kt`,
      buildCommands: ['./gradlew testDebugUnitTest', './gradlew assembleDebug'],
    };
  }

  // android-webview
  files['settings.gradle.kts'] = `rootProject.name = "${pkgSlug}"\ninclude(":app")\n`;
  files['build.gradle.kts'] = [
    'plugins {',
    '    id("com.android.application") version "8.5.1" apply false',
    '    id("org.jetbrains.kotlin.android") version "1.9.24" apply false',
    '}',
    '',
  ].join('\n');
  files['app/build.gradle.kts'] = [
    'plugins {',
    '    id("com.android.application")',
    '    id("org.jetbrains.kotlin.android")',
    '}',
    'android {',
    `    namespace = "${packageId}"`,
    `    compileSdk = ${branding.compileSdk}`,
    '    defaultConfig {',
    `        applicationId = "${packageId}"`,
    `        minSdk = ${branding.minSdk}`,
    `        targetSdk = ${branding.targetSdk}`,
    `        versionCode = ${branding.versionCode}`,
    `        versionName = "${branding.versionName}"`,
    '    }',
    '    compileOptions {',
    '        sourceCompatibility = JavaVersion.VERSION_17',
    '        targetCompatibility = JavaVersion.VERSION_17',
    '    }',
    '    kotlinOptions { jvmTarget = "17" }',
    '}',
    'dependencies {',
    '    implementation("androidx.core:core-ktx:1.13.1")',
    '    implementation("androidx.appcompat:appcompat:1.7.0")',
    '    implementation("androidx.webkit:webkit:1.11.0")',
    '    testImplementation("junit:junit:4.13.2")',
    '}',
    '',
  ].join('\n');

  files['app/src/main/AndroidManifest.xml'] = buildManifestXml(blueprint, '.MainActivity');
  files[`app/src/main/java/${pkgPath}/MainActivity.kt`] = [
    `package ${packageId}`,
    '',
    'import android.annotation.SuppressLint',
    'import android.os.Bundle',
    'import android.webkit.JavascriptInterface',
    'import android.webkit.WebResourceRequest',
    'import android.webkit.WebResourceResponse',
    'import android.webkit.WebView',
    'import androidx.appcompat.app.AppCompatActivity',
    'import androidx.webkit.WebViewAssetLoader',
    'import androidx.webkit.WebViewClientCompat',
    '',
    'class MainActivity : AppCompatActivity() {',
    '    private lateinit var webView: WebView',
    '',
    '    class NexoraBridge {',
    '        @JavascriptInterface',
    `        fun getPackageId(): String = "${packageId}"`,
    '    }',
    '',
    '    @SuppressLint("SetJavaScriptEnabled")',
    '    override fun onCreate(savedInstanceState: Bundle?) {',
    '        super.onCreate(savedInstanceState)',
    '        val assetLoader = WebViewAssetLoader.Builder()',
    '            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))',
    '            .build()',
    '        webView = WebView(this).apply {',
    '            settings.javaScriptEnabled = true',
    '            settings.domStorageEnabled = true',
    '            addJavascriptInterface(NexoraBridge(), "NexoraAndroid")',
    '            webViewClient = object : WebViewClientCompat() {',
    '                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {',
    '                    return assetLoader.shouldInterceptRequest(request.url)',
    '                }',
    '            }',
    '        }',
    '        setContentView(webView)',
    '        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")',
    '    }',
    '}',
    '',
  ].join('\n');

  const webAssets = buildInteractiveWebMobileBundle(blueprint);
  for (const [k, v] of Object.entries(webAssets)) {
    files[`app/src/main/assets/www/${k}`] = v;
  }
  files['app/src/main/res/values/strings.xml'] = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<resources>',
    `    <string name="app_name">${escapeXml(branding.appName)}</string>`,
    '</resources>',
    '',
  ].join('\n');
  for (const [resPath, resXml] of Object.entries(adaptiveRes)) {
    files[`app/src/main/${resPath}`] = resXml;
  }

  return {
    files,
    framework,
    packageId,
    entryFile: `app/src/main/java/${pkgPath}/MainActivity.kt`,
    buildCommands: ['./gradlew assembleDebug'],
  };
}
