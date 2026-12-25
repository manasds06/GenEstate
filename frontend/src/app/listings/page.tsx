"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import { ApiError, fetchListings, deleteListing, ListingSummary } from "@/lib/api";

export default function ListingsPage() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    const [listings, setListings] = useState<ListingSummary[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    // Auth guard
    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/login");
        }
    }, [authLoading, user, router]);

    useEffect(() => {
        if (!user) return;
        fetchListings()
            .then(setListings)
            .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load listings."))
            .finally(() => setLoading(false));
        // Reload for a different account, not whenever the user object is refreshed.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this saved listing?")) return;
        setDeletingId(id);
        try {
            await deleteListing(id);
            setListings((prev) => prev.filter((l) => l.id !== id));
        } catch {
            setError("Failed to delete listing.");
        } finally {
            setDeletingId(null);
        }
    };

    const formatPrice = (val: number) =>
        val.toLocaleString("en-US");

    const formatDate = (iso: string) => {
        const d = new Date(iso);
        return d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "numeric",
            minute: "2-digit",
        });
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
            {/* Background effects */}
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#182136] via-[var(--color-midnight)] to-[var(--color-midnight)] opacity-40" />
            <div className="fixed inset-0 pointer-events-none z-0 mix-blend-overlay opacity-[0.03] bg-grain-overlay" />

            <Navbar variant="app" />

            <main className="max-w-7xl mx-auto px-6 relative z-10 pt-32 pb-20">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end border-b border-white/10 pb-10 mb-12">
                    <div>
                        <div className="flex items-center gap-4 mb-4">
                            <span className="h-px w-8 bg-[var(--color-gold)]" />
                            <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                                Your Portfolio
                            </span>
                        </div>
                        <h1 className="text-5xl md:text-6xl font-serif font-thin text-[var(--color-cream)]">
                            SAVED{" "}
                            <span className="italic text-[var(--color-cream-muted)]">
                                LISTINGS.
                            </span>
                        </h1>
                        <p className="text-[var(--color-cream-muted)] font-light mt-3 text-sm">
                            {listings.length} saved generation{listings.length !== 1 ? "s" : ""}
                        </p>
                    </div>
                    <Link
                        href="/generate"
                        className="mt-6 md:mt-0 inline-flex items-center gap-3 px-8 py-3.5 bg-[var(--color-gold)] text-[var(--color-midnight)] text-xs font-bold uppercase tracking-widest hover:bg-white transition-all rounded-sm"
                    >
                        <span className="material-symbols-outlined text-sm">
                            add
                        </span>
                        New Generation
                    </Link>
                </div>

                {/* Error */}
                {error && (
                    <div className="mb-8 p-4 border border-red-500/30 bg-red-500/10 rounded-sm text-red-400 text-sm">
                        {error}
                    </div>
                )}

                {/* Loading */}
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-32 gap-6">
                        <span className="material-symbols-outlined text-5xl text-[var(--color-gold)] animate-spin">
                            progress_activity
                        </span>
                        <p className="text-[var(--color-cream-muted)] font-light">
                            Loading your listings...
                        </p>
                    </div>
                ) : listings.length === 0 ? (
                    /* Empty state */
                    <div className="flex flex-col items-center justify-center py-32 gap-8">
                        <div className="w-24 h-24 rounded-full bg-[var(--color-gold)]/10 flex items-center justify-center">
                            <span className="material-symbols-outlined text-4xl text-[var(--color-gold)]">
                                description
                            </span>
                        </div>
                        <div className="text-center">
                            <h3 className="font-serif text-2xl text-[var(--color-cream)] mb-2">
                                No saved listings yet
                            </h3>
                            <p className="text-[var(--color-cream-muted)] font-light text-sm max-w-md">
                                Generate a listing and click &quot;Save&quot; to keep it here for future reference.
                            </p>
                        </div>
                        <Link
                            href="/generate"
                            className="inline-flex items-center gap-3 px-8 py-3 border border-[var(--color-gold)]/40 text-[var(--color-gold)] text-xs font-bold uppercase tracking-widest hover:bg-[var(--color-gold)] hover:text-[var(--color-midnight)] transition-all rounded-sm"
                        >
                            <span className="material-symbols-outlined text-sm">
                                auto_awesome
                            </span>
                            Create Your First
                        </Link>
                    </div>
                ) : (
                    /* Listings grid */
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {listings.map((listing) => (
                            <div
                                key={listing.id}
                                className="group bg-[#111620] border border-white/5 rounded-sm overflow-hidden hover:border-[var(--color-gold)]/30 transition-all duration-300 hover:shadow-xl hover:shadow-[var(--color-gold)]/5"
                            >
                                {/* Card header */}
                                <div className="p-6 border-b border-white/5">
                                    <div className="flex justify-between items-start">
                                        <div className="flex-1 mr-4">
                                            <h3 className="font-serif text-lg text-[var(--color-cream)] leading-tight mb-2 group-hover:text-[var(--color-gold)] transition-colors">
                                                {listing.address.split(",")[0]}
                                            </h3>
                                            <p className="text-xs text-[var(--color-cream-muted)] font-light">
                                                {listing.address.split(",").slice(1).join(",").trim()}
                                            </p>
                                        </div>
                                        {listing.style && (
                                            <span className="text-[9px] uppercase tracking-widest text-[var(--color-gold)] bg-[var(--color-gold)]/10 px-3 py-1 rounded-sm whitespace-nowrap">
                                                {listing.style}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Stats row */}
                                <div className="grid grid-cols-3 divide-x divide-white/5 border-b border-white/5">
                                    <div className="p-4 text-center">
                                        <p className="text-[8px] uppercase tracking-widest text-[var(--color-cream-muted)] mb-1">
                                            Price
                                        </p>
                                        <p className="font-serif text-sm text-[var(--color-cream)]">
                                            ${formatPrice(listing.price)}
                                        </p>
                                    </div>
                                    <div className="p-4 text-center">
                                        <p className="text-[8px] uppercase tracking-widest text-[var(--color-cream-muted)] mb-1">
                                            Bed / Bath
                                        </p>
                                        <p className="font-serif text-sm text-[var(--color-cream)]">
                                            {listing.bedrooms} / {listing.bathrooms}
                                        </p>
                                    </div>
                                    <div className="p-4 text-center">
                                        <p className="text-[8px] uppercase tracking-widest text-[var(--color-cream-muted)] mb-1">
                                            Sq Ft
                                        </p>
                                        <p className="font-serif text-sm text-[var(--color-cream)]">
                                            {formatPrice(listing.sqft)}
                                        </p>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="p-4 flex justify-between items-center">
                                    <span className="text-[10px] text-[var(--color-cream-muted)] font-light">
                                        {formatDate(listing.created_at)}
                                    </span>
                                    <div className="flex items-center gap-3">
                                        <Link
                                            href={`/listings/${listing.id}`}
                                            className="text-[var(--color-gold)] hover:text-white transition-colors"
                                            title="View listing"
                                        >
                                            <span className="material-symbols-outlined text-lg">
                                                open_in_new
                                            </span>
                                        </Link>
                                        <button
                                            onClick={() => handleDelete(listing.id)}
                                            disabled={deletingId === listing.id}
                                            className="text-[var(--color-cream-muted)] hover:text-red-400 transition-colors disabled:opacity-50"
                                            title="Delete listing"
                                        >
                                            <span className="material-symbols-outlined text-lg">
                                                {deletingId === listing.id ? "progress_activity" : "delete"}
                                            </span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
