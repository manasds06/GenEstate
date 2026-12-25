"use client";

import { useAuth } from "@/lib/auth-context";
import Logo from "@/components/ui/Logo";
import Dashboard from "@/components/dashboard/Dashboard";
import LandingPage from "@/components/landing/LandingPage";

export default function HomePage() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="grid min-h-dvh place-items-center" role="status"><Logo /><span className="sr-only">Loading</span></div>;
  }
  return user ? <Dashboard /> : <LandingPage />;
}
