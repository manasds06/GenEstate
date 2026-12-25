"use client";

import { STAGING_STYLES } from "@/lib/constants";
import { ApiError, generateStaging } from "@/lib/api";

// =============================================================================
// TYPES
// =============================================================================

export interface StagedImage {
    id: string;
    file: File;
    preview: string;
    original_url: string;
    staged_url: string;
    style: string;
    room_type: string;
    status: "idle" | "staging" | "done" | "error" | "invalid";
    error?: string;
}

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;

interface StagingPanelProps {
    stagingPhotos: StagedImage[];
    setStagingPhotos: React.Dispatch<React.SetStateAction<StagedImage[]>>;
    stagingStyle: string;
    setStagingStyle: (style: string) => void;
    refreshUser: () => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function StagingPanel({
    stagingPhotos,
    setStagingPhotos,
    stagingStyle,
    setStagingStyle,
    refreshUser,
}: StagingPanelProps) {
    const addFiles = (files: File[]) =>
        setStagingPhotos((prev) => [
            ...prev,
            ...files.map((file): StagedImage => {
                const problem = !IMAGE_TYPES.includes(file.type)
                    ? "Use a JPEG, PNG or WebP photo"
                    : file.size > MAX_BYTES
                        ? "Photo is over 10MB"
                        : undefined;
                return {
                    id: crypto.randomUUID(),
                    file,
                    preview: URL.createObjectURL(file),
                    original_url: "",
                    staged_url: "",
                    style: "",
                    room_type: "",
                    status: problem ? "invalid" : "idle",
                    error: problem,
                };
            }),
        ]);

    const update = (id: string, changes: Partial<StagedImage>) =>
        setStagingPhotos((prev) => prev.map((p) => (p.id === id ? { ...p, ...changes } : p)));

    const waiting = stagingPhotos.filter((p) => p.status === "idle" || p.status === "error");
    const busy = stagingPhotos.some((p) => p.status === "staging");

    const stageAll = async () => {
        for (const photo of waiting) {
            update(photo.id, { status: "staging", error: undefined });
            try {
                const res = await generateStaging(photo.file, stagingStyle);
                update(photo.id, {
                    status: "done",
                    original_url: res.original_image_url,
                    staged_url: res.generated_image_url || "",
                    room_type: res.detected_room_type || "Room",
                    style: res.style,
                });
            } catch (err) {
                update(photo.id, {
                    status: "error",
                    error: err instanceof ApiError ? err.message : "Staging failed. Please try again.",
                });
                // No credits or no quota: the remaining photos would fail the same way.
                if (err instanceof ApiError && [0, 401, 402, 429].includes(err.status)) break;
            }
        }
        refreshUser();
    };

    return (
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
                        <h2 className="text-4xl sm:text-7xl font-serif font-thin leading-tight text-[var(--color-cream)]">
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
                            addFiles(Array.from(e.dataTransfer.files));
                        }}
                        className="border-2 border-dashed border-white/15 hover:border-[var(--color-gold)]/50 rounded-xl p-12 text-center transition-all duration-300 cursor-pointer bg-white/[0.02] hover:bg-white/[0.04]"
                        onClick={() => {
                            const input = document.createElement("input");
                            input.type = "file";
                            input.accept = IMAGE_TYPES.join(",");
                            input.multiple = true;
                            input.onchange = (e) => {
                                addFiles(Array.from((e.target as HTMLInputElement).files || []));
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
                                    <div key={photo.id} className="relative group rounded-xl overflow-hidden border border-white/10">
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
                                        {(photo.status === "error" || photo.status === "invalid") && (
                                            <div className="absolute bottom-0 left-0 right-0 bg-red-500/80 px-2 py-1 text-xs text-white">{photo.error || "Failed"}</div>
                                        )}
                                        {photo.room_type && (
                                            <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-[10px] text-[var(--color-gold)] uppercase tracking-wider">{photo.room_type}</div>
                                        )}
                                        <button
                                            onClick={(e) => { e.stopPropagation(); setStagingPhotos(prev => prev.filter((p) => p.id !== photo.id)); }}
                                            className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 bg-black/60 rounded-full p-1 transition-opacity"
                                        >
                                            <span className="material-symbols-outlined text-sm text-white">close</span>
                                        </button>
                                    </div>
                                ))}
                            </div>

                            {/* Stage All button */}
                            {waiting.length > 0 && (
                                <div className="flex justify-center">
                                    <button
                                        onClick={stageAll}
                                        disabled={busy}
                                        className="inline-flex items-center gap-3 px-10 py-4 bg-[var(--color-gold)] text-[var(--color-midnight)] font-bold text-xs uppercase tracking-widest rounded-sm hover:bg-white transition-colors shadow-lg"
                                    >
                                        <span className="material-symbols-outlined text-base">auto_awesome</span>
                                        {busy ? "Staging..." : waiting.some((p) => p.status === "error") ? "Try Again" : "Stage All Photos"}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
