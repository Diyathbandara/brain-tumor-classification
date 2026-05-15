"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { api } from "@/trpc/react";
import { useUploadThing } from "@/utils/uploadthing";
import { DoctorShareForm } from "./doctor-share-form";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const CLASS_META: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  glioma: {
    label: "Glioma",
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/30",
  },
  meningioma: {
    label: "Meningioma",
    color: "text-amber-400",
    bg: "bg-amber-500/10 border-amber-500/30",
  },
  pituitary: {
    label: "Pituitary",
    color: "text-blue-400",
    bg: "bg-blue-500/10 border-blue-500/30",
  },
  no_tumour: {
    label: "No Tumour",
    color: "text-green-400",
    bg: "bg-green-500/10 border-green-500/30",
  },
};

const SCORE_COLORS: Record<string, string> = {
  glioma: "#f87171",
  meningioma: "#fbbf24",
  pituitary: "#60a5fa",
  no_tumour: "#4ade80",
};

interface ClassifyResult {
  prediction: string;
  confidence: number;
  all_scores: Record<string, number>;
  heatmap_base64: string;
  is_tumour: boolean;
  processing_time_ms: number;
}

// ── Score bars ────────────────────────────────────────────────────────────────
function ScoreBars({
  scores,
  top,
}: {
  scores: Record<string, number>;
  top: string;
}) {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimated(true));
    return () => cancelAnimationFrame(id);
  }, [scores]);

  const sorted = Object.entries(scores).sort(([, a], [, b]) => b - a);

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
        Score breakdown
      </p>
      {sorted.map(([cls, score]) => {
        const isTop = cls === top;
        const dotColor = SCORE_COLORS[cls] ?? "#64748b";
        const label = CLASS_META[cls]?.label ?? cls;
        return (
          <div
            key={cls}
            className="grid items-center gap-2"
            style={{ gridTemplateColumns: "100px 1fr 44px" }}
          >
            <span className="truncate text-xs capitalize text-slate-400">
              {label}
            </span>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: animated ? `${score * 100}%` : "0%",
                  background: isTop
                    ? "linear-gradient(90deg,#3b82f6,#8b5cf6)"
                    : dotColor,
                  opacity: isTop ? 1 : 0.65,
                }}
              />
            </div>
            <span className="text-right text-xs text-slate-500">
              {(score * 100).toFixed(1)}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export function ScanUploader() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ClassifyResult | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"original" | "heatmap">(
    "original",
  );
  const fileRef = useRef<HTMLInputElement>(null);

  const createScan = api.scan.create.useMutation();
  const { startUpload } = useUploadThing("mriUploader");

  const handleFileSelect = useCallback((f: File) => {
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setResult(null);
    setSavedId(null);
    setError(null);
    setUploadWarning(null);
    setActiveTab("original");
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const f = e.dataTransfer.files?.[0];
      if (f) handleFileSelect(f);
    },
    [handleFileSelect],
  );

  const classify = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setUploadWarning(null);
    try {
      const form = new FormData();
      form.append("file", file);

      const [uploadRes, apiRes] = await Promise.all([
        startUpload([file]).catch((err) => {
          console.error("UploadThing upload failed", err);
          setUploadWarning(
            "Cloud image upload failed. Classification still completed, but this scan may not have a hosted source image.",
          );
          return null;
        }),
        fetch(`${API_URL}/classify`, { method: "POST", body: form }).then(
          async (r) => {
            if (!r.ok) {
              const err = (await r.json().catch(() => ({}))) as {
                detail?: string;
              };
              throw new Error(err.detail ?? `API error ${r.status}`);
            }
            return r.json() as Promise<ClassifyResult>;
          },
        ),
      ]);

      const imageUrl =
        uploadRes?.[0]?.ufsUrl ?? uploadRes?.[0]?.url ?? "upload_unavailable";
      setResult(apiRes);
      setActiveTab("heatmap");

      const saved = await createScan.mutateAsync({
        imageUrl,
        heatmapBase64: apiRes.heatmap_base64,
        prediction: apiRes.prediction,
        confidence: apiRes.confidence,
        allScores: apiRes.all_scores,
        isTumour: apiRes.is_tumour,
        processingTimeMs: apiRes.processing_time_ms,
      });
      setSavedId(saved?.id ?? null);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Classification failed. Ensure the API is running.",
      );
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setSavedId(null);
    setError(null);
    setUploadWarning(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const meta = result
    ? (CLASS_META[result.prediction] ?? {
        label: result.prediction,
        color: "text-slate-300",
        bg: "bg-slate-700/50 border-slate-600",
      })
    : null;

  return (
    <div>
      {/* Hero */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-100 sm:text-4xl">
          Brain Tumour Classification
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Upload a brain MRI scan for AI-powered tumour detection with Grad-CAM
          explainability
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ── Left: Upload ──────────────────────────────────── */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
              Upload MRI Scan
            </p>

            {/* Drop zone */}
            <div
              className={`relative cursor-pointer rounded-lg border-2 border-dashed transition-colors ${
                dragging
                  ? "border-blue-500 bg-blue-500/5"
                  : "border-slate-700 hover:border-slate-500"
              } ${file ? "p-3" : "p-10 text-center"}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => !file && fileRef.current?.click()}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".jpg,.jpeg,.png,.dcm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileSelect(f);
                }}
              />
              {file && preview ? (
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt="Preview"
                    className="max-h-56 w-full rounded-lg bg-black object-contain"
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      reset();
                    }}
                    className="absolute right-2 top-2 rounded-full bg-slate-900/80 p-1 text-slate-400 backdrop-blur transition-colors hover:text-slate-100"
                  >
                    ✕
                  </button>
                  <p className="mt-2 truncate text-xs text-slate-500">
                    {file.name}
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-3 text-4xl">🩻</div>
                  <p className="text-sm font-medium text-slate-300">
                    Drop MRI image here
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    JPEG · PNG · DICOM — max 10 MB
                  </p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      fileRef.current?.click();
                    }}
                    className="mt-3 rounded-md bg-slate-800 px-4 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700"
                  >
                    Browse files
                  </button>
                </>
              )}
            </div>

            {/* Error */}
            {error && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
                {error}
              </div>
            )}

            {uploadWarning && (
              <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
                {uploadWarning}
              </div>
            )}

            {/* Classify button */}
            <button
              onClick={classify}
              disabled={!file || loading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin"
                    viewBox="0 0 24 24"
                    fill="none"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                    />
                  </svg>
                  Classifying…
                </>
              ) : (
                "Classify Image"
              )}
            </button>
          </div>
        </div>

        {/* ── Right: Results ──────────────────────────────── */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
            Result
          </p>

          {!result ? (
            <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-slate-600">
              <svg
                className="h-12 w-12 opacity-30"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1}
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <span className="text-sm">Upload and classify an MRI scan</span>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Prediction badge + confidence */}
              <div className="flex flex-wrap items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold ${meta?.bg} ${meta?.color}`}
                >
                  {result.is_tumour ? "⚠️" : "✅"} {meta?.label ?? result.prediction}
                </span>
                <span className="text-2xl font-bold text-slate-100">
                  {Math.round(result.confidence * 100)}%
                </span>
                <span className="text-sm text-slate-500">confidence</span>
              </div>

              {/* Image tabs */}
              <div className="flex gap-1">
                {(["original", "heatmap"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      activeTab === tab
                        ? "bg-slate-700 text-slate-100"
                        : "text-slate-500 hover:text-slate-300"
                    }`}
                  >
                    {tab === "original" ? "Original" : "Grad-CAM"}
                  </button>
                ))}
              </div>

              {/* Image display */}
              <div className="overflow-hidden rounded-lg border border-slate-700 bg-black">
                {activeTab === "original" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={preview ?? ""}
                    alt="Original MRI"
                    className="max-h-52 w-full object-contain"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`data:image/png;base64,${result.heatmap_base64}`}
                    alt="Grad-CAM heatmap"
                    className="max-h-52 w-full object-contain"
                  />
                )}
              </div>

              {/* Score bars */}
              <ScoreBars scores={result.all_scores} top={result.prediction} />

              {/* Meta chips */}
              <div className="flex flex-wrap gap-2">
                <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                  {result.is_tumour ? "⚠️ Tumour detected" : "✅ No tumour"}
                </span>
                <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                  ⏱ {result.processing_time_ms} ms
                </span>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-1">
                {savedId && (
                  <Link
                    href={`/scans/${savedId}`}
                    className="flex-1 rounded-lg border border-slate-600 bg-slate-800 py-2 text-center text-sm font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-slate-100"
                  >
                    View Full Details →
                  </Link>
                )}
                <button
                  onClick={reset}
                  className="flex-1 rounded-lg border border-slate-600 bg-slate-800 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-slate-100"
                >
                  New Scan
                </button>
              </div>

              {/* Share with doctor */}
              {savedId && (
                <DoctorShareForm scanId={savedId} />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
