"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ArrowUpRight,
  Play,
} from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";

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

  mimeType?: string | null;
  mediaType?: "image" | "video" | "other";
  previewUrl?: string;
};

type Filter = "all" | "needs_confirmation" | "due_soon" | "processed";

function startOfToday() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime();
}

function daysUntil(dateIso?: string | null) {
  if (!dateIso) return null;
  const start = startOfToday();
  const d = new Date(dateIso);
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

function urgency(days: number | null) {
  if (days == null) return { label: "No deadline", tone: "neutral" as const };
  if (days < 0)
    return { label: `Expired ${Math.abs(days)}d ago`, tone: "danger" as const };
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

function isNeedsConfirm(d: Doc) {
  return (
    Boolean(d.needsConfirm) ||
    (d.status || "").toLowerCase() === "needs_confirmation"
  );
}

function sectionKeyForDays(days: number | null) {
  // Apple Reminders-style buckets
  if (days === 0) return "Today";
  if (days != null && days > 0 && days <= 7) return "This week";
  return "Later";
}

function MediaThumb({ d }: { d: Doc }) {
  const url = d.previewUrl;
  const kind =
    d.mediaType ??
    (d.mimeType?.startsWith("video/")
      ? "video"
      : d.mimeType?.startsWith("image/")
        ? "image"
        : "other");

  return (
    <div className="relative aspect-[4/5] w-28 overflow-hidden rounded-2xl border border-white/40 bg-white/60 shadow-sm">
      {!url || kind === "other" ? (
        <div className="grid h-full w-full place-items-center text-xs font-semibold text-slate-500">
          No preview
        </div>
      ) : kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt={d.filename ?? "receipt"}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <>
          <video
            className="h-full w-full object-cover"
            src={url}
            muted
            playsInline
            preload="metadata"
          />
          <div className="absolute inset-0 grid place-items-center">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-black/40 text-white">
              <Play className="h-5 w-5" />
            </div>
          </div>
        </>
      )}

      {/* subtle gradient overlay to look premium */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
    </div>
  );
}

export default function TimelinePage() {
  const router = useRouter();
  const { getToken } = useAuth();

  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      // If you updated controller to list(auth, {timelineOnlyMedia:true}) this endpoint is already media-only.
      const res = await apiFetch("/v1/documents?timeline=1&preview=1", {
        method: "GET",
        cache: "no-store",
        getToken,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `Failed to load (${res.status})`);
      }

      const data = (await res.json()) as Doc[];
      setDocs(Array.isArray(data) ? data : []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load timeline");
      setDocs([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enriched = useMemo(() => {
    const list = docs.map((d) => {
      const du = daysUntil(d.returnBy);
      const u = urgency(du);
      const conf =
        d.returnConfidence != null
          ? Math.round(d.returnConfidence * 100)
          : null;
      const needs = isNeedsConfirm(d);
      const processed =
        !needs && (d.status || "").toLowerCase() === "processed";
      const dueSoon = du != null && du >= 0 && du <= 7;
      const bucket = sectionKeyForDays(du);
      return { d, du, u, conf, needs, processed, dueSoon, bucket };
    });

    // Sort inside buckets: urgent then newest
    list.sort((a, b) => {
      const da = a.du ?? 999999;
      const db = b.du ?? 999999;
      if (da !== db) return da - db;
      return (
        new Date(b.d.createdAt).getTime() - new Date(a.d.createdAt).getTime()
      );
    });

    return list;
  }, [docs]);

  const counts = useMemo(() => {
    let dueSoon = 0;
    let needs = 0;
    let processed = 0;

    for (const x of enriched) {
      if (x.dueSoon) dueSoon++;
      if (x.needs) needs++;
      if (x.processed) processed++;
    }

    return { total: enriched.length, dueSoon, needs, processed };
  }, [enriched]);

  const filtered = useMemo(() => {
    if (filter === "all") return enriched;
    if (filter === "needs_confirmation") return enriched.filter((x) => x.needs);
    if (filter === "processed") return enriched.filter((x) => x.processed);
    return enriched.filter((x) => x.dueSoon);
  }, [enriched, filter]);

  const sections = useMemo(() => {
    // Pinned section: confirm needed
    const needs = filtered.filter((x) => x.needs);

    const today = filtered.filter((x) => x.bucket === "Today" && !x.needs);
    const week = filtered.filter((x) => x.bucket === "This week" && !x.needs);
    const later = filtered.filter((x) => x.bucket === "Later" && !x.needs);

    return [
      { key: "Needs confirmation", items: needs },
      { key: "Today", items: today },
      { key: "This week", items: week },
      { key: "Later", items: later },
    ].filter((s) => s.items.length > 0);
  }, [filtered]);

  return (
    <main className="min-h-screen px-4 py-10">
      {/* background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />
      </div>

      <div className="mx-auto max-w-5xl">
        {/* Top bar */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/documents")}
              className="
                inline-flex items-center gap-2 rounded-2xl
                border border-white/30 bg-white/70 backdrop-blur
                px-4 py-2 text-sm font-semibold text-slate-900
                shadow-sm hover:shadow-md hover:bg-white transition
                focus:outline-none focus:ring-2 focus:ring-blue-500/30
              "
            >
              <ArrowLeft className="h-4 w-4" />
              Docs
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-3xl font-extrabold tracking-tight text-slate-950">
                  Timeline
                </h1>
                <span className="hidden sm:inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                  <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                  Feed
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Today / This week / Later — with media previews.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void load()}
              className="
                inline-flex items-center gap-2 rounded-2xl
                border border-slate-200 bg-white/70
                px-4 py-2 text-sm font-semibold text-slate-900
                hover:bg-white transition
              "
            >
              Refresh
            </button>

            <button
              onClick={() => router.push("/upload")}
              className="
                inline-flex items-center gap-2 rounded-2xl
                bg-gradient-to-r from-blue-600 to-indigo-600
                px-5 py-2.5 text-sm font-semibold text-white
                shadow-sm hover:shadow-md hover:from-blue-700 hover:to-indigo-700
                transition focus:outline-none focus:ring-2 focus:ring-blue-500/40
              "
            >
              Upload
              <ArrowUpRight className="h-4 w-4 opacity-90" />
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {[
            ["Total", counts.total],
            ["Due soon (≤7d)", counts.dueSoon],
            ["Needs confirm", counts.needs],
            ["Processed", counts.processed],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-3xl border border-white/30 bg-white/70 backdrop-blur p-5 shadow-sm"
            >
              <div className="text-xs font-semibold text-slate-700">
                {label}
              </div>
              <div className="mt-1 text-3xl font-extrabold text-slate-950">
                {value}
              </div>
            </div>
          ))}
        </div>

        {/* Filter chips */}
        <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
          {(
            [
              ["all", `All (${counts.total})`],
              ["needs_confirmation", `Needs confirmation (${counts.needs})`],
              ["due_soon", `Due soon (${counts.dueSoon})`],
              ["processed", `Processed (${counts.processed})`],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={
                  "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition " +
                  (active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white/70 text-slate-800 hover:bg-white")
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Feed */}
        <div className="mt-6 space-y-6">
          {loading && (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-3xl border border-white/30 bg-white/70 backdrop-blur p-6 shadow-sm"
                >
                  <div className="h-4 w-44 animate-pulse rounded bg-slate-200/70" />
                  <div className="mt-3 h-3 w-80 animate-pulse rounded bg-slate-200/60" />
                  <div className="mt-5 h-24 w-28 animate-pulse rounded-2xl bg-slate-200/60" />
                </div>
              ))}
            </div>
          )}

          {!loading && error && (
            <div className="rounded-3xl border border-rose-200 bg-rose-50/70 p-6 text-rose-800 shadow-sm">
              <div className="font-semibold">Couldn’t load timeline</div>
              <div className="mt-1 text-sm">{error}</div>
              <button
                onClick={() => void load()}
                className="mt-4 rounded-2xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition"
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <div className="rounded-3xl border border-white/30 bg-white/70 backdrop-blur p-10 text-center shadow-sm">
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-3xl bg-slate-900 text-white">
                <Sparkles className="h-6 w-6" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-950">
                Nothing here yet
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Upload an image/video receipt to start your timeline.
              </p>
              <button
                onClick={() => router.push("/upload")}
                className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-black transition"
              >
                Upload <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {!loading &&
            !error &&
            sections.map((section) => (
              <div key={section.key}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold tracking-tight text-slate-950">
                    {section.key}
                  </h2>
                  <span className="text-xs font-semibold text-slate-500">
                    {section.items.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {section.items.map(({ d, du, u, conf, needs, processed }) => (
                    <motion.div
                      key={d.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="
                        overflow-hidden rounded-3xl
                        border border-white/30
                        bg-white/70 backdrop-blur
                        shadow-[0_18px_55px_-35px_rgba(2,6,23,0.35)]
                      "
                      role="button"
                      tabIndex={0}
                      onClick={() => router.push(`/documents/${d.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          router.push(`/documents/${d.id}`);
                        }
                      }}
                    >
                      <div className="p-5 md:p-6">
                        <div className="flex items-start gap-4">
                          {/* IG-style preview */}
                          <MediaThumb d={d} />

                          <div className="min-w-0 flex-1">
                            {/* pills */}
                            <div className="flex flex-wrap items-center gap-2">
                              <div
                                className={
                                  "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold " +
                                  pillClass(u.tone)
                                }
                              >
                                <Clock className="h-3.5 w-3.5" />
                                <span>{u.label}</span>
                              </div>

                              {needs && (
                                <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  Confirm needed
                                </span>
                              )}

                              {processed && (
                                <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Ready
                                </span>
                              )}
                            </div>

                            <h3 className="mt-3 truncate text-xl font-extrabold text-slate-950">
                              {d.filename ?? "Untitled receipt"}
                            </h3>

                            <p className="mt-1 text-sm text-slate-600">
                              Return by{" "}
                              <span className="font-semibold text-slate-950">
                                {fmtShort(d.returnBy)}
                              </span>{" "}
                              <span className="text-slate-400">•</span> Source{" "}
                              <span className="font-semibold text-slate-950">
                                {d.returnSource ?? "—"}
                              </span>
                              {conf != null ? (
                                <>
                                  {" "}
                                  <span className="text-slate-400">•</span>{" "}
                                  Confidence{" "}
                                  <span className="font-semibold text-slate-950">
                                    {conf}%
                                  </span>
                                </>
                              ) : null}
                            </p>

                            <div className="mt-3 text-xs font-semibold text-slate-500">
                              Uploaded{" "}
                              <span className="text-slate-900">
                                {new Date(d.createdAt).toLocaleDateString()}
                              </span>
                              {du != null && du >= 0 ? (
                                <>
                                  {" "}
                                  <span className="text-slate-300">•</span>{" "}
                                  <span className="text-slate-900">{du}</span>{" "}
                                  day(s) remaining
                                </>
                              ) : null}
                            </div>
                          </div>

                          <div className="shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(`/documents/${d.id}`);
                              }}
                              className="
                                rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600
                                px-4 py-2 text-sm font-semibold text-white
                                shadow-sm hover:shadow-md hover:from-blue-700 hover:to-indigo-700
                                transition
                              "
                            >
                              Open
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* accent */}
                      <div
                        className={
                          "h-1 opacity-85 " +
                          (u.tone === "danger"
                            ? "bg-gradient-to-r from-rose-600 via-rose-500 to-rose-600"
                            : u.tone === "warn"
                              ? "bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500"
                              : u.tone === "mild"
                                ? "bg-gradient-to-r from-sky-600 via-sky-500 to-sky-600"
                                : u.tone === "good"
                                  ? "bg-gradient-to-r from-emerald-600 via-emerald-500 to-emerald-600"
                                  : "bg-gradient-to-r from-slate-900 via-slate-600 to-slate-900")
                        }
                      />
                    </motion.div>
                  ))}
                </div>
              </div>
            ))}
        </div>
      </div>
    </main>
  );
}
