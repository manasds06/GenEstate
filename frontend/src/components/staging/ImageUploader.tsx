"use client";

import { useRef, useState } from "react";

// =============================================================================
// TYPES
// =============================================================================

interface ImageUploaderProps {
    onFileSelect: (file: File) => void;
    error: string | null;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function ImageUploader({ onFileSelect, error }: ImageUploaderProps) {
    const [dragActive, setDragActive] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (file: File) => {
        const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
        if (!allowed.includes(file.type)) {
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            return;
        }
        onFileSelect(file);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragActive(false);
        if (e.dataTransfer.files?.[0]) {
            handleFileSelect(e.dataTransfer.files[0]);
        }
    };

    return (
        <div className="border-b border-white/5 pb-12">
            <div
                onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`
                    relative border-2 border-dashed rounded-2xl p-16 text-center cursor-pointer
                    transition-all duration-300 group
                    ${dragActive
                        ? "border-[var(--color-gold)] bg-[var(--color-gold)]/5 shadow-[0_0_40px_rgba(212,175,55,0.1)]"
                        : "border-white/10 hover:border-white/20 bg-white/[0.02] hover:bg-white/[0.04]"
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

                <div className="flex flex-col items-center gap-4">
                    <div className={`
                        w-20 h-20 rounded-2xl flex items-center justify-center transition-all duration-300
                        ${dragActive
                            ? "bg-[var(--color-gold)]/20"
                            : "bg-white/5 group-hover:bg-white/10"
                        }
                    `}>
                        <span className={`
                            material-symbols-outlined text-4xl transition-colors
                            ${dragActive
                                ? "text-[var(--color-gold)]"
                                : "text-white/30 group-hover:text-white/50"
                            }
                        `}>
                            add_photo_alternate
                        </span>
                    </div>

                    <div>
                        <p className="text-lg font-medium text-[var(--color-cream)] mb-1">
                            {dragActive ? "Drop your image here" : "Upload a room photo"}
                        </p>
                        <p className="text-sm text-[var(--color-cream-muted)]">
                            Drag & drop or click to browse · JPEG, PNG, WebP · Max 10MB
                        </p>
                    </div>

                    <div className="flex items-center gap-6 mt-2 text-[var(--color-cream-muted)]">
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
            </div>

            {error && (
                <div className="mt-4 p-4 border border-red-500/30 bg-red-500/10 rounded-sm text-red-400 text-sm">
                    {error}
                </div>
            )}
        </div>
    );
}
