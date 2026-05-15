import Link from "next/link";
import { notFound } from "next/navigation";

import { api } from "@/trpc/server";
import { ScanDetail } from "@/app/_components/scan-detail";

export const metadata = { title: "Scan Detail – Brain Tumour AI" };

export default async function ScanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const scanId = parseInt(id, 10);
  if (isNaN(scanId)) notFound();

  const scan = await api.scan.getById({ id: scanId });
  if (!scan) notFound();

  return (
    <div>
      {/* Back link */}
      <Link
        href="/history"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-slate-400 transition-colors hover:text-slate-100"
      >
        ← Back to History
      </Link>

      <ScanDetail scan={scan} />
    </div>
  );
}
