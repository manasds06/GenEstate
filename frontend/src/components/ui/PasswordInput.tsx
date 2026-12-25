"use client";

import { useState } from "react";

export default function PasswordInput({ id, value, onChange, autoComplete, minLength, describedBy }: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    autoComplete: "current-password" | "new-password";
    minLength?: number;
    describedBy?: string;
}) {
    const [shown, setShown] = useState(false);
    return (
        <div className="relative">
            <input id={id} type={shown ? "text" : "password"} required minLength={minLength} autoComplete={autoComplete} aria-describedby={describedBy}
                className="input !pr-20" value={value} onChange={(e) => onChange(e.target.value)} />
            <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 rounded-lg px-4 font-semibold text-teal hover:underline">{shown ? "Hide" : "Show"}</button>
        </div>
    );
}
