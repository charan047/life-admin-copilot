"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  FileText,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

const API_BASE = "http://localhost:4000";

type Doc = {
  id: string;
  filename: string | null;
  status: string;
  createdAt: string;

  returnBy?: string | null;
  returnSource?: string | null;
  returnConfidence?: number | null;
  needsConfirm?: boolean;
  merchant?: string | null;
  purchaseDate?: string | null;
};

type Filter = "all" | "needs_confirmation" | "due_soon" | "processed";

function daysUntil(dateIso?: string | null) {
  if (!dateIso) return null;
  const now = new Date();
  const d = new Date(dateIso);
  // normalize to midnight to avoid time-of-day weirdness
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

function fmtShort(dateIso?: string | null) {
  if (!dateIso) return "—";
  return new Date(dateIso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function urgencyPill(days: number | null) {
  if (days == null) return { label: "No deadline", tone: "neutral" as const };
  if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, tone: "danger" as const };
  if (days === 0) return { label: "Due today", tone: "danger" as const };
  if (days <= 2) return { label: `${days}d left`, tone: "warn" as const };
  if (days <= 7) return { label: `${days}d left`, tone: "mild" as const };
  return { label: `${days}d left`, tone: "good" as const };
}

function pillClass(tone: "neutral" | "good" | "mild" | "warn" | "danger") {
  switch (tone) {
    case "good":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "mild":
      return "border-sky-200 bg-sky-50 text-sky-800";
    case "warn":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "danger":
      return "border-rose-200 bg-rose-50 text-rose-800";
    default:
      return "border-slate-200 bg-white text-slate-700";
  }
}

export default function TimelinePage() {
  const router = useRouter();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/v1/documents`, { cache: "no-store" });
        const data = (await res.json()) as Doc[];
        setDocs(data ?? []);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = useMemo(() => {
    const list = [...docs];

    // Sort: urgent first (smallest daysUntil), then newest
    list.sort((a, b) => {
      const da = daysUntil(a.returnBy) ?? 999999;
      const db = daysUntil(b.returnBy) ?? 999999;
      if (da !== db) return da - db;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    if (filter === "all") return list;

    if (filter === "needs_confirmation") {
      return list.filter((d) => d.needsConfirm || d.status === "needs_confirmation");
    }

    if (filter === "processed") {
      return list.filter((d) => !d.needsConfirm && d.status === "processed");
    }

    // due_soon: <= 7 days including today, not expired
    return list.filter((d) => {
      const du = daysUntil(d.returnBy);
      return du != null && du >= 0 && du <= 7;
    });
  }, [docs, filter]);

  return (
    <main className="min-h-screen px-4 py-10">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/documents")}
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/60 px-4 py-2 text-sm hover:bg-white transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Docs
            </button>

            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                Timeline
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Your returns, prioritized like a feed.
              </p>
            </div>
          </div>

          <button
            onClick={() => router.push("/upload")}
            className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-black transition"
          >
            Upload
          </button>
        </div>

        {/* Filter chips (stories-style) */}
        <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
          {(
            [
              ["all", "All"],
              ["needs_confirmation", "Needs confirmation"],
              ["due_soon", "Due soon"],
              ["processed", "Processed"],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={
                  "shrink-0 rounded-full border px-4 py-2 text-sm transition " +
                  (active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white/60 text-slate-800 hover:bg-white")
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Feed */}
        <div className="mt-6 space-y-4">
          {loading && (
            <div className="lac-card p-6 text-slate-600">Loading timeline…</div>
          )}

          {!loading && filtered.length === 0 && (
            <div className="lac-card p-8 text-center">
              <div className="mx-auto mb-3 h-12 w-12 rounded-2xl bg-slate-900 text-white grid place-items-center">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">No items yet</h2>
              <p className="mt-2 text-sm text-slate-600">
                Upload a receipt to start building your returns timeline.
              </p>
              <button
                onClick={() => router.push("/upload")}
                className="mt-5 rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-black transition"
              >
                Upload receipt
              </button>
            </div>
          )}

          {!loading &&
            filtered.map((d) => {
              const du = daysUntil(d.returnBy);
              const pill = urgencyPill(du);
              const conf =
                d.returnConfidence != null ? Math.round(d.returnConfidence * 100) : null;

              const needs = d.needsConfirm || d.status === "needs_confirmation";

              return (
                <motion.div
                  key={d.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden rounded-3xl border border-slate-200 bg-white/70 backdrop-blur shadow-sm"
                >
                  {/* Top row */}
                  <div className="p-5 md:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <div
                            className={
                              "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs " +
                              pillClass(pill.tone)
                            }
                          >
                            <Clock className="h-3.5 w-3.5" />
                            <span className="font-medium">{pill.label}</span>
                          </div>

                          {needs && (
                            <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs text-amber-800">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Confirm needed
                            </span>
                          )}

                          {!needs && d.status === "processed" && (
                            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Ready
                            </span>
                          )}
                        </div>

                        <h3 className="mt-3 truncate text-lg font-semibold text-slate-900">
                          {d.filename ?? "Untitled receipt"}
                        </h3>

                        <p className="mt-1 text-sm text-slate-600">
                          Return by{" "}
                          <span className="font-medium text-slate-900">
                            {fmtShort(d.returnBy)}
                          </span>{" "}
                          • Source{" "}
                          <span className="font-medium text-slate-900">
                            {d.returnSource ?? "—"}
                          </span>
                          {conf != null ? (
                            <>
                              {" "}
                              • Confidence{" "}
                              <span className="font-medium text-slate-900">{conf}%</span>
                            </>
                          ) : null}
                        </p>
                      </div>

                      <button
                        onClick={() => router.push(`/documents/${d.id}`)}
                        className="shrink-0 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-900 hover:bg-slate-50 transition"
                      >
                        Open
                      </button>
                    </div>

                    {/* Bottom row */}
                    <div className="mt-4 flex items-center justify-between">
                      <div className="inline-flex items-center gap-2 text-xs text-slate-600">
                        <FileText className="h-4 w-4" />
                        Uploaded{" "}
                        <span className="font-medium text-slate-900">
                          {new Date(d.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <button
                        onClick={() => router.push(`/documents/${d.id}`)}
                        className="text-sm font-medium text-slate-900 hover:underline"
                      >
                        View details →
                      </button>
                    </div>
                  </div>

                  {/* subtle accent */}
                  <div className="h-1 bg-gradient-to-r from-slate-900 via-slate-600 to-slate-900 opacity-70" />
                </motion.div>
              );
            })}
        </div>
      </div>
    </main>
  );
}
