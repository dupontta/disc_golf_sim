import { Suspense } from "react";
import type { Metadata } from "next";
import "./globals.css";
import { TopNav } from "@/components/TopNav";

export const metadata: Metadata = {
  title: "FlightLab — PDGA Disc Golf Simulator & Bag Analyzer",
  description:
    "Explore PDGA-approved discs, simulate 2D BH/FH flight paths by arm power, and analyze bag gaps.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">
        <Suspense
          fallback={
            <div className="h-14 border-b border-slate-800/80 bg-slate-950" />
          }
        >
          <TopNav />
        </Suspense>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </body>
    </html>
  );
}
