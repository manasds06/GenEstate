import { ListingInput, ListingOutput } from "@/types/listing";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export class ApiError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.status = status;
        this.name = "ApiError";
    }
}

/**
 * Get the stored auth token from localStorage.
 */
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

/**
 * Build headers with optional auth token.
 */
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

export async function healthCheck(): Promise<boolean> {
    try {
        const res = await fetch(`${API_URL}/health`);
        return res.ok;
    } catch {
        return false;
    }
}
// =============================================================================
// Dashboard API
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
// Listings API (saved generations)
// =============================================================================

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
    staging_images?: { original_url: string; staged_url: string; style: string; room_type: string }[];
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
    staging_images?: { original_url: string; staged_url: string; style: string; room_type: string }[];
    created_at: string;
}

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
// Virtual Staging API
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
