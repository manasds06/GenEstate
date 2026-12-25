/* =========================================================================
   GenEstate — API Types
   Type definitions for all backend API responses and request payloads.
   ========================================================================= */

// =============================================================================
// Dashboard
// =============================================================================

export interface RecentListingItem {
    id: string;
    address: string;
    price: number;
    style: string | null;
    created_at: string;
}

export interface DashboardStats {
    total_listings: number;
    credits_remaining: number;
    credits_used: number;
    subscription_tier: string;
    recent_listings: RecentListingItem[];
}

// =============================================================================
// Listings (saved generations)
// =============================================================================

export interface StagingImageRef {
    original_url: string;
    staged_url: string;
    style: string;
    room_type: string;
}

export interface SaveListingInput {
    address: string;
    price: number;
    bedrooms: number;
    bathrooms: number;
    sqft: number;
    style?: string;
    tone?: string;
    features?: string[];
    mls_description: string;
    instagram_caption: string;
    email_subject_line: string;
    email_body?: string;
    key_selling_points: string[];
    staging_images?: StagingImageRef[];
}

export interface ListingSummary {
    id: string;
    address: string;
    price: number;
    bedrooms: number;
    bathrooms: number;
    sqft: number;
    style: string | null;
    has_staged_images: boolean;
    created_at: string;
}

export interface SavedListing extends SaveListingInput {
    id: string;
    staging_images?: StagingImageRef[];
    created_at: string;
}

// =============================================================================
// Virtual Staging
// =============================================================================

export interface StagingJobResponse {
    id: string;
    status: string;
    style: string;
    detected_room_type: string | null;
    original_image_url: string;
    generated_image_url: string | null;
    error_message: string | null;
    credits_charged: number;
    created_at: string;
    completed_at: string | null;
}

// =============================================================================
// Market Intelligence (User-Facing)
// =============================================================================

export interface BocRates {
    five_year_fixed: number | null;
    one_to_three_year_fixed: number | null;
    variable_rate: number | null;
    overnight_rate: number | null;
    as_of: string;
}

export interface AreaOverall {
    avg_price: number | null;
    sales: number | null;
    active_listings: number | null;
    dom: number | null;
    new_listings: number | null;
}

export interface AreaByType {
    type: string;
    avg_price: number | null;
    sales: number | null;
    dom: number | null;
}

export interface AreaStats {
    area: string;
    overall: AreaOverall;
    by_type: AreaByType[];
}

export interface CreaStats {
    avg_price: number | null;
    sales_mom_pct: number | null;
    sales_yoy_pct: number | null;
    new_listings_mom_pct: number | null;
    hpi_yoy_pct: number | null;
    hpi_mom_pct: number | null;
    sales_to_new_listings_ratio: number | null;
    months_of_inventory: number | null;
    avg_price_yoy_pct: number | null;
}

export interface MarketInsights {
    rates: BocRates | null;
    national_stats: CreaStats | null;
    area_stats: AreaStats | null;
    available_areas: string[];
}

// =============================================================================
// Market Data Admin
// =============================================================================

export interface MarketSourceStatus {
    enabled: boolean;
    last_refresh: string | null;
    chunks: number;
    stale: boolean;
}

export interface MarketDataStatus {
    status: string;
    sources: {
        bank_of_canada: MarketSourceStatus;
        crea: MarketSourceStatus;
        trreb: MarketSourceStatus;
    };
}

export interface MarketRefreshResult {
    message: string;
    results: Record<string, { status: string; chunks?: number; areas?: number; age_hours?: number }>;
}
