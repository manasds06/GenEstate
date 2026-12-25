"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export default function LoginPage() {
    const { login } = useAuth();
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);

        try {
            await login(email, password);
            router.push("/generate");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Login failed");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)] relative overflow-hidden">
            {/* Background effects */}
            <div className="absolute top-[-10%] right-[-5%] w-[600px] h-[600px] bg-[var(--color-gold)]/5 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-[-10%] left-[-5%] w-[400px] h-[400px] bg-blue-900/10 rounded-full blur-[100px] pointer-events-none" />

            <div className="relative z-10 w-full max-w-md px-6">
                {/* Logo */}
                <div className="text-center mb-12">
                    <Link href="/">
                        <span className="font-serif text-3xl font-bold tracking-tight text-[var(--color-cream)]">
                            GenEstate.
                        </span>
                    </Link>
                    <p className="text-[var(--color-cream-muted)] text-sm mt-3 font-light">
                        Welcome back. Sign in to continue.
                    </p>
                </div>

                {/* Form card */}
                <div className="bg-[var(--color-midnight-card)] border border-[var(--color-border-dark)] p-8 shadow-2xl">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)]">
                                Email Address
                            </label>
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="w-full bg-[var(--color-midnight)] border border-[var(--color-border-dark)] text-[var(--color-cream)] py-3 px-4 rounded-sm focus:border-[var(--color-gold)] focus:outline-none focus:ring-0 text-sm transition-colors"
                                placeholder="you@agency.com"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)]">
                                Password
                            </label>
                            <input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-[var(--color-midnight)] border border-[var(--color-border-dark)] text-[var(--color-cream)] py-3 px-4 rounded-sm focus:border-[var(--color-gold)] focus:outline-none focus:ring-0 text-sm transition-colors"
                                placeholder="••••••••"
                            />
                        </div>

                        {error && (
                            <div role="alert" className="p-3 border border-red-500/30 bg-red-500/10 rounded-sm text-red-400 text-xs">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-3.5 bg-[var(--color-gold)] text-[var(--color-midnight)] text-xs font-bold uppercase tracking-widest hover:bg-white transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {loading ? (
                                <>
                                    <span className="material-symbols-outlined text-sm animate-spin">
                                        progress_activity
                                    </span>
                                    Signing in...
                                </>
                            ) : (
                                "Sign In"
                            )}
                        </button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-[var(--color-border-dark)] text-center">
                        <p className="text-[var(--color-cream-muted)] text-sm font-light">
                            Don&apos;t have an account?{" "}
                            <Link
                                href="/signup"
                                className="text-[var(--color-gold)] hover:text-white transition-colors font-medium"
                            >
                                Create one
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
