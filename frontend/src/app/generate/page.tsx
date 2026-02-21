"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import {
    ListingInput,
    ListingOutput,
    ListingStyle,
    ListingTone,
    STYLE_LABELS,
    TONE_LABELS,
} from "@/types/listing";
import { generateListing, saveListing, generateStaging, ApiError, SaveListingInput } from "@/lib/api";
import MarketPulse from "@/components/MarketPulse";

type TabKey = "mls" | "instagram" | "email" | "keypoints" | "photos";

const STAGING_STYLES = [
    { value: "modern", label: "Modern", icon: "dashboard", desc: "Clean lines, neutral tones" },
    { value: "minimalist", label: "Minimalist", icon: "filter_none", desc: "Sparse, intentional, calm" },
    { value: "luxury", label: "Luxury", icon: "diamond", desc: "High-end, marble & gold" },
    { value: "scandinavian", label: "Scandinavian", icon: "ac_unit", desc: "Light wood, pastels" },
    { value: "industrial", label: "Industrial", icon: "factory", desc: "Exposed brick, urban loft" },
    { value: "mid_century", label: "Mid-Century", icon: "weekend", desc: "Retro patterns, warm tones" },
    { value: "farmhouse", label: "Farmhouse", icon: "cottage", desc: "Rustic wood, cream tones" },
    { value: "coastal", label: "Coastal", icon: "sailing", desc: "Blue & sand, rattan" },
    { value: "contemporary", label: "Contemporary", icon: "palette", desc: "Current trends, bold art" },
    { value: "traditional", label: "Traditional", icon: "chair", desc: "Classic elegance, rich wood" },
];

export default function GeneratePage() {
    const { user, loading: authLoading, logout, refreshUser } = useAuth();
    const router = useRouter();

    // Auth guard — redirect to login if not authenticated
    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/login");
        }
    }, [authLoading, user, router]);

    // Show nothing while checking auth
    if (authLoading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)]">
                <span className="material-symbols-outlined text-4xl text-[var(--color-gold)] animate-spin">
                    progress_activity
                </span>
            </div>
        );
    }
    /* ---- form state ---- */
    const [address, setAddress] = useState("");
    const [price, setPrice] = useState("");
    const [sqft, setSqft] = useState("");
    const [bedrooms, setBedrooms] = useState("");
    const [bathrooms, setBathrooms] = useState("");
    const [features, setFeatures] = useState<string[]>([]);
    const [featureInput, setFeatureInput] = useState("");
    const [style, setStyle] = useState<ListingStyle>(ListingStyle.LUXURY);
    const [tone, setTone] = useState<ListingTone>(ListingTone.PROFESSIONAL);

    /* ---- result state ---- */
    const [result, setResult] = useState<ListingOutput | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<TabKey>("mls");
    const [copied, setCopied] = useState(false);
    const [saved, setSaved] = useState(false);
    const [saving, setSaving] = useState(false);

    /* ---- staging state ---- */
    interface StagedImage {
        file: File;
        preview: string;
        original_url: string;
        staged_url: string;
        style: string;
        room_type: string;
        status: "idle" | "staging" | "done" | "error";
        error?: string;
    }
    const [stagingPhotos, setStagingPhotos] = useState<StagedImage[]>([]);
    const [stagingStyle, setStagingStyle] = useState("modern");

    /* ---- helpers ---- */
    const addFeature = () => {
        const trimmed = featureInput.trim();
        if (trimmed && !features.includes(trimmed) && features.length < 20) {
            setFeatures([...features, trimmed]);
            setFeatureInput("");
        }
    };

    const removeFeature = (f: string) =>
        setFeatures(features.filter((x) => x !== f));

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            e.preventDefault();
            addFeature();
        }
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    /* ---- extract city from address ---- */
    const cityFromAddress = (addr: string) => {
        const parts = addr.split(",").map((s) => s.trim());
        return parts.length >= 2 ? parts[1] : "";
    };

    const shortAddress = (addr: string) => {
        const parts = addr.split(",").map((s) => s.trim());
        return parts[0] || addr;
    };

    /* ---- format price ---- */
    const formatPrice = (val: string | number) => {
        const num = typeof val === "string" ? parseInt(val) : val;
        if (isNaN(num)) return "";
        return num.toLocaleString("en-US");
    };

    /* ---- submit ---- */
    const handleGenerate = async () => {
        if (!address || !price || !bedrooms || !bathrooms || !sqft) {
            setError("Please fill in all required fields (address, price, bedrooms, bathrooms, sqft).");
            return;
        }

        setLoading(true);
        setError(null);
        setResult(null);
        setSaved(false);

        const input: ListingInput = {
            address,
            price: parseInt(price),
            bedrooms: parseInt(bedrooms),
            bathrooms: parseFloat(bathrooms),
            sqft: parseInt(sqft),
            features: features.length > 0 ? features : undefined,
            style,
            tone,
        };

        try {
            const output = await generateListing(input);
            setResult(output);
            setActiveTab("mls");
            // Refresh user data to update credit balance in navbar
            refreshUser();
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.status === 401) {
                    logout();
                    router.push("/login");
                    return;
                }
                if (err.status === 402) {
                    setError("You're out of credits! Upgrade your plan or purchase more credits to continue generating listings.");
                } else {
                    setError(`Generation failed (${err.status}): ${err.message}`);
                }
            } else {
                setError("Something went wrong. Please try again.");
            }
        } finally {
            setLoading(false);
        }
    };

    /* ---- tab helpers ---- */
    const hasStagedPhotos = stagingPhotos.some(p => p.status === "done");
    const baseTabs: { key: TabKey; label: string; icon: string }[] = [
        { key: "mls", label: "MLS Listing", icon: "description" },
        { key: "instagram", label: "Instagram", icon: "camera_alt" },
        { key: "email", label: "Email", icon: "mail" },
        { key: "keypoints", label: "Key Points", icon: "verified" },
    ];
    const tabs = hasStagedPhotos
        ? [...baseTabs, { key: "photos" as TabKey, label: "Staged Photos", icon: "photo_library" }]
        : baseTabs;

    const getTabContent = (): string => {
        if (!result) return "";
        switch (activeTab) {
            case "mls":
                return result.mls_description;
            case "instagram":
                return result.instagram_caption;
            case "email":
                return `Subject: ${result.email_subject_line}\n\n${result.email_body}`;
            case "keypoints":
                return result.key_selling_points.map((p) => `• ${p}`).join("\n");
            case "photos":
                return "";
        }
    };

    return (
        <div className="relative min-h-screen">
            {/* Background effects */}
            <div className="fixed inset-0 pointer-events-none z-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-[#182136] via-[var(--color-midnight)] to-[var(--color-midnight)] opacity-40" />
            <div className="fixed inset-0 pointer-events-none z-0 mix-blend-overlay opacity-[0.03] bg-grain-overlay" />

            <Navbar variant="app" />

            <main className="max-w-7xl mx-auto px-6 relative z-10">
                {/* Market Pulse Sidebar — sticky, right side */}
                <div className="hidden xl:block fixed top-28 right-6 w-72 z-20 max-h-[calc(100vh-8rem)] overflow-y-auto scrollbar-hide">
                    <MarketPulse address={address} />
                </div>
                {/* ===== STEP 1: PROPERTY ADDRESS ===== */}
                <section className="min-h-[90vh] flex flex-col justify-center border-b border-[rgba(255,255,255,0.08)] relative pt-20">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center h-full">
                        <div className="lg:col-span-5 space-y-10 relative z-10">
                            <div className="flex items-center gap-4 mb-4">
                                <span className="h-px w-8 bg-[var(--color-gold)]" />
                                <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                                    Step 1
                                </span>
                            </div>
                            <h2 className="text-7xl lg:text-8xl font-serif font-thin leading-[0.9] text-[var(--color-cream)]">
                                PROPERTY <br />
                                <span className="italic font-normal text-[var(--color-cream-muted)]">
                                    ADDRESS.
                                </span>
                            </h2>
                            <div className="relative pt-8 max-w-lg">
                                <label className="block text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)] opacity-60 mb-2">
                                    Location Input
                                </label>
                                <input
                                    className="glass-input w-full py-4 text-3xl font-serif"
                                    placeholder="Enter full property address"
                                    type="text"
                                    value={address}
                                    onChange={(e) => setAddress(e.target.value)}
                                />
                            </div>
                        </div>
                        <div className="lg:col-span-7 relative h-[600px] w-full">
                            <div className="absolute inset-0 z-0">
                                <div className="h-full w-full dark-container rounded overflow-hidden relative group">
                                    <img
                                        alt="Atmospheric Architecture"
                                        className="w-full h-full object-cover opacity-50 grayscale group-hover:grayscale-0 transition-all duration-1000 ease-in-out"
                                        src="https://lh3.googleusercontent.com/aida-public/AB6AXuDseo1eiRfRpwrLZntjEllc-wdDKfILY4LI0IaEZrXRh6ei2LsRj0um5Q828cG1Feu7s2fgfi-a3AhI3cfQ8vfaf_VW7xoZlDvAXUODSZqJj5CgbaKyfVGCxqxMSqi66dZki6CDJFXbekHhbs7wa7V5E2kwylcringzSEH0ZV-thl_EJAmHDymfrchbK2z2E8Xc2YV0jaZ3aOnWqrr-EhdGmWAwb-Xd7cBv9IkiVWFFbWwSg3fuJUPctYaqhxIdVLVMUGCuIblVRms7"
                                    />
                                    <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-midnight)] via-transparent to-transparent opacity-90" />
                                    <div className="absolute bottom-12 left-12 right-12">
                                        <p className="text-[10px] uppercase tracking-widest text-[var(--color-gold)] mb-3 flex items-center gap-2">
                                            <span className="material-symbols-outlined text-sm">
                                                auto_awesome
                                            </span>
                                            AI Analysis
                                        </p>
                                        <p className="font-serif text-3xl font-light italic leading-snug text-white/90">
                                            &quot;Analyze property highlights to generate
                                            high-converting marketing copy.&quot;
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 opacity-50">
                        <span className="text-[9px] uppercase tracking-[0.3em]">
                            Scroll
                        </span>
                        <div className="scroll-line" />
                    </div>
                </section>

                {/* ===== STEP 2: SPECIFICATIONS ===== */}
                <section className="min-h-[90vh] flex flex-col justify-center border-b border-[rgba(255,255,255,0.08)]">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-24 items-center">
                        <div className="order-2 lg:order-1 relative">
                            <div className="aspect-[4/5] bg-[#111620] relative overflow-hidden group border border-white/5 shadow-2xl">
                                <img
                                    alt="Interior mood"
                                    className="w-full h-full object-cover opacity-40 mix-blend-overlay transition-opacity duration-700 group-hover:opacity-60"
                                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuAI_ADTXN-F4MGwmuvL6iBJSjn60zzxnS29L21TDqTqC1yg-2hLonrH6fQWife9VjIXFgZ_c-XENGe7pwJxERB8YC1_IQ4hpFmZk-Ok0SI0pSKv8uxrj0XWAUB_4Oo5o_ce-ldNWOfQOC00HkAXKoMU7Zj2Jh1rJ5dbFNqiIPe5vRkC69tMXsyu75yi4rwRx12uFw4phKPMzrByissvwuUFruYSzpfY9bUaVE9HZK4tmiL2LX1LYgQOnPrggbot4fCtfIWsnYRNLbp6"
                                />
                                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                                    <span className="material-symbols-outlined text-8xl text-white/10 font-thin">
                                        weekend
                                    </span>
                                </div>
                                <div className="absolute bottom-0 left-0 w-full p-8 bg-gradient-to-t from-[var(--color-midnight)] to-transparent">
                                    <div className="flex justify-between items-end border-b border-white/10 pb-4">
                                        <span className="text-xs uppercase tracking-widest">
                                            Composition
                                        </span>
                                        <span className="font-serif italic text-[var(--color-gold)]">
                                            Balanced
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="order-1 lg:order-2 space-y-12">
                            <div className="flex items-center gap-4 mb-4">
                                <span className="h-px w-8 bg-[var(--color-gold)]" />
                                <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                                    Step 2
                                </span>
                            </div>
                            <h2 className="text-7xl font-serif font-thin leading-tight text-[var(--color-cream)]">
                                SPECIFICATIONS.
                            </h2>
                            <div className="grid grid-cols-2 gap-12 pt-8 border-t border-white/10">
                                <div className="space-y-4">
                                    <label className="text-[10px] uppercase tracking-[0.2em] font-medium text-[var(--color-cream-muted)]">
                                        Price ($)
                                    </label>
                                    <input
                                        className="w-full bg-transparent border-none p-0 text-5xl font-serif text-[var(--color-cream)] focus:ring-0 focus:outline-none placeholder:text-white/10"
                                        type="text"
                                        placeholder="500,000"
                                        value={formatPrice(price)}
                                        onChange={(e) =>
                                            setPrice(e.target.value.replace(/[^0-9]/g, ""))
                                        }
                                    />
                                </div>
                                <div className="space-y-4">
                                    <label className="text-[10px] uppercase tracking-[0.2em] font-medium text-[var(--color-cream-muted)]">
                                        Sq Ft
                                    </label>
                                    <input
                                        className="w-full bg-transparent border-none p-0 text-5xl font-serif text-[var(--color-cream)] focus:ring-0 focus:outline-none placeholder:text-white/10"
                                        type="text"
                                        placeholder="2,400"
                                        value={formatPrice(sqft)}
                                        onChange={(e) =>
                                            setSqft(e.target.value.replace(/[^0-9]/g, ""))
                                        }
                                    />
                                </div>
                                <div className="space-y-4">
                                    <label className="text-[10px] uppercase tracking-[0.2em] font-medium text-[var(--color-cream-muted)]">
                                        Bedrooms
                                    </label>
                                    <input
                                        className="w-full bg-transparent border-none p-0 text-5xl font-serif text-[var(--color-cream)] focus:ring-0 focus:outline-none placeholder:text-white/10"
                                        type="number"
                                        placeholder="3"
                                        min="0"
                                        max="20"
                                        value={bedrooms}
                                        onChange={(e) => setBedrooms(e.target.value)}
                                    />
                                </div>
                                <div className="space-y-4">
                                    <label className="text-[10px] uppercase tracking-[0.2em] font-medium text-[var(--color-cream-muted)]">
                                        Bathrooms
                                    </label>
                                    <input
                                        className="w-full bg-transparent border-none p-0 text-5xl font-serif text-[var(--color-cream)] focus:ring-0 focus:outline-none placeholder:text-white/10"
                                        type="number"
                                        placeholder="2.5"
                                        min="0"
                                        max="20"
                                        step="0.5"
                                        value={bathrooms}
                                        onChange={(e) => setBathrooms(e.target.value)}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* ===== STEP 3: MARKETING PREFERENCES ===== */}
                <section className="min-h-screen flex flex-col justify-center border-b border-[rgba(255,255,255,0.08)]">
                    <div className="max-w-4xl mx-auto w-full space-y-16 text-center">
                        <div className="space-y-6">
                            <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                                Step 3
                            </span>
                            <h2 className="text-6xl md:text-8xl font-serif font-thin leading-tight text-[var(--color-cream)]">
                                MARKETING{" "}
                                <span className="italic text-[var(--color-gold)]">
                                    PREFERENCES
                                </span>
                                .
                            </h2>
                            <p className="text-xl text-[var(--color-cream-muted)] font-light max-w-2xl mx-auto leading-relaxed">
                                Select key selling points and define the professional tone for
                                your listing description.
                            </p>
                        </div>

                        {/* Feature tags */}
                        <div className="flex flex-wrap justify-center gap-6">
                            {features.map((f) => (
                                <button
                                    key={f}
                                    onClick={() => removeFeature(f)}
                                    className="px-8 py-4 rounded-sm btn-gold text-xs uppercase tracking-[0.2em] shadow-lg flex items-center gap-2"
                                >
                                    {f}
                                    <span className="material-symbols-outlined text-sm">
                                        close
                                    </span>
                                </button>
                            ))}
                            <div className="relative">
                                <input
                                    type="text"
                                    value={featureInput}
                                    onChange={(e) => setFeatureInput(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="+ Add Amenity..."
                                    className="px-8 py-4 rounded-sm border border-dashed border-white/20 bg-transparent text-[var(--color-cream-muted)] hover:border-white hover:text-white transition-all text-xs uppercase tracking-[0.2em] focus:outline-none focus:border-[var(--color-gold)] placeholder:text-[var(--color-cream-muted)]"
                                />
                            </div>
                        </div>

                        {/* Style & Tone dropdowns */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-2xl mx-auto pt-8">
                            <div className="space-y-2 text-left">
                                <label className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)]">
                                    Listing Style
                                </label>
                                <div className="relative">
                                    <select
                                        value={style}
                                        onChange={(e) =>
                                            setStyle(e.target.value as ListingStyle)
                                        }
                                        className="w-full bg-[#111620] border border-white/10 text-[var(--color-cream)] py-3 px-4 rounded-sm focus:border-[var(--color-gold)] focus:ring-0 appearance-none font-serif tracking-wide text-lg"
                                    >
                                        {Object.entries(STYLE_LABELS).map(([val, label]) => (
                                            <option key={val} value={val}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[var(--color-gold)]">
                                        <span className="material-symbols-outlined text-sm">
                                            expand_more
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="space-y-2 text-left">
                                <label className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)]">
                                    Tone
                                </label>
                                <div className="relative">
                                    <select
                                        value={tone}
                                        onChange={(e) =>
                                            setTone(e.target.value as ListingTone)
                                        }
                                        className="w-full bg-[#111620] border border-white/10 text-[var(--color-cream)] py-3 px-4 rounded-sm focus:border-[var(--color-gold)] focus:ring-0 appearance-none font-serif tracking-wide text-lg"
                                    >
                                        {Object.entries(TONE_LABELS).map(([val, label]) => (
                                            <option key={val} value={val}>
                                                {label}
                                            </option>
                                        ))}
                                    </select>
                                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-[var(--color-gold)]">
                                        <span className="material-symbols-outlined text-sm">
                                            expand_more
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>
                </section>

                {/* ===== STEP 4: VIRTUAL STAGING ===== */}
                <section className="min-h-screen flex flex-col justify-center border-b border-[rgba(255,255,255,0.08)]">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-24 items-start">
                        {/* Left — Visual + Info */}
                        <div className="space-y-10">
                            <div>
                                <div className="flex items-center gap-4 mb-4">
                                    <span className="h-px w-8 bg-[var(--color-gold)]" />
                                    <span className="text-[10px] font-medium tracking-[0.4em] uppercase text-[var(--color-gold)]">
                                        Step 4 — Optional
                                    </span>
                                </div>
                                <h2 className="text-7xl font-serif font-thin leading-tight text-[var(--color-cream)]">
                                    VIRTUAL{" "}
                                    <span className="italic text-[var(--color-cream-muted)]">
                                        STAGING.
                                    </span>
                                </h2>
                                <p className="mt-6 text-lg text-[var(--color-cream-muted)] font-light leading-relaxed max-w-lg">
                                    Upload empty room photos and our AI will furnish them
                                    with photorealistic staging. Staged images are saved with
                                    your listing for a complete package.
                                </p>
                            </div>

                            {/* Style cards grid */}
                            <div>
                                <label className="text-[10px] uppercase tracking-[0.2em] font-medium text-[var(--color-cream-muted)] block mb-4">
                                    Staging Style
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    {STAGING_STYLES.map((s) => (
                                        <button
                                            key={s.value}
                                            onClick={() => setStagingStyle(s.value)}
                                            className={`group relative p-3 rounded-lg border text-left transition-all duration-200 ${stagingStyle === s.value
                                                ? "border-[var(--color-gold)] bg-[var(--color-gold)]/10 shadow-[0_0_20px_rgba(212,175,55,0.1)]"
                                                : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]"
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span className={`material-symbols-outlined text-lg transition-colors ${stagingStyle === s.value ? "text-[var(--color-gold)]" : "text-white/40 group-hover:text-white/60"
                                                    }`}>
                                                    {s.icon}
                                                </span>
                                                <div>
                                                    <span className={`text-sm font-semibold transition-colors block ${stagingStyle === s.value ? "text-[var(--color-cream)]" : "text-white/70"
                                                        }`}>
                                                        {s.label}
                                                    </span>
                                                    <span className="text-[10px] text-white/40 leading-tight">{s.desc}</span>
                                                </div>
                                                {stagingStyle === s.value && (
                                                    <span className="ml-auto material-symbols-outlined text-[var(--color-gold)] text-sm">check_circle</span>
                                                )}
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Right — Upload + Photo Grid */}
                        <div className="space-y-8 pt-8 lg:pt-24">
                            {/* Upload area */}
                            <div
                                onDragOver={(e) => { e.preventDefault(); }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith("image/"));
                                    const newPhotos: StagedImage[] = files.map(f => ({
                                        file: f, preview: URL.createObjectURL(f),
                                        original_url: "", staged_url: "", style: stagingStyle, room_type: "",
                                        status: "idle" as const,
                                    }));
                                    setStagingPhotos(prev => [...prev, ...newPhotos]);
                                }}
                                className="border-2 border-dashed border-white/15 hover:border-[var(--color-gold)]/50 rounded-xl p-12 text-center transition-all duration-300 cursor-pointer bg-white/[0.02] hover:bg-white/[0.04]"
                                onClick={() => {
                                    const input = document.createElement("input");
                                    input.type = "file";
                                    input.accept = "image/*";
                                    input.multiple = true;
                                    input.onchange = (e) => {
                                        const files = Array.from((e.target as HTMLInputElement).files || []);
                                        const newPhotos: StagedImage[] = files.map(f => ({
                                            file: f, preview: URL.createObjectURL(f),
                                            original_url: "", staged_url: "", style: stagingStyle, room_type: "",
                                            status: "idle" as const,
                                        }));
                                        setStagingPhotos(prev => [...prev, ...newPhotos]);
                                    };
                                    input.click();
                                }}
                            >
                                <span className="material-symbols-outlined text-5xl text-[var(--color-gold)]/60 mb-4 block">add_photo_alternate</span>
                                <p className="text-lg font-medium mb-2">Drop room photos here</p>
                                <p className="text-sm text-[var(--color-cream-muted)]">or click to browse • JPEG, PNG, WebP</p>
                                <div className="mt-6 flex items-center justify-center gap-6 text-[var(--color-cream-muted)]">
                                    <div className="flex items-center gap-2">
                                        <span className="material-symbols-outlined text-sm text-[var(--color-gold)]">visibility</span>
                                        <span className="text-[10px] uppercase tracking-wide">AI detects room type</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="material-symbols-outlined text-sm text-[var(--color-gold)]">toll</span>
                                        <span className="text-[10px] uppercase tracking-wide">5 credits per image</span>
                                    </div>
                                </div>
                            </div>

                            {/* Photo grid */}
                            {stagingPhotos.length > 0 && (
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        {stagingPhotos.map((photo, i) => (
                                            <div key={i} className="relative group rounded-xl overflow-hidden border border-white/10">
                                                <img src={photo.staged_url || photo.preview} alt={`Room ${i + 1}`} className="w-full aspect-[4/3] object-cover" />
                                                {photo.status === "staging" && (
                                                    <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-2">
                                                        <span className="material-symbols-outlined text-3xl text-[var(--color-gold)] animate-spin">progress_activity</span>
                                                        <span className="text-[10px] uppercase tracking-wider text-[var(--color-cream-muted)]">Staging...</span>
                                                    </div>
                                                )}
                                                {photo.status === "done" && (
                                                    <div className="absolute top-2 right-2 bg-green-500/80 rounded-full p-1">
                                                        <span className="material-symbols-outlined text-sm text-white">check</span>
                                                    </div>
                                                )}
                                                {photo.status === "error" && (
                                                    <div className="absolute bottom-0 left-0 right-0 bg-red-500/80 px-2 py-1 text-xs text-white">{photo.error || "Failed"}</div>
                                                )}
                                                {photo.room_type && (
                                                    <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-[10px] text-[var(--color-gold)] uppercase tracking-wider">{photo.room_type}</div>
                                                )}
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); setStagingPhotos(prev => prev.filter((_, j) => j !== i)); }}
                                                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-black/60 rounded-full p-1 transition-opacity"
                                                >
                                                    <span className="material-symbols-outlined text-sm text-white">close</span>
                                                </button>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Stage All button */}
                                    {stagingPhotos.some(p => p.status === "idle") && (
                                        <div className="flex justify-center">
                                            <button
                                                onClick={async () => {
                                                    for (let i = 0; i < stagingPhotos.length; i++) {
                                                        if (stagingPhotos[i].status !== "idle") continue;
                                                        setStagingPhotos(prev => prev.map((p, j) => j === i ? { ...p, status: "staging" } : p));
                                                        try {
                                                            const res = await generateStaging(stagingPhotos[i].file, stagingStyle);
                                                            if (res.status === "completed" && res.generated_image_url) {
                                                                setStagingPhotos(prev => prev.map((p, j) => j === i ? {
                                                                    ...p,
                                                                    status: "done",
                                                                    original_url: res.original_image_url || p.preview,
                                                                    staged_url: res.generated_image_url || "",
                                                                    room_type: res.detected_room_type || "Room",
                                                                } : p));
                                                            } else {
                                                                setStagingPhotos(prev => prev.map((p, j) => j === i ? { ...p, status: "error", error: res.error_message || "Staging failed" } : p));
                                                            }
                                                        } catch (err) {
                                                            setStagingPhotos(prev => prev.map((p, j) => j === i ? { ...p, status: "error", error: "Network error" } : p));
                                                        }
                                                    }
                                                    refreshUser();
                                                }}
                                                className="inline-flex items-center gap-3 px-10 py-4 bg-[var(--color-gold)] text-[var(--color-midnight)] font-bold text-xs uppercase tracking-widest rounded-sm hover:bg-white transition-colors shadow-lg"
                                            >
                                                <span className="material-symbols-outlined text-base">auto_awesome</span>
                                                Stage All Photos
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Generate Content button — end of flow */}
                    <div className="flex flex-col items-center gap-6 pt-20 pb-8">
                        <button
                            onClick={handleGenerate}
                            disabled={loading}
                            className="group relative inline-flex items-center justify-center px-16 py-6 overflow-hidden font-medium text-[#1a1a1a] transition duration-300 ease-out border-none rounded-sm shadow-md bg-[var(--color-gold)] hover:bg-[var(--color-gold-hover)] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <span className="relative flex items-center gap-4 font-bold tracking-[0.2em] uppercase text-sm">
                                {loading ? (
                                    <>
                                        <span className="material-symbols-outlined text-lg animate-spin">
                                            progress_activity
                                        </span>
                                        GENERATING...
                                    </>
                                ) : (
                                    <>
                                        GENERATE LISTING
                                        <span className="material-symbols-outlined text-lg transition-transform duration-500 group-hover:rotate-45">
                                            north_east
                                        </span>
                                    </>
                                )}
                            </span>
                        </button>
                        {!stagingPhotos.length && (
                            <p className="text-[10px] uppercase tracking-[0.3em] text-[var(--color-cream-muted)] opacity-50">
                                Skip staging — generate content only
                            </p>
                        )}

                        {/* Error message */}
                        {error && (
                            <div className="mt-2 p-4 border border-red-500/30 bg-red-500/10 rounded-sm text-red-400 text-sm max-w-xl">
                                {error}
                            </div>
                        )}
                    </div>
                </section>

                {/* ===== RESULTS ===== */}
                {(result || loading) && (
                    <section className="pb-40 pt-20">
                        <div className="glass-card max-w-6xl mx-auto rounded-xl overflow-hidden relative border border-white/5 shadow-2xl">
                            {/* Tab bar */}
                            <div className="sticky top-0 z-30 bg-[#0f141e]/95 backdrop-blur-md border-b border-white/5 px-8 lg:px-12 py-6 flex justify-between items-center">
                                <div className="flex gap-4 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
                                    {tabs.map((tab) => (
                                        <button
                                            key={tab.key}
                                            onClick={() => setActiveTab(tab.key)}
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
                                        onClick={() => copyToClipboard(getTabContent())}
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
                                        onClick={async () => {
                                            if (!result) return;
                                            setSaving(true);
                                            try {
                                                const payload: SaveListingInput = {
                                                    address,
                                                    price: parseInt(price),
                                                    bedrooms: parseInt(bedrooms),
                                                    bathrooms: parseFloat(bathrooms),
                                                    sqft: parseInt(sqft),
                                                    style,
                                                    tone,
                                                    features: features.length > 0 ? features : undefined,
                                                    mls_description: result.mls_description,
                                                    instagram_caption: result.instagram_caption,
                                                    email_subject_line: result.email_subject_line,
                                                    email_body: result.email_body,
                                                    key_selling_points: result.key_selling_points,
                                                    staging_images: stagingPhotos.filter(p => p.status === "done").map(p => ({
                                                        original_url: p.original_url,
                                                        staged_url: p.staged_url,
                                                        style: p.style,
                                                        room_type: p.room_type,
                                                    })),
                                                };
                                                await saveListing(payload);
                                                setSaved(true);
                                            } catch {
                                                setError("Failed to save listing.");
                                            } finally {
                                                setSaving(false);
                                            }
                                        }}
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
                                ) : result ? (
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
                                                                        className={`text-justify ${i === 0 ? "drop-cap" : ""
                                                                            }`}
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
                                                                    <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">
                                                                        Price
                                                                    </p>
                                                                    <p className="font-serif text-xl text-[var(--color-cream)]">
                                                                        ${formatPrice(price)}
                                                                    </p>
                                                                </div>
                                                                <div>
                                                                    <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">
                                                                        Sq Ft
                                                                    </p>
                                                                    <p className="font-serif text-xl text-[var(--color-cream)] italic">
                                                                        {formatPrice(sqft)}
                                                                    </p>
                                                                </div>
                                                                <div>
                                                                    <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">
                                                                        Bedrooms
                                                                    </p>
                                                                    <p className="font-serif text-xl text-[var(--color-cream)]">
                                                                        {bedrooms}
                                                                    </p>
                                                                </div>
                                                                <div>
                                                                    <p className="text-[9px] uppercase tracking-wider text-[var(--color-cream-muted)] opacity-60 mb-1">
                                                                        Bathrooms
                                                                    </p>
                                                                    <p className="font-serif text-xl text-[var(--color-cream)]">
                                                                        {bathrooms}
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
                                ) : null}
                            </div>
                        </div>
                    </section>
                )}
            </main>
        </div>
    );
}
