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
import { generateListing, saveListing, ApiError, SaveListingInput } from "@/lib/api";
import MarketPulse from "@/components/MarketPulse";
import StagingPanel, { StagedImage } from "@/components/generate/StagingPanel";
import ResultsTabs from "@/components/generate/ResultsTabs";
type TabKey = "mls" | "instagram" | "email" | "keypoints" | "photos";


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

    const handleSave = async () => {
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
                <StagingPanel
                    stagingPhotos={stagingPhotos}
                    setStagingPhotos={setStagingPhotos}
                    stagingStyle={stagingStyle}
                    setStagingStyle={setStagingStyle}
                    refreshUser={refreshUser}
                />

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

                {/* ===== RESULTS ===== */}
                {(result || loading) && (
                    <ResultsTabs
                        result={result!}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
                        address={address}
                        price={price}
                        sqft={sqft}
                        bedrooms={bedrooms}
                        bathrooms={bathrooms}
                        formatPrice={formatPrice}
                        stagingPhotos={stagingPhotos}
                        loading={loading}
                        tabs={tabs}
                        copied={copied}
                        onCopy={copyToClipboard}
                        saving={saving}
                        saved={saved}
                        onSave={handleSave}
                        getTabContent={getTabContent}
                    />
                )}
            </main>
        </div>
    );
}
