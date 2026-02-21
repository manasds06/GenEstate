/**
 * GenEstate — Address Parsing Utilities
 *
 * GTA-aware city extraction from addresses, consolidated from
 * MarketPulse.tsx, generate/page.tsx, and listings/[id]/page.tsx.
 *
 * Uses the robust GTA-aware implementation from MarketPulse.tsx
 * as the canonical version.
 */

/** Known GTA cities for best-effort address matching */
export const GTA_CITIES = [
    "Toronto",
    "Mississauga",
    "Brampton",
    "Markham",
    "Vaughan",
    "Richmond Hill",
    "Oakville",
    "Burlington",
    "Oshawa",
    "Ajax",
    "Pickering",
    "Whitby",
    "Milton",
    "Newmarket",
    "Aurora",
    "King City",
    "Caledon",
    "Halton Hills",
    "East Gwillimbury",
    "Georgina",
];

/**
 * Extract city name from a standard address string.
 *
 * Handles:
 *  - "45 King St, Toronto, ON M5V 1J2"   → "Toronto"
 *  - "123 Main St, Mississauga, Ontario"  → "Mississauga"
 *  - "Toronto"                            → "Toronto"
 *  - "45 King St Toronto"                 → "Toronto" (best effort)
 *
 * Known GTA cities are matched against the address for best-effort extraction.
 */
export function extractCityFromAddress(address: string): string | null {
    if (!address || address.trim().length < 2) return null;

    const cleaned = address.trim();

    // Strategy 1: Comma-separated — take the 2nd segment (city)
    const parts = cleaned.split(",").map((s) => s.trim());
    if (parts.length >= 2) {
        // Remove postal code / province if glued to city
        const candidate = parts[1]
            .replace(/\b(ON|Ontario|AB|BC|QC|MB|SK|NS|NB|PE|NL|NT|NU|YT)\b.*/i, "")
            .trim();
        if (candidate.length > 1) return candidate;
    }

    // Strategy 2: Check if any known GTA city name appears in the string
    const lower = cleaned.toLowerCase();
    for (const city of GTA_CITIES) {
        if (lower.includes(city.toLowerCase())) return city;
    }

    // Strategy 3: If it's a single word, treat it as the city name
    if (!cleaned.includes(",") && !cleaned.match(/\d/)) {
        return cleaned;
    }

    return null;
}

/** Simple city extraction: take the 2nd comma-separated part */
export function cityFromAddress(addr: string): string {
    const parts = addr.split(",").map((s) => s.trim());
    return parts.length >= 2 ? parts[1] : "";
}

/** Street portion only: take the 1st comma-separated part */
export function shortAddress(addr: string): string {
    return addr.split(",")[0]?.trim() || addr;
}
