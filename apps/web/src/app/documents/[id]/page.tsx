"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  AlertTriangle,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";

type Doc = {
  id: string;
  filename: string | null;
  docType: string;
  source: string;
  status: string;
  createdAt: string;
  storageKey: string;
  mimeType: string | null;
  sha256: string | null;

  returnBy?: string | null;
  returnSource?: string | null;
  returnConfidence?: number | null;
  needsConfirm?: boolean;
};

function atNineAmLocal(dateIso: string) {
  const d = new Date(dateIso);
  d.setHours(9, 0, 0, 0);
  return d;
}

function reminderTimes(returnByIso: string) {
  const base = atNineAmLocal(returnByIso);

  const t7 = new Date(base);
  t7.setDate(t7.getDate() - 7);

  const t2 = new Date(base);
  t2.setDate(t2.getDate() - 2);

  const t0 = new Date(base);

  return [
    { key: "t7", label: "7 days before", when: t7 },
    { key: "t2", label: "2 days before", when: t2 },
    { key: "t0", label: "Due day (9:00 AM)", when: t0 },
  ];
}

function fmtDate(d: string | Date) {
  const dt = typeof d === "string" ? new Date(d) : d;
  return dt.toLocaleDateString();
}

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
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${cls}`}>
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

export default function DocumentDetailsPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id;

  const { getToken } = useAuth();

  const [doc, setDoc] = useState<Doc | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A+C UI state
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [newDate, setNewDate] = useState("");

  // Live refresh while status is pending
  const pollRef = useRef<number | null>(null);
  const fetchingRef = useRef(false);

  const createdLabel = useMemo(() => {
    if (!doc) return "";
    return new Date(doc.createdAt).toLocaleString();
  }, [doc]);

  const pending = useMemo(() => {
    const s = (doc?.status || "").toLowerCase();
    return s === "uploaded" || s === "processing";
  }, [doc?.status]);

  async function refresh() {
    if (!id) return;
    if (fetchingRef.current) return;

    fetchingRef.current = true;
    try {
      setError(null);
      const res = await apiFetch(`/v1/documents/${id}`, {
        method: "GET",
        getToken,
        cache: "no-store",
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || "Not found");
      }
      const data = (await res.json()) as Doc;
      setDoc(data);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to load document");
      setDoc(null);
    } finally {
      fetchingRef.current = false;
    }
  }

  useEffect(() => {
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        await refresh();
      } finally {
        setLoading(false);
      }
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (loading) return;

    if (pending && pollRef.current === null) {
      pollRef.current = window.setInterval(() => {
        void refresh();
      }, 3000);
    }

    if (!pending && pollRef.current !== null) {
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
  }, [pending, loading]);

  async function openFile() {
    if (!id) return;
    setOpening(true);
    try {
      const res = await apiFetch(`/v1/documents/${id}/view-url`, {
        method: "GET",
        getToken,
      });
      if (!res.ok) throw new Error("Could not open");
      const data = (await res.json()) as { url: string };
      window.open(data.url, "_blank", "noopener,noreferrer");
    } finally {
      setOpening(false);
    }
  }

  async function confirmEstimated() {
    if (!doc) return;
    await apiFetch(`/v1/documents/${doc.id}/confirm`, {
      method: "PATCH",
      getToken,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await refresh();
  }

  async function saveManualDate() {
    if (!doc || !newDate) return;

    const iso = new Date(`${newDate}T00:00:00`).toISOString();

    await apiFetch(`/v1/documents/${doc.id}/confirm`, {
      method: "PATCH",
      getToken,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnBy: iso }),
    });

    setShowDatePicker(false);
    setNewDate("");
    await refresh();
  }

  const returnLabel = useMemo(() => {
    if (!doc?.returnBy) return "Not detected yet";
    return fmtDate(doc.returnBy);
  }, [doc]);

  const confidenceLabel = useMemo(() => {
    if (doc?.returnConfidence == null) return "—%";
    return `${Math.round(doc.returnConfidence * 100)}%`;
  }, [doc]);

  return (
    <main className="min-h-screen px-4 py-10">
      {/* background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />
      </div>

      <div className="mx-auto max-w-3xl">
        {/* Top bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => router.push("/documents")}
            className="
              inline-flex items-center gap-2
              rounded-2xl px-4 py-2 text-sm font-semibold
              text-slate-900 bg-white/70 backdrop-blur
              border border-white/30
              shadow-sm hover:shadow-md
              transition active:scale-[0.99]
              focus:outline-none focus:ring-2 focus:ring-blue-500/30
            "
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          <div className="flex items-center gap-2">
            {!loading && doc && <StatusPill status={doc.status} />}
            {!loading && pending && (
              <span className="text-xs font-medium text-slate-500">
                Updating live…
              </span>
            )}

            <button
              type="button"
              onClick={() => void refresh()}
              disabled={loading || fetchingRef.current}
              className="
                inline-flex items-center gap-2 rounded-2xl
                border border-slate-200 bg-white/60 px-4 py-2
                text-sm font-semibold text-slate-900
                hover:bg-white transition
                disabled:opacity-60
              "
            >
              <RefreshCw className="h-4 w-4 text-slate-600" />
              Refresh
            </button>
          </div>
        </div>

        {/* A + C confirmation banner */}
        {!loading && doc?.needsConfirm && doc.returnBy && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="
              mb-6 overflow-hidden rounded-3xl
              border border-white/30
              bg-white/70 backdrop-blur-xl
              shadow-[0_18px_50px_-30px_rgba(2,6,23,0.35)]
            "
          >
            <div className="p-5 md:p-6">
              <div className="flex items-start gap-4">
                <div className="mt-0.5 grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-slate-900 to-slate-700 text-white shadow-sm">
                  <AlertTriangle className="h-5 w-5" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base md:text-lg font-semibold text-slate-950">
                      Confirm your return deadline
                    </h3>

                    <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                      Est. confidence{" "}
                      <b className="text-slate-950">
                        {doc.returnConfidence != null
                          ? `${Math.round(doc.returnConfidence * 100)}%`
                          : "—"}
                      </b>
                    </span>
                  </div>

                  <p className="mt-1 text-sm text-slate-600">
                    We estimated a deadline from the merchant policy. Confirm it
                    so we can schedule your reminders.
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2 text-sm text-slate-950 ring-1 ring-slate-200">
                      <Clock className="h-4 w-4 text-slate-600" />
                      <span className="font-semibold">{fmtDate(doc.returnBy)}</span>
                      <span className="text-slate-500">return by</span>
                    </div>

                    <button
                      onClick={() => void confirmEstimated()}
                      className="
                        inline-flex items-center gap-2
                        rounded-2xl px-4 py-2 text-sm font-semibold text-white
                        bg-gradient-to-r from-blue-600 to-indigo-600
                        shadow-sm hover:shadow-md
                        hover:from-blue-700 hover:to-indigo-700
                        transition active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-blue-500/40
                      "
                    >
                      Confirm
                      <ArrowUpRight className="h-4 w-4 opacity-90" />
                    </button>

                    <button
                      onClick={() => setShowDatePicker(true)}
                      className="
                        inline-flex items-center gap-2
                        rounded-2xl px-4 py-2 text-sm font-semibold
                        text-slate-900 bg-white
                        ring-1 ring-slate-200
                        shadow-sm hover:shadow-md
                        transition active:scale-[0.99]
                        focus:outline-none focus:ring-2 focus:ring-blue-500/30
                      "
                    >
                      Edit date
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 opacity-80" />
          </motion.div>
        )}

        {/* Main card */}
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
          {loading && (
            <div className="space-y-3">
              <div className="h-6 w-64 animate-pulse rounded bg-slate-200/70" />
              <div className="h-4 w-80 animate-pulse rounded bg-slate-200/60" />
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm"
                  >
                    <div className="h-4 w-24 animate-pulse rounded bg-slate-200/70" />
                    <div className="mt-3 h-6 w-32 animate-pulse rounded bg-slate-200/60" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/60 p-5 text-rose-800">
              <div className="font-semibold">Couldn’t load document</div>
              <div className="mt-1 text-sm">{error}</div>
              <button
                type="button"
                onClick={() => void refresh()}
                className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 transition"
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !error && !doc && (
            <div className="text-slate-700">
              <p className="font-semibold text-slate-900">Document not found.</p>
              <p className="mt-1 text-sm text-slate-600">
                It may have been deleted or the link is invalid.
              </p>
            </div>
          )}

          {!loading && !error && doc && (
            <>
              {/* Title row */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h1 className="truncate text-3xl font-extrabold tracking-tight text-slate-950">
                    {doc.filename ?? "Untitled document"}
                  </h1>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    <span>Uploaded {createdLabel}</span>
                    <span className="text-slate-400">•</span>
                    <span className="capitalize">{doc.docType}</span>
                    <span className="text-slate-400">•</span>
                    <span className="inline-flex items-center rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                      {doc.source}
                    </span>
                    <span className="text-slate-400">•</span>
                    <StatusPill status={doc.status} />
                  </div>
                </div>

                <button
                  onClick={() => void openFile()}
                  disabled={opening}
                  className="
                    inline-flex items-center justify-center gap-2
                    rounded-2xl px-5 py-3 text-sm font-semibold text-white
                    bg-gradient-to-r from-blue-600 to-indigo-600
                    shadow-sm hover:shadow-md
                    hover:from-blue-700 hover:to-indigo-700
                    transition active:scale-[0.99]
                    focus:outline-none focus:ring-2 focus:ring-blue-500/40
                    disabled:opacity-60
                  "
                >
                  {opening ? "Opening…" : "View file"}
                  <ArrowUpRight className="h-4 w-4 opacity-90" />
                </button>
              </div>

              <div className="mt-6 h-px w-full bg-slate-200/70" />

              {/* Summary cards */}
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm transition hover:bg-white/80">
                  <div className="flex items-center gap-2 text-slate-700">
                    <FileText className="h-4 w-4" />
                    <span className="text-sm font-semibold">Status</span>
                  </div>
                  <div className="mt-2">
                    <StatusPill status={doc.status} />
                  </div>
                  <div className="mt-2 text-xs text-slate-600">
                    Return source:{" "}
                    <b className="text-slate-900">{doc.returnSource ?? "—"}</b>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm transition hover:bg-white/80">
                  <div className="flex items-center gap-2 text-slate-700">
                    <Clock className="h-4 w-4" />
                    <span className="text-sm font-semibold">Return deadline</span>
                  </div>
                  <div className="mt-2 text-lg font-extrabold text-slate-950">
                    {doc.returnBy ? fmtDate(doc.returnBy) : "Not detected yet"}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    {doc.returnBy ? (
                      doc.needsConfirm ? (
                        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                          <AlertTriangle className="h-4 w-4" />
                          Estimated — please confirm
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-4 w-4" />
                          Confirmed
                        </span>
                      )
                    ) : (
                      <span className="text-slate-600">
                        Add a date to activate reminders
                      </span>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm transition hover:bg-white/80">
                  <div className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-sm font-semibold">Confidence</span>
                  </div>
                  <div className="mt-2 text-lg font-extrabold text-slate-950">
                    {confidenceLabel}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    {doc.returnConfidence != null
                      ? "Higher means more certain"
                      : "Confidence appears after extraction"}
                  </div>
                </div>
              </div>

              {/* Reminders */}
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white/60 p-5">
                <h2 className="text-lg font-semibold text-slate-900">Email reminders</h2>
                <p className="mt-1 text-sm text-slate-600">
                  We’ll email you at T-7, T-2, and the due-day morning.
                </p>

                {!doc.returnBy && (
                  <div className="mt-4 text-sm text-slate-700">
                    No return deadline yet — set one to activate reminders.
                  </div>
                )}

                {doc.returnBy && doc.needsConfirm && (
                  <div className="mt-4 text-sm text-slate-700">
                    Confirm your return deadline to activate reminders.
                  </div>
                )}

                {doc.returnBy && !doc.needsConfirm && (
                  <div className="mt-4 space-y-2">
                    {reminderTimes(doc.returnBy).map((r) => {
                      const past = r.when.getTime() < Date.now();
                      return (
                        <div
                          key={r.key}
                          className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white/70 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="text-sm text-slate-900 font-semibold">{r.label}</div>
                          <div className="flex items-center gap-3">
                            <div className="text-sm text-slate-700">{r.when.toLocaleString()}</div>
                            <span
                              className={
                                "rounded-full border px-2 py-0.5 text-xs font-semibold " +
                                (past
                                  ? "border-slate-200 bg-white text-slate-600"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-800")
                              }
                            >
                              {past ? "Past" : "Scheduled"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="mt-8 rounded-3xl border border-slate-200/70 bg-white/60 p-6 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-950">Actions</h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Manual controls (until automation expands).
                    </p>
                  </div>

                  {doc.needsConfirm ? (
                    <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-4 w-4" />
                      Needs confirmation
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Ready
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    onClick={() => setShowDatePicker(true)}
                    className="
                      inline-flex items-center justify-center
                      rounded-2xl px-4 py-2 text-sm font-semibold
                      text-slate-900 bg-white
                      ring-1 ring-slate-200
                      shadow-sm hover:shadow-md
                      transition active:scale-[0.99]
                      focus:outline-none focus:ring-2 focus:ring-blue-500/30
                    "
                  >
                    Mark / edit return date
                  </button>

                  <button
                    className="
                      inline-flex items-center justify-center
                      rounded-2xl px-4 py-2 text-sm font-semibold
                      text-slate-900 bg-white
                      ring-1 ring-slate-200
                      shadow-sm hover:shadow-md
                      transition active:scale-[0.99]
                      focus:outline-none focus:ring-2 focus:ring-blue-500/30
                    "
                  >
                    Set reminder (next)
                  </button>

                  <button
                    className="
                      inline-flex items-center justify-center
                      rounded-2xl px-4 py-2 text-sm font-semibold
                      text-slate-900 bg-white
                      ring-1 ring-slate-200
                      shadow-sm hover:shadow-md
                      transition active:scale-[0.99]
                      focus:outline-none focus:ring-2 focus:ring-blue-500/30
                    "
                  >
                    Add to Moments (later)
                  </button>
                </div>
              </div>
            </>
          )}
        </motion.div>
      </div>

      {/* Edit-date modal */}
      {showDatePicker && doc && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-4"
          onClick={() => {
            setShowDatePicker(false);
            setNewDate("");
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-white/30 bg-white/90 backdrop-blur-xl shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-950">Set return deadline</h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Pick the date you must return it by.
                  </p>
                </div>

                <button
                  onClick={() => {
                    setShowDatePicker(false);
                    setNewDate("");
                  }}
                  className="
                    inline-flex items-center justify-center
                    rounded-2xl px-3 py-2 text-sm font-semibold
                    text-slate-900 bg-white
                    ring-1 ring-slate-200
                    hover:bg-slate-50 transition
                    focus:outline-none focus:ring-2 focus:ring-blue-500/30
                  "
                >
                  Close
                </button>
              </div>

              <div className="mt-5 rounded-2xl border border-slate-200/70 bg-white/70 p-4">
                <label className="text-xs font-semibold text-slate-600">
                  Return-by date
                </label>

                <input
                  type="date"
                  className="
                    mt-2 w-full rounded-2xl
                    border border-slate-200 bg-white
                    px-4 py-3 text-sm text-slate-950
                    outline-none
                    focus:ring-2 focus:ring-blue-500/30
                  "
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                />

                <div className="mt-3 text-xs text-slate-600">
                  Current:{" "}
                  <b className="text-slate-950">
                    {doc.returnBy ? fmtDate(doc.returnBy) : "—"}
                  </b>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  onClick={() => {
                    setShowDatePicker(false);
                    setNewDate("");
                  }}
                  className="
                    inline-flex items-center justify-center
                    rounded-2xl px-4 py-2 text-sm font-semibold
                    text-slate-900 bg-white
                    ring-1 ring-slate-200
                    hover:bg-slate-50 transition
                    focus:outline-none focus:ring-2 focus:ring-blue-500/30
                  "
                >
                  Cancel
                </button>

                <button
                  onClick={() => void saveManualDate()}
                  disabled={!newDate}
                  className="
                    inline-flex items-center justify-center gap-2
                    rounded-2xl px-4 py-2 text-sm font-semibold text-white
                    bg-gradient-to-r from-blue-600 to-indigo-600
                    shadow-sm hover:shadow-md
                    hover:from-blue-700 hover:to-indigo-700
                    transition active:scale-[0.99]
                    focus:outline-none focus:ring-2 focus:ring-blue-500/40
                    disabled:opacity-50
                  "
                >
                  Save
                  <ArrowUpRight className="h-4 w-4 opacity-90" />
                </button>
              </div>
            </div>

            <div className="h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 opacity-80" />
          </motion.div>
        </motion.div>
      )}
    </main>
  );
}
