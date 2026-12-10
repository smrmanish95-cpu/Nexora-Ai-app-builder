import { Capacitor } from '@capacitor/core';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
import {
  deleteApp,
  type FirebaseApp,
  getApps,
  initializeApp,
} from 'firebase/app';
import {
  type Auth,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  type Firestore,
  getCountFromServer,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import firebaseAppletConfig from '../firebase-applet-config.json';
import { type CloudUserKeyVaultEnvelope } from './keyCrypto';
import { PlatformTarget, ProjectFiles } from './templates';

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export interface FirebaseAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

export interface CloudProjectMetadata {
  platform: PlatformTarget;
  fileCount: number;
  bundleBytes: number;
  aiProvider: string;
  authorEmail: string;
}

export interface CloudProject {
  id: string;
  uid: string;
  name: string;
  platform: PlatformTarget;
  prompt: string;
  activeFile: string;
  files: ProjectFiles;
  metadata: CloudProjectMetadata;
  createdAtMs: number;
  updatedAtMs: number;
}

export const PROVISIONED_FIREBASE_CONFIG: FirebaseWebConfig = {
  apiKey: String(firebaseAppletConfig.apiKey || ''),
  authDomain: String(firebaseAppletConfig.authDomain || ''),
  projectId: String(firebaseAppletConfig.projectId || ''),
  storageBucket: String(firebaseAppletConfig.storageBucket || ''),
  messagingSenderId: String(firebaseAppletConfig.messagingSenderId || ''),
  appId: String(firebaseAppletConfig.appId || ''),
  firestoreDatabaseId: String(firebaseAppletConfig.firestoreDatabaseId || ''),
};

const APP_NAME = 'nexora-user-cloud';

export interface FirebaseSdkBundle {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  databaseId: string;
}

// Initialize default provisioned Firebase app, Firestore (with firestoreDatabaseId), and Auth on startup
const provisionedConfigReady = Boolean(
  PROVISIONED_FIREBASE_CONFIG.apiKey &&
    PROVISIONED_FIREBASE_CONFIG.projectId &&
    (PROVISIONED_FIREBASE_CONFIG.appId || PROVISIONED_FIREBASE_CONFIG.authDomain)
);

let initializedNativeGoogleClientId = '';

export function isCapacitorNativeApp(): boolean {
  try {
    return typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function resolveGoogleWebClientId(): string {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_WEB_CLIENT_ID) {
      const envClientId = String(import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID).trim();
      if (envClientId) return envClientId;
    }
  } catch {
    // ignore missing env in non-Vite contexts
  }
  const bundledClientId = String(
    (firebaseAppletConfig as { oAuthClientId?: unknown }).oAuthClientId || ''
  ).trim();
  return bundledClientId;
}

function getOrInitializeFirebaseAuth(firebaseApp: FirebaseApp): Auth {
  try {
    return initializeAuth(firebaseApp, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    });
  } catch {
    const existingAuth = getAuth(firebaseApp);
    void setPersistence(existingAuth, browserLocalPersistence).catch(() =>
      setPersistence(existingAuth, indexedDBLocalPersistence).catch(() => undefined)
    );
    return existingAuth;
  }
}

export const app: FirebaseApp | null = provisionedConfigReady
  ? getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(PROVISIONED_FIREBASE_CONFIG)
  : null;

export const db: Firestore | null = app
  ? PROVISIONED_FIREBASE_CONFIG.firestoreDatabaseId
    ? getFirestore(app, PROVISIONED_FIREBASE_CONFIG.firestoreDatabaseId)
    : getFirestore(app)
  : null;

export const auth: Auth | null = app ? getOrInitializeFirebaseAuth(app) : null;

async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

let activeBundle: FirebaseSdkBundle | null = null;
let activeConfigSignature = '';
let connectionQueue: Promise<unknown> = Promise.resolve();

function serializeFirebaseLifecycle<T>(task: () => Promise<T>): Promise<T> {
  const next = connectionQueue.then(task, task);
  connectionQueue = next.catch(() => {});
  return next;
}

export function isFirebaseConfigReady(config: Partial<FirebaseWebConfig>): boolean {
  return Boolean(
    config.apiKey?.trim() &&
      config.projectId?.trim() &&
      (config.appId?.trim() || config.authDomain?.trim())
  );
}

export function parseFirebaseConfigSnippet(raw: string): Partial<FirebaseWebConfig> | null {
  const text = raw.trim();
  if (!text) return null;

  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === 'object') {
      return {
        apiKey: String(parsed.apiKey ?? ''),
        authDomain: String(parsed.authDomain ?? ''),
        projectId: String(parsed.projectId ?? ''),
        storageBucket: String(parsed.storageBucket ?? ''),
        messagingSenderId: String(parsed.messagingSenderId ?? ''),
        appId: String(parsed.appId ?? ''),
        firestoreDatabaseId: String(parsed.firestoreDatabaseId ?? ''),
      };
    }
  } catch {
    // Fall back to JS object literal extraction from Firebase Console snippet
  }

  const extractField = (key: string) => {
    const match = text.match(new RegExp(`${key}\\s*:\\s*["'\`]([^"'\`]+)["'\`]`, 'i'));
    return match ? match[1].trim() : '';
  };

  const apiKey = extractField('apiKey');
  const projectId = extractField('projectId');
  if (!apiKey && !projectId) return null;

  return {
    apiKey,
    authDomain: extractField('authDomain'),
    projectId,
    storageBucket: extractField('storageBucket'),
    messagingSenderId: extractField('messagingSenderId'),
    appId: extractField('appId'),
    firestoreDatabaseId: extractField('firestoreDatabaseId'),
  };
}

export function connectFirebaseProject(
  config: FirebaseWebConfig
): Promise<FirebaseSdkBundle> {
  return serializeFirebaseLifecycle(async () => {
    const trimmedProjectId = config.projectId.trim();
    const resolvedDatabaseId =
      config.firestoreDatabaseId?.trim() ||
      (trimmedProjectId === PROVISIONED_FIREBASE_CONFIG.projectId
        ? PROVISIONED_FIREBASE_CONFIG.firestoreDatabaseId || ''
        : '');

    const cleanConfig: FirebaseWebConfig = {
      apiKey: config.apiKey.trim(),
      authDomain: config.authDomain.trim() || `${trimmedProjectId}.firebaseapp.com`,
      projectId: trimmedProjectId,
      storageBucket: config.storageBucket.trim() || `${trimmedProjectId}.firebasestorage.app`,
      messagingSenderId: config.messagingSenderId.trim(),
      appId: config.appId.trim(),
      firestoreDatabaseId: resolvedDatabaseId,
    };

    if (!cleanConfig.apiKey || !cleanConfig.projectId) {
      throw new Error('Firebase API Key and Project ID are required.');
    }

    const signature = JSON.stringify(cleanConfig);
    if (activeBundle && activeConfigSignature === signature) {
      return activeBundle;
    }

    // Reuse default provisioned SDK instances when pointing at the provisioned project & DB
    if (
      app &&
      auth &&
      db &&
      cleanConfig.projectId === PROVISIONED_FIREBASE_CONFIG.projectId &&
      cleanConfig.apiKey === PROVISIONED_FIREBASE_CONFIG.apiKey &&
      resolvedDatabaseId === (PROVISIONED_FIREBASE_CONFIG.firestoreDatabaseId || '')
    ) {
      activeBundle = { app, auth, db, databaseId: resolvedDatabaseId };
      activeConfigSignature = signature;
      return activeBundle;
    }

    const existing = getApps().find((a) => a.name === APP_NAME);
    if (existing) {
      await deleteApp(existing);
    }

    const customApp = initializeApp(cleanConfig, APP_NAME);
    const customAuth = getOrInitializeFirebaseAuth(customApp);
    const customDb = resolvedDatabaseId
      ? getFirestore(customApp, resolvedDatabaseId)
      : getFirestore(customApp);

    activeBundle = {
      app: customApp,
      auth: customAuth,
      db: customDb,
      databaseId: resolvedDatabaseId,
    };
    activeConfigSignature = signature;
    return activeBundle;
  });
}

export function disconnectFirebaseProject(): Promise<void> {
  return serializeFirebaseLifecycle(async () => {
    if (!activeBundle) return;
    if (activeBundle.app !== app) {
      try {
        await deleteApp(activeBundle.app);
      } catch {
        // ignore cleanup errors
      }
    }
    activeBundle = null;
    activeConfigSignature = '';
  });
}

function mapFirebaseAuthUser(u: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}): FirebaseAuthUser {
  return {
    uid: String(u.uid),
    email: u.email ?? null,
    displayName: u.displayName ?? null,
    photoURL: u.photoURL ?? null,
    emailVerified: Boolean(u.emailVerified),
  };
}

export function subscribeToAuthChanges(
  bundle: FirebaseSdkBundle,
  onUser: (user: FirebaseAuthUser | null) => void
): () => void {
  return onAuthStateChanged(bundle.auth, (u) => {
    if (!u) {
      onUser(null);
      return;
    }
    onUser(mapFirebaseAuthUser(u));
  });
}

export async function signInEmailPassword(
  bundle: FirebaseSdkBundle,
  email: string,
  password: string
): Promise<FirebaseAuthUser> {
  const cred = await signInWithEmailAndPassword(bundle.auth, email.trim(), password);
  return mapFirebaseAuthUser(cred.user);
}

export async function registerEmailPassword(
  bundle: FirebaseSdkBundle,
  email: string,
  password: string,
  displayName?: string
): Promise<FirebaseAuthUser> {
  const cred = await createUserWithEmailAndPassword(bundle.auth, email.trim(), password);
  const u = cred.user;
  const trimmedName = displayName?.trim().slice(0, 120);
  if (trimmedName) {
    try {
      await updateProfile(u, { displayName: trimmedName });
    } catch {
      // Non-blocking profile name update
    }
  }
  try {
    await sendEmailVerification(u);
  } catch {
    // Non-blocking verification email trigger
  }
  return {
    ...mapFirebaseAuthUser(u),
    displayName: trimmedName || u.displayName || null,
  };
}

export async function sendUserEmailVerification(bundle: FirebaseSdkBundle): Promise<void> {
  const current = bundle.auth.currentUser;
  if (!current) {
    throw new Error('Sign in first to send a verification email.');
  }
  await sendEmailVerification(current);
}

export async function reloadFirebaseAuthUser(
  bundle: FirebaseSdkBundle
): Promise<FirebaseAuthUser | null> {
  const current = bundle.auth.currentUser;
  if (!current) return null;
  await current.reload();
  await current.getIdToken(true);
  return mapFirebaseAuthUser(current);
}

export async function sendPasswordReset(
  bundle: FirebaseSdkBundle,
  email: string
): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('Enter your email address first to receive a password reset link.');
  }
  await sendPasswordResetEmail(bundle.auth, cleanEmail);
}

export function formatFirebaseAuthError(err: unknown): string {
  const rawCode =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const rawMessage =
    err instanceof Error
      ? err.message
      : typeof err === 'object' && err !== null && 'message' in err
        ? String((err as { message?: unknown }).message || '')
        : typeof err === 'string'
          ? err
          : '';
  const lower = `${rawCode} ${rawMessage}`.toLowerCase();

  if (lower.includes('auth/invalid-credential') || lower.includes('auth/wrong-password')) {
    return 'Incorrect email or password. कृपया सही ईमेल और पासवर्ड डालें।';
  }
  if (lower.includes('auth/user-not-found')) {
    return 'No account found with this email. कृपया पहले Create Account करें या सही ईमेल डालें।';
  }
  if (lower.includes('auth/email-already-in-use')) {
    return 'This email is already registered. कृपया Login टैब से साइन इन करें।';
  }
  if (lower.includes('auth/weak-password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (lower.includes('auth/invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (lower.includes('auth/too-many-requests')) {
    return 'Too many failed attempts. Please wait a minute or reset your password.';
  }
  if (lower.includes('auth/network-request-failed') || lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network error: Unable to reach authentication servers. Check your internet connection and try again.';
  }
  if (lower.includes('auth/popup-blocked')) {
    return 'Google Sign-In popup was blocked by your browser. Allow popups for this site or use Email/Password or Guest login.';
  }
  if (
    lower.includes('auth/popup-closed-by-user') ||
    lower.includes('auth/cancelled-popup-request') ||
    lower.includes('12501') ||
    lower.includes('canceled') ||
    lower.includes('cancelled')
  ) {
    return 'Google Sign-In was cancelled before completion. Please try again.';
  }
  if (lower.includes('auth/unauthorized-domain')) {
    return 'This domain is not authorized in Firebase Console -> Authentication -> Settings -> Authorized domains.';
  }
  if (lower.includes('missing initial state') || lower.includes('missing-initial-state')) {
    return 'Browser sessionStorage state was cleared during OAuth redirect. Use popup login or native Android Google Sign-In.';
  }
  if (lower.includes('developer_error') || /\bcode[: ]*10\b/.test(lower)) {
    return 'Android Google Sign-In configuration mismatch (error 10). Add your APK SHA-1 fingerprint in Firebase Console and set VITE_GOOGLE_WEB_CLIENT_ID.';
  }

  return rawMessage || 'Authentication failed. Please try again.';
}

export async function signInWithGoogleNativeOrWeb(
  bundle: FirebaseSdkBundle,
  options?: { webClientId?: string }
): Promise<FirebaseAuthUser> {
  if (isCapacitorNativeApp()) {
    const webClientId = options?.webClientId?.trim() || resolveGoogleWebClientId();
    if (!webClientId) {
      throw new Error(
        'Native Android Google Sign-In requires VITE_GOOGLE_WEB_CLIENT_ID (your Firebase OAuth 2.0 Web Client ID) in .env and capacitor.config.json.'
      );
    }

    if (initializedNativeGoogleClientId !== webClientId) {
      await GoogleAuth.initialize({
        clientId: webClientId,
        scopes: ['profile', 'email'],
        grantOfflineAccess: true,
      });
      initializedNativeGoogleClientId = webClientId;
    }

    const googleUser = await GoogleAuth.signIn();
    const idToken = googleUser?.authentication?.idToken?.trim();
    if (!idToken) {
      throw new Error(
        'Native Google Sign-In did not return an ID token. Verify serverClientId (Web Client ID) and your Android SHA-1 fingerprint in Firebase.'
      );
    }

    const credential = GoogleAuthProvider.credential(idToken);
    const firebaseCred = await signInWithCredential(bundle.auth, credential);
    return mapFirebaseAuthUser(firebaseCred.user);
  }

  // Web environment: use persistent local storage + popup flow (avoids broken sessionStorage redirect state)
  await setPersistence(bundle.auth, browserLocalPersistence).catch(() =>
    setPersistence(bundle.auth, indexedDBLocalPersistence).catch(() => undefined)
  );
  const provider = new GoogleAuthProvider();
  provider.addScope('email');
  provider.addScope('profile');
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(bundle.auth, provider);
  return mapFirebaseAuthUser(cred.user);
}

export async function signInWithGooglePopup(
  bundle: FirebaseSdkBundle
): Promise<FirebaseAuthUser> {
  return signInWithGoogleNativeOrWeb(bundle);
}

export async function signOutFirebase(bundle: FirebaseSdkBundle): Promise<void> {
  if (isCapacitorNativeApp()) {
    await GoogleAuth.signOut().catch(() => undefined);
  }
  await signOut(bundle.auth);
}

function timestampToMs(val: any): number {
  if (!val) return Date.now();
  if (typeof val.toMillis === 'function') return val.toMillis();
  if (typeof val.seconds === 'number') return val.seconds * 1000;
  if (typeof val === 'number') return val;
  return Date.now();
}

function sanitizeProjectFilesForFirestore(files: ProjectFiles): ProjectFiles {
  const entries = Object.entries(files || {}).slice(0, 60);
  const normalized: ProjectFiles = {
    'index.html': String(files['index.html'] ?? ''),
    'style.css': String(files['style.css'] ?? ''),
    'script.js': String(files['script.js'] ?? ''),
  };
  for (const [k, v] of entries) {
    if (Object.keys(normalized).length >= 60 && !(k in normalized)) break;
    normalized[k.slice(0, 200)] = String(v ?? '');
  }
  return normalized;
}

export async function fetchUserCloudProjects(
  bundle: FirebaseSdkBundle,
  uid: string
): Promise<CloudProject[]> {
  const path = `users/${uid}/projects`;
  try {
    const projectsRef = collection(bundle.db, 'users', uid, 'projects');
    const q = query(projectsRef, orderBy('updatedAt', 'desc'));
    const snap = await getDocs(q);

    const items: CloudProject[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() ?? {};
      items.push({
        id: String(docSnap.id),
        uid: String(data.uid ?? uid),
        name: String(data.name ?? 'Untitled Project'),
        platform:
          data.platform === 'Android APK' || data.platform === 'Windows EXE'
            ? data.platform
            : 'Website',
        prompt: String(data.prompt ?? ''),
        activeFile: String(data.activeFile ?? 'index.html'),
        files: (data.files && typeof data.files === 'object' ? data.files : {}) as ProjectFiles,
        metadata: {
          platform:
            data.metadata?.platform === 'Android APK' || data.metadata?.platform === 'Windows EXE'
              ? data.metadata.platform
              : 'Website',
          fileCount: Number(data.metadata?.fileCount ?? Object.keys(data.files ?? {}).length),
          bundleBytes: Number(data.metadata?.bundleBytes ?? 0),
          aiProvider: String(data.metadata?.aiProvider ?? 'gemini'),
          authorEmail: String(data.metadata?.authorEmail ?? ''),
        },
        createdAtMs: timestampToMs(data.createdAt),
        updatedAtMs: timestampToMs(data.updatedAt),
      });
    });

    return items;
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.LIST, path);
  }
}

export async function saveProjectToFirestore(
  bundle: FirebaseSdkBundle,
  params: {
    uid: string;
    authorEmail: string;
    projectId?: string | null;
    name: string;
    platform: PlatformTarget;
    prompt: string;
    activeFile: string;
    files: ProjectFiles;
    bundleBytes: number;
    aiProvider: string;
  }
): Promise<string> {
  const sanitizedFiles = sanitizeProjectFilesForFirestore(params.files);
  const estimatedBytes = new Blob([JSON.stringify(sanitizedFiles)]).size;
  if (estimatedBytes > 920 * 1024) {
    throw new Error(
      `Project size (${(estimatedBytes / 1024).toFixed(0)} KB) exceeds Cloud Firestore's 1 MB document limit. Remove or compress large assets (like splash screens) before saving to Cloud.`
    );
  }
  const safeName = (params.name.trim() || 'Untitled Project').slice(0, 160);
  const safePrompt = (params.prompt || '').slice(0, 20000);
  const safeActiveFile = (params.activeFile.trim() || 'index.html').slice(0, 200);
  const safeFileCount = Math.min(60, Math.max(0, Math.round(Object.keys(sanitizedFiles).length)));
  const safeBundleBytes = Math.max(0, Math.round(Number(params.bundleBytes || 0)));

  const basePayload = {
    uid: params.uid,
    name: safeName,
    platform: params.platform,
    prompt: safePrompt,
    activeFile: safeActiveFile,
    files: sanitizedFiles,
    metadata: {
      platform: params.platform,
      fileCount: safeFileCount,
      bundleBytes: safeBundleBytes,
      aiProvider: String(params.aiProvider || 'gemini').slice(0, 40),
      authorEmail: String(params.authorEmail || '').slice(0, 254),
    },
    updatedAt: serverTimestamp(),
  };

  if (params.projectId) {
    const path = `users/${params.uid}/projects/${params.projectId}`;
    try {
      const docRef = doc(bundle.db, 'users', params.uid, 'projects', params.projectId);
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        await setDoc(docRef, basePayload, { merge: true });
      } else {
        await setDoc(docRef, {
          ...basePayload,
          createdAt: serverTimestamp(),
        });
      }
      return params.projectId;
    } catch (err) {
      return handleFirestoreError(bundle, err, OperationType.WRITE, path);
    }
  }

  const colPath = `users/${params.uid}/projects`;
  try {
    const projectsCol = collection(bundle.db, 'users', params.uid, 'projects');
    const createdRef = await addDoc(projectsCol, {
      ...basePayload,
      createdAt: serverTimestamp(),
    });
    return String(createdRef.id);
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.CREATE, colPath);
  }
}

export async function duplicateCloudProjectInFirestore(
  bundle: FirebaseSdkBundle,
  uid: string,
  project: CloudProject
): Promise<string> {
  const colPath = `users/${uid}/projects`;
  const sanitizedFiles = sanitizeProjectFilesForFirestore(project.files);
  const estimatedBytes = new Blob([JSON.stringify(sanitizedFiles)]).size;
  if (estimatedBytes > 920 * 1024) {
    throw new Error(
      `Project size (${(estimatedBytes / 1024).toFixed(0)} KB) exceeds Cloud Firestore's 1 MB document limit.`
    );
  }
  try {
    const projectsCol = collection(bundle.db, 'users', uid, 'projects');
    const createdRef = await addDoc(projectsCol, {
      uid,
      name: `${project.name} (Copy)`.slice(0, 160),
      platform: project.platform,
      prompt: String(project.prompt || '').slice(0, 20000),
      activeFile: String(project.activeFile || 'index.html').slice(0, 200),
      files: sanitizedFiles,
      metadata: {
        platform: project.metadata?.platform ?? project.platform,
        fileCount: Math.min(60, Math.max(0, Math.round(Object.keys(sanitizedFiles).length))),
        bundleBytes: Math.max(0, Math.round(Number(project.metadata?.bundleBytes ?? 0))),
        aiProvider: String(project.metadata?.aiProvider || 'gemini').slice(0, 40),
        authorEmail: String(project.metadata?.authorEmail || '').slice(0, 254),
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return String(createdRef.id);
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.CREATE, colPath);
  }
}

export async function deleteCloudProjectInFirestore(
  bundle: FirebaseSdkBundle,
  uid: string,
  projectId: string
): Promise<void> {
  const path = `users/${uid}/projects/${projectId}`;
  try {
    const docRef = doc(bundle.db, 'users', uid, 'projects', projectId);
    await deleteDoc(docRef);
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.DELETE, path);
  }
}

export interface FirestoreUserApiVaultRecord extends CloudUserKeyVaultEnvelope {
  uid: string;
}

export async function fetchUserApiVaultFromFirestore(
  bundle: FirebaseSdkBundle,
  uid: string
): Promise<CloudUserKeyVaultEnvelope | null> {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;
  const path = `users/${cleanUid}/vault/api_keys`;
  try {
    const ref = doc(bundle.db, 'users', cleanUid, 'vault', 'api_keys');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const d = snap.data() ?? {};
    if (
      d.encrypted !== true ||
      Number(d.version) !== 3 ||
      d.mode !== 'firebase-uid-aes-gcm' ||
      typeof d.saltB64 !== 'string' ||
      typeof d.ivB64 !== 'string' ||
      typeof d.ciphertextB64 !== 'string'
    ) {
      return null;
    }
    return {
      version: 3,
      encrypted: true,
      mode: 'firebase-uid-aes-gcm',
      kdf: 'PBKDF2-SHA256',
      iterations: Number(d.iterations) || 120000,
      saltB64: d.saltB64,
      ivB64: d.ivB64,
      ciphertextB64: d.ciphertextB64,
      keyCount: Math.max(0, Math.round(Number(d.keyCount ?? 0))),
      updatedAtMs: Number(d.updatedAtMs ?? timestampToMs(d.updatedAt)),
    };
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.GET, path);
  }
}

export async function saveUserApiVaultToFirestore(
  bundle: FirebaseSdkBundle,
  uid: string,
  envelope: CloudUserKeyVaultEnvelope
): Promise<void> {
  const cleanUid = uid.trim();
  if (!cleanUid) return;
  const path = `users/${cleanUid}/vault/api_keys`;
  try {
    const ref = doc(bundle.db, 'users', cleanUid, 'vault', 'api_keys');
    const existingSnap = await getDoc(ref);
    const basePayload = {
      uid: cleanUid,
      version: 3,
      encrypted: true,
      mode: 'firebase-uid-aes-gcm',
      kdf: 'PBKDF2-SHA256',
      iterations: Math.min(500000, Math.max(50000, Math.round(envelope.iterations))),
      saltB64: envelope.saltB64.slice(0, 128),
      ivB64: envelope.ivB64.slice(0, 64),
      ciphertextB64: envelope.ciphertextB64.slice(0, 120000),
      keyCount: Math.min(500, Math.max(0, Math.round(envelope.keyCount))),
      updatedAtMs: Number(envelope.updatedAtMs) || Date.now(),
      updatedAt: serverTimestamp(),
    };
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, basePayload, { merge: true });
    }
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.WRITE, path);
  }
}

export async function deleteUserApiVaultFromFirestore(
  bundle: FirebaseSdkBundle,
  uid: string
): Promise<void> {
  const cleanUid = uid.trim();
  if (!cleanUid) return;
  const path = `users/${cleanUid}/vault/api_keys`;
  try {
    const ref = doc(bundle.db, 'users', cleanUid, 'vault', 'api_keys');
    await deleteDoc(ref);
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.DELETE, path);
  }
}

// ============================================================================
// Role-Based Access Control (RBAC), User Management, Master Quotas & Analytics
// ============================================================================

export type UserPlan = 'free' | 'pro';
export type UserRole = 'user' | 'admin';
export type SharedFallbackProvider = 'gemini' | 'groq' | 'cerebras' | 'deepseek' | 'openrouter';

export interface NexoraUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  plan: UserPlan;
  blocked: boolean;
  dailyGenerationsUsed: number;
  quotaDate: string;
  createdAtMs: number;
  lastActiveMs: number;
}

export interface MasterAdminConfig {
  dailyFreeQuota: number;
  dailyProQuota: number;
  sharedFallbackEnabled: boolean;
  allowSharedFallbackForFree: boolean;
  allowSharedFallbackForPro: boolean;
  sharedFallbackProvider: SharedFallbackProvider;
  sharedOpenrouterModel: string;
  updatedAtMs: number;
  updatedByEmail: string;
}

export const DEFAULT_MASTER_CONFIG: MasterAdminConfig = {
  dailyFreeQuota: 15,
  dailyProQuota: 200,
  sharedFallbackEnabled: true,
  allowSharedFallbackForFree: true,
  allowSharedFallbackForPro: true,
  sharedFallbackProvider: 'gemini',
  sharedOpenrouterModel: 'deepseek/deepseek-chat-v3-0324:free',
  updatedAtMs: 0,
  updatedByEmail: '',
};

export type PlatformMetricKey =
  | 'totalProjects'
  | 'apkBuilds'
  | 'exeBuilds'
  | 'zipExports'
  | 'netlifyDeploys'
  | 'vercelDeploys'
  | 'aiGenerations'
  | 'errorCount';

export interface PlatformAnalyticsSummary {
  totalProjects: number;
  apkBuilds: number;
  exeBuilds: number;
  zipExports: number;
  netlifyDeploys: number;
  vercelDeploys: number;
  aiGenerations: number;
  errorCount: number;
  totalUsers: number;
  cloudProjectsDetected: number | null;
  updatedAtMs: number;
}

export const DEFAULT_PLATFORM_ANALYTICS: PlatformAnalyticsSummary = {
  totalProjects: 0,
  apkBuilds: 0,
  exeBuilds: 0,
  zipExports: 0,
  netlifyDeploys: 0,
  vercelDeploys: 0,
  aiGenerations: 0,
  errorCount: 0,
  totalUsers: 0,
  cloudProjectsDetected: null,
  updatedAtMs: 0,
};

export type PlatformErrorSource =
  | 'ai'
  | 'build'
  | 'deploy'
  | 'preview'
  | 'auth'
  | 'firestore';

export interface PlatformErrorLog {
  id: string;
  source: PlatformErrorSource;
  title: string;
  message: string;
  userEmail: string;
  userId: string;
  platform: string;
  createdAtMs: number;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string | null;
      email: string | null;
    }>;
  };
}

export function handleFirestoreError(
  bundle: FirebaseSdkBundle | null,
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = bundle?.auth.currentUser ?? auth?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function parseAdminEmailList(csv: string): string[] {
  return csv
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => Boolean(e) && e.includes('@'));
}

export function isEmailInAdminList(
  email: string | null | undefined,
  adminEmailsCsv: string
): boolean {
  const normalized = (email || '').trim().toLowerCase();
  if (!normalized) return false;
  return parseAdminEmailList(adminEmailsCsv).includes(normalized);
}

export function getTodayQuotaDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function getFirebaseIdToken(
  bundle: FirebaseSdkBundle | null
): Promise<string | null> {
  const currentUser = bundle?.auth.currentUser ?? auth?.currentUser;
  if (!currentUser || typeof currentUser.getIdToken !== 'function') {
    return null;
  }
  try {
    return await currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function testFirestoreConnection(
  bundle: FirebaseSdkBundle
): Promise<{ connected: boolean; offline: boolean; permissionDenied: boolean }> {
  try {
    const ref = doc(bundle.db, 'test', 'connection');
    await getDocFromServer(ref);
    return { connected: true, offline: false, permissionDenied: false };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('client is offline')) {
      console.error('Please check your Firebase configuration.');
      return { connected: false, offline: true, permissionDenied: false };
    }
    if (msg.includes('permission') || msg.includes('insufficient')) {
      return { connected: true, offline: false, permissionDenied: true };
    }
    return { connected: false, offline: false, permissionDenied: false };
  }
}

function mapDocToUserProfile(id: string, data: Record<string, any>): NexoraUserProfile {
  const today = getTodayQuotaDateKey();
  const storedDate = String(data.quotaDate ?? today);
  const used = storedDate === today ? Number(data.dailyGenerationsUsed ?? 0) : 0;

  return {
    uid: String(data.uid ?? id),
    email: String(data.email ?? ''),
    displayName: String(data.displayName ?? ''),
    photoURL: String(data.photoURL ?? ''),
    role: data.role === 'admin' ? 'admin' : 'user',
    plan: data.plan === 'pro' ? 'pro' : 'free',
    blocked: Boolean(data.blocked),
    dailyGenerationsUsed: Number.isFinite(used) && used >= 0 ? Math.round(used) : 0,
    quotaDate: today,
    createdAtMs: timestampToMs(data.createdAt ?? data.createdAtMs),
    lastActiveMs: timestampToMs(data.lastActiveAt ?? data.lastActiveMs),
  };
}

export interface SyncUserProfileResult {
  profile: NexoraUserProfile;
  syncedToFirestore: boolean;
  syncError?: string;
}

export async function syncUserProfileInFirestore(
  bundle: FirebaseSdkBundle,
  user: FirebaseAuthUser,
  isConfiguredAdmin: boolean
): Promise<SyncUserProfileResult> {
  const userRef = doc(bundle.db, 'nexora_users', user.uid);
  const today = getTodayQuotaDateKey();
  const safeEmail = (user.email || '').trim().toLowerCase().slice(0, 254);
  const safeDisplayName = (user.displayName || '').trim().slice(0, 120);
  const safePhotoUrl = (user.photoURL || '').trim().slice(0, 500);
  const effectiveAdmin = Boolean(isConfiguredAdmin && user.emailVerified);

  try {
    const existingSnap = await getDoc(userRef);
    if (existingSnap.exists()) {
      const data = existingSnap.data() ?? {};
      const storedDate = String(data.quotaDate ?? today);
      const nextUsed =
        storedDate === today
          ? Math.max(0, Math.round(Number(data.dailyGenerationsUsed ?? 0)))
          : 0;
      const nextRole: UserRole = effectiveAdmin ? 'admin' : 'user';
      const nextPlan: UserPlan =
        data.plan === 'pro' ? 'pro' : effectiveAdmin ? 'pro' : 'free';

      const updates: Record<string, unknown> = {
        displayName: safeDisplayName || String(data.displayName || '').slice(0, 120),
        photoURL: safePhotoUrl || String(data.photoURL || '').slice(0, 500),
        emailVerified: Boolean(user.emailVerified),
        quotaDate: today,
        dailyGenerationsUsed: nextUsed,
        lastActiveMs: Date.now(),
        lastActiveAt: serverTimestamp(),
      };

      if (user.emailVerified && safeEmail) {
        updates.email = safeEmail;
      }

      if (effectiveAdmin) {
        updates.role = nextRole;
        updates.plan = nextPlan;
      }

      if (!data.blocked) {
        await setDoc(userRef, updates, { merge: true });
      }
      return {
        syncedToFirestore: true,
        profile: {
          ...mapDocToUserProfile(user.uid, {
            ...data,
            ...updates,
            role: effectiveAdmin ? nextRole : data.role === 'admin' ? 'admin' : 'user',
            plan: effectiveAdmin ? nextPlan : data.plan === 'pro' ? 'pro' : 'free',
          }),
          dailyGenerationsUsed: nextUsed,
        },
      };
    }

    const freshProfile: Record<string, unknown> = {
      uid: user.uid,
      email: safeEmail,
      displayName: safeDisplayName,
      photoURL: safePhotoUrl,
      emailVerified: Boolean(user.emailVerified),
      role: effectiveAdmin ? 'admin' : 'user',
      plan: effectiveAdmin ? 'pro' : 'free',
      blocked: false,
      dailyGenerationsUsed: 0,
      quotaDate: today,
      createdAtMs: Date.now(),
      lastActiveMs: Date.now(),
      createdAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    };
    await setDoc(userRef, freshProfile);
    return {
      syncedToFirestore: true,
      profile: mapDocToUserProfile(user.uid, freshProfile),
    };
  } catch (err: unknown) {
    const syncError =
      err instanceof Error ? err.message : 'Unable to sync user profile with Cloud Firestore.';
    console.warn('syncUserProfileInFirestore error:', err);
    return {
      syncedToFirestore: false,
      syncError,
      profile: {
        uid: user.uid,
        email: safeEmail,
        displayName: safeDisplayName,
        photoURL: safePhotoUrl,
        role: effectiveAdmin ? 'admin' : 'user',
        plan: effectiveAdmin ? 'pro' : 'free',
        blocked: false,
        dailyGenerationsUsed: 0,
        quotaDate: today,
        createdAtMs: Date.now(),
        lastActiveMs: Date.now(),
      },
    };
  }
}

export async function incrementUserDailyGeneration(
  bundle: FirebaseSdkBundle,
  uid: string,
  currentUsedToday: number,
  storedQuotaDate?: string
): Promise<number> {
  const today = getTodayQuotaDateKey();
  const effectiveCurrent =
    storedQuotaDate && storedQuotaDate !== today
      ? 0
      : Math.max(0, Math.round(currentUsedToday));
  const nextCount = effectiveCurrent + 1;
  try {
    const userRef = doc(bundle.db, 'nexora_users', uid);
    await setDoc(
      userRef,
      {
        quotaDate: today,
        dailyGenerationsUsed: nextCount,
        lastActiveMs: Date.now(),
        lastActiveAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Unable to persist daily generation counter to Firestore:', err);
  }
  return nextCount;
}

export async function fetchAllUsersInFirestore(
  bundle: FirebaseSdkBundle
): Promise<NexoraUserProfile[]> {
  const path = 'nexora_users';
  try {
    const usersCol = collection(bundle.db, path);
    const snap = await getDocs(usersCol);
    const list: NexoraUserProfile[] = [];
    snap.forEach((docSnap) => {
      list.push(mapDocToUserProfile(String(docSnap.id), docSnap.data() ?? {}));
    });
    list.sort((a, b) => b.lastActiveMs - a.lastActiveMs);
    return list;
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.LIST, path);
  }
}

export async function updateUserRbacInFirestore(
  bundle: FirebaseSdkBundle,
  uid: string,
  updates: Partial<Pick<NexoraUserProfile, 'plan' | 'blocked' | 'role'>>
): Promise<void> {
  const path = `nexora_users/${uid}`;
  try {
    const userRef = doc(bundle.db, 'nexora_users', uid);
    await setDoc(
      userRef,
      {
        ...updates,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.UPDATE, path);
  }
}

export async function fetchMasterAdminConfig(
  bundle: FirebaseSdkBundle
): Promise<MasterAdminConfig> {
  try {
    const ref = doc(bundle.db, 'nexora_config', 'master');
    const snap = await getDoc(ref);
    if (!snap.exists()) return DEFAULT_MASTER_CONFIG;
    const data = snap.data() ?? {};
    const validProvider: SharedFallbackProvider =
      data.sharedFallbackProvider === 'groq' ||
      data.sharedFallbackProvider === 'cerebras' ||
      data.sharedFallbackProvider === 'deepseek' ||
      data.sharedFallbackProvider === 'openrouter'
        ? data.sharedFallbackProvider
        : 'gemini';

    return {
      dailyFreeQuota: Math.max(1, Number(data.dailyFreeQuota ?? DEFAULT_MASTER_CONFIG.dailyFreeQuota)),
      dailyProQuota: Math.max(1, Number(data.dailyProQuota ?? DEFAULT_MASTER_CONFIG.dailyProQuota)),
      sharedFallbackEnabled:
        typeof data.sharedFallbackEnabled === 'boolean'
          ? data.sharedFallbackEnabled
          : DEFAULT_MASTER_CONFIG.sharedFallbackEnabled,
      allowSharedFallbackForFree:
        typeof data.allowSharedFallbackForFree === 'boolean'
          ? data.allowSharedFallbackForFree
          : DEFAULT_MASTER_CONFIG.allowSharedFallbackForFree,
      allowSharedFallbackForPro:
        typeof data.allowSharedFallbackForPro === 'boolean'
          ? data.allowSharedFallbackForPro
          : DEFAULT_MASTER_CONFIG.allowSharedFallbackForPro,
      sharedFallbackProvider: validProvider,
      sharedOpenrouterModel: String(
        data.sharedOpenrouterModel || DEFAULT_MASTER_CONFIG.sharedOpenrouterModel
      ),
      updatedAtMs: timestampToMs(data.updatedAt ?? data.updatedAtMs),
      updatedByEmail: String(data.updatedByEmail ?? ''),
    };
  } catch {
    return DEFAULT_MASTER_CONFIG;
  }
}

export async function syncAdminAllowlistInFirestore(
  bundle: FirebaseSdkBundle,
  adminEmailsCsv: string,
  updatedByUid: string
): Promise<void> {
  const emails = Array.from(new Set(parseAdminEmailList(adminEmailsCsv))).slice(0, 50);
  if (emails.length === 0) return;
  const path = 'nexora_config/admin_allowlist';
  try {
    const ref = doc(bundle.db, 'nexora_config', 'admin_allowlist');
    await setDoc(
      ref,
      {
        emails,
        updatedByUid: updatedByUid.slice(0, 128),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.WRITE, path);
  }
}

export async function saveMasterAdminConfig(
  bundle: FirebaseSdkBundle,
  config: Omit<MasterAdminConfig, 'updatedAtMs' | 'updatedByEmail'>,
  _adminEmail: string
): Promise<MasterAdminConfig> {
  const path = 'nexora_config/master';
  const payload: MasterAdminConfig = {
    dailyFreeQuota: Math.min(10000, Math.max(1, Math.round(config.dailyFreeQuota))),
    dailyProQuota: Math.min(100000, Math.max(1, Math.round(config.dailyProQuota))),
    sharedFallbackEnabled: Boolean(config.sharedFallbackEnabled),
    allowSharedFallbackForFree: Boolean(config.allowSharedFallbackForFree),
    allowSharedFallbackForPro: Boolean(config.allowSharedFallbackForPro),
    sharedFallbackProvider: config.sharedFallbackProvider,
    sharedOpenrouterModel: (
      config.sharedOpenrouterModel.trim() || DEFAULT_MASTER_CONFIG.sharedOpenrouterModel
    ).slice(0, 160),
    updatedAtMs: Date.now(),
    updatedByEmail: 'Verified Admin',
  };

  try {
    const ref = doc(bundle.db, 'nexora_config', 'master');
    await setDoc(
      ref,
      {
        ...payload,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return payload;
  } catch (err) {
    return handleFirestoreError(bundle, err, OperationType.WRITE, path);
  }
}

export async function recordPlatformMetric(
  bundle: FirebaseSdkBundle | null,
  metric: PlatformMetricKey,
  delta = 1
): Promise<void> {
  if (!bundle || !bundle.auth.currentUser) return;
  try {
    const ref = doc(bundle.db, 'nexora_analytics', 'platform');
    await setDoc(
      ref,
      {
        [metric]: increment(Math.max(1, Math.round(delta))),
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Keep builder flows non-blocking if analytics rules restrict writes
  }
}

export async function logPlatformErrorToFirestore(
  bundle: FirebaseSdkBundle | null,
  entry: {
    source: PlatformErrorSource;
    title: string;
    message: string;
    userEmail?: string | null;
    userId?: string | null;
    platform?: string;
  }
): Promise<void> {
  if (!bundle) return;
  const uid = bundle.auth.currentUser?.uid || '';
  if (!uid) return;
  try {
    const logsCol = collection(bundle.db, 'nexora_error_logs');
    await addDoc(logsCol, {
      source: entry.source,
      title: (entry.title || 'Error').slice(0, 140),
      message: (entry.message || '').slice(0, 600),
      userEmail: (entry.userEmail || 'anonymous').slice(0, 140),
      userId: uid.slice(0, 128),
      platform: (entry.platform || 'Website').slice(0, 40),
      createdAtMs: Date.now(),
      createdAt: serverTimestamp(),
    });
    await recordPlatformMetric(bundle, 'errorCount', 1);
  } catch {
    // Non-blocking error telemetry
  }
}

export async function fetchPlatformAnalytics(
  bundle: FirebaseSdkBundle
): Promise<{ summary: PlatformAnalyticsSummary; recentErrors: PlatformErrorLog[] }> {
  const analyticsRef = doc(bundle.db, 'nexora_analytics', 'platform');

  let summaryData: Record<string, any> = {};
  try {
    const snap = await getDoc(analyticsRef);
    if (snap.exists()) {
      summaryData = snap.data() ?? {};
    }
  } catch (err) {
    handleFirestoreError(bundle, err, OperationType.GET, 'nexora_analytics/platform');
  }

  let recentErrors: PlatformErrorLog[] = [];
  try {
    const errorsCol = collection(bundle.db, 'nexora_error_logs');
    const q = query(errorsCol, orderBy('createdAtMs', 'desc'), limit(30));
    const errSnap = await getDocs(q);
    errSnap.forEach((docSnap) => {
      const d = docSnap.data() ?? {};
      const validSource: PlatformErrorSource =
        d.source === 'build' ||
        d.source === 'deploy' ||
        d.source === 'preview' ||
        d.source === 'auth' ||
        d.source === 'firestore'
          ? d.source
          : 'ai';
      recentErrors.push({
        id: String(docSnap.id),
        source: validSource,
        title: String(d.title ?? 'Error'),
        message: String(d.message ?? ''),
        userEmail: String(d.userEmail ?? ''),
        userId: String(d.userId ?? ''),
        platform: String(d.platform ?? 'Website'),
        createdAtMs: timestampToMs(d.createdAtMs ?? d.createdAt),
      });
    });
  } catch {
    recentErrors = [];
  }

  let totalUsers = 0;
  try {
    const countSnap = await getCountFromServer(collection(bundle.db, 'nexora_users'));
    totalUsers = Number(countSnap.data().count ?? 0);
  } catch {
    totalUsers = 0;
  }

  let cloudProjectsDetected: number | null = null;
  try {
    const cgCountSnap = await getCountFromServer(collectionGroup(bundle.db, 'projects'));
    cloudProjectsDetected = Number(cgCountSnap.data().count ?? 0);
  } catch {
    cloudProjectsDetected = null;
  }

  const summary: PlatformAnalyticsSummary = {
    totalProjects: Math.max(
      Number(summaryData.totalProjects ?? 0),
      cloudProjectsDetected ?? 0
    ),
    apkBuilds: Number(summaryData.apkBuilds ?? 0),
    exeBuilds: Number(summaryData.exeBuilds ?? 0),
    zipExports: Number(summaryData.zipExports ?? 0),
    netlifyDeploys: Number(summaryData.netlifyDeploys ?? 0),
    vercelDeploys: Number(summaryData.vercelDeploys ?? 0),
    aiGenerations: Number(summaryData.aiGenerations ?? 0),
    errorCount: Number(summaryData.errorCount ?? recentErrors.length),
    totalUsers,
    cloudProjectsDetected,
    updatedAtMs: timestampToMs(summaryData.updatedAtMs ?? summaryData.updatedAt),
  };

  return { summary, recentErrors };
}

export async function clearPlatformErrorLogsInFirestore(
  bundle: FirebaseSdkBundle,
  logs: PlatformErrorLog[]
): Promise<void> {
  for (const log of logs.slice(0, 30)) {
    const path = `nexora_error_logs/${log.id}`;
    try {
      const ref = doc(bundle.db, 'nexora_error_logs', log.id);
      await deleteDoc(ref);
    } catch (err) {
      return handleFirestoreError(bundle, err, OperationType.DELETE, path);
    }
  }
}

export function generateNexoraFirestoreRules(adminEmailsCsv: string): string {
  const admins = parseAdminEmailList(adminEmailsCsv);
  const emailChecks =
    admins.length > 0
      ? admins
          .map((email) => `('email' in request.auth.token && request.auth.token.email.lower() == '${email}')`)
          .join('\n          || ')
      : `('email' in request.auth.token && request.auth.token.email.lower() == 'mk9045280@gmail.com')`;

  return `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }

    function isSignedIn() {
      return request.auth != null;
    }

    function isVerifiedUser() {
      return isSignedIn() && request.auth.token.email_verified == true;
    }

    function isValidId(id) {
      return id is string && id.size() >= 1 && id.size() <= 128 && id.matches('^[a-zA-Z0-9_\\\\-]+$');
    }

    function incoming() {
      return request.resource.data;
    }

    function existing() {
      return resource.data;
    }

    function isAdmin() {
      return isVerifiedUser() && (
          ${emailChecks}
          || request.auth.token.admin == true
          || exists(/databases/$(database)/documents/nexora_admins/$(request.auth.uid))
          || (
            exists(/databases/$(database)/documents/nexora_config/admin_allowlist)
            && 'email' in request.auth.token
            && request.auth.token.email.lower() in get(/databases/$(database)/documents/nexora_config/admin_allowlist).data.emails
          )
        );
    }

    function isOwner(userId) {
      return isSignedIn() && request.auth.uid == userId;
    }

    function isOwnerNotBlocked(userId) {
      return !exists(/databases/$(database)/documents/nexora_users/$(userId))
        || get(/databases/$(database)/documents/nexora_users/$(userId)).data.blocked == false;
    }

    match /users/{userId}/projects/{projectId} {
      allow get: if isValidId(userId) && isValidId(projectId) && (isOwner(userId) || isAdmin());
      allow list: if isOwner(userId) || isAdmin();
      allow create, update: if isSignedIn() && isValidId(userId) && isValidId(projectId) && ((isOwner(userId) && isOwnerNotBlocked(userId)) || isAdmin()) && incoming().uid == userId;
      allow delete: if isValidId(userId) && isValidId(projectId) && (isOwner(userId) || isAdmin());
    }

    match /users/{userId}/vault/{vaultId} {
      allow get: if isValidId(userId) && vaultId == 'api_keys' && isOwner(userId);
      allow list: if false;
      allow create, update: if isSignedIn() && isValidId(userId) && vaultId == 'api_keys' && isOwner(userId) && isOwnerNotBlocked(userId) && incoming().uid == userId && incoming().encrypted == true;
      allow delete: if isValidId(userId) && vaultId == 'api_keys' && isOwner(userId);
    }

    match /{path=**}/projects/{projectId} {
      allow read: if isAdmin();
    }

    match /nexora_users/{userId} {
      allow get: if isValidId(userId) && (isOwner(userId) || isAdmin());
      allow list: if isAdmin() || (isSignedIn() && existing().uid == request.auth.uid);
      allow create: if isSignedIn() && isValidId(userId) && (isAdmin() || (isOwner(userId) && incoming().role == 'user' && incoming().plan == 'free' && incoming().blocked == false && incoming().dailyGenerationsUsed == 0));
      allow update: if isSignedIn() && isValidId(userId) && (isAdmin() || (isOwner(userId) && existing().blocked == false && !incoming().diff(existing()).affectedKeys().hasAny(['role', 'plan', 'blocked'])));
      allow delete: if isValidId(userId) && isAdmin();
    }

    match /nexora_admins/{userId} {
      allow get, list, create, update, delete: if isAdmin() && isValidId(userId);
    }

    match /nexora_config/admin_allowlist {
      allow get, create, update, delete: if isAdmin();
    }

    match /nexora_config/{configId} {
      allow get: if isValidId(configId) && configId == 'master' && isSignedIn();
      allow create, update, delete: if isAdmin() && isValidId(configId) && configId == 'master';
    }

    match /nexora_analytics/{metricDocId} {
      allow get: if isValidId(metricDocId) && isAdmin();
      allow create, update: if isSignedIn() && isValidId(metricDocId) && metricDocId == 'platform';
      allow delete: if isValidId(metricDocId) && isAdmin();
    }

    match /nexora_error_logs/{logId} {
      allow get: if isValidId(logId) && isAdmin();
      allow list: if isAdmin();
      allow create: if isSignedIn() && isValidId(logId) && isOwnerNotBlocked(request.auth.uid) && incoming().userId == request.auth.uid;
      allow delete: if isValidId(logId) && isAdmin();
    }
  }
}
`;
}
