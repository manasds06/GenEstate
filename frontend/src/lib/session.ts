/**
 * GenEstate — Session storage and authenticated requests
 *
 * Access tokens last about an hour. authFetch renews an expired one and retries,
 * so a realtor who leaves a form open does not lose the work on submit.
 */

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const KEY = "genestate_auth";
/** Fired when the session can no longer be renewed. */
export const SESSION_ENDED = "genestate:session-ended";

export interface AuthUser {
    id: string;
    email: string;
    full_name: string | null;
    credits: number;
    subscription_tier: string;
}

export interface Session {
    user: AuthUser;
    tokens: { access_token: string; refresh_token: string };
}

export class ApiError extends Error {
    status: number;

    constructor(message: string, status: number) {
        super(message);
        this.status = status;
        this.name = "ApiError";
    }
}

export function loadSession(): Session | null {
    if (typeof window === "undefined") return null;
    try {
        const parsed = JSON.parse(localStorage.getItem(KEY) || "null");
        return parsed?.user && parsed?.tokens?.refresh_token ? parsed : null;
    } catch {
        return null;
    }
}

export function saveSession(session: Session | null) {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
}

/** fetch() that turns "server unreachable" into a readable error. */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
    try {
        return await fetch(`${API_URL}${path}`, init);
    } catch {
        throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
    }
}

let renewing: Promise<string | null> | null = null;

/**
 * Get a new access token. Refresh tokens work once, so calls that arrive
 * together share one renewal. Returns null when the session is really over;
 * throws when the server is only unavailable.
 */
function renewToken(staleToken: string): Promise<string | null> {
    const current = loadSession();
    if (current && current.tokens.access_token !== staleToken) {
        return Promise.resolve(current.tokens.access_token); // another tab renewed it
    }
    renewing ??= (async () => {
        if (!current) return null;
        const res = await apiFetch("/api/v1/auth/refresh", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ refresh_token: current.tokens.refresh_token }),
        });
        if (res.status === 401) {
            saveSession(null);
            window.dispatchEvent(new Event(SESSION_ENDED));
            return null;
        }
        if (!res.ok) throw new ApiError(await errorMessage(res, "Please try again shortly."), res.status);
        const { access_token, refresh_token, user } = await res.json();
        saveSession({ user, tokens: { access_token, refresh_token } });
        return access_token as string;
    })().finally(() => {
        renewing = null;
    });
    return renewing;
}

/** apiFetch with the user's token, renewed once if it has expired. */
export async function authFetch(path: string, init: RequestInit = {}): Promise<Response> {
    const send = (token: string) =>
        apiFetch(path, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });

    const token = loadSession()?.tokens.access_token ?? "";
    const res = await send(token);
    if (res.status !== 401) return res;
    const renewed = await renewToken(token);
    return renewed ? send(renewed) : res;
}

/** The message in a FastAPI error body, including field validation errors. */
export async function errorMessage(res: Response, fallback: string): Promise<string> {
    const detail = await res.json().then((b) => b?.detail, () => null);
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail) && detail.length) {
        return detail
            .map((d) => {
                const field = String((d.loc ?? []).filter((p: unknown) => typeof p === "string").at(-1) ?? "");
                return `${field.replace(/_/g, " ")}: ${d.msg}`;
            })
            .join(". ");
    }
    return fallback;
}
