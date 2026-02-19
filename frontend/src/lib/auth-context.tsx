"use client";

import {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback,
    ReactNode,
} from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface AuthUser {
    id: string;
    email: string;
    full_name: string | null;
    credits: number;
    subscription_tier: string;
}

interface AuthTokens {
    access_token: string;
    refresh_token: string;
}

interface AuthContextType {
    user: AuthUser | null;
    tokens: AuthTokens | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    signup: (email: string, password: string, fullName?: string) => Promise<void>;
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

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [tokens, setTokens] = useState<AuthTokens | null>(null);
    const [loading, setLoading] = useState(true);

    // Restore session from localStorage on mount
    useEffect(() => {
        const stored = localStorage.getItem("genestate_auth");
        if (stored) {
            try {
                const parsed = JSON.parse(stored);
                setTokens(parsed.tokens);
                setUser(parsed.user);
            } catch {
                localStorage.removeItem("genestate_auth");
            }
        }
        setLoading(false);
    }, []);

    // Persist session to localStorage
    const persistSession = useCallback(
        (authUser: AuthUser, authTokens: AuthTokens) => {
            setUser(authUser);
            setTokens(authTokens);
            localStorage.setItem(
                "genestate_auth",
                JSON.stringify({ user: authUser, tokens: authTokens })
            );
        },
        []
    );

    const login = useCallback(
        async (email: string, password: string) => {
            const res = await fetch(`${API_URL}/api/v1/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password }),
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({ detail: "Login failed" }));
                throw new Error(err.detail || "Login failed");
            }

            const data = await res.json();
            persistSession(data.user, {
                access_token: data.access_token,
                refresh_token: data.refresh_token,
            });
        },
        [persistSession]
    );

    const signup = useCallback(
        async (email: string, password: string, fullName?: string) => {
            const res = await fetch(`${API_URL}/api/v1/auth/signup`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email,
                    password,
                    full_name: fullName || null,
                }),
            });

            if (!res.ok) {
                const err = await res.json().catch(() => ({ detail: "Signup failed" }));
                throw new Error(err.detail || "Signup failed");
            }

            const data = await res.json();

            // If email confirmation is required, throw with the message
            // so the signup page can show the confirmation UI
            if (data.requires_confirmation) {
                throw new Error(data.message || "Please check your email to confirm your account.");
            }

            // Session available — log the user in
            persistSession(data.user, {
                access_token: data.access_token,
                refresh_token: data.refresh_token,
            });
        },
        [persistSession]
    );

    const logout = useCallback(() => {
        setUser(null);
        setTokens(null);
        localStorage.removeItem("genestate_auth");
    }, []);

    const refreshUser = useCallback(async () => {
        if (!tokens?.access_token) return;

        const res = await fetch(`${API_URL}/api/v1/auth/me`, {
            headers: { Authorization: `Bearer ${tokens.access_token}` },
        });

        if (res.ok) {
            const profile = await res.json();
            const updatedUser: AuthUser = {
                id: profile.id,
                email: profile.email,
                full_name: profile.full_name,
                credits: profile.credits,
                subscription_tier: profile.subscription_tier,
            };
            setUser(updatedUser);
            localStorage.setItem(
                "genestate_auth",
                JSON.stringify({ user: updatedUser, tokens })
            );
        }
    }, [tokens]);

    return (
        <AuthContext.Provider
            value={{ user, tokens, loading, login, signup, logout, refreshUser }}
        >
            {children}
        </AuthContext.Provider>
    );
}
