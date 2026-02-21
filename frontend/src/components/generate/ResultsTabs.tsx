"use client";

import { ListingOutput } from "@/types/listing";
import { shortAddress, cityFromAddress } from "@/lib/address";

// =============================================================================
// TYPES
// =============================================================================

type TabKey = "mls" | "instagram" | "email" | "keypoints" | "photos";

interface StagedPhoto {
    original_url: string;
    staged_url: string;
    style: string;
    room_type: string;
    status: string;
}

interface ResultsTabsProps {
    result: ListingOutput;
    activeTab: TabKey;
    onTabChange: (tab: TabKey) => void;
    address: string;
    price: string;
    sqft: string;
    bedrooms: string;
    bathrooms: string;
    formatPrice: (val: string | number) => string;
    stagingPhotos: StagedPhoto[];
    loading: boolean;
    /** Tab definitions */
    tabs: { key: TabKey; label: string; icon: string }[];
    /** Clipboard */
    copied: boolean;
    onCopy: (text: string) => void;
    /** Save */
    saving: boolean;
    saved: boolean;
    onSave: () => void;
    /** Tab content for copy */
    getTabContent: () => string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function ResultsTabs({
    result,
    activeTab,
    onTabChange,
    address,
    price,
    sqft,
    bedrooms,
    bathrooms,
    formatPrice,
    stagingPhotos,
    loading,
    tabs,
    copied,
    onCopy,
    saving,
    saved,
    onSave,
    getTabContent,
}: ResultsTabsProps) {
    const hasStagedPhotos = stagingPhotos.some((p) => p.status === "done");

    return (
        <section className="pb-40 pt-20">
            <div className="glass-card max-w-6xl mx-auto rounded-xl overflow-hidden relative border border-white/5 shadow-2xl">
                {/* Tab bar */}
                <div className="sticky top-0 z-30 bg-[#0f141e]/95 backdrop-blur-md border-b border-white/5 px-8 lg:px-12 py-6 flex justify-between items-center">
                    <div className="flex gap-4 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
                        {tabs.map((tab) => (
                            <button
                                key={tab.key}
                                onClick={() => onTabChange(tab.key)}
                                className={`flex items-center gap-2 text-xs uppercase tracking-widest font-medium transition-all ${activeTab === tab.key ? "tab-active" : "tab-inactive"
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
                            onClick={() => onCopy(getTabContent())}
                            className="text-[var(--color-gold)] hover:text-white transition-colors"
                            title={copied ? "Copied!" : "Copy to clipboard"}
                        >
                            <span className="material-symbols-outlined">
                                {copied ? "check" : "content_copy"}
                            </span>
                        </button>
                        <button className="text-[var(--color-gold)] hover:text-white transition-colors">
                            <span className="material-symbols-outlined">download</span>
                        </button>
                        <button className="text-[var(--color-gold)] hover:text-white transition-colors">
                            <span className="material-symbols-outlined">share</span>
                        </button>
                        <button
                            disabled={saving || saved}
                            onClick={onSave}
                            className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest px-4 py-2 rounded-sm transition-all ${saved
                                ? "bg-green-500/20 text-green-400 border border-green-500/30"
                                : "bg-[var(--color-gold)] text-[var(--color-midnight)] hover:bg-white"
                                } disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                            <span className="material-symbols-outlined text-sm">
                                {saved ? "check_circle" : saving ? "progress_activity" : "bookmark"}
                            </span>
                            {saved ? "Saved" : saving ? "Saving..." : "Save"}
                        </button>
                    </div>
                </div>

                {/* Content area */}
                <div className="p-8 lg:p-20 bg-[#0f141e]">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-32 gap-6">
                            <span className="material-symbols-outlined text-6xl text-[var(--color-gold)] animate-spin">
                                progress_activity
                            </span>
                            <p className="text-[var(--color-cream-muted)] font-light text-lg">
                                Crafting your content...
                            </p>
                            <p className="text-[var(--color-cream-muted)]/50 text-sm">
                                This may take 10-15 seconds
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* MLS Tab */}
                            {activeTab === "mls" && (
                                <div>
                                    <div className="flex flex-col md:flex-row justify-between items-end border-b border-white/10 pb-12 mb-16">
                                        <div>
                                            <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-2">
                                                MLS Listing
                                            </span>
                                            <h3 className="text-5xl font-serif italic font-light text-[var(--color-cream)]">
                                                {shortAddress(address)}
                                            </h3>
                                        </div>
                                        <div className="text-right mt-6 md:mt-0">
                                            <div className="text-[var(--color-cream-muted)] font-light text-sm font-serif">
                                                {cityFromAddress(address)}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
                                        <div className="lg:col-span-7">
                                            <div className="columns-1 md:columns-2 gap-10 space-y-10 text-[var(--color-cream-muted)]/80 font-light leading-relaxed">
                                                {result.mls_description
                                                    .split("\n\n")
                                                    .filter(Boolean)
                                                    .map((para, i) => (
                                                        <p
                                                            key={i}
                                                            className={`text-justify ${i === 0 ? "drop-cap" : ""}`}
                                                        >
                                                            {para}
                                                        </p>
                                                    ))}
                                            </div>
                                        </div>
                                        <div className="lg:col-span-5 space-y-10">
                                            <div className="aspect-[3/4] overflow-hidden rounded-sm relative group border border-white/10 bg-[#111620]">
                                                <img
                                                    alt="Feature Image"
                                                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105 opacity-80"
                                                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDucxV3SiSi3OKdQhCDpiIOxPehnssWXMHvaAWYQfCc9jfJzfUNhQj_w9hfsvOBugLO2zq-T-v90ok-ZcEGu1tvwUul6HTRbwMHQDBBCWnQqDjf-_wYrG3c8Q9fsilES-VNubjW0UfVrAfhCfK_Ibm9-t1niNrO9570so6RE8gKyncsgiFT21CEpgZ8czani0Mz65lA4arzGC1jH8KrBahRhs9jqoLTqbcuqBMYBptH14YVVAb2MGuU1sdrD3KfKVKGeHR7esu82hzA"
                                                />
                                                <div className="absolute inset-0 ring-1 ring-inset ring-white/10" />
                                            </div>
                                            <div className="bg-[#111620] p-8 border border-white/5 backdrop-blur-sm shadow-xl">
                                                <span className="text-[9px] uppercase tracking-widest font-bold text-[var(--color-gold)] block mb-6">
                                                    Property Details
                                                </span>
                                                <div className="grid grid-cols-2 gap-y-6">
                                                    <div>
                                                        <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">Price</p>
                                                        <p className="font-serif text-xl text-[var(--color-cream)]">${formatPrice(price)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">Sq Ft</p>
                                                        <p className="font-serif text-xl text-[var(--color-cream)] italic">{formatPrice(sqft)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">Bedrooms</p>
                                                        <p className="font-serif text-xl text-[var(--color-cream)]">{bedrooms}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">Bathrooms</p>
                                                        <p className="font-serif text-xl text-[var(--color-cream)]">{bathrooms}</p>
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
                                            {shortAddress(address)}
                                        </h3>
                                    </div>
                                    <div className="text-[var(--color-cream-muted)] font-light leading-relaxed text-lg whitespace-pre-wrap">
                                        {result.instagram_caption}
                                    </div>
                                </div>
                            )}

                            {/* Email Tab */}
                            {activeTab === "email" && (
                                <div className="max-w-2xl mx-auto">
                                    <div className="border-b border-white/10 pb-12 mb-12">
                                        <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-2">
                                            Email Subject Line
                                        </span>
                                        <h3 className="text-4xl font-serif italic font-light text-[var(--color-cream)]">
                                            {result.email_subject_line}
                                        </h3>
                                    </div>
                                    <div>
                                        <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-4">
                                            Email Body
                                        </span>
                                        <div className="text-[var(--color-cream-muted)] font-light leading-relaxed text-lg whitespace-pre-wrap">
                                            {result.email_body}
                                        </div>
                                    </div>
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
                                            {shortAddress(address)}
                                        </h3>
                                    </div>
                                    <ul className="space-y-6">
                                        {result.key_selling_points.map((point, i) => (
                                            <li
                                                key={i}
                                                className="flex items-start gap-4 text-[var(--color-cream-muted)] font-light leading-relaxed text-lg"
                                            >
                                                <span className="material-symbols-outlined text-[var(--color-gold)] mt-1 text-sm">
                                                    verified
                                                </span>
                                                {point}
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {/* Staged Photos Tab */}
                            {activeTab === "photos" && hasStagedPhotos && (
                                <div className="max-w-4xl mx-auto">
                                    <div className="border-b border-white/10 pb-12 mb-16">
                                        <span className="text-[9px] uppercase tracking-[0.5em] font-medium text-[var(--color-gold)] block mb-2">
                                            Virtual Staging
                                        </span>
                                        <h3 className="text-5xl font-serif italic font-light text-[var(--color-cream)]">
                                            {shortAddress(address)}
                                        </h3>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                        {stagingPhotos.filter(p => p.status === "done").map((photo, i) => (
                                            <div key={i} className="space-y-3">
                                                <div className="relative rounded-xl overflow-hidden border border-white/10 group">
                                                    <img
                                                        src={photo.staged_url}
                                                        alt={`Staged ${photo.room_type}`}
                                                        className="w-full aspect-[4/3] object-cover"
                                                    />
                                                    <div className="absolute top-3 left-3 flex items-center gap-2">
                                                        <span className="bg-[var(--color-gold)]/90 backdrop-blur-sm px-3 py-1 rounded text-[10px] font-bold uppercase tracking-wider text-[var(--color-midnight)]">
                                                            {photo.room_type}
                                                        </span>
                                                        <span className="bg-black/60 backdrop-blur-sm px-3 py-1 rounded text-[10px] uppercase tracking-wider text-[var(--color-cream)]">
                                                            {photo.style}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <div className="w-12 h-9 rounded border border-white/10 overflow-hidden">
                                                        <img src={photo.original_url} alt="Original" className="w-full h-full object-cover opacity-60" />
                                                    </div>
                                                    <span className="text-[10px] uppercase tracking-wider text-[var(--color-cream-muted)]">Before → After</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </section>
    );
}
