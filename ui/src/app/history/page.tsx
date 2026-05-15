import Link from "next/link";

import { api } from "@/trpc/server";

export const metadata = { title: "Scan History – Brain Tumour AI" };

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

export default async function HistoryPage() {
  const scans = await api.scan.list();

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Scan History</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {scans.length} scan{scans.length !== 1 ? "s" : ""} recorded
          </p>
        </div>
        <Link
          href="/"
          className="rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          + New Scan
        </Link>
      </div>

      {/* Empty state */}
      {scans.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-slate-800 bg-slate-900 py-24 text-center">
          <span className="text-5xl">🩻</span>
          <p className="text-slate-400">No scans recorded yet</p>
          <Link
            href="/"
            className="text-sm text-blue-400 transition-colors hover:text-blue-300"
          >
            Upload your first MRI scan →
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-800">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-left">
                <th className="w-16 px-4 py-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Image
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Date & Time
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Prediction
                </th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Confidence
                </th>
                <th className="w-28 px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {scans.map((scan, i) => {
                const meta = CLASS_META[scan.prediction] ?? {
                  label: scan.prediction,
                  color: "text-slate-300",
                  bg: "bg-slate-700/50 border-slate-600",
                };
                const date = new Date(scan.createdAt);
                const pct = Math.round(scan.confidence * 100);

                return (
                  <tr
                    key={scan.id}
                    className={`border-b border-slate-800/60 transition-colors hover:bg-slate-800/30 ${
                      i % 2 === 0 ? "bg-slate-900" : "bg-slate-950/40"
                    }`}
                  >
                    {/* Thumbnail */}
                    <td className="px-4 py-3">
                      <div className="h-10 w-10 overflow-hidden rounded-lg border border-slate-700 bg-black">
                        {scan.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={scan.imageUrl}
                            alt="MRI thumbnail"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-lg text-slate-700">
                            🩻
                          </div>
                        )}
                      </div>
                    </td>

                    {/* Date */}
                    <td className="px-4 py-3">
                      <div className="text-slate-300">
                        {date.toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </div>
                      <div className="text-xs text-slate-500">
                        {date.toLocaleTimeString("en-US", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </td>

                    {/* Prediction */}
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.bg} ${meta.color}`}
                      >
                        {scan.isTumour ? "⚠️" : "✅"} {meta.label}
                      </span>
                    </td>

                    {/* Confidence bar */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs tabular-nums text-slate-400">
                          {pct}%
                        </span>
                      </div>
                    </td>

                    {/* Action */}
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/scans/${scan.id}`}
                        className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-slate-100"
                      >
                        View Details →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
