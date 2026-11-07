import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "react-hot-toast";
import "./globals.css";
import Sidebar from "@/components/Sidebar";

// Fonts are bundled in src/app/fonts (OFL licensed), so dev and builds never need to reach Google Fonts.
const inter = localFont({
  src: "./fonts/InterVariable-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});
const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "SynapDirectory", template: "%s · SynapDirectory" },
  description: "A curated directory of AI and developer tools, articles and prompts.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      {/* suppressHydrationWarning: browser extensions (e.g. ColorZilla) add attributes to <body> */}
      <body
        suppressHydrationWarning
        className={`${inter.variable} ${geistMono.variable} font-sans antialiased bg-bg text-white`}
      >
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#111111",
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.1)",
              fontSize: "13px",
              borderRadius: "12px",
            },
          }}
        />
        <div className="flex h-dvh w-full flex-col overflow-hidden md:flex-row">
          <Sidebar />
          <main className="relative min-h-0 flex-1 overflow-y-auto no-scrollbar transition-[margin] duration-300 ease-in-out md:ml-[var(--sidebar-width)]">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
