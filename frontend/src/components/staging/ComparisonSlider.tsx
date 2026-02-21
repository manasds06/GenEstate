"use client";

import { useRef, useCallback, useEffect } from "react";
import Image from "next/image";

// =============================================================================
// TYPES
// =============================================================================

interface ComparisonSliderProps {
    originalUrl: string;
    generatedUrl: string;
    sliderPos: number;
    onSliderPosChange: (pos: number) => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function ComparisonSlider({
    originalUrl,
    generatedUrl,
    sliderPos,
    onSliderPosChange,
}: ComparisonSliderProps) {
    const sliderRef = useRef<HTMLDivElement>(null);
    const isDragging = useRef(false);

    const handleMove = useCallback(
        (clientX: number) => {
            if (!isDragging.current || !sliderRef.current) return;
            const rect = sliderRef.current.getBoundingClientRect();
            const newPos = Math.min(Math.max(((clientX - rect.left) / rect.width) * 100, 0), 100);
            onSliderPosChange(newPos);
        },
        [onSliderPosChange]
    );

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => handleMove(e.clientX);
        const handleTouchMove = (e: TouchEvent) => handleMove(e.touches[0].clientX);
        const handleEnd = () => { isDragging.current = false; };

        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleEnd);
        window.addEventListener("touchmove", handleTouchMove);
        window.addEventListener("touchend", handleEnd);

        return () => {
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleEnd);
            window.removeEventListener("touchmove", handleTouchMove);
            window.removeEventListener("touchend", handleEnd);
        };
    }, [handleMove]);

    return (
        <div
            ref={sliderRef}
            className="relative rounded-xl overflow-hidden border border-white/10 aspect-[16/10] cursor-col-resize select-none"
            onMouseDown={() => { isDragging.current = true; }}
            onTouchStart={() => { isDragging.current = true; }}
        >
            {/* Original (left side) */}
            <div className="absolute inset-0">
                <Image
                    src={originalUrl}
                    alt="Original"
                    fill
                    className="object-cover"
                    unoptimized
                />
            </div>

            {/* Generated (right side, clipped) */}
            <div
                className="absolute inset-0"
                style={{ clipPath: `inset(0 0 0 ${sliderPos}%)` }}
            >
                <Image
                    src={generatedUrl}
                    alt="AI Staged"
                    fill
                    className="object-cover"
                    unoptimized
                />
            </div>

            {/* Slider line */}
            <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/80 z-10 pointer-events-none"
                style={{ left: `${sliderPos}%` }}
            >
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-lg pointer-events-auto cursor-col-resize">
                    <span className="material-symbols-outlined text-base text-[var(--color-midnight)]">
                        drag_indicator
                    </span>
                </div>
            </div>

            {/* Labels */}
            <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-sm px-3 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider text-white/80">
                Original
            </div>
            <div className="absolute top-3 right-3 bg-[var(--color-gold)]/80 backdrop-blur-sm px-3 py-1.5 rounded text-[10px] font-bold uppercase tracking-wider text-[var(--color-midnight)]">
                AI Staged
            </div>
        </div>
    );
}
