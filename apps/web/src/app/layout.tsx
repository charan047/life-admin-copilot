/* eslint-disable @next/next/no-html-link-for-pages */
import type { Metadata } from "next";
import "./globals.css";
import { ClerkProvider, SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import { Sparkles, ArrowUpRight } from "lucide-react";

export const metadata: Metadata = {
  title: "Life Admin Copilot",
  description: "Receipts → deadlines → reminders",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body className="min-h-screen antialiased text-slate-900">
          {/* Premium animated background (light, modern, attractive) */}
          <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            {/* base */}
            <div className="absolute inset-0 bg-gradient-to-b from-slate-50 via-white to-slate-50" />

            {/* aurora wash */}
            <div className="lac-aurora absolute inset-0 opacity-[0.85]" />

            {/* floating blobs */}
            <div className="lac-blob lac-blob-a absolute -top-24 left-1/2 h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-blue-300/30 blur-3xl" />
            <div className="lac-blob lac-blob-b absolute top-24 left-[-120px] h-[520px] w-[520px] rounded-full bg-indigo-300/25 blur-3xl" />
            <div className="lac-blob lac-blob-c absolute bottom-[-180px] right-[-140px] h-[620px] w-[620px] rounded-full bg-sky-300/25 blur-3xl" />

            {/* shimmer sweep */}
            <div className="lac-shimmer absolute -inset-[40%] opacity-[0.12]" />

            {/* subtle grain */}
            <div className="lac-grain absolute inset-0 opacity-[0.10]" />
          </div>

          {/* Top bar */}
          <header className="sticky top-0 z-40">
            <div className="border-b border-slate-200/60 bg-white/70 backdrop-blur-xl shadow-[0_1px_0_rgba(15,23,42,0.03)]">
              <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
                <a href="/" className="group inline-flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm">
                    <Sparkles className="h-4 w-4 text-blue-600" />
                  </span>

                  <div className="leading-tight">
                    <div className="font-extrabold tracking-tight text-slate-950">
                      Life Admin Copilot
                    </div>
                    <div className="text-xs font-medium text-slate-500">
                      Receipts → deadlines → reminders
                    </div>
                  </div>

                  <ArrowUpRight className="h-4 w-4 text-slate-400 opacity-0 transition group-hover:opacity-100" />
                </a>

                <nav className="flex items-center gap-2">
                  <SignedIn>
                    <a
                      href="/timeline"
                      className="
                        inline-flex items-center justify-center
                        rounded-2xl px-3 py-2 text-sm font-semibold
                        text-slate-900 bg-white
                        ring-1 ring-slate-200
                        shadow-sm hover:shadow-md
                        hover:bg-slate-50
                        transition active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-blue-500/30
                      "
                    >
                      Timeline
                    </a>

                    <a
                      href="/documents"
                      className="
                        inline-flex items-center justify-center
                        rounded-2xl px-3 py-2 text-sm font-semibold
                        text-slate-900 bg-white
                        ring-1 ring-slate-200
                        shadow-sm hover:shadow-md
                        hover:bg-slate-50
                        transition active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-blue-500/30
                      "
                    >
                      Documents
                    </a>

                    <a
                      href="/upload"
                      className="
                        inline-flex items-center justify-center gap-2
                        rounded-2xl px-4 py-2 text-sm font-semibold text-white
                        bg-gradient-to-r from-blue-600 to-indigo-600
                        shadow-sm hover:shadow-md
                        hover:from-blue-700 hover:to-indigo-700
                        transition active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-blue-500/40
                      "
                    >
                      Upload
                      <ArrowUpRight className="h-4 w-4 opacity-90" />
                    </a>

                    <div className="ml-2 rounded-2xl bg-white px-2 py-1 ring-1 ring-slate-200 shadow-sm">
                      <UserButton />
                    </div>
                  </SignedIn>

                  <SignedOut>
                    <a
                      href="/sign-in"
                      className="
                        inline-flex items-center justify-center
                        rounded-2xl px-3 py-2 text-sm font-semibold
                        text-slate-900 bg-white
                        ring-1 ring-slate-200
                        shadow-sm hover:shadow-md
                        hover:bg-slate-50
                        transition active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-blue-500/30
                      "
                    >
                      Sign in
                    </a>

                    <a
                      href="/sign-up"
                      className="
                        inline-flex items-center justify-center gap-2
                        rounded-2xl px-4 py-2 text-sm font-semibold text-white
                        bg-gradient-to-r from-blue-600 to-indigo-600
                        shadow-sm hover:shadow-md
                        hover:from-blue-700 hover:to-indigo-700
                        transition active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-blue-500/40
                      "
                    >
                      Create account
                      <ArrowUpRight className="h-4 w-4 opacity-90" />
                    </a>
                  </SignedOut>
                </nav>
              </div>
            </div>
          </header>

          {children}

          {/* Embedded premium animation styles (no extra files) */}
          <style>{`
            /* Animated aurora mesh */
            .lac-aurora{
              background:
                radial-gradient(60% 60% at 20% 20%, rgba(59,130,246,0.18), transparent 55%),
                radial-gradient(60% 60% at 80% 30%, rgba(99,102,241,0.16), transparent 55%),
                radial-gradient(60% 60% at 55% 80%, rgba(14,165,233,0.14), transparent 55%),
                radial-gradient(50% 50% at 50% 50%, rgba(255,255,255,0.65), rgba(255,255,255,0.0));
              filter: saturate(1.1);
              animation: auroraShift 14s ease-in-out infinite;
              transform: translateZ(0);
            }
            @keyframes auroraShift{
              0%   { transform: translate3d(0,0,0) scale(1); filter: saturate(1.08); }
              50%  { transform: translate3d(0,-10px,0) scale(1.03); filter: saturate(1.18); }
              100% { transform: translate3d(0,0,0) scale(1); filter: saturate(1.08); }
            }

            /* Floating blobs */
            .lac-blob{ transform: translateZ(0); }
            .lac-blob-a{ animation: blobA 18s ease-in-out infinite; }
            .lac-blob-b{ animation: blobB 22s ease-in-out infinite; }
            .lac-blob-c{ animation: blobC 26s ease-in-out infinite; }

            @keyframes blobA{
              0%{ transform: translate(-50%,0) scale(1); }
              50%{ transform: translate(-50%,18px) scale(1.05); }
              100%{ transform: translate(-50%,0) scale(1); }
            }
            @keyframes blobB{
              0%{ transform: translate(0,0) scale(1); }
              50%{ transform: translate(24px,14px) scale(1.06); }
              100%{ transform: translate(0,0) scale(1); }
            }
            @keyframes blobC{
              0%{ transform: translate(0,0) scale(1); }
              50%{ transform: translate(-18px,-12px) scale(1.07); }
              100%{ transform: translate(0,0) scale(1); }
            }

            /* Shimmer sweep */
            .lac-shimmer{
              background: linear-gradient(
                120deg,
                transparent 0%,
                rgba(59,130,246,0.12) 35%,
                rgba(99,102,241,0.10) 45%,
                transparent 70%
              );
              animation: shimmer 9s linear infinite;
            }
            @keyframes shimmer{
              0%{ transform: translateX(-18%) rotate(8deg); }
              100%{ transform: translateX(18%) rotate(8deg); }
            }

            /* Grain texture (very subtle) */
            .lac-grain{
              background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='.35'/%3E%3C/svg%3E");
              background-size: 220px 220px;
            }
          `}</style>
        </body>
      </html>
    </ClerkProvider>
  );
}
