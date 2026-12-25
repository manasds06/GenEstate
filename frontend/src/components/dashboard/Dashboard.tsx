"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import { ApiError, fetchDashboardStats, DashboardStats } from "@/lib/api";

export default function Dashboard() {
    const { user } = useAuth();
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!user) return;
        fetchDashboardStats()
            .then(setStats)
            .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load dashboard."))
            .finally(() => setLoading(false));
        // Reload for a different account, not whenever the user object is refreshed.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const formatPrice = (val: number) => val.toLocaleString("en-US");

    const formatDate = (iso: string) => {
        const d = new Date(iso);
        return d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
        });
    };

    const tierLabel = (tier: string) => {
        switch (tier) {
            case "starter": return "Starter";
            case "pro": return "Professional";
            case "agency": return "Agency";
            default: return "Free";
        }
    };

    const creditPercent = stats
        ? Math.min(100, Math.round((stats.credits_remaining / (stats.credits_remaining + stats.credits_used || 1)) * 100))
        : 0;

    if (error) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-[var(--color-midnight)]">
                <Navbar variant="app" />
                <p role="alert" className="text-red-400">{error}</p>
                <button onClick={() => window.location.reload()} className="btn-gold px-6 py-3 rounded-sm text-xs uppercase tracking-widest font-bold">
                    Try again
                </button>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)]">
                <span className="material-symbols-outlined text-4xl text-[var(--color-gold)] animate-spin">
                    progress_activity
                </span>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen">
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#182136] via-[var(--color-midnight)] to-[var(--color-midnight)] opacity-40" />
            <div className="fixed inset-0 pointer-events-none z-0 mix-blend-overlay opacity-[0.03] bg-grain-overlay" />

            <Navbar variant="app" />

            <main className="max-w-7xl mx-auto px-6 relative z-10 pt-32 pb-20">
                {/* Greeting */}
                <div className="mb-16">
                    <div className="flex items-center gap-4 mb-4">
                        <span className="h-px w-8 bg-[var(--color-gold)]" />
                        <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                            Dashboard
                        </span>
                    </div>
                    <h1 className="text-5xl md:text-6xl font-serif font-thin text-[var(--color-cream)]">
                        Welcome back
                        {user?.full_name ? (
                            <>
                                ,{" "}
                                <span className="italic text-[var(--color-cream-muted)]">
                                    {user.full_name.split(" ")[0]}.
                                </span>
                            </>
                        ) : (
                            <span className="italic text-[var(--color-cream-muted)]">.</span>
                        )}
                    </h1>
                </div>

                {/* Stats cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-16">
                    {/* Credits remaining */}
                    <div className="bg-[#111620] border border-white/5 p-8 rounded-sm hover:border-[var(--color-gold)]/20 transition-all">
                        <div className="flex items-center justify-between mb-6">
                            <span className="text-[9px] uppercase tracking-[0.3em] text-[var(--color-cream-muted)]">
                                Credits
                            </span>
                            <span className="material-symbols-outlined text-[var(--color-gold)] text-lg">
                                toll
                            </span>
                        </div>
                        <p className="font-serif text-4xl text-[var(--color-cream)] mb-3">
                            {stats?.credits_remaining ?? 0}
                        </p>
                        <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-gradient-to-r from-[var(--color-gold)] to-amber-400 rounded-full transition-all duration-500"
                                style={{ width: `${creditPercent}%` }}
                            />
                        </div>
                        <p className="text-[10px] text-[var(--color-cream-muted)] mt-2">
                            {stats?.credits_used ?? 0} used
                        </p>
                    </div>

                    {/* Total listings */}
                    <div className="bg-[#111620] border border-white/5 p-8 rounded-sm hover:border-[var(--color-gold)]/20 transition-all">
                        <div className="flex items-center justify-between mb-6">
                            <span className="text-[9px] uppercase tracking-[0.3em] text-[var(--color-cream-muted)]">
                                Saved Listings
                            </span>
                            <span className="material-symbols-outlined text-[var(--color-gold)] text-lg">
                                description
                            </span>
                        </div>
                        <p className="font-serif text-4xl text-[var(--color-cream)]">
                            {stats?.total_listings ?? 0}
                        </p>
                        <Link
                            href="/listings"
                            className="text-[10px] uppercase tracking-widest text-[var(--color-gold)] mt-4 inline-flex items-center gap-1 hover:text-white transition-colors"
                        >
                            View all
                            <span className="material-symbols-outlined text-xs">arrow_forward</span>
                        </Link>
                    </div>

                    {/* Subscription */}
                    <div className="bg-[#111620] border border-white/5 p-8 rounded-sm hover:border-[var(--color-gold)]/20 transition-all">
                        <div className="flex items-center justify-between mb-6">
                            <span className="text-[9px] uppercase tracking-[0.3em] text-[var(--color-cream-muted)]">
                                Plan
                            </span>
                            <span className="material-symbols-outlined text-[var(--color-gold)] text-lg">
                                workspace_premium
                            </span>
                        </div>
                        <p className="font-serif text-2xl text-[var(--color-cream)]">
                            {tierLabel(stats?.subscription_tier ?? "free")}
                        </p>
                        <Link
                            href="/profile"
                            className="text-[10px] uppercase tracking-widest text-[var(--color-gold)] mt-4 inline-flex items-center gap-1 hover:text-white transition-colors"
                        >
                            Manage
                            <span className="material-symbols-outlined text-xs">arrow_forward</span>
                        </Link>
                    </div>

                    {/* Quick action */}
                    <Link
                        href="/generate"
                        className="group bg-gradient-to-br from-[var(--color-gold)]/10 to-transparent border border-[var(--color-gold)]/20 p-8 rounded-sm hover:border-[var(--color-gold)]/40 transition-all flex flex-col justify-between"
                    >
                        <span className="material-symbols-outlined text-[var(--color-gold)] text-3xl mb-6 group-hover:scale-110 transition-transform">
                            auto_awesome
                        </span>
                        <div>
                            <p className="font-serif text-xl text-[var(--color-cream)] mb-1">
                                New Generation
                            </p>
                            <p className="text-[10px] uppercase tracking-widest text-[var(--color-gold)]">
                                Create content →
                            </p>
                        </div>
                    </Link>
                </div>

                {/* Recent listings */}
                <div className="border-t border-white/5 pt-12">
                    <div className="flex justify-between items-center mb-8">
                        <h2 className="text-xl font-serif text-[var(--color-cream)]">
                            Recent Generations
                        </h2>
                        {(stats?.total_listings ?? 0) > 0 && (
                            <Link
                                href="/listings"
                                className="text-[10px] uppercase tracking-widest text-[var(--color-gold)] hover:text-white transition-colors flex items-center gap-1"
                            >
                                View all
                                <span className="material-symbols-outlined text-xs">arrow_forward</span>
                            </Link>
                        )}
                    </div>

                    {stats?.recent_listings && stats.recent_listings.length > 0 ? (
                        <div className="space-y-3">
                            {stats.recent_listings.map((listing) => (
                                <Link
                                    key={listing.id}
                                    href={`/listings/${listing.id}`}
                                    className="group flex items-center justify-between p-5 bg-[#111620] border border-white/5 rounded-sm hover:border-[var(--color-gold)]/20 transition-all"
                                >
                                    <div className="flex items-center gap-5">
                                        <div className="w-10 h-10 rounded-sm bg-[var(--color-gold)]/10 flex items-center justify-center">
                                            <span className="material-symbols-outlined text-[var(--color-gold)] text-sm">
                                                home
                                            </span>
                                        </div>
                                        <div>
                                            <p className="text-sm text-[var(--color-cream)] group-hover:text-[var(--color-gold)] transition-colors">
                                                {listing.address.split(",")[0]}
                                            </p>
                                            <p className="text-[10px] text-[var(--color-cream-muted)]">
                                                ${formatPrice(listing.price)}
                                                {listing.style && ` · ${listing.style}`}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <span className="text-[10px] text-[var(--color-cream-muted)]">
                                            {formatDate(listing.created_at)}
                                        </span>
                                        <span className="material-symbols-outlined text-sm text-[var(--color-cream-muted)] group-hover:text-[var(--color-gold)] transition-colors">
                                            chevron_right
                                        </span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-16">
                            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4">
                                <span className="material-symbols-outlined text-2xl text-[var(--color-cream-muted)]">
                                    description
                                </span>
                            </div>
                            <p className="text-sm text-[var(--color-cream-muted)] font-light mb-4">
                                No listings generated yet.
                            </p>
                            <Link
                                href="/generate"
                                className="inline-flex items-center gap-2 px-6 py-2.5 border border-[var(--color-gold)]/30 text-[var(--color-gold)] text-xs font-bold uppercase tracking-widest hover:bg-[var(--color-gold)] hover:text-[var(--color-midnight)] transition-all rounded-sm"
                            >
                                <span className="material-symbols-outlined text-sm">auto_awesome</span>
                                Create Your First
                            </Link>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
