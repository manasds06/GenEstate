/**
 * The front door that stands in for a home we have no photo of. The listing
 * style picks the door, the address puts its number on the wall.
 */

type Kind = "double" | "round" | "lites" | "pair" | "panels" | "brace" | "grid" | "fan";

const LOOKS: Record<string, { wall: string; line: string; door: string; dark: string; trim: string; brick?: boolean; kind: Kind }> = {
    luxury: { wall: "#dcdad2", line: "#cbc8be", door: "#1b2d36", dark: "#0e1c22", trim: "#ffffff", kind: "double" },
    cozy: { wall: "#f2cfae", line: "#e6bd97", door: "#b2452d", dark: "#8c321e", trim: "#fff8ee", kind: "round" },
    modern: { wall: "#b7c8cf", line: "#a6b9c1", door: "#ffc53d", dark: "#dd9f12", trim: "#24383f", kind: "lites" },
    investment: { wall: "#b65c4d", line: "#a14d3f", door: "#f5efe4", dark: "#cfc4b2", trim: "#ffffff", brick: true, kind: "pair" },
    family: { wall: "#b9dbe6", line: "#a4ccd9", door: "#dd503a", dark: "#b53a26", trim: "#ffffff", kind: "panels" },
    farmhouse: { wall: "#eef2ef", line: "#d9e0dc", door: "#2f6152", dark: "#204639", trim: "#ffffff", kind: "brace" },
    urban: { wall: "#647e89", line: "#58717c", door: "#16272e", dark: "#0b171c", trim: "#dbe5e8", kind: "grid" },
    classic: { wall: "#a65545", line: "#934838", door: "#0b5563", dark: "#083f4a", trim: "#fdf8ef", brick: true, kind: "fan" },
};

const GLASS = "#dff1f6";

function Leaf({ kind, x, w, door, dark }: { kind: Kind; x: number; w: number; door: string; dark: string }) {
    const panel = (px: number, py: number, pw: number, ph: number) => (
        <rect key={`${px}-${py}`} x={x + px} y={py} width={pw} height={ph} rx="1.5" fill="none" stroke={dark} strokeWidth="2" />
    );
    const glass = (px: number, py: number, pw: number, ph: number) => (
        <rect key={`${px}-${py}`} x={x + px} y={py} width={pw} height={ph} rx="1" fill={GLASS} stroke={dark} strokeWidth="1.5" />
    );
    return (
        <g className="door-leaf">
            <rect x={x} y="58" width={w} height="122" fill={door} />
            {kind === "double" && [panel(6, 66, w - 12, 46), panel(6, 120, w - 12, 50)]}
            {kind === "pair" && [glass(8, 66, w - 16, 30), panel(8, 104, w - 16, 64)]}
            {kind === "round" && (
                <>
                    <circle cx={x + w / 2} cy="86" r="14" fill={GLASS} stroke={dark} strokeWidth="2.5" />
                    <path d={`M${x + w / 2} 72v28M${x + w / 2 - 14} 86h28`} stroke={dark} strokeWidth="1.5" />
                    {panel(10, 112, w - 20, 56)}
                </>
            )}
            {kind === "lites" && [68, 88, 108, 128].map((y) => glass(10, y, 24, 10))}
            {kind === "panels" && [0, 1].flatMap((c) => [panel(8 + c * 25, 66, 21, 22), panel(8 + c * 25, 95, 21, 34), panel(8 + c * 25, 136, 21, 34)])}
            {kind === "brace" && (
                <>
                    {glass(8, 66, w - 16, 36)}
                    <path d={`M${x + 8} 112h${w - 16}v58h-${w - 16}zM${x + 8} 112l${w - 16} 58M${x + w - 8} 112l-${w - 16} 58`} fill="none" stroke={dark} strokeWidth="2.5" />
                </>
            )}
            {kind === "grid" && [0, 1].flatMap((c) => [66, 100, 134].map((y) => glass(7 + c * 25, y, 21, 29)))}
            {kind === "fan" && [panel(9, 68, 20, 44), panel(33, 68, 20, 44), panel(9, 122, 20, 46), panel(33, 122, 20, 46)]}
            {kind === "lites"
                ? <rect x={x + w - 10} y="92" width="3" height="52" rx="1.5" fill="#24383f" />
                : <circle cx={x + w - 6} cy="120" r="2.8" fill="#ffc53d" stroke="#7a5200" strokeWidth="0.6" />}
        </g>
    );
}

export default function FrontDoor({ style, address = "", className = "", opening = false }: {
    style?: string | null;
    address?: string;
    className?: string;
    opening?: boolean;
}) {
    const look = LOOKS[style ?? ""] ?? LOOKS.modern;
    const { wall, line, door, dark, trim, brick, kind } = look;
    // "1208-450 Queens Quay" is unit 1208 at number 450.
    const number = address.trim().match(/^(?:\w+\s*-\s*)?(\d{1,5})/)?.[1] ?? "";
    const double = kind === "double";
    const pair = kind === "pair";

    return (
        <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true"
            className={`block ${opening ? "door-opening" : ""} ${className}`}>
            <rect width="320" height="200" fill={wall} />
            {brick
                ? Array.from({ length: 15 }, (_, r) => (
                    <path key={r} d={`M0 ${r * 12 + 6}h320${Array.from({ length: 12 }, (_, c) => `M${c * 28 + (r % 2 ? 14 : 0)} ${r * 12 + 6}v12`).join("")}`} stroke={line} strokeWidth="1.5" fill="none" />
                ))
                : Array.from({ length: 12 }, (_, r) => <path key={r} d={`M0 ${r * 15 + 10}h320`} stroke={line} strokeWidth="1.5" />)}

            {/* Frame, and the lit hallway behind the door */}
            {pair ? (
                <>
                    <rect x="96" y="50" width="58" height="130" fill={trim} /><rect x="166" y="50" width="58" height="130" fill={trim} />
                    <rect x="102" y="58" width="46" height="122" fill="#ffe7a8" /><rect x="172" y="58" width="46" height="122" fill="#ffe7a8" />
                    <Leaf kind={kind} x={102} w={46} door={door} dark={dark} /><Leaf kind={kind} x={172} w={46} door="#2f6152" dark="#204639" />
                </>
            ) : (
                <>
                    {kind === "fan" && <path d="M121 52a39 34 0 0 1 78 0z" fill={trim} />}
                    {kind === "fan" && <path d="M129 50a31 26 0 0 1 62 0zM160 50V24M160 50l-22-18M160 50l22-18" fill={GLASS} stroke={trim} strokeWidth="2.5" />}
                    <rect x={double ? 110 : 121} y="50" width={double ? 100 : 78} height="130" fill={trim} />
                    <rect x={double ? 118 : 129} y="58" width={double ? 84 : 62} height="122" fill="#ffe7a8" />
                    {double
                        ? <><Leaf kind={kind} x={118} w={42} door={door} dark={dark} /><Leaf kind={kind} x={161} w={41} door={door} dark={dark} /></>
                        : <Leaf kind={kind} x={129} w={62} door={door} dark={dark} />}
                </>
            )}

            {/* Porch light, planter, steps */}
            <path d="M80 82h10l3 18H77z" fill="#fff6d8" stroke="#24383f" strokeWidth="2" /><path d="M85 74v8" stroke="#24383f" strokeWidth="2.5" />
            <path d="M66 176c-9-8-10-20-4-27 3 6 6 7 8 1 1-9 6-14 9-18 2 6 6 11 7 18 3 4 6 3 8-1 6 8 4 20-5 27z" fill="#2c7a55" />
            <path d="M62 162h32l-4 20H66z" fill="#f7f3ea" stroke="#24383f" strokeWidth="1.5" />
            <rect x="0" y="182" width="320" height="18" fill="#8fa2a9" /><rect x="88" y="180" width="144" height="8" fill="#e8eef0" /><rect x="76" y="188" width="168" height="12" fill="#d3dde1" />

            {number && (
                <g>
                    <rect x="236" y="88" width={number.length * 11 + 16} height="26" rx="3" fill="#ffffff" stroke="#24383f" strokeWidth="1.5" />
                    <text x={244 + (number.length * 11) / 2} y="107" textAnchor="middle" fontSize="17" fontWeight="700" fill="#12262e">{number}</text>
                </g>
            )}
        </svg>
    );
}
