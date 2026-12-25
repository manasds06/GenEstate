"use client";

import { useState } from "react";
import { ChevronsLeftRight } from "lucide-react";

/** Drag, tap or use the arrow keys to compare the original room with the staged one. */
export default function CompareSlider({ before, after, className = "aspect-[4/3]", start = 50 }: {
    before: string;
    after: string;
    className?: string;
    start?: number;
}) {
    const [position, setPosition] = useState(start);
    return (
        <div className={`relative select-none overflow-hidden bg-line has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${className}`}>
            <img src={after} alt="The room with virtual furniture" className="absolute inset-0 size-full object-cover" draggable={false} />
            <img src={before} alt="The empty room" className="absolute inset-0 size-full object-cover" draggable={false}
                style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }} />
            <span className={`absolute left-3 top-3 bg-white px-3 py-1.5 text-ink text-sm font-semibold transition-opacity ${position < 15 ? "opacity-0" : ""}`}>Before</span>
            <span className={`absolute right-3 top-3 bg-ink px-3 py-1.5 text-white text-sm font-semibold transition-opacity ${position > 85 ? "opacity-0" : ""}`}>Virtually staged</span>
            <div className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-white" style={{ left: `${position}%` }}>
                <span className="absolute left-1/2 top-1/2 grid size-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-ink">
                    <ChevronsLeftRight className="size-6" aria-hidden="true" />
                </span>
            </div>
            <input type="range" min={0} max={100} value={position} onChange={(e) => setPosition(Number(e.target.value))}
                aria-label="Compare the empty and staged room" aria-valuetext={`${position}% empty room`}
                className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
        </div>
    );
}
