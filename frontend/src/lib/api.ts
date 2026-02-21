/**
 * GenEstate — API Client
 *
 * All fetch functions for communicating with the backend.
 * Type definitions live in @/types/api.ts and @/types/listing.ts.
 */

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

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// =============================================================================
// Error class
// =============================================================================

export class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.status = status;
        this.name = "ApiError";
    }
}

// =============================================================================
// Auth helpers (internal)
// =============================================================================

function getAuthToken(): string | null {
    if (typeof window === "undefined") return null;
    try {
        const stored = localStorage.getItem("genestate_auth");
        if (!stored) return null;
        const parsed = JSON.parse(stored);
        return parsed.tokens?.access_token || null;
    } catch {
        return null;
    }
}

function authHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
        "Content-Type": "application/json",
    };
    const token = getAuthToken();
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }
    return headers;
}

// =============================================================================
// Listing Generation
// =============================================================================

export async function generateListing(
    input: ListingInput
): Promise<ListingOutput> {
    const res = await fetch(`${API_URL}/api/v1/generate/listing`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(input),
    });

    if (!res.ok) {
        const errorText = await res.text();
        throw new ApiError(
            errorText || "Content generation failed. Please try again.",
            res.status
        );
    }

    return res.json();
}

// =============================================================================
// Health
// =============================================================================

export async function healthCheck(): Promise<boolean> {
    try {
        const res = await fetch(`${API_URL}/health`);
        return res.ok;
    } catch {
        return false;
    }
}

// =============================================================================
// Dashboard
// =============================================================================

export async function fetchDashboardStats(): Promise<DashboardStats> {
    const res = await fetch(`${API_URL}/api/v1/dashboard/stats`, {
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Failed to load dashboard.", res.status);
    }

    return res.json();
}

// =============================================================================
// Saved Listings
// =============================================================================

export async function saveListing(input: SaveListingInput): Promise<SavedListing> {
    const res = await fetch(`${API_URL}/api/v1/listings`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(input),
    });

    if (!res.ok) {
        const errorText = await res.text();
        throw new ApiError(errorText || "Failed to save listing.", res.status);
    }

    return res.json();
}

export async function fetchListings(): Promise<ListingSummary[]> {
    const res = await fetch(`${API_URL}/api/v1/listings`, {
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Failed to load listings.", res.status);
    }

    return res.json();
}

export async function fetchListing(id: string): Promise<SavedListing> {
    const res = await fetch(`${API_URL}/api/v1/listings/${id}`, {
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Listing not found.", res.status);
    }

    return res.json();
}

export async function deleteListing(id: string): Promise<void> {
    const res = await fetch(`${API_URL}/api/v1/listings/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Failed to delete listing.", res.status);
    }
}

// =============================================================================
// Virtual Staging
// =============================================================================

export async function generateStaging(
    file: File,
    style: string
): Promise<StagingJobResponse> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("style", style);

    const token = getAuthToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(`${API_URL}/api/v1/staging/generate`, {
        method: "POST",
        headers,
        body: formData,
    });

    if (!res.ok) {
        const errorText = await res.text();
        throw new ApiError(
            errorText || "Staging failed. Please try again.",
            res.status
        );
    }

    return res.json();
}

export async function fetchStagingJobs(): Promise<StagingJobResponse[]> {
    const res = await fetch(`${API_URL}/api/v1/staging/jobs`, {
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Failed to load staging jobs.", res.status);
    }

    return res.json();
}

// =============================================================================
// Market Intelligence (User-Facing)
// =============================================================================

export async function fetchMarketInsights(area?: string): Promise<MarketInsights> {
    const params = area ? `?area=${encodeURIComponent(area)}` : "";
    const res = await fetch(`${API_URL}/api/v1/market/insights${params}`, {
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Failed to load market insights.", res.status);
    }

    return res.json();
}

export async function fetchMarketAreas(): Promise<string[]> {
    const res = await fetch(`${API_URL}/api/v1/market/areas`, {
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Failed to load market areas.", res.status);
    }

    const data = await res.json();
    return data.areas;
}

// =============================================================================
// Market Data Admin
// =============================================================================

export async function fetchMarketStatus(): Promise<MarketDataStatus> {
    const res = await fetch(`${API_URL}/api/market/status`, {
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Failed to load market data status.", res.status);
    }

    return res.json();
}

export async function refreshMarketData(): Promise<MarketRefreshResult> {
    const res = await fetch(`${API_URL}/api/market/refresh`, {
        method: "POST",
        headers: authHeaders(),
    });

    if (!res.ok) {
        throw new ApiError("Market data refresh failed.", res.status);
    }

    return res.json();
}
