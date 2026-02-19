"use client";

import { useAuth } from "@/lib/auth-context";
import Dashboard from "@/components/dashboard/Dashboard";
import LandingPage from "@/components/landing/LandingPage";

export default function HomePage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-midnight)]">
        <span className="material-symbols-outlined text-4xl text-[var(--color-gold)] animate-spin">
          progress_activity
        </span>
      </div>
    );
  }

  if (user) {
    return <Dashboard />;
  }

  return <LandingPage />;
}
