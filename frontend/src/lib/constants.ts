/**
 * GenEstate — Shared Constants
 *
 * Single source of truth for constants used across multiple pages.
 */

/** Virtual staging style options (used in generate/ and staging/ pages) */
export const STAGING_STYLES = [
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
] as const;

/** Type for a staging style entry */
export type StagingStyle = (typeof STAGING_STYLES)[number];
