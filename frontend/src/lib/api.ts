/**
 * GenEstate — API Client
 *
 * All fetch functions for communicating with the backend.
 * Type definitions live in @/types/api.ts and @/types/listing.ts.
 */

import { ApiError, authFetch, errorMessage } from "@/lib/session";
import { ListingInput, ListingOutput } from "@/types/listing";
import type {
    DashboardStats,
    SaveListingInput,
    SavedListing,
    ListingSummary,
    StagingJobResponse,
    MarketInsights,
    MarketDataStatus,
    MarketRefreshResult,
} from "@/types/api";

// Re-export types so existing consumers using `import { X } from "@/lib/api"` still work
export type {
    DashboardStats,
    RecentListingItem,
    SaveListingInput,
    SavedListing,
    ListingSummary,
    StagingImageRef,
    StagingJobResponse,
    BocRates,
    AreaOverall,
    AreaByType,
    AreaStats,
    CreaStats,
    MarketInsights,
    MarketSourceStatus,
    MarketDataStatus,
    MarketRefreshResult,
} from "@/types/api";

export { ApiError } from "@/lib/session";

/** Authenticated JSON request. Throws ApiError with a message fit to show. */
async function request<T>(path: string, fallback: string, init: RequestInit = {}): Promise<T> {
    const headers = init.body instanceof FormData ? undefined : { "Content-Type": "application/json" };
    const res = await authFetch(path, { ...init, headers });
    if (!res.ok) throw new ApiError(await errorMessage(res, fallback), res.status);
    return res.status === 204 ? (undefined as T) : res.json();
}

// =============================================================================
// Listing Generation
// =============================================================================

export const generateListing = (input: ListingInput) =>
    request<ListingOutput>("/api/v1/generate/listing", "Content generation failed. Please try again.", {
        method: "POST",
        body: JSON.stringify(input),
    });

// =============================================================================
// Dashboard
// =============================================================================

export const fetchDashboardStats = () =>
    request<DashboardStats>("/api/v1/dashboard/stats", "Failed to load dashboard.");

// =============================================================================
// Saved Listings
// =============================================================================

export const saveListing = (input: SaveListingInput) =>
    request<SavedListing>("/api/v1/listings", "Failed to save listing.", {
        method: "POST",
        body: JSON.stringify(input),
    });

export const fetchListings = () =>
    request<ListingSummary[]>("/api/v1/listings", "Failed to load listings.");

export const fetchListing = (id: string) =>
    request<SavedListing>(`/api/v1/listings/${id}`, "Failed to load listing.");

export const deleteListing = (id: string) =>
    request<void>(`/api/v1/listings/${id}`, "Failed to delete listing.", { method: "DELETE" });

// =============================================================================
// Virtual Staging
// =============================================================================

export function generateStaging(file: File, style: string): Promise<StagingJobResponse> {
    const body = new FormData();
    body.append("file", file);
    body.append("style", style);
    return request("/api/v1/staging/generate", "Staging failed. Please try again.", { method: "POST", body });
}

// =============================================================================
// Market Data
// =============================================================================

export const fetchMarketInsights = (area?: string) =>
    request<MarketInsights>(
        `/api/v1/market/insights${area ? `?area=${encodeURIComponent(area)}` : ""}`,
        "Failed to load market insights."
    );

export const fetchMarketAreas = () =>
    request<{ areas: string[] }>("/api/v1/market/areas", "Failed to load market areas.").then((d) => d.areas);

// =============================================================================
// Market Data Admin
// =============================================================================

export const fetchMarketStatus = () =>
    request<MarketDataStatus>("/api/market/status", "Failed to load market data status.");

export const refreshMarketData = () =>
    request<MarketRefreshResult>("/api/market/refresh", "Market data refresh failed.", { method: "POST" });
