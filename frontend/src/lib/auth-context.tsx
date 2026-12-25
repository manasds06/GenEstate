"use client";

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import {
    ApiError,
    apiFetch,
    authFetch,
    AuthUser,
    errorMessage,
    loadSession,
    saveSession,
    SESSION_ENDED,
} from "@/lib/session";

interface AuthContextType {
    user: AuthUser | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    /** Resolves to true when the user must confirm their email before logging in. */
    signup: (email: string, password: string, fullName?: string) => Promise<boolean>;
    logout: () => void;
    refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
}

async function postAuth(path: string, body: object, fallback: string) {
    const res = await apiFetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!res.ok) throw new ApiError(await errorMessage(res, fallback), res.status);
    return res.json();
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);

    const refreshUser = useCallback(async () => {
        if (!loadSession()) return;
        try {
            const res = await authFetch("/api/v1/auth/me");
            if (!res.ok) return;
            const profile: AuthUser = await res.json();
            const session = loadSession();
            if (session) saveSession({ ...session, user: profile });
            setUser(profile);
        } catch {
            // Server unavailable: keep showing what we have.
        }
    }, []);

    // Restore the session on load. Only a rejected session signs the user out;
    // an unreachable server does not.
    useEffect(() => {
        const ended = () => setUser(null);
        window.addEventListener(SESSION_ENDED, ended);
        const restore = async () => {
            await refreshUser();
            setUser((current) => current ?? loadSession()?.user ?? null);
            setLoading(false);
        };
        restore();
        return () => window.removeEventListener(SESSION_ENDED, ended);
    }, [refreshUser]);

    const start = useCallback(
        (data: { user: AuthUser; access_token: string; refresh_token: string }) => {
            saveSession({
                user: data.user,
                tokens: { access_token: data.access_token, refresh_token: data.refresh_token },
            });
            setUser(data.user);
        },
        []
    );

    const login = useCallback(
        async (email: string, password: string) => {
            start(await postAuth("/api/v1/auth/login", { email, password }, "Login failed"));
        },
        [start]
    );

    const signup = useCallback(
        async (email: string, password: string, fullName?: string) => {
            const data = await postAuth(
                "/api/v1/auth/signup",
                { email, password, full_name: fullName || null },
                "Signup failed"
            );
            if (data.requires_confirmation) return true;
            start(data);
            return false;
        },
        [start]
    );

    const logout = useCallback(() => {
        saveSession(null);
        setUser(null);
    }, []);

    return (
        <AuthContext.Provider value={{ user, loading, login, signup, logout, refreshUser }}>
            {children}
        </AuthContext.Provider>
    );
}
