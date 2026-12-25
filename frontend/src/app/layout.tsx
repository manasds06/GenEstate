import type { Metadata, Viewport } from "next";
import { Libre_Caslon_Display, Lora } from "next/font/google";
import Providers from "./providers";
import "./globals.css";

const lora = Lora({ variable: "--font-lora", subsets: ["latin"], display: "swap" });
const caslon = Libre_Caslon_Display({ variable: "--font-caslon", weight: "400", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "GenEstate: real estate listing copy, checked against your facts", template: "%s | GenEstate" },
  description:
    "Enter a property once and get an MLS description, Instagram caption and buyer email. Each claim is checked against the details you entered. For Ontario real estate agents.",
};

export const viewport: Viewport = { themeColor: "#0a0a0a" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-CA" className={`${lora.variable} ${caslon.variable}`} data-scroll-behavior="smooth">
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
