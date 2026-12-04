const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const STORAGE_ACCESS = "docket_access_token";
const STORAGE_REFRESH = "docket_refresh_token";
const STORAGE_USER = "docket_user";

export class ApiClientError extends Error {
  status: number;
  code: string;
  ruleId?: string;

  constructor(message: string, status: number, code: string, ruleId?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.ruleId = ruleId;
  }
}

export function getStoredTokens(): { accessToken: string | null; refreshToken: string | null } {
  return {
    accessToken: localStorage.getItem(STORAGE_ACCESS),
    refreshToken: localStorage.getItem(STORAGE_REFRESH),
  };
}

export function saveSession(accessToken: string, refreshToken: string, userJson: string): void {
  localStorage.setItem(STORAGE_ACCESS, accessToken);
  localStorage.setItem(STORAGE_REFRESH, refreshToken);
  localStorage.setItem(STORAGE_USER, userJson);
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_ACCESS);
  localStorage.removeItem(STORAGE_REFRESH);
  localStorage.removeItem(STORAGE_USER);
}

export function getStoredUserJson(): string | null {
  return localStorage.getItem(STORAGE_USER);
}

let refreshPromise: Promise<string | null> | null = null;

async function attemptRefresh(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) {
    return null;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!response.ok) {
        clearSession();
        return null;
      }
      const json = await response.json();
      const data = json.data;
      saveSession(data.access_token, data.refresh_token, JSON.stringify(data.user));
      return data.access_token as string;
    } catch {
      clearSession();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOnUnauthorized = true,
): Promise<T> {
  const { accessToken } = getStoredTokens();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (
    response.status === 401 &&
    retryOnUnauthorized &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/register") &&
    !path.startsWith("/auth/refresh")
  ) {
    const newAccess = await attemptRefresh();
    if (newAccess) {
      headers.set("Authorization", `Bearer ${newAccess}`);
      const retryResp = await fetch(`${BASE_URL}${path}`, { ...options, headers });
      if (retryResp.ok) {
        const retryJson = await retryResp.json();
        return retryJson.data as T;
      }
    }
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const err = payload?.error;
    const message = err?.message || `Request failed with status ${response.status}.`;
    const code = err?.code || "REQUEST_FAILED";
    const ruleId = err?.details?.rule_id;
    throw new ApiClientError(message, response.status, code, ruleId);
  }

  return payload.data as T;
}
