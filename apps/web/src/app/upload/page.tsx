/* eslint-disable @next/next/no-html-link-for-pages */
"use client";

import { motion } from "framer-motion";
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { apiFetch } from "@/lib/api";

type UploadState = "idle" | "uploading" | "success" | "error";

const MAX_MB = 15;
const ACCEPTED = ["application/pdf"]; // images handled via startsWith("image/")

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

function getErrorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === "string") return e;
  try {
    return JSON.stringify(e);
  } catch {
    return "Upload failed";
  }
}

function validateFile(file: File): string | null {
  const isImage = file.type.startsWith("image/");
  const isPdf = ACCEPTED.includes(file.type);

  if (!isImage && !isPdf) {
    return "Please upload a PDF or an image (PNG/JPG/WebP).";
  }

  const maxBytes = MAX_MB * 1024 * 1024;
  if (file.size > maxBytes) {
    return `File too large. Max ${MAX_MB}MB.`;
  }

  return null;
}

export default function UploadPage() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();
  const { getToken } = useAuth();

  const [state, setState] = useState<UploadState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileMeta = useMemo(() => {
    if (!selected) return null;
    const isImage = selected.type.startsWith("image/");
    const isPdf = selected.type === "application/pdf";
    return { isImage, isPdf };
  }, [selected]);

  async function uploadFile(file: File) {
    // Prevent double-trigger (drop + change, or multiple clicks)
    if (state === "uploading") return;

    const validation = validateFile(file);
    if (validation) {
      setState("error");
      setError(validation);
      return;
    }

    setSelected(file);
    setState("uploading");
    setError(null);

    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await apiFetch("/v1/documents", {
        method: "POST",
        body: fd,
        getToken,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `Upload failed (${res.status})`);
      }

      setState("success");

      // Reset file input so user can re-upload same file if needed
      if (inputRef.current) inputRef.current.value = "";

      // Small UX delay then route
      setTimeout(() => router.push("/documents"), 650);
    } catch (e: unknown) {
      setState("error");
      setError(getErrorMessage(e));
    }
  }

  function onPickFileClick() {
    if (state === "uploading") return;
    inputRef.current?.click();
  }

  return (
    <main className="min-h-screen px-4 py-10">
      {/* background glow */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-blue-400/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />
      </div>

      <div className="mx-auto w-full max-w-3xl">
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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Secure receipt vault
              </div>

              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950">
                Upload your receipt
              </h1>

              <p className="mt-2 text-sm text-slate-600">
                Upload a PDF or image. We’ll store it securely, extract details,
                and track deadlines.
              </p>
            </div>

            <a
              href="/documents"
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
              My Documents
              <ArrowUpRight className="h-4 w-4 text-slate-500" />
            </a>
          </div>

          <div className="mt-6 h-px w-full bg-slate-200/70" />

          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept="image/*,application/pdf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              void uploadFile(f);
            }}
          />

          {/* Dropzone */}
          <div
            className={`
              mt-6 rounded-3xl p-8 sm:p-10
              border transition
              ${
                dragOver
                  ? "border-blue-300 bg-blue-50/40"
                  : "border-slate-200/70 bg-white/60"
              }
              shadow-sm hover:shadow-md
            `}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (!f) return;
              void uploadFile(f);
            }}
          >
            <div className="flex flex-col items-center text-center">
              <div
                className={`
                  mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl
                  ${dragOver ? "bg-blue-100" : "bg-blue-50"}
                `}
              >
                <UploadCloud className="h-7 w-7 text-blue-600" />
              </div>

              <p className="text-slate-950 font-semibold">
                Drag &amp; drop your receipt
              </p>
              <p className="mt-1 text-sm text-slate-600">
                PDF or image • max {MAX_MB}MB
              </p>

              <button
                type="button"
                disabled={state === "uploading"}
                onClick={onPickFileClick}
                className="
                  mt-5 inline-flex items-center justify-center gap-2
                  rounded-2xl px-6 py-3 text-sm font-semibold text-white
                  bg-gradient-to-r from-blue-600 to-indigo-600
                  shadow-sm hover:shadow-md
                  hover:from-blue-700 hover:to-indigo-700
                  transition active:scale-[0.99]
                  focus:outline-none focus:ring-2 focus:ring-blue-500/40
                  disabled:opacity-60
                "
              >
                {state === "uploading" ? "Uploading…" : "Browse files"}
                <ArrowUpRight className="h-4 w-4 opacity-90" />
              </button>

              {/* Selected file card */}
              {selected && (
                <div className="mt-6 w-full overflow-hidden rounded-3xl border border-slate-200/70 bg-white/70 shadow-sm">
                  <div className="p-4 sm:p-5">
                    <div className="flex items-center gap-3">
                      <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100">
                        {fileMeta?.isPdf ? (
                          <FileText className="h-5 w-5 text-slate-700" />
                        ) : (
                          <ImageIcon className="h-5 w-5 text-slate-700" />
                        )}
                      </div>

                      <div className="min-w-0 text-left">
                        <div className="truncate font-semibold text-slate-950">
                          {selected.name}
                        </div>
                        <div className="mt-0.5 text-sm text-slate-600">
                          {formatBytes(selected.size)} •{" "}
                          {selected.type || "unknown"}
                        </div>
                      </div>

                      <div className="ml-auto">
                        {state === "success" && (
                          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 className="h-4 w-4" /> Saved
                          </span>
                        )}
                        {state === "error" && (
                          <span className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                            <AlertTriangle className="h-4 w-4" /> Failed
                          </span>
                        )}
                        {state === "uploading" && (
                          <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 ring-1 ring-blue-200">
                            <span className="relative flex h-2 w-2">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-blue-500/60" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-blue-600" />
                            </span>
                            Uploading
                          </span>
                        )}
                        {state === "idle" && (
                          <span className="inline-flex items-center gap-2 rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                            Ready
                          </span>
                        )}
                      </div>
                    </div>

                    {error && (
                      <p className="mt-3 text-sm font-medium text-rose-700">
                        {error}
                      </p>
                    )}
                  </div>

                  <div className="h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 opacity-80" />
                </div>
              )}
            </div>
          </div>

          {/* Footer hints */}
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm">
              <div className="text-xs font-semibold text-slate-700">
                Storage
              </div>
              <div className="mt-1 text-sm text-slate-600">
                MinIO locally • S3 in production
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm">
              <div className="text-xs font-semibold text-slate-700">
                Pipeline
              </div>
              <div className="mt-1 text-sm text-slate-600">
                Extraction → deadlines → alerts
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-white/60 p-4 shadow-sm">
              <div className="text-xs font-semibold text-slate-700">
                Confirmation
              </div>
              <div className="mt-1 text-sm text-slate-600">
                Missing return date → quick confirm
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
