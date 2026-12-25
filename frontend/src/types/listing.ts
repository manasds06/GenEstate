/* =========================================================================
   GenEstate — Listing Types
   Mirrors backend Pydantic models exactly
   ========================================================================= */

export enum ListingStyle {
    LUXURY = "luxury",
    COZY = "cozy",
    MODERN = "modern",
    INVESTMENT = "investment",
    FAMILY = "family",
    FARMHOUSE = "farmhouse",
    URBAN = "urban",
    CLASSIC = "classic",
}

export enum ListingTone {
    PROFESSIONAL = "professional",
    WITTY = "witty",
    URGENT = "urgent",
    WARM = "warm",
    BOLD = "bold",
}

export interface ListingInput {
    address: string;
    price: number;
    bedrooms: number;
    bathrooms: number;
    sqft: number;
    features?: string[];
    style?: ListingStyle;
    tone?: ListingTone;
    neighborhood?: string;
    property_type?: PropertyType;
    agent_name?: string;
    brokerage?: string;
}

export interface ChannelClaimCheck {
    n_claims: number;
    flagged_before: string[];
    flagged_after: string[];
    rewritten: boolean;
    wording: { rule: string; severity: "violation" | "review"; text: string; why: string; source: string }[];
}

export interface RAGContextSummary {
    total_chunks_used: number;
    avg_similarity: number;
    reference_styles: string[];
}

export interface ListingOutput {
    mls_description: string;
    instagram_caption: string;
    email_subject_line: string;
    email_body: string;
    key_selling_points: string[];
    rag_context: RAGContextSummary;
    /** null when the check was off or could not run */
    claim_check: Record<"mls" | "instagram" | "email", ChannelClaimCheck> | null;
}

export const PROPERTY_TYPE_LABELS = {
    detached: "Detached",
    "semi-detached": "Semi-detached",
    townhouse: "Townhouse",
    condo: "Condo",
    multi_family: "Multi-family",
} as const;
export type PropertyType = keyof typeof PROPERTY_TYPE_LABELS;

/* Display labels for enum dropdowns */
export const STYLE_LABELS: Record<ListingStyle, string> = {
    [ListingStyle.LUXURY]: "Luxury",
    [ListingStyle.COZY]: "Cozy",
    [ListingStyle.MODERN]: "Modern",
    [ListingStyle.INVESTMENT]: "Investment",
    [ListingStyle.FAMILY]: "Family",
    [ListingStyle.FARMHOUSE]: "Farmhouse",
    [ListingStyle.URBAN]: "Urban",
    [ListingStyle.CLASSIC]: "Classic",
};

export const TONE_LABELS: Record<ListingTone, string> = {
    [ListingTone.PROFESSIONAL]: "Professional",
    [ListingTone.WITTY]: "Witty",
    [ListingTone.URGENT]: "Urgent",
    [ListingTone.WARM]: "Warm",
    [ListingTone.BOLD]: "Bold",
};
