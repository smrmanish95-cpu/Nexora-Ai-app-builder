import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  EyeOff,
  FileCode2,
  Globe,
  KeyRound,
  Monitor,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import {
  FirebaseAuthUser,
  generateNexoraFirestoreRules,
  MasterAdminConfig,
  NexoraUserProfile,
  PlatformAnalyticsSummary,
  PlatformErrorLog,
  PlatformErrorSource,
  SharedFallbackProvider,
  UserPlan,
} from './firebaseClient';

export interface ServerFallbackStatus {
  hasSharedFallbackKey: boolean;
  provider: SharedFallbackProvider;
  model: string;
  keyHint: string;
  updatedAtMs: number;
}

interface AdminPanelViewProps {
  currentUser: FirebaseAuthUser;
  users: NexoraUserProfile[];
  masterConfig: MasterAdminConfig;
  serverFallbackStatus: ServerFallbackStatus;
  analytics: PlatformAnalyticsSummary;
  recentErrors: PlatformErrorLog[];
  adminEmailsCsv: string;
  loading: boolean;
  error: string | null;
  busyUid: string | null;
  savingMaster: boolean;
  onRefresh: () => void;
  onSwitchUserPlan: (uid: string, nextPlan: UserPlan) => Promise<void>;
  onToggleUserBlock: (uid: string, nextBlocked: boolean) => Promise<void>;
  onSaveMasterControls: (params: {
    config: Omit<MasterAdminConfig, 'updatedAtMs' | 'updatedByEmail'>;
    newSharedApiKey: string;
    clearSharedApiKey: boolean;
    nextAdminEmailsCsv: string;
  }) => Promise<void>;
  onClearErrorLogs: () => Promise<void>;
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  currentUser,
  users,
  masterConfig,
  serverFallbackStatus,
  analytics,
  recentErrors,
  adminEmailsCsv,
  loading,
  error,
  busyUid,
  savingMaster,
  onRefresh,
  onSwitchUserPlan,
  onToggleUserBlock,
  onSaveMasterControls,
  onClearErrorLogs,
}) => {
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<'all' | 'free' | 'pro' | 'blocked'>('all');
  const [errorSourceFilter, setErrorSourceFilter] = useState<'all' | PlatformErrorSource>('all');

  const [draftConfig, setDraftConfig] = useState<
    Omit<MasterAdminConfig, 'updatedAtMs' | 'updatedByEmail'>
  >({
    dailyFreeQuota: masterConfig.dailyFreeQuota,
    dailyProQuota: masterConfig.dailyProQuota,
    sharedFallbackEnabled: masterConfig.sharedFallbackEnabled,
    allowSharedFallbackForFree: masterConfig.allowSharedFallbackForFree,
    allowSharedFallbackForPro: masterConfig.allowSharedFallbackForPro,
    sharedFallbackProvider: masterConfig.sharedFallbackProvider,
    sharedOpenrouterModel: masterConfig.sharedOpenrouterModel,
  });
  const [draftSharedKey, setDraftSharedKey] = useState('');
  const [showSharedKey, setShowSharedKey] = useState(false);
  const [clearSharedKeyFlag, setClearSharedKeyFlag] = useState(false);
  const [draftAdminEmails, setDraftAdminEmails] = useState(adminEmailsCsv);

  const [showRulesDrawer, setShowRulesDrawer] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);
  const [copyRulesNotice, setCopyRulesNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraftConfig({
      dailyFreeQuota: masterConfig.dailyFreeQuota,
      dailyProQuota: masterConfig.dailyProQuota,
      sharedFallbackEnabled: masterConfig.sharedFallbackEnabled,
      allowSharedFallbackForFree: masterConfig.allowSharedFallbackForFree,
      allowSharedFallbackForPro: masterConfig.allowSharedFallbackForPro,
      sharedFallbackProvider: masterConfig.sharedFallbackProvider,
      sharedOpenrouterModel: masterConfig.sharedOpenrouterModel,
    });
  }, [masterConfig]);

  useEffect(() => {
    setDraftAdminEmails(adminEmailsCsv);
  }, [adminEmailsCsv]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'free' && u.plan !== 'free') return false;
      if (userFilter === 'pro' && u.plan !== 'pro') return false;
      if (userFilter === 'blocked' && !u.blocked) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter]);

  const filteredErrors = useMemo(() => {
    if (errorSourceFilter === 'all') return recentErrors;
    return recentErrors.filter((item) => item.source === errorSourceFilter);
  }, [recentErrors, errorSourceFilter]);

  const rulesSnippet = useMemo(
    () => generateNexoraFirestoreRules(draftAdminEmails),
    [draftAdminEmails]
  );

  const handleCopyRules = async () => {
    setCopyRulesNotice(null);
    try {
      await navigator.clipboard.writeText(rulesSnippet);
      setCopiedRules(true);
      window.setTimeout(() => setCopiedRules(false), 1800);
    } catch {
      setCopyRulesNotice('Clipboard restricted — select the rules text below and press Ctrl+C.');
    }
  };

  const handleSubmitMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveMasterControls({
      config: draftConfig,
      newSharedApiKey: draftSharedKey.trim(),
      clearSharedApiKey: clearSharedKeyFlag,
      nextAdminEmailsCsv: draftAdminEmails,
    });
    setDraftSharedKey('');
    setClearSharedKeyFlag(false);
  };

  const proUsersCount = users.filter((u) => u.plan === 'pro').length;
  const blockedUsersCount = users.filter((u) => u.blocked).length;

  return (
    <div className="max-w-6xl w-full mx-auto space-y-6">
      {/* Header */}
      <section className="bg-[#0b1128] border border-indigo-500/25 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-400" />
              <span>Admin Panel</span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/35 text-[11px] font-medium text-amber-200">
              RBAC Verified · {currentUser.email || currentUser.uid}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Manage registered users, Free/Pro plans, blocked accounts, master API fallback limits, and real-time platform analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowRulesDrawer((v) => !v)}
            className="px-3.5 py-2 text-xs font-medium text-indigo-200 bg-[#131d42] hover:bg-indigo-600/40 border border-indigo-500/30 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>{showRulesDrawer ? 'Hide Firestore Rules' : 'RBAC Firestore Rules'}</span>
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={onRefresh}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh Data'}</span>
          </button>
        </div>
      </section>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/35 border border-rose-500/35 text-xs text-rose-200 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <div className="font-semibold">Admin Firestore Notice</div>
            <div className="text-rose-300 break-words">{error}</div>
          </div>
        </div>
      )}

      {showRulesDrawer && (
        <section className="bg-[#0b1128] border border-indigo-500/30 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Hardened Firebase Firestore Security Rules (RBAC)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Deploy these rules in Firebase Console → Firestore Database → Rules so only your configured Admin Email list can modify plans, blocks, or master quotas.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyRules}
              className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copiedRules ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedRules ? 'Copied Rules' : 'Copy firestore.rules'}</span>
            </button>
          </div>
          {copyRulesNotice && (
            <div className="p-2.5 rounded-lg bg-amber-950/35 border border-amber-500/35 text-xs text-amber-200">
              {copyRulesNotice}
            </div>
          )}
          <pre className="p-3.5 rounded-lg bg-[#060918] border border-indigo-500/20 text-[11.5px] font-mono text-indigo-100 overflow-x-auto max-h-72 leading-relaxed select-all">
            {rulesSnippet}
          </pre>
        </section>
      )}

      {/* Platform Analytics KPIs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-white">Platform Analytics</h3>
          <span className="text-[11px] font-mono text-slate-400">
            {analytics.cloudProjectsDetected !== null
              ? `Firestore collectionGroup: ${analytics.cloudProjectsDetected} cloud projects`
              : 'Live Firestore counters'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Projects</span>
              <Sparkles className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            </div>
            <div className="text-xl font-mono font-semibold tabular-nums text-white">
              {analytics.totalProjects}
            </div>
            <div className="text-[11px] text-slate-500 font-mono">
              {analytics.aiGenerations} AI generations
            </div>
          </div>

          <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>APK / EXE Builds</span>
              <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </div>
            <div className="text-xl font-mono font-semibold tabular-nums text-white">
              {analytics.apkBuilds} <span className="text-xs text-slate-400">APK</span> ·{' '}
              {analytics.exeBuilds} <span className="text-xs text-slate-400">EXE</span>
            </div>
            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
              <Monitor className="w-3 h-3 shrink-0" />
              <span>GitHub Actions CI/CD</span>
            </div>
          </div>

          <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>ZIP / Netlify Deploys</span>
              <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            </div>
            <div className="text-xl font-mono font-semibold tabular-nums text-white">
              {analytics.zipExports} <span className="text-xs text-slate-400">ZIP</span> ·{' '}
              {analytics.netlifyDeploys} <span className="text-xs text-slate-400">Netlify</span>
            </div>
            <div className="text-[11px] text-slate-500 font-mono flex items-center gap-1">
              <Archive className="w-3 h-3 shrink-0" />
              <span>+{analytics.vercelDeploys} Vercel deploys</span>
            </div>
          </div>

          <div className="bg-[#0b1128] border border-indigo-500/20 rounded-xl p-4 space-y-1 min-w-0">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Users / Errors</span>
              <Users className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            </div>
            <div className="text-xl font-mono font-semibold tabular-nums text-white">
              {Math.max(analytics.totalUsers, users.length)}{' '}
              <span className="text-xs text-slate-400">users</span> ·{' '}
              <span className={analytics.errorCount > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {analytics.errorCount}
              </span>{' '}
              <span className="text-xs text-slate-400">err</span>
            </div>
            <div className="text-[11px] text-slate-500 font-mono">
              {proUsersCount} Pro · {blockedUsersCount} Blocked
            </div>
          </div>
        </div>
      </section>

      {/* Main Split: User Management Table + Master API & Credit Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_0.95fr] gap-5 items-start">
        {/* User Management Table */}
        <section className="bg-[#0b1128] border border-indigo-500/25 rounded-xl p-5 space-y-4 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-white">
                User Management ({filteredUsers.length})
              </h3>
              <p className="text-xs text-slate-400">
                Switch any user between Free and Pro tiers, or block/unblock builder access.
              </p>
            </div>

            <div className="flex items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-lg self-start sm:self-auto">
              {(['all', 'free', 'pro', 'blocked'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setUserFilter(tab)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md capitalize transition-colors cursor-pointer ${
                    userFilter === tab
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by email, name, or Firebase UID..."
              aria-label="Search registered users"
              className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-9 pr-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500"
            />
          </div>

          {filteredUsers.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-indigo-500/20 rounded-lg">
              {users.length === 0
                ? 'No users synced to Firestore yet. Users appear automatically after signing in with Firebase Auth.'
                : 'No users match your current search or filter.'}
            </div>
          ) : (
            <div className="overflow-x-auto border border-indigo-500/20 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#060918] border-b border-indigo-500/20 text-[11px] text-slate-400">
                    <th className="py-2.5 px-3 font-medium">User</th>
                    <th className="py-2.5 px-3 font-medium whitespace-nowrap">Today Quota</th>
                    <th className="py-2.5 px-3 font-medium">Plan</th>
                    <th className="py-2.5 px-3 font-medium text-right">Access</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-500/15">
                  {filteredUsers.map((u) => {
                    const isSelf = u.uid === currentUser.uid;
                    const limit =
                      u.plan === 'pro'
                        ? masterConfig.dailyProQuota
                        : masterConfig.dailyFreeQuota;
                    const isRowBusy = busyUid === u.uid;

                    return (
                      <tr
                        key={u.uid}
                        className={`${u.blocked ? 'bg-rose-950/15' : 'hover:bg-[#0e1633]'} transition-colors`}
                      >
                        <td className="py-2.5 px-3 min-w-[180px]">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-100 truncate max-w-[190px]">
                              {u.email || u.displayName || 'Firebase User'}
                            </span>
                            {u.role === 'admin' && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-[10px] font-mono text-amber-300 shrink-0">
                                Admin
                              </span>
                            )}
                            {isSelf && (
                              <span className="text-[10px] font-mono text-blue-300 shrink-0">
                                (You)
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] font-mono text-slate-500 truncate max-w-[220px]">
                            {u.displayName ? `${u.displayName} · ` : ''}
                            {u.uid.slice(0, 14)}...
                          </div>
                        </td>

                        <td className="py-2.5 px-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          {u.dailyGenerationsUsed} / {u.role === 'admin' ? '∞' : limit}
                        </td>

                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="inline-flex items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-md">
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => onSwitchUserPlan(u.uid, 'free')}
                              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer disabled:opacity-50 ${
                                u.plan === 'free'
                                  ? 'bg-slate-700 text-white'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              Free
                            </button>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => onSwitchUserPlan(u.uid, 'pro')}
                              className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer disabled:opacity-50 ${
                                u.plan === 'pro'
                                  ? 'bg-indigo-600 text-white'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              Pro
                            </button>
                          </div>
                        </td>

                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {isSelf ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-300">
                              <ShieldCheck className="w-3 h-3" />
                              <span>Active</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => onToggleUserBlock(u.uid, !u.blocked)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer disabled:opacity-50 ${
                                u.blocked
                                  ? 'bg-emerald-600/20 hover:bg-emerald-600/35 border-emerald-400/35 text-emerald-200'
                                  : 'bg-rose-950/40 hover:bg-rose-900/50 border-rose-500/35 text-rose-200'
                              }`}
                            >
                              {u.blocked ? (
                                <>
                                  <Unlock className="w-3 h-3" />
                                  <span>Unblock</span>
                                </>
                              ) : (
                                <>
                                  <Ban className="w-3 h-3" />
                                  <span>Block</span>
                                </>
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Master API & Credit Controls */}
        <section className="bg-[#0b1128] border border-indigo-500/25 rounded-xl p-5 space-y-4">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-blue-400" />
              <span>Master API &amp; Credit Controls</span>
            </h3>
            <p className="text-xs text-slate-400">
              Set daily generation limits per plan and configure a server-held shared fallback key (never exposed to client browsers).
            </p>
          </div>

          <form onSubmit={handleSubmitMaster} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label htmlFor="admin-free-quota" className="text-xs text-slate-300 block">
                  Daily Free Quota
                </label>
                <input
                  id="admin-free-quota"
                  type="number"
                  min={1}
                  max={10000}
                  value={draftConfig.dailyFreeQuota}
                  onChange={(e) =>
                    setDraftConfig((c) => ({
                      ...c,
                      dailyFreeQuota: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="admin-pro-quota" className="text-xs text-slate-300 block">
                  Daily Pro Quota
                </label>
                <input
                  id="admin-pro-quota"
                  type="number"
                  min={1}
                  max={100000}
                  value={draftConfig.dailyProQuota}
                  onChange={(e) =>
                    setDraftConfig((c) => ({
                      ...c,
                      dailyProQuota: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                  className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-white"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-[#060918] border border-indigo-500/20 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200">
                  Shared Fallback API Key
                </span>
                <span
                  className={`text-[11px] font-mono ${
                    serverFallbackStatus.hasSharedFallbackKey
                      ? 'text-emerald-400'
                      : 'text-slate-500'
                  }`}
                >
                  {serverFallbackStatus.hasSharedFallbackKey
                    ? `Server Key Active (${serverFallbackStatus.keyHint || serverFallbackStatus.provider})`
                    : 'Not Set on Server'}
                </span>
              </div>

              <label className="flex items-center justify-between gap-2 text-xs text-slate-300 cursor-pointer">
                <span>Enable Admin Shared Fallback Routing</span>
                <input
                  type="checkbox"
                  checked={draftConfig.sharedFallbackEnabled}
                  onChange={(e) =>
                    setDraftConfig((c) => ({ ...c, sharedFallbackEnabled: e.target.checked }))
                  }
                  className="rounded border-indigo-500/40"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                <label className="flex items-center gap-2 p-2 rounded bg-[#0b1128] border border-indigo-500/15 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.allowSharedFallbackForFree}
                    onChange={(e) =>
                      setDraftConfig((c) => ({
                        ...c,
                        allowSharedFallbackForFree: e.target.checked,
                      }))
                    }
                    className="rounded border-indigo-500/40"
                  />
                  <span>Allow Free Users</span>
                </label>
                <label className="flex items-center gap-2 p-2 rounded bg-[#0b1128] border border-indigo-500/15 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.allowSharedFallbackForPro}
                    onChange={(e) =>
                      setDraftConfig((c) => ({
                        ...c,
                        allowSharedFallbackForPro: e.target.checked,
                      }))
                    }
                    className="rounded border-indigo-500/40"
                  />
                  <span>Allow Pro Users</span>
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-slate-300 block">Shared Fallback Provider</span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {(['gemini', 'groq', 'cerebras', 'deepseek', 'openrouter'] as SharedFallbackProvider[]).map((prov) => (
                    <button
                      key={prov}
                      type="button"
                      onClick={() =>
                        setDraftConfig((c) => ({ ...c, sharedFallbackProvider: prov }))
                      }
                      className={`py-1.5 text-xs font-medium rounded-md border capitalize cursor-pointer ${
                        draftConfig.sharedFallbackProvider === prov
                          ? 'bg-indigo-600 border-indigo-400 text-white'
                          : 'bg-[#0b1128] border-indigo-500/20 text-slate-300 hover:text-white'
                      }`}
                    >
                      {prov === 'groq'
                        ? 'Groq'
                        : prov === 'cerebras'
                          ? 'Cerebras'
                          : prov === 'deepseek'
                            ? 'DeepSeek'
                            : prov === 'openrouter'
                              ? 'OpenRouter'
                              : 'Gemini'}
                    </button>
                  ))}
                </div>
              </div>

              {draftConfig.sharedFallbackProvider === 'openrouter' && (
                <div className="space-y-1">
                  <label htmlFor="admin-or-model" className="text-xs text-slate-300 block">
                    Shared OpenRouter Model
                  </label>
                  <input
                    id="admin-or-model"
                    type="text"
                    value={draftConfig.sharedOpenrouterModel}
                    onChange={(e) =>
                      setDraftConfig((c) => ({ ...c, sharedOpenrouterModel: e.target.value }))
                    }
                    className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-1.5 text-xs font-mono text-white"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="admin-shared-key-input" className="text-xs text-slate-300">
                    Update Server Shared API Key
                  </label>
                  {serverFallbackStatus.hasSharedFallbackKey && (
                    <label className="flex items-center gap-1.5 text-[11px] text-rose-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clearSharedKeyFlag}
                        onChange={(e) => setClearSharedKeyFlag(e.target.checked)}
                        className="rounded border-rose-500/40"
                      />
                      <span>Clear Key</span>
                    </label>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="admin-shared-key-input"
                    type={showSharedKey ? 'text' : 'password'}
                    value={draftSharedKey}
                    disabled={clearSharedKeyFlag}
                    onChange={(e) => setDraftSharedKey(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={
                      serverFallbackStatus.hasSharedFallbackKey
                        ? 'Leave blank to keep existing server key'
                        : 'Paste Gemini / Groq / Cerebras / OpenRouter key'
                    }
                    className="w-full bg-[#0b1128] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg pl-3 pr-9 py-2 text-xs font-mono text-white placeholder:text-slate-600 disabled:opacity-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSharedKey((v) => !v)}
                    aria-label="Toggle shared key visibility"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  >
                    {showSharedKey ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="admin-emails-list" className="text-xs text-slate-300 block">
                Authorized Admin Emails (comma-separated)
              </label>
              <input
                id="admin-emails-list"
                type="text"
                value={draftAdminEmails}
                onChange={(e) => setDraftAdminEmails(e.target.value)}
                placeholder="admin@yourdomain.com"
                className="w-full bg-[#060918] border border-indigo-500/25 focus:border-blue-500 focus:outline-none rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
              />
            </div>

            <button
              type="submit"
              disabled={savingMaster}
              className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingMaster ? 'Saving Controls...' : 'Save Master Controls'}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Recent Platform Errors */}
      <section className="bg-[#0b1128] border border-indigo-500/25 rounded-xl p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Recent Platform Errors ({filteredErrors.length})</span>
            </h3>
            <p className="text-xs text-slate-400">
              Latest AI generation, GitHub Actions CI/CD, Netlify/Vercel deploy, and auth errors captured across the platform.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center p-0.5 bg-[#060918] border border-indigo-500/20 rounded-lg">
              {(['all', 'ai', 'build', 'deploy', 'auth', 'firestore', 'preview'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setErrorSourceFilter(src)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md uppercase transition-colors cursor-pointer ${
                    errorSourceFilter === src
                      ? 'bg-rose-600/80 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>

            {recentErrors.length > 0 && (
              <button
                type="button"
                onClick={onClearErrorLogs}
                className="px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:text-rose-300 bg-[#060918] border border-indigo-500/20 rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear Logs</span>
              </button>
            )}
          </div>
        </div>

        {filteredErrors.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2 border border-dashed border-indigo-500/20 rounded-lg">
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            <span>No recent errors recorded for this filter.</span>
          </div>
        ) : (
          <div className="divide-y divide-indigo-500/15 border border-indigo-500/20 rounded-lg overflow-hidden">
            {filteredErrors.map((item) => (
              <div
                key={item.id}
                className="p-3 bg-[#060918]/75 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-[10px] font-mono uppercase text-rose-300">
                      {item.source}
                    </span>
                    <span className="font-semibold text-slate-100">{item.title}</span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {item.userEmail || 'anonymous'} · {item.platform}
                    </span>
                  </div>
                  <p className="text-[11.5px] font-mono text-rose-200/90 break-words">
                    {item.message}
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                  {new Date(item.createdAtMs).toLocaleString([], {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
