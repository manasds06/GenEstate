/**
 * GenEstate — Shared Format Helpers
 *
 * Centralised formatting utilities used across MarketPulse, Market page,
 * and Listings pages. Uses loose `!= null` checks to safely handle both
 * null and undefined values (Item #17 fix baked in).
 */

/** $123K format */
export const fmtPrice = (v: number | null | undefined): string =>
    v != null ? `$${(v / 1000).toFixed(0)}K` : "—";

/** $1,234,567 format */
export const fmtPriceFull = (v: number | null | undefined): string =>
    v != null ? `$${v.toLocaleString()}` : "—";

/** Locale-formatted number */
export const fmtNum = (v: number | null | undefined): string =>
    v != null ? v.toLocaleString() : "—";

/** Percentage with sign: +3.2% / -1.8% */
export const fmtPct = (v: number | null | undefined): string =>
    v != null ? `${v > 0 ? "+" : ""}${v.toFixed(1)}%` : "—";

/** Interest rate: 4.31% */
export const fmtRate = (v: number | null | undefined): string =>
    v != null ? `${v.toFixed(2)}%` : "—";

/** Tailwind colour class for a percentage value (green/red/neutral) */
export const pctColor = (v: number | null | undefined): string =>
    v == null
        ? "text-[var(--color-cream-muted)]"
        : v > 0
            ? "text-emerald-400"
            : v < 0
                ? "text-red-400"
                : "text-[var(--color-cream)]";

/** Format a price for display (1,234,567 — no dollar sign) */
export const formatPrice = (val: number): string =>
    val.toLocaleString("en-US");
