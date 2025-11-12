const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? 'http://localhost:8000';

export type RequestConfig = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>;
};

const defaultHeaders: Record<string, string> = {
  'Content-Type': 'application/json',
};

function buildUrl(path: string): string {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

async function handleResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type');
  const isJson = contentType?.includes('application/json');
  const data = isJson ? await response.json() : ((await response.text()) as unknown);

  if (!response.ok) {
    let errorMessage = response.statusText || 'Request failed';

    if (isJson && data) {
      // Prefer common fields: error, detail, message
      if (typeof data === 'object' && !Array.isArray(data)) {
        const obj = data as Record<string, unknown>;
        if (typeof obj.error === 'string' && obj.error.trim().length > 0) {
          errorMessage = obj.error;
        } else if (typeof obj.detail === 'string' && obj.detail.trim().length > 0) {
          errorMessage = obj.detail;
        } else if (Array.isArray(obj.detail) && obj.detail.length > 0) {
          // FastAPI/Pydantic validation errors
          const first = obj.detail[0] as { msg?: unknown };
          if (first && typeof first.msg === 'string') {
            errorMessage = first.msg;
          }
        } else if (typeof obj.message === 'string' && obj.message.trim().length > 0) {
          errorMessage = obj.message;
        }
      }
    } else if (typeof data === 'string' && data.trim().length > 0) {
      errorMessage = data;
    }

    const error = new Error(errorMessage);
    (error as Error & { status?: number; body?: unknown }).status = response.status;
    (error as Error & { status?: number; body?: unknown }).body = data;
    throw error;
  }

  return data as T;
}

export async function apiRequest<T>(path: string, config: RequestConfig = {}): Promise<T> {
  const { headers, ...rest } = config;
  const mergedHeaders = { ...defaultHeaders, ...(headers ?? {}) };

  const response = await fetch(buildUrl(path), {
    ...rest,
    headers: mergedHeaders,
  });

  return handleResponse<T>(response);
}

export async function apiRequestWithAuth<T>(
  path: string,
  token: string,
  config: RequestConfig = {}
): Promise<T> {
  const authHeaders = {
    ...config.headers,
    Authorization: `Bearer ${token}`,
  };

  return apiRequest<T>(path, {
    ...config,
    headers: authHeaders,
  });
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}
