"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, Lock, Mail, Sparkles } from "lucide-react";
import { useState } from "react";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);

  return (
    <main className="min-h-screen px-4 py-10">
      {/* background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />
      </div>

      <div className="mx-auto w-full max-w-md">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="
            rounded-3xl border border-white/30
            bg-white/70 backdrop-blur-xl
            shadow-[0_20px_60px_-25px_rgba(2,6,23,0.35)]
            p-8
          "
        >
          {/* Header */}
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              Life Admin Copilot
            </div>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950">
              Welcome back
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Sign in to organize your life—receipts, deadlines, and reminders.
            </p>
          </div>

          <div className="mt-6 h-px w-full bg-slate-200/70" />

          {/* Form */}
          <form
            className="mt-6 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setLoading(true);
              // TODO: wire auth
              setTimeout(() => setLoading(false), 800);
            }}
          >
            <div>
              <label className="text-sm font-semibold text-slate-800">
                Email
              </label>
              <div className="mt-2 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-blue-500/30">
                <Mail className="h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  autoComplete="email"
                  className="w-full bg-transparent text-sm text-slate-950 outline-none placeholder:text-slate-400"
                  placeholder="yourname@example.com"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-800">
                Password
              </label>
              <div className="mt-2 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-blue-500/30">
                <Lock className="h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  autoComplete="current-password"
                  className="w-full bg-transparent text-sm text-slate-950 outline-none placeholder:text-slate-400"
                  placeholder="••••••••"
                />
              </div>

              <div className="mt-3 flex items-center justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  Remember me
                </label>

                <a
                  className="text-xs font-semibold text-slate-700 hover:underline"
                  href="#"
                >
                  Forgot password?
                </a>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="
                mt-2 inline-flex w-full items-center justify-center gap-2
                rounded-2xl px-6 py-3 text-sm font-semibold text-white
                bg-gradient-to-r from-blue-600 to-indigo-600
                shadow-sm hover:shadow-md
                hover:from-blue-700 hover:to-indigo-700
                transition active:scale-[0.99]
                focus:outline-none focus:ring-2 focus:ring-blue-500/40
                disabled:opacity-60
              "
            >
              {loading ? "Signing in…" : "Sign In"}
              <ArrowUpRight className="h-4 w-4 opacity-90" />
            </button>

            {/* Secondary actions */}
            <div className="pt-2 text-center text-sm text-slate-600">
              Don&apos;t have an account?{" "}
              <a className="font-semibold text-blue-700 hover:underline" href="#">
                Sign Up
              </a>
            </div>

            {/* Dev shortcut */}
            <div className="mt-2 rounded-2xl border border-slate-200 bg-white/60 p-4">
              <div className="text-xs font-semibold text-slate-700">
                Dev shortcut
              </div>
              <a
                className="mt-2 inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 ring-1 ring-slate-200 shadow-sm hover:shadow-md transition active:scale-[0.99]"
                href="/upload"
              >
                Continue to Upload
                <ArrowUpRight className="h-4 w-4 text-slate-500" />
              </a>
            </div>
          </form>

          {/* bottom accent */}
          <div className="mt-6 h-1 rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 opacity-70" />
        </motion.div>

        {/* tiny footer */}
        <p className="mt-6 text-center text-xs text-slate-500">
          By signing in, you agree to keep receipts secure and private.
        </p>
      </div>
    </main>
  );
}
