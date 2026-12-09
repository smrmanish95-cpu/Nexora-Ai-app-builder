export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface SupabaseAuthUser {
  id: string;
  email: string | null;
}

export interface SupabaseConnectionHealth {
  status: 'idle' | 'checking' | 'valid' | 'error' | 'unconfigured';
  valid: boolean;
  latencyMs?: number;
  message: string;
  checkedAt?: number;
}

const SUPABASE_ESM_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

let cachedCreateClient: ((url: string, key: string) => any) | null = null;
let activeSupabaseClient: any = null;
let activeSignature = '';

export function validateSupabaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new Error('Supabase Project URL is required.');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid Supabase Project URL. Example: https://xyzcompany.supabase.co');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Supabase Project URL must start with https:// or http://.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === '169.254.169.254' || host === 'metadata.google.internal') {
    throw new Error('Metadata hostnames are not permitted.');
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
}

export function isSupabaseConfigReady(config: Partial<SupabaseConfig>): boolean {
  if (!config.url?.trim() || !config.anonKey?.trim()) return false;
  try {
    validateSupabaseUrl(config.url);
    return true;
  } catch {
    return false;
  }
}

async function loadSupabaseSdk(): Promise<(url: string, key: string) => any> {
  if (cachedCreateClient) return cachedCreateClient;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      'You appear to be offline. Connect to the internet to load Supabase Auth & Database.'
    );
  }
  let timeoutId: number | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = window.setTimeout(() => {
      reject(
        new Error(
          'Timed out loading @supabase/supabase-js from CDN. Check network or firewall rules blocking jsDelivr.'
        )
      );
    }, 12000);
  });
  try {
    const mod = await Promise.race([
      import(/* @vite-ignore */ SUPABASE_ESM_URL),
      timeoutPromise,
    ]);
    if (typeof mod?.createClient !== 'function') {
      throw new Error('Unable to load @supabase/supabase-js from CDN.');
    }
    const fn = mod.createClient as (url: string, key: string) => any;
    cachedCreateClient = fn;
    return fn;
  } catch (err: unknown) {
    throw new Error(
      err instanceof Error
        ? err.message
        : 'Unable to load @supabase/supabase-js from CDN (network or CDN blocked).'
    );
  } finally {
    if (timeoutId !== undefined) {
      window.clearTimeout(timeoutId);
    }
  }
}

export async function connectSupabaseProject(config: SupabaseConfig): Promise<any> {
  const cleanUrl = validateSupabaseUrl(config.url);
  const cleanKey = config.anonKey.trim();
  if (!cleanKey) {
    throw new Error('Supabase Anon Key is required.');
  }

  const sig = `${cleanUrl}|${cleanKey}`;
  if (activeSupabaseClient && activeSignature === sig) {
    return activeSupabaseClient;
  }

  const createClient = await loadSupabaseSdk();
  const client = createClient(cleanUrl, cleanKey);
  activeSupabaseClient = client;
  activeSignature = sig;
  return client;
}

export function disconnectSupabaseProject() {
  activeSupabaseClient = null;
  activeSignature = '';
}

export async function checkSupabaseHealth(
  config: Partial<SupabaseConfig>
): Promise<SupabaseConnectionHealth> {
  if (!config.url?.trim() || !config.anonKey?.trim()) {
    return {
      status: 'unconfigured',
      valid: false,
      message: 'No Supabase URL / Anon Key configured',
      checkedAt: Date.now(),
    };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'error',
      valid: false,
      message: 'Offline — Supabase health check skipped',
      checkedAt: Date.now(),
    };
  }

  let cleanUrl: string;
  try {
    cleanUrl = validateSupabaseUrl(config.url);
  } catch (err) {
    return {
      status: 'error',
      valid: false,
      message: err instanceof Error ? err.message : 'Invalid Supabase URL',
      checkedAt: Date.now(),
    };
  }

  const cleanKey = config.anonKey.trim();
  const started = Date.now();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${cleanUrl}/auth/v1/settings`, {
      method: 'GET',
      headers: {
        apikey: cleanKey,
        Authorization: `Bearer ${cleanKey}`,
      },
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const msg =
        errJson?.error_description ||
        errJson?.message ||
        errJson?.msg ||
        `Supabase check failed (${res.status})`;
      return {
        status: 'error',
        valid: false,
        latencyMs,
        message: String(msg),
        checkedAt: Date.now(),
      };
    }

    return {
      status: 'valid',
      valid: true,
      latencyMs,
      message: 'Supabase project verified',
      checkedAt: Date.now(),
    };
  } catch (err) {
    return {
      status: 'error',
      valid: false,
      latencyMs: Date.now() - started,
      message:
        err instanceof Error && err.name === 'AbortError'
          ? 'Supabase health check timed out'
          : 'Unable to reach Supabase URL',
      checkedAt: Date.now(),
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function getSupabaseCurrentUser(client: any): Promise<SupabaseAuthUser | null> {
  const { data, error } = await client.auth.getUser();
  if (error || !data?.user) return null;
  return {
    id: String(data.user.id),
    email: data.user.email ?? null,
  };
}

export async function signInSupabaseEmail(
  client: any,
  email: string,
  password: string
): Promise<SupabaseAuthUser> {
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(error.message || 'Supabase sign-in failed.');
  if (!data?.user) throw new Error('No user returned from Supabase.');
  return {
    id: String(data.user.id),
    email: data.user.email ?? null,
  };
}

export async function signUpSupabaseEmail(
  client: any,
  email: string,
  password: string
): Promise<{ user: SupabaseAuthUser | null; needsEmailConfirmation: boolean }> {
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(error.message || 'Supabase sign-up failed.');
  const u = data?.user;
  return {
    user: u ? { id: String(u.id), email: u.email ?? null } : null,
    needsEmailConfirmation: Boolean(u && !data?.session),
  };
}

export async function signOutSupabase(client: any): Promise<void> {
  const { error } = await client.auth.signOut();
  if (error) throw new Error(error.message || 'Supabase sign-out failed.');
}

export async function listSupabaseTableRows(
  client: any,
  tableName: string
): Promise<Record<string, unknown>[]> {
  const cleanTable = tableName.trim();
  if (!cleanTable) throw new Error('Enter a Supabase table name.');
  const { data, error } = await client.from(cleanTable).select('*').limit(25);
  if (error) throw new Error(error.message || `Failed to query table "${cleanTable}".`);
  return Array.isArray(data) ? data : [];
}

export async function insertSupabaseTableRow(
  client: any,
  tableName: string,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const cleanTable = tableName.trim();
  if (!cleanTable) throw new Error('Enter a Supabase table name.');
  const { data, error } = await client
    .from(cleanTable)
    .insert(payload)
    .select()
    .single();
  if (error) throw new Error(error.message || `Failed to insert into "${cleanTable}".`);
  return (data ?? {}) as Record<string, unknown>;
}

export async function deleteSupabaseTableRow(
  client: any,
  tableName: string,
  rowId: string | number
): Promise<void> {
  const cleanTable = tableName.trim();
  if (!cleanTable) throw new Error('Enter a Supabase table name.');
  const { error } = await client.from(cleanTable).delete().eq('id', rowId);
  if (error) throw new Error(error.message || `Failed to delete row from "${cleanTable}".`);
}
