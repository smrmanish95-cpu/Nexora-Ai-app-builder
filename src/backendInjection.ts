import type { FirebaseWebConfig } from './firebaseClient';
import type { SupabaseConfig } from './supabaseClient';

export type BackendDatabaseTarget = 'none' | 'firebase' | 'supabase' | 'both';

export const BACKEND_DATABASE_LABELS: Record<BackendDatabaseTarget, string> = {
  none: 'None',
  firebase: 'Firebase',
  supabase: 'Supabase',
  both: 'Both',
};

const START_MARKER = '/* === NEXORA BACKEND SDK START === */';
const END_MARKER = '/* === NEXORA BACKEND SDK END === */';

function buildFirebaseSection(firebaseConfig: FirebaseWebConfig): string {
  const projectId = firebaseConfig.projectId.trim() || 'YOUR_FIREBASE_PROJECT_ID';
  const resolvedConfig = {
    apiKey: firebaseConfig.apiKey.trim() || 'YOUR_FIREBASE_API_KEY',
    authDomain: firebaseConfig.authDomain.trim() || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: firebaseConfig.storageBucket.trim() || `${projectId}.firebasestorage.app`,
    messagingSenderId: firebaseConfig.messagingSenderId.trim() || 'YOUR_MESSAGING_SENDER_ID',
    appId: firebaseConfig.appId.trim() || 'YOUR_FIREBASE_APP_ID',
    ...(firebaseConfig.firestoreDatabaseId?.trim()
      ? { firestoreDatabaseId: firebaseConfig.firestoreDatabaseId.trim() }
      : {}),
  };

  return `
  // --- Firebase v10 Modular SDK Boilerplate (Auth + Firestore CRUD) ---
  NEXORA_ENV.FIREBASE_CONFIG = ${JSON.stringify(resolvedConfig, null, 2).replace(/\n/g, '\n  ')};

  window.nexoraFirebase = (function() {
    var _mods = null;
    var _app = null;
    var _auth = null;
    var _db = null;

    async function loadSdk() {
      if (_mods) return _mods;
      var base = 'https://www.gstatic.com/firebasejs/10.14.0';
      var res = await Promise.all([
        import(base + '/firebase-app.js'),
        import(base + '/firebase-auth.js'),
        import(base + '/firebase-firestore.js')
      ]);
      _mods = { app: res[0], auth: res[1], fs: res[2] };
      return _mods;
    }

    async function init() {
      var sdk = await loadSdk();
      var existing = sdk.app.getApps();
      _app = existing.length ? existing[0] : sdk.app.initializeApp(NEXORA_ENV.FIREBASE_CONFIG);
      _auth = sdk.auth.getAuth(_app);
      _db = NEXORA_ENV.FIREBASE_CONFIG.firestoreDatabaseId
        ? sdk.fs.getFirestore(_app, NEXORA_ENV.FIREBASE_CONFIG.firestoreDatabaseId)
        : sdk.fs.getFirestore(_app);
      window.nexoraFirebaseApp = _app;
      window.nexoraAuth = _auth;
      window.nexoraDb = _db;
      return { app: _app, auth: _auth, db: _db };
    }

    return {
      provider: 'firebase',
      init: init,
      getCurrentUser: async function() {
        var ctx = await init();
        return ctx.auth.currentUser;
      },
      onAuthChange: async function(callback) {
        var sdk = await loadSdk();
        var ctx = await init();
        return sdk.auth.onAuthStateChanged(ctx.auth, callback);
      },
      signUp: async function(email, password) {
        var sdk = await loadSdk();
        var ctx = await init();
        var cred = await sdk.auth.createUserWithEmailAndPassword(ctx.auth, email, password);
        return cred.user;
      },
      signIn: async function(email, password) {
        var sdk = await loadSdk();
        var ctx = await init();
        var cred = await sdk.auth.signInWithEmailAndPassword(ctx.auth, email, password);
        return cred.user;
      },
      signInWithGoogle: async function() {
        var sdk = await loadSdk();
        var ctx = await init();
        var provider = new sdk.auth.GoogleAuthProvider();
        var cred = await sdk.auth.signInWithPopup(ctx.auth, provider);
        return cred.user;
      },
      signOut: async function() {
        var sdk = await loadSdk();
        var ctx = await init();
        await sdk.auth.signOut(ctx.auth);
      },
      createRecord: async function(collectionName, payload) {
        var sdk = await loadSdk();
        var ctx = await init();
        var data = Object.assign({}, payload, { createdAt: sdk.fs.serverTimestamp() });
        var ref = await sdk.fs.addDoc(sdk.fs.collection(ctx.db, collectionName), data);
        return Object.assign({ id: ref.id }, payload);
      },
      listRecords: async function(collectionName) {
        var sdk = await loadSdk();
        var ctx = await init();
        var snap = await sdk.fs.getDocs(sdk.fs.collection(ctx.db, collectionName));
        var rows = [];
        snap.forEach(function(docSnap) {
          rows.push(Object.assign({ id: docSnap.id }, docSnap.data()));
        });
        return rows;
      },
      updateRecord: async function(collectionName, docId, updates) {
        var sdk = await loadSdk();
        var ctx = await init();
        var ref = sdk.fs.doc(ctx.db, collectionName, String(docId));
        await sdk.fs.updateDoc(ref, Object.assign({}, updates, { updatedAt: sdk.fs.serverTimestamp() }));
        return Object.assign({ id: docId }, updates);
      },
      deleteRecord: async function(collectionName, docId) {
        var sdk = await loadSdk();
        var ctx = await init();
        await sdk.fs.deleteDoc(sdk.fs.doc(ctx.db, collectionName, String(docId)));
      }
    };
  })();`;
}

function buildSupabaseSection(supabaseConfig: SupabaseConfig): string {
  const supabaseUrl = supabaseConfig.url.trim() || 'https://YOUR_PROJECT_REF.supabase.co';
  const supabaseAnonKey = supabaseConfig.anonKey.trim() || 'YOUR_SUPABASE_ANON_KEY';

  return `
  // --- Supabase JS v2 SDK Boilerplate (Auth + Postgres CRUD) ---
  NEXORA_ENV.SUPABASE_URL = ${JSON.stringify(supabaseUrl)};
  NEXORA_ENV.SUPABASE_ANON_KEY = ${JSON.stringify(supabaseAnonKey)};

  window.nexoraSupabase = (function() {
    var _client = null;

    async function init() {
      if (_client) return _client;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error('Offline: Supabase SDK requires an active network connection.');
      }
      var mod;
      try {
        mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      } catch (err) {
        throw new Error('Unable to load Supabase SDK from CDN. Check network or firewall settings.');
      }
      _client = mod.createClient(NEXORA_ENV.SUPABASE_URL, NEXORA_ENV.SUPABASE_ANON_KEY);
      window.supabaseClient = _client;
      return _client;
    }

    return {
      provider: 'supabase',
      init: init,
      getCurrentUser: async function() {
        var client = await init();
        var res = await client.auth.getUser();
        return res.data && res.data.user ? res.data.user : null;
      },
      onAuthChange: async function(callback) {
        var client = await init();
        var sub = client.auth.onAuthStateChange(function(_event, session) {
          callback(session && session.user ? session.user : null);
        });
        return function() {
          if (sub && sub.data && sub.data.subscription) {
            sub.data.subscription.unsubscribe();
          }
        };
      },
      signUp: async function(email, password) {
        var client = await init();
        var res = await client.auth.signUp({ email: email, password: password });
        if (res.error) throw res.error;
        return res.data.user;
      },
      signIn: async function(email, password) {
        var client = await init();
        var res = await client.auth.signInWithPassword({ email: email, password: password });
        if (res.error) throw res.error;
        return res.data.user;
      },
      signOut: async function() {
        var client = await init();
        var res = await client.auth.signOut();
        if (res.error) throw res.error;
      },
      createRecord: async function(tableName, payload) {
        var client = await init();
        var res = await client.from(tableName).insert(payload).select().single();
        if (res.error) throw res.error;
        return res.data;
      },
      listRecords: async function(tableName) {
        var client = await init();
        var res = await client.from(tableName).select('*');
        if (res.error) throw res.error;
        return res.data || [];
      },
      updateRecord: async function(tableName, id, updates) {
        var client = await init();
        var res = await client.from(tableName).update(updates).eq('id', id).select().single();
        if (res.error) throw res.error;
        return res.data;
      },
      deleteRecord: async function(tableName, id) {
        var client = await init();
        var res = await client.from(tableName).delete().eq('id', id);
        if (res.error) throw res.error;
      }
    };
  })();`;
}

export function buildBackendSdkBoilerplate(params: {
  backend: Exclude<BackendDatabaseTarget, 'none'>;
  firebaseConfig: FirebaseWebConfig;
  supabaseConfig: SupabaseConfig;
}): string {
  const { backend, firebaseConfig, supabaseConfig } = params;
  const includeFirebase = backend === 'firebase' || backend === 'both';
  const includeSupabase = backend === 'supabase' || backend === 'both';

  const sections: string[] = [];
  if (includeFirebase) {
    sections.push(buildFirebaseSection(firebaseConfig));
  }
  if (includeSupabase) {
    sections.push(buildSupabaseSection(supabaseConfig));
  }

  let unifiedAlias = '';
  if (backend === 'firebase') {
    unifiedAlias = `
  window.nexoraBackend = window.nexoraFirebase;
  window.nexoraBackend.init().catch(function(err) {
    console.warn('[NEXORA Firebase init]', err && err.message ? err.message : err);
  });`;
  } else if (backend === 'supabase') {
    unifiedAlias = `
  window.nexoraBackend = window.nexoraSupabase;
  window.nexoraBackend.init().catch(function(err) {
    console.warn('[NEXORA Supabase init]', err && err.message ? err.message : err);
  });`;
  } else {
    unifiedAlias = `
  window.nexoraBackend = Object.assign({}, window.nexoraFirebase, {
    provider: 'both',
    firebase: window.nexoraFirebase,
    supabase: window.nexoraSupabase,
    init: async function() {
      var results = await Promise.allSettled([
        window.nexoraFirebase.init(),
        window.nexoraSupabase.init()
      ]);
      return results;
    }
  });
  window.nexoraBackend.init().catch(function(err) {
    console.warn('[NEXORA Dual Backend init]', err && err.message ? err.message : err);
  });`;
  }

  return `${START_MARKER}
(function() {
  var NEXORA_ENV = (window.NEXORA_ENV = window.NEXORA_ENV || {});
  NEXORA_ENV.BACKEND_DATABASE = ${JSON.stringify(backend)};
${sections.join('\n')}
${unifiedAlias}
})();
${END_MARKER}`;
}

export function stripInjectedBackendSdk(scriptContent: string): string {
  const startIdx = scriptContent.indexOf(START_MARKER);
  const endIdx = scriptContent.indexOf(END_MARKER);
  if (startIdx !== -1 && endIdx !== -1 && endIdx >= startIdx) {
    const before = scriptContent.slice(0, startIdx).trimEnd();
    const after = scriptContent.slice(endIdx + END_MARKER.length).trimStart();
    return [before, after].filter(Boolean).join('\n\n');
  }
  return scriptContent;
}

export function injectBackendSdkIntoScriptJs(
  scriptContent: string,
  params: {
    backend: BackendDatabaseTarget;
    firebaseConfig: FirebaseWebConfig;
    supabaseConfig: SupabaseConfig;
  }
): string {
  const cleanScript = stripInjectedBackendSdk(scriptContent || '');
  if (params.backend === 'none') {
    return cleanScript;
  }
  const boilerplate = buildBackendSdkBoilerplate({
    backend: params.backend,
    firebaseConfig: params.firebaseConfig,
    supabaseConfig: params.supabaseConfig,
  });
  return cleanScript ? `${boilerplate}\n\n${cleanScript}` : `${boilerplate}\n`;
}
