"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { FileText, Plus, ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
const API_BASE = "http://localhost:4000";

type Doc = {
  id: string;
  filename: string | null;
  docType: string;
  source: string;
  status: string;
  createdAt: string;
};

function StatusPill({ status }: { status: string }) {
  const s = (status || "").toLowerCase();

  const cls = useMemo(() => {
    switch (s) {
      case "processed":
        return "bg-emerald-50 text-emerald-700 ring-emerald-200";
      case "needs_confirmation":
      case "needs confirmation":
        return "bg-amber-50 text-amber-800 ring-amber-200";
      case "processing":
        return "bg-blue-50 text-blue-700 ring-blue-200";
      case "failed":
        return "bg-rose-50 text-rose-700 ring-rose-200";
      case "uploaded":
      default:
        return "bg-slate-50 text-slate-700 ring-slate-200";
    }
  }, [s]);

  const label =
    s === "needs_confirmation"
      ? "Needs confirmation"
      : s.charAt(0).toUpperCase() + s.slice(1);

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${cls}`}
    >
      {/* 1) Animated dot for processing */}
      {s === "processing" && (
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500/60" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
        </span>
      )}
      {label}
    </span>
  );
}

export default function DocumentsPage() {

  const router = useRouter();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);

  // 3) Poll until no docs are uploaded/processing (live updates)
  const pollRef = useRef<number | null>(null);
  const fetchingRef = useRef(false);

  const hasPending = useMemo(() => {
    return docs.some((d) => {
      const s = (d.status || "").toLowerCase();
      return s === "uploaded" || s === "processing";
    });
  }, [docs]);

  async function fetchDocs() {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const res = await fetch(`${API_BASE}/v1/documents`, {
        cache: "no-store",
      });
      const data = (await res.json()) as Doc[];
      setDocs(data);
    } finally {
      fetchingRef.current = false;
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDocs();
  }, []);

  useEffect(() => {
    // Start polling only when we have pending docs and we're not loading
    if (loading) return;

    if (hasPending && pollRef.current === null) {
      pollRef.current = window.setInterval(() => {
        fetchDocs();
      }, 3000);
    }

    // Stop polling when no pending docs
    if (!hasPending && pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }

    return () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [hasPending, loading]);

  const openView = async (id: string) => {
    const res = await fetch(`${API_BASE}/v1/documents/${id}/view-url`);
    if (!res.ok) {
      alert("Could not open document");
      return;
    }
    const data = (await res.json()) as { url: string };
    window.open(data.url, "_blank", "noopener,noreferrer");
  };

  return (
    <main className="min-h-screen px-4 py-10">
      {/* background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />
      </div>

      <div className="mx-auto w-full max-w-4xl">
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
                My Documents
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Your uploads, extraction status, and quick actions.
              </p>
              <a
                href="/timeline"
                className="rounded-2xl border border-slate-200 bg-white/60 px-4 py-2 text-sm hover:bg-white transition"
              >
                Timeline
              </a>

              {/* tiny live hint */}
              {!loading && hasPending && (
                <p className="mt-2 text-xs font-medium text-slate-500">
                  Updating live while extraction runs…
                </p>
              )}
            </div>

            <a
              href="/upload"
              className="
                inline-flex items-center justify-center gap-2
                rounded-2xl px-5 py-3 text-sm font-semibold text-white
                bg-gradient-to-r from-blue-600 to-indigo-600
                shadow-sm hover:shadow-md
                hover:from-blue-700 hover:to-indigo-700
                transition active:scale-[0.99]
                focus:outline-none focus:ring-2 focus:ring-blue-500/40
              "
            >
              <Plus className="h-4 w-4" />
              Add New
            </a>
          </div>

          <div className="mt-6 h-px w-full bg-slate-200/70" />

          {/* Content */}
          <div className="mt-6 space-y-3">
            {loading && (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm"
                  >
                    <div className="h-4 w-40 animate-pulse rounded bg-slate-200/70" />
                    <div className="mt-3 h-3 w-72 animate-pulse rounded bg-slate-200/60" />
                  </div>
                ))}
              </div>
            )}

            {!loading && docs.length === 0 && (
              <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-6">
                <div className="flex items-start gap-4">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50">
                    <FileText className="h-5 w-5 text-blue-700" />
                  </div>
                  <div>
                    <div className="text-slate-900 font-semibold">
                      No documents yet
                    </div>
                    <div className="mt-1 text-sm text-slate-600">
                      Upload your first receipt and we’ll start extraction.
                    </div>
                    <a
                      href="/upload"
                      className="
                        mt-4 inline-flex items-center gap-2
                        rounded-xl px-4 py-2 text-sm font-semibold text-white
                        bg-gradient-to-r from-blue-600 to-indigo-600
                        shadow-sm hover:shadow-md
                        hover:from-blue-700 hover:to-indigo-700
                        transition focus:outline-none focus:ring-2 focus:ring-blue-500/40
                      "
                    >
                      <Plus className="h-4 w-4" />
                      Upload
                    </a>
                  </div>
                </div>
              </div>
            )}

            {!loading &&
              docs.map((d) => (
                // 2) Whole row clickable (premium UX)
                <div
                  key={d.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/documents/${d.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      router.push(`/documents/${d.id}`);
                    }
                  }}
                  className="
                    group flex items-center justify-between gap-4
                    rounded-2xl border border-slate-200/70 bg-white/60
                    p-5 shadow-sm
                    transition
                    hover:bg-white/80 hover:shadow-md
                    hover:-translate-y-[1px]
                    cursor-pointer
                    focus:outline-none focus:ring-2 focus:ring-blue-500/30
                  "
                >
                  <div className="min-w-0">
                    <div
                      className="
                        inline-flex items-center gap-2
                        font-semibold text-slate-950
                        truncate
                      "
                      title={d.filename ?? "Untitled document"}
                    >
                      {d.filename ?? "Untitled document"}
                      <ArrowUpRight className="h-4 w-4 text-slate-400 opacity-0 transition group-hover:opacity-100" />
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                      <span>{new Date(d.createdAt).toLocaleString()}</span>
                      <span className="text-slate-400">•</span>
                      <span className="capitalize">{d.docType}</span>
                      <span className="text-slate-400">•</span>
                      <StatusPill status={d.status} />
                      <span className="text-slate-400">•</span>
                      <span className="inline-flex items-center rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                        {d.source}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <button
                      type="button"
                      className="
                        inline-flex items-center gap-2
                        rounded-2xl px-5 py-2.5 text-sm font-semibold text-white
                        bg-gradient-to-r from-blue-600 to-indigo-600
                        shadow-sm hover:shadow-md
                        hover:from-blue-700 hover:to-indigo-700
                        transition active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-blue-500/40
                      "
                      onClick={(e) => {
                        e.stopPropagation(); // prevent row navigation
                        void openView(d.id);
                      }}
                    >
                      View
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </motion.div>
      </div>
    </main>
  );
}
