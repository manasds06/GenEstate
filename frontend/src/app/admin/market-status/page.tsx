"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import {
    ApiError,
    fetchMarketStatus,
    refreshMarketData,
    MarketDataStatus,
} from "@/lib/api";

// =============================================================================
// SOURCE METADATA
// =============================================================================

interface SourceMeta {
    key: "bank_of_canada" | "crea" | "trreb";
    label: string;
    description: string;
    icon: string;
    accentColor: string;
}

const SOURCES: SourceMeta[] = [
    {
        key: "bank_of_canada",
        label: "Bank of Canada",
        description: "Mortgage & overnight rates via the Valet API",
        icon: "account_balance",
        accentColor: "var(--color-gold)",
    },
    {
        key: "crea",
        label: "CREA Stats",
        description: "National housing statistics & MLS® HPI data",
        icon: "analytics",
        accentColor: "#60a5fa",
    },
    {
        key: "trreb",
        label: "TRREB MarketWatch",
        description: "GTA regional breakdowns & area reports",
        icon: "location_city",
        accentColor: "#a78bfa",
    },
];

// =============================================================================
// PAGE
// =============================================================================

export default function MarketDataPage() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    const [status, setStatus] = useState<MarketDataStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadedAt, setLoadedAt] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [lastRefreshResult, setLastRefreshResult] = useState<Record<
        string,
        { status: string; chunks?: number }
    > | null>(null);

    // Auth guard
    useEffect(() => {
        if (!authLoading && !user) router.push("/login");
    }, [authLoading, user, router]);

    const loadStatus = useCallback(
        () =>
            fetchMarketStatus()
                .then((data) => {
                    setStatus(data);
                    setLoadedAt(Date.now());
                    setError(null);
                })
                .catch((err) => setError(err instanceof ApiError ? err.message : "Unable to load the data sources."))
                .finally(() => setLoading(false)),
        [],
    );

    useEffect(() => {
        if (user) loadStatus();
    }, [user, loadStatus]);

    // Force refresh handler
    const handleRefresh = async () => {
        setRefreshing(true);
        setLastRefreshResult(null);
        try {
            const result = await refreshMarketData();
            setLastRefreshResult(result.results);
            await loadStatus();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Refresh failed. Check the server logs.");
        } finally {
            setRefreshing(false);
        }
    };

    // Helpers
    const timeAgo = (iso: string | null): string => {
        if (!iso) return "Never";
        const diff = loadedAt - new Date(iso).getTime();
        const mins = Math.floor(diff / 60_000);
        if (mins < 1) return "Just now";
        if (mins < 60) return `${mins}m ago`;
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
        return `${Math.floor(hrs / 24)}d ago`;
    };

    if (authLoading || !user) {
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
            {/* Background */}
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#182136] via-[var(--color-midnight)] to-[var(--color-midnight)] opacity-40" />
            <div className="fixed inset-0 pointer-events-none z-0 mix-blend-overlay opacity-[0.03] bg-grain-overlay" />

            <Navbar variant="app" />

            <main className="max-w-4xl mx-auto px-6 relative z-10 pt-32 pb-20">
                {/* Header */}
                <div className="mb-16 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
                    <div>
                        <div className="flex items-center gap-4 mb-4">
                            <span className="h-px w-8 bg-[var(--color-gold)]" />
                            <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                                Market Intelligence
                            </span>
                        </div>
                        <h1 className="text-4xl md:text-5xl font-serif font-thin text-[var(--color-cream)]">
                            Live Data Sources
                        </h1>
                        <p className="mt-3 text-sm text-[var(--color-cream-muted)] max-w-md font-light leading-relaxed">
                            Market data that listing descriptions may quote.
                            Sources that are switched off are not shown.
                        </p>
                    </div>

                    {/* Refresh button */}
                    <button
                        onClick={handleRefresh}
                        disabled={refreshing || loading || !status}
                        className="btn-gold px-6 py-3 rounded-sm text-xs uppercase tracking-[0.2em] font-bold flex items-center gap-3 disabled:opacity-40 disabled:cursor-not-allowed self-start md:self-auto"
                    >
                        <span
                            className={`material-symbols-outlined text-base ${refreshing ? "animate-spin" : ""
                                }`}
                        >
                            {refreshing ? "progress_activity" : "refresh"}
                        </span>
                        {refreshing ? "Refreshing…" : "Force Refresh"}
                    </button>
                </div>

                {/* Error banner */}
                {error && (
                    <div className="mb-8 bg-red-900/20 border border-red-500/20 rounded-sm px-6 py-4 flex items-center gap-4">
                        <span className="material-symbols-outlined text-red-400">
                            error
                        </span>
                        <p className="text-sm text-red-300">{error}</p>
                    </div>
                )}

                {/* Refresh result banner */}
                {lastRefreshResult && (
                    <div className="mb-8 bg-emerald-900/20 border border-emerald-500/20 rounded-sm px-6 py-4 flex items-center gap-4">
                        <span className="material-symbols-outlined text-emerald-400">
                            check_circle
                        </span>
                        <div>
                            <p className="text-sm text-emerald-300 font-semibold">
                                Refresh complete
                            </p>
                            <p className="text-xs text-emerald-300/70 mt-0.5">
                                {Object.entries(lastRefreshResult)
                                    .map(
                                        ([k, v]) =>
                                            `${k}: ${v.status}${v.chunks ? ` (${v.chunks} chunks)` : ""}`
                                    )
                                    .join(" · ")}
                            </p>
                        </div>
                    </div>
                )}

                {/* Loading skeleton */}
                {loading && !status ? (
                    <div className="space-y-6">
                        {[1, 2, 3].map((i) => (
                            <div
                                key={i}
                                className="bg-[#111620] border border-white/5 rounded-sm p-8 animate-pulse"
                            >
                                <div className="h-5 w-48 bg-white/5 rounded mb-4" />
                                <div className="h-3 w-72 bg-white/5 rounded mb-6" />
                                <div className="flex gap-8">
                                    <div className="h-4 w-20 bg-white/5 rounded" />
                                    <div className="h-4 w-20 bg-white/5 rounded" />
                                    <div className="h-4 w-20 bg-white/5 rounded" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : status ? (
                    <div className="space-y-6">
                        {SOURCES.map((src) => {
                            const s = status.sources[src.key];
                            if (!s?.enabled) return null;

                            const fresh = !s.stale && s.last_refresh !== null;
                            const never = s.last_refresh === null;

                            return (
                                <div
                                    key={src.key}
                                    className="bg-[#111620] border border-white/5 rounded-sm overflow-hidden transition-all hover:border-white/10"
                                >
                                    {/* Card header */}
                                    <div className="px-8 py-6 flex items-center justify-between">
                                        <div className="flex items-center gap-5">
                                            <div
                                                className="w-11 h-11 rounded-full flex items-center justify-center border"
                                                style={{
                                                    borderColor: `${src.accentColor}33`,
                                                    backgroundColor: `${src.accentColor}10`,
                                                }}
                                            >
                                                <span
                                                    className="material-symbols-outlined text-xl"
                                                    style={{
                                                        color: src.accentColor,
                                                    }}
                                                >
                                                    {src.icon}
                                                </span>
                                            </div>
                                            <div>
                                                <h3 className="text-[var(--color-cream)] font-semibold text-sm">
                                                    {src.label}
                                                </h3>
                                                <p className="text-[11px] text-[var(--color-cream-muted)] mt-0.5">
                                                    {src.description}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Status badge */}
                                        <div
                                            className={`flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold px-3 py-1.5 rounded-sm border ${never
                                                    ? "text-zinc-500 bg-zinc-500/5 border-zinc-500/10"
                                                    : fresh
                                                        ? "text-emerald-400 bg-emerald-500/5 border-emerald-500/10"
                                                        : "text-amber-400 bg-amber-500/5 border-amber-500/10"
                                                }`}
                                        >
                                            <span
                                                className={`w-1.5 h-1.5 rounded-full ${never
                                                        ? "bg-zinc-500"
                                                        : fresh
                                                            ? "bg-emerald-400"
                                                            : "bg-amber-400 animate-pulse"
                                                    }`}
                                            />
                                            {never
                                                ? "No Data"
                                                : fresh
                                                    ? "Fresh"
                                                    : "Stale"}
                                        </div>
                                    </div>

                                    {/* Stats row */}
                                    <div className="border-t border-white/5 px-8 py-5 grid grid-cols-3 gap-6">
                                        {/* Last refresh */}
                                        <div>
                                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-1.5">
                                                Last Refresh
                                            </p>
                                            <p className="text-sm text-[var(--color-cream)] font-medium">
                                                {never
                                                    ? "—"
                                                    : timeAgo(s.last_refresh)}
                                            </p>
                                            {s.last_refresh && (
                                                <p className="text-[10px] text-[var(--color-cream-muted)] mt-0.5 font-mono">
                                                    {new Date(
                                                        s.last_refresh
                                                    ).toLocaleDateString(
                                                        "en-US",
                                                        {
                                                            month: "short",
                                                            day: "numeric",
                                                            hour: "2-digit",
                                                            minute: "2-digit",
                                                        }
                                                    )}
                                                </p>
                                            )}
                                        </div>

                                        {/* Chunks */}
                                        <div>
                                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-1.5">
                                                Knowledge Chunks
                                            </p>
                                            <div className="flex items-baseline gap-2">
                                                <p
                                                    className="text-2xl font-serif"
                                                    style={{
                                                        color:
                                                            s.chunks > 0
                                                                ? src.accentColor
                                                                : "var(--color-cream-muted)",
                                                    }}
                                                >
                                                    {s.chunks}
                                                </p>
                                                <span className="text-[10px] text-[var(--color-cream-muted)]">
                                                    embedded
                                                </span>
                                            </div>
                                        </div>

                                        {/* Data quality */}
                                        <div>
                                            <p className="text-[9px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-1.5">
                                                Data Quality
                                            </p>
                                            <div className="flex items-center gap-2 mt-1">
                                                {never ? (
                                                    <div className="flex gap-1">
                                                        {[1, 2, 3, 4, 5].map(
                                                            (d) => (
                                                                <div
                                                                    key={d}
                                                                    className="w-5 h-1.5 rounded-full bg-white/5"
                                                                />
                                                            )
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="flex gap-1">
                                                        {[1, 2, 3, 4, 5].map(
                                                            (d) => (
                                                                <div
                                                                    key={d}
                                                                    className="w-5 h-1.5 rounded-full transition-colors"
                                                                    style={{
                                                                        backgroundColor:
                                                                            d <=
                                                                                Math.min(
                                                                                    5,
                                                                                    Math.max(
                                                                                        1,
                                                                                        Math.ceil(
                                                                                            s.chunks /
                                                                                            2
                                                                                        )
                                                                                    )
                                                                                )
                                                                                ? src.accentColor
                                                                                : "rgba(255,255,255,0.05)",
                                                                    }}
                                                                />
                                                            )
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {/* Summary footer */}
                        <div className="mt-12 text-center">
                            <p className="text-[10px] uppercase tracking-[0.3em] text-[var(--color-cream-muted)] opacity-50">
                                Data feeds into the RAG knowledge base for
                                context-aware listing generation
                            </p>
                        </div>
                    </div>
                ) : null}
            </main>
        </div>
    );
}
