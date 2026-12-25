/** Virtual staging styles. The values match the backend's StagingStyle. */
export const STAGING_STYLES = [
    { value: "modern", label: "Modern", desc: "Clean lines, neutral tones" },
    { value: "minimalist", label: "Minimalist", desc: "A few calm, simple pieces" },
    { value: "luxury", label: "Luxury", desc: "Jewel tones, marble and gold" },
    { value: "scandinavian", label: "Scandinavian", desc: "Light wood and pastels" },
    { value: "industrial", label: "Industrial", desc: "Dark leather, metal, loft feel" },
    { value: "mid_century", label: "Mid-century", desc: "Tapered legs, retro patterns" },
    { value: "farmhouse", label: "Farmhouse", desc: "Rustic wood, woven accents" },
    { value: "coastal", label: "Coastal", desc: "Blue, sand and rattan" },
    { value: "contemporary", label: "Contemporary", desc: "Mixed materials, bold art" },
    { value: "traditional", label: "Traditional", desc: "Classic shapes, rich wood" },
] as const;

export const stagingStyleLabel = (value: string): string =>
    STAGING_STYLES.find((s) => s.value === value)?.label ?? value;
