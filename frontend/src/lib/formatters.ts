/** Shared display helpers. Missing values show as "–". */

type Maybe = number | null | undefined;

export const fmtNum = (v: Maybe): string => (v != null ? v.toLocaleString("en-CA") : "–");
export const fmtPrice = (v: Maybe): string => (v != null ? `$${v.toLocaleString("en-CA")}` : "–");
export const fmtPct = (v: Maybe): string => (v != null ? `${v > 0 ? "+" : ""}${v.toFixed(1)}%` : "–");
export const fmtRate = (v: Maybe): string => (v != null ? `${v.toFixed(2)}%` : "–");

export const plural = (n: number, one: string, many = `${one}s`): string => `${fmtNum(n)} ${n === 1 ? one : many}`;

export const fmtDate = (iso: string): string =>
    new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });

/** A calendar date such as "2026-12-23", without shifting it by the time zone. */
export const fmtDay = (day: string): string =>
    /^\d{4}-\d{2}-\d{2}$/.test(day) ? fmtDate(`${day}T12:00:00`) : day;

export const LISTING_COST = 1;
export const STAGING_COST = 5;

interface Account { credits: number; subscription_tier: string }

export const isUnlimited = (user: Account): boolean => user.subscription_tier === "agency";
export const creditLabel = (user: Account): string => (isUnlimited(user) ? "Unlimited" : plural(user.credits, "credit"));

const PLANS: Record<string, string> = { starter: "Starter", pro: "Professional", agency: "Agency" };
export const planLabel = (tier: string): string => PLANS[tier] ?? "Free";
