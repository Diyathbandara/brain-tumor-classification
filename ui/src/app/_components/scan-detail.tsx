"use client";

import { useEffect, useState } from "react";

import { DoctorShareForm } from "./doctor-share-form";

const CLASS_META: Record<
  string,
  { label: string; color: string; bg: string; desc: string }
> = {
  glioma: {
    label: "Glioma",
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/30",
    desc: "Malignant — glial cell origin",
  },
  meningioma: {
    label: "Meningioma",
    color: "text-amber-400",
    bg: "bg-amber-500/10 border-amber-500/30",
    desc: "Usually benign — meninges origin",
  },
  pituitary: {
    label: "Pituitary",
    color: "text-blue-400",
    bg: "bg-blue-500/10 border-blue-500/30",
    desc: "Usually benign — pituitary adenoma",
  },
  no_tumour: {
    label: "No Tumour",
    color: "text-green-400",
    bg: "bg-green-500/10 border-green-500/30",
    desc: "Healthy brain tissue detected",
  },
};

const SCORE_COLORS: Record<string, string> = {
  glioma: "#f87171",
  meningioma: "#fbbf24",
  pituitary: "#60a5fa",
  no_tumour: "#4ade80",
};

type Scan = {
  id: number;
  imageUrl: string;
  heatmapBase64: string | null;
  prediction: string;
  confidence: number;
  allScores: Record<string, number>;
  isTumour: boolean;
  processingTimeMs: number;
  createdAt: Date;
  doctorEmail?: string | null;
  sharedAt?: Date | null;
};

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
  }, []);

  const sorted = Object.entries(scores).sort(([, a], [, b]) => b - a);

  return (
    <div className="space-y-3">
      {sorted.map(([cls, score]) => {
        const isTop = cls === top;
        const dotColor = SCORE_COLORS[cls] ?? "#64748b";
        const label = CLASS_META[cls]?.label ?? cls;
        const pct = (score * 100).toFixed(1);

        return (
          <div key={cls}>
            <div className="mb-1 flex items-center justify-between">
              <span
                className={`text-sm capitalize ${isTop ? "font-semibold text-slate-200" : "text-slate-400"}`}
              >
                {label}
              </span>
              <span
                className={`text-sm tabular-nums ${isTop ? "font-bold text-slate-100" : "text-slate-500"}`}
              >
                {pct}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: animated ? `${score * 100}%` : "0%",
                  background: isTop
                    ? "linear-gradient(90deg,#3b82f6,#8b5cf6)"
                    : dotColor,
                  opacity: isTop ? 1 : 0.55,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ScanDetail({ scan }: { scan: Scan }) {
  const [activeTab, setActiveTab] = useState<"original" | "heatmap">(
    scan.heatmapBase64 ? "heatmap" : "original",
  );

  const meta = CLASS_META[scan.prediction] ?? {
    label: scan.prediction,
    color: "text-slate-300",
    bg: "bg-slate-700/50 border-slate-600",
    desc: "",
  };

  const pct = Math.round(scan.confidence * 100);
  const date = new Date(scan.createdAt);

  return (
    <div className="space-y-6">
      {/* ── Summary strip ─────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-slate-900 px-5 py-4">
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-base font-bold ${meta.bg} ${meta.color}`}
        >
          {scan.isTumour ? "⚠️" : "✅"} {meta.label}
        </span>
        <div>
          <span className="text-3xl font-extrabold text-slate-100">
            {pct}%
          </span>
          <span className="ml-1.5 text-sm text-slate-500">confidence</span>
        </div>
        <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1 text-xs text-slate-400">
          {meta.desc}
        </span>
      </div>

      {/* ── Two-column grid ────────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Image viewer */}
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
              MRI Scan
            </p>
            <div className="flex gap-1">
              {(["original", "heatmap"] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  disabled={tab === "heatmap" && !scan.heatmapBase64}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
                    activeTab === tab
                      ? "bg-slate-700 text-slate-100"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {tab === "original" ? "Original" : "Grad-CAM"}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-700 bg-black">
            {activeTab === "original" ? (
              scan.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={scan.imageUrl}
                  alt="Original MRI"
                  className="max-h-72 w-full object-contain"
                />
              ) : (
                <div className="flex h-48 items-center justify-center text-slate-700">
                  Image not available
                </div>
              )
            ) : scan.heatmapBase64 ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={`data:image/png;base64,${scan.heatmapBase64}`}
                alt="Grad-CAM heatmap"
                className="max-h-72 w-full object-contain"
              />
            ) : null}
          </div>

          {activeTab === "heatmap" && (
            <p className="mt-2 text-xs text-slate-600">
              Grad-CAM highlights the regions that most influenced the
              classification decision.
            </p>
          )}
        </div>

        {/* Right: Scores + metadata */}
        <div className="space-y-4">
          {/* Score breakdown */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">
              Score Breakdown
            </p>
            <ScoreBars scores={scan.allScores} top={scan.prediction} />
          </div>

          {/* Metadata */}
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
              Details
            </p>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Date</dt>
                <dd className="text-slate-300">
                  {date.toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Time</dt>
                <dd className="text-slate-300">
                  {date.toLocaleTimeString("en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Status</dt>
                <dd
                  className={scan.isTumour ? "text-red-400" : "text-green-400"}
                >
                  {scan.isTumour ? "Tumour detected" : "No tumour"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Processing time</dt>
                <dd className="tabular-nums text-slate-300">
                  {scan.processingTimeMs} ms
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Scan ID</dt>
                <dd className="font-mono text-xs text-slate-500">
                  #{scan.id}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs text-amber-500/80">
        ⚠️ This analysis is AI-assisted and for educational/research purposes
        only. It does not constitute a medical diagnosis. Always consult a
        qualified radiologist or physician for clinical decisions.
      </div>

      {/* Share with doctor */}
      <DoctorShareForm
        scanId={scan.id}
        sharedAt={scan.sharedAt}
        doctorEmail={scan.doctorEmail}
      />
    </div>
  );
}
