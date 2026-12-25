"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;

export function photoProblem(file: File): string | null {
    if (!TYPES.includes(file.type)) return "Use a JPEG, PNG or WebP photo.";
    if (file.size > MAX_BYTES) return "This photo is over 10 MB. Use a smaller one.";
    return null;
}

/** Choose photos with a click, the keyboard or by dropping them. */
export default function PhotoDrop({ onFiles, multiple = false, compact = false }: {
    onFiles: (files: File[]) => void;
    multiple?: boolean;
    compact?: boolean;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [over, setOver] = useState(false);
    return (
        <div>
            <button type="button" onClick={() => input.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setOver(true); }}
                onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); const files = Array.from(e.dataTransfer.files); if (files.length) onFiles(multiple ? files : files.slice(0, 1)); }}
                className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 text-center transition-colors ${compact ? "py-7" : "min-h-80 py-12"} ${over ? "border-teal bg-sky" : "border-[#8fa4ac] bg-ground hover:border-teal hover:bg-sky/50"}`}>
                <ImagePlus className={compact ? "size-7 text-teal" : "size-11 text-teal"} aria-hidden="true" />
                <span className={compact ? "font-semibold" : "text-xl font-bold tracking-tight"}>{multiple ? "Choose photos or drop them here" : "Choose a photo or drop it here"}</span>
                <span className="text-sm text-soft">JPEG, PNG or WebP, up to 10 MB</span>
            </button>
            <input ref={input} type="file" accept={TYPES.join(",")} multiple={multiple} className="hidden" tabIndex={-1} aria-hidden="true"
                onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ""; if (files.length) onFiles(files); }} />
        </div>
    );
}
