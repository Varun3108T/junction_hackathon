import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { PartMeshProvider } from "@/context/PartMeshContext";
import { TopNav } from "@/components/TopNav";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "PartMesh Nagpur — Hyperlocal Industrial Spare-Part Mesh",
  description:
    "Emergency spare-part discovery, AI register OCR ingestion, and peer borrow-and-replace gate-pass vouchers for MIDC Hingna, Butibori, and MIHAN.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        <PartMeshProvider>
          <TopNav />
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
        </PartMeshProvider>
      </body>
    </html>
  );
}
