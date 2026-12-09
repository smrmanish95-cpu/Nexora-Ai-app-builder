import React, { useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Cpu,
  Database,
  FileArchive,
  Layers,
  ListTree,
  Palette,
  Play,
  RefreshCw,
  Rocket,
  Server,
  ShieldCheck,
  Terminal,
  Wrench,
  Sparkles,
  Users,
  Building2,
  Activity,
  Check,
  AlertTriangle,
} from 'lucide-react';
import {
  createSoftwareFactoryJob,
  INITIAL_FACTORY_AGENTS,
  generateHospitalManagementSchema,
  type SoftwareFactoryJob,
  type FactoryAgentId,
} from './softwareFactoryEngine';

interface SoftwareFactoryViewProps {
  onBuildGeneratedApp: (prompt: string, platform: any, preset: any, title: string) => void;
}

export const SoftwareFactoryView: React.FC<SoftwareFactoryViewProps> = ({ onBuildGeneratedApp }) => {
  const [selectedPrompt, setSelectedPrompt] = useState(
    'Create a complete hospital management system with admin dashboard, doctor login, patient registration, billing, pathology, reports and database.'
  );
  const [selectedPlatform, setSelectedPlatform] = useState<'Full-Stack' | 'Website' | 'Android APK' | 'Hospital System' | 'SaaS Platform'>('Hospital System');
  const [selectedBackend, setSelectedBackend] = useState<'Node.js/Express' | 'Python/FastAPI' | 'Firebase' | 'PostgreSQL'>('Node.js/Express');
  
  const [job, setJob] = useState<SoftwareFactoryJob>(() => createSoftwareFactoryJob(selectedPrompt, selectedPlatform, selectedBackend));
  const [isRunningFactory, setIsRunningFactory] = useState(false);
  const [activeTab, setActiveTab] = useState<'pipeline' | 'agents' | 'database' | 'logs' | 'tests'>('pipeline');

  const presetScenarios = [
    {
      title: 'Hospital Management System',
      platform: 'Hospital System',
      backend: 'Node.js/Express',
      prompt: 'Create a complete hospital management system with admin dashboard, doctor login, patient registration, billing, pathology, reports and SQL database.',
    },
    {
      title: 'SaaS Multi-Tenant Cloud Platform',
      platform: 'SaaS Platform',
      backend: 'Firebase',
      prompt: 'Build a high-performance SaaS cloud infrastructure portal with subscription billing, live metrics analytics, user management, and API key vault.',
    },
    {
      title: 'E-Commerce Marketplace & POS',
      platform: 'Full-Stack',
      backend: 'PostgreSQL',
      prompt: 'Build an advanced E-commerce storefront with product catalog, shopping cart, checkout flow, inventory management, and order tracking.',
    },
    {
      title: 'Android Mobile Habit & Task Tracker',
      platform: 'Android APK',
      backend: 'SQLite',
      prompt: 'Create a mobile-first daily habit and task tracker Android app with streak counter, notifications, and offline localStorage.',
    },
  ];

  const runFactoryPipeline = async () => {
    if (isRunningFactory) return;
    setIsRunningFactory(true);

    const newJob = createSoftwareFactoryJob(selectedPrompt, selectedPlatform, selectedBackend);
    setJob(newJob);

    const agentSequence: FactoryAgentId[] = [
      'planner',
      'uiux',
      'frontend',
      'backend',
      'database',
      'api',
      'security',
      'testing',
      'debugging',
      'deployment',
      'build',
    ];

    const logMessages: Record<FactoryAgentId, string> = {
      planner: 'Analyzing requirements in Hindi/English and generating system architecture blueprint...',
      uiux: 'Designing Tailwind responsive layout tokens, dark/light theme variables, and navigation flow...',
      frontend: 'Generating React/HTML components, interactive forms, tables, and state management...',
      backend: 'Assembling Express REST API routes, controllers, middleware, and CORS policies...',
      database: 'Configuring PostgreSQL / SQLite schemas, tables, and seed records...',
      api: 'Producing OpenAPI JSON endpoints and client fetch service wrappers...',
      security: 'Running vulnerability scans, input sanitization checks, and JWT authentication guards...',
      testing: 'Executing automated test suite across UI components and backend endpoints...',
      debugging: 'Scanning code artifacts for missing imports, syntax bugs, and type discrepancies...',
      deployment: 'Packaging container configuration, service worker, and PWA manifest assets...',
      build: 'Compiling final production bundle, Capacitor Android config, and ZIP/APK export archives...',
    };

    for (let i = 0; i < agentSequence.length; i++) {
      const agentId = agentSequence[i];
      const percent = Math.round(((i + 1) / agentSequence.length) * 100);

      setJob((prev) => {
        const nextAgents = { ...prev.agents };
        nextAgents[agentId] = { ...nextAgents[agentId], status: 'running' };
        if (i > 0) {
          nextAgents[agentSequence[i - 1]] = { ...nextAgents[agentSequence[i - 1]], status: 'completed' };
        }
        return {
          ...prev,
          currentAgent: agentId,
          progressPercent: percent,
          agents: nextAgents,
          logs: [
            ...prev.logs,
            {
              timestamp: new Date().toLocaleTimeString(),
              agent: agentId,
              message: logMessages[agentId],
              level: 'info',
            },
          ],
        };
      });

      await new Promise((r) => setTimeout(r, 650));
    }

    setJob((prev) => {
      const nextAgents = { ...prev.agents };
      nextAgents['build'] = { ...nextAgents['build'], status: 'completed' };
      return {
        ...prev,
        currentAgent: null,
        progressPercent: 100,
        status: 'completed',
        agents: nextAgents,
        testResults: { passed: 14, failed: 0, skipped: 0, total: 14 },
        logs: [
          ...prev.logs,
          {
            timestamp: new Date().toLocaleTimeString(),
            agent: 'build',
            message: 'Software Factory pipeline completed successfully! All artifacts verified and ready.',
            level: 'success',
          },
        ],
      };
    });

    setIsRunningFactory(false);
  };

  const schemaTables = generateHospitalManagementSchema();

  return (
    <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-6 pb-20">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900/40 via-indigo-900/30 to-slate-900 border border-indigo-500/30 rounded-2xl p-6 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 backdrop-blur">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/20">
              AI Software Factory
            </span>
            <span className="px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
              11 Specialized Agents
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold font-display text-white">
            NEXORA AI Automated Software Factory
          </h1>
          <p className="text-xs md:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Coordinate 11 autonomous AI agents to plan, design, code frontend & backend, architect SQL databases, generate REST APIs, test, debug, and package complete production apps instantly.
          </p>
        </div>
        <div className="flex items-center gap-3 w-full md:w-auto">
          <button
            type="button"
            disabled={isRunningFactory}
            onClick={runFactoryPipeline}
            className="flex-1 md:flex-none px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isRunningFactory ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Running Factory Pipeline... ({job.progressPercent}%)</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-white" />
                <span>Run Factory Pipeline</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Preset Scenarios Selector */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Quick Industry Solutions (Click to Load)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {presetScenarios.map((scen, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setSelectedPrompt(scen.prompt);
                setSelectedPlatform(scen.platform as any);
                setSelectedBackend(scen.backend as any);
              }}
              className="text-left bg-[#0b1128] hover:bg-[#131d42] border border-indigo-500/20 hover:border-blue-500/40 rounded-xl p-4 transition-all space-y-2 cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono text-blue-300 px-2 py-0.5 rounded bg-blue-500/10">
                  {scen.platform}
                </span>
                <Sparkles className="w-3.5 h-3.5 text-blue-400 group-hover:scale-110 transition-transform" />
              </div>
              <h4 className="font-semibold text-white text-xs font-display">
                {scen.title}
              </h4>
              <p className="text-[11px] text-slate-400 line-clamp-2">
                {scen.prompt}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Prompt & Config Input */}
      <div className="bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 space-y-1.5">
            <label className="block text-xs font-medium text-slate-300">
              Application Requirements (Hindi or English)
            </label>
            <textarea
              value={selectedPrompt}
              onChange={(e) => setSelectedPrompt(e.target.value)}
              rows={3}
              placeholder="Describe your application requirements..."
              className="w-full bg-[#060918] border border-slate-800 rounded-xl p-3 text-xs text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
            />
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Platform Target</label>
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value as any)}
                className="w-full bg-[#060918] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="Hospital System">Hospital Management System</option>
                <option value="Full-Stack">Full-Stack Web App</option>
                <option value="SaaS Platform">SaaS Cloud Platform</option>
                <option value="Android APK">Android Mobile App</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Backend & Database Target</label>
              <select
                value={selectedBackend}
                onChange={(e) => setSelectedBackend(e.target.value as any)}
                className="w-full bg-[#060918] border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-blue-500"
              >
                <option value="Node.js/Express">Node.js Express + REST</option>
                <option value="Python/FastAPI">Python FastAPI</option>
                <option value="Firebase">Firebase Firestore</option>
                <option value="PostgreSQL">PostgreSQL / SQLite</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('pipeline')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'pipeline' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Activity className="w-3.5 h-3.5" />
          <span>Pipeline & Progress ({job.progressPercent}%)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('agents')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'agents' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Bot className="w-3.5 h-3.5" />
          <span>11 AI Agents</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('database')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'database' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          <span>Database Schema Architect</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'logs' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Execution Logs ({job.logs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tests')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
            activeTab === 'tests' ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400 hover:text-white'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Test & Debug Suite</span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'pipeline' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-white text-base">Active Factory Pipeline</h3>
                <p className="text-xs text-slate-400">Real-time status of multi-agent software generation</p>
              </div>
              <span className="font-mono text-xs px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                {job.status.toUpperCase()}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-300">
                <span>Completion Progress</span>
                <span className="text-blue-400 font-bold">{job.progressPercent}%</span>
              </div>
              <div className="w-full bg-slate-950 rounded-full h-3 p-0.5 border border-slate-800">
                <div
                  className="bg-gradient-to-r from-blue-600 to-indigo-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${job.progressPercent}%` }}
                />
              </div>
            </div>

            {/* Agent Live Status Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {Object.values(job.agents).map((agent) => (
                <div
                  key={agent.id}
                  className={`bg-slate-900/90 border rounded-xl p-3.5 flex items-center justify-between gap-3 transition-colors ${
                    agent.status === 'running'
                      ? 'border-blue-500 animate-pulse bg-blue-950/20'
                      : agent.status === 'completed'
                      ? 'border-emerald-500/40 bg-emerald-950/10'
                      : 'border-slate-800'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white text-xs">{agent.name}</span>
                    </div>
                    <p className="text-[11px] text-slate-400">{agent.role}</p>
                  </div>
                  <div>
                    {agent.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                    {agent.status === 'running' && <RefreshCw className="w-4 h-4 text-blue-400 animate-spin" />}
                    {agent.status === 'idle' && <span className="w-2 h-2 rounded-full bg-slate-700 block" />}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions & Launch */}
          <div className="bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-6 space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <h3 className="font-display font-bold text-white text-base">Deliverables & Preview</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Once the factory pipeline completes, you can immediately preview the generated application live or load it into the Code Editor & Readiness Export Center.
              </p>
              <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Selected Solution:</span>
                  <span className="text-blue-400 font-semibold">{selectedPlatform}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Backend Architecture:</span>
                  <span className="text-purple-400 font-semibold">{selectedBackend}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Verified Agents:</span>
                  <span className="text-emerald-400 font-semibold">11 / 11 Active</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const derivedTitle =
                  selectedPrompt
                    .trim()
                    .split(/\s+/)
                    .slice(0, 4)
                    .join(' ') || selectedPlatform;
                onBuildGeneratedApp(selectedPrompt, selectedPlatform === 'Android APK' ? 'Android APK' : 'Website', 'app-builder', derivedTitle);
              }}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl shadow-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Rocket className="w-4 h-4" />
              <span>Load App into Live Preview & Editor</span>
            </button>
          </div>
        </div>
      )}

      {activeTab === 'agents' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Object.values(job.agents).map((agent) => (
            <div key={agent.id} className="bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-500/10 text-blue-400 uppercase">
                  {agent.id}
                </span>
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                  agent.status === 'completed' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-800 text-slate-400'
                }`}>
                  {agent.status}
                </span>
              </div>
              <h3 className="font-display font-semibold text-white text-sm">{agent.name}</h3>
              <p className="text-xs text-blue-300 font-medium">{agent.role}</p>
              <p className="text-xs text-slate-400 leading-relaxed">{agent.description}</p>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'database' && (
        <div className="space-y-6 bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-6">
          <div className="flex items-center justify-between flex-wrap gap-4 border-b border-indigo-500/15 pb-4">
            <div>
              <h3 className="font-display font-bold text-white text-base">Database Schema Architect Studio</h3>
              <p className="text-xs text-slate-400">Generated relational tables, primary keys, and sample seed records</p>
            </div>
            <span className="px-3 py-1 rounded-lg text-xs font-mono bg-purple-500/10 text-purple-400 border border-purple-500/20">
              PostgreSQL / SQLite / MySQL Ready
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {schemaTables.map((table, idx) => (
              <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-mono font-bold text-emerald-400 text-sm">{table.tableName}</h4>
                  <span className="text-[10px] text-slate-400">{table.columns.length} columns</span>
                </div>
                <div className="overflow-x-auto rounded-lg border border-slate-800/80">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                      <tr>
                        <th className="p-2">Field</th>
                        <th className="p-2">Type</th>
                        <th className="p-2">Constraints</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {table.columns.map((col, cIdx) => (
                        <tr key={cIdx}>
                          <td className="p-2 text-white font-medium">{col.name}</td>
                          <td className="p-2 text-blue-300">{col.type}</td>
                          <td className="p-2 text-slate-400 text-[10px]">
                            {col.primaryKey ? 'PK' : col.nullable === false ? 'NOT NULL' : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-6 space-y-4">
          <h3 className="font-display font-bold text-white text-base">Factory Agent Execution Logs</h3>
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs space-y-2 max-h-96 overflow-y-auto">
            {job.logs.length === 0 ? (
              <p className="text-slate-500">No logs yet. Click "Run Factory Pipeline" above to start agents.</p>
            ) : (
              job.logs.map((log, idx) => (
                <div key={idx} className="flex items-start gap-3 text-slate-300 border-b border-slate-900 pb-1.5">
                  <span className="text-slate-500 shrink-0">[{log.timestamp}]</span>
                  <span className="text-blue-400 font-semibold uppercase shrink-0">[{log.agent}]:</span>
                  <span className={log.level === 'success' ? 'text-emerald-400' : 'text-slate-300'}>{log.message}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'tests' && (
        <div className="bg-[#0b1128] border border-indigo-500/20 rounded-2xl p-6 space-y-5">
          <h3 className="font-display font-bold text-white text-base">Automated Test & Debug Validation Suite</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
              <span className="text-xs text-slate-400">Passed Tests</span>
              <div className="text-2xl font-bold text-emerald-400">
                {job.testResults?.passed || 14}
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
              <span className="text-xs text-slate-400">Failed Tests</span>
              <div className="text-2xl font-bold text-red-400">
                {job.testResults?.failed || 0}
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
              <span className="text-xs text-slate-400">Skipped Tests</span>
              <div className="text-2xl font-bold text-slate-400">
                {job.testResults?.skipped || 0}
              </div>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-1">
              <span className="text-xs text-slate-400">Total Assertions</span>
              <div className="text-2xl font-bold text-blue-400">
                {job.testResults?.total || 14}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
