/**
 * Nexora API Service Layer
 * Connects frontend apps to a Node.js/Express backend or Firebase/cloud backend.
 * Reads base URL from VITE_API_BASE_URL environment variable with safe fallback.
 */

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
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

// Get backend base URL with safe fallback
export function getApiBaseUrl(): string {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) {
    return String(import.meta.env.VITE_API_BASE_URL).replace(/\/+$/, '');
  }
  // Safe fallback for local development or static hosting
  return 'http://localhost:8000';
}

/**
 * Generic JSON Fetch Wrapper with error handling
 */
export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const baseUrl = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${cleanEndpoint}`;

  const defaultHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  // Attach auth token if stored in localStorage
  const token = localStorage.getItem('nexora_auth_token');
  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...defaultHeaders,
        ...(options.headers || {}),
      },
    });

    const contentType = response.headers.get('content-type');
    let data: any = null;
    if (contentType && contentType.includes('application/json')) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    if (!response.ok) {
      return {
        success: false,
        error: (typeof data === 'object' && data?.error) || (typeof data === 'string' ? data : `HTTP Error ${response.status}`),
      };
    }

    return {
      success: true,
      data: typeof data === 'object' && data !== null && 'data' in data ? data.data : data,
      message: typeof data === 'object' && data !== null && 'message' in data ? data.message : undefined,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network request failed';
    return {
      success: false,
      error: msg,
    };
  }
}

// --- Example API Helpers ---

// 1. Health Check
export async function checkApiHealth(): Promise<boolean> {
  const res = await apiRequest<{ status: string }>('/api/health');
  return res.success;
}

// 2. Authentication Helpers
export async function apiLogin(email: string, pass: string): Promise<ApiResponse<{ token: string; user: UserProfile }>> {
  const res = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password: pass }),
  });
  if (res.success && res.data?.token) {
    localStorage.setItem('nexora_auth_token', res.data.token);
  }
  return res;
}

export async function apiRegister(name: string, email: string, pass: string): Promise<ApiResponse> {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password: pass }),
  });
}

// 3. CRUD Record Helpers
export async function fetchRecords(): Promise<ApiResponse<GenericRecord[]>> {
  return apiRequest<GenericRecord[]>('/api/records');
}

export async function createRecord(record: Partial<GenericRecord>): Promise<ApiResponse<GenericRecord>> {
  return apiRequest<GenericRecord>('/api/records', {
    method: 'POST',
    body: JSON.stringify(record),
  });
}

export async function updateRecord(id: string, updates: Partial<GenericRecord>): Promise<ApiResponse<GenericRecord>> {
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
