"use client";

import { STAGING_STYLES } from "@/lib/constants";

// =============================================================================
// TYPES
// =============================================================================

interface StylePickerProps {
    selectedStyle: string;
    onStyleChange: (style: string) => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function StylePicker({ selectedStyle, onStyleChange }: StylePickerProps) {
    return (
        <div className="grid grid-cols-2 gap-3">
            {STAGING_STYLES.map((s) => (
                <button
                    key={s.value}
                    onClick={() => onStyleChange(s.value)}
                    className={`
                        group relative p-4 rounded-lg border text-left transition-all duration-200
                        ${selectedStyle === s.value
                            ? "border-[var(--color-gold)] bg-[var(--color-gold)]/10 shadow-[0_0_20px_rgba(212,175,55,0.1)]"
                            : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]"
                        }
                    `}
                >
                    <div className="flex items-center gap-3">
                        <span
                            className={`material-symbols-outlined text-lg transition-colors ${selectedStyle === s.value
                                ? "text-[var(--color-gold)]"
                                : "text-white/40 group-hover:text-white/60"
                                }`}
                        >
                            {s.icon}
                        </span>
                        <div>
                            <span
                                className={`text-sm font-semibold transition-colors block ${selectedStyle === s.value
                                    ? "text-[var(--color-cream)]"
                                    : "text-white/70"
                                    }`}
                            >
                                {s.label}
                            </span>
                            <span className="text-[10px] text-white/40 leading-tight">
                                {s.desc}
                            </span>
                        </div>
                        {selectedStyle === s.value && (
                            <span className="ml-auto material-symbols-outlined text-[var(--color-gold)] text-sm">
                                check_circle
                            </span>
                        )}
                    </div>
                </button>
            ))}
        </div>
    );
}
