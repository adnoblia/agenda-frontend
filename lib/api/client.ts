/**
 * Cliente HTTP del back. Dos cosas importantes:
 *  - El refresh token ROTA en cada uso. Si dos peticiones lo usan a la vez, la
 *    segunda revoca toda la sesión. Por eso solo hay un refresh en vuelo.
 *  - El access token vive en memoria; el refresh, en localStorage.
 */

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api/v1";
const REFRESH_KEY = "agenda.refresh";

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly errorCode: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;

export function hasStoredSession(): boolean {
  try {
    return localStorage.getItem(REFRESH_KEY) !== null;
  } catch {
    return false;
  }
}

export function storeTokens(pair: TokenPair): void {
  accessToken = pair.accessToken;
  try {
    localStorage.setItem(REFRESH_KEY, pair.refreshToken);
  } catch {
    // Modo privado: la sesión dura lo que la pestaña.
  }
}

export function clearTokens(): void {
  accessToken = null;
  try {
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    // Nada que limpiar.
  }
}

function readRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

/** Devuelve true si hay un access token nuevo. Nunca corre dos a la vez. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    const refreshToken = readRefreshToken();
    if (!refreshToken) return false;
    const res = await fetch(`${API}/auth/refresh`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      // 401 REFRESH_TOKEN_INVALID: la sesión se revocó. Hay que volver a entrar.
      clearTokens();
      return false;
    }
    storeTokens((await res.json()) as TokenPair);
    return true;
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** false para endpoints públicos (sin cuenta). */
  auth?: boolean;
  headers?: Record<string, string>;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, auth = true, headers = {} } = opts;

  if (auth && !accessToken && hasStoredSession()) await refreshSession();

  const send = () =>
    fetch(`${API}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(auth && accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

  let res = await send();
  if (res.status === 401 && auth && (await refreshSession())) {
    res = await send();
  }

  if (res.status === 204) return undefined as T;

  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data ?? {}) as { errorCode?: string; message?: string; details?: unknown };
    throw new ApiError(
      res.status,
      err.errorCode ?? "UNKNOWN",
      typeof err.message === "string" ? err.message : res.statusText,
      err.details,
    );
  }
  return data as T;
}
