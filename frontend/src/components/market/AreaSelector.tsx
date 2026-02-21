"use client";

// =============================================================================
// TYPES
// =============================================================================

interface AreaSelectorProps {
    areas: string[];
    selectedArea: string;
    onAreaChange: (area: string) => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function AreaSelector({ areas, selectedArea, onAreaChange }: AreaSelectorProps) {
    if (areas.length === 0) return null;

    return (
        <div className="relative">
            <select
                value={selectedArea}
                onChange={(e) => onAreaChange(e.target.value)}
                className="bg-[#111620] border border-white/10 text-[var(--color-cream)] py-2 px-4 pr-10 rounded-sm text-sm focus:border-[var(--color-gold)] focus:ring-0 appearance-none font-sans"
            >
                <option value="">All Areas</option>
                {areas.map((a) => (
                    <option key={a} value={a}>
                        {a}
                    </option>
                ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-[var(--color-gold)]">
                <span className="material-symbols-outlined text-xs">
                    expand_more
                </span>
            </div>
        </div>
    );
}
