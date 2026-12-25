"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthPage from "@/components/layout/AuthPage";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import PasswordInput from "@/components/ui/PasswordInput";
import { useAuth } from "@/lib/auth-context";

export default function LoginPage() {
    const { login } = useAuth();
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await login(email, password);
            router.push("/");
        } catch (err) {
            setError(err instanceof Error ? err.message : "Login failed. Please try again.");
            setLoading(false);
        }
    };

    return (
        <AuthPage title="Log in" footer={<>New here? <Link href="/signup" className="link">Create a free account</Link></>}>
            <form onSubmit={submit} className="space-y-5">
                <Field id="email" label="Email">
                    <input id="email" type="email" required autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field id="password" label="Password">
                    <PasswordInput id="password" autoComplete="current-password" value={password} onChange={setPassword} />
                </Field>
                {error && <Notice kind="error">{error}</Notice>}
                <button className="btn btn-main btn-lg w-full" disabled={loading}>{loading ? "Logging in" : "Log in"}</button>
            </form>
        </AuthPage>
    );
}
