/**
 * Nexora API Service Layer (Browser + Capacitor Safe)
 * Connects the React/Vite/Capacitor frontend to a remote Node.js/Express or cloud backend.
 * Reads base URL from VITE_API_BASE_URL with safe fallback and zero Node-only dependencies.
 */

export interface ApiResponse<T = any> {
  success: boolean;
  status?: number;
  data?: T;
  error?: string;
  message?: string;
  unauthorized?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface GenericRecord {
  id: string;
  title: string;
  category?: string;
  description?: string;
  createdAt?: string;
  [key: string]: any;
}

const AUTH_TOKEN_STORAGE_KEY = 'nexora_auth_token';
let inMemoryAuthToken = '';
let unauthorizedCooldownUntil = 0;
const unauthorizedListeners = new Set<(reason: string) => void>();

export function getStoredAuthToken(): string {
  if (inMemoryAuthToken) return inMemoryAuthToken;
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function setStoredAuthToken(token: string): void {
  const clean = token.trim();
  inMemoryAuthToken = clean;
  try {
    if (clean) {
      localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore WebView/storage restrictions; in-memory token still works
  }
}

export function clearStoredAuthToken(): void {
  inMemoryAuthToken = '';
  try {
    localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function subscribeApiUnauthorized(listener: (reason: string) => void): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorizedOnce(reason: string): void {
  const now = Date.now();
  if (now < unauthorizedCooldownUntil) return;
  unauthorizedCooldownUntil = now + 2500;
  clearStoredAuthToken();
  for (const listener of unauthorizedListeners) {
    try {
      listener(reason);
    } catch {
      // keep notification non-blocking
    }
  }
}

/**
 * Resolve backend base URL cleanly across Web and Capacitor Android/iOS.
 */
export function getApiBaseUrl(): string {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) {
      const configured = String(import.meta.env.VITE_API_BASE_URL).trim().replace(/\/+$/, '');
      if (configured) return configured;
    }
  } catch {
    // ignore env lookup errors
  }

  // On web hosts serving Express + Vite together, relative same-origin paths work out of the box
  if (typeof window !== 'undefined' && window.location) {
    const { protocol, origin } = window.location;
    if (protocol === 'https:' || (protocol === 'http:' && !origin.includes('://localhost'))) {
      return '';
    }
    if (origin === 'http://localhost:3000') {
      return '';
    }
  }

  return 'http://localhost:3000';
}

export function hasConfiguredRemoteApiBaseUrl(): boolean {
  try {
    if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) {
      return Boolean(String(import.meta.env.VITE_API_BASE_URL).trim());
    }
  } catch {
    // ignore env lookup errors
  }
  return false;
}

export function resolveBackendUrl(endpoint: string): string {
  if (/^https?:\/\//i.test(endpoint)) {
    return endpoint;
  }
  const baseUrl = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return baseUrl ? `${baseUrl}${cleanEndpoint}` : cleanEndpoint;
}

function formatFriendlyNetworkError(err: unknown, url: string): string {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return 'Server request timed out. सर्वर से जवाब नहीं मिला — कृपया इंटरनेट या सर्वर स्थिति जांचें।';
  }
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('cors')
  ) {
    return `Backend server unreachable or CORS blocked (${url || 'API'}). कृपया इंटरनेट और VITE_API_BASE_URL जांचें।`;
  }
  return raw || 'Network request failed. Please try again.';
}

/**
 * Generic JSON Fetch Wrapper with timeout, network/CORS error protection, and 401 session cleanup.
 */
export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit & { timeoutMs?: number; skipAuthClearOn401?: boolean } = {}
): Promise<ApiResponse<T>> {
  const { timeoutMs = 15000, skipAuthClearOn401 = false, ...fetchOptions } = options;
  const url = resolveBackendUrl(endpoint);

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  const token = getStoredAuthToken();
  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutHandle =
    typeof window !== 'undefined'
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : undefined;

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: fetchOptions.signal ?? controller.signal,
      headers: {
        ...defaultHeaders,
        ...(fetchOptions.headers || {}),
      },
    });

    const contentType = response.headers.get('content-type') || '';
    let data: any = null;
    if (contentType.includes('application/json')) {
      data = await response.json().catch(() => null);
    } else {
      data = await response.text().catch(() => '');
    }

    if (response.status === 401) {
      const msg =
        (typeof data === 'object' && (data?.error || data?.message)) ||
        'Session expired or unauthorized. कृपया दोबारा लॉगिन करें।';
      if (!skipAuthClearOn401) {
        notifyUnauthorizedOnce(String(msg));
      }
      return {
        success: false,
        status: 401,
        unauthorized: true,
        error: String(msg),
      };
    }

    if (!response.ok) {
      return {
        success: false,
        status: response.status,
        error:
          (typeof data === 'object' && (data?.error || data?.message)) ||
          (typeof data === 'string' && data.trim() ? data : `HTTP Error ${response.status}`),
      };
    }

    return {
      success: true,
      status: response.status,
      data: typeof data === 'object' && data !== null && 'data' in data ? data.data : data,
      message: typeof data === 'object' && data !== null && 'message' in data ? data.message : undefined,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatFriendlyNetworkError(err, url),
    };
  } finally {
    if (timeoutHandle !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(timeoutHandle);
    }
  }
}

// --- API & Auth Helpers ---

export async function checkApiHealth(): Promise<boolean> {
  const res = await apiRequest<{ ok?: boolean; status?: string }>('/api/ai/status', {
    timeoutMs: 6000,
    skipAuthClearOn401: true,
  });
  return res.success;
}

export async function apiLogin(
  email: string,
  pass: string
): Promise<ApiResponse<{ token: string; user: UserProfile }>> {
  if (!email.trim() || !pass.trim()) {
    return { success: false, error: 'Email और Password दोनों भरें।' };
  }
  const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    skipAuthClearOn401: true,
    body: JSON.stringify({ email: email.trim(), password: pass }),
  });
  if (res.success && res.data?.token) {
    setStoredAuthToken(res.data.token);
  }
  return res;
}

export async function apiRegister(name: string, email: string, pass: string): Promise<ApiResponse> {
  if (!email.trim() || !pass.trim()) {
    return { success: false, error: 'Email और Password दोनों भरें।' };
  }
  return apiRequest('/api/auth/register', {
    method: 'POST',
    skipAuthClearOn401: true,
    body: JSON.stringify({ name: name.trim(), email: email.trim(), password: pass }),
  });
}

export async function apiGetSession(): Promise<ApiResponse<{ user: UserProfile }>> {
  return apiRequest<{ user: UserProfile }>('/api/auth/session', { method: 'GET' });
}

export function apiLogout(): void {
  clearStoredAuthToken();
}

export async function fetchRecords(): Promise<ApiResponse<GenericRecord[]>> {
  return apiRequest<GenericRecord[]>('/api/records');
}

export async function createRecord(record: Partial<GenericRecord>): Promise<ApiResponse<GenericRecord>> {
  return apiRequest<GenericRecord>('/api/records', {
    method: 'POST',
    body: JSON.stringify(record),
  });
}

export async function updateRecord(
  id: string,
  updates: Partial<GenericRecord>
): Promise<ApiResponse<GenericRecord>> {
  return apiRequest<GenericRecord>(`/api/records/${id}`, {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
}

export async function deleteRecord(id: string): Promise<ApiResponse> {
  return apiRequest(`/api/records/${id}`, {
    method: 'DELETE',
  });
}
