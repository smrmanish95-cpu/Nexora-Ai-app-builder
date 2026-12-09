/**
 * Nexora AI - Complete Software Factory Engine & Multi-Agent Orchestrator
 * Coordinates specialized agents: Project Planner, UI/UX Designer, Frontend Dev,
 * Backend Dev, Database Architect, API Dev, Security, Testing, Debugging, Deployment, Build.
 */

import type { ProjectFiles } from './templates';

export type FactoryAgentId =
  | 'planner'
  | 'uiux'
  | 'frontend'
  | 'backend'
  | 'database'
  | 'api'
  | 'security'
  | 'testing'
  | 'debugging'
  | 'deployment'
  | 'build';

export interface FactoryAgentInfo {
  id: FactoryAgentId;
  name: string;
  role: string;
  description: string;
  icon: string;
  status: 'idle' | 'running' | 'completed' | 'failed' | 'warning';
  lastLog?: string;
}

export interface SoftwareFactoryJob {
  jobId: string;
  prompt: string;
  platform: 'Website' | 'React App' | 'Full-Stack' | 'Android APK' | 'Windows EXE' | 'Hospital System' | 'SaaS Platform';
  backendTarget: 'Node.js/Express' | 'Python/FastAPI' | 'Firebase' | 'Supabase' | 'PostgreSQL' | 'SQLite';
  agents: Record<FactoryAgentId, FactoryAgentInfo>;
  currentAgent: FactoryAgentId | null;
  progressPercent: number;
  status: 'planning' | 'designing' | 'coding' | 'architecting' | 'securing' | 'testing' | 'packaging' | 'completed' | 'failed';
  logs: Array<{ timestamp: string; agent: FactoryAgentId; message: string; level: 'info' | 'success' | 'warn' | 'error' }>;
  filesCount: number;
  testResults?: { passed: number; failed: number; skipped: number; total: number };
}

export const INITIAL_FACTORY_AGENTS: Record<FactoryAgentId, FactoryAgentInfo> = {
  planner: {
    id: 'planner',
    name: 'Project Planner Agent',
    role: 'Requirements Analysis & Architecture Blueprinting',
    description: 'Deconstructs user prompt in Hindi/English into core modules, user stories, and system architecture.',
    icon: 'ListTree',
    status: 'idle',
  },
  uiux: {
    id: 'uiux',
    name: 'UI/UX Designer Agent',
    role: 'Design System & Responsive Layout Styling',
    description: 'Crafts tailwind design tokens, color palettes, responsive viewports, and navigation flows.',
    icon: 'Palette',
    status: 'idle',
  },
  frontend: {
    id: 'frontend',
    name: 'Frontend Developer Agent',
    role: 'Interactive Component & View Generation',
    description: 'Generates robust HTML/React components, forms, tables, state management, and client routing.',
    icon: 'Code2',
    status: 'idle',
  },
  backend: {
    id: 'backend',
    name: 'Backend Developer Agent',
    role: 'Server & REST API Controller Architecture',
    description: 'Builds Node.js Express or Python FastAPI routes, middleware, and CORS configuration.',
    icon: 'Server',
    status: 'idle',
  },
  database: {
    id: 'database',
    name: 'Database Architect Agent',
    role: 'Schema Design, Models & Migration Scripts',
    description: 'Designs SQL/NoSQL schemas (PostgreSQL, SQLite, Firebase Firestore, Supabase).',
    icon: 'Database',
    status: 'idle',
  },
  api: {
    id: 'api',
    name: 'API Developer Agent',
    role: 'Endpoint Contract & Documentation Generator',
    description: 'Creates standardized JSON request/response contracts and OpenAPI documentation.',
    icon: 'Cpu',
    status: 'idle',
  },
  security: {
    id: 'security',
    name: 'Security Agent',
    role: 'Vulnerability Scanning, Auth & RBAC Hardening',
    description: 'Enforces input validation, password hashing rules, rate limiting, and secure headers.',
    icon: 'ShieldCheck',
    status: 'idle',
  },
  testing: {
    id: 'testing',
    name: 'Testing Agent',
    role: 'Automated Unit & Integration Test Suite',
    description: 'Validates component rendering, form validations, and API endpoint roundtrips.',
    icon: 'CheckCircle2',
    status: 'idle',
  },
  debugging: {
    id: 'debugging',
    name: 'Debugging Agent',
    role: 'Error Detection, Traceback & Auto-Patching',
    description: 'Scans for missing imports, syntax discrepancies, and runtime exceptions.',
    icon: 'Wrench',
    status: 'idle',
  },
  deployment: {
    id: 'deployment',
    name: 'Deployment Agent',
    role: 'Containerization, PWA & Cloud Ready Bundler',
    description: 'Packages static assets, service workers, and deployment config (Dockerfile, Vercel, Netlify).',
    icon: 'Rocket',
    status: 'idle',
  },
  build: {
    id: 'build',
    name: 'Build and Export Agent',
    role: 'Multi-Format Archiving & ZIP/APK/EXE Packaging',
    description: 'Compiles final deliverable bundles, Android Capacitor native configs, and Windows Electron source maps.',
    icon: 'FileArchive',
    status: 'idle',
  },
};

export function createSoftwareFactoryJob(prompt: string, platform: any = 'Full-Stack', backendTarget: any = 'Node.js/Express'): SoftwareFactoryJob {
  return {
    jobId: 'job_' + Date.now(),
    prompt: prompt || 'Complete business software application with dashboard, authentication, and database persistence.',
    platform,
    backendTarget,
    agents: JSON.parse(JSON.stringify(INITIAL_FACTORY_AGENTS)),
    currentAgent: null,
    progressPercent: 0,
    status: 'planning',
    logs: [],
    filesCount: 0,
  };
}

export interface DatabaseSchemaDefinition {
  tableName: string;
  columns: Array<{ name: string; type: string; primaryKey?: boolean; nullable?: boolean; unique?: boolean }>;
  sampleData: Array<Record<string, any>>;
}

export function generateHospitalManagementSchema(): DatabaseSchemaDefinition[] {
  return [
    {
      tableName: 'patients',
      columns: [
        { name: 'id', type: 'VARCHAR(36)', primaryKey: true },
        { name: 'full_name', type: 'VARCHAR(100)', nullable: false },
        { name: 'age', type: 'INT' },
        { name: 'gender', type: 'VARCHAR(20)' },
        { name: 'condition', type: 'VARCHAR(255)' },
        { name: 'admit_date', type: 'TIMESTAMP' },
      ],
      sampleData: [
        { id: 'p_101', full_name: 'Aarav Sharma', age: 34, gender: 'Male', condition: 'Acute Bronchitis', admit_date: '2026-12-09' },
        { id: 'p_102', full_name: 'Priya Patel', age: 28, gender: 'Female', condition: 'Routine Checkup', admit_date: '2026-12-09' },
      ],
    },
    {
      tableName: 'doctors',
      columns: [
        { name: 'id', type: 'VARCHAR(36)', primaryKey: true },
        { name: 'name', type: 'VARCHAR(100)', nullable: false },
        { name: 'department', type: 'VARCHAR(50)' },
        { name: 'availability', type: 'VARCHAR(50)' },
      ],
      sampleData: [
        { id: 'doc_1', name: 'Dr. Ramesh Gupta', department: 'Cardiology', availability: 'Mon-Fri 09:00-14:00' },
        { id: 'doc_2', name: 'Dr. Sunita Rao', department: 'Pediatrics', availability: 'Mon-Sat 10:00-16:00' },
      ],
    },
    {
      tableName: 'billing',
      columns: [
        { name: 'bill_id', type: 'VARCHAR(36)', primaryKey: true },
        { name: 'patient_name', type: 'VARCHAR(100)' },
        { name: 'amount', type: 'DECIMAL(10,2)' },
        { name: 'status', type: 'VARCHAR(20)' },
      ],
      sampleData: [
        { bill_id: 'BILL-5001', patient_name: 'Aarav Sharma', amount: 4500.00, status: 'Paid' },
      ],
    },
  ];
}
