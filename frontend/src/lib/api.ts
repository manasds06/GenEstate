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

export async function generateListing(
    input: ListingInput
): Promise<ListingOutput> {
    const res = await fetch(`${API_URL}/api/v1/generate/listing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
