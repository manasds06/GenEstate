"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";

export default function ProfilePage() {
    const { user, loading, logout } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!loading && !user) {
            router.push("/login");
        }
    }, [loading, user, router]);

    if (loading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)]">
                <span className="material-symbols-outlined text-4xl text-[var(--color-gold)] animate-spin">
                    progress_activity
                </span>
            </div>
        );
    }

    const tierLabel = (tier: string) => {
        switch (tier) {
            case "starter": return "Starter";
            case "pro": return "Professional";
            case "agency": return "Agency";
            default: return "Free";
        }
    };

    const tierColor = (tier: string) => {
        switch (tier) {
            case "agency": return "text-purple-400";
            case "pro": return "text-[var(--color-gold)]";
            case "starter": return "text-emerald-400";
            default: return "text-[var(--color-cream-muted)]";
        }
    };

    const handleLogout = () => {
        logout();
        router.push("/");
    };

    return (
        <div className="relative min-h-screen">
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#182136] via-[var(--color-midnight)] to-[var(--color-midnight)] opacity-40" />
            <div className="fixed inset-0 pointer-events-none z-0 mix-blend-overlay opacity-[0.03] bg-grain-overlay" />

            <Navbar variant="app" />

            <main className="max-w-3xl mx-auto px-6 relative z-10 pt-32 pb-20">
                {/* Header */}
                <div className="mb-16">
                    <div className="flex items-center gap-4 mb-4">
                        <span className="h-px w-8 bg-[var(--color-gold)]" />
                        <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                            Profile
                        </span>
                    </div>
                    <h1 className="text-4xl md:text-5xl font-serif font-thin text-[var(--color-cream)]">
                        Your Account
                    </h1>
                </div>

                {/* Avatar + Overview */}
                <div className="bg-[#111620] border border-white/5 rounded-sm p-8 mb-6 flex items-center gap-6">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[var(--color-gold)]/30 to-[var(--color-gold)]/5 border border-[var(--color-gold)]/20 flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-2xl text-[var(--color-gold)]">
                            person
                        </span>
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-lg font-serif text-[var(--color-cream)] truncate">
                            {user.full_name || "User"}
                        </p>
                        <p className="text-sm text-[var(--color-cream-muted)] truncate">
                            {user.email}
                        </p>
                    </div>
                    <span className={`text-xs font-bold uppercase tracking-widest ${tierColor(user.subscription_tier)} bg-white/5 px-3 py-1.5 rounded-sm border border-white/5`}>
                        {tierLabel(user.subscription_tier)}
                    </span>
                </div>

                {/* Detail sections */}
                <div className="space-y-6">
                    {/* Account info */}
                    <div className="bg-[#111620] border border-white/5 rounded-sm overflow-hidden">
                        <div className="px-8 py-5 border-b border-white/5">
                            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-cream-muted)]">
                                Account Details
                            </h2>
                        </div>
                        <div className="divide-y divide-white/5">
                            <div className="px-8 py-5 flex justify-between items-center">
                                <div>
                                    <p className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)] mb-1">
                                        Full Name
                                    </p>
                                    <p className="text-sm text-[var(--color-cream)]">
                                        {user.full_name || "—"}
                                    </p>
                                </div>
                            </div>
                            <div className="px-8 py-5 flex justify-between items-center">
                                <div>
                                    <p className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)] mb-1">
                                        Email Address
                                    </p>
                                    <p className="text-sm text-[var(--color-cream)]">
                                        {user.email}
                                    </p>
                                </div>
                            </div>
                            <div className="px-8 py-5 flex justify-between items-center">
                                <div>
                                    <p className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)] mb-1">
                                        User ID
                                    </p>
                                    <p className="text-xs text-[var(--color-cream-muted)] font-mono">
                                        {user.id}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Subscription & Credits */}
                    <div className="bg-[#111620] border border-white/5 rounded-sm overflow-hidden">
                        <div className="px-8 py-5 border-b border-white/5">
                            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-cream-muted)]">
                                Subscription & Credits
                            </h2>
                        </div>
                        <div className="divide-y divide-white/5">
                            <div className="px-8 py-5 flex justify-between items-center">
                                <div>
                                    <p className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)] mb-1">
                                        Current Plan
                                    </p>
                                    <p className={`text-sm font-semibold ${tierColor(user.subscription_tier)}`}>
                                        {tierLabel(user.subscription_tier)}
                                    </p>
                                </div>
                                <Link
                                    href="/#pricing"
                                    className="text-[10px] uppercase tracking-widest text-[var(--color-gold)] hover:text-white transition-colors flex items-center gap-1"
                                >
                                    Upgrade
                                    <span className="material-symbols-outlined text-xs">arrow_forward</span>
                                </Link>
                            </div>
                            <div className="px-8 py-5 flex justify-between items-center">
                                <div>
                                    <p className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)] mb-1">
                                        Credit Balance
                                    </p>
                                    <div className="flex items-center gap-3">
                                        <span className="material-symbols-outlined text-[var(--color-gold)] text-lg">
                                            toll
                                        </span>
                                        <span className="text-2xl font-serif text-[var(--color-gold)]">
                                            {user.subscription_tier === "agency" ? "∞" : user.credits}
                                        </span>
                                        {user.subscription_tier === "agency" && (
                                            <span className="text-[10px] uppercase tracking-widest text-purple-400">
                                                Unlimited
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Quick links */}
                    <div className="bg-[#111620] border border-white/5 rounded-sm overflow-hidden">
                        <div className="px-8 py-5 border-b border-white/5">
                            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-cream-muted)]">
                                Quick Actions
                            </h2>
                        </div>
                        <div className="divide-y divide-white/5">
                            <Link
                                href="/generate"
                                className="px-8 py-5 flex justify-between items-center hover:bg-white/[0.02] transition-colors group"
                            >
                                <div className="flex items-center gap-4">
                                    <span className="material-symbols-outlined text-[var(--color-gold)] text-lg">
                                        auto_awesome
                                    </span>
                                    <span className="text-sm text-[var(--color-cream)] group-hover:text-[var(--color-gold)] transition-colors">
                                        Generate New Listing
                                    </span>
                                </div>
                                <span className="material-symbols-outlined text-sm text-[var(--color-cream-muted)] group-hover:text-[var(--color-gold)] transition-colors">
                                    chevron_right
                                </span>
                            </Link>
                            <Link
                                href="/listings"
                                className="px-8 py-5 flex justify-between items-center hover:bg-white/[0.02] transition-colors group"
                            >
                                <div className="flex items-center gap-4">
                                    <span className="material-symbols-outlined text-[var(--color-gold)] text-lg">
                                        description
                                    </span>
                                    <span className="text-sm text-[var(--color-cream)] group-hover:text-[var(--color-gold)] transition-colors">
                                        View Saved Listings
                                    </span>
                                </div>
                                <span className="material-symbols-outlined text-sm text-[var(--color-cream-muted)] group-hover:text-[var(--color-gold)] transition-colors">
                                    chevron_right
                                </span>
                            </Link>
                        </div>
                    </div>

                    {/* Danger zone */}
                    <div className="bg-[#111620] border border-red-900/30 rounded-sm overflow-hidden">
                        <div className="px-8 py-5 border-b border-red-900/20">
                            <h2 className="text-xs font-bold uppercase tracking-[0.2em] text-red-400/60">
                                Session
                            </h2>
                        </div>
                        <div className="px-8 py-5">
                            <button
                                onClick={handleLogout}
                                className="flex items-center gap-3 text-sm text-red-400 hover:text-red-300 transition-colors"
                            >
                                <span className="material-symbols-outlined text-lg">
                                    logout
                                </span>
                                Sign out of your account
                            </button>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
