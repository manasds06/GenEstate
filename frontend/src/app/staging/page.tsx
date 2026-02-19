"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/lib/auth-context";
import { generateStaging, StagingJobResponse, ApiError } from "@/lib/api";

// =============================================================================
// STYLE OPTIONS
// =============================================================================

const STYLES = [
    { value: "modern", label: "Modern", icon: "dashboard", desc: "Clean lines, neutral tones, sleek furniture" },
    { value: "minimalist", label: "Minimalist", icon: "filter_none", desc: "Sparse, intentional, Zen-like calm" },
    { value: "luxury", label: "Luxury", icon: "diamond", desc: "High-end, jewel tones, marble & gold" },
    { value: "scandinavian", label: "Scandinavian", icon: "ac_unit", desc: "Light wood, pastels, hygge atmosphere" },
    { value: "industrial", label: "Industrial", icon: "factory", desc: "Exposed brick, dark leather, urban loft" },
    { value: "mid_century", label: "Mid-Century", icon: "weekend", desc: "Tapered legs, warm tones, retro patterns" },
    { value: "farmhouse", label: "Farmhouse", icon: "cottage", desc: "Rustic wood, cream tones, woven accents" },
    { value: "coastal", label: "Coastal", icon: "sailing", desc: "Blue & sand palette, rattan, breezy feel" },
    { value: "contemporary", label: "Contemporary", icon: "palette", desc: "Current trends, mixed materials, bold art" },
    { value: "traditional", label: "Traditional", icon: "chair", desc: "Classic silhouettes, rich wood, elegance" },
];

// =============================================================================
// MAIN PAGE
// =============================================================================

export default function StagingPage() {
    const { user, loading: authLoading, refreshUser } = useAuth();
    const router = useRouter();

    // Auth guard
    useEffect(() => {
        if (!authLoading && !user) {
            router.push("/login");
        }
    }, [authLoading, user, router]);

    // --- State ---
    const [phase, setPhase] = useState<"upload" | "configure" | "generating" | "result">("upload");
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [selectedStyle, setSelectedStyle] = useState("modern");
    const [result, setResult] = useState<StagingJobResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [dragActive, setDragActive] = useState(false);
    const [sliderPos, setSliderPos] = useState(50);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const sliderRef = useRef<HTMLDivElement>(null);
    const isDraggingSlider = useRef(false);

    // Loading state
    if (authLoading || !user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)]">
                <span className="material-symbols-outlined text-4xl text-[var(--color-gold)] animate-spin">
                    progress_activity
                </span>
            </div>
        );
    }

    // ==========================================================================
    // FILE HANDLING
    // ==========================================================================

    const handleFileSelect = (file: File) => {
        // Validate type
        const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
        if (!allowed.includes(file.type)) {
            setError("Please upload a JPEG, PNG, or WebP image.");
            return;
        }
        // Validate size (10MB)
        if (file.size > 10 * 1024 * 1024) {
            setError("Image must be under 10MB.");
            return;
        }

        setSelectedFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setError(null);
        setPhase("configure");
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files?.[0]) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(true);
    };

    const handleDragLeave = () => setDragActive(false);

    // ==========================================================================
    // GENERATE
    // ==========================================================================

    const handleGenerate = async () => {
        if (!selectedFile) return;
        setPhase("generating");
        setError(null);

        try {
            const response = await generateStaging(selectedFile, selectedStyle);
            setResult(response);
            setPhase("result");
            refreshUser(); // Update credit balance
        } catch (err) {
            if (err instanceof ApiError) {
                setError(err.message);
            } else {
                setError("An unexpected error occurred. Please try again.");
            }
            setPhase("configure");
        }
    };

    // ==========================================================================
    // BEFORE/AFTER SLIDER LOGIC
    // ==========================================================================

    const handleSliderMouseDown = () => {
        isDraggingSlider.current = true;
    };

    const handleSliderMouseMove = useCallback((e: MouseEvent) => {
        if (!isDraggingSlider.current || !sliderRef.current) return;
        const rect = sliderRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
        setSliderPos((x / rect.width) * 100);
    }, []);

    const handleSliderMouseUp = useCallback(() => {
        isDraggingSlider.current = false;
    }, []);

    useEffect(() => {
        window.addEventListener("mousemove", handleSliderMouseMove);
        window.addEventListener("mouseup", handleSliderMouseUp);
        return () => {
            window.removeEventListener("mousemove", handleSliderMouseMove);
            window.removeEventListener("mouseup", handleSliderMouseUp);
        };
    }, [handleSliderMouseMove, handleSliderMouseUp]);

    // Touch support for slider
    const handleSliderTouchMove = useCallback((e: TouchEvent) => {
        if (!sliderRef.current) return;
        const touch = e.touches[0];
        const rect = sliderRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(touch.clientX - rect.left, rect.width));
        setSliderPos((x / rect.width) * 100);
    }, []);

    // ==========================================================================
    // DOWNLOAD
    // ==========================================================================

    const handleDownload = () => {
        if (!result?.generated_image_url) return;
        const a = document.createElement("a");
        a.href = result.generated_image_url;
        a.download = `staged-${result.detected_room_type?.toLowerCase().replace(/\s+/g, "-") || "room"}-${result.style}.jpg`;
        a.target = "_blank";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    };

    // ==========================================================================
    // RESET
    // ==========================================================================

    const handleReset = () => {
        setPhase("upload");
        setSelectedFile(null);
        setPreviewUrl(null);
        setSelectedStyle("modern");
        setResult(null);
        setError(null);
    };

    // ==========================================================================
    // RENDER
    // ==========================================================================

    return (
        <div className="min-h-screen bg-[var(--color-midnight)] text-[var(--color-cream)]">
            <Navbar variant="app" />

            <main className="pt-32 pb-20 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
                {/* Header */}
                <div className="text-center mb-12">
                    <div className="inline-flex items-center gap-2 mb-4 px-4 py-1.5 bg-[var(--color-gold)]/10 border border-[var(--color-gold)]/20 rounded-full">
                        <span className="material-symbols-outlined text-[var(--color-gold)] text-sm">
                            auto_awesome
                        </span>
                        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-gold)]">
                            AI Virtual Staging
                        </span>
                    </div>
                    <h1 className="text-3xl sm:text-4xl font-serif font-bold tracking-tight mb-3">
                        Stage Any Room in Seconds
                    </h1>
                    <p className="text-sm text-[var(--color-cream-muted)] max-w-lg mx-auto">
                        Upload an empty room photo, pick a design style, and our AI will
                        furnish it with photorealistic staging — no manual room selection needed.
                    </p>
                </div>

                {/* Progress Steps */}
                <div className="flex items-center justify-center gap-4 mb-12">
                    {[
                        { key: "upload", label: "Upload", icon: "cloud_upload" },
                        { key: "configure", label: "Style", icon: "palette" },
                        { key: "result", label: "Result", icon: "image" },
                    ].map((step, i) => {
                        const phases = ["upload", "configure", "result"];
                        const currentIdx = phases.indexOf(phase === "generating" ? "configure" : phase);
                        const stepIdx = phases.indexOf(step.key);
                        const isActive = stepIdx <= currentIdx;
                        return (
                            <div key={step.key} className="flex items-center gap-4">
                                {i > 0 && (
                                    <div
                                        className={`w-12 h-px transition-colors duration-500 ${isActive ? "bg-[var(--color-gold)]" : "bg-white/10"
                                            }`}
                                    />
                                )}
                                <div className="flex items-center gap-2">
                                    <div
                                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm transition-all duration-500 ${isActive
                                                ? "bg-[var(--color-gold)] text-[var(--color-midnight)]"
                                                : "bg-white/5 text-white/30 border border-white/10"
                                            }`}
                                    >
                                        <span className="material-symbols-outlined text-sm">
                                            {step.icon}
                                        </span>
                                    </div>
                                    <span
                                        className={`text-[10px] font-bold uppercase tracking-[0.15em] transition-colors duration-500 ${isActive ? "text-[var(--color-cream)]" : "text-white/30"
                                            }`}
                                    >
                                        {step.label}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Error Banner */}
                {error && (
                    <div className="mb-8 p-4 bg-red-500/10 border border-red-500/30 rounded-lg flex items-start gap-3 max-w-2xl mx-auto">
                        <span className="material-symbols-outlined text-red-400 text-lg mt-0.5">
                            error
                        </span>
                        <div>
                            <p className="text-sm text-red-300">{error}</p>
                            <button
                                onClick={() => setError(null)}
                                className="text-xs text-red-400/70 hover:text-red-400 mt-1 underline"
                            >
                                Dismiss
                            </button>
                        </div>
                    </div>
                )}

                {/* ============================================================ */}
                {/* PHASE 1: UPLOAD */}
                {/* ============================================================ */}
                {phase === "upload" && (
                    <div className="max-w-2xl mx-auto">
                        <div
                            onDrop={handleDrop}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onClick={() => fileInputRef.current?.click()}
                            className={`
                                relative cursor-pointer rounded-xl border-2 border-dashed
                                transition-all duration-300 p-16 text-center
                                ${dragActive
                                    ? "border-[var(--color-gold)] bg-[var(--color-gold)]/5 scale-[1.01]"
                                    : "border-white/15 hover:border-[var(--color-gold)]/50 bg-white/[0.02]"
                                }
                            `}
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/jpeg,image/jpg,image/png,image/webp"
                                className="hidden"
                                onChange={(e) => {
                                    if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
                                }}
                            />
                            <span className="material-symbols-outlined text-5xl text-[var(--color-gold)]/60 mb-4 block">
                                add_photo_alternate
                            </span>
                            <p className="text-lg font-medium mb-2">
                                Drop your room photo here
                            </p>
                            <p className="text-sm text-[var(--color-cream-muted)]">
                                or click to browse • JPEG, PNG, WebP • Max 10MB
                            </p>
                            <div className="mt-6 flex items-center justify-center gap-6 text-[var(--color-cream-muted)]">
                                <div className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-sm text-[var(--color-gold)]">
                                        visibility
                                    </span>
                                    <span className="text-[10px] uppercase tracking-wide">
                                        AI detects room type
                                    </span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="material-symbols-outlined text-sm text-[var(--color-gold)]">
                                        toll
                                    </span>
                                    <span className="text-[10px] uppercase tracking-wide">
                                        5 credits per image
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ============================================================ */}
                {/* PHASE 2: CONFIGURE STYLE */}
                {/* ============================================================ */}
                {phase === "configure" && previewUrl && (
                    <div className="max-w-5xl mx-auto">
                        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                            {/* Preview (left, 2 cols) */}
                            <div className="lg:col-span-2">
                                <div className="rounded-xl overflow-hidden border border-white/10 bg-white/[0.02]">
                                    <div className="relative aspect-[4/3]">
                                        <img
                                            src={previewUrl}
                                            alt="Room preview"
                                            className="w-full h-full object-cover"
                                        />
                                        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                                            <div className="flex items-center gap-2">
                                                <span className="material-symbols-outlined text-[var(--color-gold)] text-sm">
                                                    photo_camera
                                                </span>
                                                <span className="text-xs text-[var(--color-cream)]">
                                                    {selectedFile?.name}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <button
                                    onClick={handleReset}
                                    className="mt-4 text-xs text-[var(--color-cream-muted)] hover:text-[var(--color-cream)] transition-colors flex items-center gap-1"
                                >
                                    <span className="material-symbols-outlined text-sm">arrow_back</span>
                                    Choose different photo
                                </button>
                            </div>

                            {/* Style Selection (right, 3 cols) */}
                            <div className="lg:col-span-3">
                                <h2 className="text-lg font-semibold mb-1">Choose Design Style</h2>
                                <p className="text-xs text-[var(--color-cream-muted)] mb-6">
                                    The AI will auto-detect your room type and stage it in this style.
                                </p>

                                <div className="grid grid-cols-2 gap-3">
                                    {STYLES.map((s) => (
                                        <button
                                            key={s.value}
                                            onClick={() => setSelectedStyle(s.value)}
                                            className={`
                                                group relative p-4 rounded-lg border text-left transition-all duration-200
                                                ${selectedStyle === s.value
                                                    ? "border-[var(--color-gold)] bg-[var(--color-gold)]/10 shadow-[0_0_20px_rgba(212,175,55,0.1)]"
                                                    : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]"
                                                }
                                            `}
                                        >
                                            <div className="flex items-center gap-3 mb-1.5">
                                                <span
                                                    className={`material-symbols-outlined text-lg transition-colors ${selectedStyle === s.value
                                                            ? "text-[var(--color-gold)]"
                                                            : "text-white/40 group-hover:text-white/60"
                                                        }`}
                                                >
                                                    {s.icon}
                                                </span>
                                                <span
                                                    className={`text-sm font-semibold transition-colors ${selectedStyle === s.value
                                                            ? "text-[var(--color-cream)]"
                                                            : "text-white/70"
                                                        }`}
                                                >
                                                    {s.label}
                                                </span>
                                                {selectedStyle === s.value && (
                                                    <span className="ml-auto material-symbols-outlined text-[var(--color-gold)] text-sm">
                                                        check_circle
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[10px] text-white/40 leading-relaxed pl-8">
                                                {s.desc}
                                            </p>
                                        </button>
                                    ))}
                                </div>

                                {/* Generate Button */}
                                <button
                                    onClick={handleGenerate}
                                    className="mt-8 w-full py-4 rounded-lg bg-[var(--color-gold)] text-[var(--color-midnight)] font-bold text-sm uppercase tracking-[0.15em] hover:shadow-glow transition-all duration-300 flex items-center justify-center gap-3 active:scale-[0.98]"
                                >
                                    <span className="material-symbols-outlined">auto_awesome</span>
                                    Stage This Room — 5 Credits
                                </button>

                                <p className="text-center text-[10px] text-white/30 mt-3">
                                    AI will detect the room type automatically
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* ============================================================ */}
                {/* PHASE 3: GENERATING (Loading) */}
                {/* ============================================================ */}
                {phase === "generating" && (
                    <div className="max-w-md mx-auto text-center px-6 py-20">
                        {/* Animated staging visual */}
                        <div className="relative w-24 h-24 mx-auto mb-8">
                            <div className="absolute inset-0 rounded-2xl bg-[var(--color-gold)]/10 animate-ping" />
                            <div className="absolute inset-0 rounded-2xl bg-[var(--color-gold)]/5 flex items-center justify-center">
                                <span className="material-symbols-outlined text-4xl text-[var(--color-gold)] animate-pulse">
                                    auto_awesome
                                </span>
                            </div>
                        </div>
                        <h2 className="text-xl font-semibold mb-3">
                            Staging Your Room
                        </h2>
                        <div className="space-y-3 text-sm text-[var(--color-cream-muted)]">
                            <div className="flex items-center gap-3 justify-center">
                                <span className="material-symbols-outlined text-[var(--color-gold)] text-base animate-spin">
                                    progress_activity
                                </span>
                                <span>Detecting room type with AI vision...</span>
                            </div>
                            <div className="flex items-center gap-3 justify-center opacity-50">
                                <span className="material-symbols-outlined text-base">brush</span>
                                <span>Constructing design prompt...</span>
                            </div>
                            <div className="flex items-center gap-3 justify-center opacity-50">
                                <span className="material-symbols-outlined text-base">image</span>
                                <span>Generating photorealistic staging...</span>
                            </div>
                        </div>
                        <p className="text-xs text-white/30 mt-8">
                            This typically takes 15–30 seconds
                        </p>
                    </div>
                )}

                {/* ============================================================ */}
                {/* PHASE 4: RESULT — Before / After Comparison */}
                {/* ============================================================ */}
                {phase === "result" && result && previewUrl && (
                    <div className="max-w-4xl mx-auto">
                        {/* Detected room badge */}
                        <div className="flex items-center justify-center gap-4 mb-6 flex-wrap">
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-[var(--color-gold)]/10 border border-[var(--color-gold)]/20 rounded-full">
                                <span className="material-symbols-outlined text-[var(--color-gold)] text-sm">
                                    visibility
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-gold)]">
                                    {result.detected_room_type || "Room"}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-white/5 border border-white/10 rounded-full">
                                <span className="material-symbols-outlined text-white/50 text-sm">
                                    palette
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-white/70">
                                    {STYLES.find((s) => s.value === result.style)?.label || result.style}
                                </span>
                            </div>
                        </div>

                        {/* Before/After Slider */}
                        <div
                            ref={sliderRef}
                            className="relative rounded-xl overflow-hidden border border-white/10 aspect-[16/10] cursor-col-resize select-none"
                            onMouseDown={handleSliderMouseDown}
                            onTouchStart={() => {
                                isDraggingSlider.current = true;
                            }}
                            onTouchMove={(e) => {
                                if (!sliderRef.current) return;
                                const touch = e.touches[0];
                                const rect = sliderRef.current.getBoundingClientRect();
                                const x = Math.max(0, Math.min(touch.clientX - rect.left, rect.width));
                                setSliderPos((x / rect.width) * 100);
                            }}
                            onTouchEnd={() => {
                                isDraggingSlider.current = false;
                            }}
                        >
                            {/* After (staged) — full background */}
                            {result.generated_image_url && (
                                <img
                                    src={result.generated_image_url}
                                    alt="Staged room"
                                    className="absolute inset-0 w-full h-full object-cover"
                                    draggable={false}
                                />
                            )}

                            {/* Before (original) — clipped by slider */}
                            <div
                                className="absolute inset-0 overflow-hidden"
                                style={{ width: `${sliderPos}%` }}
                            >
                                <img
                                    src={previewUrl}
                                    alt="Original room"
                                    className="absolute inset-0 w-full h-full object-cover"
                                    style={{
                                        width: sliderRef.current
                                            ? `${sliderRef.current.offsetWidth}px`
                                            : "100vw",
                                        maxWidth: "none",
                                    }}
                                    draggable={false}
                                />
                            </div>

                            {/* Slider handle */}
                            <div
                                className="absolute top-0 bottom-0 z-10"
                                style={{ left: `${sliderPos}%`, transform: "translateX(-50%)" }}
                            >
                                <div className="w-0.5 h-full bg-[var(--color-gold)] shadow-[0_0_8px_rgba(212,175,55,0.5)]" />
                                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-[var(--color-gold)] flex items-center justify-center shadow-[0_0_20px_rgba(212,175,55,0.3)]">
                                    <span className="material-symbols-outlined text-[var(--color-midnight)] text-lg">
                                        drag_indicator
                                    </span>
                                </div>
                            </div>

                            {/* Labels */}
                            <div className="absolute top-4 left-4 z-20 px-3 py-1 bg-black/60 backdrop-blur-sm rounded text-[10px] font-bold uppercase tracking-[0.15em] text-white/80">
                                Before
                            </div>
                            <div className="absolute top-4 right-4 z-20 px-3 py-1 bg-[var(--color-gold)]/80 backdrop-blur-sm rounded text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-midnight)]">
                                After
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center justify-center gap-4 mt-8">
                            <button
                                onClick={handleDownload}
                                className="px-8 py-3 rounded-lg bg-[var(--color-gold)] text-[var(--color-midnight)] font-bold text-xs uppercase tracking-[0.15em] hover:shadow-glow transition-all duration-300 flex items-center gap-2"
                            >
                                <span className="material-symbols-outlined text-sm">download</span>
                                Download Staged Image
                            </button>
                            <button
                                onClick={handleReset}
                                className="px-8 py-3 rounded-lg border border-white/15 text-[var(--color-cream)] font-bold text-xs uppercase tracking-[0.15em] hover:bg-white/5 transition-all duration-300 flex items-center gap-2"
                            >
                                <span className="material-symbols-outlined text-sm">add_photo_alternate</span>
                                Stage Another Room
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
