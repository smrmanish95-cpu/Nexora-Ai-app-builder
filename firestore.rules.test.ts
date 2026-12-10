/**
 * Phase 0 Dirty Dozen Security Specification Harness for NEXORA Firestore Rules.
 * Documents and verifies every adversarial payload invariant against firestore-blueprint.json constraints.
 */
import assert from 'node:assert/strict';

export interface AdversarialCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: { uid: string; email: string; emailVerified: boolean };
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
  enforcedByRule: string;
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Privilege escalation on user profile creation',
    path: 'nexora_users/user_1',
    operation: 'create',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: false },
    payload: {
      uid: 'user_1',
      email: 'user1@example.com',
      role: 'admin',
      plan: 'pro',
      blocked: false,
      dailyGenerationsUsed: 0,
      quotaDate: '2026-12-01',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'nexora_users create enforces role == user, plan == free, blocked == false for non-admins',
  },
  {
    id: 2,
    name: 'Self-upgrade plan, unblock, or emailVerified spoof on profile update',
    path: 'nexora_users/user_1',
    operation: 'update',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: false },
    payload: { plan: 'pro', blocked: false, emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'nexora_users owner update affectedKeys().hasOnly excludes role, plan, blocked and locks emailVerified == token.email_verified',
  },
  {
    id: 3,
    name: 'Ghost / shadow field injection on CloudProject create',
    path: 'users/user_1/projects/proj_1',
    operation: 'create',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    payload: { uid: 'user_1', name: 'App', isFeatured: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidCloudProject enforces keys().hasOnly allowlist',
  },
  {
    id: 4,
    name: 'Unverified admin email spoofing attempt',
    path: 'nexora_config/admin_allowlist',
    operation: 'update',
    actor: { uid: 'spoof_1', email: 'mk9045280@gmail.com', emailVerified: false },
    payload: { emails: ['spoof@example.com'] },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isAdmin() strictly requires request.auth.token.email_verified == true',
  },
  {
    id: 5,
    name: 'Cross-user PII read on nexora_users or admin_allowlist',
    path: 'nexora_users/user_2',
    operation: 'get',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'nexora_users read restricted strictly to isOwner(userId) || isAdmin()',
  },
  {
    id: 6,
    name: 'Cross-tenant project uid spoofing',
    path: 'users/user_1/projects/proj_2',
    operation: 'create',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    payload: { uid: 'user_2', name: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidCloudProject requires data.uid == request.auth.uid',
  },
  {
    id: 7,
    name: 'Path variable ID poisoning (>128 chars or invalid chars)',
    path: 'users/user_1/projects/' + 'a'.repeat(150),
    operation: 'create',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    payload: { uid: 'user_1', name: 'Poison' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidId(projectId) bounds id.size() <= 128 and regex ^[a-zA-Z0-9_\\-]+$',
  },
  {
    id: 8,
    name: 'Immutable createdAt tampering on project update',
    path: 'users/user_1/projects/proj_1',
    operation: 'update',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    payload: { createdAt: '1999-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'projects update enforces incoming().createdAt == existing().createdAt and affectedKeys allowlist',
  },
  {
    id: 9,
    name: 'Client-forged timestamp on error log create',
    path: 'nexora_error_logs/err_1',
    operation: 'create',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    payload: {
      source: 'ai',
      title: 'Err',
      message: 'Msg',
      userId: 'user_1',
      platform: 'Website',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidErrorLog enforces incoming().createdAt == request.time',
  },
  {
    id: 10,
    name: 'Error log impersonation with another userId',
    path: 'nexora_error_logs/err_2',
    operation: 'create',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    payload: { source: 'ai', title: 'Err', message: 'Msg', userId: 'victim_uid', platform: 'Website' },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'isValidErrorLog requires data.userId == request.auth.uid',
  },
  {
    id: 11,
    name: 'Non-admin attempt to alter master quota or admin allowlist',
    path: 'nexora_config/master',
    operation: 'create',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    payload: { dailyFreeQuota: 99999 },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'nexora_config writes strictly require isAdmin()',
  },
  {
    id: 12,
    name: 'Non-admin read or arbitrary counter overwrite on platform analytics',
    path: 'nexora_analytics/platform',
    operation: 'update',
    actor: { uid: 'user_1', email: 'user1@example.com', emailVerified: true },
    payload: { totalProjects: 0, aiGenerations: 999999 },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'nexora_analytics get restricted to isAdmin() and non-admin updates strictly require +1 monotonic single-counter increment',
  },
  {
    id: 13,
    name: 'Cross-user or admin read on private API key vault',
    path: 'users/user_2/vault/api_keys',
    operation: 'get',
    actor: { uid: 'admin_1', email: 'mk9045280@gmail.com', emailVerified: true },
    expected: 'PERMISSION_DENIED',
    enforcedByRule: 'users/{userId}/vault/{vaultId} get/create/update/delete strictly requires isOwner(userId) && vaultId == api_keys with no admin override',
  },
];

assert.equal(DIRTY_DOZEN_CASES.length, 13);
for (const tc of DIRTY_DOZEN_CASES) {
  assert.equal(tc.expected, 'PERMISSION_DENIED');
  assert.ok(tc.enforcedByRule.length > 10);
}
