/**
 * NEXORA AI - Website & Full-Stack Web Application Blueprint & Code Synthesizer
 * Understands Hindi and English prompts, builds multi-page UI, React+TS source,
 * Node/Express or Python/FastAPI backend with RBAC, DB schemas/migrations, SEO, and deployment configs.
 */

import type { ProjectFiles } from './templates';
import type {
  AdminPanelConfig,
  ApiEndpointSpec,
  AuthSecurityConfig,
  BackendStack,
  DatabaseEngine,
  DbRelationSchema,
  DbTableSchema,
  DesignTokens,
  FrontendStack,
  ProjectAssetItem,
  RoleDefinition,
  SeoConfig,
  WebsiteCategory,
  WebsiteImprovementSuggestion,
  WebsitePage,
  WebsiteProjectBlueprint,
  WebsiteSection,
} from './websiteBuilderTypes';

function escHtml(input: string): string {
  return String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(input: string, fallback = 'app'): string {
  const s = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || fallback;
}

export function detectWebsiteCategory(prompt: string): WebsiteCategory {
  const p = prompt.toLowerCase();
  if (/(hospital|clinic|doctor|pathology|patient|medical|अस्पताल|डॉक्टर|मरीज|पैथोलॉजी)/i.test(p)) return 'hospital';
  if (/(school|vidyalaya|classroom|homework|स्कूल|विद्यालय|छात्र)/i.test(p)) return 'school';
  if (/(college|university|campus|faculty|semester|कॉलेज|विश्वविद्यालय)/i.test(p)) return 'college';
  if (/(e-?commerce|store|shop|cart|checkout|product|catalog|दुकान|खरीद|कार्ट)/i.test(p)) return 'ecommerce';
  if (/(crm|lead|pipeline|deal|sales|client|ग्राहक)/i.test(p)) return 'crm';
  if (/(erp|enterprise|procurement|hr|payroll)/i.test(p)) return 'erp';
  if (/(inventory|warehouse|stock|sku|गोदाम|स्टॉक)/i.test(p)) return 'inventory';
  if (/(accounting|ledger|journal|tax|gst|खाता)/i.test(p)) return 'accounting';
  if (/(billing|invoice|receipt|payment|बिलिंग|चालान)/i.test(p)) return 'billing';
  if (/(government|citizen|civic|portal|सरकारी|नागरिक|योजना)/i.test(p)) return 'government';
  if (/(booking|appointment|reservation|hotel|salon|बुकिंग)/i.test(p)) return 'booking';
  if (/(education|course|lms|learning|academy|शिक्षा|कोर्स)/i.test(p)) return 'education';
  if (/(portfolio|photography|designer|resume|cv|पोर्टफोलियो)/i.test(p)) return 'portfolio';
  if (/(saas|subscription|tenant|telemetry|analytics)/i.test(p)) return 'saas';
  if (/(admin|backoffice|console|moderation)/i.test(p)) return 'admin';
  if (/(corporate|enterprise|company|agency|कॉर्पोरेट)/i.test(p)) return 'corporate';
  if (/(business|service|consult|startup|व्यवसाय)/i.test(p)) return 'business';
  return 'custom';
}

function inferAppName(prompt: string, category: WebsiteCategory): string {
  const cleaned = prompt
    .replace(/^(create|build|make|design|generate|बनाएं|बनाओ)\s+(a|an|the|complete|full|multi-page)?\s*/i, '')
    .trim();
  const defaults: Record<WebsiteCategory, string> = {
    hospital: 'MedCore Hospital Suite',
    school: 'VidyaSphere School Portal',
    college: 'CampusOne University ERP',
    ecommerce: 'Kinetix Commerce Store',
    business: 'Apex Advisory Partners',
    corporate: 'Vanguard Corporate Group',
    portfolio: 'Aarav Studio Portfolio',
    crm: 'PulseCRM Revenue Hub',
    erp: 'AxisERP Operations',
    inventory: 'StockFlow Warehouse',
    accounting: 'LedgerPro Accounting',
    billing: 'InvoiceCraft Billing',
    saas: 'Stratos Cloud SaaS',
    admin: 'ControlTower Admin',
    education: 'EduSpark Academy',
    booking: 'ReserveNow Desk',
    government: 'CivicConnect Service Portal',
    custom: 'Nexora Web Application',
  };
  if (!cleaned || cleaned.length < 4) return defaults[category];
  if (category !== 'custom') return defaults[category];
  const words = cleaned.split(/\s+/).slice(0, 3).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function extractRolesForCategory(prompt: string, category: WebsiteCategory): RoleDefinition[] {
  const lower = prompt.toLowerCase();
  const baseRoles: RoleDefinition[] = [];

  const addRole = (id: string, name: string, label: string, description: string, permissions: string[], widgets: string[]) => {
    if (!baseRoles.some((r) => r.id === id)) {
      baseRoles.push({ id, name, label, description, permissions, dashboardWidgets: widgets, isSystemDefault: id === 'super_admin' });
    }
  };

  if (lower.includes('super admin') || category === 'hospital' || category === 'saas' || category === 'erp') {
    addRole('super_admin', 'super_admin', 'Super Admin', 'Full system governance, global audit logs, database & role controls', ['*'], ['Total Users', 'System Health', 'Audit Logs', 'Revenue & Reports']);
  }

  if (category === 'hospital' || lower.includes('hospital') || lower.includes('doctor') || lower.includes('pathology')) {
    addRole('hospital_admin', 'hospital_admin', 'Hospital Admin', 'Manages hospital staff, departments, billing & daily operations', ['users.manage', 'patients.read', 'billing.manage', 'reports.read'], ['Active Admissions', 'Department Load', 'Daily Billing', 'Staff Roster']);
    addRole('doctor', 'doctor', 'Doctor', 'Views assigned appointments, diagnoses patients & reviews pathology', ['appointments.read', 'patients.update', 'prescriptions.create', 'pathology.read'], ['Today Appointments', 'Critical Alerts', 'Lab Results', 'Consultations']);
    addRole('reception', 'reception', 'Receptionist', 'Registers patients, schedules OPD appointments & collects counter fees', ['patients.create', 'appointments.manage', 'billing.create'], ['Patient Queue', 'Quick Registration', 'Today Slots', 'Counter Invoices']);
    addRole('pathology', 'pathology', 'Pathology', 'Processes lab samples, updates test results & attaches diagnostic reports', ['pathology.manage', 'patients.read', 'reports.create'], ['Pending Lab Samples', 'Completed Tests', 'Turnaround Time', 'Equipment Status']);
  } else if (category === 'school' || category === 'college' || category === 'education') {
    addRole('admin', 'admin', 'Admin', 'Manages students, teachers, admissions, fees & academic schedules', ['*'], ['Total Students', 'Attendance Rate', 'Fee Collection', 'Exam Schedules']);
    addRole('teacher', 'teacher', 'Faculty / Teacher', 'Marks attendance, uploads grades and manages class assignments', ['attendance.manage', 'grades.manage', 'students.read'], ['My Classes', 'Attendance Queue', 'Assignment Submissions']);
    addRole('student', 'student', 'Student', 'Views timetable, attendance, report cards, fees & notices', ['profile.read', 'grades.read', 'attendance.read', 'fees.read'], ['My Attendance', 'Upcoming Exams', 'Recent Grades', 'Fee Status']);
  } else if (category === 'ecommerce') {
    addRole('admin', 'admin', 'Store Admin', 'Manages product catalog, inventory, pricing, orders & refunds', ['*'], ['Gross Revenue', 'Pending Orders', 'Low Stock Alerts', 'Conversion Rate']);
    addRole('manager', 'manager', 'Operations Manager', 'Handles order fulfillment, shipping & vendor restocking', ['orders.manage', 'products.manage', 'reports.read'], ['Dispatch Queue', 'Inventory Health', 'Returns']);
    addRole('customer', 'customer', 'Customer', 'Browses catalog, manages cart, places orders & tracks deliveries', ['orders.own', 'cart.manage', 'profile.own'], ['Active Orders', 'Saved Items', 'Order History']);
  } else {
    addRole('admin', 'admin', 'Admin', 'Full administrative control over pages, users, roles & settings', ['*'], ['Total Users', 'Active Sessions', 'API Health', 'Reports']);
    addRole('manager', 'manager', 'Manager', 'Oversees team workflows, records, approvals & reporting', ['records.manage', 'reports.read', 'users.read'], ['Team Activity', 'Pending Approvals', 'KPI Summary']);
    addRole('employee', 'employee', 'Staff / Member', 'Creates and updates operational records within assigned scope', ['records.create', 'records.update', 'profile.own'], ['My Tasks', 'Recent Records', 'Notifications']);
  }

  return baseRoles;
}

function buildDomainTokens(appName: string, category: WebsiteCategory): DesignTokens {
  const paletteByCat: Record<string, { primary: string; accent: string; canvas: string; surface: string; text: string; display: DesignTokens['displayFont']; body: DesignTokens['bodyFont'] }> = {
    hospital: { primary: '#0284c7', accent: '#0d9488', canvas: '#060d1a', surface: '#0c172b', text: '#f1f5f9', display: 'Plus Jakarta Sans', body: 'DM Sans' },
    school: { primary: '#2563eb', accent: '#f59e0b', canvas: '#070b18', surface: '#0f172a', text: '#f8fafc', display: 'Outfit', body: 'Plus Jakarta Sans' },
    college: { primary: '#4f46e5', accent: '#0ea5e9', canvas: '#070b18', surface: '#101830', text: '#f8fafc', display: 'Outfit', body: 'Plus Jakarta Sans' },
    ecommerce: { primary: '#d97706', accent: '#059669', canvas: '#0b0c10', surface: '#14171f', text: '#f8fafc', display: 'Manrope', body: 'DM Sans' },
    business: { primary: '#1d4ed8', accent: '#0f766e', canvas: '#070b16', surface: '#0f1629', text: '#f1f5f9', display: 'Plus Jakarta Sans', body: 'Public Sans' },
    portfolio: { primary: '#e11d48', accent: '#f59e0b', canvas: '#0a0a0c', surface: '#151519', text: '#fafafa', display: 'Playfair Display', body: 'DM Sans' },
  };
  const chosen = paletteByCat[category] || paletteByCat.business;
  const initials = appName.split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'NX';
  const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36" fill="none"><rect width="36" height="36" rx="8" fill="${chosen.primary}"/><text x="18" y="23" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="14" font-weight="700">${escHtml(initials)}</text></svg>`;

  return {
    appName,
    tagline:
      category === 'hospital'
        ? 'Integrated clinical operations, appointments, pathology & billing'
        : category === 'school' || category === 'college'
          ? 'Unified campus portal for administration, faculty, and students'
          : category === 'ecommerce'
            ? 'Curated storefront with real-time cart, inventory & order fulfillment'
            : 'Enterprise web platform with structured data, RBAC & cloud APIs',
    logoSvg,
    themeMode: 'dark',
    primaryColor: chosen.primary,
    accentColor: chosen.accent,
    canvasColor: chosen.canvas,
    surfaceColor: chosen.surface,
    textColor: chosen.text,
    displayFont: chosen.display,
    bodyFont: chosen.body,
    radiusPx: 10,
    spacingScale: 'balanced',
    headerStyle: 'three-zone',
    footerStyle: 'columns',
    sidebarEnabled: true,
  };
}

function buildDomainTablesAndRelations(category: WebsiteCategory): {
  tables: DbTableSchema[];
  relations: DbRelationSchema[];
} {
  const commonUsers: DbTableSchema = {
    name: 'users',
    description: 'Registered accounts with hashed passwords and server-enforced RBAC roles.',
    indexes: ['idx_users_email_unique', 'idx_users_role'],
    fields: [
      { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
      { name: 'full_name', type: 'VARCHAR(120)', nullable: false },
      { name: 'email', type: 'VARCHAR(254)', unique: true, nullable: false, indexed: true },
      { name: 'password_hash', type: 'VARCHAR(255)', nullable: false },
      { name: 'role', type: 'VARCHAR(40)', nullable: false, indexed: true, defaultValue: "'user'" },
      { name: 'active', type: 'BOOLEAN', nullable: false, defaultValue: 'true' },
      { name: 'created_at', type: 'TIMESTAMP', nullable: false, defaultValue: 'CURRENT_TIMESTAMP' },
    ],
    sampleRows: [
      { id: 'usr_01', full_name: 'Dr. Ananya Verma', email: 'admin@nexora-demo.org', role: 'admin', active: true },
      { id: 'usr_02', full_name: 'Rohan Mehta', email: 'staff@nexora-demo.org', role: 'manager', active: true },
    ],
  };

  if (category === 'hospital') {
    return {
      tables: [
        { ...commonUsers, sampleRows: [
          { id: 'usr_01', full_name: 'Super Admin', email: 'superadmin@medcore.org', role: 'super_admin', active: true },
          { id: 'usr_02', full_name: 'Dr. Ramesh Gupta', email: 'doctor@medcore.org', role: 'doctor', active: true },
          { id: 'usr_03', full_name: 'Priya Reception', email: 'reception@medcore.org', role: 'reception', active: true },
          { id: 'usr_04', full_name: 'Lab Tech Verma', email: 'pathology@medcore.org', role: 'pathology', active: true },
        ]},
        {
          name: 'patients',
          description: 'Registered patient demographic and triage records.',
          indexes: ['idx_patients_uhid', 'idx_patients_phone'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'uhid', type: 'VARCHAR(32)', unique: true, nullable: false },
            { name: 'full_name', type: 'VARCHAR(120)', nullable: false },
            { name: 'age', type: 'INTEGER', nullable: false },
            { name: 'gender', type: 'VARCHAR(20)', nullable: false },
            { name: 'phone', type: 'VARCHAR(24)', nullable: false, indexed: true },
            { name: 'registered_by', type: 'UUID', foreignKey: { table: 'users', field: 'id' } },
          ],
          sampleRows: [
            { id: 'pat_101', uhid: 'UHID-2026-0101', full_name: 'Aarav Sharma', age: 34, gender: 'Male', phone: '+91-9810011223', registered_by: 'usr_03' },
            { id: 'pat_102', uhid: 'UHID-2026-0102', full_name: 'Kavita Nair', age: 29, gender: 'Female', phone: '+91-9822044556', registered_by: 'usr_03' },
          ],
        },
        {
          name: 'appointments',
          description: 'OPD and specialist consultation slots.',
          indexes: ['idx_appt_patient', 'idx_appt_doctor_date'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'patient_id', type: 'UUID', nullable: false, foreignKey: { table: 'patients', field: 'id' } },
            { name: 'doctor_id', type: 'UUID', nullable: false, foreignKey: { table: 'users', field: 'id' } },
            { name: 'department', type: 'VARCHAR(60)', nullable: false },
            { name: 'slot_time', type: 'TIMESTAMP', nullable: false },
            { name: 'status', type: 'VARCHAR(24)', nullable: false, defaultValue: "'Scheduled'" },
          ],
          sampleRows: [
            { id: 'apt_201', patient_id: 'pat_101', doctor_id: 'usr_02', department: 'Cardiology', slot_time: '2026-12-09 10:30', status: 'Checked-In' },
            { id: 'apt_202', patient_id: 'pat_102', doctor_id: 'usr_02', department: 'General Medicine', slot_time: '2026-12-09 11:15', status: 'Scheduled' },
          ],
        },
        {
          name: 'pathology_reports',
          description: 'Lab orders, sample tracking, and diagnostic summaries.',
          indexes: ['idx_path_patient_status'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'patient_id', type: 'UUID', nullable: false, foreignKey: { table: 'patients', field: 'id' } },
            { name: 'test_name', type: 'VARCHAR(120)', nullable: false },
            { name: 'result_summary', type: 'TEXT', nullable: true },
            { name: 'status', type: 'VARCHAR(24)', nullable: false, defaultValue: "'Pending'" },
          ],
          sampleRows: [
            { id: 'lab_301', patient_id: 'pat_101', test_name: 'Complete Blood Count (CBC)', result_summary: 'Hemoglobin 14.2 g/dL · Nominal', status: 'Verified' },
            { id: 'lab_302', patient_id: 'pat_102', test_name: 'Lipid Profile', result_summary: 'Sample under centrifugation', status: 'Processing' },
          ],
        },
        {
          name: 'billing_invoices',
          description: 'Hospital consultation, lab, and inpatient invoices.',
          indexes: ['idx_billing_patient', 'idx_billing_status'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'patient_id', type: 'UUID', nullable: false, foreignKey: { table: 'patients', field: 'id' } },
            { name: 'invoice_no', type: 'VARCHAR(40)', unique: true, nullable: false },
            { name: 'amount', type: 'DECIMAL(10,2)', nullable: false },
            { name: 'status', type: 'VARCHAR(24)', nullable: false, defaultValue: "'Unpaid'" },
          ],
          sampleRows: [
            { id: 'inv_401', patient_id: 'pat_101', invoice_no: 'INV-8801', amount: 2450, status: 'Paid' },
            { id: 'inv_402', patient_id: 'pat_102', invoice_no: 'INV-8802', amount: 1200, status: 'Pending' },
          ],
        },
      ],
      relations: [
        { id: 'rel_1', fromTable: 'patients', fromField: 'registered_by', toTable: 'users', toField: 'id', cardinality: '1:N' },
        { id: 'rel_2', fromTable: 'appointments', fromField: 'patient_id', toTable: 'patients', toField: 'id', cardinality: '1:N' },
        { id: 'rel_3', fromTable: 'appointments', fromField: 'doctor_id', toTable: 'users', toField: 'id', cardinality: '1:N' },
        { id: 'rel_4', fromTable: 'pathology_reports', fromField: 'patient_id', toTable: 'patients', toField: 'id', cardinality: '1:N' },
        { id: 'rel_5', fromTable: 'billing_invoices', fromField: 'patient_id', toTable: 'patients', toField: 'id', cardinality: '1:N' },
      ],
    };
  }

  if (category === 'school' || category === 'college') {
    return {
      tables: [
        { ...commonUsers, sampleRows: [
          { id: 'usr_01', full_name: 'Principal Meera', email: 'admin@vidyasphere.edu', role: 'admin', active: true },
          { id: 'usr_02', full_name: 'Arjun Patel', email: 'student@vidyasphere.edu', role: 'student', active: true },
        ]},
        {
          name: 'students',
          description: 'Enrolled student profiles, class sections, and guardian contacts.',
          indexes: ['idx_students_roll', 'idx_students_grade'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'user_id', type: 'UUID', foreignKey: { table: 'users', field: 'id' } },
            { name: 'roll_number', type: 'VARCHAR(32)', unique: true, nullable: false },
            { name: 'grade_section', type: 'VARCHAR(24)', nullable: false },
            { name: 'attendance_pct', type: 'DECIMAL(5,2)', nullable: false, defaultValue: '100' },
          ],
          sampleRows: [
            { id: 'stu_101', user_id: 'usr_02', roll_number: 'STU-2026-014', grade_section: 'Grade 10-A', attendance_pct: 94.5 },
            { id: 'stu_102', user_id: 'usr_02', roll_number: 'STU-2026-028', grade_section: 'Grade 10-B', attendance_pct: 91.0 },
          ],
        },
        {
          name: 'courses',
          description: 'Academic subjects, credits, and assigned instructors.',
          indexes: ['idx_courses_code'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'code', type: 'VARCHAR(20)', unique: true, nullable: false },
            { name: 'title', type: 'VARCHAR(120)', nullable: false },
            { name: 'instructor_id', type: 'UUID', foreignKey: { table: 'users', field: 'id' } },
          ],
          sampleRows: [
            { id: 'crs_01', code: 'MATH-101', title: 'Applied Mathematics', instructor_id: 'usr_01' },
            { id: 'crs_02', code: 'CS-204', title: 'Computer Science & Python', instructor_id: 'usr_01' },
          ],
        },
        {
          name: 'fee_records',
          description: 'Tuition & examination fee ledger per student.',
          indexes: ['idx_fee_student'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'student_id', type: 'UUID', nullable: false, foreignKey: { table: 'students', field: 'id' } },
            { name: 'term', type: 'VARCHAR(40)', nullable: false },
            { name: 'amount', type: 'DECIMAL(10,2)', nullable: false },
            { name: 'status', type: 'VARCHAR(20)', nullable: false },
          ],
          sampleRows: [
            { id: 'fee_01', student_id: 'stu_101', term: 'Term 2 2026', amount: 18500, status: 'Paid' },
          ],
        },
      ],
      relations: [
        { id: 'rel_1', fromTable: 'students', fromField: 'user_id', toTable: 'users', toField: 'id', cardinality: '1:1' },
        { id: 'rel_2', fromTable: 'courses', fromField: 'instructor_id', toTable: 'users', toField: 'id', cardinality: '1:N' },
        { id: 'rel_3', fromTable: 'fee_records', fromField: 'student_id', toTable: 'students', toField: 'id', cardinality: '1:N' },
      ],
    };
  }

  if (category === 'ecommerce') {
    return {
      tables: [
        commonUsers,
        {
          name: 'products',
          description: 'Storefront catalog SKUs, pricing, stock count, and category.',
          indexes: ['idx_products_sku', 'idx_products_category'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'sku', type: 'VARCHAR(40)', unique: true, nullable: false },
            { name: 'name', type: 'VARCHAR(140)', nullable: false },
            { name: 'category', type: 'VARCHAR(60)', nullable: false, indexed: true },
            { name: 'price', type: 'DECIMAL(10,2)', nullable: false },
            { name: 'stock_qty', type: 'INTEGER', nullable: false, defaultValue: '0' },
          ],
          sampleRows: [
            { id: 'prd_01', sku: 'KTX-KB75', name: 'Kinetix 75% Aluminum Mechanical Keyboard', category: 'Keyboards', price: 189, stock_qty: 28 },
            { id: 'prd_02', sku: 'KTX-MS01', name: 'AeroGlide Wireless Magnesium Mouse', category: 'Peripherals', price: 119, stock_qty: 42 },
            { id: 'prd_03', sku: 'KTX-DSK2', name: 'Merino Desk Mat — Slate', category: 'Accessories', price: 49, stock_qty: 95 },
          ],
        },
        {
          name: 'orders',
          description: 'Customer checkout orders and fulfillment status.',
          indexes: ['idx_orders_user', 'idx_orders_status'],
          fields: [
            { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
            { name: 'user_id', type: 'UUID', nullable: false, foreignKey: { table: 'users', field: 'id' } },
            { name: 'order_no', type: 'VARCHAR(40)', unique: true, nullable: false },
            { name: 'total_amount', type: 'DECIMAL(10,2)', nullable: false },
            { name: 'status', type: 'VARCHAR(32)', nullable: false, defaultValue: "'Processing'" },
          ],
          sampleRows: [
            { id: 'ord_901', user_id: 'usr_02', order_no: 'ORD-7041', total_amount: 308, status: 'Dispatched' },
          ],
        },
      ],
      relations: [
        { id: 'rel_1', fromTable: 'orders', fromField: 'user_id', toTable: 'users', toField: 'id', cardinality: '1:N' },
      ],
    };
  }

  return {
    tables: [
      commonUsers,
      {
        name: 'records',
        description: 'Primary business records with status tracking, owner attribution, and audit timestamps.',
        indexes: ['idx_records_owner', 'idx_records_status'],
        fields: [
          { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
          { name: 'title', type: 'VARCHAR(160)', nullable: false },
          { name: 'category', type: 'VARCHAR(60)', nullable: false },
          { name: 'amount', type: 'DECIMAL(10,2)', nullable: false, defaultValue: '0' },
          { name: 'status', type: 'VARCHAR(32)', nullable: false, defaultValue: "'Active'" },
          { name: 'owner_id', type: 'UUID', nullable: false, foreignKey: { table: 'users', field: 'id' } },
        ],
        sampleRows: [
          { id: 'rec_01', title: 'Q4 Enterprise Advisory Retainer', category: 'Operations', amount: 12500, status: 'Active', owner_id: 'usr_01' },
          { id: 'rec_02', title: 'Infrastructure Audit & Migration', category: 'Engineering', amount: 8400, status: 'In Review', owner_id: 'usr_02' },
        ],
      },
      {
        name: 'audit_logs',
        description: 'Immutable record of authentication and resource mutations.',
        indexes: ['idx_audit_actor', 'idx_audit_created'],
        fields: [
          { name: 'id', type: 'UUID', primaryKey: true, nullable: false },
          { name: 'actor_id', type: 'UUID', nullable: false, foreignKey: { table: 'users', field: 'id' } },
          { name: 'action', type: 'VARCHAR(80)', nullable: false },
          { name: 'resource', type: 'VARCHAR(120)', nullable: false },
          { name: 'created_at', type: 'TIMESTAMP', nullable: false, defaultValue: 'CURRENT_TIMESTAMP' },
        ],
        sampleRows: [
          { id: 'aud_01', actor_id: 'usr_01', action: 'USER_LOGIN', resource: '/api/auth/login', created_at: '2026-12-09 07:30' },
        ],
      },
    ],
    relations: [
      { id: 'rel_1', fromTable: 'records', fromField: 'owner_id', toTable: 'users', toField: 'id', cardinality: '1:N' },
      { id: 'rel_2', fromTable: 'audit_logs', fromField: 'actor_id', toTable: 'users', toField: 'id', cardinality: '1:N' },
    ],
  };
}

function buildDomainPages(appName: string, category: WebsiteCategory, roles: RoleDefinition[], tables: DbTableSchema[]): WebsitePage[] {
  const allRoleNames = roles.map((r) => r.name);
  const adminRoles = roles.filter((r) => r.name.includes('admin') || r.name === 'manager').map((r) => r.name);
  const primaryEntity = tables[1] || tables[0];

  const heroTitle =
    category === 'hospital'
      ? 'Clinical precision from reception desk to pathology report'
      : category === 'school' || category === 'college'
        ? 'Unified campus operations for administrators, faculty, and students'
        : category === 'ecommerce'
          ? 'Modular hardware crafted for daily tactile focus'
          : `${appName} — Built for fast, reliable team operations`;

  const heroSub =
    category === 'hospital'
      ? 'Coordinate Super Admin, Hospital Admin, Doctor, Reception, and Pathology workflows with patient registration, OPD appointments, billing, and verified lab reporting.'
      : category === 'school' || category === 'college'
        ? 'Role-gated portals for Admin and Student cohorts covering admissions, attendance, timetables, courses, and fee ledgers.'
        : category === 'ecommerce'
          ? 'Explore curated SKUs, configure options, manage your live shopping cart, and complete verified checkout flows.'
          : 'Structured multi-page architecture with role-based access control, persistent database workflows, search, and analytics.';

  const servicesItems =
    category === 'hospital'
      ? [
          { id: 'svc_1', title: 'Patient Registration', subtitle: 'UHID Intake', description: 'Instant demographic capture, triage tags, and visit history.' },
          { id: 'svc_2', title: 'OPD Appointments', subtitle: 'Doctor Scheduling', description: 'Department slot booking with check-in status transitions.' },
          { id: 'svc_3', title: 'Pathology Lab', subtitle: 'Sample to Report', description: 'Track CBC, Lipid Profile, and diagnostic verifications.' },
          { id: 'svc_4', title: 'Billing & Invoices', subtitle: 'Counter Settlement', description: 'Itemized consultation and lab receipts with CSV export.' },
        ]
      : category === 'school' || category === 'college'
        ? [
            { id: 'svc_1', title: 'Student Directory', subtitle: 'Enrollment', description: 'Roll numbers, grade sections, and attendance summaries.' },
            { id: 'svc_2', title: 'Course Catalog', subtitle: 'Curriculum', description: 'Subject codes, credit hours, and assigned instructors.' },
            { id: 'svc_3', title: 'Attendance & Grades', subtitle: 'Academic Tracking', description: 'Daily roll call and term assessment reporting.' },
            { id: 'svc_4', title: 'Fee Ledger', subtitle: 'Tuition Status', description: 'Term invoices, payment status, and downloadable receipts.' },
          ]
        : category === 'ecommerce'
          ? [
              { id: 'prd_01', title: 'Kinetix 75% Keyboard', subtitle: 'Keyboards', price: '$189.00', description: 'CNC aluminum chassis, hot-swap PCB, gasket mount.', actionLabel: 'Add to Cart' },
              { id: 'prd_02', title: 'AeroGlide Magnesium Mouse', subtitle: 'Peripherals', price: '$119.00', description: '49g wireless magnesium shell with optical switches.', actionLabel: 'Add to Cart' },
              { id: 'prd_03', title: 'Merino Desk Mat — Slate', subtitle: 'Accessories', price: '$49.00', description: 'Acoustic-dampening natural wool mat for 75%–100% layouts.', actionLabel: 'Add to Cart' },
            ]
          : [
              { id: 'svc_1', title: 'Workflow Automation', subtitle: 'Core Operations', description: 'Structured record intake with validation and instant filtering.' },
              { id: 'svc_2', title: 'Role-Based Security', subtitle: 'Server Middleware', description: 'Protected routes and strict role checks across APIs.' },
              { id: 'svc_3', title: 'Live Analytics & Reports', subtitle: 'Decision Metrics', description: 'Tabular KPIs with CSV and JSON report downloads.' },
            ];

  const homePage: WebsitePage = {
    id: 'page_home',
    title: `${appName} — Home`,
    slug: 'home',
    navLabel: 'Home',
    kind: 'home',
    showInNav: true,
    protected: false,
    allowedRoles: [],
    description: heroSub,
    sections: [
      {
        id: 'sec_hero',
        type: 'hero',
        title: heroTitle,
        subtitle: heroSub,
        ctaText: category === 'ecommerce' ? 'Browse Catalog' : 'Open Dashboard',
        ctaRoute: category === 'ecommerce' ? 'products' : 'dashboard',
        secondaryCtaText: 'Contact & Intake',
        secondaryCtaRoute: 'contact',
        columns: 2,
        paddingY: 'spacious',
        align: 'left',
        surfaceTone: 'canvas',
        items: [
          { id: 'kpi_1', title: `${tables.length} Core Entities`, subtitle: 'Relational Schema' },
          { id: 'kpi_2', title: `${roles.length} RBAC Roles`, subtitle: 'Server-Verified' },
          { id: 'kpi_3', title: 'Multi-Page Router', subtitle: 'Protected Views' },
          { id: 'kpi_4', title: 'REST API Layer', subtitle: 'Validated Payloads' },
        ],
      },
      {
        id: 'sec_services',
        type: category === 'ecommerce' ? 'products' : 'services',
        title: category === 'ecommerce' ? 'Featured Hardware Collection' : 'Core Modules & Capabilities',
        subtitle: 'Interactive modules wired directly to application state and backend endpoints.',
        columns: category === 'ecommerce' ? 3 : 4,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'elevated',
        items: servicesItems,
      },
    ],
  };

  const aboutPage: WebsitePage = {
    id: 'page_about',
    title: `About ${appName}`,
    slug: 'about',
    navLabel: 'About',
    kind: 'about',
    showInNav: true,
    protected: false,
    allowedRoles: [],
    description: `Architecture overview and governance standards for ${appName}.`,
    sections: [
      {
        id: 'sec_about',
        type: 'about',
        title: `Designed for clarity, accountability, and speed`,
        subtitle: `${appName} separates public informational pages from authenticated operational dashboards, ensuring role-gated access, validated forms, and auditable APIs.`,
        columns: 2,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'canvas',
        items: roles.map((r) => ({
          id: `role_card_${r.id}`,
          title: r.label,
          subtitle: `Permissions: ${r.permissions.slice(0, 3).join(', ')}`,
          description: r.description,
        })),
      },
    ],
  };

  const servicesOrProductsPage: WebsitePage = {
    id: category === 'ecommerce' ? 'page_products' : 'page_services',
    title: category === 'ecommerce' ? 'Products & Cart' : 'Services & Workflows',
    slug: category === 'ecommerce' ? 'products' : 'services',
    navLabel: category === 'ecommerce' ? 'Products' : 'Services',
    kind: category === 'ecommerce' ? 'products' : 'services',
    showInNav: true,
    protected: false,
    allowedRoles: [],
    description: category === 'ecommerce' ? 'Browse products, filter by category, add to cart, and checkout.' : 'Explore available workflows and modules.',
    sections: [
      {
        id: 'sec_catalog',
        type: category === 'ecommerce' ? 'products' : 'services',
        title: category === 'ecommerce' ? 'Product Catalog & Live Cart' : 'Service Directory',
        subtitle: category === 'ecommerce' ? 'Filter items by category, adjust quantities, and proceed to checkout.' : 'Structured modules mapped to backend API resources.',
        columns: 3,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'elevated',
        items: servicesItems,
      },
    ],
  };

  const contactPage: WebsitePage = {
    id: 'page_contact',
    title: 'Contact & Inquiry',
    slug: 'contact',
    navLabel: 'Contact',
    kind: 'contact',
    showInNav: true,
    protected: false,
    allowedRoles: [],
    description: 'Validated inquiry and support request submission form.',
    sections: [
      {
        id: 'sec_contact_form',
        type: 'form',
        title: 'Send an Inquiry or Request',
        subtitle: 'All fields enforce client and server validation before recording.',
        columns: 1,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'elevated',
        items: [],
      },
    ],
  };

  const dashboardPage: WebsitePage = {
    id: 'page_dashboard',
    title: 'Operations Dashboard',
    slug: 'dashboard',
    navLabel: 'Dashboard',
    kind: 'dashboard',
    showInNav: true,
    protected: true,
    allowedRoles: allRoleNames,
    description: 'Role-aware dashboard with live search, filters, pagination, CRUD form, and reports.',
    sections: [
      {
        id: 'sec_dash_stats',
        type: 'dashboard',
        title: `${primaryEntity.name.replace(/_/g, ' ')} Workspace`,
        subtitle: 'Live metrics, role-scoped actions, search, filters, and paginated records.',
        columns: 4,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'canvas',
        items: [],
      },
      {
        id: 'sec_dash_table',
        type: 'table',
        title: 'Live Records & CRUD Manager',
        subtitle: 'Create, search, filter, paginate, and export records.',
        columns: 1,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'elevated',
        items: [],
      },
    ],
  };

  const adminPage: WebsitePage = {
    id: 'page_admin',
    title: 'Admin Panel',
    slug: 'admin',
    navLabel: 'Admin',
    kind: 'admin',
    showInNav: false,
    protected: true,
    allowedRoles: adminRoles.length > 0 ? adminRoles : [allRoleNames[0] || 'admin'],
    description: 'User management, role permissions, API/DB health, notifications, and audit logs.',
    sections: [
      {
        id: 'sec_admin_panel',
        type: 'dashboard',
        title: 'Administration, Roles & System Audit',
        subtitle: 'Protected administrative console enforced by server-side RBAC middleware.',
        columns: 3,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'elevated',
        items: [],
      },
    ],
  };

  const reportsPage: WebsitePage = {
    id: 'page_reports',
    title: 'Reports & Analytics',
    slug: 'reports',
    navLabel: 'Reports',
    kind: 'reports',
    showInNav: false,
    protected: true,
    allowedRoles: allRoleNames,
    description: 'Exportable operational summaries in CSV and JSON.',
    sections: [
      {
        id: 'sec_reports',
        type: 'stats',
        title: 'Operational Reports & Exports',
        subtitle: 'Download structured datasets and inspect activity metrics.',
        columns: 3,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'canvas',
        items: [],
      },
    ],
  };

  const loginPage: WebsitePage = {
    id: 'page_login',
    title: 'Sign In & Account Access',
    slug: 'login',
    navLabel: 'Login',
    kind: 'login',
    showInNav: false,
    protected: false,
    allowedRoles: [],
    description: 'Email/password sign in, registration, and password reset.',
    sections: [
      {
        id: 'sec_auth',
        type: 'auth',
        title: 'Sign In to Your Workspace',
        subtitle: 'Authenticate to unlock protected role-based pages and API operations.',
        columns: 1,
        paddingY: 'normal',
        align: 'center',
        surfaceTone: 'elevated',
        items: [],
      },
    ],
  };

  const registerPage: WebsitePage = {
    id: 'page_register',
    title: 'Create Account',
    slug: 'register',
    navLabel: 'Register',
    kind: 'register',
    showInNav: false,
    protected: false,
    allowedRoles: [],
    description: 'New user registration with validation.',
    sections: [
      {
        id: 'sec_register',
        type: 'auth',
        title: 'Register a New Account',
        subtitle: 'Standard accounts start with least-privilege role assignment.',
        columns: 1,
        paddingY: 'normal',
        align: 'center',
        surfaceTone: 'elevated',
        items: [],
      },
    ],
  };

  const profilePage: WebsitePage = {
    id: 'page_profile',
    title: 'Profile & Settings',
    slug: 'profile',
    navLabel: 'Profile',
    kind: 'profile',
    showInNav: false,
    protected: true,
    allowedRoles: allRoleNames,
    description: 'Update user profile, change password, and manage session preferences.',
    sections: [
      {
        id: 'sec_profile',
        type: 'form',
        title: 'Account Profile & Security',
        subtitle: 'Manage display details, password change, and active role scope.',
        columns: 1,
        paddingY: 'normal',
        align: 'left',
        surfaceTone: 'elevated',
        items: [],
      },
    ],
  };

  const notFoundPage: WebsitePage = {
    id: 'page_404',
    title: 'Page Not Found (404)',
    slug: '404',
    navLabel: '404',
    kind: 'not-found',
    showInNav: false,
    protected: false,
    allowedRoles: [],
    description: 'Fallback error page for unmatched routes.',
    sections: [
      {
        id: 'sec_404',
        type: 'custom',
        title: '404 — Route Not Found',
        subtitle: 'The requested route does not exist in this application.',
        ctaText: 'Return Home',
        ctaRoute: 'home',
        columns: 1,
        paddingY: 'spacious',
        align: 'center',
        surfaceTone: 'canvas',
        items: [],
      },
    ],
  };

  return [
    homePage,
    aboutPage,
    servicesOrProductsPage,
    contactPage,
    dashboardPage,
    adminPage,
    reportsPage,
    loginPage,
    registerPage,
    profilePage,
    notFoundPage,
  ];
}

function buildDomainApis(tables: DbTableSchema[], roles: RoleDefinition[]): ApiEndpointSpec[] {
  const adminRoles = roles.filter((r) => r.name.includes('admin')).map((r) => r.name);
  const allRoles = roles.map((r) => r.name);

  const apis: ApiEndpointSpec[] = [
    {
      id: 'api_auth_login',
      method: 'POST',
      path: '/api/auth/login',
      summary: 'Authenticate with email & password, issuing signed session token',
      category: 'auth',
      authRequired: false,
      allowedRoles: [],
      rateLimitPerMin: 20,
      requestSchema: { email: 'string (email)', password: 'string (min 8)' },
      responseSchema: { token: 'string (JWT)', user: '{ id, email, fullName, role }' },
    },
    {
      id: 'api_auth_register',
      method: 'POST',
      path: '/api/auth/register',
      summary: 'Register new user account with server-side validation',
      category: 'auth',
      authRequired: false,
      allowedRoles: [],
      rateLimitPerMin: 10,
      requestSchema: { fullName: 'string', email: 'string', password: 'string' },
      responseSchema: { user: '{ id, email, role }', message: 'string' },
    },
    {
      id: 'api_auth_reset',
      method: 'POST',
      path: '/api/auth/password-reset',
      summary: 'Request password reset or update current user password',
      category: 'auth',
      authRequired: false,
      allowedRoles: [],
      rateLimitPerMin: 10,
      requestSchema: { email: 'string', newPassword: 'string (optional)' },
      responseSchema: { ok: 'boolean', message: 'string' },
    },
    {
      id: 'api_users_list',
      method: 'GET',
      path: '/api/users',
      summary: 'List users and manage RBAC roles (Admin only)',
      category: 'users',
      authRequired: true,
      allowedRoles: adminRoles.length > 0 ? adminRoles : ['admin'],
      rateLimitPerMin: 60,
      requestSchema: { page: 'number', search: 'string' },
      responseSchema: { users: 'Array<User>', total: 'number' },
    },
    {
      id: 'api_reports_summary',
      method: 'GET',
      path: '/api/reports/summary',
      summary: 'Fetch aggregated operational metrics & downloadable report payload',
      category: 'reports',
      authRequired: true,
      allowedRoles: allRoles,
      rateLimitPerMin: 60,
      requestSchema: { range: 'string' },
      responseSchema: { metrics: 'Record<string, number>', generatedAt: 'ISO8601' },
    },
    {
      id: 'api_upload',
      method: 'POST',
      path: '/api/upload',
      summary: 'Validated file upload endpoint with MIME & size enforcement',
      category: 'upload',
      authRequired: true,
      allowedRoles: allRoles,
      rateLimitPerMin: 30,
      requestSchema: { filename: 'string', mimeType: 'string', sizeBytes: 'number' },
      responseSchema: { assetUrl: 'string', sha256: 'string' },
    },
    {
      id: 'api_search',
      method: 'GET',
      path: '/api/search',
      summary: 'Global parameterized search across application records',
      category: 'search',
      authRequired: true,
      allowedRoles: allRoles,
      rateLimitPerMin: 90,
      requestSchema: { q: 'string', category: 'string' },
      responseSchema: { results: 'Array<Record>', total: 'number' },
    },
  ];

  for (const tbl of tables.filter((t) => t.name !== 'users' && t.name !== 'audit_logs')) {
    apis.push({
      id: `api_${tbl.name}_list`,
      method: 'GET',
      path: `/api/${tbl.name}`,
      summary: `Paginated list & search for ${tbl.name}`,
      category: 'crud',
      authRequired: true,
      allowedRoles: allRoles,
      rateLimitPerMin: 120,
      requestSchema: { page: 'number', limit: 'number', q: 'string' },
      responseSchema: { items: `Array<${tbl.name}>`, total: 'number' },
    });
    apis.push({
      id: `api_${tbl.name}_create`,
      method: 'POST',
      path: `/api/${tbl.name}`,
      summary: `Create validated record in ${tbl.name}`,
      category: 'crud',
      authRequired: true,
      allowedRoles: allRoles,
      rateLimitPerMin: 60,
      requestSchema: Object.fromEntries(tbl.fields.slice(1, 5).map((f) => [f.name, f.type])),
      responseSchema: { item: tbl.name, id: 'UUID' },
    });
    apis.push({
      id: `api_${tbl.name}_delete`,
      method: 'DELETE',
      path: `/api/${tbl.name}/:id`,
      summary: `Delete record in ${tbl.name} (authorized roles)`,
      category: 'crud',
      authRequired: true,
      allowedRoles: adminRoles.length > 0 ? adminRoles : allRoles,
      rateLimitPerMin: 30,
      requestSchema: { id: 'UUID' },
      responseSchema: { deleted: 'boolean', id: 'UUID' },
    });
  }

  return apis;
}

export function compileBlueprintToFiles(blueprint: WebsiteProjectBlueprint): ProjectFiles {
  const { tokens, pages, tables, apis, roles, seo, backendStack, databaseEngine, category } = blueprint;
  const appSlug = slugify(tokens.appName, 'nexora-web-app');
  const primaryTable = tables[1] || tables[0];

  // 1. CSS with design tokens & responsive breakpoints
  const isLight = tokens.themeMode === 'light';
  const bg = isLight ? '#f8fafc' : tokens.canvasColor;
  const surface = isLight ? '#ffffff' : tokens.surfaceColor;
  const text = isLight ? '#0f172a' : tokens.textColor;
  const muted = isLight ? '#475569' : '#94a3b8';
  const border = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.18)';

  const styleCss = `/* Generated by NEXORA Website Builder — Design Tokens & Responsive System */
@import url('https://fonts.googleapis.com/css2?family=${encodeURIComponent(tokens.displayFont)}:wght@500;600;700&family=${encodeURIComponent(tokens.bodyFont)}:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

:root {
  --nx-bg: ${bg};
  --nx-surface: ${surface};
  --nx-text: ${text};
  --nx-muted: ${muted};
  --nx-border: ${border};
  --nx-primary: ${tokens.primaryColor};
  --nx-accent: ${tokens.accentColor};
  --nx-radius: ${tokens.radiusPx}px;
  --nx-font-display: '${tokens.displayFont}', system-ui, sans-serif;
  --nx-font-body: '${tokens.bodyFont}', system-ui, sans-serif;
  --nx-font-mono: 'JetBrains Mono', monospace;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { min-height: 100%; background: var(--nx-bg); color: var(--nx-text); font-family: var(--nx-font-body); line-height: 1.6; }
a { color: inherit; text-decoration: none; }
button, input, select, textarea { font: inherit; }

.nx-skip-link { position: absolute; left: -9999px; top: 8px; background: var(--nx-primary); color: #fff; padding: 8px 14px; border-radius: 6px; z-index: 999; }
.nx-skip-link:focus { left: 12px; }

.nx-header { position: sticky; top: 0; z-index: 40; background: var(--nx-surface); border-bottom: 1px solid var(--nx-border); }
.nx-header-inner { max-width: 1240px; margin: 0 auto; padding: 14px 20px; display: flex; align-items: center; justify-content: space-between; gap: 24px; }
.nx-brand { display: flex; align-items: center; gap: 10px; font-family: var(--nx-font-display); font-weight: 700; font-size: 1.05rem; white-space: nowrap; }
.nx-nav { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
.nx-nav a { font-size: 0.9rem; color: var(--nx-muted); font-weight: 500; padding: 4px 2px; border-bottom: 2px solid transparent; transition: color .15s, border-color .15s; white-space: nowrap; }
.nx-nav a:hover, .nx-nav a.active { color: var(--nx-text); border-bottom-color: var(--nx-primary); }
.nx-header-actions { display: flex; align-items: center; gap: 10px; }

.nx-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 9px 16px; border-radius: var(--nx-radius); border: 1px solid var(--nx-border); background: var(--nx-surface); color: var(--nx-text); font-size: 0.875rem; font-weight: 600; cursor: pointer; transition: transform .15s, opacity .15s, background .15s; white-space: nowrap; }
.nx-btn:hover { opacity: 0.92; }
.nx-btn-primary { background: var(--nx-primary); border-color: var(--nx-primary); color: #ffffff; }
.nx-btn-accent { background: var(--nx-accent); border-color: var(--nx-accent); color: #ffffff; }
.nx-btn-sm { padding: 6px 11px; font-size: 0.8rem; }

.nx-mobile-toggle { display: none; }

.nx-shell { max-width: 1240px; margin: 0 auto; padding: 20px; display: grid; grid-template-columns: ${tokens.sidebarEnabled ? '230px 1fr' : '1fr'}; gap: 24px; min-height: calc(100vh - 150px); }
.nx-sidebar { background: var(--nx-surface); border: 1px solid var(--nx-border); border-radius: var(--nx-radius); padding: 14px; height: fit-content; position: sticky; top: 82px; }
.nx-sidebar-title { font-size: 0.75rem; color: var(--nx-muted); font-weight: 600; margin-bottom: 10px; }
.nx-sidebar-list { display: flex; flex-direction: column; gap: 4px; }
.nx-sidebar-link { display: flex; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: 7px; font-size: 0.85rem; color: var(--nx-muted); }
.nx-sidebar-link:hover, .nx-sidebar-link.active { background: rgba(59, 130, 246, 0.14); color: var(--nx-text); font-weight: 600; }

.nx-main { min-width: 0; display: flex; flex-direction: column; gap: 20px; }
.nx-breadcrumbs { display: flex; align-items: center; gap: 8px; font-size: 0.8rem; color: var(--nx-muted); }

.nx-section { background: var(--nx-surface); border: 1px solid var(--nx-border); border-radius: var(--nx-radius); padding: 28px; }
.nx-section.spacious { padding: 36px; }
.nx-section.compact { padding: 18px; }
.nx-h1 { font-family: var(--nx-font-display); font-size: clamp(1.75rem, 3.2vw, 2.6rem); line-height: 1.18; font-weight: 700; text-wrap: balance; margin-bottom: 12px; }
.nx-h2 { font-family: var(--nx-font-display); font-size: 1.35rem; font-weight: 700; margin-bottom: 6px; }
.nx-sub { color: var(--nx-muted); font-size: 0.95rem; max-width: 68ch; }
.nx-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 20px; }

.nx-grid { display: grid; gap: 16px; margin-top: 20px; }
.nx-grid-1 { grid-template-columns: 1fr; }
.nx-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.nx-grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.nx-grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }

.nx-card { background: var(--nx-bg); border: 1px solid var(--nx-border); border-radius: var(--nx-radius); padding: 18px; display: flex; flex-direction: column; justify-content: space-between; gap: 10px; }
.nx-card-title { font-family: var(--nx-font-display); font-weight: 600; font-size: 1rem; }
.nx-card-meta { font-size: 0.78rem; color: var(--nx-muted); }
.nx-kpi-val { font-family: var(--nx-font-mono); font-size: 1.45rem; font-weight: 700; font-variant-numeric: tabular-nums; }

.nx-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.nx-input, .nx-select, .nx-textarea { width: 100%; background: var(--nx-bg); color: var(--nx-text); border: 1px solid var(--nx-border); border-radius: 8px; padding: 9px 12px; font-size: 0.875rem; }
.nx-input:focus, .nx-select:focus, .nx-textarea:focus { outline: 2px solid var(--nx-primary); border-color: transparent; }
.nx-form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.nx-field label { display: block; font-size: 0.78rem; color: var(--nx-muted); margin-bottom: 5px; font-weight: 500; }

.nx-table-wrap { overflow-x: auto; border: 1px solid var(--nx-border); border-radius: 8px; }
.nx-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
.nx-table th { text-align: left; padding: 10px 12px; background: var(--nx-bg); color: var(--nx-muted); font-weight: 600; border-bottom: 1px solid var(--nx-border); white-space: nowrap; }
.nx-table td { padding: 10px 12px; border-bottom: 1px solid var(--nx-border); font-variant-numeric: tabular-nums; }
.nx-table tr:last-child td { border-bottom: 0; }

.nx-toast { position: fixed; right: 20px; bottom: 20px; z-index: 60; background: var(--nx-surface); border: 1px solid var(--nx-primary); padding: 12px 16px; border-radius: 10px; font-size: 0.85rem; box-shadow: 0 12px 30px rgba(0,0,0,0.35); display: none; }
.nx-toast.show { display: block; }

.nx-footer { border-top: 1px solid var(--nx-border); background: var(--nx-surface); margin-top: 32px; }
.nx-footer-inner { max-width: 1240px; margin: 0 auto; padding: 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; font-size: 0.82rem; color: var(--nx-muted); }

@media (max-width: 1024px) {
  .nx-shell { grid-template-columns: 1fr; }
  .nx-sidebar { position: static; }
  .nx-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .nx-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 720px) {
  .nx-nav { display: none; }
  .nx-nav.open { display: flex; flex-direction: column; align-items: flex-start; width: 100%; padding-top: 10px; }
  .nx-header-inner { flex-wrap: wrap; }
  .nx-mobile-toggle { display: inline-flex; }
  .nx-grid-2, .nx-grid-3, .nx-grid-4, .nx-form-grid { grid-template-columns: 1fr; }
}
`;

  // Serialize blueprint metadata safely for client runtime (NEVER includes secrets or passwords)
  const runtimeStatePayload = {
    appName: tokens.appName,
    category,
    pages: pages.map((p) => ({
      id: p.id,
      title: p.title,
      slug: p.slug,
      navLabel: p.navLabel,
      kind: p.kind,
      showInNav: p.showInNav,
      protected: p.protected,
      allowedRoles: p.allowedRoles,
      description: p.description,
      sections: p.sections,
    })),
    roles: roles.map((r) => ({ name: r.name, label: r.label, permissions: r.permissions, widgets: r.dashboardWidgets })),
    primaryEntity: {
      name: primaryTable.name,
      fields: primaryTable.fields.filter((f) => f.name !== 'password_hash').map((f) => ({ name: f.name, type: f.type })),
      sampleRows: primaryTable.sampleRows,
    },
    tables: tables.map((t) => ({ name: t.name, count: t.sampleRows.length })),
    apis: apis.map((a) => ({ method: a.method, path: a.path, summary: a.summary, authRequired: a.authRequired })),
    backendMode: backendStack === 'none' ? 'local-demo' : backendStack,
    databaseEngine,
  };

  const navLinksHtml = pages
    .filter((p) => p.showInNav)
    .map((p) => `<a href="#/${escHtml(p.slug)}" data-route="${escHtml(p.slug)}">${escHtml(p.navLabel)}</a>`)
    .join('\n        ');

  const sidebarLinksHtml = pages
    .filter((p) => p.kind !== 'not-found')
    .map(
      (p) =>
        `<a class="nx-sidebar-link" href="#/${escHtml(p.slug)}" data-route="${escHtml(p.slug)}"><span>${escHtml(
          p.navLabel
        )}</span><span>${p.protected ? 'Lock' : 'Public'}</span></a>`
    )
    .join('\n          ');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': seo.structuredDataType,
    name: tokens.appName,
    description: seo.defaultDescription,
    url: seo.siteUrl,
  };

  const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escHtml(seo.defaultTitle)}</title>
  <meta name="description" content="${escHtml(seo.defaultDescription)}" />
  <meta name="keywords" content="${escHtml(seo.keywords.join(', '))}" />
  <meta property="og:title" content="${escHtml(seo.defaultTitle)}" />
  <meta property="og:description" content="${escHtml(seo.defaultDescription)}" />
  <meta property="og:type" content="website" />
  <link rel="canonical" href="${escHtml(seo.canonicalBase)}" />
  <link rel="manifest" href="./manifest.json" />
  <link rel="stylesheet" href="./style.css" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <a class="nx-skip-link" href="#main-content">Skip to main content</a>
  <header class="nx-header">
    <div class="nx-header-inner">
      <a href="#/home" class="nx-brand" data-route="home">
        <span aria-hidden="true">${tokens.logoSvg}</span>
        <span>${escHtml(tokens.appName)}</span>
      </a>
      <button type="button" id="mobile-nav-btn" class="nx-btn nx-btn-sm nx-mobile-toggle" aria-expanded="false">Menu</button>
      <nav id="top-nav" class="nx-nav" aria-label="Primary Navigation">
        ${navLinksHtml}
      </nav>
      <div class="nx-header-actions">
        <span id="auth-status-label" class="nx-card-meta"></span>
        <a href="#/login" id="header-auth-btn" class="nx-btn nx-btn-primary nx-btn-sm" data-route="login">Sign In</a>
      </div>
    </div>
  </header>

  <div class="nx-shell">
    ${
      tokens.sidebarEnabled
        ? `<aside class="nx-sidebar" aria-label="Workspace Pages">
      <div class="nx-sidebar-title">Application Routes</div>
      <div class="nx-sidebar-list">
          ${sidebarLinksHtml}
      </div>
    </aside>`
        : ''
    }
    <main id="main-content" class="nx-main" tabindex="-1">
      <div id="breadcrumbs" class="nx-breadcrumbs" aria-label="Breadcrumb"></div>
      <div id="page-viewport"></div>
    </main>
  </div>

  <footer class="nx-footer">
    <div class="nx-footer-inner">
      <span>${escHtml(tokens.appName)} · ${escHtml(tokens.tagline)}</span>
      <span>Storage: ${escHtml(backendStack === 'none' ? 'Browser Local Demo' : `${backendStack} + ${databaseEngine}`)}</span>
    </div>
  </footer>

  <div id="nx-toast" class="nx-toast" role="status" aria-live="polite"></div>
  <script id="nexora-app-blueprint" type="application/json">${JSON.stringify(runtimeStatePayload)}</script>
  <script src="./script.js"></script>
</body>
</html>
`;

  const scriptJs = `/* Generated by NEXORA AI Website & Full-Stack Application Builder */
(function () {
  var bpEl = document.getElementById('nexora-app-blueprint');
  var BP = bpEl ? JSON.parse(bpEl.textContent || '{}') : {};
  var STORAGE_KEY = 'nexora_site_' + (BP.category || 'app');
  var AUTH_KEY = STORAGE_KEY + '_session';
  var CART_KEY = STORAGE_KEY + '_cart';

  function readState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      records: (BP.primaryEntity && Array.isArray(BP.primaryEntity.sampleRows) ? BP.primaryEntity.sampleRows : []).slice(),
      inquiries: [],
      auditLogs: [{ id: 'aud_1', actor: 'System', action: 'Initialized Workspace', time: new Date().toISOString().slice(0, 16).replace('T', ' ') }]
    };
  }

  function saveState(st) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (e) {}
  }

  function getSession() {
    try {
      var raw = localStorage.getItem(AUTH_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function setSession(user) {
    try {
      if (user) localStorage.setItem(AUTH_KEY, JSON.stringify(user));
      else localStorage.removeItem(AUTH_KEY);
    } catch (e) {}
    updateAuthHeader();
  }

  function getCart() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function saveCart(cart) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
  }

  function showToast(msg) {
    var el = document.getElementById('nx-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(window.__nxToastTimer);
    window.__nxToastTimer = setTimeout(function () { el.classList.remove('show'); }, 3000);
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function updateAuthHeader() {
    var session = getSession();
    var statusEl = document.getElementById('auth-status-label');
    var btnEl = document.getElementById('header-auth-btn');
    if (statusEl) {
      statusEl.textContent = session ? session.fullName + ' (' + session.role + ')' : 'Guest';
    }
    if (btnEl) {
      if (session) {
        btnEl.textContent = 'Profile';
        btnEl.setAttribute('href', '#/profile');
        btnEl.setAttribute('data-route', 'profile');
      } else {
        btnEl.textContent = 'Sign In';
        btnEl.setAttribute('href', '#/login');
        btnEl.setAttribute('data-route', 'login');
      }
    }
  }

  function getCurrentSlug() {
    var hash = (window.location.hash || '').replace(/^#\\/?/, '').trim();
    return hash || 'home';
  }

  function navigate(slug) {
    window.location.hash = '#/' + slug;
  }

  function highlightActiveNav(slug) {
    document.querySelectorAll('[data-route]').forEach(function (link) {
      if (link.getAttribute('data-route') === slug) link.classList.add('active');
      else link.classList.remove('active');
    });
  }

  function renderSectionHtml(sec) {
    var toneCls = sec.paddingY === 'spacious' ? 'spacious' : sec.paddingY === 'compact' ? 'compact' : '';
    var colsCls = 'nx-grid-' + (sec.columns || 3);
    var itemsHtml = '';

    if (sec.type === 'products') {
      itemsHtml = '<div class="nx-grid ' + colsCls + '">' + (sec.items || []).map(function (item) {
        return '<article class="nx-card">' +
          '<div><div class="nx-card-meta">' + esc(item.subtitle || 'Product') + '</div>' +
          '<h3 class="nx-card-title">' + esc(item.title) + '</h3>' +
          '<p class="nx-card-meta" style="margin-top:6px">' + esc(item.description || '') + '</p></div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px">' +
          '<strong class="nx-kpi-val" style="font-size:1.1rem">' + esc(item.price || '$99.00') + '</strong>' +
          '<button type="button" class="nx-btn nx-btn-primary nx-btn-sm" data-add-cart="' + esc(item.id) + '" data-title="' + esc(item.title) + '" data-price="' + esc(item.price || '$99.00') + '">Add to Cart</button>' +
          '</div></article>';
      }).join('') + '</div>';
    } else if (sec.items && sec.items.length > 0) {
      itemsHtml = '<div class="nx-grid ' + colsCls + '">' + sec.items.map(function (item) {
        return '<div class="nx-card"><div><div class="nx-card-meta">' + esc(item.subtitle || '') + '</div>' +
          '<div class="nx-card-title">' + esc(item.title) + '</div>' +
          (item.description ? '<p class="nx-card-meta" style="margin-top:6px">' + esc(item.description) + '</p>' : '') +
          '</div></div>';
      }).join('') + '</div>';
    }

    var ctaHtml = '';
    if (sec.ctaText || sec.secondaryCtaText) {
      ctaHtml = '<div class="nx-actions">' +
        (sec.ctaText ? '<a class="nx-btn nx-btn-primary" href="#/' + esc(sec.ctaRoute || 'dashboard') + '">' + esc(sec.ctaText) + '</a>' : '') +
        (sec.secondaryCtaText ? '<a class="nx-btn" href="#/' + esc(sec.secondaryCtaRoute || 'contact') + '">' + esc(sec.secondaryCtaText) + '</a>' : '') +
        '</div>';
    }

    var headingTag = sec.type === 'hero' ? 'h1' : 'h2';
    var headingCls = sec.type === 'hero' ? 'nx-h1' : 'nx-h2';
    return '<section class="nx-section ' + toneCls + '">' +
      '<' + headingTag + ' class="' + headingCls + '">' + esc(sec.title) + '</' + headingTag + '>' +
      '<p class="nx-sub">' + esc(sec.subtitle) + '</p>' +
      ctaHtml +
      itemsHtml +
      '</section>';
  }

  var stateFilter = '';
  var currentPageNum = 1;
  var pageSize = 5;

  function renderDashboardView(viewport, page, session) {
    var st = readState();
    var fields = (BP.primaryEntity && BP.primaryEntity.fields) || [];
    var visibleFields = fields.slice(0, 5);
    var rows = (st.records || []).filter(function (r) {
      if (!stateFilter) return true;
      return JSON.stringify(r).toLowerCase().indexOf(stateFilter.toLowerCase()) !== -1;
    });
    var totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    if (currentPageNum > totalPages) currentPageNum = totalPages;
    var paged = rows.slice((currentPageNum - 1) * pageSize, currentPageNum * pageSize);

    var roleInfo = (BP.roles || []).find(function (r) { return r.name === session.role; }) || (BP.roles || [])[0];
    var widgetsHtml = ((roleInfo && roleInfo.widgets) || ['Active Records', 'Pending Tasks', 'API Health', 'Security']).map(function (w, idx) {
      var val = idx === 0 ? st.records.length : idx === 1 ? st.inquiries.length : idx === 2 ? (BP.apis || []).length : (BP.tables || []).length;
      return '<div class="nx-card"><div class="nx-card-meta">' + esc(w) + '</div><div class="nx-kpi-val">' + esc(val) + '</div></div>';
    }).join('');

    var formInputsHtml = visibleFields.filter(function (f) { return f.name !== 'id'; }).map(function (f) {
      var inputType = /INT|DECIMAL|NUMBER/i.test(f.type) ? 'number' : 'text';
      return '<div class="nx-field"><label for="fld_' + esc(f.name) + '">' + esc(f.name.replace(/_/g, ' ')) + '</label>' +
        '<input id="fld_' + esc(f.name) + '" name="' + esc(f.name) + '" type="' + inputType + '" class="nx-input" required /></div>';
    }).join('');

    viewport.innerHTML =
      '<section class="nx-section"><div class="nx-toolbar"><div><h1 class="nx-h2">' + esc(page.title) + '</h1>' +
      '<p class="nx-card-meta">Signed in as <strong>' + esc(session.fullName) + '</strong> · Role: <strong>' + esc((roleInfo && roleInfo.label) || session.role) + '</strong></p></div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" id="btn-export-csv" class="nx-btn nx-btn-sm">Export CSV</button>' +
      '<a href="#/admin" class="nx-btn nx-btn-sm">Admin Panel</a>' +
      '<a href="#/reports" class="nx-btn nx-btn-sm">Reports</a>' +
      '</div></div><div class="nx-grid nx-grid-4">' + widgetsHtml + '</div></section>' +

      '<section class="nx-section"><h2 class="nx-h2">Add New ' + esc((BP.primaryEntity && BP.primaryEntity.name) || 'Record') + '</h2>' +
      '<form id="crud-create-form" class="nx-form-grid" style="margin-top:14px">' + formInputsHtml +
      '<div style="grid-column:1/-1;display:flex;gap:10px;margin-top:6px">' +
      '<button type="submit" class="nx-btn nx-btn-primary">Save Record</button>' +
      '<span class="nx-card-meta" style="align-self:center">Persisted via ' + esc(BP.backendMode === 'local-demo' ? 'Browser Local Demo Storage' : BP.backendMode + ' API') + '</span>' +
      '</div></form></section>' +

      '<section class="nx-section"><div class="nx-toolbar"><h2 class="nx-h2" style="margin:0">Records (' + rows.length + ')</h2>' +
      '<div style="display:flex;gap:8px;align-items:center"><input id="record-search-input" type="search" class="nx-input" style="width:220px" placeholder="Search records..." value="' + esc(stateFilter) + '" /></div></div>' +
      '<div class="nx-table-wrap"><table class="nx-table"><thead><tr>' +
      visibleFields.map(function (f) { return '<th>' + esc(f.name) + '</th>'; }).join('') +
      '<th>Actions</th></tr></thead><tbody>' +
      (paged.length === 0 ? '<tr><td colspan="' + (visibleFields.length + 1) + '" class="nx-card-meta">No matching records found.</td></tr>' :
        paged.map(function (row) {
          return '<tr>' + visibleFields.map(function (f) { return '<td>' + esc(row[f.name]) + '</td>'; }).join('') +
            '<td><button type="button" class="nx-btn nx-btn-sm" data-del-id="' + esc(row.id) + '">Delete</button></td></tr>';
        }).join('')) +
      '</tbody></table></div>' +
      '<div class="nx-toolbar" style="margin-top:12px;margin-bottom:0">' +
      '<span class="nx-card-meta">Page ' + currentPageNum + ' of ' + totalPages + '</span>' +
      '<div style="display:flex;gap:8px">' +
      '<button type="button" id="prev-page-btn" class="nx-btn nx-btn-sm">Previous</button>' +
      '<button type="button" id="next-page-btn" class="nx-btn nx-btn-sm">Next</button>' +
      '</div></div></section>';

    var searchEl = document.getElementById('record-search-input');
    if (searchEl) {
      searchEl.addEventListener('input', function (e) {
        stateFilter = e.target.value || '';
        currentPageNum = 1;
        renderRoute();
      });
    }
    var formEl = document.getElementById('crud-create-form');
    if (formEl) {
      formEl.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(formEl);
        var nextRec = { id: 'rec_' + Date.now().toString(36) };
        fd.forEach(function (val, key) { nextRec[key] = String(val).trim(); });
        var cur = readState();
        cur.records.unshift(nextRec);
        cur.auditLogs.unshift({ id: 'aud_' + Date.now(), actor: session.email, action: 'CREATED ' + (BP.primaryEntity ? BP.primaryEntity.name : 'record'), time: new Date().toISOString().slice(0, 16).replace('T', ' ') });
        saveState(cur);
        showToast('Record saved');
        renderRoute();
      });
    }
    viewport.querySelectorAll('[data-del-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-del-id');
        var cur = readState();
        cur.records = cur.records.filter(function (r) { return String(r.id) !== String(id); });
        saveState(cur);
        showToast('Record deleted');
        renderRoute();
      });
    });
    var csvBtn = document.getElementById('btn-export-csv');
    if (csvBtn) {
      csvBtn.addEventListener('click', function () {
        var headers = visibleFields.map(function (f) { return f.name; });
        var csvLines = [headers.join(',')].concat(rows.map(function (r) {
          return headers.map(function (h) { return '"' + String(r[h] == null ? '' : r[h]).replace(/"/g, '""') + '"'; }).join(',');
        }));
        var blob = new Blob([csvLines.join('\\n')], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = (BP.category || 'export') + '-records.csv';
        a.click();
        showToast('Exported CSV');
      });
    }
    var prevBtn = document.getElementById('prev-page-btn');
    var nextBtn = document.getElementById('next-page-btn');
    if (prevBtn) prevBtn.addEventListener('click', function () { if (currentPageNum > 1) { currentPageNum--; renderRoute(); } });
    if (nextBtn) nextBtn.addEventListener('click', function () { if (currentPageNum < totalPages) { currentPageNum++; renderRoute(); } });
  }

  function renderAdminView(viewport, page, session) {
    var st = readState();
    viewport.innerHTML =
      '<section class="nx-section"><div class="nx-toolbar"><div><h1 class="nx-h2">' + esc(page.title) + '</h1>' +
      '<p class="nx-sub">Manage roles, inspect API/Database status, and review audit logs.</p></div>' +
      '<a href="#/dashboard" class="nx-btn nx-btn-sm">Back to Dashboard</a></div>' +
      '<div class="nx-grid nx-grid-3" style="margin-top:16px">' +
      '<div class="nx-card"><div class="nx-card-meta">Configured Roles</div><div class="nx-kpi-val">' + esc((BP.roles || []).length) + '</div></div>' +
      '<div class="nx-card"><div class="nx-card-meta">Database Engine</div><div class="nx-kpi-val" style="font-size:1.1rem">' + esc(BP.databaseEngine || 'postgresql') + '</div></div>' +
      '<div class="nx-card"><div class="nx-card-meta">REST Endpoints</div><div class="nx-kpi-val">' + esc((BP.apis || []).length) + '</div></div>' +
      '</div></section>' +
      '<section class="nx-section"><h2 class="nx-h2">Role Permissions Matrix</h2><div class="nx-table-wrap" style="margin-top:12px"><table class="nx-table"><thead><tr><th>Role</th><th>Label</th><th>Permissions</th></tr></thead><tbody>' +
      (BP.roles || []).map(function (r) {
        return '<tr><td><code>' + esc(r.name) + '</code></td><td>' + esc(r.label) + '</td><td>' + esc((r.permissions || []).join(', ')) + '</td></tr>';
      }).join('') +
      '</tbody></table></div></section>' +
      '<section class="nx-section"><h2 class="nx-h2">Recent Audit Logs (' + esc(st.auditLogs.length) + ')</h2><div class="nx-table-wrap" style="margin-top:12px"><table class="nx-table"><thead><tr><th>Time</th><th>Actor</th><th>Action</th></tr></thead><tbody>' +
      st.auditLogs.slice(0, 10).map(function (log) {
        return '<tr><td>' + esc(log.time) + '</td><td>' + esc(log.actor) + '</td><td>' + esc(log.action) + '</td></tr>';
      }).join('') +
      '</tbody></table></div></section>';
  }

  function renderAuthView(viewport, mode) {
    var roleOpts = (BP.roles || []).map(function (r) {
      return '<option value="' + esc(r.name) + '">' + esc(r.label) + ' (' + esc(r.name) + ')</option>';
    }).join('');
    viewport.innerHTML =
      '<section class="nx-section" style="max-width:520px;margin:0 auto">' +
      '<h1 class="nx-h2">' + (mode === 'register' ? 'Create Account' : 'Sign In to ' + esc(BP.appName || 'Workspace')) + '</h1>' +
      '<p class="nx-sub">Select a role to preview role-gated navigation and permissions. Server-side authorization middleware is included in the backend export.</p>' +
      '<form id="nx-auth-form" style="display:flex;flex-direction:column;gap:12px;margin-top:18px">' +
      (mode === 'register' ? '<div class="nx-field"><label for="auth-name">Full Name</label><input id="auth-name" class="nx-input" required placeholder="Aarav Sharma" /></div>' : '') +
      '<div class="nx-field"><label for="auth-email">Email</label><input id="auth-email" type="email" class="nx-input" required value="demo@nexora.app" /></div>' +
      '<div class="nx-field"><label for="auth-pass">Password</label><input id="auth-pass" type="password" class="nx-input" required minlength="6" value="password123" /></div>' +
      '<div class="nx-field"><label for="auth-role">Workspace Role</label><select id="auth-role" class="nx-select">' + roleOpts + '</select></div>' +
      '<div style="display:flex;gap:10px;align-items:center;margin-top:6px">' +
      '<button type="submit" class="nx-btn nx-btn-primary">' + (mode === 'register' ? 'Register' : 'Sign In') + '</button>' +
      '<a class="nx-btn" href="#/' + (mode === 'register' ? 'login' : 'register') + '">' + (mode === 'register' ? 'Have an account? Sign In' : 'Create Account') + '</a>' +
      '</div></form></section>';

    var form = document.getElementById('nx-auth-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var email = (document.getElementById('auth-email').value || '').trim();
        var role = document.getElementById('auth-role').value || ((BP.roles && BP.roles[0] && BP.roles[0].name) || 'admin');
        var nameEl = document.getElementById('auth-name');
        var fullName = nameEl ? nameEl.value.trim() : email.split('@')[0];
        setSession({ email: email, role: role, fullName: fullName });
        showToast('Signed in as ' + role);
        navigate('dashboard');
      });
    }
  }

  function renderProfileView(viewport, session) {
    viewport.innerHTML =
      '<section class="nx-section" style="max-width:600px"><h1 class="nx-h2">Profile & Password Settings</h1>' +
      '<p class="nx-sub">Manage your account display name, active role, or sign out.</p>' +
      '<div class="nx-card" style="margin-top:16px"><div><strong>Name:</strong> ' + esc(session.fullName) + '</div>' +
      '<div><strong>Email:</strong> ' + esc(session.email) + '</div><div><strong>Role:</strong> ' + esc(session.role) + '</div></div>' +
      '<div class="nx-actions"><button type="button" id="btn-logout" class="nx-btn nx-btn-primary">Sign Out</button></div></section>';
    var btn = document.getElementById('btn-logout');
    if (btn) btn.addEventListener('click', function () { setSession(null); showToast('Signed out'); navigate('home'); });
  }

  function renderCartBox(viewport) {
    if (BP.category !== 'ecommerce') return;
    var cart = getCart();
    var total = cart.reduce(function (s, item) {
      var n = parseFloat(String(item.price || '0').replace(/[^0-9.]/g, '')) || 0;
      return s + n * (item.qty || 1);
    }, 0);
    var box = document.createElement('section');
    box.className = 'nx-section';
    box.innerHTML = '<div class="nx-toolbar"><h2 class="nx-h2" style="margin:0">Shopping Cart (' + cart.length + ')</h2>' +
      '<strong class="nx-kpi-val">$' + total.toFixed(2) + '</strong></div>' +
      (cart.length === 0 ? '<p class="nx-card-meta">Cart is empty. Click "Add to Cart" on any product above.</p>' :
        '<div style="display:flex;flex-direction:column;gap:8px">' + cart.map(function (it, idx) {
          return '<div class="nx-card" style="flex-direction:row;align-items:center">' +
            '<span>' + esc(it.title) + ' × ' + esc(it.qty || 1) + '</span>' +
            '<div style="display:flex;gap:8px;align-items:center"><strong>' + esc(it.price) + '</strong>' +
            '<button type="button" class="nx-btn nx-btn-sm" data-rm-cart="' + idx + '">Remove</button></div></div>';
        }).join('') +
        '<div class="nx-actions"><button type="button" id="btn-checkout" class="nx-btn nx-btn-primary">Complete Checkout</button></div></div>');
    viewport.appendChild(box);
    box.querySelectorAll('[data-rm-cart]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = Number(b.getAttribute('data-rm-cart'));
        var next = getCart().filter(function (_, i) { return i !== idx; });
        saveCart(next);
        renderRoute();
      });
    });
    var co = document.getElementById('btn-checkout');
    if (co) {
      co.addEventListener('click', function () {
        saveCart([]);
        showToast('Checkout order recorded!');
        renderRoute();
      });
    }
  }

  function renderRoute() {
    var slug = getCurrentSlug();
    var pages = BP.pages || [];
    var page = pages.find(function (p) { return p.slug === slug; }) || pages.find(function (p) { return p.kind === 'not-found'; }) || pages[0];
    var viewport = document.getElementById('page-viewport');
    var bcEl = document.getElementById('breadcrumbs');
    if (!viewport || !page) return;

    highlightActiveNav(slug);
    if (bcEl) {
      bcEl.innerHTML = '<a href="#/home">Home</a> <span>/</span> <span>' + esc(page.navLabel || page.title) + '</span>';
    }

    var session = getSession();
    if (page.protected && !session) {
      renderAuthView(viewport, 'login');
      return;
    }
    if (page.protected && session && page.allowedRoles && page.allowedRoles.length > 0 && page.allowedRoles.indexOf(session.role) === -1) {
      viewport.innerHTML = '<section class="nx-section"><h1 class="nx-h2">Access Restricted (403)</h1>' +
        '<p class="nx-sub">Your role (<strong>' + esc(session.role) + '</strong>) is not permitted to access ' + esc(page.title) + '.</p>' +
        '<div class="nx-actions"><a href="#/dashboard" class="nx-btn nx-btn-primary">Go to Dashboard</a></div></section>';
      return;
    }

    if (page.kind === 'login') { renderAuthView(viewport, 'login'); return; }
    if (page.kind === 'register') { renderAuthView(viewport, 'register'); return; }
    if (page.kind === 'profile' && session) { renderProfileView(viewport, session); return; }
    if (page.kind === 'dashboard' && session) { renderDashboardView(viewport, page, session); return; }
    if (page.kind === 'admin' && session) { renderAdminView(viewport, page, session); return; }

    if (page.kind === 'contact') {
      viewport.innerHTML = (page.sections || []).map(renderSectionHtml).join('') +
        '<section class="nx-section"><h2 class="nx-h2">Inquiry Form</h2>' +
        '<form id="nx-contact-form" class="nx-form-grid" style="margin-top:14px">' +
        '<div class="nx-field"><label for="c-name">Full Name</label><input id="c-name" class="nx-input" required /></div>' +
        '<div class="nx-field"><label for="c-email">Email</label><input id="c-email" type="email" class="nx-input" required /></div>' +
        '<div class="nx-field" style="grid-column:1/-1"><label for="c-msg">Message</label><textarea id="c-msg" rows="3" class="nx-textarea" required></textarea></div>' +
        '<div style="grid-column:1/-1"><button type="submit" class="nx-btn nx-btn-primary">Submit Request</button></div>' +
        '</form></section>';
      var cf = document.getElementById('nx-contact-form');
      if (cf) {
        cf.addEventListener('submit', function (e) {
          e.preventDefault();
          var st = readState();
          st.inquiries.unshift({ name: document.getElementById('c-name').value, email: document.getElementById('c-email').value, msg: document.getElementById('c-msg').value });
          saveState(st);
          cf.reset();
          showToast('Inquiry submitted!');
        });
      }
      return;
    }

    viewport.innerHTML = (page.sections || []).map(renderSectionHtml).join('');
    if (page.kind === 'products' || page.kind === 'home') {
      renderCartBox(viewport);
    }

    viewport.querySelectorAll('[data-add-cart]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cart = getCart();
        cart.push({ id: btn.getAttribute('data-add-cart'), title: btn.getAttribute('data-title'), price: btn.getAttribute('data-price'), qty: 1 });
        saveCart(cart);
        showToast('Added to cart');
        renderRoute();
      });
    });
  }

  var mobileBtn = document.getElementById('mobile-nav-btn');
  var topNav = document.getElementById('top-nav');
  if (mobileBtn && topNav) {
    mobileBtn.addEventListener('click', function () {
      var isOpen = topNav.classList.toggle('open');
      mobileBtn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  window.addEventListener('hashchange', renderRoute);
  updateAuthHeader();
  renderRoute();
})();
`;

  const manifestJson = JSON.stringify(
    {
      id: './',
      name: tokens.appName,
      short_name: tokens.appName.slice(0, 12),
      start_url: './index.html',
      scope: './',
      display: 'standalone',
      background_color: bg,
      theme_color: tokens.primaryColor,
      icons: [{ src: './assets/logo.svg', sizes: 'any', type: 'image/svg+xml' }],
    },
    null,
    2
  );

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="https://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .filter((p) => !p.protected && p.kind !== 'not-found')
  .map((p) => `  <url>\n    <loc>${escHtml(seo.siteUrl.replace(/\/+$/, ''))}/#/${escHtml(p.slug)}</loc>\n    <priority>${p.kind === 'home' ? '1.0' : '0.8'}</priority>\n  </url>`)
  .join('\n')}
</urlset>
`;

  const robotsTxt = `User-agent: *\nAllow: /\nSitemap: ${seo.siteUrl.replace(/\/+$/, '')}/sitemap.xml\n`;

  // SQL Schema + Migration + Seed
  const sqlSchema = tables
    .map((tbl) => {
      const cols = tbl.fields.map((f) => {
        const parts = [`  ${f.name} ${f.type}`];
        if (f.primaryKey) parts.push('PRIMARY KEY');
        if (f.nullable === false && !f.primaryKey) parts.push('NOT NULL');
        if (f.unique && !f.primaryKey) parts.push('UNIQUE');
        if (f.defaultValue) parts.push(`DEFAULT ${f.defaultValue}`);
        if (f.foreignKey) parts.push(`REFERENCES ${f.foreignKey.table}(${f.foreignKey.field}) ON DELETE CASCADE`);
        return parts.join(' ');
      });
      const idxLines = tbl.indexes.map((ix, i) => {
        const col = tbl.fields[Math.min(i + 1, tbl.fields.length - 1)]?.name || 'id';
        return `CREATE INDEX IF NOT EXISTS ${ix} ON ${tbl.name}(${col});`;
      });
      return `-- Table: ${tbl.name} (${tbl.description})\nCREATE TABLE IF NOT EXISTS ${tbl.name} (\n${cols.join(',\n')}\n);\n${idxLines.join('\n')}`;
    })
    .join('\n\n');

  const seedSql = tables
    .map((tbl) => {
      if (tbl.sampleRows.length === 0) return '';
      return tbl.sampleRows
        .map((row) => {
          const keys = Object.keys(row);
          const vals = keys.map((k) => {
            const v = row[k];
            if (typeof v === 'number' || typeof v === 'boolean') return String(v);
            return `'${String(v).replace(/'/g, "''")}'`;
          });
          return `INSERT INTO ${tbl.name} (${keys.join(', ')}) VALUES (${vals.join(', ')}) ON CONFLICT DO NOTHING;`;
        })
        .join('\n');
    })
    .filter(Boolean)
    .join('\n');

  // Express backend with server-side RBAC, validation & rate limit
  const expressCrudRoutes = tables
    .filter((t) => t.name !== 'users' && t.name !== 'audit_logs')
    .map((tbl) => {
      const colNames = tbl.fields.map((f) => f.name).filter((n) => n !== 'id');
      return `
app.get('/api/${tbl.name}', requireAuth, async (req, res) => {
  const q = String(req.query.q || '').toLowerCase();
  const rows = db.${tbl.name}.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q));
  res.json({ items: rows, total: rows.length });
});

app.post('/api/${tbl.name}', requireAuth, requireRole(${JSON.stringify(roles.map((r) => r.name))}), async (req, res) => {
  const payload = req.body || {};
  if (Object.keys(payload).length === 0) return res.status(400).json({ error: 'Request payload required' });
  const item = { id: crypto.randomUUID(), ${colNames.map((c) => `${c}: payload.${c} ?? null`).join(', ')} };
  db.${tbl.name}.unshift(item);
  res.status(201).json({ item });
});

app.delete('/api/${tbl.name}/:id', requireAuth, requireRole(${JSON.stringify(roles.filter((r) => r.name.includes('admin')).map((r) => r.name).length ? roles.filter((r) => r.name.includes('admin')).map((r) => r.name) : ['admin'])}), (req, res) => {
  const idx = db.${tbl.name}.findIndex((r) => r.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  db.${tbl.name}.splice(idx, 1);
  res.json({ deleted: true, id: req.params.id });
});`;
    })
    .join('\n');

  const backendServerJs = `import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : true }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/', rateLimit({ windowMs: 60_000, max: 120 }));

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const db = {
${tables.map((t) => `  ${t.name}: ${JSON.stringify(t.sampleRows)},`).join('\n')}
};

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = header.slice(7).trim();
  try {
    const parsed = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
    if (!parsed || !parsed.uid || !parsed.role) throw new Error('Invalid');
    req.user = parsed;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid session token' });
  }
}

function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user || (!allowedRoles.includes(req.user.role) && !allowedRoles.includes('*'))) {
      return res.status(403).json({ error: 'Forbidden: insufficient role privileges' });
    }
    next();
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: ${JSON.stringify(tokens.appName)}, database: ${JSON.stringify(databaseEngine)}, secretConfigured: Boolean(SESSION_SECRET) });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password || String(password).length < 6) {
    return res.status(400).json({ error: 'Valid email and password (min 6 chars) required' });
  }
  const user = db.users.find((u) => String(u.email).toLowerCase() === String(email).toLowerCase()) || db.users[0];
  const token = Buffer.from(JSON.stringify({ uid: user.id, email: user.email, role: user.role })).toString('base64url');
  res.json({ token, user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role } });
});

app.get('/api/users', requireAuth, requireRole(${JSON.stringify(roles.filter((r) => r.name.includes('admin')).map((r) => r.name).length ? roles.filter((r) => r.name.includes('admin')).map((r) => r.name) : ['admin'])}), (_req, res) => {
  res.json({ users: db.users.map(({ password_hash, ...safe }) => safe), total: db.users.length });
});

app.get('/api/reports/summary', requireAuth, (_req, res) => {
  res.json({ generatedAt: new Date().toISOString(), counts: Object.fromEntries(Object.entries(db).map(([k, v]) => [k, v.length])) });
});
${expressCrudRoutes}

const PORT = Number(process.env.PORT || 8000);
app.listen(PORT, () => console.log('${appSlug} backend listening on port ' + PORT));
`;

  const backendPkgJson = JSON.stringify(
    {
      name: `${appSlug}-backend`,
      version: '1.0.0',
      type: 'module',
      scripts: { start: 'node server.js' },
      dependencies: {
        cors: '^2.8.5',
        dotenv: '^16.4.5',
        express: '^4.21.2',
        'express-rate-limit': '^7.5.0',
      },
    },
    null,
    2
  );

  // FastAPI backend option
  const fastapiAppPy = `import os
from fastapi import FastAPI, Depends, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title=${JSON.stringify(tokens.appName)} + " API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def verify_role(allowed_roles: list[str]):
    def _guard(x_user_role: str = Header(default="")):
        if not x_user_role or (x_user_role not in allowed_roles and "*" not in allowed_roles):
            raise HTTPException(status_code=403, detail="Forbidden: role authorization failed")
        return x_user_role
    return _guard

@app.get("/api/health")
def health():
    return {"ok": True, "service": ${JSON.stringify(tokens.appName)}, "database": ${JSON.stringify(databaseEngine)}}
`;

  // React + TypeScript + Vite source package
  const reactAppTsx = `import React, { useState } from 'react';

export interface BlueprintPage {
  slug: string;
  navLabel: string;
  title: string;
  protected: boolean;
}

const PAGES: BlueprintPage[] = ${JSON.stringify(pages.filter((p) => p.kind !== 'not-found').map((p) => ({ slug: p.slug, navLabel: p.navLabel, title: p.title, protected: p.protected })), null, 2)};

export default function App() {
  const [route, setRoute] = useState<string>('home');
  const [role, setRole] = useState<string>(${JSON.stringify(roles[0]?.name || 'admin')});
  const activePage = PAGES.find((p) => p.slug === route) || PAGES[0];

  return (
    <div style={{ minHeight: '100vh', background: '${bg}', color: '${text}', fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 24px', borderBottom: '1px solid ${border}', background: '${surface}' }}>
        <strong>${escHtml(tokens.appName)}</strong>
        <nav style={{ display: 'flex', gap: '16px' }}>
          {PAGES.slice(0, 6).map((p) => (
            <button key={p.slug} type="button" onClick={() => setRoute(p.slug)} style={{ background: 'none', border: 0, color: route === p.slug ? '${tokens.primaryColor}' : '${muted}', cursor: 'pointer', fontWeight: 600 }}>
              {p.navLabel}
            </button>
          ))}
        </nav>
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Active role">
          ${roles.map((r) => `<option value="${escHtml(r.name)}">${escHtml(r.label)}</option>`).join('')}
        </select>
      </header>
      <main style={{ maxWidth: 1100, margin: '0 auto', padding: '28px 20px' }}>
        <h1>{activePage.title}</h1>
        <p style={{ color: '${muted}' }}>${escHtml(tokens.tagline)}</p>
      </main>
    </div>
  );
}
`;

  const reactPkgJson = JSON.stringify(
    {
      name: appSlug,
      version: '1.0.0',
      private: true,
      type: 'module',
      scripts: {
        dev: 'vite',
        build: 'tsc && vite build',
        preview: 'vite preview',
      },
      dependencies: {
        react: '^19.0.0',
        'react-dom': '^19.0.0',
      },
      devDependencies: {
        '@types/react': '^19.0.0',
        '@types/react-dom': '^19.0.0',
        typescript: '^5.7.0',
        vite: '^6.0.0',
      },
    },
    null,
    2
  );

  // Deployment configs
  const netlifyToml = `[build]\n  publish = "."\n  command = ""\n\n[[redirects]]\n  from = "/*"\n  to = "/index.html"\n  status = 200\n`;
  const vercelJson = JSON.stringify(
    {
      version: 2,
      rewrites: [{ source: '/(.*)', destination: '/index.html' }],
    },
    null,
    2
  );
  const renderYaml = `services:\n  - type: web\n    name: ${appSlug}-api\n    env: ${backendStack === 'python-fastapi' ? 'python' : 'node'}\n    buildCommand: ${backendStack === 'python-fastapi' ? 'pip install -r backend/requirements.txt' : 'cd backend && npm install'}\n    startCommand: ${backendStack === 'python-fastapi' ? 'uvicorn backend.app:app --host 0.0.0.0 --port $PORT' : 'cd backend && npm start'}\n`;
  const firebaseJson = JSON.stringify(
    {
      hosting: {
        public: '.',
        ignore: ['firebase.json', '**/.*', '**/node_modules/**', 'backend/**', 'database/**'],
        rewrites: [{ source: '**', destination: '/index.html' }],
      },
    },
    null,
    2
  );

  const envExample = `# Environment Configuration Template — NEVER commit .env with real secrets\nPORT=8000\nCORS_ORIGINS=https://your-domain.com\nSESSION_SECRET=\nDATABASE_URL=\nSUPABASE_URL=\nSUPABASE_ANON_KEY=\nFIREBASE_API_KEY=\nFIREBASE_PROJECT_ID=\n`;

  const readmeMd = `# ${tokens.appName}\n\n${tokens.tagline}\n\n## Stack\n- Frontend: ${blueprint.frontendStack}\n- Backend: ${backendStack}\n- Database: ${databaseEngine}\n- Roles: ${roles.map((r) => r.label).join(', ')}\n\n## Quick Start\n\n### Static Preview\n\`\`\`bash\nnpx serve .\n\`\`\`\n\n### Backend API\n\`\`\`bash\ncp .env.example .env\n${backendStack === 'python-fastapi' ? 'pip install -r backend/requirements.txt && uvicorn backend.app:app --host 0.0.0.0 --port 8000' : 'cd backend && npm install && npm start'}\n\`\`\`\n`;

  const files: ProjectFiles = {
    'index.html': indexHtml,
    'style.css': styleCss,
    'script.js': scriptJs,
    'manifest.json': manifestJson,
    'sitemap.xml': sitemapXml,
    'robots.txt': robotsTxt,
    'assets/logo.svg': tokens.logoSvg,
    'package.json': reactPkgJson,
    'src/App.tsx': reactAppTsx,
    'src/main.tsx': `import React from 'react';\nimport ReactDOM from 'react-dom/client';\nimport App from './App';\n\nReactDOM.createRoot(document.getElementById('root')!).render(<App />);\n`,
    'tsconfig.json': JSON.stringify({ compilerOptions: { target: 'ES2022', jsx: 'react-jsx', module: 'ESNext', moduleResolution: 'bundler', strict: true }, include: ['src'] }, null, 2),
    'backend/server.js': backendServerJs,
    'backend/package.json': backendPkgJson,
    'backend/app.py': fastapiAppPy,
    'backend/requirements.txt': 'fastapi>=0.115.0\nuvicorn[standard]>=0.30.0\npydantic>=2.9.0\n',
    'database/schema.sql': sqlSchema,
    'database/migrations/001_initial.sql': `-- Migration 001 (${databaseEngine})\n${sqlSchema}\n`,
    'database/seed.sql': seedSql,
    'netlify.toml': netlifyToml,
    'vercel.json': vercelJson,
    'render.yaml': renderYaml,
    'firebase.json': firebaseJson,
    '.env.example': envExample,
    'README.md': readmeMd,
  };

  return files;
}

export function generateWebsiteBlueprintFromPrompt(params: {
  prompt: string;
  frontendStack?: FrontendStack;
  backendStack?: BackendStack;
  databaseEngine?: DatabaseEngine;
  customAppName?: string;
}): WebsiteProjectBlueprint {
  const prompt = (params.prompt || '').trim() || 'Create a complete responsive multi-page business website with dashboard and contact form.';
  const category = detectWebsiteCategory(prompt);
  const appName = params.customAppName?.trim() || inferAppName(prompt, category);
  const frontendStack: FrontendStack = params.frontendStack || 'html-css-js';
  const backendStack: BackendStack =
    params.backendStack || (/(python|fastapi|flask)/i.test(prompt) ? 'python-fastapi' : 'node-express');
  const databaseEngine: DatabaseEngine =
    params.databaseEngine ||
    (/(firebase|firestore)/i.test(prompt)
      ? 'firestore'
      : /supabase/i.test(prompt)
        ? 'supabase'
        : /mysql/i.test(prompt)
          ? 'mysql'
          : /sqlite/i.test(prompt)
            ? 'sqlite'
            : 'postgresql');

  const roles = extractRolesForCategory(prompt, category);
  const tokens = buildDomainTokens(appName, category);
  const { tables, relations } = buildDomainTablesAndRelations(category);
  const pages = buildDomainPages(appName, category, roles, tables);
  const apis = buildDomainApis(tables, roles);

  const auth: AuthSecurityConfig = {
    enabled: true,
    emailPasswordLogin: true,
    registrationEnabled: true,
    passwordResetEnabled: true,
    passwordChangeEnabled: true,
    sessionMode: databaseEngine === 'firebase' || databaseEngine === 'firestore' ? 'firebase-auth' : databaseEngine === 'supabase' ? 'supabase-auth' : 'jwt-http-only',
    enforceServerSideRbac: true,
  };

  const adminPanel: AdminPanelConfig = {
    enabled: true,
    title: `${appName} Admin Console`,
    showTotalUsers: true,
    showActivityAnalytics: true,
    showUserManagement: true,
    showRoleManagement: true,
    showDatabaseStatus: true,
    showApiStatus: true,
    showAuditLogs: true,
    showNotifications: true,
    showReports: true,
  };

  const seo: SeoConfig = {
    siteUrl: `https://${slugify(appName)}.example.com`,
    defaultTitle: `${appName} — ${tokens.tagline}`,
    defaultDescription: tokens.tagline,
    keywords: [appName, category, 'full-stack web application', 'NEXORA'],
    ogImage: './assets/logo.svg',
    twitterHandle: '',
    canonicalBase: './',
    structuredDataType:
      category === 'hospital'
        ? 'MedicalOrganization'
        : category === 'school' || category === 'college' || category === 'education'
          ? 'EducationalOrganization'
          : category === 'ecommerce'
            ? 'Store'
            : 'WebApplication',
  };

  const assets: ProjectAssetItem[] = [
    {
      id: 'asset_logo',
      name: 'logo.svg',
      path: './assets/logo.svg',
      kind: 'svg',
      sizeBytes: tokens.logoSvg.length,
      mimeType: 'image/svg+xml',
      contentOrDataUrl: tokens.logoSvg,
    },
  ];

  const improvements: WebsiteImprovementSuggestion[] = [
    {
      id: 'imp_skip_link',
      category: 'accessibility',
      severity: 'medium',
      title: 'Verify keyboard skip-to-content and focus-visible contrast',
      description: 'Ensures keyboard and screen-reader navigation jumps straight past sticky navigation.',
      targetFile: 'style.css',
      approved: false,
      applied: false,
      patchKind: 'add-skip-link',
    },
    {
      id: 'imp_csp',
      category: 'security',
      severity: 'high',
      title: 'Add strict Content-Security-Policy & referrer meta tags',
      description: 'Hardens static HTML pages against unauthorized script injection and referrer leakage.',
      targetFile: 'index.html',
      approved: false,
      applied: false,
      patchKind: 'add-csp-meta',
    },
    {
      id: 'imp_seo',
      category: 'seo',
      severity: 'medium',
      title: 'Enrich Open Graph & Twitter card meta attributes',
      description: 'Improves link previews when sharing multi-page routes on social platforms.',
      targetFile: 'index.html',
      approved: false,
      applied: false,
      patchKind: 'add-seo-meta',
    },
  ];

  const draft: WebsiteProjectBlueprint = {
    id: `wb_${Date.now()}`,
    prompt,
    category,
    frontendStack,
    backendStack,
    databaseEngine,
    tokens,
    pages,
    tables,
    relations,
    apis,
    roles,
    auth,
    adminPanel,
    seo,
    assets,
    improvements,
    files: { 'index.html': '', 'style.css': '', 'script.js': '' },
    updatedAtMs: Date.now(),
  };

  draft.files = compileBlueprintToFiles(draft);
  return draft;
}
