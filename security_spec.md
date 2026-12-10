# NEXORA Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Zero-Trust Catch-All**: Every path not explicitly matched under `/databases/{database}/documents` defaults to `allow read, write: if false;`.
2. **Dynamic Admin Identity**: Admin privileges require `request.auth != null && request.auth.token.email_verified == true` AND match either the bootstrapped root email (`mk9045280@gmail.com`), a Firebase custom claim (`admin == true`), `/nexora_admins/{uid}`, or `/nexora_config/admin_allowlist` (`emails` list). Unverified tokens can never claim admin access.
3. **Safe Onboarding for Unverified Email Signups**: Newly registered users (`email_verified == false`) can create/update their own basic `/nexora_users/{uid}` profile (`role == 'user'`, `plan == 'free'`, `blocked == false`, `dailyGenerationsUsed == 0`) and their own `/users/{uid}/projects/{projectId}` unless blocked, without bypassing role/plan/admin locks.
4. **Cloud Project Ownership & Immutability (`/users/{userId}/projects/{projectId}`)**:
   - A project cannot exist without matching `uid == userId`, non-blocked owner, and valid path IDs (`isValidId(userId)`, `isValidId(projectId)`).
   - `uid` and `createdAt` are immutable after creation; `updatedAt` must equal `request.time`.
   - `collectionGroup` reads on `projects` are restricted exclusively to verified admins.
5. **RBAC User Profiles & PII Isolation (`/nexora_users/{userId}`)**:
   - Contains user email PII, so `get` is restricted strictly to `isOwner(userId) || isAdmin()`, and `list` is restricted to `isAdmin()` or rows where `resource.data.uid == request.auth.uid`.
   - Owner cannot modify `role`, `plan`, `blocked`, `uid`, `createdAt`, or `createdAtMs`, nor spoof `emailVerified == true`.
6. **Master Config & Dynamic Admin Allowlist (`/nexora_config/*`, `/nexora_admins/*`)**:
   - `/nexora_config/master` read allowed to signed-in users (no personal PII); writes restricted strictly to `isAdmin()`.
   - `/nexora_config/admin_allowlist` and `/nexora_admins/{userId}` reads and writes restricted strictly to `isAdmin()`.
7. **Monotonic Platform Analytics (`/nexora_analytics/platform`)**:
   - Read restricted strictly to `isAdmin()`.
   - Non-admin signed-in, non-blocked users can only create initial counters (`<= 1`) or increment a single counter by `+1` (`existing[k] + 1`) — arbitrary overwrites/resets/inflations are denied.
8. **Error Logs (`/nexora_error_logs/{logId}`)**:
   - Read and delete restricted strictly to `isAdmin()`.
   - Signed-in non-blocked users can `create` bounded error logs (`userId == request.auth.uid`, `createdAt == request.time`) and cannot overwrite or delete existing logs.
9. **Private Encrypted User API Key Vault (`/users/{userId}/vault/{vaultId}`)**:
   - Strictly restricted to `vaultId == 'api_keys'` and `isOwner(userId)` (`allow list: if false;`, and NO admin override on another user's private vault).
   - Must store only the client-side encrypted AES-GCM envelope (`encrypted == true`, `version == 3`, `mode == 'firebase-uid-aes-gcm'`, `kdf == 'PBKDF2-SHA256'`, `uid == userId`, bounded lengths, `updatedAt == request.time`, immutable `uid` & `createdAt`).

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)

1. **Privilege Escalation on Profile Create (Even if Unverified)**: Regular user creates `/nexora_users/{uid}` with `{ role: "admin", plan: "pro", blocked: false }`.
2. **Self-Upgrade / Unblock / EmailVerified Spoof on Profile Update**: Regular user updates `/nexora_users/{uid}` with `{ plan: "pro", blocked: false, emailVerified: true }`.
3. **Ghost / Shadow Field Injection on CloudProject Create**: Authenticated user creates `/users/{uid}/projects/p1` with extra unexpected key `{ isFeatured: true }`.
4. **Email Spoofing Without Verification**: Unverified auth token (`email: "mk9045280@gmail.com", email_verified: false`) attempts admin read/write on `/nexora_config/master` or `/nexora_config/admin_allowlist`.
5. **PII Scraping (`get` / `list`)**: Authenticated user A calls `get` or `list` on `/nexora_users` or `/nexora_config/admin_allowlist` to scrape user emails.
6. **Cross-Tenant Project Spoofing**: User A tries to create `/users/{userB}/projects/p1` with `uid: userA` or `/users/{userA}/projects/p1` with `uid: userB`.
7. **ID Poisoning**: Attacker passes a 150-character or slash/dot-containing document ID on `/users/{uid}/projects/{badId}`.
8. **Immutable Field Tampering**: Owner updates `/users/{uid}/projects/p1` and attempts to rewrite `createdAt` or `uid`.
9. **Client Timestamp Forgery**: User submits a fabricated `updatedAt` or `createdAt` timestamp not equal to `request.time`.
10. **Error Log Impersonation / Tampering**: User A creates `/nexora_error_logs/log1` with `userId: userB`, or tries to `update`/`delete` an existing error log.
11. **Unauthorized Master Quota / Admin Allowlist Override**: Non-admin user attempts `setDoc` on `/nexora_config/master` or `/nexora_config/admin_allowlist`.
12. **Analytics Counter Tampering / Arbitrary Overwrite**: Non-admin user attempts to `get` `/nexora_analytics/platform` or overwrite `{ totalProjects: 0, aiGenerations: 999999 }`.
13. **Cross-User / Unencrypted Private Vault Access**: Another user or admin tries to `get`/`list` `/users/{userB}/vault/api_keys`, or owner tries to write raw plaintext API keys or invalid `vaultId` (`/users/{uid}/vault/plaintext`) bypassing `isValidUserApiKeyVault`.
