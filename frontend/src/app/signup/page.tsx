"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthPage from "@/components/layout/AuthPage";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import PasswordInput from "@/components/ui/PasswordInput";
import { useAuth } from "@/lib/auth-context";

export default function SignupPage() {
    const { signup } = useAuth();
    const router = useRouter();
    const [fullName, setFullName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [mustConfirm, setMustConfirm] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            if (await signup(email, password, fullName.trim() || undefined)) setMustConfirm(true);
            else router.push("/");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Your account could not be created. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    if (mustConfirm) {
        return (
            <AuthPage title="Check your email">
                <p>We sent a link to <strong className="[overflow-wrap:anywhere]">{email}</strong>. Open it to confirm your account, then log in.</p>
                <Link href="/login" className="btn btn-main btn-lg mt-6 w-full">Go to log in</Link>
            </AuthPage>
        );
    }

    return (
        <AuthPage title="Create a free account" intro="You start with 50 credits. No card needed."
            footer={<>Already have an account? <Link href="/login" className="link">Log in</Link></>}>
            <form onSubmit={submit} className="space-y-5">
                <Field id="name" label="Full name" optional hint="Used to sign your listings. You can change it on each one.">
                    <input id="name" autoComplete="name" maxLength={200} className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </Field>
                <Field id="email" label="Email">
                    <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field id="password" label="Password" hint="At least 6 characters.">
                    <PasswordInput id="password" autoComplete="new-password" minLength={6} describedBy="password-note" value={password} onChange={setPassword} />
                </Field>
                {error && <Notice kind="error">{error}</Notice>}
                <button className="btn btn-main btn-lg w-full" disabled={loading}>{loading ? "Creating your account" : "Create account"}</button>
            </form>
        </AuthPage>
    );
}
