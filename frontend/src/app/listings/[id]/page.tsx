"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import { fetchListing, SavedListing } from "@/lib/api";

type TabKey = "mls" | "instagram" | "email" | "keypoints" | "staging";

export default function ListingDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = use(params);
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();

    const [listing, setListing] = useState<SavedListing | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<TabKey>("mls");
    const [copied, setCopied] = useState(false);

    // Auth guard
    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/login");
        }
    }, [authLoading, user, router]);

    // Load listing
    useEffect(() => {
        if (!user || !id) return;
        loadListing();
    }, [user, id]);

    const loadListing = async () => {
        setLoading(true);
        try {
            const data = await fetchListing(id);
            setListing(data);
        } catch {
            setError("Listing not found.");
        } finally {
            setLoading(false);
        }
    };

    const formatPrice = (val: number) => val.toLocaleString("en-US");

    const shortAddress = (addr: string) => addr.split(",")[0] || addr;

    const cityFromAddress = (addr: string) => {
        const parts = addr.split(",").map((s) => s.trim());
        return parts.length >= 2 ? parts[1] : "";
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const tabs: { key: TabKey; label: string; icon: string }[] = [
        { key: "mls", label: "MLS Listing", icon: "description" },
        { key: "instagram", label: "Instagram", icon: "camera_alt" },
        { key: "email", label: "Email", icon: "mail" },
        { key: "keypoints", label: "Key Points", icon: "verified" },
        ...(listing?.staging_images && listing.staging_images.length > 0
            ? [{ key: "staging" as TabKey, label: "Staging", icon: "photo_library" }]
            : []),
    ];

    const getTabContent = (): string => {
        if (!listing) return "";
        switch (activeTab) {
            case "mls":
                return listing.mls_description;
            case "instagram":
                return listing.instagram_caption;
            case "email":
                return `Subject: ${listing.email_subject_line}\n\n${listing.email_body || ""}`;
            case "keypoints":
                return listing.key_selling_points.map((p) => `• ${p}`).join("\n");
            case "staging":
                return "";
            default:
                return "";
        }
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
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#182136] via-[var(--color-midnight)] to-[var(--color-midnight)] opacity-40" />

            <Navbar variant="app" />

            <main className="max-w-6xl mx-auto px-6 relative z-10 pt-32 pb-20">
                {/* Back link */}
                <Link
                    href="/listings"
                    className="inline-flex items-center gap-2 text-[var(--color-cream-muted)] hover:text-[var(--color-gold)] transition-colors text-xs uppercase tracking-widest mb-8"
                >
                    <span className="material-symbols-outlined text-sm">
                        arrow_back
                    </span>
                    Back to Listings
                </Link>

                {loading ? (
                    <div className="flex flex-col items-center justify-center py-32 gap-6">
                        <span className="material-symbols-outlined text-5xl text-[var(--color-gold)] animate-spin">
                            progress_activity
                        </span>
                    </div>
                ) : error || !listing ? (
                    <div className="flex flex-col items-center justify-center py-32 gap-6">
                        <span className="material-symbols-outlined text-5xl text-red-400">
                            error
                        </span>
                        <p className="text-red-400">{error}</p>
                    </div>
                ) : (
                    <div className="glass-card rounded-xl overflow-hidden border border-white/5 shadow-2xl">
                        {/* Tab bar */}
                        <div className="sticky top-0 z-30 bg-[#0f141e]/95 backdrop-blur-md border-b border-white/5 px-8 lg:px-12 py-6 flex justify-between items-center">
                            <div className="flex gap-4 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.key}
                                        onClick={() => setActiveTab(tab.key)}
                                        className={`flex items-center gap-2 text-xs uppercase tracking-widest font-medium transition-all ${activeTab === tab.key
                                            ? "tab-active"
                                            : "tab-inactive"
                                            }`}
                                    >
                                        <span className="material-symbols-outlined text-base">
                                            {tab.icon}
                                        </span>
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                            <div className="hidden md:flex items-center gap-3">
                                <button
                                    onClick={() =>
                                        copyToClipboard(getTabContent())
                                    }
                                    className="text-[var(--color-gold)] hover:text-white transition-colors"
                                    title={
                                        copied ? "Copied!" : "Copy to clipboard"
                                    }
                                >
                                    <span className="material-symbols-outlined">
                                        {copied ? "check" : "content_copy"}
                                    </span>
                                </button>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="p-8 lg:p-20 bg-[#0f141e]">
                            {/* MLS Tab */}
                            {activeTab === "mls" && (
                                <div>
                                    <div className="flex flex-col md:flex-row justify-between items-end border-b border-white/10 pb-12 mb-16">
                                        <div>
                                            <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-2">
                                                MLS Listing
                                            </span>
                                            <h3 className="text-5xl font-serif italic font-light text-[var(--color-cream)]">
                                                {shortAddress(listing.address)}
                                            </h3>
                                        </div>
                                        <div className="text-right mt-6 md:mt-0">
                                            <div className="text-[var(--color-cream-muted)] font-light text-sm font-serif">
                                                {cityFromAddress(listing.address)}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
                                        <div className="lg:col-span-8">
                                            <div className="columns-1 md:columns-2 gap-10 space-y-10 text-[var(--color-cream-muted)]/80 font-light leading-relaxed">
                                                {listing.mls_description
                                                    .split("\n\n")
                                                    .filter(Boolean)
                                                    .map((para, i) => (
                                                        <p
                                                            key={i}
                                                            className={`text-justify ${i === 0
                                                                ? "drop-cap"
                                                                : ""
                                                                }`}
                                                        >
                                                            {para}
                                                        </p>
                                                    ))}
                                            </div>
                                        </div>
                                        <div className="lg:col-span-4">
                                            <div className="bg-[#111620] p-8 border border-white/5 backdrop-blur-sm shadow-xl">
                                                <span className="text-[9px] uppercase tracking-widest font-bold text-[var(--color-gold)] block mb-6">
                                                    Property Details
                                                </span>
                                                <div className="grid grid-cols-2 gap-y-6">
                                                    <div>
                                                        <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">
                                                            Price
                                                        </p>
                                                        <p className="font-serif text-xl text-[var(--color-cream)]">
                                                            ${formatPrice(listing.price)}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">
                                                            Sq Ft
                                                        </p>
                                                        <p className="font-serif text-xl text-[var(--color-cream)] italic">
                                                            {formatPrice(listing.sqft)}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">
                                                            Bedrooms
                                                        </p>
                                                        <p className="font-serif text-xl text-[var(--color-cream)]">
                                                            {listing.bedrooms}
                                                        </p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">
                                                            Bathrooms
                                                        </p>
                                                        <p className="font-serif text-xl text-[var(--color-cream)]">
                                                            {listing.bathrooms}
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Instagram Tab */}
                            {activeTab === "instagram" && (
                                <div className="max-w-2xl mx-auto">
                                    <div className="border-b border-white/10 pb-12 mb-16">
                                        <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-2">
                                            Instagram Caption
                                        </span>
                                        <h3 className="text-5xl font-serif italic font-light text-[var(--color-cream)]">
                                            {shortAddress(listing.address)}
                                        </h3>
                                    </div>
                                    <div className="text-[var(--color-cream-muted)] font-light leading-relaxed text-lg whitespace-pre-wrap">
                                        {listing.instagram_caption}
                                    </div>
                                </div>
                            )}

                            {activeTab === "email" && (
                                <div className="max-w-2xl mx-auto">
                                    <div className="border-b border-white/10 pb-12 mb-12">
                                        <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-2">
                                            Email Subject Line
                                        </span>
                                        <h3 className="text-4xl font-serif italic font-light text-[var(--color-cream)]">
                                            {listing.email_subject_line}
                                        </h3>
                                    </div>
                                    {listing.email_body && (
                                        <div>
                                            <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-4">
                                                Email Body
                                            </span>
                                            <div className="text-[var(--color-cream-muted)] font-light leading-relaxed text-lg whitespace-pre-wrap">
                                                {listing.email_body}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Key Points Tab */}
                            {activeTab === "keypoints" && (
                                <div className="max-w-2xl mx-auto">
                                    <div className="border-b border-white/10 pb-12 mb-16">
                                        <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-2">
                                            Key Selling Points
                                        </span>
                                        <h3 className="text-5xl font-serif italic font-light text-[var(--color-cream)]">
                                            {shortAddress(listing.address)}
                                        </h3>
                                    </div>
                                    <ul className="space-y-6">
                                        {listing.key_selling_points.map(
                                            (point, i) => (
                                                <li
                                                    key={i}
                                                    className="flex items-start gap-4 text-[var(--color-cream-muted)] font-light leading-relaxed text-lg"
                                                >
                                                    <span className="material-symbols-outlined text-[var(--color-gold)] mt-1 text-sm">
                                                        verified
                                                    </span>
                                                    {point}
                                                </li>
                                            )
                                        )}
                                    </ul>
                                </div>
                            )}

                            {/* Staging Photos Tab */}
                            {activeTab === "staging" && listing.staging_images && listing.staging_images.length > 0 && (
                                <div>
                                    <div className="border-b border-white/10 pb-12 mb-16">
                                        <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-2">
                                            AI-Staged Photos
                                        </span>
                                        <h3 className="text-5xl font-serif italic font-light text-[var(--color-cream)]">
                                            {shortAddress(listing.address)}
                                        </h3>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        {listing.staging_images.map((img, i) => (
                                            <div key={i} className="bg-[#111620] border border-white/5 rounded-lg overflow-hidden">
                                                <div className="relative aspect-video">
                                                    <img
                                                        src={img.staged_url}
                                                        alt={`Staged ${img.room_type}`}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                                <div className="p-4 flex items-center justify-between">
                                                    <div>
                                                        <p className="text-[var(--color-cream)] text-sm font-medium">
                                                            {img.room_type}
                                                        </p>
                                                        <p className="text-[var(--color-cream-muted)] text-xs opacity-60">
                                                            {img.style} style
                                                        </p>
                                                    </div>
                                                    <a
                                                        href={img.staged_url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-[var(--color-gold)] hover:text-white transition-colors"
                                                    >
                                                        <span className="material-symbols-outlined text-sm">open_in_new</span>
                                                    </a>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
