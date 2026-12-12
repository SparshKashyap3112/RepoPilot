const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

// In production single-origin deployments (e.g. Render), default to '' (same origin) unless VITE_API_URL is set.
export const API_BASE_URL =
  configuredApiUrl || (import.meta.env.DEV ? 'http://localhost:5000' : '');

export class ApiError extends Error {
  statusCode: number;
  data?: Record<string, any>;

  constructor(message: string, statusCode: number, data?: Record<string, any>) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.data = data;
  }
}

export async function apiClient<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const isFormData = options?.body instanceof FormData;
  const headers: Record<string, string> = {};

  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...headers,
        ...(options?.headers as Record<string, string>),
      },
    });

    if (!response.ok) {
      let errorMessage = `HTTP error! status: ${response.status}`;
      let errorData: Record<string, any> | undefined;
      try {
        const errorJson = await response.json();
        errorData = errorJson;
        if (errorJson.message) {
          errorMessage = errorJson.message;
        }
      } catch {
        // Response is not JSON
      }
      throw new ApiError(errorMessage, response.status, errorData);
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      error instanceof Error ? error.message : 'Network request failed',
      0
    );
  }
}
