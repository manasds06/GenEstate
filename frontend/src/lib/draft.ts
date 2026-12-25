/**
 * Keeps a half-filled listing form across reloads and an expired sign-in, and
 * remembers the agent's sign-off. Both are stored per account in this browser.
 */
import { ListingStyle, ListingTone, PropertyType } from "@/types/listing";

export interface ListingForm {
    address: string;
    neighborhood: string;
    propertyType: PropertyType;
    price: string;
    sqft: string;
    bedrooms: string;
    bathrooms: string;
    features: string[];
    style: ListingStyle;
    tone: ListingTone;
    agentName: string;
    brokerage: string;
}

const draftKey = (userId: string) => `genestate-draft:${userId}`;
const signOffKey = (userId: string) => `genestate-signoff:${userId}`;

function read(storage: Storage, key: string): Partial<ListingForm> {
    try {
        return JSON.parse(storage.getItem(key) || "{}") ?? {};
    } catch {
        return {};
    }
}

function write(storage: Storage, key: string, value: object) {
    try {
        storage.setItem(key, JSON.stringify(value));
    } catch {
        // Storage is full or blocked: the form still works, it just isn't remembered.
    }
}

export function loadDraft(userId: string, fallbackName: string): ListingForm {
    return {
        address: "", neighborhood: "", propertyType: "detached",
        price: "", sqft: "", bedrooms: "", bathrooms: "", features: [],
        style: ListingStyle.MODERN, tone: ListingTone.PROFESSIONAL,
        agentName: fallbackName, brokerage: "",
        ...read(localStorage, signOffKey(userId)),
        ...read(sessionStorage, draftKey(userId)),
    };
}

export const saveDraft = (userId: string, form: Partial<ListingForm>) => write(sessionStorage, draftKey(userId), form);

export const clearDraft = (userId: string) => sessionStorage.removeItem(draftKey(userId));

export const saveSignOff = (userId: string, form: ListingForm) =>
    write(localStorage, signOffKey(userId), { agentName: form.agentName, brokerage: form.brokerage });
