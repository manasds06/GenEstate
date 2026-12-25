/**
 * Keeps a half-filled listing form across reloads and an expired sign-in, and
 * remembers the agent's sign-off. Both are stored per account in this browser.
 */
import type { StagingImageRef } from "@/types/api";
import { ListingInput, ListingOutput, ListingStyle, ListingTone, PropertyType } from "@/types/listing";

/** The three pieces and selling points, as the user may have edited them. */
export interface CopyText {
    mls: string;
    instagram: string;
    subject: string;
    email: string;
    /** One selling point per line */
    points: string;
}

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

function read<T>(storage: Storage, key: string): Partial<T> {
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
        ...read<ListingForm>(localStorage, signOffKey(userId)),
        ...read<ListingForm>(sessionStorage, draftKey(userId)),
    };
}

export const saveDraft = (userId: string, form: Partial<ListingForm>) => write(sessionStorage, draftKey(userId), form);

/** Copy that was paid for but not saved yet, so opening another page does not lose it. */
export interface UnsavedCopy {
    input: ListingInput;
    text: CopyText;
    checks: ListingOutput["claim_check"];
    photos: StagingImageRef[];
}

const copyKey = (userId: string) => `genestate-unsaved:${userId}`;

export function loadUnsavedCopy(userId: string): UnsavedCopy | null {
    const copy = read<UnsavedCopy>(sessionStorage, copyKey(userId));
    return copy.input && copy.text ? (copy as UnsavedCopy) : null;
}

export const saveUnsavedCopy = (userId: string, copy: UnsavedCopy | null) =>
    copy ? write(sessionStorage, copyKey(userId), copy) : sessionStorage.removeItem(copyKey(userId));

export const clearDraft = (userId: string) => sessionStorage.removeItem(draftKey(userId));

export const saveSignOff = (userId: string, form: ListingForm) =>
    write(localStorage, signOffKey(userId), { agentName: form.agentName, brokerage: form.brokerage });
