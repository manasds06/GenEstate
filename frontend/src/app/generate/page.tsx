"use client";

import { useEffect, useRef, useState } from "react";
import Navbar from "@/components/layout/Navbar";
import RequireAuth from "@/components/layout/RequireAuth";
import { useAuth } from "@/lib/auth-context";
import {
    ListingInput,
    ListingOutput,
    ListingStyle,
    ListingTone,
    STYLE_LABELS,
    TONE_LABELS,
    PropertyType,
    PROPERTY_TYPE_LABELS,
} from "@/types/listing";
import { generateListing, saveListing, ApiError } from "@/lib/api";
import MarketPulse from "@/components/MarketPulse";
import StagingPanel, { StagedImage } from "@/components/generate/StagingPanel";
import ResultsTabs from "@/components/generate/ResultsTabs";
type TabKey = "mls" | "instagram" | "email" | "keypoints" | "photos";


export default function GeneratePage() {
    return (
        <RequireAuth>
            <GenerateForm />
        </RequireAuth>
    );
}

function GenerateForm() {
    const { refreshUser } = useAuth();

    /* ---- form state ---- */
    const [address, setAddress] = useState("");
    const [price, setPrice] = useState("");
    const [sqft, setSqft] = useState("");
    const [bedrooms, setBedrooms] = useState("");
    const [bathrooms, setBathrooms] = useState("");
    const [features, setFeatures] = useState<string[]>([]);
    const [featureInput, setFeatureInput] = useState("");
    const [propertyType, setPropertyType] = useState<PropertyType>("detached");
    const [neighborhood, setNeighborhood] = useState("");
    const [agentName, setAgentName] = useState("");
    const [brokerage, setBrokerage] = useState("");
    const [style, setStyle] = useState<ListingStyle>(ListingStyle.LUXURY);
    const [tone, setTone] = useState<ListingTone>(ListingTone.PROFESSIONAL);

    /* ---- result state ---- */
    const [result, setResult] = useState<ListingOutput | null>(null);
    /** What the current result was generated from; the form may have changed since. */
    const [submitted, setSubmitted] = useState<ListingInput | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<TabKey>("mls");
    const [copied, setCopied] = useState(false);
    const [saved, setSaved] = useState(false);
    const [saving, setSaving] = useState(false);
    const resultsRef = useRef<HTMLDivElement>(null);
    const [resultError, setResultError] = useState<string | null>(null);

    /* ---- staging state ---- */
    const [stagingPhotos, setStagingPhotos] = useState<StagedImage[]>([]);
    const [stagingStyle, setStagingStyle] = useState("modern");

    /* ---- helpers ---- */
    /** Features plus anything typed but not yet added with Enter. */
    const allFeatures = () => {
        const typed = featureInput.trim();
        return typed && !features.includes(typed) && features.length < 20 ? [...features, typed] : features;
    };

    const addFeature = () => {
        setFeatures(allFeatures());
        setFeatureInput("");
    };

    const removeFeature = (f: string) =>
        setFeatures(features.filter((x) => x !== f));

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            e.preventDefault();
            addFeature();
        }
    };

    const copyToClipboard = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setResultError("Your browser blocked copying. Select the text and copy it instead.");
        }
    };

    /* ---- format price ---- */
    const formatPrice = (val: string | number) => {
        const num = typeof val === "string" ? parseInt(val) : val;
        if (isNaN(num)) return "";
        return num.toLocaleString("en-US");
    };

    // The results open below a long form, so bring them into view.
    useEffect(() => {
        if (loading) resultsRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [loading]);

    /* ---- submit ---- */
    const handleGenerate = async () => {
        const input: ListingInput = {
            address: address.trim(),
            price: Number(price),
            bedrooms: Number(bedrooms),
            bathrooms: Number(bathrooms),
            sqft: Number(sqft),
            features: allFeatures(),
            style,
            tone,
            property_type: propertyType,
            neighborhood: neighborhood.trim() || undefined,
            agent_name: agentName.trim() || undefined,
            brokerage: brokerage.trim() || undefined,
        };

        const problem =
            !input.address || !price || !bedrooms || !bathrooms || !sqft
                ? "Please fill in the address, price, bedrooms, bathrooms and square footage."
                : input.address.length < 5
                    ? "Please enter the full address, including the city."
                    : input.price <= 0 || input.price > 1_000_000_000
                        ? "Please enter a price between $1 and $1,000,000,000."
                        : input.sqft < 100 || input.sqft > 1_000_000
                            ? "Please enter a square footage between 100 and 1,000,000."
                            : !Number.isInteger(input.bedrooms) || input.bedrooms < 0 || input.bedrooms > 20
                                ? "Bedrooms must be a whole number from 0 to 20."
                                : input.bathrooms < 0 || input.bathrooms > 20
                                    ? "Bathrooms must be between 0 and 20."
                                    : null;
        if (problem) {
            setError(problem);
            return;
        }

        setFeatures(input.features ?? []);
        setFeatureInput("");
        setLoading(true);
        setError(null);
        setResult(null);
        setResultError(null);
        setSaved(false);

        try {
            const output = await generateListing(input);
            setResult(output);
            setSubmitted(input);
            setActiveTab("mls");
            // Refresh user data to update credit balance in navbar
            refreshUser();
        } catch (err) {
            // An ended session is handled by RequireAuth, which goes to /login.
            setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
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
        if (!result || !submitted) return;
        setSaving(true);
        setResultError(null);
        try {
            await saveListing({
                address: submitted.address,
                price: submitted.price,
                bedrooms: submitted.bedrooms,
                bathrooms: submitted.bathrooms,
                sqft: submitted.sqft,
                style: submitted.style,
                tone: submitted.tone,
                features: submitted.features,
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
            });
            setSaved(true);
        } catch (err) {
            setResultError(err instanceof ApiError ? err.message : "Failed to save listing.");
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
                            <h2 className="text-4xl sm:text-7xl lg:text-8xl font-serif font-thin leading-[0.9] text-[var(--color-cream)]">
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
                        <div className="lg:col-span-5 lg:col-start-8">
                            <MarketPulse address={address} />
                        </div>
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
                            <h2 className="text-4xl sm:text-7xl font-serif font-thin leading-tight text-[var(--color-cream)]">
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
                            <h2 className="text-4xl sm:text-6xl md:text-8xl font-serif font-thin leading-tight text-[var(--color-cream)]">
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

                            <TextField label="Neighbourhood (optional)" value={neighborhood} onChange={setNeighborhood} placeholder="Erin Mills" />
                            <div className="space-y-2 text-left">
                                <label htmlFor="property-type" className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)]">
                                    Property Type
                                </label>
                                <select
                                    id="property-type"
                                    value={propertyType}
                                    onChange={(e) => setPropertyType(e.target.value as PropertyType)}
                                    className={FIELD_CLASS}
                                >
                                    {Object.entries(PROPERTY_TYPE_LABELS).map(([val, label]) => (
                                        <option key={val} value={val}>{label}</option>
                                    ))}
                                </select>
                            </div>
                            <TextField label="Your registered name" value={agentName} onChange={setAgentName} placeholder="[Agent Name]" />
                            <TextField label="Brokerage" value={brokerage} onChange={setBrokerage} placeholder="[Brokerage]" />
                        </div>
                        <p className="text-xs text-[var(--color-cream-muted)]/70 max-w-xl mx-auto">
                            Ontario requires the brokerage&apos;s registered name on every ad. Leave these
                            empty and the copy keeps a placeholder for you to fill in.
                        </p>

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
                        <div role="alert" className="mt-2 p-4 border border-red-500/30 bg-red-500/10 rounded-sm text-red-400 text-sm max-w-xl">
                            {error}
                        </div>
                    )}
                </div>

                {/* ===== RESULTS ===== */}
                <div ref={resultsRef} className="scroll-mt-24" />
                {(loading || (result && submitted)) && (
                    <ResultsTabs
                        result={result}
                        input={submitted}
                        error={resultError}
                        activeTab={activeTab}
                        onTabChange={setActiveTab}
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

const FIELD_CLASS =
    "w-full bg-[#111620] border border-white/10 text-[var(--color-cream)] py-3 px-4 rounded-sm focus:border-[var(--color-gold)] focus:ring-0 focus:outline-none";

function TextField({ label, value, onChange, placeholder }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
}) {
    return (
        <label className="block space-y-2 text-left">
            <span className="text-[10px] uppercase tracking-widest text-[var(--color-cream-muted)]">{label}</span>
            <input
                type="text"
                maxLength={200}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className={`${FIELD_CLASS} placeholder:text-white/20`}
            />
        </label>
    );
}
