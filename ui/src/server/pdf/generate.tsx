import { renderToBuffer } from "@react-pdf/renderer";

import { ReportDocument, type ReportScan } from "./report";

export async function generateScanReport(scan: ReportScan): Promise<Buffer> {
  const buffer = await renderToBuffer(<ReportDocument scan={scan} />);
  return Buffer.from(buffer);
}
