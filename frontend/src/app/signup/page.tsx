"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";

export default function SignupPage() {
    const { signup } = useAuth();
    const router = useRouter();
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [confirmationSent, setConfirmationSent] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        if (password !== confirm) {
            setError("Passwords do not match.");
            return;
        }

        if (password.length < 6) {
            setError("Password must be at least 6 characters.");
            return;
        }

        setLoading(true);

        try {
            await signup(email, password, fullName || undefined);
            // If we reach here, signup returned tokens → logged in
            router.push("/generate");
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Signup failed";
            // Check if the error message indicates email confirmation needed
            if (msg.includes("check your email") || msg.includes("confirmation")) {
                setConfirmationSent(true);
            } else {
                setError(msg);
            }
        } finally {
            setLoading(false);
        }
    };

    // Show email confirmation screen
    if (confirmationSent) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)] relative overflow-hidden">
                <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-[var(--color-gold)]/5 rounded-full blur-[120px] pointer-events-none" />
                <div className="relative z-10 w-full max-w-md px-6 text-center">
                    <div className="bg-[var(--color-midnight-card)] border border-[var(--color-border-dark)] p-10 shadow-2xl">
                        <span className="material-symbols-outlined text-[var(--color-gold)] text-5xl mb-6">
                            mark_email_read
                        </span>
                        <h2 className="font-serif text-2xl text-[var(--color-cream)] mb-3">
                            Check Your Email
                        </h2>
                        <p className="text-[var(--color-cream-muted)] text-sm leading-relaxed mb-8">
                            We&apos;ve sent a confirmation link to <strong className="text-[var(--color-cream)]">{email}</strong>.
                            Click the link to verify your account, then log in.
                        </p>
                        <Link
                            href="/login"
                            className="inline-block w-full py-3.5 bg-[var(--color-gold)] text-[var(--color-midnight)] text-xs font-bold uppercase tracking-widest hover:bg-white transition-all text-center"
                        >
                            Go to Login
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)] relative overflow-hidden">
            {/* Background effects */}
            <div className="absolute top-[-10%] left-[-5%] w-[600px] h-[600px] bg-[var(--color-gold)]/5 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-[-10%] right-[-5%] w-[400px] h-[400px] bg-blue-900/10 rounded-full blur-[100px] pointer-events-none" />

            <div className="relative z-10 w-full max-w-md px-6">
                {/* Logo */}
                <div className="text-center mb-12">
                    <Link href="/">
                        <span className="font-serif text-3xl font-bold tracking-tight text-[var(--color-cream)]">
                            GenEstate.
                        </span>
                    </Link>
                    <p className="text-[var(--color-cream-muted)] text-sm mt-3 font-light">
                        Create your account. 50 free credits included.
                    </p>
                </div>

                {/* Form card */}
                <div className="bg-[var(--color-midnight-card)] border border-[var(--color-border-dark)] p-8 shadow-2xl">
                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)]">
                                Full Name
                            </label>
                            <input
                                type="text"
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                className="w-full bg-[var(--color-midnight)] border border-[var(--color-border-dark)] text-[var(--color-cream)] py-3 px-4 rounded-sm focus:border-[var(--color-gold)] focus:outline-none focus:ring-0 text-sm transition-colors"
                                placeholder="Sarah Jenkins"
                            />
                        </div>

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
                                placeholder="Min. 6 characters"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)]">
                                Confirm Password
                            </label>
                            <input
                                type="password"
                                required
                                value={confirm}
                                onChange={(e) => setConfirm(e.target.value)}
                                className="w-full bg-[var(--color-midnight)] border border-[var(--color-border-dark)] text-[var(--color-cream)] py-3 px-4 rounded-sm focus:border-[var(--color-gold)] focus:outline-none focus:ring-0 text-sm transition-colors"
                                placeholder="••••••••"
                            />
                        </div>

                        {error && (
                            <div className="p-3 border border-red-500/30 bg-red-500/10 rounded-sm text-red-400 text-xs">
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
                                    Creating account...
                                </>
                            ) : (
                                "Create Account"
                            )}
                        </button>
                    </form>

                    <div className="mt-8 pt-6 border-t border-[var(--color-border-dark)] text-center">
                        <p className="text-[var(--color-cream-muted)] text-sm font-light">
                            Already have an account?{" "}
                            <Link
                                href="/login"
                                className="text-[var(--color-gold)] hover:text-white transition-colors font-medium"
                            >
                                Sign in
                            </Link>
                        </p>
                    </div>
                </div>

                {/* Free credits badge */}
                <div className="mt-8 text-center">
                    <div className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--color-gold)]/10 border border-[var(--color-gold)]/20 rounded-sm">
                        <span className="material-symbols-outlined text-[var(--color-gold)] text-sm">
                            stars
                        </span>
                        <span className="text-xs text-[var(--color-gold)] font-medium">
                            50 free generation credits included
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
