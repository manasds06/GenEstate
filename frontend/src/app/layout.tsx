import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import Providers from "./providers";
import "./globals.css";

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "GenEstate: real estate listing copy, checked against your facts", template: "%s | GenEstate" },
  description:
    "Enter a property once and get an MLS description, Instagram caption and buyer email. Each claim is checked against the details you entered. For Ontario real estate agents.",
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-CA" className={schibsted.variable} data-scroll-behavior="smooth">
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
