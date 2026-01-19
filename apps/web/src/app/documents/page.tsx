"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  Plus,
  ArrowUpRight,
  Search,
  Filter,
  Clock,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";

type Doc = {
  id: string;
  filename: string | null;
  docType: string;
  source: string;
  status: string;
  createdAt: string;
};

type StatusFilter =
  | "all"
  | "uploaded"
  | "processing"
  | "needs_confirmation"
  | "processed"
  | "failed";
type SortKey = "newest" | "oldest";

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

function SourcePill({ source }: { source: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
      {source}
    </span>
  );
}

export default function DocumentsPage() {
  const router = useRouter();
  const { getToken } = useAuth();

  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // UI controls
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("newest");

  // Polling
  const pollRef = useRef<number | null>(null);
  const fetchingRef = useRef(false);

  const hasPending = useMemo(() => {
    return docs.some((d) => {
      const s = (d.status || "").toLowerCase();
      return s === "uploaded" || s === "processing";
    });
  }, [docs]);

  const counts = useMemo(() => {
    const c = {
      total: docs.length,
      pending: 0,
      needsConfirm: 0,
      processed: 0,
    };
    for (const d of docs) {
      const s = (d.status || "").toLowerCase();
      if (s === "uploaded" || s === "processing") c.pending++;
      if (s === "needs_confirmation") c.needsConfirm++;
      if (s === "processed") c.processed++;
    }
    return c;
  }, [docs]);

  async function fetchDocs() {
    if (fetchingRef.current) return;
    fetchingRef.current = true;

    try {
      setError(null);

      const token = await getToken();
      if (!token) {
        throw new Error("Not signed in");
      }

      const res = await apiFetch("/v1/documents", {
        method: "GET",
        cache: "no-store",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `Failed to load (${res.status})`);
      }

      const data = (await res.json()) as Doc[];
      setDocs(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load documents");
    } finally {
      fetchingRef.current = false;
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loading) return;

    // Poll ONLY if there are pending docs
    if (hasPending && pollRef.current === null) {
      pollRef.current = window.setInterval(() => {
        void fetchDocs();
      }, 3000);
    }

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPending, loading]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();

    let list = docs.filter((d) => {
      if (statusFilter !== "all") {
        const s = (d.status || "").toLowerCase();
        if (s !== statusFilter) return false;
      }
      if (!needle) return true;
      const name = (d.filename ?? "untitled document").toLowerCase();
      const type = (d.docType ?? "").toLowerCase();
      const src = (d.source ?? "").toLowerCase();
      return (
        name.includes(needle) || type.includes(needle) || src.includes(needle)
      );
    });

    list = list.sort((a, b) => {
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      return sortKey === "newest" ? tb - ta : ta - tb;
    });

    return list;
  }, [docs, q, sortKey, statusFilter]);

  async function openView(id: string) {
    const token = await getToken();
    if (!token) {
      alert("Not signed in");
      return;
    }

    const res = await apiFetch(`/v1/documents/${id}/view-url`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) {
      alert("Could not open document");
      return;
    }

    const data = (await res.json()) as { url: string };
    window.open(data.url, "_blank", "noopener,noreferrer");
  }

  return (
    <main className="min-h-screen px-4 py-10">
      {/* background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />
      </div>

      <div className="mx-auto w-full max-w-5xl">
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
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-extrabold tracking-tight text-slate-950">
                  My Documents
                </h1>
                {!loading && hasPending && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
                    <span className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500/60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
                    </span>
                    Live updating
                  </span>
                )}
              </div>

              <p className="mt-1 text-sm text-slate-600">
                Uploads, extraction status, and quick actions.
              </p>

              {/* Stats */}
              {!loading && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm">
                    <div className="text-xs font-semibold text-slate-700">
                      Total
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-950">
                      {counts.total}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm">
                    <div className="text-xs font-semibold text-slate-700">
                      Pending
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-950">
                      {counts.pending}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm">
                    <div className="text-xs font-semibold text-slate-700">
                      Needs confirm
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-950">
                      {counts.needsConfirm}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm">
                    <div className="text-xs font-semibold text-slate-700">
                      Processed
                    </div>
                    <div className="mt-1 text-2xl font-extrabold text-slate-950">
                      {counts.processed}
                    </div>
                  </div>
                </div>
              )}

              {/* Links */}
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href="/timeline"
                  className="
                    inline-flex items-center gap-2 rounded-2xl
                    border border-slate-200 bg-white/60
                    px-4 py-2 text-sm font-semibold text-slate-900
                    hover:bg-white transition
                  "
                >
                  <Clock className="h-4 w-4 text-slate-500" />
                  Timeline
                  <ArrowUpRight className="h-4 w-4 text-slate-400" />
                </a>

                <button
                  type="button"
                  onClick={() => void fetchDocs()}
                  className="
                    inline-flex items-center gap-2 rounded-2xl
                    border border-slate-200 bg-white/60
                    px-4 py-2 text-sm font-semibold text-slate-900
                    hover:bg-white transition
                  "
                >
                  Refresh
                </button>
              </div>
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

          {/* Controls */}
          <div className="mt-6 grid gap-3 md:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by filename, type, source…"
                className="
                  w-full rounded-2xl border border-slate-200/70 bg-white/70
                  pl-10 pr-4 py-3 text-sm
                  outline-none focus:ring-2 focus:ring-blue-500/30
                "
              />
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-slate-200/70 bg-white/70 px-4 py-3">
              <Filter className="h-4 w-4 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as StatusFilter)
                }
                className="w-full bg-transparent text-sm outline-none"
              >
                <option value="all">All statuses</option>
                <option value="uploaded">Uploaded</option>
                <option value="processing">Processing</option>
                <option value="needs_confirmation">Needs confirmation</option>
                <option value="processed">Processed</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <div className="flex items-center gap-2 rounded-2xl border border-slate-200/70 bg-white/70 px-4 py-3">
              <Clock className="h-4 w-4 text-slate-400" />
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                className="w-full bg-transparent text-sm outline-none"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </div>
          </div>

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

            {!loading && error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 text-rose-800">
                <div className="font-semibold">Couldn’t load documents</div>
                <div className="mt-1 text-sm">{error}</div>
                <button
                  type="button"
                  onClick={() => void fetchDocs()}
                  className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition"
                >
                  Retry
                </button>
              </div>
            )}

            {!loading && !error && filtered.length === 0 && (
              <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-6">
                <div className="flex items-start gap-4">
                  <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50">
                    <FileText className="h-5 w-5 text-blue-700" />
                  </div>
                  <div>
                    <div className="text-slate-900 font-semibold">
                      No matching documents
                    </div>
                    <div className="mt-1 text-sm text-slate-600">
                      Try clearing filters, or upload a new receipt.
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
              !error &&
              filtered.map((d) => (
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
                      className="inline-flex items-center gap-2 font-semibold text-slate-950 truncate"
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
                      <SourcePill source={d.source} />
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
                        e.stopPropagation();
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
